"""Bake Tai Hang Tung sports fields and Shek O's main bathing beach in the shared metre grid."""
import argparse
import json
from math import floor
from pathlib import Path
from zipfile import ZipFile

import osmium
from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import substring, unary_union

from bake_cbd import read_geopackage
from bake_island_spaces import write_archive
from bake_outdoors import DIST, line, metres, shatin_paths
from bake_shatin import bake as bake_roofs
from bake_urban_parks import canopy_polygons, parts

GROUND = "tai-hang-tung"
BEACH = "shek-o-beach"
# The LCSD site plan identifies the two gateball courts within one unlabelled way.
GROUND_AREAS = {
    242932661: "grounds", 175870585: "grass-football", 175870596: "grass-football",
    175870605: "grass-football", 175870601: "rugby", 297847363: "gateball",
    297852697: "garden", 297852698: "garden", 297852700: "plaza",
}
BEACH_AREAS = {
    97700177: "sand", 97700147: "barbecue", 447977619: "mini-golf",
    444208120: "car-park", 458068130: "playground", 1134755082: "picnic",
    458181779: "wood", 458182097: "wood", 458182094: "rock", 458182095: "rock",
    458182096: "rock",
}
LINES = {297849428: (GROUND, "jog"), 458063075: (BEACH, "stream"), 832151124: (BEACH, "floatline")}
WATCH = {4451153722, 4451153723, 4451153724, 4451153725}
BEACH_BBOX = "114.2485,22.2269,114.2535,22.2315"


def ring_xy(coords):
    return [[round(x, 2), round(z, 2)] for x, z in coords]


