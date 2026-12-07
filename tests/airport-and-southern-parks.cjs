const test=require('node:test');
const assert=require('node:assert/strict');
const venues=require('../dist/airport-places.js');
const parks=require('../dist/southern-parks.js');
const art=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');

test('the cargo halls have individual finder destinations and the surveyed exteriors render in metres',()=>{
  const commercial=[...venues.airport,venues.citygate].filter(s=>s.recreationSite);
  assert.equal(commercial.length,7);
  for(const s of commercial){
    assert.ok(venues.data[s.id].chartRoof);
    let count=0;
    venues.fixtures(s.id,(face,ink,lift,anchor)=>{
      assert.ok(face.length>=3&&face.flat().every(Number.isFinite));
      assert.match(ink,/^#[0-9a-f]{6}$/i);assert.ok(anchor.every(Number.isFinite));count++;
    });
    assert.ok(count>25,s.id);
  }
  assert.equal(venues.blocks['hactl-express-centre'].length,2);
  for(const [x,z,h] of venues.blocks.replacedBlocks){
    assert.ok(venues.replaces(x,z,h/10));
    assert.equal(venues.replaces(x,z,h/10+1),false);
  }
});

test('the estate garden sits on its podium and the public sports courts and Wind Tower draw separately',()=>{
  const estate=parks.data['south-horizons-phase-3-garden'];
  assert.ok(estate.roof.height>12&&estate.roof.height<15);
  assert.equal(venues.blocks['south-horizons-towers'].length,8);
  assert.ok(estate.areas.filter(([k])=>k==='garden-water').length>=2);
  const sports=parks.data['ap-lei-chau-park'];
  assert.equal(sports.areas.filter(([k])=>k==='basketball').length,2);
  const wind=parks.data['ap-lei-chau-wind-tower-park'];
  let high=0;
  art.parkLandmarks('ap-lei-chau-wind-tower-park',wind,face=>{for(const p of face)high=Math.max(high,p[1])});
  assert.ok(high>20&&high<28);
  assert.ok(parks.data['cyberport-waterfront-park'].lines.some(([k])=>k==='lawn-circuit'));
});

test('all fourteen destinations have both Chinese names and descriptions',()=>{
  const sites=[...venues.airport,venues.citygate,...parks.sites];
  assert.equal(new Set(sites.map(s=>s.id)).size,14);
  for(const s of sites)for(const lang of ['zh-HK','zh-CN']){
    assert.notEqual(phrase(s.name,lang),s.name);
    assert.notEqual(phrase(s.detail,lang),s.detail);
  }
});
