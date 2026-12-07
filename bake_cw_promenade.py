"""Add Central and Western District Promenade footways, Tamar Park and the Observation Wheel site.

The eight waterfront park fills and the Central ferry piers already in
HarbourMarineData.shores stay as they are. This pass only fills the empty
shores.paths list and appends Tamar Park (way 138602057) plus the Observation
Wheel ground (way 323202866) and its foundation (way 323202868). This baker handles the ground layer.

Paths are OpenStreetMap footway, path and pedestrian ways in the bbox
114.122, 22.281, 114.168, 22.292, clipped to about 18 m of those park fills
and pier decks. Ways south of Connaught Road West or Lung Wo Road are dropped,
except paths on Tamar Park itself. Nothing is drawn across the gaps between
promenade sections.

    python bake_cw_promenade.py /tmp/cw-tiles --write

The directory holds OSM API map extracts (tile-*.osm) plus way-<id>.osm full
fetches for the named parks. Building packets are not touched.
"""
import argparse
import json
import math
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from bake_outdoors import DIST

EIGHT = {1193058435, 761609177, 584492824, 821891844, 84759521, 734745074, 304385597, 311799388}
TAMAR = 138602057
WHEEL = 323202866
WHEEL_CORE = 323202868
NAMED = EIGHT | {TAMAR, WHEEL, WHEEL_CORE}
BAND = 18
MIN_LENGTH = 12
SKIP_NAME = ("Expo Drive", "Wan Chai", "Convention", "HKCEC", "會議展覽", "灣仔臨時")
PATH_NOTE = (" Central and Western District Promenade footways, Tamar Park and the "
             "Hong Kong Observation Wheel site follow OpenStreetMap (retrieved 2026-12-05). "
             "The park and wheel foundation follow mapped ground outlines.")


def grid(lon, lat):
    origin = math.radians(22 + 18 / 60 + 43.68 / 3600)
    phi = math.radians(lat + 5.5 / 3600)
    delta = math.radians(lon - 8.8 / 3600 - (114 + 10 / 60 + 42.8 / 3600))
    ecc = 2 / 297 - 1 / 297 ** 2
    nu = 6378388 / math.sqrt(1 - ecc * math.sin(phi) ** 2)
    rho = 6378388 * (1 - ecc) / (1 - ecc * math.sin((phi + origin) / 2) ** 2) ** 1.5
    return nu * delta * math.cos(phi), rho * (phi - origin) + nu * delta ** 2 * math.sin(2 * phi) / 4


EAST, NORTH = grid(114.2045, 22.4352)


def metres(lon, lat):
    east, north = grid(lon, lat)
    return (east - EAST, NORTH - north)


def unproject(x, z):
    lon, lat = 114.15, 22.286
    for _ in range(12):
        mx, mz = metres(lon, lat)
        dlon, dlat = 1e-7, 1e-7
        mx1, mz1 = metres(lon + dlon, lat)
        mx2, mz2 = metres(lon, lat + dlat)
        a, b = (mx1 - mx) / dlon, (mx2 - mx) / dlat
        c, d = (mz1 - mz) / dlon, (mz2 - mz) / dlat
        det = a * d - b * c
        ex, ez = x - mx, z - mz
        lon += (d * ex - b * ez) / det
        lat += (-c * ex + a * ez) / det
    return lon, lat


def parse_file(path):
    nodes = {}
    ways = []
    for _event, el in ET.iterparse(path, events=("end",)):
        if el.tag == "node":
            nodes[el.get("id")] = (float(el.get("lon")), float(el.get("lat")))
            el.clear()
        elif el.tag == "way":
            tags = {tag.get("k"): tag.get("v") for tag in el.findall("tag")}
            coords = [nodes[nd.get("ref")] for nd in el.findall("nd") if nd.get("ref") in nodes]
            ways.append((int(el.get("id")), tags, coords))
            el.clear()
    return ways


