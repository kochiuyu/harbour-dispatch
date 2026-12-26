const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Analytics = require('../tools/operator/analytics.js');

function loadEngine() {
  const html = fs.readFileSync(path.join(__dirname, '../dist/simulations/operator/index.html'), 'utf8');
  const match = html.match(/<script>'use strict';\n(const Engine=[\s\S]*?)<\/script>/);
  assert.ok(match, 'Operator Engine script');
  const sandbox = {module: {exports: {}}};
  vm.runInNewContext(match[1], sandbox);
  return sandbox.module.exports;
}

const Engine = loadEngine();

function feasibleQuotes(site, replay, cash, offers) {
  const found = [];
  for (let local = 0; local <= offers[0]; local++) {
    for (let longer = 0; longer <= offers[1]; longer++) {
      const quote = Engine.quote(site, replay, cash, offers, [local, longer]);
      if (quote.valid) found.push(quote);
    }
  }
  return found;
}

function bruteForce(site, replay, deck) {
  let best = null;
  function consider(candidate) {
    if (!best || candidate.profit > best.profit
      || (candidate.profit === best.profit && candidate.days > best.days)
      || (candidate.profit === best.profit && candidate.days === best.days && candidate.served > best.served)) {
      best = candidate;
    }
  }
  function walk(day, cash, served, missed, points, schedule) {
    if (day === 5 || cash < Engine.sites[site].rent) {
      consider({
        profit: cash - 260,
        closing: cash,
        served, missed, points,
        schedule: schedule.map(q => q.slice()),
        days: day,
        stop: day < 5,
        survived: day === 5
      });
      return;
    }
    for (const quote of feasibleQuotes(site, replay, cash, deck[day])) {
      schedule.push(quote.q.slice());
      walk(day + 1, quote.closing, served + quote.served, missed + quote.missed, points + quote.points, schedule);
      schedule.pop();
    }
  }
  walk(0, 260, 0, 0, 0, []);
  return best;
}

function replaySchedule(site, replay, deck, schedule) {
  let cash = 260, served = 0, missed = 0, points = 0;
  for (let day = 0; day < schedule.length; day++) {
    assert.ok(cash >= Engine.sites[site].rent, 'opened a day below rent');
    const quote = Engine.quote(site, replay, cash, deck[day], schedule[day]);
    assert.equal(quote.valid, true);
    cash = quote.closing;
    served += quote.served;
    missed += quote.missed;
    points += quote.points;
  }
  const stop = schedule.length < 5 && cash < Engine.sites[site].rent;
  if (schedule.length < 5) assert.equal(stop, true);
  if (schedule.length === 5) assert.equal(cash >= 0, true);
  return {cash, profit: cash - 260, served, missed, points, days: schedule.length, stop, survived: schedule.length === 5};
}

function play(code, site, why, jobs) {
  let state = Engine.start(code);
  state = Engine.act(state, 'site', site);
  state = Engine.act(state, 'why', why);
  state = Engine.act(state, 'open');
  for (const q of jobs) {
    state = Engine.act(state, 'set', q);
    state = Engine.act(state, 'commit');
    const now = Engine.read(state).at(-1);
    if (now.stage === 'slip') state = Engine.act(state, 'next');
    if (Engine.read(state).at(-1).stage === 'end') break;
  }
  return Engine.read(state).at(-1);
}

function seed(tier, n) {
  return 'OP1-' + tier + '-' + n.toString(16).toUpperCase().padStart(8, '0');
}

const randomCodes = [];
for (const tier of ['Q', 'M', 'B']) {
  for (const n of [0x00003DDE, 0x0001D001, 0x0007FD7D, 0x0014C645, 0x00A1B2C3, 0x00C0FFEE, 0x1234ABCD, 0x00F00D42]) {
    randomCodes.push(seed(tier, n));
  }
}

