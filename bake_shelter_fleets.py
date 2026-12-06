"""Build illustrative moored vessels from the Marine Department's berthable water.
The small WGS84 polygons are conservative insets digitised from the blue areas
of https://www.mardep.gov.hk/filemanager/en/share/pub-services/pdf/lpf_ts_<code>.pdf.
The remaining statutory shelter (Causeway Bay) uses bake_harbour_yachts.py.
"""
import json
import math
import random
import zipfile
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from bake_coast import land_from_lines
from bake_harbour_shore import metres
from bake_harbour_yachts import polygon_ring
from bake_outdoors import DIST, metres as coast_metres

SITES = [
    {"code":"as","id":"aberdeen-south","name":"Aberdeen South Typhoon Shelter","heading":-55,"types":["fishing","motor","sampan"],"areas":[[[114.162328,22.240452],[114.163402,22.240691],[114.163918,22.240252],[114.163617,22.239057],[114.162414,22.238699]],[[114.160009,22.242722],[114.160739,22.243081],[114.161168,22.241965],[114.16061,22.241846]]]},
    {"code":"aw","id":"aberdeen-west","name":"Aberdeen West Typhoon Shelter","heading":-8,"types":["fishing","sampan","motor"],"areas":[[[114.14481,22.247837],[114.147894,22.247782],[114.148132,22.246708],[114.14567,22.246102]],[[114.153381,22.246157],[114.15688,22.246212],[114.156257,22.245716],[114.153974,22.245275]]]},
    {"code":"cc","id":"cheung-chau","name":"Cheung Chau Typhoon Shelter","heading":-80,"types":["fishing","sampan","motor"],"areas":[[[114.024362,22.210829],[114.025679,22.21106],[114.025679,22.208986],[114.024321,22.209063]],[[114.024115,22.207412],[114.027119,22.207412],[114.027119,22.206336],[114.023786,22.206106]]]},
    {"code":"hlc","id":"hei-ling-chau","name":"Hei Ling Chau Typhoon Shelter","heading":-42,"types":["barge","tug","motor"],"areas":[[[114.02858,22.25109],[114.030321,22.252391],[114.031337,22.251179],[114.029644,22.249923]],[[114.030031,22.248622],[114.031675,22.250192],[114.03274,22.249026],[114.030853,22.247635]]]},
    {"code":"kt","id":"kwun-tong","name":"Kwun Tong Typhoon Shelter","heading":-43,"types":["motor","sail","motor","tug"],"areas":[[[114.211545,22.312563],[114.213212,22.314104],[114.214485,22.312983],[114.212697,22.311555]],[[114.21303,22.311162],[114.214909,22.312479],[114.216152,22.311218],[114.214273,22.310042]],[[114.216394,22.308193],[114.217879,22.30923],[114.218667,22.308221],[114.217485,22.307381]]]},
    {"code":"nymt","id":"new-yau-ma-tei","name":"New Yau Ma Tei Typhoon Shelter","heading":-88,"types":["barge","tug","barge"],"areas":[[[114.155855,22.314343],[114.156838,22.314343],[114.156838,22.312099],[114.155855,22.312099]],[[114.157821,22.314303],[114.158761,22.314303],[114.158761,22.312059],[114.157821,22.312059]],[[114.155855,22.311058],[114.156838,22.311058],[114.156838,22.308894],[114.155855,22.308894]],[[114.157821,22.311058],[114.158761,22.311058],[114.158761,22.308894],[114.157821,22.308894]]]},
    {"code":"rc","id":"rambler-channel","name":"Rambler Channel Typhoon Shelter","heading":62,"types":["tug","barge","motor"],"areas":[[[114.112346,22.358449],[114.113004,22.358449],[114.113827,22.356833],[114.113416,22.356949],[114.112675,22.357603]],[[114.11465,22.352718],[114.115514,22.352718],[114.115309,22.351872],[114.114979,22.35191]]]},
    {"code":"skt","id":"sam-ka-tsuen","name":"Sam Ka Tsuen Typhoon Shelter","heading":-50,"types":["sampan","fishing","motor"],"areas":[[[114.236902,22.291372],[114.237741,22.292134],[114.238202,22.291784],[114.237495,22.290762]]]},
    {"code":"skw","id":"shau-kei-wan","name":"Shau Kei Wan Typhoon Shelter","heading":8,"types":["fishing","sampan","fishing","motor"],"areas":[[[114.227114,22.284633],[114.228291,22.28548],[114.228925,22.285565],[114.229499,22.284379],[114.227597,22.28435]],[[114.230103,22.285282],[114.231944,22.284661],[114.232277,22.284322],[114.230616,22.28404]],[[114.226208,22.283842],[114.229771,22.283842],[114.229921,22.283531],[114.226449,22.283503]]]},
    {"code":"sw","id":"shuen-wan","name":"Shuen Wan Typhoon Shelter","heading":58,"types":["motor","sail","sampan"],"areas":[[[114.209534,22.456567],[114.210445,22.456912],[114.212267,22.454608],[114.211563,22.453763]],[[114.211356,22.456989],[114.212681,22.456951],[114.213219,22.456336],[114.212723,22.455261]]]},
    {"code":"tkw","id":"to-kwa-wan","name":"To Kwa Wan Typhoon Shelter","heading":-29,"types":["tug","motor","barge"],"areas":[[[114.196424,22.312966],[114.198345,22.313864],[114.199409,22.313048],[114.197163,22.311932]],[[114.197518,22.311361],[114.20003,22.312585],[114.20068,22.312122],[114.197991,22.310789]]]},
    {"code":"tm","id":"tuen-mun","name":"Tuen Mun Typhoon Shelter","heading":-26,"types":["fishing","tug","sampan","motor"],"areas":[[[113.970559,22.377587],[113.971763,22.378147],[113.972409,22.377027],[113.970946,22.376427]],[[113.97314,22.374147],[113.974774,22.375147],[113.975634,22.374507],[113.97314,22.373227]]]},
    {"code":"ytt","id":"yim-tin-tsai","name":"Yim Tin Tsai Typhoon Shelter","heading":45,"types":["sampan","motor","fishing"],"areas":[[[114.306892,22.380472],[114.307546,22.380434],[114.308446,22.379624],[114.307587,22.37947],[114.306973,22.379547]],[[114.307014,22.378044],[114.308119,22.378121],[114.308323,22.377466],[114.307505,22.376233]]]},
]
# Length and beam, metres. Counts, headings and fleet composition are illustrative.
SIZES = {"fishing": (16, 26, .29), "sampan": (7, 11, .32), "motor": (10, 18, .30),
         "sail": (10, 17, .27), "tug": (15, 23, .38), "barge": (30, 44, .32)}


