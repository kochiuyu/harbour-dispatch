"""Bake the close 3D ground surface. Pass a cache directory and Hong Kong OSM
extract; requires osmium, rasterio, pyproj, scipy, numpy and Pillow. Source rasters and cropped satellite
strips are cached outside the repository. No network is used by the game.
"""
import argparse
from hashlib import sha256
from collections import defaultdict
import json
from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np
import osmium
from PIL import Image, ImageDraw
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from rasterio.windows import Window, from_bounds
from scipy.ndimage import gaussian_filter

DIST = Path(__file__).resolve().parent / "dist"
DTM = "https://www.landsd.gov.hk/landsd_psi_data/SMO/data/Whole_HK_DTM_5m.zip"
SAT = "https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N22/"
EAST, NORTH = 800000, 850000
SIZE, PIXEL = 1024, 5
SPAN = SIZE * PIXEL
ORIGIN = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
LOCAL_ROADS = {"residential", "living_street", "unclassified", "service"}
PATHS = {"pedestrian", "footway", "path", "track", "cycleway", "steps"}


def elevation(cache):
    archive = cache / "Whole_HK_DTM_5m.zip"
    if not archive.exists():
        part = archive.with_suffix(".part")
        with urlopen(DTM, timeout=120) as response, part.open("wb") as out:
            copyfileobj(response, out)
        part.replace(archive)
    path = cache / "hk-ground-5m.tif"
    if not path.exists():
        with ZipFile(archive) as src:
            asc = cache / "Whole_HK_DTM_5m.asc"
            with src.open(asc.name) as source, asc.open("wb") as out:
                copyfileobj(source, out)
        with rasterio.open(asc) as source:
            write_tiff(path, source.read(1).astype("int16")[None], source.transform, "EPSG:2326")
    return path


def write_tiff(path, bands, transform, crs):
    part = path.with_suffix(".part")
    with rasterio.open(part, "w", driver="GTiff", width=bands.shape[2], height=bands.shape[1],
                       count=len(bands), dtype=bands.dtype, crs=crs, transform=transform,
                       tiled=True, compress="deflate", predictor=2) as out:
        out.write(bands)
    part.replace(path)


def satellite(cache, lon):
    name = f"ESA_WorldCover_10m_2021_v200_N22E{lon}_S2RGBNIR.tif"
    path = cache / ("hong-kong-" + name)
    if not path.exists():
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="3"):
            with rasterio.open("/vsicurl/" + SAT + name) as src:
                bounds = (max(lon, 113.78), 22.12, min(lon + 1, 114.46), 22.58)
                window = from_bounds(*bounds, src.transform).round_offsets().round_lengths()
                write_tiff(path, src.read((1, 2, 3), window=window),
                           src.window_transform(window), src.crs)
    return path


