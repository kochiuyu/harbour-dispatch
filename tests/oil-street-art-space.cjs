'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'), {resolve}=require('node:path'),{createHash}=require('node:crypto');
const rec=require('../dist/recreation-sites.js'),rows=require('../dist/zh.js'),view=require('../dist/flight-view.js');
const id='oil-street-art-space',site=rec.heritageSites.find(p=>p.id===id);
const file=p=>readFileSync(resolve(__dirname,'..',p));
test('Oil Street is one close 2D-only Civic landmarks bookmark for the former clubhouse',()=>{
  assert.equal(rec.heritageSites.filter(p=>p.id===id).length,1);
  assert.deepEqual([site.name,site.zoom,site.chartOnly],['Oi! Oil Street Art Space (Former Clubhouse)',view.maxParkChartZoom,true]);
  assert.equal(Object.hasOwn(rec.data,id),false);
  assert.deepEqual(rows.filter(([en])=>en===site.name),[[site.name,'油街實現：舊會所','油街实现：旧会所']]);
  const desc=rows.filter(([en])=>en===site.detail);
  assert.equal(desc.length,1);assert.match(desc[0][0],/former yacht clubhouse.+annexes and newer buildings/);
  assert.match(desc[0][1],/原是遊艇會會所.+附樓/);assert.match(desc[0][2],/原是游艇会会所.+附楼/);
});
test('the measured clubhouse is the exact unchanged stock low-building ring',()=>{
  const bytes=file('dist/island-buildings.json');
  const polygon='M-1194,16215l12,10 21,-25 -2,-2 -2,2 -10,-8z';
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'4faa433ba8b2e64f734898c62e03c873252f29a608e8990060831cddf57e0daa');
  const {chart}=JSON.parse(bytes);
  assert.equal(chart.filter(([type,d])=>type==='shatin-low'&&d.includes(polygon)).length,1);
  assert.equal(chart.reduce((n,[,d])=>n+d.split(polygon).length-1,0),1);
  assert.deepEqual(site.point,[-1177.74,16208.57]);
  const css=file('dist/ui.css').toString().split('\n').filter(l=>l.includes('data-north-place="'+id+'"'));
  assert.deepEqual(css,['[data-page="explorer"] .scene[data-north-place="'+id+'"][data-orbit="false"] #place-marker { display:none }']);
});
