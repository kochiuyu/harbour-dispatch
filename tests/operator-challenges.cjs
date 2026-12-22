const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Engine = require('../tools/operator/engine.js');
const Analytics = require('../tools/operator/analytics.js');
const OperatorChallenges = require('../tools/operator/challenges.js');

const langs = ['en', 'zh-HK', 'zh-CN'];
const CODE_RE = /^OP1-[QMB]-[0-9A-F]{8}$/;
const challengesPath = path.join(__dirname, '../tools/operator/challenges.js');
const source = fs.readFileSync(challengesPath, 'utf8');
const BANNED = /Regulatory Sandbox|Sandbox X|Cap\.\s*448G|HK\$350B|350 billion|Our Hong Kong Foundation/i;
const PLACEHOLDER = /\b(TODO|TBD|FIXME|XXX|lorem|placeholder|untranslated)\b|\{[A-Za-z][A-Za-z0-9_]*\}/i;

function isValidCode(code) {
  return code === 'OP1-M-CLASS' || CODE_RE.test(code);
}

function cashOf(solved) {
  return solved.closing;
}

function compareRound(code, replay) {
  const compared = Analytics.compareBases(Engine, code, replay);
  return {
    compared,
    sharedYard: {finalCash: cashOf(compared.yard), solved: compared.yard},
    marketHub: {finalCash: cashOf(compared.hub), solved: compared.hub}
  };
}

function replaySchedule(code, site, replay, schedule) {
  const deck = Engine.cards(code);
  let cash = 260;
  const rows = [];
  for (let day = 0; day < schedule.length; day++) {
    assert.ok(cash >= Engine.sites[site].rent, `${code} site ${site} opened day ${day + 1} below rent`);
    const quote = Engine.quote(site, replay, cash, deck[day], schedule[day]);
    assert.equal(quote.valid, true, `${code} site ${site} day ${day + 1} invalid`);
    rows.push(quote);
    cash = quote.closing;
  }
  return {cash, rows, survived: schedule.length === 5 && cash >= Engine.sites[site].rent};
}

function enumerate(site, replay, cash, offers) {
  const found = [];
  for (let local = 0; local <= offers[0]; local++) {
    for (let longer = 0; longer <= offers[1]; longer++) {
      const quote = Engine.quote(site, replay, cash, offers, [local, longer]);
      if (quote.valid) found.push(quote);
    }
  }
  return found;
}

function playPolicy(code, site, replay, pick) {
  const deck = Engine.cards(code);
  let cash = 260;
  const rows = [];
  for (let day = 0; day < 5; day++) {
    if (cash < Engine.sites[site].rent) {
      return {cash, days: day, survived: false, rows};
    }
    const quote = pick(site, replay, cash, deck[day], day);
    assert.ok(quote && quote.valid, `${code} naive policy produced an invalid day`);
    rows.push(quote);
    cash = quote.closing;
  }
  return {cash, days: 5, survived: true, rows};
}

function greedyPick(site, replay, cash, offers) {
  let best = null;
  for (const quote of enumerate(site, replay, cash, offers)) {
    if (!best || quote.profit > best.profit
      || (quote.profit === best.profit && quote.served > best.served)) {
      best = quote;
    }
  }
  return best;
}

function longerFirstPick(site, replay, cash, offers) {
  let best = null;
  for (const quote of enumerate(site, replay, cash, offers)) {
    if (!best || quote.q[1] > best.q[1]
      || (quote.q[1] === best.q[1] && quote.profit > best.profit)) {
      best = quote;
    }
  }
  return best;
}

function zeroPick(site, replay, cash, offers) {
  return Engine.quote(site, replay, cash, offers, [0, 0]);
}

function isBusy(offers) {
  return offers[0] >= 7 || offers[1] >= 4;
}

function clockBinds(site, row) {
  const leftover = [0, 1].filter(lane => row.q[lane] < row.offers[lane]);
  if (!leftover.length) return row.time === 60;
  return leftover.every(lane => row.time + Engine.sites[site].time[lane] > 60);
}

function collectCopy(challenge) {
  const bag = [];
  for (const key of ['title', 'badge', 'blurb', 'question']) {
    const value = challenge[key];
    if (Array.isArray(value)) bag.push(...value);
    else if (typeof value === 'string') bag.push(value);
  }
  return bag;
}

