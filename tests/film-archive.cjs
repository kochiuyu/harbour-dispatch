const assert=require('node:assert/strict');
const test=require('node:test');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const m=require('../dist/film-archive.js');
const r=require('../dist/recreation-sites.js');
const park=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');
const packet=require('../dist/station-areas/station-10-13.json');
const root=path.join(__dirname,'..');

function records(s){
  const buf=Buffer.from(s,'base64'),out=[];
  for(let at=0;at<buf.length;){
    const h=buf.readUInt16LE(at),rings=buf.readUInt16LE(at+4),n=buf.readUInt16LE(at+6),k=buf.readUInt16LE(at+8);
    const p=at+10+2*rings, end=p+4*n+2*k;
    const ring=Array.from({length:n},(_,i)=>[buf.readInt16LE(p+4*i),buf.readInt16LE(p+4*i+2)]);
    out.push({h,rings,ring,raw:buf.subarray(at,end).toString('hex')}); at=end;
  }
  return out;
}
const area=ring=> Math.abs(ring.reduce((s,[x,z],i)=>{
  const p=ring[(i+1)%ring.length];return s+x*p[1]-z*p[0];
},0))/2;

test('the Film Archive has a single multilingual exterior bookmark and retains its official reference',()=>{
  assert.deepEqual(r.heritageSites.filter(site=>site.id===m.id),[m.site]);
  assert.equal(phrase(m.site.name,'zh-HK'),'香港電影資料館');
  assert.equal(phrase(m.site.name,'zh-CN'),'香港电影资料馆');
  assert.match(phrase(m.site.detail,'zh-HK'),/五層/);
  assert.match(phrase(m.site.detail,'zh-CN'),/五层/);
  assert.deepEqual(r.guides.find(s=>s[0]===m.id),[m.id,[],'https://www.filmarchive.gov.hk/en/web/hkfa/about-us.html']);
  assert.deepEqual(m.data[m.id].lines,[]);
});
test('the surveyed envelope has 15 distinct corners and 33.3 m of relative height, without interior SVG seams',()=>{
  const {survey}=m, pts=survey.ring;
  assert.deepEqual([survey.oid,survey.building,survey.base,survey.top],[83873,1103123037,4.3,37.6]);
  assert.equal(new Set(pts.map(p=>p.join(','))).size,15);
  assert.ok(area(pts)>1065&&area(pts)<1069);
  assert.ok(Math.abs(area(pts)-survey.triangles.reduce((s,t)=>s+area(t.map(i=>pts[i])),0))<1e-6);
  const roof={},marks=[];
  park.chart({},(el,attrs,parent)=>{if(attrs['data-roof-plan']===m.id)marks.push({attrs,parent});return {}},roof);
  assert.equal(marks.length,1);
  assert.equal(marks[0].parent,roof);
  assert.equal(marks[0].attrs.d,'M'+pts.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')+'Z');
  const faces=[];
  park.parkLandmarks(m.id,m.data[m.id],(p,c,lift,anchor)=>faces.push({p,c,anchor}));
  assert.ok(faces.length>65);
  assert.ok(faces.every(({p,anchor})=>p.flat().every(Number.isFinite)&&anchor.every(Number.isFinite)));
  assert.equal(Math.max(...faces.flatMap(({p})=>p.map(([,h])=>h))),33.3);
  assert.ok(faces.some(({c})=>c==='#648697'));
});
test('only the verified generalized roof in the exact station packet is removed; both sports-centre records survive',()=>{
  const asset=fs.readFileSync(path.join(root,'dist/station-areas/station-10-13.json'));
  assert.equal(createHash('sha256').update(asset).digest('hex'),'27ae18d2f281897b3a533a42da0e9cba91bb1f02cf70399c406ecbe4668735bc');
  const after=m.withoutGeneric(packet), tile=9;
  assert.deepEqual(after.tiles.filter((_,i)=>i!==tile),packet.tiles.filter((_,i)=>i!==tile));
  assert.equal(after.tiles[tile].skyline,packet.tiles[tile].skyline);
  const old=records(packet.tiles[tile].detail),actual=records(after.tiles[tile].detail);
  const keys=new Set(actual.map(p=>p.raw)), removed=old.filter(p=>!keys.has(p.raw));
  assert.equal(removed.length,1);
  assert.deepEqual([removed[0].h,removed[0].rings,removed[0].ring.length],[333,1,11]);
  for(const [x,z] of removed[0].ring)
    assert.ok(m.survey.ring.some(([a,b])=>Math.hypot(a-x,b-z)<.71),'all removed corners match the centimetre survey within integer quantization');
  assert.deepEqual(actual,old.filter(p=>p.raw!==removed[0].raw));
  const sports=old.filter(row=>[135,296].includes(row.h)&&row.ring.some(([x,z])=>x===1869&&z===16654));
  assert.equal(sports.length,2);
  assert.ok(sports.every(row=>keys.has(row.raw)));
  const paths=p=>p.chart.flatMap(([kind,d])=>(d.match(/M[^M]+/g)||[]).map(s=>kind+' '+s));
  const a=paths(packet),b=paths(after),gone=a.filter(s=>!b.includes(s));
  assert.equal(gone.length,1);
  assert.match(gone[0],/^shatin-low M1830,16626l2,0/);
  assert.deepEqual(a.filter(s=>s!==gone[0]),b);
  const wrongChart={...packet,chart:packet.chart.filter(([kind,d])=>!d.includes('M1830,16626l2,0 0,-4'))};
  assert.equal(m.withoutGeneric(wrongChart),wrongChart,'no one-sided removal if a signature is stale');
});
