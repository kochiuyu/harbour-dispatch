const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const here=path.join(__dirname,'../dist/simulations/harbour-air-taxi');
const map=require(path.join(here,'airport-map.js'));
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(here,'airport-region.js'),'utf8'),ctx);
const region=ctx.window.AirportMarketRegion;
const grid={...region,samples:Buffer.from(region.heights,'base64')};
const leg=(from,to,departure,arrival,load)=>({from,to,departure,arrival,load});
const szx=leg('HKG','SZX',10,30,3),back=leg('SZX','HKG',40,60,0);
const mfm=leg('HKG','MFM',85,105,1),macauBack=leg('MFM','HKG',120,140,0);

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
