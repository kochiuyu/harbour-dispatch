"""Bake the two Wan Chai sports venues. Source geometries use the shared east/south metre grid."""
import argparse
import base64
import json
import math
import struct
from pathlib import Path
from statistics import median

import osmium
import rasterio
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient

from bake_outdoors import DIST, EAST, NORTH, grid

ATHLETICS = "wan-chai-sports-ground"
SOUTHORN = "southorn-playground"
TRACK = 15569265
OUTER, INNER = 1151600605, 1151600606
# Selected facilities only. Sectors share the infield and are painted as lines.
ATHLETICS_AREAS = {
    27058787: "wcs-paving", 184696920: "wcs-stand", 1151600590: "wcs-grass",
    1151600591: "wcs-runway", 1151600592: "wcs-sand",
    1151600593: "wcs-runway", 1151600594: "wcs-sand",
    1151600595: "wcs-apron", 1151600597: "wcs-runway",
    1151600600: "wcs-runway", 1151600601: "wcs-vault-mat", 1151600604: "wcs-apron",
}
SOUTHORN_AREAS = {
    5020555: "southorn-paving", 148859026: "southorn-football",
    148859009: "southorn-basketball", 148859012: "southorn-basketball",
    148859018: "southorn-basketball", 148859035: "southorn-basketball",
    148859008: "wcs-stand", 457934545: "southorn-play",
}
CAGES = [1151600599, 1151600602]
SECTORS = [1151600596, 1151600598, 1151600603, 1151600607]
WAYS = set(ATHLETICS_AREAS) | set(SOUTHORN_AREAS) | set(CAGES + SECTORS + [OUTER, INNER])
# Surveyed covered portions of the two stands. Match both location and height.
STANDS = {
    "cbd-buildings.json": [(ATHLETICS, -2787.5, 17063, 12.5), (SOUTHORN, -3375.5, 17512.75, 7.8)],
    "station-areas/station-9-13.json": [(SOUTHORN, -3373.75, 17531, 7.7),
                                        (SOUTHORN, -3372, 17546.5, 7.7),
                                        (SOUTHORN, -3370.25, 17562.5, 7.6)],
}


def xy(coords):
    return [[round(x, 2), round(z, 2)] for x, z in coords]


def mapped_ways(pbf):
    ways = {}
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.RELATION))
    relation = False
    for obj in reader:
        if obj.is_relation() and obj.id == TRACK:
            roles = {(m.ref, m.role) for m in obj.members if m.type == "w"}
            relation = (roles == {(OUTER, "outer"), (INNER, "inner")} and obj.tags.get("lanes") == "8")
        elif obj.is_way() and obj.id in WAYS:
            coords = [grid(n.lon, n.lat) for n in obj.nodes]
            ways[obj.id] = xy((x - EAST, NORTH - y) for x, y in coords)
    if WAYS != ways.keys() or not relation:
        raise ValueError(f"Recheck geometry for relation {TRACK} and missing ways {WAYS - ways.keys()}")
    return ways


def add_stands(groups):
    for filename, targets in STANDS.items():
        found = set()
        for tile in json.loads((DIST / filename).read_text())["tiles"]:
            data = base64.b64decode(tile.get("detail", ""))
            offset = 0
            while offset < len(data):
                height, _, nr, n, indices = struct.unpack_from("<hhHHH", data, offset)
                offset += 10
                lengths = struct.unpack_from("<" + "H" * nr, data, offset)
                offset += nr * 2
                ring = list(struct.iter_unpack("<hh", data[offset:offset + n * 4]))
                offset += n * 4 + indices * 2
                for site, cx, cz, h in targets:
                    if height != round(10 * h):
                        continue
                    centre = [sum(p[j] for p in ring) / n for j in (0, 1)]
                    if math.dist(centre, (cx, cz)) < .1 and len(lengths) == 1:
                        groups[site]["stands"].append(dict(centre=centre, height=h, ring=ring))
                        found.add((cx, cz))
        if len(found) != len(targets):
            raise ValueError(f"Recheck grandstand records in {filename}")


