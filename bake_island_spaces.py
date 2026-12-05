"""Refresh the island parks, tram tracks and public ferry piers in the downloadable map archive."""
import argparse
import io
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import osmium
from shapely import from_wkb
from shapely.geometry import Polygon, box, mapping
from shapely.ops import unary_union

from bake_outdoors import DIST

NAME = "hong-kong-island-public-spaces.geojson"
PARKS = {"Victoria Park", "Hong Kong Park", "Cyberport Waterfront Park", "Happy Valley Racecourse",
         "North Point Promenade (Phase I)", "North Point Ferry Concourse Promenade"}
PIERS = {"North Point (West) Ferry Pier", "North Point (East) Ferry Pier", "Tong Shui Road Pier"}


def extract(pbf):
    factory = osmium.geom.WKBFactory()
    parks, piers, fields, paths, trams = [], [], [], [], []
    for obj in osmium.FileProcessor(pbf).with_locations().with_areas().with_filter(
            osmium.filter.EntityFilter(osmium.osm.AREA | osmium.osm.WAY)):
        tags = obj.tags
        name = tags.get("name:en") or ""
        if obj.is_area():
            leisure = tags.get("leisure")
            if name not in PARKS | PIERS and leisure not in ("pitch", "track", "playground"):
                continue
            node = next(iter(obj.outer_rings()))[0]
        else:
            if tags.get("railway") != "tram" and tags.get("highway") not in ("footway", "path", "pedestrian"):
                continue
            if not len(obj.nodes) or tags.get("area") == "yes" or tags.get("tunnel") == "yes":
                continue
            node = obj.nodes[0]
        if not node.location.valid() or not (114.11 < node.lon < 114.218 and 22.25 < node.lat < 22.302):
            continue
        if obj.is_way():
            line = from_wkb(factory.create_linestring(obj))
            if tags.get("railway") == "tram":
                trams.append(line)
            else:
                paths.append(line)
            continue
        geom = from_wkb(factory.create_multipolygon(obj))
        if name in PARKS:
            parks.append(("park", name, geom))
        elif name in PIERS:
            piers.append(("pier", name, geom))
        else:
            sport = (tags.get("sport") or "").split(";")[0]
            kind = {"tennis":"tennis", "soccer":"pitch", "rugby":"pitch", "field_hockey":"pitch",
                    "horse_racing":"racecourse", "basketball":"hardcourt"}.get(sport)
            if not kind and leisure == "playground":
                kind = "pitch"
            if kind:
                fields.append((kind, name, geom))
    if {p[1] for p in parks} != PARKS or {p[1] for p in piers} != PIERS:
        raise ValueError("Incomplete public park or ferry pier geometry")
    # The racecourse multipolygon excludes its infield. Include those sports
    # facilities in the selection while keeping the track's surveyed opening.
    park_extent = unary_union([Polygon(part.exterior) for _, _, g in parks for part in g.geoms])
    walking = unary_union([g for _, n, g in parks if n != "Happy Valley Racecourse"])
    result = []

    def emit(kind, name, geom):
        if geom.geom_type.startswith("Multi") or geom.geom_type == "GeometryCollection":
            for part in geom.geoms:
                emit(kind, name, part)
        elif geom.geom_type in ("Polygon", "LineString") and not geom.is_empty:
            result.append({"type":"Feature", "properties":{"kind":kind, "name":name},
                           "geometry":mapping(geom.simplify(.000009, preserve_topology=True))})

    for item in parks + piers:
        emit(*item)
    for kind, name, geom in fields:
        if park_extent.covers(geom.representative_point()):
            emit(kind, name, geom)
    for geom in paths:
        if geom.intersects(walking):
            emit("path", "", geom.intersection(walking))
    # The public street tram alignment includes the Happy Valley and North Point loops.
    extent = box(114.12, 22.264, 114.209, 22.296)
    for geom in trams:
        emit("tram", "", geom.intersection(extent))
    return {"type":"FeatureCollection","features":result}


def write_archive(features, name=NAME, description="Public parks, recreation grounds, tram tracks and piers."):
    archive = DIST / "harbour-map-data.zip"
    output = io.BytesIO()
    with ZipFile(archive) as original, ZipFile(output, "w", ZIP_DEFLATED) as dest:
        for entry in original.infolist():
            if entry.filename == name:
                continue
            content = original.read(entry)
            if entry.filename == "SOURCES.txt":
                lines = [s for s in content.decode().splitlines() if not s.startswith(name + ":")]
                lines.append(name + ": " + description + " "
                             "© OpenStreetMap contributors, ODbL 1.0. Geofabrik Hong Kong extract, 2026-12-03.")
                content = ("\n".join(lines) + "\n").encode()
            dest.writestr(entry, content)
        dest.writestr(ZipInfo(name, (2026,12,3,0,0,0)), json.dumps(features, separators=(",",":")).encode(),
                      compress_type=ZIP_DEFLATED)
    archive.write_bytes(output.getvalue())


def refresh_island_packet(features):
    """Replace island grounds only. The surveyed roofs stay as they are."""
    from bake_cbd import public_spaces
    path = DIST / "island-buildings.json"
    packet = json.loads(path.read_text(encoding="utf-8"))
    packet["spaces"] = public_spaces(features["features"])
    path.write_text(json.dumps(packet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return packet["spaces"]


def park_report(features, name):
    from shapely.geometry import shape
    grounds = [shape(feature["geometry"]) for feature in features
               if feature["properties"].get("kind") == "park" and feature["properties"].get("name") == name]
    if not grounds:
        return {name: "missing"}
    ground = unary_union(grounds)
    counts = {}
    for feature in features:
        kind = feature["properties"].get("kind")
        geom = shape(feature["geometry"])
        if kind == "path":
            hit = geom.intersects(ground)
        elif feature["properties"].get("name") == name:
            hit = True
        else:
            hit = ground.covers(geom.representative_point())
        if hit:
            counts[kind] = counts.get(kind, 0) + 1
    return {name: counts}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path, help="Geofabrik Hong Kong .osm.pbf extract")
    packet = extract(parser.parse_args().pbf)
    write_archive(packet)
    spaces = refresh_island_packet(packet)
    print(len(packet["features"]), "mapped areas and line segments")
    print(json.dumps(park_report(packet["features"], "Hong Kong Park"), ensure_ascii=False))
    print("island packet",
          sum(1 for kind, _rings in spaces["areas"] if kind == "park"), "parks",
          sum(1 for kind, _points in spaces["paths"] if kind == "path"), "paths")
