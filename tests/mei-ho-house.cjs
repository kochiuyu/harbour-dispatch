'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'), {resolve}=require('node:path');
const recreation=require('../dist/recreation-sites.js'), messages=require('../dist/zh.js');
const guide=require('../dist/mtr-guide.js'), packet=require('../dist/kowloon-buildings.json');
const id='mei-ho-house';

test('Mei Ho House is a trilingual, 2D-first close-up of the original H-shaped block',()=>{
  const found=recreation.heritageSites.filter(p=>p.id===id);assert.equal(found.length,1);
  const [s]=found;
  assert.deepEqual(messages.filter(row=>row[0]===s.name),[['Mei Ho House','美荷樓','美荷楼']]);
  const details=messages.filter(row=>row[0]===s.detail);assert.equal(details.length,1);
  assert.match(details[0][0],/parallel wings.*central link.*H-shaped outline/);
  assert.match(details[0][1],/H 字形.*樓翼在中段相連/);assert.match(details[0][2],/H 形.*楼翼在中部相连/);
  assert.deepEqual([s.point,s.zoom,s.chartOnly],[[-4202.6859845456975,11205.770183852917],40,true]);
  const station=guide.places['mtr-twl-ssp'];assert.equal(station.zoom,7);
  assert.deepEqual([s.detailZoom,s.bearing,s.tilt],[station.detailZoom,station.bearing,station.tilt]);
  assert.equal(Object.hasOwn(recreation.data,id),false,'no new geometry');
});
test('2D Mei Ho House retains the single surveyed Kowloon outline and leaves its central link visible',()=>{
  const ring='M-4190,11183l-8,-7 -33,40 3,2 -1,3 5,2 13,-15 2,2 3,-4 5,5 -15,18 3,5 2,-1 4,2 33,-40 -9,-6 -9,12 -8,-7z';
  assert.equal(packet.chart.reduce((n,[,d])=>n+d.split(ring).length-1,0),1);
  assert.equal(packet.chart.filter(([cls,d])=>cls==='shatin-low'&&d.includes(ring)).length,1);
  const css=readFileSync(resolve(__dirname,'../dist/ui.css'),'utf8');
  assert.deepEqual(css.split('\n').filter(s=>s.includes('data-north-place="'+id+'"')),[
    '[data-page="explorer"] .scene[data-north-place="'+id+'"][data-orbit="false"] #place-marker { display:none }'
  ]);
});
