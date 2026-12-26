const {test, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const root = path.join(__dirname, '..');
const pagePath = path.join(root, 'dist/simulations/operator/index.html');
const html = fs.readFileSync(pagePath, 'utf8');
const langs = ['en', 'zh-HK', 'zh-CN'];

function scriptsOf(source) {
  return [...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
}

function loadEngine(source = html) {
  const module = {exports: {}};
  vm.runInNewContext(scriptsOf(source)[0], {module});
  return module.exports;
}

function loadWords(source = html) {
  const ui = scriptsOf(source).find(script => script.includes('const words'));
  assert.ok(ui, 'i18n dictionary missing from Operator page');
  const start = ui.indexOf('const words');
  const end = ui.indexOf('const drawing', start);
  assert.ok(start >= 0 && end > start, 'i18n dictionary missing from Operator page');
  return vm.runInNewContext(ui.slice(start, end) + '; words');
}

function hash(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return (x >>> 0).toString(16).padStart(8, '0');
}
function pack(state) {
  const raw = JSON.stringify(state);
  return 'SAVE1.' + Buffer.from(raw, 'utf8').toString('base64') + '.' + hash(raw);
}
function unpack(token, Engine) {
  if (!token || token.length > 1800) throw Error('bad');
  const [v, data, h, ...other] = token.split('.');
  const raw = Buffer.from(data, 'base64').toString('utf8');
  if (v !== 'SAVE1' || other.length || h !== hash(raw)) throw Error('bad');
  const parsed = JSON.parse(raw);
  Engine.read(parsed);
  const clean = {code: parsed.code, runs: parsed.runs.map(({site, why, jobs, stage, q}) => ({site, why, jobs, stage, q}))};
  if (pack(clean) !== token) throw Error('bad');
  return clean;
}

test('Practice uses real baseline quotes and explains both bases without saving', () => {
  const ui = scriptsOf(html).find(s => s.includes('function practiceQuote('));
  const E = loadEngine(), words = loadWords();
  const logic = ui.slice(ui.indexOf('function practiceQuote('), ui.indexOf('let practiceOrigin'));
  assert.doesNotMatch(ui.slice(ui.indexOf('function practiceQuote('), ui.indexOf('function openRules(')), /persist\(|E\.act\(|localStorage/);
  for (const lang of [0, 1, 2]) {
    const t = k => words[k][lang];
    const {quote, hint} = vm.runInNewContext(logic + '({quote:practiceQuote,hint:practiceHint})',
      {E, t, fill: (k, values) => t(k).replace('{count}', values.count)});
    for (const site of [0, 1]) {
      assert.equal(hint(site, quote(site, [0, 0])), t('practiceStart'));
      assert.ok(hint(site, quote(site, [1, 0])).includes(site ? '4' : '3'));
      const d = quote(site, [site ? 5 : 4, 0]);
      assert.equal(hint(site, d), t('practiceReady'));
      assert.equal(d.closing, site ? 260 : 264);
      assert.equal(hint(site, quote(site, site ? [8, 1] : [6, 0])), t('practiceFull'));
      assert.equal(quote(site, [9, 0]).valid, false);
    }
  }
});

test('Challenge choices keep baseline and replay records distinct', () => {
  const ui = scriptsOf(html).find(s => s.includes('function challengeChips('));
  const words = loadWords();
  for (const lang of [0, 1, 2]) {
    const records = [null, {cash: 204, stars: 1}, {cash: 332, stars: 2}];
    const chips = vm.runInNewContext(ui.slice(ui.indexOf('function challengeChips('), ui.indexOf('function challengeStrip(')) + 'challengeChips', {
      challengeCards: () => [{id: 'classroom', title: 'Test', badge: 'A'}], challengeOf: () => null,
      bestOf: (_, round) => records[round], t: k => words[k][lang], esc: String, money: String,
      starGlyph: String, fill: (_, v) => v.cash
    });
    assert.ok(chips('setup').includes(words.first[lang] + ' · ' + words.bestCash[lang] + ' 204'));
    assert.ok(chips('setup').includes(words.second[lang] + ' · ' + words.bestCash[lang] + ' 332'));
    records[1] = null;
    assert.doesNotMatch(chips('setup'), /204/);
    assert.match(chips('setup'), /332/);
    assert.doesNotMatch(chips('settings'), /chipBest/);
  }
});

test('Order shortcuts keep focus visible below the summary and above the viewport edge', () => {
  const ui = scriptsOf(html).find(s => s.includes("document.addEventListener('focusin'"));
  const start = ui.indexOf("document.addEventListener('focusin'");
  const moves = [];
  let focus;
  const hud = {offsetHeight: 74, getBoundingClientRect: () => ({bottom: 74})};
  vm.runInNewContext(ui.slice(start, ui.indexOf("document.addEventListener('keydown'", start)), {
    document: {addEventListener: (_, fn) => { focus = fn; }, querySelector: () => hud},
    window: {innerHeight: 630, scrollBy: (_, y) => moves.push(y)}
  });
  const at = top => focus({target: {matches: () => true, getBoundingClientRect: () => ({top, bottom: top + 44})}});
  at(1585.5);
  at(35.5);
  at(300);
  hud.offsetHeight = 0;
  at(630);
  assert.deepEqual(moves, [1006, -45, 50]);
});

test('Rent warning uses projected closing cash and never warns on the last day', () => {
  const ui = scriptsOf(html).find(s => s.includes('function rentWarning('));
  const words = loadWords();
  const E = loadEngine();
  for (const i of [0, 1, 2]) {
    const warn = vm.runInNewContext(ui.slice(ui.indexOf('function rentWarning('), ui.indexOf('function board(')) + 'rentWarning', {
      money: n => 'HK$' + n, fill: (key, values) => words[key][i].replace(/\{(\w+)\}/g, (_, k) => values[k])
    });
    const today = E.quote(1, 0, 160, [4, 2], [0, 0]);
    const note = warn({days: 1, today});
    for (const value of ['HK$60', 'HK$40', 'HK$100', 'role="status"']) assert.ok(note.includes(value));
    assert.equal(warn({days: 4, today}), '');
    assert.equal(warn({days: 1, today: E.quote(1, 0, 160, [4, 2], [2, 0])}), '');
  }
});

test('Order edits keep one undo for this plan only, including repeated presets', () => {
  const ui = scriptsOf(html).find(s => s.includes('function editOrders('));
  const E = loadEngine();
  let state = E.act(E.act(E.act(E.start(), 'site', 0), 'why', 0), 'open');
  const ctx = vm.createContext({state, E, previousEdit: null});
  vm.runInContext(ui.slice(ui.indexOf('function sameMix('), ui.indexOf('function dispatchPresets(')) +
    ui.slice(ui.indexOf('function editOrders('), ui.indexOf('function applySet(')), ctx);
  const edit = q => { ctx.state = ctx.editOrders(q); };
  edit([1, 0]); edit([2, 1]); edit([2, 1]);
  assert.deepEqual(Array.from(ctx.previousEdit.q), [1, 0]);
  edit([0, 0]);
  assert.equal(ctx.previousEdit.after, ctx.state);
  assert.deepEqual(Array.from(ctx.previousEdit.q), [2, 1]);
  const restored = E.act(ctx.state, 'set', ctx.previousEdit.q);
  assert.deepEqual(Array.from(E.read(restored).at(-1).q), [2, 1]);
  assert.notEqual(ctx.previousEdit.after, E.act(restored, 'commit'));
  assert.notEqual(ctx.previousEdit.after, JSON.parse(JSON.stringify(ctx.state)));
});

test('Quick dispatch previews the replacement mix without editing the plan', () => {
  const ui = scriptsOf(html).find(s => s.includes('function dispatchPresets('));
  const words = loadWords();
  for (const i of [0, 1, 2]) {
    const render = vm.runInNewContext(
      ui.slice(ui.indexOf('function canAddFlight('), ui.indexOf('function addLimit(')) + 'dispatchPresets',
      {E: loadEngine(), t: key => words[key][i], esc: s => s}
    );
    const run = {site: 0, k: 0, cash: 260, today: {offers: [8, 4]}, q: [1, 1]};
    const markup = render(run);
    for (const [kind, a, b] of [['local', 6, 0], ['longer', 1, 3], ['balanced', 2, 2], ['clear', 0, 0]]) {
      const chip = markup.split('data-preset="' + kind + '"')[1].split('</button>')[0];
      assert.ok(chip.includes(words.local[i] + ' ' + a + ' · ' + words.long[i] + ' ' + b));
      assert.ok(chip.includes('<strong>' + a + ' / ' + b + '</strong>'));
    }
    assert.deepEqual(run.q, [1, 1]);
  }
});

test('Setup shortcuts review saved choices without opening day one', () => {
  const ui = scriptsOf(html).find(s => s.includes('function setupShortcut('));
  const words = loadWords();
  for (const i of [0, 1, 2]) {
    const shortcut = vm.runInNewContext(
      ui.slice(ui.indexOf('function setupShortcut('), ui.indexOf('function setup(r)')) + 'setupShortcut',
      {t: key => words[key][i], btn: (action, label) => [action, label].join('|')}
    );
    assert.equal(shortcut({site: null, why: 0}), '');
    for (const site of [0, 1]) {
      for (const why of [null, 0, 1, 2]) {
        const key = why === null ? 'jumpReason' : 'reviewSetup';
        assert.equal(shortcut({site, why}), 'jumpReason|' + words[site][i] + ' · ' + words[key][i]);
      }
    }
  }
});

test('Skipped orders have readable feedback in every language', () => {
  const E = loadEngine();
  const Coach = require('../tools/operator/coach.js');
  const words = loadWords();
  const row = E.quote(0, 0, 260, [2, 1], [0, 0]);
  langs.forEach((lang, i) => {
    const hint = Coach.receiptReflection(E, row, {site: 0, days: 1, k: 0}, lang);
    for (const message of [words.orderAvailable[i], hint.text]) {
      assert.match(message, i ? /多接一单|多接一單/ : /another order/i);
      assert.doesNotMatch(message, /[?]{2}|�/);
    }
  });
});

test('Receipt explains rent gaps, tight balances and the final day in every language', () => {
  const ui = scriptsOf(html).find(s => s.includes('function tomorrowReady'));
  const words = loadWords();
  const E = loadEngine();
  for (let i = 0; i < langs.length; i++) {
    const ready = vm.runInNewContext(
      ui.slice(ui.indexOf('function fill(', ui.indexOf('function tomorrowReady(')), ui.indexOf('function chartLabels(', ui.indexOf('function tomorrowReady('))) +
      ui.slice(ui.indexOf('function tomorrowReady('), ui.indexOf('function slip(', ui.indexOf('function tomorrowReady('))) + 'tomorrowReady',
      {E, t: key => words[key][i], money: n => 'HK$' + n}
    );
    for (const site of [0, 1]) {
      const rent = E.sites[site].rent;
      const show = (closing, days = 2) => ready({days, site, stop: closing < rent}, {closing});
      const short = show(rent - 13);
      assert.match(short, /data-kind="short"/);
      assert.ok(short.includes('HK$13') && short.includes('HK$' + rent) && short.includes('HK$' + (rent - 13)));
      assert.match(show(rent), /data-kind="tight"/);
      assert.ok(show(rent).includes('HK$0') && show(rent).includes('--w:0%'));
      assert.ok(show(rent + 17).includes('HK$17'));
      assert.equal(show(0, 5), '');
    }
  }
});

test('Replay highlights only the first largest profit gap on desktop and mobile', () => {
  const ui = scriptsOf(html).find(s => s.includes('function replayCompare('));
  const replay = vm.runInNewContext(ui.slice(ui.indexOf('function replayCompare('), ui.indexOf('function noisePointsOf(')) + 'replayCompare', {
    bestDaysOf: run => ({days: run.best}), mixLabel: () => '', money: String, day: String,
    t: key => key, fill: (_, values) => values.day + '/' + values.gap
  });
  const rows = [-60, -60, 14, 14, 36].map(profit => ({profit}));
  const best = [-2, 36, 34, 14, 36].map(profit => ({profit}));
  const result = replay({rows, best});
  assert.equal((result.match(/gapDay/g) || []).length, 2);
  assert.ok(result.includes('class="gapDay"><th scope="row">2</th>'));
  assert.ok(result.includes('replayCard gapDay" data-day="2"'));
  assert.ok(result.includes('2/96'));
  assert.equal((result.match(/class="gapFlag">largestProfitGap/g) || []).length, 2);
  assert.doesNotMatch(replay({rows: best, best}), /gapFlag/);
  assert.doesNotMatch(replay({rows: best, best}), /gapDay/);
  best[2].profit = 110;
  assert.ok(replay({rows, best}).includes('replayCard gapDay" data-day="2"'));
  best[4] = {closed: true, profit: 0};
  assert.ok(replay({rows, best}).includes('<b>-36</b>'));
});

test('Operator stays a standalone strict-CSP page in three languages', () => {
  assert.doesNotMatch(html, /<script[^>]+src=|<iframe|<link |fetch\(/);
  assert.match(html, /href="\.\.\/index.html"/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"/);
  for (const lang of langs) assert.ok(html.includes('value="' + lang + '"'));
  assert.match(html, /if\(typeof module!=='undefined'\)module.exports=Engine;/);
  assert.equal(scriptsOf(html).length, 4);
  assert.match(html, /if \(typeof module !== 'undefined'\) module.exports = OperatorChallenges;/);
  assert.match(html, /function getChallenges/);
  assert.match(html, /function getChallengeByCode/);
  assert.match(html, /function solveOptimal/);
  assert.match(html, /function analyzeRun/);
  assert.match(html, /function compareBases/);
  assert.match(html, /function trajectoryChart/);
  assert.match(html, /function dailyProfitBars/);
  assert.match(html, /function baseComparisonChart/);
  assert.match(html, /if \(typeof module !== 'undefined'\) module.exports = Coach;/);
  assert.match(html, /Coach\.dayHint/);
  assert.match(html, /Coach\.receiptReflection/);
  assert.match(html, /Coach\.baseChecklist/);
  assert.match(html, /id="coach"/);
  assert.match(html, /harbour\.operator\.coach\.v1/);
  assert.match(html, /id="rulesBtn"/);
  assert.match(html, /id="rulesDialog"/);
  assert.match(html, /id="policyCompare"|policyCompareCard/);
  assert.match(html, /id="instructorKey"|instructorKeyCard/);
  assert.match(html, /id="keysLegend"|keysLegend/);
  assert.match(html, /data-final-cash/);
  assert.match(html, /harbour\.operator\.bests\.v1/);
  assert.match(html, /function playstyleBadge/);
  assert.match(html, /id="tryOtherBase"/);
  assert.match(html, /harbour\.operator\.projector\.v1/);
  assert.match(html, /data-present|dataset\.present/);
  assert.match(html, /id="dispatchPresets"/);
  assert.match(html, /data-preset="\$\{kind\}"/);
  assert.match(html, /\['local', 'presetLocal'/);
  assert.match(html, /\['longer', 'presetLonger'/);
  assert.match(html, /\['balanced', 'presetBalanced'/);
  assert.match(html, /\['clear', 'presetClear'/);
  assert.match(html, /id="localLimitNote"|localLimitNote/);
  assert.match(html, /id="longerLimitNote"|longerLimitNote/);
  assert.match(html, /id="skipAnimBtn"|skipAnimBtn/);
  assert.match(html, /id="flightStatusBanner"|flightStatusBanner/);
  assert.match(html, /id="baseCompareStrip"|baseCompareStrip/);
  assert.match(html, /id="exportCsvBtn"|exportCsvBtn/);
  assert.match(html, /id="chartReadout"|chartReadout/);
  assert.match(html, /function buildRunCsv/);
  assert.match(html, /data:text\/csv;charset=utf-8/);
  assert.match(html, /id="weekStepper"|weekStepper/);
  assert.match(html, /id="starterTip"|starterTip/);
  assert.match(html, /id="dismissStarterTip"|dismissStarterTip/);
  assert.match(html, /harbour\.operator\.seenTip\.v1/);
  assert.match(html, /id="peerCompare"|peerCompare/);
  assert.match(html, /id="copyRunTokenBtn"|copyRunTokenBtn/);
  assert.match(html, /id="peerTokenInput"|peerTokenInput/);
  assert.match(html, /id="peerCompareBtn"|peerCompareBtn/);
  assert.match(html, /id="peerClearBtn"|peerClearBtn/);
  assert.match(html, /OPRUN1\./);
  assert.match(html, /id="timelineTicks"|timelineTicks/);
  assert.match(html, /id="r2PolicyBanner"|r2PolicyBanner/);
  assert.match(html, /id="rollCodeGroup"|rollCodeGroup/);
  assert.match(html, /id="rollDemandSelect"|rollDemandSelect/);
  assert.match(html, /id="rollCodeBtn"|rollCodeBtn/);
  assert.match(html, /\.track i,\.gauge i,\.barTrack i\{transition:none!important\}/);
  assert.doesNotMatch(html, /blob:|fetch\(/);
});

test('Engine keeps the classroom fixture, generated codes and cash-before-fares quotes', () => {
  const Engine = loadEngine();
  assert.equal(Engine.fixture, 'OP1-M-CLASS');
  const clone = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(clone(Engine.sites), [
    {rent: 60, time: [10, 16], cost: [16, 26], points: [1, 2]},
    {rent: 100, time: [6, 12], cost: [12, 24], points: [2, 4]}
  ]);
  assert.deepEqual(clone(Engine.fare), [32, 52]);
  assert.deepEqual(clone(Engine.rates), {Q: [60, 30, 10], M: [40, 30, 30], B: [20, 30, 50]});
  assert.deepEqual(clone(Engine.cards('OP1-M-CLASS')), [[2, 1], [8, 2], [3, 3], [3, 1], [7, 4]]);
  const generated = clone(Engine.cards('OP1-Q-A1B2C3D4'));
  assert.deepEqual(clone(Engine.cards('OP1-Q-A1B2C3D4')), generated);
  assert.equal(generated.length, 5);
  assert.throws(() => Engine.cards('OP1-M-class'));
  assert.throws(() => Engine.cards('OP1-X-A1B2C3D4'));
  const yard = Engine.quote(0, 0, 260, [2, 1], [1, 0]);
  assert.equal(yard.rent, 60);
  assert.equal(yard.cost, 16);
  assert.equal(yard.left, 184);
  assert.equal(yard.revenue, 32);
  assert.equal(yard.profit, -44);
  assert.equal(yard.closing, 216);
  assert.equal(yard.valid, true);
  const hubReplay = Engine.quote(1, 1, 260, [2, 1], [1, 1]);
  assert.equal(hubReplay.points, 6);
  assert.equal(hubReplay.transfer, 6);
  assert.equal(hubReplay.spend, 12 + 24 + 6);
  assert.equal(Engine.quote(0, 0, 50, [2, 1], [0, 0]).closed, true);
});

test('a five-day baseline run is deterministic and Round 2 reuses the same orders', () => {
  const Engine = loadEngine();
  let state = Engine.start();
  state = Engine.act(state, 'site', 0);
  state = Engine.act(state, 'why', 1);
  state = Engine.act(state, 'open');
  const play = [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]];
  for (const q of play) {
    state = Engine.act(state, 'set', q);
    state = Engine.act(state, 'commit');
    state = Engine.act(state, 'next');
  }
  const first = Engine.read(state)[0];
  assert.equal(first.stage, 'end');
  assert.equal(first.days, 5);
  let replay = Engine.act(state, 'replay');
  replay = Engine.act(replay, 'site', 1);
  replay = Engine.act(replay, 'why', 2);
  replay = Engine.act(replay, 'open');
  const secondOffers = Engine.read(replay)[1].today.offers;
  assert.deepEqual(JSON.parse(JSON.stringify(secondOffers)), [2, 1]);
  assert.equal(Engine.read(replay)[1].today.points, 0);
  replay = Engine.act(replay, 'set', [1, 0]);
  assert.equal(Engine.read(replay)[1].today.points, 2);
});

test('SAVE1 round-trips a clean run and rejects tampering', () => {
  const Engine = loadEngine();
  let state = Engine.start('OP1-B-0F1E2D3C');
  state = Engine.act(state, 'site', 1);
  state = Engine.act(state, 'why', 0);
  state = Engine.act(state, 'open');
  const token = pack(state);
  assert.match(token, /^SAVE1\./);
  assert.deepEqual(JSON.parse(JSON.stringify(unpack(token, Engine))), JSON.parse(JSON.stringify(state)));
  const tampered = token.slice(0, -1) + (token.endsWith('0') ? '1' : '0');
  assert.throws(() => unpack(tampered, Engine));
  assert.throws(() => unpack(token.replace('SAVE1', 'SAVE2'), Engine));
  const dirty = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8'));
  dirty.runs[0].cash = 999;
  assert.throws(() => unpack(pack(dirty), Engine));
});

test('English, Hong Kong Traditional Chinese and Simplified Chinese share every Operator key', () => {
  const words = loadWords();
  const keys = Object.keys(words);
  assert.ok(keys.length >= 110);
  for (const key of keys) {
    assert.equal(words[key].length, 3, key);
    words[key].forEach((text, i) => {
      if (key === 'suffix' && i === 0) assert.equal(text, '');
      else assert.ok(String(text).length > 0, key + ' ' + langs[i]);
    });
  }
  assert.equal(words.howDay[1], '一天怎樣運作');
  assert.equal(words.howDay[2], '一天怎样运作');
  assert.equal(words.stepPay[1], '先付租金及開支');
  assert.equal(words['0'][1], '共用場地');
  assert.equal(words['1'][2], '市集中心');
  for (const key of ['timeline', 'cashflowLive', 'buffer', 'tightCash', 'max', 'clearDay', 'soundOff', 'fullTime', 'timeLimited', 'cashLimited', 'demandLimited', 'quietZone', 'efficiency', 'counterfactual', 'policyPreview', 'copySummary', 'copied', 'dayLog', 'insightFlip', 'takeawayStop', 'coachOn', 'coachOff', 'compareBases', 'copyCode', 'copyLink', 'downloadHtml', 'resetRun', 'comparePlay', 'yourDispatch', 'bestPlay', 'matchedBest', 'largestGap', 'hudCash', 'hudMin', 'hudNet', 'challengeStrip', 'challengeHelp', 'customChallenge', 'classQuestion', 'tryAgain', 'tryNext', 'newBest', 'clearBests', 'challengesTried', 'rulesTitle', 'rulesStep1', 'rulesStep2', 'rulesStep3', 'tomorrowReady', 'tomorrowSpare', 'cashChange', 'playstyleOptimal', 'playstyleClock', 'playstyleQuiet', 'playstyleCash', 'playstyleVolume', 'playstyleSteady', 'tryYard', 'tryHub', 'projector', 'projectorOn', 'projectorOff', 'presetStrip', 'presetLocal', 'presetLonger', 'presetBalanced', 'presetClear', 'limitFilled', 'limitBoth', 'limitTime', 'limitCash', 'skipAnim', 'flightFlying', 'flightRest', 'baseCompareTitle', 'baseCompareRent', 'baseCompareTime', 'baseCompareCost', 'baseCompareNoise', 'baseCompareNoiseNote', 'exportCsv', 'csvSummary', 'chartReadoutPrompt', 'chartInspectDay', 'chartDayCash', 'chartDayFlights', 'chartDayMoney', 'chartDayOptimal', 'weekStepperAria', 'weekDayWide', 'weekDayCompact', 'starterTip', 'dismissStarterTip', 'peerCompare', 'copyRunToken', 'peerTokenLabel', 'peerCompareBtn', 'peerClearBtn', 'peerAhead', 'peerBehind', 'peerTied', 'peerMismatch', 'peerBadToken', 'timelineTick', 'r2PolicyBanner', 'rollScenario', 'rollDemand', 'rollDemandAria', 'rollCode', 'rollCodeReady']) {
    assert.ok(words[key], key);
  }
  assert.equal(words.timeline[1], '60 分鐘飛行時間軸');
  assert.equal(words.clearDay[2], '清空今日');
  assert.equal(words.fullTime[1], '用盡 60 分鐘');
  assert.equal(words.efficiency[1], '效率評級');
  assert.equal(words.copySummary[2], '复制课堂摘要');
  assert.equal(words.policyPreview[1], '第二輪政策更新');
  assert.equal(words.compareBases[0], 'How to compare bases');
  assert.equal(words.compareBases[1], '如何比較兩個基地');
  assert.equal(words.compareBases[2], '如何比较两个基地');
  assert.equal(words.copyLink[1], '複製課堂連結');
  assert.equal(words.copied[2], '已复制！');
  assert.equal(words.comparePlay[0], 'Compare your 5 days vs. best play');
  assert.equal(words.comparePlay[1], '比較你的五天與最佳打法');
  assert.equal(words.comparePlay[2], '比较你的五天与最佳打法');
  assert.equal(words.matchedBest[1], '每天都與最佳打法相同！');
  assert.equal(words.hudMin[2], '剩余分钟');
  assert.equal(words.challengeStrip[0], 'Scenario / Challenge');
  assert.equal(words.challengeStrip[1], '情境／挑戰');
  assert.equal(words.challengeStrip[2], '情境／挑战');
  assert.equal(words.tryNext[1], '下一個挑戰 →');
  assert.equal(words.downloadHtml[1], '下載離線頁面');
  assert.equal(words.downloadHtml[2], '下载离线页面');
  assert.equal(words.newBest[0], 'New personal best!');
  assert.equal(words.newBest[1], '新個人最佳！');
  assert.equal(words.newBest[2], '新个人最佳！');
  assert.equal(words.rulesTitle[1], '每日運作流程');
  assert.equal(words.rulesTitle[2], '每日运作流程');
  assert.equal(words.clearBests[1], '清除個人最佳紀錄');
  assert.equal(words.tomorrowReady[2], '明日准备');
  assert.equal(words.policyCompareTitle[0], 'Policy impact comparison');
  assert.equal(words.policyCompareTitle[1], '政策影響比較');
  assert.equal(words.policyCompareTitle[2], '政策影响比较');
  assert.equal(words.instructorKey[0], 'Instructor key (spoilers)');
  assert.equal(words.instructorKey[1], '教師參考答案（劇透）');
  assert.equal(words.instructorKey[2], '教师参考答案（剧透）');
  assert.equal(words.instructorFlip[1], '第二輪最優基地切換');
  assert.equal(words.instructorFlip[2], '第二轮最优基地切换');
  assert.equal(words.keysLegend[0], 'Keyboard shortcuts');
  assert.equal(words.keysLegend[1], '鍵盤快捷鍵');
  assert.equal(words.keysLegend[2], '键盘快捷键');
  assert.equal(words.econNet[0], 'Net {net} / flight');
  assert.equal(words.econNet[1], '淨額 {net}／班');
  assert.equal(words.econNet[2], '净额 {net}／班');
  assert.equal(words.econNoise[1], '+ {fee} 噪音');
  assert.equal(words.econNoise[2], '+ {fee} 噪音');
  assert.equal(words.playstyleOptimal[0], 'Optimal Navigator');
  assert.equal(words.playstyleOptimal[1], '最佳領航員');
  assert.equal(words.playstyleOptimal[2], '最佳领航员');
  assert.equal(words.playstyleClock[1], '時間大師');
  assert.equal(words.playstyleQuiet[2], '低噪策略家');
  assert.equal(words.playstyleCash[1], '現金守門員');
  assert.equal(words.playstyleVolume[2], '全速调度员');
  assert.equal(words.playstyleSteady[1], '穩健營運員');
  assert.equal(words.tryYard[0], 'Try Shared Yard on this week');
  assert.equal(words.tryHub[1], '本週改試市集中心');
  assert.equal(words.projector[1], '投影模式');
  assert.equal(words.projector[2], '投影模式');
  assert.equal(words.presetLocal[0], 'Local first');
  assert.equal(words.presetLocal[1], '先接短程');
  assert.equal(words.presetLonger[2], '先接长程');
  assert.equal(words.presetBalanced[1], '均衡搭配');
  assert.equal(words.presetClear[2], '清空');
  assert.equal(words.limitFilled[0], 'All orders filled');
  assert.equal(words.limitFilled[1], '已排滿訂單');
  assert.equal(words.limitFilled[2], '已排满订单');
  assert.equal(words.limitTime[1], '差 {min} 分鐘');
  assert.equal(words.limitTime[2], '差 {min} 分钟');
  assert.equal(words.limitCash[1], '差 {cash} 現金');
  assert.equal(words.limitCash[2], '差 {cash} 现金');
  assert.equal(words.skipAnim[0], 'Skip');
  assert.equal(words.skipAnim[1], '略過');
  assert.equal(words.skipAnim[2], '跳过');
  assert.equal(words.flightRest[0], 'Resting today · rent paid');
  assert.equal(words.exportCsv[0], 'Download CSV');
  assert.equal(words.exportCsv[1], '下載 CSV');
  assert.equal(words.exportCsv[2], '下载 CSV');
  assert.equal(words.baseCompareRent[1], '每日租金');
  assert.equal(words.baseCompareTime[2], '飞行周转');
  assert.equal(words.chartInspectDay[0], 'Inspect {day}');
  assert.equal(words.csvSummary[1], '總結');
  assert.equal(words.weekDayWide[0], 'Day {n}');
  assert.equal(words.weekDayWide[1], '第{n}日');
  assert.equal(words.weekDayWide[2], '第{n}天');
  assert.equal(words.weekDayCompact[0], 'D{n}');
  assert.equal(words.weekDayCompact[1], '{n}日');
  assert.equal(words.weekDayCompact[2], '{n}天');
  assert.equal(words.starterTip[0], 'Tip: Rent and upfront flight costs come out of cash before fares arrive after landing.');
  assert.equal(words.dismissStarterTip[0], 'Dismiss tip');
  assert.equal(words.peerCompare[0], 'Compare with a classmate');
  assert.equal(words.peerCompare[1], '與同學比較');
  assert.equal(words.peerCompare[2], '与同学比较');
  assert.equal(words.copyRunToken[1], '複製我的紀錄碼');
  assert.equal(words.peerMismatch[2], '注意：同学玩的是不同情境码或回合。');
  assert.equal(words.timelineTick[0], '{n}m');
  assert.equal(words.timelineTick[1], '{n}分');
  assert.equal(words.timelineTick[2], '{n}分');
  assert.equal(words.r2PolicyBanner[0], 'Round 2 policy active · HK$1 per noise point paid upfront');
  assert.equal(words.r2PolicyBanner[1], '第二回合政策生效 · 起飛前按每點噪音支付 HK$1');
  assert.equal(words.r2PolicyBanner[2], '第二回合政策生效 · 起飞前按每点噪音支付 HK$1');
  assert.equal(words.rollScenario[0], 'Generate a fresh scenario');
  assert.equal(words.rollScenario[1], '產生新情境');
  assert.equal(words.rollScenario[2], '生成新情境');
  assert.equal(words.rollCode[0], 'Roll new code');
  assert.equal(words.rollCode[1], '抽出新情境碼');
  assert.equal(words.rollCode[2], '抽出新情境码');
  assert.doesNotMatch(words.keysHint[1], /Shift/);
  assert.doesNotMatch(words.keysHint[2], /Shift/);
});

test('compiled Operator page includes the sound toggle and dispatch widgets', () => {
  assert.match(html, /id="sound"/);
  assert.match(html, /key \+ '\.sound'/);
  assert.match(html, /60-minute flight timeline/);
  assert.match(html, /Cash buffer before fares/);
  assert.match(html, /btn\('max' \+ i/);
  assert.match(html, /clearDay/);
  assert.match(html, /id="coach"/);
  assert.match(html, /compareBases/);
  assert.match(html, /copyCode/);
  assert.match(html, /copyLink/);
  assert.match(html, /comparePlay/);
  assert.match(html, /planHud/);
  assert.match(html, /challengeStrip/);
  assert.match(html, /nextChallenge/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /acousticRing/);
  assert.match(html, /@media print/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /id="rulesBtn"/);
  assert.match(html, /Tomorrow’s readiness|tomorrowReady/);
  assert.match(html, /laneFlow/);
  assert.match(html, /sortieDot/);
  assert.match(html, /econStrip/);
  assert.match(html, /econNoise/);
  assert.match(html, /waterShimmer/);
  assert.match(html, /harbourSilhouette/);
  assert.match(html, /skyGlowBands/);
  assert.match(html, /playstylePill/);
  assert.match(html, /tryOtherBase/);
  assert.match(html, /projectorToggle/);
  assert.match(html, /class="wrap"/);
  assert.match(html, /dispatchPresets/);
  assert.match(html, /presetMix/);
  assert.match(html, /localLimitNote/);
  assert.match(html, /longerLimitNote/);
  assert.match(html, /skipAnimBtn/);
  assert.match(html, /flightStatusBanner/);
  assert.match(html, /baseCompareStrip/);
  assert.match(html, /exportCsvBtn/);
  assert.match(html, /chartReadout/);
  assert.match(html, /buildRunCsv/);
  assert.match(html, /weekStepper/);
  assert.match(html, /starterTip/);
  assert.match(html, /peerCompare/);
  assert.match(html, /copyRunTokenBtn/);
  assert.match(html, /peerTokenInput/);
  assert.match(html, /timelineTicks/);
  assert.match(html, /r2PolicyBanner/);
  assert.match(html, /rollCodeGroup/);
  assert.match(html, /rollDemandSelect/);
  assert.match(html, /rollCodeBtn/);
  assert.match(html, /Round 2 policy active · HK\$1 per noise point paid upfront/);
  assert.doesNotMatch(html, /presetMix[\s\S]{0,400}Analytics/);
});

function loadCsvHelpers(source = html) {
  const ui = scriptsOf(source).find(script => script.includes('function buildRunCsv'));
  assert.ok(ui, 'CSV helper missing from Operator page');
  const escapeStart = ui.indexOf('function csvEscape');
  const escapeEnd = ui.indexOf('function csvRoundOf');
  const buildStart = ui.indexOf('function buildRunCsv');
  const buildEnd = ui.indexOf('function csvFileName');
  assert.ok(escapeStart >= 0 && escapeEnd > escapeStart && buildStart >= 0 && buildEnd > buildStart);
  return vm.runInNewContext(ui.slice(escapeStart, escapeEnd) + ui.slice(buildStart, buildEnd) + '; ({csvEscape, buildRunCsv})');
}

function playEngineRun(Engine, site, jobs, replay = false) {
  let state = Engine.start();
  if (replay) {
    state = playEngineRun(Engine, 0, [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]).state;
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
    state = Engine.act(state, 'next');
  }
  return {state, run: Engine.read(state).at(-1)};
}

test('buildRunCsv writes a UTF-8 BOM classroom sheet with RFC-4180 escaping', () => {
  const Engine = loadEngine();
  const {csvEscape, buildRunCsv} = loadCsvHelpers();
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('Yard, Hub'), '"Yard, Hub"');
  assert.equal(csvEscape('He said "go"'), '"He said ""go"""');
  assert.equal(csvEscape('line\nbreak'), '"line\nbreak"');
  const played = playEngineRun(Engine, 0, [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]);
  assert.equal(played.run.days, 5);
  const rows = played.run.rows.map((row, i) => ({
    round: 1,
    code: 'OP1-M-CLASS',
    base: 'Shared Yard',
    day: i + 1,
    localOrders: row.offers[0],
    longerOrders: row.offers[1],
    localFlown: row.q[0],
    longerFlown: row.q[1],
    rent: row.rent,
    opsCost: row.cost,
    noisePoints: row.q[0] * 1 + row.q[1] * 2,
    noiseFee: row.transfer,
    fares: row.revenue,
    endCash: row.closing,
    bottleneck: 'Time-limited',
    optimalEndCash: 400,
    stars: '★★☆',
    playstyle: 'Steady, "Operator"'
  }));
  const csv = buildRunCsv({
    rows,
    summary: {
      round: 1, code: 'OP1-M-CLASS', base: 'Shared Yard', day: 'Summary',
      localOrders: rows.reduce((n, row) => n + row.localOrders, 0),
      longerOrders: rows.reduce((n, row) => n + row.longerOrders, 0),
      localFlown: rows.reduce((n, row) => n + row.localFlown, 0),
      longerFlown: rows.reduce((n, row) => n + row.longerFlown, 0),
      rent: rows.reduce((n, row) => n + row.rent, 0),
      opsCost: rows.reduce((n, row) => n + row.opsCost, 0),
      noisePoints: rows.reduce((n, row) => n + row.noisePoints, 0),
      noiseFee: 0,
      fares: rows.reduce((n, row) => n + row.fares, 0),
      endCash: played.run.cash,
      bottleneck: '',
      optimalEndCash: 400,
      stars: '★★☆',
      playstyle: 'Steady, "Operator"'
    }
  });
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lines[0], 'Round,ScenarioCode,Base,Day,LocalOrders,LongerOrders,LocalFlown,LongerFlown,RentHKD,OpsCostHKD,NoisePoints,NoiseFeeHKD,FaresHKD,EndCashHKD,Bottleneck,OptimalEndCashHKD,Stars,PlaystyleBadge');
  assert.equal(lines.length, 7);
  assert.match(lines[1], /^1,OP1-M-CLASS,Shared Yard,1,2,1,2,1,60,/);
  assert.equal(played.run.rows[0].offers[0], 2);
  assert.equal(played.run.rows[0].q[0], 2);
  assert.equal(played.run.rows[0].rent, 60);
  assert.equal(played.run.rows[4].closing, played.run.cash);
  assert.match(lines[5], /,5,/);
  assert.match(lines[6], /^1,OP1-M-CLASS,Shared Yard,Summary,/);
  assert.match(csv, /"Steady, ""Operator"""/);
  assert.doesNotMatch(csv, /blob:|fetch\(/);
});

function chromePath() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const probe = spawnSync(name, ['--version'], {stdio: 'ignore', timeout: 3000});
    if (probe.status === 0) return name;
  }
  throw new Error('Chrome is required for Operator layout and playthrough checks');
}

function serve(rootDir) {
  const mime = {'.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8', '.css': 'text/css;charset=utf-8'};
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = path.join(rootDir, decodeURIComponent(url.pathname));
    if (!file.startsWith(rootDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
    res.end(fs.readFileSync(file));
  });
}

async function json(url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { return await (await fetch(url)).json(); }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  throw new Error('Chrome did not open a debugging port');
}

function attach(browser) {
  let next = 0;
  const pending = new Map();
  const listeners = [];
  const rejectAll = error => {
    for (const job of pending.values()) job.reject(error);
    pending.clear();
  };
  browser.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const job = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) job.reject(new Error(job.method + ': ' + message.error.message));
      else job.resolve(message.result || {});
      return;
    }
    for (const listener of listeners) listener(message);
  });
  browser.addEventListener('close', () => rejectAll(new Error('Chrome debugging socket closed')));
  browser.addEventListener('error', () => rejectAll(new Error('Chrome debugging socket error')));
  return {
    on(listener) { listeners.push(listener); },
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        pending.set(id, {resolve, reject, method});
        try {
          browser.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
        } catch (error) {
          pending.delete(id);
          reject(error);
        }
      });
    }
  };
}

function describeException(details) {
  if (!details) return 'evaluate failed';
  const exception = details.exception || {};
  return exception.description || exception.value || details.text || 'evaluate failed';
}

function isTransientNavigationError(error) {
  return /Inspected target navigated or closed|Execution context was destroyed|Cannot find context with specified id|Chrome debugging socket closed/i.test(String(error && error.message || error));
}

async function evaluate(session, expression) {
  const result = await session.send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  if (result.exceptionDetails) throw new Error(describeException(result.exceptionDetails));
  return result.result ? result.result.value : undefined;
}

async function waitFor(session, expression, label, ms = 8000) {
  const stop = Date.now() + ms;
  let lastError = null;
  while (Date.now() < stop) {
    try {
      if (await evaluate(session, expression)) return;
      lastError = null;
    } catch (error) {
      if (!isTransientNavigationError(error) && error.message !== 'Uncaught') throw error;
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  let dump = null;
  try {
    dump = await evaluate(session, `({href: location.href, ready: document.readyState, text: document.body && document.body.innerText.slice(0,500), html: document.getElementById('game')?.innerHTML.slice(0,240), hidden: document.hidden})`);
  } catch (error) {
    dump = {error: error.message, lastError: lastError && lastError.message};
  }
  throw new Error(label + ' ' + JSON.stringify(dump));
}

async function documentStamp(session) {
  try { return await evaluate(session, 'performance.timeOrigin'); }
  catch (error) {
    if (!isTransientNavigationError(error) && error.message !== 'Uncaught') throw error;
    return null;
  }
}

async function waitForNewDocument(session, previous, ready, label) {
  const changed = previous == null ? 'true' : `performance.timeOrigin !== ${JSON.stringify(previous)}`;
  await waitFor(session, `document.readyState === 'complete' && ${changed} && (${ready})`, label);
}

async function navigate(session, url, ready = `!!document.getElementById('game')`, label = 'navigate') {
  const previous = await documentStamp(session);
  const result = await session.send('Page.navigate', {url});
  if (result.errorText) throw new Error(label + ': ' + result.errorText);
  await waitForNewDocument(session, previous, ready, label);
}

async function reload(session, ready = `!!document.getElementById('game')`, label = 'reload') {
  const previous = await documentStamp(session);
  try { await session.send('Page.reload', {ignoreCache: true}); }
  catch (error) {
    if (!isTransientNavigationError(error)) throw error;
  }
  await waitForNewDocument(session, previous, ready, label);
}

async function assignSearch(session, search, ready, label) {
  const previous = await documentStamp(session);
  try { await evaluate(session, 'location.search = ' + JSON.stringify(search)); }
  catch (error) {
    if (!isTransientNavigationError(error) && error.message !== 'Uncaught') throw error;
  }
  await waitForNewDocument(session, previous, ready, label);
}

async function readDebugPort(profile) {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const port = fs.readFileSync(file, 'utf8').trim().split('\n')[0];
      if (port) return port;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Chrome did not write DevToolsActivePort');
}

let sharedBrowser = null;

async function closeSharedBrowser() {
  const current = sharedBrowser;
  sharedBrowser = null;
  if (!current) return;
  try { current.browser.close(); } catch {}
  if (current.chrome.exitCode === null && current.chrome.signalCode === null) {
    const exited = new Promise(resolve => current.chrome.once('exit', resolve));
    current.chrome.kill('SIGTERM');
    const timedOut = await Promise.race([exited.then(() => false), new Promise(resolve => setTimeout(() => resolve(true), 1500))]);
    if (timedOut && current.chrome.exitCode === null && current.chrome.signalCode === null) {
      current.chrome.kill('SIGKILL');
      await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 1500))]);
    }
  }
  current.server.close();
  try { fs.rmSync(current.profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch {}
}

async function launchSharedBrowser() {
  const binary = chromePath();
  const server = serve(root);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-operator-shared-'));
  const chrome = spawn(binary, [
    '--headless=new', '--disable-gpu', ...(process.platform === 'win32' ? [] : ['--no-sandbox']),
    '--disable-dev-shm-usage', '--no-first-run', '--disable-background-networking',
    '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank'
  ], {stdio: ['ignore', 'ignore', 'pipe']});
  const chromeLog = [];
  chrome.stderr.on('data', chunk => chromeLog.push(chunk.toString()));
  try {
    const debug = await readDebugPort(profile);
    const version = await json(`http://127.0.0.1:${debug}/json/version`);
    const browser = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      browser.addEventListener('open', resolve);
      browser.addEventListener('error', reject);
    });
    const session = attach(browser);
    const errors = [];
    session.on(message => {
      if (message.method === 'Runtime.exceptionThrown') {
        errors.push(describeException(message.params.exceptionDetails));
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        errors.push((message.params.args || []).map(arg => arg.value || arg.description || '').join(' '));
      }
    });
    const {targetId} = await session.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await session.send('Target.attachToTarget', {targetId, flatten: true});
    const page = {send: (method, params) => session.send(method, params, sessionId)};
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    await session.send('Browser.grantPermissions', {
      origin: `http://127.0.0.1:${port}`,
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']
    });
    sharedBrowser = {binary, server, port, profile, chrome, chromeLog, browser, session, page, errors};
    return sharedBrowser;
  } catch (error) {
    error.message += '\n' + chromeLog.join('').slice(-2000);
    chrome.kill('SIGKILL');
    server.close();
    try { fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch {}
    throw error;
  }
}

