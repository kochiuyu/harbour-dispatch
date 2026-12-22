const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const root = path.join(__dirname, '..');
const Charts = require('../tools/operator/charts.js');
const Engine = require('../tools/operator/engine.js');
const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n);
const langs = ['en', 'zh-HK', 'zh-CN'];

function labelsFor(langIndex) {
  const t = key => {
    const row = {
      trajectory: ['Cash Trajectory', '現金走勢', '现金走势'],
      dailyProfit: ['Daily Net Profit', '每日淨利潤', '每日净利润'],
      comparison: ['Base comparison', '基地比較', '基地比较'],
      start: ['Start', '開始', '开始'],
      day: ['Day', '第', '第'],
      suffix: ['', '天', '天'],
      baseline: ['Round 1 Baseline', '首輪基準', '首轮基准'],
      compensation: ['Round 2 Resident Compensation', '第二輪居民補償', '第二轮居民补偿'],
      breakEven: ['HK$260', 'HK$260', 'HK$260'],
      rentFloor: ['Rent floor', '租金下限', '租金下限'],
      realized: ['Your realized profit', '你的已實現利潤', '你的已实现利润'],
      optimalYours: ['Optimal profit at your base', '你的基地最優利潤', '你的基地最优利润'],
      optimalOther: ['Optimal profit at the other base', '另一基地最優利潤', '另一基地最优利润'],
      unplayed: ['Not played', '未進行', '未进行']
    }[key];
    return row ? row[langIndex] : key;
  };
  return {
    trajectory: t('trajectory'),
    dailyProfit: t('dailyProfit'),
    comparison: t('comparison'),
    start: t('start'),
    day: t('day'),
    suffix: t('suffix'),
    baseline: t('baseline'),
    compensation: t('compensation'),
    breakEven: t('breakEven'),
    rentFloor: t('rentFloor'),
    realized: t('realized'),
    optimalYours: t('optimalYours'),
    optimalOther: t('optimalOther'),
    unplayed: t('unplayed'),
    inspectDay: ['Inspect {day}', '查看{day}', '查看{day}'][langIndex]
  };
}

