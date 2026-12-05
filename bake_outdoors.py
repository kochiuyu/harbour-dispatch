"""Build the shared chart and terrain geometry from the downloadable map data."""
import json
import math
import base64
import struct
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

DIST = Path(__file__).resolve().parent / "dist"


def grid(lon, lat):
    # Same local Hong Kong grid approximation as the terrain bake.
    origin = math.radians(22 + 18 / 60 + 43.68 / 3600)
    phi = math.radians(lat + 5.5 / 3600)
    delta = math.radians(lon - 8.8 / 3600 - (114 + 10 / 60 + 42.8 / 3600))
    ecc = 2 / 297 - 1 / 297 ** 2
    nu = 6378388 / math.sqrt(1 - ecc * math.sin(phi) ** 2)
    rho = 6378388 * (1 - ecc) / (1 - ecc * math.sin((phi + origin) / 2) ** 2) ** 1.5
    return nu * delta * math.cos(phi), rho * (phi - origin) + nu * delta ** 2 * math.sin(2 * phi) / 4


EAST, NORTH = grid(114.2045, 22.4352)


def metres(point):
    east, north = grid(*point[:2])
    return [round(east - EAST), round(NORTH - north)]


def line(coords):
    result = []
    for coord in coords:
        p = metres(coord)
        if not result or result[-1] != p:
            result.append(p)
    return result


def simplify(points, tolerance=3):
    if len(points) < 3:
        return points
    x, z = points[0]
    dx, dz = points[-1][0] - x, points[-1][1] - z
    lengthsq = dx * dx + dz * dz or 1
    def deviation(p):
        t = max(0, min(1, ((p[0] - x) * dx + (p[1] - z) * dz) / lengthsq))
        return math.hypot(p[0] - x - t * dx, p[1] - z - t * dz)
    error, split = max((deviation(p), i) for i, p in enumerate(points[1:-1], 1))
    if error <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[:split + 1])[:-1] + simplify(points[split:])


def centre(ring):
    return [round(sum(p[i] for p in ring[:-1]) / (len(ring) - 1)) for i in (0, 1)]


def shatin_paths(tiles, max_south=5800):
    # Reuse the 3D outlines, including courtyards. Draw podiums before towers.
    paths = defaultdict(list)
    for i,tile in enumerate(tiles):
        for layer in ("skyline", "detail"):
            data = base64.b64decode(tile[layer])
            offset = 0
            while offset < len(data):
                _,style,nrings,npoints,nindices = struct.unpack_from("<5h",data,offset)
                offset += 10
                lengths = struct.unpack_from(f"<{nrings}h",data,offset)
                offset += 2*nrings
                points = list(struct.iter_unpack("<2h",data[offset:offset+4*npoints]))
                offset += 4*npoints + 2*nindices
                if max_south is not None and min(z for x,z in points) > max_south:
                    continue
                start = 0
                for length in lengths:
                    ring = points[start:start+length]
                    start += length
                    x,z = ring[0]
                    edges = " ".join(f"{b[0]-a[0]},{b[1]-a[1]}" for a,b in zip(ring,ring[1:]))
                    paths[(style != 1,style,i)].append(f"M{x},{z}l{edges}z")
    styles = {0:"shatin-low",1:"shatin-podium",2:"shatin-tower",3:"harbour-podium",
              4:"cbd-landmark",5:"cbd-diagonal",6:"cbd-gold",
              7:"terminal-hall",8:"kai-tak-stadium",9:"coliseum",10:"cyberport-office",11:"aviary-pagoda",
              12:"cbd-wide-fins",13:"cbd-bands",14:"cbd-mullions",
              15:"hsbc-exoskeleton",16:"palace-stacks",17:"hkcec-atrium"}
    return [[styles.get(style,"cbd-landmark"),"".join(parts)] for (_,style,_),parts in sorted(paths.items())]


