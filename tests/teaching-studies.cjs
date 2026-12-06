const test = require('node:test');
const assert = require('node:assert/strict');
const studies = require('../dist/teaching-studies.js');
const data = require('../dist/study-data.js');
const marine = require('../dist/marine.js');
const {stations} = require('../dist/mtr-data.js');
const {phrase} = require('../dist/language.js');

test('the show clock starts at 20:00 Hong Kong time on the shared exercise timeline', () => {
  assert.deepEqual([0, 24, 59, 60, 71, 360].map(studies.showTime),
    ['20:00:00', '20:00:24', '20:00:59', '20:01:00', '20:01:11', '20:06:00']);
  for (const lang of ['zh-HK', 'zh-CN']) assert.match(phrase('Simulated Hong Kong time (UTC+8)', lang), /香港時間|香港时间/);
});

test('each comparison has a usable map frame and a label in both Chinese scripts', () => {
  for (const mode of studies.modes) {
    for (const [index, label] of mode.options.entries()) {
      const place = studies.chartPlace(mode.key, index);
      assert.equal(place.variant, index);
      assert.equal(place.study, mode.key);
      assert.equal(place.name, label);
      assert.ok(Number.isFinite(place.x) && Number.isFinite(place.y) && place.zoom > 0);
      for (const lang of ['zh-HK', 'zh-CN']) {
        assert.match(phrase(label, lang), /\p{Script=Han}/u);
        assert.match(phrase(mode.name, lang), /\p{Script=Han}/u);
      }
    }
  }
});

test('each shore looks into the show and ferry occupancy changes during the exercise', () => {
  const [nw,,se] = studies.corners;
  const north = (nw[1] + se[1]) / 2, east = (nw[0] + se[0]) / 2;
  for (const index of [1, 2]) {
    const shore = studies.chartPlace('show', index);
    const x = (shore.x-50)*87, z = (shore.y-50)*58;
    const bearing = (360 + Math.atan2(east-x, z-north)*180/Math.PI) % 360;
    assert.ok(Math.abs(shore.bearing - bearing) < .001);
  }
  const occupancy = new Set();
  for (let time = 0; time <= 360; time++) {
    occupancy.add(['central-star', 'wan-chai-star'].some(key => {
      const {x,z} = marine.state(marine.services[key], time);
      return x >= nw[0] && x <= se[0] && z >= nw[1] && z <= se[1];
    }));
  }
  assert.deepEqual(occupancy, new Set([true, false]));
});

test('the rooftop and pier share a departure but have different endpoints and obstructions', () => {
  const {pier, roof} = data.routes;
  assert.deepEqual(pier.rows[0], roof.rows[0]);
  assert.notDeepEqual(pier.rows.at(-1).slice(0,2), roof.rows.at(-1).slice(0,2));
  assert.equal(pier.arrivalHeight, 0);
  assert.ok(roof.arrivalHeight > 0);
  for (const [variant, route] of [pier, roof].entries()) {
    const heights = studies.aircraftProfile(route, variant);
    assert.equal(heights.length, route.rows.length);
    assert.equal(heights[0] - route.rows[0][3], 3);
    assert.equal(heights.at(-1) - route.rows.at(-1)[3], variant ? roof.arrivalHeight : 3);
  }
  const heights = studies.aircraftProfile(roof, 1);
  const i = studies.constraintIndex(roof.rows, heights);
  const crossed = roof.rows[i];
  assert.ok(i > 0 && i < heights.length-1);
  assert.ok(heights[i] < crossed[3] + crossed[4]);
});

test('parcel rings account for holes and each transit reference resolves to a real mapped exit', () => {
  const area = ring => Math.abs(ring.slice(1).reduce((sum,[x,z],i) => {
    const [px,pz] = ring[i];
    return sum + px*z - pz*x;
  }, 0)) / 2;
  assert.equal(data.parcels.length, 4);
  for (const parcel of data.parcels) {
    const [outer, ...holes] = parcel.rings;
    const total = area(outer) - holes.reduce((sum, ring) => sum+area(ring), 0);
    assert.ok(Math.abs(total-parcel.area) <= .5, parcel.name);
    assert.ok(parcel.openArea >= 0 && parcel.openArea <= parcel.area && parcel.roof > 0);
    const station = Object.values(stations).find(s => s.en === parcel.station);
    assert.ok(station.exits.some(([ref]) => ref === parcel.exit));
    assert.ok(Number.isFinite(parcel.exitDistance) && parcel.exitDistance >= 0);
  }
});

test('the water and land comparison holds the endpoints constant', () => {
  const {water, land} = data.routes;
  assert.deepEqual(water.rows[0].slice(0, 2), land.rows[0].slice(0, 2));
  assert.deepEqual(water.rows.at(-1).slice(0, 2), land.rows.at(-1).slice(0, 2));
  assert.ok(water.land < water.length*.2);
  assert.ok(land.land > land.length*.8 && land.land <= land.length);
});

test('both ground-team alternatives follow original Lion Rock trails behind a ridge', () => {
  const {paths} = require('../dist/lion-rock-buildings.json').spaces;
  assert.equal(data.trails.length, 2);
  for (const trail of data.trails) {
    assert.ok(paths.some(([kind, points]) => kind === 'path' && JSON.stringify(points) === JSON.stringify(trail.line)));
    assert.deepEqual(trail.line[0], trail.ray.rows[0].slice(0, 2));
    assert.deepEqual(trail.line.at(-1), trail.ray.rows.at(-1).slice(0, 2));
    assert.ok(trail.path.length > trail.ray.length);
    const sightline = studies.sightProfile(trail);
    const obstruction = Math.max(...trail.ray.rows.map((r, i) => r[3] - sightline[i]));
    assert.equal(trail.blocked, Math.round(obstruction));
    assert.ok(trail.blocked > 0);
  }
});
