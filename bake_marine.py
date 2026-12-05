"""Bake passenger piers, terminal footprints, pontoons and ferry traces from the Hong Kong OSM extract."""
import argparse
import base64
import math
import json
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box, mapping
from shapely.ops import polygonize, unary_union, substring
from shapely.strtree import STRtree

from bake_island_spaces import write_archive
from bake_outdoors import DIST, metres

# Signed OSM IDs distinguish ways from multipolygon relations. Order is the drawing order.
SITES = {
    "central": [(1483823681,"pier"),(1483823682,"hall")],
    "tst": [(-14941151,"pier"),(-14941145,"hall")],
    "wan-chai": [(-14953848,"pier"),(-14953850,"hall")],
    "north-point": [(228769718,"hall")], "hung-hom": [(-14944629,"hall")],
    "ma-liu-shui": [(709245126,"pier")], "tung-ping-chau": [(102306135,"pier")],
    "kai-tak": [(205719345,"pier"),(209720470,"cruiseHall")],
    "ocean": [(1444260598,"pier"),(112453139,"cruiseHall")],
    "kwai-tsing": [(1369970973,"quay"),(1369970974,"quay"),(1369970975,"quay")],
    "river-trade": [(257587851,"yard")],
    "gold-coast": [(102566580,"club")], "hebe-haven": [],
}
MARINAS = {"gold-coast":(113.99155,22.36955,.0036),"hebe-haven":(114.2614,22.3648,.00165)}
FERRIES = {"central-star":224759247,"wan-chai-star":4187007,"north-point-ferry":53204049,"tolo-kaito":35938691}

# The remaining tracks are short illustrative approaches and departures, not shipping schedules.
# Each port call shares a berth and tangent between its arrival and departure.
CALLS = {
    "kwai-tsing": [
        [(114.116,22.306),(114.118,22.315),(114.1195,22.323),(114.1210,22.327),(114.1223,22.333),(114.1218,22.3405),(114.12118,22.34350),(114.12080,22.34470)],
        [(114.12080,22.34470),(114.12040,22.3460),(114.11955,22.3470),(114.11815,22.3467),(114.1177,22.3452),(114.1187,22.3400),(114.1200,22.334),(114.121,22.325),(114.119,22.316),(114.111,22.306)]],
    "river-trade": [
        [(113.916,22.350),(113.925,22.353),(113.931,22.355),(113.9368,22.3568),(113.9385,22.3575),(113.9380,22.3583),(113.9360,22.35973),(113.9351,22.36032)],
        [(113.9351,22.36032),(113.9341,22.36098),(113.9320,22.3621),(113.9290,22.3615),(113.9255,22.3583),(113.915,22.353)]],
    "kai-tak": [
        [(114.2300,22.2935),(114.227,22.2940),(114.2175,22.2978),(114.2145,22.30265),(114.21348,22.30459),(114.21258,22.30540)],
        [(114.21258,22.30540),(114.21133,22.30654),(114.2091,22.3075),(114.2070,22.3076),(114.2057,22.3062),(114.2062,22.3035),(114.212,22.3000),(114.221,22.297),(114.232,22.294)]],
    "ocean": [
        [(114.133,22.292),(114.142,22.294),(114.152,22.296),(114.1595,22.2958),(114.1632,22.29498),(114.1646,22.29513),(114.16555,22.29532)],
        [(114.16555,22.29532),(114.16610,22.29543),(114.16665,22.2958),(114.16665,22.29618),(114.1660,22.29636),(114.163,22.2960),(114.158,22.2951),(114.148,22.2928),(114.138,22.2905)]],
    "gold-coast": [
        [(113.977,22.359),(113.985,22.360),(113.9914,22.3638),(113.99135,22.36655),(113.99129,22.36733),(113.99095,22.36785),(113.99085,22.36840),(113.99126,22.36872),(113.99157,22.36892)],
        [(113.99157,22.36892),(113.99177,22.36904),(113.99186,22.36911),(113.99181,22.36893),(113.99130,22.36860),(113.99103,22.36821),(113.99118,22.36760),(113.99133,22.36705),(113.99145,22.3658),(113.9916,22.3638),(113.987,22.3612),(113.980,22.359)]],
    "hebe-haven": [
        [(114.2656,22.3603),(114.265,22.3630),(114.26245,22.3641),(114.26228,22.36442),(114.26189,22.36442)],
        [(114.26189,22.36442),(114.26167,22.36442),(114.26153,22.36432),(114.26164,22.36413),(114.26250,22.36390),(114.2650,22.36270),(114.2661,22.3604)]],
}