def load_osm(directory):
    directory = Path(directory)
    foot, barrier = {}, []
    named = {}
    for path in sorted(directory.glob("*.osm")):
        for wid, tags, coords in parse_file(path):
            if wid in NAMED and len(coords) >= 4:
                prev = named.get(wid)
                if prev is None or len(coords) > len(prev[1]):
                    named[wid] = (tags, coords)
            highway = tags.get("highway")
            name = tags.get("name:en") or tags.get("name") or ""
            if (highway in ("footway", "path", "pedestrian") and len(coords) >= 2
                    and tags.get("indoor") != "yes" and tags.get("tunnel") != "yes"
                    and tags.get("access") not in ("private", "no")):
                prev = foot.get(wid)
                if prev is None or len(coords) > len(prev[2]):
                    foot[wid] = (wid, tags, coords)
            if (name in ("Connaught Road West", "Lung Wo Road") and highway in ("primary", "secondary")
                    and not tags.get("bridge") and tags.get("tunnel") != "yes" and len(coords) >= 2):
                barrier.extend(metres(lon, lat) for lon, lat in coords)
    missing = NAMED - set(named)
    if missing:
        raise ValueError(f"Missing named ways: {sorted(missing)}")
    barrier = list({(round(x), round(z)) for x, z in barrier})
    return foot, barrier, named


def as_polygon(coords):
    ring = [metres(lon, lat) for lon, lat in coords]
    if ring[0] != ring[-1]:
        ring.append(ring[0])
    poly = Polygon(ring)
    if not poly.is_valid:
        poly = poly.buffer(0)
    return poly


def local_line(coords):
    points = []
    for lon, lat in coords:
        point = metres(lon, lat)
        if not points or abs(point[0] - points[-1][0]) > 0.05 or abs(point[1] - points[-1][1]) > 0.05:
            points.append(point)
    if len(points) < 2:
        return None
    return LineString(points)


def pack_ring(poly, tolerance):
    simplified = poly.simplify(tolerance, preserve_topology=True)
    if simplified.geom_type != "Polygon" or simplified.area < 30:
        return None
    rings = []
    for coords in (simplified.exterior.coords, *(hole.coords for hole in simplified.interiors)):
        points = []
        for x, z in coords:
            point = [round(x), round(z)]
            if not points or point != points[-1]:
                points.append(point)
        if len(points) >= 4 and points[0] != points[-1]:
            points.append(points[0])
        if len(points) >= 4:
            rings.append(points)
    return rings or None


def pack_line(line):
    simplified = line.simplify(1.4, preserve_topology=False)
    points = []
    for x, z in simplified.coords:
        point = [round(x), round(z)]
        if not points or point != points[-1]:
            points.append(point)
    if len(points) < 2 or LineString(points).length < MIN_LENGTH:
        return None
    return points


def inland(x, z, barrier, slack=6):
    near = [rz for rx, rz in barrier if abs(x - rx) <= 40]
    if not near:
        return False
    return z > min(near) + slack


def load_marine():
    path = DIST / "marine-data.js"
    text = path.read_text(encoding="utf-8")
    start, end = text.index("{"), text.rindex("}")
    return path, text[:start], json.loads(text[start:end + 1]), text[end + 1:]


def existing_geometry(data):
    parks, piers = [], []
    for kind, rings in data["shores"]["areas"]:
        poly = Polygon(rings[0], rings[1:])
        if not poly.is_valid:
            poly = poly.buffer(0)
        (parks if kind == "park" else piers).append(poly)
    return parks, piers


def select(foot, barrier, eight, piers, tamar, wheel):
    core = unary_union([*eight, *piers, wheel])
    region = unary_union([unary_union(eight).buffer(BAND), unary_union(piers).buffer(BAND),
                          wheel.buffer(10), tamar.buffer(6)])
    on_ground = unary_union([*eight, tamar, wheel]).buffer(2)
    raw_zone = unary_union([*eight, *piers]).buffer(30)
    raw = 0
    segments = []
    for wid, tags, coords in foot.values():
        line = local_line(coords)
        if line is None:
            continue
        label = tags.get("name:en") or tags.get("name") or ""
        if line.intersects(raw_zone):
            raw += 1
        if any(token in label for token in SKIP_NAME):
            continue
        if not line.intersects(region):
            continue
        inter = line.intersection(region)
        parts = list(inter.geoms) if hasattr(inter, "geoms") else [inter]
        for part in parts:
            if part.geom_type != "LineString" or part.length < MIN_LENGTH:
                continue
            mid = part.interpolate(0.5, normalized=True)
            if inland(mid.x, mid.y, barrier) and on_ground.distance(mid) > 0.5:
                continue
            # Stay west of the Wan Chai / HKCEC approach. Central Section ends near x=-3757.
            if mid.x > -3720 and unary_union(eight).distance(mid) > 8:
                continue
            packed = pack_line(part)
            if packed:
                segments.append((wid, packed, label, part))
    segments.sort(key=lambda item: (sum(p[0] for p in item[1]) / len(item[1]), item[0], item[1][0][1]))
    return raw, segments


