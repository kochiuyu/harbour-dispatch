"""Bake the four Southern District gardens from mapped boundaries and public paths."""
import argparse
import json
import math
from pathlib import Path

import rasterio
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_outdoors import DIST, line, metres
from bake_kowloon_gardens import kind_of
from bake_statue_square import local_rows
from bake_urban_parks import canopy_polygons, parts

BASES = {'ap-lei-chau-park': 40959234, 'ap-lei-chau-wind-tower-park': 209128555,
         'cyberport-waterfront-park': 231602706, 'south-horizons-phase-3-garden': 1447837353}
WINDOWS = [(114.14, 22.237, 114.163, 22.249), (114.123, 22.254, 114.135, 22.269)]


def bake(rows, cover, dtm):
    ways = {r['id']: r for r in rows if not r['n']}
    sites = {}
    for key, oid in BASES.items():
        ring = line(ways[oid]['c'])
        boundary = Polygon(ring).buffer(0)
        packet = sites[key] = dict(areas=[], lines=[], points=[], trees=[], bounds=list(boundary.bounds))
        def area(kind, geometry):
            for g in parts(geometry.intersection(boundary), 'Polygon'):
                if g.area > 1:
                    packet['areas'].append([kind, [[[round(x,1), round(y,1)] for x,y in r.coords] for r in [g.exterior,*g.interiors]]])
        def path(kind, geometry):
            for g in parts(geometry.intersection(boundary), 'LineString'):
                if g.length > 1:
                    pts = [[round(x,1),round(y,1)] for x,y in g.simplify(.35).coords]
                    packet['lines'].append([kind,pts])
        on_roof = key == 'south-horizons-phase-3-garden'
        if on_roof:
            packet['roof'] = dict(height=13.8,vertices=ring[:-1])
            # Fit the common deck to the surveyed apartment row and the mapped pool enclosure.
            outline = Polygon(line(ways[26539410]['c']))
            parts_on_deck = [Polygon(line(ways[w]['c'])) for w in
                             (205752636,205754732,205754735,205754737,207442735,207442742,207442745,207444235,572789203)]
            deck = unary_union([boundary,*parts_on_deck]).convex_hull.buffer(1.5).intersection(outline).simplify(.6)
            deck_ring = [[round(x,1),round(y,1)] for x,y in deck.exterior.coords]
            packet['areas'].append(['garden-paving',[deck_ring]])
            packet['deckEdge'] = deck_ring
            packet['bounds'] = list(deck.bounds)
            packet['areas'].append(['garden-water',[line(ways[1447837364]['c'])]])
        area('garden-ground' if not on_roof else 'garden-paving', boundary)
        protected = []
        for row in rows:
            if row['id']==oid or not row['c']: continue
            t = row['t']
            if row['n']:
                xy = metres(row['c'][0])
                if not boundary.covers(Point(xy)): continue
                kind = {'playground':'climber','fitness_station':'exercise'}.get(t.get('leisure'),t.get('amenity'))
                if kind in ('bench','shelter','climber','exercise'):
                    packet['points'].append([kind,xy])
                if t.get('natural')=='tree':
                    packet['trees'].append([*xy,'broadleaf'])
                continue
            coords=line(row['c'])
            if len(coords)<2: continue
            geom=LineString(coords)
            if not boundary.intersects(geom): continue
            if geom.is_ring and len(coords)>3:
                poly=Polygon(coords).buffer(0)
                kind=kind_of(t,key)
                if t.get('leisure')=='pitch' and not kind: kind='garden-plaza'
                if kind and not (t.get('access')=='private' and key=='cyberport-waterfront-park'):
                    area(kind,poly)
                    if kind in ('playground','fitness_station'):
                        c=poly.representative_point()
                        packet['points'].append(['climber' if kind=='playground' else 'exercise',[round(c.x),round(c.y)]])
                if t.get('building') or t.get('leisure') in ('pitch','playground','fitness_station'):
                    protected.append(poly)
            if t.get('highway') in ('footway','path','pedestrian','steps') and t.get('area')!='yes' and t.get('tunnel')!='yes' and t.get('indoor')!='yes':
                path('square-steps' if t['highway']=='steps' else 'garden-path',geom)
                protected.append(geom.buffer(2))
        if key=='ap-lei-chau-wind-tower-park':packet['chartRoof']=True
        if key=='cyberport-waterfront-park':
            # Trace the waterfront lawn and walk visible on the operator's site plan and aerial view.
            lawn=Polygon([(-7687,19571),(-7644,19572),(-7598,19604),(-7547,19666),
                          (-7515,19724),(-7495,19798),(-7504,19808),(-7568,19725),(-7644,19624)])
            area('garden-lawn',lawn)
            path('lawn-circuit',LineString([(-7692,19560),(-7652,19618),(-7594,19699),(-7541,19772),(-7490,19844)]))
        if on_roof:
            # Identified greening area between the Phase III tower podiums. Beds and edging are illustrative.
            inner=boundary.buffer(-2.4,join_style=2)
            for p in parts(inner,'Polygon'):
                area('garden-lawn',p)
                path('garden-path',p.exterior)
            path('garden-path',LineString([(-5812,21337),(-5791,21369)]))
            path('garden-path',LineString([(-5770,21342),(-5751,21366)]))
            bed=Point(-5788,21355).buffer(4.2,resolution=12)
            area('garden-water',bed)
            for x,z in [(-5813,21360),(-5807,21342),(-5797,21368),(-5775,21366),(-5760,21354)]:
                if boundary.covers(Point(x,z)):packet['trees'].append([x,z,'broadleaf'])
        else:
            for patch in canopy_polygons(cover, Polygon(ways[oid]['c']).buffer(0)):
                xy=line(patch.exterior.coords)
                if len(xy)<4: continue
                poly=Polygon(xy).buffer(0).difference(unary_union(protected))
                if poly.is_empty:continue
                l,t,r,b=poly.bounds
                for z in range(math.ceil(t/11)*11,math.ceil(b),11):
                    for x in range(math.ceil(l/12)*12-5,math.ceil(r),12):
                        pt=(x+(z//11%2)*5,z)
                        if boundary.covers(Point(pt)) and poly.covers(Point(pt).buffer(1.4)):
                            packet['trees'].append([*pt,'broadleaf'])
    grid=json.loads((DIST/'terrain-data.json').read_text())
    x0,z0,step=[grid[k]/.022 for k in ('x0','z0','step')]
    origin=Transformer.from_crs(4326,2326,always_xy=True).transform(114.2045,22.4352)
    cells=set()
    for packet in sites.values():
        l,t,r,b=packet['bounds']
        cells.update((i,j) for i in range(math.floor((l-x0)/step),math.floor((r-x0)/step)+2)
                     for j in range(math.floor((t-z0)/step),math.floor((b-z0)/step)+2))
    cells=sorted(cells)
    with rasterio.open(dtm) as raster:
        vals=raster.sample([(origin[0]+x0+i*step,origin[1]-z0-j*step) for i,j in cells])
        grade=[[i,j,round(float(v[0])*10)] for (i,j),v in zip(cells,vals) if 0<=v[0]<160]
    payload=dict(sites=sites,grade=grade,tower=line(ways[209128561]['c']))
    script='const HarbourSouthernParkData='+json.dumps(payload,separators=(',',':'))+';\n'
    (DIST/'southern-park-data.js').write_text(script+"if(typeof module!=='undefined')module.exports=HarbourSouthernParkData;\n",encoding='utf8')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    for name in ('pbf','cover','dtm'):cli.add_argument(name,type=Path)
    args=cli.parse_args()
    bake(local_rows(args.pbf,WINDOWS),args.cover,args.dtm)
