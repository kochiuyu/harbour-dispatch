const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const art=require('../dist/kowloon-heritage.js');

const tower='signal-hill-garden', temple='yaumatei-tin-hau-temple', lawn='observatory-meteorological-station';
function mesh(key,source=art){
  const faces=[];
  source.fixtures(key,{},(vertices,colour,lift,anchor)=>faces.push({vertices,colour,lift,anchor}));
  return faces;
}
const vertices=faces=>faces.flatMap(f=>f.vertices);
const heights=faces=>vertices(faces).map(p=>p[1]);
function contains(ring,x,z){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,,b]=ring[i],[c,,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
const overhead=(model,x,z,minH)=>model.some(f=>f.vertices.every(p=>p[1]>minH)&&contains(f.vertices,x,z));

test('the standalone script and CommonJS produce the same finite, triangulable park faces',()=>{
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../dist/kowloon-heritage.js'),'utf8'),context);
  const script=vm.runInContext('HarbourKowloonHeritage',context);
  for(const key of [tower,temple,lawn]){
    const faces=mesh(key);
    assert.ok(faces.length>100);
    assert.equal(JSON.stringify(mesh(key,script)),JSON.stringify(faces));
    let triangles=0;
    for(const {vertices:p,colour,lift,anchor} of faces){
      assert.match(colour,/^#[0-9a-f]{6}$/i);assert.equal(lift,.122);
      assert.ok(anchor.length===2&&anchor.every(Number.isFinite));
      assert.ok(p.length>=3&&p.every(v=>v.length===3&&v.every(Number.isFinite)&&v[1]>=0));
      for(let i=1;i<p.length-1;i++){
        const a=p[i].map((v,k)=>v-p[0][k]),b=p[i+1].map((v,k)=>v-p[0][k]);
        assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>.000001,key+' degenerate face');
        triangles++;
      }
    }
    assert.ok(triangles<3500,key+' fixture budget');
  }
  assert.equal(mesh('another-park').length,0);
});

test('Signal Tower occupies the 36 m² declared site, with a taller fourth storey and green dome',()=>{
  const m=mesh(tower),anchor=art.anchors[tower];
  assert.deepEqual(anchor,[-3069.70,15390.36]);
  assert.ok(m.every(f=>f.anchor===anchor));
  const base=m.flatMap(f=>f.vertices.filter(p=>p[1]===0));
  const ring=Array.from(new Map(base.map(p=>[p.join(','),p])).values());
  assert.equal(ring.length,8);
  const area=Math.abs(ring.reduce((a,p,i)=>{
    const q=ring[(i+1)%ring.length];return a+(p[0]-anchor[0])*(q[2]-anchor[1])-(q[0]-anchor[0])*(p[2]-anchor[1]);
  },0))/2;
  assert.ok(area>34&&area<38);
  assert.equal(Math.max(...heights(m)),18.9);
  assert.ok(m.some(f=>f.vertices.every(p=>p[1]>=12.80)&&f.colour==='#a45846'));
  const dome=m.filter(f=>f.colour==='#6a9f93');
  assert.ok(dome.length>=5&&Math.max(...heights(dome))===18.9);
  assert.ok(m.filter(f=>f.colour==='#36454a'&&f.vertices.length===20).length===4);
});

test('temple roofs leave all four surveyed courtyard openings exposed and cover the small northern court',()=>{
  const m=mesh(temple);
  for(const [x,z] of [[-3483.71,13874.49],[-3487.34,13861.96],[-3483.25,13885.81],[-3481.15,13896.45]]){
    assert.equal(overhead(m,x,z,1.5),false,'open at '+[x,z]);
    assert.ok(m.some(f=>f.colour==='#bcaf98'&&contains(f.vertices,x,z)));
  }
  assert.ok(overhead(m,-3488.97,13852.63,2.5),'Fook Tak Tsz covered court');
  for(const [x,z] of [[-3494,13853.0],[-3492,13862.1],[-3491,13875.0],[-3488,13886.4],[-3486,13897.2]]){
    assert.ok(overhead(m,x,z,4.1),'entrance roof at '+[x,z]);
  }
  assert.ok(m.every(f=>f.anchor===art.anchors[temple]));
  assert.ok(m.some(f=>f.colour==='#c7ad75'&&f.vertices.length===12),'pearl on decorated central ridge');
});

test("the station domes and illustrative radiosonde launch lie within the King's Park station site",()=>{
  const m=mesh(lawn),bounds=require('../dist/kowloon-gardens.js').data[lawn].bounds;
  for(const [x,,z] of vertices(m))assert.ok(x>=bounds[0]&&x<=bounds[2]&&z>=bounds[1]&&z<=bounds[3]);
  const balloon=m.filter(f=>f.colour==='#df8171');
  assert.ok(balloon.length>=24);
  assert.ok(Math.min(...heights(balloon))>7);
  assert.ok(overhead(m,-3328.7,13656.0,3));
  assert.ok(overhead(m,-3314.7,13660.9,2));
});

test('the duplicate filter selects exactly four existing Kowloon survey records, including their hole vertices',()=>{
  const tiles=require('../dist/kowloon-buildings.json').tiles;
  const found=[];
  for(const {skyline,detail} of tiles)for(const payload of [skyline,detail]){
    const data=Buffer.from(payload,'base64');
    let offset=0;
    const read=()=>{const n=data.readInt16LE(offset);offset+=2;return n;};
    while(offset<data.length){
      const h=read()/10;read();
      const rings=read(),points=read(),indices=read();offset+=2*rings;
      let sx=0,sz=0;
      for(let i=0;i<points;i++){sx+=read();sz+=read();}
      offset+=2*indices;
      if(art.replaces(sx/points,sz/points,h))found.push([sx/points,sz/points,h]);
    }
  }
  assert.deepEqual(found.sort((a,b)=>a[1]-b[1]),[
    [-3486,13861.75,7.2],[-3482.875,13874.5,8.2],[-3481.875,13885.5,7.2],[-3479.75,13896.25,7.2]
  ]);
  for(const [x,z,h] of found){
    assert.equal(art.replaces(x+1,z,h),false);
    assert.equal(art.replaces(x,z,h+.1),false);
  }
  for(const p of [art.anchors[tower],art.anchors[lawn]])assert.equal(art.replaces(...p,7.2),false);
});

