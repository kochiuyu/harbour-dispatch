const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {phrase}=require('../dist/language.js');

const dist=path.join(__dirname,'../dist');
const cable=require('../dist/ngong-ping-cable.js');
const sights=require('../dist/sights.js');
const detail=require('../dist/territory-detail.js');
const forbidden=/[強强]平/;

test('Ngong Ping 360 is one mapped gondola, not a second plateau roof or a cabin loop',()=>{
  assert.equal(cable.way,26351045);
  assert.equal(cable.cabins,false);
  assert.equal(cable.missing.length,0);
  assert.deepEqual(cable.routes.map(route=>route.id),[6587868,6587869]);
  assert.equal(cable.title,'Ngong Ping 360');
  assert.equal(cable.hk,'昂坪360');
  assert.equal(cable.cn,'昂坪360');
  assert.equal(cable.cables.length,1);
  assert.equal(cable.segments,14);
  assert.equal(cable.cables[0].length,15);
  assert.deepEqual(cable.cables[0][0],[-31237,19774]);
  assert.deepEqual(cable.cables[0].at(-1),[-27409,16029]);
  assert.equal(cable.clearance[0],6);
  assert.equal(cable.clearance.at(-1),6);
  assert.equal(cable.pylons.length,9);
  assert.equal(cable.rollers.length,2);
  assert.equal(cable.terminals.length,2);
  assert.equal(cable.angles.length,2);
  assert.deepEqual(cable.pylons.map(pylon=>[pylon.ref,pylon.height]),[
    ['7',46],['6',27],['5',44],['4',49],['3',17],['2B',50],['',null],['2A',21],['1',37]
  ]);
  const unnamed=cable.cables[0].findIndex(point=>point[0]===-28034&&point[1]===15891);
  assert.ok(cable.clearance[unnamed]>21&&cable.clearance[unnamed]<50);
  assert.deepEqual(cable.terminals.map(stop=>stop.osm),[26321659,103947139]);
  assert.deepEqual(cable.angles.map(stop=>stop.osm),[102141136,107670304]);
  assert.deepEqual(cable.skipped.map(item=>item.osm),[849352499,849353851]);
  assert.equal(cable.titleNode,5093611288);
  assert.equal(cable.place&&cable.place.osm,10092247248);
  assert.equal(cable.place.name,'Ngong Ping');
  assert.doesNotMatch(JSON.stringify(cable),forbidden);
  const site=sights.sites['ngong-ping'];
  assert.deepEqual(site.cables,[]);
  assert.deepEqual(site.pylons,[]);
  assert.equal(sights.cables.length,2);
  const survey=detail.surveys.find(row=>row.name==='ngong-ping');
  assert.equal(survey.roofs,173);
  assert.equal(survey.paths,136);
  assert.ok(!detail.surveys.some(row=>row.name==='lantau'||row.name==='ngong-ping-cable'));
});

test('the cable is tied to the Ngong Ping and Tung Chung viewpoints and keeps sourced names',()=>{
  const labels=[cable.lineName,...cable.terminals.map(stop=>stop.name),...cable.angles.map(stop=>stop.name),
    ...cable.rollers.map(stop=>stop.name),cable.place.detail,cable.tungChungDetail,sights.places['ngong-ping'].detail];
  for(const label of labels){
    assert.doesNotMatch(label,forbidden);
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(label,lang),label);
  }
  assert.equal(phrase('Ngong Ping Cable Car Terminal','zh-HK'),'昂坪纜車站');
  assert.equal(phrase('Ngong Ping Cable Car Terminal','zh-CN'),'昂坪缆车站');
  assert.equal(phrase('Tung Chung Cable Car Terminal','zh-HK'),'東涌纜車站');
  assert.equal(phrase('Tung Chung Cable Car Terminal','zh-CN'),'东涌缆车站');
  assert.equal(phrase('Airport Island Angle Station','zh-CN'),'机场岛转向站');
  assert.equal(phrase('Nei Lak Shan Angle Station','zh-HK'),'彌勒山轉向站');
  assert.equal(phrase('Nei Lak Shan Angle Station','zh-CN'),'弥勒山转向站');
  assert.equal(phrase(cable.place.name,'zh-HK'),'昂坪');
  assert.equal(phrase(cable.place.name,'zh-CN'),'昂坪');
  const buddha=sights.sites['ngong-ping'].stops.find(stop=>stop.id==='buddha').point;
  const [tx,tz]=cable.terminals.find(stop=>stop.id==='ngong-ping-terminal').point;
  assert.ok(Math.hypot(tx-buddha[0],tz-buddha[1])<700);
  assert.ok(Math.hypot(cable.place.point[0]-tx,cable.place.point[1]-tz)<400);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','ngong-ping-cable','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  const town=outdoors.places['outdoor-ngong-ping'];
  assert.equal(town.name,'Ngong Ping');
  assert.equal(town.detail,cable.place.detail);
  const chung=outdoors.places['outdoor-tung-chung'];
  assert.equal(chung.detail,cable.tungChungDetail);
  const [cx,cz]=cable.terminals.find(stop=>stop.id==='tung-chung-terminal').point;
  assert.ok(Math.hypot((chung.x-50)*87-cx,(chung.y-50)*58-cz)<800);
  const nei=cable.angles.find(stop=>stop.id==='nei-lak-shan').point;
  const [left,top,right,bottom]=detail.surveys.find(row=>row.name==='ngong-ping').bounds;
  assert.ok(nei[0]<left||nei[0]>right||nei[1]<top||nei[1]>bottom);
});

