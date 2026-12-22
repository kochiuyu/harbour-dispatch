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
