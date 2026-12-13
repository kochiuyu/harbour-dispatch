"""Fill Tolo Harbour shores from the Lands Department building survey and OpenStreetMap.

Tai Po and Tai Mei Tuk become surveyed town tiles, like Sha Tin. Ma On Shan Park,
the promenade and Sha Tin Park keep the town roofs and gain mapped grounds and paths.
Pak Shek Kok adds survey roofs only outside the Science Park and CUHK campuses.
"""
import argparse
import base64
import json
import math
import re
import struct
import time
from collections import defaultdict
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from opencc import OpenCC
from pyproj import Transformer
from shapely import from_geojson, make_valid, prepare
from shapely.geometry import LineString, Point, Polygon, box, mapping, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

from bake_cbd import public_spaces
from bake_outdoors import DIST, metres, shatin_paths
from bake_shatin import bake, download, query

OVERPASS = "https://overpass.openstreetmap.fr/api/interpreter"
SHORE = {"source": "© OpenStreetMap contributors, ODbL 1.0"}
LANDS = "Building layer © HKSAR Government, Lands Department, via the CSDI Portal. https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158"
# Campus masses and the mapped Science Park pier stay as they are.
RICH = box(-500, -200, 1600, 1750)
# Sha Tin survey already starts at this seam. Do not redraw it.
SEAM = 3280
CORRIDOR = {"SHT", "FOT", "RAC", "UNI", "TAP", "TWO", "TSH", "HEO", "MOS", "WKS"}
# Empty exit lists are filled from subway entrances mapped beside the station.
EXIT_STATIONS = {"UNI", "SHT"}
PARKS = {
    "w111577520": "park",   # Tai Po Waterfront Park
    "w146471503": "park",   # Yuen Chau Tsai Park
    "w146471059": "park",   # Kwong Fuk Park
    "r12917211": "park",    # Ma On Shan Park
    "w258237484": "park",   # Ma On Shan Promenade
    "w32559006": "park",    # Sha Tin Park
}
PIERS = {
    "w249131872", "w249131873",  # Tai Mei Tuk Pier No.2 and No.1
    "w111103518",                # Wu Kwai Sha Pier
    "w243745490",                # Yuen Chau Tsai pier
    "w1430209137",               # Ma Liu Shui New Ferry Pier
}
SPORTS = {"soccer": "pitch", "basketball": "hardcourt", "tennis": "tennis", "athletics": "running-track"}
TO_GRID = Transformer.from_crs(4326, 2326, always_xy=True)
TO_GEO = Transformer.from_crs(2326, 4326, always_xy=True)
ORIGIN = TO_GRID.transform(114.2045, 22.4352)
CHINESE = OpenCC("t2s")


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
            time.sleep(2 ** attempt)
    raise RuntimeError(f"Overpass failed: {last}")


def download_named(bbox, where):
    """Same paging as the Sha Tin bake, with Traditional Chinese names kept."""
    ids = sorted(query(f="json", geometry=bbox, geometryType="esriGeometryEnvelope", inSR=4326, where=where,
                       returnIdsOnly="true")["objectIds"] or [])
    features = []
    for start in range(0, len(ids), 200):
        batch = ids[start:start + 200]
        rows = query(f="geojson", objectIds=",".join(map(str, batch)), outSR=4326,
                     outFields="OBJECTID,BuildingCSUID,BuildingBlockType,BuildingNameEN,BuildingNameTC,TopHeight,BaseHeight",
                     geometryPrecision=7)["features"]
        if {row["properties"]["OBJECTID"] for row in rows} != set(batch):
            raise ValueError("Incomplete Building layer response")
        features.extend(rows)
    return features


def fetch_buildings(cache, name, bbox, where, named=False):
    path = cache / (name + ".json")
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    for attempt in range(4):
        try:
            rows = download_named(bbox, where) if named else download(bbox, where)
            break
        except (URLError, TimeoutError, RuntimeError):
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)
    path.write_text(json.dumps(rows, separators=(",", ":")), encoding="utf-8")
    return rows


def iter_blocks(encoded):
    data = base64.b64decode(encoded or "")
    offset = 0
    while offset < len(data):
        start = offset
        height, _style, rings, points, indices = struct.unpack_from("<5h", data, offset)
        lengths = struct.unpack_from(f"<{rings}h", data, offset + 10)
        offset += 10 + rings * 2
        vertices = list(struct.iter_unpack("<2h", data[offset:offset + 4 * points]))
        offset += 4 * points + 2 * indices
        yield vertices, lengths, height / 10, data[start:offset]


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


