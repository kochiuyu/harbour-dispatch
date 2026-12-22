const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Coach = require('../tools/operator/coach.js');
const Engine = require('../tools/operator/engine.js');

const langs = ['en', 'zh-HK', 'zh-CN'];
const coachPath = path.join(__dirname, '../tools/operator/coach.js');
const source = fs.readFileSync(coachPath, 'utf8');

function play(code, site, jobs, replay = false) {
  let state = Engine.start(code);
  if (replay) {
    state = play(code, 0, greedyJobs(code, 0, 0), false).state;
    const first = Engine.read(state).at(-1);
    assert.equal(first.stage, 'end');
    state = Engine.act(state, 'replay');
  }
  state = Engine.act(state, 'site', site);
  state = Engine.act(state, 'why', 1);
  state = Engine.act(state, 'open');
  for (const q of jobs) {
    const now = Engine.read(state).at(-1);
    if (now.stage !== 'plan') break;
    state = Engine.act(state, 'set', q);
    state = Engine.act(state, 'commit');
    const after = Engine.read(state).at(-1);
    if (after.stage === 'slip') state = Engine.act(state, 'next');
  }
  return {state, run: Engine.read(state).at(-1)};
}

function planAfter(code, site, jobs, q, replay = false) {
  const opened = play(code, site, jobs, replay);
  let state = opened.state;
  const now = Engine.read(state).at(-1);
  assert.equal(now.stage, 'plan');
  if (q) state = Engine.act(state, 'set', q);
  return Engine.read(state).at(-1);
}

function greedyJobs(code, site, replay) {
  const deck = Engine.cards(code);
  let cash = 260;
  const jobs = [];
  for (let day = 0; day < 5; day++) {
    if (cash < Engine.sites[site].rent) break;
    const offers = deck[day];
    let best = null;
    for (let local = 0; local <= offers[0]; local++) {
      for (let longer = 0; longer <= offers[1]; longer++) {
        const quote = Engine.quote(site, replay, cash, offers, [local, longer]);
        if (quote.valid && (!best || quote.profit > best.profit
          || (quote.profit === best.profit && quote.served > best.served))) {
          best = quote;
        }
      }
    }
    jobs.push(best.q.slice());
    cash = best.closing;
  }
  return jobs;
}

function seed(tier, n) {
  return 'OP1-' + tier + '-' + n.toString(16).toUpperCase().padStart(8, '0');
}

function assertHintShape(hint) {
  assert.ok(hint && typeof hint === 'object');
  assert.ok(['warn', 'tip', 'good'].includes(hint.level), hint.level);
  for (const key of ['tag', 'title', 'body']) {
    assert.equal(typeof hint[key], 'string');
    assert.ok(hint[key].length > 0, key);
    assert.doesNotMatch(hint[key], /undefined|NaN/);
  }
}

function assertPlainCopy(text) {
  assert.equal(typeof text, 'string');
  assert.ok(text.length > 0);
  assert.doesNotMatch(text, /undefined|NaN/);
  assert.doesNotMatch(text, /\b(click|take|choose|select)\s+\d+\s+(local|longer)/i);
  assert.doesNotMatch(text, /[按點击選选]\s*\d+\s*[單单]/);
}

function collectCopy(value, bag = []) {
  if (typeof value === 'string') bag.push(value);
  else if (Array.isArray(value)) value.forEach(item => collectCopy(item, bag));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => collectCopy(item, bag));
  return bag;
}

