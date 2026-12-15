const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const here=path.join(__dirname,'../dist/simulations/harbour-air-taxi');
const map=require(path.join(here,'airport-map.js'));
const windowView=require(path.join(here,'flight-window.js'));
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(here,'airport-region.js'),'utf8'),ctx);
const region=ctx.window.AirportMarketRegion;
const grid={...region,samples:Buffer.from(region.heights,'base64')};
const leg=(from,to,departure,arrival,load)=>({from,to,departure,arrival,load});
const szx=leg('HKG','SZX',10,30,3),back=leg('SZX','HKG',40,60,0);
const mfm=leg('HKG','MFM',85,105,1),macauBack=leg('MFM','HKG',120,140,0);

test('the air taxi lifts and settles vertically at both ends of each leg',()=>{
  for (const l of [szx,back,mfm,macauBack]) {
    const origin=map.pointOnLeg(l,0,grid), rising=map.pointOnLeg(l,.18,grid);
    const landing=map.pointOnLeg(l,.82,grid), destination=map.pointOnLeg(l,1,grid);
    assert.equal(rising.x,origin.x);assert.equal(rising.z,origin.z);assert.ok(rising.h>origin.h);
    assert.equal(landing.x,destination.x);assert.equal(landing.z,destination.z);assert.ok(landing.h>destination.h);
    assert.equal(map.flightProfile(.5).phase,'cruise');
  }
});

test('the close-up follows paid bookings, empties at turnaround and ends with the return',()=>{
  for (const load of [1,2]) {
    const legs=[{...szx,load},back];
    const at=t=>windowView.sceneAt(t,legs,map.flightProfile);
    assert.equal(at(szx.departure-windowView.boardingMinutes).onboard,0);
    assert.equal(at(9.9).onboard,load);
    assert.equal(at(10).phase,'liftOff');assert.equal(at(10).lift,0);
    assert.equal(at(20).onboard,load);assert.equal(at(29).phase,'landing');
    assert.equal(at(30).onboard,load);assert.equal(at(30).phase,'disembarking');
    assert.equal(at(39.9).onboard,0);assert.equal(at(50).onboard,0);
    assert.equal(at(60).phase,'parked');assert.equal(at(60).at,'HKG');
    assert.equal(at(30).position,at(40).position);
  }
});

test('on both routes the empty aircraft turns during the vertical lift and travels back through the scenery',()=>{
  for (const [out,home] of [[szx,back],[mfm,macauBack]]) {
    const at=minute=>windowView.sceneAt(minute,[out,home],map.flightProfile);
    const outbound=t=>at(out.departure+t*(out.arrival-out.departure));
    const returning=t=>at(home.departure+t*(home.arrival-home.departure));
    assert.equal(outbound(.5).heading,0);
    assert.equal(at(out.arrival).heading,0);
    assert.equal(returning(0).position,1);
    assert.equal(returning(.04).heading,0);
    const pivot=returning(.115);
    assert.ok(pivot.lift>0 && Math.abs(pivot.heading-Math.PI/2)<1e-8);
    assert.equal(pivot.position,1);
    assert.equal(returning(.19).heading,Math.PI);
    let previous=0;
    for(let i=0;i<=100;i++){
      const frame=returning(i/100);
      assert.ok(frame.heading>=previous && frame.heading-previous<.32);
      if(frame.heading<Math.PI) assert.equal(frame.position,1);
      previous=frame.heading;
    }
    assert.ok(returning(.25).position>returning(.75).position);
    assert.ok(Math.abs(returning(.75).position-outbound(.25).position)<1e-8);
    assert.equal(at(home.arrival).position,0);
    assert.equal(at(home.arrival).heading,Math.PI);
    assert.equal(returning(.5).onboard,0);
  }
});

test('the one aircraft waits at the actual airport, flies each selected leg and stays at HKG after minute 180',()=>{
  const input=[macauBack,szx,mfm,back],legs=map.schedule(input);
  assert.deepEqual(legs,[szx,back,mfm,macauBack]);
  assert.equal(input[0],macauBack);
  for(const [minute,at] of [[0,'HKG'],[9,'HKG'],[30,'SZX'],[39,'SZX'],[60,'HKG'],[105,'MFM'],[140,'HKG'],[194,'HKG']]){
    assert.deepEqual(map.flightAt(minute,legs),{at});
  }
  for(const [minute,flight,t] of [[10,szx,0],[20,szx,.5],[50,back,.5],[95,mfm,.5],[130,macauBack,.5]]){
    assert.deepEqual(map.flightAt(minute,legs),{leg:flight,fraction:t});
  }
  assert.deepEqual(map.flightAt(100,[]),{at:'HKG'});
  assert.deepEqual(map.schedule([leg('HKG','fake',10,20,1),leg('HKG','SZX',5,5,0)]),[]);
});