function assertPlainCopy(text) {
  assert.equal(typeof text, 'string');
  assert.ok(text.trim().length > 0);
  assert.doesNotMatch(text, /undefined|NaN/);
  assert.doesNotMatch(text, PLACEHOLDER);
  assert.doesNotMatch(text, BANNED);
}

test('challenges.js loads as CommonJS and exports a frozen catalogue API', () => {
  assert.equal(typeof OperatorChallenges.getChallenges, 'function');
  assert.equal(typeof OperatorChallenges.getChallengeByCode, 'function');
  assert.ok(Array.isArray(OperatorChallenges.CHALLENGES));
  assert.equal(Object.isFrozen(OperatorChallenges.CHALLENGES), true);
  assert.equal(OperatorChallenges.CHALLENGES.length, 5);
  assert.deepEqual(
    OperatorChallenges.CHALLENGES.map(item => item.id),
    ['classroom', 'policy-flip', 'liquidity-squeeze', 'quiet-survival', 'peak-rush']
  );
  for (const challenge of OperatorChallenges.CHALLENGES) {
    assert.equal(Object.isFrozen(challenge), true);
    assert.equal(Object.isFrozen(challenge.title), true);
    assert.equal(Object.isFrozen(challenge.badge), true);
    assert.equal(Object.isFrozen(challenge.blurb), true);
    assert.equal(Object.isFrozen(challenge.question), true);
  }
});

test('every challenge code parses in Engine and matches the Operator code grammar', () => {
  const ids = new Set();
  const codes = new Set();
  for (const challenge of OperatorChallenges.CHALLENGES) {
    assert.equal(typeof challenge.id, 'string');
    assert.ok(challenge.id.length > 0);
    assert.equal(ids.has(challenge.id), false, `duplicate id ${challenge.id}`);
    ids.add(challenge.id);
    assert.equal(typeof challenge.code, 'string');
    assert.equal(isValidCode(challenge.code), true, challenge.code);
    assert.equal(codes.has(challenge.code), false, `duplicate code ${challenge.code}`);
    codes.add(challenge.code);
    assert.ok(['Q', 'M', 'B'].includes(challenge.level), challenge.level);
    assert.ok(['intro', 'standard', 'tricky'].includes(challenge.difficulty), challenge.difficulty);
    if (challenge.code === 'OP1-M-CLASS') assert.equal(challenge.level, 'M');
    else assert.equal(challenge.level, challenge.code[4]);
    const deck = Engine.cards(challenge.code);
    assert.equal(deck.length, 5);
    for (const offers of deck) {
      assert.equal(offers.length, 2);
      assert.ok(offers.every(n => Number.isInteger(n) && n >= 0));
    }
  }
  assert.equal(OperatorChallenges.getChallengeByCode('OP1-M-CLASS').code, 'OP1-M-CLASS');
  assert.equal(OperatorChallenges.getChallengeByCode('OP1-Z-00000000'), null);
  assert.equal(OperatorChallenges.getChallengeByCode('not-a-code'), null);
});

test('classroom is the shared OP1-M-CLASS baseline', () => {
  const challenge = OperatorChallenges.CHALLENGES.find(item => item.id === 'classroom');
  assert.equal(challenge.code, 'OP1-M-CLASS');
  assert.equal(challenge.level, 'M');
  const r1 = compareRound(challenge.code, 0);
  const r2 = compareRound(challenge.code, 1);
  assert.equal(r1.sharedYard.solved.survived, true);
  assert.equal(r1.marketHub.solved.survived, true);
  assert.equal(r2.sharedYard.solved.survived, true);
  assert.equal(r2.marketHub.solved.survived, true);
  assert.equal(r1.sharedYard.finalCash, 378);
  assert.equal(r1.marketHub.finalCash, 424);
  assert.equal(r2.sharedYard.finalCash, 350);
  assert.equal(r2.marketHub.finalCash, 324);
});

test('policy-flip: Market Hub leads Round 1 cash and Shared Yard leads Round 2 cash', () => {
  const challenge = OperatorChallenges.CHALLENGES.find(item => item.id === 'policy-flip');
  assert.ok(challenge.code === 'OP1-M-CLASS' || /^OP1-[MB]-[0-9A-F]{8}$/.test(challenge.code));
  const r1 = compareRound(challenge.code, 0);
  const r2 = compareRound(challenge.code, 1);
  assert.ok(r1.marketHub.finalCash > r1.sharedYard.finalCash);
  assert.ok(r2.sharedYard.finalCash > r2.marketHub.finalCash);
  assert.equal(r1.compared.winner, 1);
  assert.equal(r2.compared.winner, 0);
  assert.equal(r2.compared.flipped, true);
  assert.equal(r1.sharedYard.finalCash, 364);
  assert.equal(r1.marketHub.finalCash, 456);
  assert.equal(r2.sharedYard.finalCash, 338);
  assert.equal(r2.marketHub.finalCash, 132);
});

