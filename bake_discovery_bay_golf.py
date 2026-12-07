"""Bake the Discovery Bay course image from the Lands Department Imagery Map API at zoom 17.

Pass the Hong Kong OpenStreetMap extract and a tile cache directory. The PNG tiles are
cached serially. The separate Lands Department logo and attribution appear on the map.
"""
import argparse
from io import BytesIO
import math
from pathlib import Path
from time import sleep

import numpy as np
import requests
import rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, transform_bounds

from bake_outdoors import DIST, line
from bake_statue_square import local_rows

FRAME = (-21950, 15975, 2688, 1088)
ZOOM = 17
COURSE = 39805814
WINDOW = [(113.98, 22.268, 114.022, 22.32)]
MERCATOR_EDGE = 20037508.342789244
API = "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84"

def bake(rows, cache):
    x,z,width,height=FRAME
    east,north=Transformer.from_crs(4326,2326,always_xy=True).transform(114.2045,22.4352)
    left,top=east+x,north-z
    west,south,right,upper=transform_bounds(2326,3857,left,top-height,left+width,top)
    tile_span=2*MERCATOR_EDGE/(2**ZOOM)
    col,row=math.floor((west+MERCATOR_EDGE)/tile_span),math.floor((MERCATOR_EDGE-upper)/tile_span)
    last_col,last_row=math.floor((right+MERCATOR_EDGE)/tile_span),math.floor((MERCATOR_EDGE-south)/tile_span)
    mosaic=Image.new("RGB",((last_col-col+1)*256,(last_row-row+1)*256))
    cache.mkdir(exist_ok=True,parents=True)
    with requests.Session() as session:
        for j in range(row,last_row+1):
            for i in range(col,last_col+1):
                path=cache/f"z{ZOOM}-{i}-{j}.png"
                if not path.exists():
                    response=session.get(f"{API}/{ZOOM}/{i}/{j}.png",timeout=30)
                    response.raise_for_status()
                    tile=Image.open(BytesIO(response.content))
                    tile.load()
                    if tile.size!=(256,256):raise ValueError("Unexpected imagery tile dimensions")
                    path.write_bytes(response.content)
                    sleep(.35)
                with Image.open(path) as tile:mosaic.paste(tile.convert("RGB"),((i-col)*256,(j-row)*256))
    rgb=np.zeros((3,height,width),dtype=np.uint8)
    reproject(np.asarray(mosaic).transpose(2,0,1),rgb,
              src_transform=from_origin(col*tile_span-MERCATOR_EDGE,MERCATOR_EDGE-row*tile_span,tile_span/256,tile_span/256),
              src_crs=3857,dst_transform=from_origin(left,top,1,1),dst_crs=2326,resampling=Resampling.bilinear)
    course=next(r for r in rows if r["id"]==COURSE and not r["n"])
    mask=Image.new("L",(width,height))
    ImageDraw.Draw(mask).polygon([(u-x,v-z) for u,v in line(course["c"])],fill=255)
    image=Image.fromarray(rgb.transpose(1,2,0))
    image.putalpha(mask)
    image.save(DIST/"discovery-bay-golf.webp",quality=86,method=5)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    parser.add_argument("cache",type=Path)
    args=parser.parse_args()
    bake(local_rows(args.pbf,WINDOW),args.cache)
