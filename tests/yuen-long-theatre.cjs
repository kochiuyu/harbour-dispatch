const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const {place,outline,oid,source,replace,draw}=require('../dist/yuen-long-theatre.js');
const {phrase}=require('../dist/language.js');
const district=require('../dist/yuen-long-buildings.json');
const load=p=>readFileSync(resolve(__dirname,'..',p));
const hash=p=>createHash('sha256').update(load(p)).digest('hex');
const legacy='M-18749,-713l0,25 -8,-1 0,17 97,1 0,-8 3,0 4,-3 2,-8 3,0 0,-4 8,0 0,-42 -102,-1 -9,1 0,23z';
test('one near-117 m main LandsD footprint with all 33 distinct boundary points',()=>{
  assert.equal(oid,61036);
  assert.equal(Number(new URL(source).searchParams.get('objectIds')),oid);
  assert.equal(outline.length,33);
  assert.equal(new Set(outline.map(x=>x.join(','))).size,33);
  const ends=k=>[Math.min(...outline.map(x=>x[k])),Math.max(...outline.map(x=>x[k]))];
  assert.deepEqual([ends(0),ends(1)],[[-18756.83,-18640.12],[-737.4,-670.6]]);
  let area=0;
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i],[a,b]=outline[(i+1)%outline.length];
    area+=x*b-z*a;
  }
  assert.ok(Math.abs(Math.abs(area)/2-6990.98)<.4);
  const seen=[];
  draw(null,(tag,a,parent)=>{seen.push({tag,a,parent});return tag;});
  assert.equal(seen.length,2);
  assert.equal(seen[0].a['data-model'],place.id);
  assert.equal(seen[1].a['data-survey-id'],oid);
  assert.equal(seen[1].a.d,'M'+outline.map(x=>x.join(',')).join('L')+'Z');
  assert.equal(seen[1].a['vector-effect'],undefined);
  assert.equal(seen[1].a['stroke-width'],.62);
});
test('replace exactly the known chart subpath and fail safely on changed packets',()=>{
  const result=replace(district.chart);
  assert.equal(result.theatre,true);
  assert.deepEqual(result.chart,district.chart.map(([style,d])=>[style,style==='shatin-low'?d.replace(legacy,''):d]));
  assert.equal(district.chart.flat().join('').split(legacy).length,2);
  for(const paths of [[['shatin-low','M0,0z']],[['shatin-low',legacy.repeat(2)]],[['other',legacy]]]){
    assert.equal(replace(paths).theatre,false);
    assert.equal(replace(paths).chart,paths);
  }
});
test('trilingual chart-only venue with original 3D geometry, ground and temple script',()=>{
  assert.equal(place.id,'yuen-long-theatre');
  assert.equal(place.chartOnly,true);
  assert.deepEqual(place.point,[-18698.33,-704.56]);
  assert.equal(place.zoom,28);
  assert.doesNotMatch(JSON.stringify(place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(place.name,'zh-HK'),'元朗劇院');
  assert.equal(phrase(place.name,'zh-CN'),'元朗剧院');
  assert.match(phrase(place.detail,'zh-HK'),/主樓的實測輪廓；3D 畫面維持原樣/);
  assert.match(phrase(place.detail,'zh-CN'),/主楼的实测轮廓；3D 画面保持原样/);
  assert.match(load('dist/explore.html').toString(),/yuen-long-theatre\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/yuen-long-theatre\.js/);
  assert.doesNotMatch(load('dist/harbour-orbit.js').toString(),/HarbourYuenLongTheatre|yuen-long-theatre/);
  assert.equal(hash('dist/harbour-orbit.js'),'4345fcbf5ee3ccf1ff66fc1294c949bde8d9afff0dfa9d85ee75ba66f8267a63');
  assert.equal(hash('dist/terrain-data.json'),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash('dist/ground-detail/3-3.webp'),'29916007f69bdeb7186a9b27ea0e3ce8bb0750e57a63bca49e7023c8e71c9427');
  assert.equal(hash('dist/yuen-long-buildings.json'),'a403c3088495c4c35d2aa644c8592513afd201b5965b475fd13e9c369da9a752');
  assert.equal(hash('dist/yuk-hui-temple.js'),'c4a139c328dc33f6002610911ab25262ccb03fce960639de8481ff96658cf919');
});
