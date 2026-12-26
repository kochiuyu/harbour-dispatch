"""Offline adaptive classroom build. All intermediate files are private to this run."""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
import museum_upgrade as museum
import landmark_upgrade as landmarks
from air_taxi_region import build_region
from sync_districts import convert
from bake_three_preview import STATION_INCLUSIONS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ARCHIVE = 'Harbour-Dispatch-Classroom.zip'
TAXI = 'simulations/harbour-air-taxi/'
MAPS = ['Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html']
SCRIPTS = ['vendor/three.min.js','harbour-three-data.js','models.js','landmarks.js','harbour-three.js','studio.js']
LAND = ['central-towers.js','ranked-tower-data.js','ranked-towers.js','tst-clock-tower.js']
def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def map_photos(base):
    # Both maps resolve these versioned overlays relative to the ZIP root.
    photos = {}
    with zipfile.ZipFile(base/ARCHIVE) as source:
        for page in MAPS:
            for raw, version in re.findall(rb"['\x22]([\w-]+\.webp)\?v=([a-f0-9]+)", source.read(page)):
                name = raw.decode('ascii')
                if name not in photos:
                    photos[name] = digest(base/name)
                if photos[name][:12] != version.decode('ascii'):
                    raise ValueError(f'Stale map image: {page} -> {name}')
    return photos

def inputs(master,base):
    files = [master/'outdoors.js', *master.rglob('*-buildings.json'),*(master/n for n in LAND+[
        'terrain-data.json','northern-chart.webp','highway-data.js','estuary-terrain.json'])]
    files.extend(master/name for name in STATION_INCLUSIONS)
    result = {f.relative_to(master).as_posix():digest(f) for f in files}
    result['classroom']=digest(base/ARCHIVE)
    result.update({'photos/'+name:h for name,h in map_photos(base).items()})
    for folder,key in [(HERE,'tools'),(base/'simulations/the-peak-show','peak')]:
        for p in folder.rglob('*'):
            if p.is_file() and '__pycache__' not in p.parts:
                result[key+'/'+p.relative_to(folder).as_posix()]=digest(p)
    return result

def geometry(master,tmp,d):
    raw = tmp/'raw.js'
    subprocess.run([sys.executable,HERE/'bake_three_preview.py','--source-dir',master,'--output',raw],check=True)
    convert(raw,d)
    subprocess.run(['node',HERE/'survey.cjs',master],cwd=tmp,check=True)
    blender = os.getenv('BLENDER') or shutil.which('blender') or ROOT.parent/'harbour-landmark-preview/blender/blender-4.5.9-windows-x64/blender.exe'
    subprocess.run([blender,'-b','-t','3','--python-exit-code','1','-P',HERE/'bake.py'],cwd=tmp,check=True)
    shutil.copyfile(tmp/'models.js',d/'models.js')
    for n in ['terrain-data.json','estuary-terrain.json','northern-chart.webp']:
        shutil.copyfile(master/n,tmp/n)
    (tmp/TAXI).mkdir(parents=True)
    build_region(tmp)
    shutil.copyfile(tmp/TAXI/'airport-region.js',d/TAXI/'airport-region.js')

CINEMA = ['simulations/harbour-light-show/performance.js', 'simulations/mountain-rescue/exercise.js', 'simulations/mountain-rescue/year.js', 'simulations/the-peak-show/exercise.css', 'simulations/the-peak-show/show.js']
def cinema(d, offline=False):
    # Keep the distinct online and classroom navigation in the generated pages.
    for name in CINEMA:
        data=(HERE/'assets'/name).read_bytes()
        if offline and name.endswith('/show.js'):
            data=data.replace(b'../../explore.html?place=',b'../../Mountain-Rescue-Map.html?explore=1&place=')
        (d/name).write_bytes(data)
    for folder in sorted({(d/name).parent for name in CINEMA}):
        for page in folder.glob('*.html'):
            def version(m):
                return m[1]+'?v='+digest(folder/m[1])[:12]
            page.write_bytes(re.sub(r'(?<=")([\w.-]+\.(?:js|css))\?v=[a-f0-9]+',version,page.read_text('utf8')).encode())

