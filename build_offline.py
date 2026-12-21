"""Version the hosted scripts and stylesheet, then build the self-contained game."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import re
import json
import argparse

dist = Path(__file__).resolve().parent / "dist"
entry = dist / "index.html"
source = entry.read_text(encoding="utf-8")
# A returning browser can have fresh HTML and still reuse older camera or map code.
asset = re.compile(r'((?:src|href)=")([\w-]+\.(?:js|css|json))(?:\?v=[0-9a-f]+)?(")')
def versioned(match):
    prefix, name, suffix = match.groups()
    content = (dist / name).read_text(encoding="utf-8").encode()
    return f"{prefix}{name}?v={sha256(content).hexdigest()[:12]}{suffix}"

shore_image = re.compile(r'(data-(?:land|water)=")(coast-(?:land|water)\.webp)(?:\?v=[0-9a-f]+)?(")')
packet_src = re.compile(r'(data-src=")([\w./-]+\.json)(?:\?v=[0-9a-f]+)?(")')
def version_packet(match):
    prefix, name, suffix = match.groups()
    content = (dist / name).read_bytes()
    return f"{prefix}{name}?v={sha256(content).hexdigest()[:12]}{suffix}"

ground_photo = re.compile(r'(data-src=")((?:hkia-ground|tsing-yi-satellite|discovery-bay-golf|peak-photo)\.webp)(?:\?v=[0-9a-f]+)?(")')
hosted = ground_photo.sub(version_packet, packet_src.sub(version_packet, shore_image.sub(
    lambda m: m[1]+m[2]+"?v="+sha256((dist/m[2]).read_bytes()).hexdigest()[:12]+m[3],
    asset.sub(versioned, source))))
if hosted != source:
    entry.write_bytes(hosted.encode())

# Apply the Explorer-only vertical translation after the final terrain sample,
# before both WebGL and the projected map labels consume the camera frame.
base_orbit = (dist / "harbour-orbit.js").read_text(encoding="utf-8")
ridge_ready = "    if(next!==ridge.grid){setRidge(next);view=camera()}"
assert base_orbit.count(ridge_ready) == 1
explorer_orbit = base_orbit.replace(ridge_ready, ridge_ready +
    "\n    const passenger=peakTram?.passenger(watch,W,H);\n    if(passenger)view=passenger;\n    else if(window.ExplorerAltitude)window.ExplorerAltitude.apply(view,map,selected,terrainHeight);")
explorer_orbit = explorer_orbit.replace("const near=map.onboard||view.spectator||",
    "const near=view.lowCamera||map.onboard||view.spectator||")
# Register geometry while the renderer builds its fixed and streamed meshes.
# Exclude dynamic traffic and effects, which are regenerated every frame.
def orbit_hook(anchor, replacement):
    global explorer_orbit
    assert explorer_orbit.count(anchor) == 1, anchor
    explorer_orbit = explorer_orbit.replace(anchor, replacement, 1)

# Keep the native aerial samplers behind the same explicit Explorer control.
orbit_hook("uniforms.photoAmount,photos?", "uniforms.photoAmount,photos&&HarbourGroundDetail.aerial?.enabled?")
orbit_hook("updateGroundDetail(view.target,!!map.onboard||map.zoom>=1);",
           "updateGroundDetail(view.target,HarbourGroundDetail.aerial?.enabled&&(!!map.onboard||map.zoom>=1));")

# Share the rendered camera and visible building packets with Explorer picking.
orbit_hook("      gl.uniform2f(uniforms.clipDepth,", """      window.ExplorerPick?.begin(view,W,H,near,terrainHeight,project,data);
      gl.uniform2f(uniforms.clipDepth,""")
orbit_hook("      if(!tile[layer])return;", """      if(!tile[layer])return;
      window.ExplorerPick?.include(tile,layer);""")

# Permit one WebGL frame per display refresh (up to 60 Hz) during first-person
# navigation. Keep idle scenery and the other cameras on their existing budget.
orbit_hook("ts-lastDraw>=(gl?1000/30:1000/18)",
           "ts-lastDraw>=(gl?((map.onboard&&dirty)||(peakTram&&ExplorerPeak.riding)?1000/60-1:1000/30):1000/18)")
orbit_hook("  const el=id=>document.getElementById(id), scene=el('scene');",
           """  const el=id=>document.getElementById(id), scene=el('scene');
  const walls=window.ExplorerCollision?.();
  const indexedLayers=new WeakMap();
  let captureWalls=false;
  if(walls)ExplorerMarket.registerWalls(walls);""")
orbit_hook("    const [a,b,c]=points;\n    const u=b.map",
           "    if(captureWalls)walls?.face(points);\n    const [a,b,c]=points;\n    const u=b.map")
orbit_hook("  cityBlocks(data.buildings);","  captureWalls=true;\n  cityBlocks(data.buildings);")
orbit_hook("  const fixed=Float32Array.from(vertices);","  captureWalls=false;\n  const fixed=Float32Array.from(vertices);")
orbit_hook("  const fixed=Float32Array.from(vertices);", """  const peakTram=typeof ExplorerPeak==='undefined'?null:ExplorerPeak?.renderer(terrainHeight,face,project,sync);
  peakTram?.fixed();
  const fixed=Float32Array.from(vertices);""")
# The new full route supersedes the short sight-only elevated rail strip.
orbit_hook("          for(const [kind,points] of site.routes){", """          for(const [kind,points] of site.routes){
            if(peakTram&&bounds.id==='the-peak'&&kind==='rail')continue;""")
orbit_hook("    roadTraffic();railway();", """    peakTram?.moving(watch,view,W,H);
    roadTraffic();railway();""")
orbit_hook("    paint();\n    if(bayKey)", """    captureWalls=true;
    try { paint(); } finally { captureWalls=false; }
    if(bayKey)""")
orbit_hook("        cityBlocks(tile[layer],false,panels,", """        // Station meshes can be evicted and uploaded again.
        let indexed=indexedLayers.get(tile);
        if(!indexed)indexedLayers.set(tile,indexed=new Set());
        const capture=captureWalls;
        captureWalls=capture&&!indexed.has(key);
        cityBlocks(tile[layer],false,panels,""")
orbit_hook("taiPoStationTiles.has(tile)&&HarbourOldTaiPoRailwayStation.applies(tile,layer));",
           """taiPoStationTiles.has(tile)&&HarbourOldTaiPoRailwayStation.applies(tile,layer));
        if(captureWalls)indexed.add(key);
        captureWalls=capture;""")
orbit_hook("        if(!visibleTile(bounds))continue;\n        drawBuildings(bounds.tile,'skyline',district);",
           """        if(!visibleTile(bounds)){
          // Keep the tile touching the camera even when backing into it.
          const reach=view.cp*view.distance;
          const x=view.target[0]-view.s*reach,z=view.target[2]+view.c*reach;
          if(!walls||Math.hypot(x-bounds.x,z-bounds.z)>bounds.radius+.88)continue;
        }
        drawBuildings(bounds.tile,'skyline',district);""")
orbit_hook("const near=view.lowCamera||", "const near=walls?.closeToWall(view)||view.lowCamera||")
# Walk on the raised street layer. Keep the authored terrace and stadium
# viewpoints, and leave the dispatch and classic flight cameras unchanged.
orbit_hook("        // Look over the selected roof or hillside, using the active terrain surface.\n"
           "        target[1]=terrainHeight(target[0],target[2])+.022*(Math.max(0,selected?.lookHeight||selected?.railBuilding?.height||0)+12);",
           """        const floor=terrainHeight(target[0],target[2]);
        target[1]=walls ? floor+HarbourOutdoors.pathLift+1.7*.022 :
          floor+.022*(Math.max(0,selected?.lookHeight||selected?.railBuilding?.height||0)+12);""")
orbit_hook("    invalidate:sync,", """    invalidate:sync,
    joystick(position,next){
      if(!walls||!map)return next;
      // Use the eye behind the orbit pivot, or the actual street/onboard eye.
      // Evaluate both poses against the current terrain without committing either.
      const saved=map;
      function eye(point){
        map={...saved,x:point.x,y:point.y};
        const v=camera(),reach=v.cp*v.distance;
        return {x:(v.target[0]-v.s*reach)/.022,z:(v.target[2]+v.c*reach)/.022,
          y:(v.target[1]+v.sp*v.distance)/.022+window.ExplorerAltitude.metres};
      }
      try { return walls.constrain(position,next,eye); }
      finally { map=saved; }
    },""")
orbit_hook("const defaultLift=train ?", "const defaultLift=selected?.photoHeight!=null ? selected.photoHeight*.022 : train ?")
orbit_hook("if(!subject&&!train&&!selected?.sight", "if(!selected?.photoHeight&&!subject&&!train&&!selected?.sight")
# The wide map's 0.4 scene-unit clearance is about 18 metres. At a
# street-level photo, ease down to two metres so the entrance is visible.
# Keep the original terrain sample and restore full clearance on zoom-out.
orbit_hook("    const frame=map.tilt===0?FlightView.terrainFrame(target,distance,",
           """    const clearanceOffset=(selected?.streetPhoto||selected?.photoHeight<8) && !follow
      ? (.4-2*.022)*clamp((2.2-distance)/1.1,0,1) : 0;
    const sightLine=clearanceOffset ? (x,z)=>terrainHeight(x,z)-clearanceOffset : terrainHeight;
    const frame=map.tilt===0?FlightView.terrainFrame(target,distance,""")
orbit_hook("horizonFrame(target,distance,c,s,extent,terrainHeight,(90-map.tilt)*rad)",
           "horizonFrame(target,distance,c,s,extent,sightLine,(90-map.tilt)*rad)")
(dist / "explorer-orbit.js").write_text(explorer_orbit, encoding="utf-8")

def explorer_page(shared, *, include_survey=False):
    """Build a full-page map with the same versioned resources as the desk."""
    html = re.sub(r"<!-- dispatch-only -->.*?<!-- /dispatch-only -->\s*", "", shared, flags=re.S)
    # Install early mode selection only on the hosted Explorer.
    controls = '  <div id="flight-controls" hidden>'
    assert html.count(controls) == 1
    html = html.replace(controls, """<script>
  // play.js replaces these handlers as soon as the map is interactive.
  (()=>{
    const note=document.getElementById('map-view-note');
    const modes=['2d','3d','first'];
    const buttons=modes.map(mode=>document.getElementById('view-'+mode));
    function announce(index){
      const query=new URL(location.href).searchParams.get('lang');
      let saved;
      try{saved=localStorage.getItem('harbour.language')}catch{}
      const locale=[query,saved].find(v=>['en','zh-HK','zh-CN'].includes(v))||
        (navigator.languages||[navigator.language]).find(tag=>/^(zh|en)(-|$)/i.test(tag))||'en';
      if(/^zh/i.test(locale)){
        note.textContent=/Hant|HK|TW|MO/i.test(locale)?
          ['已要求 2D · 地圖載入中⋯','已要求 3D · 地圖載入中⋯','已要求第一身視角 · 地圖載入中⋯','地圖未能載入，請重新整理。'][index]:
          ['已请求 2D · 地图加载中……','已请求 3D · 地图加载中……','已请求第一人称视角 · 地图加载中……','地图加载失败，请刷新。'][index];
      }else note.textContent=['2D requested · loading map…','3D requested · loading map…','First person requested · loading map…','Map unavailable. Reload the page.'][index];
    }
    function queue(){
      const index=buttons.indexOf(this);
      note.dataset.pendingView=modes[index];
      announce(index);
    }
    for(const button of buttons)button.onclick=queue;
    document.addEventListener('DOMContentLoaded',()=>{
      if(!buttons.some(button=>button.onclick===queue)&&!note.dataset.pendingView)return;
      delete note.dataset.pendingView;
      for(const button of buttons){
        if(button.onclick===queue){button.onclick=null;button.disabled=true}
      }
      announce(3);
    },{once:true});
  })();
</script>
""" + controls, 1)
    # Keep the two frozen offline editions independent of the optional survey.
    if include_survey:
        anchor = '<details class="info map-sources">'
        assert html.count(anchor) == 1
        html = html.replace(anchor, """<div id="surveyed-terrain" class="info map-sources" translate="no">
  <a href="surveyed-terrain/index.html?lang=en">Surveyed Terrain · Compare nine sites</a>
  <small>Compare 2019–20 ground profiles with this map.</small>
</div>
<script>
  (() => {
    const card = document.getElementById('surveyed-terrain');
    const picker = document.getElementById('language');
    function localize(){
      const lang = ['zh-HK','zh-CN'].includes(picker.value) ? picker.value : 'en';
      const [title,note] = {
        en:['Surveyed Terrain · Compare nine sites','Compare 2019–20 ground profiles with this map.'],
        'zh-HK':['實測地形 · 九個地點的地形比較','比較 2019–20 年實測地形與本圖的剖面。'],
        'zh-CN':['实测地形 · 九个地点的地形比较','比较 2019–20 年实测地形与本图的剖面。']
      }[lang];
      card.firstElementChild.textContent = title;
      card.lastElementChild.textContent = note;
      const query = new URLSearchParams({lang});
      const place = new URLSearchParams(location.search).get('place');
      if(place && /^[a-z0-9-]+$/.test(place)) query.set('place',place);
      card.firstElementChild.href = 'surveyed-terrain/index.html?' + query;
    }
    picker.addEventListener('change',localize);
    window.addEventListener('pageshow',localize);
    document.addEventListener('DOMContentLoaded',localize);
    card.firstElementChild.addEventListener('click',localize);
  })();
</script>
""" + anchor, 1)
    # Only the dedicated Explorer gets the navigation shell. Embedded lesson
    # maps and the two simulation downloads share the unmodified desk.
    if include_survey:
        html = html.replace(asset.sub(versioned, '<script src="harbour-orbit.js"></script>'),
                            asset.sub(versioned, '<script src="explorer-orbit.js"></script>'))
        detail = asset.sub(versioned, '<script src="explorer-facades.js"></script><script src="explorer-market.js"></script><script src="explorer-peak.js"></script><script src="explorer-detail.js"></script>')
        start = asset.sub(versioned, '<script src="play.js"></script>')
        style = asset.sub(versioned, '<link rel="stylesheet" href="explorer.css">')
        script = asset.sub(versioned, '<script src="explorer.js"></script>')
    else:
        assert html.count(base_orbit) == 1
        html = html.replace(base_orbit, explorer_orbit, 1)
        materials = (dist / 'explorer-detail.js').read_text(encoding='utf-8')
        for area in ('tst', 'central', 'wan-chai'):
            name = f'explorer-{area}.webp'
            materials = materials.replace(name, 'data:image/webp;base64,' + b64encode((dist / name).read_bytes()).decode())
        market = (dist / 'explorer-market.js').read_text(encoding='utf-8')
        market += "\n" + (dist / 'explorer-peak.js').read_text(encoding='utf-8')
        for audio in dist.glob('explorer-peak-*.mp3'):
            market = market.replace(audio.name, 'data:audio/mpeg;base64,' + b64encode(audio.read_bytes()).decode())
        references = (dist / 'explorer-facades.js').read_text(encoding='utf-8')
        embedded = {p.name:'data:image/jpeg;base64,' + b64encode(p.read_bytes()).decode()
                    for p in sorted(dist.glob('explorer-photo-*.jpg'))}
        references = references.replace('const embedded={};', 'const embedded='+json.dumps(embedded)+';')
        detail = '<script>' + references + '</script><script>' + market + '</script><script>' + materials + '</script>'
        start = '<script>\n' + (dist / 'play.js').read_text(encoding='utf-8')[:100]
        sprite = b64encode((dist / 'explorer-places.webp').read_bytes()).decode()
        css = (dist / 'explorer.css').read_text(encoding='utf-8')
        style = '<style>' + css.replace('explorer-places.webp', 'data:image/webp;base64,' + sprite) + '</style>'
        script = '<script>' + (dist / "explorer.js").read_text(encoding="utf-8") + '</script>'
        # The hosted renderer also uses these photos in inline JavaScript.
        def photo_url(match):
            raw = (dist / match[1]).read_bytes()
            assert sha256(raw).hexdigest()[:12] == match[2], match[1]
            return 'data:image/webp;base64,' + b64encode(raw).decode('ascii')
        html = re.sub(r'((?:survey-[a-z-]+|lantau-hills-ground)\.webp)\?v=([a-f0-9]{12})', photo_url, html)
    # Install the map materials before play initializes the coastline and camera.
    assert html.count(start) == 1
    html = html.replace(start, detail + start, 1)
    # Inspector scripts contain their own HTML closing tags as string literals.
    body, closing, suffix = html.rpartition('</body></html>')
    assert closing and not suffix.strip()
    html = body.replace('</head>', style + '</head>', 1) + script + closing + suffix
    return html.replace('<html lang="en">', '<html lang="en" data-page="explorer">', 1).replace(
        "Harbour Dispatch Â· Route training</title>", "Hong Kong Map Explorer Â· Harbour Dispatch</title>", 1)

(dist / "explore.html").write_bytes(explorer_page(hosted, include_survey=True).encode())
launcher = dist.parent / "index.html"
launch_source = launcher.read_text(encoding="utf-8")
release = sha256(hosted.encode()).hexdigest()[:12]
launch_html = re.sub(r"dist/\?v=[0-9a-f]{12}", f"dist/?v={release}", launch_source)
if launch_html != launch_source:
    launcher.write_bytes(launch_html.encode())
# The hosted chart cache-busts lazy packets on data-src. The offline file inlines them.
data_src = re.compile(r'(data-src="[^"]+?)\?v=[0-9a-f]{12}(")')
html = data_src.sub(r"\1\2", shore_image.sub(r"\1\2\3", asset.sub(r"\1\2\3", source)))
for name in ("hkia-ground.webp", "tsing-yi-satellite.webp", "discovery-bay-golf.webp", "peak-photo.webp"):
    encoded = b64encode((dist / name).read_bytes()).decode("ascii")
    html = html.replace(f'data-src="{name}"', f'data-src="data:image/webp;base64,{encoded}"')
for name in ("estuary-terrain", "estuary-airfields"):
    content = (dist / (name + ".json")).read_text(encoding="utf-8")
    html = html.replace(f'data-src="{name}.json" id="offline-{name}"></script>',
                        f'id="offline-{name}">{content}</script>')
ridge_name = "lion-rock-elevation.json"
ridge_packet = (dist / ridge_name).read_text(encoding="utf-8")
html = html.replace(f'data-src="{ridge_name}"></script>', ">" + ridge_packet + "</script>")
surface_folder = dist / "ground-detail"
surface_index = (surface_folder / "index.json").read_text(encoding="utf-8")
html = html.replace('data-src="ground-detail/index.json"></script>', '>' + surface_index + '</script>')
surface_tags = []
for key, digest in json.loads(surface_index)["tiles"].items():
    tile = (surface_folder / (key + ".webp")).read_bytes()
    if sha256(tile).hexdigest()[:12] != digest:
        raise ValueError(f"Surface tile {key} differs from its index")
    encoded = b64encode(tile).decode("ascii")
    surface_tags.append(f'<script type="application/octet-stream" id="ground-tile-{key}">{encoded}</script>')
html = html.replace("<!-- offline-ground-tiles -->", "\n".join(surface_tags))
html = html.replace('<script src="ground-detail.js"></script>', "<script>\n" +
                    (dist / "ground-detail.js").read_text(encoding="utf-8") + "\n</script>")
for name in ("sights-data.js", "sights.js", "sight-art.js", "estuary-map.js", "ngong-ping-cable.js", "sight-view.js", "coast-data.js", "coast.js", "marine-data.js", "exhibition-centre.js", "stadiums.js", "central-library.js", "statue-square-art.js", "civic-landmarks.js", "central-towers.js", "ranked-tower-data.js", "ranked-towers.js", "marine.js", "marine-art.js", "marine-view.js", "airport-data.js", "airport.js", "hkg-terminals.js", "airport-view.js", "regional-traffic.js", "highway-data.js", "highways.js", "station-areas.js", "mtr-data.js", "mtr-guide.js", "zh.js", "tunnel-guide-data.js", "tunnel-guide.js", "language.js", "model.js", "flight-view.js", "highway-paths.js", "rail-paths.js", "rail.js", "transit-guide.js", "rail-view.js", "traffic.js", "landmark-data.js", "campuses.js", "outdoor-data.js", "north-data.js", "territory-detail.js", "urban-park-data.js", "recreation-data.js", "western-harbour-crossing.js", "tst-clock-tower.js", "kowloon-heritage.js", "kowloon-garden-data.js", "kowloon-gardens.js", "west-kowloon-venues.js", "tsing-yi-terminals.js", "neighbourhood-parks.js", "wan-chai-sports-data.js", "wan-chai-sports-art.js", "lantau-venues.js", "asia-airfreight.js", "airport-exterior-data.js", "airport-places.js", "southern-park-data.js", "southern-parks.js", "lai-chi-wo-data.js", "lai-chi-wo.js", "tai-fu-tai.js", "green-hub-data.js", "green-hub.js", "lui-seng-chun.js", "riviera-park-data.js", "riviera-park.js", "film-archive-data.js", "film-archive.js", "sam-tung-uk-data.js", "sam-tung-uk.js", "blake-pier.js", "tung-chung-east.js", "cuhk-lakeside.js", "recreation-sites.js", "urban-parks.js", "north-district-lake.js", "nam-shan.js", "yuk-hui-temple.js", "yuen-long-theatre.js", "zero-carbon-park.js", "old-tai-po-railway-station.js", "city-hall-low-block.js", "stone-houses.js", "sheung-yiu-museum.js", "tang-chung-ling-ancestral-hall.js", "outdoors.js", "road-mesh.js", "study-data.js", "teaching-studies.js", "what-if.js", "ping-shan-library.js", "harbour-orbit.js", "play.js", "blue-house-inspector.js", "tai-mo-shan-summit-dialog.js", "southorn-terrain-dialog.js"):
    code = (dist / name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="{name}"></script>', f"<script>\n{code}\n</script>")
# The hosted chart loads terrain only when 3D is selected. Embed the same
# packet in the offline edition so both views work without a connection.
html = html.replace('id="offline-terrain"></script>', 'id="offline-terrain">' +
                    (dist / "terrain-data.json").read_text(encoding="utf-8") + "</script>")
for region in ("cbd", "airport", "kowloon", "island", "yuen-long", "tuen-mun", "tsuen-wan",
               "peak", "ocean-park", "ngong-ping", "hung-shui-kiu", "sham-tseng", "lo-wu",
               "sai-kung", "tseung-kwan-o", "stanley", "lamma", "cheung-chau", "tung-ping-chau",
               "hebe-haven", "gold-coast", "shau-kei-wan", "siu-sai-wan", "shenzhen-lo-wu",
               "shenzhen-futian", "shenzhen-luohu", "shenzhen-nanshan", "shenzhen-qianhai",
               "shenzhen-yantian", "shenzhen-meisha", "repulse-bay",
               "yat-tung", "sai-sha", "discovery-bay", "mui-wo", "mai-po", "eduhk",
               "wetland-park", "lung-fu-shan", "pok-fu-lam", "aberdeen-country-park",
               "tai-tam-quarry-bay", "tai-tam", "shek-o", "shek-o-beach",
               "lion-rock", "kam-shan", "shing-mun", "tai-mo-shan",
               "tai-lam", "lam-tsuen",
               "sai-kung-west-wan-tsai", "ma-on-shan", "sai-kung-east", "sai-kung-west",
               "clear-water-bay", "kiu-tsui", "plover-cove-extension", "plover-cove", "robins-nest",
               "lantau-north-extension", "lantau-north", "lantau-south", "mid-levels"):
    tag = f'id="offline-{region}">'
    html = html.replace(tag + "</script>", tag +
                        (dist / (region + "-buildings.json")).read_text(encoding="utf-8") + "</script>")
css = (dist / "ui.css").read_text(encoding="utf-8")
station_packets = re.findall(r'"src":"(station-areas/station-[\d-]+\.json)\?v=[0-9a-f]+"',
                            (dist / "station-areas.js").read_text(encoding="utf-8"))
if not station_packets:
    raise ValueError("Missing station neighbourhood packets")
html = html.replace("<!-- offline-station-areas -->", "\n".join(
    f'<script type="application/json" id="offline-{Path(name).stem}">{(dist / name).read_text(encoding="utf-8")}</script>'
    for name in station_packets))
sky = b64encode((dist / "harbour-sky.webp").read_bytes()).decode("ascii")
html = html.replace("imageFrom('harbour-sky.webp')", f"imageFrom('data:image/webp;base64,{sky}')")
html = html.replace('<link rel="stylesheet" href="ui.css">', f"<style>\n{css}\n</style>")
for campus in ("cuhk", "science"):
    filename = f"{campus}-landmark.webp"
    encoded = b64encode((dist / filename).read_bytes()).decode("ascii")
    html = html.replace(f'data-src="{filename}"', f'data-src="data:image/webp;base64,{encoded}"')
for filename in ("tolo-chart.webp", "northern-chart.webp"):
    image = b64encode((dist / filename).read_bytes()).decode("ascii")
    html = html.replace(f'src="{filename}"', f'src="data:image/webp;base64,{image}"')
for kind in ("land", "water"):
    name = f"coast-{kind}.webp"
    image = b64encode((dist / name).read_bytes()).decode("ascii")
    html = html.replace(f'data-{kind}="{name}"', f'data-{kind}="data:image/webp;base64,{image}"')
map_data = b64encode((dist / "harbour-map-data.zip").read_bytes()).decode("ascii")
html = html.replace('href="harbour-map-data.zip" download',
                    f'href="data:application/zip;base64,{map_data}" download="harbour-map-data.zip"')
# The single-file download may be opened outside the full teaching suite.
html = html.replace('href="simulations/index.html"', 'href="https://kochiuyu.github.io/harbour-dispatch/dist/simulations/index.html"')
(dist / "Harbour-Dispatch-Split-Shift.html").write_bytes(html.encode("utf-8"))
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--explorer", type=Path, help="write a standalone offline Map Explorer")
    args = parser.parse_args()
    if args.explorer:
        args.explorer.write_bytes(explorer_page(html).encode("utf-8"))
