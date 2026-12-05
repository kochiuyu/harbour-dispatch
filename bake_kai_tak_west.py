"""Fill the thin Kai Tak runway and the West Kowloon waterfront from surveyed sources.

West Kowloon Cultural District, the High Speed Rail station and Kowloon Station
are already in the CBD packet (M+, the Palace Museum, Xiqu Centre, Freespace,
Elements, the ICC and The Cullinan). What still reads as empty ground is the
Art Park, Nursery Park and the mapped paths across them. Those come from
OpenStreetMap. No new West Kowloon roofs are added: the Lands Department
window only has a handful of sub-110 m² scraps left, and they are not the
cultural district.

Kai Tak Stadium, the arena, the malls, the cruise terminal's main roof and the
station-side towers (One Kai Tak, Cullinan Sky) are already drawn. The former
runway south of the sports park is not. This bake adds Lands Department
footprints there — Cullinan Harbour, Double Coast, Miami Quay, One Victoria,
The Pavilia Forest and the blocks between them — and OpenStreetMap grounds for
the sports park, Metro Park, the promenade and the cruise-terminal park.

Roofs use the existing harbour styles (low, tower, podium). Nothing new is
pinned to the Palace Museum or stadium styles. Choi Wan, Kwun Tong and the
older Kowloon City street blocks stay out of this window.

    python bake_kai_tak_west.py
"""
import json
import re
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

from bake_cbd import public_spaces
from bake_outdoors import DIST, metres, shatin_paths
from bake_shatin import bake
from bake_tolo import (
    as_polygon,
    fetch_buildings,
    iter_blocks,
    local_polygon,
    overlaps,
    overpass,
    shoreline_sampler,
)

# Former runway and the blocks built on it, south of Kai Tak Sports Park.
# West of the Kwun Tong waterfront and east of the older To Kwa Wan streets.
RUNWAY = "114.196,22.303,114.216,22.323"
WHERE = "Shape_Area >= 40 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
BASE_KOWLOON = 6083
WK_BOX = box(114.153, 22.296, 114.167, 22.3045)
KT_BOX = box(114.196, 22.305, 114.214, 22.326)
# Kowloon Park sits just east of the West Kowloon box. It is merged on its own
# and is no longer name-blocked, so the lawn is not dropped with the other denies.
KP_BOX = box(114.1675, 22.2975, 114.1735, 22.3040)
DENY = re.compile(
    r"kwun tong|ngau tau kok|hoi bun|lam wah|zero carbon|green@|kowloon bay|"
    r"sitting-out|wang tai|lam fook|lam hing|sheung yuet|wai yip|tai yip|"
    r"king george|jordan valley",
    re.I,
)
ROAD_NAME = re.compile(r"\b(road|street|lane)\b", re.I)
GREENWAY = re.compile(r"greenway|promenade", re.I)
SPORTS = {"soccer": "pitch", "basketball": "hardcourt", "tennis": "tennis",
          "athletics": "running-track", "running": "running-track"}
ORDER = {"park": 0, "pitch": 1, "hardcourt": 2, "tennis": 3, "running-track": 4, "path": 5}


def occupied_index():
    shapes = []
    for name in ("cbd", "kowloon", "island"):
        packet = json.loads((DIST / f"{name}-buildings.json").read_text(encoding="utf-8"))
        for tile in packet["tiles"]:
            for layer in ("skyline", "detail"):
                for vertices, lengths, _height, _raw in iter_blocks(tile.get(layer)):
                    poly = as_polygon(vertices, lengths)
                    if poly is not None and not poly.is_empty:
                        shapes.append(poly)
    for path in (DIST / "station-areas").glob("station-*.json"):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet["tiles"]:
            for layer in ("skyline", "detail"):
                for vertices, lengths, _height, _raw in iter_blocks(tile.get(layer)):
                    poly = as_polygon(vertices, lengths)
                    if poly is not None and not poly.is_empty:
                        shapes.append(poly)
    return STRtree(shapes)


def roof_count(packet):
    total = 0
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            total += sum(1 for _ in iter_blocks(tile.get(layer)))
    return total


