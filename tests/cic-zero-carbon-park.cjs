const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const {place,outline,oid,source,replace,draw}=require('../dist/zero-carbon-park.js');
const {phrase}=require('../dist/language.js');
const district=require('../dist/cbd-buildings.json');
const load=p=>readFileSync(resolve(__dirname,'..',p));
const hash=p=>createHash('sha256').update(load(p)).digest('hex');
const legacy='M392,12597l-13,3 3,4 -4,3 2,2 -28,28 2,2 -2,2 5,5 -3,4 7,7 12,-12 -4,-4 2,-2 4,4 4,-4 -4,-4 2,-2 4,4 4,-5 -4,-4 2,-2 1,1 8,-9 4,4 11,-11z';
const podium='M382,12604l-3,-4 13,-3 7,-7 -16,2';
test('33 surveyed boundary points outline only the main CIC building',()=>{
  assert.equal(oid,229184);
  assert.equal(new URL(source).searchParams.get('objectIds'),'229184,310334');
  assert.equal(outline.length,33);
  assert.equal(new Set(outline.map(p=>p.join(','))).size,33);
  const ends=k=>[Math.min(...outline.map(p=>p[k])),Math.max(...outline.map(p=>p[k]))];
  assert.deepEqual([ends(0),ends(1)],[[351.88,406.76],[12596.73,12657.03]]);
  const sum=outline.reduce((area,[x,z],i)=>{
    const [a,b]=outline[(i+1)%outline.length];return area+x*b-z*a;
  },0);
  assert.ok(Math.abs(Math.abs(sum)/2-1203.14)<.2);
  const seen=[];
  draw(null,(tag,a,parent)=>{seen.push({tag,a,parent});return tag;});
  assert.equal(seen.length,2);
  assert.equal(seen[0].a['data-model'],place.id);
  assert.equal(seen[1].a['data-survey-id'],oid);
  assert.equal(seen[1].a.d,'M'+outline.map(x=>x.join(',')).join('L')+'Z');
  assert.equal(seen[1].a['vector-effect'],undefined);
  assert.equal(seen[1].a['stroke-width'],.60);
});
test('replace only the known CBD chart subpath; preserve the adjoining podium and fail safely',()=>{
  const result=replace(district.chart);
  assert.equal(result.park,true);
  assert.deepEqual(result.chart,district.chart.map(([style,d])=>[style,style==='shatin-low'?d.replace(legacy,''):d]));
  assert.equal(district.chart.flat().join('').split(legacy).length,2);
  assert.ok(district.chart.some(([style,d])=>style==='harbour-podium'&&d.includes(podium)));
  for(const paths of [[['shatin-low','M0,0z']],[['shatin-low',legacy.repeat(2)]],[['harbour-podium',legacy]]]){
    assert.equal(replace(paths).park,false);
    assert.equal(replace(paths).chart,paths);
  }
  const outdoors=load('dist/outdoors.js').toString();
  assert.match(outdoors,/survey\.name==='cbd'&&typeof HarbourZeroCarbonPark/);
  assert.match(outdoors,/if\(zeroCarbon\?\.park\)HarbourZeroCarbonPark\.draw\(podiums,chartElement\);\n      for\(const \[style,d\]/);
  assert.match(outdoors,/name:'Kowloon Bay',point:\[444,12768\],bearing:50/);
});
test('Kowloon bookmark is 2D-first in three languages and keeps the released 3D assets',()=>{
  assert.equal(place.id,'cic-zero-carbon-park');
  assert.equal(place.chartOnly,true);
  assert.equal(place.recreationSite,true);
  assert.deepEqual(place.point,[377.5,12624.6]);
  assert.equal(place.zoom,40);
  assert.doesNotMatch(JSON.stringify(place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(place.name,'zh-HK'),'建造業零碳天地');
  assert.equal(phrase(place.name,'zh-CN'),'建造业零碳天地');
  assert.match(phrase(place.detail,'zh-HK'),/主樓實測輪廓，並非整個園區。3D 畫面維持原樣/);
  assert.match(phrase(place.detail,'zh-CN'),/主楼实测轮廓，并非整个园区。3D 画面保持原样/);
  assert.match(load('dist/explore.html').toString(),/zero-carbon-park\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/zero-carbon-park\.js/);
  assert.doesNotMatch(load('dist/harbour-orbit.js').toString(),/HarbourZeroCarbonPark|cic-zero-carbon-park/);
  assert.equal(hash('dist/cbd-buildings.json'),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  assert.equal(hash('dist/terrain-data.json'),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash('dist/ground-detail/7-5.webp'),'2063cc651e83ff03a8fb31bd4ef1575030a8ed5cf96c22380902ab0f4383423b');
  assert.equal(hash('dist/ping-shan-library.js'),'6ab62cfc8f32803c01dccd46a27f16b22726bd117aed89bb587c86a9552bc083');
});
