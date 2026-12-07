const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../dist/marine.js');
const art = require('../dist/marine-art.js');
const {phrase} = require('../dist/language.js');
const distance = (a,b) => Math.hypot(a.x-b[0],a.z-b[1]);

test('all terminal choices resolve to mapped infrastructure and an appropriate vessel', () => {
  assert.equal(Object.keys(M.ports).length,14);
  assert.equal(Object.keys(M.services).length,11);
  assert.deepEqual(Object.keys(M.types),['ferry','cargo','cruise','yacht']);
  for(const [type,port] of Object.entries(M.defaults)){
    const p=M.places['marine-'+type];
    assert.equal(p.port,port);
    assert.equal(M.services[p.service].type,type);
  }
  for(const [id,features] of Object.entries(M.data.facilities)){
    assert.ok(features.length>0 && features.every(([,closed,p])=>p.length>=(closed?4:2)),id);
    for(const r of M.byPort(id)){
      const p=M.places['marine-'+id+'-'+r.key],berth=M.berth(r,id);
      assert.ok(distance({x:(p.x-50)*87,z:(p.y-50)*58},berth)<.01);
      if(r.key==='sheung-wan')assert.deepEqual(r.stops,['sheung-wan']);
      else assert.equal(r.type==='ferry',r.stops.length===2);
    }
  }
  assert.equal(M.byPort('tst').length,2);
  assert.equal(M.data.ferries['tolo-kaito'].length>5,true);
  assert.ok(M.data.water.length>0 && M.data.water.every(r=>r[0].length>=4));
});

test('every berth sits on the water side of the terrain shoreline', () => {
  const terrain=require('../dist/terrain-data.json'),cells=Buffer.from(terrain.cells,'base64');
  for(const r of Object.values(M.services))for(const port of r.stops){
    const [x,z]=M.berth(r,port);
    const u=(x*.022-terrain.x0)/terrain.step,v=(z*.022-terrain.z0)/terrain.step;
    const i=Math.floor(u),j=Math.floor(v);
    let coast=0;
    for(const dx of [0,1])for(const dz of [0,1]){
      const weight=(1-Math.abs(u-i-dx))*(1-Math.abs(v-j-dz));
      coast+=weight*(cells[4*(i+dx+terrain.cols*(j+dz))+2]-128)*2;
    }
    assert.ok(coast<0,port+' coast distance '+coast);
  }
});

test('arrival and departure previews converge smoothly on the selected berth', () => {
  for(const r of Object.values(M.services)){
    const at=t=>M.state(r,t-r.offset);
    for(const port of r.stops){
      const arrival=M.cue(r,port,'arrival'),departure=M.cue(r,port,'departure');
      const p=at(arrival),dock=at(arrival+8),start=at(departure+2);
      assert.equal(p.status,'Arriving',r.key);
      assert.equal(dock.status,'Alongside');
      assert.equal(dock.port,port);
      assert.equal(dock.speed,0);
      assert.equal(start.status,'Departing');
      assert.equal(start.port,port);
      assert.equal(dock.opacity,1);
      assert.ok(distance(dock,M.berth(r,port))<.001);
      assert.ok(at(arrival+6).speed<p.speed);
      assert.ok(at(departure+4).speed>start.speed);
      for(const t of [arrival+7,departure+1.5]){
        const before=at(t-.001),after=at(t+.001);
        assert.ok(distance(before,[after.x,after.z])<.02);
        assert.ok(Math.cos(before.heading-after.heading)>.98);
      }
    }
    for(let t=0;t<r.period;t+=.5){
      const p=at(t);
      assert.ok(Number.isFinite(p.x+p.z+p.heading+p.speed));
      assert.ok(p.opacity>=0 && p.opacity<=1);
      if(p.status==='Offshore')assert.equal(p.opacity,0);
    }
  }
});