def element_geometry(element):
    tags = element.get("tags") or {}
    if element["type"] == "way":
        coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
        if len(coords) < 2:
            return None
        if tags.get("leisure") and len(coords) >= 4:
            if coords[0] != coords[-1]:
                coords = coords + [coords[0]]
            return Polygon(coords)
        if tags.get("highway"):
            return LineString(coords)
        return None
    outers, inners = [], []
    for member in element.get("members") or []:
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        if len(coords) < 4:
            continue
        if coords[0] != coords[-1]:
            coords = coords + [coords[0]]
        (inners if member.get("role") == "inner" else outers).append(coords)
    polys = []
    for outer in outers:
        shell = Polygon(outer)
        if not shell.is_valid:
            shell = shell.buffer(0)
        holes = []
        for ring in inners:
            try:
                if shell.covers(Point(ring[0])):
                    holes.append(ring)
            except Exception:
                continue
        piece = Polygon(outer, holes) if holes else shell
        if not piece.is_valid:
            piece = piece.buffer(0)
        polys.extend(polygons_of(piece))
    if not polys:
        return None
    try:
        return unary_union(polys)
    except Exception:
        valid = [poly.buffer(0) for poly in polys if not poly.is_empty]
        try:
            return unary_union(valid)
        except Exception:
            return valid[0] if valid else None


def polygons_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom]
    if geom.geom_type == "MultiPolygon":
        return [part for part in geom.geoms if not part.is_empty]
    if geom.geom_type == "GeometryCollection":
        found = []
        for part in geom.geoms:
            found.extend(polygons_of(part))
        return found
    return []


def lines_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type == "MultiLineString":
        return [part for part in geom.geoms if not part.is_empty]
    if geom.geom_type == "GeometryCollection":
        found = []
        for part in geom.geoms:
            found.extend(lines_of(part))
        return found
    return []


def local_area(poly):
    rings = [poly.exterior, *poly.interiors]
    local = Polygon(
        [metres(point) for point in rings[0].coords],
        [[metres(point) for point in ring.coords] for ring in rings[1:]],
    )
    if not local.is_valid:
        local = local.buffer(0)
    return local.area if local.geom_type == "Polygon" else sum(
        part.area for part in getattr(local, "geoms", []) if part.geom_type == "Polygon")


def kind_for(tags):
    leisure = tags.get("leisure") or ""
    sport = (tags.get("sport") or "").split(";")[0]
    if leisure == "track":
        if sport in ("cycling", "bicycle"):
            return "path"
        return SPORTS.get(sport, "running-track")
    if leisure in ("pitch", "playground"):
        return SPORTS.get(sport, "pitch")
    if leisure in ("park", "garden"):
        return "park"
    if tags.get("highway") in ("footway", "path", "pedestrian", "cycleway", "steps"):
        return "path"
    return None


def keep_space(tags, centroid, region):
    name = tags.get("name:en") or tags.get("name") or ""
    if region is KP_BOX:
        return KP_BOX.covers(centroid)
    if DENY.search(name):
        return False
    if region is WK_BOX:
        return WK_BOX.covers(centroid)
    if not KT_BOX.covers(centroid):
        return False
    # The Kwun Tong shore shares this latitude. Keep Kai Tak names, and unnamed
    # or Kai-Tak-side grounds west of the channel.
    if centroid.x > 114.211 and not re.search(r"kai tak|cruise terminal|metro park|shing fung", name, re.I):
        return False
    return True


