const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const towers=require('../dist/central-towers.js');
const packet=require('../dist/cbd-buildings.json');
const dist=path.join(__dirname,'../dist');

// Read the same outer rings that cause cityBlocks to substitute each mesh.
function footprint(style){
  const matches=[];
  for(const tile of packet.tiles){
    for(const layer of ['skyline','detail']){
      const bytes=Buffer.from(tile[layer]||'','base64');
      let pos=0;
      const word=()=>{const n=bytes.readInt16LE(pos);pos+=2;return n};
      while(pos<bytes.length){
        word();
        const id=word(),rings=word(),points=word(),indices=word();
        const lengths=Array.from({length:rings},word);
        const coords=Array.from({length:points},()=>[word(),word()]);
        if(id===style)matches.push(coords.slice(0,lengths[0]));
        pos+=2*indices;
      }
    }
  }
  assert.equal(matches.length,1);
  return matches[0];
}
function inside(x,z,ring){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))yes=!yes;
  }
  return yes;
}
function mesh(key){
  const faces=[];
  towers.draw(key,(p,ink,material)=>faces.push({p,ink,material}));
  return faces;
}
function local(key,[x,h,z]){
  const {centre:[cx,cz],along:[c,s]}=towers.sites[key];
  return [(x-cx)*c+(z-cz)*s,h,(z-cz)*c-(x-cx)*s];
}
const close=(a,b)=>Math.abs(a-b)<.02;
test('both Central meshes and their chart strokes register inside the original survey polygons',()=>{
  for(const [key,style] of [['boc',5],['hsbc',15]]){
    const ring=footprint(style),faces=mesh(key);
    const centre=ring.reduce(([x,z],[a,b])=>[x+a/ring.length,z+b/ring.length],[0,0]);
    assert.ok(Math.hypot(...centre.map((n,i)=>n-towers.sites[key].centre[i]))<10);
    for(const {p} of faces){
      assert.ok(p.length>=3&&p.flat().every(Number.isFinite));
      for(const [x,,z] of p)assert.ok(inside(x,z,ring),key+' vertex '+[x,z]);
      const [a,b,c]=p;
      const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]);
      assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.001);
    }
    for(const [,x,z] of towers.chart(key).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g))assert.ok(inside(+x,+z,ring));
  }
});
test('Bank of China Tower has four inclined triangular roofs, an eastern upper shaft and twin 367.4 m masts',()=>{
  const faces=mesh('boc');
  const roofs=faces.filter(f=>f.material===4);
  assert.equal(roofs.length,4);
  const tops=roofs.map(f=>Math.max(...f.p.map(p=>p[1])));
  assert.deepEqual(tops.slice().sort((a,b)=>a-b),[106,195,252,315]);
  assert.ok(roofs.every(f=>f.p.length===3&&new Set(f.p.map(p=>p[1])).size===3));
  assert.ok(roofs[tops.indexOf(315)].p.map(p=>local('boc',p)[0]).every(u=>u>=-.01));
  const tips=faces.filter(f=>f.p.every(p=>close(p[1],367.4)));
  assert.equal(tips.length,2);
  assert.ok(Math.abs(tips[0].p[0][2]-tips[1].p[0][2])>7);
  assert.ok(faces.some(f=>f.material===57&&Math.max(...f.p.map(p=>p[1]))-Math.min(...f.p.map(p=>p[1]))>45));
  assert.ok(faces.length<450);
});
test('HSBC has three north-to-south roof levels, eight mast clusters, suspended decks and an open public plaza',()=>{
  const faces=mesh('hsbc');
  const roofs=faces.filter(f=>f.ink==='#a7b1b1').map(f=>f.p.map(p=>local('hsbc',p)));
  roofs.sort((a,b)=>a[0][2]-b[0][2]);
  assert.deepEqual(roofs.map(p=>p[0][1]),[144,173.6,116]);
  assert.equal(Math.max(...faces.flatMap(f=>f.p.map(p=>p[1]))),178.8);
  assert.ok(faces.some(f=>f.p.length>4&&f.p.every(p=>p[1]===178.8)));
  assert.ok(faces.filter(f=>[12,13].includes(f.material)).every(f=>f.p.every(p=>p[1]>=12)));
  const bases=faces.filter(f=>f.material===58&&f.p.every(p=>p[1]===0));
  assert.equal(bases.length,32);
  const groups=new Map();
  for(const f of bases){
    const [u,,v]=local('hsbc',f.p[0]);
    const mast=Math.sign(u)+','+([-22,-8,8,22].find(n=>Math.abs(v-n)<2));
    groups.set(mast,(groups.get(mast)||0)+1);
  }
  assert.equal(groups.size,8);
  assert.ok([...groups.values()].every(n=>n===4));
  for(const level of [39,73,104,133,162]){
    assert.ok(faces.some(f=>f.material===58&&f.p.some(p=>Math.abs(p[1]-level)<1)&&f.p.some(p=>Math.abs(p[1]-level-5.5)<1)));
  }
  assert.ok(faces.length<2100);
});
test('hosted desk, Explorer and offline map share the Central landmark module',()=>{
  for(const name of ['index.html','explore.html']){
    const html=fs.readFileSync(path.join(dist,name),'utf8');
    assert.match(html,/<script src="central-towers\.js\?v=[0-9a-f]+"><\/script>/);
    assert.ok(html.indexOf('central-towers.js')<html.indexOf(name==='explore.html'?'explorer-orbit.js':'harbour-orbit.js'));
  }
  const source=fs.readFileSync(path.join(dist,'central-towers.js'),'utf8').replace(/\r\n/g,'\n').trim();
  const baked=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'));
  assert.ok(baked.includes(source));
});
