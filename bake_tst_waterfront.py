"""Add Tsim Sha Tsui waterfront gardens and the Avenue of Stars path.

Cultural Centre, Museum of Art and Harbour City roofs are already in the CBD
packet. This bake does not add roofs. It appends OpenStreetMap grounds and
pedestrian paths on the south harbour edge, the same way Kowloon Park and the
West Kowloon grounds sit on an already-roofed district.

The shore collector keeps promenades only when the name contains a waterfront
token, and it never reads highway=pedestrian, so Salisbury Garden Phase II,
the east podium garden (also tagged building=yes) and the Avenue of Stars
never landed. Existing shore polygons, including Tsim Sha Tsui Promenade and
Kowloon Public Pier, are left as they are. West Kowloon, Kowloon Park and
Hung Hom stay outside this clip.

    python bake_tst_waterfront.py
"""
import base64
import json
import struct
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, unary_union
from shapely.validation import make_valid

from bake_cbd import public_spaces
from bake_outdoors import DIST, grid, EAST, NORTH

OVERPASS = "https://overpass.openstreetmap.fr/api/interpreter"

# South of Kowloon Park and east of the West Kowloon cultural district.
# Stops west of the Hung Hom shore.
FETCH = (114.1685, 22.2928, 114.1805, 22.2970)
CLIP = box(-3750, 15280, -2450, 15780)
AVENUE = 667356811
SALISBURY = 37664698
PODIUM = 33613654
DECK = 14947605
PROMENADE = 605420842
ROOF_LOCKS = {"cbd": 6639, "island": 4865, "kowloon": 6170}
SPACE_LOCKS = {"island": (53, 410), "kowloon": (27, 235)}


def overpass(query, cache):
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
            time.sleep(2 ** attempt)
    raise RuntimeError(f"Overpass failed: {last}")


def iter_blocks(encoded):
    data = base64.b64decode(encoded or "")
    offset = 0
    while offset < len(data):
        height, _style, rings, points, indices = struct.unpack_from("<5h", data, offset)
        lengths = struct.unpack_from(f"<{rings}h", data, offset + 10)
        offset += 10 + rings * 2
        vertices = list(struct.iter_unpack("<2h", data[offset:offset + 4 * points]))
        offset += 4 * points + 2 * indices
        yield vertices, lengths, height / 10


def as_polygon(vertices, lengths):
    if not lengths or lengths[0] < 3:
        return None
    rings, cursor = [], 0
    for length in lengths:
        ring = vertices[cursor:cursor + length]
        cursor += length
        if len(ring) >= 3:
            rings.append(ring)
    if len(rings[0]) < 3:
        return None
    poly = Polygon(rings[0], rings[1:])
    if not poly.is_valid:
        poly = make_valid(poly)
    if poly.is_empty or poly.geom_type not in ("Polygon", "MultiPolygon"):
        return None
    return poly


def raw_metres(lon, lat):
    east, north = grid(lon, lat)
    return east - EAST, NORTH - north


def unmetres(x, z):
    lon, lat = 114.175, 22.2945
    for _ in range(8):
        east, north = raw_metres(lon, lat)
        dlon, dlat = 1e-7, 1e-7
        east2, north2 = raw_metres(lon + dlon, lat)
        east3, north3 = raw_metres(lon, lat + dlat)
        j00, j01 = (east2 - east) / dlon, (east3 - east) / dlat
        j10, j11 = (north2 - north) / dlon, (north3 - north) / dlat
        det = j00 * j11 - j01 * j10
        dx, dz = x - east, z - north
        lon += (j11 * dx - j01 * dz) / det
        lat += (-j10 * dx + j00 * dz) / det
    return lon, lat


def local_line(coords):
    return LineString([raw_metres(lon, lat) for lon, lat in coords])


def local_polygon(coords):
    shell = [raw_metres(lon, lat) for lon, lat in coords]
    holes = []
    poly = Polygon(shell, holes)
    if not poly.is_valid:
        poly = poly.buffer(0)
    return poly


def lonlat_line(geom):
    if geom.geom_type != "LineString":
        return []
    return [[*unmetres(x, z)] for x, z in geom.coords]


def lonlat_polygon(poly):
    rings = [poly.exterior, *poly.interiors]
    return [[[*unmetres(x, z)] for x, z in ring.coords] for ring in rings]


