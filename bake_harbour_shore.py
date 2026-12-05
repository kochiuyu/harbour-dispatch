"""Add Victoria Harbour shore edges and the Sheung Wan–Macau high-speed ferry.

Piers, promenades and typhoon-shelter breakwaters come from the Geofabrik Hong Kong
extract (2026-12-03), the same OpenStreetMap snapshot as the other marine geometry.
The ferry follows OSM way 728258207 (Hong Kong (Sheung Wan)–Macao (Outer Harbour))
until that line leaves the chart. Macau itself is not on this chart. Timings are
simulated. Building footprints are left unchanged.

    python bake_harbour_shore.py path/to/hong-kong-261203.osm.pbf
"""
import json
import math
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

from bake_island_spaces import write_archive
from bake_outdoors import DIST

# Both shores, from the western harbour entrance to Lei Yue Mun.
FRAME = box(114.118, 22.276, 114.238, 22.320)
# Chart limits in local metres. Fade before the vessel reaches the edge.
CHART = box(-42900, -16800, 34200, 34200)
TERMINAL_REL = 2462122
BUILDING_REL = 14937822
ROUTE_WAY = 728258207
SKIP_NAMES = {
    "North Point (East) Ferry Pier",
    "North Point (West) Ferry Pier",
    "Tong Shui Road Pier",
    "North Point Promenade (Phase I)",
    "North Point Ferry Concourse Promenade",
    "North Point Promenade Pet Garden",
    "New Yau Ma Tei Public Cargo Working Area",
}
SHORE_NOTE = ("Victoria Harbour piers, promenades and breakwaters © OpenStreetMap contributors, "
              "ODbL 1.0. Geofabrik Hong Kong extract, 2026-12-03.")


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


def local_polygon(geom):
    if geom.geom_type == "Polygon":
        parts = [geom]
    elif geom.geom_type == "MultiPolygon":
        parts = list(geom.geoms)
    else:
        return []
    out = []
    for part in parts:
        shell = [metres(x, y) for x, y in part.exterior.coords]
        holes = [[metres(x, y) for x, y in ring.coords] for ring in part.interiors]
        poly = Polygon(shell, holes)
        if poly.is_valid and not poly.is_empty and poly.area > 0:
            out.append(poly)
    return out


def ring(poly, tolerance):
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


def name_of(tags):
    return tags.get("name:en") or tags.get("name") or tags.get("name:zh") or ""


