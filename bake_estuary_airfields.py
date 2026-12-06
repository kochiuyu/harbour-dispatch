"""Bake two regional civilian airfields from the Geofabrik Guangdong OSM extract.

Run with guangdong-261205.osm.pbf. Horizontal coordinates are HK1980 grid
metres relative to Science Park. Heights without OSM tags are illustrative.
"""
import argparse
import json
import re
from pathlib import Path

import mapbox_earcut
import numpy as np
import osmium
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from bake_outdoors import DIST
from bake_north import ORIGIN
from pyproj import Transformer

project = Transformer.from_crs(4326,2326,always_xy=True)
# Airport reference positions and elevations from OurAirports (ZGSZ / VMMC).
AIRPORTS = {
    'SZX': ((113.803262,22.639474),4,(113.758,22.600,113.854,22.689)),
    'MFM': ((113.592003,22.149599),6,(113.558,22.123,113.612,22.178)),
}


def point(lon,lat):
    x,y=project.transform(lon,lat)
    return [round(x-ORIGIN[0]),round(ORIGIN[1]-y)]


def parts(shape):
    if shape.is_empty:
        return []
    return [shape] if shape.geom_type=='Polygon' else [p for p in getattr(shape,'geoms',[]) if p.geom_type=='Polygon']


def rings_of(poly):
    return [[[round(x),round(y)] for x,y in list(r.coords)[:-1]] for r in (poly.exterior,*poly.interiors)]


def size(value,default):
    found=re.fullmatch(r'([0-9]+(?:\.[0-9]+)?)(?:\s*m)?',value or '')
    return float(found[1]) if found else default


def coastline_land(edges,frame):
    """OSM coastline is oriented with land on geographic left (grid south is positive)."""
    clipped=[line.intersection(frame) for line in edges if line.intersects(frame)]
    faces=list(polygonize(unary_union([frame.boundary,*clipped])))
    land=[]
    for face in faces:
        for line in edges:
            if face.boundary.intersection(line).length<5:
                continue
            for a,b in zip(line.coords,list(line.coords)[1:]):
                dx,dy=b[0]-a[0],b[1]-a[1]
                length=np.hypot(dx,dy)
                if length<.5:
                    continue
                mid=Point((a[0]+b[0])/2,(a[1]+b[1])/2)
                if face.boundary.distance(mid)>.001:
                    continue
                if face.contains(Point(mid.x+dy/length*.25,mid.y-dx/length*.25)):
                    land.append(rings_of(face))
                break
            else:
                continue
            break
    return land


def bake(source):
    records={k:[] for k in AIRPORTS}
    coasts={k:[] for k in AIRPORTS}
    way_type=osmium.filter.EntityFilter(osmium.osm.WAY)
    stream=osmium.FileProcessor(source).with_locations().with_filter(way_type)
    for way in stream.with_filter(osmium.filter.KeyFilter('aeroway','building','natural')):
        kind=way.tags.get('aeroway')
        coast=way.tags.get('natural')=='coastline'
        if not coast and kind not in ('apron','runway','taxiway','terminal') and way.tags.get('building')!='terminal':
            continue
        if not way.nodes or not way.nodes[0].location.valid():
            continue
        lon,lat=way.nodes[0].lon,way.nodes[0].lat
        for code,(_,elev,bounds) in AIRPORTS.items():
            left,bottom,right,top=bounds
            margin=.13 if coast else 0
            if not left-margin<lon<right+margin or not bottom-margin<lat<top+margin:
                continue
            pts=[point(n.lon,n.lat) for n in way.nodes if n.location.valid()]
            if len(pts)<2:
                continue
            if coast:
                coasts[code].append(LineString(pts))
                continue
            kind=kind or 'terminal'
            closed=len(pts)>3 and pts[0]==pts[-1]
            if closed:
                poly=Polygon(pts)
            elif kind in ('runway','taxiway'):
                width=size(way.tags.get('width'),45 if kind=='runway' else 23)
                poly=LineString(pts).simplify(1).buffer(width/2,cap_style='flat',join_style='round',quad_segs=2)
            else:
                continue
            poly=poly.buffer(0).simplify(1)
            height=size(way.tags.get('height'),12) if kind=='terminal' else 0
            for part in parts(poly):
                if part.area<10:continue
                rings=rings_of(part)
                xy=np.array(sum(rings,[]),dtype='float64')
                tri=mapbox_earcut.triangulate_float64(xy,np.array([len(r) for r in rings],dtype='uint32').cumsum(dtype='uint32'))
                feature=dict(osm=way.id,kind=kind,ref=way.tags.get('ref',''),rings=rings,tri=tri.tolist(),height=height)
                if kind=='runway' and not closed:
                    feature['axis']=pts
                records[code].append(feature)
    airports={}
    for code,(ll,elev,(west,south,east,north)) in AIRPORTS.items():
        frame=box(*point(west,north),*point(east,south))
        land=coastline_land(coasts[code],frame)
        if not land or not any(f['kind']=='runway' for f in records[code]):
            raise ValueError('Missing mapped coastline or runway at '+code)
        airports[code]=dict(point=point(*ll),elevation=elev,frame=list(frame.bounds),land=land,features=records[code])
        from collections import Counter
        print(code,dict(Counter(f['kind'] for f in records[code])),len(land),flush=True)
    return dict(airports=airports,source='© OpenStreetMap contributors (ODbL), Geofabrik Guangdong 2026-12-05; airport reference positions: OurAirports')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    packet=bake(parser.parse_args().pbf)
    (DIST/'estuary-airfields.json').write_bytes(json.dumps(packet,separators=(',',':'),ensure_ascii=False).encode())