test('Analytics loads as a CommonJS module and as a browser global IIFE', () => {
  assert.equal(typeof Analytics.solveOptimal, 'function');
  const source = fs.readFileSync(path.join(__dirname, '../tools/operator/analytics.js'), 'utf8');
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  assert.equal(typeof sandbox.Analytics.solveOptimal, 'function');
  assert.equal(typeof sandbox.Analytics.analyzeRun, 'function');
  assert.equal(typeof sandbox.Analytics.compareBases, 'function');
  assert.equal(typeof sandbox.Analytics.playstyleBadge, 'function');
  assert.doesNotMatch(source, /\brequire\s*\(|\bimport\s/);
});

test('exact DP matches brute force on OP1-M-CLASS for both bases and rounds', () => {
  const deck = Engine.cards('OP1-M-CLASS');
  for (const site of [0, 1]) {
    for (const replay of [0, 1]) {
      const solved = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', site, replay);
      const brute = bruteForce(site, replay, deck);
      const replayed = replaySchedule(site, replay, deck, solved.schedule);
      assert.equal(solved.profit, brute.profit, `CLASS site ${site} round ${replay + 1} profit`);
      assert.equal(solved.closing, brute.closing);
      assert.equal(solved.served, brute.served);
      assert.equal(solved.missed, brute.missed);
      assert.equal(solved.points, brute.points);
      assert.equal(solved.survived, brute.survived);
      assert.equal(solved.days, brute.days);
      assert.equal(replayed.profit, solved.profit);
      assert.equal(replayed.cash, solved.closing);
      assert.deepEqual(solved.schedule.length, solved.days);
    }
  }
});

test('exact DP matches brute force on random Q/M/B seeds in both rounds', () => {
  for (const code of randomCodes) {
    const deck = Engine.cards(code);
    for (const site of [0, 1]) {
      for (const replay of [0, 1]) {
        const solved = Analytics.solveOptimal(Engine, code, site, replay);
        const brute = bruteForce(site, replay, deck);
        assert.equal(solved.profit, brute.profit, `${code} site ${site} replay ${replay}`);
        assert.equal(solved.closing, brute.closing);
        assert.equal(solved.served, brute.served);
        assert.equal(solved.missed, brute.missed);
        assert.equal(solved.survived, brute.survived);
        const replayed = replaySchedule(site, replay, deck, solved.schedule);
        assert.equal(replayed.profit, solved.profit);
        assert.equal(replayed.points, solved.points);
      }
    }
  }
});

test('cash-constrained early stop is recognised when even optimal play cannot reopen', () => {
  const code = 'OP1-Q-00003DDE';
  const solved = Analytics.solveOptimal(Engine, code, 1, 0);
  const brute = bruteForce(1, 0, Engine.cards(code));
  assert.equal(solved.profit, brute.profit);
  assert.equal(solved.survived, false);
  assert.equal(solved.stop, true);
  assert.ok(solved.days < 5);
  assert.ok(solved.closing < Engine.sites[1].rent);
  assert.ok(solved.profit < 0);
});

test('daily profit-greedy is not always 5-day optimal when later rent would lose more cash', () => {
  const code = 'OP1-Q-0007FD7D';
  const site = 1, replay = 1;
  const deck = Engine.cards(code);
  const solved = Analytics.solveOptimal(Engine, code, site, replay);
  let cash = 260, greedyProfitDays = [];
  for (let day = 0; day < 5; day++) {
    if (cash < Engine.sites[site].rent) break;
    let best = null;
    for (const quote of feasibleQuotes(site, replay, cash, deck[day])) {
      if (!best || quote.profit > best.profit) best = quote;
    }
    greedyProfitDays.push(best.q.slice());
    cash = best.closing;
  }
  const greedyProfit = cash - 260;
  assert.ok(solved.profit > greedyProfit, 'optimal keeps a higher closing cash than daily greedy');
  assert.equal(solved.profit, bruteForce(site, replay, deck).profit);
  assert.notDeepEqual(solved.schedule, greedyProfitDays);
});

test('within-day liquidity can block the unconstrained time-feasible maximum', () => {
  const code = 'OP1-Q-0004CB4B';
  const site = 1, replay = 0;
  const deck = Engine.cards(code);
  const solved = Analytics.solveOptimal(Engine, code, site, replay);
  let cash = 260, blocked = false;
  for (let day = 0; day < solved.schedule.length; day++) {
    const offers = deck[day];
    let unconstrained = null, feasible = null;
    for (let local = 0; local <= offers[0]; local++) {
      for (let longer = 0; longer <= offers[1]; longer++) {
        const quote = Engine.quote(site, replay, cash, offers, [local, longer]);
        if (quote.time <= 60 && (!unconstrained || quote.profit > unconstrained.profit)) unconstrained = quote;
        if (quote.valid && (!feasible || quote.profit > feasible.profit)) feasible = quote;
      }
    }
    if (unconstrained && feasible && (unconstrained.q[0] !== feasible.q[0] || unconstrained.q[1] !== feasible.q[1])) {
      blocked = true;
      assert.ok(unconstrained.left < 0);
    }
    const chosen = Engine.quote(site, replay, cash, offers, solved.schedule[day]);
    assert.equal(chosen.valid, true);
    cash = chosen.closing;
  }
  assert.equal(blocked, true);
  assert.equal(solved.profit, bruteForce(site, replay, deck).profit);
});

test('solveOptimal stays under 10 ms per scenario', () => {
  const codes = ['OP1-M-CLASS', ...randomCodes];
  for (const code of codes) {
    for (const site of [0, 1]) {
      for (const replay of [0, 1]) {
        const start = process.hrtime.bigint();
        Analytics.solveOptimal(Engine, code, site, replay);
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        assert.ok(ms < 10, `${code} site ${site} replay ${replay} took ${ms.toFixed(2)} ms`);
      }
    }
  }
});

test('Only a full hour counts as full, including skipped and partially served days', () => {
  const run = play('OP1-M-CLASS', 0, 0, [[0, 0], [1, 0]]);
  const report = Analytics.analyzeRun(Engine, 'OP1-M-CLASS', run);
  assert.deepEqual(report.dayInsights.map(day => day.bottleneck), ['available', 'available']);
  for (const replay of [0, 1]) {
    for (const [cash, q, expected] of [
      [60, [0, 0], 'cash'], [76, [0, 0], replay ? 'cash' : 'available'],
      [260, [6, 0], 'full'], [260, [4, 1], 'time'], [260, [2, 1], 'demand']
    ]) {
      const offers = expected === 'demand' ? [2, 1] : [8, 2];
      const row = Engine.quote(0, replay, cash, offers, q);
      assert.equal(Engine.bottleneck(0, replay, row), expected);
    }
  }
});

test('analyzeRun scores a finished class run against the exact optimum', () => {
  const optimal = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0);
  const run = play('OP1-M-CLASS', 0, 0, optimal.schedule);
  assert.equal(run.stage, 'end');
  const report = Analytics.analyzeRun(Engine, 'OP1-M-CLASS', run);
  assert.equal(report.optimal.profit, optimal.profit);
  assert.equal(report.profit, optimal.profit);
  assert.equal(report.efficiency.percent, 100);
  assert.equal(report.efficiency.stars, 3);
  assert.equal(report.dayInsights.length, 5);
  assert.deepEqual(Array.from(report.dayInsights, day => day.demand), ['Q', 'B', 'M', 'Q', 'B']);
  assert.ok(report.dayInsights.every(day => ['time', 'cash', 'demand', 'full', 'stopped'].includes(day.bottleneck)));
  const expectedPoints = optimal.schedule.reduce((sum, q) => sum + q[0] * 1 + q[1] * 2, 0);
  assert.equal(report.hypotheticalNoisePoints, expectedPoints);
  assert.equal(report.hypotheticalNoiseFee, expectedPoints);
});