def collect(pbf):
    factory = osmium.geom.WKBFactory()
    coasts, piers, breaks, parks = [], [], [], []
    relations, route = {}, None
    for obj in osmium.FileProcessor(pbf).with_locations().with_areas():
        if obj.is_area():
            oid = obj.orig_id()
            if oid in (TERMINAL_REL, BUILDING_REL) and not obj.from_way():
                relations[oid] = from_wkb(factory.create_multipolygon(obj))
            continue
        if not obj.is_way() or not len(obj.nodes) or not obj.nodes[0].location.valid():
            continue
        tags = obj.tags
        if obj.id == ROUTE_WAY:
            route = [(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
            continue
        if tags.get("natural") == "coastline":
            mid = obj.nodes[len(obj.nodes) // 2]
            if 113.7 <= mid.lon <= 114.35 and 22.05 <= mid.lat <= 22.45:
                pts = [metres(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
                if len(pts) > 1:
                    coasts.append(LineString(pts))
            continue
        mid = obj.nodes[len(obj.nodes) // 2]
        if not FRAME.covers(Point(mid.lon, mid.lat)):
            continue
        if not obj.is_closed() or len(obj.nodes) < 4:
            continue
        try:
            geom = Polygon([(n.lon, n.lat) for n in obj.nodes if n.location.valid()])
            if not geom.is_valid:
                geom = geom.buffer(0)
        except Exception:
            continue
        label = name_of(tags)
        if label in SKIP_NAMES:
            continue
        kind = tags.get("man_made")
        if kind == "pier":
            piers.append((obj.id, label, geom))
        elif kind == "breakwater":
            breaks.append((obj.id, label, geom))
        elif kind == "quay" and label:
            piers.append((obj.id, label, geom))
        elif (tags.get("leisure") in ("park", "garden") or tags.get("landuse") == "recreation_ground") and not tags.get("building"):
            blob = (label + " " + (tags.get("name:zh") or "")).lower()
            if any(token in blob for token in ("promenade", "waterfront", "harbourfront", "海濱", "海滨")):
                parks.append((obj.id, label, geom))
    if route is None or TERMINAL_REL not in relations or BUILDING_REL not in relations:
        raise ValueError("Missing Sheung Wan terminal or Macau ferry route in the extract")
    return coasts, piers, breaks, parks, relations, route


def signed_coast(tree, edges):
    def signed(point):
        pt = Point(point)
        edge = edges[int(tree.nearest(pt))]
        distance = edge.project(pt)
        projected = edge.interpolate(distance)
        before = edge.interpolate(max(0, distance - .3))
        after = edge.interpolate(min(edge.length, distance + .3))
        cross = ((after.x - before.x) * (pt.y - projected.y)
                 - (after.y - before.y) * (pt.x - projected.x))
        return pt.distance(projected) * (1 if cross < 0 else -1)
    return signed


def crosses_coast(segment, tree, edges):
    if segment.length < 1:
        return False
    for index in tree.query(segment, predicate="intersects"):
        if segment.intersects(edges[int(index)]):
            return True
    return False


def ferry_track(route, apron, signed, tree, edges):
    # The mapped way runs from Macau to Sheung Wan. Reverse it so the berth comes first.
    line = LineString([metres(lon, lat) for lon, lat in reversed(route)])
    length = line.length
    berth = None
    for step in range(0, int(length), 4):
        point = line.interpolate(step)
        if apron.distance(point) <= 18:
            continue
        if signed((point.x, point.y)) >= -12:
            continue
        berth = point
        berth_d = step
        break
    if berth is None:
        raise ValueError("No clear-water berth off the Hong Kong-Macau Ferry Terminal")
    points = [(berth.x, berth.y)]
    previous = berth
    for step in range(int(berth_d) + 40, int(length), 40):
        point = line.interpolate(step)
        if not CHART.covers(point):
            break
        segment = LineString([previous, point])
        if signed((point.x, point.y)) >= -8 or crosses_coast(segment, tree, edges):
            break
        points.append((point.x, point.y))
        previous = point
    if len(points) < 8 or LineString(points).length < 8000 or points[-1][0] > -20000:
        raise ValueError("Sheung Wan–Macau track does not reach open water on the chart")
    simplified = LineString(points).simplify(18, preserve_topology=False)
    packed = []
    for x, z in simplified.coords:
        point = [round(x), round(z)]
        if not packed or point != packed[-1]:
            packed.append(point)
    packed[0] = [round(berth.x), round(berth.y)]
    packed[-1] = [round(points[-1][0]), round(points[-1][1])]
    return packed


def terrain_coast(x, z):
    packet = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    import base64
    cells = base64.b64decode(packet["cells"])
    u = (x * .022 - packet["x0"]) / packet["step"]
    v = (z * .022 - packet["z0"]) / packet["step"]
    i, j = math.floor(u), math.floor(v)
    total = 0
    for dx in (0, 1):
        for dz in (0, 1):
            weight = (1 - abs(u - i - dx)) * (1 - abs(v - j - dz))
            total += weight * (cells[4 * (i + dx + packet["cols"] * (j + dz)) + 2] - 128) * 2
    return total


def keep_polygon(geom, occupied, minimum, maximum):
    kept = []
    for poly in local_polygon(geom):
        if not minimum <= poly.area <= maximum:
            continue
        if any(poly.intersection(other).area > .4 * poly.area for other in occupied):
            continue
        kept.append(poly)
    return kept


def bake(pbf):
    coasts, piers, breaks, parks, relations, route = collect(pbf)
    tree = STRtree(coasts)
    signed = signed_coast(tree, coasts)
    terminal = unary_union(local_polygon(relations[TERMINAL_REL]))
    building = unary_union(local_polygon(relations[BUILDING_REL]))
    apron = terminal.difference(building)
    apron_parts = [part for part in (apron.geoms if hasattr(apron, "geoms") else [apron])
                   if part.geom_type == "Polygon" and part.area > 400]
    if not apron_parts:
        raise ValueError("Hong Kong-Macau Ferry Terminal apron is missing")
    apron_shape = unary_union(apron_parts)
    data_path = DIST / "marine-data.js"
    text = data_path.read_text(encoding="utf-8")
    start, end = text.index("{"), text.rindex("}")
    data = json.loads(text[start:end + 1])
    occupied = []
    for features in data["facilities"].values():
        for _kind, closed, pts in features:
            if closed and len(pts) >= 4:
                occupied.append(Polygon(pts))
    occupied.append(apron_shape)

    areas = []
    manifest = []
    shore_features = []

    def lonlat_geometry(geom):
        if geom.geom_type != "Polygon":
            return None
        return {"type": "Polygon", "coordinates": [[[round(x, 6), round(y, 6)] for x, y in geom.exterior.coords]]}

    def add(kind, oid, label, source, polys, tolerance):
        kept_rings = []
        for poly in polys:
            rings = ring(poly, tolerance)
            if rings:
                kept_rings.append(rings)
                manifest.append((kind, oid, label or "", round(poly.area)))
        if not kept_rings:
            return
        areas.extend([kind, rings] for rings in kept_rings)
        geometry = lonlat_geometry(source)
        if geometry:
            shore_features.append({"type": "Feature", "properties": {"kind": kind, "osm_id": oid, "name": label},
                                   "geometry": geometry})

    for oid, label, geom in parks:
        add("park", oid, label, geom, keep_polygon(geom, occupied, 800, 180000), 2.5)
    for oid, label, geom in breaks:
        add("breakwater", oid, label, geom, keep_polygon(geom, occupied, 40, 80000), 1.5)
    for oid, label, geom in piers:
        add("pier", oid, label, geom, keep_polygon(geom, occupied, 80, 25000), 1.2)
    # Drop a promenade that sits almost entirely inside a larger one.
    park_shapes = []
    filtered = []
    for kind, rings in areas:
        shape = Polygon(rings[0], rings[1:])
        if kind == "park" and any(shape.intersection(other).area > .7 * shape.area for other in park_shapes):
            continue
        if kind == "park":
            park_shapes.append(shape)
        filtered.append([kind, rings])
    areas = filtered
    if sum(kind == "pier" for kind, _ in areas) < 12 or sum(kind == "park" for kind, _ in areas) < 8:
        raise ValueError("Victoria Harbour shore selection is thinner than the mapped waterfront")
    if not any(kind == "breakwater" for kind, _ in areas):
        raise ValueError("No mapped typhoon-shelter breakwater was kept")

    departure = ferry_track(route, apron_shape, signed, tree, coasts)
    coast_value = terrain_coast(*departure[0])
    if coast_value >= 0:
        raise ValueError(f"Sheung Wan berth is not on the water side of the terrain ({coast_value})")
    facility = []
    for part in apron_parts:
        rings = ring(part, 1.5)
        if rings:
            facility.append(["pier", True, rings[0]])
    if not facility:
        raise ValueError("Terminal apron did not survive simplification")
    data["facilities"]["sheung-wan"] = facility
    data["calls"]["sheung-wan"] = [list(reversed(departure)), departure]
    data["shores"] = {"source": SHORE_NOTE, "areas": areas, "paths": []}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    comment = ("/* Pier geometry, Victoria Harbour shore edges and ferry routes © OpenStreetMap contributors. "
               "The Sheung Wan–Macau crossing follows the mapped route until it leaves the chart. "
               "Other movements are illustrative. */\n")
    data_path.write_text(comment + "const HarbourMarineData=" + body
                         + ";\nif(typeof module!=='undefined')module.exports=HarbourMarineData;\n",
                         encoding="utf-8")
    apron_ll = relations[TERMINAL_REL].difference(relations[BUILDING_REL])
    apron_bits = [part for part in (apron_ll.geoms if hasattr(apron_ll, "geoms") else [apron_ll])
                  if part.geom_type == "Polygon" and not part.is_empty]
    features = []
    for part in apron_bits:
        geometry = lonlat_geometry(part)
        if geometry:
            features.append({"type": "Feature",
                             "properties": {"kind": "apron", "site": "sheung-wan", "osm_id": TERMINAL_REL,
                                            "name": "Hong Kong-Macau Ferry Terminal"},
                             "geometry": geometry})
    local_route = LineString([metres(lon, lat) for lon, lat in reversed(route)])
    cut = local_route.project(Point(departure[-1]))
    start = local_route.project(Point(departure[0]))
    kept = []
    for lon, lat in reversed(route):
        point = Point(metres(lon, lat))
        along = local_route.project(point)
        if along + 30 < start:
            continue
        if along > cut + 30:
            break
        kept.append([round(lon, 6), round(lat, 6)])
    features.append({"type": "Feature", "properties": {"kind": "ferry", "route": "sheung-wan-macau", "osm_id": ROUTE_WAY,
                     "name": "Hong Kong (Sheung Wan) - Macao (Outer Harbour)",
                     "note": "On-chart portion only. Timings in the simulator are simulated."},
                     "geometry": {"type": "LineString", "coordinates": kept}})
    write_archive({"type": "FeatureCollection", "features": features},
                  "victoria-harbour-macau-ferry.geojson",
                  "Hong Kong-Macau Ferry Terminal apron and the on-chart portion of the mapped Sheung Wan–Macau ferry route.")
    write_archive({"type": "FeatureCollection", "features": shore_features},
                  "victoria-harbour-shore.geojson",
                  "Victoria Harbour piers, promenades and typhoon-shelter breakwaters on both shores.")
    counts = {}
    for kind, _rings in areas:
        counts[kind] = counts.get(kind, 0) + 1
    print("shores", counts, "apron parts", len(facility), "track points", len(departure),
          "berth", departure[0], "offshore", departure[-1], "terrain coast", round(coast_value, 1))
    for row in manifest:
        if row[2]:
            print(f"  {row[0]:12} {row[3]:7}m² {row[2][:70]}")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    bake(parser.parse_args().pbf)
