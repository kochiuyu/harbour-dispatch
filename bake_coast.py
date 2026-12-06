"""Fit the Hong Kong chart and terrain to the same OpenStreetMap shoreline.

Run after the terrain and chart bakes, using the project's Geofabrik Hong Kong PBF.
The source charts and inland elevation samples are inputs and remain reproducible.
"""
import argparse
import base64
import json
import struct
from pathlib import Path

import mapbox_earcut
import numpy as np
import osmium
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, unary_union

from bake_outdoors import DIST, metres
from bake_island_spaces import write_archive

SCALE = .022
BAND = 260  # metres; outside this band retain the existing inland water and terrain.
QUANT = 200  # half-metre positions within a 100 m terrain cell


def parts(shape, kind):
    if shape.is_empty:
        return
    if shape.geom_type == kind:
        yield shape
    elif hasattr(shape, 'geoms'):
        for g in shape.geoms:
            yield from parts(g, kind)


def source(pbf, frame):
    lines, features = [], []
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.KeyFilter('natural'))
    for way in reader:
        if way.tags.get('natural') != 'coastline':
            continue
        coords = [(n.lon, n.lat) for n in way.nodes]
        line = LineString([metres(c) for c in coords])
        if line.length:
            lines.append(line)
            features.append(dict(type='Feature', properties=dict(osm_way=way.id),
                                 geometry=dict(type='LineString', coordinates=coords)))
    real, land = land_from_lines(lines, frame[1])
    return real, land, features


def land_from_lines(lines, north):
    merged = linemerge(lines, directed=True)
    # The long open chain is the mainland coast. Its two ends are at the border.
    # Close it to the north for containment only. Never draw or refine that closure.
    mainland = max((l for l in merged.geoms if not l.is_closed), key=lambda l: l.length)
    if mainland.length < 350000:
        raise ValueError('Incomplete Hong Kong mainland coastline')
    shores = [mainland] + [l for l in merged.geoms if l.is_ring]
    real, land = [], []
    for idx, shore in enumerate(shores):
        line = shore.simplify(1.25, preserve_topology=True)
        pts = list(line.coords)
        if len(pts)<3:
            continue
        real.append(line)
        if idx == 0:
            top = north-2000
            pts.extend([(pts[-1][0], top), (pts[0][0], top)])
        land.extend(parts(make_valid(Polygon(pts)), 'Polygon'))
    return real, unary_union(land)


def polygon_triangles(poly):
    rings = [np.asarray(r.coords[:-1]) for r in (poly.exterior, *poly.interiors)]
    coords = np.concatenate(rings)
    indices = mapbox_earcut.triangulate_float64(coords, np.uint32(np.cumsum([len(r) for r in rings])))
    return coords[indices]


