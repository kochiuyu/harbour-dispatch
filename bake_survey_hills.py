"""Bake the remaining soft hill and ground photographs from cited sources.

Hong Kong frames use the Lands Department Imagery Map, the same service as the
published Tung Chung hillside and the Discovery Bay course. The broad colour is
pulled toward the live green-and-beige chart. Gullies and canopy stay.

Shenzhen and Macau are outside that imagery. Those frames use the ESA
WorldCover 2021 Sentinel-2 colour already credited for the close ground
surface. It is 10 m colour, not a new survey, and it is left out if the
raster cannot be read.

Pass a tile cache directory. Requires rasterio, numpy, Pillow, requests and
pyproj. Tiles are cached and fetched one at a time. This does not rewrite
dist/lantau-hills-ground.webp.
"""
import argparse
import base64
import io
import json
import math
from pathlib import Path
from time import sleep

import numpy as np
from PIL import Image, ImageFilter
try:
    import requests
except ImportError:
    requests = None
try:
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import reproject, Resampling, transform_bounds
    from rasterio.windows import Window, from_bounds
except ImportError:  # the Yantian retouch uses the charts already on disk
    rasterio = from_origin = reproject = Resampling = transform_bounds = Window = from_bounds = None

DIST = Path(__file__).resolve().parent / "dist"
API = "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84"
SAT = "https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N22/"
ZOOM = 16
METRES = 4
MERCATOR_EDGE = 20037508.342789244
HILL_CLEAR, HILL_OPAQUE = 48, 220
TARGET = np.array([120, 140, 114], dtype=np.float32)

# East, south, width, height, in metres. Frames stay off the published Lantau
# photograph and off the airport photograph. The Discovery Bay course stays
# earlier in the photo list, so it still wins on its own lawn.
LANDS = [
    ("repulse", "survey-repulse-hills.webp", (-3200, 20000, 5000, 3200), "hill"),
    ("stanley", "survey-stanley-hills.webp", (-400, 23200, 3800, 3200), "hill"),
    ("shek-o", "survey-shek-o-hills.webp", (3600, 21800, 4200, 4600), "hill"),
    ("tsing-yi", "survey-tsing-yi-ground.webp", (-12600, 7200, 4800, 4200), "land"),
    ("tuen-mun", "survey-tuen-mun-hills.webp", (-29000, 2200, 7000, 5200), "hill"),
    ("shing-mun", "survey-shing-mun-hills.webp", (-9000, 3200, 5200, 3400), "hill"),
    ("discovery-bay", "survey-discovery-bay-hills.webp", (-22400, 13800, 4600, 4000), "hill"),
    ("wan-chai", "survey-wan-chai-hills.webp", (-4200, 16800, 3800, 4600), "hill"),
    ("aberdeen", "survey-aberdeen-hills.webp", (-7600, 19200, 4000, 3000), "hill"),
    ("lion-rock", "survey-lion-rock-hills.webp", (-4600, 7000, 5200, 3600), "hill"),
]
# Outside the Lands imagery. 10 m Sentinel-2 only.
SENTINEL = [
    ("boundary", "survey-boundary-shenzhen.webp", (-15000, -13000, 8000, 5500), "border"),
    ("baoan", "survey-baoan-ground.webp", (-46000, -26000, 9000, 7000), "open"),
    ("macau", "survey-macau-ground.webp", (-67000, 28500, 8000, 6000), "open"),
    # East of the mapped boundary, so the whole frame is outside Hong Kong.
    ("meisha", "survey-meisha-ground.webp", (3500, -20500, 11000, 6500), "open"),
]
# Close views that were still on the soft chart. Same Imagery Map and the same
# 4 m grade as the frames above. Flat ground, including reclamations the coarse
# height grid barely clears, uses "flat". Hills stay on rising ground.
# Frames stop short of every photograph already published.
EXTRA_LANDS = [
    # 320 m clear of every published frame, so the 300 m photo search cannot swap them.
    ("lamma-north", "survey-lamma-north.webp", (-11000, 21400, 3080, 4800), "flat"),
    ("tai-o", "survey-tai-o.webp", (-38000, 17200, 6180, 5600), "flat"),
    ("peng-chau", "survey-peng-chau.webp", (-17480, 15400, 1880, 2200), "flat"),
    ("waglan", "survey-waglan.webp", (9600, 27000, 1600, 1600), "flat"),
    ("po-toi", "survey-po-toi.webp", (4400, 27600, 3200, 3800), "flat"),
    ("hei-ling-chau", "survey-hei-ling-chau.webp", (-18800, 19000, 3000, 2800), "flat"),
    ("kam-shan", "survey-kam-shan.webp", (-7000, 6920, 2080, 3080), "hill"),
    ("peak-west", "survey-peak-west.webp", (-7800, 16600, 3280, 2280), "hill"),
    ("mai-po", "survey-mai-po.webp", (-19200, -7180, 3880, 2980), "flat"),
    ("kiu-tsui", "survey-kiu-tsui.webp", (7800, 5600, 2200, 3600), "flat"),
    ("tung-ping-chau", "survey-tung-ping-chau.webp", (22000, -13600, 2800, 2800), "flat"),
]
# Shenzhen close views were tried with the credited 10 m Sentinel colour and
# left unpublished: the Sha Tau Kok frame cut the town, and the coast south of
# the Bao'an photograph did not improve that view.
EXTRA_SENTINEL = [
]


