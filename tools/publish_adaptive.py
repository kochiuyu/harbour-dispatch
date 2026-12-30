"""Apply the checked classroom renderer to the staged Pages tree."""
from pathlib import Path
import re, sys, shutil, zipfile, hashlib, subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent/'sync'))
import museum_upgrade as museum
import landmark_upgrade as landmarks
from preview import dispatch_camera, TAXI, ARCHIVE, SCRIPTS, digest, lesson, MAPS, cinema, CINEMA, park_tours, polyu_exteriors, tram_finder
d=Path(sys.argv[1]).resolve()
bundle=Path(sys.argv[2]).resolve()
if not __debug__ or d==Path(__file__).resolve().parents[1]/'dist':
    raise ValueError('Only run on a staging tree')
subprocess.run([sys.executable,'-B',Path(__file__).with_name('check_adaptive.py'),d/ARCHIVE,bundle],check=True)
subprocess.run(['node',Path(__file__).parent/'sync'/'navigation-check.cjs'],check=True)
with zipfile.ZipFile(bundle) as z:
    for n in [*SCRIPTS,'vendor/three-LICENSE.txt','Fly.html','Notes.txt','Launch.html']:
        z.extract(n,d)
    for n in z.namelist():
        if n.startswith('districts/') or (n.startswith(TAXI) and Path(n).name in {
              'cinema.js','airframe.js','taxi-terrain.js','airport-map.js','airport-region.js',
              'airport-map.css','pricing.js','flight-window.js'}):
            z.extract(n,d)
    # Keep the standalone single HTML download independent of sibling files.
    # The classroom ZIP includes both complete optional 3D adapters.
museum.guide(d/'museums', 'explore.html')
for name, update in [('campuses.js',museum.tour), ('play.js',museum.placement),
                     (MAPS[0],lambda text: museum.placement(museum.tour(text)))]:
    p=d/name
    p.write_bytes(update(p.read_text('utf8')).encode())
lesson(d)
cinema(d)
transit=d/'transit-guide.js'
transit.write_bytes(tram_finder(transit.read_text('utf8')).encode())
renderers={'index.html':'harbour-orbit.js','explore.html':'explorer-orbit.js'}
for resource in [*renderers.values(),MAPS[0]]:
    path=d/resource
    content=landmarks.renderer(polyu_exteriors(path.read_text('utf8')))
    path.write_bytes((landmarks.places(dispatch_camera(content)) if resource==MAPS[0] else content).encode())
for n in ['play.js','teaching-studies.js']:
    p=d/n
    if n=='play.js':p.write_bytes(landmarks.places(dispatch_camera(park_tours(p.read_text('utf8')))).encode())
    a,b=(('function paintMap(){','window.lensPose=()=>({map,pose:mapPose,flight:flying});\n  function paintMap(){')
         if n=='play.js' else ('leg=rescueLeg(state,kind);','leg=rescueLeg(state,kind);window.lensRescue=state;window.lensLeg=leg;'))
    assert p.read_bytes().count(a.encode())==1
    p.write_bytes(p.read_bytes().replace(a.encode(),b.encode()))
scripts=''.join(f'<script src="{n}?v={digest(d/n)[:12]}"></script>' for n in SCRIPTS)
for n,renderer in renderers.items():
    p=d/n
    s=p.read_text('utf8')
    for f in ['campuses.js','play.js','teaching-studies.js',renderer,'transit-guide.js']:
        s,count=re.subn(re.escape(f)+r'[?]v=[a-f0-9]+',f+'?v='+digest(d/f)[:12],s)
        assert count==1,(n,f,count)
    i=s.rindex('</body>')
    p.write_bytes((s[:i]+scripts+s[i:]).encode())
p=d/'Launch.html'
s=p.read_text('utf8').replace('Mountain-Rescue-Map.html?explore=1&','explore.html?').replace(MAPS[0],'index.html')
p.write_bytes(s.encode())

