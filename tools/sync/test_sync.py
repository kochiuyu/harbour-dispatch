"""End-to-end temporary edit of one survey, one terrain sample area and one landmark."""
import base64, json, shutil, struct, sys, tempfile, zipfile, subprocess
from pathlib import Path
from bake_three_preview import STATION_INCLUSIONS
from preview import build, MAPS, TAXI, LAND, HERE, SCRIPTS
base, target = (Path(x).resolve() for x in sys.argv[1:])
def read(z,n):
    return json.loads(z.read(n).split(b'=',1)[1].strip().rstrip(b';'))
with tempfile.TemporaryDirectory(dir=target.parent) as work:
    tmp=Path(work)
    master=tmp/'dist'
    master.mkdir()
    for name in STATION_INCLUSIONS:
        (master/name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(base/name, master/name)
    for n in [*LAND,'outdoors.js','terrain-data.json','highway-data.js','northern-chart.webp','estuary-terrain.json',*[p.name for p in base.glob('*-buildings.json')]]:
        shutil.copyfile(base/n,master/n)
    build(master,base,target,True)
    p=master/'central-towers.js'
    assert b'-4421.33' in p.read_bytes()
    p.write_bytes(p.read_bytes().replace(b'-4421.33',b'-4419.33'))
    t=master/'terrain-data.json'
    terrain=json.loads(t.read_bytes())
    blocks=bytearray(base64.b64decode(terrain['buildings']))
    blocks[:2]=struct.pack('<h',1234)
    terrain['buildings']=base64.b64encode(blocks).decode()
    cells=bytearray(base64.b64decode(terrain['cells']))
    for j in range(250,275):
        for i in range(365,390):
            struct.pack_into('<HBB',cells,4*(j*terrain['cols']+i),987,255,0)
    terrain['cells']=base64.b64encode(cells).decode()
    t.write_bytes(json.dumps(terrain,separators=(',',':')).encode())
    try: build(master,base,target,True)
    except ValueError as e: assert 'Stale inputs' in str(e)
    else: raise AssertionError('Stale build accepted')
    changed=tmp/'mutated.zip'
    build(master,base,changed)
    with zipfile.ZipFile(target) as a,zipfile.ZipFile(changed) as b:
        for name in MAPS:
            assert t.read_bytes() in b.read(name) and b'-4419.33' in b.read(name)
            assert all(f'src="{n}"'.encode() in b.read(name) for n in SCRIPTS)
        for field in ['grid','tiles']:
            assert read(a,'harbour-three-data.js')[field]!=read(b,'harbour-three-data.js')[field]
        assert read(a,TAXI+'airport-region.js')['heights']!=read(b,TAXI+'airport-region.js')['heights']
        assert read(b,'models.js')[0][2]==-4419.33
        for n in ['index.html','planner.html']:
            assert a.read(TAXI+n)!=b.read(TAXI+n)
        for z in (a,b):
            assert {'districts/'+str(row[3])+'.js' for row in read(z,'harbour-three-data.js')['tiles']}=={n for n in z.namelist() if n.startswith('districts/')}
    print('PASS stale rejection, landmark relocation, terrain grid, district rekey, regional heights, both maps and both fare pages')