def mesh_index(entries):
    shapes, heights, raws = [], [], []
    for encoded in entries:
        for vertices, lengths, height, raw in iter_blocks(encoded):
            poly = as_polygon(vertices, lengths)
            if poly is None or poly.is_empty:
                continue
            shapes.append(poly)
            heights.append(height)
            raws.append(raw)
    return (STRtree(shapes), heights, raws) if shapes else (None, [], [])


def overlaps(tree, heights, poly, threshold=0.45):
    if tree is None or poly.is_empty:
        return False
    for index in tree.query(poly):
        other = tree.geometries[index]
        smaller = min(poly.area, other.area)
        if smaller <= 0:
            continue
        if poly.intersection(other).area >= smaller * threshold:
            return True
    return False


def local_polygon(feature):
    geometry = shape(feature["geometry"])
    if geometry.is_empty:
        return None
    parts = []
    geoms = geometry.geoms if geometry.geom_type.startswith("Multi") else [geometry]
    for geom in geoms:
        if geom.geom_type != "Polygon":
            continue
        rings = [[metres(point) for point in ring] for ring in geom.__geo_interface__["coordinates"]]
        poly = Polygon(rings[0], rings[1:])
        if not poly.is_valid:
            poly = make_valid(poly)
        if not poly.is_empty:
            parts.append(poly)
    if not parts:
        return None
    return unary_union(parts)


def filter_fresh(features, occupied):
    fresh, covered = [], []
    tree, _heights, _raws = occupied
    for feature in features:
        poly = local_polygon(feature)
        if poly is None or poly.area < 25:
            continue
        if overlaps(tree, None, poly):
            covered.append(poly)
        else:
            fresh.append(feature)
            covered.append(poly)
    return fresh, covered


def parts_of(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom]
    if geom.geom_type == "MultiPolygon":
        return [part for part in geom.geoms if not part.is_empty]
    return []


def shoreline_sampler(terrain):
    cells = base64.b64decode(terrain["cells"])
    pier = terrain.get("sciencePier") or []

    def signed(x, z):
        column = (x * .022 - terrain["x0"]) / terrain["step"]
        row = (z * .022 - terrain["z0"]) / terrain["step"]
        i, j = math.floor(column), math.floor(row)
        u, v = column - i, row - j

        def at(dx, dz):
            return cells[4 * ((j + dz) * terrain["cols"] + i + dx) + 2] - 128

        if u + v <= 1:
            return at(0, 0) * (1 - u - v) + at(1, 0) * u + at(0, 1) * v
        return at(1, 1) * (u + v - 1) + at(1, 0) * (1 - v) + at(0, 1) * (1 - u)

    def on_pier(x, z):
        if len(pier) < 3:
            return False
        sides = []
        for index, (ax, az) in enumerate(pier):
            bx, bz = pier[(index + 1) % len(pier)]
            sides.append((bx - ax) * (z - az) - (bz - az) * (x - ax))
        return all(value >= 0 for value in sides) or all(value <= 0 for value in sides)

    def supported(poly):
        for part in parts_of(poly):
            ring = list(part.exterior.coords)
            for start, end in zip(ring, ring[1:]):
                steps = max(1, math.ceil(math.hypot(end[0] - start[0], end[1] - start[1]) / 8))
                for step in range(steps):
                    x = start[0] + (end[0] - start[0]) * step / steps
                    z = start[1] + (end[1] - start[1]) * step / steps
                    if signed(x, z) <= 0 and not on_pier(x, z):
                        return False
        return True

    return supported


def campus_mask():
    text = (DIST / "landmark-data.js").read_text(encoding="utf-8")
    payload = text.split("const CampusGeometry=", 1)[1]
    data = json.JSONDecoder().raw_decode(payload)[0]
    parts = []
    for key in ("science", "cuhk"):
        for ring in data[key]["buildings"]:
            if len(ring) >= 3:
                parts.append(Polygon(ring).buffer(40))
    return unary_union(parts)


def drop_blocks(encoded, coverage, protect=None):
    kept, removed = bytearray(), 0
    for vertices, lengths, _height, raw in iter_blocks(encoded):
        poly = as_polygon(vertices, lengths)
        if poly is not None and coverage.covers(poly.centroid):
            if protect is not None and protect.covers(poly.centroid):
                kept.extend(raw)
                continue
            removed += 1
            continue
        kept.extend(raw)
    return base64.b64encode(kept).decode(), removed


