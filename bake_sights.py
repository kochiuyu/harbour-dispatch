"""Bake public Hong Kong visitor landmarks from OSM and Lands Department buildings."""
import argparse
import base64
import json
import math
import struct
from pathlib import Path

import osmium
from shapely import from_wkb, make_valid
from shapely.geometry import LineString, Point, Polygon, mapping, shape
from shapely.ops import transform, unary_union

from bake_island_spaces import write_archive
from bake_outdoors import DIST, metres, shatin_paths
from bake_shatin import bake, download, polygons

# Public map features used for each viewpoint, ordered as they appear in the guide.
SITES = {
    'hkust': ('HKUST', [114.2575,22.3285,114.2738,22.3427], ['w40664120'], [
        ('sundial','Red Bird Sundial','n2439950828','sundial'),
        ('atrium','Jockey Club Atrium','r21420077',''),
        ('library','Lee Shau Kee Library','n2439978542',''),
        ('sports-ground','Seafront athletics track','w741259399','')]),
    'disneyland': ('Hong Kong Disneyland', [114.0356,22.3077,114.0478,22.3196], ['w377094298'], [
        ('castle','Castle of Magical Dreams','w802061958','castle'),
        ('main-street','Main Street, U.S.A.','w111784790',''),
        ('hyperspace','Hyperspace Mountain','w111784781','mountain'),
        ('mystic-manor','Mystic Manor','w494338968','manor')]),
    'ocean-park': ('Ocean Park Hong Kong',[114.1623,22.2260,114.1800,22.2507], ['w52049846','w155997168'], [
        ('aquarium','Grand Aquarium','w96936293','aquarium'),
        ('waterfront','Waterfront Cable Car Station','w949698614',''),
        ('summit','Summit Cable Car Station','w949698613',''),
        ('theatre','Ocean Theatre','w92241292','theatre')]),
    'ngong-ping': ('Ngong Ping',[113.8993,22.2507,113.9140,22.2587], ['r7157639'], [
        ('buddha','Tian Tan Buddha','n2335541040','buddha'),
        ('monastery','Po Lin Monastery','w46486825','temple'),
        ('grand-hall','Grand Hall of Ten Thousand Buddhas','w486775882','temple')]),
    'the-peak': ('The Peak',[114.1460,22.2676,114.1542,22.2728], [], [
        ('tower','The Peak Tower','w143716612','peak'),
        ('galleria','Peak Galleria','w156335591',''),
        ('lookout','Lions Viewpoint','n2131730508','')]),
    'chi-lin': ('Chi Lin Nunnery and Nan Lian Garden',[114.2020,22.3373,114.2085,22.3430], ['w109743814','w86041251'], [
        ('pavilion','Pavilion of Absolute Perfection','w109743800','pavilion'),
        ('main-hall','Chi Lin Main Hall','w109743732','temple'),
        ('deva-kings','Hall of Deva Kings','w109743694','temple')])
}
SURVEY={'hkust':'114.2597,22.3323,114.2699,22.3408','disneyland':'114.0373,22.3090,114.0455,22.3183',
 'ocean-park':'114.1650,22.2298,114.1783,22.2493','ngong-ping':'113.9021,22.2521,113.911,22.2574',
 'the-peak':'114.1483,22.2695,114.1519,22.2719','chi-lin':'114.2034,22.3378,114.2065,22.3423'}
KEYS=('name','name:en','building','building:part','amenity','tourism','attraction','natural','landuse','water',
      'leisure','sport','aerialway','railway','highway','area','access','service','indoor','tunnel','bridge')

