"""Bake public airport scenery and illustrative ground paths from the Hong Kong OSM extract."""
import argparse
from collections import defaultdict
from heapq import heappop, heappush
import json
import math
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import LineString, Polygon, mapping

from bake_outdoors import DIST, metres
from bake_island_spaces import write_archive

KINDS = {"runway", "taxiway", "apron", "parking_position", "jet_bridge"}

PASSENGER_APRONS = {"North Passenger Apron", "South Passenger Apron", "West Passenger Apron", "Midfield Apron"}


def ground_cover(pbf):
    """Assemble OSM areas before extracting their rings, including relation holes."""
    geometry = osmium.geom.WKBFactory()
    boundary = None
    areas = []
    stream = osmium.FileProcessor(pbf).with_locations().with_areas()
    for area in stream.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
        tags = area.tags
        if tags.get("aeroway") == "aerodrome" and tags.get("iata") == "HKG":
            boundary = from_wkb(geometry.create_multipolygon(area))
            continue
        if tags.get("aeroway") == "apron":
            kind = "apron"
        elif tags.get("landuse") == "grass" or tags.get("landcover") == "grass":
            kind = "grass"
        else:
            continue
        first = next(iter(area.outer_rings()))[0]
        if not (113.85 < first.lon < 113.96 and 22.275 < first.lat < 22.36):
            continue
        source = {"osm_way" if area.from_way() else "osm_relation": area.orig_id()}
        areas.append((kind, source, tags.get("name:en"), from_wkb(geometry.create_multipolygon(area))))
    if boundary is None:
        raise ValueError("Missing HKG aerodrome footprint")
    shapes = {"apron": [], "grass": []}
    features = []
    passengers = {}
    for kind, source, name, area in areas:
        for poly in area.geoms:
            if not boundary.covers(poly.representative_point()):
                continue
            # Quantise on the same local metre grid as the centre lines and jets.
            local = Polygon([metres(p) for p in poly.exterior.coords],
                            [[metres(p) for p in ring.coords] for ring in poly.interiors])
            if local.area < 12:
                continue
            local = local.simplify(1, preserve_topology=True)
            rings = [list(ring.coords) for ring in (local.exterior, *local.interiors)]
            if kind == "apron" and name in PASSENGER_APRONS:
                relation = source["osm_relation"]
                group = passengers.setdefault(relation, dict(name=name, relation=relation, indices=[]))
                group["indices"].append(len(shapes[kind]))
            shapes[kind].append(rings)
            tag = "aeroway" if kind == "apron" else "landcover"
            features.append(dict(type="Feature", properties={tag: kind, **source}, geometry=mapping(poly)))
    if {group["name"] for group in passengers.values()} != PASSENGER_APRONS:
        raise ValueError("Missing a named HKG passenger apron")
    shapes["passengerAprons"] = [passengers[key] for key in sorted(passengers)]
    return shapes, features


def shortest(graph, start, end, excluded):
    queue = [(0, start)]
    best, previous = {start: 0}, {}
    while queue:
        length, node = heappop(queue)
        if node == end:
            path = [node]
            while path[-1] != start:
                path.append(previous[path[-1]])
            return path[::-1]
        if length != best[node]:
            continue
        for other, weight in graph[node]:
            candidate = length + weight
            if other in excluded or candidate >= best.get(other, math.inf):
                continue
            best[other], previous[other] = candidate, node
            heappush(queue, (candidate, other))
    return []


def ground_loop(nodes, graph, all_runway_nodes):
    a, b = min(nodes), max(nodes)
    length = math.dist(a, b)
    axis = [(b[0]-a[0])/length, (b[1]-a[1])/length]
    def position(p):
        return sum((p[i]-a[i])*axis[i] for i in (0, 1))/length
    exits = sorted((p for p in nodes if p in graph and .59 < position(p) < .97),
                   key=lambda p: abs(position(p)-.78))
    entries = sorted((p for p in nodes if p in graph and .01 < position(p) < .32),
                     key=lambda p: abs(position(p)-.10))
    options = []
    for end in entries:
        for start in exits:
            path = shortest(graph, start, end, all_runway_nodes-{start, end})
            if not path:
                continue
            # Prefer a nearby parallel taxiway and gentle turns off and onto the runway.
            def alignment(p, q):
                return sum((q[i]-p[i])*axis[i] for i in (0, 1))/math.dist(p, q)
            cost = (sum(math.dist(p, q) for p, q in zip(path, path[1:]))
                    + 1500*(abs(position(start)-.78)+abs(position(end)-.10))
                    + 1000*(1-alignment(path[0], path[1]))
                    + 1000*(1-alignment(path[-2], path[-1])))
            options.append((cost, path))
    if not options:
        raise ValueError("Runway has no connected ground loop")
    return min(options)[1]


