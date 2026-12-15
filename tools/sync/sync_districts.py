"""Turn the shared city export into the adaptive renderer's offline district files."""
from pathlib import Path
from hashlib import sha256
import argparse,base64,json,struct

def convert(source, dest, check=False):
    raw=source.read_bytes()
    data=json.loads(raw.decode('utf-8-sig').split('=',1)[1].strip().rstrip(';'))
    if data.get('tiles') or not data.get('blocks'):
        raise ValueError('Expected fresh master building packets')
    tiles={}
    for block in data.pop('blocks'):
        b=base64.b64decode(block,validate=True)
        i=0
        while i<len(b):
            h,style,r,n,k=struct.unpack_from('<5h',b,i)
            j=i+10+2*r
            end=j+4*n+2*k
            if n<3 or r<1 or k<0 or k%3 or end>len(b):
                raise ValueError('Invalid master footprint')
            xs,zs=zip(*struct.iter_unpack('<hh',b[j:j+4*n]))
            x,z=round(sum(xs)/n),round(sum(zs)/n)
            a,c=tiles.setdefault((x//1000,z//1000),([],bytearray()))
            a.extend([x,z,max(3,round((max(xs)-min(xs))*.82)),max(3,round((max(zs)-min(zs))*.82)),max(2,round(h/10))])
            c.extend(b[i:end])
            i=end
    data.update(blocks=[],tiles=[],sourceHash=sha256(raw).hexdigest())
    outputs={}
    for (x,z),(a,c) in sorted(tiles.items()):
        key=int(sha256(c).hexdigest()[:13],16)
        path=dest/'districts'/f'{key}.js'
        if path in outputs:
            raise ValueError('Duplicate district hash')
        outputs[path]=f'window.CityDetail[{key}]="{base64.b64encode(c).decode()}";'.encode()
        data['tiles'].append([x*1000+500,z*1000+500,a,key])
    index=dest/'harbour-three-data.js'
    outputs[index]=('window.HarbourThreeData='+json.dumps(data,separators=(',',':'))+';').encode()
    changed=[p for p,b in outputs.items() if not p.exists() or p.read_bytes()!=b]
    if check and changed:
        raise ValueError(f'Stale map: {changed[0]}')
    for p in changed:
        p.parent.mkdir(exist_ok=True,parents=True)
        temp=p.with_suffix('.js.new')
        temp.write_bytes(outputs[p])
        temp.replace(p)
    print(len(tiles),'districts,',len(changed),'changed')
    return list(outputs)

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source',type=Path)
    ap.add_argument('dest',type=Path)
    ap.add_argument('--check',action='store_true')
    args=ap.parse_args()
    convert(args.source,args.dest,args.check)
