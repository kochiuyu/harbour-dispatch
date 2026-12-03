const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
const ctx=vm.createContext({});
for(const name of ['outdoor-data','outdoors']){
  vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
}
const data=vm.runInContext('HarbourOutdoorData',ctx);
const outdoors=vm.runInContext('HarbourOutdoors',ctx);
const polygonArea=ring=>Math.abs(ring.reduce((sum,p,i)=>{
  const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
},0))/2;

test('both routes preserve disjoint chart crossings and focus on a mapped vertex',()=>{
  for(const trail of data.trails){
    assert.ok(trail.paths.length>1);
    assert.ok(trail.paths.some(p=>p.some(([x,z])=>x===trail.point[0]&&z===trail.point[1])));
    for(const p of trail.paths)for(let i=0;i<p.length;i++){
      const [x,z]=p[i];assert.ok(Math.abs(x)<=8701&&Math.abs(z)<=5801);
      if(i)assert.ok(x!==p[i-1][0]||z!==p[i-1][1]);
    }
  }
});

test('terrain fills preserve the mapped areas and the open centre of each running track',()=>{
  const fillAreas=new Map(),trailCounts={7:0,8:0};
  ctx.HarbourRoadMesh={
    appendSurface(_,grid,height,quad,color,lift){
      fillAreas.set(lift,(fillAreas.get(lift)||0)+polygonArea(quad));
    },
    appendDeck(_,grid,height,ribbon,width,lift,material){
      if(material===7||material===8)trailCounts[material]++;
      for(const [x,z] of ribbon)assert.ok(Number.isFinite(x)&&Number.isFinite(z));
    }
  };
  outdoors.terrain([],{},()=>0);
  const expected=new Map(),lifts={ground:.010,track:.020,pitch:.028,swimming_pool:.030};
  for(const site of data.sites)for(const {kind,rings} of site.areas){
    const total=polygonArea(rings[0])-rings.slice(1).reduce((s,r)=>s+polygonArea(r),0);
    const key=lifts[kind];expected.set(key,(expected.get(key)||0)+total);
  }
  for(const [lift,total] of expected)assert.ok(Math.abs(fillAreas.get(lift)-total)<.001);
  assert.equal(trailCounts[7],data.trails[0].paths.length);
  assert.equal(trailCounts[8],data.trails[1].paths.length);
});