def collect_spaces(elements, region):
    parks, pitches, paths = [], [], []
    for element in elements:
        tags = element.get("tags") or {}
        if tags.get("tunnel") == "yes" or tags.get("area") == "yes" and tags.get("highway"):
            continue
        kind = kind_for(tags)
        if kind is None:
            continue
        geom = element_geometry(element)
        if geom is None:
            continue
        try:
            centroid = geom.representative_point()
        except Exception:
            continue
        name = tags.get("name:en") or tags.get("name") or ""
        if kind != "path":
            if not keep_space(tags, centroid, region):
                continue
            clipped = geom.intersection(region)
            for part in polygons_of(clipped):
                if not part.is_valid:
                    part = part.buffer(0)
                for piece in polygons_of(part):
                    area = local_area(piece)
                    limit = (200, 700000) if kind == "park" else (120, 80000)
                    if not limit[0] <= area <= limit[1]:
                        continue
                    if kind == "park":
                        parks.append((name or kind, piece))
                    else:
                        pitches.append((kind, piece))
            continue
        # A mapped cycle circuit is a closed leisure=track, not a highway line.
        if geom.geom_type != "LineString" and geom.geom_type != "MultiLineString":
            geom = unary_union([LineString(piece.exterior.coords) for piece in polygons_of(geom)])
        if ROAD_NAME.search(name) and not GREENWAY.search(name):
            continue
        if tags.get("highway") not in ("footway", "path", "pedestrian", "cycleway", "steps") and tags.get("leisure") != "track":
            continue
        named_promenade = bool(GREENWAY.search(name)) and region.covers(centroid)
        paths.append((geom, named_promenade))
    ground = unary_union([poly for _name, poly in parks] + [poly for _kind, poly in pitches])
    if not ground.is_empty:
        ground = ground.buffer(0.00012)
    kept_paths = []
    for geom, named in paths:
        if named:
            chosen = geom
        elif ground.is_empty:
            continue
        else:
            chosen = geom.intersection(ground)
        for part in lines_of(chosen):
            local = LineString([metres(point) for point in part.coords])
            if local.length < 18:
                continue
            kept_paths.append((local.length, part.simplify(0.000012)))
    kept_paths.sort(key=lambda item: item[0], reverse=True)
    features = []
    for name, poly in parks:
        features.append(feature_from("park", poly))
    for kind, poly in pitches:
        features.append(feature_from(kind, poly))
    for _length, geom in kept_paths[:320]:
        features.append({"type": "Feature", "properties": {"kind": "path"},
                         "geometry": {"type": "LineString", "coordinates": [list(point) for point in geom.coords]}})
    features.sort(key=lambda feature: ORDER[feature["properties"]["kind"]])
    spaces = public_spaces(features)
    summary = {
        "parks": [(name, round(local_area(poly))) for name, poly in parks],
        "pitches": len(pitches),
        "paths": sum(1 for kind, _points in spaces["paths"] if kind == "path"),
        "areas": len(spaces["areas"]),
    }
    return spaces, summary


def feature_from(kind, poly):
    rings = [list(poly.exterior.coords), *[list(ring.coords) for ring in poly.interiors]]
    return {"type": "Feature", "properties": {"kind": kind},
            "geometry": {"type": "Polygon", "coordinates": rings}}


def merge_tiles(packet, fresh_tiles):
    by_key = {(tile["x"], tile["z"]): tile for tile in packet["tiles"]}
    for tile in fresh_tiles:
        key = (tile["x"], tile["z"])
        current = by_key.get(key)
        if current is None:
            packet["tiles"].append(tile)
            by_key[key] = tile
            continue
        for layer in ("skyline", "detail"):
            import base64
            current[layer] = base64.b64encode(
                base64.b64decode(current.get(layer) or "") + base64.b64decode(tile.get(layer) or "")
            ).decode()
        left = [min(current["bounds"][0], tile["bounds"][0]), min(current["bounds"][1], tile["bounds"][1]),
                max(current["bounds"][2], tile["bounds"][2]), max(current["bounds"][3], tile["bounds"][3]),
                max(current["bounds"][4], tile["bounds"][4])]
        current["bounds"] = left
    packet["chart"] = shatin_paths(packet["tiles"], max_south=None)


def expand_kowloon_bounds(packet):
    left = min(-5700, min(tile["bounds"][0] for tile in packet["tiles"]))
    top = min(10800, min(tile["bounds"][1] for tile in packet["tiles"]))
    right = max(100, max(tile["bounds"][2] for tile in packet["tiles"]))
    bottom = max(15100, max(tile["bounds"][3] for tile in packet["tiles"]))
    # The Kowloon Bay camera probe at x=2100 with a 300 m margin must not start
    # loading this packet. 1800 is that probe's near edge.
    if right >= 1800:
        raise SystemExit(f"Kowloon packet would reach the Kowloon Bay probe (right={right})")
    path = DIST / "outdoors.js"
    text = path.read_text(encoding="utf-8")
    old = "{name:'kowloon',bounds:[-5700,10800,100,15100]}"
    new = "{name:'kowloon',bounds:[%d,%d,%d,%d]}" % (left, top, right, bottom)
    if old not in text:
        raise SystemExit("Kowloon survey bounds were not the expected baseline")
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
    return [left, top, right, bottom]


def fresh_runway(features, tree, supported):
    west, south, east, north = (float(part) for part in RUNWAY.split(","))
    corners = [metres((west, south)), metres((east, north))]
    region = box(min(p[0] for p in corners), min(p[1] for p in corners),
                 max(p[0] for p in corners), max(p[1] for p in corners))
    kept, names = [], []
    for feature in features:
        poly = local_polygon(feature)
        if poly is None or poly.area < 40 or not region.covers(poly.centroid):
            continue
        if overlaps(tree, None, poly, 0.45):
            continue
        if not supported(poly):
            continue
        props = feature["properties"]
        height = props["TopHeight"] - props["BaseHeight"]
        if height >= 150:
            raise SystemExit(f"Unexpected skyline pin in the runway window: {props.get('BuildingNameEN')}")
        kept.append(feature)
        if props.get("BuildingNameEN"):
            names.append(props["BuildingNameEN"])
    return kept, sorted(set(names))


