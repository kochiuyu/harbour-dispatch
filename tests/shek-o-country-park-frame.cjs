'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto'),{horizonFrame}=require('../dist/flight-view.js');
const read=f=>readFileSync(resolve(__dirname,'..',f));
const {places}=require('../dist/territory-detail.js');
const park=places.find(p=>p.name==='Shek O Country Park');
const id='outdoor-shek-o-country-park';
const digest=b=>createHash('sha256').update(b).digest('hex');
test('Shek O changes only the external 3D camera, not the chart, trails or terrain',()=>{
  assert.deepEqual([park.point,park.bearing,park.tilt,park.detailZoom,park.groundMetres],[[4647,23980],195,73,4.4,290]);
  assert.deepEqual(park.orbitView,{point:[3700,21800],zoom:7,bearing:70,tilt:66});
  assert.equal(digest(require('./helpers/pre-shek-o-frame.cjs')(read('dist/territory-detail.js'))),'fa991bf4ae2aa0106b3e298ed677f796c0d537a6a36271cf1e4322aafb989c67');
  // After removing the Shek O camera edit, the dispatch script is the phone Simple coast release.
  assert.equal(digest(require('./helpers/pre-shek-o-frame.cjs').runtime(read('dist/play.js'))),'5feacb8cbc948f2271baa1847f9f4c3d534b9719c0a9c6aa25a5c67e5b7962e6');
  assert.equal(digest(read('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.match(read('bake_detail.py').toString(),/bearing=195, detail_zoom=4\.4,\n[^\n]+\n\s+orbit_view=dict\(point=\[3700, 21800\], zoom=7, bearing=70, tilt=66\)/);
});
test('the stock external preset preserves the original first-person view, chart and manual panning',()=>{
  const play=read('dist/play.js').toString();
  const body=play.slice(play.indexOf('  function stockParkOrbit('),play.indexOf('    if(on)updateChartSurface(null);'));
  assert.ok(body.startsWith('  function stockParkOrbit('));
  const point={name:park.name,x:50+4647/87,y:50+23980/58,zoom:6,bearing:195,tilt:73,detailZoom:4.4};
  const chart={x:point.x,y:point.y,zoom:6,angle:0,tilt:73,onboard:null};
  const ctx=vm.createContext({map:{...chart},in3D:false,requestedDisplay:null,terrainHeading:195,
    places:{[id]:point},selectedPlace:point,HarbourTerritoryDetail:{places}});
  vm.runInContext(body+'map.onboard=first&&on?{}:null; if(!on)map.angle=0; in3D=on;}',ctx);
  const current=()=>[ctx.map.x,ctx.map.y,ctx.map.zoom,ctx.map.angle,ctx.map.tilt];
  const stock=[chart.x,chart.y,6,0,73], orbit=[50+3700/87,50+21800/58,7,70,66];
  const run=script=>vm.runInContext(script,ctx);
  run('display3D(true)');assert.deepEqual(current(),orbit);
  run('display3D(true,null,true)');assert.deepEqual(current(),[chart.x,chart.y,4.4,195,73]);
  run('display3D(false)');assert.deepEqual(current(),stock);
  run('map.x+=1; display3D(true)');assert.deepEqual(current(),[chart.x+1,chart.y,6,195,73]);
  run('display3D(false)');assert.deepEqual(current(),[chart.x+1,chart.y,6,0,73]);
});
test('both official Dragon’s Back reference peaks move from behind the view into the camera frame',()=>{
  // LandsD Hong Kong GeoInfo Map HK1980 references; AFCD identifies both ends of the named ridge.
  const peaks=[[4006,22010],[3782,21309]];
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
    const [x,z]=point.map(m=>m*.022);
    return {...horizonFrame([x,ground(x,z)+3.4,z],153/zoom,Math.cos(bearing*rad),Math.sin(bearing*rad),extent,ground,(90-tilt)*rad),tilt};
  }
  function screen(f,[east,south],aspect){
    const x=east*.022,z=south*.022,y=ground(x,z);
    const [tx,ty,tz]=f.target,dx=x-tx,dy=y-ty,dz=z-tz;
    const across=dx*f.c+dz*f.s,near=-dx*f.s+dz*f.c,depth=f.distance-near*f.cp-dy*f.sp;
    return [.5+across*.78/depth,.52+.05*f.tilt/80+(near*f.sp-dy*f.cp)*.78*aspect/depth,depth];
  }
  const old=camera(park.point,park.detailZoom,park.bearing,park.tilt);
  const {point,zoom,bearing,tilt}=park.orbitView,next=camera(point,zoom,bearing,tilt);
  for(const aspect of [360/473,1107/473]){
    for(const peak of peaks)assert.ok(screen(old,peak,aspect)[2]<0);
    const points=peaks.map(p=>screen(next,p,aspect));
    for(const [x,y,depth] of points)assert.ok(x>.18&&x<.8&&y>.39&&y<.65&&depth>0,JSON.stringify({x,y,depth}));
    assert.ok(Math.abs(points[0][0]-points[1][0])>.4);
  }
});
