const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {phrase} = require('../dist/language.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
const play = fs.readFileSync(path.join(root, 'dist/play.js'), 'utf8');

test('the first session keeps territory explorers behind Explore Hong Kong', () => {
  const start = html.indexOf('<details class="explore-hong-kong" id="explore-hong-kong">');
  const end = html.indexOf('</details>', start);
  assert.ok(start > 0 && end > start);
  const block = html.slice(start, end);
  assert.equal(block.includes(' open'), false);
  for (const id of [
    'place-select', 'sights-open', 'highways-open', 'mtr-open', 'marine-open',
    'airport-guide', 'highway-guide', 'sight-guide', 'marine-guide', 'transit-guide', 'mtr-guide'
  ]) assert.ok(block.includes('id="' + id + '"'), id);
  const before = html.slice(0, start);
  assert.ok(before.includes('id="story-mode"'));
  assert.ok(before.includes('id="camera-follow" aria-pressed="true"'));
  assert.ok(before.includes('>Follow drone<'));
  assert.ok(!before.includes('id="place-select"'));
  assert.match(play, /if\(openPlace\)\{\$\('explore-hong-kong'\)\.open=true;focusLinkedPlace\(targetPlace\)\}/);
  assert.match(play, /focusLinkedPlace\(Object\.hasOwn\(places,targetPlace\)\?targetPlace:'hong-kong'\)/);
});

test('Explore Hong Kong copy is translated for Hong Kong and mainland Chinese', () => {
  const copy = {
    'Explore Hong Kong': ['探索香港', '探索香港'],
    'Find a place, rail, roads, harbour, airport, landmarks': [
      '尋找地點、鐵路、道路、海港、機場、地標',
      '查找地点、铁路、道路、港口、机场、地标'
    ],
    'The lunch shift stays on the dispatch board. Traffic, aircraft and timings in these views are simulated.': [
      '午飯本更留在調度台。這裡的交通、飛機和時間均為模擬。',
      '午饭本班留在调度台。这里的交通、飞机和时间均为模拟。'
    ]
  };
  for (const [source, [hk, cn]] of Object.entries(copy)) {
    assert.ok(html.includes(source), source);
    assert.equal(phrase(source, 'en'), source);
    assert.equal(phrase(source, 'zh-HK'), hk);
    assert.equal(phrase(source, 'zh-CN'), cn);
  }
});
