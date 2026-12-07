"""Bake the two Wan Chai promenades from the December 2026 extract and registered landscape outlines."""
from shapely.geometry import LineString, Point, Polygon, mapping
from shapely.ops import unary_union

from bake_cw_promenade import unproject
from bake_island_spaces import write_archive
from bake_outdoors import metres
from bake_urban_parks import parts

# Landscape edges read from the Lands Department orthophoto in the shared metre grid.
# The two mapped sections of the walk follow the waterfront through to Expo Drive.
PLAY_LAWNS = [
    [(-3821,16839),(-3812,16839),(-3800,16843),(-3780,16855),(-3771,16860),
     (-3788,16870),(-3807,16880),(-3813,16873),(-3817,16857)],
    [(-3806,16884),(-3786,16871),(-3768,16862),(-3749,16869),(-3732,16875),
     (-3711,16881),(-3688,16884),(-3670,16885),(-3669,16897),(-3687,16902),
     (-3728,16900),(-3755,16899),(-3760,16883),(-3785,16883),(-3785,16888)],
    [(-3663,16888),(-3647,16889),(-3624,16890),(-3603,16893),(-3584,16897),
     (-3560,16904),(-3550,16907),(-3548,16916),(-3580,16912),(-3604,16908),
     (-3632,16908),(-3664,16902)]
]
PLAY_PATH = [(-3807,16882),(-3787,16869),(-3768,16860),(-3751,16869),
             (-3738,16875),(-3732,16881),(-3721,16883),(-3710,16888),(-3703,16884),
             (-3696,16887),(-3692,16891),(-3684,16891),(-3678,16893),(-3668,16894),
             (-3660,16890),(-3650,16890),(-3645,16891),(-3638,16887),(-3623,16889),
             (-3610,16892),(-3598,16894),(-3589,16897),(-3575,16895),(-3565,16897)]
# Illustrative specimen positions inside the planted belt, from the visible crowns.
PLAY_TREES = [(-3816,16849),(-3815,16858),(-3810,16865),(-3806,16869),(-3779,16859),
              (-3774,16864),(-3764,16870),(-3755,16872),(-3747,16879),(-3739,16883),
              (-3727,16888),(-3718,16895),(-3700,16897),(-3689,16898),(-3667,16889),
              (-3645,16899),(-3633,16900),(-3620,16903),(-3607,16904),(-3597,16905),
              (-3581,16907),(-3567,16908)]
PIER_AREAS = {1019384441:"pier-paving", 960155292:"harbourchill-paving",
              893892244:"shore-walk", 893892247:"shore-walk", 960155294:"shore-walk",
              960155296:"shore-walk", 1019384442:"shore-walk", 1019384443:"shore-walk",
              1060476115:"pier-lawn", 893892246:"pier-lawn",1093901918:"pier-lawn",
              1093901919:"pier-grove",1093901920:"pier-grove",
              1060476116:"frame-deck",1060476117:"frame-deck"}
for way in range(1093897815,1093897821):
    PIER_AREAS[way] = "picture-frame"


def bake_promenade(rows, groups):
    west, east = "wan-chai-west", "wan-chai-pierside"
    for key in (west,east):
        groups[key] = dict(areas=[],lines=[],points=[],trees=[])
    ways = {i:(t,c) for i,t,c in rows if len(c)>1}
    archive = []

    def record(site,kind,coords,mode,oid=None):
        props = dict(site=site,kind=kind)
        if oid is not None:
            props.update(osm_id=oid,source="OpenStreetMap")
        else:
            props["source"] = "Interpretation of Lands Department imagery and site photographs"
        shape = {"line":LineString,"area":Polygon,"point":lambda seq:Point(seq[0])}[mode](coords)
        archive.append(dict(type="Feature",properties=props,geometry=mapping(shape)))

    def add(site,kind,coords,mode,oid=None):
        record(site,kind,coords,mode,oid)
        pts = [metres(p) for p in coords]
        g = groups[site]
        if mode=="line":
            g["lines"].append([kind,pts])
        elif mode=="area":
            for poly in parts(Polygon(pts).buffer(0),"Polygon"):
                g["areas"].append([kind,[list(r.coords) for r in [poly.exterior,*poly.interiors]]])
        elif kind=="tree":
            g["trees"].append([*pts[0],"broadleaf"])
        else:
            g["points"].append([kind,pts[0]])

    def traced(site,kind,pts,mode):
        add(site,kind,[unproject(x,z) for x,z in pts],mode)

    for oid in (998741824,998741822,998741823):
        add(west,"shore-walk",ways[oid][1],"area",oid)
    for oid in (734177967,1085404660):
        add(west,"promenade-route",ways[oid][1],"line",oid)
    for ring in PLAY_LAWNS:
        traced(west,"pier-lawn",ring,"area")
    traced(west,"play-path",PLAY_PATH,"line")
    for pt in PLAY_TREES:
        traced(west,"tree",[pt],"point")
    for xy in [(-3816,16841),(-3813,16845),(-3808,16849),(-3804,16844)]:
        traced(west,"petal-canopy",[xy],"point")
    for xy in [(-3800,16850),(-3797,16858),(-3791,16857),(-3803,16862)]:
        traced(west,"play-berm",[xy],"point")

    for oid,kind in PIER_AREAS.items():
        add(east,kind,ways[oid][1],"area",oid)
    add(east,"quay-rail",ways[1019384446][1],"line",1019384446)
    shore=Polygon(ways[1019384441][1]).buffer(0)
    for oid,t,c in rows:
        if len(c)==1 and shore.covers(Point(c[0])) and t.get("amenity")=="bench":
            add(east,"bench",c,"point",oid)
    # Canopy positions are illustrative. Keep trunks off paving, roofs and the quay.
    g=groups[east]
    grove=unary_union([Polygon(r[0]) for k,r in g["areas"] if k=="pier-grove"])
    clear=grove.difference(unary_union([Polygon(r[0]) for k,r in g["areas"]
                                        if k in ("shore-walk","picture-frame","frame-deck")]))
    x0,z0,x1,z1=map(int,clear.bounds)
    for z in range(z0,z1,6):
        for x in range(x0+((z-z0)//6%2)*3,x1,8):
            if clear.covers(Point(x,z).buffer(1.2)):
                traced(east,"tree",[(x,z)],"point")
    write_archive(dict(type="FeatureCollection",features=archive),"wan-chai-promenade.geojson",
                  "Promenade facilities and walking surfaces. Landscape interpretations reference Lands Department imagery.")