def bake(data):
    with zipfile.ZipFile(DIST/'harbour-map-data.zip') as archive:
        features = json.loads(archive.read('hong-kong-coastline.geojson'))['features']
    lines = [LineString([coast_metres(p) for p in f['geometry']['coordinates']]) for f in features]
    north = json.loads((DIST/'terrain-data.json').read_bytes())['z0']/.022
    _, land = land_from_lines(lines, north)
    obstacles = [land]
    for kind, rings in data['shores']['areas']:
        if kind in ('pier', 'breakwater'):
            obstacles.append(Polygon(rings[0], rings[1:]))
    for facilities in data['facilities'].values():
        for kind, closed, points, *holes in facilities:
            if kind in ('pier', 'pontoon', 'breakwater', 'quay'):
                shape = Polygon(points, holes[0] if holes else None) if closed else LineString(points).buffer(4)
                obstacles.append(shape.buffer(1))
    for track in list(data['ferries'].values()) + [t for pair in data['calls'].values() for t in pair]:
        obstacles.append(LineString(track).buffer(24))
    blocked = unary_union(obstacles)
    result = {}
    for index, site in enumerate(SITES):
        rng = random.Random(4801+index)
        areas = [Polygon([metres(*p) for p in ring]) for ring in site['areas']]
        available = [area.difference(blocked) for area in areas]
        boats = []
        for attempt in range(2400):
            area = available[attempt % len(areas)]
            if area.is_empty:
                continue
            left, top, right, bottom = area.bounds
            x, z = round(rng.uniform(left,right),1), round(rng.uniform(top,bottom),1)
            rig = rng.choice(site['types'])
            low, high, beam = SIZES[rig]
            length = round(rng.uniform(low,high),1)
            width = round(length*beam,1)
            # Enclosing circle clears all four corners for any heading.
            clearance = math.hypot(length,width)/2 + 3
            p = Point(x,z)
            if not area.contains(p) or area.boundary.distance(p) < clearance:
                continue
            if any(math.hypot(x-b[0],z-b[1]) < clearance+math.hypot(b[3],b[4])/2+4 for b in boats):
                continue
            boats.append([x,z,site['heading']+rng.randint(-16,16),length,width,rig,rng.randrange(4)])
            if len(boats) == 28:
                break
        if not boats:
            raise ValueError('No berthable water in '+site['name'])
        result['shelter-'+site['id']] = dict(name=site['name'],plan=site['code'],
            areas=[polygon_ring(a) for a in areas],boats=boats)
    return result


if __name__ == '__main__':
    path = DIST/'marine-data.js'
    header, body = path.read_text(encoding='utf8').split('const HarbourMarineData=',1)
    data, end = json.JSONDecoder().raw_decode(body)
    data['shelters'] = bake(data)
    path.write_bytes((header+'const HarbourMarineData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+body[end:]).encode())
    print({s['name']: len(s['boats']) for s in data['shelters'].values()})
