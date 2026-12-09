'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f));
const {restore}=require('./helpers/pre-cwb-pingshan.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
test('Clear Water Bay 3D and Ping Shan 2D update only their exact source blocks',()=>{
 const guards={
  "dist/recreation-sites.js": "0639407eadad52ab92727a3b3c96a1bed5ab05d722637c0c9e1014265c31ec65",
  "dist/zh.js": "1710b5596e46e1ab5c4c63f6002ae7ab883b9d766631907be26fcddce07028db",
  "dist/ui.css": "66f40dfe13997e2dc2947260b1c79f15ef1abd9481d419fe1b8b787690b128df",
  "dist/play.js": "287f0909e3657a13ea3d53a8921ea43e92bafe4b999d9d8d486212f37678dfa5",
  "dist/territory-detail.js": "6e219e02706e2791192a654a424fc97a42e1e5c6ac80bcaf1612d34fa2405f29"
};
 for(const [f,d] of Object.entries(guards))assert.equal(sha(restore(f,read(f))),d);
});
test('Clear Water Bay keeps its 2D position and adds only the external camera',()=>{
 const p=require('../dist/territory-detail').places.find(p=>p.name==='Clear Water Bay Country Park');
 assert.deepEqual([p.point,p.bearing,p.tilt,p.detailZoom,p.groundMetres],[[9944,15992],15,73,4.4,90]);
 assert.deepEqual(p.orbitView,{point:[9200,15750],zoom:3.3,bearing:15,tilt:73});
 assert.match(read('bake_detail.py').toString(),/orbit_view=dict\(point=\[9200, 15750\], zoom=3.3, bearing=15, tilt=73\)/);
});
test('Ping Shan Tang Hall has one trilingual chart-only focus on its stock roof',()=>{
 const r=require('../dist/recreation-sites'), [p]=r.heritageSites.filter(p=>p.id==='ping-shan-tang-ancestral-hall');
 assert.deepEqual([p.name,p.point,p.zoom,p.chartOnly],['Tang Ancestral Hall (Ping Shan)',[-20195,-1096],40,true]);
 assert.equal(Object.hasOwn(r.data,p.id),false);
 assert.deepEqual(require('../dist/zh').filter(x=>x[0]===p.name),[[p.name,'屏山鄧氏宗祠','屏山邓氏宗祠']]);
 const stock='M-20208,-1105l-2,14 28,5 3,-14z';
 const {chart}=require('../dist/yuen-long-buildings.json');
 assert.equal(chart.reduce((n,[,s])=>n+s.split(stock).length-1,0),1);
});
