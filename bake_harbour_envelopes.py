"""Fill surveyed harbour towers the area cutoff and the runway overlap test left out.

Central, Admiralty, Wan Chai, Tsim Sha Tsui and West Kowloon were baked from the
Lands Department Building layer with Shape_Area >= 110. A tower on a podium is
often a separate record with a smaller footprint, so the mesh kept the podium
and dropped the tower. The drawn roof is then the podium, tens of metres below
the surveyed top. The Kai Tak runway fill later used a 40 m² cutoff but skipped
any new block that overlapped an older roof, which left several 2025 runway
towers under a low slab.

This pass adds a surveyed part only when no roof already drawn over it is within
8 percent of the extrusion used by bake_shatin (the greater of the wall height
and the height from the terrain up to TopHeight). Outlines that already match
are not rewritten. Island, terrain, promenades and public-space layers stay as
they are.

    python bake_harbour_envelopes.py /tmp/harbour-envelope-cache
"""
import json
import sys
from pathlib import Path

from shapely.geometry import Polygon
from shapely.strtree import STRtree

from bake_cbd import DISTRICTS
from bake_outdoors import DIST, shatin_paths
from bake_shatin import bake
from bake_tolo import fetch_buildings, iter_blocks, local_polygon, shoreline_sampler

WHERE = "Shape_Area >= 40 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
# The four shore windows are the ones bake_cbd already uses for these districts.
SHORE = ("central-admiralty", "wan-chai", "tsim-sha-tsui", "west-kowloon")
# Former runway and the blocks built on it. West of 114.198 is To Kwa Wan.
# The north-east corner is Kowloon Bay, which this pass does not reopen.
KAI_TAK = (114.198, 22.305, 114.216, 22.328)
KAI_TAK_BBOX = "114.198,22.305,114.216,22.328"
KOWLOON_BAY = (114.211, 22.318)
# Published load boxes in outdoors.js. A roof outside its packet never appears.
PACKETS = {
    "cbd": (-6200, 11600, 2800, 18300),
    "kowloon": (-5700, 10330, 1177, 15100),
}
# Illustrative styles already pinned on these packets. New roofs below 150 m
# stay on the ordinary tower and podium styles. These pins stop a re-bake of a
# named landmark from inventing a second facade.
TOWER_STYLES = {
    "One International Finance Centre": 4,
    "Two International Finance Centre": 4,
    "Bank of China Tower": 5,
    "Central Plaza": 6,
    "Kai Tak Stadium": 8,
    "Hong Kong Coliseum": 9,
}
MIN_WALL = 28
MIN_GAP = 12


def elevation_sampler(terrain):
    import base64
    import math
    cells = base64.b64decode(terrain["cells"])

    def elevation(x, z):
        u = (x * 0.022 - terrain["x0"]) / terrain["step"]
        v = (z * 0.022 - terrain["z0"]) / terrain["step"]
        col, row = math.floor(u), math.floor(v)

        def sample(dx, dz):
            rr = min(max(row + dz, 0), terrain["rows"] - 1)
            cc = min(max(col + dx, 0), terrain["cols"] - 1)
            i = 4 * (rr * terrain["cols"] + cc)
            return (cells[i] + 256 * cells[i + 1]) * min(1, max(0, (cells[i + 2] - 128) / 16))

        a, b, c, d = (sample(i, j) for i, j in ((0, 0), (1, 0), (0, 1), (1, 1)))
        u_frac, v_frac = u - col, v - row
        if u_frac + v_frac <= 1:
            return a + (b - a) * u_frac + (c - a) * v_frac
        return d + (c - d) * (1 - u_frac) + (b - d) * (1 - v_frac)

    return elevation


