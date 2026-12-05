"""Bake MTR neighbourhoods and highway corridors from the Lands Department Building GeoPackage.

Uses the same geometry dependencies as bake_cbd, plus opencc-python-reimplemented
for Simplified Chinese display names. Run after the district and rail bakes.
"""
import argparse
import base64
import json
import re
import sqlite3
import struct
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

from opencc import OpenCC
from pyproj import Transformer
from shapely import STRtree, from_wkb, transform
from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import unary_union

from bake_outdoors import DIST, centre, line, metres, shatin_paths
from bake_shatin import bake


def blocks(encoded):
    """Read individual roofs without altering their rings or triangulation."""
    data = base64.b64decode(encoded)
    offset = 0
    while offset < len(data):
        start = offset
        height, _, rings, points, indices = struct.unpack_from("<5h", data, offset)
        lengths = struct.unpack_from(f"<{rings}h", data, offset + 10)
        offset += 10 + rings * 2
        vertices = list(struct.iter_unpack("<2h", data[offset:offset + 4 * points]))
        offset += 4 * points + 2 * indices
        loops = []
        i = 0
        for length in lengths:
            loops.append(vertices[i:i+length])
            i += length
        poly = Polygon(loops[0], loops[1:])
        if not poly.is_valid:
            poly = poly.buffer(0)
        yield poly, height / 10, data[start:offset]


def existing_index(terrain):
    shapes, info = [], []

    def include(encoded, source):
        for poly, height, _ in blocks(encoded):
            if poly.is_empty:
                continue
            shapes.append(poly)
            info.append((source, height))

    for filename in sorted(DIST.glob("*-buildings.json")):
        for tile in json.loads(filename.read_bytes())["tiles"]:
            for layer in ("skyline", "detail"):
                include(tile[layer], "survey")
    for name in ("shaTin", "northernBuildings"):
        for tile in terrain[name]:
            for layer in ("skyline", "detail"):
                include(tile[layer], name)
    include(terrain["buildings"], "osm")
    for tile in terrain["neighbourhoods"]:
        include(tile["buildings"], "osm")
    # The local chart and terrain have different OSM building selections.
    chart_frame = box(-8700,-5800,8700,5800)
    with ZipFile(DIST/"harbour-map-data.zip") as archive:
        ground = json.loads(archive.read("harbour-features.geojson"))["features"]
    for feature in ground:
        geometry = feature["geometry"]
        if geometry["type"] != "Polygon" or "osm_id" not in feature["properties"]:
            continue
        rings = [line(ring) for ring in geometry["coordinates"]]
        x, z = centre(rings[0])
        if abs(x) > 8820 or abs(z) > 5920 or len(rings[0]) < 4:
            continue
        shape = Polygon(rings[0], [r for r in rings[1:] if len(r)>=4])
        if not shape.is_valid:
            shape = shape.buffer(0)
        if not shape.is_empty and chart_frame.covers(shape):
            shapes.append(shape)
            info.append(("osm-chart",0))
    return STRtree(shapes), info


def existing_views(index, info, poly, height):
    terrain_present = chart_present = False
    for i in index.query(poly):
        source, old_height = info[i]
        other = index.geometries[i]
        # OSM buildings may have estimated heights. For survey blocks distinguish
        # towers stacked above podiums even when their outlines coincide.
        osm = source in ("osm","osm-chart")
        if not osm and abs(height-old_height) > max(1.5, height*.04):
            continue
        threshold = .73 if osm else .88
        larger, smaller = max(poly.area, other.area), min(poly.area, other.area)
        if smaller < larger*threshold or poly.intersection(other).area < larger*threshold:
            continue
        terrain_present |= source != "osm-chart"
        chart_present |= source != "osm" and (source != "shaTin" or other.bounds[3] <= 5800)
        if terrain_present and chart_present:
            break
    return terrain_present, chart_present


