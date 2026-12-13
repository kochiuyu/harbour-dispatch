const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {spawn} = require('node:child_process');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'dist/ui.css'), 'utf8');

function phoneSimple(cssText) {
  const start = cssText.indexOf('@media (max-width: 700px) {\n  /* The brand yields space');
  assert.notEqual(start, -1);
  const end = cssText.indexOf('\n}\n', start);
  return cssText.slice(start, end);
}

test('phone Simple mode stacks the challenge status row and keeps the detail switch in the mast', () => {
  const phone = phoneSimple(css);
  assert.match(phone, /\.dispatch-intro \{[^}]*position: relative/);
  assert.match(phone, /\.stats \{[^}]*position: relative/);
  assert.doesNotMatch(phone, /top:\s*46px/);
  assert.match(phone, /\.shift-brief:has\(#book-tools:not\(\[hidden\]\)\) \{[^}]*flex-wrap: wrap/);
  assert.match(phone, /#book-code,\s*[^}]*#story-mode \{[^}]*white-space: nowrap/);
  assert.match(phone, /\.brand \{[^}]*min-width: 0[^}]*white-space: normal[^}]*overflow-wrap: anywhere/);
  assert.match(phone, /\.detail-switch \{[^}]*flex: 0 0 auto/);
  assert.match(phone, /\.language-picker \{[^}]*overflow: hidden/);
  assert.doesNotMatch(css, /html\[data-detail="expert"\]/);
});

function chromePath() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  for (const candidate of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try {
      const probe = spawn(candidate, ['--version'], {stdio: 'ignore'});
      return new Promise(resolve => probe.once('exit', code => resolve(code === 0 ? candidate : '')));
    } catch { /* try the next name */ }
  }
  return Promise.resolve('');
}

