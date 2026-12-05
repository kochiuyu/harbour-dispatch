"""Add the open Kai Tak and West Kowloon parcels the earlier boxes left out.

Kai Tak Sports Park's western lawn, Kai Tak Station Square, Kai Tak Riverside
Park and Shing Kai Road Garden are OpenStreetMap parks outside the runway box
used by bake_kai_tak_west. Kai Tak Bridge Road Park is the named open ground
between the runway towers. Green Plaza is the open square east of the Art Park.
Art Park, Nursery Park, the promenade, Metro Park, the cruise-terminal park and
the surveyed roofs stay as they are. Paths are not rewritten.

Lands Department lots (landsd_rcd_1637217253134_22729) were compared and not
drawn. The large lots also cover roads, the approach channel and tower sites,
and a lot has no name that would separate an open parcel from those. The
building layer is left untouched, including the harbour-envelope roofs.

Parks and the plaza stay ordinary mapped grounds. Nothing here is a vertiport,
a helipad or a pad.

    python bake_siting_parcels.py
"""
import json
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

from shapely.geometry import Polygon
from shapely.ops import unary_union

from bake_outdoors import DIST, metres

OVERPASS = "https://overpass.openstreetmap.fr/api/interpreter"
# Published load boxes. A ground whose centroid sits outside its packet does
# not appear when that place is opened.
PACKETS = {
    "cbd": (-6200, 11600, 2800, 18300),
    "kowloon": (-5700, 10330, 1177, 15100),
}
ROOF_LOCKS = {"cbd": 6942, "kowloon": 6173, "island": 4865}
# OpenStreetMap ids. Kind follows the tag: leisure parks stay parks, and the
# square and the construction-tagged park use the existing grounds fill.
WANTED = (
    (12076859, "relation", "kowloon", "park", "Kai Tak Sports Park"),
    (16855640, "relation", "kowloon", "park", "Kai Tak Station Square"),
    (1411076066, "way", "kowloon", "park", "Kai Tak Riverside Park"),
    (1191574324, "way", "kowloon", "park", "Shing Kai Road Garden"),
    (1411076069, "way", "kowloon", "grounds", "Kai Tak Bridge Road Park"),
    (624026958, "way", "cbd", "grounds", "Green Plaza"),
)
MIN_AREA = 4000
# A point on the station square that the runway box left undrawn.
MARKER = (-493, 11581)


def overpass(query, cache):
    cache.parent.mkdir(parents=True, exist_ok=True)
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    last = None
    for attempt in range(4):
        try:
            request = Request(OVERPASS, data=query.encode(), headers={"User-Agent": "harbour-dispatch-bake"})
            with urlopen(request, timeout=180) as response:
                data = json.load(response)
            cache.write_text(json.dumps(data), encoding="utf-8")
            return data
        except (URLError, TimeoutError, json.JSONDecodeError) as error:
            last = error
            import time
            time.sleep(2 ** attempt)
    raise RuntimeError(f"Overpass failed: {last}")


def pieces_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom]
    if geom.geom_type == "MultiPolygon":
        return [part for part in geom.geoms if part.geom_type == "Polygon" and not part.is_empty]
    if geom.geom_type == "GeometryCollection":
        found = []
        for part in geom.geoms:
            found.extend(pieces_of(part))
        return found
    return []


def lonlat_polygon(coords):
    if len(coords) < 4:
        return None
    if coords[0] != coords[-1]:
        coords = coords + [coords[0]]
    poly = Polygon(coords)
    if not poly.is_valid:
        poly = poly.buffer(0)
    return poly


def relation_shapes(element):
    outers, inners = [], []
    for member in element.get("members") or []:
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        poly = lonlat_polygon(coords)
        if poly is None or poly.is_empty:
            continue
        (inners if member.get("role") == "inner" else outers).append(poly)
    shapes = []
    for outer in outers:
        for part in pieces_of(outer):
            cut = part
            for inner in inners:
                for hole in pieces_of(inner):
                    if cut.intersects(hole) and cut.covers(hole.representative_point()):
                        cut = cut.difference(hole)
            shapes.extend(pieces_of(cut))
    return shapes


def way_shape(element):
    coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
    poly = lonlat_polygon(coords)
    return pieces_of(poly)


def to_local(poly):
    shell = [metres((x, y)) for x, y in poly.exterior.coords]
    holes = [[metres((x, y)) for x, y in ring.coords] for ring in poly.interiors]
    local = Polygon(shell, holes)
    if not local.is_valid:
        local = local.buffer(0)
    return local


def load_ground(packet):
    polys = []
    for _kind, rings in packet["spaces"]["areas"]:
        if not rings or len(rings[0]) < 4:
            continue
        holes = [ring for ring in rings[1:] if len(ring) >= 4]
        poly = Polygon(rings[0], holes)
        if not poly.is_valid:
            poly = poly.buffer(0)
        polys.extend(pieces_of(poly))
    return unary_union(polys) if polys else Polygon()


def export_ring(coords):
    ring = []
    for x, z in coords:
        point = [int(round(x)), int(round(z))]
        if ring and ring[-1] == point:
            continue
        ring.append(point)
    if len(ring) >= 2 and ring[0] == ring[-1]:
        ring = ring[:-1]
    if len(ring) < 3:
        return None
    ring.append(ring[0])
    return ring


