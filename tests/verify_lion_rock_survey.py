"""Compare both shipped runtime samplers with the original 5 m survey at <=5 m intervals."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import from_bounds


def main(survey, node):
    probes = subprocess.check_output([node, Path(__file__).with_name("lion-rock-relief.cjs"), "--profiles"])
    groups = {key: np.array(rows) for key, rows in json.loads(probes).items()}
    ox, oy = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
    all_xy = np.vstack(list(groups.values()))[:, :2]
    with rasterio.open(survey) as dem:
        assert dem.res == (5, 5)
        # Independently address the original survey's pixel centres and a four-pixel neighbourhood.
        window = from_bounds(ox+all_xy[:,0].min()-15, oy-all_xy[:,1].max()-15,
                             ox+all_xy[:,0].max()+15, oy-all_xy[:,1].min()+15,
                             dem.transform).round_offsets().round_lengths()
        band = dem.read(1, window=window)
        left, top = dem.xy(window.row_off, window.col_off)
    print("profile     samples    coarse RMS / max      hosted RMS / max      offline RMS / max  (metres)")
    for key, rows in groups.items():
        x = (ox+rows[:,0]-left)/5
        y = (top-oy+rows[:,1])/5
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        u, v = x-i, y-j
        q = np.vstack([band[j,i], band[j,i+1], band[j+1,i], band[j+1,i+1]])
        assert np.all(q != -9999)
        true = np.sum(q*np.vstack([(1-u)*(1-v), u*(1-v), (1-u)*v, u*v]), axis=0)
        errors = np.abs(rows[:,2:] - true[:,None])
        rms, worst = np.sqrt(np.mean(errors**2, axis=0)), np.max(errors, axis=0)
        print(f"{key:<10} {len(x):>6} " + "".join(f"{a:>13.3f} / {b:<6.3f}" for a,b in zip(rms,worst)))
        assert np.array_equal(rows[:,3], rows[:,4])
        if key == "edges":
            assert np.max(np.abs(rows[:,2]-rows[:,3])) < 1e-6
        elif key == "marker":
            print("  marker elevations (survey, coarse, hosted, standalone):",
                  *[round(float(h),3) for h in [true[0], *rows[0,2:]]])
        else:
            assert rms[1] < rms[0] and worst[1] < worst[0]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("survey", type=Path)
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    main(args.survey, args.node)