def pack(coords, tolerance=1):
    line = LineString([metres(p) for p in coords]).simplify(tolerance)
    out = []
    for x,y in line.coords:
        v = [round(x),round(y)]
        if not out or v != out[-1]: out.append(v)
    return out


def waterfront(pbf, centres, calls):
    # Refine only the coast samples close to the featured berths. OSM coastline
    # ways put land on the left in longitude/latitude (right in our south-up grid).
    edges=[]
    for w in osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.KeyFilter("natural")):
        if w.tags.get("natural")=="coastline":
            pts=pack([(n.lon,n.lat) for n in w.nodes],.8)
            if len(pts)>1:edges.append(LineString(pts))
    tree=STRtree(edges)
    for site,legs in calls.items():
        if any(len(tree.query(LineString(leg),predicate="intersects")) for leg in legs):
            raise ValueError(f"{site} vessel track crosses the mapped shoreline")
    grid=json.loads((DIST/"terrain-data.json").read_text(encoding="utf-8"))
    cells=bytearray(base64.b64decode(grid["cells"]))
    water=[]
    def signed(point):
        edge=edges[tree.nearest(point)]
        d=edge.project(point);p=edge.interpolate(d)
        a=edge.interpolate(max(0,d-.3));b=edge.interpolate(min(edge.length,d+.3))
        cross=(b.x-a.x)*(point.y-p.y)-(b.y-a.y)*(point.x-p.x)
        return point.distance(p)*(1 if cross<0 else -1)
    groups=unary_union([box(x-550,z-550,x+550,z+550) for x,z in centres])
    for region in getattr(groups,"geoms",[groups]):
        bounds=region.bounds
        lines=[edges[i].intersection(region) for i in tree.query(region,predicate="intersects")]
        for poly in polygonize(unary_union([region.boundary,*lines])):
            if signed(poly.representative_point())>=0:continue
            rings=[poly.exterior,*poly.interiors]
            water.append([[[round(x),round(z)] for x,z in r.coords] for r in rings])
        l,t,r,b=bounds
        def col(x):return round((x*.022-grid["x0"])/grid["step"])
        def row(z):return round((z*.022-grid["z0"])/grid["step"])
        for j in range(max(0,row(t)),min(grid["rows"],row(b)+1)):
            for i in range(max(0,col(l)),min(grid["cols"],col(r)+1)):
                pt=Point((grid["x0"]+i*grid["step"])/.022,(grid["z0"]+j*grid["step"])/.022)
                if not region.covers(pt):continue
                d=signed(pt)
                if abs(d)>235:continue
                pos=4*(j*grid["cols"]+i)+2
                cells[pos]=max(0,min(255,128+round(d/2)))
    grid["cells"]=base64.b64encode(cells).decode("ascii")
    (DIST/"terrain-data.json").write_bytes(json.dumps(grid,ensure_ascii=False,separators=(",",":")).encode())
    return water