def export_polygon(poly):
    poly = poly.simplify(1.5, preserve_topology=True)
    if not poly.is_valid:
        poly = poly.buffer(0)
    exported = []
    for part in pieces_of(poly):
        if part.area < MIN_AREA:
            continue
        shell = export_ring(part.exterior.coords)
        if shell is None:
            continue
        holes = []
        for hole in part.interiors:
            ring = export_ring(hole.coords)
            if ring is None:
                continue
            if Polygon(ring).area < 400:
                continue
            holes.append(ring)
        exported.append([shell, *holes])
    return exported


def covered(spaces, x, z, radius=30):
    limit = radius * radius
    for _kind, rings in spaces["areas"]:
        for ring in rings:
            if any((a - x) ** 2 + (b - z) ** 2 <= limit for a, b in ring):
                return True
    return False


def inside(packet, poly):
    left, top, right, bottom = PACKETS[packet]
    x, z = poly.centroid.x, poly.centroid.y
    return left <= x <= right and top <= z <= bottom


def roof_count(packet):
    import base64
    import struct
    total = 0
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            data = base64.b64decode(tile.get(layer) or "")
            offset = 0
            while offset + 10 <= len(data):
                _height, _style, rings, points, indices = struct.unpack_from("<5h", data, offset)
                offset += 10 + rings * 2 + points * 4 + indices * 2
                total += 1
    return total


def main():
    cache = Path("/tmp/harbour-survey-cache")
    ids = "\n".join(f"  {kind}({osm_id});" for osm_id, kind, *_rest in WANTED)
    query = f"""
[out:json][timeout:60];
(
{ids}
);
out geom;
"""
    elements = { (element["type"], element["id"]): element
                 for element in overpass(query, cache / "siting-parcels.json")["elements"] }
    packets = {}
    grounds = {}
    locks = {}
    for name in ("cbd", "kowloon"):
        path = DIST / f"{name}-buildings.json"
        packet = json.loads(path.read_text(encoding="utf-8"))
        packets[name] = packet
        grounds[name] = load_ground(packet)
        locks[name] = (
            json.dumps(packet["tiles"], separators=(",", ":")),
            json.dumps(packet["chart"], separators=(",", ":")),
            json.dumps(packet["spaces"]["paths"], separators=(",", ":")),
            packet["spaces"]["source"],
            roof_count(packet),
        )
    if covered(packets["kowloon"]["spaces"], *MARKER):
        raise SystemExit("Kai Tak station-square parcel is already drawn")
    island = json.loads((DIST / "island-buildings.json").read_text(encoding="utf-8"))
    if roof_count(island) != ROOF_LOCKS["island"]:
        raise SystemExit(f"Island roof count is {roof_count(island)}, expected {ROOF_LOCKS['island']}")
    for name, lock in locks.items():
        if lock[-1] != ROOF_LOCKS[name]:
            raise SystemExit(f"{name} roof count is {lock[-1]}, expected {ROOF_LOCKS[name]}")

    occupied = unary_union([grounds["cbd"], grounds["kowloon"]])
    added = {name: [] for name in packets}
    summary = []
    for osm_id, osm_type, packet, kind, name in WANTED:
        element = elements.get((osm_type, osm_id))
        if element is None:
            raise SystemExit(f"Missing OpenStreetMap {osm_type} {osm_id} ({name})")
        shapes = relation_shapes(element) if osm_type == "relation" else way_shape(element)
        fresh = []
        for shape in shapes:
            local = to_local(shape)
            for part in pieces_of(local):
                if part.is_empty or not inside(packet, part):
                    continue
                missing = part.difference(occupied.buffer(2))
                for piece in pieces_of(missing):
                    if piece.area < MIN_AREA or not inside(packet, piece):
                        continue
                    fresh.extend(export_polygon(piece))
        if not fresh:
            raise SystemExit(f"{name} added no open parcel inside {packet}")
        for rings in fresh:
            added[packet].append([kind, rings])
            shell = rings[0]
            cx = sum(point[0] for point in shell) / len(shell)
            cz = sum(point[1] for point in shell) / len(shell)
            summary.append({
                "name": name,
                "kind": kind,
                "packet": packet,
                "area": round(Polygon(shell).area),
                "centroid": [round(cx), round(cz)],
                "points": len(shell),
            })
        # Later parcels in this pass should not stack on ones just accepted.
        occupied = unary_union([occupied, *[Polygon(rings[0], rings[1:]) for rings in fresh]])

    for name, rows in added.items():
        packets[name]["spaces"]["areas"].extend(rows)
        tiles, chart, paths, source, roofs = locks[name]
        packet = packets[name]
        if json.dumps(packet["tiles"], separators=(",", ":")) != tiles:
            raise SystemExit(f"{name} tiles changed")
        if json.dumps(packet["chart"], separators=(",", ":")) != chart:
            raise SystemExit(f"{name} chart changed")
        if json.dumps(packet["spaces"]["paths"], separators=(",", ":")) != paths:
            raise SystemExit(f"{name} paths changed")
        if packet["spaces"]["source"] != source or roof_count(packet) != roofs:
            raise SystemExit(f"{name} source or roofs changed")
        path = DIST / f"{name}-buildings.json"
        path.write_bytes(json.dumps(packet, separators=(",", ":")).encode())
    report = {
        "added": summary,
        "cbdAreas": len(packets["cbd"]["spaces"]["areas"]),
        "kowloonAreas": len(packets["kowloon"]["spaces"]["areas"]),
        "cbdPaths": len(packets["cbd"]["spaces"]["paths"]),
        "kowloonPaths": len(packets["kowloon"]["spaces"]["paths"]),
        "roofs": {name: roof_count(packets[name]) for name in packets},
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
