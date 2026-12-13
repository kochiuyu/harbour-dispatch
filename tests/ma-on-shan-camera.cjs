'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const file=p=>fs.readFileSync(path.join(root,p));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {horizonFrame}=require('../dist/flight-view');
const registry=require('../dist/territory-detail');
const park=registry.places.find(p=>p.name==='Ma On Shan Country Park');
const id='outdoor-ma-on-shan-country-park';

test('Ma On Shan retains its chart point and only the external park camera is new',()=>{
  assert.deepEqual({point:park.point,bearing:park.bearing,tilt:park.tilt,detailZoom:park.detailZoom,groundMetres:park.groundMetres},
    {point:[7549,3419],bearing:30,tilt:73,detailZoom:4.2,groundMetres:100});
  assert.deepEqual(park.orbitView,{point:[4900,4500],zoom:2.35,bearing:351,tilt:64});
  const manifest=require('./helpers/pre-kiu-tsui-tide-note.cjs').registry(require('./helpers/pre-shek-o-frame.cjs')(file('dist/territory-detail.js')));
  const added=','+JSON.stringify({orbitView:park.orbitView}).slice(1,-1);
  assert.equal(manifest.split(added).length,2);
  // Restore the independently tested Tai Mo Shan and Shek O revisions for this historical lock.
  const beforeTaiMoShan=manifest.replace(/("name":"Tai Mo Shan Country Park"[^{}]*?"tilt":)76(?=,)/,
    (_,prefix)=>prefix+'73');
  assert.equal(sha(beforeTaiMoShan.replace(added,'')),'e76d2bb3b72010bafb13bc55845256bcad8199096d3ef7c4eda711c2c0c5a456');
  for(const [name,digest] of Object.entries({
    'dist/terrain-data.json':'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c',
    'dist/outdoor-data.js':'87d6c3822bef54c1641ae9bb2635014cfe384ec1e3c4bd930ad7912630c9aa31',
    'dist/harbour-orbit.js':'fb56d3a6da5df8b8edda5cabbf75adb6209677011ffd9520ea6f0ce56578748d',
    'dist/outdoors.js':'4505da13c57a2a57f682dd97b0b8199212e52cd270987f84db600cd18b1acdb3',
    'dist/ma-on-shan-buildings.json':'b0e2e5f28f0231e2135293678bfef65cf177fe741dac57df330d7823d766a185',
    'dist/highway-paths.js':'8018dc3de1ccdccd59fc421de60ebe97636600a3390301cccc64ad859d35bac7',
    'dist/mtr-data.js':'49b4c8f96106a0a60fe6f973ac4843a4c4c70ae1249201a888db34c61c0c9e76',
  }))assert.equal(sha(name==='dist/outdoors.js'?require('./helpers/pre-sheung-yiu.cjs')(file(name)):
    name==='dist/outdoor-data.js'?require('./helpers/pre-cuhk-water.cjs')(name,file(name)):
    name==='dist/harbour-orbit.js'?require('./helpers/pre-moonlit.cjs').restore(name,file(name)):file(name)),digest,name);
});

test('external view enters only from the stock park view and returns without moving a visitor’s own map',()=>{
  const play=file('dist/play.js').toString();
  const body=play.slice(play.indexOf('  function stockParkOrbit('),play.indexOf('    if(on)updateChartSurface(null);'));
  assert.ok(body.startsWith('  function stockParkOrbit('));
  assert.match(play,/\bconst parkFrame=stockParkOrbit\(in3D&&!map\.onboard\);\s+if\(parkFrame\)\{Object\.assign\(map,parkFrame\);terrainHeading=parkFrame\.angle}/);
  const point={x:50+7549/87,y:50+3419/58,zoom:6,bearing:30,tilt:73,detailZoom:4.2};
  const chart={x:point.x,y:point.y,zoom:6,angle:0,tilt:73,onboard:null};
  const scope=vm.createContext({map:{...chart},in3D:false,requestedDisplay:null,terrainHeading:30,
    places:{[id]:point},selectedPlace:point,HarbourTerritoryDetail:registry});
  vm.runInContext(body+'map.onboard=first&&on?{}:null; if(!on)map.angle=0; in3D=on;}',scope);
  const project=()=>[scope.map.x,scope.map.y,scope.map.zoom,scope.map.angle,scope.map.tilt];
  const expectOrbit=[50+4900/87,50+4500/58,2.35,351,64];
  const expectChart=[chart.x,chart.y,6,0,73];
  vm.runInContext('display3D(true)',scope); assert.deepEqual(project(),expectOrbit);
  vm.runInContext('display3D(true,null,true)',scope); assert.deepEqual(project(),[chart.x,chart.y,4.2,30,73]);
  vm.runInContext('display3D(true)',scope); assert.deepEqual(project(),expectOrbit);
  vm.runInContext('map.angle=-9; display3D(false)',scope); assert.deepEqual(project(),expectChart);
  // Orientation-only changes must not be treated as the external bookmark.
  vm.runInContext('display3D(true); map.angle=6; display3D(false); display3D(true)',scope);
  assert.deepEqual(project(),[expectOrbit[0],expectOrbit[1],2.35,6,64]);
  vm.runInContext('map.angle=351; map.tilt=59; display3D(false); display3D(true)',scope);
  assert.deepEqual(project(),[expectOrbit[0],expectOrbit[1],2.35,351,59]);
  vm.runInContext('map.angle=351; map.tilt=64; display3D(false); terrainHeading=48; display3D(true)',scope);
  assert.deepEqual(project(),[chart.x,chart.y,4.2,48,73]);
  vm.runInContext('map.angle=30; display3D(false)',scope); assert.deepEqual(project(),expectChart);
  vm.runInContext('map.x+=1; display3D(true)',scope); assert.deepEqual(project(),[chart.x+1,chart.y,6,30,73]);
  vm.runInContext('display3D(false)',scope); assert.deepEqual(project(),[chart.x+1,chart.y,6,0,73]);
  scope.selectedPlace={...point};
  Object.assign(scope.map,chart);
  vm.runInContext('display3D(true)',scope);
  assert.deepEqual(project(),[chart.x,chart.y,4.2,30,73]);
});

