"""Bake the eighteen Kowloon grounds, public paths and facilities in the shared metre grid."""
import argparse
import json
import math
from pathlib import Path

import rasterio
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, mapping
from shapely.ops import transform, unary_union

from bake_cw_promenade import unproject
from bake_harbour_gardens import ground_walk
from bake_island_spaces import write_archive
from bake_outdoors import DIST, line, metres
from bake_statue_square import local_rows
from bake_urban_parks import canopy_polygons, parts

WINDOW = [(114.148, 22.290, 114.207, 22.335)]
BASES = {
    "signal-hill-garden": 33613643, "urban-council-centenary-garden-west": 37664204,
    "mody-road-garden": 184864266, "salisbury-road-garden": 236062122,
    "hong-tat-path-garden": 184428265, "club-de-recreio": 670952391,
    "hutchison-park": 105307514, "tai-wan-shan-park-childrens-playground": 151396648,
    "ho-man-tin-east-service-reservoir-playground": 102255434, "ko-shan-road-park": 85320851,
    "ho-man-tin-park": 197739476, "chung-yee-street-garden": 451593866,
    "kings-park-recreation-ground": 446811355, "yau-ma-tei-service-reservoir-rest-garden": 100768140,
    "observatory-meteorological-station": 114757907, "yaumatei-tin-hau-temple": 198547890,
    "cherry-street-park": 26379420, "sheung-shing-street-park": 197738445,
}

# Garden details traced in the shared grid from Lands Department public basemap and aerial imagery.
def details(key, area, path, point):
    def planted(centres, radius):
        shape=unary_union([Point(p).buffer(radius,quad_segs=7) for p in centres])
        area("garden-lawn",shape,"LandsD garden plan")
    if key == "mody-road-garden":
        for pts,r in [([(-2660,15119),(-2657,15116)],5),([(-2635,15095),(-2631,15091)],6),
                      ([(-2624,15125),(-2618,15121),(-2608,15116)],5.3),([(-2644,15142)],5.4)]:
            planted(pts,r)
    if key == "salisbury-road-garden":
        path("garden-path",LineString([(-2790,15245),(-2791,15249),(-2790,15253),(-2786,15256),(-2782,15260),(-2781,15265),(-2784,15269)]),"LandsD curved walk")
        path("garden-path",LineString([(-2781,15274),(-2777,15268),(-2772,15266),(-2769,15265)]),"LandsD curved walk")
    if key=="hutchison-park":
        # The three arms of the ornamental pond wind around islands and under the bridges.
        pool=Polygon([(-1399,14087),(-1388,14085),(-1374,14091),(-1367,14098),(-1365,14108),
                      (-1368,14115),(-1366,14130),(-1366,14139),(-1365,14152),(-1372,14158),
                      (-1376,14168),(-1375,14180),(-1377,14187),(-1371,14191),(-1368,14194),
                      (-1381,14195),(-1387,14190),(-1385,14182),(-1382,14177),(-1381,14163),
                      (-1377,14152),(-1375,14146),(-1387,14142),(-1394,14141),(-1393,14131),
                      (-1387,14124),(-1382,14117),(-1386,14116),(-1394,14118),(-1399,14129),
                      (-1404,14141),(-1409,14140),(-1410,14134),(-1407,14121),(-1404,14110),(-1402,14101)])
        area("garden-water",pool,"LandsD pond")
        for points in [[(-1415,14101),(-1416,14109),(-1421,14114),(-1425,14122),(-1424,14134),(-1429,14143),(-1434,14141),(-1434,14132),(-1432,14125),(-1432,14115),(-1426,14110),(-1423,14104)],
                       [(-1435,14115),(-1428,14119),(-1429,14126),(-1436,14129),(-1441,14124),(-1441,14119)]]:
            area("garden-water",Polygon(points),"LandsD west pools")
        for a,b in [((-1435,14129),(-1429,14122)),((-1398,14115),(-1390,14119)),((-1393,14142),(-1391,14135))]:
            path("garden-footbridge",LineString([a,b]),"LandsD bridges")
    if key=="tai-wan-shan-park-childrens-playground":
        pad=Polygon([(-1178,14311),(-1162,14315),(-1168,14342),(-1181,14338),(-1180,14332),(-1176,14327)])
        area("playground",pad,"waterfront play area, illustrative edge")
        point("climber",(-1172,14323),"waterfront play space");point("swing",(-1174,14332),"waterfront play space")
    if key=="sheung-shing-street-park":
        path("garden-path",LineString([(-2562,12807),(-2558,12813),(-2564,12829),(-2568,12846),(-2567,12858),(-2573,12879),(-2576,12900),(-2580,12919),(-2588,12942),(-2590,12961),(-2594,12976),(-2590,12990),(-2577,13000),(-2579,13007),(-2589,13013),(-2582,13030),(-2576,13042),(-2580,13049)]),"LandsD park walk")
        area("playground",Point(-2564,12860).buffer(7,quad_segs=8),"northern play terrace")
        point("climber",(-2564,12860),"play terrace")
    if key=="observatory-meteorological-station":
        area("garden-lawn",Polygon([(-3280,13648),(-3261,13634),(-3243,13656),(-3260,13674),(-3273,13663)]),"LandsD instrument lawn")
        path("garden-path",LineString([(-3327,13647),(-3316,13658),(-3308,13654),(-3298,13648),(-3287,13644)]),"LandsD station approach")
        path("garden-path",LineString([(-3308,13654),(-3290,13673),(-3278,13669),(-3265,13682)]),"LandsD station walk")
    if key=="chung-yee-street-garden":
        for x,z in [(-2439,13783),(-2397,13782)]: planted([(x,z)],4)
        point("exercise",(-2447,13759),"fitness terrace")
    if key=="yau-ma-tei-service-reservoir-rest-garden":
        point("exercise",(-3260,13606),"rest garden fitness area")