async function withBrowser(fn) {
  if (!sharedBrowser || sharedBrowser.chrome.exitCode !== null || sharedBrowser.chrome.signalCode !== null) {
    await closeSharedBrowser();
    await launchSharedBrowser();
  }
  const ctx = sharedBrowser;
  ctx.errors.length = 0;
  try {
    await navigate(ctx.page, `http://127.0.0.1:${ctx.port}/dist/simulations/operator/index.html?lang=en`, `!!document.getElementById('game')`, 'reset operator');
    await evaluate(ctx.page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await ctx.page.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false
    });
    return await fn(ctx);
  } catch (error) {
    error.message += '\n' + ctx.chromeLog.join('').slice(-2000);
    throw error;
  }
}

after(async () => { await closeSharedBrowser(); });

async function click(session, selector) {
  const stop = Date.now() + 4000;
  while (Date.now() < stop) {
    const ready = await evaluate(session, `(() => {
      const node = document.querySelector(${JSON.stringify(selector)});
      return !!node && !node.disabled;
    })()`);
    if (ready) {
      await evaluate(session, `document.querySelector(${JSON.stringify(selector)}).click()`);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.fail('missing clickable ' + selector);
}

async function overflow(session) {
  return evaluate(session, `({
    inner: window.innerWidth,
    scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    setup: !!document.querySelector('.cashflow') && !!document.querySelector('.prob') && document.querySelectorAll('.site').length === 2,
    board: !!document.querySelector('.board'),
    slip: !!document.querySelector('.ticket'),
    results: !!document.querySelector('.results'),
    delivery: !!document.querySelector('.delivery'),
    timeline: !!document.querySelector('.timeline .track'),
    econ: document.querySelectorAll('.econ').length,
    mood: !!document.querySelector('.mood'),
    bottleneck: !!document.querySelector('.bottleneck'),
    efficiency: !!document.querySelector('.efficiency .stars'),
    trajectory: !!document.querySelector('.chartTrajectory svg'),
    bars: !!document.querySelector('.chartBars svg'),
    compare: !!document.querySelector('.chartCompare svg'),
    policy: !!document.querySelector('.policyPreview'),
    copy: !!document.querySelector('[data-act="copySummary"]'),
    log: !!document.querySelector('.logTable'),
    nan: /NaN|Infinity|undefined/.test(document.body.innerText + document.getElementById('game')?.innerHTML),
    lang: document.documentElement.lang
  })`);
}

async function pause(ms = 450) {
  await new Promise(resolve => setTimeout(resolve, ms));
}

async function takeOrders(session) {
  for (const lane of [0, 1]) {
    for (let n = 0; n < 12; n++) {
      const more = await evaluate(session, `(() => {
        const node = document.querySelector('[data-act="plus${lane}"]');
        return !!node && !node.disabled;
      })()`);
      if (!more) break;
      await click(session, '[data-act="plus' + lane + '"]');
    }
  }
}

async function playRound(session, site) {
  await click(session, '[data-act="site' + site + '"]');
  await click(session, '[data-act="why0"]');
  await pause();
  await click(session, '[data-act="open"]');
  for (let day = 1; day <= 5; day++) {
    await waitFor(session, `!!document.querySelector('.board')`, 'dispatch day ' + day);
    if (day === 1) {
      const board = await overflow(session);
      assert.equal(board.board, true);
      assert.equal(board.timeline, true);
      assert.equal(board.econ, 2);
      assert.equal(board.mood, true);
      assert.ok(board.scroll <= board.inner + 1, 'board overflow ' + JSON.stringify(board));
    }
    await takeOrders(session);
    await pause();
    await click(session, '[data-act="commit"]');
    await waitFor(session, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'delivery or receipt');
    if (await evaluate(session, `!!document.querySelector('.delivery')`)) {
      const flight = await overflow(session);
      assert.equal(flight.delivery, true);
      assert.ok(flight.scroll <= flight.inner + 1, 'delivery overflow ' + JSON.stringify(flight));
      await click(session, '[data-act="skip"]');
    }
    await waitFor(session, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'daily receipt');
    if (day === 1) {
      const slip = await overflow(session);
      assert.equal(slip.bottleneck, true);
      assert.ok(slip.scroll <= slip.inner + 1, 'receipt overflow ' + JSON.stringify(slip));
    }
    await pause();
    await click(session, '[data-act="next"]');
  }
  await waitFor(session, `!!document.querySelector('.results')`, 'results');
}

test('headless Chrome can play Operator on desktop and phones without overflow or page errors', {timeout: 180000}, async () => {
  await withBrowser(async ({page, port, errors}) => {
    const viewports = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'en'}
    ];
    for (const view of viewports) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${view.lang}`, `!!document.getElementById('game')`, view.lang + ' boot');
      await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
      await reload(page, `!!document.querySelector('.cashflow')`, view.lang + ' fresh setup');
      let layout = await overflow(page);
      assert.equal(layout.setup, true, view.width + ' setup widgets');
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' setup overflow ' + JSON.stringify(layout));
      if (view.lang === 'zh-HK') {
        const text = await evaluate(page, `document.body.innerText`);
        assert.match(text, /一天怎樣運作/);
        assert.match(text, /共用場地/);
        assert.match(text, /市集中心/);
      }
      await playRound(page, 0);
      layout = await overflow(page);
      assert.equal(layout.results, true);
      assert.equal(layout.efficiency, true);
      assert.equal(layout.trajectory, true);
      assert.equal(layout.bars, true);
      assert.equal(layout.compare, true);
      assert.equal(layout.policy, true);
      assert.equal(layout.copy, true);
      assert.equal(layout.log, true);
      assert.equal(layout.nan, false);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' results overflow ' + JSON.stringify(layout));
      const preview = await evaluate(page, `document.querySelector('.policyPreview').innerText`);
      assert.match(preview, /HK\$1|噪音點|噪音点|noise point/);
      await pause();
      await click(page, '[data-act="replay"]');
      await waitFor(page, `!!document.querySelector('.cashflow')`, 'round 2 setup');
      const round2 = await evaluate(page, `document.body.innerText`);
      assert.match(round2, /HK\$1|居民補償|居民补偿|Resident compensation|每點|每点|pt|點|点/);
      await playRound(page, 1);
      layout = await overflow(page);
      assert.equal(layout.results, true);
      assert.equal(layout.efficiency, true);
      assert.equal(layout.trajectory, true);
      assert.equal(layout.policy, false);
      assert.equal(layout.nan, false);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' round 2 overflow ' + JSON.stringify(layout));
      const overlay = await evaluate(page, `document.querySelector('.chartTrajectory svg').outerHTML`);
      assert.match(overlay, /Round 1 Baseline|首輪基準|首轮基准/);
      assert.match(overlay, /Round 2 Resident Compensation|第二輪居民補償|第二轮居民补偿/);
      const insight = await evaluate(page, `document.querySelector('.insight').innerText`);
      assert.match(insight, /flipped|扭轉|扭转|HK\$1/);
      const token = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
      assert.match(token, /^SAVE1\./);
      unpack(token, loadEngine());
      assert.deepEqual(errors, [], view.width + ' console/page errors: ' + errors.join(' | '));
    }

    const fileUrl = 'file://' + pagePath;
    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, fileUrl + '?lang=zh-CN', `!!document.querySelector('.cashflow')`, 'offline file setup');
    const offline = await overflow(page);
    assert.equal(offline.setup, true);
    assert.ok(offline.scroll <= offline.inner + 1, 'offline overflow ' + JSON.stringify(offline));
    const simplified = await evaluate(page, `document.body.innerText`);
    assert.match(simplified, /一天怎样运作/);
  });
});

test('headless Chrome exercises timeline, Max/Clear, unit badges, bottleneck and sound persistence', {timeout: 120000}, async () => {
  await withBrowser(async ({page, port, errors}) => {
    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en`, `!!document.getElementById('game')`, 'board boot');
    await evaluate(page, `localStorage.removeItem('harbour.operator.v1'); localStorage.removeItem('harbour.operator.v1.sound')`);
    await reload(page, `!!document.querySelector('.cashflow')`, 'fresh setup');
    const soundDefault = await evaluate(page, `({pressed: document.getElementById('sound').getAttribute('aria-pressed'), text: document.getElementById('sound').textContent, stored: localStorage.getItem('harbour.operator.v1.sound')})`);
    assert.equal(soundDefault.pressed, 'false');
    assert.match(soundDefault.text, /🔇/);
    await click(page, '#sound');
    const soundOn = await evaluate(page, `({pressed: document.getElementById('sound').getAttribute('aria-pressed'), stored: localStorage.getItem('harbour.operator.v1.sound')})`);
    assert.equal(soundOn.pressed, 'true');
    assert.equal(soundOn.stored, '1');
    await reload(page, `!!document.querySelector('.cashflow')`, 'sound reload');
    const soundKept = await evaluate(page, `document.getElementById('sound').getAttribute('aria-pressed')`);
    assert.equal(soundKept, 'true');
    await click(page, '[data-act="site0"]');
    await click(page, '[data-act="why0"]');
    await pause();
    await click(page, '[data-act="open"]');
    await waitFor(page, `!!document.querySelector('.board')`, 'day 1 board');
    const empty = await evaluate(page, `({
      timeline: document.querySelector('.timeline').innerText,
      econ: [...document.querySelectorAll('.econ')].map(n => n.textContent),
      mood: document.querySelector('.mood').textContent,
      max: !!document.querySelector('[data-act="max0"]'),
      zero: !!document.querySelector('[data-act="zero0"]'),
      waterfall: document.querySelector('.waterfall').innerText
    })`);
    assert.match(empty.timeline, /0 \/ 60 min · 60 min free/);
    assert.match(empty.econ[0], /10 min/);
    assert.match(empty.econ[0], /Cost HK\$16/);
    assert.match(empty.econ[0], /Net \+HK\$16 \/ flight/);
    assert.match(empty.econ[0], /HK\$1\.60\/min/);
    assert.match(empty.econ[1], /16 min/);
    assert.match(empty.econ[1], /Cost HK\$26/);
    assert.match(empty.econ[1], /Net \+HK\$26 \/ flight/);
    assert.match(empty.mood, /Quiet|Normal|Busy/);
    assert.equal(empty.max, true);
    assert.equal(empty.zero, true);
    assert.match(empty.waterfall, /Cash buffer before fares/);
    assert.match(empty.waterfall, /Projected closing cash\s*HK\$200\s*Projected profit\s*−HK\$60/);
    await click(page, '[data-act="max0"]');
    await pause(120);
    const maxed = await evaluate(page, `({
      local: document.querySelector('.job output').textContent,
      timeline: document.querySelector('.timeline').innerText,
      clear: !!document.querySelector('[data-act="clearDay"]')
    })`);
    assert.equal(maxed.local, '2');
    assert.match(maxed.timeline, /20 \/ 60 min · 40 min free/);
    assert.equal(maxed.clear, true);
    await click(page, '[data-act="zero0"]');
    await pause(120);
    assert.equal(await evaluate(page, `document.querySelector('.job output').textContent`), '0');
    assert.deepEqual(await evaluate(page, `['plus0','minus0','plus1','minus1'].map(action =>
      document.querySelector('[data-act="' + action + '"]').getAttribute('aria-keyshortcuts'))`), ['1','Shift+1','2','Shift+2']);
    await click(page, '#rulesBtn');
    await waitFor(page, `document.getElementById('rulesDialog').open`, 'rules opened on order board');
    await evaluate(page, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key:'1', code:'Digit1', bubbles:true}))`);
    assert.equal(await evaluate(page, `document.querySelector('.job output').textContent`), '0');
    await click(page, '[data-act="closeRules"]');
    await evaluate(page, `document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'1', code:'Digit1', bubbles:true}))`);
    await pause(80);
    assert.equal(await evaluate(page, `document.querySelector('.job output').textContent`), '1');
    await evaluate(page, `document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'1', code:'Digit1', shiftKey:true, bubbles:true}))`);
    await pause(80);
    assert.equal(await evaluate(page, `document.querySelector('.job output').textContent`), '0');
    await click(page, '[data-act="plus0"]');
    await click(page, '[data-act="plus1"]');
    await click(page, '[data-act="clearDay"]');
    await pause(80);
    assert.equal(await evaluate(page, `[...document.querySelectorAll('.job output')].map(n => n.textContent).join(',')`), '0,0');
    await click(page, '[data-act="max0"]');
    await click(page, '[data-act="max1"]');
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'delivery');
    if (await evaluate(page, `!!document.querySelector('.delivery')`)) {
      const flying = await evaluate(page, `({cash: !!document.getElementById('cashlive'), tally: document.getElementById('tally').textContent})`);
      assert.equal(flying.cash, true);
      await click(page, '[data-act="skip"]');
    }
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'receipt');
    const receipt = await evaluate(page, `({
      pill: document.querySelector('.heroPill').textContent,
      bottleneck: document.querySelector('.bottleneck').textContent,
      kind: document.querySelector('.bottleneck').dataset.kind,
      meters: document.querySelector('.meters').innerText
    })`);
    assert.match(receipt.pill, /Daily profit/);
    assert.match(receipt.bottleneck, /Time-limited|Cash-limited|Demand-limited|Full 60-min utilization|Another order fit/);
    assert.ok(['time', 'cash', 'demand', 'full', 'available'].includes(receipt.kind));
    assert.match(receipt.meters, /Time used/);
    assert.match(receipt.meters, /Orders served/);
    const layout = await overflow(page);
    assert.ok(layout.scroll <= layout.inner + 1, 'receipt overflow ' + JSON.stringify(layout));
    assert.deepEqual(errors, [], 'console/page errors: ' + errors.join(' | '));
  });
});

function finishRun(Engine, {code = 'OP1-M-CLASS', site = 0, why = 0, jobs, replayFrom = null} = {}) {
  let state = replayFrom ? Engine.act(replayFrom, 'replay') : Engine.start(code);
  state = Engine.act(state, 'site', site);
  state = Engine.act(state, 'why', why);
  state = Engine.act(state, 'open');
  const deck = Engine.cards(state.code);
  const plan = jobs || deck.map(() => [0, 0]);
  for (const q of plan) {
    const now = Engine.read(state).at(-1);
    if (now.stage !== 'plan') break;
    state = Engine.act(state, 'set', q);
    state = Engine.act(state, 'commit');
    state = Engine.act(state, 'next');
  }
  return state;
}

test('headless Chrome debrief covers efficiency, charts, copy, early cash-out and three languages', {timeout: 240000}, async () => {
  const Engine = loadEngine();
  const round1 = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  assert.equal(Engine.read(round1)[0].stage, 'end');
  const round2 = finishRun(Engine, {site: 1, jobs: [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]], replayFrom: round1});
  assert.equal(Engine.read(round2).length, 2);
  assert.equal(Engine.read(round2)[1].stage, 'end');
  const stopped = finishRun(Engine, {site: 1, jobs: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]});
  const stopRun = Engine.read(stopped)[0];
  assert.equal(stopRun.stop, true);
  assert.ok(stopRun.days < 5);

  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, `!!document.querySelector('.results')`, lang + ' results');
    }

    const views = [
      {width: 1280, height: 800, mobile: false},
      {width: 390, height: 844, mobile: true},
      {width: 360, height: 780, mobile: true}
    ];
    for (const view of views) {
      for (const lang of langs) {
        errors.length = 0;
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
        });
        await openSave(pack(round1), lang);
        let layout = await overflow(page);
        assert.equal(layout.results, true, view.width + ' ' + lang + ' round 1 results');
        assert.equal(layout.efficiency, true);
        assert.equal(layout.trajectory, true);
        assert.equal(layout.bars, true);
        assert.equal(layout.compare, true);
        assert.equal(layout.policy, true);
        assert.equal(layout.copy, true);
        assert.equal(layout.log, true);
        assert.equal(layout.nan, false, view.width + ' ' + lang + ' NaN');
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' round 1 overflow ' + JSON.stringify(layout));
        const first = await evaluate(page, `({
          stars: document.querySelector('.efficiency .stars').textContent,
          score: document.querySelector('.efficiency').innerText,
          policy: document.querySelector('.policyPreview').innerText,
          summary: document.getElementById('classSummary').value,
          charts: [...document.querySelectorAll('.chartCard svg')].map(svg => svg.outerHTML).join('')
        })`);
        assert.match(first.stars, /★/);
        assert.match(first.score, /%|最優|最优|optimum/);
        assert.match(first.policy, /HK\$1/);
        assert.match(first.policy, /noise point|噪音點|噪音点/);
        assert.match(first.summary, /OP1-M-CLASS/);
        assert.doesNotMatch(first.charts, /NaN|Infinity|undefined/);
        if (lang === 'zh-HK') assert.match(await evaluate(page, `document.body.innerText`), /效率評級|複製課堂摘要|第二輪政策更新/);
        if (lang === 'zh-CN') assert.match(await evaluate(page, `document.body.innerText`), /效率评级|复制课堂摘要|第二轮政策更新/);
        if (view.width === 1280 && lang === 'en') {
          await click(page, '[data-act="copySummary"]');
          await waitFor(page, `document.querySelector('[data-act="copySummary"]').textContent.includes('Copied') || document.getElementById('copyStatus').textContent.includes('Copied')`, 'copied confirmation');
        }

        await openSave(pack(round2), lang);
        layout = await overflow(page);
        assert.equal(layout.results, true);
        assert.equal(layout.policy, false);
        assert.equal(layout.nan, false);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' round 2 overflow ' + JSON.stringify(layout));
        const second = await evaluate(page, `({
          overlay: document.querySelector('.chartTrajectory svg').outerHTML,
          insight: document.querySelector('.insight').innerText,
          summary: document.getElementById('classSummary').value
        })`);
        assert.match(second.overlay, /Round 1 Baseline|首輪基準|首轮基准/);
        assert.match(second.overlay, /Round 2 Resident Compensation|第二輪居民補償|第二轮居民补偿/);
        assert.match(second.insight, /flipped|扭轉|扭转/);
        assert.match(second.summary, /Round 2 profit|第二輪利潤|第二轮利润/);

        await openSave(pack(stopped), lang);
        layout = await overflow(page);
        assert.equal(layout.results, true);
        assert.equal(layout.nan, false, view.width + ' ' + lang + ' early cash-out NaN');
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' early cash-out overflow ' + JSON.stringify(layout));
        const early = await evaluate(page, `({
          text: document.body.innerText,
          bars: document.querySelector('.chartBars svg').outerHTML,
          traj: document.querySelector('.chartTrajectory svg').outerHTML
        })`);
        assert.match(early.text, /Early cash-out|提早收檔|提早收档|Unable to open|無法開業|无法开业/);
        assert.match(early.bars, /Not played|未進行|未进行|—/);
        assert.doesNotMatch(early.bars + early.traj, /NaN|Infinity|undefined/);
        assert.deepEqual(errors, [], view.width + ' ' + lang + ' console/page errors: ' + errors.join(' | '));
      }
    }
  });
});

test('headless Chrome wires Coach hints, class sharing and teacher controls', {timeout: 180000}, async () => {
  const Coach = require('../tools/operator/coach.js');
  const questions = {
    en: Coach.baseChecklist('en'),
    'zh-HK': Coach.baseChecklist('zh-HK'),
    'zh-CN': Coach.baseChecklist('zh-CN')
  };
  const compare = {en: 'How to compare bases', 'zh-HK': '如何比較兩個基地', 'zh-CN': '如何比较两个基地'};
  await withBrowser(async ({page, port, errors}) => {
    const viewports = [
      {width: 1280, height: 800, mobile: false},
      {width: 390, height: 844, mobile: true},
      {width: 360, height: 780, mobile: true}
    ];
    for (const lang of langs) {
      for (const view of viewports) {
        errors.length = 0;
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
        });
        await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' coach boot');
        await evaluate(page, `localStorage.removeItem('harbour.operator.v1'); localStorage.removeItem('harbour.operator.coach.v1')`);
        await reload(page, `!!document.querySelector('.cashflow')`, lang + ' coach setup');
        const setup = await evaluate(page, `({
          coach: document.getElementById('coach') && document.getElementById('coach').getAttribute('aria-pressed'),
          stored: localStorage.getItem('harbour.operator.coach.v1'),
          details: !!document.querySelector('details.baseHelp'),
          open: document.querySelector('details.baseHelp') && document.querySelector('details.baseHelp').open,
          summary: document.querySelector('details.baseHelp summary') && document.querySelector('details.baseHelp summary').textContent,
          coachBox: (() => { const n = document.getElementById('coach'); if (!n) return null; const r = n.getBoundingClientRect(); return {w: r.width, h: r.height}; })()
        })`);
        assert.equal(setup.coach, 'true', lang + ' coach default on');
        assert.equal(setup.stored, '1');
        assert.equal(setup.details, true);
        assert.equal(setup.open, false);
        assert.equal(setup.summary, compare[lang]);
        assert.ok(setup.coachBox.h >= 44 && setup.coachBox.w >= 44, lang + ' coach touch target ' + JSON.stringify(setup.coachBox));
        await evaluate(page, `document.querySelector('details.baseHelp').open = true`);
        const opened = await evaluate(page, `[...document.querySelectorAll('details.baseHelp li')].map(n => n.textContent)`);
        assert.deepEqual(opened, questions[lang]);
        let layout = await overflow(page);
        assert.equal(layout.setup, true);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' setup overflow ' + JSON.stringify(layout));

        await click(page, '#settings');
        await waitFor(page, `document.getElementById('modal').open`, 'settings open');
        const modal = await evaluate(page, `({
          copyCode: !!document.querySelector('[data-act="copyCode"]'),
          copyLink: !!document.querySelector('[data-act="copyLink"]'),
          code: document.getElementById('activeCode') && document.getElementById('activeCode').textContent,
          link: document.getElementById('classLink') && document.getElementById('classLink').value,
          coachToggle: !!document.querySelector('[data-act="coachToggle"]'),
          download: !!document.querySelector('[data-act="download"]'),
          reset: !!document.querySelector('[data-act="reset"]'),
          preset: [...document.getElementById('preset').options].map(o => o.value).join(','),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(modal.copyCode, true);
        assert.equal(modal.copyLink, true);
        assert.equal(modal.code, 'OP1-M-CLASS');
        assert.match(modal.link, /[?&]code=OP1-M-CLASS/);
        assert.match(modal.link, /[?&]lang=/);
        assert.equal(modal.coachToggle, true);
        assert.equal(modal.download, true);
        assert.equal(modal.reset, true);
        assert.equal(modal.preset, 'Q,M,B,CLASS');
        assert.ok(modal.scroll <= modal.inner + 1, view.width + ' ' + lang + ' modal overflow ' + JSON.stringify(modal));
        await click(page, '[data-act="close"]');
        await waitFor(page, `!document.getElementById('modal').open`, 'settings closed');

        await click(page, '[data-act="site0"]');
        await click(page, '[data-act="why0"]');
        await pause();
        await click(page, '[data-act="open"]');
        await waitFor(page, `!!document.querySelector('.board')`, lang + ' coach board');
        const hint = await evaluate(page, `({
          card: !!document.querySelector('.coachHint'),
          level: document.querySelector('.coachHint') && document.querySelector('.coachHint').dataset.level,
          live: document.querySelector('.coachHint') && document.querySelector('.coachHint').getAttribute('aria-live'),
          title: document.querySelector('.coachHint strong') && document.querySelector('.coachHint strong').textContent
        })`);
        assert.equal(hint.card, true, lang + ' live coach card');
        assert.ok(['warn', 'tip', 'good'].includes(hint.level), hint.level);
        assert.equal(hint.live, 'polite');
        assert.ok(hint.title && hint.title.length > 0);
        await click(page, '[data-act="plus0"]');
        await pause(80);
        const after = await evaluate(page, `({
          card: !!document.querySelector('.coachHint'),
          level: document.querySelector('.coachHint').dataset.level,
          title: document.querySelector('.coachHint strong').textContent,
          body: document.querySelector('.coachHint p').textContent
        })`);
        assert.equal(after.card, true);
        assert.ok(after.body.length > 0);
        layout = await overflow(page);
        assert.equal(layout.board, true);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' board overflow ' + JSON.stringify(layout));

        await click(page, '#coach');
        await pause(80);
        const hidden = await evaluate(page, `({
          card: !!document.querySelector('.coachHint'),
          pressed: document.getElementById('coach').getAttribute('aria-pressed'),
          stored: localStorage.getItem('harbour.operator.coach.v1')
        })`);
        assert.equal(hidden.card, false);
        assert.equal(hidden.pressed, 'false');
        assert.equal(hidden.stored, '0');
        await reload(page, `!!document.querySelector('.board')`, lang + ' coach persist');
        assert.equal(await evaluate(page, `!!document.querySelector('.coachHint')`), false);
        await click(page, '#coach');
        await pause(80);
        assert.equal(await evaluate(page, `!!document.querySelector('.coachHint')`), true);

        await click(page, '[data-act="max0"]');
        await click(page, '[data-act="max1"]');
        await click(page, '[data-act="commit"]');
        await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'coach delivery');
        if (await evaluate(page, `!!document.querySelector('.delivery')`)) await click(page, '[data-act="skip"]');
        await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'coach receipt');
        const reflect = await evaluate(page, `document.querySelector('.coachReflect') && document.querySelector('.coachReflect').textContent`);
        assert.ok(reflect && reflect.length > 12, lang + ' receipt reflection');
        layout = await overflow(page);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' receipt overflow ' + JSON.stringify(layout));
        await click(page, '#coach');
        await pause(80);
        assert.equal(await evaluate(page, `!!document.querySelector('.coachReflect')`), false);
        assert.deepEqual(errors, [], view.width + ' ' + lang + ' console/page errors: ' + errors.join(' | '));
      }
    }

    errors.length = 0;
    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await evaluate(page, `localStorage.clear()`);
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?code=OP1-B-00001234&coach=0&lang=en`, `!!document.querySelector('.cashflow')`, 'shared exam link');
    const exam = await evaluate(page, `({
      code: document.getElementById('settings').textContent,
      coach: document.getElementById('coach').getAttribute('aria-pressed'),
      stored: localStorage.getItem('harbour.operator.coach.v1'),
      lang: document.documentElement.lang
    })`);
    assert.match(exam.code, /OP1-B-00001234/);
    assert.equal(exam.coach, 'false');
    assert.equal(exam.stored, '0');
    assert.equal(exam.lang, 'en');
    await click(page, '[data-act="site0"]');
    await click(page, '[data-act="why0"]');
    await pause();
    await click(page, '[data-act="open"]');
    await waitFor(page, `!!document.querySelector('.board')`, 'exam board');
    assert.equal(await evaluate(page, `!!document.querySelector('.coachHint')`), false);
    assert.deepEqual(errors, [], 'exam link console/page errors: ' + errors.join(' | '));
  });
});

test('headless Chrome covers day-mood maps, Round 2 buffer ring, replay inspector and mobile HUD', {timeout: 240000}, async () => {
  const Engine = loadEngine();
  const round1 = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const stopped = finishRun(Engine, {site: 1, jobs: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]});
  let round2Plan = Engine.act(round1, 'replay');
  round2Plan = Engine.act(round2Plan, 'site', 1);
  round2Plan = Engine.act(round2Plan, 'why', 0);
  round2Plan = Engine.act(round2Plan, 'open');
  assert.equal(Engine.read(round2Plan).at(-1).stage, 'plan');
  assert.equal(Engine.read(stopped)[0].stop, true);

  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, `!!document.getElementById('game') && document.getElementById('game').innerHTML.length > 20`, lang + ' restore');
    }

    const views = [
      {width: 1280, height: 800, mobile: false, hud: false},
      {width: 390, height: 844, mobile: true, hud: true},
      {width: 360, height: 780, mobile: true, hud: true}
    ];
    const compareCopy = {
      en: 'Compare your 5 days vs. best play',
      'zh-HK': '比較你的五天與最佳打法',
      'zh-CN': '比较你的五天与最佳打法'
    };
    const zoneCopy = {en: 'Resident quiet zone', 'zh-HK': '居民寧靜區', 'zh-CN': '居民宁静区'};

    for (const view of views) {
      for (const lang of langs) {
        errors.length = 0;
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
        });
        await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' map boot');
        await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
        await reload(page, `!!document.querySelector('.cashflow')`, lang + ' map setup');
        await click(page, '[data-act="site0"]');
        await click(page, '[data-act="why0"]');
        await pause();
        await click(page, '[data-act="open"]');
        await waitFor(page, `!!document.querySelector('.board')`, lang + ' day 1 board');
        const day1 = await evaluate(page, `({
          day: document.querySelector('.mapBox') && document.querySelector('.mapBox').dataset.day,
          mood: document.querySelector('.mapBox') && document.querySelector('.mapBox').dataset.mood,
          round: document.querySelector('.mapBox') && document.querySelector('.mapBox').dataset.round,
          svgDay: document.querySelector('.harbour-art') && document.querySelector('.harbour-art').dataset.day,
          svgMood: document.querySelector('.harbour-art') && document.querySelector('.harbour-art').dataset.mood,
          ring: !!document.querySelector('.acousticRing'),
          tag: !!document.querySelector('.bufferTag'),
          hud: (() => {
            const n = document.querySelector('.planHud');
            if (!n) return null;
            const s = getComputedStyle(n);
            const r = n.getBoundingClientRect();
            return {display: s.display, position: s.position, top: s.top, z: s.zIndex, text: n.innerText, h: r.height, w: r.width};
          })(),
          plus: (() => { const n = document.querySelector('[data-act="plus0"]'); if (!n) return null; const r = n.getBoundingClientRect(); return {w: r.width, h: r.height}; })(),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(day1.day, '1', lang + ' day 1 map');
        assert.equal(day1.svgDay, '1');
        assert.equal(day1.mood, 'Q', 'OP1-M-CLASS day 1 is Quiet');
        assert.equal(day1.svgMood, 'Q');
        assert.equal(day1.round, '1');
        assert.equal(day1.ring, false);
        assert.equal(day1.tag, false);
        assert.ok(day1.plus && day1.plus.w >= 44 && day1.plus.h >= 44, 'touch target ' + JSON.stringify(day1.plus));
        assert.ok(day1.scroll <= day1.inner + 1, view.width + ' ' + lang + ' board overflow ' + JSON.stringify(day1));
        if (view.hud) {
          assert.ok(day1.hud, 'mobile HUD missing');
          assert.notEqual(day1.hud.display, 'none');
          assert.equal(day1.hud.position, 'sticky');
          assert.equal(day1.hud.top, '0px');
          assert.equal(String(day1.hud.z), '20');
          assert.match(day1.hud.text, /Cash before fares|收運費前現金|收运费前现金/);
          assert.match(day1.hud.text, /Min left|剩餘分鐘|剩余分钟/);
          assert.match(day1.hud.text, /Projected profit|預計利潤|预计利润/);
          const gap = await evaluate(page, `(() => {
            const button = document.querySelector('[data-act="presetLonger"]');
            button.scrollIntoView({block: 'start'});
            button.focus({preventScroll: true});
            return button.getBoundingClientRect().top - document.querySelector('.planHud').getBoundingClientRect().bottom;
          })()`);
          assert.ok(gap >= 5, 'sticky phone summary must leave room for the focus ring');
        } else {
          assert.equal(day1.hud.display, 'none');
        }

        await pause();
        await click(page, '[data-act="commit"]');
        await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'zero receipt');
        await pause();
        await click(page, '[data-act="next"]');
        await waitFor(page, `!!document.querySelector('.board')`, 'day 2 board');
        const day2 = await evaluate(page, `({
          day: document.querySelector('.mapBox').dataset.day,
          mood: document.querySelector('.mapBox').dataset.mood,
          sky: document.querySelector('#sky stop') && document.querySelector('#sky stop').getAttribute('stop-color')
        })`);
        assert.equal(day2.day, '2');
        assert.equal(day2.mood, 'B', 'OP1-M-CLASS day 2 is Busy');
        assert.ok(day2.sky);

        await openSave(pack(round2Plan), lang);
        await waitFor(page, `!!document.querySelector('.board')`, lang + ' round 2 board');
        const round2 = await evaluate(page, `({
          round: document.querySelector('.mapBox').dataset.round,
          site: document.querySelector('.mapBox').dataset.site,
          ring: !!document.querySelector('.acousticRing'),
          buffer: document.querySelector('.acousticRing') && document.querySelector('.acousticRing').dataset.buffer,
          tag: document.querySelector('.bufferTag') && document.querySelector('.bufferTag').textContent,
          radius: document.querySelector('.acousticRing circle') && document.querySelector('.acousticRing circle').getAttribute('r'),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(round2.round, '2');
        assert.equal(round2.site, '1');
        assert.equal(round2.ring, true);
        assert.equal(round2.buffer, 'hub');
        assert.equal(round2.tag, zoneCopy[lang]);
        assert.ok(Number(round2.radius) >= 50, 'Market Hub buffer should be prominent');
        assert.ok(round2.scroll <= round2.inner + 1, view.width + ' ' + lang + ' round 2 overflow');

        await openSave(pack(round1), lang);
        await waitFor(page, `!!document.querySelector('.results')`, lang + ' results');
        const closed = await evaluate(page, `({
          details: !!document.querySelector('details.replayCompare'),
          open: document.querySelector('details.replayCompare') && document.querySelector('details.replayCompare').open,
          summary: document.querySelector('details.replayCompare summary') && document.querySelector('details.replayCompare summary').textContent,
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(closed.details, true);
        assert.equal(closed.open, false);
        assert.equal(closed.summary, compareCopy[lang]);
        await evaluate(page, `document.querySelector('details.replayCompare').open = true`);
        const opened = await evaluate(page, `({
          insight: document.querySelector('.replayInsight') && document.querySelector('.replayInsight').textContent,
          rows: document.querySelectorAll('.replayTable tbody tr').length,
          cards: document.querySelectorAll('.replayCard').length,
          text: document.querySelector('details.replayCompare').innerText,
          nan: /NaN|Infinity|undefined/.test(document.querySelector('details.replayCompare').innerText),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(opened.rows, 5);
        assert.equal(opened.cards, 5);
        assert.equal(opened.nan, false);
        assert.ok(opened.insight && opened.insight.length > 8);
        assert.match(opened.text, /Your dispatch|你的調度|你的调度/);
        assert.match(opened.text, /Best play|最佳打法/);
        assert.ok(opened.scroll <= opened.inner + 1, view.width + ' ' + lang + ' compare overflow ' + JSON.stringify(opened));
        assert.ok(closed.scroll <= closed.inner + 1);

        await openSave(pack(stopped), lang);
        await waitFor(page, `!!document.querySelector('.results')`, lang + ' cash-out results');
        await evaluate(page, `document.querySelector('details.replayCompare').open = true`);
        const early = await evaluate(page, `({
          text: document.querySelector('details.replayCompare').innerText,
          rows: document.querySelectorAll('.replayTable tbody tr').length,
          nan: /NaN|Infinity|undefined/.test(document.querySelector('details.replayCompare').innerHTML),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(early.rows, 5);
        assert.equal(early.nan, false);
        assert.match(early.text, /Not played|未進行|未进行|closed early|提早收檔|提早收档/);
        assert.ok(early.scroll <= early.inner + 1, view.width + ' ' + lang + ' cash-out compare overflow');
        assert.deepEqual(errors, [], view.width + ' ' + lang + ' console/page errors: ' + errors.join(' | '));
      }
    }
  });
});

function finishedSave(code) {
  const Engine = loadEngine();
  let state = Engine.start(code);
  state = Engine.act(state, 'site', 0);
  state = Engine.act(state, 'why', 0);
  state = Engine.act(state, 'open');
  for (let step = 0; step < 12; step++) {
    const run = Engine.read(state).at(-1);
    if (run.stage === 'end') break;
    if (run.stage === 'plan') {
      state = Engine.act(state, 'set', [0, 0]);
      state = Engine.act(state, 'commit');
    } else if (run.stage === 'slip') {
      state = Engine.act(state, 'next');
    } else break;
  }
  assert.equal(Engine.read(state).at(-1).stage, 'end');
  return pack(state);
}

test('headless Chrome wires classroom challenges, custom codes, debrief questions and next-challenge replay', {timeout: 240000}, async () => {
  const titles = {
    en: ['Classroom baseline', 'When the rule changes', 'Cash before the fares', 'Quiet five-day survival', 'Peak-hour rush'],
    'zh-HK': ['課堂基準情境', '規則一改，排序也改', '運費未到，現金先緊', '淡靜五日求存', '繁忙時段搶時間'],
    'zh-CN': ['课堂基准情境', '规则一改，排序也改', '运费未到，现金先紧', '淡静五日求存', '繁忙时段抢时间']
  };
  const questions = {
    en: 'Before the orders appear, which base would you lock in, and what evidence would change that choice?',
    'zh-HK': '訂單出現之前，你會鎖定哪個基地？甚麼證據會令你改變這個選擇？',
    'zh-CN': '订单出现之前，你会锁定哪个基地？什么证据会令你改变这个选择？'
  };
  await withBrowser(async ({page, port, errors}) => {
    const viewports = [
      {width: 1280, height: 800, mobile: false},
      {width: 390, height: 844, mobile: true},
      {width: 360, height: 780, mobile: true}
    ];
    for (const view of viewports) {
      for (const lang of langs) {
        errors.length = 0;
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
        });
        await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
        await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
        await reload(page, `document.querySelectorAll('.challengeChip').length === 5`, lang + ' challenge chips');
        const setup = await evaluate(page, `({
          chips: [...document.querySelectorAll('.challengeChip')].map(node => ({
            id: node.dataset.challenge,
            pressed: node.getAttribute('aria-pressed'),
            title: node.querySelector('strong')?.textContent || '',
            badge: node.querySelector('.challengeBadge')?.textContent || '',
            height: node.getBoundingClientRect().height
          })),
          code: document.getElementById('settings').textContent,
          forecast: document.getElementById('forecastCard')?.innerText || '',
          blurb: document.getElementById('challengeBlurb')?.textContent || '',
          live: document.getElementById('live')?.getAttribute('aria-live'),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.deepEqual(setup.chips.map(chip => chip.id), ['classroom', 'policy-flip', 'liquidity-squeeze', 'quiet-survival', 'peak-rush']);
        assert.deepEqual(setup.chips.map(chip => chip.title), titles[lang]);
        assert.equal(setup.chips[0].pressed, 'true');
        assert.ok(setup.chips.every(chip => chip.badge && chip.height >= 44), view.width + ' ' + lang + ' chip tap targets');
        assert.match(setup.code, /OP1-M-CLASS/);
        assert.match(setup.forecast, /40%|Mixed|混合/);
        assert.ok(setup.blurb.length > 20, lang + ' classroom blurb');
        assert.equal(setup.live, 'polite');
        assert.ok(setup.scroll <= setup.inner + 1, view.width + ' ' + lang + ' setup overflow ' + JSON.stringify(setup));

        await click(page, '[data-act="challenge-peak-rush"]');
        await waitFor(page, `document.getElementById('settings').textContent.includes('OP1-B-00000636')`, lang + ' switched to peak-rush');
        const switched = await evaluate(page, `({
          pressed: document.querySelector('[data-challenge="peak-rush"]').getAttribute('aria-pressed'),
          classroom: document.querySelector('[data-challenge="classroom"]').getAttribute('aria-pressed'),
          forecast: document.getElementById('forecastCard').innerText,
          blurb: document.getElementById('challengeBlurb').textContent,
          live: document.getElementById('live').textContent,
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(switched.pressed, 'true');
        assert.equal(switched.classroom, 'false');
        assert.match(switched.forecast, /50%|Busy|繁忙/);
        assert.ok(switched.blurb.length > 20);
        assert.match(switched.live, /Peak-hour rush|繁忙時段搶時間|繁忙时段抢时间/);
        assert.ok(switched.scroll <= switched.inner + 1, view.width + ' ' + lang + ' switched overflow');

        await click(page, '#settings');
        await waitFor(page, `document.getElementById('modal').open && document.querySelectorAll('#modal .challengeChip').length === 5`, lang + ' teacher chips');
        const teacher = await evaluate(page, `({
          pressed: document.querySelector('#modal [data-challenge="peak-rush"]').getAttribute('aria-pressed'),
          link: document.getElementById('classLink').value,
          copyLive: document.getElementById('copyStatus').getAttribute('aria-live'),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, document.getElementById('modal').scrollWidth),
          inner: window.innerWidth
        })`);
        assert.equal(teacher.pressed, 'true');
        assert.match(teacher.link, /code=OP1-B-00000636/);
        assert.match(teacher.link, new RegExp('lang=' + lang));
        assert.equal(teacher.copyLive, 'polite');
        await click(page, '#modal [data-act="challenge-liquidity-squeeze"]');
        await waitFor(page, `document.getElementById('classLink') && document.getElementById('classLink').value.includes('OP1-M-000020B0')`, lang + ' teacher picked liquidity');
        const teacherLink = await evaluate(page, `document.getElementById('classLink').value`);
        assert.match(teacherLink, /code=OP1-M-000020B0/);
        await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
        await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
        await waitFor(page, `!document.getElementById('modal').open && document.activeElement && document.activeElement.id === 'settings'`, lang + ' escape closes settings');

        await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(finishedSave('OP1-M-CLASS'))})`);
        await reload(page, `!!document.querySelector('.results') && !!document.querySelector('.classQuestion')`, lang + ' results discussion');
        const results = await evaluate(page, `({
          question: document.querySelector('.classQuestion').innerText,
          summary: document.getElementById('classSummary').value,
          next: !!document.querySelector('[data-act="nextChallenge"]'),
          again: !!document.querySelector('[data-act="again"]'),
          scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        })`);
        assert.match(results.question, new RegExp(questions[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.match(results.summary, new RegExp(questions[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.equal(results.next, true);
        assert.equal(results.again, true);
        assert.ok(results.scroll <= results.inner + 1, view.width + ' ' + lang + ' results overflow');
        await click(page, '[data-act="nextChallenge"]');
        await waitFor(page, `document.querySelectorAll('.challengeChip').length === 5 && document.getElementById('settings').textContent.includes('OP1-M-00001347')`, lang + ' next challenge');
        const next = await evaluate(page, `document.querySelector('[data-challenge="policy-flip"]').getAttribute('aria-pressed')`);
        assert.equal(next, 'true');
        assert.deepEqual(errors, [], view.width + ' ' + lang + ' console/page errors: ' + errors.join(' | '));
      }
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en`, `!!document.getElementById('game')`, 'policy boot');
    await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
    await assignSearch(page, '?code=OP1-M-00001347&lang=en', `document.querySelector('[data-challenge="policy-flip"]') && document.getElementById('settings') && document.getElementById('settings').textContent.includes('OP1-M-00001347') && document.querySelector('[data-challenge="policy-flip"]').getAttribute('aria-pressed') === 'true'`, 'policy-flip setup');
    const policy = await evaluate(page, `({
      pressed: document.querySelector('[data-challenge="policy-flip"]').getAttribute('aria-pressed'),
      code: document.getElementById('settings').textContent
    })`);
    assert.equal(policy.pressed, 'true');
    assert.match(policy.code, /OP1-M-00001347/);

    await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
    await assignSearch(page, '?code=OP1-B-00001234&lang=en', `document.querySelectorAll('.challengeChip').length === 5 && document.getElementById('settings') && document.getElementById('settings').textContent.includes('OP1-B-00001234')`, 'custom code setup');
    const custom = await evaluate(page, `({
      code: document.getElementById('settings').textContent,
      pressed: [...document.querySelectorAll('.challengeChip')].map(node => node.getAttribute('aria-pressed')),
      blurb: document.getElementById('challengeBlurb').textContent,
      forecast: document.getElementById('forecastCard').innerText
    })`);
    assert.match(custom.code, /OP1-B-00001234/);
    assert.deepEqual(custom.pressed, ['false', 'false', 'false', 'false', 'false']);
    assert.match(custom.blurb, /OP1-B-00001234/);
    assert.match(custom.forecast, /50%|Busy/);
    await click(page, '[data-act="challenge-classroom"]');
    await waitFor(page, `document.getElementById('settings').textContent.includes('OP1-M-CLASS')`, 'custom code can switch');
  });
});

test('headless Chrome records personal bests, live harbour routes, rent readiness and quick rules', {timeout: 240000}, async () => {
  const rulesCopy = {
    en: ['How a day works', 'Pay rent first', 'Dispatch within 60 min & cash', 'Collect fares at dusk', 'Round 1 is the baseline'],
    'zh-HK': ['每日運作流程', '先付租金', '在 60 分鐘及現金內調度', '黃昏收取運費', '首輪是基準規則'],
    'zh-CN': ['每日运作流程', '先付租金', '在 60 分钟及现金内调度', '黄昏收取运费', '首轮是基准规则']
  };
  await withBrowser(async ({page, port, errors}) => {
    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en`, `!!document.getElementById('game')`, 'wave7 boot');
    await evaluate(page, `localStorage.removeItem('harbour.operator.v1'); localStorage.removeItem('harbour.operator.bests.v1')`);
    await reload(page, `!!document.querySelector('.cashflow')`, 'wave7 fresh setup');

    const rulesBtn = await evaluate(page, `({
      id: document.getElementById('rulesBtn')?.id,
      label: document.getElementById('rulesBtn')?.getAttribute('aria-label') || '',
      w: document.getElementById('rulesBtn')?.getBoundingClientRect().width || 0,
      h: document.getElementById('rulesBtn')?.getBoundingClientRect().height || 0
    })`);
    assert.equal(rulesBtn.id, 'rulesBtn');
    assert.match(rulesBtn.label, /How a day works/);
    assert.ok(rulesBtn.w >= 44 && rulesBtn.h >= 44, 'rules button tap target');

    await click(page, '#rulesBtn');
    await waitFor(page, `document.getElementById('rulesDialog')?.open`, 'rules open');
    const rulesEn = await evaluate(page, `document.getElementById('rulesDialog').innerText`);
    for (const line of rulesCopy.en) assert.match(rulesEn, new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal(await evaluate(page, `document.querySelectorAll('#rulesDialog .rulesStep').length`), 3);
    await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await waitFor(page, `!document.getElementById('rulesDialog').open && document.activeElement && document.activeElement.id === 'rulesBtn'`, 'escape restores rules focus');

    await click(page, '[data-act="site0"]');
    await click(page, '[data-act="why0"]');
    await pause();
    await click(page, '[data-act="open"]');
    await waitFor(page, `!!document.querySelector('.board')`, 'wave7 day 1 board');
    const idle = await evaluate(page, `({
      local: document.querySelector('.mapBox')?.dataset.local,
      long: document.querySelector('.mapBox')?.dataset.long,
      lane0: document.querySelector('[data-lane="0"]')?.dataset.on,
      dest0: document.querySelector('.dest0')?.textContent || '',
      dots: document.querySelectorAll('.sortieDot').length
    })`);
    assert.equal(idle.local, '0');
    assert.equal(idle.long, '0');
    assert.equal(idle.lane0, 'false');
    assert.match(idle.dest0, /Local · Pier × 0/);
    assert.equal(idle.dots, 0);

    await click(page, '[data-act="plus0"]');
    await pause(80);
    const liveLocal = await evaluate(page, `({
      local: document.querySelector('.mapBox')?.dataset.local,
      count: document.querySelector('.harbour-art [data-lane="0"]')?.dataset.count,
      on: document.querySelector('.harbour-art [data-lane="0"]')?.dataset.on,
      width: document.querySelector('#track0')?.getAttribute('stroke-width'),
      dest: document.querySelector('.dest0')?.textContent || '',
      badge: document.querySelector('.routeBadge[data-lane="0"]')?.dataset.count,
      dots: document.querySelectorAll('.sortieDot[data-lane="0"]').length,
      flow: document.querySelector('#track0')?.classList.contains('laneFlow')
    })`);
    assert.equal(liveLocal.local, '1');
    assert.equal(liveLocal.count, '1');
    assert.equal(liveLocal.on, 'true');
    assert.ok(Number(liveLocal.width) >= 6, 'active local route thickens');
    assert.match(liveLocal.dest, /Local · Pier × 1/);
    assert.equal(liveLocal.badge, '1');
    assert.equal(liveLocal.dots, 1);
    assert.equal(liveLocal.flow, true);

    await click(page, '[data-act="plus1"]');
    await pause(80);
    const liveBoth = await evaluate(page, `({
      long: document.querySelector('.mapBox')?.dataset.long,
      dest: document.querySelector('.dest1')?.textContent || '',
      dots: document.querySelectorAll('.sortieDot[data-lane="1"]').length
    })`);
    assert.equal(liveBoth.long, '1');
    assert.match(liveBoth.dest, /Longer · Island × 1/);
    assert.equal(liveBoth.dots, 1);

    await click(page, '[data-act="max0"]');
    await pause(80);
    const maxed = await evaluate(page, `document.querySelector('.mapBox').dataset.local`);
    assert.equal(maxed, '2');
    await click(page, '[data-act="zero0"]');
    await pause(80);
    assert.equal(await evaluate(page, `document.querySelector('.mapBox').dataset.local`), '0');
    await click(page, '[data-act="clearDay"]');
    await pause(80);
    const cleared = await evaluate(page, `({
      local: document.querySelector('.mapBox').dataset.local,
      long: document.querySelector('.mapBox').dataset.long,
      dots: document.querySelectorAll('.sortieDot').length
    })`);
    assert.equal(cleared.local, '0');
    assert.equal(cleared.long, '0');
    assert.equal(cleared.dots, 0);

    await takeOrders(page);
    await pause();
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'wave7 delivery');
    if (await evaluate(page, `!!document.querySelector('.delivery')`)) await click(page, '[data-act="skip"]');
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'wave7 day 1 receipt');
    const receipt = await evaluate(page, `({
      ready: document.querySelector('.readyBar')?.innerText || '',
      kind: document.querySelector('.readyBar')?.dataset.kind || '',
      delta: document.querySelector('.cashDelta')?.innerText || '',
      day: document.querySelector('.ticket .kicker')?.textContent || '',
      spare: document.querySelector('.readyBar')?.dataset.spare || ''
    })`);
    assert.match(receipt.ready, /Tomorrow’s readiness|Opening tomorrow/);
    assert.ok(['ok', 'tight', 'short'].includes(receipt.kind));
    assert.match(receipt.delta, /[+\−-]?HK\$/);
    assert.match(receipt.delta, /HK\$260 → HK\$[0-9]+/);
    assert.match(receipt.day, /Day 1 \/ 5/);
    assert.ok(receipt.spare !== '');

    for (let day = 2; day <= 5; day++) {
      await pause();
      await click(page, '[data-act="next"]');
      await waitFor(page, `!!document.querySelector('.board') || !!document.querySelector('.results')`, 'wave7 continue ' + day);
      if (await evaluate(page, `!!document.querySelector('.results')`)) break;
      await takeOrders(page);
      await pause();
      await click(page, '[data-act="commit"]');
      await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'wave7 delivery ' + day);
      if (await evaluate(page, `!!document.querySelector('.delivery')`)) await click(page, '[data-act="skip"]');
      await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'wave7 receipt ' + day);
      const ready = await evaluate(page, `!!document.querySelector('.readyBar')`);
      if (day < 5) assert.equal(ready, true, 'rent readiness on day ' + day);
      else assert.equal(ready, false, 'no tomorrow bar after day 5');
    }
    await pause();
    await click(page, '[data-act="next"]');
    await waitFor(page, `!!document.querySelector('.results')`, 'wave7 results');
    const firstBest = await evaluate(page, `({
      badge: document.querySelector('.bestBadge')?.textContent || '',
      stored: localStorage.getItem('harbour.operator.bests.v1'),
      cash: document.querySelector('.heroCard')?.innerText || ''
    })`);
    assert.match(firstBest.badge, /New personal best!/);
    const parsed = JSON.parse(firstBest.stored);
    assert.ok(parsed['OP1-M-CLASS:r1']);
    assert.ok(parsed['OP1-M-CLASS:r1'].stars >= 1);
    assert.ok(Number.isFinite(parsed['OP1-M-CLASS:r1'].cash));
    const saveBeforeClear = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    assert.match(saveBeforeClear, /^SAVE1\./);

    await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
    await reload(page, `document.querySelectorAll('.challengeChip').length === 5`, 'setup with bests');
    const chips = await evaluate(page, `({
      stars: document.querySelector('[data-challenge="classroom"] .chipBest')?.innerText || '',
      progress: document.querySelector('.challengeProgress')?.textContent || '',
      other: document.querySelector('[data-challenge="peak-rush"] .chipBest')
    })`);
    assert.match(chips.stars, /★/);
    assert.match(chips.stars, /HK\$/);
    assert.match(chips.progress, /1 \/ 5 challenges tried/);
    assert.equal(chips.other, null);

    await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(finishedSave('OP1-M-CLASS'))})`);
    await reload(page, `!!document.querySelector('.results')`, 'reload finished save');
    const saveKept = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    assert.match(saveKept, /^SAVE1\./);
    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.querySelector('[data-act="clearBests"]')`, 'settings clear bests');
    await click(page, '[data-act="clearBests"]');
    await waitFor(page, `!localStorage.getItem('harbour.operator.bests.v1')`, 'bests cleared');
    const saveAfterClear = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    assert.equal(saveAfterClear, saveKept);
    await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await waitFor(page, `!document.getElementById('modal').open`, 'settings closed after clear');
    await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
    await reload(page, `document.querySelectorAll('.challengeChip').length === 5`, 'setup after clear');
    const clearedChips = await evaluate(page, `({
      stars: document.querySelector('[data-challenge="classroom"] .chipBest'),
      progress: document.querySelector('.challengeProgress')
    })`);
    assert.equal(clearedChips.stars, null);
    assert.equal(clearedChips.progress, null);

    const viewports = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];
    for (const view of viewports) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${view.lang}`, `!!document.getElementById('game')`, view.lang + ' wave7 boot');
      await evaluate(page, `localStorage.removeItem('harbour.operator.v1'); localStorage.removeItem('harbour.operator.bests.v1')`);
      await reload(page, `!!document.querySelector('.cashflow')`, view.lang + ' wave7 setup');
      let layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' setup overflow ' + JSON.stringify(layout));
      await click(page, '#rulesBtn');
      await waitFor(page, `document.getElementById('rulesDialog')?.open`, view.lang + ' rules');
      const rulesText = await evaluate(page, `({
        text: document.getElementById('rulesDialog').innerText,
        steps: document.querySelectorAll('#rulesDialog .rulesStep').length,
        scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, document.getElementById('rulesDialog').scrollWidth),
        inner: window.innerWidth
      })`);
      assert.equal(rulesText.steps, 3);
      for (const line of rulesCopy[view.lang]) assert.match(rulesText.text, new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.ok(rulesText.scroll <= rulesText.inner + 1, view.width + ' ' + view.lang + ' rules overflow');
      await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await waitFor(page, `!document.getElementById('rulesDialog').open && document.activeElement?.id === 'rulesBtn'`, view.lang + ' rules escape');
      await click(page, '[data-act="site0"]');
      await click(page, '[data-act="why0"]');
      await pause();
      await click(page, '[data-act="open"]');
      await waitFor(page, `!!document.querySelector('.board')`, view.lang + ' board');
      await click(page, '[data-act="plus0"]');
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' board overflow ' + JSON.stringify(layout));
      await takeOrders(page);
      await pause();
      await click(page, '[data-act="commit"]');
      await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, view.lang + ' fly');
      if (await evaluate(page, `!!document.querySelector('.delivery')`)) await click(page, '[data-act="skip"]');
      await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, view.lang + ' receipt');
      const readyText = await evaluate(page, `document.querySelector('.readyBar')?.innerText || ''`);
      assert.match(readyText, /Tomorrow’s readiness|明日準備|明日准备/);
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' receipt overflow ' + JSON.stringify(layout));
      assert.deepEqual(errors, [], view.width + ' ' + view.lang + ' console/page errors: ' + errors.join(' | '));
    }
  });
});