function play(site, jobs, replay = false) {
  let state = Engine.start();
  if (replay) {
    state = play(0, [[2, 1], [3, 0], [2, 1], [2, 0], [3, 1]]).state;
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
  return {state, run: Engine.read(state).at(-1), runs: Engine.read(state)};
}

function syntheticRun({cash = [260, 300, 340, 280, 360, 410], profits, site = 0, stop = false, k = 0} = {}) {
  const rows = [];
  for (let i = 1; i < cash.length; i++) {
    const opening = cash[i - 1], closing = cash[i];
    rows.push({
      opening, closing, rent: site ? 100 : 60,
      profit: profits ? profits[i - 1] : closing - opening
    });
  }
  return {site, k, rows, cash: cash.at(-1), days: rows.length, stop, stage: 'end', profit: cash.at(-1) - 260};
}

function assertSvg(svg, viewBox) {
  assert.equal(typeof svg, 'string');
  assert.match(svg, /^<svg\b/);
  assert.match(svg, /<\/svg>$/);
  assert.match(svg, new RegExp('viewBox="' + viewBox.replace(/ /g, ' ') + '"'));
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-label="/);
  assert.match(svg, /<title>/);
  assert.match(svg, /font-family="system-ui, -apple-system, sans-serif"/);
  assert.match(svg, /tabular-nums/);
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/);
  assert.doesNotMatch(svg, /<script|href="https?:|xlink:href|url\(/i);
  const ids = svg.match(/\sid="/g);
  assert.equal(ids, null);
  const res = spawnSync('python3', ['-c', 'import sys, xml.etree.ElementTree as ET; ET.fromstring(sys.stdin.read())'], {input: svg, encoding: 'utf8'});
  assert.equal(res.status, 0, res.stderr || (res.error && res.error.message) || 'SVG is not valid XML');
  for (const match of svg.matchAll(/\s(?:x|y|x1|y1|x2|y2|cx|cy|r|width|height|rx)="([^"]*)"/g)) {
    if (match[1] === '100%' || match[1] === 'auto') continue;
    assert.ok(Number.isFinite(Number(match[1])), 'non-numeric coordinate ' + match[1]);
  }
}

test('Charts loads as a CommonJS module and exposes the three debrief charts', () => {
  assert.equal(typeof Charts.trajectoryChart, 'function');
  assert.equal(typeof Charts.dailyProfitBars, 'function');
  assert.equal(typeof Charts.baseComparisonChart, 'function');
  const source = fs.readFileSync(path.join(root, 'tools/operator/charts.js'), 'utf8');
  assert.match(source, /if\(typeof module!=='undefined'\)module.exports=Charts;/);
  assert.doesNotMatch(source, /require\(|fetch\(|document\.|window\./);
});

test('trajectory, daily bars and comparison stay valid SVG for classroom engine runs', () => {
  const labels = labelsFor(0);
  const positive = play(1, [[2, 1], [4, 2], [3, 2], [3, 1], [4, 2]]);
  assert.equal(positive.run.days, 5);
  const traj = Charts.trajectoryChart([positive.run], labels, money);
  const bars = Charts.dailyProfitBars(positive.run, labels, money);
  const compare = Charts.baseComparisonChart({
    realized: positive.run.profit,
    optimal: positive.run.profit + 40,
    other: positive.run.profit + 10
  }, positive.run, labels, money);
  assertSvg(traj, '0 0 560 220');
  assertSvg(bars, '0 0 560 170');
  assertSvg(compare, '0 0 560 155');
  assert.match(traj, /#0f6d5c/);
  assert.match(traj, /stroke-dasharray="4.5 3.5"/);
  assert.match(bars, /Day 1/);
  assert.match(bars, /Day 5/);
  assert.match(compare, /Your realized profit/);
  for (let day = 1; day <= 5; day++) {
    assert.match(traj, new RegExp('data-day="' + day + '"'));
  }
  assert.match(traj, /tabindex="0"/);
  assert.match(traj, /role="button"/);
  assert.match(traj, /aria-label="Inspect Day 1"/);
  assert.doesNotMatch(traj, /onclick=/i);
});

test('negative, zero and mixed profits keep labels and a shifting zero axis', () => {
  const labels = labelsFor(0);
  const negative = syntheticRun({
    cash: [260, 180, 90, 40, -10, -40],
    profits: [-80, -90, -50, -50, -30],
    site: 1,
    stop: true
  });
  const zero = syntheticRun({cash: [260, 260, 260, 260, 260, 260], profits: [0, 0, 0, 0, 0]});
  const mixed = syntheticRun({cash: [260, 300, 240, 250, 210, 270], profits: [40, -60, 10, -40, 60]});
  for (const run of [negative, zero, mixed]) {
    assertSvg(Charts.trajectoryChart(run, labels, money), '0 0 560 220');
    assertSvg(Charts.dailyProfitBars(run, labels, money), '0 0 560 170');
  }
  const bars = Charts.dailyProfitBars(mixed, labels, money);
  assert.match(bars, /#0f6d5c/);
  assert.match(bars, /#b5522a/);
  assert.match(Charts.dailyProfitBars(negative, labels, money), /−HK\$80/);
  const compare = Charts.baseComparisonChart({realized: -40, optimal: 25, other: -12}, negative, labels, money);
  assertSvg(compare, '0 0 560 155');
  assert.match(compare, /−HK\$40/);
  assert.match(compare, /HK\$25/);
});

test('early-stop runs mark unplayed days and still draw Days 1–5', () => {
  const labels = labelsFor(0);
  const stopped = play(1, [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  assert.ok(stopped.run.days < 5);
  assert.equal(stopped.run.stop, true);
  const traj = Charts.trajectoryChart([stopped.run], labels, money);
  const bars = Charts.dailyProfitBars(stopped.run, labels, money);
  assertSvg(traj, '0 0 560 220');
  assertSvg(bars, '0 0 560 170');
  assert.match(traj, /Rent floor|租金/);
  assert.match(bars, /Not played|—/);
  assert.match(bars, /Day 5/);
  const twoDay = syntheticRun({cash: [260, 200, 120], profits: [-60, -80], site: 1, stop: true});
  assert.equal(twoDay.days, 2);
  assertSvg(Charts.trajectoryChart(twoDay, labels, money), '0 0 560 220');
  const twoBars = Charts.dailyProfitBars(twoDay, labels, money);
  assert.equal((twoBars.match(/>Not played</g) || []).length, 3);
});

test('two-round overlay uses dashed baseline teal and bold amber compensation', () => {
  const labels = labelsFor(0);
  const runs = [
    syntheticRun({cash: [260, 248, 276, 301, 318, 344], profits: [-12, 28, 25, 17, 26], site: 0}),
    syntheticRun({k: 1, cash: [260, 270, 312, 338, 351, 388], profits: [10, 42, 26, 13, 37], site: 1})
  ];
  assert.equal(runs.length, 2);
  const svg = Charts.trajectoryChart(runs, labels, money);
  assertSvg(svg, '0 0 560 220');
  assert.match(svg, /Round 1 Baseline/);
  assert.match(svg, /Round 2 Resident Compensation/);
  assert.match(svg, /#c86a1f/);
  assert.match(svg, /stroke-dasharray="6 4"/);
  assert.match(svg, /#6a8f88/);
});

test('English, Hong Kong Traditional and Simplified labels are escaped in SVG text', () => {
  const run = syntheticRun();
  const hostile = {
    ...labelsFor(0),
    trajectory: 'Cash <Trajectory> & "quotes"',
    baseline: "Round 1 <Baseline> & co",
    realized: 'Your <profit> & more'
  };
  const escaped = Charts.trajectoryChart([run], hostile, money);
  assertSvg(escaped, '0 0 560 220');
  assert.match(escaped, /Cash &lt;Trajectory&gt; &amp; &quot;quotes&quot;/);
  assert.match(escaped, /Round 1 &lt;Baseline&gt; &amp; co/);
  assert.doesNotMatch(escaped, /<Trajectory>/);
  for (const [i, lang] of langs.entries()) {
    const labels = labelsFor(i);
    const traj = Charts.trajectoryChart([run, syntheticRun({k: 1, cash: [260, 250, 270, 290, 300, 320]})], labels, money);
    const bars = Charts.dailyProfitBars(run, labels, money);
    const compare = Charts.baseComparisonChart({realized: 80, optimal: 120, other: 95}, run, labels, money);
    for (const svg of [traj, bars, compare]) {
      assertSvg(svg, svg.includes('560 220') ? '0 0 560 220' : svg.includes('560 170') ? '0 0 560 170' : '0 0 560 155');
      assert.ok(svg.includes(labels.trajectory) || svg.includes(labels.dailyProfit) || svg.includes(labels.comparison) || svg.includes(labels.realized) || svg.includes(labels.start) || svg.includes(labels.day));
    }
    assert.match(traj, new RegExp(labels.baseline.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(bars, new RegExp((labels.day === 'Day' ? 'Day 1' : labels.day + ' 1' + labels.suffix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(compare, new RegExp(labels.realized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const inspect = labels.inspectDay.replace('{day}', labels.day === 'Day' ? 'Day 1' : labels.day + ' 1' + labels.suffix);
    assert.match(traj, new RegExp('aria-label="' + inspect.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
    assert.equal(typeof lang, 'string');
  }
});

test('comparison accepts alias fields and falls back to the player run profit', () => {
  const labels = labelsFor(0);
  const run = syntheticRun({cash: [260, 280, 300, 310, 330, 350]});
  const svg = Charts.baseComparisonChart({
    realizedProfit: run.profit,
    optimalYourBase: run.profit + 20,
    optimalOtherBase: run.profit - 15
  }, run, labels, money);
  assertSvg(svg, '0 0 560 155');
  const fallback = Charts.baseComparisonChart({}, run, labels, money);
  assert.match(fallback, /HK\$90/);
});

function chromePath() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const probe = spawnSync(name, ['--version'], {stdio: 'ignore', timeout: 3000});
    if (probe.status === 0) return name;
  }
  throw new Error('Chrome is required for Operator chart rendering checks');
}

function serve(rootDir) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = path.join(rootDir, decodeURIComponent(url.pathname));
    if (!file.startsWith(rootDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store'});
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
  browser.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const job = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) job.reject(new Error(job.method + ': ' + message.error.message));
      else job.resolve(message.result || {});
    }
  });
  return {
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        pending.set(id, {resolve, reject, method});
        browser.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
      });
    }
  };
}

async function evaluate(session, expression) {
  const result = await session.send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluate failed');
  return result.result.value;
}

function galleryHtml() {
  const labels = labelsFor(0);
  const positive = syntheticRun({cash: [260, 292, 338, 301, 366, 418], profits: [32, 46, -37, 65, 52]});
  const negative = syntheticRun({cash: [260, 188, 102, 48, 12, -18], profits: [-72, -86, -54, -36, -30], site: 1, stop: true});
  const early = syntheticRun({cash: [260, 190, 118], profits: [-70, -72], site: 1, stop: true});
  const round2 = syntheticRun({k: 1, cash: [260, 274, 318, 340, 355, 392], profits: [14, 44, 22, 15, 37], site: 1});
  const blocks = [
    ['positive', Charts.trajectoryChart([positive], labels, money), Charts.dailyProfitBars(positive, labels, money), Charts.baseComparisonChart({realized: 158, optimal: 190, other: 142}, positive, labels, money)],
    ['negative', Charts.trajectoryChart([negative], labels, money), Charts.dailyProfitBars(negative, labels, money), Charts.baseComparisonChart({realized: -278, optimal: -40, other: 36}, negative, labels, money)],
    ['two-round', Charts.trajectoryChart([positive, round2], labels, money), Charts.dailyProfitBars(round2, labels, money), Charts.baseComparisonChart({realized: 132, optimal: 168, other: 121}, round2, labels, money)],
    ['early-stop', Charts.trajectoryChart([early], labels, money), Charts.dailyProfitBars(early, labels, money), Charts.baseComparisonChart({realized: -142, optimal: 20, other: -8}, early, labels, money)]
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><title>Operator charts</title>
<style>html,body{margin:0;padding:0;overflow-x:hidden;background:#f7f6ee;color:#173c39;font:14px system-ui,sans-serif}section{margin:0 0 24px}svg{display:block;width:100%;background:#fffef9}</style>
</head><body>${blocks.map(([name, a, b, c]) => `<section data-case="${name}"><h2>${name}</h2>${a}${b}${c}</section>`).join('')}</body></html>`;
}

test('headless Chrome renders all three charts at 560px and 320px without NaN or clipped viewBox', {timeout: 120000}, async () => {
  const binary = chromePath();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-operator-charts-'));
  fs.writeFileSync(path.join(dir, 'index.html'), galleryHtml());
  const server = serve(dir);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-operator-charts-chrome-'));
  const debug = 9800 + Math.floor(Math.random() * 200);
  const chrome = spawn(binary, [
    '--headless=new', '--disable-gpu', ...(process.platform === 'win32' ? [] : ['--no-sandbox']),
    '--disable-dev-shm-usage', '--no-first-run', `--remote-debugging-port=${debug}`,
    `--user-data-dir=${profile}`, 'about:blank'
  ], {stdio: ['ignore', 'ignore', 'pipe']});
  const chromeLog = [];
  chrome.stderr.on('data', chunk => chromeLog.push(chunk.toString()));
  try {
    const version = await json(`http://127.0.0.1:${debug}/json/version`);
    const browser = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      browser.addEventListener('open', resolve);
      browser.addEventListener('error', reject);
    });
    const session = attach(browser);
    const {targetId} = await session.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await session.send('Target.attachToTarget', {targetId, flatten: true});
    const page = {send: (method, params) => session.send(method, params, sessionId)};
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    for (const width of [560, 320]) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        width, height: 1400, deviceScaleFactor: 1, mobile: width < 500
      });
      await page.send('Page.navigate', {url: `http://127.0.0.1:${port}/index.html`});
      const stop = Date.now() + 8000;
      while (Date.now() < stop) {
        if (await evaluate(page, `document.readyState === 'complete' && document.querySelectorAll('svg').length === 12`)) break;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      const report = await evaluate(page, `(() => {
        const issues = [];
        const svgs = [...document.querySelectorAll('svg')];
        if (svgs.length !== 12) issues.push('expected 12 svgs, got ' + svgs.length);
        for (const svg of svgs) {
          const vb = svg.viewBox.baseVal;
          const box = svg.getBoundingClientRect();
          if (!(box.width > 0 && box.height > 0)) issues.push('svg has empty box');
          if (Math.abs(box.width - document.documentElement.clientWidth) > 2) {
            issues.push('svg width ' + box.width + ' at viewport ' + document.documentElement.clientWidth);
          }
          const walker = document.createTreeWalker(svg, NodeFilter.SHOW_ELEMENT);
          while (walker.nextNode()) {
            const el = walker.currentNode;
            for (const attr of el.attributes) {
              if (/NaN|Infinity|undefined/.test(attr.value)) issues.push(el.tagName + ' ' + attr.name + '=' + attr.value);
            }
            if (typeof el.getBBox === 'function' && el.tagName !== 'svg') {
              let bb;
              try { bb = el.getBBox(); } catch { continue; }
              if (![bb.x, bb.y, bb.width, bb.height].every(Number.isFinite)) issues.push(el.tagName + ' non-finite bbox');
              if (bb.width === 0 && bb.height === 0) continue;
              if (bb.x < -1.5 || bb.y < -1.5 || bb.x + bb.width > vb.width + 1.5 || bb.y + bb.height > vb.height + 1.5) {
                issues.push(el.tagName + ' clipped ' + JSON.stringify({x: bb.x, y: bb.y, w: bb.width, h: bb.height, vb: vb.width + 'x' + vb.height, text: el.textContent}));
              }
            }
          }
        }
        return {issues, count: svgs.length, width: document.documentElement.clientWidth};
      })()`);
      assert.equal(report.count, 12);
      assert.deepEqual(report.issues, [], width + 'px: ' + report.issues.join(' | '));
    }
    browser.close();
  } catch (error) {
    error.message += '\n' + chromeLog.join('').slice(-2000);
    throw error;
  } finally {
    chrome.kill('SIGKILL');
    server.close();
    try { fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch {}
    try { fs.rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch {}
  }
});
