const {test}=require('node:test');
const assert=require('node:assert/strict');
const {build,position}=require('../dist/regional-traffic.js');
const {nearby,regionalScale}=require('../dist/traffic.js');
const {places}=require('../dist/highways.js');
const data=require('../dist/highway-data.js');

function segment(points,overrides={}){
  return {road:0,rank:2,kind:'surface',paths:[points],traffic:3,oneway:true,...overrides};
}
test('two-way traffic keeps left and one-way traffic follows the mapped direction',()=>{
  const {lanes}=build([segment([[0,0],[700,0]],{oneway:false}),
    segment([[600,20],[0,20]],{road:1})],[['Test Road'],['Westbound']]);
  const [east,west,oneWay]=lanes.map(l=>position(l,100));
  assert.ok(east.z<0&&west.z>0);
  assert.equal(east.angle,0);assert.equal(west.angle,Math.PI);
  assert.equal(oneWay.x,500);assert.equal(oneWay.angle,Math.PI);
});
test('vehicles continue along a named road, cross a raised deck and disappear in a tunnel',()=>{
  const network=build([segment([[0,0],[500,0]]),
    segment([[500,0,0],[750,0,15],[1000,0,0]],{kind:'bridge'}),
    segment([[1000,0],[1500,0]],{kind:'tunnel'}),segment([[1500,0],[2000,0]]),
    segment([[0,100],[2000,100]],{road:1,traffic:0}),segment([[0,200],[2000,200]],{road:2,pending:true})],
    [['Example'],['Private'],['Scheduled']]);
  assert.equal(network.lanes.length,1);
  assert.equal(network.lanes[0].length,2000);
  assert.equal(position(network.lanes[0],750).rise,15);
  assert.ok(!network.nearby(1250,0,200,0).length);
  const frame=network.nearby(1000,0,1100,40);
  assert.ok(frame.some(v=>v.p.rise>0)&&frame.some(v=>v.p.x>1500));
  assert.ok(frame.every(v=>v.road===0&&!(v.p.x>1000&&v.p.x<1500)));
  const before=network.nearby(1000,0,1100,41),after=network.nearby(1000,0,1100,41.1);
  const same=after.find(v=>before.some(other=>other.id===v.id));
  const old=before.find(v=>v.id===same.id);
  assert.ok(Math.abs(same.p.x-old.p.x-network.lanes[0].speed*.1)<1e-6);
});
test('bus-only roads and closed loops keep the permitted vehicles and continuous motion',()=>{
  const a=segment([[0,0],[200,0],[300,100],[200,200],[0,200],[-100,100],[0,0]],{traffic:2});
  const network=build([a],[['Example loop']]);
  assert.ok(network.lanes[0].loop);
  const cars=network.nearby(100,100,400,0);
  assert.ok(cars.length&&cars.every(v=>v.kind==='bus'&&v.p.size===1));
});
test('named major roads across Hong Kong have local vehicles and a searchable place in both scripts',()=>{
  const roads=['nathan-road','queen-s-road-central','king-s-road','kwun-tong-road','argyle-street','heung-sze-wui-street',
    'science-park-road','castle-peak-road-yuen-long','lung-mun-road','south-lantau-road','clear-water-bay-road',
    'fan-kam-road','pok-fu-lam-road','tat-chee-avenue','tai-po-road-sha-tin','wan-po-road','po-tung-road','tin-shui-road'];
  for(const name of roads){
    const place=places['road-'+name];assert.ok(place,name);
    assert.ok(data.names[place.road].every(Boolean));
    const local=nearby((place.x-50)*87,(place.y-50)*58,900,30,place.road);
    assert.ok(local.some(v=>v.road===place.road),name);
    assert.ok(local.length<=160);
    assert.equal(new Set(local.map(v=>v.id)).size,local.length);
  }
  const counts=new Set(data.segments.map(s=>s.rank));
  assert.deepEqual([...counts].sort(),[0,1,2,3,4]);
  assert.equal(regionalScale(5,8),.24);
});

