"""Add the WestK concert ground and two pet enclosures to the recreation packet."""
import argparse
import json
from pathlib import Path

from shapely.geometry import Point, Polygon, mapping
from shapely.ops import unary_union

from bake_island_spaces import write_archive
from bake_outdoors import DIST, line, metres
from bake_statue_square import local_rows

WINDOW = [(114.154, 22.300, 114.161, 22.306)]
SITES = {
    "west-kowloon-wonderland": [(1058420040, "concert-ground")],
    "west-kowloon-dog-park": [(640754024, "dog-lawn"), (1262589444, "dog-runway")],
}


def bake(rows):
    ways = {r["id"]: r for r in rows if not r["n"]}
    packet = DIST / "recreation-data.js"
    prefix = "const HarbourRecreationData="
    data = json.loads(packet.read_text(encoding="utf-8").splitlines()[0][len(prefix):-1])
    features = []
    for key, parts in SITES.items():
        shapes, areas = [], []
        for way_id, kind in parts:
            shape = Polygon(ways[way_id]["c"])
            assert shape.is_valid
            shapes.append(shape)
            areas.append([kind, [line(shape.exterior.coords)]])
            features.append({"type": "Feature", "properties": {"site": key, "kind": kind, "osm_way": way_id},
                             "geometry": mapping(shape)})
        outline = unary_union(shapes)
        west, south, east, north = outline.bounds
        trees = [[*metres(row["c"][0]), "broadleaf"] for row in rows if row["n"]
                 and row["t"].get("natural") == "tree" and outline.covers(Point(row["c"][0]))]
        if key == "west-kowloon-dog-park":
            # Approximate individual crowns along the west gate from the Lands Department orthophoto.
            margin_trees = [(-4807,14525),(-4804,14518),(-4801,14512),(-4796,14506),
                            (-4792,14502),(-4787,14496),(-4784,14488),(-4776,14477),
                            (-4776,14463),(-4771,14456),(-4766,14449),(-4761,14443),
                            (-4754,14438),(-4744,14440),(-4737,14447)]
            trees.extend([[x,z,"broadleaf"] for x,z in margin_trees
                          if all((x-tx)**2+(z-tz)**2 > 16 for tx,tz,_ in trees)])
        data[key] = {"areas": areas, "lines": [], "points": [], "trees": trees,
                     "bounds": [*metres((west,north)), *metres((east,south))]}
    packet.write_bytes((prefix+json.dumps(data,separators=(",",":"))+
                        ";\nif(typeof module!=='undefined')module.exports=HarbourRecreationData;\n").encode())
    write_archive({"type":"FeatureCollection","features":features}, "west-kowloon-venues.geojson",
                  "Mapped Wonderland event ground and the two WestK Pet Club enclosures.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    args = parser.parse_args()
    bake(local_rows(args.pbf, WINDOW))
