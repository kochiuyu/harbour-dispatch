'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'), {resolve}=require('node:path');
const recreation=require('../dist/recreation-sites.js'), messages=require('../dist/zh.js');
const guide=require('../dist/mtr-guide.js'), packet=require('../dist/station-areas/station-8-12.json');
const id='lei-cheng-uk-han-tomb-museum-exhibition-hall';
test('a named trilingual 2D close-up identifies the modern exhibition hall, separately from the tomb',()=>{
  const matches=recreation.heritageSites.filter(s=>s.id===id);
  assert.equal(matches.length,1);
  const [s]=matches;
  assert.deepEqual(messages.filter(row=>row[0]===s.name),[[
    'Lei Cheng Uk Han Tomb Museum (Exhibition Hall)','李鄭屋漢墓博物館（展覽廳）','李郑屋汉墓博物馆（展览厅）'
  ]]);
  const details=messages.filter(row=>row[0]===s.detail);assert.equal(details.length,1);
  assert.match(details[0][0],/modern exhibition hall.*ancient tomb.*separate/i);
  assert.match(details[0][1],/現代展覽廳.*古墓及其保護上蓋不在/);
  assert.match(details[0][2],/现代展览厅.*古墓及其保护顶棚不在/);
  assert.deepEqual([s.point,s.zoom,s.chartOnly],[[-4579.5,10775.5],40,true]);
  const csw=guide.places['mtr-twl-csw'];assert.equal(csw.zoom,7);
  assert.deepEqual([s.detailZoom,s.bearing,s.tilt],[csw.detailZoom,csw.bearing,csw.tilt]);
  assert.equal(Object.hasOwn(recreation.data,id),false,'no new drawing/3D geometry');
});
test('the single original notched exhibition-hall path stays clear of a selected pin or label in 2D',()=>{
  const ring='M-4575,10768l-2,3 -2,-2 -3,5 -6,-5 -2,4 12,10 9,-10z';
  assert.equal(packet.chart.reduce((n,[,d])=>n+d.split(ring).length-1,0),1);
  assert.equal(packet.chart.filter(([style,d])=>style==='shatin-low'&&d.includes(ring)).length,1);
  const css=readFileSync(resolve(__dirname,'../dist/ui.css'),'utf8');
  const selector='[data-page="explorer"] .scene[data-north-place="'+id+'"][data-orbit="false"] #place-marker';
  assert.deepEqual(css.split('\n').filter(line=>line.includes('data-north-place="'+id+'"')),[selector+' { display:none }']);
});
