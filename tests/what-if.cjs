const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, '../dist');
const overlays = require('../dist/what-if.js');
const flight = require('../dist/flight-view.js');
const game = require('../dist/model.js');
const {phrase} = require('../dist/language.js');
const sights = require('../dist/sights.js');
const detail = require('../dist/territory-detail.js');

function fileHash(name) {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, name))).digest('hex').slice(0, 12);
}
function roofCount(packet) {
  let count = 0;
  for (const tile of packet.tiles) for (const layer of ['skyline', 'detail']) {
    if (!tile[layer]) continue;
    const data = Buffer.from(tile[layer], 'base64');
    for (let at = 0; at < data.length;) {
      const rings = data.readInt16LE(at + 4), points = data.readInt16LE(at + 6), indices = data.readInt16LE(at + 8);
      at += 10 + 2 * rings + 4 * points + 2 * indices;
      count++;
    }
  }
  return count;
}
function centroid(ring) {
  return [
    Math.round(ring.reduce((sum, point) => sum + point[0], 0) / ring.length),
    Math.round(ring.reduce((sum, point) => sum + point[1], 0) / ring.length)
  ];
}

const note = 'These overlays are what-if illustrations. They are not official, approved or planned sites. Choose a what-if frame under Find a place.';
const all = [...overlays.boxes, ...overlays.corridors, ...overlays.pads];

test('what-if overlays are a small labelled teaching set', () => {
  assert.equal(overlays.boxes.length, 3);
  assert.equal(overlays.corridors.length, 2);
  assert.equal(overlays.pads.length, 4);
  assert.deepEqual(overlays.boxes.map(box => box.kind), ['box', 'box', 'box']);
  assert.deepEqual(overlays.corridors.map(corridor => corridor.kind), ['corridor', 'corridor']);
  assert.deepEqual(overlays.pads.map(pad => pad.kind), ['pad', 'pad', 'pad', 'pad']);
  const slope = detail.surveys.find(row => row.name === 'mid-levels');
  assert.deepEqual(overlays.boxes.find(box => box.id === 'inland-slope').bounds, slope.bounds);
  assert.deepEqual(overlays.corridors.find(corridor => corridor.id === 'inland-slope').line, [[-5180, 17150], [-5254, 17258], [-5447, 17543]]);
  for (const point of overlays.corridors.find(corridor => corridor.id === 'inland-slope').line) {
    assert.equal(overlays.inside(overlays.slopeWindow, point), true);
  }
  const water = [];
  for (let i = 2; i <= 22; i++) {
    const point = flight.groundPoint('ma', game.routes.ma.point, i / 24);
    water.push([Math.round((point[0] - 50) * 87), Math.round((point[1] - 50) * 58)]);
  }
  assert.deepEqual(overlays.corridors.find(corridor => corridor.id === 'over-water').line, water);
  const waterBox = overlays.boxes.find(box => box.id === 'over-water').bounds;
  for (const point of water) assert.equal(overlays.inside(waterBox, point), true);
  const home = [(flight.base[0] - 50) * 87, (flight.base[1] - 50) * 58];
  const ma = [(game.routes.ma.point[0] - 50) * 87, (game.routes.ma.point[1] - 50) * 58];
  const tai = [(game.routes.tai.point[0] - 50) * 87, (game.routes.tai.point[1] - 50) * 58];
  assert.equal(overlays.inside(waterBox, home), false);
  assert.equal(overlays.inside(waterBox, ma), false);
  assert.equal(overlays.inside(waterBox, tai), false);
  const waterfront = sights.sites['ocean-park'].stops.find(stop => stop.id === 'waterfront');
  assert.deepEqual(overlays.oceanPoint, waterfront.point);
  const stanley = require('../dist/stanley-buildings.json');
  const town = detail.places.find(place => place.name === 'Stanley').point;
  let nearest = null, nearestDistance = Infinity;
  for (const [kind, rings] of stanley.spaces.areas) {
    if (kind !== 'pier') continue;
    const point = centroid(rings[0]);
    const distance = Math.hypot(point[0] - town[0], point[1] - town[1]);
    if (distance < nearestDistance) { nearest = point; nearestDistance = distance; }
  }
  assert.deepEqual(overlays.stanleyPoint, nearest);
  const south = overlays.boxes.find(box => box.id === 'south-coast').bounds;
  for (const pad of overlays.pads.filter(pad => pad.id === 'ocean-park' || pad.id === 'stanley')) {
    assert.deepEqual(pad.point, pad.id === 'ocean-park' ? overlays.oceanPoint : overlays.stanleyPoint);
    assert.equal(overlays.inside(south, pad.point), true);
  }
  const ocean = detail.surveys.find(row => row.name === 'ocean-park').bounds;
  const stanleyBounds = detail.surveys.find(row => row.name === 'stanley').bounds;
  assert.equal(overlays.inside(ocean, overlays.oceanPoint), true);
  assert.equal(overlays.inside(stanleyBounds, overlays.stanleyPoint), true);
  assert.equal(south[3] < overlays.slopeWindow[1] || south[1] > overlays.slopeWindow[3], true);
});

