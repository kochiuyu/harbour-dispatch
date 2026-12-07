"""Bake close-range urban park scenery from the Geofabrik Hong Kong OSM extract."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import osmium
from shapely import from_wkb
from shapely.geometry import Point, Polygon, LineString, box, mapping
from shapely.ops import substring, unary_union
from shapely.prepared import prep

from bake_outdoors import DIST, metres
from bake_island_spaces import write_archive

PARKS = {"Victoria Park": "victoria", "Kowloon Park": "kowloon",
         "Hong Kong Park": "hong-kong", "Tuen Mun Park": "tuen-mun",
         "Jordan Valley Park": "jordan-valley", "Kowloon Walled City Park": "walled-city",
         "Kowloon Tsai Park": "kowloon-tsai", "Lai Chi Kok Park": "lai-chi-kok",
         "Fa Hui Park": "fa-hui"}

# OSM models the Yamen as a relation plus seven mapped member buildings.
# The three halls and four narrower wings surround two open courtyards.
YAMEN_WAYS = {263310106: "yamen-hall", 263310100: "yamen-hall", 263310107: "yamen-hall",
              263310088: "yamen-wing", 263310089: "yamen-wing",
              263310091: "yamen-wing", 263310102: "yamen-wing"}


def local_facility(park, tags, entity, osm_id, kind):
    name = tags.get("name:en", "")
    if park == "Jordan Valley Park":
        if tags.get("sport") == "rc_car":
            if entity == "area" and tags.get("building"):
                return "rc-hall" if "(Court B)" in name else "rc-stand"
            if tags.get("highway") == "raceway" and entity == "way":
                return "rc-lane"
            if tags.get("landuse") == "recreation_ground" and entity == "area":
                return "rc-apron"
        if tags.get("leisure") == "track" and tags.get("sport") == "running":
            return "jog" if entity == "way" else None
        if entity == "area" and tags.get("leisure") == "park" and "Garden" in name:
            return "garden"
    if park == "Kowloon Walled City Park" and entity == "area":
        if osm_id in YAMEN_WAYS:
            return YAMEN_WAYS[osm_id]
        if name.startswith("Remnants of the South Gate"):
            return "south-gate"
        if name == "Chess Garden":
            return "chess-garden"
        if tags.get("area:highway") == "footway":
            return "plaza"
    if park == "Kowloon Tsai Park" and entity == "area":
        if kind == "track" and tags.get("area:leisure") == "track" and tags.get("lanes") == "8":
            return "athletics"
        if kind == "soccer":
            return {"artificial_turf": "turf-soccer", "paved": "hard-soccer"}.get(tags.get("surface"), kind)
        if tags.get("sport") == "athletics" and tags.get("surface") == "tartan":
            return "tartan"
    if park == "Lai Chi Kok Park":
        if entity == "area":
            if osm_id in {235951619, 235951621, 235951649, 235951655, 235951656}:
                return "lingnan-pavilion"
            if name == "Stone Boat":
                return "stone-boat"
            if tags.get("sport") == "skateboard":
                return "skatepark"
        if entity == "way" and tags.get("highway") == "footway" and tags.get("bridge") == "yes":
            return "footbridge"
    if park == "Fa Hui Park" and entity == "area":
        if tags.get("garden:type") == "community":
            return "community-garden"
        if kind == "soccer":
            return {175870580: "north-ball-courts", 175870603: "south-ball-courts"}.get(osm_id, kind)
    return kind
SPORTS = {"tennis", "soccer", "basketball", "volleyball", "bowls", "handball",
          "roller_skating", "swimming"}


def kind_of(tags, entity):
    if entity == "node":
        return "statue" if tags.get("name:en") == "Queen Victoria Statue" else None
    if entity == "way":
        if tags.get("leisure") == "track" and tags.get("sport") == "running" and tags.get("area") == "no":
            return "jogging"
        if tags.get("barrier") == "hedge" and tags.get("area") != "yes":
            return "hedge"
        if tags.get("highway") in {"footway", "pedestrian", "path", "steps", "cycleway"}:
            if tags.get("area") != "yes" and tags.get("tunnel") not in {"yes", "building_passage"} and tags.get("indoor") != "yes" and not tags.get("level"):
                return "steps" if tags["highway"] == "steps" else "path"
        return None
    name = tags.get("name:en", "")
    if tags.get("zoo") == "aviary" and name == "Aviary":
        return "aviary"
    if name == "Sculpture Walk" and tags.get("place") == "square":
        return "plaza"
    if name == "Bird Lake":
        return "bird-lake"
    if name == "Central Lawn" or tags.get("natural") == "grassland":
        return "lawn"
    if tags.get("leisure") == "bandstand":
        return "bandstand"
    if tags.get("leisure") == "bleachers":
        return "stands"
    if tags.get("building") or tags.get("building:part"):
        return "building"
    leisure = tags.get("leisure")
    if leisure == "swimming_pool" and tags.get("location") != "indoor":
        return "pool"
    if tags.get("natural") == "water" or tags.get("waterway") == "pond" or tags.get("amenity") == "fountain":
        return "water"
    if leisure == "pitch":
        sports = [s for s in (tags.get("sport") or "").split(";") if s in SPORTS]
        return sports[0] if sports else "court"
    if leisure in {"playground", "fitness_station", "garden", "track"}:
        return leisure
    if tags.get("landuse") == "forest" or tags.get("natural") in {"wood", "scrub", "tree_group"}:
        return "wood"
    if tags.get("landuse") in {"grass", "meadow", "flowerbed"} or tags.get("landcover") == "grass" or leisure == "common":
        return "flowers" if tags.get("landuse") == "flowerbed" else "lawn"
    if tags.get("highway") in {"pedestrian", "footway"} and tags.get("area") == "yes":
        return "plaza"
    return None


def parts(shape, target):
    if shape.is_empty:
        return
    if shape.geom_type == target:
        yield shape
    elif hasattr(shape, "geoms"):
        for part in shape.geoms:
            yield from parts(part, target)


def local_line(coords):
    points = []
    for coord in coords:
        point = metres(coord)
        if not points or points[-1] != point:
            points.append(point)
    return points


def finish_circuit(group):
    """Clip the asphalt and alternating inner kerbs to Circuit A's mapped apron."""
    apron = Polygon(next(rings[0] for kind, rings in group["areas"] if kind == "rc-apron"))
    drives = [LineString(points).buffer(2.05, quad_segs=4)
              for kind, points in group["lines"] if kind == "rc-lane"]
    asphalt = unary_union(drives).intersection(apron)
    def append_line(kind, line):
        points = [[round(x, 1), round(z, 1)] for x,z in line.coords]
        if len(points) >= 2:
            group["lines"].append([kind, points])
    for paved in parts(asphalt, "Polygon"):
        for ring in paved.interiors:
            island = Polygon(ring)
            if island.area < 3:
                continue
            curb = LineString(ring)
            append_line("rc-kerb", curb)
            for start in range(0, int(curb.length), 3):
                # Breaks alternate with the light base around each island.
                segment = substring(curb, start, min(start + 1.5, curb.length))
                if segment.geom_type == "LineString":
                    append_line("rc-stripe", segment)