def add_track(packet, ways):
    outer = Polygon(ways[OUTER])
    inner = orient(Polygon(ways[INNER]), sign=1)
    pts = list(inner.exterior.coords)[:-1]
    packet["areas"] += [["wcs-apron", [xy(inner.exterior.coords)]],
                        ["wcs-track", [ways[OUTER], ways[INNER]]]]
    # Offset along local outward normals. Trim the lane envelope to the measured
    # edge on the narrow south bend; the west sprint extensions are wider.
    edges = []
    for i, (x, z) in enumerate(pts):
        prev, nxt = pts[i - 1], pts[(i + 1) % len(pts)]
        def normal(a, b):
            dx, dz = b[0] - a[0], b[1] - a[1]
            length = math.hypot(dx, dz)
            return dz / length, -dx / length
        a, b = normal(prev, (x, z)), normal((x, z), nxt)
        nx, nz = a[0] + b[0], a[1] + b[1]
        scale = math.hypot(nx, nz)
        nx, nz = nx / scale, nz / scale
        ray = LineString([(x, z), (x + nx * 30, z + nz * 30)])
        crossings = ray.intersection(outer.boundary)
        width = min(9.76, Point(x, z).distance(crossings) - .15) if not crossings.is_empty else 9.76
        edges.append((nx * width, nz * width))
    lanes = []
    for i in range(9):
        boundary = xy((x + dx * i / 8, z + dz * i / 8) for (x, z), (dx, dz) in zip(pts, edges))
        lanes.append(boundary)
        packet["lines"].append(["wcs-lane", boundary + boundary[:1]])
    # The long straight by the stand extends beyond the tangent points.
    j = max((j for j in range(len(pts)) if pts[j][0] < inner.centroid.x),
            key=lambda j: math.dist(pts[j], pts[(j + 1) % len(pts)]))
    k = (j + 1) % len(pts)
    for lane in lanes:
        near, far = lane[j], lane[k]
        dx, dz = far[0] - near[0], far[1] - near[1]
        length = math.hypot(dx, dz)
        for p, sign in [(near, -1), (far, 1)]:
            extended = LineString([p, (p[0] + sign * dx / length * 20, p[1] + sign * dz / length * 20)])
            segment = extended.intersection(outer)
            if segment.geom_type == "LineString" and segment.length > .5:
                packet["lines"].append(["wcs-sprint", xy(segment.coords)])
    packet["lines"].append(["wcs-finish", [lanes[0][j], lanes[-1][j]]])


def frame(ring):
    # The longest rectangle edge defines the long axis, even when OSM splits a sideline.
    p = list(Polygon(ring).minimum_rotated_rectangle.exterior.coords)
    a, b = max(zip(p, p[1:]), key=lambda pair: math.dist(*pair))
    length = math.dist(a, b)
    dx, dz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
    width = min(math.dist(u, v) for u, v in zip(p, p[1:]))
    cx, cz = Polygon(p).centroid.coords[0]
    return length, width, lambda u, v: (cx + dx * u - dz * v, cz + dz * u + dx * v)


