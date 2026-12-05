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

test('both Chinese editions translate destinations, services and berth updates', () => {
  for(const lang of ['zh-HK','zh-CN'])for(const label of [
    ...Object.values(M.ports),...Object.values(M.types),...Object.values(M.services).map(r=>r.title),
    'Harbour traffic','Watch arrival','Watch departure','Terminal or marina','Ferry route','Vessel',
    'Alongside','Under way','Offshore','Arriving','Departing','Vessel movements are simulated.',
    'This high-speed ferry follows the mapped Sheung Wan–Macau route until it leaves the chart.','Timings are simulated.'
  ])assert.notEqual(phrase(label,lang),label,lang+' '+label);
});
