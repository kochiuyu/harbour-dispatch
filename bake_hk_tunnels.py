"""Build the public-road portal and harbour rail diagrams from the shared map packets."""
from collections import defaultdict
from dataclasses import dataclass
import heapq
import json
import math
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"

# Transport Department's 24 government road tunnels, plus the private Discovery
# Bay Tunnel. The Western Harbour Crossing has its own previously published art.
# Names here are the English keys in the shared highway packet. A few bits of
# continuous road cover change name at the headwall or at an underground junction.
ROAD_TUNNELS = [
    ("cross-harbour", "Cross-Harbour Tunnel", "canopy", 2, []),
    ("eastern-harbour", "Eastern Harbour Crossing", "cut", 2, []),
    ("aberdeen", "Aberdeen Tunnel", "arch", 2, []),
    ("central-wan-chai", "Central–Wan Chai Bypass Tunnel", "garden", 3, ["Central–Wan Chai Bypass"]),
    ("kai-tak", "Kai Tak Tunnel", "cut", 2, []),
    ("tseung-kwan-o", "Tseung Kwan O Tunnel", "frame", 2, []),
    ("lion-rock", "Lion Rock Tunnel", "stone", 2, []),
    ("shing-mun", "Shing Mun Tunnels", "arch", 2, []),
    ("tates-cairn", "Tate's Cairn Tunnel", "blue", 2, []),
    ("eagles-nest", "Eagle's Nest Tunnel", "slate", 3, []),
    ("sha-tin-heights", "Sha Tin Heights Tunnel", "slate", 3, ["Tsing Sha Highway"]),
    ("tai-wai", "Tai Wai Tunnel", "frame", 2, []),
    ("nam-wan", "Nam Wan Tunnel", "silver", 3, []),
    ("lung-shan", "Lung Shan Tunnel", "sand", 2, []),
    ("cheung-shan", "Cheung Shan Tunnel", "sand", 2, []),
    ("cheung-tsing", "Cheung Tsing Tunnel", "frame", 3, []),
    ("airport", "Airport Tunnel", "cut", 2, []),
    ("scenic-hill", "Scenic Hill Tunnel", "tiered", 3, []),
    ("tuen-mun-chek-lap-kok", "Tuen Mun – Chek Lap Kok Tunnel", "aqua", 2, []),
    ("tseung-kwan-o-lam-tin", "Tseung Kwan O-Lam Tin Tunnel", "silver", 2, ["Tseung Lam Highway"]),
    ("tai-lam", "Tai Lam Tunnel", "teal", 3, ["Tsing Long Highway"]),
    ("central-kowloon-yau-ma-tei", "Central Kowloon Bypass (Yau Ma Tei Section Tunnel)", "cyan", 3, ["Central Kowloon Bypass"]),
    ("central-kowloon-kowloon-bay", "Central Kowloon Bypass (Kowloon Bay Section Tunnel)", "cyan", 2, ["Tseung Lam Highway"]),
    ("discovery-bay", "Discovery Bay Tunnel", "arch", 2, []),
]
RAIL_CROSSINGS = [
    ("tsuen-wan", "TWL", "TST", "ADM"),
    ("eastern", "TKL", "YAT", "QUB"),
    ("airport-railway", "TCL", "KOW", "HOK"),
    ("east-rail", "EAL", "HUH", "EXC"),
]


def packet(name):
    source = (DIST / name).read_text(encoding="utf-8")
    return json.JSONDecoder().raw_decode(source.split("=", 1)[1])[0]


def length(path):
    return sum(math.dist(a, b) for a, b in zip(path, path[1:]))


@dataclass
class Road:
    name: str
    crossing: str
    kind: str
    lanes: int
    ramp: bool
    path: list
    elevations: list


def road_paths(data):
    def name(index):
        return "" if index < 0 else data["names"][index][0]
    return [Road(name(s["road"]), name(s["crossing"]), s["kind"], s["lanes"], s["ramp"],
                 [tuple(p[:2]) for p in path], [p[2] if len(p)>2 else 0 for p in path])
            for s in data["segments"] for path in s["paths"]]


def connected(seeds, permitted, roads, ends):
    found = set(seeds)
    queue = list(seeds)
    while queue:
        path = roads[queue.pop()].path
        for end in (path[0], path[-1]):
            for other in ends[end]:
                if other not in found and other in permitted:
                    found.add(other)
                    queue.append(other)
    return found


def after(path, distance):
    for a, b in zip(path, path[1:]):
        step = math.dist(a, b)
        if step >= distance:
            return [round(v+(w-v)*distance/step, 1) for v, w in zip(a,b)]
        distance -= step
    return list(path[-1])