def retarget_heights(encoded, tree, targets, protected):
    """Replace a coarse estimated height when the surveyed outline agrees."""
    if tree is None:
        return encoded, 0
    data = base64.b64decode(encoded or "")
    changed = 0
    offset = 0
    out = bytearray()
    while offset < len(data):
        start = offset
        height, _style, rings, points, indices = struct.unpack_from("<5h", data, offset)
        lengths = struct.unpack_from(f"<{rings}h", data, offset + 10)
        offset += 10 + rings * 2 + 4 * points + 2 * indices
        raw = bytearray(data[start:offset])
        vertices = list(struct.iter_unpack("<2h", raw[10 + rings * 2:10 + rings * 2 + 4 * points]))
        poly = as_polygon(vertices, lengths)
        metres_high = height / 10
        if poly is not None and not protected.covers(poly.centroid):
            best = None
            for index in tree.query(poly):
                other = tree.geometries[index]
                smaller, larger = sorted((poly.area, other.area))
                if larger <= 0 or smaller < larger * 0.72:
                    continue
                shared = poly.intersection(other).area
                if shared < larger * 0.8:
                    continue
                surveyed = targets[index]
                if best is None or abs(surveyed - metres_high) > abs(best - metres_high):
                    best = surveyed
            if best is not None and abs(best - metres_high) > 4 and 3 <= best <= 180:
                if not (metres_high > 20 and best < metres_high * 0.5):
                    struct.pack_into("<h", raw, 0, int(round(best * 10)))
                    changed += 1
        out.extend(raw)
    return base64.b64encode(out).decode(), changed


def element_geometry(element):
    if element["type"] == "way":
        coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
        if len(coords) < 2:
            return None
        closed = coords[0] == coords[-1] and len(coords) >= 4
        return Polygon(coords) if closed else LineString(coords)
    if element["type"] != "relation":
        return None
    outers, inners = [], []
    for member in element.get("members") or []:
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        if len(coords) < 4 or coords[0] != coords[-1]:
            continue
        (outers if member.get("role") != "inner" else inners).append(coords)
    if not outers:
        return None
    if len(outers) == 1:
        holes = [ring for ring in inners if Polygon(ring).within(Polygon(outers[0]))]
        return Polygon(outers[0], holes)
    return unary_union([Polygon(ring) for ring in outers])


def load_mapped(cache):
    park_ids = ",".join(item[1:] for item in PARKS if item.startswith("w"))
    rel_ids = ",".join(item[1:] for item in PARKS if item.startswith("r"))
    pier_ids = ",".join(item[1:] for item in PIERS)
    query = f"""
[out:json][timeout:180];
(
  way(id:{park_ids},{pier_ids});
  relation(id:{rel_ids});
  way["leisure"="park"](22.462,114.218,22.482,114.248);
  way["leisure"~"pitch|playground|track"](22.438,114.150,22.485,114.250);
  way["highway"~"footway|path|pedestrian|steps"](22.438,114.150,22.462,114.198);
  way["highway"~"footway|path|pedestrian|steps"](22.462,114.218,22.482,114.248);
  way["highway"~"footway|path|pedestrian|steps"](22.412,114.220,22.432,114.242);
  way["highway"~"footway|path|pedestrian|steps"](22.374,114.184,22.386,114.196);
  way(1430209137);
  way(33411938);  // Lake Ad Excellentiam, including its western duck pond
  node["railway"="subway_entrance"](around:450,22.4139,114.2102);
  node["railway"="subway_entrance"](around:450,22.3827,114.1878);
);
out geom;
"""
    data = overpass(query, cache / "tolo-osm-cuhk-lake.json")
    return data["elements"]


