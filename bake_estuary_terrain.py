"""Bake the Pearl River estuary extension on the Hong Kong chart's metre grid.

Inputs use the existing Mapzen Terrarium, ESA WorldCover and EPSG:2326 pipeline.
Pass the shared Hong Kong source cache; the game reads only the resulting JSON.
"""
import argparse
import base64
import io
import json
from pathlib import Path

import numpy as np
import mapbox_earcut
from shapely.ops import unary_union
from rasterio.features import rasterize
from shapely.geometry import Polygon, box
from affine import Affine

from bake_north import DIST, chart_image, elevations, land_cover
from terrain_spikes import repair_dem_spikes


def clip_airport_shores(field, xs, zs, heights, rgb):
    """Replace shoreline cells by triangles clipped to the mapped seawall."""
    land=unary_union([Polygon(r[0],r[1:]) for r in field['land']])
    frame=box(*field['frame'])
    # Ignore the artificial rectangular crop boundary.
    shore=land.boundary.intersection(frame.buffer(-2))
    minx,minz,maxx,maxz=frame.bounds
    cells={}
    for j in range(np.searchsorted(zs,minz),np.searchsorted(zs,maxz)-1):
        for i in range(np.searchsorted(xs,minx),np.searchsorted(xs,maxx)-1):
            cell=box(xs[i],zs[j],xs[i+1],zs[j+1])
            if not shore.intersects(cell):
                # With a mapped coast, offshore cells belong entirely to the sea.
                # Nearby dry raster samples can otherwise project beyond a seawall.
                if land.disjoint(cell):
                    cells[i,j]=[]
                continue
            fragment=land.intersection(cell)
            parts=[fragment] if fragment.geom_type=='Polygon' else getattr(fragment,'geoms',[])
            emitted=[]
            for part in parts:
                if part.geom_type!='Polygon' or part.area<.1:continue
                rings=[list(r.coords)[:-1] for r in (part.exterior,*part.interiors)]
                points=np.array(sum(rings,[]),dtype='float64')
                ends=np.cumsum([len(r) for r in rings],dtype='uint32')
                indices=mapbox_earcut.triangulate_float64(points,ends)
                corners=[(j,i),(j,i+1),(j+1,i),(j+1,i+1)]
                dry=[(z,x) for z,x in corners if heights[z,x]>=0]
                for idx in indices:
                    x,z=points[idx]
                    a,b=(x-xs[i])/100,(z-zs[j])/100
                    weights=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b]
                    y=sum(w*max(0,heights[r,c]) for w,(r,c) in zip(weights,corners))
                    if dry:
                        r,c=min(dry,key=lambda rc:(zs[rc[0]]-z)**2+(xs[rc[1]]-x)**2)
                        colour=rgb[r,c].tolist()
                    else:
                        colour=[206,200,177]
                    emitted.extend([round(x,1),round(y),round(z,1),*colour])
            cells[i,j]=emitted
    return cells


