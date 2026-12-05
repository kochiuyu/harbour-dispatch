"""Give existing Victoria Harbour roofs more illustrative facade detail.

This does not add footprints. It rewrites the style word of towers and podiums
already baked in the cbd, kowloon and island packets, then rebuilds the chart
classes from those same outlines.

Named survey towers at least 150 m tall use Lands Department BuildingNameEN.
Bank of China Tower stays style 5 and Central Plaza stays style 6. Other named
skyline towers share a few illustrative palettes (fins, bands, mullions). Harbour
podiums move from the blank style to a wider window band. Sha Tin and the airport
are left as they are.

    python bake_facades.py --cache /tmp/harbour-facade-cache
"""
import argparse
import base64
import hashlib
import json
import re
import struct
from pathlib import Path

from shapely.geometry import Point
from shapely.strtree import STRtree

from bake_cbd import DISTRICTS, ISLAND, KOWLOON
from bake_outdoors import DIST, shatin_paths
from bake_tolo import as_polygon, fetch_buildings, iter_blocks, local_polygon

# Surveyed wall height, TopHeight minus BaseHeight. Below this, a named tower
# keeps the ordinary window grid instead of a skyline palette.
CUTOFF = 150
PACKETS = ("cbd", "kowloon", "island")
WHERE = ("Shape_Area >= 80 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL "
         "AND BuildingBlockType = 'Tower' AND BuildingNameEN IS NOT NULL AND TopHeight >= 150")
PINS = {
    "One International Finance Centre": 4,
    "Two International Finance Centre": 4,
    "International Commerce Centre": 12,
    "One Island East": 13,
    "One Taikoo Place": 14,
    "Two Taikoo Place": 12,
    "Hysan Place": 13,
    "Bank of China Tower": 5,
    "Central Plaza": 6,
}
# Style 4 reuses the existing fin palette. 12–14 vary spacing and cladding.
# Styles 5 and 6 are not in this cycle.
VARIANTS = (12, 13, 14, 4)
GENERIC = re.compile(
    r"substation|pump|ventilation|switch(room|gear)|plant room|plant building|toilet|"
    r"car ?park|footbridge|^block\s|^tower\s*\d|^lift\b|kiosk|storage|\bdepot\b|"
    r"administration building|railway house|market office|transformer|sewage|refuse|"
    r"vent shaft|electric|pumphouse|pumping",
    re.I,
)
SUFFIX = re.compile(r"\s*\(?\s*(tower|block)\s+[\w-]+\s*\)?$", re.I)
BARE = re.compile(r"(tower|block|house|building|carpark|car park)\s*[\w-]*$", re.I)
FACADE_NOTE = " Facade colours, fins and window bands are illustrative."
WINDOWS = {**DISTRICTS, **KOWLOON, **ISLAND}


def skyline_name(name):
    text = (name or "").strip()
    if len(text) < 4 or GENERIC.search(text):
        return False
    if BARE.fullmatch(text):
        return False
    stem = SUFFIX.sub("", text).strip(" -")
    return len(stem) >= 4


def style_for(name, height):
    """Illustrative style for one named survey tower, or None to leave it ordinary."""
    text = (name or "").strip()
    if text in PINS:
        return PINS[text] if height >= CUTOFF or PINS[text] in (5, 6) else None
    if height < CUTOFF or not skyline_name(text):
        return None
    slot = int.from_bytes(hashlib.sha256(text.encode()).digest()[:2], "big") % len(VARIANTS)
    return VARIANTS[slot]


def piece_count(packet):
    total = 0
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            total += sum(1 for _ in iter_blocks(tile.get(layer)))
    return total


def load_towers(cache):
    rows, seen = [], set()
    cache.mkdir(parents=True, exist_ok=True)
    for name, bbox in WINDOWS.items():
        batch = fetch_buildings(cache, "facade-" + name, bbox, WHERE, named=True)
        for feature in batch:
            props = feature["properties"]
            identity = props.get("OBJECTID")
            if identity in seen:
                continue
            seen.add(identity)
            height = props["TopHeight"] - props["BaseHeight"]
            english = (props.get("BuildingNameEN") or "").strip()
            if height < CUTOFF or not english:
                continue
            poly = local_polygon(feature)
            if poly is None or poly.is_empty:
                continue
            rows.append((english, height, poly))
        print(f"{name}: {len(batch)} named towers fetched", flush=True)
    return rows


