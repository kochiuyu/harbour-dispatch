"""Select illustrative frontages from the Lands Department/CSDI packets.

Run from the project root. Anchors in the map's metre grid define approximate
neighbourhoods, not administrative boundaries or evidence of commercial use.
"""
import base64
from collections import defaultdict
import json
from math import hypot
from pathlib import Path
import struct

# First anchor is the featured area. Order matches the Explorer style table.
AREAS = [
    [(-5400,16560),(-4658,17100),(-6400,16400),(-7520,16511)],
    [(-3189,17500),(-2131,17209),(-2330,18001)],
    [(-765,15957),(853,16349),(2700,17000),(3930,18700)],
    [(-5460,20700),(1181,24451),(-6720,20500),(-5200,21400)],
    [(-3708,12886),(-3636,13598),(-3490,14922),(-4000,12270)],
    [(-4606,11528),(-5100,11410)],
    [(-1616,11738),(-2312,14415),(-1800,13000)],
    [(-1060,11100)],
    [(2136,13603),(444,12768),(2440,14200)],
    [(-9460,7360),(-12700,7190),(-16500,7200)],
    [(-8360,7520),(-10212,8764),(-8100,8800)],
    [(-23447,4715),(-24562,7010),(-23660,3400),(-22000,6700)],
    [(-18386,-1030),(-20817,-2356),(-14710,-617),(-20600,700)],
    [(-7801,-7333),(-6310,-6310),(-5600,-5610)],
    [(-3435,-1573),(-3950,-920),(2200,-3010)],
    [(-1444,5941),(-2700,6800),(2795,1150),(-650,4900)],
    [(7038,5861),(5683,13997),(5240,12440),(6100,7000)],
    [(-18034,25061),(-9164,23485),(-27215,16375),(-21100,18700),(-19300,15000)]
]


def footprints():
    terrain = json.loads(Path('dist/terrain-data.json').read_text())
    packets = [terrain[k] for k in ('shaTin','northernBuildings','taiPo','taiMeiTuk','maOnShan','pakShekKok')]
    for path in sorted(Path('dist').glob('*-buildings.json')):
        if not path.name.startswith('shenzhen'):
            packets.append(json.loads(path.read_text())['tiles'])
    for tiles in packets:
        for tile in tiles:
            for layer in ('skyline','detail'):
                data = base64.b64decode(tile[layer])
                nums = iter(struct.unpack('<%dh' % (len(data)//2), data))
                for h in nums:
                    _, n, m, r = [next(nums) for _ in range(4)]
                    sizes = [next(nums) for _ in range(n)]
                    pts = [(next(nums),next(nums)) for _ in range(m)]
                    for _ in range(r):
                        next(nums)
                    yield h//10, pts[:sizes[0]]


def contains(p, x, z):
    inside = False
    for i,(a,b) in enumerate(p):
        c,d = p[i-1]
        if (b>z)!=(d>z) and x < a+(z-b)*(c-a)/(d-b):
            inside = not inside
    return inside


def select():
    grid = defaultdict(list)
    candidates = []
    protected = defaultdict(list)
    for path in sorted(Path('dist').glob('*-buildings.json')):
        for kind,rings in json.loads(path.read_text()).get('spaces',{}).get('areas',[]):
            if not rings:
                continue
            ring = rings[0]
            xs,zs = zip(*ring)
            margin = 35 if kind=='running-track' else 6
            for i in range((min(xs)-margin)//32,(max(xs)+margin)//32+1):
                for j in range((min(zs)-margin)//32,(max(zs)+margin)//32+1):
                    protected[i,j].append((kind,ring))
    for h,p in footprints():
        xs,zs = zip(*p)
        for i in range(min(xs)//32,max(xs)//32+1):
            for j in range(min(zs)//32,max(zs)//32+1):
                grid[i,j].append(p)
        if not 10 <= h <= 85:
            continue
        area = sum(p[k-1][0]*z-p[k-1][1]*x for k,(x,z) in enumerate(p))
        if not 120 <= abs(area) <= 6000:
            continue
        if area>0:
            p = p[::-1]
        for k,(a,b) in enumerate(p):
            x,z = p[k-1]
            w = hypot(a-x,b-z)
            if not 8 <= w <= 48:
                continue
            u,v = (a+x)/2,(b+z)/2
            if -840<u<-670 and abs(v-15957+.224*(u+790))<47:
                continue
            dist,i = min((hypot(u-c,v-d),i) for i,anchors in enumerate(AREAS) for c,d in anchors)
            if dist > (480 if i==7 else 1050):
                continue
            candidates.append((abs(w-26)+.018*dist+.1*h,i,x,z,a,b,h))

    def blocked(x,z):
        return any(contains(p,x,z) for p in grid[int(x//32),int(z//32)])

    out = [[] for _ in AREAS]
    occupied = set()
    for _,i,x,z,a,b,h in sorted(candidates):
        u,v = (a+x)/2,(b+z)/2
        tile = int(u//32), int(v//32)
        if any(kind=='running-track' or contains(ring,u,v) for kind,ring in protected[tile]):
            continue
        # Avoid isolated structures away from the town fabric.
        if sum(len(grid[i,j]) for i in range(tile[0]-1,tile[0]+2)
               for j in range(tile[1]-1,tile[1]+2)) < 14:
            continue
        if any((int((u+dx)//55),int((v+dz)//55)) in occupied
               for dx in (-18,0,18) for dz in (-18,0,18)):
            continue
        w = hypot(a-x,b-z)
        c,s = (a-x)/w,(b-z)/w
        if any(blocked(u+c*t-s*d,v+s*t+c*d)
               for d in (2,5,9,13) for t in (0,-.39*w,.39*w)):
            continue
        occupied.add((int(u//55),int(v//55)))
        out[i].append([x,z,a,b,h])
    for rows,anchors in zip(out,AREAS):
        cx,cz = anchors[0]
        rows.sort(key=lambda e: hypot(e[0]-cx,e[1]-cz)+10*abs(30-hypot(e[2]-e[0],e[3]-e[1])))
        print(anchors[0],len(rows),rows[:1])
    return out


if __name__=='__main__':
    groups = select()
    assert all(groups)
    path = Path('dist/explorer-market.js')
    src = path.read_text()
    start,end = '// BEGIN FRONTAGES','// END FRONTAGES'
    packed = ',\n    '.join(json.dumps(g,separators=(',',':')) for g in groups)
    path.write_text(src.split(start)[0]+start+'\n  const frontages=[\n    '+packed+'\n  ];\n  '+end+src.split(end)[1])