test('each 3D vessel has a distinct finite mesh and the cargo yards have cranes and stacks', () => {
  const counts=new Set();
  for(const type of Object.keys(M.types)){
    const r=M.services[M.places['marine-'+type].service],p=M.state(r,r.dwell+2-r.offset);
    let faces=0,blocks=0;
    art.ship(p,1,{face(vertices,colour){faces++;assert.ok(vertices.flat().every(Number.isFinite));assert.ok(colour.startsWith('#'))},
      block(frame,...args){blocks++;assert.ok(frame(0,0,0).every(Number.isFinite));assert.ok(args.slice(0,6).every(Number.isFinite))}});
    assert.ok(faces>=10 && blocks>=2);
    counts.add(faces+':'+blocks);
  }
  assert.equal(counts.size,4);
  for(const boats of Object.values(art.moorings))assert.ok(boats.length>=3 && boats.every(p=>p.speed===0));
  for(const y of Object.values(art.yards))assert.ok(y.cranes.length>=3 && y.boxes.length>10);
});

test('Victoria Harbour shores and the Sheung Wan Macau ferry stay on mapped water', () => {
  const shores=M.data.shores.areas;
  const counts=shores.reduce((map,[kind])=>(map[kind]=(map[kind]||0)+1,map),{});
  assert.ok(counts.pier>=12&&counts.park>=8&&counts.breakwater>=4);
  assert.match(M.data.shores.source,/OpenStreetMap/);
  const near=(kind,x,z,r)=>shores.some(([k,rings])=>k===kind&&rings[0].some(([a,b])=>(a-x)**2+(b-z)**2<=r*r));
  assert.ok(near('pier',-4367,16401,50),'Central Pier 8');
  assert.ok(near('park',-3638,15686,80),'Tsim Sha Tsui Promenade');
  assert.ok(near('park',-7703,16540,80),'Belcher Bay Promenade');
  assert.ok(near('park',1912,14213,120),'Kwun Tong Promenade');
  const r=M.services['sheung-wan'];
  assert.equal(r.type,'ferry');
  assert.equal(r.title,'Sheung Wan ↔ Macau');
  assert.equal(M.ports['sheung-wan'],'Hong Kong-Macau Ferry Terminal');
  assert.notEqual(r.key,'kai-tak');
  const end=r.outbound.points.at(-1);
  assert.ok(end[0]<-20000&&end[0]>-43500&&end[1]<34800,'offshore end stays on the chart');
  const offshore=M.state(r,r.dwell+r.out+1-r.offset);
  assert.equal(offshore.status,'Offshore');
  assert.equal(offshore.opacity,0);
  const coast=require('../dist/coast.js');
  const rings=coast.rings();
  function land(x,z){
    let hit=false;
    for(const pts of rings){
      let inside=false;
      for(let i=1;i<pts.length;i++){
        const [a,b]=pts[i-1],[c,d]=pts[i];
        if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
      }
      if(inside)hit=!hit;
    }
    return hit;
  }
  for(let i=1;i<r.outbound.points.length;i++){
    const a=r.outbound.points[i-1],b=r.outbound.points[i];
    for(const t of [0,.5,1])assert.equal(land(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),false);
  }
});

function ringArea(pts){
  let area=0;
  for(let i=1;i<pts.length;i++)area+=pts[i-1][0]*pts[i][1]-pts[i][0]*pts[i-1][1];
  if(pts[0][0]!==pts.at(-1)[0]||pts[0][1]!==pts.at(-1)[1])area+=pts.at(-1)[0]*pts[0][1]-pts[0][0]*pts.at(-1)[1];
  return Math.abs(area)/2;
}
function ringContains(x,z,pts){
  let inside=false;
  for(let i=1;i<pts.length;i++){
    const [x0,z0]=pts[i-1],[x1,z1]=pts[i];
    if((z0>z)!==(z1>z)&&x<(x1-x0)*(z-z0)/(z1-z0)+x0)inside=!inside;
  }
  return inside;
}