def band_images(frame, land, lines):
    # Separate transparent land and water washes are clipped by the vector coast in SVG.
    # Land pixels borrow the nearest dry chart colour only where the old chart showed sea.
    # Draw the corrections on a padded tile so nearest-colour and distance have no edge seams.
    width = 4096
    left, top, right, bottom = frame
    px = (right-left)/width
    height = round((bottom-top)/px)
    pz = (bottom-top)/height
    transform = Affine(px, 0, left, 0, pz, top)
    landmask = rasterize([(land,1)], (height,width), transform=transform, dtype='uint8')
    border = rasterize(((l,1) for l in lines), (height,width), transform=transform, all_touched=True, dtype='uint8')
    core = Image.open(DIST/'tolo-chart.webp').convert('RGB')
    region = Image.open(DIST/'northern-chart.webp').convert('RGB').resize((width,height),Image.Resampling.BILINEAR)
    land_out = Image.new('RGBA',(width,height))
    water_out = Image.new('RGBA',(width,height))
    pad = 40
    for y in range(0,height,384):
        for x in range(0,width,384):
            w,h = min(384,width-x),min(384,height-y)
            x0,y0,x1,y1 = max(0,x-pad),max(0,y-pad),min(width,x+w+pad),min(height,y+h+pad)
            coast = border[y0:y1,x0:x1]
            if not coast.any():
                continue
            d = ndimage.distance_transform_edt(coast==0,sampling=(pz,px))
            onland = landmask[y0:y1,x0:x1].astype(bool)
            image = np.asarray(region.crop((x0,y0,x1,y1))).astype('float32')
            xs = left+(np.arange(x0,x1)+.5)*px
            zs = top+(np.arange(y0,y1)+.5)*pz
            blend = np.clip(np.minimum((8700-abs(xs))/700, (5800-abs(zs[:,None]))/700),0,1)
            if blend.any():
                ext = ((left+x0*px+8700)/17400*core.width,(top+y0*pz+5800)/11600*core.height,
                       (left+x1*px+8700)/17400*core.width,(top+y1*pz+5800)/11600*core.height)
                local = np.asarray(core.transform((x1-x0,y1-y0),Image.Transform.EXTENT,ext,Image.Resampling.BILINEAR))
                image = image*(1-blend[:,:,None])+local*blend[:,:,None]
            r,g,b = image.transpose(2,0,1)
            blue = (b-r>16)&(g-b<25)&(g-r>15)
            dry = onland & ~blue
            if dry.any():
                nearest = ndimage.distance_transform_edt(~dry,return_distances=False,return_indices=True)
                ground = image[tuple(nearest)]
            else:
                ground = np.full_like(image,[165,172,146])
            fade = np.clip((BAND-d)/100,0,1)
            # Add a soft land underprint wherever blue source pixels would leave a false inlet.
            blue_weight = np.clip((b-r-5)/14,0,1)*np.clip((33-g+b)/12,0,1)
            la = np.uint8(255*blue_weight*fade)
            land_tile = np.dstack((ground.astype('uint8'),la))
            # Match the original sea away from shore. A narrow, quiet shallows tint reveals coves.
            sea = np.array([126.,188.,187.]) - blend[:,:,None]*np.array([12.,15.,16.])
            sea += np.clip((72-d)/72,0,1)[:,:,None]*np.array([10.,7.,4.])
            wa = np.uint8(255*fade)
            water_tile = np.dstack((sea.astype('uint8'),wa))
            crop = (x-x0,y-y0,x-x0+w,y-y0+h)
            for dest,tile in [(land_out,land_tile),(water_out,water_tile)]:
                dest.paste(Image.fromarray(tile).crop(crop),(x,y))
    for name,image in [('coast-land.webp',land_out),('coast-water.webp',water_out)]:
        image.save(DIST/name,lossless=True,method=5)


def encode_rings(land):
    # Int32 for the first point. Subsequent deltas use Int16, with an escape for long runs.
    out = bytearray()
    def append(ring):
        coords=np.rint(ring.coords).astype('int32')
        out.extend(struct.pack('<Iii',len(coords),*coords[0]))
        for dx,dz in np.diff(coords,axis=0):
            if max(abs(int(dx)),abs(int(dz)))>=32767:
                out.extend(struct.pack('<hhii',-32768,-32768,dx,dz))
            else:
                out.extend(struct.pack('<hh',dx,dz))
    for poly in parts(land,'Polygon'):
        for ring in (poly.exterior,*poly.interiors):
            append(ring)
    return base64.b64encode(out).decode()


