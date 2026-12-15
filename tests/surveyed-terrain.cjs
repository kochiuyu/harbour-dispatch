const test = require('node:test');
const assert = require('node:assert/strict');
const read = file => require('node:fs').readFileSync(__dirname+'/../dist/'+file);
const hash = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');

test('Surveyed Terrain is opt-in and isolated from the original Explorer ground', () => {
  const explorer = read('explore.html').toString();
  const card = explorer.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.match(card,/href="surveyed-terrain\/index.html\?lang=en"/);
  assert.doesNotMatch(card,/fetch\(|<iframe|<script src/);
  assert.equal(hash(explorer.replace(card,'')),'1c1ac38941e11da61e67ef6c269da23919b3fb1c56a6af3a83a4aa1b790b1a7c');
  assert.equal(hash(read('terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});

test('Sparse 5 m survey tiles exactly match the embedded comparison at each station', () => {
  const html = read('surveyed-terrain/index.html').toString();
  const offline = read('surveyed-terrain/Surveyed-Terrain.html').toString();
  const tiles = JSON.parse(offline.match(/embedded=(\{.*?\}),/)[1]);
  const meta = JSON.parse(html.match(/meta=(\{.*?\}),embedded=/)[1]);
  assert.deepEqual(Object.keys(tiles),['12SW22D','12SW23C','12SW23A','15SW1B']);
  let count = 0;
  for (const key in tiles) {
    const bytes = read('surveyed-terrain/'+key+'.bin');
    assert.deepEqual([bytes.length,hash(bytes)],meta[key]);
    assert.deepEqual(bytes,Buffer.from(tiles[key],'base64'));
    const seen = new Set();
    for(let i=0;i<bytes.length;i+=6){
      const station = bytes.readUInt16LE(i);
      assert.ok(station<150*120 && !seen.has(station));
      seen.add(station);
      count++;
    }
  }
  assert.equal(count,17909+14897);
  for(const view of [html,offline]){
    assert.match(view,/CEDD GEO DTM 2020/);
    assert.match(view,/20 Dec 2019 – 2 Feb 2020/);
    assert.match(view,/No substitute shown/);
  }
});

test('Mount Stenhouse preserves unsigned centimetres, signed differences and the beacon void', () => {
  const tile = read('surveyed-terrain/15SW1B.bin');
  assert.equal(hash(tile),'b23e84be98adc3c94bbee216595ae3e63b2c60ae0e6fb54b6eec6a680b4c7c68');
  let high=0, lowDelta=Infinity, highDelta=-Infinity, probe;
  for(let i=0;i<tile.length;i+=6){
    const key=tile.readUInt16LE(i), col=key%150, row=Math.floor(key/150);
    const h=tile.readUInt16LE(i+2), base=tile.readUInt16LE(i+4);
    assert.ok(col>=5 && col<145 && row>=5 && row<115);
    const dx=Math.abs(830752.5+col*5-831185.873), dy=Math.abs(805997.5-row*5-805901.227);
    assert.ok(Math.hypot(Math.max(0,dx-2.5),Math.max(0,dy-2.5))>60);
    if(h>32767) high++;
    lowDelta=Math.min(lowDelta,h-base);
    highDelta=Math.max(highDelta,h-base);
    if(row===39 && col===62) probe=[h,base];
  }
  assert.deepEqual([high,lowDelta,highDelta,probe],[678,-2247,4521,[32278,29308]]);
});
