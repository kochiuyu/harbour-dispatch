"""Expand Science Park and CUHK campus rings from named survey footprints.

The colour masks in dist/landmark-data.js stay on the rings already drawn for the
hand campus mesh. This adds Lands Department building footprints whose centroids
lie inside the named OpenStreetMap estates, then OpenStreetMap buildings in those
estates that the survey does not already cover. Mapped footways inside the same
estates are appended to the Tolo shores layer.

The bake does not rewrite terrain-data.json, does not open the RICH campus box,
and does not replace Tai Po or Ma On Shan roofs.
"""
import argparse
import json
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

from pyproj import Transformer
from shapely import make_valid, prepare
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import unary_union

from bake_outdoors import DIST, metres, simplify
from bake_shatin import query as lands_query

# Named estate polygons. These are the campus extents, not a drawn outline.
ESTATES = {
    "science": 12638453,  # Hong Kong Science Park
    "cuhk": 7802779,      # The Chinese University of Hong Kong
}
OVERPASS_SERVERS = (
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
)
LANDS_WHERE = "Shape_Area >= 35 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
# A survey footprint already represents the building when it covers this much of an OSM way.
SURVEY_OVERLAP = 0.45
MIN_PART = 35
MIN_PATH = 12


def overpass(overpass_query, cache):
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    cache.parent.mkdir(parents=True, exist_ok=True)
    last = None
    for server in OVERPASS_SERVERS:
        for attempt in range(3):
            try:
                request = Request(server, data=overpass_query.encode(), headers={"User-Agent": "harbour-dispatch-bake"})
                with urlopen(request, timeout=180) as response:
                    data = json.load(response)
                cache.write_text(json.dumps(data), encoding="utf-8")
                return data
            except (URLError, TimeoutError, json.JSONDecodeError) as error:
                last = error
                time.sleep(2 ** attempt)
    raise RuntimeError(f"Overpass failed: {last}")


def fetch_lands(cache, bbox):
    path = cache / f"lands-{bbox.replace(',', '_')}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    ids = sorted(lands_query(
        f="json", geometry=bbox, geometryType="esriGeometryEnvelope", inSR=4326,
        where=LANDS_WHERE, returnIdsOnly="true",
    )["objectIds"] or [])
    features = []
    for start in range(0, len(ids), 200):
        batch = ids[start:start + 200]
        rows = None
        for attempt in range(4):
            try:
                rows = lands_query(
                    f="geojson", objectIds=",".join(map(str, batch)), outSR=4326,
                    outFields="OBJECTID,BuildingCSUID,BuildingBlockType,BuildingNameEN,BuildingNameTC,TopHeight,BaseHeight",
                    geometryPrecision=6,
                )["features"]
                break
            except (URLError, TimeoutError, RuntimeError):
                if attempt == 3:
                    raise
                time.sleep(2 ** attempt)
        if {row["properties"]["OBJECTID"] for row in rows} != set(batch):
            raise ValueError("Incomplete Building layer response")
        features.extend(rows)
    path.write_text(json.dumps(features, separators=(",", ":")), encoding="utf-8")
    return features


def relation_polygon(element):
    outers, inners = [], []
    for member in element.get("members") or []:
        coords = [(point["lon"], point["lat"]) for point in member.get("geometry") or []]
        if len(coords) < 4 or coords[0] != coords[-1]:
            continue
        (outers if member.get("role") != "inner" else inners).append(coords)
    parts = []
    for outer in outers:
        holes = [ring for ring in inners if Polygon(ring).within(Polygon(outer))]
        parts.append(Polygon(outer, holes))
    if not parts:
        raise ValueError(f"Relation {element.get('id')} has no closed outer ring")
    geometry = unary_union(parts)
    local_parts = []
    geoms = geometry.geoms if geometry.geom_type == "MultiPolygon" else [geometry]
    for geom in geoms:
        if geom.geom_type != "Polygon":
            continue
        rings = [[metres(point) for point in ring] for ring in geom.__geo_interface__["coordinates"]]
        poly = Polygon(rings[0], rings[1:])
        if not poly.is_valid:
            poly = make_valid(poly)
        if not poly.is_empty:
            local_parts.append(poly)
    estate = unary_union(local_parts)
    if estate.is_empty:
        raise ValueError(f"Relation {element.get('id')} is empty in the local grid")
    return estate


