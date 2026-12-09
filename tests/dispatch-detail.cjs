const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {phrase} = require('../dist/language.js');

const root = path.join(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'dist/ui.css'), 'utf8');
const dispatch = index.slice(index.indexOf('<!-- dispatch-only -->'), index.indexOf('<!-- /dispatch-only -->'));

test('the dispatch desk offers Simple and Expert without changing unrelated pages', () => {
  assert.match(dispatch, /id="detail-simple"[^>]*>Simple</);
  assert.match(dispatch, /id="detail-expert"[^>]*>Expert</);
  assert.match(dispatch, /aria-label="Detail level"/);
  assert.match(dispatch, /harbour\.dispatch\.detail/);
  assert.match(dispatch, /saved==='simple'\|\|saved==='expert'/);
  assert.match(dispatch, /lessonMap\|showStage/);
  assert.equal(index.indexOf('id="detail-simple"'), index.lastIndexOf('id="detail-simple"'));
  const explore = fs.readFileSync(path.join(root, 'dist/explore.html'), 'utf8');
  assert.doesNotMatch(explore, /id="detail-simple"|id="detail-expert"|harbour\.dispatch\.detail|data-detail/);
  assert.match(explore, /data-page="explorer"/);
  const menu = fs.readFileSync(path.join(root, 'dist/simulations/index.html'), 'utf8');
  assert.doesNotMatch(menu, /detail-simple|detail-expert|data-detail/);
  // Air taxi and the light show keep their own switches. They do not share the dispatch key.
  for (const [page, key] of [
    ['dist/simulations/harbour-air-taxi/index.html', 'harbour.air-taxi.detail'],
    ['dist/simulations/harbour-light-show/index.html', 'harbour.light-show.detail']
  ]) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /id="detail-simple"/);
    assert.match(html, /id="detail-expert"/);
    assert.match(html, /data-detail="simple"/);
    assert.doesNotMatch(html, /harbour\.dispatch\.detail/);
    if (page.endsWith('harbour-light-show/index.html')) {
      assert.match(fs.readFileSync(path.join(root, 'dist/simulations/harbour-light-show/performance.js'), 'utf8'), new RegExp(key.replace(/\./g, '\\.')));
    }
  }
});

test('Simple mode hides study material on the dispatch page only', () => {
  const rule = css.slice(css.indexOf('html[data-detail="simple"]'));
  assert.match(rule, /html\[data-detail="simple"\]:not\(\[data-page="explorer"\]\):not\(\.lesson-map\)/);
  for (const selector of ['#dispatch-tools', '#park-plans', '#pickup-board', '#explore-hong-kong', '#study-panel', '#what-if-note', '#history-panel', '.info', '#camera-controls-toggle', '#orbit-tools', '#map-pan-hint']) {
    assert.ok(rule.includes(selector), selector);
  }
  assert.match(rule, /\.map-view-row > :not\(#flight-controls\)/);
  assert.match(rule, /#routes \.move :is\(\.decision-timing, \.load-list\)/);
  assert.match(rule, /#routes \.dispatch-figures \.dispatch-fact:nth-child\(n\+3\)/);
  for (const selector of ['#packing-board', '.brief-fold', '#mode-guide', '.radio', '.win-guide', '.lower', '#fit-routes']) {
    assert.ok(rule.includes(selector), selector);
  }
  assert.match(rule, /\.stats div:nth-child\(3\)/);
  assert.doesNotMatch(rule, /queue-warning|move-head|move-tag/);
  assert.match(css, /html:not\(\[data-page=explorer\]\):not\(\.lesson-map\) \.scenario-fold > summary/);
  assert.match(css, /html:not\(\[data-page=explorer\]\):not\(\.lesson-map\) \.phone-more > summary/);
  assert.doesNotMatch(css, /html\[data-detail="expert"\]/);
});

test('Simple and Expert use the same labels in each language', () => {
  assert.equal(phrase('Simple', 'en'), 'Simple');
  assert.equal(phrase('Expert', 'en'), 'Expert');
  assert.equal(phrase('Detail level', 'en'), 'Detail level');
  assert.equal(phrase('Simple', 'zh-HK'), '簡易');
  assert.equal(phrase('Expert', 'zh-HK'), '專家');
  assert.equal(phrase('Detail level', 'zh-HK'), '詳細程度');
  assert.equal(phrase('Simple', 'zh-CN'), '简易');
  assert.equal(phrase('Expert', 'zh-CN'), '专家');
  assert.equal(phrase('Detail level', 'zh-CN'), '详细程度');
});