def way_coords(element):
    return [(point["lon"], point["lat"]) for point in element.get("geometry") or []]


def name_of(tags):
    return tags.get("name:en") or tags.get("name") or ""


def deck_polygon(elements):
    relation = next(el for el in elements if el["type"] == "relation" and el["id"] == DECK)
    pieces = []
    for member in relation.get("members") or []:
        if member.get("role") != "outer":
            continue
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        if len(coords) >= 2:
            pieces.append(LineString(coords))
    merged = linemerge(pieces)
    if merged.geom_type != "LineString" or list(merged.coords)[0] != list(merged.coords)[-1]:
        raise SystemExit("Avenue of Stars deck relation did not form one closed ring")
    poly = Polygon(list(merged.coords))
    if not poly.is_valid:
        poly = poly.buffer(0)
    if poly.geom_type != "Polygon" or poly.is_empty:
        raise SystemExit("Avenue of Stars deck outline is empty")
    return poly


def lines_of(geom):
    if geom.is_empty:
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


def polygons_of(geom):
    if geom.is_empty:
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


def roof_count(packet):
    total = 0
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            total += sum(1 for _ in iter_blocks(tile.get(layer)))
    return total


def roof_tree(packet):
    shapes = []
    for tile in packet["tiles"]:
        for layer in ("skyline", "detail"):
            for vertices, lengths, _height in iter_blocks(tile.get(layer)):
                poly = as_polygon(vertices, lengths)
                if poly is not None and not poly.is_empty:
                    shapes.append(poly)
    return unary_union(shapes) if shapes else Polygon()


def clip_line(local):
    kept = []
    for part in lines_of(local.intersection(CLIP)):
        if part.length >= 12:
            kept.append(part)
    return kept


def collect(elements, roofs):
    deck = deck_polygon(elements)
    deck_local = local_polygon(list(deck.exterior.coords))
    by_id = {el["id"]: el for el in elements if el["type"] == "way"}
    promenade = by_id.get(PROMENADE)
    promenade_local = None
    if promenade:
        coords = way_coords(promenade)
        if coords[0] != coords[-1]:
            coords = coords + [coords[0]]
        promenade_local = local_polygon(coords)

    paths = []
    avenue_length = 0
    for element in elements:
        if element["type"] != "way":
            continue
        tags = element.get("tags") or {}
        if tags.get("highway") not in ("footway", "path", "pedestrian", "steps"):
            continue
        coords = way_coords(element)
        if len(coords) < 2:
            continue
        on_deck = LineString(coords).intersection(deck.buffer(0.00003))
        if on_deck.is_empty and element["id"] != AVENUE:
            continue
        source = LineString(coords) if element["id"] == AVENUE else on_deck
        for part in lines_of(source):
            local = local_line(list(part.coords))
            for clipped in clip_line(local):
                if element["id"] != AVENUE and clipped.length < 12:
                    continue
                if element["id"] == AVENUE:
                    avenue_length += clipped.length
                label = name_of(tags) or ("Avenue of Stars" if element["id"] == AVENUE else "")
                paths.append((element["id"], label, clipped))
    if not 520 <= avenue_length <= 600:
        raise SystemExit(f"Avenue of Stars path is {avenue_length:.0f} m, expected about 559 m")

    gardens = []
    for element in elements:
        if element["type"] != "way":
            continue
        tags = element.get("tags") or {}
        leisure = tags.get("leisure") or ""
        if leisure not in ("park", "garden"):
            continue
        coords = way_coords(element)
        if len(coords) < 4:
            continue
        if coords[0] != coords[-1]:
            coords = coords + [coords[0]]
        local = local_polygon(coords)
        if local.is_empty:
            continue
        kept_parts = []
        for part in polygons_of(local.intersection(CLIP)):
            if part.area < 140:
                continue
            kept_parts.append(part)
        if not kept_parts:
            continue
        label = name_of(tags)
        required = element["id"] in (SALISBURY, PODIUM)
        if element["id"] == PODIUM and tags.get("building") != "yes":
            raise SystemExit("Podium garden lost its building=yes tag; the allow-list would be unused")
        if not required:
            if label or tags.get("building"):
                continue
            if element["id"] == PROMENADE:
                continue
            centroid = unary_union(kept_parts).centroid
            if centroid.y < 15560:
                continue
            if promenade_local is not None:
                overlap = sum(part.intersection(promenade_local).area for part in kept_parts)
                if overlap > 0.4 * sum(part.area for part in kept_parts):
                    continue
            if not roofs.is_empty:
                overlap = sum(part.intersection(roofs).area for part in kept_parts)
                if overlap > 0.5 * sum(part.area for part in kept_parts):
                    continue
        gardens.append((element["id"], label or "(unnamed)", leisure, kept_parts))

    ids = {item[0] for item in gardens}
    if SALISBURY not in ids or PODIUM not in ids:
        raise SystemExit(f"Required gardens missing: {sorted(ids)}")
    features = []
    for oid, label, _leisure, parts in gardens:
        for part in parts:
            features.append({"type": "Feature", "properties": {"kind": "park", "name": label, "osm_id": oid},
                             "geometry": {"type": "Polygon", "coordinates": lonlat_polygon(part)}})
    for oid, label, part in paths:
        features.append({"type": "Feature", "properties": {"kind": "path", "name": label, "osm_id": oid},
                         "geometry": {"type": "LineString", "coordinates": lonlat_line(part)}})
    spaces = public_spaces(features)
    summary = {
        "gardens": [(oid, label, round(sum(part.area for part in parts))) for oid, label, _leisure, parts in gardens],
        "paths": [(oid, label, round(part.length)) for oid, label, part in paths],
        "avenueMetres": round(avenue_length),
        "deckArea": round(deck_local.area),
        "areas": len(spaces["areas"]),
        "pathCount": len(spaces["paths"]),
    }
    return spaces, summary