def new_fills(parks, named):
    fills = []
    for wid, tolerance in ((TAMAR, 2.5), (WHEEL, 1.5), (WHEEL_CORE, 0.8)):
        tags, coords = named[wid]
        poly = as_polygon(coords)
        if any(poly.intersection(other).area > 0.5 * poly.area for other in parks):
            continue
        rings = pack_ring(poly, tolerance)
        if not rings:
            raise ValueError(f"Way {wid} did not survive simplification")
        name = tags.get("name:en") or tags.get("name") or ""
        fills.append((wid, name, ["park", rings], poly))
    return fills


def lonlat_line(points):
    return [[round(lon, 6), round(lat, 6)] for lon, lat in (unproject(x, z) for x, z in points)]


def update_archive(fills, segments):
    archive = DIST / "harbour-map-data.zip"
    with ZipFile(archive) as zipped:
        raw = zipped.read("victoria-harbour-shore.geojson")
    collection = json.loads(raw)
    existing = len(collection["features"])
    for wid, name, (_kind, rings), _poly in fills:
        collection["features"].append({
            "type": "Feature",
            "properties": {"kind": "park", "osm_id": wid, "name": name},
            "geometry": {"type": "Polygon", "coordinates": [[[round(x, 6), round(y, 6)] for x, y in ring]
                                                            for ring in (lonlat_ring(ring) for ring in rings)]},
        })
    seen = set()
    for wid, points, label, _part in segments:
        key = (wid, tuple(tuple(p) for p in points))
        if key in seen:
            continue
        seen.add(key)
        collection["features"].append({
            "type": "Feature",
            "properties": {"kind": "path", "osm_id": wid, "name": label},
            "geometry": {"type": "LineString", "coordinates": lonlat_line(points)},
        })
    payload = json.dumps(collection, separators=(",", ":")).encode()
    # Existing features stay first and keep their previous encoding.
    rebuilt = json.dumps({"type": "FeatureCollection", "features": collection["features"][:existing]},
                         separators=(",", ":")).encode()
    if rebuilt != raw:
        raise ValueError("Victoria Harbour shore archive would rewrite existing features")
    output = bytearray()
    from io import BytesIO
    buffer = BytesIO()
    with ZipFile(archive) as original, ZipFile(buffer, "w") as dest:
        for entry in original.infolist():
            content = original.read(entry)
            if entry.filename == "victoria-harbour-shore.geojson":
                continue
            if entry.filename == "SOURCES.txt":
                lines = [line for line in content.decode().splitlines()
                         if not line.startswith("victoria-harbour-shore.geojson:")]
                lines.append("victoria-harbour-shore.geojson: Victoria Harbour piers, promenades and "
                             "typhoon-shelter breakwaters on both shores, plus Central and Western "
                             "promenade footways, Tamar Park and the Observation Wheel outline. "
                             "© OpenStreetMap contributors, ODbL 1.0.")
                content = ("\n".join(lines) + "\n").encode()
            dest.writestr(entry, content)
        dest.writestr(ZipInfo("victoria-harbour-shore.geojson", (2026, 12, 5, 0, 0, 0)), payload,
                      compress_type=ZIP_DEFLATED)
    archive.write_bytes(buffer.getvalue())


def lonlat_ring(points):
    return [unproject(x, z) for x, z in points]


