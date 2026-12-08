const test=require('node:test');
const assert=require('node:assert/strict');
const coast=require('../dist/coast.js');
const mapped=require('../dist/riviera-park-data.js');
const park=require('../dist/riviera-park.js');
const r=require('../dist/recreation-sites.js');
const art=require('../dist/urban-parks.js');
const road=require('../dist/road-mesh.js');
const {phrase}=require('../dist/language.js');
const [l,t,R,B]=mapped.bounds;
const contains=([x,z],ring)=>ring.reduce((hit,[a,b],i)=>{
  const [c,d]=ring[(i+1)%ring.length];
  return (b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a?!hit:hit;
},false);
const sample=ring=>ring.slice(0,-1).flatMap(([a,b],i)=>{
  const [c,d]=ring[i+1];return Array.from({length:20},(_,j)=>[a+(c-a)*j/20,b+(d-b)*j/20]);
});

test('the new waterfront park is distinct, multilingual and not a route',()=>{
  assert.equal(r.sites.filter(s=>s.id===park.id).length,1);
  assert.equal(phrase(park.site.name,'zh-HK'),'荃灣海濱公園');
  assert.equal(phrase(park.site.name,'zh-CN'),'荃湾海滨公园');
  assert.match(park.site.detail,/separate from Tsuen Wan Park/);
  assert.deepEqual(r.guides.find(g=>g[0]===park.id),[park.id,[],'https://www.lcsd.gov.hk/en/parks/twrp/index.html']);
  const p=park.data[park.id];
  assert.deepEqual(p.lines,[]);
  assert.deepEqual(p.trees,[]);
  assert.ok(!p.roof&&!p.chartRoof&&!p.chartRoofPlan);
});
test('the six dated OSM sports polygons drape on the actual land without flattening the terrain',()=>{
  const rings=coast.rings().filter(r=>r.some(([x,z])=>x>l-2000&&x<R+2000&&z>t-1500&&z<B+1500));
  const land=p=>rings.filter(r=>contains(p,r)).length%2===1;
  assert.equal(mapped.boundary.id,184729694);
  assert.deepEqual(mapped.features.map(p=>p.id),[184718099,184729695,264721573,264721574,264721575,300687040]);
  assert.ok(sample(mapped.boundary.ring).some(p=>!land(p)));
  for(const {ring,kind,timestamp} of mapped.features){
    assert.match(timestamp,/^\d{4}-\d\d-\d\dT/);
    assert.deepEqual(ring.at(0),ring.at(-1));
    assert.ok(sample(ring).every(p=>contains(p,mapped.boundary.ring)&&land(p)));
    const vertices=[], grid=require('../dist/terrain-data.json');
    const height=(x,z)=>.16+.001*x+.002*z;
    const lift=park.styles[kind][1];
    road.appendSurface(vertices,grid,height,ring.slice(0,-1),[.5,.6,.5],lift);
    assert.ok(vertices.length);
    for(let i=0;i<vertices.length;i+=7){
      assert.ok(Math.abs(vertices[i+1]-height(vertices[i],vertices[i+2])-lift)<1e-9);
      assert.ok(land([vertices[i]/.022,vertices[i+2]/.022]));
    }
  }
});
test('the optional park boundary is a land-clipped dashed SVG stroke, never a filled area',()=>{
  const nodes=[];
  art.chart({},(tag,attrs,parent)=>{const n={tag,attrs,parent};nodes.push(n);return n},{});
  const [rim]=nodes.filter(n=>n.attrs['data-park-boundary']===park.id);
  assert.equal(rim.attrs.fill,'none');
  assert.equal(rim.attrs['clip-path'],'url(#coast-land-clip)');
  assert.match(rim.attrs['stroke-dasharray'],/^\d+ \d+$/);
  assert.ok(!rim.attrs.d.endsWith('Z'));
  assert.equal(nodes.filter(n=>n.parent===rim.parent&&n.attrs['data-facility']).length,6);
  assert.ok(require('../dist/tsuen-wan-buildings.json').spaces.areas.some(([kind])=>kind==='park'));
});
