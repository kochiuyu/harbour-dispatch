"""Colour City University of Hong Kong and fill the roofs west of Kowloon Tong.

The campus mask is OSM relation 2817891 clipped to the Kowloon Tong outers only:
main campus ways 35894254, 286007683 and 286007887, Tak Chee Yuen way 104251549,
and the northwest halls way 209941438. The Ma On Shan halls and Chak On Centre
stay out of this batch. The raw relation envelope is not used: it reaches Sha Tin.

Festival Walk and Kowloon Tong station stay outside the tint. New roofs are Lands
Department footprints inside the mask that the station and district packets do not
already draw. Cornwall Street Park and the campus footways and pitches are appended
to the Kowloon spaces layer. Existing Kowloon and Kai Tak roofs are not rewritten.
"""
import json
import math
import re
from hashlib import sha256
from pathlib import Path

from pyproj import Transformer
from shapely import make_valid, prepare
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_campuses import as_ring, js_inside, local_parts, overpass
from bake_cbd import public_spaces
from bake_outdoors import DIST, metres, shatin_paths, simplify
from bake_shatin import bake
from bake_tolo import (
    as_polygon,
    fetch_buildings,
    iter_blocks,
    local_polygon,
    overlaps,
    shoreline_sampler,
)
from shapely.strtree import STRtree

RELATION = 2817891
# Kowloon Tong outers only. Lee Shau Kee (492971063) and Chak On Centre (185090443)
# are other outers of the same relation and are intentionally left out.
OUTERS = (35894254, 286007683, 286007887, 104251549, 209941438)
MAIN = (35894254, 286007683, 286007887)
PARK_WAY = 35894141
FESTIVAL_WALK = 26448717
STATION_WAYS = (186845719, 1395473362, 1395473363, 1395473364)
WHERE = "Shape_Area >= 40 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
MIN_PART = 35
SPORTS = {"soccer": "pitch", "basketball": "hardcourt", "tennis": "tennis",
          "athletics": "running-track", "running": "running-track"}
TO_GEO = Transformer.from_crs(2326, 4326, always_xy=True)
ORIGIN = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)


def polygons_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom]
    if geom.geom_type == "MultiPolygon":
        return [part for part in geom.geoms if part.geom_type == "Polygon" and not part.is_empty]
    if geom.geom_type == "GeometryCollection":
        parts = []
        for piece in geom.geoms:
            parts.extend(polygons_of(piece))
        return parts
    return []


def lines_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type == "MultiLineString":
        return [part for part in geom.geoms if not part.is_empty]
    if geom.geom_type == "GeometryCollection":
        parts = []
        for piece in geom.geoms:
            parts.extend(lines_of(piece))
        return parts
    return []


def local_ring_polygon(coords):
    if len(coords) < 4:
        return None
    if coords[0] != coords[-1]:
        coords = coords + [coords[0]]
    poly = Polygon([metres(point) for point in coords])
    if not poly.is_valid:
        poly = make_valid(poly)
    parts = [part for part in polygons_of(poly) if part.area >= 20]
    if not parts:
        return None
    return unary_union(parts)


def way_polygon(element):
    coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
    return local_ring_polygon(coords)


def parse_const(text, name):
    marker = f"const {name}="
    start = text.index(marker) + len(marker)
    data, end = json.JSONDecoder().raw_decode(text, start)
    return data, start, end