def bake(cache):
    terrain = json.loads((DIST / 'terrain-data.json').read_bytes())
    old_x, old_z = terrain['x0']/.022, terrain['z0']/.022
    # Align every new grid edge to the original 100-m cells.
    west, north = 310, 160
    east, south = west+terrain['cols']-1, north+terrain['rows']-1
    xs = old_x+(np.arange(east+1)-west)*100
    zs = old_z+(np.arange(south+41)-north)*100
    frame = [xs[0], zs[0], xs[-1], zs[-1]]
    h = elevations(cache, xs, zs)
    cover = land_cover(cache, frame, (2*(len(xs)-1), 2*(len(zs)-1)))
    # The 2021 water mask predates the third Bao'an runway. Within the two
    # airfields, classify land and tidal water using the newer mapped coast.
    airports=json.loads((DIST/'estuary-airfields.json').read_bytes())['airports']
    # The grid's second coordinate increases south, unlike a raster CRS northing.
    transform=Affine((frame[2]-frame[0])/cover.shape[1],0,frame[0],
                     0,(frame[3]-frame[1])/cover.shape[0],frame[1])
    def mask(shapes):
        return rasterize(((shape,1) for shape in shapes),out_shape=cover.shape,
                         transform=transform,fill=0,dtype='uint8').astype(bool)
    for field in airports.values():
        local=mask([box(*field['frame'])])
        land=mask([Polygon(rings[0],rings[1:]) for rings in field['land']])
        cover[local & ~land]=80
        cover[local & land & (cover==80)]=60
    col = np.minimum(np.arange(len(xs))*2, cover.shape[1]-1)
    row = np.minimum(np.arange(len(zs))*2, cover.shape[0]-1)
    classes = cover[np.ix_(row,col)]
    # Land-cover pixels describe their centres; elevation samples sit at grid
    # vertices. Classify those vertices exactly along each airport seawall.
    sample_transform=Affine(100,0,xs[0]-50,0,100,zs[0]-50)
    for field in airports.values():
        shapes=[Polygon(r[0],r[1:]) for r in field['land']]
        def vertices(polys):
            return rasterize(((p,1) for p in polys),out_shape=classes.shape,transform=sample_transform,
                             fill=0,dtype='uint8').astype(bool)
        local=vertices([box(*field['frame'])])
        dry=vertices(shapes)
        classes[local & ~dry]=80
        classes[local & dry & (classes==80)]=60
    h = repair_dem_spikes(h, classes)
    image = chart_image(cover,h,[],frame)
    for field in airports.values():
        # Remove roof imprint from the DEM beneath the drawn airfield. An
        # offshore taxiway bridge still crosses water above the sea plane.
        pavement=mask([Polygon(f['rings'][0],f['rings'][1:]).buffer(20) for f in field['features']])
        h=np.where(
            pavement[np.ix_(row,col)] & (classes!=80),field['elevation'],h)
    rgb = np.asarray(image)[np.ix_(row,col)]
    deci = np.rint(np.where(classes==80,-10,np.maximum(0,h))*10).astype('<i2')
    cells = np.frombuffer(base64.b64decode(terrain['cells']),np.uint8).reshape(terrain['rows'],terrain['cols'],4).astype(int)
    shore = (cells[:,:,2]-128)*2
    edge = np.where(shore<=0,-100,np.rint(10*(cells[:,:,0]+256*cells[:,:,1])*np.clip(shore/32,0,1)))
    deci[north:south+1,west:east+1] = edge
    meisha = json.loads((DIST/'shenzhen-meisha-buildings.json').read_bytes())['ground']
    left, top, right, _ = meisha['frame']
    mx,mz,mr = round((left-xs[0])/100),round((top-zs[0])/100),round((right-xs[0])/100)
    fine = np.frombuffer(base64.b64decode(meisha['decimetres']),'<i2').reshape(meisha['rows'],meisha['cols'])
    deci[mz:north+1,mx:mr+1] = fine[::2,::2]
    clipped={}
    for field in airports.values():
        clipped.update(clip_airport_shores(field,xs,zs,deci,rgb))
    tiles=[]
    def breaks(last,extra):
        return sorted(set(range(0,last,96))|{last}|set(extra))
    xlines=breaks(len(xs)-1,[west,mx,mr]); zlines=breaks(len(zs)-1,[north,south,mz])
    for z,b in zip(zlines,zlines[1:]):
        for x,r in zip(xlines,xlines[1:]):
            if x>=west and z>=north and b<=south:
                continue
            bounds=[xs[x],zs[z],xs[r],zs[b]]
            tile=dict(frame=bounds,cols=r-x+1,rows=b-z+1,step=100,
                      decimetres=base64.b64encode(deci[z:b+1,x:r+1].tobytes()).decode(),
                      rgb=base64.b64encode(rgb[z:b+1,x:r+1].tobytes()).decode())
            if x>=mx and r<=mr and z>=mz and b<=north:
                tile['meisha']=True
            shoreline=[((j-z)*(r-x)+(i-x),verts) for (i,j),verts in clipped.items() if x<=i<r and z<=j<b]
            if shoreline:
                tile['shoreCells']=[cell for cell,_ in shoreline]
                tile['shoreVertices']=[v for _,verts in shoreline for v in verts]
            tiles.append(tile)
    stream=io.BytesIO()
    image.save(stream,'WEBP',quality=86)
    packet=dict(frame=frame,tiles=tiles,image='data:image/webp;base64,'+base64.b64encode(stream.getvalue()).decode(),
                source='ESA WorldCover 2021 v200 (CC BY 4.0), Mapzen Terrain Tiles (SRTM and contributors); airport coastline Â© OpenStreetMap contributors')
    (DIST/'estuary-terrain.json').write_bytes(json.dumps(packet,separators=(',',':')).encode())
    print(len(tiles),'terrain tiles',frame)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    bake(parser.parse_args().cache)
