"""Bake harbourfront walks, the Central event grounds and The Peninsula from OpenStreetMap."""
import argparse
import json
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point, Polygon, mapping
from shapely.ops import unary_union

from bake_outdoors import DIST, line, metres
from bake_island_spaces import write_archive
from bake_urban_parks import parts

TST = "tsim-sha-tsui-waterfront"
PRECINCT = "east-coast-park-precinct"
BOARD = "east-coast-boardwalk"
QUARRY = "quarry-bay-promenade"
KWUN = "kwun-tong-promenade"
SHEUNG = "sheung-wan-promenade"
NORTH_POINT = "north-point-boardwalk-link"
OUTLINES = {TST: [605420842, 37664698], PRECINCT: [546844182],
            QUARRY: [281580241], KWUN: [205719186, 1466071935],
            SHEUNG: [84759521], NORTH_POINT: [715705487], "quarry-bay-fireboat": [102225744],
            "central-harbourfront-event-space": [304385597], "peninsula-hong-kong": [709674355]}
HOTEL_PARTS = {120833435:"heritage",152073879:"tower",709674357:"porch",709674388:"westPad",
               709674389:"eastPad",710488206:"fountain"}
# Boardwalk sections land on the existing North Point promenade. The Watson
# Road approach is a separate shore path, not a continuation of the viaduct.
APPROACH = 1354243158
AVENUE = 667356811
ARCHIVE = "six-harbourfront-walks.geojson"
REGIONS = [(114.143,22.286,114.153,22.293), (114.159,22.280,114.168,22.291), (114.165,22.29,114.181,22.301),
           (114.183,22.286,114.222,22.301), (114.207,22.302,114.226,22.320)]


def read_features(pbf):
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.NODE)).with_filter(
        osmium.filter.KeyFilter("leisure","highway","landuse","natural","landcover","amenity","tourism","historic","barrier","building","building:part","aeroway"))
    for obj in reader:
        node = obj.is_node()
        if not node and len(obj.nodes) < 2:
            continue
        loc = obj.location if node else obj.nodes[0].location
        if any(w < loc.lon < e and s < loc.lat < n for w,s,e,n in REGIONS):
            yield obj.id, dict(obj.tags), [(loc.lon,loc.lat)] if node else [(p.lon,p.lat) for p in obj.nodes]


def surface(t):
    if t.get("leisure") == "dog_park":
        return "pet-corner"
    if t.get("amenity") == "fountain":
        return "fountain-bed"
    if t.get("natural") == "water":
        return "water"
    if t.get("leisure") in ("playground","fitness_station"):
        return t["leisure"]
    if t.get("natural") in ("wood","scrub") or t.get("landuse") == "forest":
        return "pier-grove"
    if "grass" in [t.get(k) for k in ("surface","landcover","landuse")]:
        return "waterfront-lawn"
    if t.get("highway") in ("pedestrian","footway") and t.get("area") == "yes":
        return "shore-walk"
    return None


