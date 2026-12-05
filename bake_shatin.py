"""Bake Sha Tin from the Lands Department Building layer. Requires numpy, shapely and mapbox-earcut."""
import argparse
import base64
import json
import math
import struct
from collections import defaultdict
from urllib.parse import urlencode
from urllib.request import urlopen

import mapbox_earcut
import numpy as np
from shapely import set_precision
from shapely.geometry import Polygon

from bake_outdoors import DIST, build as build_chart, metres

SERVICE = "https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/MapServer/0/query"
BBOX = "114.174,22.374,114.226,22.405"


def query(**params):
    with urlopen(SERVICE + "?" + urlencode(params), timeout=60) as response:
        data = json.load(response)
    if "error" in data:
        raise RuntimeError(data["error"])
    return data


def download(bbox=BBOX, where="Shape_Area >= 110 AND TopHeight IS NOT NULL AND BaseHeight IS NOT NULL"):
    ids = sorted(query(f="json", geometry=bbox, geometryType="esriGeometryEnvelope", inSR=4326, where=where,
                       returnIdsOnly="true")["objectIds"])
    features = []
    for start in range(0, len(ids), 200):
        batch = ids[start:start + 200]
        rows = query(f="geojson", objectIds=",".join(map(str, batch)), outSR=4326,
                     outFields="OBJECTID,BuildingCSUID,BuildingBlockType,BuildingNameEN,TopHeight,BaseHeight",
                     geometryPrecision=7)["features"]
        if {f["properties"]["OBJECTID"] for f in rows} != set(batch):
            raise ValueError("Incomplete Building layer response")
        features.extend(rows)
    return sorted(features, key=lambda f: f["properties"]["BuildingCSUID"])


def polygons(geometry):
    if geometry.geom_type == "Polygon":
        yield geometry
    elif hasattr(geometry, "geoms"):
        for part in geometry.geoms:
            yield from polygons(part)


def bake(features, terrain, min_south=3390, tower_styles=None, minimum_area=100, podium_style=1, vary_towers=False):
    tiles = defaultdict(lambda: {"skyline": bytearray(), "detail": bytearray(), "bounds": []})
    cells = base64.b64decode(terrain["cells"])

    def elevation(x, z):
        # Match terrainHeight's two triangles, including the shoreline ramp.
        u = (x*.022 - terrain["x0"]) / terrain["step"]
        v = (z*.022 - terrain["z0"]) / terrain["step"]
        col, row = math.floor(u), math.floor(v)
        u -= col
        v -= row
        def sample(dx, dz):
            i = 4*((row+dz)*terrain["cols"]+col+dx)
            return (cells[i]+256*cells[i+1])*min(1, max(0, (cells[i+2]-128)/16))
        a, b, c, d = (sample(i,j) for i,j in ((0,0),(1,0),(0,1),(1,1)))
        return a+(b-a)*u+(c-a)*v if u+v<=1 else d+(c-d)*(1-u)+(b-d)*(1-v)

    count = 0
    for feature in features:
        props = feature["properties"]
        top, base = props["TopHeight"], props["BaseHeight"]
        if top <= base:
            continue
        geometry = feature["geometry"]
        parts = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
        for rings in parts:
            outlines = [[metres(p) for p in ring] for ring in rings]
            poly = Polygon(outlines[0], outlines[1:])
            # Do not overlay the pre-existing OSM buildings at the northern seam.
            if min_south is not None and poly.bounds[1] < min_south:
                continue
            if not poly.is_valid:
                poly = poly.buffer(0)
            for piece in polygons(set_precision(poly.simplify(1.1, preserve_topology=True), 1)):
                if piece.is_empty or piece.area < minimum_area:
                    continue
                rings_xy = [list(r.coords)[:-1] for r in (piece.exterior, *piece.interiors)]
                lengths = [len(r) for r in rings_xy]
                coords = np.asarray([p for ring in rings_xy for p in ring], dtype=np.int32)
                indices = mapbox_earcut.triangulate_int32(coords, np.cumsum(lengths, dtype=np.uint32))
                if not len(indices):
                    continue
                x,z = coords[:lengths[0]].mean(axis=0)
                ground = sum(elevation(px,pz) for px,pz in coords) / len(coords)
                # Include a supporting podium's height when the tower starts above grade.
                # On hills the 100 m terrain can cross a roof; preserve the surveyed wall height.
                height = max(top-base, top-ground)
                podium = props["BuildingBlockType"] == "Podium"
                style = podium_style if podium else (2 if height >= 40 else 0)
                if (not podium) and props["BuildingBlockType"]=="Tower":
                    # Named harbour towers can share a small set of illustrative palettes.
                    # Bank of China Tower and Central Plaza stay on their own styles.
                    landmark = (tower_styles or {}).get(props.get("BuildingNameEN"))
                    if landmark is not None and (style == 2 or landmark >= 7):
                        style = landmark
                    elif vary_towers and style == 2:
                        from bake_facades import style_for
                        varied = style_for(props.get("BuildingNameEN"), height)
                        if varied is not None:
                            style = varied
                layer = "skyline" if height >= 40 or (piece.area >= 3200 and height >= 7) else "detail"
                words = [round(height*10), style, len(lengths), len(coords), len(indices), *lengths,
                         *coords.ravel(), *indices]
                tile = tiles[(math.floor(x/750), math.floor(z/750))]
                tile[layer].extend(struct.pack(f"<{len(words)}h", *words))
                tile["bounds"].append([*piece.bounds, max(elevation(px,pz) for px,pz in coords)*.029+height*.022+.2])
                count += 1
    if not count:
        raise ValueError("No Sha Tin buildings in source")
    data = []
    for (col,row), tile in sorted(tiles.items()):
        edges = list(zip(*tile["bounds"]))
        data.append(dict(x=col*750+375, z=row*750+375,
                         bounds=[min(edges[0]),min(edges[1]),max(edges[2]),max(edges[3]),math.ceil(max(edges[4]))],
                         **{key:base64.b64encode(tile[key]).decode() for key in ("skyline","detail")}))
    return data, count


if __name__ == "__main__":
    from pathlib import Path
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="Reuse or save a local source snapshot")
    args = parser.parse_args()
    if args.cache and args.cache.exists():
        features = json.loads(args.cache.read_bytes())
    else:
        features = download()
        if args.cache:
            args.cache.write_bytes(json.dumps(features, separators=(",",":")).encode())
    path = DIST / "terrain-data.json"
    terrain = json.loads(path.read_bytes())
    terrain["shaTin"], count = bake(features, terrain)
    terrain["shaTinSource"] = "Building layer © HKSAR Government, Lands Department, via the CSDI Portal. https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158"
    path.write_bytes(json.dumps(terrain, separators=(",",":")).encode())
    build_chart()
    print(f"{count} surveyed Sha Tin footprints in {len(terrain['shaTin'])} tiles")
