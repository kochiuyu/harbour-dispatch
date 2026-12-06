"""Bake small classroom comparisons from the map packets shipped with the game."""
import base64
import json
import math
import struct
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from bake_tolo import iter_blocks, as_polygon

DIST = Path(__file__).resolve().parent / "dist"


def packet(name):
    return json.loads((DIST / (name + ".json")).read_text(encoding="utf8"))


def script_data(name, variable):
    source = (DIST / (name + ".js")).read_text(encoding="utf8")
    return json.JSONDecoder().raw_decode(source.split("const " + variable + "=", 1)[1])[0]


def xy(point):
    return [round(point.x), round(point.y)]


def main():
    grid = packet("terrain-data")
    cells = base64.b64decode(grid["cells"])
    def sample(x, z):
        col = (x * .022 - grid["x0"]) / grid["step"]
        row = (z * .022 - grid["z0"]) / grid["step"]
        i, j = math.floor(col), math.floor(row)
        u, v = col-i, row-j
        weights = ([(0, 0, 1-u-v), (1, 0, u), (0, 1, v)] if u+v <= 1 else
                   [(1, 1, u+v-1), (1, 0, 1-v), (0, 1, 1-u)])
        elevation = shore = 0
        for dx, dz, w in weights:
            k = 4 * ((j+dz)*grid["cols"] + i+dx)
            elevation += w * struct.unpack_from("<H", cells, k)[0]
            shore += w * (cells[k+2]-128)
        return round(elevation), shore > 0

    marine = script_data("marine-data", "HarbourMarineData")
    stations = script_data("mtr-data", "HarbourMtrData")["stations"]
    packets = {k: packet(k+"-buildings") for k in ("cbd", "kowloon", "island")}
    footprints, heights = [], []
    for region in packets.values():
        for tile in region["tiles"]:
            for layer in ("skyline", "detail"):
                for vertices, lengths, h, _ in iter_blocks(tile.get(layer)):
                    poly = as_polygon(vertices, lengths)
                    if poly is not None:
                        footprints.append(poly)
                        heights.append(h)
    tree = STRtree(footprints)
    def profile(points, locate_roofs=False):
        line = LineString(points)
        n = math.ceil(line.length/20)
        rows, previous, length_land = [], None, 0
        for i in range(n+1):
            pos = line.interpolate(i/n, normalized=True)
            x, z = xy(pos)
            ground, land = sample(x, z)
            # Include thin roofs crossed between samples, not just directly under a dot.
            span = LineString([previous, pos]) if previous is not None else pos
            hits = tree.query(span, predicate="intersects")
            roof = max((heights[k] for k in hits), default=0)
            if previous is not None:
                mid = span.interpolate(.5, normalized=True)
                if sample(mid.x, mid.y)[1]:
                    length_land += line.length/n
            row = [x, z, round(i*line.length/n), ground, round(roof)]
            if locate_roofs and roof:
                highest = max(hits, key=lambda k: heights[k])
                crossing = span.intersection(footprints[highest])
                on_roof = crossing.interpolate(.5, normalized=True) if crossing.length else crossing.representative_point()
                row.extend(xy(on_roof))
            rows.append(row)
            previous = pos
        return {"rows": rows, "length": round(line.length), "land": round(length_land)}

    areas = {k: v["spaces"]["areas"] for k, v in packets.items()}
    areas["shore"] = marine["shores"]["areas"]
    parcels = []
    for name, region, probe, kind in [
        ("Green Plaza", "cbd", (-4059,14544), "grounds"),
        ("Kai Tak Station Square", "kowloon", (-297,11493), "park"),
        ("Tamar Park", "shore", (-4040,17060), "park"),
        ("Tsim Sha Tsui East Waterfront Podium Garden", "cbd", (-2947,15369), "park")]:
        matches = [Polygon(r[0], r[1:]) for k,r in areas[region] if k == kind and Polygon(r[0],r[1:]).covers(Point(probe))]
        poly, = matches
        nearby = tree.query(poly.buffer(150), predicate="intersects")
        built = unary_union([footprints[k] for k in nearby]).intersection(poly)
        exits = [(poly.distance(Point(x,z)), code, ref) for code, st in stations.items() for ref,x,z in st["exits"]]
        distance, code, ref = min(exits)
        parcels.append(dict(name=name, centre=xy(poly.representative_point()),
            rings=[[list(map(round,p)) for p in r.coords] for r in [poly.exterior,*poly.interiors]],
            area=round(poly.area), openArea=round(poly.area-built.area),
            roof=round(max((heights[k] for k in nearby),default=0)),
            exitDistance=round(distance), station=stations[code]["en"], exit=ref))

    def pier(site):
        features = marine["facilities"][site]
        deck = max((Polygon(p) for kind, closed, p in features if kind=="pier" and closed), key=lambda p:p.area)
        halls = [Polygon(p) for kind, closed, p in features if kind=="hall" and closed]
        mapped_roofs = [footprints[k] for k in tree.query(deck, predicate="intersects")]
        open_deck = deck.difference(unary_union(halls + mapped_roofs))
        pieces = list(open_deck.geoms) if open_deck.geom_type=="MultiPolygon" else [open_deck]
        return xy(max(pieces, key=lambda p:p.area).representative_point())
    central, tst = pier("central"), pier("tst")
    roof_point = Point(-3384,15616)
    roof_hits = tree.query(roof_point,predicate="intersects")
    assert len(roof_hits) and max(heights[k] for k in roof_hits) > 5
    roof = xy(roof_point)
    routes = {"pier":profile([central,tst], locate_roofs=True), "roof":profile([central,roof], locate_roofs=True)}
    # A profile row records all roofs crossed in the preceding interval. The deck
    # point itself can be open even when the last interval crosses a terminal hall.
    for deck_point in [central, tst]:
        assert not len(tree.query(Point(deck_point), predicate="intersects"))
    routes["pier"]["arrivalHeight"] = 0
    routes["roof"]["arrivalHeight"] = round(max(heights[k] for k in roof_hits))
    start, end = [-4002,16849], pier("wan-chai")
    routes["water"] = profile([start,[-3940,16250],[-3010,16410],end])
    routes["land"] = profile([start,[-4160,17180],[-3830,17560],[-3080,17430],end])
    trails = []
    for kind, points in packet("lion-rock-buildings")["spaces"]["paths"]:
        if kind!="path" or len(points)<3:
            continue
        path=LineString(points)
        chord=LineString([points[0],points[-1]])
        if 300 < chord.length and 450 < path.length < 3500:
            rays=profile([points[0],points[-1]])
            rows=rays["rows"]
            # Scout and walker are illustrative observers above the sampled ground.
            obstruction=max(r[3]-(rows[0][3]+25+(rows[-1][3]+2-rows[0][3]-25)*r[2]/rays["length"]) for r in rows)
            trails.append((obstruction,points,rays))
    chosen=[]
    for obstruction,points,ray in sorted(trails,key=lambda t:-t[0]):
        if chosen and Point(points[0]).distance(Point(chosen[0]["path"]["rows"][0][:2]))<500:
            continue
        chosen.append(dict(path=profile(points),line=points,ray=ray,blocked=round(obstruction)))
        if len(chosen)==2: break
    assert len(chosen)==2 and chosen[0]["blocked"]>0
    show = dict(centre=[-3995,15976], central=[-4125,16782], avenue=[-3166,15751])
    for viewpoint in [show["central"], show["avenue"]]:
        sightline = LineString([viewpoint, show["centre"]])
        assert not len(tree.query(sightline, predicate="intersects"))
    payload=dict(show=show,parcels=parcels,routes=routes,trails=chosen)
    (DIST / "study-data.js").write_bytes(("const HarbourStudyData="+json.dumps(payload,ensure_ascii=False,separators=(",",":"))+
        ";\nif(typeof module!=='undefined')module.exports=HarbourStudyData;\n").encode())


if __name__=="__main__":
    main()