def tree_inventory():
    """Read the selected parks in bounded pages from the LCSD public tree inventory."""
    endpoint = ("https://portal.csdi.gov.hk/server/rest/services/common/"
                "lcsd_rcd_1730101435734_98947/FeatureServer/0/query?")
    def query(**params):
        with urlopen(endpoint + urlencode(params), timeout=45) as response:
            return json.load(response)
    where = "Location_in_English IN (" + ",".join("'" + name + "'" for name in PARKS) + ")"
    ids = sorted(query(f="json", where=where, returnIdsOnly="true")["objectIds"])
    features = []
    for i in range(0, len(ids), 700):
        chunk = ids[i:i+700]
        rows = query(f="geojson", where=f"{where} AND OBJECTID >= {chunk[0]} AND OBJECTID <= {chunk[-1]}",
                     outFields="Location_in_English,Scientific_Name,OBJECTID", outSR=4326, returnGeometry="true")
        features.extend(rows["features"])
    if not ids or len(ids) != len(features):
        raise ValueError("Incomplete LCSD tree inventory")
    return features


def tree_shape(species):
    genus = (species or "unknown").split()[0].lower()
    if genus in {"archontophoenix", "livistona", "phoenix", "cocos", "caryota", "roystonea", "wodyetia",
                 "dypsis", "washingtonia", "ptychosperma", "syagrus", "chrysalidocarpus", "areca"}:
        return "palm"
    if genus in {"araucaria", "pinus", "cupressus", "podocarpus", "juniperus", "casuarina"}:
        return "conifer"
    return "fig" if genus == "ficus" else "broadleaf"


def canopy_polygons(raster, boundary):
    """Tree-cover patches, not individual stems, from ESA WorldCover 2021 v200 (10 m)."""
    import rasterio
    from rasterio.features import shapes, geometry_window
    from shapely.geometry import shape

    with rasterio.open(raster) as src:
        window = geometry_window(src, [mapping(boundary)])
        cover = src.read(1, window=window)
        for geom, _ in shapes(cover, mask=cover == 10, transform=src.window_transform(window)):
            yield from parts(shape(geom).intersection(boundary), "Polygon")


