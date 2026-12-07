"""Build directed passenger tracks from OSM route relations and MTR station rosters."""
import argparse
import csv
import json
import math
import re
from collections import defaultdict
from pathlib import Path

import osmium
from opencc import OpenCC
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_outdoors import DIST, metres
from bake_island_spaces import write_archive

HEAVY = {4248592,4248590,4248591,4248589,4250435,4250433,6102298,6102299,
         5317238,5317239,5317704,5317706}
# Station buildings and platform roofs that intersect this pair of alignments.
# OSM ways at Airport, Olympic, Lai King, Tsing Yi, Nam Cheong and Sunny Bay.
STATION_ROOFS = {28069671,41415576,111706734,114437465,295892931,1471720224,1447373590,1526104040}
LIGHT = {"505","507","610","614","614P","615","615P","705","706","751","751P","761P"}


def english(tags, field):
    return tags.get(field+":en") or re.sub(r"^[^A-Za-z]+","",tags.get(field,""))


def build(pbf, csv_path):
    raw=(DIST/"mtr-data.js").read_text(encoding="utf-8").split("const HarbourMtrData=")[1]
    mtr=json.JSONDecoder().raw_decode(raw)[0]
    stops={c:[s["en"],s["hk"],s["cn"],s["point"]] for c,s in mtr["stations"].items()}
    cn=OpenCC("t2s")
    reference=defaultdict(list)
    light_ids={}
    with csv_path.open(encoding="utf-8-sig",newline="") as stream:
        for row in csv.DictReader(stream):
            code="lr-"+row["Stop Code"]
            light_ids[row["Stop ID"]]=code
            stops[code]=[row["English Name"],row["Chinese Name"],cn.convert(row["Chinese Name"]),None]
            reference[row["Line Code"],row["Direction"]].append((float(row["Sequence"]),code))
    routes=[]
    way_ids=set()
    for r in osmium.FileProcessor(pbf,osmium.osm.RELATION):
        t=r.tags
        if r.id in HEAVY:
            mode={"EAL":"east","TML":"tuen","TCL":"tung","AEL":"express"}[t["ref"]]
        elif t.get("route")=="light_rail" and t.get("ref") in LIGHT and r.id!=12619403:
            mode="light"
        elif t.get("route")=="tram" and t.get("brand:en")=="Hong Kong Tramways":
            mode="tram"
        else:
            continue
        ways=[m.ref for m in r.members if m.type=="w" and m.role in ("","forward","backward")]
        way_ids.update(ways)
        routes.append(dict(rel=r.id,mode=mode,ref=t.get("ref",""),origin=english(t,"from"),
                           dest=english(t,"to"),race=t.get("via:en")=="Racecourse",ways=ways))

    node_meta={}
    known=defaultdict(list)
    for n in osmium.FileProcessor(pbf,osmium.osm.NODE).with_filter(osmium.filter.KeyFilter("railway","public_transport")):
        if n.tags.get("railway") not in ("stop","tram_stop") and n.tags.get("public_transport")!="stop_position":
            continue
        t=n.tags
        en=t.get("name:en") or ""
        if not en:
            continue
        ref=t.get("ref","")
        p=metres((n.lon,n.lat))
        light_ref=ref.lstrip("0") if ref.isdigit() else ref
        if light_ref in light_ids and (t.get("railway")=="stop" or t.get("light_rail")=="yes"):
            code=light_ids[light_ref]
        elif ref in mtr["stations"]:
            code=ref
        elif t.get("railway")=="tram_stop" or t.get("tram")=="yes":
            code="tram-"+str(n.id)
            hk=t.get("name:zh-Hant") or t.get("name:zh") or en
            stops[code]=[en,hk,t.get("name:zh-Hans") or cn.convert(hk),p,ref]
        else:
            continue
        node_meta[n.id]=code
        known[code].append(p)
        if stops[code][3] is None:
            stops[code][3]=p
    geometry={}
    packed=[]
    features=[]
    stream=osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    roofs=[]; covered={}; airport_ways={w for r in routes if r['mode'] in ('tung','express') for w in r['ways']}
    for w in stream.with_filter(osmium.filter.IdFilter(way_ids|STATION_ROOFS)):
        tags=w.tags
        kind=2 if tags.get("tunnel") not in (None,"no") or tags.get("location")=="underground" else int(tags.get("bridge") not in (None,"no"))
        ids=[n.ref for n in w.nodes]
        lonlat=[(n.lon,n.lat) for n in w.nodes]
        points=[metres(p) for p in lonlat]
        if w.id in STATION_ROOFS:
            roofs.append(Polygon(points))
        if w.id not in way_ids:
            continue
        packed.append([kind,points])
        if w.id in airport_ways and (tags.get("covered")=="yes" or tags.get("bridge")=="covered"
                or tags.get("bridge:name:en") in ("Tsing Ma Bridge","Kap Shui Mun Bridge")):
            covered[len(packed)]=[[0,round(LineString(points).length,2)]]
        geometry[w.id]=(len(packed),ids)
        features.append(dict(type="Feature",properties=dict(osm_way=w.id,railway=tags.get("railway"),structure=kind),
                             geometry=dict(type="LineString",coordinates=lonlat)))

    roof=unary_union(roofs)
    for w in airport_ways:
        idx=geometry[w][0]
        if idx in covered:
            continue
        line=LineString(packed[idx-1][1])
        cross=line.intersection(roof)
        intervals=[]
        for part in getattr(cross,"geoms",[cross]):
            if part.geom_type=="LineString" and part.length>.1:
                ends=[round(line.project(Point(part.coords[i])),2) for i in (0,-1)]
                intervals.append(sorted(ends))
        if intervals:
            covered[idx]=sorted(intervals)

    def order_chain(ways):
        # Full airport-line relations are simple chains. A mapper may append
        # split ways out of order. Join only identical OSM endpoint nodes.
        touching=defaultdict(list)
        for w in ways:
            ids=geometry[w][1]
            for node in (ids[0],ids[-1]):
                touching[node].append(w)
        start=[n for n in (geometry[ways[0]][1][0],geometry[ways[0]][1][-1]) if len(touching[n])==1]
        if len(start)!=1:
            raise ValueError(("ambiguous route origin",ways[0]))
        node=start[0]; ordered=[]; used=set()
        while len(ordered)<len(ways):
            options=[w for w in touching[node] if w not in used]
            if len(options)!=1:
                raise ValueError(("disconnected or branching route",node,options))
            w=options[0]; ordered.append(w); used.add(w)
            ids=geometry[w][1]
            node=ids[-1] if node==ids[0] else ids[0]
        return ordered

    def expected(r):
        mode=r["mode"]
        if mode in ("east","tuen","tung","express"):
            line=mtr["lines"][r["ref"]]
            seq=list(line["branches"][int(mode=="east" and "Lok Ma Chau" in (r["origin"],r["dest"]))])
            if r["race"]:
                seq[seq.index("FOT")]="RAC"
            return seq if stops[seq[0]][0]==r["origin"] else seq[::-1]
        if mode=="light" and r["ref"]!="751P":
            seqs=[[c for _,c in sorted(reference[r["ref"],d])] for d in ("1","2")]
            if r["ref"] in ("705","706"):
                seqs=[seqs[0]+seqs[1]]
            for seq in seqs:
                if stops[seq[0]][0]==r["origin"] and stops[seq[-1]][0]==r["dest"]:
                    return [c for i,c in enumerate(seq) if not i or c!=seq[i-1]]
            raise ValueError((r["rel"],r["origin"],r["dest"],seqs))
        return None

    for r in routes:
        ways=r.pop("ways")
        if r["mode"] in ("tung","express"):
            ways=order_chain(ways)
        if r["mode"]=="light" and r["ref"] in ("705","706"):
            # The OSM loop's first way can start anywhere. The published stop list
            # starts at Tin Shui Wai, so allow it to pass the way-list seam once.
            ways=ways+ways
        next_ends={geometry[ways[1]][1][0],geometry[ways[1]][1][-1]}
        last=None;dist=0;ordered=[];hits=defaultdict(list);codes=[];refs=[]
        for i,w in enumerate(ways):
            idx,ids=geometry[w]
            reverse=ids[-1] not in next_ends if i==0 else last!=ids[0]
            pts=packed[idx-1][1]
            if reverse:
                ids,pts=ids[::-1],pts[::-1]
            if i and ids[0]!=last:
                raise ValueError(("track gap",r["rel"],w))
            for node,p in zip(ids,pts):
                if ordered:dist+=math.dist(ordered[-1],p)
                if not ordered or ordered[-1]!=p:ordered.append(p)
                code=node_meta.get(node)
                if code and (not hits[code] or hits[code][-1]!=dist):
                    hits[code].append(dist);codes.append((code,dist,node))
            last=ids[-1];refs.append(-idx if reverse else idx)
        line=LineString(ordered)
        seq=expected(r)
        if seq is None:
            # Include every named physical tram stop on the directed track, including
            # terminal loops, even if an individual relation omits a boarding node.
            if r["mode"]=="tram":
                schedule=[(c,d) for c,d,_ in codes if c.startswith("tram-")]
            else:
                schedule=[(c,d) for c,d,_ in codes if c.startswith("lr-")]
        else:
            schedule=[]
            for code in seq:
                previous=schedule[-1][1] if schedule else -1
                options=[d for d in hits[code] if d>previous+.1]
                if options:
                    d=options[0]
                else:
                    pts=[Point(p) for p in known[code]+[stops[code][3]] if p]
                    opts=[(line.distance(p),line.project(p)) for p in pts if line.project(p)>previous+.1]
                    if not opts or min(opts)[0]>180:
                        raise ValueError(("missing stop",r["rel"],code,round(previous),opts,
                                          [(c,round(d)) for c,d,_ in codes]))
                    d=min(opts)[1]
                schedule.append((code,d))
        if len(schedule)<2:raise ValueError(("empty service",r))
        if r["mode"]=="tram":
            r["origin"]=stops[schedule[0][0]][0].removesuffix(" Terminus")
            r["dest"]=stops[schedule[-1][0]][0].removesuffix(" Terminus")
        r["stops"]=[[c,round(d,2)] for c,d in schedule]
        r["ways"]=refs
    used={c for r in routes for c,_ in r["stops"]}
    data=dict(ways=packed,covered=covered,services=routes,stops={c:stops[c] for c in sorted(used)})
    text=json.dumps(data,ensure_ascii=False,separators=(",",":"))
    (DIST/"rail-paths.js").write_bytes(("/* Passenger tracks © OpenStreetMap contributors. MTR station and stop rosters. */\nconst HarbourTrackData="+text+";\nif(typeof module!=='undefined')module.exports=HarbourTrackData;\n").encode())
    write_archive(dict(type="FeatureCollection",features=features),"passenger-rail-tracks.geojson",
                  "East Rail, Tuen Ma, Tung Chung, Airport Express, Light Rail and Hong Kong Tramways passenger route geometry.")
    print(len(used),"stop IDs;",len(routes),"directed services;",len(packed),"mapped track ways")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path);parser.add_argument("light_rail_csv",type=Path)
    args=parser.parse_args();build(args.pbf,args.light_rail_csv)