def already_merged(spaces):
    return any(
        kind == "path" and any((a + 2934) ** 2 + (b - 15594) ** 2 < 40 * 40 for a, b in points)
        for kind, points in spaces.get("paths") or []
    )


def main():
    cache = Path("/tmp/harbour-survey-cache")
    cache.mkdir(parents=True, exist_ok=True)
    west, south, east, north = FETCH
    query = f"""
[out:json][timeout:90];
(
  way({AVENUE});
  way({SALISBURY});
  way({PODIUM});
  way({PROMENADE});
  relation({DECK});
  way["leisure"~"^(park|garden)$"]({south},{west},{north},{east});
  way["highway"~"^(footway|path|pedestrian|steps)$"]({south},{west},{north},{east});
);
out geom;
"""
    elements = overpass(query, cache / "tst-waterfront.json")["elements"]
    cbd_path = DIST / "cbd-buildings.json"
    packet = json.loads(cbd_path.read_text(encoding="utf-8"))
    if already_merged(packet["spaces"]):
        raise SystemExit("Tsim Sha Tsui waterfront grounds are already merged")
    before = {name: roof_count(json.loads((DIST / f"{name}-buildings.json").read_text(encoding="utf-8")))
              for name in ROOF_LOCKS}
    if before != ROOF_LOCKS:
        raise SystemExit(f"Roof locks moved before this bake: {before}")
    for name, (areas, paths) in SPACE_LOCKS.items():
        other = json.loads((DIST / f"{name}-buildings.json").read_text(encoding="utf-8"))["spaces"]
        if len(other["areas"]) != areas or len(other["paths"]) != paths:
            raise SystemExit(f"{name} spaces are not the locked baseline")
    tiles = json.dumps(packet["tiles"], separators=(",", ":"))
    chart = json.dumps(packet["chart"], separators=(",", ":"))
    spaces, summary = collect(elements, roof_tree(packet))
    if summary["areas"] < 2 or summary["pathCount"] < 1:
        raise SystemExit(f"Waterfront merge is empty: {summary}")
    packet["spaces"]["areas"].extend(spaces["areas"])
    packet["spaces"]["paths"].extend(spaces["paths"])
    if roof_count(packet) != ROOF_LOCKS["cbd"] or json.dumps(packet["tiles"], separators=(",", ":")) != tiles \
            or json.dumps(packet["chart"], separators=(",", ":")) != chart:
        raise SystemExit("CBD roofs or chart changed while merging grounds")
    cbd_path.write_bytes(json.dumps(packet, separators=(",", ":")).encode())
    summary["cbdRoofs"] = roof_count(packet)
    summary["addedAreas"] = len(spaces["areas"])
    summary["addedPaths"] = len(spaces["paths"])
    summary["clip"] = [-3750, 15280, -2450, 15780]
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
