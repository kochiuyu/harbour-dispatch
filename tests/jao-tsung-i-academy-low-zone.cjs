'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const rec = require('../dist/recreation-sites.js');
const translations = require('../dist/zh.js');
const mtr = require('../dist/mtr-guide.js');
const station = require('../dist/station-areas/station-8-12.json');

const id = 'jao-tsung-i-academy-low-zone';
const [site] = rec.heritageSites.filter(p => p.id === id);
const rowsFor = en => translations.filter(([key]) => key === en);
test('the Low Zone has one localised 2D Finder entry without changing either Mei Foo station view', () => {
  assert.equal(rec.heritageSites.filter(p => p.id === id).length, 1);
  assert.deepEqual(rowsFor(site.name), [[
    'Jao Tsung-I Academy (Low Zone)', '饒宗頤文化館（下區）', '饶宗颐文化馆（下区）'
  ]]);
  const details = rowsFor(site.detail);
  assert.equal(details.length, 1);
  const [en, hk, cn] = details[0];
  assert.match(en, /The Gallery \(Block P\).+Heritage Hall \(Block Q\)/);
  assert.match(hk, /藝術館（P 座）.+保育館（Q 座）/);
  assert.match(cn, /艺术馆（P 座）.+保育馆（Q 座）/);
  assert.deepEqual([site.point, site.zoom, site.chartOnly], [[-6436, 10770], 40, true]);
  for (const route of ['mtr-twl-mef', 'mtr-tml-mef']) {
    const stop = mtr.places[route];
    assert.equal(stop.zoom, 7);
    assert.deepEqual([site.detailZoom, site.bearing, site.tilt], [stop.detailZoom, stop.bearing, stop.tilt]);
  }
  assert.equal(Object.hasOwn(rec.data, id), false, 'no additional drawing layer');
});
test('the Gallery and Heritage Hall use two separate original 2D paths; neither is covered by a selected pin', () => {
  // Both are existing shatin-low station paths. Keep the visible compound, not just their aggregate bounds.
  const rings = ['M-6457,10763l24,26 5,-5 -24,-27z', 'M-6427,10777l5,-4 -14,-15 -4,4z'];
  for (const ring of rings) {
    assert.equal(station.chart.reduce((n, [, d]) => n + d.split(ring).length - 1, 0), 1);
    assert.equal(station.chart.filter(([style, d]) => style === 'shatin-low' && d.includes(ring)).length, 1);
  }
  const selector = '[data-page="explorer"] .scene[data-north-place="' + id + '"][data-orbit="false"] #place-marker';
  const css = readFileSync(resolve(__dirname, '../dist/ui.css'), 'utf8');
  assert.deepEqual(css.split('\n').filter(l => l.includes('data-north-place="' + id + '"')), [selector + ' { display:none }']);
});
