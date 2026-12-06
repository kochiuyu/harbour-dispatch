"""Bake the 25 m Lion Rock preview from the Lands Department HK1980 5 m DTM.

Run with the path to Whole_HK_DTM_5m.asc or its lossless hk-ground-5m.tif.
The rectangle uses the shipped coarse grid as its horizontal reference.
"""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import Window

DIST = Path(__file__).resolve().parent / "dist"
CELLS = (400, 264, 443, 283)
SUBDIVISIONS = 4


def survey_samples(dataset, east, north):
    """Bilinear survey heights at HK1980 coordinates, relative to pixel centres."""
    col, row = (~dataset.transform) * (east, north)
    col, row = col - 0.5, row - 0.5
    i, j = np.floor(col).astype(int), np.floor(row).astype(int)
    u, v = col - i, row - j
    left, top = i.min(), j.min()
    window = Window(left, top, i.max()-left+2, j.max()-top+2)
    band = dataset.read(1, window=window, masked=True)
    if np.ma.getmaskarray(band).any() or np.any(band == -9999):
        raise ValueError("Missing survey coverage in the Lion Rock window")
    i, j = i-left, j-top
    return ((1-v)*((1-u)*band[j,i]+u*band[j,i+1])
            + v*((1-u)*band[j+1,i]+u*band[j+1,i+1]))


def main(source):
    base = json.loads((DIST / "terrain-data.json").read_bytes())
    west, north, east, south = CELLS
    cols = np.arange(west*SUBDIVISIONS, east*SUBDIVISIONS+1)/SUBDIVISIONS
    rows = np.arange(north*SUBDIVISIONS, south*SUBDIVISIONS+1)/SUBDIVISIONS
    x, z = np.meshgrid((base["x0"]+cols*base["step"])/.022,
                       (base["z0"]+rows*base["step"])/.022)
    origin = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    with rasterio.open(source) as dem:
        if dem.crs and dem.crs.to_epsg() != 2326:
            raise ValueError("Expected HK1980 Grid (EPSG:2326)")
        if not np.allclose(dem.res, (5, 5)):
            raise ValueError("Expected the 5 m Lands Department survey")
        heights = survey_samples(dem, origin[0]+x, origin[1]-z)
    payload = dict(cells=CELLS, subdivisions=SUBDIVISIONS,
                   source="Hong Kong Lands Department, 5 m DTM, HK1980 Grid (EPSG:2326)",
                   decimetres=base64.b64encode(np.rint(heights*10).astype("<i2").tobytes()).decode())
    (DIST / "lion-rock-elevation.json").write_bytes(json.dumps(payload, separators=(",", ":")).encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("survey", type=Path)
    main(parser.parse_args().survey)
