"""Colour four UGC campuses that are still thin beside CUHK and CityU.

Clips, and nothing outside them:

* Hong Kong Baptist University, Kowloon Tong only: Ho Sin Hang relation
  14282160, Baptist University Road relation 12494070, Shaw way 236995988,
  and the Jockey Club Academic Community Centre way 1216400249. Shek Mun,
  Tsuen Wan and Kai Tak stay in umbrella relation 15525646 and are left out.
* The Hong Kong Polytechnic University, Hung Hom main way 40271698. Way
  322833248 is kept only when it touches that outline. Hotel ICON, the West
  Kowloon campus and the Hung Hom Bay campus stay out.
* Lingnan University, the compact Fu Tei relation 2163777.
* The Education University of Hong Kong, Tai Po way 152567330. Its roofs are
  a new lazy packet: the campus sits north of the Tai Po town window.

Festival Walk, Kowloon Tong station, Hotel ICON and Chak On Centre are cut
out of every mask. New Lands roofs fill gaps only. Island, Central and the
Kowloon roof packets are not rewritten. CUHK and CityU rings are not rewritten.
"""
import json
import math
from pathlib import Path

from shapely import make_valid, prepare
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_campuses import as_ring, js_inside, local_parts, overpass
from bake_cbd import public_spaces
from bake_cityu import (
    element_geom,
    lines_of,
    local_ring_polygon,
    merge_roofs,
    occupied_index,
    packet_name,
    parse_const,
    polygons_of,
    station_buffer,
    to_lonlat,
    way_polygon,
)
from bake_outdoors import DIST, metres, simplify
from bake_shatin import bake
from bake_tolo import fetch_buildings, iter_blocks, local_polygon, overlaps, shoreline_sampler

WHERE = "Shape_Area >= 40 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
MIN_PART = 40
HKBU_RELATIONS = (14282160, 12494070)
HKBU_WAYS = (236995988, 1216400249)
# Umbrella 15525646 also contains these remote sites. They are not Kowloon Tong.
HKBU_REMOTE = (150102504, 970376135, 1341480382)
POLYU_MAIN = 40271698
POLYU_MAYBE = 322833248
POLYU_LEAVE = (121554924, 230480072, 149418448)  # Hotel ICON, West Kowloon, Hung Hom Bay
LINGNAN = 2163777
EDUHK = 152567330
FESTIVAL_WALK = 26448717
CHAK_ON = 185090443
STATION_WAYS = (186845719, 1395473362, 1395473363, 1395473364)
PATH_HIGHWAYS = ("footway", "path", "pedestrian", "steps")
SPORTS = {"soccer": "pitch", "basketball": "hardcourt", "tennis": "tennis",
          "athletics": "running-track", "running": "running-track"}
LANDS = ("Building layer © HKSAR Government, Lands Department, via the CSDI Portal. "
         "https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158")
OSM = "© OpenStreetMap contributors, ODbL 1.0"


def relation_mask(element):
    outers, inners = [], []
    for member in element.get("members") or []:
        if member.get("type") != "way":
            continue
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        if len(coords) < 4:
            continue
        if coords[0] != coords[-1]:
            coords = coords + [coords[0]]
        ring = [metres(point) for point in coords]
        (inners if member.get("role") == "inner" else outers).append(ring)
    parts = []
    for outer in outers:
        holes = []
        try:
            shell = Polygon(outer)
        except ValueError:
            continue
        if not shell.is_valid:
            shell = make_valid(shell)
        for inner in inners:
            hole = Polygon(inner)
            if hole.is_valid and shell.covers(hole.representative_point()):
                holes.append(inner)
        poly = Polygon(outer, holes) if holes else shell
        if not poly.is_valid:
            poly = make_valid(poly)
        parts.extend(polygons_of(poly))
    if not parts:
        raise SystemExit(f"Relation {element.get('id')} has no closed outer")
    return unary_union(parts)


def kind_for(tags):
    leisure = tags.get("leisure") or ""
    sport = (tags.get("sport") or "").split(";")[0]
    if leisure == "track" or (leisure == "pitch" and sport in ("athletics", "running")):
        return SPORTS.get(sport, "running-track")
    if leisure in ("pitch", "playground", "stadium"):
        return SPORTS.get(sport, "pitch")
    if leisure == "garden" or tags.get("landuse") in ("grass", "recreation_ground"):
        return "grounds"
    if leisure == "park":
        return "park"
    if tags.get("highway") in PATH_HIGHWAYS:
        return "path"
    return None