test('every what-if overlay is labelled in English, Hong Kong Chinese and mainland Chinese', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const layer = 'Teaching overlays';
  const hkLayer = '\u6559\u5b78\u758a\u52a0';
  const cnLayer = '\u6559\u5b66\u53e0\u52a0';
  assert.ok(html.includes('id="what-if-toggle"'));
  assert.match(html, /id="what-if-toggle"[^>]*>Teaching overlays<\/button>/);
  assert.match(html, /id="what-if-key"[^>]*>[\s\S]*?<\/i>Teaching overlays<\/span>/);
  assert.equal(html.includes('What-if overlays'), false);
  assert.equal(html.includes('data-what-if="false"'), true);
  assert.ok(html.includes(note));
  assert.match(html, /what-if\.js\?v=[0-9a-f]{12}/);
  assert.equal(phrase(layer, 'zh-HK'), hkLayer);
  assert.equal(phrase(layer, 'zh-CN'), cnLayer);
  assert.deepEqual([...phrase(layer, 'zh-HK')].map(ch => ch.codePointAt(0)), [0x6559, 0x5b78, 0x758a, 0x52a0]);
  assert.deepEqual([...phrase(layer, 'zh-CN')].map(ch => ch.codePointAt(0)), [0x6559, 0x5b66, 0x53e0, 0x52a0]);
  assert.equal(phrase(layer, 'zh-HK').includes('\u8fed'), false);
  assert.equal(phrase(layer, 'zh-CN').includes('\u8fed'), false);
  assert.equal(phrase(layer, 'zh-HK').includes('\u5b66'), false);
  assert.equal(phrase(layer, 'zh-HK').includes('\u53e0'), false);
  assert.equal(phrase(layer, 'zh-CN').includes('\u5b78'), false);
  assert.equal(phrase(layer, 'zh-CN').includes('\u758a'), false);
  assert.equal(phrase('What-if overlays', 'zh-HK'), 'What-if overlays');
  assert.equal(phrase('What-if overlays', 'zh-CN'), 'What-if overlays');
  assert.equal('假'.codePointAt(0), 0x5047);
  assert.equal('設'.codePointAt(0), 0x8a2d);
  assert.equal('设'.codePointAt(0), 0x8bbe);
  assert.equal('半'.codePointAt(0), 0x534a);
  assert.equal('山'.codePointAt(0), 0x5c71);
  const hkNote = phrase(note, 'zh-HK');
  const cnNote = phrase(note, 'zh-CN');
  assert.equal(hkNote, '這些疊加是假設示意。它們並非官方、已核准或已規劃的地點。可在尋找地點選擇一個假設示意框。');
  assert.equal(cnNote, '这些叠加是假设示意。它们并非官方、已核准或已规划的地点。可在查找地点选择一个假设示意框。');
  assert.equal(hkNote.includes('並非官方'), true);
  assert.equal(cnNote.includes('并非官方'), true);
  for (const item of all) {
    assert.match(item.label, /^What-if /);
    assert.equal(/\bofficial\b/i.test(item.label), false);
    assert.match(item.detail, /\bnot\b/);
    const hk = phrase(item.label, 'zh-HK');
    const cn = phrase(item.label, 'zh-CN');
    const hkDetail = phrase(item.detail, 'zh-HK');
    const cnDetail = phrase(item.detail, 'zh-CN');
    assert.notEqual(hk, item.label);
    assert.notEqual(cn, item.label);
    assert.equal(hk.startsWith('假設'), true);
    assert.equal(cn.startsWith('假设'), true);
    assert.equal(hk.includes('\u8a2d'), true);
    assert.equal(hk.includes('\u8bbe'), false);
    assert.equal(cn.includes('\u8bbe'), true);
    assert.equal(cn.includes('\u8a2d'), false);
    assert.equal(hkDetail.includes('不是'), true);
    assert.equal(cnDetail.includes('不是'), true);
    for (const text of [hk, cn, hkDetail, cnDetail]) {
      assert.equal(text.includes('\u5634'), false);
      assert.equal(text.includes('\u5f4e'), false);
      assert.equal(text.includes('\u5f2f'), false);
    }
  }
  for (const item of all.filter(item => item.id === 'inland-slope' || item.id.startsWith('slope'))) {
    assert.equal(phrase(item.label, 'zh-HK').includes('\u534a\u5c71'), true);
    assert.equal(phrase(item.label, 'zh-CN').includes('\u534a\u5c71'), true);
    assert.equal(phrase(item.detail, 'zh-HK').includes('\u534a\u5c71'), true);
    assert.equal(phrase(item.detail, 'zh-CN').includes('\u534a\u5c71'), true);
  }
  for (const pad of overlays.pads) {
    assert.equal(phrase(pad.label, 'zh-HK').includes('起降點'), true);
    assert.equal(phrase(pad.label, 'zh-CN').includes('起降点'), true);
    assert.equal(phrase(pad.label, 'zh-HK').includes('起降点'), false);
    assert.equal(phrase(pad.label, 'zh-CN').includes('起降點'), false);
  }
  const source = fs.readFileSync(path.join(dist, 'what-if.js'), 'utf8');
  assert.match(source, /group\.label = 'Teaching overlays'/);
  assert.match(source, /const storageKey = 'harbour\.whatif\.overlays'/);
  assert.equal(source.includes('What-if overlays'), false);
  for (const word of ['Sandbox X', 'Cap. 448G', 'Our Hong Kong Foundation', '350 billion', 'vertiport', 'fire break', 'water point']) {
    assert.equal(source.toLowerCase().includes(word.toLowerCase()), false, word);
  }
});