def occupied_index():
    shapes = []

    def add_encoded(encoded):
        for vertices, lengths, _height, _raw in iter_blocks(encoded):
            poly = as_polygon(vertices, lengths)
            if poly is not None and not poly.is_empty:
                shapes.append(poly)

    for path in sorted(DIST.glob("*-buildings.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet.get("tiles") or []:
            for layer in ("skyline", "detail"):
                add_encoded(tile.get(layer))
    for path in sorted((DIST / "station-areas").glob("station-*.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet.get("tiles") or []:
            for layer in ("skyline", "detail"):
                add_encoded(tile.get(layer))
    terrain = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    add_encoded(terrain.get("buildings"))
    for tile in terrain.get("neighbourhoods") or []:
        add_encoded(tile.get("buildings"))
    for name in ("shaTin", "northernBuildings", "taiPo", "taiMeiTuk", "pakShekKok", "maOnShan"):
        for tile in terrain.get(name) or []:
            for layer in ("skyline", "detail"):
                add_encoded(tile.get(layer))
    return STRtree(shapes), terrain


def station_buffer():
    text = (DIST / "mtr-data.js").read_text(encoding="utf-8")
    stations, _start, _end = parse_const(text.split("const HarbourMtrData=", 1)[1] and text, "HarbourMtrData")
    # parse_const expects "const HarbourMtrData=". The file has that prefix.
    kot = stations["stations"]["KOT"]
    point = Point(kot["point"])
    area = point.buffer(500, quad_segs=48)
    for _ref, east, south in kot.get("exits") or []:
        area = unary_union([area, Point(east, south).buffer(200, quad_segs=32)])
    outline = None
    if kot.get("outline"):
        rings = kot["outline"]
        outline = Polygon(rings[0], rings[1:] if len(rings) > 1 else None)
        if not outline.is_valid:
            outline = make_valid(outline)
    return point, area, outline, kot


def packet_name(tile):
    col = math.floor(tile["x"] / 4500)
    row = math.floor(tile["z"] / 4500)
    return f"station-{col + 10}-{row + 10}"


def merge_roofs(tiles):
    grouped = {}
    for tile in tiles:
        grouped.setdefault(packet_name(tile), []).append(tile)
    manifest_text = (DIST / "station-areas.js").read_text(encoding="utf-8")
    manifest, _start, _end = parse_const(manifest_text, "HarbourStationAreas")
    by_name = {packet["name"]: packet for packet in manifest["packets"]}
    added = {}
    for name, fresh in grouped.items():
        meta = by_name.get(name)
        path = DIST / "station-areas" / f"{name}.json"
        if meta is None or not path.exists():
            raise SystemExit(f"Western roofs fall in {name}, which is not an existing station packet")
        packet = json.loads(path.read_text(encoding="utf-8"))
        before = sum(1 for tile in packet["tiles"] for layer in ("skyline", "detail")
                     for _ in iter_blocks(tile.get(layer)))
        by_key = {(tile["x"], tile["z"]): tile for tile in packet["tiles"]}
        for tile in fresh:
            current = by_key.get((tile["x"], tile["z"]))
            if current is None:
                packet["tiles"].append(tile)
                by_key[(tile["x"], tile["z"])] = tile
                continue
            import base64
            for layer in ("skyline", "detail"):
                current[layer] = base64.b64encode(
                    base64.b64decode(current.get(layer) or "") + base64.b64decode(tile.get(layer) or "")
                ).decode()
            left = [min(current["bounds"][0], tile["bounds"][0]), min(current["bounds"][1], tile["bounds"][1]),
                    max(current["bounds"][2], tile["bounds"][2]), max(current["bounds"][3], tile["bounds"][3]),
                    max(current["bounds"][4], tile["bounds"][4])]
            current["bounds"] = left
        fresh_chart = shatin_paths(fresh, max_south=None)
        index = {style: i for i, (style, _path) in enumerate(packet["chart"])}
        for style, drawing in fresh_chart:
            if style in index:
                packet["chart"][index[style]][1] += drawing
            else:
                packet["chart"].append([style, drawing])
                index[style] = len(packet["chart"]) - 1
        encoded = json.dumps(packet, separators=(",", ":")).encode()
        path.write_bytes(encoded)
        after = sum(1 for tile in packet["tiles"] for layer in ("skyline", "detail")
                    for _ in iter_blocks(tile.get(layer)))
        bounds = [float(value) for value in meta["bounds"]]
        for tile in fresh:
            bounds[0] = min(bounds[0], tile["bounds"][0])
            bounds[1] = min(bounds[1], tile["bounds"][1])
            bounds[2] = max(bounds[2], tile["bounds"][2])
            bounds[3] = max(bounds[3], tile["bounds"][3])
        version = sha256(encoded).hexdigest()[:12]
        src = f"station-areas/{name}.json?v={version}"
        pattern = re.compile(
            rf'(\{{"name":"{re.escape(name)}","bounds":)\[[^\]]*\](,"src":")[^"]+("\}})'
        )
        replacement = rf'\g<1>{json.dumps(bounds, separators=(",", ":"))}\g<2>{src}\g<3>'
        updated, count = pattern.subn(replacement, manifest_text, count=1)
        if count != 1:
            raise SystemExit(f"Could not update the manifest entry for {name}")
        manifest_text = updated
        added[name] = {"before": before, "after": after, "added": after - before, "src": src, "bounds": bounds}
    (DIST / "station-areas.js").write_text(manifest_text, encoding="utf-8")
    return added


def append_spaces(spaces, mask_bounds):
    path = DIST / "kowloon-buildings.json"
    raw = path.read_text(encoding="utf-8")
    roofs_before = raw
    marker = '"spaces":'
    start = raw.index(marker) + len(marker)
    current, end = json.JSONDecoder().raw_decode(raw, start)
    areas = list(current["areas"])
    paths = list(current["paths"])
    areas.extend(spaces["areas"])
    paths.extend(spaces["paths"])
    current["areas"] = areas
    current["paths"] = paths
    dumped = json.dumps(current, ensure_ascii=True, separators=(",", ":"))
    path.write_text(raw[:start] + dumped + raw[end:], encoding="utf-8")
    # Roof bytes live before the spaces object and must stay byte-for-byte.
    if path.read_text(encoding="utf-8")[:start] != roofs_before[:start]:
        raise SystemExit("Kowloon roof bytes changed while appending spaces")
    outdoors = DIST / "outdoors.js"
    text = outdoors.read_text(encoding="utf-8")
    old = "{name:'kowloon',bounds:[-5700,10800,1177,15100]}"
    if old not in text:
        raise SystemExit("Kowloon survey bounds were not the expected baseline")
    west, south, east, north = mask_bounds
    # North is the smaller southing. Keep the Kai Tak east edge where it is.
    left = min(-5700, math.floor(west) - 40)
    top = min(10800, math.floor(south) - 40)
    right = 1177
    bottom = 15100
    if right >= 1800:
        raise SystemExit("Kowloon packet would reach the Kowloon Bay probe")
    updated = "{name:'kowloon',bounds:[%d,%d,%d,%d]}" % (left, top, right, bottom)
    outdoors.write_text(text.replace(old, updated, 1), encoding="utf-8")
    return {"areas": len(spaces["areas"]), "paths": len(spaces["paths"]), "bounds": [left, top, right, bottom]}


def kind_for(tags):
    leisure = tags.get("leisure") or ""
    sport = (tags.get("sport") or "").split(";")[0]
    if leisure == "track":
        return SPORTS.get(sport, "running-track")
    if leisure in ("pitch", "playground"):
        return SPORTS.get(sport, "pitch")
    if tags.get("highway") in ("footway", "path", "pedestrian", "steps"):
        return "path"
    return None


def element_geom(element):
    coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
    if len(coords) < 2:
        return None
    tags = element.get("tags") or {}
    closed = coords[0] == coords[-1]
    if tags.get("leisure") and len(coords) >= 4:
        if not closed:
            coords = coords + [coords[0]]
        poly = Polygon(coords)
        if not poly.is_valid:
            poly = make_valid(poly)
        return poly
    if tags.get("highway"):
        return LineString(coords)
    return None


def to_lonlat(east, south):
    return TO_GEO.transform(ORIGIN[0] + east, ORIGIN[1] - south)


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    landmark_path = DIST / "landmark-data.js"
    landmark_text = landmark_path.read_text(encoding="utf-8")
    geometry, geo_start, geo_end = parse_const(landmark_text, "CampusGeometry")
    if "cityu" in geometry:
        raise SystemExit("CityU campus geometry is already present")
    relation = overpass(
        f"[out:json][timeout:120];\nrelation({RELATION});\nout geom;\n",
        cache / "relation-2817891.json",
    )["elements"][0]
    members = {member["ref"]: member for member in relation.get("members") or []}
    missing = [way for way in OUTERS if way not in members]
    if missing:
        raise SystemExit(f"Relation {RELATION} is missing Kowloon Tong outers {missing}")
    parts = []
    for way_id in OUTERS:
        poly = way_polygon(members[way_id])
        if poly is None:
            raise SystemExit(f"Way {way_id} did not make a polygon")
        parts.append(poly)
    mask = unary_union(parts)
    dropped_outers = []
    for member in relation.get("members") or []:
        if member.get("ref") in OUTERS:
            continue
        dropped_outers.append(member.get("ref"))
    station_point, coverage, station_outline, _kot = station_buffer()
    # Tight envelope of the Kowloon Tong outers, not the relation's Sha Tin outlier.
    minx, miny, maxx, maxy = mask.bounds
    pad = 80
    corners = [to_lonlat(minx - pad, miny - pad), to_lonlat(maxx + pad, maxy + pad)]
    min_lon = min(point[0] for point in corners)
    max_lon = max(point[0] for point in corners)
    min_lat = min(point[1] for point in corners)
    max_lat = max(point[1] for point in corners)
    if max_lat > 22.36 or max_lon > 114.20:
        raise SystemExit(f"Campus query envelope reached outside Kowloon Tong: {min_lon},{min_lat},{max_lon},{max_lat}")
    south, west, north, east = min_lat, min_lon, max_lat, max_lon
    osm_bbox = f"{south:.5f},{west:.5f},{north:.5f},{east:.5f}"
    extra_ids = (FESTIVAL_WALK, PARK_WAY, *STATION_WAYS, 185090443)
    grounds = overpass(f"""
[out:json][timeout:180];
(
  way(id:{",".join(str(way) for way in extra_ids)});
  way["highway"~"^(footway|path|pedestrian|steps)$"]({osm_bbox});
  way["leisure"~"^(pitch|playground|track)$"]({osm_bbox});
);
out geom;
""", cache / "cityu-grounds.json")
    by_id = {element["id"]: element for element in grounds["elements"] if element["type"] == "way"}
    exclude = []
    for way_id in (FESTIVAL_WALK, *STATION_WAYS):
        element = by_id.get(way_id)
        if element is None:
            raise SystemExit(f"Missing OSM way {way_id}")
        poly = way_polygon(element)
        if poly is not None:
            exclude.append(poly)
    if station_outline is not None and not station_outline.is_empty:
        exclude.append(station_outline)
    cut = unary_union(exclude).buffer(2)
    if mask.intersects(cut):
        mask = mask.difference(cut)
    mask = unary_union(polygons_of(make_valid(mask)))
    if mask.is_empty:
        raise SystemExit("Campus mask is empty after excluding Festival Walk and the station")
    prepare(mask)

    def outside(poly):
        if poly is None or poly.is_empty:
            return False
        return not mask.covers(poly.representative_point())

    festival = way_polygon(by_id[FESTIVAL_WALK])
    if not outside(festival):
        raise SystemExit("Festival Walk is still inside the campus mask")
    if mask.covers(station_point):
        raise SystemExit("Kowloon Tong station is still inside the campus mask")
    for way_id in STATION_WAYS:
        if not outside(way_polygon(by_id[way_id])):
            raise SystemExit(f"Station way {way_id} is still inside the campus mask")
    chak_on = way_polygon(by_id.get(185090443)) if by_id.get(185090443) else None
    if chak_on is not None and mask.covers(chak_on.representative_point()):
        raise SystemExit("Chak On Centre was included in the mask")

    bbox = f"{min_lon:.5f},{min_lat:.5f},{max_lon:.5f},{max_lat:.5f}"
    features = fetch_buildings(cache, "cityu-lands", bbox, WHERE, named=True)
    tree, terrain = occupied_index()
    supported = shoreline_sampler(terrain)
    fresh, colour_parts, names = [], [], []
    rejected = {"outside": 0, "overlap": 0, "water": 0, "ring": 0, "small": 0}
    west_of_station = 0
    inside_station = 0
    for feature in features:
        poly = local_polygon(feature)
        if poly is None or poly.area < MIN_PART:
            rejected["small"] += 1
            continue
        anchor = poly.representative_point()
        if not mask.covers(anchor):
            rejected["outside"] += 1
            continue
        for part in local_parts(feature["geometry"]):
            if not mask.covers(part.representative_point()):
                continue
            ring = as_ring(part)
            if ring is None or not js_inside(ring, part.representative_point().x, part.representative_point().y):
                rejected["ring"] += 1
                continue
            colour_parts.append(ring)
        name = (feature["properties"].get("BuildingNameEN") or "").strip()
        if name:
            names.append(name)
        if overlaps(tree, None, poly, 0.45):
            rejected["overlap"] += 1
            continue
        if not supported(poly):
            rejected["water"] += 1
            continue
        fresh.append(feature)
        if coverage.covers(anchor):
            inside_station += 1
        else:
            west_of_station += 1
    if not fresh:
        raise SystemExit("No missing Lands roofs inside the CityU mask")
    # The gap this batch fills is outside the station's 500 m / exit coverage.
    # A roof inside that coverage is only kept when the packets do not already draw it.
    tiles, count = bake(fresh, terrain, min_south=None, minimum_area=MIN_PART)
    styles = set()
    import base64
    import struct
    for tile in tiles:
        for layer in ("skyline", "detail"):
            data = base64.b64decode(tile.get(layer) or "")
            offset = 0
            while offset + 10 <= len(data):
                _height, style, rings, points, indices = struct.unpack_from("<5h", data, offset)
                styles.add(style)
                offset += 10 + rings * 2 + points * 4 + indices * 2
    if styles - {0, 1, 2}:
        raise SystemExit(f"CityU roofs used styles outside the station set: {sorted(styles)}")
    packet_added = merge_roofs(tiles)

    mask_rings, hole_rings = [], []
    for part in polygons_of(mask):
        ring = as_ring(part)
        if ring is None:
            raise SystemExit("Campus mask did not produce a closed ring")
        probe = part.representative_point()
        if not js_inside(ring, probe.x, probe.y):
            raise SystemExit("Campus mask ring failed the campus colour test")
        mask_rings.append(ring)
        for interior in part.interiors:
            hole = Polygon(interior)
            hole_ring = as_ring(hole) if hole.area > 30 else None
            if hole_ring and js_inside(hole_ring, hole.representative_point().x, hole.representative_point().y):
                hole_rings.append(hole_ring)
    main_parts = []
    for way_id in MAIN:
        main_parts.extend(polygons_of(way_polygon(members[way_id])))
    main = unary_union(main_parts).intersection(mask)
    focus = main.representative_point() if not main.is_empty else mask.representative_point()
    if not any(js_inside(ring, focus.x, focus.y) for ring in mask_rings):
        focus = Point(mask_rings[0][0])
    def coloured(x, y):
        # Holes punched for Festival Walk and the station veto the outer ring.
        if any(js_inside(ring, x, y) for ring in hole_rings):
            return False
        return any(js_inside(ring, x, y) for ring in mask_rings + colour_parts)

    halls = {
        "Alice Cheng Hall": Point(-3068, 10966),
        "Mong Man-wai Building": Point(-3125, 10974),
        "Fong Yun-wah Building": Point(-3168, 10930),
    }
    for label, point in halls.items():
        if not coloured(point.x, point.y):
            raise SystemExit(f"{label} is outside the campus colour mask")
    if coloured(station_point.x, station_point.y):
        raise SystemExit("Station point falls inside a colour ring")
    festival_point = festival.representative_point()
    if coloured(festival_point.x, festival_point.y):
        raise SystemExit("Festival Walk falls inside a colour ring")

    park_element = by_id.get(PARK_WAY)
    if park_element is None:
        raise SystemExit("Cornwall Street Park was not in the grounds response")
    park_poly = element_geom(park_element)
    park_local = way_polygon(park_element)
    if park_poly is None or park_local is None:
        raise SystemExit("Cornwall Street Park has no polygon")
    ground = unary_union([mask, park_local]).buffer(0)
    space_features = []
    space_features.append({
        "type": "Feature",
        "properties": {"kind": "park"},
        "geometry": {"type": "Polygon", "coordinates": [list(park_poly.exterior.coords)]},
    })
    kept_paths = 0
    skipped_paths = {"private": 0, "outside": 0, "short": 0}
    pitches = 0
    for element in grounds["elements"]:
        if element.get("type") != "way" or element.get("id") == PARK_WAY:
            continue
        tags = element.get("tags") or {}
        kind = kind_for(tags)
        if kind is None:
            continue
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("private", "no"):
            skipped_paths["private"] += 1
            continue
        geom = element_geom(element)
        if geom is None:
            continue
        if kind == "path":
            if not isinstance(geom, LineString):
                continue
            local = LineString([metres((point[0], point[1])) for point in geom.coords])
            if local.intersection(ground).is_empty:
                skipped_paths["outside"] += 1
                continue
            clipped = local.intersection(ground)
            for part in lines_of(clipped):
                rounded = []
                for east, south in simplify(list(part.coords), 3):
                    point = [round(east), round(south)]
                    if not rounded or rounded[-1] != point:
                        rounded.append(point)
                if len(rounded) < 2 or LineString(rounded).length < 12:
                    skipped_paths["short"] += 1
                    continue
                space_features.append({
                    "type": "Feature",
                    "properties": {"kind": "path"},
                    "geometry": {"type": "LineString", "coordinates": [to_lonlat(east, south) for east, south in rounded]},
                })
                kept_paths += 1
            continue
        coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
        local_pitch = local_ring_polygon(coords)
        if local_pitch is None or not ground.covers(local_pitch.representative_point()):
            continue
        area = local_pitch.area
        if not 80 <= area <= 20000:
            continue
        pitch = geom if geom.geom_type == "Polygon" else max(polygons_of(geom), key=lambda part: part.area)
        space_features.append({
            "type": "Feature",
            "properties": {"kind": kind},
            "geometry": {"type": "Polygon", "coordinates": [list(pitch.exterior.coords), *[list(ring.coords) for ring in pitch.interiors]]},
        })
        pitches += 1
    spaces = public_spaces(space_features)
    if not any(kind == "park" for kind, _rings in spaces["areas"]):
        raise SystemExit("Cornwall Street Park was not stored")
    space_summary = append_spaces(spaces, mask.bounds)

    cityu = {
        "point": [round(focus.x, 1), round(focus.y, 1)],
        "buildings": colour_parts,
        "mask": mask_rings,
        "holes": hole_rings,
        "paths": [],
    }
    # Insert the campus without reformatting the Science Park and CUHK rings.
    inserted = json.dumps({"cityu": cityu}, ensure_ascii=False, separators=(",", ":"))[1:-1]
    body = landmark_text[:geo_end - 1] + "," + inserted + landmark_text[geo_end - 1:]
    header = (
        "/* Campus rings in metres east/south of the chart origin. "
        "The original Science Park and University Mall footprints stay. "
        "Added rings are Lands Department building footprints, plus OpenStreetMap buildings the survey does not already cover, "
        "inside the named Hong Kong Science Park and CUHK estate polygons. "
        "City University of Hong Kong is coloured from the Kowloon Tong outers of OSM relation 2817891 "
        "(ways 35894254, 286007683, 286007887, 104251549 and 209941438) and the Lands Department footprints inside that mask. "
        "ODbL 1.0. Building outlines © HKSAR Government, Lands Department, via the CSDI Portal. */\n"
    )
    if body.startswith("/*"):
        body = header + body[body.index("*/") + 3:].lstrip("\n")
    landmark_path.write_text(body, encoding="utf-8")
    # Confirm the previous campuses were not reformatted.
    reread, _s, _e = parse_const(landmark_path.read_text(encoding="utf-8"), "CampusGeometry")
    if reread["science"]["buildings"] != geometry["science"]["buildings"] or reread["cuhk"]["buildings"] != geometry["cuhk"]["buildings"]:
        raise SystemExit("Science Park or CUHK rings changed")

    summary = {
        "bbox": bbox,
        "maskBounds": [round(value, 1) for value in mask.bounds],
        "focus": cityu["point"],
        "maskRings": len(mask_rings),
        "holes": len(hole_rings),
        "colourFootprints": len(colour_parts),
        "landsFetched": len(features),
        "freshRoofs": count,
        "westOfStationCoverage": west_of_station,
        "insideStationCoverageButMissing": inside_station,
        "styles": sorted(styles),
        "packets": packet_added,
        "namedLands": sorted(set(names)),
        "rejected": rejected,
        "droppedOuters": dropped_outers,
        "festivalWalk": [round(festival_point.x, 1), round(festival_point.y, 1)],
        "station": [station_point.x, station_point.y],
        "chakOn": None if chak_on is None else [round(chak_on.representative_point().x, 1), round(chak_on.representative_point().y, 1)],
        "park": [round(park_local.centroid.x, 1), round(park_local.centroid.y, 1), round(park_local.area)],
        "pitches": pitches,
        "paths": kept_paths,
        "pathsSkipped": skipped_paths,
        "spaces": space_summary,
        "hallsInside": {label: [point.x, point.y] for label, point in halls.items()},
    }
    (cache / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-cityu-cache"))
    build(parser.parse_args().cache)