def shore_features(elements):
    parks, extras = [], []
    for element in elements:
        tags = element.get("tags") or {}
        key = ("r" if element["type"] == "relation" else "w") + str(element["id"])
        geometry = element_geometry(element)
        if geometry is None or geometry.is_empty:
            continue
        if key in PARKS or (tags.get("leisure") == "park" and key not in PIERS):
            parks.append((PARKS.get(key, "park"), tags.get("name:en") or tags.get("name") or "", geometry))
        elif key == "w33411938" and tags.get("natural") == "water":
            extras.append(("water", "Lake Ad Excellentiam", geometry))
        elif element.get("id") == 1430209137:
            continue
        elif key in PIERS or tags.get("man_made") == "pier":
            extras.append(("pier", tags.get("name:en") or tags.get("name") or "", geometry))
        elif tags.get("leisure") in ("pitch", "track", "playground"):
            kind = SPORTS.get((tags.get("sport") or "").split(";")[0], "pitch")
            extras.append((kind, tags.get("name:en") or "", geometry))
        elif tags.get("highway") in ("footway", "path", "pedestrian", "steps"):
            if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("no", "private"):
                continue
            extras.append(("path", "", geometry))
    grounds = unary_union([geom for _kind, _name, geom in parks if geom.geom_type in ("Polygon", "MultiPolygon")])
    features = []
    for kind, name, geom in parks:
        features.append((kind, name, geom))
    for kind, name, geom in extras:
        if kind == "path":
            geom = geom.intersection(grounds.buffer(0.00015))
        elif kind not in ("pier", "water"):
            geom = geom.intersection(grounds)
        if geom.is_empty:
            continue
        features.append((kind, name, geom))
    output = []
    for kind, name, geom in features:
        parts = getattr(geom, "geoms", [geom])
        for part in parts:
            if part.is_empty:
                continue
            if kind == "pier" and part.geom_type == "LineString":
                part = LineString([metres(point) for point in part.coords]).buffer(3.2, cap_style=2)
                part = shape(mapping_local_to_wgs(part))
            if part.geom_type not in ("Polygon", "LineString"):
                continue
            output.append({"type": "Feature", "properties": {"kind": kind, "name": name},
                           "geometry": mapping(part)})
    return output


def mapping_local_to_wgs(poly):
    """Inverse of metres() for a small deck buffered in the local grid."""
    # A pier centreline is buffered after projection. Rebuild lon/lat from the grid.
    from bake_outdoors import EAST, NORTH, grid

    def inverse(x, z):
        # Local search around the forward projection. The grid is smooth here.
        lon, lat = 114.2, 22.45
        for _ in range(12):
            east, north = grid(lon, lat)
            fx, fz = east - EAST, NORTH - north
            lon += (x - fx) / 90000
            lat -= (z - fz) / 110000
        return lon, lat

    rings = [poly.exterior, *poly.interiors]
    coordinates = [[inverse(x, z) for x, z in ring.coords] for ring in rings]
    return {"type": "Polygon", "coordinates": coordinates}


def parse_chart(text):
    marker = "const HarbourOutdoorData="
    start = text.index(marker) + len(marker)
    data, end = json.JSONDecoder().raw_decode(text[start:])
    return data, start, start + end


def ring_centroid(match):
    x, z = int(match.group(1)), int(match.group(2))
    xs, zs = [x], [z]
    for pair in match.group(3).split():
        dx, dz = pair.split(",")
        x += int(dx)
        z += int(dz)
        xs.append(x)
        zs.append(z)
    return sum(xs) / len(xs), sum(zs) / len(zs)


RING = re.compile(r"M(-?\d+),(-?\d+)l([^z]*)z")


def rewrite_chart(data, coverage, additions):
    buildings = []
    removed = 0
    for style, paths in data["buildings"]:
        kept = []
        for match in RING.finditer(paths):
            point = Point(*ring_centroid(match))
            if coverage is not None and coverage.covers(point):
                removed += 1
                continue
            kept.append(match.group(0))
        if kept:
            buildings.append([style, "".join(kept)])
    buildings.extend(additions)
    data["buildings"] = buildings
    return removed


def patch_const(path, const, mutate):
    text = path.read_text(encoding="utf-8")
    marker = f"const {const}="
    start = text.index(marker) + len(marker)
    data, length = json.JSONDecoder().raw_decode(text[start:])
    mutate(data)
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text[:start] + blob + text[start + length:], encoding="utf-8")


def nearest_station(stations, point):
    return min(stations, key=lambda code: math.hypot(stations[code]["point"][0] - point[0],
                                                      stations[code]["point"][1] - point[1]))


