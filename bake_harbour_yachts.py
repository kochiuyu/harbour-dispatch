"""Bake waterfront scenery into the shared chart/terrain packet.

Input: Geofabrik Hong Kong OSM extract used for the map.
Causeway Bay passage boundaries: Hong Kong Marine Department, 2020MAR010,
https://www.mardep.gov.hk/filemanager/en/share/pub-services/pdf/lpf_ts_cb.pdf
Middle Island mooring buoys and HKCEC site/pad outlines: © OpenStreetMap
contributors. The two painted circles and H/T layout follow the site imagery.
The boat mix and occupancy are illustrative in both places.
"""
import argparse
import json
import math
import random
import zipfile
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_coast import land_from_lines
from bake_harbour_shore import metres
from bake_outdoors import DIST, metres as coast_metres

# Longitude/latitude minutes after 114° E / 22° N. The first ring joins
# marks 13, 10, 11, 12 of the passage plan. The second follows marks
# 14–18 with a conservative closing line on the yacht-club side.
MOORING_AREAS = (
    [(10.991,17.131),(11.254,17.201),(11.260,17.183),(11.163,17.079)],
    [(10.999,17.097),(11.033,17.107),(11.134,17.076),(11.138,17.065),
     (11.027,16.983),(11.013,17.002)],
)
HELI_WAYS = {184761788:'deck', 832151159:'landing', 832132590:'secondary', 706734003:'apron'}


def read_osm(pbf):
    pads, buoys = {}, []
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter('aeroway','seamark:type'))
    for obj in reader:
        if obj.is_way() and obj.id in HELI_WAYS:
            pads[HELI_WAYS[obj.id]] = Polygon([metres(n.lon,n.lat) for n in obj.nodes])
        elif obj.is_node() and obj.tags.get('seamark:type') == 'mooring':
            lon, lat = obj.location.lon, obj.location.lat
            if 114.182 < lon < 114.189 and 22.235 < lat < 22.240:
                buoys.append((obj.id, *metres(lon,lat)))
    if len(pads) != len(HELI_WAYS) or not buoys:
        raise ValueError('Missing HKCEC outlines or Middle Island mooring buoys')
    return pads, sorted(buoys)


def polygon_ring(poly):
    return [[round(x,1),round(z,1)] for x,z in poly.exterior.coords]


def bake(pbf, data):
    pads, buoys = read_osm(pbf)
    with zipfile.ZipFile(DIST/'harbour-map-data.zip') as archive:
        features = json.loads(archive.read('hong-kong-coastline.geojson'))['features']
    coasts = [LineString([coast_metres(p) for p in f['geometry']['coordinates']]) for f in features]
    north = json.loads((DIST/'terrain-data.json').read_bytes())['z0']/.022
    _, land = land_from_lines(coasts, north)
    piers = [Polygon(rings[0], rings[1:]) for kind,rings in data['shores']['areas'] if kind in ('pier','breakwater')]
    obstacles = unary_union([land,*piers])
    areas = [Polygon([metres(114+x/60,22+y/60) for x,y in ring]) for ring in MOORING_AREAS]

    def fleet(candidates, heading, zone=None):
        boats = []
        for seed,x,z in candidates:
            rng = random.Random(seed)
            length = round(rng.uniform(9,19),1)
            width = round(length*rng.uniform(.25,.33),1)
            clearance = length/2 + 3
            point = Point(x,z)
            if obstacles.distance(point) < clearance or (zone and not zone.contains(point.buffer(clearance))):
                continue
            if any(math.hypot(x-b[0], z-b[1]) < clearance+b[3]/2+4 for b in boats):
                continue
            degrees = round(heading+rng.uniform(-15,15))
            style = 'motor' if rng.random() < .42 else 'sail'
            boats.append([round(x,1),round(z,1),degrees,length,width,style,rng.randrange(4)])
        return boats

    sheltered = []
    for idx,area in enumerate(areas):
        left,top,right,bottom = area.bounds
        positions = []
        rng = random.Random(150+idx)
        for row,z in enumerate(range(math.floor(top),math.ceil(bottom),21)):
            for x in range(math.floor(left),math.ceil(right),30):
                positions.append((len(positions)+idx*1000,x+(row%2)*14+rng.uniform(-3,3),z+rng.uniform(-2,2)))
        sheltered.extend(fleet(positions,-24,area))
    outside = fleet(buoys,-53)
    return dict(heliport={name:polygon_ring(poly) for name,poly in pads.items()},
                shelterAreas=[polygon_ring(p) for p in areas],
                fleets={'causeway-yachts':sheltered,'middle-island-yachts':outside})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    path = DIST/'marine-data.js'
    header, body = path.read_text(encoding='utf8').split('const HarbourMarineData=',1)
    data, end = json.JSONDecoder().raw_decode(body)
    data['waterfront'] = bake(parser.parse_args().pbf, data)
    path.write_bytes((header+'const HarbourMarineData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+body[end:]).encode())
    print({place:len(boats) for place,boats in data['waterfront']['fleets'].items()})
