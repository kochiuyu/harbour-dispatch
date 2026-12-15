"""Build the regional teaching map from the same inputs as the Hong Kong map."""
from pathlib import Path
from hashlib import sha256
from base64 import b64encode, b64decode
from io import BytesIO
import json
import struct

PREFIX = 'window.AirportMarketRegion='
ROOT = Path(__file__).resolve().parent


def build_region(dist, check=False):
    inputs = [ROOT/'air-taxi-outer.js', dist/'terrain-data.json',
              dist/'estuary-terrain.json', dist/'northern-chart.webp', Path(__file__)]
    sources = {p.name: sha256(p.read_bytes() if p.suffix=='.webp' else p.read_bytes().replace(b'\r\n',b'\n')).hexdigest() for p in inputs}
    output = dist/'simulations/harbour-air-taxi/airport-region.js'
    header, payload = inputs[0].read_text('utf8').split(PREFIX)
    region = json.loads(payload.strip().rstrip(';'))
    terrain, estuary = (json.loads(p.read_bytes()) for p in inputs[1:3])
    from PIL import Image
    def raster(uri):
        return Image.open(BytesIO(b64decode(uri.split(',')[1]))).convert('RGB')
    chart = raster(region['image'])
    n = region['n']
    stride = region['width'] / (n-1)
    samples = bytearray(b64decode(region['heights']))
    def overlay(image, frame):
        x,z,right,bottom = frame
        factor = chart.width / region['width']
        l,t,r,b = [round((v-offset)*factor) for v,offset in
                   zip(frame,[region['left'],region['top']]*2)]
        chart.paste(image.resize((r-l,b-t), Image.Resampling.LANCZOS),(l,t))

    def elevation(x,z,cols,rows,step,read):
        for j in range(n):
            y = (region['top']+stride*j-z)/step
            if not 0 <= y <= rows-1:
                continue
            for i in range(n):
                u = (region['left']+stride*i-x)/step
                if 0 <= u <= cols-1:
                    height = read(round(y)*cols+round(u))
                    samples[j*n+i] = min(255,max(0,round(height/region['heightStep'])))

    overlay(raster(estuary['image']), estuary['frame'])
    for tile in estuary['tiles']:
        buf = b64decode(tile['decimetres'])
        elevation(*tile['frame'][:2],tile['cols'],tile['rows'],tile['step'],
                  lambda k: struct.unpack_from('<h',buf,k*2)[0]/10)
    x,z,step = (terrain[k]/.022 for k in ('x0','z0','step'))
    cols,rows = terrain['cols'],terrain['rows']
    overlay(Image.open(inputs[3]).convert('RGB'), [x,z,x+(cols-1)*step,z+(rows-1)*step])
    cells = b64decode(terrain['cells'])
    def land(k):
        height,coast = struct.unpack_from('<HB',cells,4*k)
        return height * max(0,min(1,(coast-128)/16))
    elevation(x,z,cols,rows,step,land)
    webp = BytesIO()
    chart.save(webp,'WEBP',quality=88)
    region.update(heights=b64encode(samples).decode(),sources=sources,
                  image='data:image/webp;base64,'+b64encode(webp.getvalue()).decode())
    content = (header+PREFIX+json.dumps(region,separators=(',',':'))+';\n').encode()
    if output.exists() and output.read_bytes().replace(b'\r\n',b'\n')==content:
        return False
    if check:
        raise ValueError('Air Taxi map is stale. Rebuild the simulation pages.')
    temp=output.with_suffix('.js.new')
    temp.write_bytes(content)
    temp.replace(output)
    return True
