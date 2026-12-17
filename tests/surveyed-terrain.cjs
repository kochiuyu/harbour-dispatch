const test = require('node:test');
const assert = require('node:assert/strict');
const read = file => require('node:fs').readFileSync(__dirname+'/../dist/'+file);
const hash = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');

test('Surveyed Terrain is opt-in and isolated from the original Explorer ground', () => {
  const explorer = require('./helpers/pre-museums.cjs').beforeTemple('host',read('explore.html'));
  const card = explorer.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.match(card,/href="surveyed-terrain\/index.html\?lang=en"/);
  assert.doesNotMatch(card,/fetch\(|<iframe|<script src/);
  assert.equal(hash(explorer.replace(card,'')),'ebb5d18e0fb25d2baba9f88ca1dbc5c1e1427a45eec6fd041316ccb6dfa319a5');
  assert.equal(hash(read('terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});

test('Sparse 5 m survey tiles exactly match the embedded comparison at each station', () => {
  const html = read('surveyed-terrain/index.html').toString();
  const offline = read('surveyed-terrain/Surveyed-Terrain.html').toString();
  const tiles = JSON.parse(offline.match(/embedded=(\{.*?\}),/)[1]);
  const meta = JSON.parse(html.match(/meta=(\{.*?\}),embedded=/)[1]);
  assert.deepEqual(Object.keys(tiles),['12SW22D','12SW23C','12SW23A','15SW1B','7NW24C','9SE25C','7SW7D','6NW25C','10SW16B','10SW11D','9SE17A','7SW7C','10SW16A','7SW25C','10SW11C','6NW25C-east']);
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
  assert.equal(count,17909+14897+6299+2444+2199+833+3295+2044+1519+655+581+188+1077+300);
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

test('Grassy Hill retains paired terrain, the beacon exclusion and both signs of relief', () => {
  const tile=read('surveyed-terrain/7NW24C.bin');
  assert.equal(hash(tile),'9de175511df383ff725ecc09795b0f60d101eed95523652b668f72e311fd259d');
  const deltas=[];
  let probe;
  for(let i=0;i<tile.length;i+=6){
    const k=tile.readUInt16LE(i), x=k%150, y=Math.floor(k/150);
    assert.ok(x>=10 && x<140 && y>=10 && y<110);
    const dx=Math.abs(834502.5+5*x-835135.797),dy=Math.abs(830597.5-5*y-830258.825);
    assert.ok(Math.hypot(Math.max(dx-2.5,0),Math.max(dy-2.5,0))>60);
    const h=tile.readUInt16LE(i+2),m=tile.readUInt16LE(i+4);
    assert.ok(Math.min(h,m)>36000 && Math.max(h,m)<65535);
    deltas.push(h-m);
    if(x===100 && y===39) probe=[h,m];
  }
  assert.deepEqual([deltas.length,Math.min(...deltas),Math.max(...deltas),probe],[6299,-1929,1691,[52990,54117]]);
});

test('Sunset Peak southeast keeps the historical comparison inside the screened collar', () => {
  const tile=read('surveyed-terrain/9SE25C.bin');
  assert.equal(hash(tile),'68682aeaf499f7b2560ea70de71d24ad3dd12a734b9da7968d46cc4c2c886c00');
  const deltas=[];
  let probe;
  for(let i=0;i<tile.length;i+=6){
    const k=tile.readUInt16LE(i), x=k%150, y=Math.floor(k/150);
    assert.ok(x>=10 && x<140 && y>=10 && y<110);
    const h=tile.readUInt16LE(i+2),m=tile.readUInt16LE(i+4);
    assert.ok(Math.min(h,m)>33000 && Math.max(h,m)<57000);
    deltas.push(h-m);
    if(x===35 && y===10) probe=[h,m];
  }
  assert.deepEqual([deltas.length,Math.min(...deltas),Math.max(...deltas),probe],[2444,-800,3854,[52099,49508]]);
  for(const file of ['index.html','Surveyed-Terrain.html']){
    const html=read('surveyed-terrain/'+file).toString();
    assert.match(html,/Parts of 15 of 3,253 catalogue sheets/);
    assert.match(html,/Default terrain unchanged/);
    assert.match(html,/Trail repair limits remain unverified/);
  }
});

for(const [site,key,digest,count,probe,low,high] of [
  ['10SW16A','10SW16A','c2f76963286c2112d14eb4e051cf28ef6c6536ef077ecdffc572a3fc087e717d',581,[4774,31696,31846],-496,2665],
  ['Shing Mun west','7SW7C','af2f1684e13da9fafc2693a388875a44a88a0df0d11a03000b3edc6e710a79d6',655,[11507,37002,35259],-646,2092],
  ['Shing Mun','7SW7D','2eb8475072b876254d76b0e83010305fa801af4ff975359b7bad15d1a182152a',2199,[5961,29629,29698],-2389,940],
  ['Tai Lam east','6NW25C-east','31fbe91c7d38c60f542d7330a12b7f1b8f770db67bc41245c51cd6c42cb9bb66',300,[6714,5649,6614],-1289,1667],
  ['Tai Lam','6NW25C','bc87f5c4d526b9f1ef60a1584975102cb0f03cfa4f302f81f0159f51b6ac1b0c',833,[3479,8429,5874],-252,3119],
  ["10SW16B", "10SW16B", "03b9920f41b0f86f66f1d2c2ecd67c263d992da56dd0c19bba664f5753abef41", 3295, [5315, 20441, 19065], -1629, 3988],
  ["10SW11D", "10SW11D", "4eadd6134b87fba428d77cff5f2b7a361a32ad232f345d740112d11203d412a6", 2044, [7252, 22004, 19517], -467, 4674],
  ["9SE17A", "9SE17A", "f71ab193869105807f4152e168d9a3aec272778e6d8213d91758593b97039e19", 1519, [8948, 36210, 34562], -423, 2813]
]){
  test(site+' keeps only the screened paired interior and both signs of relief',()=>{
    const tile=read('surveyed-terrain/'+key+'.bin'),deltas=[];
    assert.equal(hash(tile),digest);
    let witness;
    for(let i=0;i<tile.length;i+=6){
      const k=tile.readUInt16LE(i),a=tile.readUInt16LE(i+2),b=tile.readUInt16LE(i+4);
      deltas.push(a-b);
      if(k===probe[0])witness=[k,a,b];
    }
    assert.deepEqual([deltas.length,witness,Math.min(...deltas),Math.max(...deltas)],[count,probe,low,high]);
    for(const f of ['index.html','Surveyed-Terrain.html']){
      const html=read('surveyed-terrain/'+f).toString();
      assert.match(html,/10 sites · 54,240 paired points · Parts of 15 of 3,253 catalogue sheets/);
      assert.match(html,/keys:\['7SW7C'\].*line:76,probe:107,unsigned:true/);
      assert.doesNotMatch(html,/keys:\[[^\]]*(?:7SW7C.*7SW7D|7SW7D.*7SW7C)/);
    }
  });
}

test('Lion Rock northwest preserves all negative differences and excludes the drainage margin',()=>{
  const tile=read('surveyed-terrain/7SW25C.bin'), pairs=new Map(), differences=[];
  assert.equal(hash(tile),'9869993b3a1999429c153460255ca92b8d78278f4e33b92f63de901d7cc4e1c4');
  for(let j=0;j<tile.length;j+=6){
    const a=tile.readUInt16LE(j+2),b=tile.readUInt16LE(j+4);
    pairs.set(tile.readUInt16LE(j),[a,b]);
    differences.push(a-b);
  }
  assert.deepEqual([pairs.size,pairs.get(11273),Math.min(...differences),Math.max(...differences)],[188,[12546,13518],-1626,-548]);
  assert.equal(pairs.has(65*150+26),false);
});

test('Only the five Lantau North profiles show their park note in both editions',()=>{
  const {runInNewContext}=require('node:vm');
  const expected=['lantau-north-10sw16b','lantau-north-10sw11d','lantau-north-9se17a','lantau-north-10sw16a','lantau-north-10sw11c'];
  for(const page of ['index.html','Surveyed-Terrain.html']){
    const html=read('surveyed-terrain/'+page).toString();
    const slugs=runInNewContext(html.match(/const slugs=(\[.*?\]);/)[1]);
    const hidden=html.match(/\$\('northPark'\)\.hidden=([^;]+);/)[1];
    assert.ok(slugs.includes('lion-rock-northwest'));
    const visible=Array.from(slugs).filter((slug,selectedIndex)=>
      !runInNewContext(hidden,{slugs,sel:{selectedIndex}}));
    assert.deepEqual(visible.sort(),expected.slice().sort(),page);
  }
});

test('Lantau North 10SW11C retains its signed range and masked eastern margin',()=>{
  const tile=read('surveyed-terrain/10SW11C.bin'), pairs=new Map(), differences=[];
  assert.equal(hash(tile),'ea8234eba92d642cbea485ccebdbec78789dc09e0c99d00fc205117485a1f6fe');
  for(let j=0;j<tile.length;j+=6){
    const a=tile.readUInt16LE(j+2),b=tile.readUInt16LE(j+4);
    pairs.set(tile.readUInt16LE(j),[a,b]);
    differences.push(a-b);
  }
  assert.deepEqual([pairs.size,pairs.get(6683),Math.min(...differences),Math.max(...differences)],[1077,[45209,43135],-791,3869]);
  assert.equal(pairs.has(50*150+139),false);
});