test('analyzeRun handles a weaker finished run, an in-progress run, and non-positive optima', () => {
  const weak = play('OP1-M-CLASS', 1, 1, [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  const weakReport = Analytics.analyzeRun(Engine, 'OP1-M-CLASS', weak);
  assert.ok(weakReport.profit < weakReport.optimal.profit);
  assert.ok(weakReport.efficiency.percent < 100);
  assert.ok([1, 2, 3].includes(weakReport.efficiency.stars));
  assert.equal(weakReport.efficiency.stars, 1);

  let state = Engine.start('OP1-M-CLASS');
  state = Engine.act(state, 'site', 0);
  state = Engine.act(state, 'why', 2);
  state = Engine.act(state, 'open');
  state = Engine.act(state, 'set', [2, 1]);
  state = Engine.act(state, 'commit');
  const mid = Engine.read(state).at(-1);
  const midReport = Analytics.analyzeRun(Engine, 'OP1-M-CLASS', mid);
  assert.equal(midReport.dayInsights.length, 1);
  assert.equal(midReport.dayInsights[0].demand, 'Q');
  assert.equal(midReport.optimal.profit, Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0).profit);

  const stopRun = play('OP1-Q-00003DDE', 1, 0, Analytics.solveOptimal(Engine, 'OP1-Q-00003DDE', 1, 0).schedule);
  const stopReport = Analytics.analyzeRun(Engine, 'OP1-Q-00003DDE', stopRun);
  assert.equal(stopReport.stop, true);
  assert.ok(stopReport.optimal.profit <= 0);
  assert.equal(stopReport.efficiency.percent, 100);
  assert.equal(stopReport.efficiency.stars, 3);
  assert.equal(stopReport.dayInsights.at(-1).bottleneck, 'stopped');
});

test('compareBases reports the winning base, advantage, and Round 2 flips', () => {
  const first = Analytics.compareBases(Engine, 'OP1-M-CLASS', 0);
  const second = Analytics.compareBases(Engine, 'OP1-M-CLASS', 1);
  assert.equal(first.yard.profit, Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0).profit);
  assert.equal(first.hub.profit, Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 1, 0).profit);
  assert.equal(first.winner, first.yard.profit === first.hub.profit ? 'tie' : first.yard.profit > first.hub.profit ? 0 : 1);
  assert.equal(first.advantage, Math.abs(first.yard.profit - first.hub.profit));
  assert.equal(first.flipped, false);
  assert.equal(second.baselineWinner, first.winner);
  assert.equal(second.flipped, first.winner !== second.winner);
  assert.equal(first.winner, 1);
  assert.equal(second.winner, 0);
  assert.equal(second.flipped, true);

  const tied = Analytics.compareBases(Engine, seed('Q', 0x00224ACA), 0);
  if (tied.yard.profit === tied.hub.profit) assert.equal(tied.winner, 'tie');
});

