'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{readFileSync}=require('node:fs'),{resolve}=require('node:path'),vm=require('node:vm');
const read=f=>readFileSync(resolve(__dirname,'..',f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const {restore}=require('./helpers/pre-aberdeen-kom-tong.cjs');
test('the scoped new map edits restore to the exact released assets',()=>{
 const expected={
  "dist/recreation-sites.js": "8a1b850b9a691c991c7f8d332c43840946278560e8104e00031aac4ed475d4a7",
  "dist/zh.js": "f11428724e7a4c415bb7bc1bd0effd14061876bf3702c4e744d3a441dc69d792",
  "dist/ui.css": "9e2d3e9b8ddaa18c3d8875bf3746600936fac351153fb04aa9d8fd574a8dd0e2",
  "dist/territory-detail.js": "6d2b1fdbcd184374366980f315684bd99f3dd69ca0f79323327c4b613caaab2c",
  "dist/play.js": "f3b2e2198e3b580661d7c95d282175b1c0549926b2bcf909e07f76193b4e4da7"
};
 for(const [f,d] of Object.entries(expected))assert.equal(hash(restore(f,read(f))),d);
});
test('the Aberdeen camera is a distinct external-only preset; its chart location and ground are untouched',()=>{
 const p=require('../dist/territory-detail').places.find(x=>x.name==='Aberdeen Country Park');
 assert.deepEqual([p.point,p.bearing,p.tilt,p.detailZoom,p.groundMetres],[[-4577,20070],345,73,4.3,90]);
 assert.deepEqual(p.orbitView,{point:[-3810,19860],zoom:4.3,bearing:345,tilt:73});
 assert.match(read('bake_detail.py').toString(),/orbit_view=dict\(point=\[-3810, 19860\], zoom=4\.3, bearing=345, tilt=73\)/);
});
test('Aberdeen preserves its stock chart, first person, and a manual pan',()=>{
 const places=require('../dist/territory-detail').places;
 const id='outdoor-aberdeen-country-park',play=read('dist/play.js').toString();
 const body=play.slice(play.indexOf('  function stockParkOrbit('),play.indexOf('    if(on)updateChartSurface(null);'));
 assert.ok(body.startsWith('  function stockParkOrbit('));
 const point={name:'Aberdeen Country Park',x:50-4577/87,y:50+20070/58,zoom:6,bearing:345,tilt:73,detailZoom:4.3};
 const chart={x:point.x,y:point.y,zoom:6,angle:0,tilt:73,onboard:null};
 const c=vm.createContext({map:{...chart},in3D:false,requestedDisplay:null,terrainHeading:345,places:{[id]:point},selectedPlace:point,HarbourTerritoryDetail:{places}});
 const run=s=>vm.runInContext(s,c),state=()=>[c.map.x,c.map.y,c.map.zoom,c.map.angle,c.map.tilt];
 run(body+'map.onboard=first&&on?{}:null; if(!on)map.angle=0; in3D=on;}');
 const stock=[chart.x,chart.y,6,0,73], next=[50-3810/87,50+19860/58,4.3,345,73];
 run('display3D(true)');assert.deepEqual(state(),next);
 run('display3D(true,null,true)');assert.deepEqual(state(),[chart.x,chart.y,4.3,345,73]);
 run('display3D(false)');assert.deepEqual(state(),stock);
 run('map.x+=1; display3D(true)');assert.deepEqual(state(),[chart.x+1,chart.y,6,345,73]);
 run('display3D(false)');assert.deepEqual(state(),[chart.x+1,chart.y,6,0,73]);
});
test('Kom Tong Hall is separately searchable and uses its exact stock roof only in 2D',()=>{
 const r=require('../dist/recreation-sites'),[p]=r.heritageSites.filter(v=>v.id==='kom-tong-hall');
 assert.deepEqual([p.name,p.point,p.zoom,p.chartOnly],['Kom Tong Hall (Dr Sun Yat-sen Museum)',[-5531,16966],40,true]);
 assert.equal(Object.hasOwn(r.data,p.id),false);
 assert.deepEqual(require('../dist/zh').filter(v=>v[0]===p.name),[[p.name,'甘棠第（孫中山紀念館）','甘棠第（孙中山纪念馆）']]);
 const raw='M-5527,16984l14,-15 -10,-11 -8,-5 -6,0 -3,3 -5,-2 -5,4 4,4 -1,2 5,4 2,-2 6,6 -1,1 -5,-4 -2,2z';
 const c=require('../dist/cbd-buildings.json').chart;
 assert.equal(c.reduce((n,[,d])=>n+d.split(raw).length-1,0),1);
 assert.ok(c.some(([label,d])=>label==='shatin-low'&&d.includes(raw)));
});
