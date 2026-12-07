const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const civic=require('../dist/civic-landmarks.js');
const packet=require('../dist/cbd-buildings.json');
const {phrase}=require('../dist/language.js');
const ctx=vm.createContext({HarbourCivic:civic});
for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',name+'.js'),'utf8'),ctx);
const map=vm.runInContext('HarbourOutdoors',ctx);
const [court,legco]=civic.sites;
function model(site){
  const faces=[];
  civic.draw(site.id,(p,ink,material)=>faces.push({p,ink,material}),map.strips);
  assert.ok(faces.length>100&&faces.every(({p})=>p.length>=3&&p.flat().every(Number.isFinite)));
  return faces;
}
test('each civic exterior replaces exactly one real district building and keeps the shared podium',()=>{
  const matches=[];
  for(const tile of packet.tiles)for(const layer of ['skyline','detail']){
    const bytes=Buffer.from(tile[layer]||'','base64');
    let offset=0;
    const word=()=>{const v=bytes.readInt16LE(offset);offset+=2;return v};
    while(offset<bytes.length){
      const h=word()/10;word();const rings=word(),count=word(),indices=word();
      offset+=2*rings;let x=0,z=0;
      for(let i=0;i<count;i++){x+=word();z+=word()}
      const id=civic.match(x/count,z/count,h);
      if(id)matches.push([id,h,layer]);
      offset+=indices*2;
    }
  }
  assert.deepEqual(matches.sort(),[[court.id,18.6,'detail'],[legco.id,79,'skyline']]);
  assert.equal(civic.match(-3986.6,17095.91,11.2),null);
});
test('the court arcades clear the corrected local terrain and distant vertices retain their heights',()=>{
  const grid=require('../dist/terrain-data.json');
  const n=grid.cols*grid.rows,heights=new Float32Array(n).fill(99),coast=new Uint8Array(n).fill(32);
  civic.applyGrade(grid,heights,coast);
  assert.equal(heights.filter(h=>h!==99).length,36);
  for(const [i,j,dm] of [[399,355,50],[400,355,50],[399,356,46],[400,356,50],[406,355,74]]){
    assert.ok(Math.abs(heights[j*grid.cols+i]-(.12+.0029*dm))<1e-6);
  }
  heights.fill(99);civic.applyGrade({...grid,x0:0},heights,coast);
  assert.ok(heights.every(h=>h===99));
});
test('court dome is central, both wing roofs are lower and the western pediment carries Themis',()=>{
  const faces=model(court),points=faces.flatMap(f=>f.p);
  assert.equal(Math.max(...points.map(p=>p[1])),37);
  assert.ok(points.filter(([,h])=>h===37).every(([x,,z])=>Math.hypot(x+4547,z-17085)<1));
  const ridges=points.filter(([,h])=>h===21);
  assert.ok(ridges.some(p=>p[2]<17069)&&ridges.some(p=>p[2]>17102));
  const goddess=points.filter(([,h])=>h===19.11);
  assert.ok(goddess.length&&goddess.every(([x,,z])=>x<-4564&&z<17082));
});
test('the tall expanded office slab is distinct from the lower chamber, roof garden and skylight',()=>{
  const faces=model(legco);
  const roofs=h=>faces.filter(f=>f.p.every(p=>p[1]===h));
  assert.ok(roofs(79).length&&roofs(57.5).length&&roofs(33.3).length&&roofs(33.39).length);
  assert.ok(roofs(34.6).some(f=>f.p.every(([x,,z])=>Math.hypot(x+3936,z-17017)<6.4)));
  assert.ok(Math.min(...roofs(79).flatMap(f=>f.p.map(p=>p[2])))>17018);
});
test('both linked places have distinct bilingual names, roof diagrams and working finder entries',()=>{
  const plans=[];
  civic.chart((tag,attrs,parent)=>{const el={tag,attrs,parent};plans.push(el);return el},{});
  for(const site of civic.sites){
    const g=plans.find(el=>el.attrs['data-civic']===site.id);
    assert.ok(g&&plans.filter(el=>el.parent===g).length>=6);
    const place=map.places[site.id];
    assert.equal(place.name,site.name);assert.ok(place.recreationSite);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(site.name,lang),site.name);
      assert.notEqual(phrase(site.detail,lang),site.detail);
    }
  }
  assert.ok(Math.hypot(court.point[0]-legco.point[0],court.point[1]-legco.point[1])>570);
});

