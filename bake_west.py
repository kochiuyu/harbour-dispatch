"""Build western New Territories district packets from the public Building survey and OSM."""
import argparse
import json
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import box, mapping
from shapely.ops import unary_union

from bake_cbd import public_spaces, read_geopackage
from bake_island_spaces import write_archive
from bake_outdoors import DIST, shatin_paths
from bake_shatin import bake

# Keep the smaller roofs in the old market at Kam Tin. Windows in the same
# packet may overlap, so identify survey records by their persistent block ID.
WINDOWS = {
    "yuen-long": [
        ("114.013,22.434,114.043,22.452", 110),
        ("113.992,22.445,114.012,22.470", 110),  # Tin Shui Wai
        ("114.056,22.435,114.069,22.445", 28),   # Kam Tin
    ],
    "tuen-mun": [
        ("113.963,22.381,113.985,22.412", 110),
        ("113.957,22.369,113.979,22.385", 110),
    ],
    "tsuen-wan": [
        ("114.103,22.363,114.125,22.378", 110),
        ("114.096,22.346,114.112,22.363", 110),  # Tsing Yi
    ],
}
PARKS = {"Yuen Long Park", "Yuen Long Stadium", "Tin Shui Wai Park", "Tin Shui Wai Sports Ground",
         "Kam Tin Po Tei Playground", "Tuen Mun Park", "Wu Shan Riverside Park", "Tuen Mun Riverside Garden",
         "Tsuen Wan Park", "Tsing Yi Park"}
RIVERS = {"San Pui River", "Tuen Mun River", "South Kam Tin River", "North Kam Tin River"}
SPORTS = {"soccer":"pitch", "basketball":"hardcourt", "tennis":"tennis", "athletics":"running-track"}


def mapped_spaces(pbf):
    extents = {k: unary_union([box(*map(float, bounds.split(","))) for bounds, _ in windows])
               for k, windows in WINDOWS.items()}
    candidates = {k: [] for k in WINDOWS}
    factory = osmium.geom.WKBFactory()
    stream = osmium.FileProcessor(pbf).with_locations().with_areas()
    for obj in stream.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA | osmium.osm.WAY)):
        tags = obj.tags
        name = tags.get("name:en") or ""
        park_only = False
        if obj.is_area():
            if name in PARKS and not tags.get("building"):
                kind = "park"
            elif name == "Tuen Mun Ferry Terminal" and tags.get("man_made") == "pier":
                kind = "pier"
            elif tags.get("natural") == "water" or tags.get("waterway") == "riverbank":
                kind, park_only = "water", name not in RIVERS
            elif tags.get("leisure") in ("pitch", "track"):
                kind = SPORTS.get((tags.get("sport") or "").split(";")[0])
                if not kind:
                    continue
                park_only = True
            else:
                continue
            ring = next(iter(obj.outer_rings()), None)
            if ring is None:
                continue
            start = ring[0]
        else:
            if tags.get("railway") == "light_rail" and not tags.get("service"):
                kind = "light-rail"
            elif tags.get("highway") in ("footway", "path", "pedestrian"):
                kind, park_only = "path", True
            else:
                continue
            if len(obj.nodes) < 2 or tags.get("area") == "yes" or tags.get("tunnel") == "yes":
                continue
            start = obj.nodes[0]
        if not start.location.valid() or not (113.92 < start.lon < 114.15 and 22.32 < start.lat < 22.50):
            continue
        geom = from_wkb(factory.create_multipolygon(obj) if obj.is_area() else factory.create_linestring(obj))
        for key, extent in extents.items():
            if extent.intersects(geom):
                candidates[key].append((kind, name, geom.intersection(extent), park_only))

    found = {name for rows in candidates.values() for kind, name, _, _ in rows if kind == "park"}
    if not PARKS <= found:
        raise ValueError(f"Missing recreation grounds: {PARKS - found}")
    result = {}
    for key, rows in candidates.items():
        parks = unary_union([g for kind, _, g, _ in rows if kind == "park"])
        features = []
        # Draw park grounds before their individual water and sports surfaces.
        for kind, name, geom, park_only in sorted(rows, key=lambda row: row[0] != "park"):
            if park_only:
                geom = geom.intersection(parks)
            expected = "LineString" if kind in ("path", "light-rail") else "Polygon"
            for part in getattr(geom, "geoms", [geom]):
                if part.is_empty or part.geom_type != expected:
                    continue
                features.append({"type":"Feature","properties":{"kind":kind,"name":name,"district":key},
                                 "geometry":mapping(part.simplify(.000009))})
        result[key] = features
    return result


def build(gpkg, pbf):
    spaces = mapped_spaces(pbf)
    terrain = json.loads((DIST / "terrain-data.json").read_bytes())
    for name, windows in WINDOWS.items():
        features = {}
        for bounds, threshold in windows:
            rows = read_geopackage(gpkg, bounds, minimum_area=threshold)
            features.update((f["properties"]["BuildingCSUID"], f) for f in rows)
        rows = sorted(features.values(), key=lambda f: f["properties"]["OBJECTID"])
        tiles, count = bake(rows, terrain, min_south=None, minimum_area=min(n for _, n in windows)-5,
                            tower_styles={"Aviary Pagoda": 11})
        packet = {"source": "Building layer © HKSAR Government, Lands Department, via CSDI",
                  "sourceURL": "https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158",
                  "tiles": tiles, "chart": shatin_paths(tiles, max_south=None), "spaces": public_spaces(spaces[name])}
        (DIST / (name+"-buildings.json")).write_bytes(json.dumps(packet, separators=(",", ":")).encode())
        print(name, count, "building footprints,", len(spaces[name]), "mapped public features", flush=True)
    archive = {"type":"FeatureCollection","features":[f for features in spaces.values() for f in features]}
    write_archive(archive, "western-new-territories-public-spaces.geojson",
                  "Public parks, playing fields, park paths, waterways, ferry pier and Light Rail alignments.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gpkg", type=Path)
    parser.add_argument("pbf", type=Path)
    args = parser.parse_args()
    build(args.gpkg, args.pbf)
