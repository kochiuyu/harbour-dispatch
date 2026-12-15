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

from air_taxi_zip import migrate_air_taxi
from rescue_zip import migrate, MENU, NEW_MAP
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


def update_light_show(bundle, hosted, checks):
    """Share the choreography and preserve the classroom-specific controls."""
    script = "simulations/harbour-light-show/performance.js"
    page = "simulations/harbour-light-show/index.html"
    style = "simulations/harbour-light-show/exercise.css"
    match(bundle, checks["map_only_archive"], "Classroom ZIP after map layers")
    with zipfile.ZipFile(io.BytesIO(bundle)) as old:
        original = old.read(script)
        html = old.read(page)
        css = old.read(style)
    old_hash = match(original, checks["script_input"], script)
    match(html, checks["page_input"], page)
    old_style = match(css, checks["style_input"], style)
    boundary = b"  function mount(host, language) {"
    source = (hosted / script).read_bytes()
    require(original.count(boundary) == source.count(boundary) == 1, "Ambiguous light-show controls")
    updated = source[:source.index(boundary)] + original[original.index(boundary):]
    # Preserve the original classroom desk. Only the stage handshake, retry
    # button, and the final map startup call come from the current controls.
    start = b"    let map = $('.performance-map');"
    prior = start.replace(b"let map", b"const map")
    end = b"    function selectNight() {"
    require(source.count(start) == updated.count(prior) == source.count(end) == updated.count(end) == 1,
            "Ambiguous light-show stage")
    stage = source[source.index(start):source.index(end)]
    updated = updated[:updated.index(prior)] + stage + updated[updated.index(end):]
    startup = (b"    const embedded = document.getElementById('offline-show-map');\n"
               b"    if (embedded) map.srcdoc = JSON.parse(embedded.textContent);\n"
               b"    else map.src = host.dataset.stageSrc;")
    # Match the old startup at mount's end, not the code inside loadMap.
    tail = b"\n  }\n  return { decide"
    require(updated.count(startup + tail) == 1, "Unexpected classroom stage startup")
    updated = updated.replace(startup + tail, b"    loadMap();" + tail)
    new_hash = match(updated, checks["script_output"], "Classroom stage and choreography")
    theme = (hosted / style).read_bytes()
    button, phase = b".stage-hud .retry-stage {", b".stage-phase { bottom:10px;"
    require(theme.count(button) == theme.count(phase) == css.count(phase) == 1,
            "Ambiguous retry button styles")
    css = css.replace(phase, theme[theme.index(button):theme.index(phase)] + phase)
    new_style = match(css, checks["style_output"], "Classroom retry button")
    previous_css = f"exercise.css?v={old_style[:12]}".encode()
    require(html.count(previous_css) == 1, "Unexpected classroom style tag")
    html = html.replace(previous_css, f"exercise.css?v={new_style[:12]}".encode())
    previous = f"performance.js?v={old_hash[:12]}".encode()
    require(html.count(previous) == 1, "Unexpected classroom performance script tag")
    html = html.replace(previous, f"performance.js?v={new_hash[:12]}".encode())
    match(html, checks["page_output"], "Classroom light-show page")
    # Each pass verifies all 37 other raw records, the member order and every CRC.
    bundle = change_one(bundle, script, updated)
    bundle = change_one(bundle, style, css)
    return change_one(bundle, page, html)


def park_guides(bundle, dist):
    # Keep compressed lesson records intact. Guide links use the adjacent classroom map.
    result = io.BytesIO(bundle)
    with zipfile.ZipFile(result, "a") as z:
        for item in [*sorted((dist / "parks").iterdir(), key=lambda path: path.name.casefold()), dist / "Start.html", dist / "museums/Guide.html", dist / "museums/Inventory.csv", dist / "public-parks/Guide.html", dist / "public-parks/Inventory.csv", *sorted((dist / "trams").iterdir())]:
            content = item.read_bytes()
            if item.suffix in (".html", ".csv"):
                content = content.replace(b"explore.html?", b"Harbour-Dispatch-Split-Shift.html?")
            if item.name in ("Start.html", "ocean-park.html", "disneyland.html") and b"VISITOR EDITION" in content:
                text = content.decode("utf8").replace("VISITOR EDITION", "LOCAL EDITION")
                text = text.replace("Select a stop, switch", "Extract the entire ZIP before opening Start.html. Select a stop, switch")
                text = text.replace("選擇景點後", "請先解壓縮。選擇景點後").replace("选择景点后", "请先解压缩。选择景点后")
                content = text.replace('For offline use, <a href="../Harbour-Dispatch-Classroom.zip">download the classroom ZIP</a> and extract it.', "The map and tours work offline.").encode("utf8")
            info = zipfile.ZipInfo(item.relative_to(dist).as_posix())
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, content)
    result = result.getvalue()
    with zipfile.ZipFile(io.BytesIO(result)) as z:
        require(len(z.namelist()) == len(set(z.namelist())) == 82 and not z.testzip(), "Classroom guide package")
    return result


def stages():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="NEW directory outside the checkout")
    parser.add_argument("--adaptive", action="store_true", help="Also generate a local 3D classroom ZIP outside the public tree")
    args = parser.parse_args()
    here = Path(__file__).resolve().parent
    source = here.parent.parent
    out = args.output.resolve()
    require(__debug__, "Optimized Python disables required ZIP checks")
    require(source != out and source not in out.parents and out not in source.parents,
            "Output must be separate from the checkout")
    require(not out.exists(), "Output exists; supply a new directory")
    release = json.loads((here / "release.json").read_text())
    require(release.get("schema") == 5, "Unknown release recipe")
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
    map_only = change_one(seed, member, html)
    revised = update_light_show(map_only, out / "dist", release["light_show"])
    # Retain the fully verified classroom release as the input to the separate lesson migration.
    sys.path.insert(0, str(source))
    from build_simulation_pages import rescue_members
    with zipfile.ZipFile(io.BytesIO(revised)) as baseline:
        changes = rescue_members(out / "dist", baseline.read(MENU))
    changes[NEW_MAP] = (out / stand).read_bytes()
    rescue = migrate(revised, changes, release["rescue"])
    (out / archive).write_bytes(park_guides(migrate_air_taxi(rescue, out / "dist", release["air_taxi"]), out / "dist"))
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
            print(f"- Classroom map member: `{sha(html)}`. The light-show script, styles and page are separately verified. The air taxi update preserves all 55 other records, including both maps, the tutorial and the light show.", file=report)
    print(f"{len(files)} public paths. 82 ZIP members CRC-checked. 55 unchanged records from the rescue release.")

    if args.adaptive:
        subprocess.run([sys.executable, "-B", here.parent / "sync" / "preview.py",
                        out / "dist", out.with_name(out.name + "-Adaptive.zip")], check=True)


if __name__ == "__main__":
    stages()
