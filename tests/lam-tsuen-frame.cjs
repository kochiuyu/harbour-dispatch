const assert=require('node:assert/strict');
const {test}=require('node:test'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const registry=require('../dist/territory-detail.js');
const id='outdoor-lam-tsuen-country-park',name='Lam Tsuen Country Park',source=fs.readFileSync(path.join(__dirname,'../dist/play.js'),'utf8');
const park=registry.places.find(e=>e.name===name);
test('Lam Tsuen keeps its chart and first-person defaults with a separate verified exterior frame',()=>{
 assert.deepEqual([park.point,park.detailZoom,park.bearing,park.tilt],[[-11760,-3144],4.2,270,73]);
 assert.deepEqual(park.orbitView,{point:[-8370,-2610],zoom:2.8,bearing:300,tilt:55});
});
test('Lam Tsuen mode changes restore exact stock chart and first-person frames and keep manual pans',()=>{
 const a=source.indexOf('  function stockParkOrbit('), b=source.indexOf('    if(on)updateChartSurface(null);',a);
 assert.ok(a>=0&&b>a);
 const selectedPlace={name,x:50-11760/87,y:50-3144/58,zoom:6,detailZoom:4.2,bearing:270,tilt:73};
 const map={x:selectedPlace.x,y:selectedPlace.y,zoom:6,angle:0,tilt:73,onboard:null};
 const c=vm.createContext({map,selectedPlace,places:{[id]:selectedPlace},in3D:false,requestedDisplay:null,terrainHeading:270,HarbourTerritoryDetail:registry});
 const run=s=>vm.runInContext(s,c);
 const state=()=>[map.x,map.y,map.zoom,map.angle,map.tilt];
 run(source.slice(a,b)+'map.onboard=first&&on?{}:null;if(!on)map.angle=0;in3D=on;}');
 const stock=[selectedPlace.x,selectedPlace.y,6,0,73],ext=[50-8370/87,50-2610/58,2.8,300,55],fp=[selectedPlace.x,selectedPlace.y,4.2,270,73];
 run('display3D(true)');assert.deepEqual(state(),ext);
 run('display3D(true,null,true)');assert.deepEqual(state(),fp);
 run('display3D(true)');assert.deepEqual(state(),ext);
 run('display3D(false)');assert.deepEqual(state(),stock);
 run('map.x+=1;display3D(true)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,270,73]);
 run('display3D(false)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,0,73]);
});

{
  const id='outdoor-sai-kung-west-country-park-(wan-tsai-extension)';
  const name='Sai Kung West Country Park (Wan Tsai Extension)';
  const park=registry.places.find(e=>e.name===name);
  test('Wan Tsai keeps its chart and first-person defaults with a separate verified exterior frame',()=>{
   assert.deepEqual([park.point,park.detailZoom,park.bearing,park.tilt],[[14098,-3840],5,210,73]);
   assert.deepEqual(park.orbitView,{point:[14000,-3800],zoom:2.7,bearing:90,tilt:41});
  });
  test('Wan Tsai mode changes restore exact stock chart and first-person frames and keep manual pans',()=>{
   const a=source.indexOf('  function stockParkOrbit('), b=source.indexOf('    if(on)updateChartSurface(null);',a);
   assert.ok(a>=0&&b>a);
   const selectedPlace={name,x:50+14098/87,y:50-3840/58,zoom:6,detailZoom:5,bearing:210,tilt:73};
   const map={x:selectedPlace.x,y:selectedPlace.y,zoom:6,angle:0,tilt:73,onboard:null};
   const c=vm.createContext({map,selectedPlace,places:{[id]:selectedPlace},in3D:false,requestedDisplay:null,terrainHeading:210,HarbourTerritoryDetail:registry});
   const run=s=>vm.runInContext(s,c);
   const state=()=>[map.x,map.y,map.zoom,map.angle,map.tilt];
   run(source.slice(a,b)+'map.onboard=first&&on?{}:null;if(!on)map.angle=0;in3D=on;}');
   const stock=[selectedPlace.x,selectedPlace.y,6,0,73],ext=[50+14000/87,50-3800/58,2.7,90,41],fp=[selectedPlace.x,selectedPlace.y,5,210,73];
   run('display3D(true)');assert.deepEqual(state(),ext);
   run('display3D(true,null,true)');assert.deepEqual(state(),fp);
   run('display3D(true)');assert.deepEqual(state(),ext);
   run('display3D(false)');assert.deepEqual(state(),stock);
   run('map.x+=1;display3D(true)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,210,73]);
   run('display3D(false)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,0,73]);
  });
}

{
  const id='outdoor-tai-mo-shan-country-park';
  const name='Tai Mo Shan Country Park';
  const park=registry.places.find(e=>e.name===name);
  test('Tai Mo Shan lower park keeps its chart and first-person defaults with a separate verified exterior frame',()=>{
   assert.deepEqual([park.point,park.detailZoom,park.bearing,park.tilt],[[-10080,3335],4.2,60,76]);
   assert.deepEqual(park.orbitView,{point:[-10180,3395],zoom:8,bearing:34,tilt:56});
  });
  test('Tai Mo Shan lower park mode changes restore exact stock chart and first-person frames and keep manual pans',()=>{
   const a=source.indexOf('  function stockParkOrbit('), b=source.indexOf('    if(on)updateChartSurface(null);',a);
   assert.ok(a>=0&&b>a);
   const selectedPlace={name,x:50-10080/87,y:50+3335/58,zoom:6,detailZoom:4.2,bearing:60,tilt:76};
   const map={x:selectedPlace.x,y:selectedPlace.y,zoom:6,angle:0,tilt:76,onboard:null};
   const c=vm.createContext({map,selectedPlace,places:{[id]:selectedPlace},in3D:false,requestedDisplay:null,terrainHeading:60,HarbourTerritoryDetail:registry});
   const run=s=>vm.runInContext(s,c);
   const state=()=>[map.x,map.y,map.zoom,map.angle,map.tilt];
   run(source.slice(a,b)+'map.onboard=first&&on?{}:null;if(!on)map.angle=0;in3D=on;}');
   const stock=[selectedPlace.x,selectedPlace.y,6,0,76],ext=[50-10180/87,50+3395/58,8,34,56],fp=[selectedPlace.x,selectedPlace.y,4.2,60,76];
   run('display3D(true)');assert.deepEqual(state(),ext);
   run('display3D(true,null,true)');assert.deepEqual(state(),fp);
   run('display3D(true)');assert.deepEqual(state(),ext);
   run('display3D(false)');assert.deepEqual(state(),stock);
   run('map.x+=1;display3D(true)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,60,76]);
   run('display3D(false)');assert.deepEqual(state(),[selectedPlace.x+1,selectedPlace.y,6,0,76]);
  });
}
