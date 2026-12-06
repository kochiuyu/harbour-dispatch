"""Bake the top ten skyline ranks onto their existing LandsD tower footprints.

Run with Shapely 2.1+ from the repo root. No network or original GIS cache is
needed. Heights are architectural metres above grade. Intermediate setbacks,
steel thicknesses and night colours are illustrative.
"""
import base64
import json
import math
import struct
from pathlib import Path

from shapely import constrained_delaunay_triangles
from shapely.affinity import scale, translate
from shapely.geometry import LineString, Point, Polygon

DIST = Path(__file__).resolve().parent / "dist"
# Exact registrations in the shipped survey packets. Nina's shorter companion
# is included to put the bridge and two very different roofs on the correct pair.
SITES = [
    ("icc", "cbd", -4560, 14598, 468.4, 484),
    ("ifc", "cbd", -4661, 16595, 400, 412),
    ("plaza", "cbd", -3192, 17181, 376.8, 373.9),
    ("center", "cbd", -5127, 16676, 291.7, 346),
    ("nina", "tsuen-wan", -9424, 7365, 248.6, 320.4),
    ("companion", "tsuen-wan", -9365, 7388, 168.9, 170.4),
    ("east", "cbd", 918, 16516, 291.1, 298.1),
    ("dock", "cbd", -2964, 15535, 241.3, 272.5),
    ("ck", "cbd", -4533, 17237, 281.5, 282.8),
    ("north", "cbd", -4475, 14349, 258.7, 269.9),
    ("south", "cbd", -4514, 14428, 258.2, 269.9),
]


def find_footprints():
    found = {}
    for district in {s[1] for s in SITES}:
        packet = json.loads((DIST / (district + "-buildings.json")).read_text())
        for tile in packet["tiles"]:
            blob = base64.b64decode(tile.get("skyline", ""))
            pos = 0
            while pos < len(blob):
                height, _, rings, count, indices = struct.unpack_from("<5h", blob, pos)
                start = pos + 10 + 2 * rings
                points = list(struct.iter_unpack("<hh", blob[start:start + count * 4]))
                pos = start + count * 4 + indices * 2
                for key, region, x, z, h, _ in SITES:
                    if region != district or height != round(h * 10):
                        continue
                    cx, cz = [sum(axis) / count for axis in zip(*points)]
                    if math.hypot(cx-x, cz-z) < 1:
                        assert rings == 1 and key not in found, key
                        found[key] = Polygon([(a-x, b-z) for a, b in points])
    assert len(found) == len(SITES), set(s[0] for s in SITES) - found.keys()
    return found


def ring(poly):
    return list(poly.exterior.coords)[:-1]


def smaller(poly, factor):
    return scale(poly, factor, factor, origin=poly.centroid)


class Mesh:
    def __init__(self):
        self.points = {}
        self.faces = []
        self.chart = []
        self.panel = None

    def face(self, points, material):
        ids = []
        for x, h, z in points:
            point = (round(x*10), round(h*10), round(z*10))
            ids.append(self.points.setdefault(point, len(self.points)))
        if len(set(ids)) >= 3:
            self.faces.append([material, *ids])

    def cap(self, poly, h, material="roof"):
        for tri in constrained_delaunay_triangles(poly).geoms:
            self.face([(x, h, z) for x, z in ring(tri)], material)

    def shell(self, bottom, top, lo, hi, material):
        a, b = ring(bottom), ring(top)
        assert len(a) == len(b)
        for i, p in enumerate(a):
            j = (i+1) % len(a)
            self.face([(p[0], lo, p[1]), (a[j][0], lo, a[j][1]),
                       (b[j][0], hi, b[j][1]), (b[i][0], hi, b[i][1])], material)

    def storey(self, poly, lo, hi, material):
        self.shell(poly, poly, lo, hi, material)

    def outline(self, poly):
        self.chart.append([[round(x, 1), round(z, 1)] for x, z in poly.exterior.coords])

    def member(self, a, b, radius, material="steel"):
        # Two perpendicular strips stay visible when the camera orbits a thin rib.
        dx, dy, dz = [v-u for u, v in zip(a, b)]
        flat, length = math.hypot(dx, dz), math.sqrt(dx*dx+dy*dy+dz*dz)
        side = (dz/flat, 0, -dx/flat) if flat else (1, 0, 0)
        up = (-dy*side[2]/length, (dx*side[2]-dz*side[0])/length, dy*side[0]/length)
        for axis in [side, up]:
            strip=[tuple(n+s*radius*t for n, t in zip(p, axis))
                   for p, s in [(a,-1), (b,-1), (b,1), (a,1)]]
            self.face([(x,min(max(y,min(a[1],b[1])),max(a[1],b[1])),z) for x,y,z in strip],material)