def origin_hk():
    from pyproj import Transformer
    return Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)


def terrain_heights():
    packet = json.loads((DIST / "terrain-data.json").read_text())
    raw = np.frombuffer(__import__("base64").b64decode(packet["cells"]), dtype=np.uint8)
    cells = raw.reshape(packet["rows"], packet["cols"], 4)
    heights = cells[:, :, 0].astype(np.float32) + cells[:, :, 1].astype(np.float32) * 256
    return packet, heights, cells[:, :, 3]


def _grid_sample(frame, width, height, packet, values, outside):
    x0, z0, step = packet["x0"], packet["z0"], packet["step"]
    east = frame[0] + (np.arange(width) + .5) * (frame[2] / width)
    south = frame[1] + (np.arange(height) + .5) * (frame[3] / height)
    cols = np.rint((east * .022 - x0) / step)
    rows = np.rint((south * .022 - z0) / step)
    col_ok = (cols >= 0) & (cols <= packet["cols"] - 1)
    row_ok = (rows >= 0) & (rows <= packet["rows"] - 1)
    cols = np.clip(cols, 0, packet["cols"] - 1).astype(int)
    rows = np.clip(rows, 0, packet["rows"] - 1).astype(int)
    sampled = values[np.ix_(rows, cols)]
    return np.where(row_ok[:, None] & col_ok[None, :], sampled, outside)


def sample_height(frame, width, height, packet, heights):
    return _grid_sample(frame, width, height, packet, heights, 0)


def edge_fade(width, height, metres):
    margin = 220 / metres
    x = np.minimum(np.arange(width), np.arange(width)[::-1])
    y = np.minimum(np.arange(height), np.arange(height)[::-1])
    return np.clip(np.minimum(x, y[:, None]) / margin, 0, 1)


def land_mask(frame, width, height, mode, packet, heights):
    sampled = sample_height(frame, width, height, packet, heights)
    if mode == "land":
        rise = np.clip((sampled - 2) / 10, 0, 1)
        floor = 1.2
    else:
        rise = np.clip((sampled - HILL_CLEAR) / (HILL_OPAQUE - HILL_CLEAR), 0, 1)
        floor = 45
    rise = rise * rise * (3 - 2 * rise)
    alpha = (rise * edge_fade(width, height, METRES) * 255).astype(np.float32)
    softened = np.asarray(Image.fromarray(alpha.astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(radius=140 / METRES)), dtype=np.float32)
    softened[sampled <= floor] = 0
    return Image.fromarray(np.clip(softened, 0, 255).astype(np.uint8), "L")


