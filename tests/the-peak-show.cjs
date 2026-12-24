const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {quote, rates} = require('../dist/simulations/the-peak-show/economics.js');
const show = require('../dist/simulations/the-peak-show/show.js');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('the standard fleet and programme match the harbour show amounts', () => {
  assert.deepEqual(quote(5, 800), {
    formations: 5, drones: 800, fee: 12000, cost: 7000, net: 5000,
    feeFormations: 8000, feeDrones: 4000, site: 100, launch: 2400, rehearsal: 500, placement: 4000
  });
  assert.equal(quote(5, 800).net, quote(5, 800).fee - quote(5, 800).cost);
  assert.equal(rates.feeFormation * 5 + rates.feeDrone * 800, 12000);
  assert.equal(rates.site + rates.launch * 800 + rates.rehearsal * 5 + rates.placement * 800 * 5, 7000);
  assert.deepEqual([rates.feeDrone, rates.launch, rates.placement], [5, 3, 1]);
});

test('fee and cost both rise with formations and drones, and the largest show is not the best net', () => {
  const cells = [
    [3, 400, 6800, 2800, 4000],
    [3, 800, 8800, 5200, 3600],
    [3, 1200, 10800, 7600, 3200],
    [5, 400, 10000, 3800, 6200],
    [5, 800, 12000, 7000, 5000],
    [5, 1200, 14000, 10200, 3800],
    [7, 400, 13200, 4800, 8400],
    [7, 800, 15200, 8800, 6400],
    [7, 1200, 17200, 12800, 4400]
  ];
  for (const [formations, drones, fee, cost, net] of cells) {
    assert.deepEqual([quote(formations, drones).fee, quote(formations, drones).cost, quote(formations, drones).net], [fee, cost, net]);
  }
  for (const formations of [3, 5, 7]) {
    const small = quote(formations, 400), mid = quote(formations, 800), full = quote(formations, 1200);
    assert.ok(small.fee < mid.fee && mid.fee < full.fee);
    assert.ok(small.cost < mid.cost && mid.cost < full.cost);
    assert.ok(small.net > mid.net && mid.net > full.net);
  }
  for (const drones of [400, 800, 1200]) {
    const short = quote(3, drones), standard = quote(5, drones), long = quote(7, drones);
    assert.ok(short.fee < standard.fee && standard.fee < long.fee);
    assert.ok(short.cost < standard.cost && standard.cost < long.cost);
  }
  const rows = show.designRows();
  const best = rows.reduce((winner, row) => row.net > winner.net ? row : winner);
  assert.deepEqual([best.programme, best.fleet], ['long', 400]);
  assert.ok(quote(7, 1200).net < quote(5, 800).net);
});

test('programmes use the harbour show pictures, and a smaller fleet draws them with fewer lamps', () => {
  assert.deepEqual(show.fleets, [400, 800, 1200]);
  assert.deepEqual(show.programmes.short, ['wave', 'junk', 'lantern']);
  assert.deepEqual(show.programmes.standard, ['wave', 'junk', 'snowflake', 'comet', 'tree']);
  assert.deepEqual(show.programmes.long, ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern']);
  assert.equal(show.timeline(show.programmes.standard).end, 31);
  assert.equal(show.timeline(show.programmes.short).end, 21);
  assert.equal(show.timeline(show.programmes.long).end, 78);
  for (const shape of ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern', 'pad']) {
    const small = show.points(shape, 400).length;
    const mid = show.points(shape, 800).length;
    const full = show.points(shape, 1200).length;
    assert.ok(small >= 40 && small < 400, shape + ' base ' + small);
    assert.ok(small <= mid && mid <= full && full < 560, shape + ' ' + [small, mid, full]);
  }
  assert.deepEqual(show.lampFacts(400), {hub: 19, stemMin: 10, stemMax: 10, extra: 60, rim: 42, clockExtra: 31});
  assert.deepEqual(show.lampFacts(800), {hub: 19, stemMin: 10, stemMax: 10, extra: 74, rim: 42, clockExtra: 49});
  assert.deepEqual(show.lampFacts(1200), {hub: 19, stemMin: 10, stemMax: 10, extra: 110, rim: 42, clockExtra: 93});
  assert.ok(show.lampFacts(400).extra < show.lampFacts(800).extra);
  assert.ok(show.lampFacts(800).extra < show.lampFacts(1200).extra);
  function closest(points) {
    let gap = Infinity;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        gap = Math.min(gap, Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]));
      }
    }
    return gap;
  }
  for (const shape of ['snowflake', 'clock', 'junk']) {
    for (const count of show.fleets) {
      const drawn = show.points(shape, count);
      assert.ok(closest(drawn) >= 0.022, shape + ' ' + count);
      assert.ok(drawn.every(point => Math.abs(point[0]) <= 1.2 && Math.abs(point[1]) <= 1.2));
    }
    const small = new Set(show.points(shape, 400).map(point => point.join()));
    const large = show.points(shape, 1200);
    let shared = 0;
    for (const point of large) if (small.has(point.join())) shared++;
    assert.equal(shared, small.size, shape + ' shared ' + shared + ' of ' + small.size);
    assert.ok(large.some(point => !small.has(point.join())));
  }
  // The shorter programme retains the original staged lamp additions.
  const {cues} = show.timeline(show.programmes.standard);
  for (const start of [8, 13]) {
    const size = (count, dt) => show.frame(count, cues, start + dt).lights.length;
    assert.equal(size(400, .3), size(400, 1.7));
    assert.equal(size(400, .3), size(1200, .3));
    assert.ok(size(1200, 1.7) > size(800, 1.7));
    assert.ok(size(800, 1.7) > size(400, 1.7));
  }
});

