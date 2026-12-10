'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{readFileSync}=require('node:fs'),{resolve}=require('node:path');
const read=f=>readFileSync(resolve(__dirname,'..',f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const {restore}=require('./helpers/pre-wan-chai-yuk-hui.cjs');
const id='wan-chai-yuk-hui-temple';
const stock='M-3138,17965l-3,0 1,-2 -31,-4 -5,12 8,1 -2,11 14,2 3,-15 12,2z';
const r=require('../dist/recreation-sites'),tr=require('../dist/zh');
test('Wan Chai has exactly one chart-only Finder entry, without invented geometry or 3D',()=>{
 const entries=r.heritageSites.filter(v=>v.id===id);assert.equal(entries.length,1);const p=entries[0];
 assert.deepEqual([p.name,p.point,p.zoom,p.detailZoom,p.bearing,p.tilt,p.chartOnly],['Wan Chai Yuk Hui Temple (Pak Tai Temple)',[-3157,17972],40,5,15,47,true]);
 assert.equal(Object.hasOwn(r.data,id),false);assert.equal(Object.hasOwn(p,'orbitView'),false);
 assert.equal(require('../dist/cbd-buildings.json').chart.reduce((n,[,d])=>n+d.split(stock).length-1,0),1);
});
test('Unobstructed labels and localized text distinguish the real building from monument extent',()=>{
 const p=r.heritageSites.find(x=>x.id===id);
 assert.deepEqual(tr.filter(x=>x[0]===p.name),[[p.name,'灣仔玉虛宮（北帝廟）','湾仔玉虚宫（北帝庙）']]);
 const row=tr.filter(x=>x[0]===p.detail);assert.equal(row.length,1);
 assert.match(p.detail,/not the full declared monument boundary/);assert.match(row[0][1],/並非整個法定古蹟範圍/);
 const css=read('dist/ui.css').toString().split('\n').filter(x=>x.includes(id));
 assert.equal(css.length,2);for(const row of css) assert.ok(row.includes('[data-orbit="false"] #place-marker'));
});
test('Only the four anchored source insertions; legacy changes and all other landmarks restore exactly',()=>{
 for(const [f,want] of Object.entries({
  "dist/play.js": "eb41f39d0074bcfa314f6778c6f8b145542a377a8d8e2abcdaf5a90264ae498a",
  "dist/ui.css": "cd814d1f9564743bd753bbdef26c574a82b14e24b9291bcf693246c312ca3cc8",
  "dist/zh.js": "f4b7d5aed816dab33d56dd833c5108cd65ae5f45184308cb752f074edb5b584b",
  "dist/recreation-sites.js": "2879b11a5036a148f1362b41c048ec24113e42f15a0259686370f886fabe2764"
}))assert.equal(hash(restore(f,require('./helpers/pre-lam-tsuen-frame.cjs').restore(f,read(f)))),want,f);
});
test('Both map pages and the root link have content-current asset tags',()=>{
 for(const f of ['dist/index.html','dist/explore.html'])for(const name of ['zh.js','recreation-sites.js','ui.css','play.js']){
   const stamp=hash(read('dist/'+name)).slice(0,12);assert.equal(read(f).toString().split(name+'?v='+stamp).length,2,f+' '+name);
 }
 assert.equal(read('index.html').toString().split('dist/?v='+hash(read('dist/index.html')).slice(0,12)).length,3);
});

test('only the two named Wan Chai close-ups bypass automatic phone coast framing; reset still works',()=>{
 const fn=read('dist/play.js').toString().split('function framePhoneCoast(){')[1].split('function framePhoneFlight(){')[0];
 assert.match(fn,/if\(!phoneCoastLock\|\|!phoneSimpleDesk\(\)\|\|flying\|\|map\.onboard\)return;/);
 assert.deepEqual([...fn.matchAll(/if\(scene\.dataset\.northPlace==='([^']+)'\)return;/g)].map(m=>m[1]).sort(),['blue-house-wan-chai','wan-chai-yuk-hui-temple']);
 assert.equal((fn.match(/scene\.dataset\.northPlace/g)||[]).length,2);
 assert.match(read('dist/play.js').toString(),/function resetMap\(\)[\s\S]*?phoneCoastLock=true;/);
});