def main():
    cache = Path("/tmp/harbour-survey-cache")
    cache.mkdir(parents=True, exist_ok=True)
    kowloon_path = DIST / "kowloon-buildings.json"
    cbd_path = DIST / "cbd-buildings.json"
    kowloon = json.loads(kowloon_path.read_text(encoding="utf-8"))
    cbd = json.loads(cbd_path.read_text(encoding="utf-8"))
    if roof_count(kowloon) != BASE_KOWLOON or kowloon.get("spaces") or cbd.get("spaces"):
        raise SystemExit("Kai Tak / West Kowloon fill already applied")
    terrain = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    features = fetch_buildings(cache, "kai-tak-runway", RUNWAY, WHERE)
    tree = occupied_index()
    kept, names = fresh_runway(features, tree, shoreline_sampler(terrain))
    if len(kept) < 40:
        raise SystemExit(f"Only {len(kept)} fresh runway roofs; expected the surveyed new-town blocks")
    tiles, count = bake(kept, terrain, min_south=None, minimum_area=35, podium_style=3, vary_towers=True)
    styles = set()
    import struct
    for tile in tiles:
        for layer in ("skyline", "detail"):
            data = __import__("base64").b64decode(tile.get(layer) or "")
            offset = 0
            while offset + 4 <= len(data):
                _height, style, rings, points, indices = struct.unpack_from("<5h", data, offset)
                styles.add(style)
                offset += 10 + rings * 2 + points * 4 + indices * 2
    if not styles or styles - {0, 2, 3, 4, 12, 13, 14}:
        raise SystemExit(f"Runway roofs used styles outside the harbour set: {sorted(styles)}")
    merge_tiles(kowloon, tiles)
    added = roof_count(kowloon) - BASE_KOWLOON
    if added != count:
        raise SystemExit(f"Merged {added} roofs but baked {count}")

    query = """
[out:json][timeout:90];
(
  way["leisure"~"^(park|garden|pitch|track|playground)$"](22.295,114.151,22.305,114.168);
  relation["leisure"~"^(park|garden)$"](22.295,114.151,22.305,114.168);
  way["highway"~"^(footway|path|pedestrian|cycleway|steps)$"](22.295,114.151,22.305,114.168);
  way["leisure"~"^(park|garden|pitch|track|playground)$"](22.304,114.195,22.327,114.216);
  relation["leisure"~"^(park|garden)$"](22.304,114.195,22.327,114.216);
  way["highway"~"^(footway|path|pedestrian|cycleway|steps)$"](22.304,114.195,22.327,114.216);
);
out geom;
"""
    elements = overpass(query, cache / "wk-kt-spaces.json")["elements"]
    cbd["spaces"], wk_summary = collect_spaces(elements, WK_BOX)
    kowloon["spaces"], kt_summary = collect_spaces(elements, KT_BOX)
    if wk_summary["areas"] < 2 or kt_summary["areas"] < 2:
        raise SystemExit(f"Public grounds missing: {wk_summary} {kt_summary}")
    bounds = expand_kowloon_bounds(kowloon)
    kowloon_path.write_text(json.dumps(kowloon, separators=(",", ":")), encoding="utf-8")
    cbd_path.write_text(json.dumps(cbd, separators=(",", ":")), encoding="utf-8")
    summary = {
        "runwayBbox": RUNWAY,
        "fetched": len(features),
        "freshRecords": len(kept),
        "addedRoofs": added,
        "kowloonRoofs": roof_count(kowloon),
        "styles": sorted(styles),
        "names": names,
        "bounds": bounds,
        "westKowloonSpaces": wk_summary,
        "kaiTakSpaces": kt_summary,
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))


def tag_dict(tags):
    return {tag.k: tag.v for tag in tags}


def ring_points(ring):
    points = [{"lon": node.lon, "lat": node.lat} for node in ring if node.location.valid()]
    if len(points) >= 2 and points[0] != points[-1]:
        points.append(dict(points[0]))
    return points


