"""Build the border region. Pass a cache directory. Requires rasterio, pyproj, osmium,
shapely, mapbox-earcut, scipy, numpy and Pillow. Inputs are downloaded once; the game runs offline.
"""
import argparse
import base64
import io
import json
import math
from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile

import numpy as np
import osmium
import rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling
from scipy import ndimage
from shapely import line_merge
from shapely.geometry import LineString, MultiLineString, box

from bake_outdoors import DIST, metres, shatin_paths
import bake_shatin

SCALE = .022
SIZE = 2048
LL = Transformer.from_crs(2326, 4326, always_xy=True)
ORIGIN = Transformer.from_crs(4326, 2326, always_xy=True).transform(114.2045, 22.4352)
PLACES = {"Lo Wu": [114.1137168,22.5289183], "Lok Ma Chau": [114.0838638,22.5132161],
          "Sha Tau Kok": [114.2215839,22.5455302], "Sheung Shui": [114.1287033,22.5014146]}
AREA_LABELS = {"Shenzhen":[114.058,22.543],"Deep Bay":[114.016,22.499]}


def source(cache, name, url):
    path = cache / name
    if not path.exists():
        partial = path.with_suffix(".part")
        with urlopen(url, timeout=90) as response, partial.open("wb") as out:
            copyfileobj(response, out)
        partial.replace(path)
    return path