def lesson(d):
    def tag(n):
        return '<script defer src="'+n+'?v='+digest(d/TAXI/n)[:12]+'"></script>'
    for n in ['index.html','planner.html']:
        p=d/TAXI/n
        s=p.read_text('utf8')
        for name,group in [('airport-region.js',['airport-region.js']),('airport-map.js',['../../vendor/three.min.js','airframe.js','taxi-terrain.js','airport-map.js'])]:
            s,count=re.subn('<script defer src="'+re.escape(name)+'[^"]*"></script>',''.join(map(tag,group)),s)
            if count!=1: raise ValueError(n+' '+name)
        if n=='index.html':
            start='<script defer src="flight-window.js'
            assert s.count(start)==1
            s=s.replace(start,tag('cinema.js')+start)
        for asset in ['pricing.js','flight-window.js','airport-map.css']:
            s=re.sub(re.escape(asset)+r'\?v=\w+',asset+'?v='+digest(d/TAXI/asset)[:12],s)
        p.write_bytes(s.encode())

def dispatch_camera(source):
    # Use a temporary camera, leaving the planning view and saved preferences intact.
    edits=[
        ("HarbourStudies.init(places,", """if(!lessonMap&&!query.has('peakShow')&&$('explore-hong-kong')&&$('what-if-toggle')){
      const options=document.createElement('details'),title=document.createElement('summary');
      options.id='dispatch-expert-settings';
      options.className='info';
      options.append(title,$('what-if-toggle'));
      $('explore-hong-kong').before(options);
      const root=document.documentElement;
      function settings(){
        title.textContent=({'zh-HK':'專家設定','zh-CN':'专家设置'})[root.lang]||'Expert settings';
        options.hidden=root.dataset.detail==='simple';
        if(options.hidden){
          options.open=false;
          if(HarbourWhatIf.enabled())HarbourWhatIf.setEnabled(false,false);
        }
      }
      settings();
      new MutationObserver(()=>{settings();paintMap()}).observe(root,{attributes:true,attributeFilter:['data-detail','lang']});
    }
    HarbourStudies.init(places,"""),
        ('function paintMap(){', """function trackingDispatch(){return flying&&!explorer&&!map.onboard}
  function dispatchZoom(){return trackingDispatch()?Math.min(map.zoom,in3D?4:1.75):map.zoom}
  function paintMap(){
    const tracking=trackingDispatch();
    const flightMap=tracking?{...map,x:mapPose.x,y:mapPose.y-mapPose.lift,
      zoom:dispatchZoom(),trackDispatch:true}:map;"""),
        ("if(!in3D&&book.camera==='wide')","if(!in3D&&!trackingDispatch()&&book.camera==='wide')"),
        ('const zoom=map.onboard?gimbal.zoom:map.zoom;', 'const zoom=map.onboard?gimbal.zoom:dispatchZoom();'),
        ('map.zoom=FlightView.nextZoom(map.zoom,zoomStep,','map.zoom=FlightView.nextZoom(dispatchZoom(),zoomStep,'),
        ("$('map-in').disabled=map.onboard?zoom>=3:zoom===", "$('map-in').disabled=map.onboard?zoom>=3:(trackingDispatch()&&zoom>=(in3D?4:1.75))||zoom==="),
        ("$('scene').dataset.flying=f.key;", "$('scene').dataset.flying=f.key;updateMap();"),
        ("$('scene').dataset.flying='';", "$('scene').dataset.flying='';updateMap();"),
        ('orbit.set(map,mapPose,mapFollow,','orbit.set(flightMap,mapPose,tracking?0:mapFollow,'),
        ('FlightView.mapCamera(mapPose,mapFollow,map,w,h,','FlightView.mapCamera(mapPose,tracking?0:mapFollow,flightMap,w,h,'),
    ]
    for old,new in edits:
        if source.count(old)!=1: raise ValueError('Dispatch camera hook drift: '+old)
        source=source.replace(old,new)
    return source