# Stage Fire Rescue alongside Police Patrol. Keep the classroom ZIP usable offline.
def add_fire_rescue(menu):
    card = """<li style="grid-column:1/-1">
<a class="launch-card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr))"
 href="harbour-fire-rescue/index.html"
 aria-labelledby="fire-title fire-action" aria-describedby="fire-question">
<svg viewBox="0 0 480 204" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;min-height:156px;background:#153446" aria-hidden="true">
<defs>
<linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#284960"/><stop offset="1" stop-color="#ffac71"/></linearGradient>
<pattern id="windows" width="25" height="24" patternUnits="userSpaceOnUse"><path fill="#648596" d="M4 4h15v13H4z"/><path fill="#ffda98" d="M4 4h6v13H4z"/></pattern>
</defs>
<path fill="url(#dusk)" d="M0 0h480v204H0z"/><circle cx="232" cy="114" r="42" fill="#ffda99"/>
<path fill="#455767" d="M0 112l100 27 86-18 81 32 93-60 120 58v53H0z"/>
<path fill="#203c4b" d="M0 204v-64h44v22h24v-43h26v42h36v-17h33v37h28v-25h20v22h67v-56h34V36h30V20h42v16h40v86h56v82z"/>
<path fill="url(#windows)" d="M320 46h96v158h-96zM72 126h18v78H72z"/>
<path fill="#ff572d" d="M344 113q-26-13-10-43l8 13q12-13 6-34 30 23 19 43l12-12q3 30-17 33z"/>
<path fill="#ffdc76" d="M350 113q-14-8 3-29 19 26 4 29z"/>
<path d="M164 85Q242 42 342 105" fill="none" stroke="#dbfaff" stroke-width="6" stroke-linecap="round" stroke-dasharray="66 3 22 5"/>
<g transform="translate(135 74) rotate(-8)" stroke="#102d40" stroke-width="7" stroke-linejoin="round" fill="none">
<path d="M-61-22v15L0 4l61-11v-15M-25 29l8-21h34l8 21"/>
<path d="M-93-22h64m58 0h64" stroke="#fff3ce" stroke-width="4"/>
<path d="M-34-10h68l-10 26h-48z" fill="#ff6941"/><path d="M-16 1h32" stroke="#fff3ce"/>
</g></svg>
<div class="card-copy"><h2 id="fire-title"><span data-copy="en" lang="en">Harbour Fire Rescue</span><span data-copy="zh-HK" lang="zh-HK">維港消防救援</span><span data-copy="zh-CN" lang="zh-CN">维港消防救援</span></h2>
<p id="fire-question"><span data-copy="en" lang="en">Fly a drone to cool burning windows and carry people to safety. Play solo or with a partner.</span><span data-copy="zh-HK" lang="zh-HK">操控無人機為起火的窗戶降溫，將被困者送到安全地點。可單人或雙人合作。</span><span data-copy="zh-CN" lang="zh-CN">操控无人机为起火的窗户降温，将被困者送到安全地点。支持单人或双人合作。游戏提供英语和繁体中文。</span></p>
<span class="card-action" id="fire-action"><span data-copy="en" lang="en">Start a mission</span><span data-copy="zh-HK" lang="zh-HK">開始任務</span><span data-copy="zh-CN" lang="zh-CN">开始任务</span> <span class="go" aria-hidden="true">→</span></span></div>
</a></li>"""
    grid = menu.index('<ul class="launch-grid">')
    end = menu.index('</ul>', grid)
    if 'id="fire-title"' in menu:
        raise ValueError('Duplicate Fire Rescue card')
    return menu[:end] + card + '\n' + menu[end:]


