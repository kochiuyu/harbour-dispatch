"""Bake Hong Kong strategic routes, arterial streets, connecting roads and exits from OSM."""
import argparse
import heapq
import json
import math
import re
from collections import defaultdict
from pathlib import Path

import osmium
from opencc import OpenCC
from shapely import line_merge
from shapely.geometry import LineString, MultiLineString, Point, Polygon

from bake_island_spaces import write_archive
from bake_outdoors import DIST, metres

MAJOR = {"motorway","trunk","motorway_link","trunk_link"}
ROAD_CLASS = {k:i for i,k in enumerate(("motorway","trunk","primary","secondary","tertiary"))}
# The Transport Department also designates sections of these lower-classified
# streets as expressways. Keep their public carriageway geometry in the guide.
EXPRESSWAY_ACCESS = {"Tai Po Tai Wo Road","Yuen Shin Road","Ma Wan Road"}
ROUTES = set(map(str,range(1,11)))


def build(pbf):
    members = defaultdict(set)
    for rel in osmium.FileProcessor(pbf,osmium.osm.RELATION):
        t = rel.tags
        if t.get("network")=="HK" and t.get("route")=="road" and t.get("ref") in ROUTES:
            for m in rel.members:
                if m.type=="w":
                    members[m.ref].add(int(t["ref"]))
    north = (DIST/"north-data.js").read_text(encoding="utf-8").split("const HarbourNorth=",1)[1]
    bounds = json.JSONDecoder().raw_decode(north)[0]
    border, sea = bounds["boundary"], bounds["maritime"]
    if border[-1]!=sea[0]:
        sea = sea[::-1]
    territory = Polygon(border+sea[1:])
    traditional, simplified = OpenCC("s2hk"), OpenCC("t2s")
    names, name_ids = [], {}

    def name_id(tags, prefix="name"):
        en = tags.get(prefix+":en")
        if not en:
            return -1
        en = re.sub(r"\s+", " ", en.strip())
        en = re.sub(r"Central[ -]Wan Chai Bypass","Central–Wan Chai Bypass",en)
        hk = tags.get(prefix+":zh-Hant") or tags.get(prefix+":zh") or ""
        if not hk:
            hk = re.sub(r"[ -~]+","",tags.get(prefix) or "").strip()
        if not hk:
            return -1
        if en not in name_ids:
            name_ids[en] = len(names)
            names.append([en,traditional.convert(hk),tags.get(prefix+":zh-Hans") or simplified.convert(hk)])
        return name_ids[en]

    junctions = {}
    for n in osmium.FileProcessor(pbf,osmium.osm.NODE).with_filter(osmium.filter.TagFilter(("highway","motorway_junction"))):
        ref = n.tags.get("ref")
        if ref and re.fullmatch(r"\d+[A-Za-z]?",ref):
            junctions[n.id] = dict(ref=ref.upper(),point=metres((n.lon,n.lat)),name=name_id(n.tags),routes=set())
    mapped_exits = set()
    groups = defaultdict(list)
    archive = []
    approaches, bridge_edges = set(), defaultdict(list)
    stream = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter("highway"))
    for way in stream:
        if not way.is_way():
            continue
        tags = way.tags
        hw, en = tags.get("highway"), tags.get("name:en") or ""
        routes = set(members.get(way.id, ()))
        if tags.get("ref") in ROUTES:
            routes.add(int(tags["ref"]))
        pending = hw=="construction" and 6 in routes
        named = "highway" in en.lower() or en in EXPRESSWAY_ACCESS or tags.get("motorroad")=="yes"
        road_type = (tags.get("construction") or "primary") if pending else hw
        base_class = road_type.removesuffix("_link")
        if base_class not in ROAD_CLASS or tags.get("area")=="yes":
            continue
        street = not (hw in MAJOR or routes or named or pending)
        coords = [(n.lon,n.lat) for n in way.nodes if n.location.valid()]
        if len(coords)<2:
            continue
        path = LineString([metres(p) for p in coords]).simplify(1.8)
        # Route 10 continues across the bay to the co-located Hong Kong port.
        if 10 not in routes and not territory.covers(path):
            path = path.intersection(territory)
        pieces = [part for part in getattr(path,"geoms",[path]) if part.geom_type=="LineString" and part.length>=1]
        if not pieces:
            continue
        road = name_id(tags)
        structure = name_id(tags,"bridge:name") if tags.get("bridge") else name_id(tags,"tunnel:name")
        kind = ("tunnel" if tags.get("tunnel") not in (None,"no") or tags.get("covered")=="yes"
                else "bridge" if tags.get("bridge") not in (None,"no") else "surface")
        ramp = (tags.get("construction") if pending else hw).endswith("_link")
        lane_tag = tags.get("lanes","")
        lanes = int(lane_tag) if lane_tag.isdigit() and 0<int(lane_tag)<=12 else 0
        if not ramp or en in EXPRESSWAY_ACCESS:
            for n in way.nodes:
                if n.ref in junctions and (10 in routes or territory.covers(Point(junctions[n.ref]["point"]))):
                    junctions[n.ref]["routes"].update(routes)
                    mapped_exits.add(n.ref)
        direction = tags.get("oneway", "yes" if hw=="motorway" or tags.get("junction")=="roundabout" else "no")
        directed = direction in ("yes","1","true","-1")
        # Keep the mapped road visible even when it is closed to ordinary motor traffic.
        access = tags.get("motor_vehicle",tags.get("vehicle",tags.get("access","yes")))
        allowed = ("yes","permissive","designated","destination","permit")
        cars = tags.get("motorcar",access) in (*allowed,"customers")
        buses = tags.get("bus",tags.get("psv",access)) in allowed
        traffic = int(cars)+2*int(buses)
        if traffic and access=="permit":
            traffic |= 4
        if pending or direction in ("alternating","reversible"):
            traffic = 0
        key = tuple(sorted(routes)),road,structure,kind,lanes,ramp,pending,directed,ROAD_CLASS[base_class],street,traffic
        for p in pieces:
            coords_local = p.segmentize(80).coords if kind=="bridge" else p.coords
            pts = [(round(x),round(y)) for x,y in coords_local]
            pts = [pt for i,pt in enumerate(pts) if not i or pt!=pts[i-1]]
            if len(pts)<2:
                continue
            if direction=="-1":
                pts.reverse()
            groups[key].append(pts)
            if kind=="bridge":
                for a,b in zip(pts,pts[1:]):
                    length = math.dist(a,b)
                    bridge_edges[a].append((length,b))
                    bridge_edges[b].append((length,a))
            else:
                approaches.update((pts[0],pts[-1]))
        archive.append({"type":"Feature","properties":{"osm_way":way.id,"highway":hw,"name":en,
                        "routes":sorted(routes),"structure":kind,"lanes":lanes or None,"oneway":direction},
                        "geometry":{"type":"LineString","coordinates":[[round(x,6),round(y,6)] for x,y in coords]}})
    # Ramp schematic bridge decks smoothly from ground-level approach nodes.
    distance = {p:0 for p in approaches.intersection(bridge_edges)}
    queue = [(0,p) for p in distance]
    heapq.heapify(queue)
    while queue:
        dist,p = heapq.heappop(queue)
        if distance[p]!=dist:
            continue
        for length,q in bridge_edges[p]:
            estimate = dist+length
            if estimate<distance.get(q,math.inf):
                distance[q]=estimate
                heapq.heappush(queue,(estimate,q))
    segments = []
    for (routes,road,structure,kind,lanes,ramp,pending,directed,rank,street,traffic),parts in sorted(groups.items()):
        paths = []
        geom = line_merge(MultiLineString(parts),directed=True)
        for part in getattr(geom,"geoms",[geom]):
            points = []
            for x,y in part.coords:
                p = (int(x),int(y))
                if kind=="bridge":
                    points.append([*p,round(min(36,distance.get(p,120)*.045),1)])
                else:
                    points.append(p)
            paths.append(points)
        segments.append(dict(routes=routes,road=road,crossing=structure,kind=kind,lanes=lanes,ramp=ramp,oneway=directed,
                             pending=pending,rank=rank,street=street,traffic=traffic,paths=paths))
    exits = [dict(j,routes=sorted(j["routes"])) for node,j in sorted(junctions.items()) if node in mapped_exits]
    # Towers with mapped heights on the two distinctive Route 8 spans.
    towers = defaultdict(list)
    spans = {n: MultiLineString([[(p[0],p[1]) for p in path] for s in segments
             if s["kind"]=="bridge" and name_ids[n] in (s["road"],s["crossing"]) for path in s["paths"]])
             for n in ("Tsing Ma Bridge","Stonecutters Bridge")}
    for obj in osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.TagFilter(("bridge:support","pylon"))):
        height = obj.tags.get("height","")
        if not height.isdigit() or obj.is_relation():
            continue
        pt = (Point(metres((obj.lon,obj.lat))) if obj.is_node() else
              Polygon([metres((n.lon,n.lat)) for n in obj.nodes]).centroid)
        for name,span in spans.items():
            if pt.distance(span)<32:
                towers[name].append([round(pt.x),round(pt.y),int(height)])
    data = dict(names=names,segments=segments,exits=exits,towers=towers)
    js = json.dumps(data,separators=(",",":"),ensure_ascii=False)
    (DIST/"highway-data.js").write_bytes(("/* Road geometry © OpenStreetMap contributors, ODbL 1.0. */\n"
        "const HarbourHighwayData="+js+";\nif(typeof module!=='undefined')module.exports=HarbourHighwayData;\n").encode())
    write_archive({"type":"FeatureCollection","features":archive},"hong-kong-highways.geojson",
                  "Source ways for motorway, trunk, primary, secondary and tertiary roads and connecting ramps.")
    print(f"{len(archive)} road ways, {len(exits)} signed junction nodes, {len(segments)} road groups",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    build(parser.parse_args().pbf)
