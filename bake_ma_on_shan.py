"""Fill Ma On Shan town from the Lands Department building survey.

An incremental bake. It adds always-loaded roofs beside terrain.taiPo and does not
re-run the one-shot Tolo bake, so toloShores, the campus meshes and the Science
Park protection stay as they are. Paths, the park, the promenade and Wu Kwai Sha
pier stay on the existing OpenStreetMap layer.

The fetch envelope is 114.220, 22.405, 114.255, 22.435. Roofs are kept in the
suggested Heng On / Ma On Shan / Wu Kai Sha window (about 114.225–114.255,
22.408–22.435) plus a southwest seam for Tai Shui Hang gaps that the Pak Shek Kok
tiles do not already cover. The seam stays east of the Science Park box.
"""
import base64
import json
import struct
from pathlib import Path

from shapely import prepare
from shapely.geometry import Point, box
from shapely.ops import unary_union

from bake_outdoors import DIST, shatin_paths
from bake_shatin import bake
from bake_tolo import (
    LANDS,
    RICH,
    RING,
    campus_mask,
    drop_blocks,
    fetch_buildings,
    local_polygon,
    mesh_index,
    overlaps,
    parse_chart,
    ring_centroid,
    shoreline_sampler,
)

# West, south, east, north. Wider than the suggested window only on the
# Tai Shui Hang side, where Pak Shek Kok already holds most of the seam.
BBOX = "114.220,22.405,114.255,22.435"
WHERE = "Shape_Area >= 35 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
# Suggested window in local metres: 114.225–114.255, 22.408–22.435.
CORE = box(2110, 0, 5250, 3050)
# Southwest seam for Tai Shui Hang. Stays east of the Science Park box (x <= 1600).
SEAM = box(1700, 1600, 2110, 3300)
COARSE = {"residential", "public", "industrial"}


