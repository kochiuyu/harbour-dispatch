const {test}=require('node:test');
const assert=require('node:assert/strict');
const art=require('../dist/lui-seng-chun.js');
const parks=require('../dist/urban-parks.js');
const rec=require('../dist/recreation-sites.js');
const {phrase}=require('../dist/language.js');
const station=require('../dist/station-areas/station-9-12.json');

function* blocks(encoded){
  const b=Buffer.from(encoded,'base64');
  let k=0;
  while(k<b.length){
    const h=b.readInt16LE(k)/10,r=b.readInt16LE(k+4),n=b.readInt16LE(k+6),it=b.readInt16LE(k+8);
    k+=10+r*2;
    const base=[];
    for(let i=0;i<n;i++,k+=4)base.push([b.readInt16LE(k)*.022,0,b.readInt16LE(k+2)*.022]);
    k+=it*2;
    const x=base.reduce((sum,p)=>sum+p[0],0)/n/.022;
    const z=base.reduce((sum,p)=>sum+p[2],0)/n/.022;
    yield {h,base,x,z};
  }
}
const key=art.site.id;
test('only the actual seven-vertex 16-metre station block and one exact chart path are suppressed',()=>{
  const decoded=station.tiles.flatMap(t=>[...blocks(t.detail),...blocks(t.skyline)]);
  const hits=decoded.filter(({h,base,x,z})=>art.replaces(x,z,h,base));
  assert.equal(hits.length,1);
  const {x,z,h,base}=hits[0];
  assert.equal(h,16);
  assert.equal(art.replaces(x,z,h+.1,base),false);
  assert.equal(art.replaces(x,z,h,base.map((p,i)=>i===0?[p[0]-.022,0,p[2]]:p)),false);
  assert.ok(decoded.some(b=>b.h===15&&Math.hypot(b.x-x,b.z-z)<40));
  const before=station.chart.flatMap(([k,v])=>v.match(/M[^M]*/g)||[]);
  const after=station.chart.flatMap(([k,v])=>art.chart('station-9-12',k,v).match(/M[^M]*/g)||[]);
  assert.equal(after.length,before.length-1);
  assert.equal(before.filter(p=>!after.includes(p)).length,1);
  for(const [k,v] of station.chart)assert.equal(art.chart('station-9-13',k,v),v);
});

test('measured perimeter and clean roof plan coexist with a 16-metre exterior',()=>{
  assert.equal(art.survey.oid,159755);
  assert.equal(art.survey.ring.length,12);
  const nodes=[];
  parks.chart({},(tag,attrs,parent)=>{const n={tag,attrs,parent};nodes.push(n);return n},{});
  const shapes=nodes.filter(n=>n.attrs['data-roof-plan']===key);
  assert.deepEqual(shapes.map(s=>s.attrs['data-roof-id']),[159755,'flat-roof']);
  assert.ok(shapes.every(n=>(n.attrs.d.match(/M/g)||[]).length===1));
  const faces=[];
  parks.parkLandmarks(key,parks.scenery[key],(p,c)=>faces.push({p,c}));
  assert.ok(faces.length>250&&faces.every(f=>f.p.flat().every(Number.isFinite)));
  assert.equal(Math.max(...faces.flatMap(f=>f.p.map(p=>p[1]))),16);
  assert.equal(faces.filter(f=>f.c==='#97948a'&&f.p.some(p=>p[1]<0)).length,8*4);
});

test('the Civic landmarks entry translates both labels and the site note',()=>{
  assert.ok(rec.heritageSites.some(s=>s.id===key));
  assert.equal(phrase(art.site.name,'zh-HK'),'雷生春');
  assert.equal(phrase(art.site.name,'zh-CN'),'雷生春');
  assert.match(phrase(art.site.detail,'zh-HK'),/騎樓/);
  assert.match(phrase(art.site.detail,'zh-CN'),/骑楼/);
  assert.deepEqual(art.data[key].lines,[]);
});