function loadAnalytics(source = html) {
  const module = {exports: {}};
  vm.runInNewContext(scriptsOf(source)[1], {module});
  return module.exports;
}

function noiseOfRun(Engine, run) {
  const pts = Engine.sites[run.site].points;
  return run.rows.reduce((sum, row) => sum + row.q[0] * pts[0] + row.q[1] * pts[1], 0);
}

test('headless Chrome shows policy comparison, instructor key and keyboard legend', {timeout: 240000}, async () => {
  const Engine = loadEngine();
  const Analytics = loadAnalytics();
  const round1 = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const switched = finishRun(Engine, {site: 1, jobs: [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]], replayFrom: round1});
  const stayed = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]], replayFrom: round1});
  const r1 = Engine.read(round1)[0];
  const r2switch = Engine.read(switched)[1];
  const r2stay = Engine.read(stayed)[1];
  const classYard1 = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0);
  const classHub1 = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 1, 0);
  const classYard2 = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 1);
  const classHub2 = Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 1, 1);
  const flipYard1 = Analytics.solveOptimal(Engine, 'OP1-M-00001347', 0, 0);
  const flipHub1 = Analytics.solveOptimal(Engine, 'OP1-M-00001347', 1, 0);
  const flipYard2 = Analytics.solveOptimal(Engine, 'OP1-M-00001347', 0, 1);
  const flipHub2 = Analytics.solveOptimal(Engine, 'OP1-M-00001347', 1, 1);
  assert.equal(Analytics.compareBases(Engine, 'OP1-M-00001347', 1).flipped, true);

  const keysCopy = {
    en: ['Keyboard shortcuts', 'Add Local / Longer', 'Remove Local / Longer', 'Close modal', 'Esc'],
    'zh-HK': ['鍵盤快捷鍵', '增加短程／長程', '減少短程／長程', '關閉視窗', 'Esc'],
    'zh-CN': ['键盘快捷键', '增加短程／长程', '减少短程／长程', '关闭窗口', 'Esc']
  };
  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, `!!document.querySelector('.results')`, lang + ' results');
      await waitFor(page, `document.getElementById('heroCash') && document.getElementById('heroCash').dataset.finalCash`, lang + ' cash');
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(pack(switched), 'en');
    const switchedCard = await evaluate(page, `({
      present: !!document.getElementById('policyCompare'),
      r1: document.querySelector('#policyCompare [data-round="1"]')?.innerText || '',
      r2: document.querySelector('#policyCompare [data-round="2"]')?.innerText || '',
      takeaway: document.getElementById('policyTakeaway')?.innerText || '',
      cash: document.getElementById('heroCash')?.dataset.finalCash || ''
    })`);
    assert.equal(switchedCard.present, true);
    assert.match(switchedCard.r1, /Round 1 \(Baseline\)/);
    assert.match(switchedCard.r1, /Shared Yard/);
    assert.match(switchedCard.r1, new RegExp('HK\\$' + r1.cash));
    assert.match(switchedCard.r1, new RegExp(String(r1.totals.served)));
    assert.match(switchedCard.r1, new RegExp(noiseOfRun(Engine, r1) + ' pts'));
    assert.match(switchedCard.r2, /Round 2 \(Resident compensation\)/);
    assert.match(switchedCard.r2, /Market Hub/);
    assert.match(switchedCard.r2, new RegExp('HK\\$' + r2switch.cash));
    assert.match(switchedCard.r2, new RegExp(String(r2switch.totals.served)));
    assert.match(switchedCard.r2, new RegExp('HK\\$' + r2switch.totals.transfer));
    assert.match(switchedCard.takeaway, /You switched from Shared Yard to Market Hub/);
    assert.match(switchedCard.takeaway, new RegExp('noise points from ' + noiseOfRun(Engine, r1) + ' to ' + noiseOfRun(Engine, r2switch)));
    assert.match(switchedCard.takeaway, new RegExp('HK\\$' + r1.cash));
    assert.match(switchedCard.takeaway, new RegExp('HK\\$' + r2switch.cash));
    assert.equal(switchedCard.cash, String(r2switch.cash));

    await openSave(pack(stayed), 'en');
    const stayCard = await evaluate(page, `({
      r1: document.querySelector('#policyCompare [data-round="1"]')?.innerText || '',
      r2: document.querySelector('#policyCompare [data-round="2"]')?.innerText || '',
      takeaway: document.getElementById('policyTakeaway')?.innerText || ''
    })`);
    assert.match(stayCard.r1, /Shared Yard/);
    assert.match(stayCard.r2, /Shared Yard/);
    assert.match(stayCard.takeaway, /You stayed at Shared Yard and paid HK\$/);
    assert.match(stayCard.takeaway, new RegExp('HK\\$' + r2stay.totals.transfer));
    assert.match(stayCard.r2, new RegExp('HK\\$' + r2stay.totals.transfer));

    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('instructorKey')`, 'instructor key present');
    const closed = await evaluate(page, `({
      open: document.getElementById('instructorKey').open,
      label: document.querySelector('#instructorKey summary')?.textContent || ''
    })`);
    assert.equal(closed.open, false);
    assert.match(closed.label, /Instructor key \(spoilers\)/);
    await evaluate(page, `document.querySelector('#instructorKey summary').click()`);
    await waitFor(page, `document.getElementById('instructorKey').open`, 'instructor key expanded');
    const classKey = await evaluate(page, `document.getElementById('instructorKey').innerText`);
    assert.match(classKey, /Day 1: 2L · 1R/);
    assert.match(classKey, /Day 5: 7L · 4R/);
    assert.match(classKey, new RegExp('Shared Yard HK\\$' + classYard1.closing));
    assert.match(classKey, new RegExp('Market Hub HK\\$' + classHub1.closing));
    assert.match(classKey, new RegExp('Shared Yard HK\\$' + classYard2.closing));
    assert.match(classKey, new RegExp('Market Hub HK\\$' + classHub2.closing));
    await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await waitFor(page, `!document.getElementById('modal').open`, 'settings closed');

    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('instructorKey')`, 'settings reopen');
    assert.equal(await evaluate(page, `document.getElementById('instructorKey').open`), false);
    await click(page, '[data-challenge="policy-flip"]');
    await waitFor(page, `document.getElementById('modal').open && !!document.querySelector('[data-act="replace"]')`, 'replace for flip code');
    await click(page, '[data-act="replace"]');
    await waitFor(page, `document.getElementById('settings').textContent.includes('OP1-M-00001347')`, 'switched to flip code');
    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('instructorKey')`, 'flip instructor key');
    assert.equal(await evaluate(page, `document.getElementById('instructorKey').open`), false);
    await evaluate(page, `document.querySelector('#instructorKey summary').click()`);
    await waitFor(page, `document.getElementById('instructorKey').open && !!document.getElementById('baseFlipBadge')`, 'flip badge');
    const flipKey = await evaluate(page, `document.getElementById('instructorKey').innerText`);
    assert.match(flipKey, /OP1-M-00001347/);
    assert.match(flipKey, /Day 1: 2L · 1R/);
    assert.match(flipKey, /Day 3: 8L · 2R/);
    assert.match(flipKey, /Day 5: 10L · 3R/);
    assert.match(flipKey, new RegExp('Shared Yard HK\\$' + flipYard1.closing));
    assert.match(flipKey, new RegExp('Market Hub HK\\$' + flipHub1.closing));
    assert.match(flipKey, new RegExp('Shared Yard HK\\$' + flipYard2.closing));
    assert.match(flipKey, new RegExp('Market Hub HK\\$' + flipHub2.closing));
    assert.match(flipKey, /Base flip under Round 2/);
    await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    await waitFor(page, `!document.getElementById('modal').open`, 'settings closed after flip');

    const views = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];
    for (const view of views) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await openSave(pack(switched), view.lang);
      let layout = await overflow(page);
      assert.equal(layout.results, true);
      assert.equal(await evaluate(page, `!!document.getElementById('policyCompare')`), true);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' compare overflow ' + JSON.stringify(layout));
      const localized = await evaluate(page, `document.getElementById('policyCompare').innerText`);
      if (view.lang === 'zh-HK') assert.match(localized, /政策影響比較|首輪（基準）|第二輪（居民補償）/);
      if (view.lang === 'zh-CN') assert.match(localized, /政策影响比较|首轮（基准）|第二轮（居民补偿）/);
      if (view.lang === 'en') assert.match(localized, /Policy impact comparison/);

      await click(page, '#settings');
      await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('instructorKey')`, view.lang + ' settings');
      assert.equal(await evaluate(page, `document.getElementById('instructorKey').open`), false);
      await evaluate(page, `document.querySelector('#instructorKey summary').click()`);
      await waitFor(page, `document.getElementById('instructorKey').open`, view.lang + ' key open');
      const modalLayout = await evaluate(page, `({
        scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, document.getElementById('modal').scrollWidth),
        inner: window.innerWidth,
        text: document.getElementById('instructorKey').innerText
      })`);
      assert.ok(modalLayout.scroll <= modalLayout.inner + 1, view.width + ' ' + view.lang + ' instructor overflow ' + JSON.stringify(modalLayout));
      if (view.lang === 'zh-HK') assert.match(modalLayout.text, /教師參考答案（劇透）|五日需求|第二輪最優基地切換/);
      if (view.lang === 'zh-CN') assert.match(modalLayout.text, /教师参考答案（剧透）|五日需求|第二轮最优基地切换/);
      await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await waitFor(page, `!document.getElementById('modal').open`, view.lang + ' settings escape');

      await click(page, '#rulesBtn');
      await waitFor(page, `document.getElementById('rulesDialog')?.open && !!document.getElementById('keysLegend')`, view.lang + ' rules legend');
      const rulesText = await evaluate(page, `({
        text: document.getElementById('rulesDialog').innerText,
        legend: document.getElementById('keysLegend').innerText,
        scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, document.getElementById('rulesDialog').scrollWidth),
        inner: window.innerWidth
      })`);
      for (const line of keysCopy[view.lang]) assert.match(rulesText.legend, new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(rulesText.legend, /1/);
      assert.match(rulesText.legend, /2/);
      assert.ok(rulesText.scroll <= rulesText.inner + 1, view.width + ' ' + view.lang + ' rules overflow');
      await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await waitFor(page, `!document.getElementById('rulesDialog').open`, view.lang + ' rules escape');
      assert.deepEqual(errors, [], view.width + ' ' + view.lang + ' console/page errors: ' + errors.join(' | '));
    }
  });
});

