"""Compile exterior triangles and footprints from LandsD, with no texture data.

Inputs: six individual .gltf/.bin pairs from sheet 7-SW-16A, and the same
seven Building records in EPSG:2326 and WGS84 (see docs/sam-tung-uk.md).
Requires numpy. The two coordinate samples and identifiers prevent fitting to
a different set of models or quietly repositioning the surrounding city.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct

import numpy as np

from bake_outdoors import EAST, NORTH, grid

IDS = (215965, 216595, 216802, 216826, 217179, 217507)
TIE = (830430, 825861)
GROUND_PD = 11.9

def rows(directory, crs):
    return {f['properties']['OBJECTID']: f for f in
            json.loads((directory / f'selected-footprints-{crs}.geojson').read_text())['features']}

def local(points):
    return np.array([(e-EAST, NORTH-n) for e, n in (grid(*p[:2]) for p in points)])

def transform(hk, wgs):
    xz, output = [], []
    assert hk.keys() == wgs.keys() == set(IDS) | {215521}
    for oid in hk:
        h, w = [source[oid] for source in (hk, wgs)]
        assert h['properties'] == w['properties']
        aa, bb = [f['geometry']['coordinates'][0] for f in (h,w)]
        assert len(aa) == len(bb)
        xz.extend([[e-TIE[0], n-TIE[1], 1] for e,n,*_ in aa])
        output.extend(local(bb))
    matrix = np.linalg.lstsq(xz, output, rcond=None)[0]
    assert np.abs(np.asarray(xz) @ matrix-output).max() < .001
    return matrix

def model(file):
    source = json.loads(file.read_bytes())
    assert source['asset']['version'] == '2.0' and len(source['meshes']) == 1
    primitive, = source['meshes'][0]['primitives']
    assert primitive['mode'] == 4
    b = file.with_suffix('.bin').read_bytes()
    def read(index):
        a = source['accessors'][index]
        v = source['bufferViews'][a['bufferView']]
        n = {'VEC3': 3, 'SCALAR': 1}[a['type']]
        st = struct.Struct('<' + n*{5126:'f', 5121:'B', 5123:'H'}[a['componentType']])
        off = v.get('byteOffset',0)+a.get('byteOffset',0)
        assert v.get('byteStride',st.size) == st.size
        return np.array(list(st.iter_unpack(b[off:off+a['count']*st.size])))
    xyz = read(primitive['attributes']['POSITION'])
    triangles = read(primitive['indices']).reshape(-1,3)
    node = source['nodes'][0]
    assert node['name'] == file.stem
    m = node['matrix']
    assert m[:12] == [1,0,0,0,0,0,-1,0,0,1,0,0]
    # Survey uses E/N/height at each model and glTF Y-up at the root.
    en = xyz[:,:2] + [m[12],-m[14]]
    up = xyz[:,2] + m[13]
    assert abs(up.min()-10.187) < .002
    return en, up, triangles, hashlib.sha256(file.read_bytes()).hexdigest(), hashlib.sha256(b).hexdigest()

def in_ring(x,z,ring):
    mask = np.zeros_like(x,dtype=bool)
    for (a,b),(c,d) in zip(ring[:-1],ring[1:]):
        if b != d:
            mask ^= ((b>z)!=(d>z)) & (x<(c-a)*(z-b)/(d-b)+a)
    return mask

def in_triangle(x,z,t):
    d=t[1]-t[0]; e=t[2]-t[0]
    if abs(d[0]*e[1]-d[1]*e[0]) < 1e-5:
        return False
    sign = []
    for (a,b),(c,d) in zip(t,np.roll(t,-1,axis=0)):
        sign.append((c-a)*(z-b)-(d-b)*(x-a))
    sign = np.array(sign)
    return (sign>=0).all(0) | (sign<=0).all(0)

def bake(directory):
    hk,wgs = [rows(directory,c) for c in ('hk1980','wgs84')]
    matrix = transform(hk,wgs)
    outlines = {oid: local(wgs[oid]['geometry']['coordinates'][0]) for oid in IDS}
    x,z = np.meshgrid(np.arange(-8705,-8641,.15), np.arange(6964,7040,.15))
    outline_masks = {oid:in_ring(x,z,ring) for oid,ring in outlines.items()}
    groups = []
    for oid in IDS:
        f=wgs[oid]; p=f['properties']
        assert f['geometry']['type']=='Polygon' and len(f['geometry']['coordinates'])==1
        if oid==216826:
            assert p['BuildingNameEN']=='Sam Tung Uk Museum'
        ident='B'+p['BuildingCSUID'].split('T')[0]+'01062A0'
        en,up,indices,meta_hash,bin_hash=model(directory / (ident+'.gltf'))
        xz=np.c_[en-TIE,np.ones(len(en))] @ matrix
        mask=np.zeros_like(x,dtype=bool)
        for t in indices:
            mask |= in_triangle(x,z,xz[t])
        overlaps={k:(mask&m).sum()/(mask|m).sum() for k,m in outline_masks.items()}
        assert overlaps[oid]>.73 and max(r for k,r in overlaps.items() if k!=oid)<.002
        coords=np.c_[xz[:,0],up-GROUND_PD,xz[:,1]]
        seen,verts,faces={},[],[]
        for t in indices:
            a,b,c=coords[t]
            normal=np.cross(b-a,c-a); area=np.linalg.norm(normal)
            if area<1e-5:continue
            kind=int(normal[1]/area>.13 and min(coords[t,1])>1.1)
            face=[]
            for q in coords[t].round(2).tolist():
                key=tuple(q)
                if key not in seen:
                    seen[key]=len(verts)
                    verts.append(q)
                face.append(seen[key])
            if len(set(face))==3:faces.append([*face,kind])
        assert any(row[3]==1 for row in faces) and any(row[3]==0 for row in faces)
        groups.append({'oid':oid,'model':ident,'metaSha256':meta_hash,'binSha256':bin_hash,
                       'overlap':round(float(overlaps[oid]),3),
                       'heightPD':[round(float(up.min()),2),round(float(up.max()),2)],
                       'ring':outlines[oid][:-1].round(2).tolist(),'vertices':verts,'faces':faces})
    return {'sheet':'7-SW-16A','revisedHkt':'2026-08-28','foundationReferencePD':GROUND_PD,'groups':groups}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_dir',type=Path)
    result=bake(parser.parse_args().source_dir)
    output=Path(__file__).resolve().parent/'dist'/'sam-tung-uk-data.js'
    output.write_text('/* Exterior geometry © Hong Kong SAR Government, Lands Department, via CSDI.\n   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */\nconst HarbourSamTungUkData='+json.dumps(result,separators=(',',':'))+';\nif(typeof module!==\'undefined\')module.exports=HarbourSamTungUkData;\n',
                      encoding='utf-8')