def flat_mask(frame, width, height, packet, heights, cover):
    """Ground above the sea, including flat reclamations the height grid leaves at zero.

    WorldCover open water stays clear. A short close fills reclamation the
    coarse grid calls water, without spreading the photograph into open sea.
    The frame edge is faded after the shore blur, so the rectangle does not
    leave a hard cut. Small islands keep a solid centre.
    """
    sampled = sample_height(frame, width, height, packet, heights)
    classes = _grid_sample(frame, width, height, packet, cover, 0)
    water = classes == 80
    missed = (~water) & (classes > 0) & (sampled <= 1.2)
    rise = np.clip((sampled - 1.2) / 4.0, 0, 1)
    rise = np.maximum(rise, missed.astype(np.float32))
    rise = rise * rise * (3 - 2 * rise)
    near = np.asarray(Image.fromarray((rise * 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(radius=max(1, round(100 / METRES)))), dtype=np.float32) / 255
    filled = np.maximum(rise, np.where(near > 0.42, near, 0).astype(np.float32))
    soft = np.asarray(Image.fromarray((np.clip(filled, 0, 1) * 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(radius=max(1, round(48 / METRES)))), dtype=np.float32)
    soft *= edge_fade(width, height, METRES)
    open_sea = water & (near < 0.22) & (sampled <= 1.2)
    soft[open_sea] = 0
    return Image.fromarray(np.clip(soft, 0, 255).astype(np.uint8), "L")


def load_boundary():
    text = (DIST / "north-data.js").read_text()
    start = text.index('"boundary":')
    i = text.index("[", start)
    depth = 0
    for j in range(i, len(text)):
        if text[j] == "[":
            depth += 1
        elif text[j] == "]":
            depth -= 1
            if depth == 0:
                return json.loads(text[i:j + 1])
    raise ValueError("boundary array did not close")


def boundary_z(boundary, east):
    found = []
    for (x0, z0), (x1, z1) in zip(boundary, boundary[1:]):
        if (x0 - east) * (x1 - east) > 0:
            continue
        if x1 == x0:
            found.append(min(z0, z1))
        else:
            found.append(z0 + (east - x0) * (z1 - z0) / (x1 - x0))
    return min(found) if found else float("nan")


def open_mask(image, frame, kind, boundary):
    height, width = image.size[1], image.size[0]
    # The satellite bake already clears nodata and open water in the alpha.
    base = np.asarray(image.getchannel("A")).astype(np.float32) if "A" in image.getbands() else np.full((height, width), 255)
    alpha = base * edge_fade(width, height, 10)
    if kind == "border":
        east = frame[0] + (np.arange(width) + .5) * (frame[2] / width)
        south = frame[1] + (np.arange(height) + .5) * (frame[3] / height)
        line = np.array([boundary_z(boundary, x) for x in east], dtype=np.float32)
        # Smaller south is further north. Keep the photograph on the Shenzhen side.
        shenzhen = south[:, None] < (line[None, :] - 80)
        known = np.isfinite(line)
        alpha[~(shenzhen & known[None, :])] = 0
    softened = np.asarray(Image.fromarray(np.clip(alpha, 0, 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(radius=6)), dtype=np.float32)
    if kind == "border":
        east = frame[0] + (np.arange(width) + .5) * (frame[2] / width)
        south = frame[1] + (np.arange(height) + .5) * (frame[3] / height)
        line = np.array([boundary_z(boundary, x) for x in east], dtype=np.float32)
        shenzhen = south[:, None] < (line[None, :] - 40)
        known = np.isfinite(line)
        softened[~(shenzhen & known[None, :])] = 0
    softened[base < 8] = 0
    return Image.fromarray(np.clip(softened, 0, 255).astype(np.uint8), "L")


def _gaussian_kernel(radius):
    radius = max(1.0, float(radius))
    half = max(1, int(round(radius * 3)))
    axis = np.arange(-half, half + 1, dtype=np.float32)
    kernel = np.exp(-0.5 * (axis / radius) ** 2)
    kernel /= kernel.sum()
    return kernel


def _blur(image, radius):
    """Separable blur. image is float32, shaped (rows, cols) or (rows, cols, channels)."""
    kernel = _gaussian_kernel(radius)
    pad = len(kernel) // 2

    def along(arr, axis):
        pads = [(0, 0)] * arr.ndim
        pads[axis] = (pad, pad)
        padded = np.pad(arr, pads, mode="edge")
        total = np.zeros_like(arr, dtype=np.float32)
        for index, weight in enumerate(kernel):
            sl = [slice(None)] * arr.ndim
            sl[axis] = slice(index, index + arr.shape[axis])
            total += weight * padded[tuple(sl)]
        return total

    return along(along(image.astype(np.float32), 1), 0)


def _blur_weighted(rgb, weight, radius):
    cover = _blur(weight.astype(np.float32), radius)
    mixed = _blur(rgb.astype(np.float32) * weight[..., None], radius)
    return mixed / np.maximum(cover, 1e-3)[..., None]


def _sample_chart(chart, east, south, bounds):
    """Bilinear sample. bounds are west, north, east, south of the image edges."""
    west, north, right, lower = bounds
    pixels = np.asarray(chart.convert("RGB"), dtype=np.float32)
    height, width = pixels.shape[:2]
    x = (east - west) / (right - west) * width - 0.5
    y = (south - north) / (lower - north) * height - 0.5
    x0 = np.floor(x).astype(int)
    y0 = np.floor(y).astype(int)
    wx = (x - x0)[..., None].astype(np.float32)
    wy = (y - y0)[..., None].astype(np.float32)
    x0 = np.clip(x0, 0, width - 1)
    y0 = np.clip(y0, 0, height - 1)
    x1 = np.clip(x0 + 1, 0, width - 1)
    y1 = np.clip(y0 + 1, 0, height - 1)
    top = pixels[y0, x0] * (1 - wx) + pixels[y0, x1] * wx
    bottom = pixels[y1, x0] * (1 - wx) + pixels[y1, x1] * wx
    return top * (1 - wy) + bottom * wy


def _terrain_chart_bounds():
    # northern-chart.webp covers the terrain vertex grid, not a second survey.
    head = (DIST / "terrain-data.json").read_text(encoding="utf-8", errors="ignore")[:400]
    values = {}
    for key in ("x0", "z0", "step", "cols", "rows"):
        marker = '"%s":' % key
        start = head.index(marker) + len(marker)
        values[key] = float(head[start:].split(",", 1)[0])
    scale = 0.022
    west = values["x0"] / scale
    north = values["z0"] / scale
    east = west + (values["cols"] - 1) * values["step"] / scale
    south = north + (values["rows"] - 1) * values["step"] / scale
    return west, north, east, south


def _meisha_chart():
    packet = json.loads((DIST / "shenzhen-meisha-buildings.json").read_text())
    ground = packet["ground"]
    encoded = ground["image"].split(",", 1)[1]
    image = Image.open(io.BytesIO(base64.b64decode(encoded)))
    west, north, east, south = ground["frame"]
    return image, (west, north, east, south)


def retouch_yantian(image):
    """Pull the Yantian part of the Meisha frame toward the chart and soften its cut.

    The frame's south edge is a straight east-west line through Yantian, and the
    shared hillside grade leaves that town darker and greener than the beige
    chart around it. Dameisha and Xiaomeisha stay on the published grade.
    Open water stays transparent. Other survey photographs are not read.
    """
    rgba = np.asarray(image.convert("RGBA")).astype(np.float32)
    rgb, alpha = rgba[:, :, :3], rgba[:, :, 3]
    height, width = alpha.shape
    frame = next(item[2] for item in SENTINEL if item[0] == "meisha")
    columns = np.arange(width, dtype=np.float32)
    rows = np.arange(height, dtype=np.float32)
    east = frame[0] + (columns + 0.5) * (frame[2] / width)
    south = frame[1] + (rows + 0.5) * (frame[3] / height)
    east_grid, south_grid = np.meshgrid(east, south)
    northern = Image.open(DIST / "northern-chart.webp")
    meisha, meisha_bounds = _meisha_chart()
    # The Hong Kong chart ends on its north edge. North of that, the Meisha
    # extension is the chart already drawn for this shore.
    north_edge = _terrain_chart_bounds()[1]
    target = np.empty_like(rgb)
    above = south_grid < north_edge
    target[above] = _sample_chart(meisha, east_grid[above], south_grid[above], meisha_bounds)
    target[~above] = _sample_chart(northern, east_grid[~above], south_grid[~above], _terrain_chart_bounds())
    chart_water = (target[:, :, 2] > target[:, :, 0] + 18) & (target[:, :, 1] > 160) & (target[:, :, 2] > 160)
    land = alpha > 8
    blur = 16  # 160 m at 10 m pixels: broad colour only
    photo_low = _blur_weighted(rgb, land, blur)
    chart_low = _blur_weighted(target, ~chart_water, blur)
    detail = rgb - photo_low
    matched = np.clip(chart_low + detail * 0.92, 0, 255)
    # Full match west of Dameisha. The south edge is matched across the whole
    # frame so that cut does not stay green, then the match fades before Dameisha.
    distance_south = (height - 1 - rows) * (frame[3] / height)
    yantian = 1 - np.clip((east - 8600) / 700, 0, 1)
    yantian = yantian * yantian * (3 - 2 * yantian)
    south_fix = 1 - np.clip(distance_south / 1500, 0, 1)
    south_fix = south_fix * south_fix * (3 - 2 * south_fix)
    weight = np.maximum(yantian[None, :], south_fix[:, None])
    weight = np.where(land & ~chart_water, weight, 0).astype(np.float32)
    graded = rgb * (1 - weight[..., None]) + matched * weight[..., None]
    # The old 220 m edge is a hard line at this camera. Carry the same alpha
    # out over a longer south and west fade. Never raise alpha, so water stays clear.
    distance_west = columns * (frame[2] / width)
    south_keep = np.clip(distance_south / 1100, 0, 1).astype(np.float32)
    south_keep = south_keep * south_keep * (3 - 2 * south_keep)
    west_keep = np.clip(distance_west / 700, 0, 1).astype(np.float32)
    west_keep = west_keep * west_keep * (3 - 2 * west_keep)
    faded = np.minimum(alpha, alpha * south_keep[:, None] * west_keep[None, :])
    out = Image.fromarray(np.clip(graded, 0, 255).astype(np.uint8), "RGB")
    out.putalpha(Image.fromarray(np.clip(faded, 0, 255).astype(np.uint8), "L"))
    return out


def grade_like_the_chart(image, mask, metres):
    rgb = np.asarray(image.convert("RGB")).astype(np.float32)
    opened = np.power(np.clip(rgb / 255, 0, 1), 0.85) * 255
    low = np.empty_like(opened)
    radius = max(8, int(round(140 / metres)))
    for channel in range(3):
        channel_image = np.ascontiguousarray(opened[:, :, channel].astype(np.uint8))
        low[:, :, channel] = np.asarray(
            Image.fromarray(channel_image).filter(ImageFilter.GaussianBlur(radius)),
            dtype=np.float32)
    detail = opened - low
    covered = np.asarray(mask) > 160
    if int(covered.sum()) < 1000:
        covered = np.asarray(mask) > 8
    if int(covered.sum()) < 100:
        covered = np.ones(opened.shape[:2], dtype=bool)
    low_mean = low[covered].mean(axis=0)
    broad = TARGET + (low - low_mean) * 0.34
    detail[:, :, 2] *= 0.78
    detail[:, :, 0] *= 1.04
    graded = np.clip(broad + detail * 0.92, 0, 255).astype(np.uint8)
    out = Image.fromarray(graded, "RGB")
    out.putalpha(mask)
    return out


def tile_range(frame, zoom=None):
    zoom = ZOOM if zoom is None else zoom
    origin_e, origin_n = origin_hk()
    x, z, width_m, height_m = frame
    left, top = origin_e + x, origin_n - z
    west, south, right, upper = transform_bounds(2326, 3857, left, top - height_m, left + width_m, top)
    tile_span = 2 * MERCATOR_EDGE / (2 ** zoom)
    col = math.floor((west + MERCATOR_EDGE) / tile_span)
    row = math.floor((MERCATOR_EDGE - upper) / tile_span)
    last_col = math.floor((right + MERCATOR_EDGE) / tile_span)
    last_row = math.floor((MERCATOR_EDGE - south) / tile_span)
    return col, row, last_col, last_row, tile_span, left, top


def download(cache, frames, zoom=None):
    zoom = ZOOM if zoom is None else zoom
    needed = []
    seen = set()
    for frame in frames:
        col, row, last_col, last_row, *_ = tile_range(frame, zoom)
        for j in range(row, last_row + 1):
            for i in range(col, last_col + 1):
                if (i, j) not in seen:
                    seen.add((i, j))
                    needed.append((i, j))
    print(f"{len(needed)} unique imagery tiles", flush=True)
    cache.mkdir(parents=True, exist_ok=True)
    with requests.Session() as session:
        session.headers["User-Agent"] = "harbour-dispatch-survey-hills/1.0"
        for n, (i, j) in enumerate(needed, 1):
            path = cache / f"z{zoom}-{i}-{j}.png"
            if path.exists() and path.stat().st_size > 1000:
                continue
            for attempt in range(8):
                response = session.get(f"{API}/{zoom}/{i}/{j}.png", timeout=40)
                if response.status_code == 200 and len(response.content) > 1000:
                    path.write_bytes(response.content)
                    sleep(.45)
                    break
                wait = 8 + 4 * attempt
                if response.status_code == 429:
                    wait = max(wait, int(response.headers.get("Retry-After") or 0))
                sleep(wait)
            else:
                response.raise_for_status()
            if n % 40 == 0:
                print(f"  {n}/{len(needed)}", flush=True)
    return len(needed)


def mosaic(frame, cache, metres, zoom=None):
    zoom = ZOOM if zoom is None else zoom
    x, z, width_m, height_m = frame
    width, height = width_m // metres, height_m // metres
    col, row, last_col, last_row, tile_span, left, top = tile_range(frame, zoom)
    mosaic_image = Image.new("RGB", ((last_col - col + 1) * 256, (last_row - row + 1) * 256))
    for j in range(row, last_row + 1):
        for i in range(col, last_col + 1):
            path = cache / f"z{zoom}-{i}-{j}.png"
            with Image.open(path) as tile:
                tile.load()
                if tile.size != (256, 256):
                    raise ValueError(f"Unexpected imagery tile {path.name}")
                mosaic_image.paste(tile.convert("RGB"), ((i - col) * 256, (j - row) * 256))
    rgb = np.zeros((3, height, width), dtype=np.uint8)
    reproject(np.asarray(mosaic_image).transpose(2, 0, 1), rgb,
              src_transform=from_origin(col * tile_span - MERCATOR_EDGE,
                                         MERCATOR_EDGE - row * tile_span, tile_span / 256, tile_span / 256),
              src_crs=3857, dst_transform=from_origin(left, top, metres, metres), dst_crs=2326,
              resampling=Resampling.average)
    return Image.fromarray(rgb.transpose(1, 2, 0))


def sentinel_image(frame):
    from pyproj import Transformer
    to_wgs = Transformer.from_crs(2326, 4326, always_xy=True)
    origin_e, origin_n = origin_hk()
    x, z, width_m, height_m = frame
    corners = [(x, z), (x + width_m, z), (x, z + height_m), (x + width_m, z + height_m)]
    lons, lats = [], []
    for east, south in corners:
        lon, lat = to_wgs.transform(origin_e + east, origin_n - south)
        lons.append(lon)
        lats.append(lat)
    width, height = width_m // 10, height_m // 10
    left, top = origin_e + x, origin_n - z
    # The GeoTIFF stores Sentinel reflectance as uint16 with a 0.0001 scale.
    # The close-ground baker already lifts it with this square-root curve.
    bands = np.zeros((4, height, width), dtype=np.float32)
    covered = np.zeros((height, width), dtype=bool)
    for lon in range(math.floor(min(lons)), math.floor(max(lons)) + 1):
        name = f"ESA_WorldCover_10m_2021_v200_N22E{lon}_S2RGBNIR.tif"
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="3",
                          GDAL_HTTP_TIMEOUT=60):
            with rasterio.open("/vsicurl/" + SAT + name) as src:
                bounds = transform_bounds(2326, src.crs, left, top - height_m, left + width_m, top)
                window = from_bounds(*bounds, src.transform).round_offsets()
                window = Window(window.col_off - 2, window.row_off - 2, window.width + 4, window.height + 4)
                window = window.round_lengths().intersection(Window(0, 0, src.width, src.height))
                if window.width < 2 or window.height < 2:
                    continue
                part = np.zeros_like(bands)
                reproject(src.read((1, 2, 3, 4), window=window).astype(np.float32), part,
                          src_transform=src.window_transform(window), src_crs=src.crs,
                          dst_transform=from_origin(left, top, 10, 10), dst_crs=2326,
                          src_nodata=0, dst_nodata=0, resampling=Resampling.bilinear)
                use = np.all(part[:3] > 0, axis=0) & ~covered
                bands[:, use] = part[:, use]
                covered |= use
    if covered.mean() < 0.5:
        raise RuntimeError(f"Sentinel window covered only {covered.mean():.0%} of {frame}")
    rgb = 32 + 213 * np.sqrt(np.clip(bands[:3] / 3300, 0, 1))
    # Near-infrared below this is open water in this reflectance product.
    # Turbid water sits higher, so a neighbour fill closes the holes it leaves.
    water = covered & (bands[3] > 0) & (bands[3] < 820)
    padded = np.pad(water.astype(np.float32), 2, mode="edge")
    integral = np.pad(np.cumsum(np.cumsum(padded, 0), 1), ((1, 0), (1, 0)))
    span = 5
    near = (integral[span:, span:] - integral[:-span, span:] - integral[span:, :-span] + integral[:-span, :-span]) / 25
    water = water | (covered & (near > 0.55) & (bands[3] < 1400))
    image = np.clip(rgb, 0, 255).transpose(1, 2, 0).astype(np.uint8)
    alpha = np.where(covered & ~water, 255, 0).astype(np.uint8)
    out = Image.fromarray(image, "RGB")
    out.putalpha(Image.fromarray(alpha, "L"))
    return out


def save(image, name, credit):
    output = DIST / name
    image.save(output, quality=78, method=6, xmp=credit.encode())
    print(f"wrote {name} {image.size} {output.stat().st_size:,} bytes", flush=True)


def main(cache, plan):
    frames = [item[2] for item in LANDS]
    counts = []
    for key, _name, frame, _mode in LANDS:
        col, row, last_col, last_row, *_rest = tile_range(frame)
        counts.append((key, (last_col - col + 1) * (last_row - row + 1), frame))
    unique = set()
    for frame in frames:
        col, row, last_col, last_row, *_rest = tile_range(frame)
        for j in range(row, last_row + 1):
            for i in range(col, last_col + 1):
                unique.add((i, j))
    print("plan", len(unique), "unique tiles")
    for key, count, frame in counts:
        print(f"  {key} {count} tiles {frame[2]//METRES}x{frame[3]//METRES}")
    if plan:
        return
    download(cache, frames)
    packet, heights, _cover = terrain_heights()
    lands_credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="Lands Department Imagery Map API, https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI"
dc:rights="Imagery © The Government of the Hong Kong SAR, Lands Department. The service does not identify the capture date for these tiles."/>
</rdf:RDF></x:xmpmeta>"""
    manifest = []
    for key, name, frame, mode in LANDS:
        image = mosaic(frame, cache, METRES)
        mask = land_mask(frame, image.size[0], image.size[1], mode, packet, heights)
        image = grade_like_the_chart(image, mask, METRES)
        save(image, name, lands_credit)
        manifest.append({"id": key, "file": name, "frame": list(frame), "source": "lands",
                         "clip": "land", "before": "tsing-yi-satellite" if key == "tsing-yi" else ""})
    sentinel_credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="ESA WorldCover 2021 Sentinel-2 RGB, https://esa-worldcover.org/en"
dc:rights="Contains modified Copernicus Sentinel data (2021). 10 m colour, the same source already used for the close ground surface."/>
</rdf:RDF></x:xmpmeta>"""
    boundary = load_boundary()
    for key, name, frame, kind in SENTINEL:
        try:
            image = sentinel_image(frame)
        except Exception as error:
            print(f"skipped {key}: {error}", flush=True)
            continue
        mask = open_mask(image, frame, kind, boundary)
        if int(np.asarray(mask).sum()) < 1000:
            print(f"skipped {key}: mask covered almost no ground", flush=True)
            continue
        image = grade_like_the_chart(image, mask, 10)
        if key == "meisha":
            image = retouch_yantian(image)
        save(image, name, sentinel_credit)
        manifest.append({"id": key, "file": name, "frame": list(frame), "source": "sentinel",
                         "clip": "open", "before": ""})
    (DIST / "survey-hill-photos.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"manifest {len(manifest)} photographs")


def _overlaps(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def extend(cache, plan):
    """Bake only the new frames and append them. Published photographs stay byte-for-byte."""
    protected = [("lantau", (-31500, 15600, 8000, 6000)),
                 ("airport", (-30462, 12442, 4096, 2048)),
                 ("golf", (-21950, 15975, 2688, 1088))]
    protected += [(key, frame) for key, _name, frame, _mode in LANDS]
    protected += [(key, frame) for key, _name, frame, _kind in SENTINEL]
    fresh = [(key, frame) for key, _name, frame, _mode in EXTRA_LANDS]
    fresh += [(key, frame) for key, _name, frame, _kind in EXTRA_SENTINEL]
    for key, frame in fresh:
        for other, other_frame in protected:
            if _overlaps(frame, other_frame):
                raise SystemExit(f"{key} overlaps published {other}")
        for other, other_frame in fresh:
            if other != key and _overlaps(frame, other_frame):
                raise SystemExit(f"{key} overlaps {other}")
        if frame[2] % METRES or frame[3] % METRES:
            raise SystemExit(f"{key} is not a {METRES} m grid")
    lands_frames = [item[2] for item in EXTRA_LANDS]
    unique = set()
    for frame in lands_frames:
        col, row, last_col, last_row, *_rest = tile_range(frame)
        for j in range(row, last_row + 1):
            for i in range(col, last_col + 1):
                unique.add((i, j))
    print("extend", len(unique), "unique tiles")
    for key, _name, frame, mode in EXTRA_LANDS:
        col, row, last_col, last_row, *_rest = tile_range(frame)
        print(f"  {key} {mode} {(last_col - col + 1) * (last_row - row + 1)} tiles "
              f"{frame[2] // METRES}x{frame[3] // METRES}")
    for key, _name, frame, kind in EXTRA_SENTINEL:
        print(f"  {key} sentinel {kind} {frame[2] // 10}x{frame[3] // 10}")
    if plan:
        return
    download(cache, lands_frames)
    packet, heights, cover = terrain_heights()
    lands_credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="Lands Department Imagery Map API, https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI"
dc:rights="Imagery © The Government of the Hong Kong SAR, Lands Department. The service does not identify the capture date for these tiles."/>
</rdf:RDF></x:xmpmeta>"""
    added = []
    for key, name, frame, mode in EXTRA_LANDS:
        image = mosaic(frame, cache, METRES)
        if mode == "flat":
            mask = flat_mask(frame, image.size[0], image.size[1], packet, heights, cover)
        else:
            mask = land_mask(frame, image.size[0], image.size[1], mode, packet, heights)
        if int(np.asarray(mask).sum()) < 1000:
            print(f"skipped {key}: mask covered almost no ground", flush=True)
            continue
        image = grade_like_the_chart(image, mask, METRES)
        save(image, name, lands_credit)
        added.append({"id": key, "file": name, "frame": list(frame), "source": "lands",
                      "clip": "land", "before": ""})
    sentinel_credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="ESA WorldCover 2021 Sentinel-2 RGB, https://esa-worldcover.org/en"
dc:rights="Contains modified Copernicus Sentinel data (2021). 10 m colour, the same source already used for the close ground surface."/>
</rdf:RDF></x:xmpmeta>"""
    boundary = load_boundary()
    for key, name, frame, kind in EXTRA_SENTINEL:
        if frame[2] % 10 or frame[3] % 10:
            raise SystemExit(f"{key} is not a 10 m grid")
        try:
            image = sentinel_image(frame)
        except Exception as error:
            print(f"skipped {key}: {error}", flush=True)
            continue
        mask = open_mask(image, frame, kind, boundary)
        if int(np.asarray(mask).sum()) < 1000:
            print(f"skipped {key}: mask covered almost no ground", flush=True)
            continue
        image = grade_like_the_chart(image, mask, 10)
        save(image, name, sentinel_credit)
        added.append({"id": key, "file": name, "frame": list(frame), "source": "sentinel",
                      "clip": "open", "before": ""})
    manifest = json.loads((DIST / "survey-hill-photos.json").read_text())
    keep = {item["id"] for item in added}
    manifest = [item for item in manifest if item["id"] not in keep]
    manifest.extend(added)
    (DIST / "survey-hill-photos.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"manifest {len(manifest)} photographs, added {len(added)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", nargs="?", type=Path)
    parser.add_argument("--plan", action="store_true")
    parser.add_argument("--extend", action="store_true",
                        help="Bake only the new close-up frames and leave published photographs unchanged")
    parser.add_argument("--retouch-yantian", action="store_true",
                        help="Retouch the existing Meisha photograph without fetching tiles")
    args = parser.parse_args()
    if args.retouch_yantian:
        name = "survey-meisha-ground.webp"
        image = retouch_yantian(Image.open(DIST / name))
        credit = """<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
dc:source="ESA WorldCover 2021 Sentinel-2 RGB, https://esa-worldcover.org/en"
dc:rights="Contains modified Copernicus Sentinel data (2021). 10 m colour, the same source already used for the close ground surface."/>
</rdf:RDF></x:xmpmeta>"""
        save(image, name, credit)
    elif args.extend:
        if args.cache is None and not args.plan:
            raise SystemExit("Pass a tile cache directory")
        extend(args.cache, args.plan)
    else:
        main(args.cache, args.plan)
