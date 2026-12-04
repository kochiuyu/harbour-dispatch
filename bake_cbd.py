"""Build the shared 2D and 3D district footprints from the Lands Department survey."""
import argparse
import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import URLError

from bake_shatin import DIST, bake, download
from bake_outdoors import shatin_paths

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


def build(cache):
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
    # Apply illustrative facade treatments only to named survey tower blocks.
    tower_styles = dict.fromkeys(("One International Finance Centre", "Two International Finance Centre",
                                  "International Commerce Centre", "One Island East", "One Taikoo Place",
                                  "Two Taikoo Place"), 4)
    tower_styles.update({"Bank of China Tower": 5, "Central Plaza": 6})
    tower_styles.update(dict.fromkeys(("Hong Kong International Airport Terminal 1",
                                      "Hong Kong International Airport Terminal 2", "Central Concourse",
                                      "Northwest Concourse", "Southwest Concourse", "Midfield Concourse",
                                      "T1 Midfield Concourse"), 7))
    tower_styles.update({"Kai Tak Stadium": 8, "Hong Kong Coliseum": 9})
    # Some windows straddle existing CBDs. Keep one mesh per surveyed block across packets.
    seen = set()
    for region, windows in [("cbd", DISTRICTS), ("airport", AIRPORT), ("kowloon", KOWLOON)]:
        with ThreadPoolExecutor(max_workers=3) as pool:
            features = {f["properties"]["OBJECTID"]: f for rows in pool.map(district, windows.items()) for f in rows}
        # The Tsim Sha Tsui window crosses Hung Hom Station. Keep the entire
        # Coliseum in the Hung Hom packet so its close-up can load independently.
        if region == "cbd":
            features = {k: f for k, f in features.items()
                        if (f["properties"].get("BuildingNameEN") or "").casefold() != "hong kong coliseum"}
        rows = [features[k] for k in sorted(features.keys() - seen)]
        seen.update(features)
        tiles, count = bake(rows, terrain, min_south=None, tower_styles=tower_styles)
        packet = {"source": "Building layer © HKSAR Government, Lands Department, via CSDI",
                  "sourceURL": "https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158",
                  "tiles": tiles, "chart": shatin_paths(tiles, max_south=None)}
        (DIST / (region + "-buildings.json")).write_bytes(json.dumps(packet, separators=(",", ":")).encode())
        print(f"{region}: {count} mapped footprints in {len(tiles)} tiles", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    build(parser.parse_args().cache)
