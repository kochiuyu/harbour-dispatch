"""Bakes the Lands Department's named Hong Kong Film Archive exterior footprint."""
import argparse
import json
from pathlib import Path
from bake_outdoors import EAST, NORTH, grid

OID=83873
def cross(a,b,c):
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

def triangles(ring):
    unsigned=sum(p[0]*ring[(i+1)%len(ring)][1]-ring[(i+1)%len(ring)][0]*p[1] for i,p in enumerate(ring))
    remaining=list(range(len(ring)))
    if unsigned<0:
        remaining.reverse()
    faces=[]
    while len(remaining)>3:
        for i,b in enumerate(remaining):
            a,c=remaining[i-1],remaining[(i+1)%len(remaining)]
            aa,bb,cc=(ring[id] for id in (a,b,c))
            if cross(aa,bb,cc)<=1e-8:
                continue
            if any(min(cross(aa,bb,ring[id]),cross(bb,cc,ring[id]),cross(cc,aa,ring[id]))>=-1e-8
                   for id in remaining if id not in (a,b,c)):
                continue
            faces.append([a,b,c]);remaining.pop(i);break
        else:
            raise ValueError('Expected a single simple archive footprint')
    faces.append(remaining)
    return faces

def bake(source):
    f=next(f for f in source['features'] if f['properties']['OBJECTID']==OID)
    p=f['properties'];g=f['geometry']
    assert p['BuildingNameEN']=='Hong Kong Film Archive' and g['type']=='Polygon' and len(g['coordinates'])==1
    points=[]
    for lon,lat,*_ in g['coordinates'][0][:-1]:
        e,n=grid(lon,lat);points.append([round(e-EAST,2),round(NORTH-n,2)])
    assert len(set(map(tuple,points)))==15
    bas,top=round(p['BaseHeight'],1),round(p['TopHeight'],1)
    assert (bas,top)==(4.3,37.6)
    return {'oid':OID,'building':1103123037,'csuid':p['BuildingCSUID'],'base':bas,'top':top,
            'relativeHeight':round(top-bas,1),'ring':points,'triangles':triangles(points)}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('geojson',type=Path)
    r=bake(json.loads(parser.parse_args().geojson.read_text(encoding='utf8')))
    path=Path(__file__).resolve().parent/'dist'/'film-archive-data.js'
    path.write_text("""/* Building outline and height © Hong Kong SAR Government, Lands Department, via CSDI.
   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */
const HarbourFilmArchiveData="""+json.dumps(r,separators=(',',':'))+""";
if(typeof module!=='undefined')module.exports=HarbourFilmArchiveData;
""",encoding='utf8')
