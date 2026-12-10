const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {quote, rates} = require('../dist/simulations/the-peak-show/economics.js');
const show = require('../dist/simulations/the-peak-show/show.js');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('the standard fleet and programme match the harbour show amounts', () => {
  assert.deepEqual(quote(5, 80), {
    formations: 5, drones: 80, fee: 12000, cost: 7000, net: 5000,
    feeFormations: 8000, feeDrones: 4000, site: 100, launch: 2400, rehearsal: 500, placement: 4000
  });
  assert.equal(quote(5, 80).net, quote(5, 80).fee - quote(5, 80).cost);
  assert.equal(rates.feeFormation * 5 + rates.feeDrone * 80, 12000);
  assert.equal(rates.site + rates.launch * 80 + rates.rehearsal * 5 + rates.placement * 80 * 5, 7000);
});

test('fee and cost both rise with formations and drones, and the largest show is not the best net', () => {
  const cells = [
    [3, 40, 6800, 2800, 4000],
    [3, 80, 8800, 5200, 3600],
    [3, 120, 10800, 7600, 3200],
    [5, 40, 10000, 3800, 6200],
    [5, 80, 12000, 7000, 5000],
    [5, 120, 14000, 10200, 3800],
    [7, 40, 13200, 4800, 8400],
    [7, 80, 15200, 8800, 6400],
    [7, 120, 17200, 12800, 4400]
  ];
  for (const [formations, drones, fee, cost, net] of cells) {
    assert.deepEqual([quote(formations, drones).fee, quote(formations, drones).cost, quote(formations, drones).net], [fee, cost, net]);
  }
  for (const formations of [3, 5, 7]) {
    const small = quote(formations, 40), mid = quote(formations, 80), full = quote(formations, 120);
    assert.ok(small.fee < mid.fee && mid.fee < full.fee);
    assert.ok(small.cost < mid.cost && mid.cost < full.cost);
    assert.ok(small.net > mid.net && mid.net > full.net);
  }
  for (const drones of [40, 80, 120]) {
    const short = quote(3, drones), standard = quote(5, drones), long = quote(7, drones);
    assert.ok(short.fee < standard.fee && standard.fee < long.fee);
    assert.ok(short.cost < standard.cost && standard.cost < long.cost);
  }
  const rows = show.designRows();
  const best = rows.reduce((winner, row) => row.net > winner.net ? row : winner);
  assert.deepEqual([best.programme, best.fleet], ['long', 40]);
  assert.ok(quote(7, 120).net < quote(5, 80).net);
});

test('programmes use the harbour show pictures, and a smaller fleet draws them with fewer lamps', () => {
  assert.deepEqual(show.fleets, [40, 80, 120]);
  assert.deepEqual(show.programmes.short, ['wave', 'junk', 'lantern']);
  assert.deepEqual(show.programmes.standard, ['wave', 'junk', 'snowflake', 'comet', 'tree']);
  assert.deepEqual(show.programmes.long, ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern']);
  assert.equal(show.timeline(show.programmes.standard).end, 31);
  assert.equal(show.timeline(show.programmes.short).end, 21);
  assert.equal(show.timeline(show.programmes.long).end, 41);
  for (const shape of ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern', 'pad']) {
    for (const count of show.fleets) assert.equal(show.points(shape, count).length, count);
  }
  assert.deepEqual(show.allocation('snowflake', 40).filter((_, i) => i % 3 === 2), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(show.allocation('snowflake', 80).filter((_, i) => i % 3 === 2), [2, 2, 2, 2, 2, 2]);
  assert.deepEqual(show.allocation('snowflake', 120).filter((_, i) => i % 3 === 2), [3, 3, 3, 3, 3, 3]);
  assert.deepEqual(show.lampFacts(40), {hub: 7, stemMin: 3, stemMax: 4, branch: 1, rim: 26, tick: 1});
  assert.deepEqual(show.lampFacts(80), {hub: 14, stemMin: 7, stemMax: 7, branch: 2, rim: 52, tick: 2});
  assert.deepEqual(show.lampFacts(120), {hub: 21, stemMin: 10, stemMax: 11, branch: 3, rim: 78, tick: 3});
  const coarse = show.frame(40, show.timeline(show.programmes.long).cues, show.timeline(show.programmes.long).cues.find(([, form], i, cues) => form === 'clock' && cues[i - 1]?.[1] === 'clock')[0]);
  const full = show.frame(120, show.timeline(show.programmes.long).cues, show.timeline(show.programmes.long).cues.find(([, form], i, cues) => form === 'clock' && cues[i - 1]?.[1] === 'clock')[0]);
  assert.equal(coarse.phase, 'clock');
  assert.equal(coarse.lights.length, 40);
  assert.equal(full.lights.length, 120);
  assert.ok(coarse.lights.every((point, i) => point[0] !== full.lights[i][0] || point[1] !== full.lights[i][1]));
});

test('peak lamps use the harbour show lamp and stay over The Peak', () => {
  const studies = require('../dist/teaching-studies.js');
  const snow = show.points('snowflake', 40);
  assert.equal(studies.setPerformanceFrame({
    place: 'peak', tone: 'wave', fog: 0, lights: snow, origin: [-5573.5, 18206], bearing: 170
  }), true);
  for (const [east, south, height] of snow.map((point, index) => studies.lampPosition(point, index))) {
    assert.ok(Math.hypot(east + 5573.5, south - 18206) < 400, [east, south]);
    assert.ok(height > 2);
  }
  assert.equal(studies.setPerformanceFrame({place: 'peak', tone: 'nope', fog: 0, lights: snow, origin: [-5573.5, 18206], bearing: 170}), false);
  const harbour = {tone: 'star', fog: 0, shore: 2, lights: Array.from({length: 80}, () => [0, -.2])};
  assert.equal(studies.setPerformanceFrame(harbour), true);
  const home = studies.lampPosition([0, -.2], 0);
  assert.ok(home[0] < -3700 && home[0] > -4300 && home[1] > 15500 && home[1] < 16500);
  assert.equal(studies.setPerformanceFrame({...harbour, lights: snow}), false);
});

test('the page copy stays in three languages and does not borrow the harbour show weather round', () => {
  for (const lang of ['en', 'zh-HK', 'zh-CN']) {
    assert.equal(Object.keys(show.copy[lang]).join(), Object.keys(show.copy.en).join());
    assert.equal(Object.keys(show.copy[lang].shapes).join(), Object.keys(show.copy.en.shapes).join());
  }
  assert.match(show.copy['zh-HK'].venue, /太平山頂/);
  assert.match(show.copy['zh-CN'].venue, /太平山顶/);
  assert.match(show.copy.en.venue, /The Peak/);
  assert.match(show.copy.en.amount, /not an official price/);
  assert.match(show.copy.en.verdict.toString(), /highest net/);
  const files = ['economics.js', 'show.js', 'exercise.css'].map(name => read('dist/simulations/the-peak-show/' + name)).join('\n');
  assert.doesNotMatch(files, /強平|强平|sandbox|448G|350 billion|windHold|minimumVisibility|forecast/);
  assert.match(read('dist/simulations/harbour-light-show/performance.js'), /const count = 80;/);
  assert.match(read('dist/simulations/harbour-light-show/economics.js'), /fee: 12000, operating: 7000, waiting: 1200, cancellation: 2000/);
  assert.match(read('dist/simulations/harbour-light-show/performance.js'), /run:'Run now', delay:'Delay 15 minutes', cancel:'Cancel'/);
});
