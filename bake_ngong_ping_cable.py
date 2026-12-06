"""Bake the mapped Ngong Ping 360 cable as a sights overlay.

The plateau packet already has Ngong Ping's roofs. This pass does not rebake
them, does not add a Lantau building packet, and does not invent cabins.
Geometry comes only from the pinned Geofabrik Hong Kong extract. Features the
extract does not carry are omitted. A second terminal outline is not drawn
when the agreed station way is already present.

    python bake_ngong_ping_cable.py /tmp/harbour-detail-cache/hong-kong-261203.osm.pbf
"""
import json
import math
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point, Polygon

from bake_outdoors import DIST, metres

# Corridor that covers both terminals and both angle stations, with a small pad.
CORRIDOR = (113.8994, 22.2544, 113.9405, 22.2937)
WAY_ID = 26351045
ROUTE_IDS = (6587868, 6587869)
TERMINAL_IDS = {
    103947139: "ngong-ping-terminal",
    26321659: "tung-chung-terminal",
}
ANGLE_IDS = {
    107670304: "nei-lak-shan",
    102141136: "airport-island",
}
TOWN_NODE = 10092247248
TITLE_NODE = 5093611288
# Ocean Park holds the cable 6 m above a station. The same illustrative
# clearance is used where the extract has no tower height.
STATION_CLEARANCE = 6
HANS = {
    "昂坪纜車站": "昂坪缆车站",
    "彌勒山轉向站": "弥勒山转向站",
    "昂坪纜車": "昂坪缆车",
    "昂坪": "昂坪",
    "昂坪360": "昂坪360",
    "東涌纜車站": "东涌缆车站",
    "機場島轉向站": "机场岛转向站",
    "彌勒山": "弥勒山",
    "機場島": "机场岛",
}
FORBIDDEN = ("強平", "强平")
TOWN_DETAIL = (
    "Ngong Ping is the plateau village beside Tian Tan Buddha and Po Lin Monastery. "
    "The mapped cable car terminal is here."
)
TUNG_CHUNG_DETAIL = (
    "Tung Chung meets the lower terminal of the mapped Ngong Ping Cable Car. "
    "The line climbs from here to Ngong Ping. Cabins are not simulated on this line."
)


def tags_of(obj):
    return {tag.k: tag.v for tag in obj.tags}


def hans(tags, fallback=""):
    for key in ("name:zh-Hans", "name:zh"):
        value = (tags.get(key) or "").strip()
        if not value:
            continue
        if key == "name:zh-Hans":
            return value
        return HANS.get(value, value)
    return HANS.get(fallback, fallback)


def traditional(tags):
    return (tags.get("name:zh-Hant") or tags.get("name:zh") or "").strip()


def english(tags):
    return (tags.get("name:en") or tags.get("name") or "").strip()


def reject_forbidden(text):
    for glyph in FORBIDDEN:
        if glyph in text:
            raise ValueError("refusing invented Ngong Ping spelling " + glyph)


def pack(points):
    packed = []
    for point in points:
        rounded = [round(point[0]), round(point[1])]
        if not packed or packed[-1] != rounded:
            packed.append(rounded)
    return packed


def chainage(points):
    distances = [0.0]
    for index in range(1, len(points)):
        distances.append(distances[-1] + math.dist(points[index - 1], points[index]))
    return distances


def fill_clearance(points, known):
    clearance = [None] * len(points)
    for index, height in known.items():
        clearance[index] = float(height)
    distances = chainage(points)
    anchors = [index for index, height in enumerate(clearance) if height is not None]
    if len(anchors) < 2:
        raise ValueError("cable clearance needs both ends")
    for index, height in enumerate(clearance):
        if height is not None:
            continue
        previous = max(anchor for anchor in anchors if anchor < index)
        following = min(anchor for anchor in anchors if anchor > index)
        span = distances[following] - distances[previous]
        ratio = 0 if span == 0 else (distances[index] - distances[previous]) / span
        clearance[index] = clearance[previous] * (1 - ratio) + clearance[following] * ratio
    return [round(height, 1) for height in clearance]


def ring_of(coords):
    packed = pack(metres(coord) for coord in coords)
    if len(packed) >= 2 and packed[0] != packed[-1]:
        packed.append(packed[0])
    return packed


def centroid(coords):
    packed = ring_of(coords)
    if len(packed) >= 4 and packed[0] == packed[-1]:
        shape = Polygon(packed)
        if shape.is_valid and shape.area > 1:
            return [round(shape.centroid.x), round(shape.centroid.y)], packed
    average = [round(sum(point[axis] for point in packed) / len(packed)) for axis in (0, 1)]
    return average, packed


