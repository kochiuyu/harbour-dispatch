"""Bundle the current Repulse Bay lesson and 3D map into one local HTML preview."""
import argparse
import base64
import gzip
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
PAGE = DIST / "simulations/the-peak-show"


def read(path):
    return path.read_text(encoding="utf-8")


def build_map():
    # build_offline.py also refreshes other pages. Keep preview builds out of dist.
    with tempfile.TemporaryDirectory() as folder:
        stage = Path(folder)
        for name in ("index.html", "build_offline.py"):
            shutil.copyfile(ROOT / name, stage / name)
        shutil.copytree(DIST, stage / "dist", ignore=shutil.ignore_patterns(
            "*.zip", "Harbour-Dispatch-Split-Shift.html", "explore.html"))
        shutil.copyfile(DIST / "harbour-map-data.zip", stage / "dist/harbour-map-data.zip")
        subprocess.run([sys.executable, "-B", "build_offline.py"], cwd=stage, check=True)
        return read(stage / "dist/Harbour-Dispatch-Split-Shift.html")


def bundle(game):
    for marker in ('<html lang="en">', 'data-repulse-stage', 'peakLookUp', 'drawShowGlow', 'performanceFrame.depths'):
        if marker not in game:
            raise ValueError(f"Offline map is missing {marker}")
    if re.search(r'<script\b[^>]*\ssrc\s*=', game, re.I):
        raise ValueError("Offline map still uses external scripts")
    game = game.replace('<html lang="en">',
                        '<html lang="en" data-repulse-stage class="show-stage-map">', 1)
    payload = base64.b64encode(gzip.compress(game.encode(), compresslevel=4, mtime=0)).decode()
    page = re.sub(r'<a data-nav.*?</a>', '', read(PAGE / "index.html"))
    page = page.replace('id="park-show"', 'id="park-show" data-programme="long" data-fleet="1200"')
    styles = read(PAGE.parent / "pages.css") + "\n" + read(PAGE / "exercise.css")
    page = re.sub(r'<link rel="stylesheet".*?</head>', lambda m: f"<style>{styles}</style></head>",
                  page, flags=re.S)
    scripts = "".join(f"<script>{read(path)}</script>" for path in (
        PAGE.parent / "pages.js", PAGE / "economics.js", PAGE / "long-show.js", PAGE / "show.js"))
    block = f'<script type="application/octet-stream" id="repulse-stage">{payload}</script>'
    return page.replace("</body>", block + scripts + "</body>")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--map", type=Path, help="reuse a freshly built single-file classroom map")
    args = parser.parse_args()
    html = bundle(read(args.map) if args.map else build_map())
    args.output.write_bytes(html.encode())
    print(args.output, args.output.stat().st_size)
