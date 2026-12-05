"""Build the MTR station guide from the official station CSV, system map and Hong Kong OSM extract."""
import argparse
import csv
import json
import math
import re
from collections import defaultdict
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import LineString, Point

from bake_outdoors import DIST, metres

# One direction per alignment, including the Racecourse and LOHAS Park branches.
# Track ways shared between service patterns are emitted only once per line.
ROUTES = {
    "EAL": [4248592, 4248591, 4250435], "TML": [6102299], "KTL": [6452935],
    "TWL": [9736530], "ISL": [4432666], "TKL": [269672, 13352937],
    "TCL": [5317706], "SIL": [6827211], "DRL": [4709540], "AEL": [5317239],
}
# Characters in the MTR station roster whose Simplified Chinese spelling differs.
SIMPLIFIED = str.maketrans(dict(zip("嶺圍東紅會馬灣營盤學藍觀頭龍鑽黃硤烏恆門顯徑啟臺錦茘奧運窩長園島場",
                                    "岭围东红会马湾营盘学蓝观头龙钻黄硖乌恒门显径启台锦荔奥运窝长园岛场", strict=True)))


def build(csv_path, system_map, pbf):
    stations = {}
    branches = defaultdict(list)
    with csv_path.open(encoding="utf-8-sig", newline="") as src:
        for r in csv.DictReader(src):
            code, line, direction = (r[k].strip() for k in ("Station Code", "Line Code", "Direction"))
            if not code:
                continue
            stations[code] = {"en":r["English Name"].strip(), "hk":r["Chinese Name"].strip()}
            if direction.endswith("UT"):
                branches[line, direction].append((float(r["Sequence"]), code))
    services = {k: [c for _, c in sorted(rows)] for k, rows in branches.items()}
    # MTR lists Racecourse on the passenger system map but omits it from its regular-service CSV.
    stations["RAC"] = {"en":"Racecourse", "hk":"馬場"}
    regular = services["EAL", "UT"]
    services["EAL", "race-days"] = ["SHT", "RAC", "UNI"]
    assert regular[regular.index("FOT")-1:regular.index("FOT")+2] == ["SHT", "FOT", "UNI"]
    html = system_map.read_text(encoding="utf-8")
    linked = {p.upper() for p in re.findall(r'/services/layouts/([a-z]{3})\.pdf', html, re.I)}
    if stations.keys() - linked:
        raise ValueError(f"Missing official station layouts: {stations.keys()-linked}")
    shapes = defaultdict(set)
    platforms = defaultdict(set)
    entrance_nodes = defaultdict(set)
    station_platforms = defaultdict(set)
    by_name = {s["en"].casefold():c for c,s in stations.items()}
    for rel in osmium.FileProcessor(pbf, osmium.osm.RELATION):
        if rel.tags.get("public_transport") == "stop_area" and rel.tags.get("light_rail") != "yes":
            name = (rel.tags.get("name:en") or "").casefold().removesuffix(" station")
            code = rel.tags.get("ref") or by_name.get(name)
            if code in stations:
                for member in rel.members:
                    if member.type == "n":
                        entrance_nodes[member.ref].add(code)
                    elif member.type == "w" and member.role == "platform":
                        station_platforms[member.ref].add(code)
        key = rel.tags.get("ref")
        if key not in ROUTES or rel.tags.get("type") != "route":
            continue
        for member in rel.members:
            if member.type != "w":
                continue
            if member.role.startswith("platform") and member.role != "platform_edge":
                platforms[member.ref].add(key)
            if rel.id in ROUTES[key] and member.role in ("", "forward", "backward"):
                shapes[member.ref].add(key)

    lines = {key: {"branches":[services[key,"UT"]]+[v for (k,d),v in services.items() if k==key and d!="UT"],
                   "paths":[]} for key in ROUTES}
    for way,codes in station_platforms.items():
        # At interchanges, use the route relation to distinguish different levels.
        owners = {key for key,data in lines.items() for seq in data["branches"] if codes.intersection(seq)}
        if len(owners)==1:
            platforms[way].update(owners)
    platform_paths = []
    factory = osmium.geom.WKBFactory()
    stream = osmium.FileProcessor(pbf).with_locations().with_areas()
    for obj in stream.with_filter(osmium.filter.TagFilter(("railway","station"))):
        if not (obj.is_node() or obj.is_area()):
            continue
        tags = obj.tags
        code = tags.get("ref") or by_name.get((tags.get("name:en") or "").casefold())
        if code not in stations or tags.get("station")=="light_rail":
            continue
        if obj.is_node():
            coord = (obj.lon,obj.lat)
        elif next(iter(obj.outer_rings()), None) is not None:
            footprint = from_wkb(factory.create_multipolygon(obj))
            coord = footprint.centroid.coords[0]
            outlines = stations[code].setdefault("outline", [])
            simplified = footprint.simplify(.00002)
            for poly in getattr(simplified, "geoms", [simplified]):
                outlines.extend([metres(p) for p in ring.coords] for ring in (poly.exterior, *poly.interiors))
        else:
            continue
        stations[code].update(point=metres(coord), cn=tags.get("name:zh-Hans"))
    ways = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    for obj in ways.with_filter(osmium.filter.IdFilter(set(shapes) | set(platforms))):
        tags = obj.tags
        points = [metres((n.lon,n.lat)) for n in obj.nodes]
        if len(points) < 2:
            continue
        points = [[int(x),int(z)] for x,z in LineString(points).simplify(1.5).coords]
        if obj.id in platforms:
            platform_paths.append((platforms[obj.id], points))
        if obj.id in shapes:
            kind = ("tunnel" if tags.get("tunnel") not in (None,"no") or tags.get("location")=="underground"
                    else "viaduct" if tags.get("bridge") not in (None,"no") else "surface")
            for key in shapes[obj.id]:
                lines[key]["paths"].append([kind,points])

    missing = [code for code, item in stations.items() if "point" not in item]
    if missing:
        raise ValueError(f"Missing operating station coordinates: {missing}")
    for item in stations.values():
        item["cn"] = item["cn"] or item["hk"].translate(SIMPLIFIED)
        item["exits"] = []
    orphans = []
    entrances = osmium.FileProcessor(pbf, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(("railway","subway_entrance")))
    for node in entrances:
        label = node.tags.get("ref") or node.tags.get("loc_ref")
        if not (label and re.fullmatch(r"[A-Z][0-9]{0,2}", label)):
            continue
        point = metres((node.lon, node.lat))
        linked = sorted(entrance_nodes.get(node.id, ()))
        if linked:
            for code in linked:
                stations[code]["exits"].append([label, *point])
        else:
            orphans.append((label, point))
    # University and Sha Tin publish entrances that are not members of the stop-area relation.
    for label, point in orphans:
        distance, code = min((math.hypot(point[0] - item["point"][0], point[1] - item["point"][1]), key)
                             for key, item in stations.items())
        if distance <= 360 and not stations[code]["exits"]:
            stations[code]["exits"].append([label, *point])
    for item in stations.values():
        item["exits"].sort()
    # Station codes are MTR's own. Platform paths can be shared at an interchange.
    for line, data in lines.items():
        codes = set(c for branch in data["branches"] for c in branch)
        data["platforms"] = {}
        for owners, path in platform_paths:
            if line not in owners:
                continue
            geometry = LineString(path)
            distance, code = min((geometry.distance(Point(stations[c]["point"])), c) for c in codes)
            if distance < 600:
                data["platforms"].setdefault(code, []).append(path)
        routes = [(kind,LineString(path)) for kind,path in data["paths"]]
        data["setting"] = {}
        for code in sorted(codes):
            pt = Point(stations[code]["point"])
            distance, kind = min((geom.distance(pt), kind) for kind,geom in routes)
            if distance > 400:
                raise ValueError(f"{line}/{code} is {distance:.0f} m from the track")
            data["setting"][code] = kind
    payload = {"stations":stations, "lines":lines}
    js = "/* MTR station roster and layouts; track and platform geometry © OpenStreetMap contributors, ODbL. */\n"
    js += "const HarbourMtrData="+json.dumps(payload, ensure_ascii=False, separators=(",",":"))+";\n"
    (DIST/"mtr-data.js").write_bytes((js+"if(typeof module!=='undefined')module.exports=HarbourMtrData;\n").encode())
    print(len(stations),"stations;",[(k,len(d["paths"]),len(d["setting"])) for k,d in lines.items()])
    print(sum(len(s["exits"]) for s in stations.values()), "station-linked entrance markers")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("station_csv", type=Path)
    parser.add_argument("system_map", type=Path)
    parser.add_argument("osm_pbf", type=Path)
    args = parser.parse_args()
    build(args.station_csv, args.system_map, args.osm_pbf)