test('the overlay is a versioned script and does not add moving cabins',()=>{
  const hosted=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  const offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  const raw=fs.readFileSync(path.join(dist,'ngong-ping-cable.js'),'utf8').replace(/\r\n/g,'\n');
  const version=createHash('sha256').update(raw).digest('hex').slice(0,12);
  assert.match(hosted,new RegExp('src="ngong-ping-cable\\.js\\?v='+version+'"'));
  assert.ok(hosted.indexOf('ngong-ping-cable.js')<hosted.indexOf('sight-view.js'));
  assert.ok(hosted.indexOf('ngong-ping-cable.js')<hosted.indexOf('outdoors.js'));
  assert.ok(!hosted.includes('lantau-buildings'));
  assert.ok(offline.includes('const HarbourNgongPingCable='));
  assert.equal(offline.includes('gh-pages'),false);
  const root=fs.readFileSync(path.join(dist,'../index.html'),'utf8');
  const release=createHash('sha256').update(hosted).digest('hex').slice(0,12);
  assert.match(root,new RegExp('dist/\\?v='+release));
  const view=fs.readFileSync(path.join(dist,'sight-view.js'),'utf8');
  assert.match(view,/if\(id!=='ocean-park'\)return/);
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  const drawer=orbit.slice(orbit.indexOf('function drawNgongPingCable'),orbit.indexOf('function cableCars'));
  assert.match(drawer,/cable\.cabins/);
  assert.doesNotMatch(drawer,/HarbourSights\.cabins/);
  const positions=[];
  sights.cabins(52,(line,n,i,u,x,z)=>positions.push([x,z]));
  assert.equal(positions.length,36);
});

test('the Lantau terrain pass draws both ends and skips remote cameras',()=>{
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  const draw=orbit.slice(orbit.indexOf('function drawNgongPingCable'),orbit.indexOf('function cableCars'));
  const emitted={blocks:0,pads:0,spans:0};
  const ctx=vm.createContext({HarbourNgongPingCable:cable,map:{zoom:3},view:{distance:12,f:600,target:[0,0,0]},
    terrainHeight:()=>1,local:()=>null,block:()=>emitted.blocks++,vertices:[],data:{},
    HarbourRoadMesh:{appendSurface:()=>emitted.pads++},ribbon:(a,b)=>{
      assert.ok([...a,...b].every(Number.isFinite));
      emitted.spans++;
    }});
  const render=vm.runInContext('('+draw+')',ctx);
  assert.equal(render(),false);
  for(const {point:[x,z]} of cable.terminals){
    ctx.view.target=[x*.022,1,z*.022];
    assert.equal(render(),true);
  }
  assert.equal(emitted.blocks,2*2*cable.pylons.length);
  assert.equal(emitted.pads,2*cable.angles.length);
  assert.ok(emitted.spans>=2*4*cable.segments);
});

test('cable labels survive finder changes and follow the proportional rotated chart',()=>{
  const nodes=new Map();
  const element=()=>({style:{},children:[],append(...items){this.children.push(...items)},
    insertBefore(){},querySelector(){return null},setAttribute(){},replaceChildren(){this.children=[]}});
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
  const ctx=vm.createContext({HarbourNgongPingCable:cable,HarbourSights:{sites:{},bounds:{}},
    HarbourNorth:{frame:[-49000,-29000,30000,26500]},document:{getElementById:get,createElement:element,createElementNS:element}});
  const guide=vm.runInContext(fs.readFileSync(path.join(dist,'sight-view.js'),'utf8')+'\ncreateSightGuide',ctx)({dataset:{}},element(),()=>{});
  const flight=require('../dist/flight-view.js');
  const station=cable.terminals[0];
  for(const [width,height,angle] of [[900,400,32],[360,500,77]]){
    guide.select(null);
    const pose={x:50+station.point[0]/87,y:50+station.point[1]/58,zoom:1,lift:0};
    const frame=flight.mapCamera(pose,0,{...pose,angle,zoom:3},width,height);
    guide.setChart(frame);guide.layoutCable(width,height,frame.project);
    const pin=get('sight-labels').children.find(node=>node.textContent===station.name);
    assert.ok(pin&&!pin.hidden);
    const [x,y]=frame.project(...station.point);
    assert.ok(Math.abs(parseFloat(pin.style.left)+36-x)<.001);
    assert.ok(Math.abs(parseFloat(pin.style.top)+20-y)<.001);
  }
  assert.match(fs.readFileSync(path.join(dist,'play.js'),'utf8'),/sightGuide\.layoutCable\(w,h,project\)/);
});
