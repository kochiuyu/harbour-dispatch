const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const {place,footprints,source,replace,draw}=require('../dist/yuk-hui-temple.js');
const {phrase}=require('../dist/language.js');
const island=require('../dist/cheung-chau-buildings.json');
const load=p=>readFileSync(resolve(__dirname,'..',p));
const hash=p=>createHash('sha256').update(load(p)).digest('hex');
const legacy='M-18198,24665l-4,-8 -15,7 4,9z';
const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
  const [a,b]=ring[(i+1)%ring.length];
  return sum+x*b-z*a;
},0))/2;
function separated(a,b){
  return [a,b].some(r=>r.some(([x,z],i)=>{
    const [s,t]=r[(i+1)%r.length];
    const axis=v=>v.map(([e,n])=>e*(t-z)-n*(s-x));
    const p=axis(a),q=axis(b);
    return Math.max(...p)<Math.min(...q)||Math.max(...q)<Math.min(...p);
  }));
}
test('seven separately surveyed exterior outlines that preserve open gaps',()=>{
  const ids=[107750,191734,202070,205887,208202,295239,295241];
  assert.deepEqual(footprints.map(f=>f.id),ids);
  assert.equal(new URL(source).searchParams.get('objectIds'),ids.join(','));
  const areas=[32.38,30.62,153.92,30.34,29.26,18.16,18.30];
  footprints.forEach(({ring},i)=>{
    assert.equal(ring.length,4);
    assert.ok(Math.abs(area(ring)-areas[i])<.2);
    assert.ok(footprints.slice(0,i).every(other=>separated(ring,other.ring)));
  });
  const seen=[];
  draw(null,(tag,attributes,parent)=>{seen.push({tag,attributes,parent});return tag;});
  assert.equal(seen[0].attributes['data-model'],place.id);
  assert.deepEqual(seen.slice(1).map(node=>node.attributes['data-survey-id']),ids);
  assert.ok(seen.slice(1).every(node=>node.attributes.d.startsWith('M')&&node.attributes.d.endsWith('Z')));
  assert.ok(seen.slice(1).every(node=>node.attributes['stroke-width']===.48&&!node.attributes['vector-effect']));
});
test('remove only the original generic 2D path; fail closed if not exactly one',()=>{
  const result=replace(island.chart);
  assert.equal(result.temple,true);
  assert.deepEqual(result.chart,island.chart.map(([cls,d])=>[cls,cls==='shatin-low'?d.replace(legacy,''):d]));
  assert.equal(island.chart.flat().join('').split(legacy).length,2);
  for(const paths of [[['shatin-low','M0,0z']],[['shatin-low',legacy.repeat(2)]],[['other',legacy]]]){
    assert.equal(replace(paths).temple,false);
    assert.equal(replace(paths).chart,paths);
  }
});
test('a trilingual 2D-only place with original terrain and the same 3D source packet',()=>{
  assert.equal(place.chartOnly,true);
  assert.doesNotMatch(JSON.stringify(place),/bearing|lookHeight|groundMetres/);
  assert.equal(phrase(place.name,'zh-HK'),'長洲玉虛宮（北帝廟）');
  assert.equal(phrase(place.name,'zh-CN'),'长洲玉虚宫（北帝庙）');
  assert.match(phrase(place.detail,'zh-HK'),/實測建築輪廓；3D 畫面維持原樣/);
  assert.match(phrase(place.detail,'zh-CN'),/实测建筑轮廓；3D 画面保持原样/);
  assert.match(load('dist/explore.html').toString(),/yuk-hui-temple\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/yuk-hui-temple\.js/);
  assert.doesNotMatch(load('dist/harbour-orbit.js').toString(),/YukHuiTemple|yuk-hui-temple/);
  assert.equal(hash('dist/terrain-data.json').slice(0,12),'5614bade31fa');
  assert.equal(hash('dist/ground-detail/4-8.webp').slice(0,12),'547462f43d0e');
  assert.equal(hash('dist/cheung-chau-buildings.json'),'79adf38cefe3a148786807fc24edf78baa086b19aed3dfdb0f6e5fae7b97cb9b');
});