def bake(source, trees, tree_cover):
    factory = osmium.geom.WKBFactory()
    parks = {}
    stream = osmium.FileProcessor(source).with_locations().with_areas()
    for obj in stream.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)).with_filter(osmium.filter.KeyFilter("leisure")):
        name = obj.tags.get("name:en")
        if name in PARKS and obj.tags.get("leisure") == "park":
            parks[name] = from_wkb(factory.create_multipolygon(obj))
    if parks.keys() != PARKS.keys():
        raise ValueError(f"Missing park boundaries: {PARKS.keys() - parks.keys()}")
    bounds = {n: shape.bounds for n, shape in parks.items()}
    groups = {name: {"areas": [], "lines": [], "trees": [], "bounds": [], "points": []} for name in parks}
    exclusions = defaultdict(list)
    archive = []

    def save_area(name, kind, poly):
        outer = local_line(poly.exterior.coords)
        holes = [local_line(h.coords) for h in poly.interiors]
        if len(outer) < 4:
            return
        shape = Polygon(outer, [h for h in holes if len(h) >= 4]).buffer(0).simplify(.65)
        for part in parts(shape, "Polygon"):
            if part.area < 4:
                continue
            if kind in {"building", "aviary-pavilion"}:
                exclusions[name].append(part.buffer(-.5))
                if kind == "building":
                    continue
            surfaces = [(kind, part)]
            if kind == "garden-pond":
                # OSM has one perimeter. LCSD describes two levels joined by a
                # cascade. Split at the mapped neck, just south of the upper lobe.
                left, north, right, south = part.bounds
                surfaces = [(label, split) for label, lo, hi in [("upper-pond", north, 14912), ("lower-pond", 14912, south)]
                            for split in parts(part.intersection(box(left, lo, right, hi)), "Polygon")]
            for label, surface in surfaces:
                rings = [[[round(x), round(y)] for x,y in ring.coords] for ring in (surface.exterior, *surface.interiors)]
                groups[name]["areas"].append([label, rings])
            if kind == "athletics" and len(part.interiors) == 1:
                # Parallel lane separators measured from the surveyed track's inner curb.
                infield = Polygon(part.interiors[0])
                for lane in range(1, 8):
                    separator = infield.buffer(1.22 * lane, quad_segs=8).exterior.intersection(part)
                    for line in parts(separator, "LineString"):
                        groups[name]["lines"].append(["lane-paint", [[round(x, 1), round(y, 1)] for x, y in line.coords]])
            if kind in SPORTS or kind in {"pool", "garden-pond", "bird-lake", "boat-pond", "water", "rc-apron",
                                          "athletics", "tartan", "turf-soccer", "hard-soccer",
                                          "yamen-hall", "yamen-wing", "south-gate", "chess-garden",
                                          "rc-hall", "rc-stand", "skatepark", "lingnan-pavilion",
                                          "stone-boat", "community-garden", "north-ball-courts", "south-ball-courts"}:
                exclusions[name].append(part.buffer(-.8))
    for name, boundary in parks.items():
        for poly in parts(boundary, "Polygon"):
            save_area(name, "boundary", poly)
        l,b,r,t = boundary.bounds
        groups[name]["bounds"] = [*metres((l,t)), *metres((r,b))]
    stream = osmium.FileProcessor(source).with_locations().with_areas()
    for obj in stream:
        if obj.is_area():
            first = next(iter(obj.outer_rings()), None)
            if not first:
                continue
            loc, entity = first[0].location, "area"
        elif obj.is_way() and len(obj.nodes) >= 2:
            loc, entity = obj.nodes[0].location, "way"
        elif obj.is_node():
            loc, entity = obj.location, "node"
        else:
            continue
        if not loc.valid():
            continue
        x,y = loc.lon, loc.lat
        near = [name for name,(l,b,r,t) in bounds.items() if l-.002 < x < r+.002 and b-.002 < y < t+.002]
        if not near:
            continue
        tags = dict(obj.tags)
        kind = kind_of(tags, entity)
        # The boating basin in Victoria Park is tagged like a swimming pool.
        # LCSD identifies the small pond west of the central lawn as the Model Boat Pool.
        if kind == "pool" and obj.is_area() and obj.from_way() and obj.orig_id() == 266078954:
            kind = "boat-pond"
        if kind == "water" and obj.is_area() and obj.from_way() and obj.orig_id() == 205702221:
            kind = "garden-pond"
        if kind == "building" and obj.is_area() and obj.from_way() and obj.orig_id() == 677659682:
            kind = "aviary-pavilion"
        osm_id = obj.orig_id() if entity == "area" else obj.id
        kinds = {park: local_facility(park, tags, entity, osm_id, kind) for park in near}
        if not any(kinds.values()):
            continue
        if entity == "node":
            geometry = Point(x,y)
        elif entity == "way":
            geometry = from_wkb(factory.create_linestring(obj))
        else:
            geometry = from_wkb(factory.create_multipolygon(obj))
        for name, kind in kinds.items():
            if not kind:
                continue
            boundary = parks[name]
            if not geometry.intersects(boundary):
                continue
            clipped = geometry.intersection(boundary)
            if kind != "building":
                archive.append(dict(type="Feature", properties={"park":name,"kind":kind,"osm_type":entity if entity != "area" else ("way" if obj.from_way() else "relation"),"id":obj.orig_id() if entity=="area" else obj.id}, geometry=mapping(clipped)))
            if entity == "node":
                groups[name]["points"].append([kind, metres((x, y))])
            elif entity == "area":
                for poly in parts(clipped, "Polygon"):
                    save_area(name, kind, poly)
            elif entity == "way":
                for line in parts(clipped, "LineString"):
                    xy = local_line(line.simplify(.000004).coords)
                    if len(xy) < 2: continue
                    groups[name]["lines"].append([kind, xy])
                    exclusions[name].append(LineString(xy).buffer(.65))
    masks = {name: prep(unary_union(shapes)) for name,shapes in exclusions.items()}
    for tree in trees:
        name = tree["properties"]["Location_in_English"]
        point = Point(tree["geometry"]["coordinates"])
        xy = metres(point.coords[0])
        if parks[name].covers(point) and not masks[name].contains(Point(xy)):
            groups[name]["trees"].append([*xy, tree_shape(tree["properties"]["Scientific_Name"])])
    for name, group in groups.items():
        if name == "Fa Hui Park" and not group["trees"]:
            # LCSD's Major Parks inventory has no records here. Keep satellite
            # canopy as a surface so the map does not claim surveyed tree positions.
            for patch in canopy_polygons(tree_cover, parks[name]):
                save_area(name, "wood", patch)
            # An illustrative crown per 10 m of interior canopy, clear of every
            # mapped facility and path. Keep these separate from inventoried stems.
            cover = unary_union([Polygon(rings[0], rings[1:]).buffer(0) for kind, rings in group["areas"] if kind == "wood"])
            facilities = [Polygon(rings[0], rings[1:]) for kind, rings in group["areas"] if kind not in {"wood", "boundary"}]
            clear = prep(cover.buffer(-2).difference(unary_union(facilities + exclusions[name]).buffer(3.5)))
            l, t, r, b = group["bounds"]
            group["canopyTrees"] = [[x, z, "broadleaf"] for z in range(t, b, 10)
                                    for x in range(l + ((z-t)//10 % 2)*5, r, 10)
                                    if clear.contains(Point(x, z))]
        elif not group["trees"]:
            raise ValueError("Missing LCSD trees in " + name)
        print(name, len(group["areas"]), len(group["lines"]), len(group["trees"]))
    finish_circuit(groups["Jordan Valley Park"])
    data = {PARKS[name]:group for name,group in groups.items()}
    packet = "/* Facilities: OpenStreetMap contributors (ODbL). Tree positions: Hong Kong SAR Government, LCSD (CSDI). */\nconst HarbourUrbanParkData="+json.dumps(data,separators=(",",":"))+";\nif(typeof module!=='undefined')module.exports=HarbourUrbanParkData;\n"
    (DIST/"urban-park-data.js").write_bytes(packet.encode())
    write_archive(dict(type="FeatureCollection",features=archive), "urban-park-detail.geojson",
                  "Park facilities, open water, vegetation and pedestrian routes.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    parser.add_argument("--trees", type=Path, help="cached LCSD Trees (Major Parks) GeoJSON for all selected parks")
    parser.add_argument("--tree-cover", type=Path, help="ESA WorldCover 2021 v200 tile N21E114 (10 m)")
    args = parser.parse_args()
    trees = json.loads(args.trees.read_text(encoding="utf-8"))["features"] if args.trees else tree_inventory()
    tree_cover = args.tree_cover or args.pbf.with_name("ESA_WorldCover_10m_2021_v200_N21E114_Map.tif")
    bake(args.pbf, trees, tree_cover)
