'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path');
const site=require('../dist/tang-chung-ling-ancestral-hall.js'),{phrase}=require('../dist/language.js');
const read=p=>readFileSync(resolve(__dirname,'..',p),'utf8');
const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
  const [nextX,nextZ]=ring[(i+1)%ring.length];return sum+x*nextZ-z*nextX;
},0))/2;
test('Tang Chung Ling preserves both independently surveyed footprints, not a monument parcel or an inferred plan',()=>{
  const {survey,place}=site;
  assert.deepEqual(survey.map(({oid,csuid,area,baseMPD,topMPD,stamp})=>[oid,csuid,area,baseMPD,topMPD,stamp]),[
    [230301,'3378339803T20050430',131.564,21,27,'2011-02-07'],
    [230302,'3379439778T20050430',404.496,21,29.6,'2011-01-26']
  ]);
  assert.deepEqual(survey.map(x=>x.outline),[
    [[-5333.61,-6929.48],[-5336.79,-6937.41],[-5322.40,-6943.07],[-5319.27,-6935.17]],
    [[-5319.93,-6894.63],[-5329.46,-6919.07],[-5315.17,-6924.66],[-5305.48,-6900.33]]
  ]);
  for(const row of survey)assert.ok(Math.abs(area(row.outline)-row.area)<.2);
  // A centroid or area match alone would not catch a path filling the gap.
  assert.ok(Math.min(...survey[1].outline.map(p=>p[1]))-Math.max(...survey[0].outline.map(p=>p[1]))>4.8);
  const nodes=[];site.draw(null,(tag,attrs,parent)=>{nodes.push({tag,attrs,parent});return tag});
  assert.deepEqual(nodes.map(n=>n.tag),['g','path','path']);
  assert.equal(nodes[0].attrs['data-model'],place.id);
  assert.equal(nodes[0].attrs['pointer-events'],'none');
  for(const [i,node] of nodes.slice(1).entries()){
    assert.equal(node.attrs['data-survey-id'],survey[i].oid);
    assert.equal(node.attrs.d,'M'+survey[i].outline.map(p=>p.join(',')).join('L')+'Z');
    assert.equal(node.parent,'g');
  }
});
test('the trilingual Fanling close-up is a 2D-first bookmark and shipped in both Explorer editions',()=>{
  const {place}=site;
  assert.equal(place.id,'tang-chung-ling-ancestral-hall');
  assert.equal(place.name,'Tang Chung Ling Ancestral Hall');
  assert.equal(place.chartOnly,true);
  assert.deepEqual(place.point,[-5321,-6919]);
  assert.equal(place.zoom,40);
  assert.doesNotMatch(JSON.stringify(place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(place.name,'zh-HK'),'松嶺鄧公祠');
  assert.equal(phrase(place.name,'zh-CN'),'松岭邓公祠');
  assert.ok(place.detail.includes('© Hong Kong SAR Government, Lands Department'));
  for(const lang of ['zh-HK','zh-CN']){
    assert.notEqual(phrase(place.detail,lang),place.detail);
    assert.match(phrase(place.detail,lang),/© 香港特[別别]行政[區区]政府地政[總总]署/);
  }
  const outdoors=read('dist/outdoors.js');
  assert.equal(outdoors.split("if(region==='New Territories'){")[1].split("if(region==='Outlying islands'){")[0]
    .split('regional.push(HarbourTangChungLing.place)').length,2);
  assert.match(outdoors,/HarbourTangChungLing\.draw\(blocks,element\)/);
  assert.match(read('dist/explore.html'),/tang-chung-ling-ancestral-hall\.js\?v=[0-9a-f]{12}/);
  assert.match(read('dist/explore.html'),/href="https:\/\/portal\.csdi\.gov\.hk\/csdi-webpage\/doc\/TNC">CSDI terms of use/);
  assert.match(read('build_offline.py'),/"tang-chung-ling-ancestral-hall\.js"/);
  assert.doesNotMatch(read('dist/harbour-orbit.js'),/HarbourTangChungLing|tang-chung-ling-ancestral-hall/);
});
