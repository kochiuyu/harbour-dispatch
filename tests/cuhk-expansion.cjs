'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const context=vm.createContext({});
for(const file of ['landmark-data','campuses']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file+'.js'),'utf8'),context);
}
const [a,g]=vm.runInContext('[CUHKArchitecture,CUHKGuide]',context);
const surveyed=a.sites.filter(s=>s.survey);
const sites=surveyed.slice(0,30);
const ids=[30913,246035,29169,273212,164535,128868,246034,245645,29170,246412,130602,80611,23992,22540,258458,23815,11683,108426,9599,139392,246032,336097,271134,55827,166480,506,272259,67225,238209,11685];
const area=ring=>Math.abs(ring.reduce((s,[x,y],i)=>{
  const [u,v]=ring[(i+1)%ring.length];
  return s+x*v-u*y;
},0))/2;
test('the three campus groups retain distinct survey objects, models and entrance targets',()=>{
  assert.deepEqual(Array.from(sites,t=>t.survey),ids);
  assert.equal(new Set(sites.map(t=>t.model)).size,30);
  for(const t of sites){
    assert.deepEqual(g.places[t.id].campusAim,t.aim);
    assert.ok(t.aim.every(x=>Number.isFinite(x)&&Math.abs(x)<40));
    assert.ok(t.roof[t.front]&&t.roof[t.side]);
  }
});
test('survey caps cover the footprint and the map uses the same corners',()=>{
  const paths=new Map();
  a.chart((tag,ink,p)=>{
    const id=p['data-cuhk-detail'];
    if(!paths.has(id))paths.set(id,new Set());
    paths.get(id).add(p.d);
  });
  for(const t of sites){
    for(const [r,cap] of [[t.roof,t.cap],[t.annex,t.annexCap]]){
      if(!r)continue;
      assert.ok(paths.get(t.id).has('M'+r.map(p=>p.join(' ')).join('L')+'Z'),t.id);
      assert.ok(Math.abs(area(r)-cap.reduce((sum,tri)=>sum+area(tri.map(i=>r[i])),0))<.01,t.id);
    }
  }
});
test('entrance lettering has two nonempty lines and the hostel and academic floor counts stay distinct',()=>{
  for(const i of [2,18,23]){
    const {sign}=sites[i-1];
    assert.equal(sign.length,2);
    for(const [width,rows] of sign)assert.ok(width>10&&rows.some(row=>row.length>2));
  }
  for(const [i,n] of [[7,3],[19,4],[20,3],[27,10],[30,8]])assert.equal(sites[i-1].floors,n);
  assert.ok(sites[23].annexH<sites[23].h);
});

test('all additional surveyed sites have unique identifiers and valid plan and roof areas',()=>{
  assert.equal(surveyed.length,118);
  assert.equal(new Set(surveyed.map(t=>t.survey)).size,118);
  for(const t of surveyed.slice(30)){
    assert.deepEqual(g.places[t.id].campusAim,t.aim);
    assert.ok(t.roof[t.front]&&t.roof[t.side]);
    const target=area(t.roof)-(t.courts||[]).reduce((sum,r)=>sum+area(r),0);
    const faces=t.panels||t.cap.map(tri=>tri.map(i=>t.roof[i]));
    assert.ok(Math.abs(target-faces.reduce((sum,r)=>sum+area(r),0))<.01,t.id);
  }
});
