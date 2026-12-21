"""Build metre-registered Explorer tiles from the Lands Department Imagery Map.
© Hong Kong SAR Government, Lands Department via the CSDI Portal.
https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI
https://portal.csdi.gov.hk/csdi-webpage/doc/TNC
Run with a cache directory. Serial requests only, never on page load.
"""
import math
import sys
import time
from pathlib import Path
from urllib.request import urlopen
import json
import numpy as np
from urllib.parse import urlencode
from PIL import Image, ImageDraw
from bake_outdoors import EAST, NORTH, grid, DIST

API = 'https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/18'
FRAMES = {'tst': (-4096, 14848), 'central': (-5376, 16640), 'wan-chai': (-3328, 16896)}
SIZE = 1024  # metres, 0.5 m output spacing

def pixel(x, z):
    lon, lat = 114.2045, 22.4352
    for _ in range(5):
        east, north = grid(lon, lat)
        lon += (EAST + x - east) / 103000
        lat += (NORTH - z - north) / 110750
    world = 256 * 2**18
    return (lon+180)/360*world, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)*world/2

def fetch(cache, x, y):
    path = cache / f'{x}-{y}.png'
    if not path.exists():
        for attempt in range(4):
            try:
                time.sleep(.4)
                with urlopen(f'{API}/{x}/{y}.png', timeout=20) as response:
                    data = response.read()
                if data[:4] != b'\x89PNG':
                    raise ValueError('Invalid Lands Department tile')
                path.write_bytes(data)
                break
            except OSError:
                if attempt == 3:
                    raise
                time.sleep(3*(attempt+1))
    return Image.open(path).convert('RGB')

def buildings(cache, name, x, z):
    path = cache / (name+'.json')
    if not path.exists():
        def geo(x, z):
            a, b = pixel(x, z)
            return 360*a/2**26-180, math.degrees(math.atan(math.sinh(math.pi*(1-2*b/2**26))))
        bounds = (*geo(x,z+SIZE), *geo(x+SIZE,z))
        params = dict(where='1=1', geometry=','.join('%.7f'%v for v in bounds),
                      geometryType='esriGeometryEnvelope', inSR=4326,
                      spatialRel='esriSpatialRelIntersects', outFields='BuildingNameEN,BaseHeight,TopHeight,Storeys',
                      outSR=4326, f='json')
        service = 'https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/MapServer/0/query?'
        with urlopen(service+urlencode(params), timeout=60) as response:
            path.write_bytes(response.read())
    data = json.loads(path.read_bytes())
    if data.get('exceededTransferLimit') or not data.get('features'):
        raise ValueError('Incomplete building query')
    return data['features']


def relief(cache, name, x, z, raster):
    # Rasterize the surveyed upper surfaces, preserving courtyards. Shade
    # changes in height only. Do not displace the existing building meshes.
    surface = Image.new('F', raster.size)
    for feature in sorted(buildings(cache, name, x, z), key=lambda f: f['attributes']['TopHeight'] or 0):
        top = feature['attributes']['TopHeight']
        if not top or top <= 0:
            continue
        mask = Image.new('1', raster.size)
        draw = ImageDraw.Draw(mask)
        for ring in feature['geometry']['rings']:
            points = [(2*(e-EAST-x), 2*(NORTH-n-z)) for e,n in (grid(*p[:2]) for p in ring)]
            area = sum(a*d-b*c for (a,b),(c,d) in zip(points, points[1:]))
            draw.polygon(points, fill=int(area>0))
        box = mask.getbbox()
        if box:
            surface.paste(float(top), box, mask.crop(box))
    heights = np.asarray(surface)
    dy, dx = np.gradient(heights)
    shade = np.clip((dx+dy)*4, -38, 34)
    rgb = np.asarray(raster, dtype=np.float32)
    rgb += shade[:,:,None]
    # Feather the survey limit where it meets the existing chart.
    ramp = np.minimum(np.arange(2048),np.arange(2047,-1,-1))
    alpha = np.minimum(255, np.minimum.outer(ramp,ramp)*3)
    out = Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
    out.putalpha(Image.fromarray(alpha.astype('uint8')))
    return out


def bake(cache, name, x, z):
    corners = [pixel(x+dx, z+dz) for dx, dz in [(0,0),(0,SIZE),(SIZE,SIZE),(SIZE,0)]]
    cols, rows = [range(int(min(v)//256), int(max(v)//256)+1) for v in zip(*corners)]
    mosaic = Image.new('RGB', (256*len(cols),256*len(rows)))
    for j in rows:
        for i in cols:
            mosaic.paste(fetch(cache,i,j), ((i-cols.start)*256,(j-rows.start)*256))
        print(name,j,flush=True)
    quad = tuple(a-b*256 for p in corners for a,b in zip(p,(cols.start,rows.start)))
    raster = mosaic.transform((2048,2048), Image.Transform.QUAD, quad, Image.Resampling.BICUBIC)
    relief(cache,name,x,z,raster).save(DIST/f'explorer-{name}.webp',quality=87,method=5)

if __name__ == '__main__':
    cache = Path(sys.argv[1])
    cache.mkdir(exist_ok=True)
    for name, origin in FRAMES.items():
        bake(cache,name,*origin)