def local_parts(geometry):
    geom = shape(geometry)
    polygons = [geom] if geom.geom_type == "Polygon" else list(geom.geoms) if geom.geom_type == "MultiPolygon" else []
    parts = []
    for polygon in polygons:
        rings = [[metres(point) for point in ring] for ring in polygon.__geo_interface__["coordinates"]]
        if len(rings[0]) < 4:
            continue
        poly = Polygon(rings[0], rings[1:])
        if not poly.is_valid:
            poly = make_valid(poly)
        pieces = [poly] if poly.geom_type == "Polygon" else list(poly.geoms) if poly.geom_type == "MultiPolygon" else []
        for piece in pieces:
            if piece.geom_type == "Polygon" and piece.area >= MIN_PART:
                parts.append(piece)
    return parts


def load_estates(cache):
    ids = ",".join(str(value) for value in ESTATES.values())
    data = overpass(f"[out:json][timeout:120];\nrelation(id:{ids});\nout geom;\n", cache / "campus-relations.json")
    by_id = {element["id"]: element for element in data["elements"]}
    estates = {}
    for key, relation_id in ESTATES.items():
        element = by_id.get(relation_id)
        if element is None:
            raise ValueError(f"Missing OSM relation {relation_id} for {key}")
        estates[key] = relation_polygon(element)
        prepare(estates[key])
    return estates


def estate_key(estates, point):
    # Science Park is tested first so a shared edge stays with the park, not the hillside.
    for key in ("science", "cuhk"):
        if estates[key].covers(point):
            return key
    return None


def js_inside(ring, x, z):
    """Same even-odd test as HarbourCampuses.buildingCampus."""
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        ax, az = ring[i]
        bx, bz = ring[j]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            inside = not inside
        j = i
    return inside


def as_ring(poly):
    piece = poly if poly.geom_type == "Polygon" else max(
        (part for part in poly.geoms if part.geom_type == "Polygon"), key=lambda part: part.area, default=None)
    if piece is None or piece.area < MIN_PART:
        return None
    simple = piece.simplify(1.1, preserve_topology=True)
    if simple.geom_type != "Polygon" or simple.area < MIN_PART * 0.8:
        simple = piece
    candidates = [simple.exterior.coords, piece.exterior.coords]
    # Area centroids of courtyard buildings fall outside the footprint.
    inside = piece.representative_point()
    for coords in candidates:
        ring = []
        for east, south in coords:
            point = [round(float(f"{east:.1f}"), 1), round(float(f"{south:.1f}"), 1)]
            if not ring or ring[-1] != point:
                ring.append(point)
        if len(ring) >= 2 and ring[0] != ring[-1]:
            ring.append(ring[0])
        if len(ring) < 4:
            continue
        if js_inside(ring, inside.x, inside.y):
            return ring
    return None


def ring_centroid(ring):
    body = ring[:-1] if ring[0] == ring[-1] else ring
    return Point(sum(point[0] for point in body) / len(body), sum(point[1] for point in body) / len(body))


def covered(union, point):
    return union is not None and not union.is_empty and union.covers(point)


def parse_const(text, name):
    marker = f"const {name}="
    start = text.index(marker) + len(marker)
    data, length = json.JSONDecoder().raw_decode(text[start:])
    return data, start, start + length