def bake(directory, write):
    foot, barrier, named = load_osm(directory)
    path, prefix, data, suffix = load_marine()
    parks, piers = existing_geometry(data)
    eight_ids = set()
    eight = []
    for wid in EIGHT:
        poly = as_polygon(named[wid][1])
        best = max(parks, key=lambda other: poly.intersection(other).area)
        overlap = poly.intersection(best).area / poly.area
        if overlap < 0.9:
            raise ValueError(f"Live park for way {wid} does not match the shore packet ({overlap:.2f})")
        eight.append(best)
        eight_ids.add(id(best))
    if len(eight_ids) != 8:
        raise ValueError("Named promenade ways did not match eight distinct live parks")
    near_piers = []
    eight_union = unary_union(eight)
    for poly in piers:
        if poly.distance(eight_union) < 35 and poly.centroid.y > 15800 and poly.centroid.x < -3600:
            near_piers.append(poly)
    # Star Ferry pier and hall sit in facilities, not only in shores.areas.
    for feature in data["facilities"]["central"]:
        if feature[1]:
            near_piers.append(Polygon(feature[2]))
    tamar = as_polygon(named[TAMAR][1])
    wheel = as_polygon(named[WHEEL][1])
    raw, segments = select(foot, barrier, eight, near_piers, tamar, wheel)
    fills = new_fills(parks, named)
    print(f"raw touches within 30 m: {raw}")
    print(f"path segments: {len(segments)}")
    print(f"new fills: {[(wid, name, round(poly.area)) for wid, name, _packed, poly in fills]}")
    if not 80 <= len(segments) <= 180:
        raise ValueError(f"Expected 80–180 promenade segments, got {len(segments)}")
    if len(fills) != 3:
        raise ValueError("Tamar Park and both Observation Wheel outlines must be new fills")
    for wid, poly in ((park_id, as_polygon(named[park_id][1])) for park_id in EIGHT):
        if not any(part.distance(poly) < 20 for _wid, _points, _label, part in segments):
            raise ValueError(f"No promenade path within 20 m of way {wid}")
    if not any(part.distance(tamar) < 8 for _wid, _points, _label, part in segments):
        raise ValueError("Tamar Park has no mapped path")
    xs, zs = [], []
    for _wid, points, _label, _part in segments:
        for x, z in points:
            xs.append(x)
            zs.append(z)
    print(f"path extent x {min(xs)}..{max(xs)} z {min(zs)}..{max(zs)}")
    if min(zs) < 15800 or max(zs) > 17450 or min(xs) < -8600 or max(xs) > -3600:
        raise ValueError("A promenade path left the Central and Western north shore")
    before_areas = json.dumps(data["shores"]["areas"], separators=(",", ":"))
    before_rest = {key: data[key] for key in data if key != "shores"}
    foreign = []
    for kind, points in data["shores"]["paths"]:
        mid_x = sum(p[0] for p in points) / len(points)
        mid_z = sum(p[1] for p in points) / len(points)
        if not (-8600 <= mid_x <= -3600 and 15800 <= mid_z <= 17450):
            foreign.append([kind, points])
    data["shores"]["paths"] = foreign + [["path", points] for _wid, points, _label, _part in segments]
    for _wid, _name, packed, _poly in fills:
        data["shores"]["areas"].append(packed)
    if PATH_NOTE.strip() not in data["shores"]["source"]:
        data["shores"]["source"] = data["shores"]["source"].rstrip() + PATH_NOTE
    if json.dumps(data["shores"]["areas"][:len(json.loads(before_areas))], separators=(",", ":")) != before_areas:
        raise ValueError("Existing shore areas were rewritten")
    if json.dumps({key: data[key] for key in data if key != "shores"}, separators=(",", ":")) != json.dumps(before_rest, separators=(",", ":")):
        raise ValueError("Facilities, ferries or water were rewritten")
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    if not write:
        print("dry run")
        return
    path.write_text(prefix + body + suffix, encoding="utf-8")
    update_archive(fills, segments)
    print("wrote", path.name, "and victoria-harbour-shore.geojson")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm", type=Path, help="Directory of OSM API extracts")
    parser.add_argument("--write", action="store_true")
    bake(parser.parse_args().osm, parser.parse_args().write)