def match_style(poly, baked_height, current, tree, towers):
    # Airport halls, the stadium, the Coliseum and Cyberport keep their own styles.
    if current >= 7:
        return current
    if current == 1:
        return 3
    if tree is None or current not in (2, 4, 5, 6):
        return current
    best = None
    for index in tree.query(poly):
        other = tree.geometries[index]
        smaller = min(poly.area, other.area)
        if smaller <= 0:
            continue
        shared = poly.intersection(other).area
        if shared < smaller * 0.45:
            continue
        name, height, _shape = towers[int(index)]
        if baked_height < CUTOFF - 8 or height < CUTOFF:
            continue
        if abs(baked_height - height) > max(40, 0.3 * height):
            continue
        rank = shared / smaller
        if best is None or rank > best[0]:
            best = (rank, name, height)
    if best is None:
        return current
    chosen = style_for(best[1], best[2])
    return current if chosen is None else chosen


def restyle_packet(path, tree, towers):
    packet = json.loads(path.read_text(encoding="utf-8"))
    before = piece_count(packet)
    styles_before = {}
    assigned = {}
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            raw = bytearray(base64.b64decode(tile.get(layer) or ""))
            offset = 0
            while offset < len(raw):
                height, style, rings, points, indices = struct.unpack_from("<5h", raw, offset)
                styles_before[style] = styles_before.get(style, 0) + 1
                lengths = struct.unpack_from(f"<{rings}h", raw, offset + 10)
                start = offset + 10 + 2 * rings
                vertices = list(struct.iter_unpack("<2h", raw[start:start + 4 * points]))
                poly = as_polygon(vertices, lengths)
                baked = height / 10
                new = style if poly is None else match_style(poly, baked, style, tree, towers)
                if new != style:
                    struct.pack_into("<h", raw, offset + 2, new)
                    key = (style, new)
                    assigned[key] = assigned.get(key, 0) + 1
                offset = start + 4 * points + 2 * indices
            tile[layer] = base64.b64encode(bytes(raw)).decode()
    after = piece_count(packet)
    if after != before:
        raise RuntimeError(f"{path.name} footprint count changed from {before} to {after}")
    packet["chart"] = shatin_paths(packet["tiles"], max_south=None)
    if FACADE_NOTE not in packet.get("source", ""):
        packet["source"] = packet.get("source", "") + FACADE_NOTE
    path.write_text(json.dumps(packet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return before, assigned


def named_near(tree, towers, x, z, radius=180):
    if tree is None:
        return []
    found = []
    for index in tree.query(Point(x, z).buffer(radius)):
        name, height, poly = towers[int(index)]
        if poly.distance(Point(x, z)) <= radius and height >= CUTOFF:
            found.append((name, height, style_for(name, height)))
    return found


def build(cache):
    towers = load_towers(cache)
    shapes = [poly for _name, _height, poly in towers]
    tree = STRtree(shapes) if shapes else None
    report = {"cutoff": CUTOFF, "namedTowers": len(towers), "packets": {}}
    for name in PACKETS:
        before, assigned = restyle_packet(DIST / f"{name}-buildings.json", tree, towers)
        report["packets"][name] = {"footprints": before, "restyled": {f"{a}->{b}": n for (a, b), n in sorted(assigned.items())}}
        print(name, report["packets"][name], flush=True)
    # Pins used by the chart tests, so a mismatch is obvious in the log.
    probes = {
        "ifc": (-4658, 16600),
        "central-plaza": (-3189, 17182),
        "quarry-bay": (853, 16349),
        "icc": (-4560, 14598),
        "hysan": (-2131, 17209),
    }
    report["probes"] = {key: named_near(tree, towers, x, z) for key, (x, z) in probes.items()}
    styled = {}
    for name, height, _poly in towers:
        chosen = style_for(name, height)
        if chosen is None:
            continue
        styled.setdefault(str(chosen), [])
        if name not in styled[str(chosen)]:
            styled[str(chosen)].append(name)
    for names in styled.values():
        names.sort()
    report["styles"] = styled
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-facade-cache"))
    build(parser.parse_args().cache)
