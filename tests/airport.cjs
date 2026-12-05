const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../dist/airport.js');
const {phrase} = require('../dist/language.js');
const track = (r,p) => (p.x-r.ends[0][0])*r.dx+(p.z-r.ends[0][1])*r.dz;
const cross = (r,p) => (p.x-r.ends[0][0])*r.dz-(p.z-r.ends[0][1])*r.dx;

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
       'Final approach','Climbing away','Off the map',
       ...A.routes.map(r=>r.name),...new Set(A.routes.flatMap(r=>Array.from({length:Math.ceil(r.period)},(_,i)=>A.position(r,i).phase)))])
      assert.notEqual(phrase(s,locale),s);
  }
});

test('departures fly out past the chart edge and arrivals fade in from beyond it', () => {
  const terrain = require('../dist/terrain-data.json');
  const metres = {
    west:terrain.x0/0.022,
    east:(terrain.x0+(terrain.cols-1)*terrain.step)/0.022,
    north:terrain.z0/0.022,
    south:(terrain.z0+(terrain.rows-1)*terrain.step)/0.022
  };
  for (const key of Object.keys(metres)) assert.ok(Math.abs(A.chart[key]-metres[key])<0.01, key);
  const frame = JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/north-data.js'),'utf8').match(/"frame":(\[[^\]]+\])/)[1]);
  assert.deepEqual([A.chart.west,A.chart.north,A.chart.east,A.chart.south], frame);
  for (const r of A.routes) {
    const at = t => A.position(r, t-r.offset);
    const spawn = at(0);
    assert.equal(spawn.phase, 'Final approach');
    assert.equal(spawn.opacity, 0);
    assert.equal(A.onChart(spawn.x, spawn.z), false);
    assert.ok(Math.abs(cross(r, spawn))<0.01);
    const edge = at(r.fade);
    assert.ok(Math.abs(track(r, edge)-(r.touch-r.inbound))<1);
    assert.ok(edge.opacity<0.001);
    const fadingIn = at(r.fade+r.fade/2);
    assert.equal(A.onChart(fadingIn.x, fadingIn.z), true);
    assert.ok(Math.abs(fadingIn.opacity-0.5)<0.02);
    assert.equal(at(r.fade*2+0.05).opacity, 1);
    const level = at(r.approach-r.glide);
    const descending = at(r.approach-r.glide+1);
    assert.ok(Math.abs(level.altitude-at(r.approach-r.glide-5).altitude)<1e-6);
    assert.ok(descending.altitude<level.altitude);
    assert.ok(level.altitude<400);
    let previous = track(r, spawn);
    for (let t=1; t<r.approach; t+=1) {
      const p = at(t);
      const d = track(r, p);
      assert.ok(d>previous && d<previous+A.airSpeed+1, r.name+' approach '+t);
      assert.ok(Math.abs(cross(r, p))<0.01);
      previous = d;
    }
    assert.equal(at(r.lift+10).phase, 'Climbing away');
    assert.equal(A.onChart(at(r.lift+10).x, at(r.lift+10).z), true);
    assert.ok(at(r.lift+10).altitude>at(r.lift+4).altitude);
    assert.ok(Math.abs(at(r.lift+r.climbCap).altitude-r.climbCeiling)<1e-6);
    assert.ok(Math.abs(at(r.lift+r.climbCap+80).altitude-r.climbCeiling)<1e-6);
    assert.ok(track(r, at(r.lift+80))>r.rotate+A.airSpeed*70);
    const leaving = at(r.lift+r.outbound/A.airSpeed-0.25);
    assert.equal(leaving.phase, 'Climbing away');
    assert.equal(leaving.opacity, 1);
    assert.equal(A.onChart(leaving.x, leaving.z), true);
    const outside = at(r.lift+r.climbOut+0.05);
    assert.equal(outside.phase, 'Off the map');
    assert.equal(A.onChart(outside.x, outside.z), false);
    const mid = at(r.lift+r.climbOut+r.fade/2);
    assert.equal(mid.phase, 'Off the map');
    assert.ok(mid.opacity>0.4 && mid.opacity<0.6);
    assert.equal(A.onChart(mid.x, mid.z), false);
    assert.equal(at(r.end+1).opacity, 0);
    assert.equal(at(r.end+1).phase, 'Off the map');
    const held = at(r.end+4);
    assert.ok(Math.hypot(held.x-at(r.end).x, held.z-at(r.end).z)<0.01);
    previous = track(r, at(r.lift));
    for (let t=r.lift+1; t<r.end; t+=1) {
      const p = at(t);
      const d = track(r, p);
      assert.ok(d>previous-0.01 && d<previous+A.airSpeed+1, r.name+' departure '+t);
      assert.ok(Math.abs(cross(r, p))<0.01);
      previous = d;
    }
    assert.equal(at(r.period-.001).opacity, 0);
    assert.ok(at(.001).opacity<0.001);
    assert.equal(A.routes.length, 3);
    assert.ok(A.parked.length<=18);
  }
});

test('moving jets stay drawable away from Chek Lap Kok while parked stands keep the apron gate', () => {
  const far = {opacity:1, altitude:A.climbCeiling, x:0, z:18000, phase:'Climbing away'};
  assert.equal(A.showJet(far, true), true);
  assert.equal(A.showJet(far, false), false);
  assert.equal(A.showJet({...far, opacity:0}, true), false);
  assert.equal(A.showParked(false, 2), false);
  assert.equal(A.showParked(true, .5), false);
  assert.equal(A.showParked(true, 1), true);
  const orbit = fs.readFileSync(path.join(__dirname,'../dist/harbour-orbit.js'), 'utf8');
  const traffic = orbit.slice(orbit.indexOf('function airTraffic()'), orbit.indexOf('function cableTop'));
  assert.match(traffic, /HarbourAirport\.showJet/);
  assert.doesNotMatch(traffic, /if\(!near/);
  const view = fs.readFileSync(path.join(__dirname,'../dist/airport-view.js'), 'utf8');
  assert.match(view, /A\.showJet/);
  assert.match(view, /A\.showParked/);
  assert.doesNotMatch(view, /if\(!near&&!active\)return/);
});