def apply_exits(elements, stations):
    added = defaultdict(list)
    for element in elements:
        tags = element.get("tags") or {}
        if tags.get("railway") != "subway_entrance":
            continue
        label = tags.get("ref") or tags.get("loc_ref")
        if not label or not re.fullmatch(r"[A-Z][0-9]{0,2}", label):
            continue
        point = metres((element["lon"], element["lat"]))
        code = nearest_station(stations, point)
        distance = math.hypot(stations[code]["point"][0] - point[0], stations[code]["point"][1] - point[1])
        if code in EXIT_STATIONS and distance <= 360 and not stations[code]["exits"]:
            added[code].append([label, *point])
    for code, rows in added.items():
        stations[code]["exits"] = sorted(rows)
    return {code: len(rows) for code, rows in added.items()}


def station_landmarks(cache, stations):
    civic = re.compile(r"\b(mall|plaza|shopping|market|library|theatre|theater|museum|town hall|sports cent|"
                       r"cultural cent|community (hall|cent)|stadium|hotel|concourse|pavilion|university)", re.I)
    generic = re.compile(r"substation|pump|ventilation|switch(room|gear)|plant room|plant building|"
                         r"toilet|car park|footbridge|^block\s|^tower\s*\d|^lift\b|kiosk|police|"
                         r"storage|\bdepot\b|administration building|railway house|market office", re.I)
    suffix = re.compile(r"\s*\(?\s*(tower|block)\s+[\w-]+\s*\)?$", re.I)
    where = "Shape_Area >= 40 AND TopHeight > BaseHeight AND BuildingNameEN IS NOT NULL AND BuildingNameTC IS NOT NULL"
    updated = {}
    for code in sorted(CORRIDOR):
        x, z = stations[code]["point"]
        lon, lat = TO_GEO.transform(ORIGIN[0] + x, ORIGIN[1] - z)
        bbox = f"{lon-0.006:.5f},{lat-0.005:.5f},{lon+0.006:.5f},{lat+0.005:.5f}"
        rows = fetch_buildings(cache, "names-" + code, bbox, where, named=True)
        centre = Point(x, z)
        candidates = []
        for feature in rows:
            props = feature["properties"]
            name, hk = (props.get("BuildingNameEN") or "").strip(), (props.get("BuildingNameTC") or "").strip()
            if not name or not hk or generic.search(name):
                continue
            poly = local_polygon(feature)
            if poly is None or poly.area < 180:
                continue
            pin = poly.representative_point()
            distance = centre.distance(pin)
            if distance > 500:
                continue
            rank = 0 if civic.search(name) and not suffix.search(name) else 1
            height = round(props["TopHeight"] - props["BaseHeight"])
            candidates.append((rank, distance, name, hk, [round(pin.x), round(pin.y)], height))
        picks, families = [], set()
        for _rank, _distance, name, hk, point, height in sorted(candidates):
            family = suffix.sub("", name.casefold().removeprefix("mtr ")).strip()
            if family in families or any(item["hk"] == hk or Point(item["point"]).distance(Point(point)) < 55 for item in picks):
                continue
            families.add(family)
            picks.append(dict(en=name, hk=hk, cn=CHINESE.convert(hk), point=point, height=max(height, 0)))
            if len(picks) == 8:
                break
        # Keep an existing glossary translation when the survey's English name is already used.
        messages = (DIST / "zh.js").read_text(encoding="utf-8")
        filtered = []
        for pick in picks:
            quoted = json.dumps(pick["en"], ensure_ascii=False)
            if quoted in messages and json.dumps(pick["hk"], ensure_ascii=False) not in messages:
                continue
            filtered.append(pick)
        if filtered:
            updated[code] = filtered
    return updated


