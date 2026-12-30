"""Install the Island Tram ride after the adaptive renderer and Finder upgrades."""
import hashlib
import json
import re
import zipfile
from pathlib import Path

assets = Path(__file__).parent


def source(name):
    return (assets / name).read_text(encoding='utf8')


def edit(text, old, new, count=1):
    if text.count(old) != count:
        raise ValueError(f'Unexpected Island Tram anchor {old[:60]}')
    return text.replace(old, new)


def rails(text):
    # Insert Mount Parker Road in the three westbound services on this way.
    pair = '["tram-3005247195",2193.11],["tram-3005247189",2872.49]'
    text = edit(text, pair, pair.replace('],', '],["tram-99109",2373.31],'), 3)
    key = '"tram-3005247195":'
    text = edit(text, key, '"tram-99109":["Mount Parker Road","柏架山道","柏架山道",[789,16650],"18W"],'+key)
    return edit(text, '[-5534,16423],""', '[-5534,16423],"WMT"')


def guide(text, embedded=False):
    ui = source('board.js')
    if embedded:
        ui = ui.replace("&&document.documentElement.dataset.page==='explorer'", '')
        start = 'const HarbourTransitGuide='
        text = edit(text, start, source('island-curves.js')+'\n'+start)
    anchor = "      select('route',"
    return edit(text, anchor, ui+anchor)


def renderer(text):
    grid = '  function gridPoint('
    text = edit(text, grid, source('grade.js')+'  gradeTramCorridor();\n'+grid)
    anchor = '  function railway()'
    text = edit(text, anchor, source('ride.js')+anchor)
    peak = 'const passenger=peakTram?.passenger(watch,W,H);'
    if peak in text:
        text = edit(text, peak, peak.replace('=peakTram', '=islandCamera()||peakTram'))
    else:
        anchor = 'if(next!==ridge.grid){setRidge(next);view=camera()}'
        text = edit(text, anchor, anchor+'\n    const passenger=islandCamera();if(passenger)view=passenger;')
        text = edit(text, 'const near=map.onboard', 'const near=view.lowCamera||map.onboard')
    text = edit(text, 'if(!map.onboard)routes', 'if(!ride&&!map.onboard)routes')
    text = edit(text, 'roadTraffic();railway();', 'if(ride)islandStreet();roadTraffic();railway();')
    text = edit(text, 'if(!HarbourRail.operating(train))continue;', 'if(!HarbourRail.operating(train)||ride?.train===train)continue;')
    animate = 'const animateScenery=!bayKey&&moving();'
    if animate in text:
        text = edit(text, animate, 'const animateScenery=ride?!ride.paused:!bayKey&&moving();')
    else:
        text = edit(text, 'if((dirty||moving())&&ts-lastDraw', 'const animateScenery=ride?!ride.paused:moving();\n    if((dirty||animateScenery)&&ts-lastDraw')
        text = edit(text, 'if(moving()||dirty||Math.abs(delta)', 'if(animateScenery||dirty||Math.abs(delta)')
    text = edit(text, 'tram:28,tung', 'tram:5,tung')
    return edit(text, 'railWidth[mode],.10+bias', "railWidth[mode],mode==='tram'?.102:.10+bias")


def controls(text):
    return text.replace('</head>', '<style>'+source('controls.css')+'</style></head>', 1)


def embedded(data):
    return renderer(guide(controls(rails(data.decode())), True)).encode()


def publish(d, bundle, maps):
    def version(name):
        return name+'?v='+hashlib.sha256((d/name).read_bytes()).hexdigest()[:12]

    curves = 'island-curves.js'
    (d/curves).write_bytes(source(curves).encode())
    scripts = {'rail-paths.js': rails, 'transit-guide.js': guide, 'explorer-orbit.js': renderer}
    for name, update in scripts.items():
        path = d/name
        path.write_bytes(update(path.read_text(encoding='utf8')).encode())
    path = d/'explore.html'
    html = controls(path.read_text(encoding='utf8'))
    for name in scripts:
        url = version(name)
        if name == 'transit-guide.js':
            url = version(curves)+'"></script><script src="'+url
        html, count = re.subn(re.escape(name)+r'[?]v=[a-f0-9]+', url, html)
        if count != 1:
            raise ValueError(name)
    path.write_bytes(html.encode())
    path = d/maps[0]
    path.write_bytes(embedded(path.read_bytes()))
    archive = d/'Harbour-Dispatch-Classroom.zip'
    with zipfile.ZipFile(bundle) as old, zipfile.ZipFile(archive, 'w') as new:
        if not set(maps).issubset(old.namelist()):
            raise ValueError('Missing classroom edition')
        manifest = json.loads(old.read('sync.json'))
        files = manifest['files']
        if len(old.namelist()) != len(files) + 1 or set(old.namelist()) != set(files) | {'sync.json'}:
            raise ValueError('Unexpected classroom file list')
        for info in old.infolist():
            name = info.filename
            if name == 'sync.json':
                continue
            data = old.read(info)
            if name in maps:
                data = embedded(data)
                files[name] = hashlib.sha256(data).hexdigest()
            new.writestr(info, data)
        new.writestr(old.getinfo('sync.json'), json.dumps(manifest, sort_keys=True, indent=1))
    with zipfile.ZipFile(archive) as check:
        if check.testzip() is not None:
            raise ValueError('Invalid Island Tram archive')
        for name, expected in json.loads(check.read('sync.json'))['files'].items():
            if hashlib.sha256(check.read(name)).hexdigest() != expected:
                raise ValueError('Classroom checksum mismatch: ' + name)