def local_ways(pbf):
    grid = Transformer.from_crs(4326, 2326, always_xy=True)
    tiles = defaultdict(lambda: defaultdict(list))
    for way in osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        tags = way.tags
        road = tags.get("highway")
        if road not in LOCAL_ROADS and road not in PATHS:
            continue
        if (tags.get("layer", "0") != "0" or tags.get("area") == "yes" or
            any(tags.get(k, "no") != "no" for k in ("bridge", "tunnel", "indoor", "covered")) or
            tags.get("location") == "underground" or tags.get("level", "0") != "0" or
            tags.get("service") in ("parking_aisle", "driveway") or tags.get("access") == "private"):
            continue
        points = [(n.lon, n.lat) for n in way.nodes if n.location.valid()]
        if len(points) < 2:
            continue
        east, north = grid.transform(*zip(*points))
        # Coordinates in half-pixels; the same integer endpoints on both sides
        # of a tile boundary keep mapped lanes continuous when the atlas moves.
        xs = [round((e-EAST+PIXEL/2)*2/PIXEL) for e in east]
        ys = [round((NORTH+PIXEL/2-n)*2/PIXEL) for n in north]
        line = list(zip(xs, ys))
        kind = "path" if road in PATHS else "lane" if road == "service" else "street"
        for row in range(max(0,(min(ys)-4)//(SIZE*2)), min(9,(max(ys)+4)//(SIZE*2))+1):
            for col in range(max(0,(min(xs)-4)//(SIZE*2)), min(12,(max(xs)+4)//(SIZE*2))+1):
                tiles[col,row][kind].append(line)
    return tiles


def paint_ways(rgb, ways, col, row):
    for kind, width, colour, strength in (
        ("path", 1, (200, 181, 148), .88),
        ("lane", 2, (108, 113, 111), .76),
        ("street", 3, (104, 111, 111), .90),
    ):
        if not ways.get(kind):
            continue
        mask = Image.new("L", (SIZE*2, SIZE*2))
        draw = ImageDraw.Draw(mask)
        for line in ways[kind]:
            draw.line([(x-col*SIZE*2, y-row*SIZE*2) for x,y in line], fill=255, width=width)
        opacity = np.asarray(mask.resize((SIZE,SIZE), Image.Resampling.LANCZOS),
                             dtype="float32")[:, :, None] * (strength/255)
        rgb += opacity * (np.array(colour, dtype="float32") - rgb)


def render(dem, strips, col, row, ways):
    # Centre sample (0,0) is on the DTM's 5 m grid. Pad the hillshade kernel so
    # neighbouring tiles use the same surrounding samples at their common edge.
    x, y = EAST + col * SPAN, NORTH - row * SPAN
    r, c = dem.index(x, y)
    halo = 16
    height = dem.read(1, window=Window(c-halo, r-halo, SIZE+2*halo, SIZE+2*halo),
                      boundless=True, fill_value=0).astype("float32")
    height = np.maximum(0, height)
    core = np.s_[halo:-halo, halo:-halo]
    valid = height > 0
    if valid[core].sum() < 32:
        return None
    # High-frequency slope lighting complements the existing broad mesh light.
    smooth = gaussian_filter(height, 1.25)
    dz, dx = np.gradient(smooth, PIXEL)
    light = np.clip((.57*dx + .72 - .40*dz) / np.sqrt(1+dx*dx+dz*dz), 0, 1)
    relief = (light - gaussian_filter(light, 4.0))[core]
    transform = from_origin(x - PIXEL/2, y + PIXEL/2, PIXEL, PIXEL)
    bands = np.zeros((3, SIZE, SIZE), dtype="uint16")
    for src in strips:
        reproject(rasterio.band(src, (1, 2, 3)), bands, dst_transform=transform,
                  dst_crs="EPSG:2326", src_nodata=0, dst_nodata=0, init_dest_nodata=False,
                  resampling=Resampling.bilinear)
    rgb = bands.transpose(1, 2, 0).astype("float32")
    valid_rgb = np.all(rgb > 0, axis=2)
    # Lift dim forest and soften bright roofs so mapped paths and buildings stay legible.
    rgb = 32 + 213 * np.sqrt(np.clip(rgb / 3300, 0, 1))
    rgb *= (1 + .60 * relief[..., None])
    paint_ways(rgb, ways, col, row)
    alpha = valid[core] * valid_rgb * np.clip(gaussian_filter(valid.astype("float32"), 2)[core], 0, 1)
    rgba = np.dstack((np.clip(rgb, 0, 255), 255 * alpha)).astype("uint8")
    rgba[rgba[:, :, 3] == 0] = 0
    return Image.fromarray(rgba)


def main(cache, pbf):
    cache.mkdir(parents=True, exist_ok=True)
    folder = DIST / "ground-detail"
    folder.mkdir(exist_ok=True)
    files = {}
    ways = local_ways(pbf)
    with rasterio.open(elevation(cache)) as dem, rasterio.open(satellite(cache, 113)) as west, \
            rasterio.open(satellite(cache, 114)) as east:
        for row in range(10):
            for col in range(13):
                image = render(dem, (west, east), col, row, ways[col,row])
                if image is None:
                    continue
                key = f"{col}-{row}"
                path = folder / (key + ".webp")
                image.save(path, quality=77, method=4)
                files[key] = sha256(path.read_bytes()).hexdigest()[:12]
    manifest = {"origin": [EAST-ORIGIN[0]-PIXEL/2, ORIGIN[1]-NORTH-PIXEL/2],
                "span": SPAN, "pixels": SIZE, "tiles": files,
                "source": "Terrain © Hong Kong SAR Government, Lands Department. "
                          "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data "
                          "(2021) processed by ESA WorldCover consortium, CC BY 4.0. "
                          "Local roads and paths © OpenStreetMap contributors, ODbL 1.0."}
    (folder / "index.json").write_bytes(json.dumps(manifest, indent=2).encode() + b"\n")
    print(f"{len(files)} surface tiles, {sum((folder / (k+'.webp')).stat().st_size for k in files):,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("pbf", type=Path, help="Geofabrik Hong Kong extract, hong-kong-261203.osm.pbf")
    args = parser.parse_args()
    main(args.cache, args.pbf)
