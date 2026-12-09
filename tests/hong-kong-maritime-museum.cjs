'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),{createHash}=require('node:crypto');
const rec=require('../dist/recreation-sites.js'),rows=require('../dist/zh.js'),marine=require('../dist/marine.js');
const id='hong-kong-maritime-museum',site=rec.heritageSites.find(x=>x.id===id);
const file=p=>readFileSync(resolve(__dirname,'..',p));
const pier8='M-4377,16481l8,-4 28,-65 -26,-11 -27,64 3,10z',pier7='M-4457,16362l-27,65 3,9 14,6 9,-5 27,-64z';
test('the museum bookmark is a localised Pier 8 2D view, separate from the Central Star Ferry pier',()=>{
  assert.equal(rec.heritageSites.filter(p=>p.id===id).length,1);
  assert.deepEqual([site.point,site.zoom,site.detailZoom,site.bearing,site.tilt,site.chartOnly],[[-4369,16441],24,7,12,50,true]);
  assert.equal(Object.hasOwn(rec.data,id),false);
  assert.deepEqual(rows.filter(([en])=>en===site.name),[['Hong Kong Maritime Museum','香港海事博物館','香港海事博物馆']]);
  const desc=rows.filter(([en])=>en===site.detail);
  assert.equal(desc.length,1);assert.match(desc[0][0],/Pier No\. 8.+No\. 7.+existing mapped outline/);
  assert.match(desc[0][1],/中環八號碼頭.+七號碼頭/);assert.match(desc[0][2],/中环八号码头.+七号码头/);
  assert.equal(marine.places['marine-central'].name,'Central Star Ferry Pier');
  assert.equal(marine.places['marine-central'].zoom,7);
});
test('the exact existing Pier 8 ring and neighboring Pier 7 ring both stay in the original CBD packet',()=>{
  const b=file('dist/cbd-buildings.json');
  assert.equal(createHash('sha256').update(b).digest('hex'),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  const {chart}=JSON.parse(b);
  for(const stock of [pier8,pier7]){
    assert.equal(chart.filter(([k,d])=>k==='shatin-low'&&d.includes(stock)).length,1);
    assert.equal(chart.reduce((n,[,d])=>n+d.split(stock).length-1,0),1);
  }
  const css=file('dist/ui.css').toString().split('\n').filter(l=>l.includes('data-north-place="'+id+'"'));
  assert.deepEqual(css,['[data-page="explorer"] .scene[data-north-place="'+id+'"][data-orbit="false"] #place-marker { display:none }']);
});