def polyu_exteriors(source):
    marker='    const eye=!forPan&&HarbourStudies.spectator(map,selected,W);'
    if source.count(marker)!=1: raise ValueError('Terrain flight camera drift')
    source=source.replace(marker,'''    if(map.trackDispatch&&!forPan){
      const {P,y}=airframe(pose),target=P(0,0,y);
      const distance=153/map.zoom,a=yaw*rad,c=Math.cos(a),s=Math.sin(a);
      return {...FlightView.horizonFrame(target,distance,c,s,survey,terrainHeight,(90-map.tilt)*rad),
        f:W*.78,centreY:.52};
    }
'''+marker)
    city='  function cityBlocks('
    top='      const top=base.map(([x,,z])=>[x,y,z]);'
    if source.count(city)!=1 or source.count(top)!=1 or 'function polyuExterior(' in source:
        raise ValueError('PolyU exterior hook drift')
    hook='      if(east>-2583 && east<-2470 && south>14392 && south<14592 && ringCount===1){\n        const saved=pos;\n        if(polyuExterior(east,south,base,y,Array.from({length:indexCount},next)))continue;\n        pos=saved;\n      }\n'
    detail=(HERE/'polyu-exterior.inc').read_text('utf8')
    return source.replace(city,detail+'\n'+city).replace(top,hook+top)

def tram_finder(source):
    # Keep the route-specific temporary option only for route bookmarks.
    edits=[
        ("finder.parentNode.append(launch);", '''const stopOptions=tramIndex.map(id=>{
      const option=new Option('',tramId(null,id));
      return {id,option};
    });
    function updateStopOptions(){
      const lang=tramLanguage();
      for(const {id,option} of stopOptions)option.textContent=tramStopLabel(id,lang);
      stopOptions.sort((a,b)=>a.option.textContent.localeCompare(b.option.textContent,['en','zh-HK','zh-CN'][lang],{numeric:true}));
      island.append(...stopOptions.map(row=>row.option));
    }
    updateStopOptions();'''),
        ("const guideLink=adorn('button',heading());guideLink.type='button';guideLink.onclick=launch.onclick;", "root.append(launch);"),
        ('caption();islandOption.textContent=', 'updateStopOptions();caption();islandOption.textContent='),
        ('if(selected===tramHome)activeTramOption.remove();','if(!route && (!stop || tramIndex.includes(stop)))activeTramOption.remove();'),
    ]
    for old,new in edits:
        if source.count(old)!=1: raise ValueError('Tram Finder drift: '+old)
        source=source.replace(old,new)
    return source

def park_tours(source):
    """Use the campus navigator in both packaged maps and the Pages app."""
    start="    const parkLinks=document.createElement('div');"
    end="    HarbourEstuary.addPlaces("
    if source.count(start)!=1 or source.count(end)!=1:
        raise ValueError("Unexpected park finder markup")
    return source[:source.index(start)]+(HERE/'park-tours.js').read_text('utf8')+source[source.index(end):]