function assertHarbourXml(svg) {
  const wrapped = String(svg).includes('xmlns=')
    ? String(svg)
    : String(svg).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const parsed = spawnSync('python3', ['-c', 'import sys, xml.etree.ElementTree as ET; ET.fromstring(sys.stdin.read())'], {
    input: wrapped,
    encoding: 'utf8'
  });
  assert.equal(parsed.status, 0, 'harbour SVG is not valid XML: ' + (parsed.stderr || parsed.stdout));
}

function planSave(Engine, {site = 0, replayFrom = null} = {}) {
  let state = replayFrom ? Engine.act(replayFrom, 'replay') : Engine.start('OP1-M-CLASS');
  state = Engine.act(state, 'site', site);
  state = Engine.act(state, 'why', 0);
  return Engine.act(state, 'open');
}

test('headless Chrome shows round-aware unit economics, harbour atmosphere and no overflow', {timeout: 300000}, async () => {
  const Engine = loadEngine();
  const round1 = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const round2 = finishRun(Engine, {site: 1, jobs: [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]], replayFrom: round1});
  const yardR1 = pack(planSave(Engine, {site: 0}));
  const hubR1 = pack(planSave(Engine, {site: 1}));
  const yardR2 = pack(planSave(Engine, {site: 0, replayFrom: round1}));
  const hubR2 = pack(planSave(Engine, {site: 1, replayFrom: round1}));
  const receiptState = (() => {
    let state = Engine.start('OP1-M-CLASS');
    state = Engine.act(state, 'site', 0);
    state = Engine.act(state, 'why', 0);
    state = Engine.act(state, 'open');
    state = Engine.act(state, 'set', [2, 1]);
    return Engine.act(state, 'commit');
  })();

  await withBrowser(async ({page, port, errors}) => {
    async function openFresh(lang) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.removeItem('harbour.operator.v1')`);
      await reload(page, `!!document.querySelector('.cashflow')`, lang + ' setup');
    }
    async function openSave(token, lang, ready) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, `(${ready})`, lang + ' restore');
    }
    async function readEcon() {
      return evaluate(page, `[...document.querySelectorAll('.econStrip')].map(n => ({
        round: n.dataset.round,
        lane: n.dataset.lane,
        cost: n.dataset.cost,
        noise: n.dataset.noise,
        net: n.dataset.net,
        time: n.dataset.time,
        text: n.innerText,
        noiseChip: !!n.querySelector('.econChip.noise'),
        noiseBg: n.querySelector('.econChip.noise') ? getComputedStyle(n.querySelector('.econChip.noise')).backgroundColor : ''
      }))`);
    }
    async function readHarbour() {
      return evaluate(page, `(() => {
        const svg = document.querySelector('.harbour-art');
        return {
          present: !!svg,
          shimmer: !!svg?.querySelector('.waterShimmer .shimmer'),
          silhouette: !!svg?.querySelector('.harbourSilhouette'),
          glow: !!svg?.querySelector('.skyGlowBands'),
          xml: svg ? svg.outerHTML : '',
          day: svg?.dataset.day || '',
          mood: svg?.dataset.mood || ''
        };
      })()`);
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(yardR1, 'en', `!!document.querySelector('.board')`);
    const yard1 = await readEcon();
    assert.equal(yard1.length, 2);
    assert.equal(yard1[0].round, '1');
    assert.equal(yard1[0].cost, '16');
    assert.equal(yard1[0].noise, '0');
    assert.equal(yard1[0].net, '16');
    assert.equal(yard1[0].time, '10');
    assert.match(yard1[0].text, /Cost HK\$16/);
    assert.match(yard1[0].text, /Net \+HK\$16 \/ flight/);
    assert.match(yard1[0].text, /10 min/);
    assert.match(yard1[0].text, /HK\$1\.60\/min/);
    assert.equal(yard1[0].noiseChip, false);
    assert.equal(yard1[1].cost, '26');
    assert.equal(yard1[1].net, '26');
    assert.match(yard1[1].text, /Cost HK\$26/);
    assert.match(yard1[1].text, /Net \+HK\$26 \/ flight/);
    const harbour1 = await readHarbour();
    assert.equal(harbour1.present, true);
    assert.equal(harbour1.shimmer, true);
    assert.equal(harbour1.silhouette, true);
    assert.equal(harbour1.glow, true);
    assertHarbourXml(harbour1.xml);

    await openSave(hubR1, 'en', `!!document.querySelector('.board')`);
    const hub1 = await readEcon();
    assert.equal(hub1[0].cost, '12');
    assert.equal(hub1[0].net, '20');
    assert.equal(hub1[0].time, '6');
    assert.match(hub1[0].text, /Cost HK\$12/);
    assert.match(hub1[0].text, /Net \+HK\$20 \/ flight/);
    assert.match(hub1[0].text, /HK\$3\.33\/min/);
    assert.equal(hub1[1].cost, '24');
    assert.equal(hub1[1].net, '28');
    assert.match(hub1[1].text, /Net \+HK\$28 \/ flight/);

    await openSave(yardR2, 'en', `!!document.querySelector('.board')`);
    const yard2 = await readEcon();
    assert.equal(yard2[0].round, '2');
    assert.equal(yard2[0].cost, '16');
    assert.equal(yard2[0].noise, '1');
    assert.equal(yard2[0].net, '15');
    assert.match(yard2[0].text, /Cost HK\$16/);
    assert.match(yard2[0].text, /\+ HK\$1 noise/);
    assert.match(yard2[0].text, /Net \+HK\$15 \/ flight/);
    assert.match(yard2[0].text, /HK\$1\.50\/min/);
    assert.equal(yard2[0].noiseChip, true);
    assert.equal(yard2[1].noise, '2');
    assert.equal(yard2[1].net, '24');
    assert.match(yard2[1].text, /\+ HK\$2 noise/);
    assert.match(yard2[1].text, /Net \+HK\$24 \/ flight/);
    const harbour2 = await readHarbour();
    assert.equal(harbour2.shimmer, true);
    assert.equal(harbour2.silhouette, true);
    assertHarbourXml(harbour2.xml);

    await openSave(hubR2, 'en', `!!document.querySelector('.board')`);
    const hub2 = await readEcon();
    assert.equal(hub2[0].cost, '12');
    assert.equal(hub2[0].noise, '2');
    assert.equal(hub2[0].net, '18');
    assert.match(hub2[0].text, /Cost HK\$12/);
    assert.match(hub2[0].text, /\+ HK\$2 noise/);
    assert.match(hub2[0].text, /Net \+HK\$18 \/ flight/);
    assert.match(hub2[0].text, /HK\$3\.00\/min/);
    assert.equal(hub2[1].noise, '4');
    assert.equal(hub2[1].net, '24');
    assert.match(hub2[1].text, /\+ HK\$4 noise/);
    assert.match(hub2[1].text, /Net \+HK\$24 \/ flight/);
    assert.match(hub2[1].text, /HK\$2\.00\/min/);

    await openSave(yardR2, 'zh-HK', `!!document.querySelector('.board')`);
    const zhHK = await readEcon();
    assert.match(zhHK[0].text, /成本 HK\$16/);
    assert.match(zhHK[0].text, /\+ HK\$1 噪音/);
    assert.match(zhHK[0].text, /淨額 \+HK\$15／班/);
    await openSave(hubR2, 'zh-CN', `!!document.querySelector('.board')`);
    const zhCN = await readEcon();
    assert.match(zhCN[0].text, /成本 HK\$12/);
    assert.match(zhCN[0].text, /\+ HK\$2 噪音/);
    assert.match(zhCN[0].text, /净额 \+HK\$18／班/);

    const views = [
      {width: 1280, height: 800, mobile: false},
      {width: 768, height: 1024, mobile: false},
      {width: 390, height: 844, mobile: true},
      {width: 360, height: 780, mobile: true}
    ];
    for (const view of views) {
      for (const lang of langs) {
        errors.length = 0;
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
        });
        await openFresh(lang);
        let layout = await overflow(page);
        assert.equal(layout.setup, true);
        assert.equal(layout.nan, false);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' setup overflow ' + JSON.stringify(layout));

        await openSave(yardR1, lang, `!!document.querySelector('.board')`);
        layout = await overflow(page);
        assert.equal(layout.board, true);
        assert.equal(layout.econ, 2);
        assert.equal(layout.nan, false);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' R1 dispatch overflow ' + JSON.stringify(layout));
        const r1Harbour = await readHarbour();
        assert.equal(r1Harbour.shimmer && r1Harbour.silhouette && r1Harbour.glow, true);
        assertHarbourXml(r1Harbour.xml);

        await openSave(yardR2, lang, `!!document.querySelector('.board')`);
        layout = await overflow(page);
        assert.equal(layout.board, true);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' R2 dispatch overflow ' + JSON.stringify(layout));

        await openSave(pack(receiptState), lang, `!!document.querySelector('.ticket') || !!document.querySelector('.delivery')`);
        if (await evaluate(page, `!!document.querySelector('.delivery')`)) {
          await click(page, '[data-act="skip"]');
        }
        await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, lang + ' receipt');
        layout = await overflow(page);
        assert.equal(layout.slip, true);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' receipt overflow ' + JSON.stringify(layout));

        await openSave(pack(round2), lang, `!!document.querySelector('.results')`);
        layout = await overflow(page);
        assert.equal(layout.results, true);
        assert.equal(await evaluate(page, `!!document.getElementById('policyCompare')`), true);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + lang + ' results overflow ' + JSON.stringify(layout));
        assert.deepEqual(errors, [], view.width + ' ' + lang + ' console/page errors: ' + errors.join(' | '));
      }
    }
  });
});

test('headless Chrome shows playstyle badges, other-base replay and projector mode', {timeout: 300000}, async () => {
  const Engine = loadEngine();
  const Analytics = loadAnalytics();
  const yardRun = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const hubRun = finishRun(Engine, {site: 1, jobs: [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]]});
  const round2 = finishRun(Engine, {site: 1, jobs: [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]], replayFrom: yardRun});
  const yardRead = Engine.read(yardRun)[0];
  const yardBadge = Analytics.playstyleBadge(yardRead, Analytics.solveOptimal(Engine, 'OP1-M-CLASS', 0, 0));
  const names = {
    en: {
      optimal: 'Optimal Navigator', clock: 'Clock Master', quiet: 'Quiet-Sky Strategist',
      cash: 'Cash Guardian', volume: 'Full-Throttle Dispatcher', steady: 'Steady Operator'
    },
    'zh-HK': {
      optimal: '最佳領航員', clock: '時間大師', quiet: '低噪策略家',
      cash: '現金守門員', volume: '全速調度員', steady: '穩健營運員'
    },
    'zh-CN': {
      optimal: '最佳领航员', clock: '时间大师', quiet: '低噪策略家',
      cash: '现金守门员', volume: '全速调度员', steady: '稳健运营员'
    }
  };

  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang, extra = '') {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}${extra}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)}); localStorage.removeItem('harbour.operator.projector.v1')`);
      await reload(page, `!!document.querySelector('.results')`, lang + ' results');
    }

    const badgeViews = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 768, height: 1024, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];
    for (const view of badgeViews) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await openSave(pack(yardRun), view.lang);
      const shown = await evaluate(page, `({
        id: document.querySelector('.playstyle')?.dataset.playstyle || '',
        name: document.querySelector('.playstylePill')?.textContent || '',
        why: document.querySelector('.playstyle p')?.textContent || '',
        summary: document.getElementById('classSummary')?.value || '',
        tryBtn: document.getElementById('tryOtherBase')?.textContent || '',
        tryH: document.getElementById('tryOtherBase')?.getBoundingClientRect().height || 0
      })`);
      assert.equal(shown.id, yardBadge.id);
      assert.equal(shown.name, names[view.lang][yardBadge.id]);
      assert.ok(shown.why.length > 8, view.lang + ' playstyle explanation');
      assert.match(shown.summary, new RegExp(names[view.lang][yardBadge.id].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(shown.tryBtn, view.lang === 'en' ? /Try Market Hub on this week/ : view.lang === 'zh-HK' ? /本週改試市集中心/ : /本周改试市集中心/);
      assert.ok(shown.tryH >= 44, view.width + ' tryOtherBase height ' + shown.tryH);
      await click(page, '[data-act="copySummary"]');
      const copied = await evaluate(page, `document.getElementById('classSummary').value`);
      assert.match(copied, new RegExp(names[view.lang][yardBadge.id].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      const layout = await overflow(page);
      assert.equal(layout.results, true);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' badge overflow ' + JSON.stringify(layout));
      assert.deepEqual(errors, [], view.width + ' ' + view.lang + ' console/page errors: ' + errors.join(' | '));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(pack(yardRun), 'en');
    await click(page, '#tryOtherBase');
    await waitFor(page, `!!document.querySelector('.cashflow') && document.querySelector('[data-act="site1"]')?.getAttribute('aria-pressed') === 'true'`, 'other base setup');
    const switched = await evaluate(page, `({
      code: document.getElementById('settings').textContent,
      round: document.getElementById('round').textContent,
      site1: document.querySelector('[data-act="site1"]')?.getAttribute('aria-pressed'),
      site0: document.querySelector('[data-act="site0"]')?.getAttribute('aria-pressed'),
      live: document.getElementById('live')?.textContent || '',
      open: !document.querySelector('[data-act="open"]')?.disabled
    })`);
    assert.match(switched.code, /OP1-M-CLASS/);
    assert.match(switched.round, /Baseline/);
    assert.equal(switched.site1, 'true');
    assert.equal(switched.site0, 'false');
    assert.match(switched.live, /Market Hub/);
    assert.equal(switched.open, true);

    await openSave(pack(hubRun), 'en');
    await click(page, '#tryOtherBase');
    await waitFor(page, `!!document.querySelector('.cashflow') && document.querySelector('[data-act="site0"]')?.getAttribute('aria-pressed') === 'true'`, 'yard selected');
    assert.match(await evaluate(page, `document.getElementById('round').textContent`), /Baseline/);

    await openSave(pack(round2), 'en');
    const r2code = await evaluate(page, `document.getElementById('settings').textContent`);
    await click(page, '#tryOtherBase');
    await waitFor(page, `!!document.querySelector('.cashflow') && document.querySelector('[data-act="site0"]')?.getAttribute('aria-pressed') === 'true'`, 'round 2 other base');
    const r2 = await evaluate(page, `({
      code: document.getElementById('settings').textContent,
      round: document.getElementById('round').textContent,
      save: localStorage.getItem('harbour.operator.v1')
    })`);
    assert.equal(r2.code, r2code);
    assert.match(r2.round, /Resident compensation/);
    const restored = unpack(r2.save, Engine);
    assert.equal(restored.runs.length, 2);
    assert.equal(restored.runs[0].stage, 'end');
    assert.equal(restored.runs[0].site, 0);
    assert.equal(restored.runs[1].stage, 'base');
    assert.equal(restored.runs[1].site, 0);

    await evaluate(page, `localStorage.removeItem('harbour.operator.projector.v1'); localStorage.removeItem('harbour.operator.v1')`);
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en&present=1`, `document.documentElement.dataset.present === '1'`, 'present query');
    await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(pack(planSave(Engine, {site: 0})))})`);
    await reload(page, `!!document.querySelector('.board') && document.documentElement.dataset.present === '1'`, 'projector board');

    const presentViews = [
      {width: 1280, height: 800, mobile: false},
      {width: 768, height: 1024, mobile: false},
      {width: 390, height: 844, mobile: true},
      {width: 360, height: 780, mobile: true}
    ];
    for (const view of presentViews) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      const board = await overflow(page);
      assert.equal(await evaluate(page, `document.documentElement.dataset.present`), '1');
      assert.ok(board.scroll <= board.inner + 1, view.width + ' projector board overflow ' + JSON.stringify(board));
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(pack(yardRun))})`);
      await reload(page, `!!document.querySelector('.results') && document.documentElement.dataset.present === '1'`, view.width + ' projector results');
      const results = await overflow(page);
      assert.ok(results.scroll <= results.inner + 1, view.width + ' projector results overflow ' + JSON.stringify(results));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en&present=0`, `!!document.getElementById('game')`, 'present 0 boot');
    assert.notEqual(await evaluate(page, `document.documentElement.dataset.present || ''`), '1');
    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('projectorToggle')`, 'projector toggle');
    await click(page, '#projectorToggle');
    await waitFor(page, `document.documentElement.dataset.present === '1' && localStorage.getItem('harbour.operator.projector.v1') === '1'`, 'projector toggled on');
    const share = await evaluate(page, `document.getElementById('classLink')?.value || ''`);
    assert.doesNotMatch(share, /present=1/);
    const modalLayout = await evaluate(page, `({
      scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, document.getElementById('modal').scrollWidth),
      inner: window.innerWidth,
      h: document.getElementById('projectorToggle').getBoundingClientRect().height
    })`);
    assert.ok(modalLayout.h >= 44);
    assert.ok(modalLayout.scroll <= modalLayout.inner + 1, 'projector modal overflow ' + JSON.stringify(modalLayout));
    await click(page, '#projectorToggle');
    await waitFor(page, `!document.documentElement.dataset.present && localStorage.getItem('harbour.operator.projector.v1') === '0'`, 'projector toggled off');
  });
});

function greedyPreset(Engine, run, kind) {
  const canAdd = (q, lane) => {
    const trial = q.slice();
    trial[lane] += 1;
    return Engine.quote(run.site, run.k, run.cash, run.today.offers, trial).valid;
  };
  const q = [0, 0];
  if (kind === 'clear') return q;
  if (kind === 'local') {
    while (canAdd(q, 0)) q[0] += 1;
    while (canAdd(q, 1)) q[1] += 1;
    return q;
  }
  if (kind === 'longer') {
    while (canAdd(q, 1)) q[1] += 1;
    while (canAdd(q, 0)) q[0] += 1;
    return q;
  }
  let prefer = 1;
  for (;;) {
    if (canAdd(q, prefer)) {
      q[prefer] += 1;
      prefer = 1 - prefer;
    } else if (canAdd(q, 1 - prefer)) {
      q[1 - prefer] += 1;
    } else break;
  }
  return q;
}

function quotePlan(Engine, run, q) {
  return Engine.quote(run.site, run.k, run.cash, run.today.offers, q);
}

test('headless Chrome covers quick dispatch presets, constraint notes, skip and three languages', {timeout: 300000}, async () => {
  const Engine = loadEngine();
  const words = loadWords();
  const round1End = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const yardR1 = planSave(Engine, {site: 0});
  const hubR1 = planSave(Engine, {site: 1});
  const hubR2 = planSave(Engine, {site: 1, replayFrom: round1End});
  const yardDay2 = (() => {
    let state = Engine.act(yardR1, 'set', [2, 1]);
    state = Engine.act(state, 'commit');
    return Engine.act(state, 'next');
  })();
  const hubDay2 = (() => {
    let state = Engine.act(hubR1, 'set', [2, 1]);
    state = Engine.act(state, 'commit');
    return Engine.act(state, 'next');
  })();
  const hubR2Day2 = (() => {
    let state = Engine.act(hubR2, 'set', [2, 1]);
    state = Engine.act(state, 'commit');
    return Engine.act(state, 'next');
  })();

  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang, ready = `!!document.querySelector('.board')`) {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}`, `!!document.getElementById('game')`, lang + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, ready, lang + ' restore');
    }
    async function boardState() {
      return evaluate(page, `({
        q: [...document.querySelectorAll('.job output')].map(n => n.textContent).join(','),
        localPressed: document.querySelector('[data-preset="local"]')?.getAttribute('aria-pressed'),
        longerPressed: document.querySelector('[data-preset="longer"]')?.getAttribute('aria-pressed'),
        balancedPressed: document.querySelector('[data-preset="balanced"]')?.getAttribute('aria-pressed'),
        clearPressed: document.querySelector('[data-preset="clear"]')?.getAttribute('aria-pressed'),
        presets: !!document.getElementById('dispatchPresets'),
        localNote: document.getElementById('localLimitNote')?.hidden ? '' : (document.getElementById('localLimitNote')?.textContent || ''),
        longerNote: document.getElementById('longerLimitNote')?.hidden ? '' : (document.getElementById('longerLimitNote')?.textContent || ''),
        localKind: document.getElementById('localLimitNote')?.dataset.limit || '',
        longerKind: document.getElementById('longerLimitNote')?.dataset.limit || '',
        plus0: document.querySelector('[data-act="plus0"]')?.disabled,
        plus1: document.querySelector('[data-act="plus1"]')?.disabled,
        timeline: document.querySelector('.timeline')?.innerText || '',
        waterfall: document.querySelector('.waterfall')?.innerText || '',
        hud: document.querySelector('.planHud')?.innerText || '',
        coach: document.querySelector('.coachHint')?.innerText || '',
        routes: document.querySelector('.mapBox')?.getAttribute('aria-label') || '',
        skip: !!document.getElementById('skipAnimBtn'),
        banner: document.getElementById('flightStatusBanner')?.textContent || '',
        lang: document.documentElement.lang
      })`);
    }
    async function assertPresetFits(run, kind, label) {
      const expected = greedyPreset(Engine, run, kind);
      const quote = quotePlan(Engine, run, expected);
      assert.equal(quote.valid, true, label + ' quote');
      assert.ok(expected[0] <= run.today.offers[0] && expected[1] <= run.today.offers[1], label + ' orders');
      assert.ok(quote.time <= 60, label + ' clock');
      assert.ok(quote.left >= 0, label + ' cash');
      await click(page, '[data-preset="' + kind + '"]');
      await waitFor(page, `[...document.querySelectorAll('.job output')].map(n => n.textContent).join(',') === '${expected[0]},${expected[1]}'`, label);
      const shown = await boardState();
      assert.equal(shown.q, expected[0] + ',' + expected[1], label + ' mix');
      assert.equal(shown.presets, true);
      assert.match(shown.timeline, new RegExp(quote.time + ' / 60'));
      assert.match(shown.waterfall, /Cash buffer before fares|收運費前現金緩衝|收运费前现金缓冲/);
      assert.match(shown.routes, new RegExp(String(expected[0])));
      return shown;
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(pack(yardR1), 'en');
    let board = await boardState();
    assert.equal(board.presets, true);
    assert.equal(board.skip, false);
    assert.equal(board.clearPressed, 'true');
    assert.equal(board.localNote, '');
    assert.equal(board.longerNote, '');
    const day1 = Engine.read(yardR1).at(-1);
    board = await assertPresetFits(day1, 'local', 'r1 yard day1 local');
    assert.equal(board.q, '2,1');
    assert.equal(board.localPressed, 'true');
    assert.equal(board.plus0, true);
    assert.equal(board.plus1, true);
    assert.equal(board.localKind, 'filled');
    assert.equal(board.longerKind, 'filled');
    assert.equal(board.localNote, words.limitFilled[0]);
    assert.equal(board.longerNote, words.limitFilled[0]);
    await click(page, '[data-preset="clear"]');
    await waitFor(page, `[...document.querySelectorAll('.job output')].map(n => n.textContent).join(',') === '0,0'`, 'clear preset');
    board = await boardState();
    assert.equal(board.clearPressed, 'true');
    assert.equal(board.localNote, '');
    await click(page, '[data-act="plus0"]');
    await pause(80);
    board = await boardState();
    assert.equal(board.q, '1,0');
    assert.equal(board.localPressed, 'false');
    assert.equal(board.plus0, false);
    assert.equal(board.localNote, '');

    await openSave(pack(yardDay2), 'en');
    const yard2 = Engine.read(yardDay2).at(-1);
    assert.deepEqual(greedyPreset(Engine, yard2, 'local'), [6, 0]);
    assert.deepEqual(greedyPreset(Engine, yard2, 'longer'), [2, 2]);
    assert.deepEqual(greedyPreset(Engine, yard2, 'balanced'), [2, 2]);
    board = await assertPresetFits(yard2, 'local', 'r1 yard day2 local');
    assert.equal(board.q, '6,0');
    assert.equal(board.localPressed, 'true');
    assert.equal(board.plus0, true);
    assert.equal(board.localKind, 'time');
    assert.equal(board.localNote, 'Need +10 min');
    assert.equal(board.longerKind, 'time');
    assert.equal(board.longerNote, 'Need +16 min');
    board = await assertPresetFits(yard2, 'longer', 'r1 yard day2 longer');
    assert.equal(board.q, '2,2');
    assert.equal(board.longerPressed, 'true');
    board = await assertPresetFits(yard2, 'balanced', 'r1 yard day2 balanced');
    assert.equal(board.q, '2,2');
    await click(page, '[data-act="minus0"]');
    await pause(80);
    board = await boardState();
    assert.equal(board.q, '1,2');
    assert.equal(board.longerPressed, 'false');
    assert.equal(board.balancedPressed, 'false');

    await openSave(pack(hubDay2), 'en');
    const hub2 = Engine.read(hubDay2).at(-1);
    board = await assertPresetFits(hub2, 'longer', 'r1 hub day2 longer');
    assert.equal(board.q, '6,2');
    assert.equal(board.plus0, true);
    assert.equal(board.localKind, 'both');
    assert.match(board.localNote, /Need \+6 min & \+HK\$4/);

    await openSave(pack(hubR2Day2), 'en');
    const hubR2d2 = Engine.read(hubR2Day2).at(-1);
    assert.equal(hubR2d2.k, 1);
    board = await assertPresetFits(hubR2d2, 'local', 'r2 hub day2 local');
    const r2Local = greedyPreset(Engine, hubR2d2, 'local');
    const r2Longer = greedyPreset(Engine, hubR2d2, 'longer');
    const r2Balanced = greedyPreset(Engine, hubR2d2, 'balanced');
    for (const [kind, mix] of [['local', r2Local], ['longer', r2Longer], ['balanced', r2Balanced]]) {
      const quote = quotePlan(Engine, hubR2d2, mix);
      assert.equal(quote.valid, true, 'r2 ' + kind);
      assert.ok(quote.left >= 0 && quote.time <= 60);
      assert.ok(quote.transfer >= 0);
    }
    board = await assertPresetFits(hubR2d2, 'longer', 'r2 hub day2 longer');
    board = await assertPresetFits(hubR2d2, 'balanced', 'r2 hub day2 balanced');
    await click(page, '[data-preset="local"]');
    await waitFor(page, `[...document.querySelectorAll('.job output')].map(n => n.textContent).join(',') === '${r2Local[0]},${r2Local[1]}'`, 'r2 local again');
    board = await boardState();
    if (r2Local[0] === hubR2d2.today.offers[0] && r2Local[1] < hubR2d2.today.offers[1]) {
      assert.equal(board.plus1, true);
      assert.equal(board.longerKind, 'cash');
      assert.match(board.longerNote, /Need \+HK\$\d+ cash/);
    }

    await openSave(pack(yardR1), 'en');
    await click(page, '[data-preset="local"]');
    await pause();
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.querySelector('.delivery') && !!document.getElementById('skipAnimBtn') && !!document.getElementById('flightStatusBanner')`, 'flight banner');
    const flying = await evaluate(page, `({
      banner: document.getElementById('flightStatusBanner').textContent,
      skip: document.getElementById('skipAnimBtn').textContent,
      skipHidden: document.getElementById('skipAnimBtn').hidden,
      skipH: document.getElementById('skipAnimBtn').getBoundingClientRect().height,
      cash: localStorage.getItem('harbour.operator.v1')
    })`);
    assert.match(flying.banner, /Flying 2 Local \+ 1 Longer · \+HK\$116 fares incoming/);
    assert.equal(flying.skip, 'Skip');
    assert.equal(flying.skipHidden, false);
    assert.ok(flying.skipH >= 44);
    const committed = unpack(flying.cash, Engine);
    const closing = Engine.read(committed).at(-1).rows.at(-1).closing;
    await click(page, '#skipAnimBtn');
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden && !document.getElementById('skipAnimBtn') && !document.querySelector('.delivery')`, 'skip receipt');
    await pause(2400);
    const afterSkip = await evaluate(page, `({
      save: localStorage.getItem('harbour.operator.v1'),
      receipt: !!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden,
      skip: !!document.getElementById('skipAnimBtn'),
      delivery: !!document.querySelector('.delivery'),
      cash: document.body.innerText
    })`);
    const settled = unpack(afterSkip.save, Engine);
    assert.equal(Engine.read(settled).at(-1).rows.length, 1);
    assert.equal(Engine.read(settled).at(-1).cash, closing);
    assert.equal(afterSkip.receipt, true);
    assert.equal(afterSkip.skip, false);
    assert.equal(afterSkip.delivery, false);
    assert.equal(afterSkip.cash.includes('HK$' + closing), true);

    await pause();
    await click(page, '[data-act="next"]');
    await waitFor(page, `!!document.querySelector('.board')`, 'day 2 after skip');
    await click(page, '[data-preset="longer"]');
    await pause();
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.getElementById('skipAnimBtn')`, 'day 2 flight');
    await evaluate(page, `document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))`);
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden && !document.getElementById('skipAnimBtn')`, 'escape skip');
    const afterEsc = unpack(await evaluate(page, `localStorage.getItem('harbour.operator.v1')`), Engine);
    assert.equal(Engine.read(afterEsc).at(-1).rows.length, 2);

    await pause();
    await click(page, '[data-act="next"]');
    await waitFor(page, `!!document.querySelector('.board')`, 'day 3');
    await click(page, '[data-preset="balanced"]');
    await pause();
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.getElementById('skipAnimBtn')`, 'day 3 flight');
    await evaluate(page, `document.dispatchEvent(new KeyboardEvent('keydown', {key:' ', code:'Space', bubbles:true}))`);
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden && !document.getElementById('skipAnimBtn')`, 'space skip');

    await page.send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await openSave(pack(yardR1), 'en');
    await click(page, '[data-preset="local"]');
    await pause();
    await click(page, '[data-act="commit"]');
    await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'reduced motion receipt');
    assert.equal(await evaluate(page, `!!document.querySelector('.delivery') || !!document.getElementById('skipAnimBtn')`), false);
    await page.send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});

    const views = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];
    const copy = {
      en: {local: 'Local first', filled: 'All orders filled', time: 'Need +10 min', skip: 'Skip', flying: /Flying 6 Local \+ 0 Longer · \+HK\$192 fares incoming/},
      'zh-HK': {local: '先接短程', filled: '已排滿訂單', time: '差 10 分鐘', skip: '略過', flying: /正在飛 6 短程 \+ 0 長程 · 即將入帳 HK\$192/},
      'zh-CN': {local: '先接短程', filled: '已排满订单', time: '差 10 分钟', skip: '跳过', flying: /正在飞 6 短程 \+ 0 长程 · 即将入账 HK\$192/}
    };
    for (const view of views) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await openSave(pack(yardR1), view.lang);
      let layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' preset board overflow ' + JSON.stringify(layout));
      const labels = await evaluate(page, `({
        strip: document.getElementById('dispatchPresets')?.innerText || '',
        chips: [...document.querySelectorAll('#dispatchPresets .presetChip')].map(n => n.firstChild.textContent),
        h: document.querySelector('[data-preset="local"]')?.getBoundingClientRect().height || 0
      })`);
      assert.equal(labels.chips[0], copy[view.lang].local);
      assert.ok(labels.h >= 44, view.width + ' preset height');
      await click(page, '[data-act="max0"]');
      await pause(80);
      const filled = await boardState();
      assert.equal(filled.localNote, copy[view.lang].filled);
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' filled overflow ' + JSON.stringify(layout));
      await openSave(pack(yardDay2), view.lang);
      await click(page, '[data-preset="local"]');
      await pause();
      const timed = await boardState();
      assert.equal(timed.localNote, copy[view.lang].time);
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' time-limit overflow ' + JSON.stringify(layout));
      await click(page, '[data-act="commit"]');
      await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, view.lang + ' flight');
      if (await evaluate(page, `!!document.querySelector('.delivery')`)) {
        const live = await evaluate(page, `({
          banner: document.getElementById('flightStatusBanner')?.textContent || '',
          skip: document.getElementById('skipAnimBtn')?.textContent || ''
        })`);
        assert.match(live.banner, copy[view.lang].flying);
        assert.equal(live.skip, copy[view.lang].skip);
        layout = await overflow(page);
        assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' flight overflow ' + JSON.stringify(layout));
        await click(page, '#skipAnimBtn');
      }
      await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, view.lang + ' receipt');
      assert.deepEqual(errors, [], view.width + ' ' + view.lang + ' console/page errors: ' + errors.join(' | '));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en&present=1`, `document.documentElement.dataset.present === '1'`, 'present presets');
    await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(pack(yardDay2))})`);
    await reload(page, `!!document.querySelector('.board') && !!document.getElementById('dispatchPresets') && document.documentElement.dataset.present === '1'`, 'projector presets');
    const present = await overflow(page);
    assert.ok(present.scroll <= present.inner + 1, 'projector preset overflow ' + JSON.stringify(present));
    assert.equal(await evaluate(page, `getComputedStyle(document.getElementById('dispatchPresets')).display !== 'none'`), true);
    assert.deepEqual(errors, [], 'wave 11 console/page errors: ' + errors.join(' | '));
  });
});

