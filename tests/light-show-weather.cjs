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

test('the full show launches, forms three different shapes and returns all 80 lamps to the deck', () => {
  const result = decide('run',nights[0]);
  const still = time => Array.from({length:count}, (_,i)=>pose(i,time,result));
  assert.equal(count,80);
  assert.deepEqual([0,4,10,15,18,20].map(t=>phase(result,t)),
    ['lifting','wave','flower','star','landing','completed']);
  for (const t of [4,10,15]) {
    const lights = still(t);
    assert.equal(new Set(lights.map(point=>point.join(','))).size, count);
    assert.ok(lights.every(([x,y])=>Number.isFinite(x) && y < -.13));
  }
  assert.notDeepEqual(still(4),still(10));
  assert.notDeepEqual(still(10),still(15));
  assert.deepEqual(still(20),still(0));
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
