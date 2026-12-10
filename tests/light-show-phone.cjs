const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'dist/simulations/harbour-light-show');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'exercise.css'), 'utf8');
const script = fs.readFileSync(path.join(root, 'performance.js'), 'utf8');

test('the light show phone defaults to Simple and uses the same three-language labels', () => {
  assert.match(html, /<html lang="en" data-detail="simple">/);
  assert.match(html, /id="detail-switch"/);
  for (const [lang, simple, expert] of [
    ['en', 'Simple', 'Expert'],
    ['zh-HK', '簡易', '專家'],
    ['zh-CN', '简易', '专家']
  ]) {
    assert.match(html, new RegExp(`data-copy="${lang}" lang="${lang}">${simple}<`));
    assert.match(html, new RegExp(`data-copy="${lang}" lang="${lang}">${expert}<`));
  }
  assert.match(script, /harbour\.light-show\.detail/);
  assert.match(script, /savedDetail = 'simple'/);
  assert.doesNotMatch(script, /harbour\.dispatch\.detail|harbour\.air-taxi\.detail/);
});

test('the phone locks the page and keeps the desktop columns', () => {
  assert.match(css, /\.performance-grid \{ display:grid; grid-template-columns:minmax\(310px,\.9fr\) minmax\(0,1\.55fr\)/);
  const phone = css.slice(css.indexOf('@media (max-width: 700px) {'));
  assert.ok(phone.length > 100);
  assert.match(phone, /height: 100svh/);
  assert.match(phone, /overflow: hidden/);
  assert.match(phone, /#performance \{ display: contents \}/);
  assert.match(phone, /html\[data-detail="simple"\] :is\([\s\S]*\.forecast-details/);
  assert.match(phone, /html\[data-detail="simple"\] :is\([\s\S]*\.viewpoint-switch/);
  assert.match(phone, /html\[data-detail="expert"\] :is\(\.forecast-details, \.outcome-details, \.weather-rules, \.view-settings\) > summary \{ display: none \}/);
  assert.doesNotMatch(css.slice(0, css.indexOf('@media (max-width: 700px) {')), /html\[data-detail="simple"\]/);
  assert.match(phone, /\.festival-controls:has\(\[data-length\]\) \{ display: none \}/);
  assert.doesNotMatch(css.slice(0, css.indexOf('@media (max-width: 700px) {')), /\.festival-controls:has\(\[data-length\]\)/);
});
