const test = require('node:test');
const assert = require('node:assert/strict');
const packet = require('../dist/terrain-data.json');
const cells = Buffer.from(packet.cells, 'base64');

function sample(row, col) {
  const offset = (row * packet.cols + col) * 4;
  const metres = cells.readUInt16LE(offset);
  const shore = (cells[offset + 2] - 128) * 2;
  const cover = cells[offset + 3];
  const drawn = shore > 0 ? Math.min(1, shore / 32) : 0;
  return {metres, shore, cover, relief: metres * drawn};
}

test('south-island elevation needles are not extruded as land', () => {
  // Mapzen needles on the Ocean Park–Stanley coast, in grid row/column.
  // The Chung Hom Kok pair is the sea wall toward Round Island.
  const wall = [sample(419, 435), sample(420, 435)];
  assert.ok(wall[0].relief < 40, 'Chung Hom Kok needle ' + wall[0].metres);
  assert.equal(wall[1].cover, 80);
  assert.ok(wall[1].shore <= 0 && wall[1].metres === 0, 'water column base stays sea');
  for (const [row, col] of [[406, 433], [406, 432], [406, 434], [421, 477], [426, 481], [426, 482]]) {
    const cell = sample(row, col);
    assert.equal(cell.cover, 80);
    assert.ok(cell.shore <= 0 && cell.metres === 0, row + ',' + col + ' still rises from the sea');
  }
  assert.ok(sample(421, 478).relief < 40, 'Cape D\'Aguilar needle');
  assert.ok(sample(451, 458).relief < 40, 'Stanley peninsula needle');
  let highest = 0;
  for (let row = 390; row <= 460; row++) {
    for (let col = 360; col <= 500; col++) highest = Math.max(highest, sample(row, col).relief);
  }
  // Violet Hill's sampled ridge stays. The 2 km needles do not.
  assert.ok(highest < 430, 'south coast relief ' + highest);
  assert.equal(sample(390, 440).metres, 409);
});

test('removing coastal needles leaves the surveyed summits in place', () => {
  let highest = 0;
  for (let offset = 0; offset < cells.length; offset += 4) highest = Math.max(highest, cells.readUInt16LE(offset));
  assert.equal(highest, 943);
  assert.equal(sample(212, 363).metres, 943);
});