def lonlat_polygon(poly):
    rings = []
    for ring in (poly.exterior, *poly.interiors):
        coords = [list(to_lonlat(east, south)) for east, south in ring.coords]
        if len(coords) >= 4:
            rings.append(coords)
    if len(rings) < 1 or len(rings[0]) < 4:
        return None
    return {"type": "Polygon", "coordinates": rings}


def ring_list(poly):
    rings = []
    for part in polygons_of(poly):
        if part.area < MIN_PART:
            continue
        ring = as_ring(part)
        if ring is None:
            raise SystemExit("A campus ring failed the colour test")
        probe = part.representative_point()
        if not js_inside(ring, probe.x, probe.y):
            raise SystemExit("A campus ring does not contain its own interior")
        rings.append(ring)
    return rings


def existing_cover():
    text = (DIST / "landmark-data.js").read_text(encoding="utf-8")
    geometry, _start, _end = parse_const(text, "CampusGeometry")
    parts = []
    for key in ("science", "cuhk", "cityu"):
        for ring in geometry[key].get("buildings") or []:
            if len(ring) >= 4:
                parts.append(Polygon(ring))
        for ring in geometry[key].get("mask") or []:
            if len(ring) >= 4:
                parts.append(Polygon(ring))
    cover = unary_union(parts)
    if not cover.is_valid:
        cover = make_valid(cover)
    return geometry, cover


def roof_count(path):
    packet = json.loads(path.read_text(encoding="utf-8"))
    return sum(1 for tile in packet.get("tiles") or [] for layer in ("skyline", "detail")
               for _ in iter_blocks(tile.get(layer)))


def space_index(paths):
    mids, areas = [], []
    for path in paths:
        raw = path.read_text(encoding="utf-8")
        start = raw.index('"spaces":') + len('"spaces":')
        spaces, _end = json.JSONDecoder().raw_decode(raw, start)
        for kind, line in spaces.get("paths") or []:
            if kind == "path" and len(line) >= 2:
                mids.append(LineString(line).interpolate(0.5, normalized=True))
        for kind, rings in spaces.get("areas") or []:
            if rings and rings[0] and len(rings[0]) >= 4:
                areas.append((kind, Polygon(rings[0])))
    return mids, areas


def append_spaces(path, features):
    if not features:
        return {"areas": 0, "paths": 0}
    raw = path.read_text(encoding="utf-8")
    marker = '"spaces":'
    start = raw.index(marker) + len(marker)
    current, end = json.JSONDecoder().raw_decode(raw, start)
    added = public_spaces(features)
    before_areas, before_paths = len(current["areas"]), len(current["paths"])
    current["areas"].extend(added["areas"])
    current["paths"].extend(added["paths"])
    dumped = json.dumps(current, ensure_ascii=True, separators=(",", ":"))
    path.write_text(raw[:start] + dumped + raw[end:], encoding="utf-8")
    if path.read_text(encoding="utf-8")[:start] != raw[:start]:
        raise SystemExit(f"Roof bytes in {path.name} changed while appending grounds")
    return {"areas": len(current["areas"]) - before_areas, "paths": len(current["paths"]) - before_paths,
            "areaKinds": {}, "kept": added}


