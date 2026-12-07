"""Bake neighbourhood parks and waterfronts in the Explorer's local metre grid."""
import argparse
import json
from pathlib import Path

from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import polygonize, unary_union

from bake_cw_promenade import unproject
from bake_island_spaces import write_archive
from bake_outdoors import DIST, line, metres
from bake_statue_square import local_rows
from bake_urban_parks import canopy_polygons, parts, tree_shape

SITES = {
    "chater-garden": [148784038], "cheung-kong-park": [295407287],
    "zoological-botanical-gardens": [580283477, 580283482],
    "blake-gardens": [148228827], "caine-road-garden": [99117531],
    "hollywood-road-park": [148228845], "king-george-v-memorial-park": [26201750],
    "cadogan-street-promenade": [1193058435], "sun-yat-sen-memorial-park": [26305680],
    "fung-mat-road-promenade": [821891844], "west-kowloon-art-park": [567801791],
}
TEMPORARY = "wan-chai-temporary-promenade"
# Outer ways of OSM relation 12910298. Only the previously undetailed walk round
# the head of the HKCEC peninsula is added here. The adjoining park meshes remain separate.
PROMENADE = [998141666, 304385588, 738108659, 960155300, 744299950, 960155299, 1019384440, 1118341912]
WINDOWS = [(114.116,22.271,114.184,22.2935), (114.148,22.2935,114.167,22.3085)]

def polygon_kind(site, r):
    t = r["t"]
    if r["id"] == 178594306: return "memorial-lawn"
    if r["id"] == 902702415: return "volleyball"  # LCSD's refurbished six-court layout
    if t.get("leisure") == "pitch": return {"soccer":"soccer", "volleyball":"volleyball","basketball":"basketball"}.get(t.get("sport"))
    if t.get("leisure") in ("playground","fitness_station"): return t["leisure"]
    if t.get("natural") == "water": return "garden-water"
    if t.get("natural") == "wood": return "garden-wood"
    if t.get("natural") in ("grassland","shrubbery") or t.get("landuse") in ("grass","flowerbed"): return "garden-lawn"
    if t.get("man_made") == "bridge" and site == "west-kowloon-art-park": return "garden-bridge"
    if t.get("amenity") == "shelter": return "garden-shelter"
    if t.get("tourism") == "attraction" or "barrier" in t or "zoo" in t or t.get("attraction"):
        if t.get("attraction") in ("aviary","animal") or t.get("barrier") == "enclosure" or t.get("zoo") in ("aviary","enclosure"):
            return "aviary-yard" if "aviary" in t.values() else "animal-yard"
    if r["id"] in (580283474,580283486,580283490,580283495): return "aviary-yard"
    if r["id"] in (580279355,580279356,580279358,580279359,580283496): return "animal-yard"
    if t.get("area")=="yes" and t.get("highway") in ("pedestrian","footway"): return "garden-plaza"

def ground_walk(t):
    return (t.get("highway") in ("path","footway","pedestrian","steps")
            and t.get("layer","0").lstrip("+") in ("0","1") and t.get("area") != "yes"
            and t.get("access") not in ("private","no") and t.get("indoor") != "yes"
            and t.get("tunnel") != "yes" and t.get("location") != "underground")

