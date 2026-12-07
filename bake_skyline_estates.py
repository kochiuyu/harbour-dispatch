"""Exterior models for the remaining ranked sites, registered in skyline-sites.json."""
import json
import math
from pathlib import Path

from shapely import constrained_delaunay_triangles
from shapely.affinity import translate
from shapely.geometry import LineString, Polygon

from bake_ranked_skyline import Mesh, linear_frame, ring, smaller, sorrento


# Photo-matched facade palette, exterior ribs and rooftop profile for repeat designs.
# All plates, including the two halves of several LOHAS towers, come from the survey.
ESTATES = {
    "arch": ("copperglass", "rosepiers", "terrace"), "malibu": ("slate", "cream", "terrace"),
    "belcher": ("umber", "cream", "step"), "tregunter": ("ivory", "charcoal", "step"),
    "summit": ("slate", "steel", "slope"), "promenade": ("mist", "steel", "blade"),
    "chelsea": ("terra", "cream", "step"), "lohas": ("sage", "sand", "step"),
    "hermitage": ("hermitage", "cream", "step"), "victoria": ("sage", "sand", "step"),
    "shining": ("mist", "steel", "slope"), "indi": ("aqua", "cream", "step"),
    "lp6": ("slate", "charcoal", "terrace"), "capitol": ("sage", "cream", "step"),
    "hemera": ("sage", "steel", "terrace"), "pavilia": ("mist", "cream", "terrace"),
    "bellagio": ("umber", "sand", "terrace"), "primrose": ("ivory", "steel", "blade"),
    "metrotown": ("sage", "ochre", "step"), "islandresort": ("mist", "charcoal", "blade"),
    "dynasty": ("aqua", "ochre", "terrace"), "merton": ("ivory", "steel", "blade"),
    "aigburth": ("mist", "cream", "terrace"), "vision": ("sandglass", "sand", "step"),
    "manhattan": ("sage", "steel", "slope"), "wings": ("slate", "sand", "terrace"),
    "conduit": ("mist", "cream", "blade"), "banyan": ("sage", "sand", "step"),
    "pacifica": ("sage", "cream", "terrace"),
    "cullinanwest": ("slate", "steel", "terrace"), "festivalcity": ("umber", "cream", "step"),
    "clearwater": ("sage", "sand", "blade"), "manhattanheights": ("aqua", "charcoal", "step"),
    "oceanpointe": ("mist", "cream", "step"), "cadogan": ("umber", "cream", "blade"),
    "branksome": ("slate", "cream", "blade"), "silversea": ("aqua", "cream", "blade"),
    "liberte": ("sandglass", "ochre", "step"), "shamwan": ("sage", "cream", "step"),
    "belair": ("mist", "sand", "terrace"), "oakhill": ("mist", "sand", "blade"),
    "alassio": ("slate", "cream", "terrace"), "oceanshores": ("sage", "cream", "step"),
    "harbourgreen": ("sage", "steel", "step"), "metroharbour": ("sandglass", "ochre", "step"),
    "homantin": ("mist", "cream", "blade"),
}
OFFICES = {
    "taikoo": ("blueglass", "steel", "flat"), "cosco": ("blueglass", "sand", "pyramid"),
    "shk": ("bronze", "cream", "flat"), "shangrila": ("blueglass", "steel", "rounded"),
    "metroplaza": ("blueglass", "steel", "frame"), "oneifc": ("ifc", "steel", "fins"),
    "airside": ("blueglass", "steel", "flutes"), "champion": ("blueglass", "steel", "rounded"),
    "arsenal": ("blueglass", "cream", "plant"), "fourseasons": ("mist", "cream", "plant"),
    "uaf": ("mist", "cream", "plant"), "conrad": ("blueglass", "cream", "vault"),
    "queensway": ("silverglass", "steel", "flat"), "wharf": ("bronze", "cream", "plant"),
    "times": ("roseglass", "sand", "rounded"),
    "centrium": ("blueglass", "steel", "rounded"), "exchange": ("roseglass", "steel", "rounded"),
    "oxford": ("silverglass", "steel", "flat"), "galleria": ("silverglass", "cream", "pyramid"),
    "millennium": ("blueglass", "charcoal", "flat"), "entertainment": ("bronze", "sand", "plant"),
    "sinoplaza": ("silverglass", "steel", "pyramid"), "threepacific": ("blueglass", "steel", "rounded"),
    "convention": ("silverglass", "steel", "flat"), "aiatower": ("blueglass", "steel", "rounded"),
    "chinaresources": ("silverglass", "steel", "flutes"), "onekowloon": ("blueglass", "steel", "flat"),
    "midtown": ("silverglass", "steel", "plant"),
}


