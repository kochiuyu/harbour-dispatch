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
  <a href="surveyed-terrain/index.html?lang=en">Surveyed Terrain · Tung Lung Chau, Lamma, Grassy Hill + Lantau</a>
  <small>Compare 2019–20 ground profiles with this map.</small>
</div>
<script>
  (() => {
    const card = document.getElementById('surveyed-terrain');
    const picker = document.getElementById('language');
    function localize(){
      const lang = ['zh-HK','zh-CN'].includes(picker.value) ? picker.value : 'en';
      const [title,note] = {
        en:['Surveyed Terrain · Tung Lung Chau, Lamma, Grassy Hill + Lantau','Compare 2019–20 ground profiles with this map.'],
        'zh-HK':['實測地形 · 東龍洲、南丫島、草山及大嶼山','比較 2019–20 年實測地形與本圖的剖面。'],
        'zh-CN':['实测地形 · 东龙洲、南丫岛、草山及大屿山','比较 2019–20 年实测地形与本图的剖面。']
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