# Stage the standalone game without changing the offline classroom archive.
def add_police_patrol(menu):
    card = """<li style="grid-column:1/-1">
<a class="launch-card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr))"
 href="harbour-police-patrol/index.html" aria-labelledby="police-title police-action" aria-describedby="police-question">
<svg viewBox="0 0 480 204" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;min-height:156px;background:#153446" aria-hidden="true">
<defs><linearGradient id="patrol-sky" x2="0" y2="1"><stop stop-color="#245681"/><stop offset="1" stop-color="#b5e6dc"/></linearGradient></defs>
<path fill="url(#patrol-sky)" d="M0 0h480v204H0z"/>
<circle cx="337" cy="67" r="34" fill="#fff1bd"/>
<path fill="#47799a" d="M0 116l85-30 92 28 136-40 67 15 100-35v100H0z"/>
<path fill="#143652" d="M0 148v-45h60v23h50v-18h32v19h43v-30h22v21h22V94h27v22h26V67h17v45h12V88h24v39h17V94l18-52 18 52v31h24V77h38v55h30v20z"/>
<path fill="#238398" d="M0 145h480v59H0z"/><path stroke="#afe6dd" stroke-width="3" d="M60 162h67m106 13h73m-24-17h30m13 23h55M113 190h62"/>
<path fill="#f8fff4" opacity=".42" d="M150 92l-34 92h154z"/>
<g transform="translate(145 70) rotate(8)" stroke="#0d293f" stroke-width="8" stroke-linejoin="round" fill="none">
<path d="M-61-22v15L0 4l61-11v-15M-25 29l8-21h34l8 21"/>
<path d="M-93-22h64m58 0h64" stroke="#eafafe" stroke-width="4"/>
<path d="M-34-10h68l-10 26h-48z" fill="#fff"/><circle cy="14" r="9" fill="#49dbea"/>
</g></svg>
<div class="card-copy"><h2 id="police-title"><span data-copy="en" lang="en">Harbour Police Patrol</span><span data-copy="zh-HK" lang="zh-HK">維港警務巡邏</span><span data-copy="zh-CN" lang="zh-CN">维港警务巡逻</span></h2>
<p id="police-question"><span data-copy="en" lang="en">Patrol Tsim Sha Tsui, Wan Chai and Causeway Bay in 3D. Check the clues and decide when to send help.</span><span data-copy="zh-HK" lang="zh-HK">在尖沙咀、灣仔和銅鑼灣上空進行 3D 巡邏，查證線索，判斷何時需要派員協助。</span><span data-copy="zh-CN" lang="zh-CN">在尖沙咀、湾仔和铜锣湾上空进行 3D 巡逻，查证线索，判断何时需要派员协助。游戏提供英语和繁体中文。</span></p>
<span class="card-action" id="police-action"><span data-copy="en" lang="en">Start patrol</span><span data-copy="zh-HK" lang="zh-HK">開始巡邏</span><span data-copy="zh-CN" lang="zh-CN">开始巡逻</span> <span class="go" aria-hidden="true">→</span></span></div>
</a></li>"""
    end = menu.index('</ul>', menu.index('<ul class="launch-grid">'))
    if 'id="police-title"' in menu:
        raise ValueError('Duplicate Police Patrol card')
    return menu[:end] + card + '\n' + menu[end:]


fire = d/'simulations/harbour-fire-rescue'
fire.mkdir(exist_ok=True)
shutil.copyfile(Path(__file__).with_name('harbour-fire-rescue')/'index.html', fire/'index.html')

patrol = d/'simulations/harbour-police-patrol'
patrol.mkdir(exist_ok=True)
shutil.copyfile(Path(__file__).with_name('harbour-police-patrol')/'index.html', patrol/'index.html')
shutil.copyfile(Path(__file__).with_name('harbour-police-patrol')/'replay.html', patrol/'replay.html')
menu_path = d/'simulations/index.html'
menu_path.write_bytes(add_police_patrol(add_fire_rescue(menu_path.read_text('utf8'))).encode())

from island import publish
publish(d, bundle, MAPS)
for script in ['island-curves.js','rail-paths.js']:
    subprocess.run(['node','--check',d/script],check=True)
for n in [*[f for f in CINEMA if f.endswith('.js')],TAXI+'cinema.js',*SCRIPTS,'transit-guide.js',*renderers.values(),'play.js','teaching-studies.js',TAXI+'airport-map.js',TAXI+'pricing.js',TAXI+'flight-window.js']:
    subprocess.run(['node','--check',d/n],check=True)
for n in ['index.html','explore.html',TAXI+'index.html',TAXI+'planner.html','Launch.html','Fly.html']:
    p=d/n
    for f in re.findall(r'(?:src|href)="([^"?#]+)',p.read_text('utf8')):
        if ':' not in f and not f.startswith('/'):
            assert (p.parent/f).exists(),(n,f)
print('Adaptive Pages ZIP',digest(d/ARCHIVE))
