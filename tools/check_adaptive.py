"""Validate the assembled archive against a reviewed classroom ZIP."""
import hashlib, posixpath, re, sys, zipfile, json
from pathlib import Path
if not __debug__:
    raise RuntimeError('Use Python without -O')
original, target = map(Path,sys.argv[1:])
taxi='simulations/harbour-air-taxi/'
with zipfile.ZipFile(original) as src, zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    modified=[n for n in src.namelist() if src.read(n)!=z.read(n)]
    assert all(n.startswith(taxi) or n in ('Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html') for n in modified)
    assert b'FlightQuality.menu' in z.read(taxi+'airport-map.js')
    assert b'openstreetmap.org/copyright' in z.read(taxi+'airport-map.js')
    tags=0
    for n in ('index.html','planner.html'):
        html=z.read(taxi+n).decode()
        for f,h in re.findall(r'(?:src|href)="([^"]+?)[?]v=([a-f0-9]{12})"',html):
            assert hashlib.sha256(z.read(posixpath.normpath(taxi+f))).hexdigest()[:12]==h,f
            tags+=1
        assert html.index('three.min.js')<html.index('airframe.js')<html.index('taxi-terrain.js')<html.index('airport-map.js')
    data=json.loads(z.read('harbour-three-data.js').split(b'=',1)[1].strip().rstrip(b';'))
    assert f"{data['step']:g} m".encode() in z.read('Notes.txt')
    assert len(data['tiles'])==len([p for p in z.namelist() if p.startswith('districts/')])
    print(len(src.namelist()),'retained,',len(modified),'changed,',tags,'cache tags verified,',len(data['tiles']),'tiles,',len(z.namelist()),'members')