def extract(pbf):
    packet = {k: [] for k in ("taxiway", "apron", "stands", "bridges")}
    runways, graph, features = defaultdict(set), defaultdict(list), []
    stream = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    for w in stream.with_filter(osmium.filter.KeyFilter("aeroway", "bridge")):
        kind = w.tags.get("aeroway")
        if kind not in KINDS and w.tags.get("name:en") != "Sky Bridge":
            continue
        coords = [(n.lon, n.lat) for n in w.nodes]
        if not coords or not all(113.865 < lon < 113.951 and 22.282 < lat < 22.345 for lon, lat in coords):
            continue
        points = []
        for coord in coords:
            p = tuple(metres(coord))
            if not points or points[-1] != p:
                points.append(p)
        if len(points) < 2:
            continue
        closed = points[0] == points[-1]
        geom = Polygon(coords) if closed else LineString(coords)
        if w.tags.get("name:en") == "Sky Bridge":
            packet["skyBridgeOutline"] = list(Polygon(points).simplify(1).exterior.coords)
            box = Polygon(points).minimum_rotated_rectangle
            sides = list(zip(box.exterior.coords, list(box.exterior.coords)[1:]))
            ends = sorted(sides, key=lambda pq: math.dist(*pq))[:2]
            packet["skyBridge"] = [[round((a[0]+b[0])/2), round((a[1]+b[1])/2)] for a,b in ends]
            kind = "sky_bridge"
        elif kind == "runway":
            runways[w.tags["ref"]].update(points)
        elif kind == "taxiway" and not closed:
            packet["taxiway"].append(list(LineString(points).simplify(1.5).coords))
            for a,b in zip(points,points[1:]):
                d = math.dist(a,b)
                graph[a].append((b,d))
                graph[b].append((a,d))
        elif kind in ("jet_bridge", "parking_position") and not closed:
            packet["bridges" if kind=="jet_bridge" else "stands"].append(list(LineString(points).simplify(1).coords))
        else:
            continue
        features.append(dict(type="Feature", properties={"aeroway":kind,"osm_way":w.id}, geometry=mapping(geom)))
    ground, ground_features = ground_cover(pbf)
    packet.update(ground)
    features.extend(ground_features)
    combined = set.union(*runways.values())
    packet["runways"] = []
    for ref in ("07L/25R", "07C/25C", "07R/25L"):
        nodes = runways[ref]
        taxi = ground_loop(nodes,graph,combined)
        packet["runways"].append({"ends":[min(nodes),max(nodes)], "taxi":taxi})
    if "skyBridge" not in packet:
        raise ValueError("Missing Sky Bridge")
    # All display coordinates are integer metres on the game's local grid.
    def compact(value):
        if isinstance(value, (list,tuple)): return [compact(v) for v in value]
        if isinstance(value, dict): return {k:compact(v) for k,v in value.items()}
        return round(value) if isinstance(value,float) else value
    (DIST/"airport-data.js").write_bytes(("/* Airport geometry © OpenStreetMap contributors, ODbL. */\nconst HarbourAirportData="
        + json.dumps(compact(packet),separators=(",",":")) + ";\nif(typeof module!=='undefined')module.exports=HarbourAirportData;\n").encode())
    write_archive(dict(type="FeatureCollection",features=features), "airport-scenery.geojson",
                  "Airport grass strips, aprons, taxiways, runways, parking positions, boarding bridges and Sky Bridge.")
    print({k:len(v) for k,v in packet.items()})
    for r in packet["runways"]: print(r["ends"],len(r["taxi"]),r["taxi"][0],r["taxi"][-1])

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    extract(parser.parse_args().pbf)
