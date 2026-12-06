"""Add OpenStreetMap land at the two existing cargo ports.

Kwai Tsing Container Terminals currently draws three quay polygons. This bake
fills the named industrial multipolygon on both the Kwai Chung and Tsing Yi
shores, then keeps every mapped quay whose footprint sits in that land, plus
OpenStreetMap building outlines on the same land. River Trade Terminal keeps
its existing yard and gains only a quay that already lies on that yard.

The Geofabrik Hong Kong extract dated 2026-12-03 is the snapshot cited in
SOURCES.txt and used by bake_harbour_shore.py. Vessel tracks, berths and
Victoria Harbour shores are left untouched. Crane and stack models stay
illustrative; this script does not move them.

    python bake_cargo_land.py path/to/hong-kong-261203.osm.pbf
"""
import json
from pathlib import Path

import osmium
from shapely import from_wkb
from shapely.geometry import LineString, Polygon, box

from bake_island_spaces import write_archive
from bake_marine import pack
from bake_cargo_scenery import cargo_scenery
from bake_outdoors import DIST

# Inner Victoria Harbour shore bake. Cargo land must stay outside it.
FRAME = box(114.118, 22.276, 114.238, 22.320)
LAND_REL = 10507292
RIVER_YARD = 257587851
KEPT_QUAYS = (1369970973, 1369970974, 1369970975)
# Separate facilities and water polygons that this batch does not draw.
EXCLUDED = {
    10599236,  # seamark harbour, includes the basin
    10599237,  # Kwai Tsing Container Basin
    15789218, 15789220, 15789221, 15789222,  # terminal lots inside the land relation
    15789560, 15789561, 15789562, 15789563, 15789564, 15789565,
    1369970977,  # Stonecutters Island Public Cargo Working Area
    667419655,  # quay on that working area, inside the shore frame
    1317078648,  # Rambler Channel Public Cargo Working Area
    1017548349,  # unnamed quay west of River Trade, not connected to it
    1017548353,  # River Trade harbour basin (water)
    589295296, 963191593,  # New Yau Ma Tei Public Cargo Working Area
}
MIN_BUILDING = 80
NOTE = ("/* Pier geometry, Victoria Harbour shore edges, cargo-terminal quays, yards and "
        "building outlines, and ferry routes © OpenStreetMap contributors. "
        "The Sheung Wan–Macau crossing follows the mapped route until it leaves the chart. "
        "Other movements are illustrative. Building heights, cranes and container stacks are illustrative. */\n")


def lonlat_geometry(geom):
    def ring(coords):
        return [[round(x, 6), round(y, 6)] for x, y in coords]
    if geom.geom_type == "LineString":
        return {"type": "LineString", "coordinates": ring(geom.coords)}
    if geom.geom_type == "Polygon":
        holes = [ring(hole.coords) for hole in geom.interiors]
        return {"type": "Polygon", "coordinates": [ring(geom.exterior.coords), *holes]}
    raise ValueError(geom.geom_type)


def local_area(points):
    area = 0
    for i in range(1, len(points)):
        x0, z0 = points[i - 1]
        x1, z1 = points[i]
        area += x0 * z1 - x1 * z0
    if points[0] != points[-1]:
        x0, z0 = points[-1]
        x1, z1 = points[0]
        area += x0 * z1 - x1 * z0
    return abs(area) / 2


def ring_points(coords, closed):
    points = pack(coords, 1)
    if closed and len(points) >= 3 and points[0] != points[-1]:
        points.append(points[0])
    return points


def frame_area(geom):
    shared = geom.intersection(FRAME)
    return 0 if shared.is_empty else shared.area


def require_outside(geom, label):
    if frame_area(geom) > 0:
        raise ValueError(f"{label} enters the Victoria Harbour shore frame")


