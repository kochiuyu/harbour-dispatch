const test = require('node:test');
const assert = require('node:assert/strict');
const {runTimetable, recommendation} = require('../dist/simulations/harbour-air-taxi/exercise.js');

test('both passengers can take the 09:20 crossing from Central', () => {
  assert.deepEqual(runTimetable(false), {
    journeys: [
      {atPier: 1, departure: 20, landing: 25, wait: 19},
      {atPier: 11, departure: 20, landing: 25, wait: 9}
    ],
    flights: [{aircraft: 1, direction: 'outbound', scheduled: 20, departure: 20, landing: 25}],
    waiting: [],
    meanWait: 14,
    operatingCost: 600,
    stagingCost: 0,
    totalCost: 600,
    lateDepartures: 0,
    meetsTarget: false
  });
});

test('adding 09:10 saves only the first passenger ten minutes and costs one extra flight', () => {
  const baseline = runTimetable(false);
  const extra = runTimetable(true);
  assert.deepEqual(extra.journeys, [
    {atPier: 1, departure: 10, landing: 15, wait: 9},
    baseline.journeys[1]
  ]);
  assert.equal(extra.meanWait, 9);
  assert.equal(extra.operatingCost - baseline.operatingCost, 600);
  assert.deepEqual(runTimetable(false), baseline);
});

test('one aircraft can serve a single departure for the same crossing cost as two staged aircraft', () => {
  assert.deepEqual(runTimetable(false, 1), runTimetable(false, 2));
});

test('a single aircraft must fly back empty and turn around before collecting the second passenger', () => {
  const actual = runTimetable(true, 1);
  assert.deepEqual(actual.flights, [
    {aircraft: 1, direction: 'outbound', scheduled: 10, departure: 10, landing: 15},
    {aircraft: 1, direction: 'return', scheduled: null, departure: 17, landing: 22},
    {aircraft: 1, direction: 'outbound', scheduled: 20, departure: 24, landing: 29}
  ]);
  assert.deepEqual(actual.journeys.map(p => p.wait), [9, 13]);
  assert.equal(actual.meanWait, 11);
  assert.equal(actual.operatingCost, 1800);
});

test('two aircraft serve both departures on time without an empty return', () => {
  const actual = runTimetable(true, 2);
  assert.deepEqual(actual.flights, [
    {aircraft: 1, direction: 'outbound', scheduled: 10, departure: 10, landing: 15},
    {aircraft: 2, direction: 'outbound', scheduled: 20, departure: 20, landing: 25}
  ]);
  assert.equal(actual.meanWait, 9);
  assert.equal(actual.operatingCost, 1200);
});

test('a full rush flight boards in arrival order and counts the outstanding wait at 09:30', () => {
  const result = runTimetable(false, 2, {rush: true, stagingPrice: 300});
  assert.deepEqual(result.journeys.map(p => [p.atPier, p.wait]), [[1, 19], [6, 14]]);
  assert.deepEqual(result.waiting, [{atPier: 11, wait: 19}]);
  assert.equal(result.meanWait, 16.5);
  assert.equal(result.meetsTarget, false);
  assert.equal(result.stagingCost, 300, 'a second staged aircraft incurs its fee even when idle');
  assert.equal(result.totalCost, 900);
});

test('both fleets serve the rush within the wait target and break even at a HK$600 staging fee', () => {
  for (const fee of [0, 300, 600, 900, 1200]) {
    const conditions = {rush: true, stagingPrice: fee};
    const one = runTimetable(true, 1, conditions);
    const two = runTimetable(true, 2, conditions);
    assert.deepEqual(one.journeys.map(p => p.wait), [9, 4, 13]);
    assert.deepEqual(two.journeys.map(p => p.wait), [9, 4, 9]);
    assert.equal(one.meanWait, 26 / 3);
    assert.equal(two.meanWait, 22 / 3);
    assert.deepEqual([one.meetsTarget, two.meetsTarget], [true, true]);
    assert.deepEqual([one.lateDepartures, two.lateDepartures], [1, 0]);
    assert.equal(one.totalCost, 1800);
    assert.equal(two.totalCost - one.totalCost, fee - 600);
    assert.equal(recommendation({...conditions, earlyFlight: true, fleetSize: 1}), fee >= 600 ? 'lowestCost' : 'tryCheaper');
    assert.equal(recommendation({...conditions, earlyFlight: true, fleetSize: 2}), fee <= 600 ? 'lowestCost' : 'tryCheaper');
  }
});

test('recommendations require both complete service and an average wait within the target', () => {
  assert.equal(recommendation({rush: true, earlyFlight: false, fleetSize: 1, stagingPrice: 0}), 'leftBehind');
  assert.equal(recommendation({rush: false, earlyFlight: true, fleetSize: 1, stagingPrice: 900}), 'longWait');
  assert.equal(recommendation({rush: false, earlyFlight: true, fleetSize: 2, stagingPrice: 900}), 'lowestCost');
});
