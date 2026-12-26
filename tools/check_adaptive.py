"""Validate the assembled archive against a reviewed classroom ZIP."""
import base64, hashlib, posixpath, re, sys, zipfile, json
from pathlib import Path
if not __debug__:
    raise RuntimeError('Use Python without -O')
cinematic = ['simulations/harbour-light-show/performance.js', 'simulations/mountain-rescue/exercise.js', 'simulations/mountain-rescue/year.js', 'simulations/the-peak-show/exercise.css', 'simulations/the-peak-show/show.js', 'simulations/the-peak-show/index.html', 'simulations/mountain-rescue/index.html', 'simulations/mountain-rescue/year.html', 'simulations/mountain-rescue/days.html', 'simulations/harbour-light-show/index.html']
original, target = map(Path,sys.argv[1:])
taxi='simulations/harbour-air-taxi/'
with zipfile.ZipFile(original) as src, zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    assert z.read('museums/Guide.html').count(b'../Harbour-Dispatch-Split-Shift.html?museumGuide=1') == 414
    assert b'Fixed mooring unverified' in z.read('museums/Coverage.csv')
    for name in ('Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html'):
        content = z.read(name)
        for image, version in re.findall(rb"['\x22]([\w-]+\.webp)\?v=([a-f0-9]+)", content):
            filename = image.decode('ascii')
            assert z.namelist().count(filename) == 1, (name, filename)
            assert hashlib.sha256(z.read(filename)).hexdigest()[:12] == version.decode('ascii'), (name, filename)
        for marker in (b'museum-ngp', b'museum-boat', b'modelAngle', b"get('museumGuide')", b'function polyuExterior('):
            assert marker in content, (name,marker)
    modified=[n for n in src.namelist() if src.read(n)!=z.read(n)]
    assert all(n.startswith(taxi) or n in cinematic or n in ('Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html','museums/Guide.html') for n in modified)
    assert b'FlightQuality.menu' in z.read(taxi+'airport-map.js')
    assert b'openstreetmap.org/copyright' in z.read(taxi+'airport-map.js')
    assert b'HarbourCinema' in z.read('studio.js')
    assert z.read(taxi+'index.html').index(b'cinema.js') < z.read(taxi+'index.html').index(b'flight-window.js')
    for name in cinematic:
        if name.endswith('.html'):
            for f,h in re.findall(r'"([\w.-]+\.(?:js|css))[?]v=([a-f0-9]{12})"',z.read(name).decode()):
                assert hashlib.sha256(z.read(posixpath.join(posixpath.dirname(name),f))).hexdigest()[:12]==h,(name,f)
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
    # Both maps must match the fourteen Cinema shells exactly, without a
    # generic tower in either the coarse or detailed Kowloon packet.
    assert data['cols'] * data['rows'] * 5 == len(base64.b64decode(data['grid'], validate=True))
    shells = data['rentals']
    assert len(shells) == len({row['csuid'] for row in shells}) == 14
    assert sum(len(row['ring']) for row in shells) == 508
    assert sum(len(row['faces']) for row in shells) == 480
    for name in ('Harbour-Dispatch-Split-Shift.html', 'Mountain-Rescue-Map.html'):
        text = z.read(name).decode()
        assert text.count('const rentalBlocks=') == 1
        for layer in ('models', 'draw', 'replace', 'places'):
            snippet = Path(__file__).parent / 'sync' / 'landmark_inputs' / (layer + '.inc')
            assert text.count(snippet.read_text('utf8')) == 1, (name, layer)
        assert text.count("requestedPlace==='ma-on-shan-promenade'?'promenade':requestedPlace") == 1
        assert 'collegeHall' in text and 'CUHKGateAndField.draw(' in text
        rows, _ = json.JSONDecoder().raw_decode(text.split('const rentalBlocks=', 1)[1])
        assert shells == [{key: row[key] for key in ('csuid','old','height','ring','faces')} for row in rows]
    _, _, coarse, key = next(t for t in data['tiles'] if t[:2] == [-3500, 11500])
    raw = base64.b64decode(z.read(f'districts/{key}.js').split(b'"')[1], validate=True)
    # Immutable remainder after removing just the five exact residential
    # records. This also pins the shared podium and every unrelated block.
    assert hashlib.sha256(raw).hexdigest() == 'a6604852193fd902d27e2ad02c0f14ae94ede08438577dc28aa479269c04b363'
    assert len(coarse) % 5 == 0
    _, _, east, east_key = next(t for t in data['tiles'] if t[:2] == [2500, 18500])
    eastern = base64.b64decode(z.read(f'districts/{east_key}.js').split(b'"')[1], validate=True)
    assert hashlib.sha256(eastern).hexdigest() == "5015e19a7059a0605b54799ff72afcd66e27b4450e10c0b8a1128523ae6e4701"
    assert len(east) % 5 == 0
    _, _, north, north_key = next(t for t in data['tiles'] if t[:2] == [-3500, -500])
    tai_po = base64.b64decode(z.read(f'districts/{north_key}.js').split(b'"')[1], validate=True)
    assert hashlib.sha256(tai_po).hexdigest() == "af30c927f146053ead742c2bcba0ef615cca6f4422cf32a6743b4099a3ba5e45"
    assert len(north) % 5 == 0
    for row in shells:
        pts = row['old']
        x, y = (round(sum(a)/len(a)) for a in zip(*pts))
        for packet in (coarse,east,north):
            assert not any(packet[i:i+2] == [x,y] for i in range(0,len(packet),5))
        assert all(0 <= i < len(row['ring']) for face in row['faces'] for i in face)
    print(len(src.namelist()),'retained,',len(modified),'changed,',tags,'cache tags verified,',len(data['tiles']),'tiles,',len(z.namelist()),'members')