test('headless Chrome shows Wave 12 base tradeoffs, CSV export and interactive cash chart', {timeout: 300000}, async () => {
  await withBrowser(async ({page, port, errors}) => {
    const Engine = loadEngine();
    const copy = {
      en: {csv: 'Download CSV', yard: 'Shared Yard', hub: 'Market Hub', rent: 'Daily rent', inspect: 'Inspect Day 3', readout: /Day 3/, promptDay: /Day 5/},
      'zh-HK': {csv: '下載 CSV', yard: '共用場地', hub: '市集中心', rent: '每日租金', inspect: '查看第 3天', readout: /第 3天/, promptDay: /第 5天/},
      'zh-CN': {csv: '下载 CSV', yard: '共用场地', hub: '市集中心', rent: '每日租金', inspect: '查看第 3天', readout: /第 3天/, promptDay: /第 5天/}
    };
    const views = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 768, height: 1024, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];

    async function boot(lang, extra = '') {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}${extra}`, `!!document.getElementById('baseCompareStrip')`, lang + extra + ' setup');
    }

    async function stripState() {
      return evaluate(page, `(() => {
        const strip = document.getElementById('baseCompareStrip');
        const text = strip ? strip.innerText : '';
        return {
          present: !!strip,
          active: strip?.getAttribute('data-active-base') || '',
          text,
          yardRent: text.includes('HK$60'),
          hubRent: text.includes('HK$100'),
          yardTime: /10 \\/ 16/.test(text),
          hubTime: /6 \\/ 12/.test(text),
          yardCost: /HK\\$16 \\/ 26/.test(text),
          hubCost: /HK\\$12 \\/ 24/.test(text),
          yardNoise: /1 \\/ 2/.test(text),
          hubNoise: /2 \\/ 4/.test(text),
          bars: strip ? strip.querySelectorAll('.compareBar').length : 0,
          site0: document.querySelector('[data-act="site0"]')?.getAttribute('aria-pressed'),
          site1: document.querySelector('[data-act="site1"]')?.getAttribute('aria-pressed')
        };
      })()`);
    }

    for (const view of views) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await boot(view.lang);
      let layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' setup overflow ' + JSON.stringify(layout));
      await click(page, '.setupLinks [data-act="jumpForecast"]');
      assert.equal(await evaluate(page, `document.activeElement.matches('#forecastCard h2')`), true);
      const ranges = await evaluate(page, `Array.from(document.querySelectorAll('#forecastCard .chips small'), el => el.textContent)`);
      const [near, far] = view.lang === 'en' ? ['Local', 'Longer'] : ['短程', view.lang === 'zh-HK' ? '長程' : '长程'];
      assert.deepEqual(ranges, ['1–3|1–2', '3–5|1–3', '7–10|2–4'].map(pair => near + ' ' + pair.replace('|', ' · ' + far + ' ')));
      await click(page, '.setupLinks [data-act="jumpCompare"]');
      assert.equal(await evaluate(page, `document.activeElement.matches('#baseCompareStrip h3')`), true);
      const idle = await stripState();
      assert.equal(idle.present, true);
      assert.equal(idle.yardRent && idle.hubRent && idle.yardTime && idle.hubTime && idle.yardCost && idle.hubCost && idle.yardNoise && idle.hubNoise, true, view.lang + ' strip values ' + idle.text);
      assert.ok(idle.bars >= 8, 'expected proportional bars');
      assert.match(idle.text, new RegExp(copy[view.lang].rent));
      await click(page, '#baseCompareStrip [data-act="site0"]');
      await waitFor(page, `document.getElementById('baseCompareStrip')?.getAttribute('data-active-base') === '0'`, view.lang + ' yard strip');
      assert.equal(await evaluate(page, `document.activeElement.matches('.compareHead[data-base="0"]')`), true);
      await click(page, '.jumpReason');
      assert.ok((await evaluate(page, `document.querySelector('.firstBudget').textContent`)).includes('HK$260 − HK$60 = HK$200'));
      assert.equal(await evaluate(page, `document.activeElement.id`), 'prediction');
      assert.match(await evaluate(page, `document.querySelector('.baseDecision').innerText`), /HK\$60/);
      await click(page, '.baseDecision [data-act="jumpCompare"]');
      const yard = await stripState();
      assert.equal(yard.active, '0');
      assert.equal(yard.site0, 'true');
      await click(page, '[data-act="site1"]');
      await waitFor(page, `document.getElementById('baseCompareStrip')?.getAttribute('data-active-base') === '1'`, view.lang + ' hub strip');
      const hub = await stripState();
      assert.ok((await evaluate(page, `document.querySelector('.firstBudget').textContent`)).includes('HK$260 − HK$100 = HK$160'));
      assert.equal(hub.active, '1');
      assert.equal(hub.site1, 'true');
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' switched setup overflow ' + JSON.stringify(layout));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await boot('en');
    await playRound(page, 0);
    const results = await evaluate(page, `(() => {
      const btn = document.getElementById('exportCsvBtn');
      const href = btn?.getAttribute('href') || '';
      const csv = href.startsWith('data:text/csv;charset=utf-8,') ? decodeURIComponent(href.slice(href.indexOf(',') + 1)) : '';
      return {
        csvLabel: btn?.textContent || '',
        download: btn?.getAttribute('download') || '',
        href,
        csv,
        days: [...document.querySelectorAll('.chartTrajectory [data-day]')].map(n => n.getAttribute('data-day')),
        roles: [...document.querySelectorAll('.chartTrajectory [data-day]')].map(n => n.getAttribute('role') + ':' + n.getAttribute('tabindex')),
        readout: document.getElementById('chartReadout')?.innerText || '',
        highlighted: document.querySelector('.logTable tbody tr[data-highlighted="true"]')?.getAttribute('data-day') || '',
        blob: href.includes('blob:'),
        fetchUsed: /fetch\\(/.test(document.documentElement.outerHTML)
      };
    })()`);
    assert.equal(results.csvLabel, 'Download CSV');
    assert.equal(results.download, 'operator-OP1-M-CLASS-r1.csv');
    assert.match(results.href, /^data:text\/csv;charset=utf-8,/);
    assert.equal(results.blob, false);
    assert.equal(results.csv.charCodeAt(0), 0xFEFF);
    const csvLines = results.csv.slice(1).trimEnd().split(/\r?\n/);
    assert.equal(csvLines[0], 'Round,ScenarioCode,Base,Day,LocalOrders,LongerOrders,LocalFlown,LongerFlown,RentHKD,OpsCostHKD,NoisePoints,NoiseFeeHKD,FaresHKD,EndCashHKD,Bottleneck,OptimalEndCashHKD,Stars,PlaystyleBadge');
    assert.equal(csvLines.length, 7);
    const token = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    const saved = unpack(token, Engine);
    const run = Engine.read(saved)[0];
    for (let i = 0; i < 5; i++) {
      const row = run.rows[i];
      const line = csvLines[i + 1];
      assert.match(line, new RegExp('^1,OP1-M-CLASS,Shared Yard,' + (i + 1) + ',' + row.offers[0] + ',' + row.offers[1] + ',' + row.q[0] + ',' + row.q[1] + ',60,' + row.cost + ','));
      assert.match(line, new RegExp(',' + row.revenue + ',' + row.closing + ','));
    }
    assert.match(csvLines[6], /^1,OP1-M-CLASS,Shared Yard,Summary,/);
    assert.match(csvLines[6], new RegExp(',' + run.cash + ','));
    const helperCsv = await evaluate(page, `buildRunCsv(csvSpecFromRun(Engine.read(JSON.parse(atob(localStorage.getItem('harbour.operator.v1').split('.')[1]))).at(-1)))`);
    assert.equal(helperCsv.charCodeAt(0), 0xFEFF);
    assert.equal(helperCsv, results.csv);
    assert.deepEqual(results.days, ['1', '2', '3', '4', '5']);
    assert.deepEqual(results.roles, ['button:0', 'button:0', 'button:0', 'button:0', 'button:0']);
    assert.match(results.readout, /Day 5/);
    assert.equal(results.highlighted, '5');

    await evaluate(page, `document.querySelector('.chartTrajectory [data-day="3"]').dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}))`);
    await waitFor(page, `document.getElementById('chartReadout').innerText.includes('Day 3') && document.querySelector('.logTable tbody tr[data-day="3"]')?.getAttribute('data-highlighted') === 'true'`, 'hover day 3');
    await evaluate(page, `document.querySelector('.chartTrajectory [data-day="2"]').focus()`);
    await waitFor(page, `document.getElementById('chartReadout').innerText.includes('Day 2') && document.querySelector('.logTable tbody tr[data-day="2"]')?.getAttribute('data-highlighted') === 'true'`, 'focus day 2');
    await evaluate(page, `document.querySelector('.chartTrajectory [data-day="4"]').dispatchEvent(new MouseEvent('click', {bubbles:true}))`);
    await waitFor(page, `document.getElementById('chartReadout').innerText.includes('Day 4') && document.querySelector('.logTable tbody tr[data-day="4"]')?.getAttribute('data-highlighted') === 'true'`, 'click day 4');
    const day4 = await evaluate(page, `document.getElementById('chartReadout').innerText`);
    assert.match(day4, /Local \+ .* Longer/);
    assert.match(day4, /HK\$/);
    assert.match(day4, /Bottleneck|Time-limited|Cash-limited|Demand-limited|Full 60-min/);

    for (const view of views) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      if (view.lang !== 'en') {
        await evaluate(page, `document.getElementById('language').value = ${JSON.stringify(view.lang)}; document.getElementById('language').dispatchEvent(new Event('change'))`);
        await waitFor(page, `document.documentElement.lang === ${JSON.stringify(view.lang)} && !!document.getElementById('exportCsvBtn')`, view.lang + ' results lang');
        await evaluate(page, `document.querySelector('.chartTrajectory [data-day="3"]').dispatchEvent(new MouseEvent('click', {bubbles:true}))`);
        await waitFor(page, `document.getElementById('chartReadout').innerText.includes(${JSON.stringify(view.lang === 'en' ? 'Day 3' : '第 3天')})`, view.lang + ' localized day 3');
        const localized = await evaluate(page, `({
          csv: document.getElementById('exportCsvBtn').textContent,
          readout: document.getElementById('chartReadout').innerText,
          aria: document.querySelector('.chartTrajectory [data-day="3"]')?.getAttribute('aria-label') || ''
        })`);
        assert.equal(localized.csv, copy[view.lang].csv);
        assert.equal(localized.aria, copy[view.lang].inspect);
        assert.match(localized.readout, copy[view.lang].readout);
      }
      const layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' results overflow ' + JSON.stringify(layout));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await evaluate(page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=en&present=1`, `document.documentElement.dataset.present === '1' && !!document.getElementById('baseCompareStrip')`, 'projector setup');
    let present = await overflow(page);
    assert.ok(present.scroll <= present.inner + 1, 'projector setup overflow ' + JSON.stringify(present));
    await playRound(page, 1);
    present = await overflow(page);
    assert.ok(present.scroll <= present.inner + 1, 'projector results overflow ' + JSON.stringify(present));
    const presentCsv = await evaluate(page, `document.getElementById('exportCsvBtn')?.getAttribute('download') || ''`);
    assert.equal(presentCsv, 'operator-OP1-M-CLASS-r1.csv');
    assert.deepEqual(errors, [], 'wave 12 console/page errors: ' + errors.join(' | '));
  });
});

