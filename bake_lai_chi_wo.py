"""Bake a village roof subset from the open Lands Department Building dataset."""
import argparse
import json
import math
from pathlib import Path
from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon,LineString
from shapely.ops import split
from bake_outdoors import grid,EAST,NORTH
IDS=[67822,67945,67948,67949,67950,68010,171676,171895,171898,171902,172108,172130,
     172134,172136,172339,172362,173291,330853,330854,330855,330856,330857,330858,
     330859,334419,334424,334480]
GATE=334424
NX,NZ=math.cos(math.radians(12)), math.sin(math.radians(12))
def mapped(lonlat):
    x,n=grid(*lonlat)
    return [round(x-EAST,2),round(NORTH-n,2)]

def bake(source):
    features={f["properties"]["OBJECTID"]:f for f in source["features"]}
    rows=[]
    for id in IDS:
        f=features[id]
        g=f["geometry"]
        prop=f["properties"]
        assert g["type"]=="Polygon" and len(g["coordinates"])==1
        raw=[mapped(p) for p in g["coordinates"][0][:-1]]
        polygon=Polygon(raw)
        assert polygon.is_valid and polygon.area>8 and prop["TopHeight"]>prop["BaseHeight"]
        faces=[]
        if id==GATE:
            assert len(raw)==4
            raw.sort(key=lambda p:p[1])
            ring=sorted(raw[:2],reverse=True)+sorted(raw[2:])
        else:
            cx,cz=polygon.centroid.coords[0]
            distance=lambda x,z:(x-cx)*NX+(z-cz)*NZ
            reach=max(abs(distance(*pt)) for pt in raw)
            ridge=LineString([(cx+NZ*40,cz-NX*40),(cx-NZ*40,cz+NX*40)])
            altitude=lambda x,z:round(max(0,1-abs(distance(x,z))/reach),4)
            ring=[]
            for i,(x,z) in enumerate(raw):
                a=distance(x,z)
                xx,zz=raw[(i+1)%len(raw)]
                b=distance(xx,zz)
                ring.append([x,z,altitude(x,z)])
                if a*b<0:
                    u=a/(a-b)
                    ring.append([round(x+u*(xx-x),2),round(z+u*(zz-z),2),1])
            for piece in split(polygon,ridge).geoms:
                shade=int(distance(*piece.centroid.coords[0])>0)
                for poly in constrained_delaunay_triangles(piece).geoms:
                    faces.append([shade,[[round(x,2),round(z,2),altitude(x,z)] for x,z in list(poly.exterior.coords)[:3]]])
        rows.append([id,prop["BaseHeight"],prop["TopHeight"],ring,faces])
    return rows

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    source=parser.parse_args().source
    dst=Path(__file__).parent/"dist"/"lai-chi-wo-data.js"
    payload=json.dumps(bake(json.loads(source.read_text(encoding="utf8"))),separators=(",",":"))
    dst.write_text("/* Building © Hong Kong SAR Government, Lands Department, via the CSDI Portal.\n"
                   "   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */\n"
                   "const HarbourLaiChiWoData="+payload+";\n"
                   "if(typeof module!=='undefined')module.exports=HarbourLaiChiWoData;\n",encoding="utf8")