def load_sources(pbf):
    factory = osmium.geom.WKBFactory()
    land = None
    river = None
    quays = []
    buildings = []
    for obj in osmium.FileProcessor(pbf).with_locations().with_areas():
        if obj.is_area():
            if not obj.from_way() and obj.orig_id() == LAND_REL:
                tags = dict(obj.tags)
                if tags.get("landuse") != "industrial" or tags.get("name:en") != "Kwai Tsing Container Terminals":
                    raise ValueError(f"Relation {LAND_REL} is not the named Kwai Tsing industrial land")
                land = from_wkb(factory.create_multipolygon(obj))
                if not land.is_valid:
                    land = land.buffer(0)
            if obj.tags.get("building") and obj.tags.get("building") != "bridge":
                try:
                    geom = from_wkb(factory.create_multipolygon(obj))
                except RuntimeError:
                    continue
                if not geom.is_valid:
                    geom = geom.buffer(0)
                if geom.is_empty:
                    continue
                minx, miny, maxx, maxy = geom.bounds
                if maxx < 114.10 or minx > 114.15 or maxy < 22.31 or miny > 22.36:
                    continue
                buildings.append((obj.from_way(), obj.orig_id(), geom, dict(obj.tags)))
            continue
        if not obj.is_way() or not obj.nodes or not obj.nodes[0].location.valid():
            continue
        coords = [(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
        if obj.id == RIVER_YARD:
            tags = dict(obj.tags)
            if tags.get("name:en") != "River Trade Terminal" or tags.get("landuse") != "industrial":
                raise ValueError("River Trade yard tags changed in the extract")
            river = Polygon(coords)
            if not river.is_valid:
                river = river.buffer(0)
        if obj.tags.get("man_made") == "quay" and len(coords) >= 2:
            if obj.is_closed() and len(coords) >= 4:
                geom = Polygon(coords)
                if not geom.is_valid:
                    geom = geom.buffer(0)
            else:
                geom = LineString(coords)
            quays.append((obj.id, geom))
    if land is None or river is None or land.is_empty or river.is_empty:
        raise ValueError("Kwai Tsing land or the River Trade yard is missing from the extract")
    return land, river, quays, buildings


def covered_fraction(geom, mask):
    shared = geom.intersection(mask)
    if geom.geom_type == "LineString":
        return 0 if geom.length == 0 else shared.length / geom.length
    if geom.area == 0:
        return 0
    return shared.area / geom.area


def select(land, river, quays, buildings):
    kwai_quays = []
    river_quays = []
    for oid, geom in quays:
        if oid in EXCLUDED:
            continue
        if frame_area(geom) > 0:
            continue
        kwai_frac = covered_fraction(geom, land)
        river_frac = covered_fraction(geom, river)
        if kwai_frac >= .5:
            require_outside(geom, f"quay {oid}")
            kwai_quays.append((oid, geom))
        elif river_frac >= .5:
            require_outside(geom, f"quay {oid}")
            river_quays.append((oid, geom))
    kwai_quays.sort(key=lambda item: item[0])
    river_quays.sort(key=lambda item: item[0])
    if set(KEPT_QUAYS) - {oid for oid, _geom in kwai_quays}:
        raise ValueError("The three existing Kwai Tsing quays are no longer inside the terminal land")
    kept = []
    for from_way, oid, geom, tags in buildings:
        if oid in EXCLUDED or frame_area(geom) > 0:
            continue
        parts = [part for part in (geom.geoms if geom.geom_type == "MultiPolygon" else [geom])
                 if part.geom_type == "Polygon" and part.area > 0 and covered_fraction(part, land) >= .6
                 and frame_area(part) == 0]
        for part in parts:
            require_outside(part, f"building {oid}")
            kept.append((from_way, oid, part, tags))
    relations = [part for from_way, _oid, part, _tags in kept if not from_way]
    chosen = []
    for from_way, oid, part, tags in kept:
        if from_way and any(other.intersection(part).area > .8 * part.area for other in relations):
            continue
        chosen.append((from_way, oid, part, tags))
    chosen.sort(key=lambda item: (0 if item[0] else 1, item[1]))
    return kwai_quays, river_quays, chosen


def facility(kind, geom):
    closed = geom.geom_type == "Polygon"
    coords = list(geom.exterior.coords) if closed else list(geom.coords)
    points = ring_points(coords, closed)
    if len(points) < (4 if closed else 2):
        return None
    if closed and local_area(points) < (MIN_BUILDING if kind == "building" else 30):
        return None
    record = [kind, closed, points]
    holes = []
    if closed:
        for hole in geom.interiors:
            ring = ring_points(list(hole.coords), True)
            if len(ring) >= 4 and local_area(ring) >= MIN_BUILDING:
                holes.append(ring)
        if holes:
            record.append(holes)
    return record


def bake(pbf):
    land, river, quays, buildings = load_sources(pbf)
    kwai_quays, river_quays, chosen = select(land, river, quays, buildings)
    data_path = DIST / "marine-data.js"
    text = data_path.read_text(encoding="utf-8")
    data = json.loads(text[text.index("{"):text.rindex("}") + 1])
    frozen = json.dumps(data, separators=(",", ":"), ensure_ascii=False)

    land_parts = [part for part in (land.geoms if land.geom_type == "MultiPolygon" else [land])
                  if part.geom_type == "Polygon" and part.area > 0]
    land_parts.sort(key=lambda part: part.bounds[0])
    for part in land_parts:
        require_outside(part, "Kwai Tsing land")
    require_outside(river, "River Trade yard")

    features = []
    manifest = []

    def emit(site, kind, oid, osm_type, added, geom, record):
        if record is None:
            return False
        features.append({"type": "Feature", "properties": {
            "site": site, "kind": kind, "osm_id": oid if osm_type == "way" else -oid,
            "osm_type": osm_type, "added": added}, "geometry": lonlat_geometry(geom)})
        manifest.append((site, kind, oid, added, record))
        return True

    kwai = []
    for part in land_parts:
        record = facility("yard", part)
        if not emit("kwai-tsing", "yard", LAND_REL, "relation", True, part, record):
            raise ValueError("Kwai Tsing land did not survive simplification")
        kwai.append(record)
    for oid, geom in kwai_quays:
        record = facility("quay", geom)
        if emit("kwai-tsing", "quay", oid, "way", oid not in KEPT_QUAYS, geom, record):
            kwai.append(record)
    for from_way, oid, geom, _tags in chosen:
        record = facility("building", geom)
        if emit("kwai-tsing", "building", oid, "way" if from_way else "relation", True, geom, record):
            kwai.append(record)
    river_facilities = []
    river_record = facility("yard", river)
    if not emit("river-trade", "yard", RIVER_YARD, "way", False, river, river_record):
        raise ValueError("River Trade yard did not survive simplification")
    river_facilities.append(river_record)
    for oid, geom in river_quays:
        record = facility("quay", geom)
        if emit("river-trade", "quay", oid, "way", True, geom, record):
            river_facilities.append(record)

    if sum(item[1] == "yard" for item in manifest if item[0] == "kwai-tsing") != 2:
        raise ValueError("Kwai Tsing should keep two land parts, one on each shore")
    if sum(item[1] == "quay" for item in manifest if item[0] == "kwai-tsing") < len(KEPT_QUAYS) + 6:
        raise ValueError("Too few Kwai Tsing quays were kept")
    if sum(item[1] == "building" for item in manifest if item[0] == "kwai-tsing") < 20:
        raise ValueError("Kwai Tsing building outlines are missing")
    if [item[1] for item in manifest if item[0] == "river-trade"] != ["yard", "quay"]:
        raise ValueError("River Trade should stay one yard plus one quay")
    if any(item[2] in EXCLUDED for item in manifest):
        raise ValueError("An excluded feature was emitted")

    data["facilities"]["kwai-tsing"] = kwai
    data["facilities"]["river-trade"] = river_facilities
    data["cargoScenery"] = cargo_scenery(data)
    fresh = json.loads(frozen)
    for key in ("ferries", "calls", "water", "shores"):
        if data[key] != fresh[key]:
            raise ValueError(f"{key} changed")
    for site, features_before in fresh["facilities"].items():
        if site not in ("kwai-tsing", "river-trade") and data["facilities"][site] != features_before:
            raise ValueError(f"{site} facilities changed")
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    data_path.write_text(NOTE + "const HarbourMarineData=" + body
                         + ";\nif(typeof module!=='undefined')module.exports=HarbourMarineData;\n",
                         encoding="utf-8")
    write_archive({"type": "FeatureCollection", "features": features},
                  "cargo-port-land.geojson",
                  "Kwai Tsing Container Terminals and River Trade Terminal quays, yards and building outlines.")
    print(summarise(manifest, land_parts, river))


def summarise(manifest, land_parts, river):
    lines = []
    for site in ("kwai-tsing", "river-trade"):
        rows = [item for item in manifest if item[0] == site]
        lines.append(site)
        for kind in ("yard", "quay", "building"):
            group = [item for item in rows if item[1] == kind]
            if not group:
                continue
            area = 0
            for _site, _kind, _oid, _added, record in group:
                if record[1]:
                    area += local_area(record[2])
            added = sum(item[3] for item in group)
            ids = sorted({item[2] for item in group})
            lines.append(f"  {kind}: {len(group)} ({added} added) area {round(area)} m² ids {ids}")
    west, east = land_parts
    lines.append(f"  tsing yi bounds {[round(v, 5) for v in west.bounds]} area {round(west.area * 110800 * 102600)} m²")
    lines.append(f"  kwai chung bounds {[round(v, 5) for v in east.bounds]} area {round(east.area * 110800 * 102600)} m²")
    lines.append(f"  river yard bounds {[round(v, 5) for v in river.bounds]}")
    return "\n".join(lines)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    bake(parser.parse_args().pbf)