def adjust_kaito(marine, pier_rings):
    """Keep the simulated kaito hull off a newly mapped Ma Liu Shui pier."""
    line = marine["ferries"]["tolo-kaito"]
    piers = [Polygon(ring) for ring in pier_rings if len(ring) >= 4]
    moved = False
    for _step in range(16):
        if all(poly.distance(Point(line[0])) > 10 for poly in piers):
            return moved
        nxt = line[1]
        updated = [round(line[0][0] * 0.6 + nxt[0] * 0.4), round(line[0][1] * 0.6 + nxt[1] * 0.4)]
        if updated == line[0] or updated == nxt:
            line.pop(0)
        else:
            line[0] = updated
        moved = True
        if len(line) < 8:
            break
    if any(poly.distance(Point(line[0])) <= 10 for poly in piers):
        raise ValueError("Ma Liu Shui berth stays inside a mapped pier")
    return moved


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    terrain_path = DIST / "terrain-data.json"
    terrain = json.loads(terrain_path.read_text(encoding="utf-8"))
    if terrain.get("toloShores"):
        raise SystemExit("Tolo shore bake already applied. Restore terrain-data.json before running again.")
    where = "Shape_Area >= 35 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
    tai_po = fetch_buildings(cache, "tai-po", "114.148,22.438,114.198,22.462", where)
    tai_mei = fetch_buildings(cache, "tai-mei-tuk", "114.216,22.462,114.250,22.484", where)
    science = fetch_buildings(cache, "pak-shek-kok", "114.190,22.408,114.226,22.442", where)
    sha_tin_extra = []
    for name, bbox in (
        ("sha-tin-west", "114.152,22.358,114.176,22.408"),
        ("sha-tin-south", "114.174,22.352,114.230,22.376"),
        ("sha-tin-east", "114.224,22.372,114.242,22.408"),
    ):
        sha_tin_extra.extend(fetch_buildings(cache, name, bbox, "Shape_Area >= 110 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"))

    occupied_encoded = []
    for tile in terrain["shaTin"] + terrain["northernBuildings"]:
        occupied_encoded.extend(tile[layer] for layer in ("skyline", "detail"))
    for path in sorted((DIST / "station-areas").glob("station-*.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet["tiles"]:
            occupied_encoded.extend(tile[layer] for layer in ("skyline", "detail"))
    occupied = mesh_index(occupied_encoded)
    protected = unary_union([RICH, campus_mask()])
    supported = shoreline_sampler(terrain)

    def accept_science(feature):
        poly = local_polygon(feature)
        if poly is None or poly.area < 40:
            return False
        if protected.intersects(poly) and protected.intersection(poly).area > poly.area * 0.35:
            return False
        if poly.centroid.y > SEAM or poly.centroid.y < -900:
            return False
        if overlaps(*occupied[:2], poly, occupied[0] and 0.4):
            return False
        return supported(poly)

    science_cover = []
    kept_science = []
    for feature in science:
        if not accept_science(feature):
            continue
        poly = local_polygon(feature)
        kept_science.append(feature)
        science_cover.extend(parts_of(poly))
    science = kept_science
    tai_po_fresh, tai_po_cover = filter_fresh(tai_po, occupied)
    tai_mei_fresh, _tai_mei_cover = filter_fresh(tai_mei, occupied)
    extra_fresh, _extra_cover = filter_fresh(sha_tin_extra, occupied)
    # Keep the Sha Tin addition south of the campus seam and inside the town.
    extra_fresh = [feature for feature in extra_fresh
                   if (poly := local_polygon(feature)) is not None and poly.centroid.y >= SEAM]

    tai_po_tiles, tai_po_count = bake(tai_po_fresh, terrain, min_south=None, minimum_area=30)
    tai_mei_tiles, tai_mei_count = bake(tai_mei_fresh, terrain, min_south=None, minimum_area=24)
    science_tiles, science_count = bake(science, terrain, min_south=None, minimum_area=35) if science else ([], 0)
    extra_tiles, extra_count = bake(extra_fresh, terrain, min_south=None, minimum_area=100) if extra_fresh else ([], 0)

    coverage_parts = [poly.buffer(8) for poly in tai_po_cover if poly.centroid.y < 200 and poly.centroid.x < 200]
    coverage_parts.extend(poly.buffer(10) for poly in science_cover)
    coverage = unary_union(coverage_parts) if coverage_parts else Polygon()
    prepare(coverage)

    removed = {"main": 0, "neighbourhoods": 0}
    terrain["buildings"], removed["main"] = drop_blocks(terrain["buildings"], coverage, protected)
    for tile in terrain["neighbourhoods"]:
        tile["buildings"], count = drop_blocks(tile["buildings"], coverage, protected)
        removed["neighbourhoods"] += count

    # Height corrections use the same outlines, outside the campuses.
    height_features = fetch_buildings(cache, "pak-shek-kok", "114.190,22.408,114.226,22.442", where)
    height_shapes, height_values = [], []
    for feature in height_features:
        poly = local_polygon(feature)
        props = feature["properties"]
        if poly is None or protected.covers(poly.centroid):
            continue
        if not (-600 < poly.centroid.x < 2800 and -200 < poly.centroid.y < SEAM):
            continue
        height_shapes.append(poly)
        height_values.append(max(props["TopHeight"] - props["BaseHeight"], 3))
    height_tree = STRtree(height_shapes) if height_shapes else None
    height_changes = 0
    terrain["buildings"], changed = retarget_heights(terrain["buildings"], height_tree, height_values, protected)
    height_changes += changed
    for tile in terrain["neighbourhoods"]:
        tile["buildings"], changed = retarget_heights(tile["buildings"], height_tree, height_values, protected)
        height_changes += changed

    terrain["taiPo"] = tai_po_tiles
    terrain["taiMeiTuk"] = tai_mei_tiles
    terrain["pakShekKok"] = science_tiles
    terrain["shaTin"] = terrain["shaTin"] + extra_tiles
    terrain["toloShores"] = {
        "source": LANDS,
        "taiPo": tai_po_count,
        "taiMeiTuk": tai_mei_count,
        "pakShekKok": science_count,
        "shaTinFill": extra_count,
        "osmRemoved": removed,
        "heightsUpdated": height_changes,
    }
    elements = load_mapped(cache)
    spaces = public_spaces(shore_features(elements))
    spaces["source"] = SHORE["source"]

    outdoor_path = DIST / "outdoor-data.js"
    outdoor_text = outdoor_path.read_text(encoding="utf-8")
    outdoor, start, end = parse_chart(outdoor_text)
    additions = (shatin_paths(tai_po_tiles, max_south=None) + shatin_paths(tai_mei_tiles, max_south=None)
                 + shatin_paths(science_tiles, max_south=None) + shatin_paths(extra_tiles, max_south=None))
    removed_rings = rewrite_chart(outdoor, coverage, additions)
    outdoor["shores"] = {"areas": spaces["areas"], "paths": spaces["paths"]}
    outdoor_path.write_text(outdoor_text[:start] + json.dumps(outdoor, ensure_ascii=False, separators=(",", ":"))
                            + outdoor_text[end:], encoding="utf-8")

    def add_pier(marine):
        for element in elements:
            if element.get("id") != 1430209137:
                continue
            geometry = element_geometry(element)
            if geometry is None:
                continue
            line = geometry.exterior.coords if geometry.geom_type == "Polygon" else geometry.coords
            points = []
            for lon, lat in line:
                point = metres((lon, lat))
                if not points or points[-1] != point:
                    points.append(point)
            if len(points) >= 4:
                marine["facilities"]["ma-liu-shui"].append(["pier", True, points])
                adjust_kaito(marine, [item[2] for item in marine["facilities"]["ma-liu-shui"] if item[1]])
                return True
        return False

    patch_const(DIST / "marine-data.js", "HarbourMarineData", add_pier)

    exit_counts = {}

    def patch_stations(payload):
        exit_counts.update(apply_exits(elements, payload["stations"]))

    patch_const(DIST / "mtr-data.js", "HarbourMtrData", patch_stations)
    # Landmarks read the station file, so load it after the exit patch.
    rail = (DIST / "mtr-data.js").read_text(encoding="utf-8").split("const HarbourMtrData=", 1)[1]
    stations = json.JSONDecoder().raw_decode(rail)[0]["stations"]
    landmarks = station_landmarks(cache, stations)

    def patch_landmarks(payload):
        for code, picks in landmarks.items():
            if len(picks) > len(payload["landmarks"].get(code, [])):
                payload["landmarks"][code] = picks

    patch_const(DIST / "station-areas.js", "HarbourStationAreas", patch_landmarks)
    terrain_path.write_text(json.dumps(terrain, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    def named_point(english):
        for feature in tai_po_fresh:
            if feature["properties"].get("BuildingNameEN") == english:
                poly = local_polygon(feature)
                point = poly.representative_point()
                return [round(point.x), round(point.y), round(feature["properties"]["TopHeight"] - feature["properties"]["BaseHeight"], 1)]
        return None

    summary = {
        "taiPo": tai_po_count,
        "taiMeiTuk": tai_mei_count,
        "pakShekKok": science_count,
        "shaTinFill": extra_count,
        "removed": removed,
        "removedRings": removed_rings,
        "heightsUpdated": height_changes,
        "shores": {kind: sum(1 for item in spaces[kind]) for kind in ("areas", "paths")},
        "exits": exit_counts,
        "landmarks": {code: len(rows) for code, rows in landmarks.items()},
        "lookout": named_point("Lookout Tower"),
        "islandHouse": named_point("Island House Conservation Studies Centre"),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-tolo-cache"))
    build(parser.parse_args().cache)
