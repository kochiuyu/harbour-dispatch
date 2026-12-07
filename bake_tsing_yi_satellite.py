"""Bake the island-wide Sentinel-2 reference. Requires Node, rasterio, pyproj, numpy and Pillow."""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
from rasterio.windows import Window, from_bounds

ROOT = Path(__file__).resolve().parent
SCENE = "S2B_49QHE_20260314_0_L2A"
SOURCE = ("https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
          f"49/Q/HE/2026/3/{SCENE}/TCI.tif")
WEST, NORTH, SPAN, PIXELS = -13400, 7500, 5120, 512


def tsing_yi_mask():
    # Use the same simplified OSM island outline that clips the chart and terrain.
    rings = json.loads(subprocess.check_output(
        ["node", "-e", "process.stdout.write(JSON.stringify(require('./dist/coast.js').rings()))"], cwd=ROOT))
    candidates = []
    for ring in rings:
        x, z = zip(*ring)
        if (WEST < min(x) < -11000 < max(x) < WEST + SPAN
                and NORTH < min(z) < 9600 < max(z) < NORTH + SPAN):
            candidates.append(ring)
    if len(candidates) != 1:
        raise ValueError("Expected one island outline around the centre of Tsing Yi")
    scale = PIXELS * 4 / SPAN
    mask = Image.new("L", (PIXELS * 4, PIXELS * 4))
    ImageDraw.Draw(mask).polygon([((x-WEST)*scale, (z-NORTH)*scale) for x, z in candidates[0]], fill=255)
    return mask.resize((PIXELS, PIXELS), Image.Resampling.LANCZOS)


def true_colour():
    east, north = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    left, top = east + WEST, north - NORTH
    target = from_origin(left, top, SPAN / PIXELS, SPAN / PIXELS)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT=30):
        with rasterio.open("/vsicurl/" + SOURCE) as src:
            bounds = transform_bounds(2326, src.crs, left, top-SPAN, left+SPAN, top)
            window = from_bounds(*bounds, src.transform).round_offsets()
            window = Window(window.col_off-3, window.row_off-3,
                            window.width+6, window.height+6).round_lengths()
            if window != window.intersection(Window(0, 0, src.width, src.height)):
                raise ValueError("The selected granule does not cover the full island frame")
            output = np.zeros((3, PIXELS, PIXELS), dtype="uint8")
            reproject(src.read((1, 2, 3), window=window), output,
                      src_transform=src.window_transform(window), src_crs=src.crs,
                      dst_transform=target, dst_crs=2326, resampling=Resampling.bilinear)
    if not np.any(output, axis=0).all():
        raise ValueError("Missing pixels in the reference image")
    return Image.fromarray(output.transpose(1, 2, 0))


if __name__ == "__main__":
    photo = true_colour()
    photo.putalpha(tsing_yi_mask())
    photo.save(ROOT / "dist" / "tsing-yi-satellite.webp", quality=93, method=6)
