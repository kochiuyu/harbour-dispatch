"""Bake public Hong Kong visitor landmarks from OSM and Lands Department buildings."""
import argparse
import base64
import json
import math
import struct
from pathlib import Path

import mapbox_earcut
import numpy as np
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
        ('deva-kings','Hall of Deva Kings','w109743694','temple')]),
    'sha-tin-racecourse': ('Sha Tin Racecourse',[114.195,22.390,114.215,22.414],['r3726256'],[
        ('grandstand-one','Grandstand I','w775258668','grandstand'),
        ('grandstand-two','Grandstand II','w775258661','grandstand'),
        ('parade-ring','Sha Tin Parade Ring','w775258669','paddock-roof'),
        ('penfold-park','Penfold Park','w163970357','')]),
    'happy-valley-racecourse': ('Happy Valley Racecourse',[114.1778,22.264,114.1895,22.280],['r8049451'],[
        ('stand','Happy Valley Stand','w494027781','grandstand'),
        ('parade-ring','Happy Valley Parade Ring','w1056788255',''),
        ('infield','Hong Kong Football Club Stadium','w184720664',''),
        ('grandstand','Happy Valley Grandstand','w1356276114','grandstand')]),
    'hku': ('The University of Hong Kong (HKU)',[114.1300,22.2786,114.1428,22.2873],['r4246029'],[
        ('main-building','HKU Main Building','r2424275','hku-main'),
        ('hung-hing-ying','Hung Hing Ying Building','w181773526','hku-dome'),
        ('sun-yat-sen-place','Sun Yat-sen Place','w182023177',''),
        ('lily-pond','Lily Pond','w544609592',''),
        ('centennial-garden','Centennial Garden','w390554531',''),
        ('fung-ping-shan','Fung Ping Shan Building','w182208644','')])
}
SURVEY={'hkust':'114.2597,22.3323,114.2699,22.3408','disneyland':'114.0373,22.3090,114.0455,22.3183',
 'ocean-park':'114.1650,22.2298,114.1783,22.2493','ngong-ping':'113.9021,22.2521,113.911,22.2574',
 'the-peak':'114.1483,22.2695,114.1519,22.2719','chi-lin':'114.2034,22.3378,114.2065,22.3423'}
SURVEY.update({'sha-tin-racecourse':'114.1972,22.3924,114.2114,22.4101',
               'happy-valley-racecourse':'114.1795,22.2665,114.1866,22.2778',
               'hku':'114.1318,22.2804,114.1410,22.2857'})