def maps(master,base,d):
    tags=''.join('<script src="'+n+'"></script>' for n in SCRIPTS)
    changes=[]
    for n in LAND+['terrain-data.json','highway-data.js','estuary-terrain.json']+[p.name for p in master.glob('*-buildings.json')]:
        if not (base/n).exists(): continue
        if master!=base and digest(master/n)!=digest(base/n):
            changes.append(((base/n).read_text('utf8'),(master/n).read_text('utf8')))
    museum.guide(d/'museums', MAPS[0])
    for name in MAPS:
        p=d/name
        s=p.read_text('utf8')
        for before,after in changes:
            if before in s: s=s.replace(before,after)
        if s.count('function paintMap(){')!=1: raise ValueError('Map hook drift '+name)
        s=museum.placement(museum.tour(s))
        s=dispatch_camera(tram_finder(polyu_exteriors(park_tours(s))))
        s=landmarks.offline(s)
        s=s.replace('function paintMap(){','window.lensPose=()=>({map,pose:mapPose,flight:flying});\n  function paintMap(){')
        s=s.replace('leg=rescueLeg(state,kind);','leg=rescueLeg(state,kind);window.lensRescue=state;window.lensLeg=leg;')
        if name==MAPS[1] and 'window.lensLeg=' not in s: raise ValueError('Rescue hook drift')
        i=s.rindex('</body>')
        p.write_bytes((s[:i]+tags+s[i:]).encode())
    peak='simulations/the-peak-show'
    shutil.copytree(base/peak,d/peak,dirs_exist_ok=True)
    p=d/peak/'index.html'
    p.write_bytes(p.read_bytes().replace(b'../../index.html?place=outdoor-repulse-bay',b'../../Mountain-Rescue-Map.html?place=outdoor-repulse-bay'))

def build(master,base,target,check=False):
    target.parent.mkdir(parents=True,exist_ok=True)
    stamp=inputs(master,base)
    if check:
        with zipfile.ZipFile(target) as z:
            old=json.loads(z.read('sync.json'))
            if stamp!=old['inputs']:
                raise ValueError('Stale inputs: '+str(sorted(set(stamp.items())^set(old['inputs'].items()))[:3]))
            if set(z.namelist())!=set(old['files'])|{'sync.json'} or len(z.namelist())!=len(old['files'])+1:
                raise ValueError('Stale file list')
            for name,h in old['files'].items():
                if hashlib.sha256(z.read(name)).hexdigest()!=h: raise ValueError('Stale output '+name)
        print('Current:',target)
        return
    with tempfile.TemporaryDirectory(dir=target.parent) as work:
        tmp=Path(work)
        d=tmp/'class'
        with zipfile.ZipFile(base/ARCHIVE) as z: z.extractall(d)
        shutil.copytree(HERE/'assets',d,dirs_exist_ok=True)
        geometry(master,tmp,d)
        notes=d/'Notes.txt'
        step=json.loads((master/'terrain-data.json').read_bytes())['step']/.022
        notes.write_bytes(notes.read_bytes().replace(b'{spacing}',f'{step:g}'.encode()))
        lesson(d)
        maps(master,base,d)
        for key,h in stamp.items():
            if key.startswith('photos/'):
                name = key.removeprefix('photos/')
                if not (d/name).exists():
                    shutil.copyfile(base/name,d/name)
                if digest(d/name) != h:
                    raise ValueError('Conflicting map image: '+name)
        cinema(d,offline=True)
        if stamp!=inputs(master,base): raise ValueError('Inputs changed during build')
        files={p.relative_to(d).as_posix():digest(p) for p in d.rglob('*') if p.is_file()}
        (d/'sync.json').write_text(json.dumps(dict(inputs=stamp,files=files),sort_keys=True,indent=1),'utf8')
        staged=tmp/'out.zip'
        with zipfile.ZipFile(staged,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
            for n in sorted([*files,'sync.json']):
                z.writestr(zipfile.ZipInfo(n),(d/n).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=2)
        build(master,base,staged,True)
        staged.replace(target)
        print('Built',target,len(files)+1)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('base',type=Path,help='Reviewed build dist directory')
    parser.add_argument('target',type=Path)
    parser.add_argument('--master',type=Path)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    base=args.base.resolve()
    target=args.target.resolve()
    if target==base/ARCHIVE or ROOT in target.parents: raise ValueError('Use a separate output')
    build((args.master or ROOT/'dist').resolve(),base,target,args.check)
