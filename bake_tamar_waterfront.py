"""Register Tamar Park and the Central Section's public landscape with the mapped podiums."""
import base64
import json
import struct

import osmium
from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import unary_union

from bake_outdoors import DIST, metres
from bake_urban_parks import parts

TAMAR, CENTRAL = 138602057, 311799388
FEATURES = {179445690: "amphitheatre", 457627023: "tamar-water", 918333910: "tamar-water",
            665105226: "floating-deck", 326374430: "culture-plaza", 311799390: "plaza-stage",
            311799396: "pet-garden",
            271668777: "lookout-terrace"}
VIEWPOINTS = {9629340622, 9629340623, 9629340624, 9629340625}


def survey_surfaces():
    area = box(-4330, 16620, -3750, 17210)
    roofs = []
    for tile in json.loads((DIST / "cbd-buildings.json").read_bytes())["tiles"]:
        if not area.intersects(box(*tile["bounds"][:4])):
            continue
        for layer in ("skyline", "detail"):
            stream = base64.b64decode(tile[layer])
            pos = 0
            while pos < len(stream):
                height, style, n, count, indices = struct.unpack_from("<5h", stream, pos)
                pos += 10
                lengths = struct.unpack_from("<" + "h" * n, stream, pos)
                pos += 2*n
                points = list(struct.iter_unpack("<2h", stream[pos:pos + 4*count]))
                pos += 4*count + 2*indices
                j, rings = 0, []
                for size in lengths:
                    rings.append(points[j:j+size])
                    j += size
                poly = Polygon(rings[0], rings[1:]).buffer(0)
                if area.intersects(poly):
                    roofs.append((poly, height, points))
    return roofs


def add_waterfront(pbf, groups, archive):
    tags = ("leisure", "landuse", "natural", "place", "amenity", "landcover", "highway",
            "man_made", "tourism", "area:highway", "building", "attraction")
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.NODE)).with_filter(osmium.filter.KeyFilter(*tags))
    rows = []
    for obj in reader:
        node = obj.is_node()
        loc = obj.location if node else obj.nodes[0].location
        if not (114.159 < loc.lon < 114.181 and 22.2798 < loc.lat < 22.291):
            continue
        coords = [(loc.lon, loc.lat)] if node else [(n.lon, n.lat) for n in obj.nodes]
        rows.append((obj.id, dict(obj.tags), coords))
    from bake_wan_chai import bake_promenade
    bake_promenade(rows,groups)
    by_id = {i: coords for i, _, coords in rows}
    if missing := ({TAMAR, CENTRAL} | FEATURES.keys() | VIEWPOINTS) - by_id.keys():
        raise ValueError(f"Missing waterfront features {sorted(missing)}")
    parks = {"tamar-park": Polygon([metres(p) for p in by_id[TAMAR]]).buffer(0),
             "central-promenade": Polygon([metres(p) for p in by_id[CENTRAL]]).buffer(0)}
    survey = survey_surfaces()
    terraces = {k: next(r for r in survey if r[1] == h and r[0].covers(Point(x, z)))
                for k, h, x, z in [("tamar-park",112,-3969,17184), ("central-promenade",77,-3890,16854)]}
    scopes = {}
    for key, park in parks.items():
        deck, height, vertices = terraces[key]
        covers = unary_union([p for p, h, _ in survey if h > height and p.intersects(deck)])
        # Viewing fingers project a few metres beyond the surveyed wall footprint.
        # Use the municipal roof outline for their surface, the survey for their elevation.
        cover = deck if key == "tamar-park" else Polygon([metres(p) for p in by_id[271668777]]).buffer(0)
        scopes[key] = park.difference(cover)
        scopes[key + "-deck"] = park.intersection(cover).difference(covers) if key == "tamar-park" else cover
        for name in (key, key + "-deck"):
            groups[name] = dict(areas=[], lines=[], points=[], trees=[])
        groups[key+"-deck"]["roof"] = dict(height=height/10, vertices=vertices)

    # Edge directions follow the two paths flanking the lawns across the mapped
    # tunnel portals of Lung Wo Road. The descent to the quay is illustrative.
    ramp = Polygon([(-4002,16942),(-3939,16951),(-3914,16861),(-3983,16851)])
    ramp_key = "central-promenade-ramp"
    scopes[ramp_key] = scopes["central-promenade"].intersection(ramp)
    scopes["central-promenade"] = scopes["central-promenade"].difference(ramp)
    groups[ramp_key] = dict(areas=[], lines=[], points=[], trees=[],
                            roof=groups["tamar-park-deck"]["roof"], ramp=True)

    def xy(path):
        return [[round(x, 2), round(z, 2)] for x, z in path]

    for oid, t, coords in rows:
        node = len(coords) == 1
        closed = len(coords) > 3 and coords[0] == coords[-1]
        geom = Point(coords[0]) if node else Polygon(coords) if closed else LineString(coords)
        if oid in (TAMAR, CENTRAL):
            kind = "park-paving"
        elif oid in FEATURES:
            kind = FEATURES[oid]
        elif oid in VIEWPOINTS:
            kind = "lookout"
        elif node and t.get("natural") == "tree":
            kind = "tree"
        elif node and t.get("amenity") == "bench":
            kind = "bench"
        elif closed and (t.get("landuse") == "grass" or t.get("landcover") == "grass" or t.get("surface") == "grass"):
            kind = "waterfront-lawn"
        elif not node and not closed and t.get("highway") in {"footway","pedestrian","path","steps"} and t.get("access") not in ("no","private") and not (t.get("tunnel") or t.get("indoor") == "yes"):
            kind = "steps" if t.get("highway") == "steps" else "waterside-path"
        else:
            continue
        pts = [metres(p) for p in coords]
        shape = Point(pts[0]) if node else Polygon(pts).buffer(0) if closed else LineString(pts)
        used = False
        for name, mask in scopes.items():
            if not shape.intersects(mask):
                continue
            g = groups[name]
            cut = shape.intersection(mask)
            if node:
                if kind == "tree":
                    g["trees"].append([*pts[0], "broadleaf"])
                else:
                    g["points"].append([kind, pts[0]])
                used = True
            elif closed:
                for p in parts(cut, "Polygon"):
                    if p.area >= 1:
                        g["areas"].append([kind, [xy(r.coords) for r in [p.exterior,*p.interiors]]])
                        # Represent the paving and board directions inside the measured outline.
                        if kind in ("plaza-stage", "floating-deck"):
                            step, stroke = (2, "stage-joint") if kind == "plaza-stage" else (1, "deck-joint")
                            x0, z0, x1, z1 = p.bounds
                            for z in range(int(z0)-10, int(z1)+10, step):
                                joint = LineString([(x0,z),(x1,z+.14*(x1-x0))])
                                for section in parts(joint.intersection(p.buffer(-.2)), "LineString"):
                                    if section.length > .6:
                                        g["lines"].append([stroke, xy(section.coords)])
                        used = True
            else:
                for segment in parts(cut, "LineString"):
                    if segment.length > 1:
                        g["lines"].append([kind, xy(segment.coords)])
                        used = True
        if used:
            archive.append(dict(type="Feature", properties=dict(kind=kind, osm_id=oid, site="central-waterfront"),
                                geometry=mapping(geom)))