test('a 390px profit challenge shows every status label and both detail words', {timeout: 180000}, async () => {
  const binary = await chromePath();
  if (!binary) return assert.fail('Chrome is required to measure the phone status row');
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address();
  const profile = fs.mkdtempSync(path.join(require('os').tmpdir(), 'hd-phone-'));
  const debug = 9400 + Math.floor(Math.random() * 400);
  const chromeLog = [];
  const chrome = spawn(binary, [
    '--headless=new', '--disable-gpu', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), '--disable-dev-shm-usage', '--no-first-run',
    `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`, 'about:blank',
  ], {stdio: ['ignore', 'ignore', 'pipe']});
  chrome.stderr.on('data', chunk => chromeLog.push(chunk.toString()));
  try {
    const version = await json(`http://127.0.0.1:${debug}/json/version`);
    const browser = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      browser.addEventListener('open', resolve);
      browser.addEventListener('error', reject);
    });
    const session = await attach(browser);
    await session.send('Page.enable');
    await session.send('Runtime.enable');
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    });
    await session.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "try{localStorage.setItem('harbour.dispatch.detail','simple')}catch(e){}",
    });
    const labels = {
      en: ['Deal new orders', 'Resume story mode', 'Two spaces per flight', 'Book maximum', 'Base closes', 'Simple', 'Expert', 'Harbour Dispatch'],
      'zh-HK': ['換一批訂單', '返回上次故事關卡', '每班兩個貨位', '本批最高盈利', '基地', '簡易', '專家', '吐露港速遞'],
      'zh-CN': ['换一批订单', '返回上次故事关卡', '每趟两个货位', '本批最高利润', '基地', '简易', '专家', '吐露港速递'],
    };
    for (const [lang, phrases] of Object.entries(labels)) {
      await openDesk(session, `http://127.0.0.1:${port}/dist/index.html?lang=${lang}#challenge-mode`);
      const closed = await measure(session, false);
      assert.equal(closed.lang, lang);
      assert.deepEqual(closed.overlaps, [], lang + ' overlaps ' + JSON.stringify(closed.overlaps));
      assert.deepEqual(closed.outside, [], lang + ' outside ' + JSON.stringify(closed.outside));
      assert.deepEqual(closed.clips, [], lang + ' clipped ' + JSON.stringify(closed.clips));
      const text = JSON.stringify(closed.nodes);
      for (const phrase of phrases) assert.ok(text.includes(phrase), lang + ' missing ' + phrase);
      const mast = closed.nodes.mast;
      for (const id of ['detail-simple', 'detail-expert', 'language', 'simulation-directory', 'brand']) {
        const box = closed.nodes[id];
        assert.ok(box.left >= mast.left - 0.5 && box.right <= mast.right + 0.5 && box.top >= mast.top - 0.5 && box.bottom <= mast.bottom + 0.5, id + ' leaves the mast');
      }
      await session.send('Runtime.evaluate', {
        expression: `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
        awaitPromise: true,
      });
      const coast = await session.send('Runtime.evaluate', {
        expression: `(() => {
          const scene = document.querySelector('.scene').getBoundingClientRect();
          function inside(id){
            const node = document.getElementById(id);
            const rect = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            const hidden = style.visibility==='hidden'||style.display==='none'||rect.width<1;
            return !hidden && rect.top>=scene.top-1 && rect.bottom<=scene.bottom+1 && rect.left>=scene.left-1 && rect.right<=scene.right+1;
          }
          function info(id){
            const node = document.getElementById(id);
            const rect = node.getBoundingClientRect();
            return {t:(node.innerText||'').trim(), l:Math.round(rect.left), top:Math.round(rect.top), r:Math.round(rect.right), b:Math.round(rect.bottom), in: inside(id)};
          }
          return {zoom: document.getElementById('map-zoom').textContent, scene:{t:Math.round(scene.top), b:Math.round(scene.bottom), h:Math.round(scene.height)}, tai: info('pin-tai'), ma: info('pin-ma')};
        })()`,
        returnByValue: true,
      });
      if (coast.exceptionDetails) throw new Error(coast.exceptionDetails.text || 'coast measure failed');
      assert.notEqual(coast.result.value.zoom, '300%', lang + ' still uses the desktop close-up');
      assert.equal(coast.result.value.tai.in, true, lang + ' Tai Po ' + JSON.stringify(coast.result.value));
      assert.equal(coast.result.value.ma.in, true, lang + ' Ma On Shan ' + JSON.stringify(coast.result.value));
      const open = await measure(session, true);
      assert.deepEqual(open.overlaps, [], lang + ' open overlaps ' + JSON.stringify(open.overlaps));
    }
    // Wider fallback fonts must not hide any of the title on a small phone.
    for (const width of [390, 320]) {
      await session.send('Emulation.setDeviceMetricsOverride', {
        width, height: 844, deviceScaleFactor: 1, mobile: true,
      });
      await openDesk(session, `http://127.0.0.1:${port}/dist/index.html?lang=en&mastProbe=${width}#challenge-mode`);
      await session.send('Runtime.evaluate', {
        expression: `(() => {
          const style = document.createElement('style');
          style.textContent = '.brand { font-family: monospace; letter-spacing: .4px }';
          document.head.append(style);
        })()`,
      });
      const fallback = await measure(session, false);
      const {brand, mast} = fallback.nodes;
      assert.match(brand.text, /Harbour Dispatch/);
      assert.ok(!fallback.clips.includes('brand'), width + ' fallback title clipped: ' + JSON.stringify(brand));
      assert.ok(!fallback.overlaps.some(pair => pair.includes('brand')), width + ' fallback title overlaps a control');
      assert.ok(brand.left >= mast.left && brand.right <= mast.right && brand.top >= mast.top && brand.bottom <= mast.bottom,
        width + ' fallback title leaves the mast');
    }
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
    });
    await openDesk(session, `http://127.0.0.1:${port}/dist/index.html?lang=en#challenge-mode`);
    const desktop = await session.send('Runtime.evaluate', {
      expression: `document.getElementById('map-zoom').textContent`,
      returnByValue: true,
    });
    assert.equal(desktop.result.value, '300%');
    const returned = await session.send('Runtime.evaluate', {
      expression: `new Promise((resolve, reject) => {
        document.getElementById('story-mode').click();
        const start = Date.now();
        const tick = () => {
          if (document.getElementById('book-tools').hidden) resolve(true);
          else if (Date.now() - start > 5000) reject(new Error('story mode did not return'));
          else setTimeout(tick, 50);
        };
        tick();
      })`,
      awaitPromise: true, returnByValue: true,
    });
    if (returned.exceptionDetails) throw new Error(returned.exceptionDetails.text || 'story mode did not return');
    const story = await measure(session, false);
    assert.equal(story.nodes.bookTools.hidden, true);
    assert.deepEqual(story.overlaps, []);
    assert.deepEqual(story.outside, []);
    browser.close();
  } catch (error) {
    error.message += '\n' + chromeLog.join('').slice(-2000);
    throw error;
  } finally {
    chrome.kill('SIGKILL');
    await new Promise(resolve => {
      if (chrome.exitCode !== null) setTimeout(resolve, 200);
      else chrome.once('exit', () => setTimeout(resolve, 200));
      setTimeout(resolve, 3000);
    });
    server.close();
    try { fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); }
    catch { /* A locked browser profile is outside the repository. */ }
  }
});