def in_corridor(lon, lat):
    west, south, east, north = CORRIDOR
    return west <= lon <= east and south <= lat <= north


def way_hits(coords):
    return any(in_corridor(lon, lat) for lon, lat in coords)


class Collector(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.ways = {}
        self.relations = {}
        self.nodes = {}
        self.aerial_nodes = []
        self.other_aerial_ways = []

    def node(self, node):
        if not node.location.valid():
            return
        if node.id in (TOWN_NODE, TITLE_NODE):
            self.nodes[node.id] = (node.location.lon, node.location.lat, tags_of(node))
        kind = node.tags.get("aerialway")
        if kind in ("pylon", "deflection_roller", "station") and in_corridor(node.location.lon, node.location.lat):
            self.aerial_nodes.append((node.id, kind, node.location.lon, node.location.lat, tags_of(node)))

    def way(self, way):
        selected = way.id in TERMINAL_IDS or way.id in ANGLE_IDS or way.id == WAY_ID
        if not selected and not way.tags.get("aerialway"):
            return
        nodes = [node for node in way.nodes if node.location.valid()]
        coords = [(node.lon, node.lat) for node in nodes]
        if selected:
            node_ids = [node.ref for node in nodes]
            self.ways[way.id] = (tags_of(way), coords, node_ids)
            return
        tags = tags_of(way)
        if tags.get("aerialway") and way_hits(coords):
            self.other_aerial_ways.append((way.id, english(tags), tags.get("aerialway"), tags.get("station")))

    def relation(self, relation):
        if relation.id in ROUTE_IDS:
            self.relations[relation.id] = (
                tags_of(relation),
                [(member.type, member.ref, member.role) for member in relation.members],
            )


def build(path):
    collector = Collector()
    collector.apply_file(str(path), locations=True)
    missing = []
    if WAY_ID not in collector.ways:
        missing.append("w" + str(WAY_ID))
    for way_id in (*TERMINAL_IDS, *ANGLE_IDS):
        if way_id not in collector.ways:
            missing.append("w" + str(way_id))
    for relation_id in ROUTE_IDS:
        if relation_id not in collector.relations:
            missing.append("r" + str(relation_id))
    if missing:
        payload = dict(title="Ngong Ping 360", cables=[], pylons=[], rollers=[], terminals=[], angles=[],
                       segments=0, cabins=False, missing=missing, skipped=[])
        write(payload)
        print("missing", missing)
        return payload

    tags, coords, raw_ids = collector.ways[WAY_ID]
    if tags.get("aerialway") != "gondola":
        raise ValueError("way 26351045 is not aerialway=gondola")
    reject_forbidden(json.dumps(tags, ensure_ascii=False))
    aligned = []
    for node_id, coord in zip(raw_ids, coords):
        point = metres(coord)
        if aligned and aligned[-1][1] == point:
            continue
        aligned.append((node_id, point))
    if len(aligned) < 2:
        raise ValueError("gondola way has no line")
    node_ids = [node_id for node_id, _point in aligned]
    points = [point for _node_id, point in aligned]
    line = LineString(points)
    by_id = {node_id: (kind, lon, lat, node_tags)
             for node_id, kind, lon, lat, node_tags in collector.aerial_nodes}

    pylons = []
    rollers = []
    known = {}
    used = set()

    def add_support(index, node_id, kind, node_tags, point):
        used.add(node_id)
        if kind == "pylon":
            height = node_tags.get("height")
            metres_high = float(height) if height else None
            pylons.append(dict(osm=node_id, ref=node_tags.get("ref") or "", point=point,
                               height=metres_high, index=index))
            if metres_high:
                known[index] = metres_high
        elif kind == "deflection_roller":
            rollers.append(dict(osm=node_id, name=english(node_tags), hk=traditional(node_tags),
                                cn=hans(node_tags), point=point, index=index))
        elif kind == "station":
            known[index] = STATION_CLEARANCE

    for index, node_id in enumerate(node_ids):
        found = by_id.get(node_id)
        if not found:
            continue
        kind, _lon, _lat, node_tags = found
        add_support(index, node_id, kind, node_tags, points[index])
    for node_id, kind, lon, lat, node_tags in collector.aerial_nodes:
        if node_id in used or kind == "station":
            continue
        point = metres((lon, lat))
        if line.distance(Point(point)) > 2:
            continue
        index = min(range(len(points)), key=lambda item: math.dist(points[item], point))
        add_support(index, node_id, kind, node_tags, point)
    if 0 not in known:
        known[0] = STATION_CLEARANCE
    if len(points) - 1 not in known:
        known[len(points) - 1] = STATION_CLEARANCE
    clearance = fill_clearance(points, known)
    for pylon in pylons:
        if pylon["height"] is None:
            pylon["clearance"] = clearance[pylon["index"]]
        del pylon["index"]
    for roller in rollers:
        del roller["index"]

    def feature(way_id, key, kind):
        way_tags, way_coords, _ids = collector.ways[way_id]
        reject_forbidden(json.dumps(way_tags, ensure_ascii=False))
        name = english(way_tags)
        centre, ring = centroid(way_coords)
        return dict(id=key, kind=kind, name=name, hk=traditional(way_tags), cn=hans(way_tags, name),
                    point=centre, ring=ring, osm=way_id)

    terminals = [feature(way_id, key, "terminal") for way_id, key in TERMINAL_IDS.items()]
    angles = [feature(way_id, key, "angle") for way_id, key in ANGLE_IDS.items()]
    # Stable order: Ngong Ping end, then the mountain, then the airport island, then Tung Chung.
    terminals.sort(key=lambda item: -item["point"][0])
    angles.sort(key=lambda item: -item["point"][0])

    title_tags = collector.relations[ROUTE_IDS[0]][0]
    title = english(title_tags) or "Ngong Ping 360"
    routes = []
    for relation_id in ROUTE_IDS:
        relation_tags, members = collector.relations[relation_id]
        if WAY_ID not in [ref for member_type, ref, _role in members if member_type == "w"]:
            missing.append("r" + str(relation_id) + " way")
        routes.append(dict(id=relation_id, name=english(relation_tags), hk=traditional(relation_tags),
                           cn=hans(relation_tags),
                           fromEn=(relation_tags.get("from:en") or ""),
                           toEn=(relation_tags.get("to:en") or "")))

    place = None
    town = collector.nodes.get(TOWN_NODE)
    if town and town[2].get("place") == "town" and english(town[2]) == "Ngong Ping" and traditional(town[2]) == "昂坪":
        reject_forbidden(json.dumps(town[2], ensure_ascii=False))
        place = dict(id="outdoor-ngong-ping", name="Ngong Ping", point=metres((town[0], town[1])),
                     bearing=20, tilt=48, zoom=6, detailZoom=8, detail=TOWN_DETAIL, osm=TOWN_NODE)
    elif town:
        missing.append("n" + str(TOWN_NODE))
    else:
        missing.append("n" + str(TOWN_NODE))

    title_node = collector.nodes.get(TITLE_NODE)
    title_confirmed = bool(title_node and english(title_node[2]) == "Ngong Ping 360")
    skipped = [dict(osm=way_id, name=name, aerialway=kind, station=station_tag or "",
                    reason="Not one of the agreed terminal or angle-station ways, so it is not a second roof.")
               for way_id, name, kind, station_tag in collector.other_aerial_ways]
    if title_node and not title_confirmed:
        missing.append("n" + str(TITLE_NODE))

    xs = [point[0] for point in points]
    zs = [point[1] for point in points]
    payload = dict(
        title=title, hk=traditional(title_tags), cn=hans(title_tags),
        source="© OpenStreetMap contributors, ODbL 1.0",
        way=WAY_ID, lineName=english(tags), lineHk=traditional(tags), lineCn=hans(tags),
        routes=routes, cables=[points], clearance=clearance, segments=len(points) - 1,
        pylons=pylons, rollers=rollers, terminals=terminals, angles=angles,
        bounds=dict(left=min(xs) - 80, top=min(zs) - 80, right=max(xs) + 80, bottom=max(zs) + 80),
        place=place, tungChungDetail=TUNG_CHUNG_DETAIL, cabins=False,
        stationClearance=STATION_CLEARANCE,
        titleNode=TITLE_NODE if title_confirmed else None,
        missing=missing, skipped=skipped,
    )
    for value in (payload["title"], payload["hk"], payload["cn"], payload["lineName"], TOWN_DETAIL, TUNG_CHUNG_DETAIL):
        reject_forbidden(value)
    write(payload)
    print(json.dumps(dict(segments=payload["segments"], pylons=len(pylons), rollers=len(rollers),
                          terminals=[item["name"] for item in terminals],
                          angles=[item["name"] for item in angles],
                          place=bool(place), missing=missing,
                          skipped=[item["osm"] for item in skipped]), ensure_ascii=False))
    return payload


def write(payload):
    text = ("/* Ngong Ping 360 aerialway © OpenStreetMap contributors. "
            "One mapped gondola way. Cabins are not simulated. */\n"
            "const HarbourNgongPingCable=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
            + ";\nif(typeof module!==\"undefined\")module.exports=HarbourNgongPingCable;\n")
    (DIST / "ngong-ping-cable.js").write_bytes(text.encode("utf-8"))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    args = parser.parse_args()
    build(args.pbf)