test('both directed tracks meet sourced airports exactly and place the plane on the displayed track',()=>{
  for(const l of [szx,back,mfm,macauBack]){
    const start=map.pointOnLeg(l,0,grid),end=map.pointOnLeg(l,1,grid);
    for(const [p,code] of [[start,l.from],[end,l.to]]){
      const airport=map.airports[code];
      assert.equal(p.x,airport.x);assert.ok(Math.abs(p.z-airport.z)<1e-9);
      assert.ok(Math.abs(p.h-map.elevation(grid,airport.x,airport.z))<1e-8);
    }
    const p=map.pointOnLeg(l,.5,grid);
    assert.equal(p.h-map.elevation(grid,p.x,p.z),760);
  }
  assert.notDeepEqual(map.pointOnLeg(szx,.5,grid),map.pointOnLeg(back,.5,grid));
});

test('offline region covers all three airports and contains estuary water and mountain relief',()=>{
  assert.match(grid.image,/^data:image\/webp;base64,/);
  assert.equal(Buffer.from(grid.image.split(',')[1],'base64').subarray(8,12).toString(),'WEBP');
  assert.equal(grid.samples.length,grid.n*grid.n);
  for(const a of Object.values(map.airports)){
    assert.ok(a.x>=grid.left && a.x<=grid.left+grid.width);
    assert.ok(a.z>=grid.top && a.z<=grid.top+grid.width);
    assert.ok(map.elevation(grid,a.x,a.z)<15);
  }
  assert.equal(map.elevation(grid,-50000,10000),0);
  assert.ok(map.elevation(grid,-8227,2777)>750,'Tai Mo Shan has relief on the regional grid');
  const km=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)/1000;
  assert.ok(Math.abs(km(map.airports.HKG,map.airports.SZX)-38.06)<.1);
  assert.ok(Math.abs(km(map.airports.HKG,map.airports.MFM)-37.83)<.1);
});

test('the estuary label stays on the phone stage and clear of the aircraft',()=>{
  const english={width:150,height:16}, chinese={width:42,height:16};
  const cases=[
    {name:'short Shenzhen before a fare',w:390,h:190,pair:['HKG','SZX'],label:english},
    {name:'tall Shenzhen in flight',w:390,h:520,pair:['HKG','SZX'],label:english,along:.4},
    {name:'short Traditional Chinese',w:390,h:190,pair:['HKG','SZX'],label:chinese},
    {name:'tall Simplified Chinese',w:390,h:520,pair:['HKG','SZX'],label:chinese,along:.4},
    {name:'short Macau',w:390,h:190,pair:['HKG','MFM'],label:english},
    {name:'tall Macau',w:390,h:520,pair:['HKG','MFM'],label:english,along:.45}
  ];
  for (const c of cases) {
    const cam=map.camera(c.w,c.h,{mode:'2d',angle:0},c.pair);
    const [ex,ey]=cam.project(-50700,10000);
    const box={x:ex-c.label.width/2,y:ey-c.label.height,width:c.label.width,height:c.label.height};
    const place=c.along==null
      ? map.airports.HKG
      : map.pointOnLeg({from:'HKG',to:c.pair[1],load:2},c.along,grid);
    const [px,py]=cam.project(place.x,place.z,place.h||0);
    const fitted=map.fitWaterLabel(box,{w:c.w,h:c.h},{x:px,y:py,r:24});
    assert.ok(fitted.x>=8,c.name+' left '+fitted.x.toFixed(1));
    assert.ok(fitted.x+c.label.width<=c.w-8,c.name+' right '+(fitted.x+c.label.width).toFixed(1));
    assert.ok(fitted.y>=8&&fitted.y+c.label.height<=c.h-8,c.name+' vertical');
    const nx=Math.max(fitted.x,Math.min(px,fitted.x+c.label.width));
    const ny=Math.max(fitted.y,Math.min(py,fitted.y+c.label.height));
    assert.ok(Math.hypot(nx-px,ny-py)>=23.5,c.name+' aircraft gap');
    for (const code of c.pair) {
      const [x,y]=cam.project(map.airports[code].x,map.airports[code].z);
      assert.ok(x>8&&x<c.w-8&&y>8&&y<c.h-8,code+' stays framed on '+c.name);
    }
  }
  const cam=map.camera(341,180,{mode:'2d',angle:0},['HKG','MFM']);
  const [ex,ey]=cam.project(-50700,10000);
  const box={x:ex-75,y:ey-16,width:150,height:16};
  const [px,py]=cam.project(map.airports.HKG.x,map.airports.HKG.z);
  const panel={x:160,y:8,w:170,h:42};
  const fitted=map.fitWaterLabel(box,{w:341,h:180},{x:px,y:py,r:24},panel);
  assert.ok(fitted.x>=8&&fitted.x+150<=341-8,'Macau label stays inside the short stage');
  assert.ok(fitted.x+150<=panel.x||fitted.y>=panel.y+panel.h||fitted.y+16<=panel.y,'Macau label stays clear of the mode row');
});

