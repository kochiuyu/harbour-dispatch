"""Private Explorer preview with rate-limited, same-origin Hong Kong survey tiles.

Run python -B preview_explorer.py --root dist --cache ../Map-Review/lands-cache
The imagery and CSDI building service are © HKSAR Government, Lands Department.
See https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI and /doc/TNC.
"""
import argparse
from collections import OrderedDict
import io
import json
import math
import os
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import urlopen

import numpy as np
from PIL import Image, ImageDraw

from bake_explorer_aerial import API, EAST, NORTH, grid, pixel

WORLD = 2**18
SERVICE = 'https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/MapServer/0/query?'
# Includes the outer islands and a margin for partial edge tiles.
LIMITS = (-40000, -16000, 26000, 33000)


def geo(i, j):
    return i*360/WORLD-180, math.degrees(math.atan(math.sinh(math.pi*(1-2*j/WORLD))))


def local(i, j):
    e, n = grid(*geo(i, j))
    return round(e-EAST, 3), round(NORTH-n, 3)


def valid(x, z):
    return LIMITS[0] <= x <= LIMITS[2] and LIMITS[1] <= z <= LIMITS[3]


def window(x, z, size):
    """Use shared grid intersections so adjacent source tiles meet exactly."""
    left, top = x-size//2, z-size//2
    bounds = [pixel(left+a, top+b) for a in (0,size) for b in (0,size)]
    cols, rows = [range(int(min(v)//256),int(max(v)//256)+1) for v in zip(*bounds)]
    tiles = []
    for i in cols:
        for j in rows:
            a,b = local(i,j)
            if valid(a,b):
                tiles.append([i,j,a-left,b-top,*[v-o for v,o in zip(local(i+1,j),(a,b))],
                              *[v-o for v,o in zip(local(i,j+1),(a,b))]])
    return sorted(tiles, key=lambda t: (t[2]+71-size/2)**2+(t[3]+71-size/2)**2)


def query(i, j):
    # One bounded query per ~566 m square. Include edge-crossing features.
    box = (*geo(i-.01,j+4.01), *geo(i+4.01,j-.01))
    params = dict(where='1=1', geometry=','.join('%.8f'%v for v in box),
                  geometryType='esriGeometryEnvelope', inSR=4326,
                  spatialRel='esriSpatialRelIntersects', outFields='TopHeight',
                  outSR=4326, f='json', orderByFields='OBJECTID', resultRecordCount=2000)
    features = []
    for offset in range(0,12000,2000):
        with urlopen(SERVICE+urlencode(dict(params,resultOffset=offset)),timeout=12) as response:
            data = json.load(response)
        if 'features' not in data:
            raise ValueError(str(data.get('error','Invalid building response'))[:180])
        features.extend(data['features'])
        if not data.get('exceededTransferLimit'):
            return features
        time.sleep(.5)
    raise ValueError('Incomplete CSDI survey')


def height_edges(records, i, j, size):
    # A one-pixel gutter keeps height gradients continuous at XYZ boundaries.
    heights = Image.new('F',(size+2,size+2))
    for record in sorted(records,key=lambda f:f['attributes']['TopHeight'] or 0):
        height = record['attributes']['TopHeight']
        if not height or height<=0 or not record.get('geometry'):
            continue
        mask = Image.new('1',heights.size)
        draw = ImageDraw.Draw(mask)
        for ring in record['geometry']['rings']:
            points = [(round(1+256*((lon+180)/360*WORLD-i)),
                       round(1+256*((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*WORLD/2-j)))
                      for lon,lat,*_ in ring]
            if len(points) >= 3:
                area = sum(a*d-b*c for (a,b),(c,d) in zip(points,points[1:]))
                draw.polygon(points,fill=int(area>0))
        heights.paste(float(height),mask=mask)
    dy,dx = np.gradient(np.asarray(heights))
    return np.clip(4*(dx+dy),-38,34)[1:-1,1:-1].astype(np.int8)


def apply_edges(image, relief):
    rgb = np.asarray(image.convert('RGB'),dtype=np.float32)+relief[:,:,None]
    result = Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
    result.putalpha(image.convert('RGBA').getchannel('A'))
    return result


def shade(image, records, i, j):
    return apply_edges(image, height_edges(records,i,j,256))


class Tiles:
    def __init__(self, cache):
        self.cache = cache
        cache.mkdir(parents=True,exist_ok=True)
        self.slots = threading.BoundedSemaphore(3)
        self.locks = [threading.Lock() for _ in range(64)]
        self.building_lock = threading.Lock()
        self.pace = threading.Lock()
        self.last = 0
        self.worker = ThreadPoolExecutor(max_workers=1)
        self.retry = {}
        self.edges = OrderedDict()

    def roof_tile(self,i,j):
        # The single survey worker owns this 12 MiB cache. Project each
        # building group once for the sixteen imagery tiles it supplies.
        origin=(i-i%4,j-j%4)
        if origin not in self.edges:
            features=self.records(*origin)
            if features is None:
                return None
            self.edges[origin]=height_edges(features,*origin,1024) if features else False
            if len(self.edges)>12:
                self.edges.popitem(last=False)
        self.edges.move_to_end(origin)
        block=self.edges[origin]
        if block is False:
            return False
        x,y=(i%4)*256,(j%4)*256
        return block[y:y+256,x:x+256]

    def throttle(self):
        with self.pace:
            time.sleep(max(0,self.last+.5-time.monotonic()))
            self.last = time.monotonic()

    def records(self,i,j):
        path = self.cache/f'roof-{i}-{j}.json'
        with self.building_lock:
            if path.exists():
                return json.loads(path.read_bytes())
            if self.retry.get(path,0)>time.monotonic():
                return None
            try:
                self.throttle()
                data = query(i,j)
                path.write_bytes(json.dumps(data,separators=(',',':')).encode())
                return data
            except (OSError,ValueError) as exc:
                print('Building fallback:',exc,flush=True)
                self.retry[path] = time.monotonic()+60
                return None

    def get(self,i,j):
        path = self.cache/f'hk-{i}-{j}.webp'
        # Completed files are atomically renamed. A cache hit never waits
        # for the limited government download slots.
        if path.exists():
            return path.read_bytes(),True
        with self.slots, self.locks[hash((i,j))%len(self.locks)]:
            if path.exists():
                return path.read_bytes(),True
            edges = self.worker.submit(self.roof_tile,i,j)
            raw = self.cache/f'{i}-{j}.png'
            if raw.exists():
                data = raw.read_bytes()
            else:
                self.throttle()
                with urlopen(f'{API}/{i}/{j}.png',timeout=12) as response:
                    data = response.read()
            image = Image.open(io.BytesIO(data))
            if image.size != (256,256) or image.format!='PNG':
                raise ValueError('Invalid Lands Department tile')
            image.load()
            relief = edges.result()
            if isinstance(relief,np.ndarray):
                image = apply_edges(image,relief)
            result = io.BytesIO()
            image.save(result,format='WEBP',quality=89,method=3)
            if relief is not None:
                tmp = path.with_suffix('.tmp')
                tmp.write_bytes(result.getvalue())
                os.replace(tmp,path)
            return result.getvalue(),relief is not None


class Preview(SimpleHTTPRequestHandler):
    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError,ConnectionResetError):
            pass  # The camera moved before the response was ready.

    def list_directory(self,path):
        self.send_error(404)

    def send_head(self):
        url = urlsplit(self.path)
        if url.path=='/':
            self.send_response(302)
            self.send_header('Location','explore.html?'+(url.query or 'place=outdoor-victoria-harbour')+'#scene')
            self.end_headers()
            return
        if url.path == '/explore.html':
            # Opt in only where the local survey service is available.
            data = (Path(self.directory)/'explore.html').read_bytes().replace(
                b'data-page="explorer"', b'data-page="explorer" data-survey="live"', 1)
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Cache-Control','no-cache')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            return io.BytesIO(data)
        if not url.path.startswith('/survey/'):
            return super().send_head()
        index = re.fullmatch(r'/survey/window/(-?\d{1,5})/(-?\d{1,5})/(512|1024)',url.path)
        tile = re.fullmatch(r'/survey/(\d{6})/(\d{6})\.webp',url.path)
        complete = True
        if index and valid(*map(int,index.groups()[:2])):
            data = json.dumps(window(*map(int,index.groups()))).encode()
            mime = 'application/json'
        elif tile and valid(*local(*map(int,tile.groups()))):
            try:
                data,complete = self.server.tiles.get(*map(int,tile.groups()))
            except (ValueError,OSError) as exc:
                print('Aerial fallback:',exc,flush=True)
                self.send_error(503)
                return
            mime = 'image/webp'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','private, max-age=43200' if complete else 'no-store')
        self.end_headers()
        return io.BytesIO(data)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path('dist'))
    parser.add_argument('--cache',type=Path,required=True)
    parser.add_argument('--port',type=int,default=3000)
    args = parser.parse_args()
    if args.root.resolve() in args.cache.resolve().parents or args.root.resolve()==args.cache.resolve():
        parser.error('Cache directory must be outside the served folder')
    server = ThreadingHTTPServer(('0.0.0.0' if args.port==3000 else '127.0.0.1',args.port),
                                 partial(Preview,directory=str(args.root)))
    server.tiles = Tiles(args.cache)
    server.serve_forever()
