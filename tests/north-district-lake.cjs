const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const lake=require('../dist/north-district-lake.js');
const parks=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');

test('one closed and sourced artificial-lake ring goes to the SVG chart, not terrain scenery',()=>{
  const {ring,place}=lake;
  assert.equal(ring.length,84);
  assert.deepEqual(ring.at(-1),ring[0]);
  assert.equal(new Set(ring.slice(0,-1).map(p=>p.join(','))).size,83);
  const a=Math.abs(ring.slice(1).reduce((s,p,i)=>s+ring[i][0]*p[1]-p[0]*ring[i][1],0))/2;
  assert.ok(a>3675&&a<3680);
  assert.equal(parks.scenery[place.id],undefined);
  const drawn=[];
  const parent={};
  lake.chart(parent,(tag,attrs,target)=>drawn.push({tag,attrs,target}));
  assert.equal(drawn.length,1);
  assert.equal(drawn[0].target,parent);
  assert.equal(drawn[0].attrs['data-chart-only'],place.id);
  assert.match(drawn[0].attrs.d,/^M[^Z]+Z$/);
  assert.equal(drawn[0].attrs['pointer-events'],'none');
});

test('the lake title and explicit 2D-only note are natural in both Chinese locales',()=>{
  assert.equal(lake.place.chartOnly,true);
  assert.equal(phrase(lake.place.name,'zh-HK'),'北區公園人工湖');
  assert.equal(phrase(lake.place.name,'zh-CN'),'北区公园人工湖');
  assert.match(lake.place.detail,/only in 2D/);
  assert.match(phrase(lake.place.detail,'zh-HK'),/人工湖輪廓只在 2D 顯示；3D 沿用現有地形。/);
  assert.match(phrase(lake.place.detail,'zh-CN'),/人工湖轮廓只在 2D 显示；3D 沿用现有地形。/);
});

test('the asset is registered for both hosted and offline maps without joining terrain inputs',()=>{
  const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  for(const f of ['dist/index.html','build_offline.py'])assert.match(read(f),/north-district-lake\.js/);
  assert.doesNotMatch(read('dist/harbour-orbit.js'),/NorthDistrictLake|north-district-park-artificial-lake/);
  assert.doesNotMatch(read('dist/recreation-sites.js'),/NorthDistrictLake|north-district-park-artificial-lake/);
});