test('Long has seven extended scenes, the full fleet and continuous paths through every cut', () => {
  const {cues, end} = show.timeline(show.programmes.long);
  assert.deepEqual(cues.map(cue => cue[0]), [0,4,10,13,20,23,30,33,39,42,49,52,59,62,73,78]);
  for (const count of show.fleets) {
    for (const [time] of cues.slice(1, -1)) {
      const a = show.frame(count, cues, time - .001);
      const b = show.frame(count, cues, time + .001);
      assert.equal(a.lights.length, count);
      assert.equal(b.lights.length, count);
      assert.equal(a.depths.length, count);
      for (let i = 0; i < count; i++) {
        const [x,y] = a.lights[i], [u,v] = b.lights[i];
        assert.ok(Math.hypot(x-u,y-v) < .005, [count, time, i]);
        assert.ok(Math.abs(a.depths[i] - b.depths[i]) < .1);
      }
    }
    const finale = show.frame(count, cues, 71);
    assert.equal(finale.phase, 'lantern');
    assert.equal(finale.lights.length, count);
    assert.ok(new Set(finale.colours).size > 10);
    show.frame(count, cues, end);
    assert.deepEqual(show.frame(count, cues, 71), finale);
  }
});

test('the long show has a moving 3D foreground and no jumps within its animated holds', () => {
  const {cues} = show.timeline(show.programmes.long);
  for (const [index, form] of show.programmes.long.entries()) {
    const start = cues[2 * index + 1][0], end = cues[2 * index + 2][0];
    let before = show.frame(1200, cues, start);
    for (let j = 1; j <= (end - start) * 10; j++) {
      const next = show.frame(1200, cues, start + j / 10);
      assert.ok(Math.max(...next.depths) - Math.min(...next.depths) >= 24);
      assert.ok(next.lights.every(([x,y], i) => {
        const [u,v] = before.lights[i];
        return Math.hypot(x-u, y-v) < .25;
      }), [form, j]);
      before = next;
    }
  }
});

test('Long keeps colour changes gradual during crossings and lantern sparks at 30 fps', () => {
  const {cues} = show.timeline(show.programmes.long);
  for (const count of show.fleets) {
    for (let k = 2; k < cues.length - 1; k++) {
      const [start, from] = cues[k], [end, to] = cues[k + 1];
      if (to === 'pad' || (from === to && from !== 'lantern')) continue;
      // A 12-bit lamp has 16 levels per channel. Allow faster changes for sparks.
      const limit = from === to ? 3 : 1;
      let previous = show.frame(count, cues, start).colours;
      for (let frame = 1; frame <= (end - start) * 30; frame++) {
        const time = start + frame / 30;
        const next = show.frame(count, cues, time).colours;
        assert.equal(next.length, count);
        for (let i = 0; i < count; i++) {
          if (next[i] === previous[i]) continue;
          for (let c = 1; c < 7; c += 2) {
            const step = Math.abs(parseInt(next[i][c], 16) - parseInt(previous[i][c], 16));
            if (!(step <= limit)) assert.fail(`${count} drones at ${time}s, lamp ${i}: ${previous[i]} to ${next[i]}`);
          }
        }
        previous = next;
      }
    }
  }
});

