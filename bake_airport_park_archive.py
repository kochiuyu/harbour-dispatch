"""Update the classroom map-data download after baking the airport and park exteriors."""
import json
import re

from bake_cw_promenade import unproject
from bake_island_spaces import write_archive
from bake_outdoors import DIST


def packet(name):
    return json.loads((DIST/name).read_text(encoding='utf8').split('=',1)[1].split(';',1)[0])


def coords(ring):
    return [[round(v,7) for v in unproject(x,z)] for x,z in ring]


def export():
    features=[]
    def add(site,kind,geom_type,coord,**properties):
        features.append(dict(type='Feature',properties=dict(site=site,kind=kind,**properties),
                             geometry=dict(type=geom_type,coordinates=coord)))
    for site,group in packet('airport-exterior-data.js').items():
        if site=='replacedBlocks':continue
        for block in group:
            rings=[coords([*r,r[0]]) for r in block['rings']]
            add(site,'survey-block','Polygon',rings,objectID=block['oid'],
                baseAboveDatum=block['base'],roofAboveDatum=block['top'])
    aat=(DIST/'asia-airfreight.js').read_text(encoding='utf8')
    for part,oid,vertices in re.findall(r'const (first|second|office|hall)=\{ // Lands Department Building OBJECTID (\d+)\s+ring:(\[.*?\]),\s+cap:',aat,re.S):
        ring=json.loads(vertices)
        site='asia-airfreight-terminal-1' if part=='first' else 'asia-airfreight-terminal-2'
        add(site,'survey-block','Polygon',[coords([*ring,ring[0]])],objectID=int(oid))
    for site,s in packet('southern-park-data.js')['sites'].items():
        for kind,rings in s['areas']:add(site,kind,'Polygon',[coords(r) for r in rings])
        for kind,points in s['lines']:add(site,kind,'LineString',coords(points))
    write_archive(dict(type='FeatureCollection',features=features),'airport-exteriors-and-southern-parks.geojson',
                  'Building exteriors Â© Hong Kong SAR Government, Lands Department. Gardens and paths from OSM. Supplementary planted beds, podium margins and paths are approximate.')


if __name__=='__main__':export()
