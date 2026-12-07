const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../dist/rail-paths.js');
const rail = require('../dist/rail.js');
const guide = require('../dist/transit-guide.js');
const {lines} = require('../dist/mtr-data.js');
const {phrase} = require('../dist/language.js');

test('both heavy lines serve their station rosters and each distinct branch', () => {
  for (const [mode, code] of [['east', 'EAL'], ['tuen', 'TML']]) {
    const all = rail.services.filter(s => s.mode === mode);
    const expected = new Set(lines[code].branches.flat());
    assert.deepEqual(new Set(all.flatMap(s => s.stops.map(([id]) => id))), expected);
    for (const service of all) {
      const stops = service.stops.map(([id]) => id);
      assert.equal(rail.stops[stops[0]][0], service.origin);
      assert.equal(rail.stops[stops.at(-1)][0], service.dest);
      assert.ok(all.some(s => s.race === service.race && s.origin === service.dest && s.dest === service.origin));
      if (mode === 'east') assert.equal(stops.includes('RAC'), service.race);
      for (const id of stops) assert.ok(guide.places[guide.id(mode, service.key, id)]);
    }
  }
});

test('Light Rail routes and six paired Island tram routes have selectable stops', () => {
  assert.deepEqual(guide.keys('light').sort(),
    ['505','507','610','614','614P','615','615P','705','706','751','751P','761P'].sort());
  assert.equal(new Set(rail.services.filter(s => s.mode === 'light').flatMap(s => s.stops.map(a => a[0]))).size, 68);
  const tram = rail.services.filter(s => s.mode === 'tram');
  assert.equal(guide.keys('tram').length, 6);
  for (const s of tram) {
    assert.ok(tram.some(o => o.origin === s.dest && o.dest === s.origin));
    assert.ok(s.stops.length > 20);
    for (const [id] of s.stops) assert.equal(guide.places[guide.id('tram',s.key,id)].transitStop,id);
  }
  for (const s of rail.services.filter(s => s.ref === '705' || s.ref === '706'))
    assert.equal(s.stops[0][0], s.stops.at(-1)[0]);
});

test('every directed service follows connected ways and stops at increasing track distances', () => {
  assert.equal(rail.services.length, 46);
  for (const s of rail.services) {
    let last = null, previousDistance = -1;
    for (const ref of s.ways) {
      const pts = data.ways[Math.abs(ref)-1][1];
      if (last) assert.deepEqual(last, ref > 0 ? pts[0] : pts.at(-1), String(s.rel));
      last = ref > 0 ? pts.at(-1) : pts[0];
    }
    for (const [id,d] of s.stops) {
      assert.ok(d > previousDistance && d <= s.track.length+.01, id);
      const point = rail.point(s.track,d);
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.z));
      previousDistance = d;
    }
  }
});

test('trams and light rail vehicles run, stop, and report arrivals on the same clock', () => {
  for (const mode of ['light','tram']) {
    const train = rail.trains.find(t => t.plan.key === mode && rail.operating(t));
    const dwell = train.plan.phases.find(p => p.dwell && !p.terminal);
    const arrival = (dwell.at-train.offset)/3;
    const before = rail.state(train,arrival-2), after = rail.state(train,arrival+1);
    assert.ok(before.d < after.d);
    assert.equal(rail.state(train,arrival+2).d,after.d);
    assert.equal(rail.nextAt(dwell.id,arrival+1,mode,train.plan.legs[0].key).at,true);
    assert.ok(rail.car(train,after,0).length > 0);
  }
  for (const service of ['Race-day branch','751P']) {
    const train = rail.trains.find(t => t.plan.legs[0].key === service);
    rail.select(null);assert.equal(rail.operating(train),false);
    rail.select({serviceKey:service});assert.equal(rail.operating(train),true);
  }
  rail.select(null);
});

test('stop names, route labels and service status translate into both Chinese editions', () => {
  for (const locale of ['zh-HK','zh-CN']) {
    for (const text of ['Western Market ↔ Shau Kei Wan','North Point ↔ Shek Tong Tsui',
        'Light Rail 751P','Next vehicle in 12 s','Terminates here','Moving rail services'])
      assert.doesNotMatch(phrase(text,locale),/[a-z]{2}/i);
    for (const [en] of Object.values(rail.stops)) assert.notEqual(phrase(en,locale),en);
  }
});