def load_roofs():
    polys, heights = [], []
    for name in ("cbd", "kowloon", "island"):
        packet = json.loads((DIST / f"{name}-buildings.json").read_text(encoding="utf-8"))
        for tile in packet["tiles"]:
            for layer in ("skyline", "detail"):
                for vertices, lengths, height, _raw in iter_blocks(tile.get(layer)):
                    if not lengths or lengths[0] < 3:
                        continue
                    rings, cursor = [], 0
                    for length in lengths:
                        ring = vertices[cursor:cursor + length]
                        cursor += length
                        if len(ring) >= 3:
                            rings.append(ring)
                    if not rings:
                        continue
                    poly = Polygon(rings[0], rings[1:])
                    if not poly.is_valid:
                        poly = poly.buffer(0)
                    if poly.is_empty:
                        continue
                    if poly.geom_type == "MultiPolygon":
                        poly = max(poly.geoms, key=lambda part: part.area)
                    if poly.geom_type != "Polygon" or poly.area < 1:
                        continue
                    polys.append(poly)
                    heights.append(height)
    return STRtree(polys), polys, heights


def parts_of(feature):
    geometry = feature["geometry"]
    if geometry["type"] == "Polygon":
        pieces = [geometry]
    elif geometry["type"] == "MultiPolygon":
        pieces = [{"type": "Polygon", "coordinates": rings} for rings in geometry["coordinates"]]
    else:
        return
    for piece in pieces:
        part = local_polygon({"type": "Feature", "properties": {}, "geometry": piece})
        if part is None or part.is_empty:
            continue
        geoms = [part] if part.geom_type == "Polygon" else [
            geom for geom in part.geoms if geom.geom_type == "Polygon" and not geom.is_empty
        ]
        for geom in geoms:
            if geom.area >= 40:
                yield piece, geom


def lonlat(geometry):
    coords = geometry["coordinates"][0]
    return (sum(point[0] for point in coords) / len(coords),
            sum(point[1] for point in coords) / len(coords))


def region_of(lon, lat):
    west, south, east, north = KAI_TAK
    if west <= lon <= east and south <= lat <= north:
        if lon >= KOWLOON_BAY[0] and lat >= KOWLOON_BAY[1]:
            return None
        return "kowloon"
    for name in SHORE:
        left, bottom, right, top = (float(part) for part in DISTRICTS[name].split(","))
        if left <= lon <= right and bottom <= lat <= top:
            return "cbd"
    return None


def inside_packet(packet, poly):
    left, top, right, bottom = PACKETS[packet]
    x, z = poly.centroid.x, poly.centroid.y
    return left <= x <= right and top <= z <= bottom


def represented(poly, expected, tree, polys, heights):
    """True when a drawn roof already meets the surveyed extrusion."""
    covered = 0.0
    for index in tree.query(poly):
        other = polys[index]
        inter = poly.intersection(other).area
        if inter <= 0:
            continue
        cover = inter / poly.area
        smaller = min(poly.area, other.area)
        same = inter >= smaller * 0.55
        if cover < 0.45 and not same:
            continue
        covered = max(covered, heights[index])
        if abs(heights[index] - expected) <= max(3.0, expected * 0.08) and (cover >= 0.55 or same):
            return True, covered
    return False, covered


def select(features, tree, polys, heights, elevation, supported):
    chosen, seen = [], set()
    for feature in features:
        props = feature["properties"]
        identity = props.get("OBJECTID")
        if identity in seen:
            continue
        seen.add(identity)
        top, base = props["TopHeight"], props["BaseHeight"]
        if top is None or base is None or top <= base:
            continue
        wall = top - base
        for piece, poly in parts_of(feature):
            lon, lat = lonlat(piece)
            packet = region_of(lon, lat)
            if packet is None or not inside_packet(packet, poly):
                continue
            if not supported(poly):
                continue
            ring = list(poly.exterior.coords)
            ground = sum(elevation(x, z) for x, z in ring) / len(ring)
            expected = max(wall, top - ground)
            already, covered = represented(poly, expected, tree, polys, heights)
            if already:
                continue
            gap = expected - covered
            missing_large = covered == 0 and poly.area >= 180 and expected >= 6
            tall_gap = gap >= MIN_GAP and expected >= MIN_WALL
            if not (missing_large or tall_gap):
                continue
            chosen.append({
                "feature": {"type": "Feature", "properties": props, "geometry": piece},
                "poly": poly,
                "expected": expected,
                "packet": packet,
                "name": (props.get("BuildingNameEN") or "").strip(),
                "wall": wall,
                "area": poly.area,
            })
    chosen.sort(key=lambda item: -item["area"])
    kept, footprints = [], []
    for item in chosen:
        poly, expected = item["poly"], item["expected"]
        duplicate = False
        for other, height in footprints:
            smaller = min(poly.area, other.area)
            if smaller <= 0:
                continue
            if poly.intersection(other).area >= smaller * 0.72 and abs(expected - height) <= 8:
                duplicate = True
                break
        if duplicate:
            continue
        footprints.append((poly, expected))
        kept.append(item)
    return kept