def bake(pbf):
    wanted={oid:(site,kind) for site,items in SITES.items() for oid,kind in items}
    mapped={site:[] for site in SITES}
    features, ferry_lines = [], {}
    ferry_ids={oid:key for key,oid in FERRIES.items()}
    found=set()
    def add(site,kind,g,oid):
        if g.geom_type=="MultiPolygon": g=max(g.geoms,key=lambda shape:shape.area)
        closed=g.geom_type=="Polygon"
        coord=g.exterior.coords if closed else g.coords
        points=pack(coord,.5 if kind=="pontoon" else 1)
        if len(points)<2:return
        mapped[site].append([kind,closed,points])
        features.append(dict(type="Feature",properties=dict(site=site,kind=kind,osm_id=oid),geometry=mapping(g)))
    for w in osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.KeyFilter("route","man_made","building","landuse","amenity","industrial")):
        if w.id in ferry_ids:
            key=ferry_ids[w.id];coords=[(n.lon,n.lat) for n in w.nodes]
            ferry_lines[key]=pack(coords,1);features.append(dict(type="Feature",properties=dict(kind="ferry",route=key,osm_id=w.id),geometry=mapping(LineString(coords))))
            continue
        if w.id in wanted:
            site,kind=wanted[w.id];found.add(w.id)
        elif w.tags.get("man_made") in ("pier","breakwater"):
            p=w.nodes[len(w.nodes)//2]
            site=next((s for s,(x,y,r) in MARINAS.items() if (p.lon-x)**2+(p.lat-y)**2<r*r),None)
            if not site:continue
            kind="pontoon" if w.tags["man_made"]=="pier" else "breakwater"
        else:continue
        coords=[(n.lon,n.lat) for n in w.nodes]
        add(site,kind,Polygon(coords) if w.is_closed() and len(coords)>3 else LineString(coords),w.id)
    fac=osmium.geom.WKBFactory()
    for a in osmium.FileProcessor(pbf).with_locations().with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
        oid=-a.orig_id()
        if a.from_way() or oid not in wanted:continue
        add(*wanted[oid],from_wkb(fac.create_multipolygon(a)),oid);found.add(oid)
    if found!=set(wanted) or set(ferry_lines)!=set(FERRIES): raise ValueError((set(wanted)-found,set(FERRIES)-set(ferry_lines)))
    calls={k:[pack(line,0) for line in paths] for k,paths in CALLS.items()}
    # Keep the hull outside the pier where a mapped ferry trace ends on a boarding walkway.
    endpoints={"central-star":("central","tst"),"wan-chai-star":("wan-chai","tst"),
               "north-point-ferry":("north-point","hung-hom"),"tolo-kaito":("ma-liu-shui","tung-ping-chau")}
    for key,ids in endpoints.items():
        line=LineString(ferry_lines[key])
        ends=[]
        for index,site in enumerate(ids):
            piers=[Polygon(p) for kind,closed,p in mapped[site] if closed]
            clearance=10 if key=="tolo-kaito" else 18
            for shift in range(0,151,2):
                d=shift if not index else line.length-shift
                if all(poly.distance(line.interpolate(d))>clearance for poly in piers):break
            else:raise ValueError(("no clear berth",site))
            ends.append(d)
        ferry_lines[key]=[[round(x),round(y)] for x,y in substring(line,*ends).coords]
    centres=[p for line in ferry_lines.values() for p in (line[0],line[-1])]
    centres.extend(paths[0][-1] for paths in calls.values())
    packet=dict(facilities=mapped,ferries=ferry_lines,calls=calls,water=waterfront(pbf,centres,calls))
    (DIST/"marine-data.js").write_bytes(("/* Pier geometry and ferry routes © OpenStreetMap contributors. Other movements are illustrative. */\nconst HarbourMarineData="+json.dumps(packet,separators=(",",":"))+";\nif(typeof module!=='undefined')module.exports=HarbourMarineData;\n").encode())
    write_archive(dict(type="FeatureCollection",features=features),"marine-terminals-and-ferries.geojson","Public passenger piers, yacht pontoons, terminal outlines and ferry routes.")
    print({k:len(v) for k,v in mapped.items()})

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("pbf",type=Path)
    bake(parser.parse_args().pbf)
