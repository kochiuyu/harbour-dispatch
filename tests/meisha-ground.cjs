const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const camera = require('../dist/flight-view.js');
const territory = require('../dist/territory-detail.js');
const packet = require('../dist/shenzhen-meisha-buildings.json');
const terrain = require('../dist/terrain-data.json');
const survey = territory.surveys.find(row => row.name === 'shenzhen-meisha');

test('each Shenzhen finder centres its marker in portrait and landscape', () => {
  for (const place of territory.places.filter(row => row.group === 'Shenzhen')) {
    const [east, south] = place.point;
    const map = {x: 50 + east / 87, y: 50 + south / 58, zoom: 6, angle: 0};
    for (const [width, height] of [[1273, 418], [345, 473]]) {
      const view = camera.mapCamera({...map, zoom: 1, lift: 0}, 0, map, width, height, survey.groundBounds);
      const [x, y] = view.project(east, south);
      assert.ok(Math.hypot(x - width / 2, y - height / 2) < 0.001, place.name);
    }
  }
  assert.equal(camera.navigationBounds(50, 6, survey.groundBounds), camera.bounds);
});

test('Meisha relief and public spaces meet the north edge of the Hong Kong grid', () => {
  const context = vm.createContext({atob});
  for (const file of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors','road-mesh']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../dist', file + '.js'), 'utf8'), context);
  }
  const outdoors = vm.runInContext('HarbourOutdoors', context);
  const grid = outdoors.decodeGround(packet.ground);
  assert.deepEqual(packet.ground.frame, survey.groundBounds);
  assert.ok(Math.abs(grid.frame[3] * .022 - terrain.z0) < 1e-9);
  const edge = Buffer.from(terrain.cells, 'base64');
  for (let i = 0; i < grid.cols; i += 2) {
    const x = grid.x0 + i * grid.step;
    const col = Math.round((x - terrain.x0) / terrain.step);
    const shore = (edge[4 * col + 2] - 128) * 2;
    const height = grid.height(x, terrain.z0);
    if (shore <= 0) assert.ok(height < 0);
    else {
      const expected = .12 + .029 * edge.readUInt16LE(4 * col) * Math.min(1, shore / 32);
      assert.ok(Math.abs(height - expected) < .0016);
    }
  }
  const geometry = [];
  outdoors.buildPublicSpaces(geometry, grid, grid.height, packet.spaces);
  assert.ok(geometry.length > 0);
  for (let i = 0; i < geometry.length; i += 7) {
    assert.ok(Number.isFinite(geometry[i + 1]));
    assert.ok(geometry[i + 2] <= terrain.z0 + 1e-6);
  }
  const mesh = grid.mesh();
  assert.equal(mesh.indices.length, (grid.rows - 1) * (grid.cols - 1) * 6);
  assert.equal(mesh.vertices.length, grid.rows * grid.cols * 7);
  assert.ok(grid.rows * grid.cols < 65536);
  assert.ok(grid.height(12389 * .022, -18767 * .022) > 0);
});
