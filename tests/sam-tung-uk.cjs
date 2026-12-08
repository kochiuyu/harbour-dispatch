const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const museum=require('../dist/sam-tung-uk.js');
const station=require('../dist/station-areas.js');
const orig=require('../dist/tsuen-wan-buildings.json');
const canopy=require('../dist/station-areas/station-8-11.json');

function records(s){
  const b=Buffer.from(s,'base64'),out=[];
  for(let i=0;i<b.length;){
    const h=b.readUInt16LE(i),style=b.readUInt16LE(i+2),rings=b.readUInt16LE(i+4),n=b.readUInt16LE(i+6),k=b.readUInt16LE(i+8);
    const p=i+10+rings*2,end=p+n*4+k*2;
    const ring=Array.from({length:n},(_,j)=>[b.readInt16LE(p+j*4),b.readInt16LE(p+j*4+2)]);
    out.push({h,style,rings,ring,raw:b.subarray(i,end).toString('hex')});i=end;
  }
  return out;
}
const chartParts=q=>q.chart.flatMap(([style,d])=>(d.match(/M[^M]+/g)||[]).map(r=>style+' '+r));
const bounds=ring=>[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))];
const digest=f=>createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../dist',f))).digest('hex');

test('only the existing TSW nearby-buildings entry gains the museum framing',()=>{
  assert.equal(digest('station-areas.js'),'bfd3c5d7061e229a453c789034e15e805a7400cbd62f3cefcebec5b002736818');
  const near=station.landmarks;
  const found=Object.entries(near).flatMap(([code,t])=>t.map(b=>({code,b,view:museum.viewFor(code,b)}))).filter(x=>x.view);
  assert.equal(found.length,1);
  assert.equal(found[0].code,'TSW');
  assert.deepEqual(found[0].b,{en:'Sam Tung Uk Museum',hk:'三棟屋博物館',cn:'三栋屋博物馆',point:[-8678,7003],height:6});
  assert.ok(found[0].view.zoom>8&&found[0].view.detailZoom>8);
  assert.equal(museum.viewFor('TWW',found[0].b),null);
});

test('both views render six exact surveyed, seam-free outlines or measured exterior solids',()=>{
  const gs=museum.survey.groups;
  const expected=[
    [215965,'B304372584501062A0',.842],[216595,'B304452586601062A0',.749],[216802,'B304252586201062A0',.942],
    [216826,'B304342586401062A0',.793],[217179,'B304282588501062A0',.813],[217507,'B304542587001062A0',.962]
  ];
  assert.deepEqual(gs.map(g=>[g.oid,g.model,g.overlap]),expected);
  assert.equal(museum.survey.sheet,'7-SW-16A');
  assert.ok(gs.every(g=>g.metaSha256.length===64&&g.binSha256.length===64&&g.vertices.length>4));
  const roofLayer={};
  const features=[];
  museum.chart(roofLayer,(tag,attrs,parent)=>features.push({tag,attrs,parent}));
  assert.equal(features.length,gs.length);
  for(const [{tag,attrs,parent},g] of features.map((f,i)=>[f,gs[i]])){
    assert.equal(tag,'path');
    assert.equal(parent,roofLayer);
    assert.equal(attrs['data-museum-roof'],g.oid);
    assert.equal(attrs.d,'M'+g.ring.map(p=>p.join(',')).join('L')+'Z');
    assert.equal(attrs['pointer-events'],'none');
  }
  const faces=[];
  museum.draw((points,ink)=>faces.push({points,ink}));
  assert.equal(faces.length,gs.reduce((n,g)=>n+g.faces.length,0));
  assert.ok(faces.length>500&&faces.some(f=>f.ink==='#626964'&&new Set(f.points.map(p=>p[1])).size>1));
  assert.ok(faces.every(f=>f.points.flat().every(Number.isFinite)));
  assert.equal(new Set(faces.map(f=>f.ink)).size,2);
  for(const g of gs)assert.ok(Math.abs(Math.max(...g.vertices.map(v=>v[1]))-(g.heightPD[1]-museum.survey.foundationReferencePD))<=.02);
});

test('only the six exact Tsuen Wan detail roofs and corresponding SVG subpaths are replaced',()=>{
  const t=15;
  assert.equal(digest('tsuen-wan-buildings.json'),'c6fbbac0bac8e474c73f44b5027c3622fb0cdeffc5130e0e6a9ecd3d3d07b5f9');
  assert.equal(digest('station-areas/station-8-11.json'),'d3dab96021b95c1c865ad71181ec3c2e3a8b1cdb6cb95da87e4a1a8cdf791a0b');
  const newp=museum.replaceGeneric(orig);
  assert.equal(newp.samTungUk,true);
  assert.deepEqual(newp.tiles.map((p,i)=>p===orig.tiles[i]?null:i).filter(i=>i!==null),[t]);
  assert.equal(newp.spaces,orig.spaces);
  assert.equal(newp.tiles[t].skyline,orig.tiles[t].skyline);
  const old=records(orig.tiles[t].detail),now=records(newp.tiles[t].detail);
  const keys=new Set(now.map(r=>r.raw));
  const gone=old.filter(r=>!keys.has(r.raw));
  assert.deepEqual(gone.map(r=>r.h).sort((a,b)=>a-b),[53,58,62,64,69,75]);
  assert.deepEqual(now,old.filter(r=>keys.has(r.raw)));
  const stationMass=old.find(r=>r.h===75&&r.ring.length===61);
  assert.deepEqual(bounds(stationMass.ring),[-8666,6919,-8559,6997]);
  assert.ok(keys.has(stationMass.raw));
  const c=records(canopy.tiles[1].detail).find(r=>r.h===45&&bounds(r.ring).join(',')==='-8697,6956,-8677,6968');
  assert.ok(c);
  assert.equal(museum.replaceGeneric(canopy),canopy);
  const oldChart=chartParts(orig),newChart=chartParts(newp),newParts=new Set(newChart);
  const removed=oldChart.filter(p=>!newParts.has(p));
  assert.equal(removed.length,6);
  assert.ok(removed.every(s=>s.startsWith('shatin-low M-86')));
  assert.deepEqual(oldChart.filter(p=>newParts.has(p)),newChart);
  const stale={...orig,chart:orig.chart.map(([s,d])=>[s,d.replace(removed[0].slice('shatin-low '.length),'')])};
  assert.equal(museum.replaceGeneric(stale),stale,'the renderer must not add museum roofs unless both substitutions are exact');
});
