const test = require('node:test');
const assert = require('node:assert/strict');
const rec = require('../dist/recreation-sites.js');
const parks = require('../dist/urban-parks.js');
const venues = require('../dist/west-kowloon-venues.js');
const terminals = require('../dist/tsing-yi-terminals.js');
const {phrase} = require('../dist/language.js');

function draw(id) {
  const faces = [];
  parks.parkLandmarks(id, parks.scenery[id], (points, ink) => {
    assert.ok(points.flat().every(Number.isFinite), id);
    assert.match(ink, /^#[0-9a-f]{6}$/i);
    faces.push(points);
  });
  return faces;
}

test('Wonderland and both fenced pet zones retain their separately mapped footprints', () => {
  const [wonder, dogs] = venues.sites;
  assert.deepEqual(rec.data[wonder.id].areas.map(([kind]) => kind), ['concert-ground']);
  assert.deepEqual(rec.data[dogs.id].areas.map(([kind]) => kind), ['dog-lawn','dog-runway']);
  for (const site of venues.sites) {
    assert.equal(rec.sites.filter(s => s.id === site.id).length, 1);
    const [l,t,r,b] = rec.data[site.id].bounds;
    assert.ok(site.point[0] >= l && site.point[0] <= r && site.point[1] >= t && site.point[1] <= b);
    assert.ok(draw(site.id).length > 100);
    for (const [kind] of rec.data[site.id].areas) assert.ok(parks.styles[kind], kind);
  }
  assert.deepEqual(rec.guides.find(([id]) => id === 'west-kowloon-art-park')[1].slice(0,2), [wonder.id,dogs.id]);
});

test('five Tsing Yi terminals have distinct coastal viewpoints and the same recognisable map symbol', () => {
  assert.equal(terminals.sites.length, 5);
  assert.equal(new Set(terminals.sites.map(s => s.point.join(','))).size, 5);
  const symbols = terminals.sites.map(({id,point:[x,z]}) => draw(id).map(face =>
    face.map(([east,h,south]) => [Math.round(east-x),h,Math.round(south-z)])));
  assert.ok(symbols[0].length > 0);
  for (const shape of symbols.slice(1)) assert.deepEqual(shape, symbols[0]);
  assert.ok(terminals.sites.every(({id}) => parks.scenery[id].terminalSymbol));
});

test('West Kowloon and Tsing Yi finder names and descriptions are available in both Chinese editions', () => {
  for (const language of ['zh-HK','zh-CN']) {
    for (const site of [...venues.sites,...terminals.sites]) {
      for (const text of [site.name, site.detail]) assert.match(phrase(text,language), /[\u3400-\u9fff]/u, site.id);
    }
    assert.match(phrase('Tsing Yi oil terminals',language), /青衣/);
  }
});