test('liquidity-squeeze: early cash-before-fares is tight, naive play lags, optimal play finishes 5 days', () => {
  const challenge = OperatorChallenges.CHALLENGES.find(item => item.id === 'liquidity-squeeze');
  const site = 1;
  const optimal = Analytics.solveOptimal(Engine, challenge.code, site, 0);
  assert.equal(optimal.survived, true);
  assert.equal(optimal.days, 5);
  const replayed = replaySchedule(challenge.code, site, 0, optimal.schedule);
  assert.equal(replayed.survived, true);
  assert.equal(replayed.cash, optimal.closing);
  assert.equal(optimal.closing, 412);

  const earlyLeft = Math.min(replayed.rows[0].left, replayed.rows[1].left);
  assert.ok(earlyLeft <= 8, `expected tight early cash-before-fares, got ${earlyLeft}`);
  assert.equal(replayed.rows[1].left, 0);

  const greedy = playPolicy(challenge.code, site, 0, greedyPick);
  const longerFirst = playPolicy(challenge.code, site, 0, longerFirstPick);
  const idle = playPolicy(challenge.code, site, 0, zeroPick);
  assert.equal(greedy.survived, true);
  assert.ok(longerFirst.cash < optimal.closing);
  assert.ok(optimal.closing - longerFirst.cash >= 24, 'naive longer-first play should leave a meaningful cash gap');
  assert.equal(idle.survived, false);
  assert.ok(idle.days < 5);
  assert.ok(idle.rows.at(-1).closing < Engine.sites[site].rent);

  const yard = Analytics.solveOptimal(Engine, challenge.code, 0, 0);
  assert.equal(yard.survived, true);
  assert.equal(yard.closing, 332);
});

test('quiet-survival: Quiet deck and Shared Yard strictly beats Market Hub in Round 1', () => {
  const challenge = OperatorChallenges.CHALLENGES.find(item => item.id === 'quiet-survival');
  assert.equal(challenge.level, 'Q');
  assert.match(challenge.code, /^OP1-Q-[0-9A-F]{8}$/);
  const r1 = compareRound(challenge.code, 0);
  assert.ok(r1.sharedYard.finalCash > r1.marketHub.finalCash);
  assert.equal(r1.sharedYard.solved.survived, true);
  assert.equal(r1.sharedYard.finalCash, 312);
  assert.equal(r1.marketHub.finalCash, 100);
  const deck = Engine.cards(challenge.code);
  assert.ok(deck.every(offers => offers[0] < 7 && offers[1] < 4), 'quiet-survival should stay off the busy pool');
});

test('peak-rush: Busy deck, Market Hub wins Round 1, and the 60-minute clock binds on busy days', () => {
  const challenge = OperatorChallenges.CHALLENGES.find(item => item.id === 'peak-rush');
  assert.equal(challenge.level, 'B');
  assert.match(challenge.code, /^OP1-B-[0-9A-F]{8}$/);
  const r1 = compareRound(challenge.code, 0);
  assert.ok(r1.marketHub.finalCash > r1.sharedYard.finalCash);
  assert.equal(r1.sharedYard.finalCash, 440);
  assert.equal(r1.marketHub.finalCash, 748);

  const deck = Engine.cards(challenge.code);
  const hub = replaySchedule(challenge.code, 1, 0, r1.marketHub.solved.schedule);
  const yard = replaySchedule(challenge.code, 0, 0, r1.sharedYard.solved.schedule);
  const busyDays = deck.map((offers, day) => ({offers, day})).filter(item => isBusy(item.offers));
  assert.ok(busyDays.length >= 3, 'peak-rush needs busy days');
  for (const {day} of busyDays) {
    assert.equal(clockBinds(1, hub.rows[day]), true, `Market Hub clock should bind on busy day ${day + 1}`);
    assert.equal(hub.rows[day].time, 60);
    assert.equal(clockBinds(0, yard.rows[day]), true, `Shared Yard clock should bind on busy day ${day + 1}`);
  }
});