def occupied_index():
    encoded = []
    terrain = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    for name in ("shaTin", "northernBuildings", "taiPo", "taiMeiTuk", "pakShekKok"):
        for tile in terrain.get(name) or []:
            encoded.extend(tile[layer] for layer in ("skyline", "detail"))
    for path in sorted((DIST / "station-areas").glob("station-*.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet["tiles"]:
            encoded.extend(tile[layer] for layer in ("skyline", "detail"))
    return mesh_index(encoded)


def accept(feature, town, protected, occupied, supported):
    poly = local_polygon(feature)
    if poly is None or poly.area < 25:
        return None
    if not town.covers(poly.centroid):
        return None
    if protected.covers(poly.centroid):
        return None
    if protected.intersects(poly) and protected.intersection(poly).area > poly.area * 0.35:
        return None
    if overlaps(occupied[0], occupied[1], poly, 0.45):
        return None
    if not supported(poly):
        return None
    if poly.centroid.x < 1680:
        return None
    return poly


def drop_coarse_chart(data, coverage):
    buildings, removed = [], 0
    for style, paths in data["buildings"]:
        if style not in COARSE:
            buildings.append([style, paths])
            continue
        kept, cursor = [], 0
        for match in RING.finditer(paths):
            if match.start() != cursor:
                raise ValueError(f"Unparsed {style} chart outline")
            cursor = match.end()
            if coverage.covers(Point(*ring_centroid(match))):
                removed += 1
                continue
            kept.append(match.group(0))
        if cursor != len(paths):
            raise ValueError(f"Unparsed {style} chart outline")
        if kept:
            buildings.append([style, "".join(kept)])
    return buildings, removed


def roofs_near(encoded, x, z, radius):
    import base64
    import struct
    data = base64.b64decode(encoded or "")
    count = 0
    offset = 0
    while offset < len(data):
        _height, _style, rings, points, indices = struct.unpack_from("<5h", data, offset)
        offset += 10 + rings * 2
        vx, vz = struct.unpack_from("<2h", data, offset)
        offset += 4 * points + 2 * indices
        if (vx - x) ** 2 + (vz - z) ** 2 <= radius ** 2:
            count += 1
    return count


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    terrain_path = DIST / "terrain-data.json"
    terrain = json.loads(terrain_path.read_text(encoding="utf-8"))
    if terrain.get("maOnShan") or terrain.get("toloShores", {}).get("maOnShan"):
        raise SystemExit("Ma On Shan town bake already applied.")
    if not terrain.get("toloShores"):
        raise SystemExit("Tolo shores are missing. This bake only adds Ma On Shan town.")

    features = fetch_buildings(cache, "ma-on-shan", BBOX, WHERE)
    town = unary_union([CORE, SEAM])
    protected = unary_union([RICH, campus_mask()])
    occupied = occupied_index()
    supported = shoreline_sampler(terrain)
    fresh, cover = [], []
    for feature in features:
        poly = accept(feature, town, protected, occupied, supported)
        if poly is None:
            continue
        fresh.append(feature)
        cover.append(poly)
    if not fresh:
        raise SystemExit("No fresh Ma On Shan roofs in the town window.")

    tiles, count = bake(fresh, terrain, min_south=None, minimum_area=30)
    styles = set()
    for tile in tiles:
        for layer in ("skyline", "detail"):
            data = base64.b64decode(tile[layer])
            offset = 0
            while offset < len(data):
                _height, style, rings, points, indices = struct.unpack_from("<5h", data, offset)
                styles.add(style)
                offset += 10 + rings * 2 + 4 * points + 2 * indices
    if not styles or styles - {0, 1, 2}:
        raise SystemExit(f"Ma On Shan roofs used styles outside 0/1/2: {sorted(styles)}")

    coverage = unary_union([poly.buffer(8) for poly in cover])
    prepare(coverage)
    # Anything west of the seam is the campus mesh or Pak Shek Kok, not this town.
    guard = unary_union([protected, box(-100000, -100000, 1650, 100000)])
    campus_before = roofs_near(terrain["buildings"], 694, 962, 120)
    removed = {"main": 0, "neighbourhoods": 0}
    terrain["buildings"], removed["main"] = drop_blocks(terrain["buildings"], coverage, guard)
    for tile in terrain["neighbourhoods"]:
        tile["buildings"], dropped = drop_blocks(tile["buildings"], coverage, guard)
        removed["neighbourhoods"] += dropped
    campus_after = roofs_near(terrain["buildings"], 694, 962, 120)
    if campus_after != campus_before or campus_after < 1:
        raise SystemExit("Campus mesh near the Golden Egg changed.")

    terrain["maOnShan"] = tiles
    terrain["toloShores"]["maOnShan"] = count
    terrain["toloShores"]["maOnShanSource"] = LANDS

    outdoor_path = DIST / "outdoor-data.js"
    outdoor_text = outdoor_path.read_text(encoding="utf-8")
    outdoor, start, end = parse_chart(outdoor_text)
    shores_before = outdoor.get("shores")
    outdoor["buildings"], removed_rings = drop_coarse_chart(outdoor, coverage)
    outdoor["buildings"].extend(shatin_paths(tiles, max_south=None))
    if outdoor.get("shores") != shores_before:
        raise SystemExit("Shore paths changed.")
    outdoor_path.write_text(
        outdoor_text[:start] + json.dumps(outdoor, ensure_ascii=False, separators=(",", ":")) + outdoor_text[end:],
        encoding="utf-8",
    )
    terrain_path.write_text(json.dumps(terrain, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    summary = {
        "window": BBOX,
        "fetched": len(features),
        "maOnShan": count,
        "tiles": len(tiles),
        "styles": sorted(styles),
        "osmRemoved": removed,
        "chartRingsRemoved": removed_rings,
        "extent": [
            round(min(poly.bounds[0] for poly in cover)),
            round(min(poly.bounds[1] for poly in cover)),
            round(max(poly.bounds[2] for poly in cover)),
            round(max(poly.bounds[3] for poly in cover)),
        ],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-mos-cache"))
    build(parser.parse_args().cache)
