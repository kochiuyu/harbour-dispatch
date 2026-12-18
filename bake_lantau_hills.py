"""Bake the hills behind Tung Chung from the Lands Department Imagery Map.

The close ground surface elsewhere is a 5 m resampling of 10 m Sentinel-2 colour.
At the Lantau Island camera those slopes sit far enough from the eye that the
close surface fades, and the broad land-cover chart shows through as a soft
green and beige wash. This image is the same Imagery Map service already used
for Discovery Bay, reprojected onto the existing metre grid and limited to the
rising ground south of Tung Chung. It does not draw roads, buildings or
coastline of its own. Pass a tile cache directory. Requires rasterio, numpy,
Pillow and requests. Tiles are cached and fetched one at a time.
"""
import argparse
import json
import math
from io import BytesIO
from pathlib import Path
from time import sleep

import numpy as np
from PIL import Image, ImageFilter
import rasterio
import requests
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, transform_bounds

DIST = Path(__file__).resolve().parent / "dist"
# Local east, local south, width, height. South of the airport photograph and
# west of the Discovery Bay course photograph.
# East, south, width and height are metres on the Explorer grid.
FRAME = (-31500, 15600, 8000, 6000)
METRES = 2
ZOOM = 17
API = "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84"
MERCATOR_EDGE = 20037508.342789244
# The town floor at Tung Chung is about 40 m on this grid. Keep that ground on
# the existing chart and bring the photograph in as the slope rises.
HILL_FOOT, HILL_OPAQUE = 50, 110


def terrain_heights():
    packet = json.loads((DIST / "terrain-data.json").read_text())
    raw = np.frombuffer(__import__("base64").b64decode(packet["cells"]), dtype=np.uint8)
    cells = raw.reshape(packet["rows"], packet["cols"], 4)
    heights = cells[:, :, 0].astype(np.float32) + cells[:, :, 1].astype(np.float32) * 256
    return packet, heights


def hill_mask(width, height):
    packet, heights = terrain_heights()
    x0, z0, step = packet["x0"], packet["z0"], packet["step"]
    east = FRAME[0] + (np.arange(width) + .5) * (FRAME[2] / width)
    south = FRAME[1] + (np.arange(height) + .5) * (FRAME[3] / height)
    # The terrain packet stores model units. One model unit is 1/0.022 m.
    cols = np.clip(np.rint((east * .022 - x0) / step), 0, packet["cols"] - 1).astype(int)
    rows = np.clip(np.rint((south * .022 - z0) / step), 0, packet["rows"] - 1).astype(int)
    sampled = heights[np.ix_(rows, cols)]
    rise = np.clip((sampled - HILL_FOOT) / (HILL_OPAQUE - HILL_FOOT), 0, 1)
    # Feather the rectangle so it meets the existing chart instead of ending on a cut.
    margin = 160 / METRES
    x = np.minimum(np.arange(width), np.arange(width)[::-1])
    y = np.minimum(np.arange(height), np.arange(height)[::-1])
    edge = np.clip(np.minimum(x, y[:, None]) / margin, 0, 1)
    alpha = Image.fromarray((rise * edge * 255).astype(np.uint8), "L")
    # The elevation grid is 100 m. Soften the contour by about that distance.
    return alpha.filter(ImageFilter.GaussianBlur(radius=100 / METRES))


def mosaic(cache):
    x, z, width_m, height_m = FRAME
    width, height = width_m // METRES, height_m // METRES
    from pyproj import Transformer
    origin_e, origin_n = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    left, top = origin_e + x, origin_n - z
    west, south, right, upper = transform_bounds(2326, 3857, left, top - height_m, left + width_m, top)
    tile_span = 2 * MERCATOR_EDGE / (2 ** ZOOM)
    col, row = math.floor((west + MERCATOR_EDGE) / tile_span), math.floor((MERCATOR_EDGE - upper) / tile_span)
    last_col = math.floor((right + MERCATOR_EDGE) / tile_span)
    last_row = math.floor((MERCATOR_EDGE - south) / tile_span)
    tiles = [(i, j) for j in range(row, last_row + 1) for i in range(col, last_col + 1)]
    print(f"{len(tiles)} imagery tiles", flush=True)
    mosaic_image = Image.new("RGB", ((last_col - col + 1) * 256, (last_row - row + 1) * 256))
    cache.mkdir(parents=True, exist_ok=True)
    with requests.Session() as session:
        session.headers["User-Agent"] = "harbour-dispatch-lantau-hills/1.0"
        for n, (i, j) in enumerate(tiles, 1):
            path = cache / f"z{ZOOM}-{i}-{j}.png"
            if not path.exists() or path.stat().st_size < 1000:
                for attempt in range(8):
                    response = session.get(f"{API}/{ZOOM}/{i}/{j}.png", timeout=40)
                    if response.status_code == 200 and len(response.content) > 1000:
                        path.write_bytes(response.content)
                        sleep(.45)
                        break
                    # The imagery service answers 429 when tiles arrive too quickly.
                    wait = 8 + 4 * attempt
                    if response.status_code == 429:
                        wait = max(wait, int(response.headers.get("Retry-After") or 0))
                    sleep(wait)
                else:
                    response.raise_for_status()
            with Image.open(path) as tile:
                tile.load()
                if tile.size != (256, 256):
                    raise ValueError(f"Unexpected imagery tile {path.name}")
                mosaic_image.paste(tile.convert("RGB"), ((i - col) * 256, (j - row) * 256))
            if n % 40 == 0:
                print(f"  {n}/{len(tiles)}", flush=True)
    rgb = np.zeros((3, height, width), dtype=np.uint8)
    reproject(np.asarray(mosaic_image).transpose(2, 0, 1), rgb,
              src_transform=from_origin(col * tile_span - MERCATOR_EDGE,
                                         MERCATOR_EDGE - row * tile_span, tile_span / 256, tile_span / 256),
              src_crs=3857, dst_transform=from_origin(left, top, METRES, METRES), dst_crs=2326,
              resampling=Resampling.average)
    return Image.fromarray(rgb.transpose(1, 2, 0))


def open_shadows(image):
    # The close surface bake lifts dim forest the same way, so slope lighting
    # does not hide the photograph. The curve is monotonic and adds no features.
    rgba = np.asarray(image).astype(np.float32)
    rgba[:, :, :3] = np.clip(26 + 198 * np.sqrt(rgba[:, :, :3] / 255), 0, 255)
    return Image.fromarray(rgba.astype(np.uint8), "RGBA")


def main(cache):
    image = mosaic(cache)
    image.putalpha(hill_mask(*image.size))
    image = open_shadows(image)
    output = DIST / "lantau-hills-ground.webp"
    credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="Lands Department Imagery Map API, https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI"
dc:rights="Imagery © The Government of the Hong Kong SAR, Lands Department. The service does not identify the capture date for these tiles."/>
</rdf:RDF></x:xmpmeta>"""
    image.save(output, quality=80, method=6, xmp=credit.encode())
    print(f"wrote {output.name} {image.size} {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    main(parser.parse_args().cache)