def parts(shape):
    if shape.geom_type == "Polygon":
        return [shape] if not shape.is_empty else []
    return [p for g in getattr(shape, "geoms", []) for p in parts(g)]


def inset(p, metres):
    q = p.buffer(-metres, join_style="mitre", mitre_limit=2)
    return max(parts(q), key=lambda s:s.area, default=p)


def walls(mesh, p, lo, hi, material):
    for poly in parts(p):
        mesh.storey(poly, lo, hi, material)
        for hole in poly.interiors:
            mesh.storey(Polygon(hole), lo, hi, material)


def ledge(mesh, p, top, level):
    mesh.cap(p.difference(top), level)
    for piece in parts(top):
        mesh.outline(piece)


def facade_ribs(mesh, p, material, lo, hi, spacing, width):
    # Offset onto the visible side of the facade. Skip tiny survey chamfers.
    ccw = p.exterior.is_ccw
    for a,b in zip(ring(p), ring(p)[1:] + ring(p)[:1]):
        length = math.dist(a,b)
        if length < max(6, spacing*.61):
            continue
        count = max(1, round(length/spacing))
        dx,dz = (b[0]-a[0])/length,(b[1]-a[1])/length
        outward = .21 if ccw else -.21
        for i in range(count):
            d = (i+.5)*length/count
            x,z = a[0]+dx*d+dz*outward,a[1]+dz*d-dx*outward
            mesh.face([(x-dx*width,lo,z-dz*width),(x+dx*width,lo,z+dz*width),
                       (x+dx*width,hi,z+dz*width),(x-dx*width,hi,z-dz*width)],material)


def estate(mesh, p, h, family):
    wall,trim,profile = ESTATES[family]
    eave = h - {"slope":13, "blade":13, "step":10, "terrace":8}[profile]
    walls(mesh,p,0,eave,wall)
    facade_ribs(mesh,p,trim,2,eave,13,.75)
    core = inset(p,2.3)
    ledge(mesh,p,core,eave)
    walls(mesh,core,eave,h-5,wall)
    if profile == "slope":
        # A single sloping plane, including the end walls, on the long axis.
        point,w,_ = linear_frame(core)
        x,z = point(0,0); ax,az = point(1,0); dx,dz=ax-x,az-z
        def level(a):
            return h-2.5+2.5*((a[0]-x)*dx+(a[1]-z)*dz)/w
        for t in constrained_delaunay_triangles(core).geoms:
            mesh.face([(a,level((a,b)),b) for a,b in ring(t)],"roof")
        for a,b in zip(ring(core),ring(core)[1:]+ring(core)[:1]):
            mesh.face([(a[0],h-5,a[1]),(b[0],h-5,b[1]),(b[0],level(b),b[1]),
                       (a[0],level(a),a[1])],trim)
    elif profile == "blade":
        mesh.cap(core,h-5)
        point,w,d = linear_frame(core)
        for v in [-.4,.4]:
            blade = LineString([point(-w,v*d),point(w,v*d)]).buffer(.75,cap_style="flat").intersection(core)
            walls(mesh,blade,h-5,h,trim); mesh.cap(blade,h)
    else:
        top = inset(core, 2 if profile=="terrace" else 1.1)
        ledge(mesh,core,top,h-5)
        walls(mesh,top,h-5,h,trim); mesh.cap(top,h)