def read_survey(path, stations):
    to_grid = Transformer.from_crs(4326, 2326, always_xy=True)
    to_geo = Transformer.from_crs(2326, 4326, always_xy=True)
    ox, oy = to_grid.transform(114.2045, 22.4352)
    features, landmarks = {}, {}
    chinese = OpenCC("t2s")
    civic = re.compile(r"\b(mall|plaza|shopping|market|library|theatre|theater|museum|town hall|sports cent|"
                       r"cultural cent|community (hall|cent)|stadium|hotel|concourse|pavilion|university)", re.I)
    generic = re.compile(r"substation|pump|ventilation|switch(room|gear)|plant room|plant building|"
                         r"toilet|car park|footbridge|^block\s|^tower\s*\d|^lift\b|kiosk|police|"
                         r"storage|\bdepot\b|administration building|railway house|market office", re.I)
    suffix = re.compile(r"\s*\(?\s*(tower|block)\s+[\w-]+\s*\)?$", re.I)
    sql = """SELECT BuildingCSUID, OBJECTID, BuildingNameEN, BuildingNameTC, BuildingBlockType,
                    TopHeight, BaseHeight, geom FROM Building JOIN rtree_Building_geom r ON Building.id=r.id
             WHERE r.maxx>=? AND r.minx<=? AND r.maxy>=? AND r.miny<=?
               AND Shape_Area>=40 AND TopHeight>BaseHeight ORDER BY OBJECTID"""
    with sqlite3.connect(path.resolve().as_uri()+"?mode=ro", uri=True) as db:
        db.row_factory = sqlite3.Row
        for code, station in sorted(stations.items()):
            x, z = station["point"]
            centre = Point(ox+x, oy-z)
            area = unary_union([centre.buffer(500, quad_segs=48), *[
                Point(ox+ex, oy-ez).buffer(200, quad_segs=32) for _, ex, ez in station["exits"]]])
            left, bottom, right, top = area.bounds
            candidates = []
            count = 0
            for row in db.execute(sql, (left, right, bottom, top)):
                blob = row["geom"]
                header = 8 + (0,32,48,48,64)[(blob[3] >> 1) & 7]
                poly = from_wkb(blob[header:])
                if not poly.intersects(area):
                    continue
                count += 1
                key = row["BuildingCSUID"]
                if key not in features:
                    props = {k: row[k] for k in row.keys() if k != "geom"}
                    features[key] = {"properties":props,
                                     "geometry":mapping(transform(poly, to_geo.transform, interleaved=False))}
                en, hk = row["BuildingNameEN"], row["BuildingNameTC"]
                if not en or not hk or generic.search(en):
                    continue
                pin = poly.representative_point()
                distance = centre.distance(pin)
                if distance > 500 or poly.area < 180:
                    continue
                rank = 0 if civic.search(en) and not suffix.search(en) else 1
                candidates.append((rank, distance, key, en.strip(), hk.strip(),
                                   metres(to_geo.transform(pin.x, pin.y)), round(row["TopHeight"]-row["BaseHeight"])))
            if not count:
                raise ValueError("No surveyed station neighbourhood: " + code)
            picks, families = [], set()
            for _, _, _, en, hk, point, height in sorted(candidates):
                family = suffix.sub("", en.casefold().removeprefix("mtr ")).strip()
                if family in families or any(p["hk"] == hk or Point(p["point"]).distance(Point(point)) < 55 for p in picks):
                    continue
                families.add(family)
                picks.append(dict(en=en, hk=hk, cn=chinese.convert(hk), point=point, height=height))
                # The lunch-shift corridor already stores the roofs. Show more of their names.
                limit = 8 if code in {"SHT", "FOT", "RAC", "UNI", "TAP", "TWO", "TSH", "HEO", "MOS", "WKS"} else 3
                if len(picks) == limit:
                    break
            landmarks[code] = picks
    return features, landmarks


def add_roadside(path, features, segments):
    """Intersect the survey with 150-metre highway corridors in Hong Kong Grid."""
    to_grid = Transformer.from_crs(4326,2326,always_xy=True)
    to_geo = Transformer.from_crs(2326,4326,always_xy=True)
    ox,oy = to_grid.transform(114.2045,22.4352)
    lines = [LineString([(ox+p[0],oy-p[1]) for p in part])
             for segment in segments if not segment.get("street") for part in segment["paths"]]
    roads = STRtree(lines)
    sql = """SELECT BuildingCSUID, OBJECTID, BuildingNameEN, BuildingBlockType, TopHeight, BaseHeight, geom
             FROM Building WHERE Shape_Area>=40 AND TopHeight>BaseHeight"""
    with sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True) as db:
        db.row_factory = sqlite3.Row
        for row in db.execute(sql):
            key = row["BuildingCSUID"]
            if key in features:
                continue
            blob = row["geom"]
            header = 8+(0,32,48,48,64)[(blob[3]>>1)&7]
            poly = from_wkb(blob[header:])
            if not len(roads.query(poly,predicate="dwithin",distance=150)):
                continue
            props = {k:row[k] for k in row.keys() if k!="geom"}
            features[key] = {"properties":props,"geometry":mapping(transform(poly,to_geo.transform,interleaved=False))}