test('what-if overlays leave the locked map packets unchanged', () => {
  assert.equal(fileHash('terrain-data.json'), '5614bade31fa');
  assert.equal(fileHash('cbd-buildings.json'), 'f16843eb4e80');
  assert.equal(fileHash('kowloon-buildings.json'), '6c1602c9d91d');
  assert.equal(fileHash('island-buildings.json'), '4faa433ba8b2');
  assert.equal(fileHash('mid-levels-buildings.json'), '80152b975796');
  assert.equal(roofCount(require('../dist/cbd-buildings.json')), 6942);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')), 6173);
  assert.equal(roofCount(require('../dist/island-buildings.json')), 4865);
  assert.equal(roofCount(require('../dist/mid-levels-buildings.json')), 0);
  const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(index, /terrain-data\.json\?v=5614bade31fa/);
  assert.match(index, /cbd-buildings\.json\?v=f16843eb4e80/);
  assert.match(index, /kowloon-buildings\.json\?v=6c1602c9d91d/);
  assert.match(index, /island-buildings\.json\?v=4faa433ba8b2/);
  assert.match(index, /mid-levels-buildings\.json\?v=80152b975796/);
  const play = fs.readFileSync(path.join(dist, 'play.js'), 'utf8');
  assert.match(play, /HarbourWhatIf\.init\(/);
  assert.match(play, /selectedPlace\.whatIf\)HarbourWhatIf\.setEnabled\(true,false\)/);
  const offline = fs.readFileSync(path.join(dist, 'Harbour-Dispatch-Split-Shift.html'), 'utf8');
  assert.match(offline, /const HarbourWhatIf/);
  assert.match(offline, /id="what-if-toggle"[^>]*>Teaching overlays<\/button>/);
  assert.match(offline, /group\.label = 'Teaching overlays'/);
  assert.equal(offline.includes('\u6559\u5b78\u758a\u52a0'), true);
  assert.equal(offline.includes('\u6559\u5b66\u53e0\u52a0'), true);
  assert.equal(offline.includes('What-if overlays'), false);
  assert.equal(offline.includes(note), true);
});
