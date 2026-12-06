"""Crop the January 2025 Lands Department TDOP to the passenger terminals at 1 m.

Pass the directory containing the T9-NE-C and T9-NE-D GeoTIFFs and their world
files. Obtain the two sheets via the download links in the TDOP CSDI index,
landsd_rcd_1701762716904_4826. Dependencies: rasterio, numpy and Pillow.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds


def bake(folder):
    # HK1980 easting at the west pixel edge, northing at the north pixel edge.
    west, north, width, height = 808650, 820425, 4096, 2048
    rgb = np.zeros((height, width, 3), dtype="uint8")
    covered = np.zeros((height, width), dtype=bool)
    for short in ("9nec", "9ned"):
        [path] = list(folder.glob(f"tdop{short}2025*.tif"))
        with rasterio.open(path) as source:
            if not np.allclose((source.transform.a, source.transform.e), (.25, -.25)):
                raise ValueError(f"Unexpected TDOP pixel size in {path}")
            x0 = max(0, round(source.bounds.left - west))
            x1 = min(width, round(source.bounds.right - west))
            y0 = max(0, round(north - source.bounds.top))
            y1 = min(height, round(north - source.bounds.bottom))
            window = from_bounds(west+x0, north-y1, west+x1, north-y0, source.transform)
            pixels = source.read((1, 2, 3), window=window, out_shape=(3, y1-y0, x1-x0),
                                 resampling=Resampling.average)
            rgb[y0:y1, x0:x1] = pixels.transpose(1, 2, 0)
            covered[y0:y1, x0:x1] = True
    if not covered.all():
        raise ValueError("TDOP sheets do not cover the terminal frame")
    output = Path(__file__).resolve().parent / "dist" / "hkia-ground.webp"
    credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="DATA.GOV.HK, Lands Department, True Digital Orthophoto, 11 January 2025"
dc:rights="© Hong Kong SAR Government, Lands Department"/></rdf:RDF></x:xmpmeta>"""
    Image.fromarray(rgb).save(output, quality=83, method=6, xmp=credit.encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    bake(parser.parse_args().folder)