def make_packet(pbf, tree_cover, survey):
    groups = {key: dict(areas=[], lines=[], points=[], trees=[], canopyTrees=[]) for key in (GROUND, BEACH)}
    archive = []
    paths = {GROUND: [], BEACH: []}
    masks = {GROUND: [], BEACH: []}
    boundary = {}
    beach_green = []
    def add_area(key, kind, geom):
        for p in parts(geom, "Polygon"):
            if p.area >= 1:
                groups[key]["areas"].append([kind, [ring_xy(r.coords) for r in [p.exterior, *p.interiors]]])

    found = set()
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.NODE)).with_filter(
        osmium.filter.KeyFilter("leisure","amenity","highway","landuse","natural","emergency","barrier","waterway","tourism"))
    for obj in reader:
        oid = obj.id
        node = obj.is_node()
        loc = obj.location if node else obj.nodes[0].location
        if 114.168 < loc.lon < 114.174 and 22.325 < loc.lat < 22.332:
            key = GROUND
        elif 114.248 < loc.lon < 114.256 and 22.224 < loc.lat < 22.232:
            key = BEACH
        else:
            continue
        kinds = GROUND_AREAS if key == GROUND else BEACH_AREAS
        kind = None
        if not node and oid in kinds:
            kind = kinds[oid]
            geom = Polygon([(n.lon, n.lat) for n in obj.nodes])
            poly = Polygon(line(geom.exterior.coords)).buffer(0)
            add_area(key, kind, poly)
            if kind in {"grounds", "sand"}:
                boundary[key] = geom
            if kind != "grounds":
                masks[key].append(poly)
            if kind == "wood":
                beach_green.append(poly)
            found.add(oid)
        elif not node and (oid in LINES or obj.tags.get("highway") in {"footway","path","steps"}):
            geom = LineString([(n.lon, n.lat) for n in obj.nodes])
            if oid in LINES:
                kind = LINES[oid][1]
                groups[key]["lines"].append([kind, line(geom.coords)])
                found.add(oid)
            elif obj.tags.get("area") != "yes":
                paths[key].append((oid, geom))
        elif node and (oid in WATCH or key == GROUND and obj.tags.get("amenity") == "bench"):
            geom = Point(loc.lon, loc.lat)
            kind = "lifeguard" if oid in WATCH else "bench"
            # Only store benches inside the actual recreation-ground boundary below.
            if kind == "bench":
                paths[key].append((oid, geom))
                continue
            groups[key]["points"].append([kind, metres(geom.coords[0])])
            found.add(oid)
        if kind:
            archive.append(dict(type="Feature", properties=dict(site=key, kind=kind, osm_id=oid),
                                geometry=mapping(geom)))
    required = set(GROUND_AREAS) | set(BEACH_AREAS) | set(LINES) | WATCH
    if required - found:
        raise ValueError(f"Missing mapped facilities: {required-found}")
    for key, group in groups.items():
        scope = boundary[key] if key == GROUND else boundary[key].buffer(.00055)
        for oid, geom in paths[key]:
            clipped = geom.intersection(scope)
            if clipped.is_empty:
                continue
            if geom.geom_type == "Point":
                group["points"].append(["bench", metres(geom.coords[0])])
                kind = "bench"
            else:
                kind = "path"
                for segment in parts(clipped, "LineString"):
                    points = line(segment.coords)
                    if len(points) > 1:
                        group["lines"].append([kind, points])
                        masks[key].append(LineString(points).buffer(2))
            archive.append(dict(type="Feature", properties=dict(site=key, kind=kind, osm_id=oid),
                                geometry=mapping(clipped)))
        trees = beach_green
        if key == GROUND:
            trees = [Polygon(line(poly.exterior.coords)).buffer(0) for poly in canopy_polygons(tree_cover, scope)]
            masks[key] += [LineString(pts).buffer(2) for kind, pts in group["lines"]]
            # Buildings are already in the Kowloon layer.
            masks[key].extend([box(-3543,11847,-3509,11899), box(-3376,11952,-3348,11997)])
            clear = unary_union(trees).difference(unary_union(masks[key]).buffer(2.5))
        else:
            clear = unary_union(trees).difference(unary_union([Polygon(r[0]) for kind,r in group["areas"] if kind != "wood"]).buffer(1.5))
        if not clear.is_empty:
            x0,z0,x1,z1 = map(floor,clear.bounds)
            group["canopyTrees"] = [[x,z,"broadleaf"] for z in range(z0,z1,9)
                                    for x in range(x0+(z-z0)//9%2*4,x1,10)
                                    if clear.covers(Point(x,z).buffer(1.8))]
    # Register the intertidal colour band against the same shore used by the base map.
    with ZipFile(DIST/"harbour-map-data.zip") as z:
        coast = json.loads(z.read("hong-kong-coastline.geojson"))["features"]
    shore = LineString(line(next(f["geometry"]["coordinates"] for f in coast if f["properties"]["osm_way"]==9562017)))
    sand = Polygon(line(boundary[BEACH].exterior.coords)).buffer(0)
    add_area(BEACH,"wet-sand",sand.intersection(shore.buffer(6)))
    from bake_tamar_waterfront import add_waterfront
    waterfront_archive = []
    add_waterfront(pbf, groups, waterfront_archive)
    write_archive(dict(type="FeatureCollection", features=waterfront_archive), "tamar-central-waterfront.geojson",
                  "Tamar Park and the Central Section of the Central and Western District Promenade.")
    from bake_waterfront_walks import bake as bake_waterfront_walks
    groups.update(bake_waterfront_walks(pbf))
    for group in groups.values():
        # Projection and clipping can collapse successive survey vertices to the same metre.
        clean_lines = []
        for kind, coords in group["lines"]:
            clean = [p for j, p in enumerate(coords) if j == 0 or p != coords[j-1]]
            if len(clean) >= 2:
                clean_lines.append([kind, clean])
        group["lines"] = clean_lines
        all_xy = [p for _,rings in group["areas"] for ring in rings for p in ring]
        all_xy.extend(p for _,coords in group["lines"] for p in coords)
        xx,zz = zip(*all_xy)
        group["bounds"] = [min(xx),min(zz),max(xx),max(zz)]
    packet = "const HarbourRecreationData="+json.dumps(groups,separators=(",",":"))+";\n"
    (DIST/"recreation-data.js").write_bytes((packet+"if(typeof module!=='undefined')module.exports=HarbourRecreationData;\n").encode())
    terrain = json.loads((DIST/"terrain-data.json").read_bytes())
    buildings = read_geopackage(survey, BEACH_BBOX, minimum_area=8)
    tiles,count = bake_roofs(buildings,terrain,min_south=None,minimum_area=8)
    block = dict(source="Hong Kong Lands Department Building layer (CSDI)",tiles=tiles,chart=shatin_paths(tiles,max_south=None))
    (DIST/"shek-o-beach-buildings.json").write_bytes(json.dumps(block,separators=(",",":")).encode())
    write_archive(dict(type="FeatureCollection",features=archive),"tai-hang-tung-shek-o.geojson",
                  "Mapped recreation-ground and bathing-beach facilities.")
    print("Shek O surveyed roof polygons:",count)
    for key,g in groups.items():
        print(key, g["bounds"], len(g["areas"]), "areas,", len(g["lines"]), "paths/lines")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("pbf","tree_cover","survey"):
        parser.add_argument(name,type=Path)
    args = parser.parse_args()
    make_packet(args.pbf,args.tree_cover,args.survey)