test('Waterloo flyover fits only the underlying Lung Cheung traffic symbols into the drawn gap',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../dist/harbour-orbit.js'),'utf8');
  const body=src.slice(src.indexOf('    function drawVehicle('),src.indexOf('    for(const v of HarbourTraffic.fleet)'));
  const model=require('../dist/traffic.js');
  const draw=new Function('HarbourTraffic','HarbourHighwayData','vehicleMesh','vertices',`
    const terrainHeight=()=>0,roadLift=.055,project=()=>[50,50,1],W=100,H=100,
      view={sp:.85},map={zoom:4},pixelsPerUnit=600,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    ${body}
    return drawVehicle;
  `);
  const roof=(v,p=v.p)=>{
    const vertices=[];
    draw(model,data,()=>Array(3).fill([0,model.models[v.kind].height*.022,0,1,1,1,0]).flat(),vertices)(v,p,p.rise*.022,true);
    return vertices[1];
  };
  const car=(time,id='5809-15')=>nearby(-2348,10085,1000,time).find(v=>v.id===id);
  const lower=car(6.23),upper=car(6.75,'5684-6');
  assert.equal(data.names[lower.road][0],'Lung Cheung Road');
  assert.equal(data.names[upper.road][0],'Waterloo Road');
  assert.ok(roof(lower)>.082&&roof(lower)<.082+.0079);
  assert.equal(roof(car(5)),roof(car(8)));
  assert.ok(roof(car(5))>.1);
  assert.ok(roof(upper)>.1+upper.p.rise*.022);
  assert.equal(roof(lower,{...lower.p,z:10150}),roof(car(5)));
});

test('Lung Cheung traffic masks match the actual straight, zero-rise flyover footprints',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../dist/harbour-orbit.js'),'utf8');
  const body=src.slice(src.indexOf('    function drawVehicle('),src.indexOf('    for(const v of HarbourTraffic.fleet)'));
  const spans=[...body.matchAll(/\[(-?\d+),(\d+),(-?\d+),(\d+),([\d.]+)\]/g)];
  assert.equal(spans.length,8);
  const {width}=require('../dist/highways.js');
  for(const match of spans){
    const [x,z,u,w,size]=match.slice(1).map(Number);
    assert.ok(data.segments.some(s=>s.kind==='bridge'&&Math.abs(width(s)-size)<1e-6&&
      s.paths.some(p=>p.length===2&&p[0][0]===x&&p[0][1]===z&&p[1][0]===u&&p[1][1]===w&&p.every(a=>a[2]===0))),match[0]);
  }
  const symbol=new Function('HarbourTraffic','HarbourHighwayData','vehicleMesh','vertices',`
    const terrainHeight=()=>0,roadLift=.055,project=()=>[50,50,1],W=100,H=100,
      view={sp:.85},map={zoom:4},pixelsPerUnit=600,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    ${body}
    return drawVehicle;
  `);
  const draw=(road,x,z,angle=0,rise=0)=>{
    const out=[],p={x,z,size:1,angle,rise};
    const mesh=[[-1,0],[1,0],[0,1]].flatMap(([u,w])=>[u*.022,.132,w*.022,1,1,1,0]);
    symbol(require('../dist/traffic'),data,()=>mesh,out)({road:data.names.findIndex(n=>n[0]===road),kind:'car'},p,rise*.022,true);
    assert.ok(out.every(Number.isFinite));
    return out;
  };
  const lower='Lung Cheung Road';
  for(const [x,z] of [[-4070,10332],[-1536,10297],[-629,10374]])assert.equal(draw(lower,x,z).length,0);
  assert.equal(draw('Tai Po Road',-4582,10334,1.34).length,0);
  assert.equal(draw('Nam Cheong Street',-4252,10381,-1.54).length,0);
  for(const [x,z] of [[-4853,10230],[-2060,10195],[52,10786]]){
    const h=draw(lower,x,z)[1];assert.ok(h>.082&&h<.085);
  }
  assert.ok(draw(lower,-4100,10332)[1]>.1&&draw(lower,-4040,10332)[1]>.1);
  assert.ok(draw('Nam Cheong Street',-4070,10332)[1]>.1);
  assert.ok(draw(lower,-4070,10332,0,1)[1]>.1);
  assert.ok(draw(lower,-116,10683)[1]>.1);
});

test('traffic depth transitions stay registered to the raised spans',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../dist/harbour-orbit.js'),'utf8');
  const {width}=require('../dist/highways.js');
  const matches=[...src.matchAll(/nearSpan\((-?\d+),(\d+),(-?\d+),(\d+),([\d.]+)\)/g)];
  assert.equal(matches.length,10);
  for(const match of matches){
    const [x,z,u,w,size]=match.slice(1).map(Number);
    assert.ok(data.segments.some(s=>s.kind==='bridge'&&Math.abs(width(s)-size)<1e-6&&
      s.paths.some(p=>p.some(([a,b],i)=>a===x&&b===z&&p[i+1]?.[0]===u&&p[i+1][1]===w))),match[0]);
  }
});
