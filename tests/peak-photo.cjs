const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const dist = path.join(__dirname, '../dist');
const sights = require('../dist/sights.js');

test('the Peak aerial photograph is georeferenced over the existing survey and credited', () => {
  const image = fs.readFileSync(path.join(dist, 'peak-photo.webp'));
  const revision = createHash('sha256').update(image).digest('hex').slice(0, 12);
  assert.equal(image.toString('ascii', 0, 4), 'RIFF');
  assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  assert.ok(image.length > 100000);
  for (const page of ['index.html', 'explore.html']) {
    const html = fs.readFileSync(path.join(dist, page), 'utf8');
    const tag = html.match(/<script id="peak-photo"[^>]+>/)[0];
    const [x, z, w, h] = tag.match(/data-frame="([^"]+)"/)[1].split(',').map(Number);
    assert.deepEqual([w, h], [1586, 1415]);
    assert.ok(tag.includes('data-src="peak-photo.webp?v=' + revision + '"'));
    const peak = sights.places['the-peak'].point;
    assert.ok(x < peak[0] && peak[0] < x + w && z < peak[1] && peak[1] < z + h);
    assert.match(html, /Aerial Photograph from Lands Department/);
  }
  const page = fs.readFileSync(path.join(dist, 'simulations/the-peak-show/index.html'), 'utf8');
  assert.match(page, /peakShow=1/);
  assert.match(fs.readFileSync(path.join(dist, 'ground-detail.js'), 'utf8'), /peakShow/);
  assert.match(fs.readFileSync(path.join(dist, 'coast.js'), 'utf8'), /peakShow/);
  const show = fs.readFileSync(path.join(dist, 'simulations/the-peak-show/show.js'), 'utf8');
  assert.match(show, /Aerial Photograph from Lands Department/);
  assert.match(show, /地政總署提供航攝照片/);
  assert.match(show, /地政总署提供航摄照片/);
});