test('getChallenges and getChallengeByCode return complete localized cards', () => {
  for (const lang of langs) {
    const cards = OperatorChallenges.getChallenges(lang);
    assert.equal(cards.length, 5);
    assert.equal(Object.isFrozen(cards), true);
    for (const card of cards) {
      assert.equal(Object.isFrozen(card), true);
      for (const key of ['id', 'code', 'level', 'difficulty', 'title', 'badge', 'blurb', 'question']) {
        assert.ok(card[key], `${lang} ${card.id} missing ${key}`);
      }
      for (const key of ['title', 'badge', 'blurb', 'question']) assertPlainCopy(card[key]);
      const found = OperatorChallenges.getChallengeByCode(card.code, lang);
      assert.deepEqual(found, card);
    }
  }
  assert.deepEqual(OperatorChallenges.getChallenges(), OperatorChallenges.getChallenges('en'));
  assert.notDeepEqual(OperatorChallenges.getChallenges('en'), OperatorChallenges.getChallenges('zh-HK'));
  assert.notDeepEqual(OperatorChallenges.getChallenges('zh-HK'), OperatorChallenges.getChallenges('zh-CN'));
  assert.notDeepEqual(OperatorChallenges.getChallenges('en'), OperatorChallenges.getChallenges('zh-CN'));
});

test('trilingual catalogue strings are complete, distinct, and free of banned or placeholder copy', () => {
  const byLang = langs.map(() => []);
  for (const challenge of OperatorChallenges.CHALLENGES) {
    for (const key of ['title', 'badge', 'blurb', 'question']) {
      assert.equal(Array.isArray(challenge[key]), true, `${challenge.id}.${key}`);
      assert.equal(challenge[key].length, 3, `${challenge.id}.${key} needs en, zh-HK, zh-CN`);
      challenge[key].forEach((text, index) => {
        assertPlainCopy(text);
        byLang[index].push(text);
        if (index === 0) assert.match(text, /[A-Za-z]/);
        else assert.match(text, /[\u4e00-\u9fff]/);
      });
      assert.notEqual(challenge[key][0], challenge[key][1]);
      assert.notEqual(challenge[key][1], challenge[key][2]);
      assert.notEqual(challenge[key][0], challenge[key][2]);
    }
    collectCopy(challenge).forEach(assertPlainCopy);
  }
  assert.equal(new Set(byLang.map(list => list.join('|'))).size, 3);
  assert.match(OperatorChallenges.getChallenges('zh-HK').map(card => card.blurb + card.question).join(''), /現金|訂單|租金|分鐘/);
  assert.match(OperatorChallenges.getChallenges('zh-CN').map(card => card.blurb + card.question).join(''), /现金|订单|租金|分钟/);
  assert.doesNotMatch(source, BANNED);
  assert.doesNotMatch(source, PLACEHOLDER);
});

test('challenge blurbs do not prescribe an exact Local and Longer mix', () => {
  for (const lang of langs) {
    for (const card of OperatorChallenges.getChallenges(lang)) {
      const text = [card.title, card.badge, card.blurb, card.question].join(' ');
      assert.doesNotMatch(text, /\b(click|take|choose|select)\s+\d+\s+(local|longer)/i);
      assert.doesNotMatch(text, /[按點击選选]\s*\d+\s*[單单]/);
    }
  }
});

test('challenges.js runs in a browser-like vm sandbox and exposes OperatorChallenges', () => {
  const sandbox = {window: {}};
  vm.runInNewContext(source, sandbox);
  const api = sandbox.window.OperatorChallenges || sandbox.OperatorChallenges;
  assert.equal(typeof api.getChallenges, 'function');
  assert.equal(typeof api.getChallengeByCode, 'function');
  assert.equal(api.CHALLENGES.length, 5);
  assert.equal(api.getChallenges('zh-HK')[0].id, 'classroom');
  assert.equal(api.getChallengeByCode('OP1-B-00000636', 'en').id, 'peak-rush');
  assert.match(source, /if\s*\(\s*typeof module\s*!==\s*'undefined'\s*\)\s*module\.exports\s*=\s*OperatorChallenges/);
  assert.doesNotMatch(source, /\brequire\s*\(|\bimport\s/);
  assert.doesNotMatch(source, /\bdocument\b|\bfetch\s*\(|XMLHttpRequest|localStorage|navigator\b/);
});
