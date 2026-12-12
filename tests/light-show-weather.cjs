const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nights, decide, phase, pose, count } = require('../dist/simulations/harbour-light-show/performance.js');

test('three weather forecasts reward running, waiting and cancelling respectively', () => {
  const expected = [
    [['completed',5000],['completed',3800],['cancelled',-2000]],
    [['recalled',-7000],['completed',3800],['cancelled',-2000]],
    [['grounded',-7000],['grounded',-8200],['cancelled',-2000]]
  ];
  for (const [i, night] of nights.entries()) {
    for (const [j, action] of ['run','delay','cancel'].entries()) {
      const r = decide(action, night);
      assert.deepEqual([r.status,r.net],expected[i][j]);
      assert.equal(r.fee - r.operating - r.waiting - r.cancellation, r.net);
    }
  }
});

test('wind and visibility independently determine the selected slot at their boundaries', () => {
  const run = (wind,visibility) => decide('run', {run:{wind,visibility}});
  assert.equal(run(29,2).status,'completed');
  assert.equal(run(29,1.9).status,'recalled');
  assert.equal(run(30,2).status,'grounded');
  assert.equal(run(30,1.9).status,'grounded');
  const custom = { delay:{wind:12,visibility:0.8} };
  const result = decide('delay',custom);
  custom.delay.visibility = 8;
  assert.equal(result.slot.visibility,0.8);
  assert.equal(decide('delay',custom).status,'completed');
});

test('the practice show launches, forms five different shapes and returns all 80 lamps to the deck', () => {
  const result = decide('run',nights[0]);
  const still = time => Array.from({length:count}, (_,i)=>pose(i,time,result));
  assert.equal(count,80);
  assert.deepEqual([0,4,9,14,20,25,29,31].map(t=>phase(result,t)),
    ['lifting','wave','junk','flower','comet','star','landing','completed']);
  for (const t of [4,9,14,20,25]) {
    const lights = still(t);
    assert.equal(new Set(lights.map(point=>point.join(','))).size, count);
    assert.ok(lights.every(([x,y])=>Number.isFinite(x) && y < -.13));
  }
  assert.notDeepEqual(still(4),still(10));
  assert.notDeepEqual(still(10),still(15));
  assert.deepEqual(still(result.end),still(0));
});

test('fog recalls the fleet after the wave, wind and cancellation have no flight time', () => {
  const fog = decide('run',nights[1]);
  assert.equal(fog.end,9);
  assert.deepEqual([0,4,5,9].map(t=>phase(fog,t)),['lifting','wave','returnFog','recalled']);
  for (let i=0;i<count;i++) assert.deepEqual(pose(i,9,fog),pose(i,0,fog));
  for (const action of ['run','cancel']) {
    const r = decide(action,nights[2]);
    assert.equal(r.end,0);
    assert.equal(phase(r,0),r.status);
  }
});

test('the selected festival reaches the skyline before a decision and after a cancellation', () => {
  const {mapFrame} = require('../dist/simulations/harbour-light-show/performance.js');
  const {codes} = require('../dist/simulations/harbour-light-show/festival.js');
  const cancelled = decide('cancel', nights[0]);
  for (const code of codes) {
    assert.equal(mapFrame(null, 0, nights[0], 2, code).festival, code);
    const frame = mapFrame(cancelled, 0, nights[0], 1, code);
    assert.equal(frame.festival, code);
    assert.deepEqual(frame.lights, []);
  }
  assert.equal(mapFrame(null, 0, nights[0], 2).festival, null);
});

test('changing shores keeps the same 80 lights at the same harbour coordinates', () => {
  const { mapFrame } = require('../dist/simulations/harbour-light-show/performance.js');
  const studies = require('../dist/teaching-studies.js');
  const result = decide('run',nights[0]);
  const avenue = mapFrame(result,14,nights[0],2);
  const central = mapFrame(result,14,nights[0],1);
  assert.equal(avenue.tone,'flower');
  assert.equal(avenue.lights.length,80);
  assert.deepEqual(avenue.lights,central.lights);
  const positions = avenue.lights.map(studies.lampPosition);
  const [nw,,se] = studies.corners;
  for (const [east,south,height] of positions) {
    assert.ok(east > nw[0] && east < se[0] && south > nw[1] && south < se[1]);
    assert.ok(height > 2);
  }
  const fog = mapFrame(decide('run',nights[1]),6,nights[1],2);
  assert.ok(fog.fog > avenue.fog);
  assert.equal(mapFrame(decide('cancel',nights[2]),0,nights[2],1).lights.length,0);
  assert.equal(mapFrame(decide('run',nights[2]),0,nights[2],1).tone,'pad');
  assert.equal(studies.setPerformanceFrame(avenue),true);
  assert.equal(avenue.colours.length,count);
  assert.deepEqual(avenue.colours,central.colours);
  for (const change of [{lights:[[NaN,0]]},{shore:0},{fog:1.5},{tone:'unknown'},
    {colours:['#ffffff']},{colours:Array(count).fill('invalid')},{colours:Array(count).fill(null)}]) {
    assert.equal(studies.setPerformanceFrame({...avenue,...change}),false);
    assert.deepEqual(studies.performanceFrame,avenue);
  }
  const legacy = {...avenue};
  delete legacy.colours;
  assert.equal(studies.setPerformanceFrame(legacy),true);
});

test('the movable camera orbits the show from the mapped shore instead of orbiting the viewing site', () => {
  const studies = require('../dist/teaching-studies.js');
  const {show} = require('../dist/study-data.js');
  for (const [variant, shore] of [[1,show.central],[2,show.avenue]]) {
    const p = studies.showCameraPreset(variant);
    const pivot = [(p.x-50)*87,(p.y-50)*58];
    const bearing = p.angle*Math.PI/180, distance = 153/p.zoom/.022;
    const eye = [pivot[0]-Math.sin(bearing)*distance,pivot[1]+Math.cos(bearing)*distance];
    assert.equal(p.tilt,80);
    for (const axis of [0,1]) {
      assert.ok(Math.abs(pivot[axis]-show.centre[axis])<1e-6);
      assert.ok(Math.abs(eye[axis]-shore[axis])<1e-6);
    }
  }
});