test('a trip pair frames those two airports and the default camera still frames all three',()=>{
  const pair=map.camera(390,280,{mode:'2d',angle:0},['HKG','SZX']);
  for (const code of ['HKG','SZX']) {
    const [x,y]=pair.project(map.airports[code].x,map.airports[code].z);
    assert.ok(x>24&&x<366&&y>28&&y<252,code+' '+x.toFixed(1)+','+y.toFixed(1));
  }
  const macau=pair.project(map.airports.MFM.x,map.airports.MFM.z);
  assert.ok(macau[0]<0||macau[0]>390||macau[1]<0||macau[1]>280,'Macau stays outside a Shenzhen trip frame');
  const all=map.camera(390,280,{mode:'2d',angle:0});
  for (const code of ['HKG','SZX','MFM']) {
    const [x,y]=all.project(map.airports[code].x,map.airports[code].z);
    assert.ok(x>12&&x<378&&y>16&&y<264,code);
  }
});

test('chart preserves equal metre scales and oblique projections respond to orbit and real elevation',()=>{
  for(const [w,h] of [[300,280],[760,440],[1100,440]]){
    const flat=map.camera(w,h,{mode:'2d',angle:30});
    const a=flat.project(0,0),b=flat.project(1000,0),c=flat.project(0,1000);
    assert.ok(Math.abs((b[0]-a[0])-(c[1]-a[1]))<1e-10);
    for(let angle=0;angle<360;angle+=30){
      const oblique=map.camera(w,h,{mode:'3d',angle});
      for(const [code,airport] of Object.entries(map.airports)){
        const [x,y]=oblique.project(airport.x,airport.z);
        assert.ok(x>12&&x<w-12&&y>16&&y<h-16,code);
        const sky=oblique.project(airport.x,airport.z,500);
        assert.ok(sky[1]<y);
      }
    }
  }
});
test('aerial close-up follows projected travel in both directions without drifting in a hover',()=>{
  for(const [out,home] of [[szx,back],[mfm,macauBack]]) {
    for(const mode of ['2d','3d']) {
      const cam=map.camera(390,520,{mode,angle:30},[out.from,out.to]);
      for(const l of [out,home]) {
        const at=t=>map.pointOnLeg(l,t,grid);
        const pose=t=>map.flightPose(cam,at(t),out,0);
        assert.deepEqual(pose(0),pose(.15));
        assert.deepEqual(pose(.85),pose(1));
        for(const t of [.22,.35,.5,.65,.78]) {
          const a=at(t),b=at(t+.005);
          const start=cam.project(a.x,a.z),end=cam.project(b.x,b.z);
          const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
          const p=map.flightPose(cam,a,out,angle*180/Math.PI), q=pose(t+.005);
          assert.ok(Math.abs(p.bearing-Math.atan2(q.y-p.y,q.x-p.x))<1e-9);
          // Check compass quadrants midway. The curved Shenzhen return starts slightly west.
          if(mode==='2d' && t===.5) {
            assert.equal(Math.sign(q.x-p.x),l===out?-1:1);
            assert.equal(Math.sign(q.y-p.y),(l===out?-1:1)*(out===szx?1:-1));
          }
        }
      }
    }
  }
});