def kind_of(t, site):
    leisure,sport=t.get("leisure"),t.get("sport","").split(";")[0]
    if leisure=="pitch":
        if sport=="soccer" and site in ("ho-man-tin-east-service-reservoir-playground","cherry-street-park"): return "turf-soccer"
        return {"soccer":"soccer","tennis":"tennis","basketball":"basketball","bowls":"bowls","volleyball":"volleyball"}.get(sport)
    if t.get("landuse")=="recreation_ground" and sport=="bowls": return "bowls"
    if leisure in ("playground","fitness_station"): return leisure
    if t.get("natural")=="water": return "garden-water"
    if t.get("amenity")=="shelter": return "garden-shelter"
    if t.get("natural")=="wood": return "garden-wood"
    if t.get("landuse") in ("grass","flowerbed") or t.get("natural") in ("grassland","shrubbery"): return "garden-lawn"
    if t.get("highway") in ("pedestrian","footway") and t.get("area")=="yes": return "garden-plaza"

def bake(rows, cover_file, dtm):
    by_id={r["id"]:r for r in rows if not r["n"]}
    geoms=[Point(r["c"][0]) if r["n"] else LineString(r["c"]) for r in rows]
    index=STRtree(geoms)
    packets,features={},[]
    def project(g):
        if g.geom_type=="Point": return Point(metres(g.coords[0]))
        if g.geom_type=="Polygon":
            ring=line(g.exterior.coords)
            if len(set(map(tuple,ring)))<3: return Polygon()
            return Polygon(ring,[line(r.coords) for r in g.interiors if len(set(map(tuple,line(r.coords))))>=3]).buffer(0)
        return LineString(line(g.coords)) if len(line(g.coords))>1 else Point(metres(g.coords[0]))
    for key,oid in BASES.items():
        coords=by_id[oid]["c"]
        if key=="urban-council-centenary-garden-west":
            # End the western footprint at the two sides of the connecting pedestrian corridor.
            coords=coords[:9]+coords[35:]
        boundary=Polygon(coords).buffer(0)
        ground=project(boundary)
        ground_source=f"OSM way {oid}"
        if key=="yaumatei-tin-hau-temple":
            # Yung Shue Tau faces the five halls. Keep both mapped outlines and their tagged trees.
            square=Polygon(by_id[198547887]["c"]).buffer(0)
            boundary=boundary.union(square)
            ground=ground.union(project(square))
            ground_source+=" and way 198547887"
        packet=packets[key]={"areas":[],"lines":[],"points":[],"trees":[],"bounds":[round(v) for v in ground.bounds]}
        excluded=[]; crowns=[]
        def record(kind,g,src):
            features.append({"type":"Feature","properties":{"site":key,"kind":kind,"source":src},
                             "geometry":mapping(transform(lambda x,y:unproject(x,y),g))})
        def area(kind,g,src):
            for p in parts(g.intersection(ground),"Polygon"):
                p=p.simplify(.35,preserve_topology=True)
                rings=[[[round(x,1),round(z,1)] for x,z in r.coords] for r in (p.exterior,*p.interiors)]
                if p.area<1: continue
                packet["areas"].append([kind,rings]);record(kind,p,src)
                if kind not in ("garden-ground","garden-paving","garden-lawn","garden-wood"):excluded.append(p)
        def path(kind,g,src):
            for p in parts(g.intersection(ground),"LineString"):
                if p.length<1: continue
                packet["lines"].append([kind,[[round(x,1),round(z,1)] for x,z in p.coords]])
                excluded.append(p.buffer(1.5));record(kind,p,src)
        def point(kind,xy,src):
            if ground.covers(Point(xy)):
                packet["points"].append([kind,list(xy)]);record(kind,Point(xy),src)
        paved=key in ("urban-council-centenary-garden-west","mody-road-garden","hong-tat-path-garden","yaumatei-tin-hau-temple")
        area("garden-paving" if paved else "garden-ground",ground,ground_source)
        for j in sorted(index.query(boundary)):
            row,g=rows[j],geoms[j];t=row["t"];ref=f"OSM {'node' if row['n'] else 'way'} {row['id']}"
            if (not row["n"] and row["id"]==oid) or not boundary.intersects(g):continue
            if row["n"]:
                if not boundary.covers(g):continue
                xy=metres(g.coords[0])
                if t.get("natural")=="tree":crowns.append(xy)
                if t.get("amenity") in ("shelter","bench","fountain"):point(t["amenity"],xy,ref)
                if t.get("leisure") in ("playground","fitness_station"):point("climber" if t["leisure"]=="playground" else "exercise",xy,ref)
            elif g.is_ring:
                shape=Polygon(row["c"]).buffer(0)
                if shape.geom_type!="Polygon" or shape.area<1e-12:continue
                if kind:=kind_of(t,key):
                    s=project(shape)
                    if row["id"]==184763035: continue  # This is the roof of the separate sports centre.
                    if row["id"]==749323103: kind="garden-lawn"  # Large multi-use grass field.
                    if row["id"]==605420857: kind="garden-plaza"  # Unmarked surfaced strip beside the southern court.
                    if row["id"]==749323101: kind="grass-tennis"
                    if row["id"] in (160323998,160324005):
                        a,b,c,d=list(s.exterior.coords)[:4]
                        def mix(p,q,t):return tuple(x+(y-x)*t for x,y in zip(p,q))
                        # Each mapped enclosure contains three courts across its long dimension.
                        if math.dist(a,b)<math.dist(b,c): a,b,c,d=b,c,d,a
                        for n in range(3):
                            stripe=Polygon([mix(a,b,n/3),mix(a,b,(n+1)/3),mix(d,c,(n+1)/3),mix(d,c,n/3)])
                            area("tennis",stripe,ref)
                        continue
                    area(kind,s,ref)
                    if kind in ("playground","fitness_station") and s.area>14:
                        p=s.representative_point();point("climber" if kind=="playground" else "exercise",(round(p.x),round(p.y)),ref)
                if t.get("building") and t.get("location")!="underground":excluded.append(project(shape))
            if not row["n"] and ground_walk(t):
                path("square-steps" if t["highway"]=="steps" else "garden-path",project(g),ref)
        details(key,area,path,point)
        if key in ("observatory-meteorological-station","yaumatei-tin-hau-temple"):excluded.append(ground)
        for s in canopy_polygons(cover_file,boundary):
            if s.geom_type!="Polygon" or len(line(s.exterior.coords))<4:continue
            patch=project(s).difference(unary_union(excluded))
            if patch.is_empty:continue
            l,t,r,b=patch.bounds
            for z in range(math.ceil(t/9)*9,math.ceil(b),9):
                for x in range(math.ceil(l/10)*10-5,math.ceil(r),10):
                    xy=[x+(z//9%2)*5,z]
                    if patch.covers(Point(xy).buffer(1.6)) and all(math.dist(xy,p)>5 for p in crowns):crowns.append(xy)
        # Additional crowns in small urban gardens are estimated from the government orthophoto.
        extra={
            "observatory-meteorological-station":[(-3334,13645),(-3322,13632),(-3311,13635),(-3299,13642),(-3306,13667),(-3297,13677),(-3281,13686),(-3269,13684)],
            "mody-road-garden":[(-2658,15118),(-2661,15121),(-2633,15093),(-2636,15098),(-2626,15125),(-2621,15122),(-2616,15118),(-2610,15113),(-2644,15141),(-2645,15135)],
            "salisbury-road-garden":[(-2788,15252),(-2775,15268),(-2784,15259)],
            "tai-wan-shan-park-childrens-playground":[(-1182,14317),(-1189,14314),(-1185,14336),(-1170,14342),(-1171,14338),(-1166,14331),(-1157,14316)],
            "hong-tat-path-garden":[(-2611,14868),(-2618,14855),(-2594,14863)],
            "ho-man-tin-park":[(-2477,13600),(-2452,13597),(-2431,13600),(-2419,13634),(-2420,13653),(-2474,13689)]
        }
        for pt in extra.get(key,[]):
            if ground.covers(Point(pt)) and all(math.dist(pt,p)>3 for p in crowns):crowns.append(pt)
        packet["trees"]=[[*p,"broadleaf"] for p in crowns]
    # Correct the coarse relief grid near these grounds from the existing 5 m DTM.
    ter=json.loads((DIST/"terrain-data.json").read_text())
    x0,z0,step=[ter[k]/.022 for k in ("x0","z0","step")]
    origin=Transformer.from_crs(4326,2326,always_xy=True).transform(114.2045,22.4352)
    cells=set()
    for site in packets.values():
        l,t,r,b=site["bounds"]
        cells.update((i,j) for i in range(math.floor((l-x0)/step),math.floor((r-x0)/step)+2)
                     for j in range(math.floor((t-z0)/step),math.floor((b-z0)/step)+2))
    with rasterio.open(dtm) as survey:
        order=sorted(cells)
        xy=[(origin[0]+x0+i*step,origin[1]-z0-j*step) for i,j in order]
        grades=[[i,j,round(float(h[0])*10)] for (i,j),h in zip(order,survey.sample(xy)) if 0<=h[0]<200]
    payload=json.dumps({"sites":packets,"grade":grades},separators=(",",":"))
    (DIST/"kowloon-garden-data.js").write_text("const HarbourKowloonGardenData="+payload+";\nif(typeof module!=='undefined')module.exports=HarbourKowloonGardenData;\n",encoding="utf8",newline="\n")
    write_archive({"type":"FeatureCollection","features":features},"kowloon-neighbourhoods.geojson",
                  "Mapped grounds, public paths and facilities. Supplementary planting beds, pools, bridges and playground features interpreted from Lands Department basemap and imagery.")
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path);parser.add_argument("cover",type=Path);parser.add_argument("dtm",type=Path)
    args=parser.parse_args();bake(local_rows(args.pbf,WINDOW),args.cover,args.dtm)