test('Lantern spark resets preserve depth for every fleet', () => {
  const {cues} = show.timeline(show.programmes.long);
  const start = cues.find(([, name]) => name === 'lantern')[0];
  const end = cues.at(-2)[0];
  // Invert smoothstep to sample just before and after each spark reset.
  for (const phase of [0.34, 0.41, 0.68]) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {
      const x = (lo + hi) / 2;
      if (x * x * (3 - 2 * x) < phase) lo = x;
      else hi = x;
    }
    const time = start + (end - start) * (lo + hi) / 2;
    for (const count of show.fleets) {
      const before = show.frame(count, cues, time - 1e-6).depths;
      const after = show.frame(count, cues, time + 1e-6).depths;
      assert.equal(before.length, count);
      assert.ok(before.every((z, i) => Math.abs(z - after[i]) < 0.001),
        `${count} drones jump in depth at ${time}s`);
    }
  }
});

test('all pictures move and carry travelling colour at every fleet size', () => {
  const {cues} = show.timeline(show.programmes.long);
  for (const count of show.fleets) {
    for (const [index, form] of show.programmes.long.entries()) {
      const start = cues[2 * index + 1][0];
      const first = show.frame(count, cues, start + .1);
      const later = show.frame(count, cues, start + .6);
      assert.equal(first.phase, form);
      assert.equal(first.lights.length, later.lights.length);
      assert.notDeepEqual(first.lights, later.lights, form);
      assert.notDeepEqual(first.colours, later.colours, form);
      assert.ok(new Set(first.colours).size > 4, form);
      assert.ok(first.colours.every(ink => /^#[0-9a-f]{6}$/.test(ink)));
      assert.deepEqual(show.frame(count, cues, start + .1), first);
    }
  }
});

test('the wave bends into the junk and a seek reproduces the same paths', () => {
  const {cues} = show.timeline(show.programmes.standard);
  for (const count of show.fleets) {
    // Sample just inside the transition, where lamp indices follow the same routes.
    const start = show.frame(count, cues, 5.001).lights;
    const middle = show.frame(count, cues, 6.5);
    const end = show.frame(count, cues, 7.999).lights;
    assert.equal(start.length, end.length);
    assert.equal(middle.lights.length, start.length);
    const bowed = middle.lights.filter(([x, y], i) => {
      const [a, b] = start[i], dx = end[i][0] - a, dy = end[i][1] - b;
      const length = Math.hypot(dx, dy);
      return length > .3 && Math.abs((x - a) * dy - (y - b) * dx) > .06 * length;
    });
    assert.ok(bowed.length > 10, count + ' drones');
    show.frame(count, cues, 29);
    assert.deepEqual(show.frame(count, cues, 6.5), middle);
  }
});

test('the map accepts every cue and separates the first and last rows during lift and descent', () => {
  const studies = require('../dist/teaching-studies.js');
  const stage = {place: 'peak', origin: [-900, 22052], bearing: 175, flat: true, tone: 'star', fog: 0};
  for (const count of show.fleets) {
    for (const forms of Object.values(show.programmes)) {
      const {cues, end} = show.timeline(forms);
      for (let t = 0; t <= end; t += .25) {
        const frame = show.frame(count, cues, t);
        assert.ok(studies.setPerformanceFrame({...stage, ...frame}), [count, end, t]);
        assert.ok(frame.lights.length > 0 && frame.lights.length <= count);
        if (forms === show.programmes.long) assert.equal(frame.lights.length, count);
        assert.equal(frame.colours.length, frame.lights.length);
        if (t === 0 || t === end) assert.ok(frame.lifts.every(v => v === 0));
        if (t === 1.5 || t === end - 3) {
          const heights = frame.lights.map((point, i) => studies.lampPosition(point, i)[2]);
          assert.ok(heights[0] > heights.at(-1) + 50);
          assert.ok(frame.lifts.every((v, i) => !i || v <= frame.lifts[i - 1]));
        }
      }
    }
  }
  const base = {...stage, lights: [[0, 0]], colours: ['#ddee00'], lifts: [.5]};
  assert.ok(studies.setPerformanceFrame(base));
  const flat = studies.lampPosition([0, 0], 0);
  assert.ok(studies.setPerformanceFrame({...base, depths: [10]}));
  assert.notDeepEqual(studies.lampPosition([0, 0], 0), flat);
  assert.ok(studies.setPerformanceFrame(base));
  for (const bad of [{lifts: []}, {lifts: [-.1]}, {lifts: [Infinity]}, {lifts: [1.1]}, {depths: [Infinity]}, {depths: []}, {depths: [31]}, {colours: ['invalid']}]) {
    assert.equal(studies.setPerformanceFrame({...base, ...bad}), false);
    assert.equal(studies.performanceFrame, base);
  }
});

test('peak lamps use the harbour show lamp and stay over the water stage', () => {
  const studies = require('../dist/teaching-studies.js');
  const snow = show.points('snowflake', 40);
  assert.equal(studies.setPerformanceFrame({
    place: 'peak', tone: 'wave', fog: 0, lights: snow, origin: [-900, 22052], bearing: 175
  }), true);
  for (const [east, south, height] of snow.map((point, index) => studies.lampPosition(point, index))) {
    assert.ok(Math.hypot(east + 900, south - 22052) < 400, [east, south]);
    assert.ok(height > 2);
  }
  assert.equal(studies.setPerformanceFrame({place: 'peak', tone: 'nope', fog: 0, lights: snow, origin: [-5573.5, 18206], bearing: 170}), false);
  const harbour = {tone: 'star', fog: 0, shore: 2, lights: Array.from({length: 80}, () => [0, -.2])};
  assert.equal(studies.setPerformanceFrame(harbour), true);
  const home = studies.lampPosition([0, -.2], 0);
  assert.ok(home[0] < -3700 && home[0] > -4300 && home[1] > 15500 && home[1] < 16500);
  assert.equal(studies.setPerformanceFrame({...harbour, lights: snow}), false);
  const many = Array.from({length: 1200}, () => [0, -.2]);
  assert.equal(studies.setPerformanceFrame({
    place: 'peak', tone: 'star', fog: 0, lights: many, origin: [-5573.5, 18206], bearing: 170
  }), true);
  assert.equal(studies.setPerformanceFrame({
    place: 'peak', tone: 'star', fog: 0, lights: many.concat([[0, 0]]), origin: [-5573.5, 18206], bearing: 170
  }), false);
  const pad = show.points('pad', 400);
  const origin = {place: 'peak', tone: 'pad', fog: 0, lights: pad, origin: [-900, 22052], bearing: 175};
  assert.equal(studies.setPerformanceFrame({...origin, lift: 1}), true);
  const skyPad = pad.map((point, index) => studies.lampPosition(point, index));
  assert.equal(studies.setPerformanceFrame(origin), true);
  assert.deepEqual(pad.map((point, index) => studies.lampPosition(point, index)), skyPad);
  assert.equal(studies.setPerformanceFrame({...origin, lift: 0}), true);
  const groundPad = pad.map((point, index) => studies.lampPosition(point, index));
  const span = axis => Math.max(...groundPad.map(point => point[axis])) - Math.min(...groundPad.map(point => point[axis]));
  assert.ok(groundPad.every(point => point[2] === 2));
  assert.ok(span(0) < 56 && span(1) < 56);
  assert.ok(groundPad.every(([east, south]) => Math.hypot(east + 900, south - 22052) <= 26));
  assert.ok(skyPad.every(point => point[2] > 250));
  assert.equal(studies.setPerformanceFrame({...origin, lift: 0.45}), true);
  const risingPad = pad.map((point, index) => studies.lampPosition(point, index));
  assert.ok(risingPad.every(([east, south, height]) => Math.hypot(east + 900, south - 22052) < 40 && height > 40));
  assert.equal(studies.setPerformanceFrame({...origin, lift: 0.5}), true);
  const mid = studies.lampPosition(pad[0], 0);
  assert.ok(mid[2] > risingPad[0][2] && mid[2] < skyPad[0][2]);
  assert.ok(Math.hypot(mid[0] + 900, mid[1] - 22052) < 40);
  assert.equal(studies.setPerformanceFrame({...origin, lift: 1.2}), false);
  const cues = show.timeline(show.programmes.standard).cues;
  assert.equal(show.frame(800, cues, null).lift, 0);
  assert.equal(show.frame(800, cues, 0).phase, 'ready');
  assert.equal(show.frame(800, cues, 0).lift, 0);
  const rising = show.frame(800, cues, 1.45);
  assert.equal(rising.phase, 'lifting');
  assert.ok(rising.lift > 0.4 && rising.lift < 0.5);
  assert.equal(show.frame(800, cues, 14).lift, 1);
  assert.equal(show.frame(800, cues, 14).form, 'snowflake');
  const descending = show.frame(800, cues, 28);
  assert.equal(descending.phase, 'landing');
  assert.equal(descending.lift, 0.5);
  assert.equal(show.frame(800, cues, 31).phase, 'completed');
  assert.equal(show.frame(800, cues, 31).lift, 0);
  const snowSky = studies.setPerformanceFrame({
    place: 'peak', tone: 'wave', fog: 0, lights: snow, origin: [-5573.5, 18206], bearing: 170, lift: 1
  });
  assert.equal(snowSky, true);
  const lifted = snow.map((point, index) => studies.lampPosition(point, index));
  assert.equal(studies.setPerformanceFrame({
    place: 'peak', tone: 'wave', fog: 0, lights: snow, origin: [-5573.5, 18206], bearing: 170
  }), true);
  assert.deepEqual(snow.map((point, index) => studies.lampPosition(point, index)), lifted);
  assert.match(read('dist/simulations/the-peak-show/show.js'), /origin:\[-900,22052\]/);
  assert.match(read('dist/play.js'), /east=-900,south=22052/);
  assert.match(read('dist/simulations/the-peak-show/show.js'), /lift:data\.lift/);
  assert.match(read('dist/play.js'), /map\.peakFramed=!away/);
  assert.match(read('dist/harbour-orbit.js'), /map\.peakFramed!==false/);
});

test('the page copy stays in three languages and does not borrow the harbour show weather round', () => {
  for (const lang of ['en', 'zh-HK', 'zh-CN']) {
    assert.equal(Object.keys(show.copy[lang]).join(), Object.keys(show.copy.en).join());
    assert.equal(new Set(show.copy[lang].scenes).size, 7);
    if (lang !== 'en') assert.ok(show.copy[lang].scenes.every(name => /[一-鿿]/u.test(name)));
    assert.equal(Object.keys(show.copy[lang].shapes).join(), Object.keys(show.copy.en.shapes).join());
  }
  const peakPage = read('dist/simulations/the-peak-show/index.html');
  assert.match(peakPage, /Repulse Bay beach is an illustrative classroom site, not a real drone-show venue/);
  assert.match(peakPage, /淺水灣沙灘是課堂示意場地，並非真實的無人機表演場地/);
  assert.match(peakPage, /浅水湾沙滩是课堂示意场地，并非真实的无人机表演场地/);
  assert.match(peakPage, /place=outdoor-repulse-bay/);
  assert.deepEqual(Object.keys(show.copy.en.views), ['lookup', 'show', 'beach', 'bay']);
  assert.equal(show.copy.en.views.lookup, 'Look up');
  assert.equal(show.copy['zh-HK'].views.lookup, '向上望');
  assert.equal(show.copy['zh-CN'].views.lookup, '向上望');
  assert.equal(show.copy.en.views.bay, 'The bay');
  assert.equal(show.copy['zh-HK'].views.bay, '淺水灣海面');
  assert.equal(show.copy['zh-CN'].views.bay, '浅水湾海面');
  assert.equal(show.copy.en.views.beach, 'Repulse Bay');
  assert.equal(show.copy['zh-HK'].views.beach, '淺水灣');
  assert.equal(show.copy['zh-CN'].views.beach, '浅水湾');
  assert.equal(show.copy.en.camera, 'Viewpoint');
  assert.equal(show.copy['zh-HK'].camera, '觀賞位置');
  assert.equal(show.copy['zh-CN'].camera, '观看位置');
  assert.equal(show.copy.en.free, 'Free view');
  const play = read('dist/play.js');
  const orbit = read('dist/harbour-orbit.js');
  assert.match(play, /const peakShow=!explorer&&query\.get\('peakShow'\)==='1'/);
  assert.match(play, /lookup:\{x,y,angle:bearing,tilt:80,zoom:showZoom,lookUp:true\}/);
  assert.match(play, /bay:\{x,y,angle:bearing,tilt:70,zoom:showZoom\}/);
  assert.match(orbit, /peakLookUp/);
  assert.match(read('dist/teaching-studies.js'), /280\+fromCenter\*120/);
  assert.match(play, /beach:\{x,y,angle:bearing,tilt:showTilt,zoom:4\.6\}/);
  assert.match(play, /bearing:40,tilt:70,terrace:true/);
  assert.match(orbit, /if\(show\?\.place==='peak'&&Array\.isArray\(show\.origin\)\)/);
  assert.match(orbit, /FlightView\.horizonFrame\(target,153\/map\.zoom/);
  assert.doesNotMatch(read('dist/simulations/harbour-light-show/performance.js'), /peak-show-camera|peakShow/);
  assert.equal(show.copy.en.amount, 'These rates are classroom assumptions, not real prices.');
  assert.equal(show.copy['zh-HK'].amount, '以下收費規則是課堂假設，不是實際收費。');
  assert.equal(show.copy['zh-CN'].amount, '以下收费规则是课堂假设，不是实际收费。');
  assert.equal(show.copy.en.payment, 'Payment follows the audience review: 5 stars pays the full client fee, 4 stars pays four fifths, 3 stars pays three fifths, 2 stars pays one fifth, and 1 star pays nothing.');
  assert.equal(show.copy['zh-HK'].payment, '付款跟隨觀眾評價：五星支付全數演出費，四星支付五分之四，三星支付五分之三，二星支付五分之一，一星不付款。');
  assert.equal(show.copy['zh-CN'].payment, '付款跟随观众评价：五星支付全额演出费，四星支付五分之四，三星支付五分之三，二星支付五分之一，一星不付款。');
  assert.equal(show.copy.en.reviewNote, 'Classroom audience review, not a real survey.');
  assert.equal(show.copy['zh-HK'].reviewNote, '課堂觀眾評價，並非真實調查。');
  assert.equal(show.copy['zh-CN'].reviewNote, '课堂观众评价，并非真实调查。');
  assert.equal(show.copy.en.easy, 'Easy');
  assert.equal(show.copy['zh-HK'].easy, '簡單');
  assert.equal(show.copy['zh-CN'].easy, '简单');
  assert.equal(show.copy.en.medium, 'Medium');
  assert.equal(show.copy['zh-HK'].medium, '中等');
  assert.equal(show.copy['zh-CN'].hard, '困难');
  assert.equal(show.copy.en.runLine('Easy', 2, 3), 'Easy · Round 2 of 3');
  assert.equal(show.copy['zh-HK'].runLine('簡單', 2, 3), '簡單 · 第 2 輪，共 3 輪');
  assert.equal(show.copy['zh-CN'].runLine('简单', 2, 8), '简单 · 第 2 轮，共 8 轮');
  assert.equal(show.copy.en.cannotCover, undefined);
  assert.equal(show.copy.en.survived, 'The run survived. The budget is zero or above.');
  assert.equal(show.copy.en.failed, 'The run failed. The budget is below zero.');
  assert.equal(show.copy.en.venue, undefined);
  assert.equal(show.copy.en.verdict, undefined);
  assert.match(show.copy.en.feeLine.toString(), /HK\$1,600 × \$\{row\.formations\} formations \+ HK\$5 /);
  assert.match(show.copy.en.costLine.toString(), /HK\$100 to open the site, HK\$3 /);
  assert.match(show.copy.en.costLine.toString(), /HK\$1 × \$\{row\.drones\} × \$\{row\.formations\}/);
  assert.match(show.copy['zh-HK'].feeLine.toString(), /每個圖案 HK\$1,600/);
  assert.match(show.copy['zh-HK'].costLine.toString(), /場地 HK\$100、每架無人機 HK\$3、每個圖案彩排 HK\$100/);
  assert.match(show.copy['zh-CN'].feeLine.toString(), /每个图案 HK\$1,600/);
  assert.match(show.copy['zh-CN'].costLine.toString(), /场地 HK\$100、每架无人机 HK\$3、每个图案排练 HK\$100/);
  const standard = quote(5, 800);
  for (const lang of ['en', 'zh-HK', 'zh-CN']) {
    const spoken = [show.copy[lang].amount, show.copy[lang].payment, show.copy[lang].reviewNote, show.copy[lang].reviewTitle, show.copy[lang].reviewScore(3), show.copy[lang].budgetNote, show.copy[lang].survived, show.copy[lang].failed, show.copy[lang].runLine(show.copy[lang].easy, 2, 3), show.copy[lang].feeLine(standard), show.copy[lang].costLine(standard), show.copy[lang].lamps(show.lampFacts(800))].join('\n');
    for (const amount of [standard.fee, standard.cost, standard.net]) {
      assert.equal(spoken.includes(amount.toLocaleString('en-HK')), false, lang + ' ' + amount);
    }
  }
  assert.doesNotMatch(show.copy.en.feeLine.toString() + show.copy['zh-HK'].feeLine.toString() + show.copy['zh-CN'].feeLine.toString(), /HK\$50/);
  const showSource = read('dist/simulations/the-peak-show/show.js');
  const panel = showSource.slice(showSource.indexOf('class="choice-panel"'), showSource.indexOf('class="stage-card"'));
  assert.match(panel, /class="amount-note"/);
  assert.match(panel, /class="rate-rules"/);
  assert.match(panel, /mode-row/);
  assert.match(panel, /class="budget-note"/);
  assert.match(panel, /class="payment-rule"/);
  assert.match(panel, /class="review" hidden/);
  assert.ok(panel.indexOf('class="payment-rule"') < panel.indexOf('class="review"'));
  assert.ok(panel.indexOf('class="review"') < panel.indexOf('class="expert-detail"'));
  assert.doesNotMatch(panel, /class="accounts"|class="venue-note"|aria-live/);
  assert.doesNotMatch(showSource, /class="accounts"|venue-note|\.accounts|highest net|在這張課堂價目上|在这张课堂价目上|not an official price|money\(|cannot cover|不足以支付/);
  const files = ['economics.js', 'show.js', 'exercise.css'].map(name => read('dist/simulations/the-peak-show/' + name)).join('\n');
  assert.doesNotMatch(files, /強平|强平|sandbox|448G|350 billion|windHold|minimumVisibility|forecast/);
  assert.match(read('dist/simulations/harbour-light-show/performance.js'), /const count = 80;/);
  assert.match(read('dist/simulations/harbour-light-show/economics.js'), /fee: 12000, operating: 7000, waiting: 1200, cancellation: 2000/);
  assert.match(read('dist/simulations/harbour-light-show/performance.js'), /run:'Run now', delay:'Delay 15 minutes', cancel:'Cancel'/);
});

test('the audience review follows the fleet and ignores programme length', () => {
  assert.deepEqual(show.reviewTenths[400], [1, 4, 3, 1, 1]);
  assert.deepEqual(show.reviewTenths[800], [2, 2, 2, 2, 2]);
  assert.deepEqual(show.reviewTenths[1200], [1, 1, 1, 3, 4]);
  for (const fleet of show.fleets) {
    assert.equal(show.reviewTenths[fleet].reduce((sum, n) => sum + n, 0), 10);
    const counts = [0, 0, 0, 0, 0];
    for (let ticket = 0; ticket < 10; ticket++) counts[show.reviewStars(fleet, () => ticket / 10) - 1]++;
    assert.deepEqual(counts, show.reviewTenths[fleet], String(fleet));
  }
  const small = show.reviewTenths[400], mid = show.reviewTenths[800], large = show.reviewTenths[1200];
  assert.ok(small[1] + small[2] > small[3] + small[4]);
  assert.ok(large[3] + large[4] > large[0] + large[1] + large[2]);
  assert.ok(mid.every(weight => weight === mid[0]));
  assert.equal(show.reviewStars.length, 1);
  assert.throws(() => show.reviewStars(500, () => 0), RangeError);
  assert.throws(() => show.reviewStars(800, () => 1), RangeError);
  const page = read('dist/simulations/the-peak-show/show.js');
  assert.doesNotMatch(page, /reviewTenths\[programme\]|stars \* quote|paid/);
  for (const lang of ['en', 'zh-HK', 'zh-CN']) {
    for (let stars = 1; stars <= 5; stars++) assert.doesNotMatch(show.copy[lang].reviewScore(stars), /HK\$/);
    assert.doesNotMatch(show.copy[lang].payment, /HK\$/);
  }
});

test('a finished show settles cost and the review-scaled fee together', () => {
  assert.deepEqual(show.runModes, {
    easy: {rounds: 3, budget: 4000},
    medium: {rounds: 5, budget: 3000},
    hard: {rounds: 8, budget: 2500}
  });
  assert.deepEqual(show.paymentShares, {1: 0, 2: 1, 3: 3, 4: 4, 5: 5});
  const cells = [
    [3, 400, 6800, 2800],
    [3, 800, 8800, 5200],
    [3, 1200, 10800, 7600],
    [5, 400, 10000, 3800],
    [5, 800, 12000, 7000],
    [5, 1200, 14000, 10200],
    [7, 400, 13200, 4800],
    [7, 800, 15200, 8800],
    [7, 1200, 17200, 12800]
  ];
  for (const [formations, drones, fee, cost] of cells) {
    const row = quote(formations, drones);
    assert.equal(row.fee % 5, 0);
    assert.equal(show.scaledPayment(fee, 1), 0);
    assert.equal(show.scaledPayment(fee, 2), fee / 5);
    assert.equal(show.scaledPayment(fee, 3), fee / 5 * 3);
    assert.equal(show.scaledPayment(fee, 4), fee / 5 * 4);
    assert.equal(show.scaledPayment(fee, 5), fee);
    for (const mode of Object.values(show.runModes)) {
      const poor = show.settleShow(mode.budget, formations, drones, 1);
      assert.equal(poor.budget, mode.budget - cost);
      assert.equal(poor.payment, 0);
      const full = show.settleShow(mode.budget, formations, drones, 5);
      assert.equal(full.budget, mode.budget - cost + fee);
    }
  }
  const easyCheap = show.settleShow(show.runModes.easy.budget, 3, 400, 1);
  assert.equal(easyCheap.budget, 1200);
  const hardCheap = show.settleShow(show.runModes.hard.budget, 3, 400, 1);
  assert.equal(hardCheap.budget, -300);
  assert.equal(show.budgetText(4000), 'HK$4,000');
  assert.equal(show.budgetText(2500), 'HK$2,500');
  assert.equal(show.budgetText(0), 'HK$0');
  assert.equal(show.budgetText(-40), '−HK$40');
  const outcome = ['en', 'zh-HK', 'zh-CN'].map(lang => show.copy[lang].survived + show.copy[lang].failed).join('\n');
  assert.doesNotMatch(outcome, /Short|Long|標準|标准|1,200|最高/);
});

test('the classroom zip does not publish a Peak page the offline map cannot run', () => {
  const {execFileSync} = require('node:child_process');
  const report = execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `
import zipfile, sys
bundle = zipfile.ZipFile(sys.argv[1])
names = bundle.namelist()
game = bundle.read('Harbour-Dispatch-Split-Shift.html').decode('utf-8', 'replace')
peak = [name for name in names if name.startswith('simulations/the-peak-show/')]
print('blue', 'blue-house-wan-chai' in game)
print('camera', all(marker in game for marker in ('peakShow', 'peakLookUp', 'peak-show-orbit')))
print('tutorial', 'simulations/harbour-air-taxi/tutorial.html' in names)
print('pages', len(peak))
for name in peak:
    if name.endswith('.html'):
        page = bundle.read(name).decode('utf-8')
        src = page.split('data-map-src="', 1)[1].split('"', 1)[0]
        print('src', src)
`, path.join(root, 'dist/Harbour-Dispatch-Classroom.zip')], {encoding: 'utf8'});
  const fields = Object.fromEntries(report.trim().split(/\r?\n/).map(line => line.split(' ', 2)));
  assert.equal(fields.blue, 'False');
  assert.equal(fields.tutorial, 'True');
  if (fields.camera !== 'True') {
    assert.equal(fields.pages, '0');
  }
});
