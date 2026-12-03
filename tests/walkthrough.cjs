const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../dist/model.js');

test('two player-designed Easy schedules win with different costs', () => {
  const held = game.restore('practice', [4, 'ma', 28, 'ma']);
  const rushed = game.restore('practice', ['rush:M2', 'ma', 27, 'ma']);
  for (const run of [held, rushed]) {
    assert.equal(run.state.finished, true);
    assert.equal(game.totals(run.state).stars, 3);
  }
  assert.equal(game.totals(held.state).profit, 83);
  assert.equal(game.totals(rushed.state).profit, 80);
});

test('Tai Po kitchen call can catch an earlier pickup, charges once, and replays', () => {
  const start = game.fresh('park');
  const called = game.step(start, 'rush:P2');
  assert.equal(called.now, start.now);
  assert.equal(game.totals(called).profit, -game.rushFee);
  assert.equal(game.project(called, 'tai').handoff, 10);
  assert.equal(game.project(called, 'tai').receipts.length, 2);
  assert.equal(game.project(start, 'tai').receipts.length, 1);
  assert.equal(game.step(called, 'rush:P2'), called);
  assert.equal(game.step(start, 'rush:P3'), start);
  const normal = game.step(start, 3);
  assert.equal(game.project(normal, 'tai').handoff, 25);
  assert.deepEqual(game.rushOptions(called), []);
  assert.deepEqual(game.restore('park', ['rush:P2']).state, called);
  assert.deepEqual(game.restore('park', []).state, start);
});

test('the clock supports individual minutes through close, including long saved histories', () => {
  const start = game.fresh('split');
  const minutes = Array.from({length:48}, (_, i) => i+1);
  const resumed = game.restore('split', minutes);
  assert.equal(resumed.state.now, 48);
  assert.deepEqual(resumed.actions, minutes);
  for (const invalid of [0,-1,1.5,66,NaN,Infinity]) assert.equal(game.step(start, invalid), start);
  assert.equal(game.step(start,65).finished,true);
});

for (const key of game.progression) {
  const level = game.levels[key];
  test(level.name + ' walkthrough earns three stars from a new shift', () => {
    let state = game.fresh(key);
    for (const action of level.winningMoves) {
      const next = game.step(state, action);
      assert.notEqual(next, state, 'Unavailable move at ' + game.time(state.now) + ': ' + action);
      state = next;
    }
    assert.equal(state.finished, true);
    assert.equal(game.totals(state).stars, 3);
  });
}
