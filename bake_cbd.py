"""Build the shared 2D and 3D district footprints from the Lands Department survey."""
import argparse
import json
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import URLError
from zipfile import ZipFile

from bake_shatin import DIST, bake, download
from bake_outdoors import line, shatin_paths

DISTRICTS = {
    "central-admiralty": "114.145,22.273,114.171,22.291",
    "wan-chai": "114.168,22.271,114.184,22.286",
    "quarry-bay": "114.208,22.281,114.219,22.291",
    "tsim-sha-tsui": "114.159,22.291,114.183,22.306",
    "west-kowloon": "114.154,22.298,114.169,22.313",
    "kowloon-bay": "114.201,22.315,114.218,22.329",
    "kwun-tong": "114.212,22.304,114.230,22.319",
}

KOWLOON = {
    "sham-shui-po": "114.151,22.325,114.171,22.336",
    "yau-ma-tei-mong-kok": "114.162,22.304,114.177,22.328",
    "hung-hom": "114.176,22.298,114.197,22.318",
    "kowloon-city-kai-tak": "114.180,22.316,114.205,22.335",
}

AIRPORT = {
    "passenger-terminals": "113.924,22.308,113.945,22.324",
    "midfield-halls": "113.914,22.305,113.923,22.329",
    "skycity": "113.938,22.315,113.947,22.325",
}

ISLAND = {
    "causeway-bay-tin-hau": "114.177,22.273,114.197,22.288",
    "fortress-hill-north-point": "114.187,22.281,114.213,22.296",
    "cyberport-pok-fu-lam": "114.122,22.252,114.141,22.269",
    "happy-valley": "114.177,22.261,114.194,22.275",
    "kennedy-town-sai-ying-pun": "114.121,22.277,114.147,22.292",
    "aberdeen-harbour": "114.143,22.241,114.168,22.255",
}

def public_spaces(features):
    from shapely.geometry import Polygon
    from math import hypot
    areas, paths = [], []
    for feature in features:
        kind = feature["properties"]["kind"]
        geometry = feature["geometry"]
        if geometry["type"] == "Polygon":
            rings = [line(coords) for coords in geometry["coordinates"]]
            if len(rings[0]) >= 4:
                areas.append([kind, [r for r in rings if len(r) >= 4]])
                if kind == "tennis":
                    # Orient the doubles court to its mapped playing surface.
                    surface = Polygon(rings[0], rings[1:])
                    a,b,c,*_ = surface.minimum_rotated_rectangle.exterior.coords
                    ux,uz = b[0]-a[0],b[1]-a[1]
                    vx,vz = c[0]-b[0],c[1]-b[1]
                    length,width = hypot(ux,uz),hypot(vx,vz)
                    if length < width:
                        ux,uz,vx,vz,length,width = vx,vz,ux,uz,width,length
                    if 22 <= length <= 39 and 10 <= width <= 20:
                        x,z = surface.centroid.coords[0]
                        def spot(u,v):
                            return [round(x+u*ux/length+v*vx/width,1), round(z+u*uz/length+v*vz/width,1)]
                        end,side = min(11.89,length/2-.3),min(5.49,width/2-.3)
                        court = [[(-end,-side),(end,-side),(end,side),(-end,side),(-end,-side)],
                                 [(0,-side),(0,side)], [(-6.4,-4.1),(-6.4,4.1),(6.4,4.1),(6.4,-4.1),(-6.4,-4.1)],
                                 [(-6.4,0),(6.4,0)]]
                        paths.extend(["court-line",[spot(u,v) for u,v in stroke]] for stroke in court)
        else:
            points = line(geometry["coordinates"])
            if len(points) > 1:
                paths.append([kind, points])
    return {"source":"© OpenStreetMap contributors, ODbL 1.0", "areas":areas, "paths":paths}


def read_geopackage(path, bbox, minimum_area=110):
    from pyproj import Transformer
    from shapely import from_wkb, transform
    from shapely.geometry import box, mapping

    bounds = tuple(map(float, bbox.split(",")))
    region = box(*bounds)
    local = Transformer.from_crs(4326, 2326, always_xy=True)
    wgs84 = Transformer.from_crs(2326, 4326, always_xy=True)
    west, south, east, north = local.transform_bounds(*bounds)
    sql = """SELECT OBJECTID, BuildingCSUID, BuildingBlockType, BuildingNameEN, TopHeight, BaseHeight, geom
             FROM Building JOIN rtree_Building_geom r ON Building.id=r.id
             WHERE r.maxx>=? AND r.minx<=? AND r.maxy>=? AND r.miny<=?
             AND Shape_Area>=? AND TopHeight>BaseHeight"""
    rows = []
    with sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True) as db:
        db.row_factory = sqlite3.Row
        for row in db.execute(sql, (west, east, south, north, minimum_area)):
            props = dict(row)
            data = props.pop("geom")
            # OGC GeoPackage header followed by its optional envelope and WKB.
            header = 8 + (0, 32, 48, 48, 64)[(data[3] >> 1) & 7]
            geometry = transform(from_wkb(data[header:]), wgs84.transform, interleaved=False)
            if geometry.intersects(region):
                rows.append({"properties":props, "geometry":mapping(geometry)})
    if not rows:
        raise ValueError("No surveyed buildings found in " + bbox)
    return rows