test('cargo ports keep their ships and add mapped land on both Kwai Tsing shores', () => {
  assert.equal(Object.keys(M.ports).length,14);
  assert.equal(Object.keys(M.services).length,11);
  assert.equal(M.services['kwai-tsing'].type,'cargo');
  assert.equal(M.services['kwai-tsing'].length,194);
  assert.equal(M.services['kwai-tsing'].width,31);
  assert.deepEqual(M.berth(M.services['kwai-tsing'],'kwai-tsing'),[-8621,10021]);
  assert.equal(M.services['river-trade'].type,'cargo');
  assert.equal(M.services['river-trade'].length,81);
  assert.equal(M.services['river-trade'].width,15);
  assert.deepEqual(M.berth(M.services['river-trade'],'river-trade'),[-27748,8272]);
  assert.equal(M.services['sheung-wan'].type,'ferry');
  assert.equal(M.data.shores.areas.length,85);
  assert.equal(M.data.water.length,11);
  const kwai=M.data.facilities['kwai-tsing'];
  const yards=kwai.filter(([kind])=>kind==='yard');
  const quays=kwai.filter(([kind])=>kind==='quay');
  const buildings=kwai.filter(([kind])=>kind==='building');
  assert.equal(yards.length,2);
  assert.equal(quays.length,12);
  assert.equal(buildings.length,40);
  assert.ok(buildings.some(feature=>feature[3]?.length===1),'one mapped courtyard stays open');
  const yardArea=yards.reduce((sum,[, ,pts])=>sum+ringArea(pts),0);
  assert.ok(yardArea>3300000&&yardArea<3400000,yardArea);
  assert.ok(yards.some(([, ,pts])=>ringContains(-9373,10984,pts)),'Tsing Yi yard');
  assert.ok(yards.some(([, ,pts])=>ringContains(-7879,10541,pts)),'Kwai Chung yard');
  assert.ok(yards.some(([, ,pts])=>ringContains(-7674,12092,pts)),'southern Kwai Chung apron');
  assert.equal(yards.some(([, ,pts])=>ringContains(-9321,8769,pts)),false);
  assert.ok(quays.some(([, ,pts])=>pts[0][0]===-8495&&pts[0][1]===10153&&pts.length===6));
  for(const feature of kwai.concat(M.data.facilities['river-trade'])){
    const rings=[feature[2],...(feature[3]||[])];
    for(const ring of rings)for(const [x,z] of ring)assert.equal(x>=-8910&&z>=12756,false);
  }
  const river=M.data.facilities['river-trade'];
  assert.equal(river.length,2);
  assert.equal(river[0][0],'yard');
  assert.equal(river[0][1],true);
  assert.ok(Math.abs(ringArea(river[0][2])-1095868)<1);
  assert.deepEqual(river[1].slice(0,2),['quay',false]);
  assert.ok(river[1][2].length>=4);
  for(const key of ['kwai-tsing','river-trade']){
    const rings=M.data.facilities[key].filter(([kind,closed])=>kind==='yard'&&closed).map(feature=>feature[2]);
    const gear=art.yards[key];
    assert.ok(gear.cranes.length>=3&&gear.boxes.length>10);
    for(const point of gear.cranes.concat(gear.boxes.map(box=>box.point)))
      assert.equal(rings.some(pts=>ringContains(point[0],point[1],pts)),true,key);
  }
  assert.ok(art.yards['kwai-tsing'].cranes.some(([x])=>x<-9000),'a crane sits on the Tsing Yi yard');
});