def bake(pbf):
    rows = list(read_features(pbf))
    outline_ids = {i for ids in OUTLINES.values() for i in ids}
    outlines = {i:Polygon(c).buffer(0) for i,_,c in rows if len(c)>3 and i in outline_ids}
    groups = {}
    archive = []
    def save(site, oid, kind, geom, node=False):
        group = groups[site]
        if geom.geom_type == "Polygon":
            rings = [line(r.coords) for r in (geom.exterior,*geom.interiors)]
            if len(set(map(tuple,rings[0]))) < 3:
                return
            group["areas"].append([kind,[r for r in rings if len(set(map(tuple,r)))>=3]])
        elif geom.geom_type == "LineString":
            path = line(geom.coords)
            if len(path)<2:
                return
            group["lines"].append([kind,path])
        elif kind == "tree":
            group["trees"].append([*metres(geom.coords[0]),"broadleaf"])
        else:
            group["points"].append([kind,metres(geom.coords[0])])
        archive.append(dict(type="Feature",properties=dict(site=site,kind=kind,osm_id=oid,
                            osm_type="node" if node else "way"),geometry=mapping(geom)))
    for site in [*OUTLINES, BOARD]:
        groups[site] = dict(areas=[],lines=[],points=[],trees=[],harbourWalk=True)
    groups[BOARD]["deckHeight"] = 3.5
    scopes = {}
    for site,ids in OUTLINES.items():
        polys = [outlines[i] for i in ids]
        scope = unary_union(polys)
        scopes[site] = scope,scope.bounds
        for i in ids:
            kind = "event-paving" if i==304385597 else "forecourt" if i==709674355 else "pier-paving"
            save(site,i,kind,outlines[i])
    for oid,t,c in rows:
        if oid in HOTEL_PARTS and len(c)>3:
            kind = HOTEL_PARTS[oid]
            hotel = groups["peninsula-hong-kong"]
            hotel.setdefault("building",{})[kind] = line(c)
            archive.append(dict(type="Feature",properties=dict(site="peninsula-hong-kong",kind=kind,osm_id=oid,
                                osm_type="way"),geometry=mapping(Polygon(c))))
        if len(c)==1 and t.get("barrier")=="gate" and outlines[304385597].boundary.distance(Point(c[0]))<.00003:
            save("central-harbourfront-event-space",oid,"event-gate",Point(c[0]),True)
        if oid==102225754 and t.get("historic")=="ship":
            save("quarry-bay-fireboat",oid,"museum-fireboat",Polygon(c))
            continue
        if oid in (296716968,296716970) and t.get("highway")=="pedestrian":
            save(QUARRY,oid,"timber-walk",LineString(c))
            continue
        if len(c)>1 and t.get("name:en")=="East Coast Boardwalk" and t.get("highway") in ("footway","path"):
            kind = "opening-span" if t.get("bridge")=="movable" else (
                "walking-lane" if t.get("bicycle")=="no" else "boardwalk-deck")
            save(BOARD,oid,kind,LineString(c))
            continue
        if oid in (AVENUE,APPROACH) and len(c)>1:
            save(TST if oid==AVENUE else PRECINCT,oid,"promenade-route",LineString(c))
            continue
        node = len(c)==1
        closed = len(c)>3 and c[0]==c[-1]
        kind = None
        if node:
            if t.get("natural")=="tree":
                kind = "tree"
            elif t.get("amenity") in ("bench","shelter"):
                kind = "bench" if t["amenity"]=="bench" else "shade-canopy"
        elif closed and oid not in outlines:
            kind = surface(t)
        elif t.get("highway") in ("footway","path","pedestrian","steps") and t.get("access") not in ("private","no") and t.get("tunnel")!="yes":
            kind = "steps" if t.get("highway")=="steps" else "waterside-path"
        if not kind:
            continue
        geom = Point(c[0]) if node else Polygon(c).buffer(0) if closed else LineString(c)
        expected = "Point" if node else "Polygon" if closed else "LineString"
        if geom.is_empty:
            continue
        x,y,X,Y = geom.bounds
        for site,(region,(w,s,e,n)) in scopes.items():
            if X<w or Y<s or x>e or y>n:
                continue
            for piece in parts(geom.intersection(region),expected):
                save(site,oid,kind,piece,node)
    if set(groups["peninsula-hong-kong"].get("building",{}))!=set(HOTEL_PARTS.values()):
        raise ValueError("Missing Peninsula hotel exterior or helipad footprint")
    # The northern boundary of the Hoi Yu Street site is the long, straight quay.
    # Select from the mapped vertices rather than spanning the inland access bays.
    ring = next(c for i,_,c in rows if i==281580241 and len(c)>3)
    quay = LineString([ring[i] for i in (26,27,28,29)])
    save(QUARRY,281580241,"quay-rail",quay)
    for oid,t,c in rows:
        if oid==1117392693 and t.get("natural")=="coastline":
            for seg in parts(LineString(c).intersection(outlines[84759521]),"LineString"):
                save(SHEUNG,oid,"quay-rail",seg)
    # Use illustrative crowns only inside mapped Kwun Tong groves, leaving room
    # for the real paths, fountain beds and play equipment between the trees.
    park = groups[KWUN]
    groves = unary_union([Polygon(rings[0]).buffer(0) for kind,rings in park["areas"] if kind=="pier-grove"])
    paths = unary_union([LineString(path).buffer(3) for _,path in park["lines"]])
    planting = groves.difference(paths).buffer(-1.3)
    if not planting.is_empty:
        w,n,e,s = planting.bounds
        for z in range(int(n),int(s)+1,6):
            for x in range(int(w)+(z-int(n))//6%2*3,int(e)+1,7):
                if planting.covers(Point(x,z)):
                    park["trees"].append([x,z,"broadleaf"])
    # One deck edge around parallel lanes; keep the ends open at each landing.
    deck = groups[BOARD]
    widths = {"boardwalk-deck":8, "walking-lane":3.2, "opening-span":8}
    lanes = [(LineString(path),widths[kind]/2) for kind,path in deck["lines"]]
    outline = unary_union([l.buffer(r,cap_style="flat",join_style="round") for l,r in lanes])
    landings = unary_union([Point(xy).buffer(r+.8) for l,r in lanes for xy in (l.coords[0],l.coords[-1])
                            if sum(other.distance(Point(xy))<1 for other,_ in lanes)==1])
    for edge in parts(outline.boundary.difference(landings),"LineString"):
        if edge.length>6:
            coords = [[round(x,1),round(z,1)] for x,z in edge.simplify(.55).coords]
            deck["lines"].append(["board-edge",coords])
    # Published object coordinates of the special tower, separate from the fountains.
    tower = metres((114.219530,22.309308))
    groups[KWUN]["points"].append(["cargo-art-tower",tower])
    for site,group in groups.items():
        coords = [p for _,rings in group["areas"] for ring in rings for p in ring]
        coords.extend(p for _,pts in group["lines"] for p in pts)
        if not coords:
            raise ValueError(f"Empty waterfront: {site}")
        xx,zz = zip(*coords)
        group["bounds"] = [min(xx),min(zz),max(xx),max(zz)]
    write_archive(dict(type="FeatureCollection",features=archive),ARCHIVE,
                  "Six harbourfront walks, the Central event grounds and The Peninsula hotel exterior.")
    return groups


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    args = parser.parse_args()
    path = DIST/"recreation-data.js"
    prefix = "const HarbourRecreationData="
    groups = json.loads(path.read_text(encoding="utf-8").splitlines()[0][len(prefix):-1])
    groups.update(bake(args.pbf))
    path.write_bytes((prefix+json.dumps(groups,separators=(",",":"))+
                     ";\nif(typeof module!=='undefined')module.exports=HarbourRecreationData;\n").encode())