def build(cache, island_gpkg=None):
    cache.mkdir(parents=True, exist_ok=True)

    def district(item):
        name, bbox = item
        path = cache / (name + ".json")
        if not path.exists():
            for attempt in range(3):
                try:
                    rows = download(bbox, "Shape_Area >= 110 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL")
                    break
                except (URLError, TimeoutError):
                    if attempt == 2:
                        raise
                    time.sleep(2**attempt)
            tmp = path.with_suffix(".part")
            tmp.write_bytes(json.dumps(rows, separators=(",", ":")).encode())
            tmp.replace(path)
        features = json.loads(path.read_bytes())
        if not features:
            raise ValueError("Empty survey for " + name)
        print(f"{name}: {len(features)} survey records", flush=True)
        return features

    terrain = json.loads((DIST / "terrain-data.json").read_bytes())
    # Illustrative facade treatments. Styles 5 and 6 stay unique to the two named towers.
    # Other tall named towers are varied in bake_facades.style_for so the waterfront
    # is not one repeated fin pattern. HSBC Main Building, the Palace Museum and the
    # Convention and Exhibition Centre are pinned there too. These are not measured facade drawings.
    tower_styles = {
        "One International Finance Centre": 4,
        "Two International Finance Centre": 4,
        "Bank of China Tower": 5,
        "Central Plaza": 6,
    }
    tower_styles.update(dict.fromkeys(("Hong Kong International Airport Terminal 1",
                                      "Hong Kong International Airport Terminal 2", "Central Concourse",
                                      "Northwest Concourse", "Southwest Concourse", "Midfield Concourse",
                                      "T1 Midfield Concourse"), 7))
    tower_styles.update({"Kai Tak Stadium": 8, "Hong Kong Coliseum": 9})
    tower_styles.update(dict.fromkeys(("Cyberport 1", "Cyberport 2", "Cyberport 3",
                                      "The Arcade Cyberport", *("Cyberport 3 " + c + " Core" for c in "ABCDEF")), 10))
    # Some windows straddle existing CBDs. Keep one mesh per surveyed block across packets.
    seen = set()
    for region, windows in [("cbd", DISTRICTS), ("airport", AIRPORT), ("kowloon", KOWLOON), ("island", ISLAND)]:
        with ThreadPoolExecutor(max_workers=3) as pool:
            datasets = (pool.map(lambda bbox: read_geopackage(island_gpkg, bbox), windows.values())
                        if region == "island" and island_gpkg else pool.map(district, windows.items()))
            features = {f["properties"]["BuildingCSUID"]: f for rows in datasets for f in rows}
        # The Tsim Sha Tsui window crosses Hung Hom Station. Keep the entire
        # Coliseum in the Hung Hom packet so its close-up can load independently.
        if region == "cbd":
            features = {k: f for k, f in features.items()
                        if (f["properties"].get("BuildingNameEN") or "").casefold() != "hong kong coliseum"}
        rows = sorted((features[k] for k in features.keys() - seen), key=lambda f: f["properties"]["OBJECTID"])
        seen.update(features)
        harbour = region != "airport"
        tiles, count = bake(rows, terrain, min_south=None, tower_styles=tower_styles,
                            podium_style=3 if harbour else 1, vary_towers=harbour)
        packet = {"source": "Building layer © HKSAR Government, Lands Department, via CSDI",
                  "sourceURL": "https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158",
                  "tiles": tiles, "chart": shatin_paths(tiles, max_south=None)}
        if region == "island":
            with ZipFile(DIST / "harbour-map-data.zip") as archive:
                packet["spaces"] = public_spaces(json.loads(archive.read("hong-kong-island-public-spaces.geojson"))["features"])
        (DIST / (region + "-buildings.json")).write_bytes(json.dumps(packet, separators=(",", ":")).encode())
        print(f"{region}: {count} mapped footprints in {len(tiles)} tiles", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--island-gpkg", type=Path, help="Use the official Lands Department Building GeoPackage for the island")
    args = parser.parse_args()
    build(args.cache, args.island_gpkg)
