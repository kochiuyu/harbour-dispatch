const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const site=require('../dist/city-hall-low-block.js');
const {phrase}=require('../dist/language.js');
const cbd=require('../dist/cbd-buildings.json');
const load=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
const hash=p=>crypto.createHash('sha256').update(load(p)).digest('hex');
const stock='M-4347,16947l8,-29 -91,-27 -9,29 2,1 -9,33 1,2 27,8 4,-11 7,2 6,-23z';
const passage='M-4421,16973l2,-7 0,-2 -64,-19 -3,10z';
test('City Hall Low Block outlines one surveyed L-shaped main building, not the entire monument',()=>{
  assert.equal(site.oid,186550);
  assert.equal(new URL(site.source).searchParams.get('objectIds'),'186550');
  assert.equal(site.outline.length,36);
  assert.equal(new Set(site.outline.map(x=>x.join(','))).size,36);
  const ends=k=>[Math.min(...site.outline.map(p=>p[k])),Math.max(...site.outline.map(p=>p[k]))];
  assert.deepEqual([ends(0),ends(1)],[[-4445.85,-4339.13],[16890.63,16964.1]]);
  const area=Math.abs(site.outline.reduce((sum,[x,z],i)=>{
    const [a,b]=site.outline[(i+1)%site.outline.length];return sum+x*b-z*a;
  },0))/2;
  assert.ok(Math.abs(area-4180.51)<.45,String(area));
  const seen=[];
  site.draw(null,(tag,a,parent)=>{seen.push({tag,a,parent});return tag;});
  assert.equal(seen.length,2);
  assert.equal(seen[0].a['data-model'],site.place.id);
  assert.equal(seen[1].a['data-survey-id'],186550);
  assert.equal(seen[1].a.d,'M'+site.outline.map(p=>p.join(',')).join('L')+'Z');
  assert.equal(seen[1].a['vector-effect'],undefined);
});
test('only the legacy City Hall Low Block subpath is replaced; other chart shapes survive verbatim',()=>{
  const result=site.replace(cbd.chart);
  assert.equal(result.matched,true);
  assert.deepEqual(result.chart,cbd.chart.map(([k,d])=>[k,k==='shatin-low'?d.replace(stock,''):d]));
  assert.equal(cbd.chart.flat().join('').split(stock).length,2);
  for(const shape of [passage,'M-4382,16900l4,1 -1,4 41,10 4,-16 -40,-12 -5,0z','M-4383,16939l-13,45 35,10 12,-45z'])
    assert.ok(result.chart.some(([style,d])=>style==='shatin-low'&&d.includes(shape)));
  for(const paths of [[['shatin-low',stock+stock]],[['shatin-low','M0,0z']],[['harbour-podium',stock]]]){
    const result=site.replace(paths);
    assert.equal(result.matched,false);assert.equal(result.chart,paths);
  }
});
test('the new bookmark is 2D-first, trilingual and preserves the released 3D map and other assets',()=>{
  assert.equal(site.place.id,'hong-kong-city-hall-low-block');
  assert.equal(site.place.chartOnly,true);
  assert.equal(site.place.recreationSite,true);
  assert.deepEqual(site.place.point,[-4399.90,16926.01]);
  assert.equal(site.place.zoom,28);
  assert.doesNotMatch(JSON.stringify(site.place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(site.place.name,'zh-HK'),'香港大會堂（低座）');
  assert.equal(phrase(site.place.name,'zh-CN'),'香港大会堂（低座）');
  assert.match(phrase(site.place.detail,'zh-HK'),/不包括相連的通道、高座或紀念花園。3D 畫面維持原樣/);
  assert.match(phrase(site.place.detail,'zh-CN'),/不包括相连的通道、高座或纪念花园。3D 画面保持原样/);
  assert.match(load('dist/explore.html').toString(),/city-hall-low-block\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/city-hall-low-block\.js/);
  assert.equal(crypto.createHash('sha256').update(require('./helpers/pre-moonlit.cjs').restore('dist/harbour-orbit.js',load('dist/harbour-orbit.js'))).digest('hex'),'fb56d3a6da5df8b8edda5cabbf75adb6209677011ffd9520ea6f0ce56578748d');
  assert.equal(hash('dist/cbd-buildings.json'),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  assert.equal(hash('dist/terrain-data.json'),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash('dist/old-tai-po-railway-station.js'),'bfff168fd0ee10ce5f99d393c233f646ac1aaae6c74a11dad5398e98f991ca99');
});