def collect_grounds(mask, elements, existing_mids, existing_areas):
    features = []
    counts = {"path": 0, "pitch": 0, "hardcourt": 0, "tennis": 0, "running-track": 0, "park": 0, "grounds": 0}
    skipped = {"private": 0, "outside": 0, "short": 0, "duplicate": 0, "huge": 0}
    campus_area = mask.area
    for element in elements:
        if element.get("type") != "way":
            continue
        tags = element.get("tags") or {}
        kind = kind_for(tags)
        if kind is None:
            continue
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("private", "no"):
            skipped["private"] += 1
            continue
        # The campus outline itself is not a park.
        if tags.get("amenity") in ("university", "college"):
            continue
        geom = element_geom(element)
        if geom is None:
            continue
        if kind == "path":
            if not isinstance(geom, LineString):
                continue
            local = LineString([metres((point[0], point[1])) for point in geom.coords])
            if local.intersection(mask).is_empty:
                skipped["outside"] += 1
                continue
            for part in lines_of(local.intersection(mask)):
                rounded = []
                for east, south in simplify(list(part.coords), 3):
                    point = [round(east), round(south)]
                    if not rounded or rounded[-1] != point:
                        rounded.append(point)
                if len(rounded) < 2 or LineString(rounded).length < 12:
                    skipped["short"] += 1
                    continue
                mid = LineString(rounded).interpolate(0.5, normalized=True)
                if any(mid.distance(other) < 6 for other in existing_mids):
                    skipped["duplicate"] += 1
                    continue
                features.append({
                    "type": "Feature",
                    "properties": {"kind": "path"},
                    "geometry": {"type": "LineString", "coordinates": [list(to_lonlat(east, south)) for east, south in rounded]},
                })
                existing_mids.append(mid)
                counts["path"] += 1
            continue
        coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
        local = local_ring_polygon(coords)
        if local is None or local.intersection(mask).is_empty:
            skipped["outside"] += 1
            continue
        piece = local.intersection(mask)
        piece = max(polygons_of(piece), key=lambda part: part.area, default=None)
        if piece is None:
            skipped["outside"] += 1
            continue
        if piece.area < local.area * 0.45:
            skipped["outside"] += 1
            continue
        limit = campus_area * 0.55
        lo, hi = (150, min(25000, limit)) if kind in ("park", "grounds") else (80, min(30000, limit))
        if not lo <= piece.area <= hi:
            skipped["huge"] += 1
            continue
        if any(kind == got and piece.representative_point().distance(other) < 18 for got, other in existing_areas):
            skipped["duplicate"] += 1
            continue
        geometry = lonlat_polygon(piece)
        if geometry is None:
            continue
        features.append({"type": "Feature", "properties": {"kind": kind}, "geometry": geometry})
        existing_areas.append((kind, piece))
        counts[kind] = counts.get(kind, 0) + 1
    return features, counts, skipped