async function json(url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { return await (await fetch(url)).json(); }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  throw new Error('Chrome did not open a debugging port');
}

function attach(browser) {
  let nextId = 1;
  const pending = new Map();
  const waiters = [];
  browser.addEventListener('message', event => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) {
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].method === msg.method && (!msg.sessionId || msg.sessionId === waiters[i].sessionId)) {
          waiters[i].resolve(msg.params);
          waiters.splice(i, 1);
        }
      }
    }
  });
  function send(method, params = {}, sessionId) {
    const id = nextId++;
    browser.send(JSON.stringify({id, method, params, sessionId}));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout ' + method)), 30000);
      pending.set(id, msg => {
        clearTimeout(timer);
        if (msg.error) reject(new Error(method + ' ' + JSON.stringify(msg.error)));
        else resolve(msg.result);
      });
    });
  }
  function waitEvent(method, sessionId) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout event ' + method)), 30000);
      waiters.push({method, sessionId, resolve: params => { clearTimeout(timer); resolve(params); }});
    });
  }
  return (async () => {
    const targets = await send('Target.getTargets');
    const page = targets.targetInfos.find(item => item.type === 'page');
    const {sessionId} = await send('Target.attachToTarget', {targetId: page.targetId, flatten: true});
    return {
      send: (method, params) => send(method, params, sessionId),
      waitEvent: method => waitEvent(method, sessionId),
    };
  })();
}

async function openDesk(session, url) {
  const loaded = session.waitEvent('Page.loadEventFired');
  await session.send('Page.navigate', {url});
  await loaded;
  const ready = await session.send('Runtime.evaluate', {
    expression: `new Promise((resolve, reject) => {
      const start = Date.now();
      const tick = () => {
        const simple = document.querySelector('#detail-simple');
        const clock = document.querySelector('#clock');
        if (simple && clock && clock.textContent.trim() && document.documentElement.dataset.detail === 'simple') resolve(true);
        else if (Date.now() - start > 20000) reject(new Error('desk did not boot'));
        else setTimeout(tick, 100);
      };
      tick();
    })`,
    awaitPromise: true, returnByValue: true,
  });
  if (ready.exceptionDetails) throw new Error(ready.exceptionDetails.text || 'desk boot failed');
}

async function measure(session, scenarioOpen) {
  const result = await session.send('Runtime.evaluate', {
    expression: `(() => {
      const fold = document.getElementById('scenario-fold');
      fold.open = ${scenarioOpen ? 'true' : 'false'};
      const ids = ['clock','shift-close','served','service-target','profit','profit-target','book-code','new-book','story-mode','detail-simple','detail-expert','language','simulation-directory'];
      const nodes = {};
      function box(el) {
        if (!el) return null;
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const hidden = style.display === 'none' || style.visibility === 'hidden' || el.hidden || rect.width < 1 || rect.height < 1;
        return {
          text: (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80),
          left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, hidden,
          scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
          scrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
        };
      }
      for (const id of ids) nodes[id] = box(document.getElementById(id));
      nodes.brand = box(document.querySelector('.brand'));
      nodes.mast = box(document.querySelector('.mast'));
      nodes.bookTools = box(document.getElementById('book-tools'));
      const names = ['clock','shift-close','served','service-target','profit','profit-target','book-code','new-book','story-mode','detail-simple','detail-expert','language','simulation-directory','brand'];
      const visible = names.filter(name => nodes[name] && !nodes[name].hidden).map(name => [name, nodes[name]]);
      const overlaps = [];
      for (let i = 0; i < visible.length; i++) for (let j = i + 1; j < visible.length; j++) {
        const [aName, a] = visible[i], [bName, b] = visible[j];
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 1 && y > 1) overlaps.push(aName + ' × ' + bName);
      }
      const outside = visible.filter(([, box]) => box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1).map(([name]) => name);
      const clips = visible.filter(([name, box]) => name !== 'bookTools' && (box.scrollWidth > box.clientWidth + 2 || box.scrollHeight > box.clientHeight + 2)).map(([name]) => name);
      return {lang: document.documentElement.lang, vw: innerWidth, overlaps, outside, clips, nodes};
    })()`,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'measure failed');
  return result.result.value;
}