def bake(rows, inventory, raster):
    ways = {r["id"]:r for r in rows if not r["n"]}
    geoms = [Point(r["c"][0]) if r["n"] else LineString(r["c"]) for r in rows]
    index = STRtree(geoms)
    base = {site:unary_union([Polygon(ways[i]["c"]).buffer(0) for i in ids]) for site,ids in SITES.items()}
    full = unary_union(list(polygonize([LineString(ways[i]["c"]) for i in PROMENADE])))
    a,b = unproject(-3377,16761),unproject(-3094,16627)
    base[TEMPORARY] = full.intersection(box(*a,*b)).difference(Polygon(ways[998741825]["c"])).difference(Polygon(ways[744299949]["c"]))
    sites, features = {}, []
    for key, boundary in base.items():
        packet = sites[key] = dict(areas=[],lines=[],points=[],trees=[])
        exclusions=[]
        def record(kind,geom,oid,element):
            features.append(dict(type="Feature",properties=dict(site=key,kind=kind,source_id=oid,source_type=element),geometry=mapping(geom)))
        def area(kind,shape,oid,element="way"):
            for poly in parts(shape,"Polygon"):
                rings=[line(r.coords) for r in (poly.exterior,*poly.interiors)]
                if len(set(map(tuple,rings[0]))) < 3: continue
                packet["areas"].append([kind,rings])
                record(kind,poly,oid,element)
                if kind not in ("garden-ground","garden-wood","garden-lawn","garden-paving"):
                    exclusions.append(poly)
        def path(kind,shape,oid,element="way"):
            for ls in parts(shape,"LineString"):
                coords=line(ls.coords)
                if len(coords)>1:
                    packet["lines"].append([kind,coords])
                    record(kind,ls,oid,element)
        def point(kind,coord,oid,element):
            coord=Point(coord)
            packet["points"].append([kind,metres(coord.coords[0])])
            record(kind,coord,oid,element)
        ground = "garden-paving" if key in (TEMPORARY,"cadogan-street-promenade","chater-garden","blake-gardens","fung-mat-road-promenade","west-kowloon-art-park") else "garden-ground"
        for i in SITES.get(key,[]):
            area(ground,Polygon(ways[i]["c"]).buffer(0),i)
        if key == TEMPORARY: area(ground,boundary,12910298,"relation")
        for j in sorted(index.query(boundary)):
            r,t,g = rows[j],rows[j]["t"],geoms[j]
            oid=r["id"]
            if oid in SITES.get(key,[]): continue
            if r["n"]:
                if not boundary.covers(g): continue
                if t.get("natural")=="tree": packet["trees"].append([*metres(g.coords[0]),"broadleaf"])
                kind={1036265063:"sun-statue",11364006069:"fountain-jet"}.get(oid)
                if t.get("amenity") in ("shelter","bench"): kind=t["amenity"]
                if kind: point(kind,g,oid,"node")
            elif g.is_ring and (kind:=polygon_kind(key,r)):
                area(kind,Polygon(r["c"]).buffer(0).intersection(boundary),oid)
            elif ground_walk(t):
                path("square-steps" if t["highway"]=="steps" else "garden-path",g.intersection(boundary),oid)
            elif t.get("barrier")=="retaining_wall":
                path("terrace-wall",g.intersection(boundary),oid)
        if key == "chater-garden":
            # Ornamental planting islands fitted to the orthophoto around the
            # mapped pond and paths. Preserve the open paved assembly space.
            beds = [
                [(-4468,17090),(-4440,17097),(-4435,17110),(-4438,17117),(-4450,17115),(-4462,17102)],
                [(-4476,17123),(-4465,17124),(-4454,17120),(-4447,17122),(-4453,17133),(-4470,17134)],
                [(-4449,17139),(-4438,17125),(-4417,17129),(-4405,17123),(-4411,17154),(-4424,17156)],
                [(-4444,17157),(-4429,17160),(-4418,17169),(-4420,17182),(-4453,17171)],
                [(-4499,17136),(-4488,17140),(-4476,17155),(-4483,17163),(-4502,17156)],
            ]
            pond=Polygon(ways[101959264]["c"])
            for n,coords in enumerate(beds):
                planted=Polygon([unproject(x,z) for x,z in coords]).intersection(boundary).difference(pond)
                area("garden-lawn",planted,"chater-planting-"+str(n),"interpretation")
        # The roof of the podium is the walking level of Cheung Kong Park.
        if key=="cheung-kong-park":
            packet["roof"]={"height":11.4,"vertices":[[-4580,17243],[-4590,17252],[-4595,17247],[-4597,17250],[-4596,17251],[-4613,17274],[-4605,17281],[-4601,17279],[-4568,17312],[-4543,17284],[-4568,17261],[-4566,17258]]}
            stream=[(-4580,17271),(-4577,17274),(-4579,17278),(-4574,17281),(-4571,17281),(-4568,17286),(-4564,17288),(-4560,17291)]
            water=LineString(stream).buffer(1.8,quad_segs=3).union(Point(stream[-1]).buffer(3.2,quad_segs=6))
            area("garden-water",Polygon([unproject(x,z) for x,z in water.exterior.coords]),"cascade","illustrative")
        if key=="cadogan-street-promenade":
            path("harbour-rail",LineString(ways[1193058435]["c"][:3]),1193058435)
        if key==TEMPORARY:
            # This outer edge follows the actual seawall, outside the Expo flag plaza.
            edge=LineString(ways[744299950]["c"])
            path("harbour-rail",edge.intersection(boundary.buffer(.000002)),744299950)
        if key=="sun-yat-sen-memorial-park": path("lawn-circuit",LineString(ways[178594306]["c"]),178594306)
        for f in inventory:
            pt=Point(f["geometry"]["coordinates"])
            if boundary.covers(pt):
                packet["trees"].append([*metres(pt.coords[0]),tree_shape(f["properties"].get("Scientific_Name"))])
        # Fill gaps in individually mapped crowns using only mapped woods and
        # WorldCover tree pixels. Exclude ponds, paved paths, roofs and courts.
        if len(packet["trees"])<100 and key not in (TEMPORARY,"cadogan-street-promenade","fung-mat-road-promenade"):
            woods=canopy_polygons(raster,boundary)
            for j in index.query(boundary):
                if not rows[j]["n"] and geoms[j].is_ring and rows[j]["t"].get("building") and rows[j]["t"].get("location")!="underground":
                    exclusions.append(Polygon(rows[j]["c"]).buffer(0))
            mask=unary_union(list(woods)).intersection(boundary).difference(unary_union(exclusions))
            shapes=[Polygon(line(p.exterior.coords),[line(r.coords) for r in p.interiors if len(line(r.coords))>=4]).buffer(0) for p in parts(mask,"Polygon") if len(line(p.exterior.coords))>=4]
            cover=unary_union(shapes)
            paths=unary_union([LineString(p).buffer(1.8) for k,p in packet["lines"]])
            cover=cover.difference(paths)
            taken=[Point(x,z) for x,z,_ in packet["trees"]]
            if not cover.is_empty:
                l,t,r,b=map(int,cover.bounds)
                for z in range(t,b,10):
                    for x in range(l+((z-t)//10%2)*5,r,11):
                        pt=Point(x,z)
                        if cover.covers(pt.buffer(1)) and all(pt.distance(q)>4 for q in taken):
                            packet["trees"].append([x,z,"broadleaf"])
        packet["trees"]=[list(p) for p in dict.fromkeys(map(tuple,packet["trees"]))]
        west,south,east,north=boundary.bounds
        packet["bounds"]=[*metres((west,north)),*metres((east,south))]
    dest=DIST/"recreation-data.js"
    prefix="const HarbourRecreationData="
    current=json.loads(dest.read_text(encoding="utf8").splitlines()[0][len(prefix):-1])
    current.update(sites)
    dest.write_bytes((prefix+json.dumps(current,separators=(",",":"))+";\nif(typeof module!=='undefined')module.exports=HarbourRecreationData;\n").encode())
    write_archive(dict(type="FeatureCollection",features=features),"neighbourhood-gardens.geojson",
                  "Garden grounds, mapped paths and facilities. The Cheung Kong cascade is interpreted from site photographs.")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    parser.add_argument("trees",type=Path,help="LCSD tree inventory, WGS84 GeoJSON")
    parser.add_argument("worldcover",type=Path)
    args=parser.parse_args()
    bake(local_rows(args.pbf,WINDOWS),json.loads(args.trees.read_text())["features"],args.worldcover)