def mesh(grid, lines, land):
    cols, rows = grid['cols']-1, grid['rows']-1
    step = grid['step']/SCALE
    left,top=grid['x0']/SCALE,grid['z0']/SCALE
    trans=Affine(step,0,left,0,step,top)
    shore=rasterize(((l,1) for l in lines),(rows,cols),transform=trans,all_touched=True,dtype='uint8')
    nearby=ndimage.distance_transform_edt(shore==0)*step<BAND
    kinds=rasterize([(land,1)],(rows,cols),transform=trans,dtype='uint8')
    components=list(parts(land,'Polygon'))
    islands=STRtree(components)
    # Short line chunks keep spatial index queries local even along the mainland.
    edges=[]
    for line in lines:
        pts=list(line.coords)
        edges.extend(LineString(pts[i:i+33]) for i in range(0,len(pts)-1,32))
    edge_tree=STRtree(edges)
    tiles={}
    result=bytearray()
    ncut=0
    for j,i in zip(*np.nonzero(nearby)):
        code=int(j*cols+i)
        if not shore[j,i]:
            # Inland water around the coast can also be a reservoir or pond.
            # Keep original water bodies away from the first row of shoreline cells.
            if kinds[j,i] and (shore[max(0,j-1):j+2,max(0,i-1):i+2].sum()==0):
                continue
            result.extend(struct.pack('<IB',code,int(kinds[j,i])))
            continue
        x,z=left+i*step,top+j*step
        cell=box(x,z,x+step,z+step)
        tile=(i//16,j//16)
        if tile not in tiles:
            a,b=left+tile[0]*16*step,top+tile[1]*16*step
            bounds=box(a-1,b-1,a+16*step+1,b+16*step+1)
            tiles[tile]=unary_union([components[k].intersection(bounds) for k in islands.query(bounds)])
        site=tiles[tile].intersection(cell)
        vertices=[]
        for half in ([(x,z),(x+step,z),(x,z+step)],[(x+step,z),(x+step,z+step),(x,z+step)]):
            for poly in parts(site.intersection(Polygon(half)),'Polygon'):
                if poly.area>.05:
                    vertices.extend(polygon_triangles(poly))
        segments=[]
        for k in edge_tree.query(cell):
            for line in parts(edges[k].intersection(cell),'LineString'):
                pairs=list(line.coords)
                segments.extend(pt for a,b in zip(pairs,pairs[1:]) for pt in (a,b))
        def quant(points):
            return np.rint((np.asarray(points).reshape(-1,2)-[x,z])*QUANT/step).clip(0,QUANT).astype('uint8').tobytes()
        result.extend(struct.pack('<IBHH',code,2,len(vertices)//3,len(segments)//2))
        result.extend(quant(vertices));result.extend(quant(segments))
        ncut+=1
    print(ncut,'shoreline cells,',len(result),'bytes',flush=True)
    return base64.b64encode(result).decode()


def water_crossings(land):
    # Retain mapped road bridges over open water even at overview scale.
    from shapely.prepared import prep
    src=(DIST/'highway-data.js').read_text(encoding='utf8')
    roads=json.JSONDecoder().raw_decode(src[src.index('={')+1:])[0]['segments']
    dry=prep(land)
    spans=[]
    for i,road in enumerate(roads):
        if road['kind']!='bridge' or road['pending']:
            continue
        for j,path in enumerate(road['paths']):
            line=LineString([p[:2] for p in path])
            if line.length>=25 and not dry.covers(line) and line.difference(land).length>20:
                spans.append([i,j])
    return spans


def build(pbf):
    t=json.loads((DIST/'terrain-data.json').read_bytes())
    x,z=t['x0']/SCALE,t['z0']/SCALE
    frame=[x,z,x+t['width']/SCALE,z+t['depth']/SCALE]
    lines,land,features=source(pbf,frame)
    print(len(lines),'mapped shorelines',flush=True)
    land=land.intersection(box(*frame))
    band_images(frame,land,lines)
    data=dict(frame=frame,cols=t['cols']-1,rows=t['rows']-1,step=t['step']/SCALE,
              rings=encode_rings(land),bridges=water_crossings(land))
    t['coastMesh']=mesh(t,lines,land)
    (DIST/'terrain-data.json').write_bytes(json.dumps(t,separators=(',',':'),ensure_ascii=False).encode())
    (DIST/'coast-data.js').write_bytes(('/* Hong Kong shoreline © OpenStreetMap contributors, ODbL 1.0. */\nconst HarbourCoastData='+
        json.dumps(data,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=HarbourCoastData;\n').encode())
    write_archive(dict(type='FeatureCollection',features=features),'hong-kong-coastline.geojson','Mapped coastline ways used for the chart and terrain.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    build(parser.parse_args().pbf)