def office(mesh,p,h,family):
    wall,trim,profile=OFFICES[family]
    crown={"flat":3,"flutes":4,"pyramid":23,"frame":12,"fins":17,"rounded":10,"plant":9,"vault":13}[profile]
    eave=h-crown
    walls(mesh,p,0,eave,wall)
    if family in ("oneifc", "sinoplaza"):
        mesh.panel = [ring(p),eave]
    spacing = 3.9 if profile=="flutes" else 17
    facade_ribs(mesh,p,trim,3,eave,spacing,.30 if profile=="flutes" else .68)
    core=inset(p,1.6)
    ledge(mesh,p,core,eave)
    if profile=="pyramid":
        top=smaller(core,.12)
        roof_finish="gold" if family=="cosco" else "steel"
        mesh.shell(core,top,eave,h,roof_finish);mesh.cap(top,h,roof_finish);mesh.outline(top)
    elif profile in ("fins","frame"):
        inner=inset(core,2.1)
        walls(mesh,inner,eave,h-6,wall);mesh.cap(inner,h-6)
        for a,b in zip(ring(core),ring(core)[1:]+ring(core)[:1]):
            n=max(1,round(math.dist(a,b)/(3.1 if profile=="fins" else 10)))
            for j in range(n):
                t=(j+.5)/n;x,z=a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])
                mesh.member((x,eave,z),(x,h,z),.45,"silver" if profile=="fins" else "steel")
            if profile=="frame":
                mesh.member((a[0],h,a[1]),(b[0],h,b[1]),.55)
    elif profile=="vault":
        # Barrel profile supported between the ends of the mapped hotel plate.
        point,w,d=linear_frame(core)
        level=lambda v:eave+(h-eave)*math.sqrt(max(0,1-(v/d)**2))
        for j in range(12):
            v0,v1=d*(j/6-1),d*((j+1)/6-1)
            strip=Polygon([point(-w-1,v0),point(w+1,v0),point(w+1,v1),point(-w-1,v1)])
            def rise(a):
                x,z=point(0,0);bx,bz=point(0,1);v=(a[0]-x)*(bx-x)+(a[1]-z)*(bz-z)
                return level(v0)+(level(v1)-level(v0))*(v-v0)/(v1-v0)
            for shape in parts(core.intersection(strip)):
                for t in constrained_delaunay_triangles(shape).geoms:
                    mesh.face([(x,rise((x,z)),z) for x,z in ring(t)],trim)
                for a,b in zip(ring(shape),ring(shape)[1:]+ring(shape)[:1]):
                    if core.boundary.distance(LineString([a,b]).interpolate(.5,normalized=True))<.001:
                        mesh.face([(a[0],eave,a[1]),(b[0],eave,b[1]),(b[0],rise(b),b[1]),(a[0],rise(a),a[1])],wall)
    elif profile in ("plant","rounded"):
        upper=inset(core,2.4)
        walls(mesh,core,eave,h-5,wall);ledge(mesh,core,upper,h-5)
        walls(mesh,upper,h-5,h,trim);mesh.cap(upper,h)
    else:
        walls(mesh,core,eave,h,trim);mesh.cap(core,h)


def hopewell(mesh,p,h):
    # Circular shaft, recessed neck, revolving restaurant and rooftop pool.
    def circle(r):
        return p.centroid.buffer(r,quad_segs=9)
    radius=p.centroid.distance(p.boundary)
    shaft=circle(radius*.98)
    walls(mesh,shaft,0,h-22,"ivory")
    facade_ribs(mesh,shaft,"cream",2,h-22,6,.38)
    neck=circle(radius*.83);mesh.cap(shaft.difference(neck),h-22)
    walls(mesh,neck,h-22,h-16,"louvre")
    drum=circle(radius);mesh.cap(drum.difference(neck),h-16)
    walls(mesh,drum,h-16,h-4,"bronze");walls(mesh,drum,h-4,h,"steel")
    pool=circle(radius*.30);mesh.cap(drum.difference(pool),h);mesh.cap(pool,h,"pool")
    mesh.outline(drum);mesh.outline(pool)


