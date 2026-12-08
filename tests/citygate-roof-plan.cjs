const test=require('node:test');
const assert=require('node:assert/strict');
const venues=require('../dist/airport-places.js');
const art=require('../dist/urban-parks.js');

test('Citygate chart traces each surveyed roof once, lowest first, without mesh diagonals',()=>{
  const id='citygate-outlets', ground={}, roofs={}, plans=[], legacy=[];
  const blocks=[...venues.blocks[id]].sort((a,b)=>a.top-b.top);
  const ref=blocks[0].rings[0][0].map(x=>x.toFixed(1)).join(',');
  art.chart(ground,(tag,attrs,parent)=>{
    if(attrs['data-roof-plan']===id)plans.push({attrs,parent});
    if(attrs['data-park-detail']==='landmark'&&attrs.d.includes(ref))legacy.push(attrs.d);
    return {};
  },roofs);
  assert.equal(legacy.length,0,'do not draw a second copy with triangulation edges');
  assert.equal(plans.length,7);
  assert.deepEqual(plans.map(x=>x.attrs['data-roof-id']),blocks.map(b=>b.oid));
  for(const [i,{attrs,parent}] of plans.entries()){
    const rings=blocks[i].rings;
    assert.equal(parent,roofs);
    assert.equal(attrs['fill-rule'],'evenodd');
    assert.equal(attrs.d,rings.map(r=>'M'+r.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')+'Z').join(''));
  }
  assert.notEqual(plans.at(-1).attrs.fill,plans.at(-2).attrs.fill,'tower and podium should remain distinguishable');
  const roofFaces=[];
  venues.fixtures(id,(points)=>{if(points.length===3&&points.every(p=>p[1]===points[0][1]))roofFaces.push(points)});
  assert.equal(roofFaces.length,blocks.reduce((n,b)=>n+b.triangles.length/3,0),'WebGL still uses the surveyed triangulation');
});