def linear_frame(poly):
    """Oriented local axes, half-width and half-depth of the survey rectangle."""
    box = ring(poly.minimum_rotated_rectangle)
    edges = [(math.dist(a,b),a,b) for a,b in zip(box,box[1:]+box[:1])]
    width,a,b = max(edges)
    c,s = (b[0]-a[0])/width,(b[1]-a[1])/width
    x,z = poly.minimum_rotated_rectangle.centroid.coords[0]
    def point(u,v):
        return x+c*u-s*v,z+s*u+c*v
    return point,width/2,min(e[0] for e in edges)/2


def tier(mesh, base, top, lo, hi, material):
    mesh.storey(base,lo,hi,material)
    mesh.cap(base.difference(top),hi)
    mesh.outline(top)


def spire(mesh, centre, lo, shoulder, hi, clock=False):
    x,z = centre
    def mast(r):
        return Polygon([(x+r*math.cos(i*math.pi/4),z+r*math.sin(i*math.pi/4)) for i in range(8)])
    mesh.shell(mast(2.1),mast(1.15),lo,shoulder,"steel")
    mesh.shell(mast(1.15),mast(.24),shoulder,hi,"steel")
    mesh.cap(mast(.24),hi)
    if clock:
        for i,material in enumerate(["clock-red","clock-green","clock-blue","clock-white"]):
            mesh.storey(mast(2.25-i*.16),lo+i*3.2,lo+i*3.2+2.5,material)


def icc(mesh,p,h):
    # KPF's re-entrant corners taper up from a flared base; four bands divide the shaft.
    shaft = smaller(p,.91)
    mesh.shell(p,shaft,0,51,"icc")
    level = 51
    for band in [99,207,312,416]:
        mesh.storey(shaft,level,band,"icc")
        mesh.storey(shaft,band,band+5,"louvre")
        level = band+5
    crown = smaller(shaft,.93)
    mesh.shell(shaft,crown,level,h,"icc"); mesh.cap(crown,h); mesh.outline(crown)


def ifc(mesh,p,h):
    q=p; lo=0
    for level,factor in [(138,.97),(239,.93),(308,.87),(351,.79),(384,.69)]:
        n=smaller(p,factor)
        tier(mesh,q,n,lo,level,"ifc")
        q,lo=n,level
    core=smaller(q,.77)
    mesh.shell(q,core,lo,397,"ifc"); mesh.cap(core,397)
    # Leave sky between the crown blades. Their heights rise towards each face's middle.
    cx,cz=q.centroid.coords[0]
    for a,b in zip(ring(q),ring(q)[1:]+ring(q)[:1]):
        n=max(1,round(math.dist(a,b)/3.2))
        for j in range(n):
            t=(j+.5)/n; x,z=(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]))
            top=h-4*abs(2*t-1)
            mesh.member((x,lo,z),(cx+(x-cx)*.77,top,cz+(z-cz)*.77),.77,"silver")
    # The central ridge carries the full architectural height.
    a,b=max(zip(ring(q),ring(q)[1:]+ring(q)[:1]),key=lambda e:math.dist(*e))
    x,z=(a[0]+b[0])/2,(a[1]+b[1])/2
    mesh.member((x,lo,z),(cx+(x-cx)*.77,h,cz+(z-cz)*.77),.72,"silver")


def plaza(mesh,p,h):
    # The packet includes the mast height. Only the lower 300 m carry office windows.
    mesh.storey(p,0,299,"plaza")
    top=smaller(p,.16)
    mesh.shell(p,top,299,330,"roof"); mesh.cap(top,330)
    cx,cz=top.centroid.coords[0]
    # One leg at each truncated corner of the triangular plan.
    corners=[min(ring(p),key=lambda a:a[1]),min(ring(p),key=lambda a:a[0]-a[1]),max(ring(p),key=lambda a:a[0])]
    for x,z in corners: mesh.member((x,299,z),(cx,335,cz),.84,"silver")
    spire(mesh,(cx,cz),330,350,h,True); mesh.outline(top)
    mesh.panel=(ring(p),299)