def build():
    with ZipFile(DIST / "harbour-map-data.zip") as z:
        def features(name):
            return json.loads(z.read(name + ".geojson"))["features"]
        trails = [{"name": f["properties"]["name"], "paths": [
            simplify(line(p)) for p in f["geometry"]["coordinates"] if len(line(p)) > 1
        ]} for f in features("outdoor-trails")]
        peaks = [{"name": f["properties"]["name"], "point": metres(f["geometry"]["coordinates"])}
                 for f in features("outdoor-peaks")]
        grounds = features("harbour-features")
        streets = features("regional-streets")[0]["geometry"]["coordinates"]
        main_roads = features("main-road-alignments")

    sites = []
    for name in ["Tai Po Sports Ground", "Ma On Shan Sports Ground", "Lingnan Stadium"]:
        candidates = [f for f in grounds if name in (f["properties"].get("name") or "")
                      and f["properties"]["kind"] in ("stadium", "sports_centre")]
        facility = max(candidates, key=lambda f: len(f["geometry"]["coordinates"][0]))
        outline = line(facility["geometry"]["coordinates"][0])
        focus = centre(outline)
        areas = [{"kind": "ground", "rings": [outline]}]
        for f in grounds:
            kind = f["properties"]["kind"]
            if kind not in ("track", "pitch", "swimming_pool") or f["geometry"]["type"] != "Polygon":
                continue
            rings = [line(r) for r in f["geometry"]["coordinates"]]
            if math.dist(focus, centre(rings[0])) <= 215:
                areas.append({"kind": kind, "rings": rings})
        sites.append({"name": name, "point": focus, "areas": areas})

    # Pick an actual trail vertex as each camera target.
    for trail, target in zip(trails, [(114.25, 22.3967), (114.1659, 22.4117)]):
        hint = metres(target)
        trail["point"] = min((p for path in trail["paths"] for p in path), key=lambda p: math.dist(p, hint))
    blocks = defaultdict(list)
    for f in grounds:
        props = f["properties"]
        if "osm_id" not in props or f["geometry"]["type"] != "Polygon":
            continue
        rings = [line(r) for r in f["geometry"]["coordinates"]]
        x, z = centre(rings[0])
        if abs(x) > 8820 or abs(z) > 5920:
            continue
        kind = props["kind"]
        style = "public" if kind in ("school", "university", "hospital", "civic", "train_station") else (
            "industrial" if kind in ("industrial", "warehouse", "retail", "commercial") else "residential")
        tile = (x // 1000, z // 1000, style)
        for ring in rings:
            if len(ring) < 4:
                continue
            # Absolute starts and relative edges keep the regional vector layer compact.
            segments = [f"{b[0]-a[0]},{b[1]-a[1]}" for a,b in zip(ring, ring[1:-1])]
            blocks[tile].append(f"M{ring[0][0]},{ring[0][1]}l" + " ".join(segments) + "z")
    buildings = [[tile[2], "".join(paths)] for tile, paths in sorted(blocks.items())]
    terrain = json.loads((DIST / "terrain-data.json").read_bytes())
    buildings.extend(shatin_paths(terrain.get("shaTin", [])))
    main_lines = [f["geometry"]["coordinates"] for f in main_roads if f["geometry"]["type"] == "LineString"
                  and f["properties"].get("layer", 0) >= 0]
    road_paths = []
    for paths in (streets, main_lines):
        tiles = defaultdict(list)
        for raw in paths:
            points = simplify(line(raw), 1.5)
            if len(points) < 2:
                continue
            x,z = points[0]
            segments = [f"{b[0]-a[0]},{b[1]-a[1]}" for a,b in zip(points, points[1:])]
            tiles[(x//1000,z//1000)].append(f"M{x},{z}l" + " ".join(segments))
        road_paths.append(["".join(parts) for parts in tiles.values()])
    packet = json.dumps(dict(trails=trails, peaks=peaks, sites=sites, buildings=buildings, streets=road_paths), separators=(",", ":"))
    credit = "// Sha Tin building data © HKSAR Government, Lands Department, via the CSDI Portal.\n"
    (DIST / "outdoor-data.js").write_bytes((credit + "const HarbourOutdoorData=" + packet + ";\n").encode())
    print([(t["name"], len(t["paths"]), sum(map(len, t["paths"]))) for t in trails])
    print([(s["name"], len(s["areas"])) for s in sites])


if __name__ == "__main__":
    build()