test('the wheel chart draws the gondolas at their projected suspension points',()=>{
  const wheel=art.observationWheel,nodes=[];
  function element(tag,attrs){
    const node={tag,attrs,setAttribute(key,value){this.attrs[key]=value}};
    nodes.push(node);return node;
  }
  const draw=art.wheelPlan({},element,wheel);
  const cabins=nodes.filter(n=>n.attrs['data-wheel-cabin']!==undefined);
  assert.equal(cabins.length,42);
  const positions=()=>cabins.map(n=>Number(n.attrs.x)+Number(n.attrs.width)/2);
  const initial=positions();
  draw(5);
  const moved=positions();
  assert.notDeepEqual(moved,initial);
  const [deltaCos,sin]=wheel.turn(5);
  for(const [i,x] of moved.entries()){
    const a=i*2*Math.PI/wheel.gondolaCount;
    const expected=wheel.hangerRadius*((1+deltaCos)*Math.cos(a)-sin*Math.sin(a));
    assert.ok(Math.abs(x-expected)<.006);
  }
  draw(5);assert.deepEqual(positions(),moved);
});

test('Central and Western promenade paths, Tamar Park and the wheel outline stay on the island shore', () => {
  const paths=M.data.shores.paths;
  assert.ok(paths.length>=80&&paths.length<=180, paths.length);
  assert.ok(paths.every(([kind,line])=>kind==='path'&&line.length>=2));
  const parks=M.data.shores.areas.filter(([kind])=>kind==='park').map(([,rings])=>rings[0]);
  const edgeDistance=(x,z,pts)=>{
    if(ringContains(x,z,pts))return 0;
    let best=Infinity;
    for(let i=1;i<pts.length;i++){
      const [x0,z0]=pts[i-1],[x1,z1]=pts[i],dx=x1-x0,dz=z1-z0,den=dx*dx+dz*dz||1;
      const u=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/den));
      best=Math.min(best,Math.hypot(x-x0-u*dx,z-z0-u*dz));
    }
    return best;
  };
  for(const [name,x,z] of [
    ['Cadogan Street Promenade',-8260,16844],
    ['Belcher Bay Promenade',-7760,16606],
    ['Western Wholesale Food Market Section',-7000,16116],
    ['Sai Ying Pun Harbourfront Park',-6450,16030],
    ['Sheung Wan Section',-5638,16176],
    ['Central Pier Waterfront',-4682,16384],
    ['Central Harbourfront Event Space',-4296,16763],
    ['Central Section',-4002,16849],
    ['Tamar Park',-4040,17060],
    ['Observation Wheel site',-4404,16586]
  ]){
    const park=parks.find(ring=>ringContains(x,z,ring));
    assert.ok(park,name);
    const gap=Math.min(...paths.map(([,line])=>Math.min(...line.map(([a,b])=>edgeDistance(a,b,park)))));
    assert.ok(gap<=20,name+' path '+gap);
  }
  const footprint=parks.find(ring=>ringContains(-4406,16597,ring)&&ringArea(ring)<500);
  assert.ok(footprint&&footprint.length<=8,'wheel foundation retains its mapped corners');
  for(const [,line] of paths)for(const [x,z] of line){
    assert.ok(x>=-8600&&x<=-3600&&z>=15800&&z<=17450,x+','+z);
  }
  assert.match(M.data.shores.source,/Tamar Park/);
  assert.match(M.data.shores.source,/wheel foundation/);
  assert.equal(M.services['sheung-wan'].title,'Sheung Wan ↔ Macau');
  assert.equal(M.data.facilities['sheung-wan'].length,1);
  const {phrase}=require('../dist/language.js');
  assert.equal(phrase('Central and Western District Promenade','zh-HK'),'中西區海濱長廊');
  assert.equal(phrase('Central and Western District Promenade','zh-CN'),'中西区海滨长廊');
  assert.equal(phrase('Sai Ying Pun Harbourfront Park','zh-HK'),'西營盤海濱公園');
  assert.equal(phrase('Sai Ying Pun Harbourfront Park','zh-CN'),'西营盘海滨公园');
  assert.equal(phrase('Hong Kong Observation Wheel','zh-HK'),'香港摩天輪');
  assert.equal(phrase('Hong Kong Observation Wheel','zh-CN'),'香港摩天轮');
});

