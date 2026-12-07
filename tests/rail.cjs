const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../dist/rail.js');
test('trains brake to a stationary dwell and the platform board reports the same arrival',()=>{
  for(const [key,station,cars] of [['east','University',9],['tuen','Heng On',8]]){
    const train=R.trains.find(t=>t.plan.key===key),arrival=R.nextAt(station,0).seconds;
    const run=t=>R.state(train,t);
    assert.equal(R.lines[key].cars,cars);
    assert.ok(!run(arrival-2).phase.dwell);
    assert.ok(run(arrival-1).d-run(arrival-2).d>run(arrival).d-run(arrival-.99).d);
    assert.equal(run(arrival+1).phase.station,station);
    assert.equal(run(arrival+1).d,run(arrival+2).d);
    assert.equal(R.nextAt(station,arrival+1).at,true);
  }
});
test('a train reverses at Wu Kai Sha on the same platform with every carriage in place',()=>{
  const t=R.trains.find(t=>t.plan.key==='tuen');
  const stop=t.plan.phases.find(p=>p.dwell&&p.station==='Wu Kai Sha');
  const time=(stop.until-t.offset)/3,arr=R.state(t,time-.001),dep=R.state(t,time+.001);
  assert.equal(arr.phase.direction,0);assert.equal(dep.phase.direction,1);
  for(let i=0;i<8;i++){
    const a=R.car(t,arr,i),b=R.car(t,dep,7-i);
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1);
  }
});
test('bodies clip at mapped tunnel portals and are hidden underground',()=>{
  for(const track of [R.tracks.east0,R.tracks.east1]){
    const portal=track.open[0][1],t=R.trains.find(t=>t.plan.key==='east');
    assert.ok(track.open[1][0]-portal>24);
    const coach=d=>R.car(t,{d,phase:{track}},4);
    assert.ok(Math.abs(coach(portal).length-10.8)<.01);
    assert.equal(coach(portal+12),null);
    assert.ok(Math.abs(coach(portal-15).length-21.6)<.01);
  }
});
test('3D passenger tracks are draped decks with a screen-space stroke',()=>{
  const orbit=fs.readFileSync(path.join(__dirname,'../dist/harbour-orbit.js'),'utf8');
  assert.match(orbit,/const railDeck=\{east:33,tuen:34,light:35,tram:36,tung:37,express:38\}/);
  assert.match(orbit,/if\(kind===2\|\|!railDeck\[mode\]\)continue/);
  assert.match(orbit,/HarbourRoadMesh\.appendDeck\([\s\S]*railDeck\[mode\]/);
  const stroke=orbit.indexOf('wet>32.5&&wet<40.5');
  const highways=orbit.indexOf('else if(wet>21.5)');
  const towers=orbit.indexOf('if(wet>40.5)');
  assert.ok(towers>0&&stroke>towers&&stroke<highways,'track stroke stays between tower styles and carriageways');
  assert.match(orbit.slice(stroke,highways),/discard/);
  assert.match(orbit.slice(stroke,highways),/vec3\(\.196,\.545,\.745\)/);
});
