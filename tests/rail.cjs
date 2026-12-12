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

test('3D tram decks skip only adjacent equal XYZ samples without altering routes',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/harbour-orbit.js'),'utf8');
  const start=source.indexOf('const railDeck='),end=source.indexOf('if(kind!==1)continue;',start);
  assert.ok(start>=0&&end>start);
  const draw=new Function('HarbourRail','HarbourRoadMesh','vertices','data','terrainHeight',
    source.slice(start,end)+'}');
  const mesh=require('../dist/road-mesh.js');
  const grid={x0:-1100,z0:-550,step:2.2,cols:1000,rows:1000};
  function input(mode,points){
    let args;
    draw({surfacePaths:[{mode,points,kind:0}]},{appendDeck(...a){args=a}},[],grid,()=>0);
    return args;
  }
  const probe=[[0,0,1],[0,0,1],[0,0,1],[0,0,2],[4,2,1],[0,0,1]];
  const scale=([x,z,l])=>[x,z,l*(.029/.022)];
  assert.deepEqual(input('tram',probe)[3],[probe[0],...probe.slice(3)].map(scale));
  assert.deepEqual(input('light',probe)[3],probe.map(scale));
  assert.equal(input('tram',probe.slice(0,3)),undefined);
  const original=structuredClone(R.surfacePaths),changed=[];
  for(const [i,{mode,points,kind}] of R.surfacePaths.entries()){
    if(kind===2||!mode)continue;
    const args=input(mode,points);
    if(!args)continue;
    if(args[3].length===points.length){assert.deepEqual(args[3],points.map(scale));continue}
    changed.push(i);
    assert.equal(mode,'tram');
    assert.equal(args[3].length,points.length-1);
    assert.deepEqual(args.slice(4),[28,.10+(Math.abs(points[0][0]|0)%5)*.0012,36,undefined,true]);
    const before=[];
    mesh.appendDeck(before,grid,args[2],points.map(scale),...args.slice(4));
    mesh.appendDeck(...args);
    assert.ok(args[0].length>before.length);
    assert.ok(args[0].every(Number.isFinite));
    const along=args[0].filter((_,k)=>k%7===4);
    const total=points.slice(1).reduce((d,[x,z],k)=>d+Math.hypot(x-points[k][0],z-points[k][1]),0);
    assert.equal(Math.min(...along),0);
    assert.ok(Math.abs(Math.max(...along)-total)<1e-6);
  }
  assert.deepEqual(changed,[74,75,83,354,866,876]);
  assert.deepEqual(R.surfacePaths,original);
});
