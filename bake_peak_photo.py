"""Bake The Peak ground image from the Lands Department Imagery Map.

The frame is the existing peak building survey, in the map's local east/south metres.
Zoom 17 tiles are reprojected to a one-metre grid. Imagery © The Government of the
Hong Kong SAR, Lands Department. The map already shows that department's logo.
"""
import math
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent
# The peak survey in dist/territory-detail.js / peak-buildings.json.
WEST, NORTH, WIDTH, HEIGHT = -6340, 17628, 1586, 1415
ZOOM = 17
MERCATOR_EDGE = 20037508.342789244
API = "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84"
ORIGIN = (114.2045, 22.4352)


def bake(cache):
    to_grid = Transformer.from_crs(4326, 2326, always_xy=True)
    to_wgs = Transformer.from_crs(2326, 4326, always_xy=True)
    origin_east, origin_north = to_grid.transform(*ORIGIN)
    left, top = origin_east + WEST, origin_north - NORTH

    def mercator(east, north):
        lon, lat = to_wgs.transform(east, north)
        x = math.radians(lon) * MERCATOR_EDGE / math.pi
        y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * MERCATOR_EDGE / math.pi
        return x, y

    corners = [mercator(left, top), mercator(left + WIDTH, top),
               mercator(left, top - HEIGHT), mercator(left + WIDTH, top - HEIGHT)]
    xs, ys = zip(*corners)
    tile_span = 2 * MERCATOR_EDGE / 2 ** ZOOM
    col, last_col = math.floor((min(xs) + MERCATOR_EDGE) / tile_span), math.floor((max(xs) + MERCATOR_EDGE) / tile_span)
    row, last_row = math.floor((MERCATOR_EDGE - max(ys)) / tile_span), math.floor((MERCATOR_EDGE - min(ys)) / tile_span)
    cache.mkdir(parents=True, exist_ok=True)
    mosaic = Image.new("RGB", ((last_col - col + 1) * 256, (last_row - row + 1) * 256))
    for j in range(row, last_row + 1):
        for i in range(col, last_col + 1):
            path = cache / f"z{ZOOM}-{i}-{j}.png"
            if not path.exists():
                url = f"{API}/{ZOOM}/{i}/{j}.png"
                path.write_bytes(urllib.request.urlopen(url, timeout=30).read())
            with Image.open(path) as tile:
                if tile.size != (256, 256):
                    raise ValueError("Unexpected imagery tile dimensions")
                mosaic.paste(tile.convert("RGB"), ((i - col) * 256, (j - row) * 256))
    pixels = np.asarray(mosaic)
    columns = np.arange(WIDTH) + .5
    rows = np.arange(HEIGHT) + .5
    east, north = np.meshgrid(left + columns, top - rows)
    lon, lat = to_wgs.transform(east, north)
    mx = np.radians(lon) * MERCATOR_EDGE / np.pi
    my = np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) * MERCATOR_EDGE / np.pi
    origin_x = col * tile_span - MERCATOR_EDGE
    origin_y = MERCATOR_EDGE - row * tile_span
    sample_x = (mx - origin_x) / (tile_span / 256) - .5
    sample_y = (origin_y - my) / (tile_span / 256) - .5
    x0 = np.floor(sample_x).astype(np.int32)
    y0 = np.floor(sample_y).astype(np.int32)
    if x0.min() < 0 or y0.min() < 0 or x0.max() >= pixels.shape[1] - 1 or y0.max() >= pixels.shape[0] - 1:
        raise ValueError("The imagery mosaic does not cover the peak survey")
    tx = sample_x - x0
    ty = sample_y - y0
    output = np.empty((HEIGHT, WIDTH, 3), dtype=np.uint8)
    for channel in range(3):
        band = pixels[:, :, channel]
        a = band[y0, x0]
        b = band[y0, x0 + 1]
        c = band[y0 + 1, x0]
        d = band[y0 + 1, x0 + 1]
        mixed = a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty
        output[:, :, channel] = np.clip(mixed, 0, 255)
    image = Image.fromarray(output, "RGB")
    image.save(ROOT / "dist" / "peak-photo.webp", quality=86, method=5)


if __name__ == "__main__":
    bake(ROOT / ".cache" / "peak-imagery")
