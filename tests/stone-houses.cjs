const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const site=require('../dist/stone-houses.js');
const {phrase}=require('../dist/language.js');
const kowloon=require('../dist/kowloon-buildings.json');
const load=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
const hash=p=>crypto.createHash('sha256').update(load(p)).digest('hex');
const stock='M-1786,11305l-16,-2 -2,9 23,3 1,-9 -4,-1 -1,3 -2,0z';
const neighborLow='M-1855,11327l28,25 6,-7 4,-2 -8,-5 -23,-22 -7,-4z';
test('Stone Houses Family Garden shows one surveyed ring for all five adjoining historic houses',()=>{
  assert.equal(site.oid,237874);
  assert.equal(new URL(site.source).searchParams.get('objectIds'),'237874');
  assert.equal(site.outline.length,9);
  assert.equal(new Set(site.outline.map(p=>p.join(','))).size,9);
  const ext=k=>[Math.min(...site.outline.map(p=>p[k])),Math.max(...site.outline.map(p=>p[k]))];
  assert.deepEqual([ext(0),ext(1)],[[-1803.57,-1779.66],[11302.99,11314.71]]);
  const area=Math.abs(site.outline.reduce((sum,[x,z],i)=>{
    const [a,b]=site.outline[(i+1)%site.outline.length];return sum+x*b-z*a;
  },0))/2;
  assert.ok(Math.abs(area-201.674)<.20,String(area));
  const marks=[];
  site.draw(null,(tag,a,parent)=>{marks.push({tag,a,parent});return tag;});
  assert.equal(marks.length,2);assert.equal(marks[0].a['data-model'],site.place.id);
  assert.equal(marks[1].a['data-survey-id'],237874);
  assert.equal(marks[1].a.d,'M'+site.outline.map(p=>p.join(',')).join('L')+'Z');
  assert.equal(marks[1].a['vector-effect'],undefined);
});
test('only the exact stock row in Kowloon is replaced; later work and all other outlines stay unchanged',()=>{
  const result=site.replace(kowloon.chart);
  assert.equal(result.matched,true);
  assert.deepEqual(result.chart,kowloon.chart.map(([k,d])=>[k,k==='shatin-low'?d.replace(stock,''):d]));
  assert.equal(kowloon.chart.flat().join('').split(stock).length,2);
  assert.ok(result.chart.some(([k,d])=>k==='shatin-low'&&d.includes(neighborLow)));
  for(const data of [[['harbour-podium',stock]],[['shatin-low','M0,0z']],[['shatin-low',stock+stock]]]){
    const safe=site.replace(data);assert.equal(safe.matched,false);assert.equal(safe.chart,data);
  }
  assert.match(load('dist/outdoors.js').toString(),/survey\.name==='kowloon'&&typeof HarbourStoneHouses/);
});
test('trilingual Kowloon close-up is 2D-first only; no source mesh or terrain edits',()=>{
  assert.equal(site.place.id,'stone-houses-family-garden');
  assert.equal(site.place.chartOnly,true);assert.equal(site.place.recreationSite,true);
  assert.deepEqual(site.place.point,[-1791.79,11308.95]);
  assert.equal(site.place.zoom,40);
  assert.doesNotMatch(JSON.stringify(site.place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(site.place.name,'zh-HK'),'石屋家園');
  assert.equal(phrase(site.place.name,'zh-CN'),'石屋家园');
  assert.match(phrase(site.place.detail,'zh-HK'),/五間舊石屋.*後期增建部分。3D 畫面維持原樣/);
  assert.match(phrase(site.place.detail,'zh-CN'),/五间旧石屋.*后来增建的部分。3D 画面保持原样/);
  assert.match(load('dist/explore.html').toString(),/stone-houses\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/stone-houses\.js/);
  assert.equal(crypto.createHash('sha256').update(require('./helpers/pre-moonlit.cjs').restore('dist/harbour-orbit.js',load('dist/harbour-orbit.js'))).digest('hex'),'fb56d3a6da5df8b8edda5cabbf75adb6209677011ffd9520ea6f0ce56578748d');
  assert.equal(hash('dist/kowloon-buildings.json'),'6c1602c9d91d86f0a008acfc473a907d63bae7cb62115a991456e8bd82625e80');
  assert.equal(hash('dist/terrain-data.json'),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash('dist/city-hall-low-block.js'),'60afc749a1763891c3ea3d356294c4e27fc913281281797e91715a5ad1b2b640');
});
