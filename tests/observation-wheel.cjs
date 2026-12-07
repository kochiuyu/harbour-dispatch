const test=require('node:test');
const assert=require('node:assert/strict');
const {observationWheel:wheel}=require('../dist/marine-art.js');
const {data}=require('../dist/marine.js');

const faces=[];
wheel.geometry((points,ink,material,arm)=>faces.push({points,ink,material,arm}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
function position(point,arm,t){
  const [u,h,v]=point;
  const [a,b]=arm===true?[u,h-wheel.hubHeight]:arm||[0,0];
  const [c,s]=wheel.turn(t);
  return [u+c*a-s*b,h+s*a+c*b,v];
}
test('the wheel stands along the long edge of the mapped boarding footprint',()=>{
  const ring=data.shores.areas.flatMap(([kind,rings])=>kind==='park'?rings:[])
    .find(r=>r.length===5&&r.some(([x,z])=>x===-4414&&z===16588));
  assert.ok(ring);
  const corners=ring.slice(0,-1);
  const centre=[0,1].map(i=>corners.reduce((s,p)=>s+p[i],0)/4);
  assert.deepEqual(wheel.centre,centre);
  const edge=corners[2].map((n,i)=>n-corners[1][i]);
  near(edge[0]*wheel.axis[1]-edge[1]*wheel.axis[0],0);
  near(Math.hypot(...wheel.axis),1);
  const deck=faces.find(f=>f.ink==='#bfb9b0');
  for(const [u,h,v] of deck.points){
    const [x,,z]=wheel.point(u,h,v);
    const sides=corners.map(([a,b],i)=>{
      const [c,d]=corners[(i+1)%4];return (c-a)*(z-b)-(d-b)*(x-a);
    });
    assert.ok(sides.every(n=>n>0)||sides.every(n=>n<0));
  }
});
test('two continuous rim hoops reach 60 m, enclose open spokes and leave room under the lowest cabin',()=>{
  near(wheel.hubHeight+wheel.radius,60);
  for(const side of [-1,1]){
    const top=faces.filter(f=>f.arm===true).flatMap(f=>f.points)
      .filter(([u,h,v])=>Math.abs(Math.hypot(u,h-wheel.hubHeight)-wheel.radius)<1e-7&&Math.sign(v)===side);
    assert.equal(new Set(top.map(([u,h])=>[u.toFixed(5),h.toFixed(5)].join(','))).size,wheel.gondolaCount);
  }
  for(const t of [0,9,90.5,180]){
    const heights=faces.flatMap(f=>f.points.map(p=>position(p,f.arm,t)[1]));
    near(Math.min(...heights),0);
    assert.ok(Math.max(...heights)<=60.001&&Math.max(...heights)>59.9);
    const minimum=faces.filter(f=>Array.isArray(f.arm)).flatMap(f=>f.points.map(p=>position(p,f.arm,t)[1]));
    assert.ok(Math.min(...minimum)>.52);
  }
});
test('42 independently suspended glazed cabins travel with their hangers while their floors stay level',()=>{
  const cabins=Map.groupBy(faces.filter(f=>Array.isArray(f.arm)),f=>f.arm);
  assert.equal(cabins.size,42);
  for(const [arm,surfaces] of cabins){
    near(Math.hypot(...arm),wheel.radius-.38);
    assert.ok(surfaces.some(s=>s.material===.25));
    const floor=surfaces.find(s=>s.ink==='#c82b3b'&&s.material===0);
    for(const t of [0,44,90,270,360]){
      const y=position(floor.points[0],arm,t)[1];
      for(const p of floor.points)near(position(p,arm,t)[1],y);
      const hanger=[arm[0],wheel.hubHeight+arm[1],0];
      assert.deepEqual(position(hanger,arm,t),position(hanger,true,t));
    }
  }
  assert.deepEqual(wheel.turn(0),wheel.turn(wheel.period));
  assert.notDeepEqual(wheel.turn(0),wheel.turn(3));
});