def court(packet, kind, ring):
    length, width, at = frame(ring)
    half, side = length / 2 - .10, width / 2 - .10
    ball = kind == "southorn-basketball"
    def paint(points):
        packet["lines"].append(["southorn-paint", xy(at(u, v) for u, v in points)])
    def arc(x, radius, start, sweep, n=24):
        return [(x + radius * math.cos(start + sweep * i / n),
                 radius * math.sin(start + sweep * i / n)) for i in range(n + 1)]
    paint([(-half, -side), (half, -side), (half, side), (-half, side), (-half, -side)])
    paint([(0, -side), (0, side)])
    paint(arc(0, 1.8 if ball else 6, 0, math.tau, 36))
    for end in [-1, 1]:
        if ball:
            basket = end * (half - 1.575)
            packet["fixtures"].append(["hoop", xy([at(basket, 0), at(end * (half + .90), 0)])])
            free = end * (half - 5.8)
            key = [(end * half, -2.45), (free, -2.45), (free, 2.45), (end * half, 2.45)]
            packet["areas"].append(["southorn-key", [xy(at(u, v) for u, v in key + key[:1])]])
            paint(key)
            paint(arc(free, 1.8, 0, math.tau))
            angle = math.asin(min((side - .9) / 6.75, .999))
            three = [(end * (half - 1.575 - 6.75 * math.cos(a)), 6.75 * math.sin(a))
                     for a in [-angle + 2 * angle * i / 28 for i in range(29)]]
            paint([(end * half, three[0][1]), *three, (end * half, three[-1][1])])
        else:
            for depth, radius in [(4, 7), (10, 13.6)]:
                paint([(end * half, -radius), (end * (half - depth), -radius),
                       (end * (half - depth), radius), (end * half, radius)])
            packet["fixtures"].append(["goal", xy([at(end * half, -2.5), at(end * half, 2.5),
                                                    at(end * (half + 1.4), 0)])])


def add_ground_samples(groups, dtm):
    """Replace only vertices of regional terrain triangles touched by either venue."""
    grid_data = json.loads((DIST / "terrain-data.json").read_text())
    x0, z0, step = (grid_data[key] / .022 for key in ("x0", "z0", "step"))
    origin = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    with rasterio.open(dtm) as survey:
        for site in groups.values():
            site_bounds = Polygon(site["areas"][0][1][0])
            l, t, r, b = site_bounds.bounds
            vertices = set()
            for j in range(math.floor((t-z0)/step), math.floor((b-z0)/step)+1):
                for i in range(math.floor((l-x0)/step), math.floor((r-x0)/step)+1):
                    for triangle in [[(i,j),(i+1,j),(i,j+1)], [(i+1,j),(i,j+1),(i+1,j+1)]]:
                        if Polygon([(x0+x*step,z0+y*step) for x,y in triangle]).intersects(site_bounds):
                            vertices.update(triangle)
            samples = []
            for i, j in sorted(vertices):
                xy_hk = (origin[0]+x0+i*step, origin[1]-z0-j*step)
                height = float(next(survey.sample([xy_hk]))[0])
                if not 0 <= height < 40 or height == survey.nodata:
                    raise ValueError(f"Recheck the HK1980 terrain sample at {xy_hk}")
                samples.append([i, j, round(height*10)])
            site["grade"] = samples