def kowloon_park_elements(pbf):
    """Park, inner pitches and footways around OSM way 4977404. Not the West Kowloon query."""
    import osmium
    elements = []
    west, south, east, north = 114.1675, 22.2975, 114.1735, 22.3040
    frame = box(west - 0.001, south - 0.001, east + 0.001, north + 0.001)
    for obj in osmium.FileProcessor(str(pbf)).with_locations().with_areas().with_filter(
            osmium.filter.EntityFilter(osmium.osm.AREA | osmium.osm.WAY)):
        tags = tag_dict(obj.tags)
        if obj.is_area():
            if (tags.get("leisure") or "") not in ("park", "garden", "pitch", "track", "playground"):
                continue
            members, hit = [], False
            for outer in obj.outer_rings():
                geom = ring_points(outer)
                if len(geom) >= 4 and frame.intersects(Polygon([(point["lon"], point["lat"]) for point in geom])):
                    hit = True
                members.append({"type": "way", "role": "outer", "geometry": geom})
                for inner in obj.inner_rings(outer):
                    members.append({"type": "way", "role": "inner", "geometry": ring_points(inner)})
            if hit:
                elements.append({"type": "relation", "id": int(obj.orig_id()), "tags": tags, "members": members})
            continue
        if not obj.is_way() or tags.get("area") == "yes" or tags.get("tunnel") == "yes":
            continue
        if tags.get("highway") not in ("footway", "path", "pedestrian", "cycleway", "steps"):
            continue
        coords = [{"lon": node.lon, "lat": node.lat} for node in obj.nodes if node.location.valid()]
        if len(coords) < 2:
            continue
        if frame.intersects(LineString([(point["lon"], point["lat"]) for point in coords])):
            elements.append({"type": "way", "id": int(obj.id), "tags": tags, "geometry": coords})
    return elements


def inside_lawn(elements):
    """Keep the Kowloon Park lawn, the pitches it covers, and the paths across it."""
    lawn = None
    for element in elements:
        tags = element.get("tags") or {}
        if (tags.get("name:en") or "") == "Kowloon Park" and tags.get("leisure") == "park":
            lawn = element_geometry(element)
            break
    if lawn is None or lawn.is_empty:
        raise SystemExit("Kowloon Park polygon was not in the extract")
    if not lawn.is_valid:
        lawn = lawn.buffer(0)
    ground = lawn.buffer(0.00012)
    kept = []
    for element in elements:
        geom = element_geometry(element)
        if geom is None or geom.is_empty:
            continue
        tags = element.get("tags") or {}
        if tags.get("highway"):
            if geom.intersects(ground):
                kept.append(element)
            continue
        try:
            point = geom.representative_point()
        except Exception:
            continue
        if (tags.get("name:en") or "") == "Kowloon Park" or ground.covers(point):
            kept.append(element)
    return kept


def strip_window(spaces, bounds):
    """Drop grounds already merged for this window. West Kowloon sits further west."""
    left, top, right, bottom = bounds

    def inside(points):
        if not points:
            return False
        x, z = points[len(points) // 2]
        return left <= x <= right and top <= z <= bottom

    spaces["areas"] = [item for item in spaces["areas"] if not (item[1] and inside(item[1][0]))]
    spaces["paths"] = [item for item in spaces["paths"] if not inside(item[1])]


def merge_kowloon_park(pbf):
    """Add Kowloon Park grounds to the CBD packet without rebaking Kai Tak or West Kowloon."""
    from bake_outdoors import metres
    elements = inside_lawn(kowloon_park_elements(pbf))
    spaces, summary = collect_spaces(elements, KP_BOX)
    names = [name for name, _area in summary["parks"]]
    if not any(name.casefold() == "kowloon park" for name in names):
        raise SystemExit(f"Kowloon Park lawn was not mapped: {summary}")
    path = DIST / "cbd-buildings.json"
    packet = json.loads(path.read_text(encoding="utf-8"))
    # Local box of 114.1675,22.2975,114.1735,22.3040. z grows south.
    strip_window(packet["spaces"], (-3810, 14529, -3192, 15249))
    packet["spaces"]["areas"].extend(spaces["areas"])
    packet["spaces"]["paths"].extend(spaces["paths"])
    path.write_text(json.dumps(packet, ensure_ascii=True, separators=(",", ":")), encoding="utf-8")
    summary["appendedAreas"] = len(spaces["areas"])
    summary["appendedPaths"] = sum(1 for kind, _points in spaces["paths"] if kind == "path")
    summary["pin"] = metres((114.1705, 22.3008))
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kowloon-park", type=Path, help="Geofabrik Hong Kong extract. Merges Kowloon Park only.")
    args = parser.parse_args()
    if args.kowloon_park:
        merge_kowloon_park(args.kowloon_park)
    else:
        main()