def merge_tiles(packet, fresh_tiles):
    by_key = {(tile["x"], tile["z"]): tile for tile in packet["tiles"]}
    for tile in fresh_tiles:
        key = (tile["x"], tile["z"])
        current = by_key.get(key)
        if current is None:
            packet["tiles"].append(tile)
            by_key[key] = tile
            continue
        import base64
        for layer in ("skyline", "detail"):
            current[layer] = base64.b64encode(
                base64.b64decode(current.get(layer) or "") + base64.b64decode(tile.get(layer) or "")
            ).decode()
        current["bounds"] = [
            min(current["bounds"][0], tile["bounds"][0]),
            min(current["bounds"][1], tile["bounds"][1]),
            max(current["bounds"][2], tile["bounds"][2]),
            max(current["bounds"][3], tile["bounds"][3]),
            max(current["bounds"][4], tile["bounds"][4]),
        ]
    packet["chart"] = shatin_paths(packet["tiles"], max_south=None)


def roof_count(packet):
    return sum(sum(1 for _ in iter_blocks(tile.get(layer))) for tile in packet["tiles"] for layer in ("skyline", "detail"))


def main():
    dry = "--dry-run" in sys.argv
    args = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
    cache = Path(args[0] if args else "/tmp/harbour-envelope-cache")
    cache.mkdir(parents=True, exist_ok=True)
    terrain = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    features, order = [], []
    windows = {name: DISTRICTS[name] for name in SHORE}
    windows["kai-tak"] = KAI_TAK_BBOX
    for name, bbox in windows.items():
        rows = fetch_buildings(cache, name, bbox, WHERE)
        features.extend(rows)
        order.append((name, len(rows)))
    tree, polys, heights = load_roofs()
    kept = select(features, tree, polys, heights, elevation_sampler(terrain), shoreline_sampler(terrain))
    by_packet = {"cbd": [], "kowloon": []}
    for item in kept:
        by_packet[item["packet"]].append(item["feature"])
    summary = {
        "fetched": order,
        "added": {name: len(rows) for name, rows in by_packet.items()},
        "named": sorted({item["name"] for item in kept if item["name"]})[:80],
    }
    if dry or not kept:
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return
    if sum(summary["added"].values()) > 800:
        raise SystemExit("Refusing to add more than 800 roofs; the selection is too wide")
    counts = {}
    for name, rows in by_packet.items():
        if not rows:
            continue
        path = DIST / f"{name}-buildings.json"
        packet = json.loads(path.read_text(encoding="utf-8"))
        before_spaces = json.dumps(packet.get("spaces"), separators=(",", ":"), ensure_ascii=False)
        before = roof_count(packet)
        # 20 m² keeps a narrow tower whose 1.1 m simplify falls just under 30.
        tiles, count = bake(rows, terrain, min_south=None, minimum_area=20,
                            podium_style=3, tower_styles=TOWER_STYLES, vary_towers=True)
        merge_tiles(packet, tiles)
        after = roof_count(packet)
        if after - before != count:
            raise SystemExit(f"{name} gained {after - before} roofs but bake returned {count}")
        if json.dumps(packet.get("spaces"), separators=(",", ":"), ensure_ascii=False) != before_spaces:
            raise SystemExit(f"{name} public spaces changed")
        path.write_text(json.dumps(packet, separators=(",", ":")), encoding="utf-8")
        counts[name] = {"before": before, "baked": count, "after": after}
    summary["counts"] = counts
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