def hysan(mesh,p,h):
    # Alternating sky gardens open onto opposite elevations of the office slab.
    point,w,d=linear_frame(p);last=0
    for y,sign in [(h*.43,-1),(h*.70,1)]:
        walls(mesh,p,last,y,"blueglass")
        cut=Polygon([point(u*w,v*d) for u,v in [(-1.2,-1.2),(1.2,-1.2),(1.2,.30),(-1.2,.30)]])
        if sign==1:
            cut=Polygon([point(u*w,v*d) for u,v in [(-1.2,-.30),(1.2,-.30),(1.2,1.2),(-1.2,1.2)]])
        keep=p.intersection(cut)
        terrace=p.difference(keep)
        mesh.cap(terrace,y,"garden");mesh.cap(terrace,y+12)
        walls(mesh,keep,y,y+12,"blueglass")
        last=y+12
    upper=inset(p,2)
    walls(mesh,p,last,h-8,"blueglass");ledge(mesh,p,upper,h-8)
    walls(mesh,upper,h-8,h,"blueglass");mesh.cap(upper,h)


def arch(mesh,p,h,member,group):
    # The survey includes the linked floors. Leave the large opening below the clubhouse.
    if member not in group[:2]:
        estate(mesh,p,h,"arch");return
    other=group[1] if member==group[0] else group[0]
    x,z=member["centre"];tx,tz=other["centre"]
    distance=math.hypot(tx-x,tz-z)
    dx,dz=(tx-x)/distance,(tz-z)/distance
    def line(u,v):
        return dx*u-dz*v,dz*u+dx*v
    limit=distance/2-7
    clip=Polygon([line(u,v) for u,v in [(-120,-120),(limit,-120),(limit,120),(-120,120)]])
    estate(mesh,p.intersection(clip),h,"arch")
    if member!=group[0]:
        return
    # Curve the soffit up towards midspan using adjacent strips.
    cap=h*.96
    for i in range(10):
        t0=i/10;t1=(i+1)/10
        a,b,c,d=line(t0*distance,-5),line(t1*distance,-5),line(t1*distance,5),line(t0*distance,5)
        def soffit(t):
            return h*(.55+.025*math.sin(t*math.pi))
        for v,w,side in [(a,b,-1),(d,c,1)]:
            # The glazed clubhouse projects beyond the bronze upper facade.
            def glazing(t):
                return line(t*distance,side*(5+1.7*math.sin(t*math.pi)))
            g0,g1=glazing(t0),glazing(t1)
            for bottom,top,ink in [(h*.66,h*.69,"rosepiers"),(h*.69,cap,"copperglass")]:
                mesh.face([(v[0],bottom,v[1]),(w[0],bottom,w[1]),(w[0],top,w[1]),(v[0],top,v[1])],ink)
            mesh.face([(g0[0],soffit(t0),g0[1]),(g1[0],soffit(t1),g1[1]),
                       (g1[0],h*.66,g1[1]),(g0[0],h*.66,g0[1])],"blueglass")
            for y0,y1 in [(soffit(t0),soffit(t1)),(h*.66,h*.66)]:
                mesh.face([(v[0],y0,v[1]),(w[0],y1,w[1]),(g1[0],y1,g1[1]),(g0[0],y0,g0[1])],"rosepiers")
        for heights,finish in [([soffit(t0),soffit(t1),soffit(t1),soffit(t0)],"cream"),([cap]*4,"roof")]:
            mesh.face([(v[0],y,v[1]) for v,y in zip((a,b,c,d),heights)],finish)
    mesh.outline(Polygon([line(0,-5),line(distance,-5),line(distance,5),line(0,5)]))


def renderable_faces(mesh):
    # Sub-decimetre corners sometimes collapse during quantization. Keep the
    # original quad when possible to preserve the shader's roof-height flag.
    points=list(mesh.points)
    faces=[]
    for material,*ids in mesh.faces:
        good=[]
        for j in range(1,len(ids)-1):
            a,b,c=(points[i] for i in (ids[0],ids[j],ids[j+1]))
            u=[n-m for n,m in zip(b,a)];v=[n-m for n,m in zip(c,a)]
            if any(u[i]*v[(i+1)%3]!=u[(i+1)%3]*v[i] for i in range(3)):
                good.append([material,ids[0],ids[j],ids[j+1]])
        if len(good)==len(ids)-2:
            faces.append([material,*ids])
        else:
            faces.extend(good)
    return faces