def colour_and_gaps(features, mask, tree, supported):
    colour, fresh, names = [], [], []
    rejected = {"outside": 0, "overlap": 0, "water": 0, "ring": 0, "small": 0}
    for feature in features:
        poly = local_polygon(feature)
        if poly is None or poly.area < MIN_PART:
            rejected["small"] += 1
            continue
        if not mask.covers(poly.representative_point()):
            rejected["outside"] += 1
            continue
        kept_parts = []
        for part in local_parts(feature["geometry"]):
            if part.area < MIN_PART or not mask.covers(part.representative_point()):
                continue
            ring = as_ring(part)
            if ring is None or not js_inside(ring, part.representative_point().x, part.representative_point().y):
                rejected["ring"] += 1
                continue
            colour.append(ring)
            kept_parts.append(part)
        name = (feature["properties"].get("BuildingNameEN") or "").strip()
        if name and kept_parts:
            names.append(name)
        if not kept_parts:
            continue
        if overlaps(tree, None, poly, 0.45):
            rejected["overlap"] += 1
            continue
        if not supported(poly):
            rejected["water"] += 1
            continue
        fresh.append(feature)
    return colour, fresh, sorted(set(names)), rejected


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    geometry, cover = existing_cover()
    if any(key in geometry for key in ("hkbu", "polyu", "lingnan", "eduhk")):
        raise SystemExit("UGC campus geometry is already present")
    locks = {
        "island": roof_count(DIST / "island-buildings.json"),
        "cbd": roof_count(DIST / "cbd-buildings.json"),
        "kowloon": roof_count(DIST / "kowloon-buildings.json"),
        "tuen-mun": roof_count(DIST / "tuen-mun-buildings.json"),
    }
    if (locks["island"], locks["cbd"], locks["kowloon"]) != (4865, 6639, 6170):
        raise SystemExit(f"Roof locks are not the expected baseline: {locks}")

    ids = ",".join(str(value) for value in (
        *HKBU_RELATIONS, LINGNAN, *HKBU_WAYS, POLYU_MAIN, POLYU_MAYBE, *POLYU_LEAVE,
        EDUHK, FESTIVAL_WALK, CHAK_ON, *STATION_WAYS, *HKBU_REMOTE,
    ))
    elements = overpass(
        f"[out:json][timeout:180];\n(relation(id:{','.join(map(str, (*HKBU_RELATIONS, LINGNAN)))});\n"
        f"way(id:{ids}););\nout geom;\n",
        cache / "clips.json",
    )["elements"]
    by_key = {(element["type"], element["id"]): element for element in elements}

    def need(kind, ident):
        element = by_key.get((kind, ident))
        if element is None:
            raise SystemExit(f"Missing OSM {kind} {ident}")
        return element

    parts = [relation_mask(need("relation", ident)) for ident in HKBU_RELATIONS]
    for ident in HKBU_WAYS:
        poly = way_polygon(need("way", ident))
        if poly is None:
            raise SystemExit(f"HKBU way {ident} is not a polygon")
        parts.append(poly)
    hkbu = unary_union(parts)
    polyu = way_polygon(need("way", POLYU_MAIN))
    maybe = way_polygon(need("way", POLYU_MAYBE))
    if polyu is None or maybe is None:
        raise SystemExit("PolyU main outline is not a polygon")
    polyu_gap = round(polyu.distance(maybe), 2)
    polyu_included_maybe = polyu_gap <= 1
    if polyu_included_maybe:
        polyu = unary_union([polyu, maybe])
    lingnan = relation_mask(need("relation", LINGNAN))
    eduhk = way_polygon(need("way", EDUHK))
    if eduhk is None:
        raise SystemExit("EduHK way is not a polygon")

    cuts = []
    for ident in (FESTIVAL_WALK, CHAK_ON, *STATION_WAYS, *POLYU_LEAVE, *HKBU_REMOTE, POLYU_MAYBE):
        if ident == POLYU_MAYBE and polyu_included_maybe:
            continue
        element = by_key.get(("way", ident))
        if element is None:
            continue
        poly = way_polygon(element)
        if poly is not None:
            cuts.append(poly)
    _station_point, _coverage, station_outline, _kot = station_buffer()
    if station_outline is not None and not station_outline.is_empty:
        cuts.append(station_outline)
    # Siu Hong station sits just west of Lingnan. Keep its outline untinted.
    mtr_text = (DIST / "mtr-data.js").read_text(encoding="utf-8")
    stations, _s, _e = parse_const(mtr_text, "HarbourMtrData")
    siu_hong = stations["stations"]["SIH"]
    if siu_hong.get("outline"):
        siu_poly = Polygon(siu_hong["outline"][0], siu_hong["outline"][1:] if len(siu_hong["outline"]) > 1 else None)
        if not siu_poly.is_valid:
            siu_poly = make_valid(siu_poly)
        cuts.extend(polygons_of(siu_poly))
    forbidden = {
        "festivalWalk": way_polygon(need("way", FESTIVAL_WALK)).representative_point(),
        "kowloonTong": Point(stations["stations"]["KOT"]["point"]),
        "chakOn": way_polygon(need("way", CHAK_ON)).representative_point(),
        "hotelIcon": way_polygon(need("way", 121554924)).representative_point(),
        "polyuWest": way_polygon(need("way", 230480072)).representative_point(),
        "polyuBay": way_polygon(need("way", 149418448)).representative_point(),
        "hkbuShekMun": way_polygon(need("way", 150102504)).representative_point(),
        "hkbuTsuenWan": way_polygon(need("way", 970376135)).representative_point(),
        "hkbuKaiTak": way_polygon(need("way", 1341480382)).representative_point(),
        "siuHong": Point(siu_hong["point"]),
        "hungHomStation": Point(stations["stations"]["HUH"]["point"]),
    }
    if not polyu_included_maybe:
        forbidden["polyuDetached"] = maybe.representative_point()
    cut = unary_union(cuts).buffer(2)
    masks = {}
    for key, mask in (("hkbu", hkbu), ("polyu", polyu), ("lingnan", lingnan), ("eduhk", eduhk)):
        mask = mask.difference(cut).difference(cover.buffer(1))
        mask = unary_union([part for part in polygons_of(make_valid(mask)) if part.area >= 200])
        if mask.is_empty:
            raise SystemExit(f"{key} mask is empty after exclusions")
        prepare(mask)
        masks[key] = mask

    def covers(key, point):
        return masks[key].covers(point)

    for label, point in forbidden.items():
        owners = [key for key in masks if covers(key, point)]
        if owners:
            raise SystemExit(f"{label} is inside {owners}")

    # Lingnan must stay out of the Gold Coast and Hung Shui Kiu windows.
    detail_text = (DIST / "territory-detail.js").read_text(encoding="utf-8")
    detail, _s, _e = parse_const(detail_text, "HarbourTerritoryDetail")
    lingnan_box = Polygon([
        (masks["lingnan"].bounds[0], masks["lingnan"].bounds[1]),
        (masks["lingnan"].bounds[2], masks["lingnan"].bounds[1]),
        (masks["lingnan"].bounds[2], masks["lingnan"].bounds[3]),
        (masks["lingnan"].bounds[0], masks["lingnan"].bounds[3]),
    ])
    for survey in detail["surveys"]:
        if survey["name"] not in ("gold-coast", "hung-shui-kiu"):
            continue
        left, top, right, bottom = survey["bounds"]
        window = Polygon([(left, top), (right, top), (right, bottom), (left, bottom)])
        if lingnan_box.intersects(window):
            raise SystemExit(f"Lingnan bounds meet the {survey['name']} window")

    tree, terrain = occupied_index()
    supported = shoreline_sampler(terrain)
    campus_payload = {}
    fresh_tiles = []
    eduhk_tiles = None
    summaries = {}
    all_features_by_packet = {"kowloon": [], "tuen-mun": [], "eduhk": []}
    mids, areas = space_index([
        DIST / "kowloon-buildings.json",
        DIST / "cbd-buildings.json",
        DIST / "tuen-mun-buildings.json",
    ])

    for key, mask in masks.items():
        minx, miny, maxx, maxy = mask.bounds
        pad = 60
        corners = [to_lonlat(minx - pad, miny - pad), to_lonlat(maxx + pad, maxy + pad)]
        min_lon, max_lon = min(p[0] for p in corners), max(p[0] for p in corners)
        min_lat, max_lat = min(p[1] for p in corners), max(p[1] for p in corners)
        bbox = f"{min_lon:.5f},{min_lat:.5f},{max_lon:.5f},{max_lat:.5f}"
        osm_bbox = f"{min_lat:.5f},{min_lon:.5f},{max_lat:.5f},{max_lon:.5f}"
        grounds = overpass(f"""
[out:json][timeout:180];
(
  way["highway"~"^(footway|path|pedestrian|steps)$"]({osm_bbox});
  way["leisure"~"^(pitch|playground|track|park|garden|stadium)$"]({osm_bbox});
  way["landuse"~"^(grass|recreation_ground)$"]({osm_bbox});
  node["place"~"^(suburb|quarter|neighbourhood|town|village)$"]({osm_bbox});
);
out geom;
""", cache / f"{key}-grounds.json")
        lands = fetch_buildings(cache, f"{key}-lands", bbox, WHERE, named=True)
        colour, fresh, names, rejected = colour_and_gaps(lands, mask, tree, supported)
        if not colour:
            raise SystemExit(f"No Lands footprints inside the {key} mask")
        tiles, count = ([], 0)
        if fresh:
            tiles, count = bake(fresh, terrain, min_south=None, minimum_area=MIN_PART)
        packet_names = sorted({packet_name(tile) for tile in tiles})
        features, ground_counts, skipped = collect_grounds(mask, grounds["elements"], mids, areas)
        places = []
        for element in grounds["elements"]:
            if element.get("type") != "node":
                continue
            tags = element.get("tags") or {}
            if not mask.covers(Point(metres((element["lon"], element["lat"])))):
                continue
            places.append({
                "name": tags.get("name:en") or tags.get("name"),
                "zh": tags.get("name:zh-Hant") or tags.get("name:zh"),
                "place": tags.get("place"),
            })
        # A multipolygon's interior point can land on a small outer. Aim at the largest part.
        focus = max(polygons_of(mask), key=lambda part: part.area).representative_point()
        # Concave footprints put their vertex average a few metres outside the clip.
        # The colour mask grows by that much. Grounds and new roofs stay on the tight clip.
        mask_rings = ring_list(mask.buffer(16))
        hole_rings = []
        for part in polygons_of(mask):
            for interior in part.interiors:
                hole = Polygon(interior)
                if hole.area <= 30:
                    continue
                ring = as_ring(hole)
                if ring and js_inside(ring, hole.representative_point().x, hole.representative_point().y):
                    hole_rings.append(ring)
        if not any(js_inside(ring, focus.x, focus.y) for ring in mask_rings):
            raise SystemExit(f"{key} focus is outside its mask rings")
        campus_payload[key] = {
            "point": [round(focus.x, 1), round(focus.y, 1)],
            "buildings": colour,
            "mask": mask_rings,
            "holes": hole_rings,
            "paths": [],
        }
        if key == "eduhk":
            if count < 12:
                raise SystemExit(f"EduHK kept only {count} roofs; the lazy packet needs a real fill")
            eduhk_tiles = tiles
        else:
            fresh_tiles.extend(tiles)
        target = "tuen-mun" if key == "lingnan" else ("eduhk" if key == "eduhk" else "kowloon")
        all_features_by_packet[target].extend(features)
        summaries[key] = {
            "bbox": bbox,
            "maskBounds": [round(value, 1) for value in mask.bounds],
            "maskArea": round(mask.area),
            "focus": campus_payload[key]["point"],
            "maskRings": len(mask_rings),
            "holes": len(hole_rings),
            "colourFootprints": len(colour),
            "landsFetched": len(lands),
            "freshRoofs": count,
            "packets": packet_names,
            "namedLands": names,
            "rejected": rejected,
            "grounds": ground_counts,
            "groundsSkipped": skipped,
            "placeNodesInside": places,
            "spaceTarget": target,
        }

    # A detached PolyU way must not have been painted.
    summaries["polyu"]["adjacentWay322833248"] = {
        "distanceMetres": polyu_gap,
        "included": polyu_included_maybe,
    }
    for key, point in (
        ("hkbu", Point(-3068, 10966)),
        ("cityu-hall", Point(-3125, 10974)),
    ):
        pass
    # CityU halls stay CityU because their rings are unchanged and checked first.
    def tinted(key, x, y):
        if any(js_inside(ring, x, y) for ring in campus_payload[key]["holes"]):
            return False
        return any(js_inside(ring, x, y) for ring in campus_payload[key]["buildings"] + campus_payload[key]["mask"])

    for label, point in forbidden.items():
        painted = [key for key in campus_payload if tinted(key, point.x, point.y)]
        if painted:
            raise SystemExit(f"{label} picks up a campus tint {painted}")
    for key, point in (("science", (694.3, 961.6)), ("cuhk", (258.2, 1793.2)), ("cityu", (-3068, 10966))):
        if any(tinted(name, point[0], point[1]) for name in campus_payload):
            raise SystemExit(f"Existing {key} point would be repainted")

    added_packets = merge_roofs(fresh_tiles) if fresh_tiles else {}
    space_added = {}
    for name, features in all_features_by_packet.items():
        if name == "eduhk":
            continue
        space_added[name] = append_spaces(DIST / f"{name}-buildings.json", features)

    eduhk_features = all_features_by_packet["eduhk"]
    if eduhk_tiles is None:
        raise SystemExit("EduHK produced no roof tiles")
    from bake_outdoors import shatin_paths
    eduhk_spaces = public_spaces(eduhk_features)
    left = min(tile["bounds"][0] for tile in eduhk_tiles)
    top = min(tile["bounds"][1] for tile in eduhk_tiles)
    right = max(tile["bounds"][2] for tile in eduhk_tiles)
    bottom = max(tile["bounds"][3] for tile in eduhk_tiles)
    # Keep the load window on the roofs, with a few metres of slack.
    eduhk_bounds = [math.floor(left), math.floor(top), math.ceil(right), math.ceil(bottom)]
    probes = (
        ("science-park", 759, 883, 1800),
        ("kowloon-bay", 2100, 13600, 300),
        ("airport", -29546, 13833, 1000),
        ("mong-kok", -3708, 12886, 1000),
        ("cyberport", -7619, 19285, 700),
        ("yuen-long", -18386, -1030, 800),
        ("tuen-mun", -23781, 4837, 800),
        ("tsing-yi", -10212, 8764, 800),
    )
    collisions = [name for name, x, z, margin in probes
                  if x + margin >= eduhk_bounds[0] and x - margin <= eduhk_bounds[2]
                  and z + margin >= eduhk_bounds[1] and z - margin <= eduhk_bounds[3]]
    if collisions:
        raise SystemExit(f"EduHK window collides with probes {collisions}")
    packet = {
        "source": LANDS,
        "tiles": eduhk_tiles,
        "chart": shatin_paths(eduhk_tiles, max_south=None),
        "spaces": eduhk_spaces,
    }
    (DIST / "eduhk-buildings.json").write_text(json.dumps(packet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    path_count = sum(1 for kind, _line in eduhk_spaces["paths"] if kind == "path")
    pier_count = sum(1 for kind, _rings in eduhk_spaces["areas"] if kind == "pier")
    park_count = sum(1 for kind, _rings in eduhk_spaces["areas"] if kind == "park")
    survey = {"name": "eduhk", "bounds": eduhk_bounds, "roofs": summaries["eduhk"]["freshRoofs"],
              "paths": path_count, "piers": pier_count, "parks": park_count}
    end = detail_text.index('],"places":')
    detail_text = detail_text[:end] + "," + json.dumps(survey, ensure_ascii=False, separators=(",", ":")) + detail_text[end:]
    (DIST / "territory-detail.js").write_text(detail_text, encoding="utf-8")

    # Kowloon Tong's northern HKBU block sits just above the CityU frame.
    outdoors = (DIST / "outdoors.js").read_text(encoding="utf-8")
    old_bounds = "{name:'kowloon',bounds:[-5700,10444,1177,15100]}"
    if old_bounds not in outdoors:
        raise SystemExit("Kowloon survey bounds were not the expected baseline")
    north = min(10444, math.floor(masks["hkbu"].bounds[1]) - 40)
    if 1177 >= 1800:
        raise SystemExit("Kowloon packet would reach the Kowloon Bay probe")
    new_bounds = "{name:'kowloon',bounds:[-5700,%d,1177,15100]}" % north
    outdoors = outdoors.replace(old_bounds, new_bounds, 1)
    (DIST / "outdoors.js").write_text(outdoors, encoding="utf-8")

    landmark_path = DIST / "landmark-data.js"
    landmark_text = landmark_path.read_text(encoding="utf-8")
    _geometry, _geo_start, geo_end = parse_const(landmark_text, "CampusGeometry")
    inserted = json.dumps(campus_payload, ensure_ascii=False, separators=(",", ":"))[1:-1]
    body = landmark_text[:geo_end - 1] + "," + inserted + landmark_text[geo_end - 1:]
    note = ("Hong Kong Baptist University (Kowloon Tong relations 14282160 and 12494070, "
            "ways 236995988 and 1216400249), The Hong Kong Polytechnic University (Hung Hom way 40271698), "
            "Lingnan University (relation 2163777) and The Education University of Hong Kong (way 152567330) "
            "are coloured from those OpenStreetMap outlines and the Lands Department footprints inside them. ")
    body = body.replace("ODbL 1.0. Building outlines", note + "ODbL 1.0. Building outlines", 1)
    landmark_path.write_text(body, encoding="utf-8")
    reread, _s, _e = parse_const(landmark_path.read_text(encoding="utf-8"), "CampusGeometry")
    if reread["science"]["buildings"] != geometry["science"]["buildings"] or reread["cuhk"]["buildings"] != geometry["cuhk"]["buildings"] or reread["cityu"]["buildings"] != geometry["cityu"]["buildings"]:
        raise SystemExit("Science Park, CUHK or CityU rings changed")

    after = {name: roof_count(DIST / f"{name}-buildings.json") for name in locks}
    if after != locks:
        raise SystemExit(f"Locked roof packets changed: before {locks} after {after}")
    index = (DIST / "index.html").read_text(encoding="utf-8")
    tag = '<script type="application/json" data-src="eduhk-buildings.json" id="offline-eduhk"></script>\n'
    needle = "<!-- offline-station-areas -->"
    if "offline-eduhk" not in index:
        if needle not in index:
            raise SystemExit("Could not find the station-area placeholder in index.html")
        index = index.replace(needle, tag + needle, 1)
        (DIST / "index.html").write_text(index, encoding="utf-8")
    offline = Path(__file__).resolve().parent / "build_offline.py"
    offline_text = offline.read_text(encoding="utf-8")
    if '"eduhk"' not in offline_text:
        offline_text = offline_text.replace(
            '"mui-wo", "mai-po"):',
            '"mui-wo", "mai-po", "eduhk"):',
            1,
        )
        offline.write_text(offline_text, encoding="utf-8")

    summary = {
        "locks": after,
        "kowloonBounds": new_bounds,
        "packets": added_packets,
        "spaces": {name: {key: value for key, value in item.items() if key != "kept"} for name, item in space_added.items()},
        "eduhk": survey,
        "campuses": summaries,
        "forbidden": {label: [round(point.x, 1), round(point.y, 1)] for label, point in forbidden.items()},
    }
    (cache / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-ugc-cache"))
    build(parser.parse_args().cache)