test('headless Chrome shows Wave 13 week stepper, starter tip and classmate comparison', {timeout: 300000}, async () => {
  await withBrowser(async ({page, port, errors}) => {
    const Engine = loadEngine();
    const copy = {
      en: {day1: 'Day 1', compact: 'D1', tip: 'Tip: Rent and upfront flight costs come out of cash before fares arrive after landing.', dismiss: 'Dismiss tip', compare: 'Compare with a classmate', yard: 'Shared Yard', hub: 'Market Hub', mismatch: 'Note: your classmate played a different code/round.', bad: 'That token is invalid or corrupted. Ask your classmate to copy a fresh run token.', ahead: /ahead|Tied|behind/},
      'zh-HK': {day1: '第1日', compact: '1日', tip: '提示：租金和預付飛行成本會先從現金扣除，運費要等降落後才入帳。', dismiss: '關閉提示', compare: '與同學比較', yard: '共用場地', hub: '市集中心', mismatch: '注意：同學玩的是不同情境碼或回合。', bad: '這個紀錄碼無效或已損壞。請同學重新複製完成局的紀錄碼。', ahead: /領先|打和|落後/},
      'zh-CN': {day1: '第1天', compact: '1天', tip: '提示：租金和预付飞行成本会先从现金扣除，运费要等降落后才入账。', dismiss: '关闭提示', compare: '与同学比较', yard: '共用场地', hub: '市集中心', mismatch: '注意：同学玩的是不同情境码或回合。', bad: '这个纪录码无效或已损坏。请同学重新复制完成局的纪录码。', ahead: /领先|打和|落后/}
    };
    const views = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];

    async function boot(lang, extra = '') {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}${extra}`, `!!document.getElementById('game')`, lang + extra + ' boot');
    }

    async function openDay1(site = 0) {
      await click(page, '[data-act="site' + site + '"]');
      await click(page, '[data-act="why0"]');
      await pause();
      await click(page, '[data-act="open"]');
      await waitFor(page, `!!document.querySelector('.board') && !!document.getElementById('weekStepper')`, 'day 1 board');
    }

    async function finishDay() {
      await takeOrders(page);
      await pause();
      await click(page, '[data-act="commit"]');
      await waitFor(page, `!!document.querySelector('.delivery') || (!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden)`, 'delivery or receipt');
      if (await evaluate(page, `!!document.querySelector('.delivery')`)) await click(page, '[data-act="skip"]');
      await waitFor(page, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`, 'daily receipt');
      await pause();
      await click(page, '[data-act="next"]');
    }

    async function stepperState() {
      return evaluate(page, `(() => {
        const nav = document.getElementById('weekStepper');
        const steps = [...(nav?.querySelectorAll('li') || [])].map(node => ({
          day: node.getAttribute('data-day'),
          state: node.getAttribute('data-state'),
          tone: node.getAttribute('data-tone') || '',
          current: node.getAttribute('aria-current') || '',
          text: node.innerText.replace(/\\s+/g, ' ').trim(),
          delta: node.querySelector('.weekDelta')?.textContent || '',
          wide: node.querySelector('.weekWide')?.textContent || '',
          compact: node.querySelector('.weekCompact')?.textContent || ''
        }));
        return {
          present: !!nav,
          count: steps.length,
          steps,
          width: nav ? nav.scrollWidth : 0,
          client: nav ? nav.clientWidth : 0,
          page: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          inner: window.innerWidth
        };
      })()`);
    }

    for (const view of views) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await evaluate(page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
      await boot(view.lang);
      await openDay1(0);
      const day1 = await stepperState();
      assert.equal(day1.present, true);
      assert.equal(day1.count, 5);
      assert.equal(day1.steps[0].state, 'current');
      assert.equal(day1.steps[0].current, 'step');
      assert.deepEqual(day1.steps.slice(1).map(step => step.state), ['upcoming', 'upcoming', 'upcoming', 'upcoming']);
      if (view.width >= 521) assert.equal(day1.steps[0].wide, copy[view.lang].day1);
      else assert.equal(day1.steps[0].compact, copy[view.lang].compact);
      assert.ok(day1.width <= day1.client + 1, view.width + ' ' + view.lang + ' stepper overflow ' + JSON.stringify(day1));
      assert.ok(day1.page <= day1.inner + 1, view.width + ' ' + view.lang + ' day 1 overflow ' + JSON.stringify(day1));
      const tip = await evaluate(page, `(() => {
        const node = document.getElementById('starterTip');
        const dismiss = document.getElementById('dismissStarterTip');
        return {
          present: !!node,
          text: node?.innerText || '',
          aria: dismiss?.getAttribute('aria-label') || '',
          hidden: !node || node.hidden || getComputedStyle(node).display === 'none'
        };
      })()`);
      assert.equal(tip.present, true);
      assert.equal(tip.hidden, false);
      assert.match(tip.text, new RegExp(copy[view.lang].tip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.equal(tip.aria, copy[view.lang].dismiss);

      await finishDay();
      await waitFor(page, `!!document.querySelector('.board') && document.querySelector('#weekStepper li[data-day="2"]')?.getAttribute('data-state') === 'current'`, view.lang + ' day 2 board');
      const token = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
      const saved = unpack(token, Engine);
      const run = Engine.read(saved)[0];
      const delta = run.rows[0].profit;
      const deltaText = (delta > 0 ? '+' : delta < 0 ? '−' : '') + 'HK$' + Math.abs(delta);
      const day2 = await stepperState();
      assert.equal(day2.steps[0].state, 'done');
      assert.equal(day2.steps[0].delta, deltaText);
      assert.equal(day2.steps[0].tone, delta < 0 ? 'down' : 'up');
      assert.equal(day2.steps[1].state, 'current');
      assert.equal(day2.steps[1].current, 'step');
      assert.equal(await evaluate(page, `!document.getElementById('starterTip')`), true);
      assert.equal(await evaluate(page, `localStorage.getItem('harbour.operator.seenTip.v1')`), '1');
      assert.ok(day2.width <= day2.client + 1, view.width + ' ' + view.lang + ' day 2 stepper overflow ' + JSON.stringify(day2));
      const layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' day 2 overflow ' + JSON.stringify(layout));
      assert.deepEqual(errors, [], view.lang + ' wave 13 board errors: ' + errors.join(' | '));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await evaluate(page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await boot('en');
    await openDay1(0);
    await click(page, '#dismissStarterTip');
    await waitFor(page, `!document.getElementById('starterTip') && localStorage.getItem('harbour.operator.seenTip.v1') === '1'`, 'tip dismissed');
    await reload(page, `!!document.querySelector('.board') && !!document.getElementById('weekStepper')`, 'reload after tip dismiss');
    assert.equal(await evaluate(page, `!document.getElementById('starterTip')`), true);
    assert.equal(await evaluate(page, `localStorage.getItem('harbour.operator.seenTip.v1')`), '1');

    await evaluate(page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await boot('en', '&present=1');
    await waitFor(page, `document.documentElement.dataset.present === '1' && !!document.getElementById('baseCompareStrip')`, 'projector setup');
    await openDay1(0);
    const presentTip = await evaluate(page, `({
      present: document.documentElement.dataset.present,
      tip: !!document.getElementById('starterTip'),
      stepper: !!document.getElementById('weekStepper'),
      current: document.querySelector('#weekStepper li[data-day="1"]')?.getAttribute('data-state') || ''
    })`);
    assert.equal(presentTip.present, '1');
    assert.equal(presentTip.tip, false);
    assert.equal(presentTip.stepper, true);
    assert.equal(presentTip.current, 'current');
    const presentLayout = await overflow(page);
    assert.ok(presentLayout.scroll <= presentLayout.inner + 1, 'projector day 1 overflow ' + JSON.stringify(presentLayout));

    await evaluate(page, `(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await boot('en');
    await playRound(page, 0);
    const yardSave = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    const yardRun = Engine.read(unpack(yardSave, Engine))[0];
    await evaluate(page, `document.getElementById('peerCompare').open = true`);
    await click(page, '#copyRunTokenBtn');
    await waitFor(page, `document.getElementById('peerCopyStatus')?.textContent.includes('Run token copied') || document.getElementById('copyRunTokenBtn')?.textContent.includes('Copied')`, 'copied run token');
    const yardToken = await evaluate(page, `navigator.clipboard.readText()`);
    assert.match(yardToken, /^OPRUN1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/);
    const replayed = await evaluate(page, `(() => {
      const parsed = readPeerToken(${JSON.stringify(yardToken)});
      return {code: parsed.code, cash: parsed.run.cash, site: parsed.run.site, served: parsed.run.totals.served, days: parsed.run.days, stage: parsed.run.stage};
    })()`);
    assert.equal(replayed.code, 'OP1-M-CLASS');
    assert.equal(replayed.cash, yardRun.cash);
    assert.equal(replayed.site, 0);
    assert.equal(replayed.served, yardRun.totals.served);
    assert.equal(replayed.stage, 'end');

    await click(page, '[data-act="again"]');
    await waitFor(page, `document.getElementById('modal').open && !!document.querySelector('[data-act="replace"]')`, 'replace for hub run');
    await click(page, '[data-act="replace"]');
    await waitFor(page, `!!document.querySelector('.site')`, 'hub setup');
    await playRound(page, 1);
    const hubSave = await evaluate(page, `localStorage.getItem('harbour.operator.v1')`);
    const hubRun = Engine.read(unpack(hubSave, Engine))[0];
    await evaluate(page, `document.getElementById('peerCompare').open = true`);
    await evaluate(page, `document.getElementById('peerTokenInput').value = ${JSON.stringify(yardToken)}`);
    await click(page, '#peerCompareBtn');
    await waitFor(page, `!!document.getElementById('peerCompareResult')`, 'peer compare result');
    const compared = await evaluate(page, `(() => {
      const box = document.getElementById('peerCompareResult');
      const text = box?.innerText || '';
      const delta = document.querySelector('.peerDelta');
      return {
        open: document.getElementById('peerCompare')?.open || false,
        text,
        lead: delta?.getAttribute('data-lead') || '',
        you: Number(delta?.getAttribute('data-you')),
        peer: Number(delta?.getAttribute('data-peer')),
        mismatch: !!document.getElementById('peerMismatch'),
        summary: document.querySelector('#peerCompare summary')?.textContent || ''
      };
    })()`);
    assert.equal(compared.open, true);
    assert.equal(compared.summary, 'Compare with a classmate');
    assert.match(compared.text, /Shared Yard/);
    assert.match(compared.text, /Market Hub/);
    assert.match(compared.text, new RegExp('HK\\$' + hubRun.cash));
    assert.match(compared.text, new RegExp('HK\\$' + yardRun.cash));
    assert.equal(compared.you, hubRun.cash);
    assert.equal(compared.peer, yardRun.cash);
    const cashDiff = hubRun.cash - yardRun.cash;
    if (cashDiff > 0) {
      assert.equal(compared.lead, 'ahead');
      assert.match(compared.text, new RegExp('\\+HK\\$' + cashDiff + ' ahead'));
    } else if (cashDiff < 0) {
      assert.equal(compared.lead, 'behind');
      assert.match(compared.text, new RegExp('−HK\\$' + Math.abs(cashDiff) + ' behind'));
    } else {
      assert.equal(compared.lead, 'tied');
      assert.match(compared.text, /Tied/);
    }
    assert.match(compared.text, new RegExp(String(hubRun.totals.served)));
    assert.match(compared.text, new RegExp(String(yardRun.totals.served)));
    assert.equal(compared.mismatch, false);
    const compareLayout = await overflow(page);
    assert.ok(compareLayout.scroll <= compareLayout.inner + 1, 'peer compare overflow ' + JSON.stringify(compareLayout));

    await evaluate(page, `document.getElementById('peerTokenInput').value = ${JSON.stringify(yardSave)}`);
    await click(page, '#peerCompareBtn');
    await waitFor(page, `document.querySelector('.peerDelta')?.getAttribute('data-peer') === ${JSON.stringify(String(yardRun.cash))}`, 'SAVE1 classmate compare');
    const saveCompare = await evaluate(page, `document.getElementById('peerCompareResult')?.innerText || ''`);
    assert.match(saveCompare, /Shared Yard/);

    let other = Engine.start('OP1-Q-A1B2C3D4');
    other = Engine.act(other, 'site', 0);
    other = Engine.act(other, 'why', 0);
    other = Engine.act(other, 'open');
    for (let step = 0; step < 12; step++) {
      const current = Engine.read(other).at(-1);
      if (current.stage === 'end') break;
      if (current.stage === 'plan') {
        other = Engine.act(other, 'set', [0, 0]);
        other = Engine.act(other, 'commit');
      } else if (current.stage === 'slip') other = Engine.act(other, 'next');
      else break;
    }
    const otherRun = Engine.read(other).at(-1);
    assert.equal(otherRun.stage, 'end');
    const otherToken = await evaluate(page, `packRun(Engine.read(${JSON.stringify(other)})[0], 'OP1-Q-A1B2C3D4')`);
    await evaluate(page, `document.getElementById('peerTokenInput').value = ${JSON.stringify(otherToken)}`);
    await click(page, '#peerCompareBtn');
    await waitFor(page, `!!document.getElementById('peerMismatch') && !!document.getElementById('peerCompareResult')`, 'mismatch notice');
    const mismatch = await evaluate(page, `({
      note: document.getElementById('peerMismatch')?.textContent || '',
      text: document.getElementById('peerCompareResult')?.innerText || ''
    })`);
    assert.equal(mismatch.note, copy.en.mismatch);
    assert.match(mismatch.text, /HK\$/);

    const broken = yardToken.slice(0, -1) + (yardToken.endsWith('0') ? '1' : '0');
    await evaluate(page, `document.getElementById('peerTokenInput').value = ${JSON.stringify(broken)}`);
    await click(page, '#peerCompareBtn');
    await waitFor(page, `!!document.getElementById('peerCompareError')`, 'corrupt token error');
    const corrupt = await evaluate(page, `document.getElementById('peerCompareError')?.textContent || ''`);
    assert.equal(corrupt, copy.en.bad);
    await click(page, '#peerClearBtn');
    await waitFor(page, `!document.getElementById('peerCompareResult') && !document.getElementById('peerCompareError') && document.getElementById('peerTokenInput').value === ''`, 'peer cleared');

    for (const lang of ['zh-HK', 'zh-CN']) {
      await evaluate(page, `document.getElementById('language').value = ${JSON.stringify(lang)}; document.getElementById('language').dispatchEvent(new Event('change'))`);
      await waitFor(page, `document.documentElement.lang === ${JSON.stringify(lang)} && !!document.getElementById('peerCompare')`, lang + ' results');
      const localized = await evaluate(page, `({
        summary: document.querySelector('#peerCompare summary')?.textContent || '',
        copy: document.getElementById('copyRunTokenBtn')?.textContent || '',
        compare: document.getElementById('peerCompareBtn')?.textContent || '',
        clear: document.getElementById('peerClearBtn')?.textContent || ''
      })`);
      assert.equal(localized.summary, copy[lang].compare);
      assert.ok(localized.copy.length > 0);
      assert.ok(localized.compare.length > 0);
      assert.ok(localized.clear.length > 0);
      await evaluate(page, `document.getElementById('peerCompare').open = true; document.getElementById('peerTokenInput').value = ${JSON.stringify(broken)}`);
      await click(page, '#peerCompareBtn');
      await waitFor(page, `document.getElementById('peerCompareError')?.textContent === ${JSON.stringify(copy[lang].bad)}`, lang + ' localized token error');
      const layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, lang + ' peer results overflow ' + JSON.stringify(layout));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 360, height: 780, deviceScaleFactor: 1, mobile: true});
    const phone = await overflow(page);
    assert.ok(phone.scroll <= phone.inner + 1, '360 peer overflow ' + JSON.stringify(phone));
    assert.deepEqual(errors, [], 'wave 13 console/page errors: ' + errors.join(' | '));
  });
});

test('headless Chrome shows Wave 14 timeline ticks, Round 2 policy badge and teacher scenario roller', {timeout: 300000}, async () => {
  const Engine = loadEngine();
  const words = loadWords();
  const round1 = finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]});
  const yardR1 = pack(planSave(Engine, {site: 0}));
  const yardR2 = pack(planSave(Engine, {site: 0, replayFrom: round1}));
  const receiptR1 = (() => {
    let state = Engine.start('OP1-M-CLASS');
    state = Engine.act(state, 'site', 0);
    state = Engine.act(state, 'why', 0);
    state = Engine.act(state, 'open');
    state = Engine.act(state, 'set', [2, 1]);
    return Engine.act(state, 'commit');
  })();
  const receiptR2 = (() => {
    let state = Engine.act(round1, 'replay');
    state = Engine.act(state, 'site', 0);
    state = Engine.act(state, 'why', 0);
    state = Engine.act(state, 'open');
    state = Engine.act(state, 'set', [2, 1]);
    return Engine.act(state, 'commit');
  })();
  const ticks = {
    en: ['0m', '15m', '30m', '45m', '60m'],
    'zh-HK': ['0分', '15分', '30分', '45分', '60分'],
    'zh-CN': ['0分', '15分', '30分', '45分', '60分']
  };
  const banners = {
    en: words.r2PolicyBanner[0],
    'zh-HK': words.r2PolicyBanner[1],
    'zh-CN': words.r2PolicyBanner[2]
  };

  await withBrowser(async ({page, port, errors}) => {
    async function openSave(token, lang, ready, extra = '') {
      await navigate(page, `http://127.0.0.1:${port}/dist/simulations/operator/index.html?lang=${lang}${extra}`, `!!document.getElementById('game')`, lang + extra + ' boot');
      await evaluate(page, `localStorage.setItem('harbour.operator.v1', ${JSON.stringify(token)})`);
      await reload(page, ready, lang + extra + ' restore');
    }
    async function tickState() {
      return evaluate(page, `(() => {
        const ticks = [...document.querySelectorAll('#timelineTicks span')].map(n => n.textContent.trim());
        const box = document.getElementById('timelineTicks');
        const rect = box ? box.getBoundingClientRect() : {width: 0, height: 0};
        const track = document.querySelector('.timeline .track');
        const after = !!(box && track && (box.compareDocumentPosition(track) & Node.DOCUMENT_POSITION_PRECEDING));
        return {
          ticks,
          width: rect.width,
          height: rect.height,
          after,
          visible: ticks.every(label => label.length > 0) && rect.height >= 10 && rect.width >= 80
        };
      })()`);
    }
    async function bannerState() {
      return evaluate(page, `(() => {
        const node = document.getElementById('r2PolicyBanner');
        return {
          present: !!node,
          hidden: !node || node.hidden || getComputedStyle(node).display === 'none',
          text: node ? node.textContent.trim() : ''
        };
      })()`);
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(yardR1, 'en', `!!document.querySelector('.board') && !!document.getElementById('timelineTicks')`);
    let tick = await tickState();
    assert.deepEqual(tick.ticks, ticks.en);
    assert.equal(tick.after, true);
    assert.equal(tick.visible, true);
    let banner = await bannerState();
    assert.equal(banner.present, true);
    assert.equal(banner.hidden, true);

    await click(page, '[data-act="plus0"]');
    await pause(80);
    await click(page, '[data-act="plus0"]');
    await pause(80);
    tick = await tickState();
    assert.deepEqual(tick.ticks, ticks.en);

    await openSave(pack(receiptR1), 'en', `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`);
    banner = await bannerState();
    assert.equal(banner.hidden, true);

    await openSave(yardR2, 'en', `!!document.querySelector('.board') && !!document.getElementById('r2PolicyBanner')`);
    banner = await bannerState();
    assert.equal(banner.hidden, false);
    assert.equal(banner.text, banners.en);
    tick = await tickState();
    assert.deepEqual(tick.ticks, ticks.en);

    await openSave(pack(receiptR2), 'en', `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden && !!document.getElementById('r2PolicyBanner')`);
    banner = await bannerState();
    assert.equal(banner.hidden, false);
    assert.equal(banner.text, banners.en);

    await openSave(yardR1, 'en', `!!document.querySelector('.board')`);
    await click(page, '#settings');
    await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('rollCodeGroup') && !!document.getElementById('rollCodeBtn') && !!document.getElementById('rollDemandSelect')`, 'roller present');
    const rollerCopy = await evaluate(page, `({
      title: document.querySelector('#rollCodeGroup .rollTitle')?.textContent || '',
      button: document.getElementById('rollCodeBtn')?.textContent || '',
      demand: document.getElementById('rollDemandSelect')?.value || '',
      height: document.getElementById('rollCodeBtn')?.getBoundingClientRect().height || 0
    })`);
    assert.equal(rollerCopy.title, words.rollScenario[0]);
    assert.equal(rollerCopy.button, words.rollCode[0]);
    assert.equal(rollerCopy.demand, 'M');
    assert.ok(rollerCopy.height >= 44);

    for (const demand of ['Q', 'M', 'B']) {
      await evaluate(page, `document.getElementById('rollDemandSelect').value = ${JSON.stringify(demand)}; document.getElementById('rollDemandSelect').dispatchEvent(new Event('change'))`);
      await click(page, '#rollCodeBtn');
      await waitFor(page, `/^OP1-${demand}-[0-9A-F]{8}$/.test(document.getElementById('scenario')?.value || '')`, demand + ' rolled code');
      const rolled = await evaluate(page, `({
        code: document.getElementById('scenario').value,
        link: document.getElementById('classLink').value,
        keyOpen: document.getElementById('instructorKey').open,
        keyText: document.getElementById('instructorKey').innerText
      })`);
      assert.match(rolled.code, new RegExp('^OP1-' + demand + '-[0-9A-F]{8}$'));
      assert.match(rolled.link, new RegExp('[?&]code=' + rolled.code));
      assert.equal(rolled.keyOpen, false);
      await evaluate(page, `document.querySelector('#instructorKey summary').click()`);
      await waitFor(page, `document.getElementById('instructorKey').open && document.getElementById('instructorKey').innerText.includes(${JSON.stringify(rolled.code)})`, demand + ' instructor key');
      const keyText = await evaluate(page, `document.getElementById('instructorKey').innerText`);
      assert.match(keyText, new RegExp(rolled.code));
      const deck = Engine.cards(rolled.code);
      assert.equal(deck.length, 5);
      await evaluate(page, `document.querySelector('#instructorKey summary').click()`);
      await waitFor(page, `!document.getElementById('instructorKey').open`, demand + ' instructor key collapsed');
    }

    const applied = await evaluate(page, `document.getElementById('scenario').value`);
    await click(page, '[data-act="join"]');
    await waitFor(page, `document.getElementById('modal').open && !!document.querySelector('[data-act="replace"]')`, 'replace rolled code');
    await click(page, '[data-act="replace"]');
    await waitFor(page, `document.getElementById('settings').textContent.includes(${JSON.stringify(applied)}) && !!document.querySelector('.cashflow')`, 'applied rolled code');
    assert.equal(await evaluate(page, `document.getElementById('settings').textContent.includes(${JSON.stringify(applied)})`), true);

    const views = [
      {width: 1280, height: 800, mobile: false, lang: 'en'},
      {width: 768, height: 1024, mobile: false, lang: 'en'},
      {width: 390, height: 844, mobile: true, lang: 'zh-HK'},
      {width: 360, height: 780, mobile: true, lang: 'zh-CN'}
    ];
    for (const view of views) {
      errors.length = 0;
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile
      });
      await openSave(yardR1, view.lang, `!!document.querySelector('.board') && !!document.getElementById('timelineTicks')`);
      tick = await tickState();
      assert.deepEqual(tick.ticks, ticks[view.lang], view.lang + ' ticks');
      assert.equal(tick.visible, true, view.width + ' ticks visible');
      if (view.width <= 390) {
        const phoneType = await evaluate(page, `(() => {
          const px = node => node ? parseFloat(getComputedStyle(node).fontSize) : 0;
          return {
            tick: px(document.querySelector('#timelineTicks span')),
            delta: px(document.querySelector('#weekStepper .weekDelta')),
            kicker: px(document.querySelector('.night .kicker, .hero .kicker, .kicker'))
          };
        })()`);
        assert.ok(phoneType.tick >= 11.5, view.width + ' tick size ' + phoneType.tick);
        if (phoneType.delta) assert.ok(phoneType.delta >= 11.5, view.width + ' week delta size ' + phoneType.delta);
        assert.ok(phoneType.kicker >= 11.5, view.width + ' kicker size ' + phoneType.kicker);
      }
      banner = await bannerState();
      assert.equal(banner.hidden, true, view.lang + ' round 1 banner hidden');
      let layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' round 1 board overflow ' + JSON.stringify(layout));

      await openSave(yardR2, view.lang, `!!document.querySelector('.board') && !!document.getElementById('r2PolicyBanner')`);
      banner = await bannerState();
      assert.equal(banner.hidden, false, view.lang + ' round 2 banner visible');
      assert.equal(banner.text, banners[view.lang]);
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' round 2 board overflow ' + JSON.stringify(layout));

      await openSave(pack(receiptR2), view.lang, `!!document.querySelector('.ticket') && !document.querySelector('.ticket').hidden`);
      banner = await bannerState();
      assert.equal(banner.hidden, false);
      assert.equal(banner.text, banners[view.lang]);
      layout = await overflow(page);
      assert.ok(layout.scroll <= layout.inner + 1, view.width + ' ' + view.lang + ' round 2 receipt overflow ' + JSON.stringify(layout));

      await click(page, '#settings');
      await waitFor(page, `document.getElementById('modal').open && !!document.getElementById('rollCodeGroup')`, view.lang + ' settings roller');
      const localized = await evaluate(page, `({
        title: document.querySelector('#rollCodeGroup .rollTitle')?.textContent || '',
        button: document.getElementById('rollCodeBtn')?.textContent || '',
        clipped: (() => {
          const group = document.getElementById('rollCodeGroup');
          const btn = document.getElementById('rollCodeBtn');
          return !group || !btn || group.scrollWidth > group.clientWidth + 1 || btn.scrollWidth > btn.clientWidth + 1;
        })()
      })`);
      assert.equal(localized.title, words.rollScenario[view.lang === 'en' ? 0 : view.lang === 'zh-HK' ? 1 : 2]);
      assert.equal(localized.button, words.rollCode[view.lang === 'en' ? 0 : view.lang === 'zh-HK' ? 1 : 2]);
      assert.equal(localized.clipped, false, view.width + ' ' + view.lang + ' roller clipped');
      const modalLayout = await evaluate(page, `({
        inner: document.getElementById('modal').clientWidth,
        scroll: document.getElementById('modal').scrollWidth
      })`);
      assert.ok(modalLayout.scroll <= modalLayout.inner + 1, view.width + ' ' + view.lang + ' settings overflow ' + JSON.stringify(modalLayout));
      await click(page, '[data-act="close"]');
      await waitFor(page, `!document.getElementById('modal').open`, view.lang + ' settings closed');
      assert.deepEqual(errors, [], view.width + ' ' + view.lang + ' console/page errors: ' + errors.join(' | '));
    }

    await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    await openSave(yardR2, 'en', `!!document.querySelector('.board') && document.documentElement.dataset.present === '1'`, '&present=1');
    banner = await bannerState();
    assert.equal(banner.hidden, false);
    assert.equal(banner.text, banners.en);
    tick = await tickState();
    assert.deepEqual(tick.ticks, ticks.en);
    let present = await overflow(page);
    assert.ok(present.scroll <= present.inner + 1, 'projector round 2 overflow ' + JSON.stringify(present));

    await openSave(pack(finishRun(Engine, {site: 0, jobs: [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]})), 'en', `!!document.querySelector('.results')`);
    const results = await evaluate(page, `({
      cash: !!document.getElementById('heroCash'),
      profit: document.querySelector('.heroCard .metrics4')?.innerText || '',
      stars: document.querySelector('.efficiency .stars')?.innerText || '',
      badge: document.querySelector('.playstylePill')?.innerText || '',
      replayPrimary: document.querySelector('[data-act="replay"]')?.classList.contains('primary') || false,
      againSecondary: !document.querySelector('[data-act="again"]')?.classList.contains('primary')
    })`);
    await page.send('Emulation.setDeviceMetricsOverride', {width: 360, height: 780, deviceScaleFactor: 1, mobile: true});
    const phoneResults = await evaluate(page, `(() => {
      const delta = document.querySelector('#weekStepper .weekDelta');
      const kicker = document.querySelector('.heroCard .kicker, .kicker');
      return {
        delta: delta ? parseFloat(getComputedStyle(delta).fontSize) : 0,
        kicker: kicker ? parseFloat(getComputedStyle(kicker).fontSize) : 0,
        overlap: [...document.querySelectorAll('#weekStepper li')].some(item => item.scrollWidth > item.clientWidth + 1)
      };
    })()`);
    assert.ok(phoneResults.delta >= 11.5, '360 results week delta size ' + phoneResults.delta);
    assert.ok(phoneResults.kicker >= 11.5, '360 results kicker size ' + phoneResults.kicker);
    assert.equal(phoneResults.overlap, false, '360 week stepper overflow');
    assert.equal(results.cash, true);
    assert.match(results.profit, /HK\$/);
    assert.ok(results.stars.length > 0);
    assert.ok(results.badge.length > 0);
    assert.equal(results.replayPrimary, true);
    assert.equal(results.againSecondary, true);
    present = await overflow(page);
    assert.ok(present.scroll <= present.inner + 1, 'results overflow ' + JSON.stringify(present));
    assert.deepEqual(errors, [], 'wave 14 console/page errors: ' + errors.join(' | '));
  });
});