def henderson(mesh,p,h):
    # Curved petals enclose three stacked volumes above an open pedestrian level.
    plate=p.buffer(-3).buffer(3,quad_segs=3).simplify(.4)
    core=inset(plate,6)
    walls(mesh,core,0,11,"louvre")
    pt,w,d=linear_frame(plate)
    for u in (-.53,.53):
        for v in (-.46,.46):
            x,z=pt(u*w,v*d)
            mesh.member((x,0,z),(x,11,z),1.35,"steel")
    mesh.cap(plate,11)
    lower=smaller(plate,.84)
    mesh.shell(lower,plate,11,26,"silverglass")
    # Angular variation shifts the shoulder and the crown down one side, so
    # the glass volumes do not become concentric horizontal drums.
    cx,cz=plate.centroid.coords[0]
    def level(i,r,y,flow):
        x,z=ring(plate)[i]
        phase=math.atan2(z-cz,x-cx)
        return (cx+(x-cx)*r,y+flow*math.sin(phase+.6),cz+(z-cz)*r)
    sections=[(1,26,0),(.97,64,7),(.89,68,7),(1,77,6),(1,115,9),
              (.91,119,9),(.99,130,6),(.98,h-22,0)]
    for a,b in zip(sections,sections[1:]):
        for i in range(len(ring(plate))):
            j=(i+1)%len(ring(plate))
            mesh.face([level(i,*a),level(j,*a),level(j,*b),level(i,*b)],"blueglass")
    crown=smaller(plate,.98)
    for r0,r1,y0,y1 in [(.98,.91,h-22,h-13),(.91,.71,h-13,h-5),(.71,.40,h-5,h)]:
        mesh.shell(smaller(plate,r0),smaller(plate,r1),y0,y1,"silverglass")
    top=smaller(plate,.40);mesh.cap(top,h);mesh.outline(crown);mesh.outline(top)


def lippo(mesh,p,h):
    # Outboard bays embrace alternating sides of the octagonal shaft. The
    # inset waist and the underside of every bay remain visible on an orbit.
    core=smaller(p,.78)
    walls(mesh,core,0,h-4,"blueglass");mesh.cap(core,h-4)
    perimeter=ring(p);inner=ring(core)
    for group,(lo,hi) in enumerate([(.16,.39),(.43,.66),(.70,.92)]):
        for i in range(group%2,len(perimeter),2):
            j=(i+1)%len(perimeter)
            region=Polygon([inner[i],inner[j],perimeter[j],perimeter[i]])
            if region.area<.5:continue
            walls(mesh,region,lo*h,hi*h,"blueglass")
            mesh.cap(region,lo*h,"steel");mesh.cap(region,hi*h,"steel");mesh.outline(region)
    pent=inset(core,2)
    walls(mesh,pent,h-4,h,"blueglass");mesh.cap(pent,h);mesh.outline(pent)


def standard_chartered(mesh,p,h):
    # Keep the south spine and successively recess the harbour-facing ends.
    left,north,right,south=p.bounds;current=p;low=0
    for end,cut in [(.52,.13),(.66,.27),(.78,.41),(.89,.56),(.97,.64)]:
        boundary=north+(south-north)*cut
        clip=Polygon([(left-1,boundary),(right+1,boundary),(right+1,south+1),(left-1,south+1)])
        upper=p.intersection(clip)
        walls(mesh,current,low,h*end,"bronze")
        facade_ribs(mesh,current,"sand",low,h*end,9,.5)
        ledge(mesh,current,upper,h*end);current=upper;low=h*end
    walls(mesh,current,low,h,"sand");mesh.cap(current,h)


def landmark_east(mesh,p,h):
    # Linked sloping glass volumes share the mapped outline at their widest.
    pt,w,_=linear_frame(p);x,z=pt(0,0);ax,az=pt(1,0)
    for sign,low,high in [(-1,0,h*.48),(1,h*.48,h)]:
        a=smaller(p,.88)
        a=translate(a,(ax-x)*sign*w*.065,(az-z)*sign*w*.065)
        bottom,top=(a,p) if low==0 else (p,a)
        mesh.shell(bottom,top,low,high,"blueglass")
        for (bx,bz),(tx,tz) in zip(ring(bottom),ring(top)):
            mesh.member((bx,low,bz),(tx,high,tz),.45,"steel")
        if high==h:
            mesh.cap(top,h);mesh.outline(top)