def center(mesh,p,h):
    # Recess each corner of the survey square into the projecting triangular bays.
    corners=ring(p); cx,cz=p.centroid.coords[0]; shape=[]
    for i,a in enumerate(corners):
        b=corners[(i+1)%len(corners)]
        for t,inset in [(0,.72),(.20,1),(.50,.91),(.80,1)]:
            x,z=a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])
            shape.append((cx+(x-cx)*inset,cz+(z-cz)*inset))
    body=Polygon(shape); podium=smaller(body,.6)
    mesh.shell(podium,body,0,25,"steel")
    mesh.storey(body,25,283,"center")
    top=smaller(body,.68)
    mesh.shell(body,top,283,310,"center"); mesh.cap(top,310)
    mesh.shell(top,smaller(top,.18),310,318,"steel")
    spire(mesh,(cx,cz),318,331,h); mesh.outline(body); mesh.outline(top)
    mesh.panel=(shape,283)


def nina(mesh,p,h,companion=False):
    # End elevations have a curved roof and projecting silver vertical ribs.
    eave=h-(9 if companion else 28)
    if companion:
        mesh.storey(p,0,eave,"nina")
    else:
        # Behind the exposed crown ribs the upper glazing stops short.
        mesh.storey(p,0,eave-13,"nina")
        core=smaller(p,.80)
        mesh.cap(p.difference(core),eave-13)
        mesh.storey(core,eave-13,eave,"nina")
    centre=p.centroid.coords[0]
    for a,b in zip(ring(p),ring(p)[1:]+ring(p)[:1]):
        if math.dist(a,b)>10:
            for t in [.10,.90]:
                x,z=a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])
                mesh.member((x,5,z),(x,eave,z),.65,"steel")
    if companion:
        centre=p.representative_point().coords[0]
        radius=Point(centre).distance(p.boundary)*.95
        crown=Point(centre).buffer(radius,quad_segs=6)
        mesh.cap(p.difference(crown),eave)
    else:
        crown=core
    q=crown; last=eave
    for angle in [20,40,60,78,90]:
        fraction=math.radians(angle)
        top=scale(crown,max(.12,math.cos(fraction)),1-.10*math.sin(fraction),origin=centre)
        level=eave+(h-(0 if companion else 6)-eave)*math.sin(fraction)
        mesh.shell(q,top,last,level,"nina" if angle<=60 else "roof")
        q,last=top,level
    mesh.cap(q,last); mesh.outline(q)
    if not companion:
        for fraction in [.08,.5,.92]:
            z=p.bounds[1]+(p.bounds[3]-p.bounds[1])*fraction
            section=p.intersection(LineString([(p.bounds[0]-1,z),(p.bounds[2]+1,z)]))
            left,right=section.bounds[0],section.bounds[2]
            last=None
            for step in range(13):
                t=math.pi*step/12
                point=((left+right)/2+(right-left)*.49*math.cos(t),eave+(h-eave)*math.sin(t),z)
                if last: mesh.member(last,point,.75,"steel")
                last=point


def skybridge(mesh, first, second):
    # Place the enclosed crossing at the two towers' common sky-lobby level.
    # Both endpoint coordinates use the taller tower's local metre frame.
    a,b=first.centroid.coords[0],second.centroid.coords[0]
    length=math.dist(a,b); nx,nz=-(b[1]-a[1])/length,(b[0]-a[0])/length
    deck=Polygon([(p[0]+sign*nx*2.6,p[1]+sign*nz*2.6)
                  for p,sign in [(a,1),(b,1),(b,-1),(a,-1)]])
    mesh.storey(deck,156,160,"nina"); mesh.cap(deck,160); mesh.cap(deck,156)
    mesh.outline(deck)


