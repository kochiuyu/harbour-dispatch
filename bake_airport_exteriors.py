"""Bake public commercial exteriors from the Lands Department Building GeoPackage."""
import argparse
import json
import sqlite3
from pathlib import Path

import mapbox_earcut
import numpy as np
from pyproj import Transformer
from shapely import from_wkb
from shapely.geometry import Polygon

from bake_outdoors import DIST, metres

# Each datum is the street level for the group of surveyed building blocks.
BLOCKS = {
    'hactl-superterminal-1': (6.8, [161719]),
    'hactl-express-centre': (5.9, [168971, 244747]),
    'air-mail-centre': (6.8, [161267]),
    'gate-gourmet-hong-kong': (4.1, [162581]),
    'wind-tower-outline': (4.1, [102877]),
    'south-horizons-towers': (19.7, [253778,253776,253777,253779,253775,253357,253999,254003]),
    'citygate-outlets': (6.4, [213412, 176850, 171795, 261123, 262489, 283322, 266650]),
}


def bake(source):
    transform = Transformer.from_crs(2326, 4326, always_xy=True)
    result = {}
    with sqlite3.connect(source.resolve().as_uri() + '?mode=ro', uri=True) as db:
        for site, (datum, ids) in BLOCKS.items():
            result[site] = []
            for oid in ids:
                row = db.execute('SELECT geom, BaseHeight, TopHeight FROM Building WHERE OBJECTID=?', (oid,)).fetchone()
                raw, base, top = row
                offset = 8 + (0, 32, 48, 48, 64)[(raw[3] >> 1) & 7]
                shape = from_wkb(raw[offset:]).simplify(.55, preserve_topology=True)
                for part in getattr(shape, 'geoms', [shape]):
                    if not isinstance(part, Polygon):
                        continue
                    rings = []
                    for ring in [part.exterior, *part.interiors]:
                        points = [metres(transform.transform(x, y)) for x, y, *_ in list(ring.coords)[:-1]]
                        points = [p for i, p in enumerate(points) if p != points[i-1]]
                        if len(points) >= 3:
                            rings.append(points)
                    flat = sum(rings, [])
                    ends = np.cumsum([len(r) for r in rings], dtype=np.uint32)
                    triangles = mapbox_earcut.triangulate_float64(np.array(flat, dtype=float), ends).tolist()
                    result[site].append(dict(oid=oid, base=max(0, round(base-datum, 1)), top=round(top-datum, 1),
                                             rings=rings, triangles=triangles))
    return result


def overlapping_blocks(groups):
    """Identify already-baked city blocks using overlap of footprints, including holes."""
    import base64
    import struct

    shapes = [Polygon(f['rings'][0], f['rings'][1:]).buffer(0)
              for features in groups.values() for f in features]
    boxes = [g.bounds for g in shapes]
    matches = set()
    def scan(encoded):
        raw = base64.b64decode(encoded)
        pos = 0
        while pos < len(raw):
            h, _, nr, np_, ni = struct.unpack_from('<5H', raw, pos)
            lengths = struct.unpack_from(f'<{nr}H', raw, pos+10)
            start = pos + 10 + nr*2
            pts = list(struct.iter_unpack('<hh', raw[start:start+np_*4]))
            pos = start + np_*4 + ni*2
            if len(pts)<3: continue
            x = sum(p[0] for p in pts)/np_
            z = sum(p[1] for p in pts)/np_
            for original, (l,t,r,b) in zip(shapes,boxes):
                if not (l-2<x<r+2 and t-2<z<b+2): continue
                rings=[]; n=0
                for ln in lengths:
                    rings.append(pts[n:n+ln]); n+=ln
                if len(rings[0])<3:continue
                poly=Polygon(rings[0], [ring for ring in rings[1:] if len(ring)>=3]).buffer(0)
                inter=poly.intersection(original).area
                if inter>.87*max(original.area,poly.area):
                    matches.add((round(x,2),round(z,2),h))
                    break
    for file in [*DIST.glob('*-buildings.json'), *(DIST/'station-areas').glob('*.json')]:
        for tile in json.loads(file.read_text()).get('tiles', []):
            l,t,r,b=tile['bounds'][:4]
            if not any(l<R and r>L and t<B and b>T for L,T,R,B in boxes): continue
            for layer in ('skyline','detail'):
                if tile.get(layer): scan(tile[layer])
    scan(json.loads((DIST/'terrain-data.json').read_text())['buildings'])
    return sorted(matches)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    blocks = bake(parser.parse_args().source)
    blocks['replacedBlocks'] = overlapping_blocks(blocks)
    text = 'const HarbourAirportExteriorData=' + json.dumps(blocks, separators=(',', ':')) + ';\n'
    (DIST / 'airport-exterior-data.js').write_text(text + "if(typeof module!=='undefined')module.exports=HarbourAirportExteriorData;\n", encoding='utf8')
