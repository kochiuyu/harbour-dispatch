"""Bake dated OSM park and sport rings in the Explorer's east/south metre grid.

Supply a directory holding /api/0.6/way/<id>/full.json for the ways below.
No terrain, shoreline, player access data, or unrelated map assets are edited.
"""
import argparse
import json
from pathlib import Path

from bake_outdoors import EAST, NORTH, grid

BOUNDARY = 184729694
FACILITIES = {184718099: 'riviera-turf-pitch', 184729695: 'riviera-tennis-court',
              264721573: 'riviera-tennis-court', 264721574: 'riviera-tennis-court',
              264721575: 'riviera-tennis-court', 300687040: 'riviera-basketball-court'}

def mapped(dir, oid):
    elements = json.loads((dir/f'{oid}.json').read_text(encoding='utf-8'))['elements']
    way=next(e for e in elements if e['type']=='way' and e['id']==oid)
    nodes={e['id']:e for e in elements if e['type']=='node'}
    assert way['nodes'][0]==way['nodes'][-1]
    points=[]
    for id in way['nodes']:
        p=nodes[id]
        x,y=grid(p['lon'],p['lat'])
        point=[round(x-EAST,2),round(NORTH-y,2)]
        if not points or point!=points[-1]:
            points.append(point)
    assert points[0]==points[-1] and len(points)>=5
    return {'id':oid,'version':way['version'],'timestamp':way['timestamp'],'ring':points}

def inside(point, ring):
    x,z=point
    return sum((a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]
               for a,b in zip(ring,ring[1:]))%2==1

def bake(dir):
    boundary=mapped(dir,BOUNDARY)
    features=[]
    for id,kind in FACILITIES.items():
        feature=mapped(dir,id)
        assert all(inside([a+(c-a)*t/16,b+(d-b)*t/16],boundary['ring'])
                   for (a,b),(c,d) in zip(feature['ring'],feature['ring'][1:])
                   for t in range(16)),id
        features.append(dict(kind=kind,**feature))
    ring=boundary['ring']
    x,z=zip(*ring)
    return {'bounds':[min(x),min(z),max(x),max(z)],'boundary':boundary,'features':features}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('osm_dir',type=Path)
    table=bake(parser.parse_args().osm_dir)
    out=Path(__file__).resolve().parent/'dist'/'riviera-park-data.js'
    out.write_text('''/* © OpenStreetMap contributors, ODbL 1.0.
   https://www.openstreetmap.org/copyright */
const HarbourRivieraParkData='''+json.dumps(table,separators=(',',':'))+''';
if(typeof module!=='undefined')module.exports=HarbourRivieraParkData;
''',encoding='utf-8')
