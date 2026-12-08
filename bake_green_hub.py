"""Bake three Open Lands Department Building records for Old Tai Po Police Station."""
import argparse
import json
from math import hypot
from pathlib import Path

from shapely import constrained_delaunay_triangles
from shapely.geometry import LineString, Polygon
from shapely.ops import split

from bake_outdoors import EAST, NORTH, grid

IDS = [47501, 47570, 48229]
A = (-3585, -1256)
L = hypot(.96, .281)
C, S = .96 / L, .281 / L

def uv(point):
    x, z = point[0] - A[0], point[1] - A[1]
    return x*C - z*S, x*S + z*C

def metres(point):
    x, z = point
    return [round(A[0] + C*x + S*z, 2), round(A[1] - S*x + C*z, 2)]

def render(properties, coords):
    oid, base, top = (properties[k] for k in ('OBJECTID', 'BaseHeight', 'TopHeight'))
    height = round(top-base, 1)
    outline = []
    for lon, lat, *_ in coords[:-1]:
        x, y = grid(lon, lat)
        outline.append([round(x-EAST, 2), round(NORTH-y, 2)])
    plane = [uv(p) for p in outline]
    poly = Polygon(plane)
    assert poly.is_valid and poly.area>100
    l, t, r, b = poly.bounds
    u, v = (l+r)/2, (t+b)/2
    if oid==47501:
        # The documented main block wraps an open court. Inferred roof crests
        # run along its two wings and its connecting east range.
        lines = [(1, -13.9), (1, 14), (0, 28.3), (0, 25)]
        crest = LineString([(l,-13.9),(28.3,-13.9),(28.3,14),(l,14)])
        reach, rise = 5.9, 2.35
    elif oid==47570:
        lines, crest, reach, rise = [(1,v)], LineString([(l-1,v),(r+1,v)]), (b-t)/2, 1.8
    else:
        lines, crest, reach, rise = [(0,u)], LineString([(u,t-1),(u,b+1)]), (r-l)/2, 1.3
    def vertex(p):
        from shapely.geometry import Point
        f = max(0, 1-crest.distance(Point(p))/reach)
        x,z = metres(p)
        return [x,round(height-rise+rise*f,3),z]
    parts = [poly]
    ring = []
    for i,p in enumerate(plane):
        q=plane[(i+1)%len(plane)]
        k=[(cut-p[a])/(q[a]-p[a]) for a,cut in lines if (p[a]-cut)*(q[a]-cut)<-1e-8]
        ring.append(vertex(p))
        for f in sorted(set(k)):
            ring.append(vertex((p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1]))))
    for a,cut in lines:
        line=LineString([(cut,-100),(cut,100)] if a==0 else [(-100,cut),(100,cut)])
        parts=[piece for polygon in parts for piece in split(polygon,line).geoms]
    area=sum(part.area for part in parts)
    assert abs(area-poly.area)<.01
    triangles = []
    for p in parts:
        for tri in constrained_delaunay_triangles(p).geoms:
            face=[vertex(q) for q in tri.exterior.coords[:3]]
            if len({(x,z) for x,_,z in face})==3:
                triangles.append(face)
    floor=metres((poly.representative_point().x,poly.representative_point().y))
    return dict(oid=oid,base=base,top=top,outline=outline,wall=ring,roof=triangles,anchor=floor)

def bake(source):
    features={f['properties']['OBJECTID']:f for f in source['features']}
    result=[]
    for key in IDS:
        f=features[key]
        g=f['geometry']
        assert g['type']=='Polygon' and len(g['coordinates'])==1
        result.append(render(f['properties'],g['coordinates'][0]))
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('geojson',type=Path)
    args=parser.parse_args()
    dest=Path(__file__).resolve().parent/'dist'/'green-hub-data.js'
    rows=json.dumps(bake(json.loads(args.geojson.read_text())),separators=(',',':'))
    dest.write_text("""/* Building © Hong Kong SAR Government, Lands Department, via the CSDI Portal.
   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */
const HarbourGreenHubData="""+rows+""";
if(typeof module!=='undefined')module.exports=HarbourGreenHubData;
""",encoding='utf8')
