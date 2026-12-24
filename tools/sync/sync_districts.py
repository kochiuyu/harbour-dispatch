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
    # Keep the selected station groups separate from ordinary districts in the same cell.
    outlines={}
    blocks=data.pop('blocks')
    groups={}
    # Consume the pinned additions from the end, in reverse export order.
    end=len(blocks)
    sha_tin_station='station-areas/station-9-11.json'
    if sha_tin_station in data.get('sourceHashes',{}):
        for label,digest in (
            ('hinPui','e815b7821c5de94fadd858b52c4bc0ff9bc6b37ed09b95c6db391b0e5b9424eb'),
            ('hinTak','84e4923c3865a326f6c86959419c3f59373b85ecd193ea3d61bb4dd25f154bb4'),
        ):
            if end<1 or sha256(base64.b64decode(blocks[end-1],validate=True)).hexdigest()!=digest:
                raise ValueError(f'Unexpected Hin Keng record for {label}')
            end-=1
            groups[end]=label
        if (data['sourceHashes'][sha_tin_station]!='2577690e436695c10bd06254570189ee52de7da23af83c570c4c875e4057ca24'
                or end<2 or sha256(base64.b64decode(blocks[end-1],validate=True)).hexdigest()!='341b01790efca9901bfe5f8ccfdd936af2d3cc988ef09982502c6404b8fa883b'):
            raise ValueError('Unexpected Hin Yiu record')
        end-=1
        groups[end]='hinYiu'
        if sha256(base64.b64decode(blocks[end-1],validate=True)).hexdigest()!='0dc726f7e22beb00ebabd88913d2505b12cacea6ebb670934ab207b9c340e0cd':
            raise ValueError('Unexpected Yu Wai record')
        end-=1
        groups[end]='yuWai'
    tung_yuk='station-areas/station-10-13.json'
    if tung_yuk in data.get('sourceHashes',{}):
        if (data['sourceHashes'][tung_yuk]!='27ae18d2f281897b3a533a42da0e9cba91bb1f02cf70399c406ecbe4668735bc'
                or end<1 or sha256(base64.b64decode(blocks[end-1],validate=True)).hexdigest()!='0271fdcd2d005f589ddfbf111a6e55ab783a433584536397a2b3adf2a66b5d64'):
            raise ValueError('Unexpected Tung Yuk Court record')
        end-=1
        groups[end]='tungNing'
    tsui_wan='station-areas/station-10-14.json'
    if tsui_wan in data.get('sourceHashes',{}):
        pair=b''.join(base64.b64decode(p,validate=True) for p in blocks[end-2:end])
        if (data['sourceHashes'][tsui_wan]!='9e91016c32e8099598fcc6d3ffcc8e8ce39fe29a56fd7bb394296fe7357b30f3'
                or sha256(pair).hexdigest()!='392d5c51e165afd3a61f4d0d147e5a2c4e9047b3655c3e50d52fe2b5ee0b1398'):
            raise ValueError('Unexpected Tsui Wan records')
        end-=2
        groups.update(dict.fromkeys(range(end,end+2),'tsuiWan'))
    richland='station-areas/station-10-12.json'
    if richland in data.get('sourceHashes',{}):
        second=b''.join(base64.b64decode(b,validate=True) for b in blocks[end-6:end])
        if sha256(second).hexdigest()!='002c9a409324a202638ad8d16ed456e5b06d421ab9b78918daf7cab8939bc687':
            raise ValueError('Unexpected Richland Gardens second group')
        groups.update(dict.fromkeys(range(end-6,end),'richland2'))
        end-=6
        psps=b''.join(base64.b64decode(b,validate=True) for b in blocks[end-5:end])
        if (data['sourceHashes'][richland]!='df7301774ed5c9ef9dedeed39d6df6bed22cdc7c883be4cfdd4e7c9c351e58fb'
                or sha256(psps).hexdigest()!='1ec7ce25d47e3a55d646f8334088352fdbe84807e5182146e2934e194f670cf9'):
            raise ValueError('Unexpected Richland Gardens records')
        groups.update(dict.fromkeys(range(end-5,end),'richland'))
        end-=5
    hos='station-areas/station-4-10.json'
    if hos in data.get('sourceHashes',{}):
        if data['sourceHashes'][hos]!='290e0002398b05a5c5570be5e84da775bac792f86411e3848727bf9751191f55':
            raise ValueError('Unexpected Siu Hong Court packet')
        for count,label,digest in (
            (1,'M','851b344f611a4004e53bad5c012d19854e996f5b011a54ae44624dad5f701664'),
            (3,'OPQ','92156829a237a424b0334feb98c534286ec36c715a28f118ffcfb5a46ea27eaa'),
            (3,'RST','dcf935dc73243d6b2158c7cf3387e63eccd055e82b094a7595e6467d8ba88bd6'),
        ):
            indices=range(end-count,end)
            if end<count or sha256(b''.join(base64.b64decode(blocks[i],validate=True) for i in indices)).hexdigest()!=digest:
                raise ValueError('Unexpected Siu Hong Court records')
            groups.update(dict.fromkeys(indices,label))
            end-=count
    kwai='station-areas/station-8-11.json'
    if kwai in data.get('sourceHashes',{}):
        if data['sourceHashes'][kwai]!='d3dab96021b95c1c865ad71181ec3c2e3a8b1cdb6cb95da87e4a1a8cdf791a0b':
            raise ValueError('Unexpected Kwai Chung packet')
        for count,label,digest in (
            (1,'kwaiChi','f8af1e12e561907c4ac8055a77b87cf2c0089996d1620bdfd0fb1148a0dbb965'),
            (2,'south','a33375e2f140289202d36a0c280df894545d6bfcd4d876d544955dfb1c3ad1f4'),
            (5,'phase5','8cfaca5595ae57aefd7360116c4966ad19325a355982ac02ffcf58a3b4c832de'),
        ):
            indices=range(end-count,end)
            if end<count or sha256(b''.join(base64.b64decode(blocks[i],validate=True) for i in indices)).hexdigest()!=digest:
                raise ValueError(f'Unexpected station-8-11 records for {label}')
            groups.update(dict.fromkeys(indices,label))
            end-=count
    station='station-areas/station-8-12.json'
    if station in data.get('sourceHashes',{}):
        if data['sourceHashes'][station]!='b6882812e742b8f4e797d828788dc54f114fd303fcb46b1e4cd5efd8bd2874a2':
            raise ValueError('Unexpected Hoi Lai packet')
        for start,stop,label,digest in (
            (-5,-3,'west','a6efd294cd9e3764c424e02d549aa3f05d37ab8005ccf6ee6e25e6a92868b20a'),
            (-3,0,'east','3cd509ff798364b4646f7310da7a18221bd8227d6ed61c7ce5559d9d4105b757'),
        ):
            indices=range(end+start,end+stop)
            if sha256(b''.join(base64.b64decode(blocks[i],validate=True) for i in indices)).hexdigest()!=digest:
                raise ValueError('Unexpected Hoi Lai records')
            groups.update(dict.fromkeys(indices,label))
    for number,block in enumerate(blocks):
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
            cell=(x//1000,z//1000,groups.get(number,''))
            if cell[2]:
                if r!=1:
                    raise ValueError('Expected a single station ring')
                if cell[2]=='M':
                    # The rectangular proxy for Siu Ho crosses a neighboring outline.
                    data['siuHoRoof']=[list(zip(xs,zs)),struct.unpack_from(f'<{k}h',b,j+4*n)]
                elif cell[2] not in ('RST','OPQ'):
                    outlines.setdefault(cell,[]).append([list(zip(xs,zs)),struct.unpack_from(f'<{k}h',b,j+4*n)])
            a,c=tiles.setdefault(cell,([],bytearray()))
            a.extend([x,z,max(3,round((max(xs)-min(xs))*.82)),max(3,round((max(zs)-min(zs))*.82)),max(2,round(h/10))])
            c.extend(b[i:end])
            i=end
    data.update(blocks=[],tiles=[],sourceHash=sha256(raw).hexdigest())
    outputs={}
    for cell,(a,c) in sorted(tiles.items()):
        x,z,_=cell
        key=int(sha256(c).hexdigest()[:13],16)
        if cell in outlines:
            field={'hinPui':'hinKengRoofs','hinTak':'hinKengRoofs','kwaiChi':'kwaiChiRoofs','tungNing':'tungNingRoofs','yuWai':'yuWaiRoofs','hinYiu':'hinYiuRoofs','tsuiWan':'tsuiWanRoofs','phase5':'kwaiChungRoofs','south':'kwaiChungRoofs','richland':'richlandPspsRoofs','richland2':'richlandPspsRoofs'}.get(cell[2],'hoiLaiRoofs')
            data.setdefault(field,{})[str(key)]=outlines[cell]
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
