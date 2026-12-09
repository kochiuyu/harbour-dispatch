'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto'), {readFileSync}=require('node:fs'), {resolve}=require('node:path');
const load=p=>readFileSync(resolve(__dirname,'..',p));
const hash=v=>createHash('sha256').update(v).digest('hex');
const before=require('./helpers/pre-kiu-tsui-tide-note.cjs');
const {places}=require('../dist/territory-detail.js');
const {phrase}=require('../dist/language.js');
// AFCD identifies the connection as exposed only at low tide, not a permanent walkway.
// https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_cou/cou_vis_cou_kt/cou_vis_cou_kt.html
test('Kiu Tsui describes the low-tide landform in all three languages without promising crossing conditions',()=>{
  const park=places.filter(p=>p.name==='Kiu Tsui Country Park');
  assert.equal(park.length,1);
  const {point,bearing,tilt,detailZoom,groundMetres,detail,hk,cn}=park[0];
  assert.deepEqual({point,bearing,tilt,detailZoom,groundMetres},{point:[9134,7626],bearing:165,tilt:73,detailZoom:5.2,groundMetres:50});
  assert.deepEqual([detail,hk,cn],["The tombolo between Sharp Island and Kiu Tau is exposed only at low tide. This map does not show live tide or crossing conditions.", "連接橋咀洲與橋頭的連島沙洲只在低潮時露出水面。本地圖不顯示即時潮汐或通行情況。", "连接桥咀洲与桥头的连岛沙洲只在低潮时露出水面。本地图不显示实时潮汐或通行情况。"]);
  assert.equal(phrase(detail,'zh-HK'),hk);
  assert.equal(phrase(detail,'zh-CN'),cn);
  const rendered=detail+' The ground at the marker is about 50 m above sea level.';
  assert.equal(phrase(rendered,'zh-HK'),hk+'標記所在位置的地面海拔約為 50 米。');
  assert.equal(phrase(rendered,'zh-CN'),cn+'标记所在位置的地面海拔约为 50 米。');
  const bake=load('bake_detail.py').toString();
  assert.ok(bake.includes('elif area["id"] == "kiu-tsui":'));
  for(const note of [detail,hk,cn]) assert.ok(bake.includes(note));
});
test('only the caption changes; the coast and terrain model remain byte-identical',()=>{
  assert.equal(hash(before.registry(require('./helpers/pre-shek-o-frame.cjs')(load('dist/territory-detail.js')))),'39537028e3befe63e7ac1a755cad5367917e8782f22c22396dfc58e8b2e5b0c9');
  assert.equal(hash(load('dist/coast-data.js')),'3cd836e1842988b6dfb782f08bdc193f79cb88d7afe11a21844ed45dba5ce793');
  assert.equal(hash(load('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});