def build(path):
    rail = (DIST/"mtr-data.js").read_text(encoding="utf-8").split("const HarbourMtrData=", 1)[1]
    stations = json.JSONDecoder().raw_decode(rail)[0]["stations"]
    terrain = json.loads((DIST/"terrain-data.json").read_bytes())
    features, landmarks = read_survey(path, stations)
    print(f"{len(features)} unique surveyed blocks around {len(stations)} stations", flush=True)
    roads = (DIST/"highway-data.js").read_text(encoding="utf-8").split("const HarbourHighwayData=",1)[1]
    station_count = len(features)
    add_roadside(path,features,json.JSONDecoder().raw_decode(roads)[0]["segments"])
    print(f"{len(features)-station_count} additional surveyed roadside blocks before district deduplication",flush=True)
    ordered = sorted(features.values(), key=lambda f: f["properties"]["OBJECTID"])
    tiles, count = bake(ordered, terrain, min_south=None, minimum_area=35)
    index, info = existing_index(terrain)
    packets = defaultdict(lambda: {"tiles":[], "chartTiles":[]})
    new_count = chart_count = 0
    for tile in tiles:
        mesh, chart = ({k:v for k,v in tile.items() if k not in ("detail","skyline")} for _ in range(2))
        seen = set()
        for layer in ("skyline", "detail"):
            geometry, ink = bytearray(), bytearray()
            for poly, height, raw in blocks(tile[layer]):
                if raw in seen:
                    continue
                seen.add(raw)
                in_terrain, in_chart = existing_views(index, info, poly, height)
                if not in_terrain:
                    geometry.extend(raw)
                    new_count += 1
                if not in_chart:
                    ink.extend(raw)
                    chart_count += 1
            mesh[layer] = base64.b64encode(geometry).decode()
            chart[layer] = base64.b64encode(ink).decode()
        if any(chart[k] or mesh[k] for k in ("skyline","detail")):
            packet = packets[tile["x"]//4500,tile["z"]//4500]
            if mesh["skyline"] or mesh["detail"]:
                packet["tiles"].append(mesh)
            packet["chartTiles"].append(chart)
    directory = DIST / "station-areas"
    directory.mkdir(exist_ok=True)
    manifest = []
    for (col,row), packet in sorted(packets.items()):
        name = f"station-{col+10}-{row+10}"
        tiles_for_chart = packet.pop("chartTiles")
        edges = list(zip(*(t["bounds"] for t in tiles_for_chart)))
        bounds = [min(edges[0]), min(edges[1]), max(edges[2]), max(edges[3])]
        packet["chart"] = shatin_paths(tiles_for_chart, max_south=None)
        encoded = json.dumps(packet,separators=(",",":")).encode()
        (directory/(name+".json")).write_bytes(encoded)
        version = sha256(encoded).hexdigest()[:12]
        manifest.append(dict(name=name, bounds=bounds, src=f"station-areas/{name}.json?v={version}"))
    content = json.dumps(dict(packets=manifest, landmarks=landmarks), separators=(",",":"), ensure_ascii=False)
    (DIST/"station-areas.js").write_bytes(("/* Building survey © HKSAR Government, Lands Department. */\n"
        "const HarbourStationAreas="+content+";\nif(typeof module!=='undefined')module.exports=HarbourStationAreas;\n").encode())
    print(f"{count} survey footprints; {new_count} additional 3D roofs, {chart_count} additional chart outlines, "
          f"{len(manifest)} local packets, {sum(map(len,landmarks.values()))} station landmark choices", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gpkg", type=Path)
    build(parser.parse_args().gpkg)