def tunnel(key, name, style, lane_count, extensions, roads, ends):
    main = {i for i,r in enumerate(roads) if r.kind=="tunnel" and name in (r.name,r.crossing)}
    # Disconnected short covers on the same approach road are separate structures.
    members = set()
    while main:
        component = connected({min(main)}, main, roads, ends)
        main -= component
        if sum(length(roads[i].path) for i in component) > 350:
            members.update(component)
    # The eastern end of the Wan Chai bore meets the covered Island Eastern
    # Corridor. Keep the two public portal positions at the named bore mouth.
    covered_seams = {(-1428,16149),(-1416,16161)} if key=="central-wan-chai" else set()
    links = {i for i,r in enumerate(roads) if r.kind=="tunnel" and not r.crossing and
             not covered_seams.intersection((r.path[0],r.path[-1])) and
             r.name in extensions and length(r.path)<480}
    members = connected(members,links,roads,ends)
    if not members:
        raise ValueError("Missing tunnel: "+name)
    mouths = []
    network_degree = defaultdict(int)
    for i in members:
        for pt in (roads[i].path[0],roads[i].path[-1]):
            network_degree[pt] += 1
    for pt,degree in sorted(network_degree.items()):
        if degree != 1:
            continue
        bore = next(roads[i] for i in ends[pt] if i in members)
        inward_path = bore.path if bore.path[0]==pt else bore.path[::-1]
        inside = after(inward_path,10)
        approaches = [roads[i] for i in ends[pt] if roads[i].kind in ("surface","bridge")]
        # A name or section change under continuous cover is not an exterior portal.
        if pt in covered_seams:
            approaches += [roads[i] for i in ends[pt] if i not in members and roads[i].name in extensions]
        if not approaches:
            continue
        def continuity(r):
            p = r.path if r.path[0]==pt else r.path[::-1]
            v = after(p,10)
            return sum((a-b)*(c-b) for a,b,c in zip(inside,pt,v))/max(.01,math.dist(pt,v))
        approach=min(approaches,key=continuity)
        forward=approach.path[0]==pt
        outside=after(approach.path if forward else approach.path[::-1],14)
        if key=="discovery-bay":
            lanes=2
        else:
            lanes=bore.lanes or lane_count
        mouths.append(dict(at=list(pt),inside=inside,outside=outside,lanes=lanes,ramp=bore.ramp,
                           deck=approach.elevations[0 if forward else -1]))
    return dict(id=key,name=name,style=style,paths=[roads[i].path for i in sorted(members)],mouths=mouths)


def rail_track(line, stations, a, b):
    # Select the shortest continuous public passenger track between station
    # platforms. Work on each connected component to handle parallel tracks.
    start,end=(stations[k]["point"] for k in (a,b))
    graph=defaultdict(set)
    for kind,path in line["paths"]:
        if kind!="tunnel":
            continue
        for p,q in zip(path,path[1:]):
            p,q=tuple(p[:2]),tuple(q[:2])
            if p==q:
                continue
            cuts={0:p,1:q}
            dx,dz=q[0]-p[0],q[1]-p[1]
            for station in (start,end):
                t=((station[0]-p[0])*dx+(station[1]-p[1])*dz)/(dx*dx+dz*dz)
                if 0<t<1:
                    foot=(round(p[0]+t*dx,1),round(p[1]+t*dz,1))
                    if math.dist(station,foot)<220:
                        cuts[t]=foot
            points=[v for _,v in sorted(cuts.items())]
            for u,v in zip(points,points[1:]):
                graph[u].add(v)
                graph[v].add(u)
    candidates=sorted((math.dist(p,start),p) for p in graph if math.dist(p,start)<220)
    best=None
    visited=set()
    for gap,p in candidates:
        if p in visited:
            continue
        costs={p:0}
        prev={}
        queue=[(0,p)]
        while queue:
            cost,u=heapq.heappop(queue)
            if cost!=costs[u]:
                continue
            visited.add(u)
            for v in graph[u]:
                total=cost+math.dist(u,v)
                if total<costs.get(v,math.inf):
                    costs[v]=total;prev[v]=u;heapq.heappush(queue,(total,v))
        gap_end,last=min((math.dist(q,end),q) for q in costs)
        if gap_end>220:
            continue
        path=[last]
        while path[-1]!=p:
            path.append(prev[path[-1]])
        path.reverse()
        score=gap+gap_end
        if best is None or score<best[0]:
            best=(score,path)
    if best is None:
        raise ValueError(f"No continuous mapped passenger track between {a} and {b}")
    return best[1]


def build():
    highway=packet("highway-data.js"); mtr=packet("mtr-data.js")
    ways=road_paths(highway)
    ends=defaultdict(list)
    for i,r in enumerate(ways):
        for end in (r.path[0],r.path[-1]):
            ends[end].append(i)
    roads=[tunnel(*row,ways,ends) for row in ROAD_TUNNELS]
    for entry in roads:
        entry['names']=next(n for n in highway['names'] if n[0]==entry['name'])
        del entry['name']
    rails=[dict(id=k,line=l,stations=[a,b],paths=[rail_track(mtr["lines"][l],mtr["stations"],a,b)])
           for k,l,a,b in RAIL_CROSSINGS]
    payload=json.dumps(dict(roads=roads,rails=rails),ensure_ascii=False,separators=(",",":"))
    (DIST/"tunnel-guide-data.js").write_bytes(("/* Road and rail geometry © OpenStreetMap contributors, ODbL. */\n"
        "const HarbourTunnelData="+payload+";\nif(typeof module!=='undefined')module.exports=HarbourTunnelData;\n").encode())
    print(f"{len(roads)} new road guides, {sum(len(r['mouths']) for r in roads)} mapped mouths, {len(rails)} railway crossings")


if __name__=="__main__":
    build()
