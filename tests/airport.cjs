const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../dist/airport.js');
const {phrase} = require('../dist/language.js');

test('all three runways have connected ground paths on mapped taxiways', () => {
  assert.equal(A.routes.length,3);
  const taxi = A.data.taxiway.flatMap(line => line.slice(1).map((b,i) => [line[i],b]));
  function distance(p,[a,b]) {
    const x=b[0]-a[0],z=b[1]-a[1];
    const u=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)));
    return Math.hypot(p[0]-a[0]-u*x,p[1]-a[1]-u*z);
  }
  for (const r of A.routes) {
    assert.ok(r.entry<r.rotate && r.touch<r.exit && r.exit<r.length);
    for(const p of r.taxi)assert.ok(taxi.some(segment=>distance(p,segment)<1.6),String(p));
    for(const [p,d] of [[r.taxi[0],r.exit],[r.taxi.at(-1),r.entry]])
      assert.ok(Math.hypot(p[0]-r.ends[0][0]-d*r.dx,p[1]-r.ends[0][1]-d*r.dz)<2);
  }
  assert.ok(A.parked.length>=10 && A.data.bridges.length>100 && A.data.apron.length>0);
});

test('aircraft descend onto the runway, taxi, stop, accelerate and climb without jumps', () => {
  for(const r of A.routes){
    const at=t=>A.position(r,t-r.offset);
    assert.ok(at(r.approach-5).altitude>at(r.approach-1).altitude);
    assert.equal(at(r.approach+.1).altitude,0);
    assert.equal(at(r.approach+.1).phase,'Touchdown');
    assert.equal(at(r.linedUp+1).phase,'Lined up');
    assert.deepEqual(at(r.linedUp+1),at(r.linedUp+2));
    assert.equal(at(r.lift-.5).altitude,0);
    assert.ok(at(r.lift+1).altitude>0 && at(r.lift+2).altitude>at(r.lift+1).altitude);
    for(const t of [r.approach,r.rollout,r.linedUp,r.depart,r.lift]){
      const a=at(t-.001),b=at(t+.001);
      assert.ok(Math.hypot(b.x-a.x,b.z-a.z,b.altitude-a.altitude)<2,r.name+' '+t);
    }
    let previous=at(0);
    for(let t=.25;t<r.period;t+=.25){
      const p=at(t);
      assert.ok(Number.isFinite(p.pitch+p.heading+p.altitude+p.x+p.z+p.opacity));
      assert.ok(p.altitude>=0 && p.opacity>=0 && p.opacity<=1);
      assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<37);
      if(p.altitude===0 && ['Touchdown','Landing roll','Takeoff roll','Lined up'].includes(p.phase)){
        const cross=(p.x-r.ends[0][0])*r.dz-(p.z-r.ends[0][1])*r.dx;
        assert.ok(Math.abs(cross)<1);
      }
      previous=p;
    }
    assert.ok(at(r.period-.001).opacity===0 && at(.001).opacity<.001);
  }
});

test('watch controls start the selected event in view and both Chinese editions cover every phase', () => {
  for(const [key,e] of Object.entries(A.events)){
    const p=A.position(e.route,e.start-e.route.offset+5.1);
    assert.ok(Math.hypot(p.x-e.point[0],p.z-e.point[1])<22);
    assert.equal(p.phase,key==='landing'?'Touchdown':'Liftoff');
  }
  for(const locale of ['zh-HK','zh-CN']){
    for(const s of ['Airport activity','Watch takeoff','Watch landing','Sky Bridge','T1 Satellite Concourse',
       ...A.routes.map(r=>r.name),...new Set(A.routes.flatMap(r=>Array.from({length:Math.ceil(r.period)},(_,i)=>A.position(r,i).phase)))])
      assert.notEqual(phrase(s,locale),s);
  }
});
