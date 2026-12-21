const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const places={};
const peak=vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/explorer-peak.js','utf8')+'\nExplorerPeak',{
  HarbourOutdoors:{places},HarbourTraffic:{},URLSearchParams,location:{search:''}
});
test('Both alignments pass the six stations in order and have independent loop rails',()=>{
  assert.equal(peak.stops.length,6);
  assert.equal(Object.keys(places).length,8);
  for(const track of peak.tracks){
    let previous=-1;
    for(const [id,,,p] of peak.stops){
      assert.ok(places['peak-tram-'+id]);
      const d=track.distance(p);
      assert.ok(d>previous);
      const [x,z]=track.at(d);
      assert.ok(Math.hypot(x-p[0],z-p[1])<.001);
      previous=d;
    }
    assert.ok(previous>1200&&previous<1300);
  }
  const [p,q]=peak.cars(5).map((d,i)=>peak.tracks[i].at(d));
  assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>3);
});
test('Cable motion is periodic and stops at all platforms without a shared-track collision',()=>{
  const dwell=peak.tracks.map(t=>peak.stops.map(([,,,p])=>({d:t.distance(p),frames:0})));
  const cycle=2*peak.duration;
  for(let i=0;i<cycle*20;i++){
    const t=i/20,positions=peak.cars(t),repeat=peak.cars(t+cycle);
    assert.ok(Math.abs(positions[0]/peak.ends[0]+positions[1]/peak.ends[1]-1)<1e-9);
    const [p,q]=positions.map((d,j)=>{
      assert.ok(Math.abs(d-repeat[j])<1e-7);
      for(const stop of dwell[j])if(Math.abs(d-stop.d)<.001)stop.frames++;
      return peak.tracks[j].at(d);
    });
    assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>3);
  }
  for(const stop of dwell.flat())assert.ok(stop.frames>=20);
});
test('The renderer creates terrain-relative track geometry and two separate moving green consists',()=>{
  let faces=0,roofs=[];
  const renderer=peak.renderer((x,z)=>.1*z-.2*x,(points,colour)=>{
    faces++;
    assert.ok(points.flat().every(Number.isFinite));
    if(colour==='#19936a')roofs.push(points);
  });
  renderer.fixed();
  assert.ok(faces>3000);
  renderer.moving(5,{target:[-111,0,397],distance:3});
  assert.equal(roofs.length,4);
  const first=roofs;
  roofs=[];
  renderer.moving(9,{target:[-111,0,397],distance:3});
  assert.notDeepEqual(first,roofs);
});

test('Passenger camera follows both gradients and can face the waterfront independently',()=>{
  const renderer=peak.renderer(x=>-x*.3,()=>{});
  assert.equal(renderer.passenger(0,390,760),null);
  for(const index of [0,1]){
    const state={index,yaw:0,pitch:0};
    const first=renderer.seat(0,390,760,state);
    const last=renderer.seat(peak.duration,390,760,state);
    const sign=index?1:-1;
    assert.ok(sign*first.sp>0);
    assert.ok(sign*(last.target[0]-first.target[0])>17);
    let previous=first;
    for(let frame=0;frame<=peak.duration*10;frame++){
      const time=frame/10;
      const view=renderer.seat(time,390,760,state);
      assert.ok(view.lowCamera&&view.distance===0);
      assert.ok(Math.hypot(...view.target.map((v,i)=>v-previous.target[i]))<.11);
      const side=renderer.seat(time,1200,780,{...state,harbour:true});
      assert.deepEqual(view.target,side.target);
      assert.ok(side.c>.8);
      assert.ok([side.sp,side.cp,view.s,view.c].every(Number.isFinite));
      previous=view;
    }
  }
});

test('Speed changes integrate continuously even when retargeted during a ramp',()=>{
  const clock=peak.playback(0,1);
  clock.change(5,4);
  assert.equal(clock.sample(5).elapsed,5);
  assert.ok(Math.abs(clock.sample(5.85).elapsed-(5+.85*2.5))<1e-9);
  clock.change(7,.5);
  const middle=clock.sample(7.4);
  assert.ok(middle.rate>.5&&middle.rate<4);
  clock.change(7.4,2);
  assert.deepEqual(clock.sample(7.4),middle);
  assert.equal(clock.sample(9).rate,2);
});

test('Normal passenger journeys follow the cable at up to six horizontal metres per second',()=>{
  assert.ok(Math.abs(peak.journey-294)<1);
  assert.ok(Math.abs(peak.scheduleTime(peak.journey)-peak.duration)<1e-8);
  const renderer=peak.renderer(()=>0,()=>{});
  for(const index of [0,1]){
    const eye=t=>renderer.seat(peak.scheduleTime(t),390,760,{index,yaw:0,pitch:0}).target;
    let previous=eye(0),max=0,velocity=0;
    for(let i=1;i<=Math.ceil(peak.journey*10);i++){
      const next=eye(i/10);
      velocity=Math.hypot(next[0]-previous[0],next[2]-previous[2])/.0022;
      if(i===1)assert.equal(velocity,0);
      max=Math.max(max,velocity);
      previous=next;
    }
    assert.equal(velocity,0);
    assert.ok(max>5.9&&max<6.01,String(max));
  }
});

test('Next-stop voice clips use the correct station in both directions and leave time at 4×',()=>{
  for(const stations of [[1,2,3,4,5],[4,3,2,1,0]]){
    for(const i of stations){
      const slots=(lang,rate)=>Array.from(peak.callSlots(i,lang,rate));
      assert.deepEqual(slots('en',1),[i*2.5,15+i*2.5]);
      assert.deepEqual(slots('zh-CN',2),[i*2.5,30+i*2.5]);
      assert.deepEqual(slots('en',4),[15+i*2.5]);
      assert.deepEqual(slots('zh-HK',4),[i*2.5]);
      assert.deepEqual(slots('zh-CN',4),[30+i*2.5]);
    }
  }
});