test('named ridge and Ngong Ping reference points fit with clear ground sight lines at desktop and phone',()=>{
  // Existing map summit points plus AFCD MOS/VW/101 and MOS/C/101, respectively.
  // https://portal.csdi.gov.hk/csdi-webpage/dataset/afcd_rcd_1635142967951_6079
  // https://data.gov.hk/en-data/dataset/hk-afcd-afcdlist-campsite/resource/ee9b5bc8-ee33-4f6c-b3a7-cd9df00b7a69
  const points=[[4931,2893],[4978,4255],[4981,4897],[4791,4741]];
  const data=require('../dist/terrain-data.json'),cells=Buffer.from(data.cells,'base64');
  const clamp=(x,max)=>Math.max(0,Math.min(max,x));
  const height=k=>.12+.029*cells.readUInt16LE(4*k)*clamp((cells[4*k+2]-128)/16,1);
  const ground=(x,z)=>{
    const col=clamp((x-data.x0)/data.step,data.cols-1.001),row=clamp((z-data.z0)/data.step,data.rows-1.001);
    const u=col%1,v=row%1,k=Math.floor(row)*data.cols+Math.floor(col);
    const [a,b,c,d]=[k,k+1,k+data.cols,k+data.cols+1].map(height);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  };
  const rad=Math.PI/180,extent=[data.x0+data.step,data.z0+data.step,data.x0+data.width-data.step,data.z0+data.depth-data.step];
  function camera(point,zoom,bearing,tilt){
    const [x,z]=point.map(m=>m*.022),c=Math.cos(bearing*rad),s=Math.sin(bearing*rad);
    return {...horizonFrame([x,ground(x,z)+3.4,z],153/zoom,c,s,extent,ground,(90-tilt)*rad),tilt};
  }
  const prior=camera(park.point,park.detailZoom,park.bearing,park.tilt);
  const preset=park.orbitView,next=camera(preset.point,preset.zoom,preset.bearing,preset.tilt);
  function project(f,[east,south],aspect){
    const x=east*.022,z=south*.022,y=ground(x,z);
    const [tx,ty,tz]=f.target,dx=x-tx,dy=y-ty,dz=z-tz;
    const across=dx*f.c+dz*f.s,near=-dx*f.s+dz*f.c,depth=f.distance-near*f.cp-dy*f.sp;
    return [.5+across*.78/depth,.52+.05*f.tilt/80+(near*f.sp-dy*f.cp)*.78*aspect/depth,depth];
  }
  for(const aspect of [1108/493,360/493]){
    assert.ok(project(prior,points[0],aspect)[0]<0);
    assert.ok(project(prior,points[2],aspect)[2]<0);
    for(const point of points){
      const [u,v,depth]=project(next,point,aspect);
      assert.ok(u>.15&&u<.85&&v>.12&&v<.88&&depth>1,JSON.stringify({u,v,depth,aspect,point}));
    }
  }
  const [tx,ty,tz]=next.target,eye=[tx-next.s*next.cp*next.distance,ty+next.sp*next.distance,tz+next.c*next.cp*next.distance];
  for(const [east,south] of points){
    const x=east*.022,z=south*.022,y=ground(x,z);
    const n=Math.ceil(Math.hypot(eye[0]-x,eye[2]-z)/.7);
    for(let i=1;i<n;i++){
      const t=i/n;
      assert.ok(ground(x+(eye[0]-x)*t,z+(eye[2]-z)*t)<y+(eye[1]-y)*t+.04,[east,south,i].join(','));
    }
  }
});
