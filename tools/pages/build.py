#!/usr/bin/env python3
"""Build a reviewed static Pages tree. The input checkout is never modified."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile
import zlib

from zip_member import change_one


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def match(data, expected, label):
    observed = sha(data)
    require(observed == expected, f"{label}: expected {expected}, got {observed}")
    return observed


def stages():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="NEW directory outside the checkout")
    args = parser.parse_args()
    here = Path(__file__).resolve().parent
    source = here.parent.parent
    out = args.output.resolve()
    require(__debug__, "Optimized Python disables required ZIP checks")
    require(source != out and source not in out.parents and out not in source.parents,
            "Output must be separate from the checkout")
    require(not out.exists(), "Output exists; supply a new directory")
    release = json.loads((here / "release.json").read_text())
    require(release.get("schema") == 1, "Unknown release recipe")
    files = (here / "public-files.txt").read_text().splitlines()
    require(files and files == sorted(set(files)), "Public list must be sorted and unique")
    for name in files:
        p = source / name
        require(not Path(name).is_absolute() and p.is_file() and p.resolve() == p
                and (name == ".nojekyll" or all(not s.startswith(".") for s in Path(name).parts))
                and not name.startswith("tools/pages/"), f"Unsafe or missing public path: {name}")
    expected_dist = {n for n in files if n.startswith("dist/")}
    actual_dist = {p.relative_to(source).as_posix() for p in (source / "dist").rglob("*") if p.is_file()}
    require(expected_dist == actual_dist, f"Unreviewed dist paths: {sorted(expected_dist ^ actual_dist)}")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        tracked = set(subprocess.check_output(["git", "ls-files", "-z"], cwd=source).decode().split("\0"))
        require(set(files) <= tracked, "Untracked file in public list")
    out.mkdir(parents=True)
    for name in files:
        p = out / name
        p.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / name, p)
    stand = "dist/Harbour-Dispatch-Split-Shift.html"
    archive = "dist/Harbour-Dispatch-Classroom.zip"
    sys.stdout.reconfigure(line_buffering=True)
    print(f"Python {sys.version.split()[0]}, zlib {zlib.ZLIB_RUNTIME_VERSION}")
    subprocess.run([sys.executable, "build_offline.py"], cwd=out, check=True,
                   env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
    runtime = "".join(n + "\0" + sha((out/n).read_bytes()) + "\n" for n in files
                      if n.startswith("dist/") and n not in (stand, archive))
    match(runtime.encode(), release["runtime_tree_sha256"], "Reviewed map/simulation source tree")
    seed = (out / archive).read_bytes()
    match(seed, release["seed_archive_sha256"], "Tracked legacy classroom archive")
    member = release["archive_member"]
    with zipfile.ZipFile(io.BytesIO(seed)) as old:
        html = old.read(member)
    match(html, release["seed_member_sha256"], "Classroom map, before updates")
    require(release["layers"], "No reviewed classroom release layers")
    for layer in release["layers"]:
        match(html, layer["input"], "Layer input: " + layer["name"])
        for edit in layer["edits"]:
            old, new = (edit[k].encode() for k in ("find", "replace"))
            require(old and old != new and html.count(old) == 1, "Missing or ambiguous archive edit: " + layer["name"])
            html = html.replace(old, new, 1)
        match(html, layer["output"], "Layer result: " + layer["name"])
    revised = change_one(seed, member, html)
    (out / archive).write_bytes(revised)
    built = {p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file()}
    require(built == set(files), "Build added or omitted a public file")
    require(set(release["expected"]) == {stand, archive, "index.html", "dist/index.html", "dist/explore.html"},
            "Missing release checks")
    for name, expected in release["expected"].items():
        print(match((out / name).read_bytes(), expected, name), name)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as report:
            print("### Static Harbour Map build\n", file=report)
            for name, expected in release["expected"].items():
                print(f"- `{name}`: `{expected}`", file=report)
            print(f"- Classroom map member: `{sha(html)}`. The other 37 ZIP records match the seed byte for byte.", file=report)
    print(f"{len(files)} public paths. 38 ZIP members CRC-checked; 37 other raw local records identical.")


if __name__ == "__main__":
    stages()
