const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.join(__dirname, '..', 'dist');
const file = path.join(dist, 'simulations', 'mountain-rescue', 'regions.js');
const regions = require(file);
const outdoorContext = vm.createContext({});
const outdoor = vm.runInContext(
  readFileSync(path.join(dist, 'outdoor-data.js'), 'utf8') + '\nHarbourOutdoorData',
  outdoorContext
);

// The final pair is a separate geographic reference in Explorer metres. The distance
// bound applies to the nearest line vertex, allowing for source rounding and offsets.
const cases = [
  {id: 'tai-mo-shan', trail: 'MacLehose Trail', path: 2, first: 263, last: 277,
    reference: [-8227, 2777], radius: 125}, // HarbourOutdoorData.peaks summit
  {id: 'sai-kung', district: 'sai-kung-east', path: 0, first: 128, last: 145,
    reference: [17831, 5298], radius: 25}, // Sai Wan Shan, 22.38724 N, 114.37764 E
  {id: 'lantau-peak', district: 'lantau-south', path: 203, first: 0, last: 19,
    reference: [-29190, 20511], radius: 25}, // Fung Wong Shan, 22.24977 N, 113.92130 E
  {id: 'sunset-peak', district: 'lantau-south', path: 95, first: 2, last: 26,
    reference: [-25903, 19748], radius: 25}, // Tai Tung Shan, 22.25671 N, 113.95318 E
  {id: 'victoria-peak', district: 'peak', path: 38, first: 0, last: 11,
    reference: [-6227, 17866], radius: 35}, // Peak Garden pavilion, 22.27386 N, 114.14406 E
  {id: 'dragons-back', district: 'shek-o', path: 4, first: 16, last: 29,
    reference: [4045, 22090], radius: 30}, // Shek O Peak, 22.23571 N, 114.24370 E
  {id: 'pat-sin-leng', trail: 'Wilson Trail', path: 1, first: 25, last: 41,
    reference: [3037, -5514], radius: 15} // Lands Department station 65, HK1980 grid
];

test('browser and CommonJS expose the same standalone geography', () => {
  const script = readFileSync(file, 'utf8');
  const browser = vm.createContext({});
  vm.runInContext(script, browser);
  assert.deepEqual(JSON.parse(JSON.stringify(browser.RescueRegions)), regions);

  const combined = vm.createContext({module: {exports: {}}});
  vm.runInContext(script, combined);
  assert.equal(combined.module.exports, combined.RescueRegions);
});

test('the exercise has seven distinct regions and names in each language', () => {
  assert.deepEqual(regions.map(r => r.id).sort(), cases.map(c => c.id).sort());
  for (const lang of ['en', 'zh-HK', 'zh-CN']) {
    const names = regions.map(r => r.names[lang]);
    assert.ok(names.every(name => typeof name === 'string' && name.trim()));
    assert.equal(new Set(names).size, regions.length);
  }
});

for (const c of cases) {
  test(c.id + ' uses consecutive source vertices and an on-line incident point', () => {
    const region = regions.find(r => r.id === c.id);
    let original;
    if (c.trail) {
      original = outdoor.trails.find(t => t.name === c.trail).paths[c.path];
      assert.ok(region.source.includes(c.trail));
      assert.ok(region.source.includes('dist/outdoor-data.js'));
    } else {
      const packet = c.district + '-buildings.json';
      const {spaces} = require(path.join(dist, packet));
      const [kind, points] = spaces.paths[c.path];
      assert.equal(kind, 'path');
      original = points;
      assert.ok(region.source.includes('dist/' + packet));
    }
    assert.ok(region.source.includes('[' + c.path + ']'));
    assert.ok(region.source.includes('vertices ' + c.first + '–' + c.last));
    const expected = Array.from(original.slice(c.first, c.last + 1), p => Array.from(p));
    assert.deepEqual(region.line, expected);
    assert.ok(region.line.some(([x, y]) => x === region.point[0] && y === region.point[1]));
    const [east, south] = c.reference;
    assert.ok(region.line.some(([x, y]) => Math.hypot(x - east, y - south) <= c.radius));
  });
}
