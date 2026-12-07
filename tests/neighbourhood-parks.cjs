const test = require('node:test');
const assert = require('node:assert/strict');
const rec = require('../dist/recreation-sites.js');
const parks = require('../dist/urban-parks.js');
const {phrase} = require('../dist/language.js');
const garden = 'chater-garden';
const zoo = 'zoological-botanical-gardens';
const kinds = (id, k) => rec.data[id].areas.filter(([kind]) => kind === k);
const siteIds = [...require('../dist/neighbourhood-parks.js').sites.map(s => s.id),
  'wan-chai-harbourchill','wan-chai-sports-ground','southorn-playground'];

test('fifteen distinct stops have translated guides, camera points and renderable facilities', () => {
  assert.equal(new Set(siteIds).size, 15);
  for (const id of siteIds) {
    const matches = rec.sites.filter(s => s.id === id);
    assert.equal(matches.length, 1, id);
    const site = matches[0];
    const meshId = id === 'wan-chai-harbourchill' ? 'wan-chai-pierside' : id;
    const mesh = rec.data[meshId], [l,t,r,b] = mesh.bounds;
    const [x,z] = site.point;
    assert.ok(x >= l && x <= r && z >= t && z <= b, id);
    for (const text of [site.name,site.detail]) for (const language of ['zh-HK','zh-CN'])
      assert.match(phrase(text,language), /[\u3400-\u9fff]/u, id);
    for (const [kind] of mesh.areas) assert.ok(parks.styles[kind], kind);
    for (const [kind] of mesh.lines) assert.ok(parks.lineStyles[kind], kind);
    let faces = 0;
    parks.parkLandmarks(meshId,mesh,(face,ink) => {
      assert.ok(face.length >= 3 && face.flat().every(Number.isFinite), id);
      assert.match(ink,/^#[0-9a-f]{6}$/i);
      faces++;
    });
    assert.ok(faces > 0, id);
  }
});

test('Central retains the angular Chater basin, raised Cheung Kong garden and two zoo sections', () => {
  assert.equal(kinds(garden,'garden-water').length,1);
  assert.ok(kinds(garden,'garden-water')[0][1][0].length > 12);
  assert.equal(rec.data['cheung-kong-park'].roof.height,11.4);
  assert.equal(kinds(zoo,'garden-ground').length,2);
  assert.equal(kinds(zoo,'aviary-yard').length,4);
  assert.ok(kinds(zoo,'animal-yard').length >= 4);
  assert.ok(rec.data[zoo].trees.length > 300);
});

test('the two neighbourhood sports parks and the waterfront sites keep distinct geometry', () => {
  const blake='blake-gardens', king='king-george-v-memorial-park';
  for(const [kind,count] of [['soccer',2],['basketball',3],['volleyball',1]])
    assert.equal(kinds(blake,kind).length,count);
  assert.equal(kinds(king,'soccer').length,1);
  assert.equal(kinds(king,'basketball').length,1);
  assert.equal(kinds('caine-road-garden','garden-shelter').length,2);
  assert.equal(kinds('hollywood-road-park','garden-water').length,1);
  assert.equal(kinds('sun-yat-sen-memorial-park','memorial-lawn').length,1);
  assert.ok(kinds('west-kowloon-art-park','garden-lawn').length >= 10);
  assert.equal(rec.data['cadogan-street-promenade'].points.filter(([k]) => k==='shelter').length,4);
  assert.ok(rec.data['wan-chai-temporary-promenade'].bounds[2] < rec.data['wan-chai-pierside'].bounds[0]);
});
