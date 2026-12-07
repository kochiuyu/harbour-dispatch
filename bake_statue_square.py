"""Add Statue Square, its memorial garden and the Causeway Road venues to the map."""
import argparse
import base64
import json
import struct
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point, Polygon, mapping
from shapely.ops import unary_union

from bake_island_spaces import write_archive
from bake_outdoors import DIST, line, metres
from bake_urban_parks import parts

SQUARE, MEMORIAL = "statue-square-gardens", "the-cenotaph"
SPORTS, LIBRARY = "causeway-bay-sports-ground", "hong-kong-central-library"
# Two untagged outer ways form the separate halves of OSM relation 6970394.
BASES = {SQUARE: [25607730, 42293434], MEMORIAL: [1047782739],
         SPORTS: [26468108], LIBRARY: [856995408]}
WINDOWS = [(114.1586, 22.2803, 114.161, 22.2835), (114.1868, 22.2756, 114.1935, 22.282)]


def local_rows(pbf, windows=WINDOWS):
    rows = []
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.NODE))
    for obj in reader:
        node = obj.is_node()
        if (node and not len(obj.tags)) or (not node and len(obj.nodes) < 2):
            continue
        loc = obj.location if node else obj.nodes[0].location
        if any(w < loc.lon < e and s < loc.lat < n for w,s,e,n in windows):
            coords = [(loc.lon, loc.lat)] if node else [(n.lon, n.lat) for n in obj.nodes]
            rows.append(dict(id=obj.id, n=node, t=dict(obj.tags), c=coords))
    return rows


def library_roofs():
    roofs = {}
    for tile in json.loads((DIST/"island-buildings.json").read_text())["tiles"]:
        buf = base64.b64decode(tile.get("skyline", ""))
        i = 0
        while i < len(buf):
            height, _, rings, count, indices = struct.unpack_from("<hhHHH", buf, i)
            lengths = struct.unpack_from("<"+"H"*rings, buf, i+10)
            i += 10 + rings*2
            pts = list(struct.iter_unpack("<hh",buf[i:i+count*4]))
            i += count*4 + indices*2
            x,z = (sum(p[k] for p in pts)/count for k in (0,1))
            if -1536 < x < -1525 and 17190 < z < 17199 and height in (520,76):
                outlines = []
                start = 0
                for n in lengths:
                    outlines.append(pts[start:start+n])
                    start += n
                roofs["hall" if height==520 else "podium"] = outlines
    assert set(roofs)=={"hall","podium"}
    return roofs


def bake(rows):
    by_id = {row["id"]:row for row in rows if not row["n"]}
    groups, source = {}, []
    def save(site, obj, kind, geom):
        packet = groups[site]
        if geom.geom_type == "Polygon":
            rings = [line(r.coords) for r in (geom.exterior,*geom.interiors)]
            if len(set(map(tuple,rings[0])))<3: return
            packet["areas"].append([kind,rings])
        elif geom.geom_type == "LineString":
            points = line(geom.coords)
            if len(points)<2: return
            packet["lines"].append([kind,points])
        else:
            xy = metres(geom.coords[0])
            if kind=="tree":
                packet["trees"].append([*xy,"broadleaf"])
            else: packet["points"].append([kind,xy])
        source.append(dict(type="Feature",properties=dict(site=site,kind=kind,osm_id=obj["id"],
                           osm_type="node" if obj["n"] else "way"),geometry=mapping(geom)))

    for site, ids in BASES.items():
        packet = groups[site] = dict(areas=[],lines=[],points=[],trees=[])
        bases = [Polygon(by_id[i]["c"]).buffer(0) for i in ids]
        scope = unary_union(bases)
        for i,poly in zip(ids,bases):
            save(site,by_id[i],{SPORTS:"sports-grass",LIBRARY:"library-paving"}.get(site,"square-paving"),poly)
        for r in rows:
            t,coords,oid = r["t"],r["c"],r["id"]
            if r["n"]:
                pt=Point(coords[0])
                if scope.covers(pt):
                    if t.get("natural")=="tree": save(site,r,"tree",pt)
                    if oid==9705188417: save(site,r,"jackson-statue",pt)
                continue
            if oid in ids or not scope.envelope.intersects(LineString(coords)): continue
            if coords[0]==coords[-1] and len(coords)>3:
                kind = None
                if site in (SQUARE,MEMORIAL):
                    if t.get("natural")=="water": kind="square-basin"
                    if t.get("landuse")=="grass": kind="square-lawn"
                    if t.get("natural") in ("shrubbery","wood"): kind="square-planting"
                    if t.get("amenity")=="shelter": kind="square-canopy"
                    if t.get("man_made")=="bridge" and oid==1242565442: kind="pool-crossing"
                    if oid==737551130: kind="memorial-base"
                elif site==SPORTS:
                    kind={563655047:"grass-football",563655049:"sprint-track"}.get(oid)
                if kind:
                    for poly in parts(Polygon(coords).buffer(0).intersection(scope),"Polygon"):
                        save(site,r,kind,poly)
                        if kind=="memorial-base": save(site,r,"cenotaph",poly.centroid)
            elif t.get("natural")=="tree_row":
                for xy in coords:
                    if scope.covers(Point(xy)): save(site,r,"tree",Point(xy))
            elif t.get("highway") in ("footway","path","steps") and not (
                t.get("indoor")=="yes" or t.get("tunnel")=="yes" or
                t.get("layer","0").startswith("-") or t.get("location")=="underground" or
                t.get("level") not in (None,"0") or t.get("access")=="private"):
                for ln in parts(LineString(coords).intersection(scope),"LineString"):
                    if ln.length > .000018:
                        save(site,r,"square-walk" if t["highway"]!="steps" else "square-steps",ln)
        packet["trees"]=[list(p) for p in dict.fromkeys(map(tuple,packet["trees"]))]
        vertices=[p for _,rings in packet["areas"] for ring in rings for p in ring]
        xx,zz=zip(*vertices)
        packet["bounds"]=[min(xx),min(zz),max(xx),max(zz)]
    groups[LIBRARY]["building"]=library_roofs()
    # Extend the mapped straight with six parallel edge/lane lines, using the
    # five lanes tagged on way 563655049. The grass field has its own geometry.
    sports=groups[SPORTS]
    ring=next(rings[0] for kind,rings in sports["areas"] if kind=="sprint-track")
    a,b,c,d=ring[:4]
    from math import dist
    if dist(a,b)>dist(b,c): a,b,c,d=b,c,d,a
    for i in range(6):
        f=i/5
        sports["lines"].append(["lane-paint",[[round(p[j]+(q[j]-p[j])*f,2) for j in (0,1)]
                                               for p,q in ((a,b),(d,c))]])
    prefix="const HarbourRecreationData="
    dest=DIST/"recreation-data.js"
    all_sites=json.loads(dest.read_text(encoding="utf8").splitlines()[0][len(prefix):-1])
    all_sites.update(groups)
    dest.write_bytes((prefix+json.dumps(all_sites,separators=(",",":"))+
                      ";\nif(typeof module!=='undefined')module.exports=HarbourRecreationData;\n").encode())
    write_archive(dict(type="FeatureCollection",features=source),"central-and-causeway-gardens.geojson",
                  "Statue Square Gardens, the Cenotaph and the two Causeway Road public venues.")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    bake(local_rows(parser.parse_args().pbf))