test('Coach loads as a CommonJS module and as a browser global IIFE', () => {
  assert.equal(typeof Coach.dayHint, 'function');
  assert.equal(typeof Coach.receiptReflection, 'function');
  assert.equal(typeof Coach.baseChecklist, 'function');
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  assert.equal(typeof sandbox.Coach.dayHint, 'function');
  assert.equal(typeof sandbox.Coach.receiptReflection, 'function');
  assert.equal(typeof sandbox.Coach.baseChecklist, 'function');
  assert.match(source, /if\s*\(\s*typeof module\s*!==\s*'undefined'\s*\)\s*module\.exports\s*=\s*Coach/);
  assert.doesNotMatch(source, /\brequire\s*\(|\bimport\s/);
  assert.doesNotMatch(source, /\bdocument\b|\bwindow\b|\bfetch\s*\(|XMLHttpRequest|localStorage/);
});

test('dayHint stays silent outside the plan stage and defaults to English', () => {
  let state = Engine.start('OP1-M-CLASS');
  const setup = Engine.read(state).at(-1);
  assert.equal(setup.stage, 'base');
  assert.equal(Coach.dayHint(Engine, setup, 'en'), null);

  state = Engine.act(state, 'site', 0);
  state = Engine.act(state, 'why', 1);
  state = Engine.act(state, 'open');
  state = Engine.act(state, 'set', [2, 1]);
  state = Engine.act(state, 'commit');
  const slip = Engine.read(state).at(-1);
  assert.equal(slip.stage, 'slip');
  assert.equal(Coach.dayHint(Engine, slip, 'zh-HK'), null);

  const plan = planAfter('OP1-M-CLASS', 0, [], [0, 0]);
  const fallback = Coach.dayHint(Engine, plan);
  const english = Coach.dayHint(Engine, plan, 'en');
  assert.deepEqual(fallback, english);
  assert.equal(Coach.dayHint(Engine, plan, 'fr').title, english.title);
});

test('dayHint warns when the planned close would miss next-day rent', () => {
  const yard = planAfter('OP1-M-CLASS', 0, [[0, 0], [0, 0], [0, 0]], [0, 0]);
  assert.equal(yard.days, 3);
  assert.ok(yard.today.closing < Engine.sites[0].rent);
  const yardHint = Coach.dayHint(Engine, yard, 'en');
  assertHintShape(yardHint);
  assert.equal(yardHint.level, 'warn');
  assert.equal(yardHint.tag, 'rent');
  assert.match(yardHint.body, /HK\$20/);
  assert.match(yardHint.body, /HK\$60/);
  assert.match(yardHint.body, /before fares|cash-before-fares|Rent and delivery costs/i);

  const hub = planAfter('OP1-M-CLASS', 1, [[0, 0]], [0, 0]);
  assert.equal(hub.days, 1);
  assert.ok(hub.today.closing < Engine.sites[1].rent);
  const hubHint = Coach.dayHint(Engine, hub, 'en');
  assert.equal(hubHint.level, 'warn');
  assert.match(hubHint.body, /HK\$60/);
  assert.match(hubHint.body, /HK\$100/);

  const recovered = planAfter('OP1-M-CLASS', 1, [[0, 0]], [0, 2]);
  assert.ok(recovered.today.closing >= Engine.sites[1].rent);
  assert.notEqual(Coach.dayHint(Engine, recovered, 'en').level, 'warn');

  const lastDay = planAfter('OP1-Q-00C0FFEE', 1, greedyJobs('OP1-Q-00C0FFEE', 1, 1).slice(0, 4), [1, 0], true);
  assert.equal(lastDay.days, 4);
  assert.notEqual(Coach.dayHint(Engine, lastDay, 'en') && Coach.dayHint(Engine, lastDay, 'en').level, 'warn');
});

test('dayHint explains a cash-before-fares cap while minutes remain', () => {
  const code = 'OP1-Q-0004CB4B';
  const run = planAfter(code, 1, greedyJobs(code, 1, 0).slice(0, 2), [8, 0]);
  assert.equal(run.days, 2);
  assert.deepEqual(Array.from(run.today.offers), [8, 2]);
  assert.equal(run.today.left, 0);
  assert.ok(60 - run.today.time >= Engine.sites[1].time[1]);
  assert.ok(run.today.closing >= Engine.sites[1].rent);
  const hint = Coach.dayHint(Engine, run, 'en');
  assertHintShape(hint);
  assert.equal(hint.level, 'tip');
  assert.equal(hint.tag, 'cash');
  assert.match(hint.body, /before fares|liquidity|operating cash|Cash left/i);
  assert.match(hint.body, /60-minute|minutes/i);

  const last = planAfter('OP1-Q-00C0FFEE', 1, greedyJobs('OP1-Q-00C0FFEE', 1, 1).slice(0, 4), [1, 0], true);
  assert.equal(last.days, 4);
  assert.ok(last.today.left < Engine.sites[1].cost[0] + Engine.sites[1].points[0]);
  const lastHint = Coach.dayHint(Engine, last, 'en');
  assert.equal(lastHint.tag, 'cash');
  assert.equal(lastHint.level, 'tip');
});

test('dayHint teaches Round 2 noise-fee economics on Market Hub and Longer flights', () => {
  const hub = planAfter('OP1-M-CLASS', 1, [], [2, 1], true);
  assert.equal(hub.k, 1);
  const hint = Coach.dayHint(Engine, hub, 'en');
  assertHintShape(hint);
  assert.equal(hint.level, 'tip');
  assert.equal(hint.tag, 'noise');
  assert.match(hint.body, /HK\$1/);
  assert.match(hint.body, /HK\$3\.00/);
  assert.match(hint.body, /HK\$2\.00/);
  assert.match(hint.body, /per minute|\/min/i);

  const yardLonger = planAfter('OP1-M-CLASS', 0, [], [0, 1], true);
  const yardHint = Coach.dayHint(Engine, yardLonger, 'en');
  assert.equal(yardHint.tag, 'noise');
  assert.match(yardHint.body, /HK\$1\.50/);

  const yardLocalOnlyOffers = planAfter(seed('Q', 0x00003DDE), 0, [], [1, 0], true);
  if (yardLocalOnlyOffers.today.offers[1] === 0) {
    assert.notEqual(Coach.dayHint(Engine, yardLocalOnlyOffers, 'en').tag, 'noise');
  }
});

test('dayHint nudges unused profitable capacity on a live Round 1 plan', () => {
  const empty = planAfter('OP1-M-CLASS', 0, [], [0, 0]);
  const hint = Coach.dayHint(Engine, empty, 'en');
  assertHintShape(hint);
  assert.equal(hint.level, 'tip');
  assert.equal(hint.tag, 'capacity');
  assert.match(hint.body, /cash-before-fares|Cash-before-fares|minutes/i);
  assert.doesNotMatch(hint.body, /\b[0-9]+ local\b/i);

  const quiet = planAfter(seed('Q', 0x0001D001), 0, [], [0, 0]);
  const quietHint = Coach.dayHint(Engine, quiet, 'en');
  assert.equal(quietHint.tag, 'capacity');

  const busy = planAfter(seed('B', 0x00C0FFEE), 1, [], [0, 0]);
  assert.equal(Coach.dayHint(Engine, busy, 'en').tag, 'capacity');
});

test('dayHint praises a well-balanced plan that uses the binding constraint', () => {
  const demand = planAfter('OP1-M-CLASS', 0, [], [2, 1]);
  assert.equal(demand.today.served, 3);
  assert.equal(demand.today.missed, 0);
  const demandHint = Coach.dayHint(Engine, demand, 'en');
  assertHintShape(demandHint);
  assert.equal(demandHint.level, 'good');
  assert.equal(demandHint.tag, 'balanced');
  assert.match(demandHint.body, /order|Demand|demand/i);

  const timed = planAfter('OP1-M-CLASS', 0, [[2, 1]], [6, 0]);
  assert.equal(timed.today.time, 60);
  const timeHint = Coach.dayHint(Engine, timed, 'en');
  assert.equal(timeHint.level, 'good');
  assert.match(timeHint.body, /60-minute|time/i);

  const mixed = planAfter(seed('M', 0x1234ABCD), 1, [], null);
  const offers = mixed.today.offers;
  let filled = [0, 0];
  for (let local = offers[0]; local >= 0; local--) {
    for (let longer = offers[1]; longer >= 0; longer--) {
      const quote = Engine.quote(1, 0, mixed.cash, offers, [local, longer]);
      if (quote.valid && quote.time === 60) {
        filled = [local, longer];
        local = -1;
        break;
      }
    }
  }
  if (filled[0] + filled[1] > 0) {
    const hubFull = planAfter(seed('M', 0x1234ABCD), 1, [], filled);
    const hubHint = Coach.dayHint(Engine, hubFull, 'en');
    assert.equal(hubHint.level, 'good');
  }
});

test('receiptReflection covers profit, loss, early stop, and Round 2', () => {
  const lossRun = play('OP1-M-CLASS', 0, [[2, 1]]).run;
  const loss = Coach.receiptReflection(Engine, lossRun.rows[0], lossRun, 'en');
  assert.equal(loss.tag, 'loss');
  assertPlainCopy(loss.text);
  assert.match(loss.text, /rent|Fares/i);
  assert.equal(loss.text.split(/[.!?。]/).filter(Boolean).length, 1);

  const profitState = play('OP1-M-CLASS', 0, [[2, 1], [6, 0]]);
  const profitRow = profitState.run.rows[1];
  assert.ok(profitRow.profit > 0);
  const profit = Coach.receiptReflection(Engine, profitRow, profitState.run, 'en');
  assert.equal(profit.tag, 'profit');
  assertPlainCopy(profit.text);
  assert.match(profit.text, /profit/i);

  const stopped = play('OP1-M-CLASS', 1, [[0, 0], [0, 0]]).run;
  assert.equal(stopped.stop, true);
  const stop = Coach.receiptReflection(Engine, stopped.rows.at(-1), stopped, 'en');
  assert.equal(stop.tag, 'stop');
  assertPlainCopy(stop.text);
  assert.match(stop.text, /rent/i);
  assert.match(stop.text, /fares|Fares/i);

  const seedStop = play('OP1-Q-00003DDE', 1, [[0, 1], [2, 1], [2, 0]]).run;
  assert.equal(seedStop.stop, true);
  assert.equal(Coach.receiptReflection(Engine, seedStop.rows.at(-1), seedStop, 'en').tag, 'stop');

  const replay = play('OP1-M-CLASS', 1, [[2, 1]], true).run;
  assert.equal(replay.k, 1);
  assert.ok(replay.rows[0].points > 0);
  const noise = Coach.receiptReflection(Engine, replay.rows[0], replay, 'en');
  assert.equal(noise.tag, 'noise');
  assertPlainCopy(noise.text);
  assert.match(noise.text, /HK\$1/);
  assert.match(noise.text, /noise/i);
});

test('baseChecklist returns three classroom questions in every language', () => {
  for (const lang of langs) {
    const items = Coach.baseChecklist(lang);
    assert.equal(items.length, 3);
    items.forEach(assertPlainCopy);
    assert.match(items[0] + items[1] + items[2], /rent|租金/i);
    assert.ok(items.some(item => /hour|小時|小时|speed|速度|flight|航班/i.test(item)));
    assert.ok(items.some(item => /cash|現金|现金|HK\$1|noise|噪音/i.test(item)));
  }
  assert.deepEqual(Coach.baseChecklist(), Coach.baseChecklist('en'));
  assert.notDeepEqual(Coach.baseChecklist('en'), Coach.baseChecklist('zh-HK'));
  assert.notDeepEqual(Coach.baseChecklist('zh-HK'), Coach.baseChecklist('zh-CN'));
  assert.notDeepEqual(Coach.baseChecklist('en'), Coach.baseChecklist('zh-CN'));
});

test('English, Hong Kong Traditional Chinese and Simplified Chinese stay distinct and complete', () => {
  const samples = [];

  const rent = planAfter('OP1-M-CLASS', 0, [[0, 0], [0, 0], [0, 0]], [0, 0]);
  const cash = planAfter('OP1-Q-0004CB4B', 1, greedyJobs('OP1-Q-0004CB4B', 1, 0).slice(0, 2), [8, 0]);
  const noise = planAfter('OP1-M-CLASS', 1, [], [2, 1], true);
  const capacity = planAfter('OP1-M-CLASS', 0, [], [0, 0]);
  const good = planAfter('OP1-M-CLASS', 0, [], [2, 1]);
  const loss = play('OP1-M-CLASS', 0, [[2, 1]]).run;
  const profit = play('OP1-M-CLASS', 0, [[2, 1], [6, 0]]).run;
  const stop = play('OP1-M-CLASS', 1, [[0, 0], [0, 0]]).run;
  const replay = play('OP1-M-CLASS', 1, [[2, 1]], true).run;

  for (const lang of langs) {
    for (const run of [rent, cash, noise, capacity, good]) {
      const hint = Coach.dayHint(Engine, run, lang);
      assertHintShape(hint);
      assertPlainCopy(hint.title);
      assertPlainCopy(hint.body);
      samples.push(hint.title, hint.body);
    }
    for (const finished of [loss, profit, stop, replay]) {
      const reflection = Coach.receiptReflection(Engine, finished.rows.at(-1), finished, lang);
      assert.equal(typeof reflection.tag, 'string');
      assertPlainCopy(reflection.text);
      samples.push(reflection.text);
    }
    Coach.baseChecklist(lang).forEach(item => {
      assertPlainCopy(item);
      samples.push(item);
    });
  }

  const byLang = langs.map(lang => {
    const hint = Coach.dayHint(Engine, capacity, lang);
    return hint.title + '|' + hint.body + '|' + Coach.baseChecklist(lang).join('|');
  });
  assert.equal(new Set(byLang).size, 3);

  const hk = Coach.dayHint(Engine, rent, 'zh-HK');
  const cn = Coach.dayHint(Engine, rent, 'zh-CN');
  assert.match(hk.body, /現金|租金|運費/);
  assert.match(cn.body, /现金|租金|运费/);
  assert.notEqual(hk.body, cn.body);

  samples.forEach(text => {
    assert.doesNotMatch(text, /undefined|NaN/);
  });
});

test('coach copy never names an exact Local and Longer click mix', () => {
  const runs = [
    planAfter('OP1-M-CLASS', 0, [], [0, 0]),
    planAfter('OP1-M-CLASS', 0, [], [2, 1]),
    planAfter('OP1-M-CLASS', 1, [], [2, 1], true),
    planAfter('OP1-Q-0004CB4B', 1, greedyJobs('OP1-Q-0004CB4B', 1, 0).slice(0, 2), [8, 0])
  ];
  for (const lang of langs) {
    for (const run of runs) {
      const hint = Coach.dayHint(Engine, run, lang);
      collectCopy(hint).forEach(assertPlainCopy);
    }
  }
});
