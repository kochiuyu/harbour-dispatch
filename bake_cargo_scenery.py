"""Fit illustrative Hong Kong port activity to the map's published quay and coastline data."""
import json
import math
import zipfile

from shapely.affinity import rotate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from bake_coast import land_from_lines, parts
from bake_outdoors import DIST, metres

# Reference points select straight mapped quay faces. Hull length and beam are
# illustrative metres. The original scheduled vessel keeps its own berth clear.
CARGO_BERTHS = {
    'kwai-tsing': [((-9332, 10307), 248, 32), ((-9118, 10982), 223, 32),
                   ((-8944, 9654), 208, 31), ((-8204, 11219), 182, 27),
                   ((-8080, 12216), 265, 38)],
    'river-trade': [((-27644, 7885), 83, 15), ((-27359, 7979), 74, 13),
                    ((-26944, 8154), 67, 13)],
}


def ships_alongside(port, specs, quays, land, dry, buildings, active):
    ships, cranes = [], []
    for anchor, length, beam in specs:
        edge = min(quays, key=lambda e: e.distance(Point(anchor)))
        (x0,z0),(x1,z1) = edge.coords
        dx,dz = (x1-x0)/edge.length,(z1-z0)/edge.length
        x,z = edge.interpolate(.5, normalized=True).coords[0]
        for side in (-1,1):
            nx,nz = -dz*side,dx*side
            cx,cz = x+nx*(beam/2+6),z+nz*(beam/2+6)
            hull = LineString([(cx-dx*length/2,cz-dz*length/2),(cx+dx*length/2,cz+dz*length/2)]).buffer(beam/2,cap_style=2)
            if hull.disjoint(land) and hull.distance(active)>40:
                break
        else:
            raise ValueError(f'{port}: no safe side of quay at {anchor}')
        angle = math.degrees(math.atan2(dz,dx))
        ships.append([round(cx,1),round(cz,1),round(angle,2),length,beam])
        for offset in (-.25,.25) if length>100 else (0,):
            px,pz = x+offset*length*dx-19*nx,z+offset*length*dz-19*nz
            if dry.covers(Point(px,pz).buffer(6)) and (buildings.is_empty or buildings.distance(Point(px,pz))>8):
                cranes.append([round(px),round(pz),round(angle+(180 if side==1 else 0),2)])
    return ships, cranes


def container_rows(apron, axis):
    stack_land = rotate(apron,-axis,origin=(0,0))
    x0,z0,x1,z1 = stack_land.bounds
    c,s = math.cos(math.radians(axis)),math.sin(math.radians(axis))
    stacks = []
    # Groups of loaded container rows, with lanes between bays. A block is
    # two 40-foot containers long and three containers wide.
    for row,z in enumerate(range(math.floor(z0),math.ceil(z1),74)):
        for col,x in enumerate(range(math.floor(x0),math.ceil(x1),128)):
            for lane in range(3):
                for bay in range(3):
                    u,v = x+bay*27,z+lane*10
                    seed = row*13+col*7+bay*3+lane*17
                    if seed%11==0 or not stack_land.covers(box(u-13,v-4.5,u+13,v+4.5)):
                        continue
                    stacks.append([round(u*c-v*s),round(u*s+v*c),seed%5,2+(seed//5)%3])
    return stacks


def cargo_scenery(data):
    with zipfile.ZipFile(DIST / 'harbour-map-data.zip') as archive:
        coast = json.loads(archive.read('hong-kong-coastline.geojson'))
    lines = [LineString([metres(p) for p in f['geometry']['coordinates']]) for f in coast['features']]
    frame = json.loads((DIST / 'terrain-data.json').read_bytes())
    _, land = land_from_lines(lines, frame['z0'] / .022)
    road_js = (DIST / 'highway-data.js').read_text(encoding='utf8')
    road_data = json.JSONDecoder().raw_decode(road_js[road_js.index('={')+1:])[0]
    roads = []
    for road in road_data['segments']:
        if road.get('pending'):
            continue
        lanes = road['lanes'] or (1 if road['ramp'] else 2)
        width = (3.1 if road['street'] else 3.45)*lanes+(1.5 if road['ramp'] else 2.5)
        roads.extend((LineString([p[:2] for p in path]),width) for path in road['paths'] if len(path)>1)
    result = {}
    for port, specs in CARGO_BERTHS.items():
        facilities = data['facilities'][port]
        def polygons(kind):
            return [Polygon(f[2], f[3] if len(f) > 3 else []) for f in facilities if f[0] == kind and f[1]]
        dry = unary_union(polygons('yard')).intersection(land)
        quays = [LineString([a,b]) for kind, _, path, *_ in facilities if kind == 'quay'
                 for a,b in zip(path, path[1:]) if a != b]
        buildings = unary_union(polygons('building'))
        active = unary_union([LineString(path) for path in data['calls'][port]])
        ships, cranes = ships_alongside(port, specs, quays, land, dry, buildings, active)
        axis = 72.5 if port == 'kwai-tsing' else 23
        streets = [line.buffer(width/2+3) for line,width in roads if dry.envelope.intersects(line)]
        obstacles = unary_union([buildings.buffer(7),unary_union(quays).buffer(13),*streets])
        apron = dry.buffer(-12).difference(obstacles)
        stacks = container_rows(apron, axis)
        ground = []
        for polygon in parts(dry,'Polygon'):
            if polygon.area < 2:
                continue
            rings = [[[round(x,1),round(z,1)] for x,z in ring.coords]
                     for ring in (polygon.exterior,*polygon.interiors)]
            ground.append(['yard',True,rings[0],rings[1:]])
        result[port] = dict(ground=ground,axis=axis,stacks=stacks,cranes=cranes,ships=ships)
    return result


if __name__ == '__main__':
    path = DIST / 'marine-data.js'
    header, body = path.read_text(encoding='utf8').split('const HarbourMarineData=',1)
    data, end = json.JSONDecoder().raw_decode(body)
    data['cargoScenery'] = cargo_scenery(data)
    path.write_bytes((header+'const HarbourMarineData='+json.dumps(data, ensure_ascii=False,separators=(',',':'))+body[end:]).encode())
    for port,v in data['cargoScenery'].items():
        print(port, len(v['ships']), 'ships,',len(v['stacks']),'stack groups,',len(v['cranes']),'cranes')
