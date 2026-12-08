const { test }=require('node:test');
const assert=require('node:assert/strict');
const recreation=require('../dist/recreation-sites.js');
const parks=require('../dist/urban-parks.js');
const { phrase }=require('../dist/language.js');
const key='ping-shan-tsui-sing-lau-pagoda';

test('Ping Shan pagoda has one independent multilingual bookmark, not a route',()=>{
  const [site]=recreation.heritageSites.filter(s=>s.id===key);
  assert.deepEqual(site.point,[-20420.23,-1513.48]);
  assert.equal(phrase(site.name,'zh-HK'),'聚星樓');
  assert.equal(phrase(site.name,'zh-CN'),'聚星楼');
  for(const lang of ['zh-HK','zh-CN'])assert.match(phrase(site.detail,lang),/六角形/);
  assert.match(site.detail,/Common Spatial Data Infrastructure/);
  const [,stops,page]=recreation.guides.find(([id])=>id===key);
  assert.deepEqual(stops,[]);
  assert.equal(new URL(page).hostname,'www.amo.gov.hk');
  assert.deepEqual(parks.scenery[key].lines,[]);
});

test('measured hexagon and height are shared by the 3D tower and its three 2D eaves',()=>{
  const faces=[];
  parks.parkLandmarks(key,parks.scenery[key],(face,ink,lift,at)=>faces.push({face,ink,lift,at}));
  assert.ok(faces.every(f=>f.face.flat().every(Number.isFinite)&&f.lift>=0));
  assert.equal(Math.max(...faces.flatMap(f=>f.face.map(p=>p[1]))),12.7);
  const base=new Set(faces.flatMap(f=>f.face.filter(p=>p[1]===0).map(p=>p.join(','))));
  assert.equal(base.size,6);
  assert.ok(base.has('-20420.14,0,-1510.67'));
  const plan=[];
  assert.equal(recreation.chartLandmark(key,(ring,ink)=>plan.push({ring,ink})),true);
  assert.equal(recreation.chartLandmark('ap-lei-chau-wind-tower-park',()=>assert.fail()),false);
  assert.equal(plan.length,6);
  const spans=plan.filter((_,i)=>i%2===0).map(({ring})=>Math.max(...ring.map(p=>p[0]))-Math.min(...ring.map(p=>p[0])));
  assert.ok(plan.every(({ring})=>ring.length===6));
  assert.ok(spans[0]>spans[1]&&spans[1]>spans[2]);
});