# Each turf relation has an infield hole and, at Sha Tin, two starting chutes.
TURF={'sha-tin-racecourse':'r3726255','happy-valley-racecourse':'r8049450'}
KEYS=('surface','name','name:en','building','building:part','amenity','tourism','attraction','natural','landuse','water',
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
    if t.get('sport')=='horse_racing' and t.get('leisure')=='track':
        if id in TURF.values():return 'turf'
        if id=='r3726056':return 'all-weather'
        return
    if id in ('w775262795','w1056788255'):return 'paddock'
    if id in ('w163970357','w390554531'):return 'garden'
    if t.get('access') in ('no','private') or t.get('tunnel')=='yes' or t.get('indoor')=='yes':return
    if t.get('aerialway')=='gondola':return 'cable'
    if t.get('name:en','')=='Hong Kong Disneyland Railroad' and t.get('railway') in ('miniature','narrow_gauge','rail'):return 'rail'
    if t.get('railway')=='funicular' and t.get('name:en')=='Peak Tram':return 'rail'
    if t.get('leisure')=='swimming_pool' or t.get('natural')=='water' or id=='w96936294':return 'water'
    if t.get('leisure') in ('pitch','track'):return t['leisure']
    if t.get('leisure')=='garden' or t.get('landuse') in ('grass','flowerbed'):return 'garden'
    if t.get('highway') in ('footway','path','steps','pedestrian'):
        return 'plaza' if t.get('area')=='yes' or id in ('w235913807','r21420077') else 'walk'

def course_details(rows,id):
    turf=max(polygons(local(rows[id][1])),key=lambda p:p.area)
    infield=Polygon(max(turf.interiors,key=lambda r:Polygon(r).area))
    loop=infield.buffer(7,quad_segs=4).exterior.simplify(.45)
    if loop.difference(turf.buffer(.75)).length>1:
        raise ValueError('Horse path leaves the mapped turf')
    # Positive signed area is clockwise on the east/south game grid.
    pts=packline(loop)
    if sum(x*z2-x2*z for (x,z),(x2,z2) in zip(pts,pts[1:]))<0:pts.reverse()
    return dict(loop=pts,extent=list(map(round,turf.bounds)))


def field_markings(poly,sport):
    # Use the mapped field's orientation. The lines inside are illustrative.
    box=list(poly.minimum_rotated_rectangle.exterior.coords)
    if poly.area < .92*Polygon(box).area:return []
    a,b,c=box[:3]
    if math.dist(a,b)<math.dist(b,c):a,b,c=box[1:4]
    l,w=math.dist(a,b),math.dist(b,c)
    if l<40 or w<22:return []
    cx,cz=poly.minimum_rotated_rectangle.centroid.coords[0]
    dx,dz=(b[0]-a[0])/l,(b[1]-a[1])/l
    l=l/2-1.3;w=w/2-1.3
    def path(pts):
        return [[round(cx+dx*x-dz*z,1),round(cz+dz*x+dx*z,1)] for x,z in pts]
    lines=[path([(-l,-w),(l,-w),(l,w),(-l,w),(-l,-w)]),path([(0,-w),(0,w)])]
    if sport=='soccer':
        r=min(9.15,w*.29)
        lines.append(path([(r*math.cos(i*math.pi/14),r*math.sin(i*math.pi/14)) for i in range(29)]))
        for side in [-1,1]:
            x=side*l;y=min(w*.67,20.2);d=min(l*.33,16.5)*side
            lines.append(path([(x,-y),(x-d,-y),(x-d,y),(x,y)]))
    else:
        for side in [-1,1]:
            lines.append(path([(side*l*.55,-w),(side*l*.55,w)]))
            if sport=='field_hockey':
                r=min(14.6,w*.65)
                lines.append(path([(side*(l-r*math.sin(i*math.pi/20)),r*math.cos(i*math.pi/20)) for i in range(21)]))
    return [('field-line',line) for line in lines]


def stand_sections(poly,centre,angle,track):
    from shapely.affinity import rotate, translate
    def rotate_local(g):
        return rotate(translate(g,-centre.x,-centre.y),-angle,origin=(0,0),use_radians=True)
    plan=rotate_local(poly)
    if rotate_local(track).y<0:
        angle+=math.pi
        plan=rotate_local(poly)
    lo,back,hi,front=plan.bounds
    count=max(8,math.ceil((hi-lo)/12))
    result=[]
    for i in range(count+1):
        x=lo+1+(hi-lo-2)*i/count
        section=plan.intersection(LineString([(x,back-1),(x,front+1)]))
        if not section.is_empty:
            result.append([round(x,1),round(section.bounds[1],1),round(section.bounds[3],1)])
    return round(angle,5),result


def build(catalog,folder):
    grid=json.loads((DIST/'terrain-data.json').read_bytes());packet={};sources={}
    folder.mkdir(parents=True,exist_ok=True)
    for site,(name,bounds,outline,anchors) in SITES.items():
        rows={i:(t,shape(g)) for i,t,g in catalog[site]}
        def emit(i,kind):
            if i not in sources:sources[i]=dict(type='Feature',properties=dict(osm=i,site=site,kind=kind),geometry=mapping(rows[i][1]))
        footprints=[footprint(rows[i][1]) for i in outline]
        course=course_details(rows,TURF[site]) if site in TURF else None
        if course:footprints=[Polygon(p.exterior) for g in footprints for p in polygons(g)]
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
            if model=='grandstand':
                item['size'][2],item['sections']=stand_sections(shape2,c,angle,Polygon(course['loop']).centroid)
            if model=='hku-main':
                # The four real courtyards stay open through both roof and walls.
                main=max(polygons(shape2),key=lambda p:p.area)
                item['rings']=[[[round(x-c.x,1),round(z-c.y,1)] for x,z in r.coords]
                               for r in [main.exterior,*main.interiors]]
                rings=item['rings']
                points=np.array([pt for ring in rings for pt in ring[:-1]],dtype=np.float64)
                ends=np.cumsum([len(r)-1 for r in rings],dtype=np.uint32)
                item['roof']=mapbox_earcut.triangulate_float64(points,ends).tolist()
                item['size'][2]=0
            if model and model!='sundial':
                mask=shape2.buffer(13 if model=='buddha' else 2)
                special.append(mask);masks.append(packline(mask.convex_hull.simplify(.8).exterior))
            refs.append(item);emit(i,'viewpoint')
        if course:
            stand=Point(refs[0]['point'])
            line=LineString(course['loop'])
            home=line.interpolate(line.project(stand))
            refs.append(dict(id='home-straight',name='Turf home straight',point=[round(home.x),round(home.y)]))
            if site=='sha-tin-racecourse':
                dirt=max(polygons(local(rows['r3726056'][1])),key=lambda p:p.area)
                rail=Polygon(max(dirt.interiors,key=lambda r:r.length)).buffer(6).exterior
                point=rail.interpolate(rail.project(stand))
                refs.append(dict(id='all-weather',name='All-weather track',point=[round(point.x),round(point.y)]))
            # Start the first group on the grandstand side of the lap.
            lap=course['loop'][:-1]
            start=min(range(len(lap)),key=lambda i:home.distance(Point(lap[i])))
            course['loop']=lap[start:]+lap[:start+1]
        spaces=[];routes=[];cables=[]
        for i,(t,g) in rows.items():
            kind=kind_of(i,t)
            if not kind or g.geom_type=='Point':continue
            if kind!='cable' and not scope.intersects(g):continue
            geom=local(g)
            if course and kind=='track' and t.get('area')=='no':
                if geom.geom_type=='LineString':
                    routes.append(['running-path',packline(geom.simplify(.8))]);emit(i,'running-path')
                continue
            if site=='happy-valley-racecourse' and kind=='pitch' and i!='w184720674':
                sport=t.get('sport','').split(';')[0]
                if sport=='multi' and 'hockey' in t.get('name:en','').lower():sport='field_hockey'
                if sport in ('soccer','field_hockey','rugby'):
                    for field in polygons(footprint(geom)):
                        routes.extend(field_markings(field,sport))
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
                    _,_,nr,npoints,ni=struct.unpack_from('<5h',raw,pos);pos+=10+2*nr
                    pts=list(struct.iter_unpack('<hh',raw[pos:pos+4*npoints]));pos+=4*npoints+2*ni
                    centres.append([round(sum(p[0] for p in pts)/npoints),round(sum(p[1] for p in pts)/npoints)])
        chart=shatin_paths(tiles,max_south=None)
        packet[site]=dict(name=name,stops=refs,centres=centres,masks=masks,tiles=tiles,chart=chart,
                          spaces=spaces,routes=routes,cables=cables,
                          pylons=[metres(g.coords[0]) for t,g in rows.values() if t.get("aerialway")=="pylon" and g.geom_type=="Point" and any(LineString(line).distance(local(g))<2 for line in cables)])
        if course:packet[site]['course']=course
        print(site,count,'building parts,',len(spaces),'grounds,',len(routes),'paths,',len(cables),'cables',flush=True)
    (DIST/'sights-data.js').write_bytes(('/* Buildings © HKSAR Government, Lands Department. Visitor map features © OpenStreetMap contributors. */\nconst HarbourSightData='+json.dumps(packet,ensure_ascii=False,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=HarbourSightData;\n').encode())
    write_archive(dict(type='FeatureCollection',features=list(sources.values())),'hong-kong-visitor-landmarks.geojson','Visitor landmarks, public grounds and attraction routes.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path);parser.add_argument('cache',type=Path)
    args=parser.parse_args();build(catalogue(args.pbf),args.cache)
