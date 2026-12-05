"""Remove isolated Mapzen terrarium needles from the regional elevation grid.

SRTM samples along steep coasts include one- and two-cell outliers. The
regional bake then treats every sample above 5 m as inland so that upland
reservoirs keep their surface. Those needles are therefore drawn as land:
a wall in the sea between Chung Hom Kok and Round Island, and pyramids at
Repulse Bay, the Stanley peninsula and Cape D'Aguilar. A cell is a needle
when it stands well above both the median and the 80th percentile of its
5 by 5 neighbourhood. Real ridges move that median with them. Water-class
needles return to the sea. Land needles take the neighbourhood median.
Flat reservoir surfaces are not needles and stay.
"""
import base64
import json
import math
import re
from pathlib import Path

import numpy as np

TERRAIN = Path(__file__).resolve().parent / "dist" / "terrain-data.json"
# 100 m between vertices. Shore distance is stored as half-metres plus 128.
STEP_M = 100


def repair_dem_spikes(dem, cover, locked=None):
    """Return elevations with isolated needles lowered. `cover` is WorldCover class."""
    height = np.array(dem, dtype=np.float64, copy=True)
    if locked is None:
        locked = np.zeros(height.shape, dtype=bool)
    for _ in range(4):
        windows = np.lib.stride_tricks.sliding_window_view(np.pad(height, 2, mode="edge"), (5, 5))
        med = np.median(windows, axis=(-1, -2))
        high = np.percentile(windows, 80, axis=(-1, -2))
        spike = (height - med >= 160) & (height - high >= 120) & (height >= 80)
        # Sea samples that sit above the surrounding water, including the
        # shoulders of a needle already removed on an earlier pass.
        sea = (cover == 80) & (height - med >= 50) & (height - high >= 30) & (height >= 40) & ~spike
        mask = (spike | sea) & ~locked
        if not mask.any():
            break
        height = np.where(mask, np.where(cover == 80, 0, med), height)
    return height


def _offshore_metres(cover, row, col):
    rows, cols = cover.shape
    for radius in range(1, 48):
        best = None
        r0, r1 = max(0, row - radius), min(rows - 1, row + radius)
        c0, c1 = max(0, col - radius), min(cols - 1, col + radius)
        for rr in range(r0, r1 + 1):
            cols_to_check = range(c0, c1 + 1) if rr in (r0, r1) else (c0, c1)
            for cc in cols_to_check:
                if cover[rr, cc] == 80:
                    continue
                distance = math.hypot(rr - row, cc - col) * STEP_M
                if best is None or distance < best:
                    best = distance
        if best is not None:
            return -best
    return -4000.0


def patch_baked_terrain(path=TERRAIN):
    """Rewrite needles in an already-baked terrain packet. The harbour core is kept."""
    text = path.read_text(encoding="utf-8")
    packet = json.loads(text)
    cells = np.frombuffer(base64.b64decode(packet["cells"]), dtype=np.uint8).reshape(packet["rows"], packet["cols"], 4).copy()
    height = cells[:, :, 0].astype(np.int32) + cells[:, :, 1].astype(np.int32) * 256
    cover = cells[:, :, 3]
    core = packet["harbourGrid"]
    step = packet["step"]
    left = round((core["x0"] - packet["x0"]) / step)
    top = round((core["z0"] - packet["z0"]) / step)
    locked = np.zeros(height.shape, dtype=bool)
    locked[top:top + core["rows"], left:left + core["cols"]] = True
    repaired = np.rint(repair_dem_spikes(height, cover, locked)).astype(np.int32)
    repaired = np.clip(repaired, 0, 65535)
    changed = np.argwhere((repaired != height) & ~locked)
    for row, col in changed:
        if cover[row, col] != 80 or repaired[row, col] > 0:
            continue
        # The 5 m reservoir rule had clamped this open-water sample to land.
        shore = _offshore_metres(cover, int(row), int(col))
        cells[row, col, 2] = int(np.clip(round(shore / 2) + 128, 0, 255))
    cells[:, :, 0] = repaired % 256
    cells[:, :, 1] = repaired // 256
    encoded = base64.b64encode(cells.tobytes()).decode("ascii")
    updated, count = re.subn(r'("cells":")[A-Za-z0-9+/=]+(")', lambda match: match.group(1) + encoded + match.group(2), text, count=1)
    if count != 1:
        raise RuntimeError("terrain packet has no single cells field")
    json.loads(updated)
    path.write_text(updated, encoding="utf-8")
    return changed


if __name__ == "__main__":
    changed = patch_baked_terrain()
    print(f"lowered {len(changed)} elevation samples")