def bake(pbf, dtm):
    ways = mapped_ways(pbf)
    groups = {}
    for site, kinds in [(ATHLETICS, ATHLETICS_AREAS), (SOUTHORN, SOUTHORN_AREAS)]:
        boundary = Polygon(ways[next(iter(kinds))])
        packet = groups[site] = dict(bounds=list(boundary.bounds), areas=[], lines=[], points=[],
                                     trees=[], fixtures=[], stands=[], sourceWays=list(kinds))
        for oid, kind in kinds.items():
            packet["areas"].append([kind, [ways[oid]]])
            if kind in ("southorn-football", "southorn-basketball"):
                court(packet, kind, ways[oid])
    track = groups[ATHLETICS]
    add_track(track, ways)
    track["sourceRelation"] = TRACK
    track["sourceWays"] += [OUTER, INNER, *CAGES, *SECTORS]
    for oid in CAGES:
        track["fixtures"].append(["cage", ways[oid]])
    for oid in SECTORS:
        # The distant ends of the sector polygon are the two points furthest
        # from the compact throwing circle. Javelin uses a flat throwing arc.
        ring = ways[oid][:-1]
        if oid == 1151600596:
            track["lines"].append(["wcs-sector", ring[:2]])
            track["lines"].append(["wcs-sector", ring[2:4]])
        else:
            middle = tuple(median(axis) for axis in zip(*ring))
            by_distance = sorted(ring, key=lambda p: math.dist(p, middle))
            distant = by_distance[-2:]
            circle = [p for p in ring if p not in distant]
            hub = Polygon(circle).centroid.coords[0]
            track["lines"].append(["wcs-sector", xy([distant[0], hub, distant[1]])])
            track["fixtures"].append(["discus-circle" if oid == 1151600598 else "throw-circle", xy([hub])])
    # The HKAAA plan shows two lanes along Hung Hing Road and two more
    # continuing around the corner along Marsh Road. Approximate alignments
    # follow the orthophoto, independently of the competition track.
    short = [(-2804.8, 16972.0), (-2720.1, 16941.6)]
    a, bend, b = (-2721.4, 16939.0), (-2711.7, 16935.5), (-2708.2, 16945.2)
    long = [(-2805.8, 16969.6)]
    for i in range(9):
        t = i / 8
        long.append(tuple((1-t)**2*a[k] + 2*t*(1-t)*bend[k] + t*t*b[k] for k in (0, 1)))
    long.append((-2659.1, 17080.2))
    for warmup in (short, long):
        track["lines"].append(["wcs-warmup", xy(warmup)])
        track["lines"].append(["wcs-warmup-centre", xy(warmup)])
    track["fixtures"].append(["high-jump-mat", [[-2717.5, 17097.1], [-2711.9, 17095.0]]])
    track["fixtures"].append(["scoreboard", [[-2656.5, 17085.6], [-2657.6, 17096.6]]])
    # Representative canopy centres, checked against Lands Department imagery.
    # Omit shadows across the courts. Crown shapes and species are illustrative.
    track["trees"] = [[x, z, "broadleaf"] for x, z in [
        (-2715,16937),(-2705,16949),(-2701,16957),(-2698,16966),(-2695,16976),
        (-2690,16988),(-2686,17000),(-2681,17013),(-2677,17024),(-2672,17037),
        (-2668,17050),(-2664,17060),(-2661,17070),(-2657,17080),(-2653,17092),
        (-2664,17110),(-2677,17119),(-2690,17124),(-2703,17131),(-2714,17136),
        (-2758,17152),(-2768,17148),(-2770,17140)]]
    south = groups[SOUTHORN]
    south["trees"] = [[x, z, "broadleaf"] for x, z in [
        (-3368,17480),(-3358,17480),(-3348,17482),(-3337,17483),(-3328,17481),
        (-3318,17479),(-3308,17477),(-3296,17477),(-3287,17476),
        (-3363.62,17567.47),(-3354,17565),(-3342,17564),(-3328,17562)]]
    # Children's play facilities are represented only inside the mapped enclosure.
    south["fixtures"].append(["play-frame", [[-3295.0, 17553.3], [-3290.7, 17552.85]]])
    for x, z in [(-3371.2,17489.5),(-3325.5,17483.4),(-3361.7,17562.9),(-3317.6,17557.9)]:
        south["fixtures"].append(["pitch-light", [[x, z]]])
    add_stands(groups)
    add_ground_samples(groups, dtm)
    return groups


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("dtm", type=Path, help="Lands Department 5 m bare-earth DTM, HK1980 grid")
    parser.add_argument("--output", type=Path, default=DIST / "wan-chai-sports-data.js")
    args = parser.parse_args()
    data = json.dumps(bake(args.pbf, args.dtm), separators=(",", ":"), ensure_ascii=False)
    args.output.write_text("/* Generated by bake_wan_chai_sports.py. © OpenStreetMap contributors (ODbL), "
                           "Lands Department, HKSAR Government. See docs/wan-chai-sports.md. */\n"
                           f"const HarbourWanChaiSportsData={data};\n"
                           "if(typeof module!=='undefined')module.exports=HarbourWanChaiSportsData;\n",
                           encoding="utf-8", newline="\n")
