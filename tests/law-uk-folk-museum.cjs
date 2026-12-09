'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path');
const {createHash}=require('node:crypto');
const rec=require('../dist/recreation-sites.js'), rows=require('../dist/zh.js');
const view=require('../dist/flight-view.js');
const id='law-uk-folk-museum',site=rec.heritageSites.find(p=>p.id===id);
const file=p=>readFileSync(resolve(__dirname,'..',p));
const packet='dist/station-areas/station-10-14.json';
const shape='M3186,18926l5,8 4,-2 -2,-3 6,-5 2,3 4,-2 -6,-8z';
test('Law Uk adds one chart-only trilingual civic bookmark, not a 3D model',()=>{
  assert.equal(rec.heritageSites.filter(p=>p.id===id).length,1);
  assert.deepEqual([site.name,site.zoom,site.chartOnly],['Law Uk Folk Museum',view.maxParkChartZoom,true]);
  assert.ok(!Object.hasOwn(rec.data,id));
  assert.deepEqual(rows.filter(([en])=>en===site.name),[['Law Uk Folk Museum','羅屋民俗館','罗屋民俗馆']]);
  const descriptions=rows.filter(([en])=>en===site.detail);
  assert.equal(descriptions.length,1);
  assert.match(descriptions[0][0],/Hakka house.+separate building to the south/);
  assert.match(descriptions[0][1],/柴灣.+南面/);assert.match(descriptions[0][2],/柴湾.+南面/);
});
test('Law Uk reuses the one original station survey outline and locates the pin well inside it',()=>{
  const bytes=file(packet),survey=JSON.parse(bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'9e91016c32e8099598fcc6d3ffcc8e8ce39fe29a56fd7bb394296fe7357b30f3');
  assert.equal(survey.chart.reduce((n,row)=>n+row[1].split(shape).length-1,0),1);
  // Vertices from the original rounded stock path; there is no copied path in runtime code.
  const ring=[[3186,18926],[3191,18934],[3195,18932],[3193,18929],[3199,18924],[3201,18927],[3205,18925],[3199,18917]];
  const [x,z]=site.point;
  let inside=false,min=Infinity;
  ring.forEach(([a,b],j)=>{
    const [c,d]=ring[(j+1)%ring.length],dx=c-a,dz=d-b;
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    min=Math.min(min,Math.hypot(x-a-t*dx,z-b-t*dz));
  });
  assert.ok(inside&&min>3.25,{inside,min});
  const scoped=file('dist/ui.css').toString().split('\n').filter(l=>l.includes('data-north-place="'+id+'"'));
  assert.equal(scoped.length,2);assert.ok(scoped.every(l=>l.includes('[data-place-labels="on"]')));
  assert.ok(scoped.some(l=>l.includes('width:5px;height:5px')));assert.ok(scoped.some(l=>l.includes('bottom:clamp')));
});