def catalogue(pbf):
    found={k:[] for k in SITES}
    factory=osmium.geom.WKBFactory()
    reader=osmium.FileProcessor(pbf).with_locations().with_areas().with_filter(osmium.filter.KeyFilter(*KEYS))
    for f in reader:
        if f.is_node():
            x,y=f.location.lon,f.location.lat
        elif f.is_way() and len(f.nodes)>=2:
            n=f.nodes[len(f.nodes)//2];x,y=n.lon,n.lat
        elif f.is_area() and not f.from_way():
            ring=next(iter(f.outer_rings()),None)
            if ring is None or not len(ring):continue
            n=next(iter(ring));x,y=n.lon,n.lat
        else:continue
        for site,(_,bounds,_,_) in SITES.items():
            l,t,r,b=bounds
            if not l<x<r or not t<y<b:continue
            tags={k:v for k,v in f.tags if k in KEYS}
            if f.is_node():key,geo='n'+str(f.id),Point(x,y)
            elif f.is_way():key,geo='w'+str(f.id),LineString([(n.lon,n.lat) for n in f.nodes])
            else:key,geo='r'+str(f.orig_id()),from_wkb(bytes.fromhex(factory.create_multipolygon(f)))
            found[site].append([key,tags,mapping(geo)])
    return found

def local(geom):
    return transform(lambda x,y:metres((x,y)),geom)

def footprint(g):
    if g.geom_type=='LineString' and g.is_ring:return Polygon(g)
    return g

def packline(g):
    pts=[]
    for x,y in g.coords:
        p=[round(x),round(y)]
        if not pts or pts[-1]!=p:pts.append(p)
    return pts

def kind_of(id,t):
    if t.get('access') in ('no','private') or t.get('tunnel')=='yes' or t.get('indoor')=='yes':return
    if t.get('aerialway')=='gondola':return 'cable'
    if t.get('name:en','')=='Hong Kong Disneyland Railroad' and t.get('railway') in ('miniature','narrow_gauge','rail'):return 'rail'
    if t.get('railway')=='funicular' and t.get('name:en')=='Peak Tram':return 'rail'
    if t.get('leisure')=='swimming_pool' or t.get('natural')=='water' or id=='w96936294':return 'water'
    if t.get('leisure') in ('pitch','track'):return t['leisure']
    if t.get('leisure')=='garden' or t.get('landuse') in ('grass','flowerbed'):return 'garden'
    if t.get('highway') in ('footway','path','steps','pedestrian'):
        return 'plaza' if t.get('area')=='yes' or id in ('w235913807','r21420077') else 'walk'

def build(catalog,folder):
    grid=json.loads((DIST/'terrain-data.json').read_bytes());packet={};sources={}
    folder.mkdir(parents=True,exist_ok=True)
    for site,(name,bounds,outline,anchors) in SITES.items():
        rows={i:(t,shape(g)) for i,t,g in catalog[site]}
        def emit(i,kind):
            if i not in sources:sources[i]=dict(type='Feature',properties=dict(osm=i,site=site,kind=kind),geometry=mapping(rows[i][1]))
        footprints=[footprint(rows[i][1]) for i in outline]
        footprints += [rows[i][1].buffer(.0012 if site in ('the-peak','ngong-ping') else .00020) for _,_,i,_ in anchors]
        scope=unary_union([make_valid(g) for g in footprints]);refs=[];special=[];masks=[]
        for key,label,i,model in anchors:
            shape2=local(footprint(rows[i][1]));c=shape2.centroid
            width,depth,angle=0,0,0
            if shape2.geom_type in ('Polygon','MultiPolygon'):
                a,b,d,*_=shape2.minimum_rotated_rectangle.exterior.coords
                u,v=math.dist(a,b),math.dist(b,d)
                v0,v1=(a,b) if u>=v else (b,d)
                width,depth=round(max(u,v),1),round(min(u,v),1)
                angle=round(math.atan2(v1[1]-v0[1],v1[0]-v0[0]),4)
            item=dict(id=key,name=label,point=[round(c.x),round(c.y)])
            if model:item.update(model=model,size=[width,depth,angle])
            if model and model!='sundial':
                mask=shape2.buffer(13 if model=='buddha' else 2)
                special.append(mask);masks.append(packline(mask.convex_hull.simplify(.8).exterior))
            refs.append(item);emit(i,'viewpoint')
        spaces=[];routes=[];cables=[]
        for i,(t,g) in rows.items():
            kind=kind_of(i,t)
            if not kind or g.geom_type=='Point':continue
            if kind!='cable' and not scope.intersects(g):continue
            geom=local(g)
            if kind=='cable':
                coords=packline(geom);cables.append(coords);emit(i,kind);continue
            if kind in ('walk','rail') or (kind=='track' and geom.geom_type=='LineString' and not geom.is_ring):
                if geom.geom_type!='LineString' or geom.length<9:continue
                if kind=='walk' and not scope.covers(g.interpolate(.5,normalized=True)):continue
                pts=packline(geom.simplify(1.7))
                if len(pts)>=2:routes.append([kind,pts]);emit(i,kind)
            else:
                for poly in polygons(make_valid(footprint(geom))):
                    if poly.area<20 or poly.area>220000:continue
                    poly=poly.simplify(.85);rings=[packline(r) for r in [poly.exterior,*poly.interiors]]
                    if len(rings[0])>=4:spaces.append([kind,[r for r in rings if len(r)>=4]]);emit(i,kind)
        cache=folder/(site+'.json')
        if not cache.exists():cache.write_text(json.dumps(download(SURVEY[site],'Shape_Area >= 65 AND TopHeight IS NOT NULL AND BaseHeight IS NOT NULL')),encoding='utf8')
        buildings=[]
        for f in json.loads(cache.read_bytes()):
            geo=shape(f['geometry']);centre=geo.centroid
            if not scope.covers(centre):continue
            poly=local(geo)
            if any(m.covers(poly.centroid) or m.intersection(poly).area>.5*poly.area for m in special):continue
            buildings.append(f)
        tiles,count=bake(buildings,grid,min_south=None,minimum_area=40)
        # Record exact centres used by the existing district/station renderer to avoid double walls.
        centres=[]
        for tile in tiles:
            for layer in ('skyline','detail'):
                raw=base64.b64decode(tile.get(layer,''));pos=0
                while pos<len(raw):
                    _,_,nr,np,ni=struct.unpack_from('<5h',raw,pos);pos+=10+2*nr
                    pts=list(struct.iter_unpack('<hh',raw[pos:pos+4*np]));pos+=4*np+2*ni
                    centres.append([round(sum(p[0] for p in pts)/np),round(sum(p[1] for p in pts)/np)])
        chart=shatin_paths(tiles,max_south=None)
        packet[site]=dict(name=name,stops=refs,centres=centres,masks=masks,tiles=tiles,chart=chart,
                          spaces=spaces,routes=routes,cables=cables,
                          pylons=[metres(g.coords[0]) for t,g in rows.values() if t.get("aerialway")=="pylon" and g.geom_type=="Point" and any(LineString(line).distance(local(g))<2 for line in cables)])
        print(site,count,'building parts,',len(spaces),'grounds,',len(routes),'paths,',len(cables),'cables',flush=True)
    (DIST/'sights-data.js').write_bytes(('/* Buildings © HKSAR Government, Lands Department. Visitor map features © OpenStreetMap contributors. */\nconst HarbourSightData='+json.dumps(packet,ensure_ascii=False,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=HarbourSightData;\n').encode())
    write_archive(dict(type='FeatureCollection',features=list(sources.values())),'hong-kong-visitor-landmarks.geojson','Visitor landmarks, public grounds and attraction routes.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path);parser.add_argument('cache',type=Path)
    args=parser.parse_args();build(catalogue(args.pbf),args.cache)
