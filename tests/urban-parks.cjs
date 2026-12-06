const test = require('node:test');
const assert = require('node:assert/strict');
const art = require('../dist/urban-parks.js');
const view = require('../dist/flight-view.js');
const messages = new Map(require('../dist/zh.js').map(([en, hk, cn]) => [en, [hk, cn]]));

test('park close-ups contain mapped paths, open water and LCSD trees in the four parks', () => {
  assert.deepEqual(Object.keys(art.data).sort(), Object.keys(art.parks).sort());
  for (const [key, park] of Object.entries(art.data)) {
    const [west, north, east, south] = park.bounds;
    assert.ok(park.areas.some(([kind]) => kind === 'boundary'), key);
    assert.ok(park.areas.some(([kind]) => kind === 'water'), key);
    assert.ok(park.lines.filter(([kind]) => kind === 'path').length > 20, key);
    assert.ok(park.trees.length > 200, key);
    for (const [x, z, species] of park.trees) {
      assert.ok(x >= west && x <= east && z >= north && z <= south, key);
      assert.ok(['fig','conifer','palm','broadleaf'].includes(species));
    }
    for (const [kind] of park.areas) assert.ok(art.styles[kind], kind);
  }
});

test('Victoria Park has playable court outlines, an open tiered stand and the model boat basin', () => {
  const surfaces = art.data.victoria.areas;
  for (const [sport, count, lines] of [['tennis', 14, 7], ['soccer', 6, 5]]) {
    const courts = surfaces.filter(([kind]) => kind === sport);
    assert.equal(courts.length, count);
    for (const [, [shell]] of courts) assert.equal(art.courtLines(sport, shell).length, lines);
  }
  assert.equal(surfaces.filter(([kind]) => kind === 'boat-pond').length, 1);
  const [, rings] = surfaces.find(([kind]) => kind === 'stands');
  assert.equal(rings.length, 2);
  const heights = new Set();
  art.standModel(rings, 13, points => {
    for (const [x, y, z] of points) {
      assert.ok(Number.isFinite(x) && Number.isFinite(z) && y >= 0 && y <= 13);
      assert.ok(Math.hypot(x + 1527, z - 16869) > 8, 'court centre must stay open');
      heights.add(y);
    }
  });
  assert.ok(heights.size >= 8);
});

test('Kowloon preserves islands and positions its flamingo flock on Bird Lake', () => {
  const areas = art.data.kowloon.areas;
  assert.ok(areas.some(([kind, rings]) => kind === 'water' && rings.length > 1));
  assert.equal(areas.filter(([kind]) => kind === 'pool').length, 4);
  const [, rings] = areas.find(([kind]) => kind === 'bird-lake');
  function contains(ring, x, z) {
    let hit = false;
    for (let i = 1; i < ring.length; i++) {
      const [x1,z1] = ring[i-1], [x2,z2] = ring[i];
      if ((z1 > z) !== (z2 > z) && x < (x2-x1)*(z-z1)/(z2-z1)+x1) hit = !hit;
    }
    return hit;
  }
  let bodies = 0;
  const placed = art.birds(rings, (face, colour) => {
    if (colour !== '#edb4ad') return;
    const center = axis => face.reduce((sum, pt) => sum + pt[axis], 0) / face.length;
    assert.ok(contains(rings[0], center(0), center(2)));
    bodies++;
  });
  assert.equal(placed, 14);
  assert.equal(bodies, placed);
});

test('all twelve close-ups have translated labels and park chart zoom leaves normal map limits intact', () => {
  assert.equal(new Set(art.places.map(place => place.id)).size, 12);
  for (const place of art.places) {
    assert.ok(messages.get(place.name)?.every(Boolean), place.name);
    assert.ok(messages.get(place.detail)?.every(Boolean), place.detail);
    assert.ok(place.zoom > view.maxChartZoom && place.detailZoom <= view.maxLandmarkZoom);
  }
  assert.equal(view.nextZoom(8, 1, false), 8);
  assert.equal(view.nextZoom(8, 1, false, false, true), 10);
  assert.equal(view.nextZoom(40, 1, false, false, true), 40);
});