def line_parts(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type == "MultiLineString":
        return list(geom.geoms)
    if geom.geom_type == "GeometryCollection":
        parts = []
        for piece in geom.geoms:
            parts.extend(line_parts(piece))
        return parts
    return []


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    terrain_path = DIST / "terrain-data.json"
    before = terrain_path.read_bytes()
    estates = load_estates(cache)
    bounds = unary_union(list(estates.values())).bounds
    # Pad the survey query a little past the estate, in degrees, via the inverse grid.
    to_geo = Transformer.from_crs(2326, 4326, always_xy=True)
    origin = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    corners = []
    for east, south in ((bounds[0] - 80, bounds[1] - 80), (bounds[2] + 80, bounds[3] + 80)):
        lon, lat = to_geo.transform(origin[0] + east, origin[1] - south)
        corners.append((lon, lat))
    bbox = ",".join(f"{value:.5f}" for value in (
        min(point[0] for point in corners), min(point[1] for point in corners),
        max(point[0] for point in corners), max(point[1] for point in corners),
    ))
    features = fetch_lands(cache, bbox)
    # bbox is minLon,minLat,maxLon,maxLat. Overpass wants south,west,north,east.
    min_lon, min_lat, max_lon, max_lat = (float(item) for item in bbox.split(","))
    osm_bbox = f"{min_lat:.5f},{min_lon:.5f},{max_lat:.5f},{max_lon:.5f}"
    osm_key = osm_bbox.replace(",", "_")
    buildings = overpass(f"""
[out:json][timeout:180];
way["building"]({osm_bbox});
out geom;
""", cache / f"osm-buildings-{osm_key}.json")
    paths = overpass(f"""
[out:json][timeout:180];
(
  way["highway"="footway"]({osm_bbox});
  way["highway"="path"]({osm_bbox});
  way["highway"="pedestrian"]({osm_bbox});
  way["highway"="steps"]({osm_bbox});
);
out geom;
""", cache / f"osm-paths-{osm_key}.json")

    landmark_path = DIST / "landmark-data.js"
    landmark_text = landmark_path.read_text(encoding="utf-8")
    geometry, geo_start, geo_end = parse_const(landmark_text, "CampusGeometry")
    authored = {}
    authored_points = []
    for key in ("science", "cuhk"):
        authored[key] = unary_union([Polygon(ring) for ring in geometry[key]["buildings"] if len(ring) >= 4])
        prepare(authored[key])
        for ring in geometry[key]["buildings"]:
            authored_points.append((key, ring_centroid(ring)))

    def crosses_other_campus(ring, key):
        other = "cuhk" if key == "science" else "science"
        other_point = geometry[other]["point"]
        if js_inside(ring, other_point[0], other_point[1]):
            return True
        return any(js_inside(ring, point.x, point.y) for campus, point in authored_points if campus == other)

    survey = {key: [] for key in ESTATES}
    survey_rows = []
    for feature in features:
        name = feature["properties"].get("BuildingNameEN") or ""
        for part in local_parts(feature["geometry"]):
            anchor = part.representative_point()
            key = estate_key(estates, anchor)
            if key is None or covered(authored[key], anchor):
                continue
            survey[key].append(part)
            survey_rows.append((key, name, part))
    survey_union = {key: unary_union(parts) if parts else Polygon() for key, parts in survey.items()}
    for union in survey_union.values():
        if not union.is_empty:
            prepare(union)
    added = {key: [] for key in ESTATES}
    named = {key: [] for key in ESTATES}
    rejected = {"ring": 0, "other_campus": 0}
    for key, name, part in survey_rows:
        ring = as_ring(part)
        if ring is None:
            rejected["ring"] += 1
            continue
        if crosses_other_campus(ring, key):
            rejected["other_campus"] += 1
            continue
        added[key].append(ring)
        if name:
            named[key].append(name)

    osm_added = {key: [] for key in ESTATES}
    osm_names = {key: [] for key in ESTATES}
    for element in buildings["elements"]:
        tags = element.get("tags") or {}
        if tags.get("building") in ("construction", "proposed", "ruins") or tags.get("ruins") == "yes":
            continue
        coords = [(point["lon"], point["lat"]) for point in element.get("geometry") or []]
        if len(coords) < 4 or coords[0] != coords[-1]:
            continue
        poly = Polygon([metres(point) for point in coords])
        if not poly.is_valid:
            poly = make_valid(poly)
        if poly.geom_type != "Polygon" or poly.area < MIN_PART:
            continue
        anchor = poly.representative_point()
        key = estate_key(estates, anchor)
        if key is None or covered(authored[key], anchor) or covered(survey_union[key], anchor):
            continue
        shared = poly.intersection(survey_union[key]).area if not survey_union[key].is_empty else 0
        if shared >= poly.area * SURVEY_OVERLAP:
            continue
        ring = as_ring(poly)
        if ring is None:
            rejected["ring"] += 1
            continue
        if crosses_other_campus(ring, key):
            rejected["other_campus"] += 1
            continue
        osm_added[key].append(ring)
        if tags.get("name:en") or tags.get("name"):
            osm_names[key].append(tags.get("name:en") or tags.get("name"))

    for key in ("science", "cuhk"):
        geometry[key]["buildings"].extend(added[key])
        geometry[key]["buildings"].extend(osm_added[key])

    header = (
        "/* Campus rings in metres east/south of the chart origin. "
        "The original Science Park and University Mall footprints stay. "
        "Added rings are Lands Department building footprints, plus OpenStreetMap buildings the survey does not already cover, "
        "inside the named Hong Kong Science Park and CUHK estate polygons. "
        "ODbL 1.0. Building outlines © HKSAR Government, Lands Department, via the CSDI Portal. */\n"
    )
    body = landmark_text[:geo_start] + json.dumps(geometry, ensure_ascii=False, separators=(",", ":")) + landmark_text[geo_end:]
    if body.startswith("/*"):
        body = header + body[body.index("*/") + 3:].lstrip("\n")
        if not body.startswith("const "):
            body = header + "const CampusGeometry=" + json.dumps(geometry, ensure_ascii=False, separators=(",", ":")) + landmark_text[geo_end:]
    landmark_path.write_text(body, encoding="utf-8")

    outdoor_path = DIST / "outdoor-data.js"
    outdoor_text = outdoor_path.read_text(encoding="utf-8")
    outdoor, out_start, out_end = parse_const(outdoor_text, "HarbourOutdoorData")
    existing_mids = []
    for kind, line in outdoor["shores"]["paths"]:
        if kind == "path" and len(line) >= 2:
            existing_mids.append(LineString(line).interpolate(0.5, normalized=True))
    kept_paths = []
    skipped_paths = {"private": 0, "short": 0, "outside": 0, "duplicate": 0}
    campus_ground = unary_union(list(estates.values()))
    for element in paths["elements"]:
        tags = element.get("tags") or {}
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("no", "private"):
            skipped_paths["private"] += 1
            continue
        coords = [metres((point["lon"], point["lat"])) for point in element.get("geometry") or []]
        if len(coords) < 2:
            continue
        line = LineString(coords)
        if line.intersection(campus_ground).is_empty:
            skipped_paths["outside"] += 1
            continue
        for estate in estates.values():
            for part in line_parts(line.intersection(estate)):
                if part.length < MIN_PATH:
                    skipped_paths["short"] += 1
                    continue
                rounded = []
                for east, south in simplify(list(part.coords), 3):
                    point = [round(east), round(south)]
                    if not rounded or rounded[-1] != point:
                        rounded.append(point)
                if len(rounded) < 2 or LineString(rounded).length < MIN_PATH:
                    skipped_paths["short"] += 1
                    continue
                midpoint = LineString(rounded).interpolate(0.5, normalized=True)
                if any(midpoint.distance(other) < 2 for other in existing_mids):
                    skipped_paths["duplicate"] += 1
                    continue
                kept_paths.append(["path", rounded])
                existing_mids.append(midpoint)
    outdoor["shores"]["paths"].extend(kept_paths)
    outdoor_path.write_text(
        outdoor_text[:out_start] + json.dumps(outdoor, ensure_ascii=False, separators=(",", ":")) + outdoor_text[out_end:],
        encoding="utf-8",
    )
    if terrain_path.read_bytes() != before:
        raise RuntimeError("terrain-data.json changed; this bake must leave it untouched")

    def bounds_of(rings):
        xs = [point[0] for ring in rings for point in ring]
        zs = [point[1] for ring in rings for point in ring]
        if not xs:
            return None
        return [min(xs), min(zs), max(xs), max(zs)]

    summary = {
        "bbox": bbox,
        "authored": {key: len(geometry[key]["buildings"]) - len(added[key]) - len(osm_added[key]) for key in ESTATES},
        "landsAdded": {key: len(added[key]) for key in ESTATES},
        "osmAdded": {key: len(osm_added[key]) for key in ESTATES},
        "namedLands": {key: sorted(set(named[key])) for key in ESTATES},
        "namedOsm": {key: sorted(set(osm_names[key])) for key in ESTATES},
        "rejected": rejected,
        "bounds": {
            key: bounds_of(added[key] + osm_added[key]) for key in ESTATES
        },
        "estateBounds": {key: [round(value, 1) for value in estates[key].bounds] for key in ESTATES},
        "pathsAdded": len(kept_paths),
        "pathsSkipped": skipped_paths,
        "examples": {},
    }
    for key, name, part in survey_rows:
        if name and name not in summary["examples"]:
            summary["examples"][name] = [key, round(part.centroid.x, 1), round(part.centroid.y, 1)]
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-campus-cache"))
    build(parser.parse_args().cache)