def elevations(cache, xs, zs):
    x,z = np.meshgrid(xs,zs)
    lon,lat = LL.transform(ORIGIN[0]+x, ORIGIN[1]-z)
    tx = (lon+180)/360*2048
    ty = (1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)*1024
    x0,x1,y0,y1 = (int(v) for v in (tx.min(),tx.max(),ty.min(),ty.max()))
    mosaic = np.empty(((y1-y0+1)*256,(x1-x0+1)*256), dtype=np.float32)
    for i in range(x0,x1+1):
        for j in range(y0,y1+1):
            tile = source(cache, f"dem-11-{i}-{j}.png",
                          f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{i}/{j}.png")
            rgb = np.asarray(Image.open(tile), dtype=np.float32)
            row,col = (j-y0)*256,(i-x0)*256
            mosaic[row:row+256,col:col+256] = rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
    return ndimage.map_coordinates(mosaic, [(ty-y0)*256-.5,(tx-x0)*256-.5], order=1, mode="nearest")


def land_cover(cache, limits):
    west,north,east,south = limits
    transform = from_bounds(ORIGIN[0]+west, ORIGIN[1]-south, ORIGIN[0]+east, ORIGIN[1]-north, SIZE, SIZE)
    cover = np.zeros((SIZE,SIZE), dtype="uint8")
    for lon in (111,114):
        name = f"ESA_WorldCover_10m_2021_v200_N21E{lon}_Map.tif"
        tile = source(cache, name, "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"+name)
        with rasterio.open(tile) as src:
            reproject(rasterio.band(src,1),cover,dst_transform=transform,dst_crs="EPSG:2326",
                      src_nodata=0,dst_nodata=0,init_dest_nodata=False,resampling=Resampling.nearest)
    if not cover.all():
        raise ValueError("Incomplete land-cover coverage")
    return cover


def roads_and_boundary(cache, limits):
    path = source(cache,"hk.osm.pbf","https://download.geofabrik.de/asia/china/hong-kong/hong-kong-261203.osm.pbf")
    members = next({m.ref for m in r.members if m.type=="w" and m.role=="outer"}
                   for r in osmium.FileProcessor(path,osmium.osm.RELATION) if r.id==913110)
    border,roads = [],[]
    west,north,east,south = limits
    frame = box(west,north,east,south)
    for way in osmium.FileProcessor(path).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        boundary = way.id in members and way.tags.get("maritime")!="yes"
        kind = way.tags.get("highway")
        if way.tags.get("railway")=="rail" and not way.tags.get("service"):
            kind = "rail"
        if not boundary and (kind not in ("motorway","trunk","primary","secondary","tertiary","rail")
                             or way.tags.get("tunnel")=="yes"):
            continue
        lonlat = [(n.lon,n.lat) for n in way.nodes if n.location.valid()]
        if len(lonlat)<2:
            continue
        if boundary:
            # The land sector connects the two bays; offshore enclaves are separate rings.
            if min(p[0] for p in lonlat)>114.03 and max(p[1] for p in lonlat)>22.50:
                border.append(lonlat)
        else:
            geom = LineString([metres(p) for p in lonlat]).simplify(9).intersection(frame)
            for line in getattr(geom,"geoms",[geom]):
                if line.geom_type=="LineString" and line.length>20:
                    roads.append((kind,[(round(x),round(z)) for x,z in line.coords]))
    joined = line_merge(MultiLineString(border))
    if joined.geom_type!="LineString":
        raise ValueError("Incomplete land boundary in the regional extract")
    outline = LineString([metres(p) for p in joined.coords]).simplify(7)
    return [[round(x),round(z)] for x,z in outline.coords],roads


def write_chart(cover, dem, roads, limits):
    west,north,east,south = limits
    colours = {10:(135,160,127),20:(158,177,142),30:(179,192,154),40:(191,194,154),
               50:(211,204,185),60:(205,193,163),70:(236,237,228),80:(126,188,187),
               90:(153,183,155),95:(128,163,138),100:(165,177,150)}
    palette = np.zeros((256,3),dtype="uint8")
    for key,rgb in colours.items():
        palette[key] = rgb
    dz,dx = np.gradient(ndimage.gaussian_filter(dem,.8),100)
    shade = np.clip(1+.46*dx+.38*dz,.72,1.16)
    shade = np.asarray(Image.fromarray(shade.astype("float32")).resize((SIZE,SIZE),Image.Resampling.BILINEAR))
    shade = np.where(cover==80,1,shade)
    image = Image.fromarray(np.clip(palette[cover]*shade[:,:,None],0,255).astype("uint8"))
    draw = ImageDraw.Draw(image)
    for kind,line in sorted(roads,key=lambda item:item[0] in ("motorway","trunk","rail")):
        points = [((x-west)*SIZE/(east-west),(z-north)*SIZE/(south-north)) for x,z in line]
        if kind in ("trunk","motorway"):
            draw.line(points,fill="#b5a687",width=3)
            draw.line(points,fill="#edddae",width=1)
        else:
            draw.line(points,fill="#8a9291" if kind=="rail" else "#eae4d3",width=1)
    image.save(DIST/"northern-chart.webp",quality=84,method=6)


def export_sources(border,roads):
    def feature(kind,points):
        lon,lat = LL.transform([ORIGIN[0]+p[0] for p in points],[ORIGIN[1]-p[1] for p in points])
        return {"type":"Feature","properties":{"kind":kind},"geometry":{"type":"LineString",
                "coordinates":[[round(x,6),round(y,6)] for x,y in zip(lon,lat)]}}
    packet = {"type":"FeatureCollection","features":[feature("land_boundary",border),
              *(feature(kind,points) for kind,points in roads)]}
    name = "northern-boundary-and-transport.geojson"
    archive = DIST/"harbour-map-data.zip"
    output = io.BytesIO()
    with ZipFile(archive) as old, ZipFile(output,"w",ZIP_DEFLATED) as new:
        for entry in old.infolist():
            if entry.filename!=name:
                content = old.read(entry)
                if entry.filename=="SOURCES.txt" and name.encode() not in content:
                    content += ("\n"+name+": Hong Kong land boundary, main roads and rail alignments. "
                                "© OpenStreetMap contributors, ODbL 1.0. Geofabrik Hong Kong extract, 2026-12-03.\n").encode()
                new.writestr(entry,content)
        from zipfile import ZipInfo
        new.writestr(ZipInfo(name,(2026,12,3,0,0,0)),json.dumps(packet,separators=(",",":")),compress_type=ZIP_DEFLATED)
    archive.write_bytes(output.getvalue())


def northern_buildings(cache,terrain):
    districts = [("sheung-shui-fanling","114.113,22.478,114.159,22.514",18),
                 ("sha-tau-kok","114.210,22.538,114.225,22.549",5)]
    features = []
    for name,bbox,minimum in districts:
        snapshot = cache/(name+".json")
        if not snapshot.exists():
            where = f"Shape_Area >= 150 AND (TopHeight-BaseHeight >= {minimum} OR (BuildingBlockType='Podium' AND Shape_Area >= 900)) AND TopHeight IS NOT NULL AND BaseHeight IS NOT NULL"
            rows = bake_shatin.download(bbox,where)
            snapshot.write_bytes(json.dumps(rows,separators=(",",":")).encode())
        features.extend(json.loads(snapshot.read_bytes()))
    tiles,_ = bake_shatin.bake(features,terrain,min_south=None)
    return tiles


def build(cache):
    cache.mkdir(parents=True,exist_ok=True)
    path = DIST/"terrain-data.json"
    terrain = json.loads(path.read_bytes())
    core = terrain.get("harbourGrid") or {k:terrain[k] for k in ("x0","z0","width","depth","rows","cols")}
    left,top = 148,140
    step = terrain["step"]
    original = np.frombuffer(base64.b64decode(terrain["cells"]),dtype="uint8").reshape(terrain["rows"],terrain["cols"],4)
    if "harbourGrid" in terrain:
        original = original[top:top+core["rows"],left:left+core["cols"]]
    rows,cols = core["rows"]+top,core["cols"]+left+25
    x0,z0 = core["x0"]-left*step,core["z0"]-top*step
    xs,zs = (x0+np.arange(cols)*step)/SCALE,(z0+np.arange(rows)*step)/SCALE
    limits = [xs[0],zs[0],xs[-1],zs[-1]]
    cover = land_cover(cache,limits)
    dem = elevations(cache,xs,zs)
    heights = np.clip(dem.round(),0,65535).astype("<u2")
    # Sample at mesh vertices. Upland reservoirs stay on the terrain at their own elevation.
    high_water = cover==80
    distance = (ndimage.distance_transform_edt(~high_water,sampling=((zs[-1]-zs[0])/SIZE,(xs[-1]-xs[0])/SIZE))
                -ndimage.distance_transform_edt(high_water,sampling=((zs[-1]-zs[0])/SIZE,(xs[-1]-xs[0])/SIZE)))
    iz = np.linspace(0,SIZE-1,rows).round().astype(int)
    ix = np.linspace(0,SIZE-1,cols).round().astype(int)
    metres_to_water = distance[np.ix_(iz,ix)]
    metres_to_water = np.where(dem>5,np.maximum(40,metres_to_water),metres_to_water)
    cells = np.empty((rows,cols,4),dtype="uint8")
    cells[:,:,0],cells[:,:,1] = heights%256,heights//256
    cells[:,:,2] = np.clip(np.rint(metres_to_water/2)+128,0,255)
    cells[:,:,3] = cover[np.ix_(iz,ix)]
    cells[top:top+core["rows"],left:left+core["cols"]] = original
    border,roads = roads_and_boundary(cache,limits)
    write_chart(cover,dem,roads,limits)
    export_sources(border,roads)
    terrain.update(harbourGrid=core,rows=rows,cols=cols,x0=x0,z0=z0,width=(cols-1)*step,depth=(rows-1)*step,
                   cells=base64.b64encode(cells.tobytes()).decode(),
                   northSources="Mapzen terrain tiles (SRTM); ESA WorldCover 2021 v200, CC BY 4.0; OpenStreetMap contributors, ODbL 1.0")
    terrain["northernBuildings"] = northern_buildings(cache,terrain)
    north = {"frame":[round(v,3) for v in limits],"boundary":border,
             "places":[{"name":k,"point":metres(p)} for k,p in PLACES.items()],
             "labels":[{"name":k,"point":metres(p)} for k,p in AREA_LABELS.items()],
             "buildings":shatin_paths(terrain["northernBuildings"])}
    credit = "// Building outlines © HKSAR Government, Lands Department, via the CSDI Portal. Boundary © OpenStreetMap contributors.\n"
    (DIST/"north-data.js").write_bytes((credit+"const HarbourNorth="+json.dumps(north,separators=(",",":"))+";\n").encode())
    path.write_bytes(json.dumps(terrain,separators=(",",":")).encode())
    print(f"{cols} by {rows} terrain vertices, {len(border)} boundary points, {len(roads)} transport lines")


if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache",type=Path)
    build(parser.parse_args().cache)