test('both Chinese editions translate destinations, services and berth updates', () => {
  for(const lang of ['zh-HK','zh-CN'])for(const label of [
    ...Object.values(M.ports),...Object.values(M.types),...Object.values(M.services).map(r=>r.title),
    'Harbour traffic','Watch arrival','Watch departure','Terminal or marina','Ferry route','Vessel',
    'Alongside','Under way','Offshore','Arriving','Departing','Vessel movements are simulated.',
    'Quays, yards and building outlines follow OpenStreetMap.','Building heights, cranes and container stacks are illustrative.',
    'This high-speed ferry follows the mapped Sheung Wan–Macau route until it leaves the chart.','Timings are simulated.'
  ])assert.notEqual(phrase(label,lang),label,lang+' '+label);
});

test('loaded ships remain in mapped water alongside each cargo quay, clear of the moving ship',()=>{
  const coast=require('../dist/coast.js').rings();
  const segmentDistance=([x,z],a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
  };
  const pathDistance=(pt,path)=>Math.min(...path.slice(1).map((p,i)=>segmentDistance(pt,path[i],p)));
  for(const [id,count] of [['kwai-tsing',5],['river-trade',3]]){
    const boats=art.cargoShips[id],r=M.services[id],quays=M.data.facilities[id].filter(f=>f[0]==='quay');
    assert.equal(boats.length,count);
    for(const p of boats){
      const pos=(u,v)=>[p.x+u*Math.cos(p.heading)-v*Math.sin(p.heading),p.z+u*Math.sin(p.heading)+v*Math.cos(p.heading)];
      const near=Math.min(...quays.map(q=>pathDistance(pos(0,0),q[2])));
      assert.ok(near>=p.width/2 && near<=p.width/2+9,id+' quay clearance');
      assert.equal(p.speed,0);assert.equal(p.type,'cargo');
      for(const u of [-p.length/2,0,p.length/2])for(const v of [-p.width/2,p.width/2]){
        const corner=pos(u,v);
        assert.equal(coast.filter(ring=>ringContains(...corner,ring)).length%2,0,id+' hull grounded');
        for(const track of [r.inbound,r.outbound])assert.ok(pathDistance(corner,track.points)>r.width/2+15,id+' fairway clearance');
      }
      assert.ok(boats.every(other=>other===p||Math.hypot(p.x-other.x,p.z-other.z)>(p.length+other.length)/2));
    }
  }
});

test('cargo bays occupy dry yards and leave quay basins and buildings clear',()=>{
  for(const [id,yard] of Object.entries(art.yards)){
    const ground=M.data.cargoScenery[id].ground,buildings=M.data.facilities[id].filter(f=>f[0]==='building');
    const inside=(pt,f)=>ringContains(...pt,f[2])&&!(f[3]||[]).some(h=>ringContains(...pt,h));
    assert.ok(yard.boxes.length>180);
    assert.equal(new Set(yard.boxes.map(b=>b.colour)).size,5);
    for(const {point:[x,z]} of yard.boxes){
      for(const u of [-12.2,12.2])for(const v of [-3.66,3.66]){
        const c=Math.cos(yard.angle),s=Math.sin(yard.angle),pt=[x+u*c-v*s,z+u*s+v*c];
        assert.ok(ground.some(f=>inside(pt,f)),id+' dry stack footprint');
        assert.ok(buildings.every(f=>!inside(pt,f)),id+' stack outside buildings');
      }
    }
    for(const p of art.cargoShips[id])assert.ok(ground.every(f=>!inside([p.x,p.z],f)),id+' open berth');
    assert.ok(art.cargoShips[id].every(p=>yard.cranes.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<p.length*.6)));
  }
  for(const lang of ['zh-HK','zh-CN']){
    const msg='Loaded ships stay at the quay while another cargo ship arrives or departs.';
    assert.notEqual(phrase(msg,lang),msg);
  }
});
