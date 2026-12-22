#!/usr/bin/env python3
"""Compile the Operator modular sources into the standalone classroom page."""
from hashlib import sha256
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PAGE = ROOT / "dist/simulations/operator/index.html"
RELEASE = ROOT / "tools/pages/release.json"
PUBLIC = ROOT / "tools/pages/public-files.txt"
STAND = "dist/Harbour-Dispatch-Split-Shift.html"
ARCHIVE = "dist/Harbour-Dispatch-Classroom.zip"
FORBIDDEN = ("<script src", "<script  src", "<iframe", "<link ", "fetch(")


def read(name):
    return (HERE / name).read_text(encoding="utf-8").replace("\r\n", "\n").strip() + "\n"


def compile_page():
    css = read("styles.css")
    engine = read("engine.js")
    analytics = read("analytics.js")
    charts = read("charts.js")
    challenges = read("challenges.js")
    coach = read("coach.js")
    ui = challenges + coach + "(()=>{\n'use strict';\n" + read("i18n.js") + read("art.js") + read("ui.js") + "})();\n"
    html = (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">\n"
        "<title>Operator · Harbour Dispatch</title>\n"
        "<style>" + css + "</style></head><body>\n"
        "<header><nav class=\"wrap\"><div class=\"brand\">Harbour Dispatch</div><a id=\"menu\" hidden href=\"../index.html\"></a>\n"
        "<select id=\"language\" aria-label=\"Language · 語言 · 语言\"><option value=\"en\">English</option>"
        "<option value=\"zh-HK\">繁體中文</option><option value=\"zh-CN\">简体中文</option></select></nav></header>\n"
        "<main class=\"wrap\"><div class=\"bar\"><div><strong id=\"brand\"></strong> · <b id=\"round\"></b></div>"
        "<div class=\"tools\"><button id=\"rulesBtn\" type=\"button\" aria-haspopup=\"dialog\"></button>"
        "<button id=\"coach\" type=\"button\"></button>"
        "<button id=\"sound\" type=\"button\"></button>"
        "<button id=\"settings\" aria-haspopup=\"dialog\"></button></div></div><div id=\"warning\" role=\"status\" aria-live=\"polite\"></div>\n"
        "<div id=\"game\"></div><div id=\"live\" class=\"sr\" aria-live=\"polite\" aria-atomic=\"true\"></div>"
        "<footer id=\"foot\"></footer></main>\n"
        "<dialog id=\"modal\" aria-labelledby=\"title\"><div id=\"dialogbody\"></div></dialog>\n"
        "<dialog id=\"rulesDialog\" aria-labelledby=\"rulesTitle\"><div id=\"rulesBody\"></div></dialog>\n"
        "<script>" + engine + "</script><script>" + analytics + "</script><script>" + charts + "</script><script>" + ui + "</script></body></html>\n"
    )
    lowered = html.lower()
    for token in FORBIDDEN:
        if token in lowered:
            raise SystemExit("Compiled Operator page contains forbidden markup: " + token)
    if "href=\"../index.html\"" not in html:
        raise SystemExit("Compiled Operator page lost the teaching-menu link")
    for lang in ("en", "zh-HK", "zh-CN"):
        if 'value="' + lang + '"' not in html:
            raise SystemExit("Compiled Operator page lost language " + lang)
    if "if(typeof module!=='undefined')module.exports=Engine;" not in html:
        raise SystemExit("Compiled Operator page lost the Engine export")
    if "function solveOptimal" not in html or "function analyzeRun" not in html or "function compareBases" not in html or "function playstyleBadge" not in html:
        raise SystemExit("Compiled Operator page lost Analytics")
    if "function trajectoryChart" not in html or "function dailyProfitBars" not in html or "function baseComparisonChart" not in html:
        raise SystemExit("Compiled Operator page lost Charts")
    if html.count("<script>") != 4:
        raise SystemExit("Compiled Operator page must inline Engine, Analytics, Charts and UI")
    if "if (typeof module !== 'undefined') module.exports = OperatorChallenges;" not in html:
        raise SystemExit("Compiled Operator page lost the Challenges export")
    if "function getChallenges" not in html or "function getChallengeByCode" not in html:
        raise SystemExit("Compiled Operator page lost Challenges")
    if "if (typeof module !== 'undefined') module.exports = Coach;" not in html:
        raise SystemExit("Compiled Operator page lost the Coach export")
    if "Coach.dayHint" not in html or "Coach.receiptReflection" not in html or "Coach.baseChecklist" not in html:
        raise SystemExit("Compiled Operator page lost classroom Coach wiring")
    if 'id="coach"' not in html:
        raise SystemExit("Compiled Operator page lost the Coach toggle")
    if 'id="rulesBtn"' not in html or 'id="rulesDialog"' not in html:
        raise SystemExit("Compiled Operator page lost the Quick Rules control")
    return html


def runtime_tree_sha256():
    files = PUBLIC.read_text(encoding="utf-8").splitlines()
    out = Path(tempfile.mkdtemp(prefix="operator-runtime-")) / "site"
    out.mkdir(parents=True)
    try:
        for name in files:
            dest = out / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, dest)
        subprocess.run(
            [sys.executable, "-B", "build_offline.py"],
            cwd=out,
            check=True,
            env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"),
        )
        runtime = "".join(
            name + "\0" + sha256((out / name).read_bytes()).hexdigest() + "\n"
            for name in files
            if name.startswith("dist/") and name not in (STAND, ARCHIVE)
        )
        return sha256(runtime.encode()).hexdigest()
    finally:
        shutil.rmtree(out.parent, ignore_errors=True)


def update_release(digest):
    text = RELEASE.read_text(encoding="utf-8")
    data = json.loads(text)
    previous = data["runtime_tree_sha256"]
    if previous == digest:
        return previous
    needle = '"runtime_tree_sha256": "' + previous + '"'
    if text.count(needle) != 1:
        raise SystemExit("Could not uniquely update runtime_tree_sha256")
    RELEASE.write_text(text.replace(needle, '"runtime_tree_sha256": "' + digest + '"', 1), encoding="utf-8")
    return digest


def main():
    html = compile_page()
    PAGE.parent.mkdir(parents=True, exist_ok=True)
    PAGE.write_text(html, encoding="utf-8")
    again = compile_page()
    if again != html or PAGE.read_text(encoding="utf-8") != html:
        raise SystemExit("Operator build is not reproducible")
    digest = runtime_tree_sha256()
    update_release(digest)
    print(sha256(html.encode()).hexdigest(), PAGE.relative_to(ROOT).as_posix())
    print(digest, "runtime_tree_sha256")


if __name__ == "__main__":
    main()
