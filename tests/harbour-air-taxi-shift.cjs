const test = require('node:test');
const assert = require('node:assert/strict');
const {initial, inspect, decide, mapSnapshot} = require('../dist/simulations/harbour-air-taxi/shift.js');

function play(actions) {
  let state = initial();
  for (const move of actions) {
    const next = decide(state, move);
    assert.notEqual(next, state, move + ' unavailable at 09:' + state.now);
    state = next;
  }
  return {state, view: inspect(state)};
}

test('the opening decision trades a connection against filling the second seat', () => {
  const early = play(['send', 'hold']);
  const held = play(['hold', 'send']);
  assert.equal(early.state.now, 6);
  assert.deepEqual(early.state.flights[0].boarded, [1]);
  assert.deepEqual(held.state.flights[0].boarded, [1, 6]);
  assert.equal(early.view.transfer, 'made');
  assert.equal(held.view.transfer, 'missed');
  assert.equal(early.view.delivered, 1);
  assert.equal(held.view.delivered, 0);
});

test('a player can recall the aircraft and complete the shift with three paid crossings', () => {
  const {state, view} = play(['send', 'hold', 'hold', 'back', 'hold', 'hold', 'hold', 'send', 'hold']);
  assert.deepEqual(state.flights.map(f => [f.departure, f.landing, f.boarded]), [[1, 6, [1]], [8, 13, []], [15, 20, [6, 11]]]);
  assert.equal(view.finished, true);
  assert.equal(view.meetsTarget, true);
  assert.equal(view.meanWait, 13 / 3);
  assert.equal(view.transfer, 'made');
  assert.equal(view.cost, 1800);
  for (const move of ['back', 'hold', 'send', 'reserve']) assert.equal(decide(state, move), state);
});

test('a reserve enables a second simultaneous dispatch and costs its fee exactly once', () => {
  const {state, view} = play(['hold', 'hold', 'reserve', 'send', 'send', 'hold']);
  assert.deepEqual(state.flights.map(f => [f.aircraft, f.departure, f.boarded]), [[1, 11, [1, 6]], [2, 11, [11]]]);
  assert.equal(view.delivered, 3);
  assert.equal(view.cost, 2100);
  assert.equal(view.transfer, 'missed');
  assert.equal(decide(state, 'reserve'), state);
});

test('passengers wait until departure, and an aircraft must land and turn before returning', () => {
  const {state, view} = play(['send', 'hold']);
  assert.equal(view.fleet[0].status, 'turning');
  assert.equal(decide(state, 'back'), state);
  assert.equal(decide(state, 'send'), state);
  const ready = decide(state, 'hold');
  assert.equal(ready.now, 8);
  assert.ok(inspect(ready).allowed.back);
  assert.equal(inspect(decide(ready, 'back')).delivered, 1);
  assert.equal(state.flights.length, 1, 'the prior turn can be restored for undo');
});

test('waiting can lose the shift, and a last departure at 09:25 can still land at the cutoff', () => {
  const {state, view} = play(['hold', 'hold', 'hold', 'hold']);
  assert.equal(state.now, 30);
  assert.equal(view.finished, true);
  assert.equal(view.meetsTarget, false);
  assert.equal(view.meanWait, null);
  assert.deepEqual(view.queue.map(p => p.wait), [29, 24, 19]);
  const last = play(['hold', 'hold', 'hold', 'send', 'hold']);
  assert.equal(last.view.delivered, 2);
  assert.equal(last.view.finished, true);
  assert.equal(last.view.meetsTarget, false);
});

test('the map uses the same clock, direction, occupancy and reserve aircraft as the desk', () => {
  const initialState = initial();
  assert.equal(decide(initialState, 'minute'), initialState);
  const outbound = play(['send', 'minute', 'minute', 'reserve']).state;
  assert.deepEqual(mapSnapshot(outbound, true), {
    type: 'harbour-air-taxi-state', minute: 3, animate: true, fleet: [
      {id: 1, position: 0.4, to: 'tst', status: 'flying', load: 1},
      {id: 2, position: 0, to: 'central', status: 'ready', load: 0}
    ]
  });
  const back = play(['send', 'hold', 'hold', 'back', 'minute']).state;
  assert.deepEqual(mapSnapshot(back).fleet[0], {id: 1, position: 0.8, to: 'central', status: 'flying', load: 0});
  const arrived = play(['send', 'hold']).state;
  assert.deepEqual(mapSnapshot(arrived).fleet[0], {id: 1, position: 1, to: 'tst', status: 'turning', load: 0});
  assert.deepEqual(mapSnapshot(initialState).fleet[0], {id: 1, position: 0, to: 'central', status: 'ready', load: 0});
});