function fiveDays(partial) {
  return Array.from({length: 5}, (_, i) => ({
    time: 20,
    left: 80,
    cashBeforeFares: 80,
    q: [1, 0],
    served: 1,
    ...(partial && partial[i] ? partial[i] : partial && !Array.isArray(partial) ? partial : {})
  }));
}

test('playstyleBadge awards optimal, clock, quiet, cash, volume and steady deterministically', () => {
  const optimalRun = play('OP1-M-CLASS', 0, 0, Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0).schedule);
  const optimal = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0);
  const optimalBadge = Analytics.playstyleBadge(optimalRun, optimal);
  assert.equal(optimalBadge.id, 'optimal');
  assert.ok(optimalBadge.stats.cash >= optimal.closing);
  assert.deepEqual(Analytics.playstyleBadge(optimalRun, {cash: optimal.closing}).id, 'optimal');

  const clock = Analytics.playstyleBadge({
    days: 5, cash: 280, site: 1, round: 1, stop: false,
    rows: fiveDays({time: 54, left: 90, cashBeforeFares: 90, q: [2, 1], served: 3}),
    totals: {served: 15}
  }, {cash: 420});
  assert.equal(clock.id, 'clock');
  assert.ok(clock.stats.utilization >= 0.85);

  const quiet = Analytics.playstyleBadge({
    days: 5, cash: 270, site: 0, round: 1, stop: false,
    rows: fiveDays({time: 20, left: 88, cashBeforeFares: 88, q: [2, 0], served: 2}),
    totals: {served: 10}
  }, {closing: 410});
  assert.equal(quiet.id, 'quiet');
  assert.ok(quiet.stats.avgNoise <= 1.6);

  const quietRound2 = Analytics.playstyleBadge({
    days: 5, cash: 265, site: 0, k: 1, stop: false,
    rows: fiveDays({time: 18, left: 70, cashBeforeFares: 70, q: [1, 0], served: 1, noisePoints: 1}),
    totals: {served: 5}
  }, {cash: 390});
  assert.equal(quietRound2.id, 'quiet');

  const cash = Analytics.playstyleBadge({
    days: 5, cash: 250, site: 1, round: 1, stop: false,
    rows: fiveDays([
      {time: 18, left: 36, cashBeforeFares: 36, q: [2, 0], served: 2},
      {time: 18, left: 72, cashBeforeFares: 72, q: [2, 0], served: 2},
      {time: 18, left: 74, cashBeforeFares: 74, q: [1, 0], served: 1},
      {time: 18, left: 76, cashBeforeFares: 76, q: [1, 0], served: 1},
      {time: 18, left: 78, cashBeforeFares: 78, q: [1, 0], served: 1}
    ]),
    totals: {served: 7}
  }, {cash: 400});
  assert.equal(cash.id, 'cash');
  assert.equal(cash.stats.tightCash, true);

  const volume = Analytics.playstyleBadge({
    days: 5, cash: 255, site: 1, round: 1, stop: false,
    rows: fiveDays({time: 30, left: 82, cashBeforeFares: 82, q: [2, 1], served: 3}),
    totals: {served: 15}
  }, {cash: 400});
  assert.equal(volume.id, 'volume');
  assert.ok(volume.stats.served >= 14);
  assert.ok(volume.stats.utilization < 0.85);

  const steadyStop = Analytics.playstyleBadge({
    days: 3, cash: 80, site: 1, round: 1, stop: true,
    rows: fiveDays().slice(0, 3),
    totals: {served: 3}
  }, {cash: 400});
  assert.equal(steadyStop.id, 'steady');

  const steadyQuietMiss = Analytics.playstyleBadge({
    days: 5, cash: 240, site: 1, round: 1, stop: false,
    rows: fiveDays({time: 24, left: 84, cashBeforeFares: 84, q: [1, 1], served: 2}),
    totals: {served: 10}
  }, {cash: 400});
  assert.equal(steadyQuietMiss.id, 'steady');
});