def one_east(mesh,p,h):
    rounded=p.buffer(-4,quad_segs=3).buffer(4,quad_segs=3).simplify(.35)
    mesh.storey(rounded,0,260,"east")
    points=ring(rounded); zs=[z for x,z in points]
    mid=(max(zs)+min(zs))/2; half=(max(zs)-min(zs))/2
    rises=[h-17*(abs(z-mid)/half)**3 for x,z in points]
    # The north and south corner seams open into the roof; high glass shoulders flank them.
    peak=min(range(len(points)),key=lambda i:abs(points[i][1]-mid)); rises[peak]=h
    cx,cz=p.centroid.coords[0]
    for i,(x,z) in enumerate(points):
        j=(i+1)%len(points); a,b=points[j]
        roof=[(x,rises[i],z),(a,rises[j],b)]
        mesh.face([(x,260,z),(a,260,b),roof[1],roof[0]],"east")
        mesh.face([roof[0],roof[1],(cx,h-19,cz)],"roof")
        if abs(z-mid)>.93*half:
            mesh.member((x,260,z),(x,rises[i],z),.55,"silver")
    mesh.outline(smaller(p,.83))


def dock(mesh,p,h):
    # Harbour-facing terraces step north, leaving an asymmetrical upper hotel block.
    x0,z0,x1,z1=p.bounds
    def cut(east,south):
        return p.intersection(Polygon([(x0-1,z0-1),(east,z0-1),(east,south),(x0-1,south)]))
    mid=cut(x1-3,z1-12); top=cut(x1-15,z1-27)
    tier(mesh,p,mid,0,204,"dock"); tier(mesh,mid,top,204,244,"dock")
    mesh.storey(top,244,h,"dock"); mesh.cap(top,h)
    for poly,lo,hi in [(p,35,204),(mid,204,244),(top,244,h)]:
        for a,b in zip(ring(poly),ring(poly)[1:]+ring(poly)[:1]):
            count=int(math.dist(a,b)/6)
            for i in range(count):
                t=(i+.5)/count; x,z=a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])
                mesh.member((x,lo,z),(x,hi,z),.44,"stone")


def cheung_kong(mesh,p,h):
    q=smaller(p,.97); mesh.shell(p,q,0,12,"steel")
    lo=12
    for level in [91,184,274]:
        mesh.storey(q,lo,level,"ck"); mesh.storey(q,level,level+3.4,"louvre"); lo=level+3.4
    mesh.storey(q,lo,h,"ck"); mesh.cap(q,h); mesh.outline(q)


def cullinan(mesh,p,h):
    # Both crowns have a tall residential slab and a lower shoulder. Keep the
    # two different indented floor plates rather than duplicating one tower.
    u,half,depth=linear_frame(p)
    mask=Polygon([u(-half-2,-depth-2),u(half+2,-depth-2),u(half+2,depth*.15),u(-half-2,depth*.15)])
    top=p.intersection(mask)
    tier(mesh,p,top,0,211,"cullinan")
    mesh.storey(top,211,h-4,"cullinan"); mesh.storey(top,h-4,h,"steel"); mesh.cap(top,h)


def bake():
    footprints=find_footprints(); models={}
    artists={"icc":icc,"ifc":ifc,"plaza":plaza,"center":center,"nina":nina,
             "companion":lambda m,p,h:nina(m,p,h,True),"east":one_east,"dock":dock,
             "ck":cheung_kong,"north":cullinan,"south":cullinan}
    for key,district,x,z,wall,height in SITES:
        mesh=Mesh(); artists[key](mesh,footprints[key],height)
        if key=="nina":
            companion=next(s for s in SITES if s[0]=="companion")
            skybridge(mesh,footprints[key],translate(footprints["companion"],companion[2]-x,companion[3]-z))
        models[key]={"district":district,"centre":[x,z],"survey":wall,"height":height,
                     "points":list(mesh.points),"faces":mesh.faces,"chart":mesh.chart}
        if mesh.panel: models[key]["panel"]=mesh.panel
    target=DIST/"ranked-tower-data.js"
    target.write_bytes(("/* Generated by bake_ranked_skyline.py. Offsets in decimetres. */\n"
        +"const HarbourRankedTowerData="+json.dumps(models,separators=(",",":"))+";\n"
        +"if(typeof module!=='undefined')module.exports=HarbourRankedTowerData;\n").encode())


if __name__=="__main__":
    bake()
