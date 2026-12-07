const test=require('node:test');
const assert=require('node:assert/strict');
const rec=require('../dist/recreation-sites.js');
const art=require('../dist/urban-parks.js');
const ids=['tsim-sha-tsui-waterfront','east-coast-park-precinct','east-coast-boardwalk',
  'quarry-bay-promenade','kwun-tong-promenade','sheung-wan-promenade'];
const lines=(key,kind)=>rec.data[key].lines.filter(([k])=>k===kind).map(([,p])=>p);
const areas=(key,kind)=>rec.data[key].areas.filter(([k])=>k===kind);
function faces(key){
  const surfaces=[];
  art.parkLandmarks(key,rec.data[key],(p,c,lift)=>surfaces.push({p,c,lift}));
  return surfaces;
}
test('waterfront finders land within their mapped sites on both sides of the harbour',()=>{
  for(const key of ids){
    const {point:[x,z]}=rec.sites.find(s=>s.id===key);
    const [w,n,e,s]=rec.data[key].bounds;
    assert.ok(x>=w&&x<=e&&z>=n&&z<=s,key);
  }
  assert.equal(areas(ids[0],'water').length,2);
  assert.equal(rec.data[ids[1]].points.filter(([k])=>k==='shade-canopy').length,8);
  assert.equal(areas(ids[4],'fountain-bed').length,6);
  assert.equal(areas(ids[5],'pet-corner').length,1);
  assert.equal(lines(ids[3],'timber-walk').length,2);
});
test('the East Coast deck has two opening spans, joined lanes and separate shore approaches',()=>{
  const bridge=ids[2], site=rec.data[bridge], spans=lines(bridge,'opening-span');
  assert.equal(spans.length,2);
  const ends=lines(bridge,'boardwalk-deck').flatMap(path=>[path[0],path.at(-1)]).map(String);
  for(const span of spans){
    assert.ok(ends.includes(String(span[0]))&&ends.includes(String(span.at(-1))));
    const [[x,z],[X,Z]]=span;assert.ok(Math.hypot(X-x,Z-z)>12);
  }
  assert.ok(lines(bridge,'board-edge').length);
  assert.equal(rec.waterfrontFloor(site,()=>0)(0,0),3.5*.022);
  const shore=rec.data['north-point-boardwalk-link'];
  assert.equal(rec.waterfrontFloor(shore,()=>.16)(0,0),.16);
  assert.ok(shore.lines.length>10);
  assert.ok(faces(bridge).some(({p})=>p.some(([,h])=>h>1)));
  assert.ok(faces(bridge).some(({p})=>p.some(([,h])=>h<0)));
});
test('the Central event ground has the published site area, two gates and an open interior',()=>{
  const event=rec.data['central-harbourfront-event-space'];
  const ring=event.areas.find(([kind])=>kind==='event-paving')[1][0];
  const area=Math.abs(ring.slice(1).reduce((s,[x,z],i)=>s+ring[i][0]*z-x*ring[i][1],0))/2;
  assert.ok(area>36500&&area<37500);
  assert.equal(event.points.filter(([kind])=>kind==='event-gate').length,2);
  assert.ok(event.bounds[1]>16599,'wheel centre stays outside the event grounds');
  assert.ok(faces('central-harbourfront-event-space').every(({p})=>p.every(([,h])=>h<=2.2)));
});
test('The Peninsula keeps its south-facing court open, its rear tower and both rooftop helipads',()=>{
  const {building:b}=rec.data['peninsula-hong-kong'];
  function contains(r,x,z){
    let inside=false;
    for(let i=1;i<r.length;i++){
      const [a,c]=r[i-1],[d,f]=r[i];
      if((c>z)!==(f>z)&&x<(d-a)*(z-c)/(f-c)+a)inside=!inside;
    }
    return inside;
  }
  assert.equal(contains(b.heritage,-3367,15537),false);
  assert.ok(contains(b.heritage,-3401,15530)&&contains(b.heritage,-3335,15529));
  assert.ok(contains(b.tower,-3372,15482));
  assert.ok(contains(b.westPad,-3385,15484)&&contains(b.eastPad,-3358,15482));
  assert.equal(rec.mappedBuilding(-3370.68,15495.68,41.1),'heritage');
  assert.equal(rec.mappedBuilding(-3371.33,15482.58,116.8),'tower');
  assert.equal(rec.mappedBuilding(-3330,15482.58,116.8),null);
  const surfaces=[];
  const vm=require('node:vm'),fs=require('node:fs'),ctx=vm.createContext({});
  for(const script of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors'])
    vm.runInContext(fs.readFileSync(require.resolve('../dist/'+script+'.js'),'utf8'),ctx);
  const strips=vm.runInContext('HarbourOutdoors.strips',ctx);
  for(const key of ['heritage','tower'])rec.peninsulaBuilding(key,(p,c,m)=>surfaces.push({p,c,m}),strips);
  assert.ok(surfaces.every(({p})=>p.flat().every(Number.isFinite)));
  assert.ok(surfaces.some(({p})=>p.every(([,h])=>h===117.7)));
  assert.ok(surfaces.some(({m})=>m===5)&&surfaces.some(({m})=>m===6));
  let pads=0;rec.hotelPlan((r,c)=>{if(c==='#738c84')pads++});assert.equal(pads,2);
});
test('the museum hull follows the mapped ship and the Kwun Tong tower stands clear of the fountains',()=>{
  const k='quarry-bay-fireboat',hull=areas(k,'museum-fireboat')[0][1][0];
  assert.ok(rec.data[ids[3]].bounds[2]<Math.min(...hull.map(p=>p[0])));
  const red=faces(k).filter(({c})=>c==='#b7463a');
  for(const [x,z] of hull)assert.ok(red.some(({p})=>p.some(([X,h,Z])=>X===x&&Z===z&&h===4.5)));
  const tower=faces(ids[4]);
  assert.ok(tower.some(({p})=>p.some(([x,h,z])=>h>13&&Math.abs(x-1551)<6&&Math.abs(z-13941)<5)));
  for(const key of ids)assert.ok(faces(key).every(({p})=>p.flat().every(Number.isFinite)));
});