def sail_roof(mesh,p,h):
    pt,w,_=linear_frame(p);x,z=pt(0,0);ax,az=pt(1,0)
    def height(a,b):
        u=((a-x)*(ax-x)+(b-z)*(az-z))/w
        return h-12*(1-u)/2
    walls(mesh,p,0,h-14,"blueglass")
    for a,b in zip(ring(p),ring(p)[1:]+ring(p)[:1]):
        mesh.face([(a[0],h-14,a[1]),(b[0],h-14,b[1]),(b[0],height(*b),b[1]),(a[0],height(*a),a[1])],"blueglass")
    for tri in constrained_delaunay_triangles(p).geoms:
        mesh.face([(a,height(a,b),b) for a,b in ring(tri)],"roof")
    mesh.outline(inset(p,2))


def jardine(mesh,p,h):
    # Portholes are shaded on the actual walls in both lighting modes.
    walls(mesh,p,0,h-3,"porthole")
    roof=inset(p,1.1);ledge(mesh,p,roof,h-3)
    walls(mesh,roof,h-3,h,"steel");mesh.cap(roof,h)


def banded_office(mesh,p,h):
    for lo,hi,finish in [(0,.36,"blueglass"),(.36,.385,"louvre"),(.385,.72,"blueglass"),
                         (.72,.74,"louvre"),(.74,.985,"blueglass"),(.985,1,"steel")]:
        walls(mesh,p,h*lo,h*hi,finish)
    mesh.cap(p,h)
    mesh.outline(inset(p,1.4))


def westpoint(mesh,p,h):
    _,w,d=linear_frame(p);eave=h-16
    walls(mesh,p,0,eave,"silverglass");facade_ribs(mesh,p,"steel",2,eave,9,.5)
    r=min(w*.7,d*.72,p.centroid.distance(p.boundary)*.75)
    disk=p.centroid.buffer(r,quad_segs=5)
    mesh.cap(p.difference(disk),eave);walls(mesh,disk,eave,h-r,"blueglass")
    prev=disk;y=h-r
    for a in [.35,.7,1.05,1.35,1.54]:
        top=smaller(disk,math.cos(a));new=h-r+r*math.sin(a)
        mesh.shell(prev,top,y,new,"steel");prev=top;y=new
    mesh.cap(prev,h);mesh.outline(disk)


LANDMARKS={"henderson":henderson,"lippo":lippo,"standardchartered":standard_chartered,
           "landmarkeast":landmark_east,"aiacentral":sail_roof,"jardine":jardine,
           "immigration":banded_office,"revenue":banded_office,"manhattanplace":banded_office,"westpoint":westpoint}


def models_from_register():
    root=Path(__file__).resolve().parent
    data=json.loads((root/"skyline-sites.json").read_bytes())
    # Three source rows point to models already represented in the finder.
    data.extend(row for row in json.loads((root/"skyline-remaining.json").read_bytes()) if "members" in row)
    models={}
    for site in data:
        members=site["members"]
        main=max(members,key=lambda member:member["height"])
        for member in members:
            p=Polygon(member["rings"][0],member["rings"][1:])
            mesh=Mesh();mesh.outline(p);h=member["height"];family=site["family"]
            for hole in p.interiors:
                mesh.outline(Polygon(hole))
            if family=="arch":
                arch(mesh,p,h,member,members)
            elif family=="hopewell":
                hopewell(mesh,p,h)
            elif family=="hysan":
                hysan(mesh,p,h)
            elif family=="sorrento":
                sorrento(mesh,p,h)
            elif family in LANDMARKS:
                LANDMARKS[family](mesh,p,h)
            elif family in OFFICES:
                office(mesh,p,h,family)
            else:
                estate(mesh,p,h,family)
            key=member["uid"]
            model={"district":"ranked","centre":member["centre"],"height":h,
                   "registration":[r[1:] for r in member["registration"]],"rings":len(member["rings"]),
                   "points":list(mesh.points),"faces":renderable_faces(mesh),"chart":mesh.chart}
            if member is main:
                bearing={"arch":136,"oneifc":147,"hopewell":138,"airside":145,"hysan":150}.get(family,145)
                model["guide"]=[site["id"],site["names"][0],7.1 if len(members)>1 else 8,bearing]
            if mesh.panel:
                model["panel"]=mesh.panel
            models[key]=model
    return models
