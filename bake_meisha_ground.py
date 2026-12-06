"""Continue the Hong Kong grid across the Meisha shore using the regional map's sources."""
import base64
import io
import json

import numpy as np

from bake_north import SCALE, chart_image, elevations, land_cover
from terrain_spikes import repair_dem_spikes


def ground_packet(cache, terrain):
    base_step = terrain["step"] / SCALE
    step = base_step / 2
    start_col, cols, rows = 480, 345, 121
    left = terrain["x0"] / SCALE + start_col * base_step
    south = terrain["z0"] / SCALE
    xs = left + np.arange(cols) * step
    zs = south + (np.arange(rows) - rows + 1) * step
    frame = [xs[0], zs[0], xs[-1], zs[-1]]
    cover = land_cover(cache, frame, size=(860, 300))
    ix = np.linspace(0, cover.shape[1] - 1, cols).round().astype(int)
    iz = np.linspace(0, cover.shape[0] - 1, rows).round().astype(int)
    classes = cover[np.ix_(iz, ix)]
    dem = repair_dem_spikes(elevations(cache, xs, zs), classes)
    # Negative height hides open water under the renderer's sea plane.
    grid = np.where((classes == 80) & (dem <= 5), -10, np.maximum(0, dem))
    cells = np.frombuffer(base64.b64decode(terrain["cells"]), dtype="u1").reshape(-1, terrain["cols"], 4)
    edge = cells[0, start_col:start_col + (cols + 1) // 2].astype(int)
    shore_distance = (edge[:, 2] - 128) * 2
    base_heights = np.where(shore_distance <= 0, -10,
                        (edge[:, 0] + 256 * edge[:, 1]) * np.clip(shore_distance / 32, 0, 1))
    grid[-1] = np.interp(np.arange(cols) / 2, np.arange(len(base_heights)), base_heights)
    # The same sampled cover and elevation supply the chart and terrain colours.
    image = chart_image(cover, dem, [], frame)
    encoded = io.BytesIO()
    image.save(encoded, format="WEBP", quality=86)
    rgb = np.asarray(image)[np.ix_(iz, ix)]
    return {
        "source": terrain["northSources"].split("; OpenStreetMap")[0],
        "frame": frame, "step": step, "cols": cols, "rows": rows,
        "decimetres": base64.b64encode(np.rint(grid * 10).astype("<i2").tobytes()).decode(),
        "rgb": base64.b64encode(rgb.tobytes()).decode(),
        "image": "data:image/webp;base64," + base64.b64encode(encoded.getvalue()).decode(),
    }


if __name__ == "__main__":
    import argparse
    from pathlib import Path
    from bake_north import DIST

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    terrain = json.loads((DIST / "terrain-data.json").read_bytes())
    path = DIST / "shenzhen-meisha-buildings.json"
    packet = json.loads(path.read_bytes())
    packet["ground"] = ground_packet(parser.parse_args().cache, terrain)
    path.write_bytes(json.dumps(packet, ensure_ascii=False, separators=(",", ":")).encode())
