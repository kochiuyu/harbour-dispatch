const test = require('node:test');
const assert = require('node:assert/strict');
const art = require('../dist/urban-parks.js');
const view = require('../dist/flight-view.js');
const messages = new Map(require('../dist/zh.js').map(([en, hk, cn]) => [en, [hk, cn]]));

test('all seven park close-ups contain mapped facilities, pedestrian paths and LCSD trees', () => {
  assert.deepEqual(Object.keys(art.data).sort(), Object.keys(art.parks).sort());
  for (const [key, park] of Object.entries(art.data)) {
    const [west, north, east, south] = park.bounds;
    assert.ok(park.areas.some(([kind]) => kind === 'boundary'), key);
    if (!['jordan-valley','kowloon-tsai'].includes(key)) assert.ok(park.areas.some(([kind]) => kind === 'water'), key);
    assert.ok(park.lines.filter(([kind]) => kind === 'path').length > 20, key);
    assert.ok(park.trees.length > 200, key);
    for (const [x, z, species] of park.trees) {
      assert.ok(x >= west && x <= east && z >= north && z <= south, key);
      assert.ok(['fig','conifer','palm','broadleaf'].includes(species));
    }
    for (const [kind] of park.areas) assert.ok(art.styles[kind], kind);
  }
});

test('Victoria Park has playable court outlines, an open tiered stand and the model boat basin', () => {
  const surfaces = art.data.victoria.areas;
  for (const [sport, count, lines] of [['tennis', 14, 7], ['soccer', 6, 5]]) {
    const courts = surfaces.filter(([kind]) => kind === sport);
    assert.equal(courts.length, count);
    for (const [, [shell]] of courts) assert.equal(art.courtLines(sport, shell).length, lines);
  }
  assert.equal(surfaces.filter(([kind]) => kind === 'boat-pond').length, 1);
  const [, rings] = surfaces.find(([kind]) => kind === 'stands');
  assert.equal(rings.length, 2);
  const heights = new Set();
  art.standModel(rings, 13, points => {
    for (const [x, y, z] of points) {
      assert.ok(Number.isFinite(x) && Number.isFinite(z) && y >= 0 && y <= 13);
      assert.ok(Math.hypot(x + 1527, z - 16869) > 8, 'court centre must stay open');
      heights.add(y);
    }
  });
  assert.ok(heights.size >= 8);
});

test('Kowloon preserves islands and positions its flamingo flock on Bird Lake', () => {
  const areas = art.data.kowloon.areas;
  assert.ok(areas.some(([kind, rings]) => kind === 'water' && rings.length > 1));
  assert.equal(areas.filter(([kind]) => kind === 'pool').length, 4);
  const [, rings] = areas.find(([kind]) => kind === 'bird-lake');
  function contains(ring, x, z) {
    let hit = false;
    for (let i = 1; i < ring.length; i++) {
      const [x1,z1] = ring[i-1], [x2,z2] = ring[i];
      if ((z1 > z) !== (z2 > z) && x < (x2-x1)*(z-z1)/(z2-z1)+x1) hit = !hit;
    }
    return hit;
  }
  let bodies = 0;
  const placed = art.birds(rings, (face, colour) => {
    if (colour !== '#edb4ad') return;
    const center = axis => face.reduce((sum, pt) => sum + pt[axis], 0) / face.length;
    assert.ok(contains(rings[0], center(0), center(2)));
    bodies++;
  });
  assert.equal(placed, 14);
  assert.equal(bodies, placed);
});

test('Victoria retains its closed running track and the statue between the hard courts', () => {
  const park = art.data.victoria;
  const tracks = park.lines.filter(([kind]) => kind === 'jogging');
  assert.equal(tracks.length, 1);
  const ring = tracks[0][1];
  assert.deepEqual(ring[0], ring.at(-1));
  const length = ring.slice(1).reduce((sum, [x,z], i) => sum + Math.hypot(x-ring[i][0],z-ring[i][1]), 0);
  assert.ok(length > 610 && length < 635, 'mapped loop is approximately 625 m');
  const [, position] = park.points.find(([kind]) => kind === 'statue');
  assert.deepEqual(art.places.find(p => p.id === 'park-victoria-statue').point, position);
  assert.notEqual(art.styles.soccer[0], art.styles.lawn[0]);
  assert.equal(park.areas.filter(([kind]) => kind === 'playground').length, 4);
});

test('Kowloon has distinct aviary and pond geometry and keeps Discovery Playground clear of court markings', () => {
  const park = art.data.kowloon;
  const area = kind => park.areas.find(([type]) => type === kind);
  for (const kind of ['aviary','aviary-pavilion','upper-pond','lower-pond','bird-lake','playground']) assert.ok(area(kind), kind);
  assert.ok(art.styles['upper-pond'][1] > art.styles['lower-pond'][1]);
  assert.equal(park.areas.filter(([kind]) => kind === 'soccer').length, 1);
  assert.deepEqual(art.courtLines('playground', area('playground')[1][0]), []);
  for (const key of ['victoria','kowloon']) {
    let count = 0;
    art.parkLandmarks(key, art.data[key], face => {
      assert.ok(face.flat().every(Number.isFinite));
      count++;
    });
    assert.ok(count > 50);
  }
});

test('all twenty-two close-ups have translated labels and park chart zoom leaves normal map limits intact', () => {
  assert.equal(new Set(art.places.map(place => place.id)).size, 22);
  for (const place of art.places) {
    assert.ok(messages.get(place.name)?.every(Boolean), place.name);
    assert.ok(messages.get(place.detail)?.every(Boolean), place.detail);
    assert.ok(place.zoom > view.maxChartZoom && place.detailZoom <= view.maxLandmarkZoom);
  }
  assert.equal(view.nextZoom(8, 1, false), 8);
  assert.equal(view.nextZoom(8, 1, false, false, true), 10);
  assert.equal(view.nextZoom(40, 1, false, false, true), 40);
});

test('Jordan Valley has a mapped outdoor racing circuit and two distinct lawn loops', () => {
  const park = art.data['jordan-valley'];
  assert.equal(park.areas.filter(([k]) => k === 'lawn').length, 2);
  assert.ok(park.lines.filter(([k]) => k === 'jog').length >= 2);
  assert.equal(park.areas.filter(([k]) => k === 'track').length, 0);
  assert.equal(park.areas.filter(([k]) => k === 'rc-apron').length, 1);
  assert.ok(park.lines.filter(([k]) => k === 'rc-lane').length >= 8);
  assert.ok(park.lines.some(([k]) => k === 'rc-kerb'));
  assert.ok(park.lines.filter(([k]) => k === 'rc-stripe').length > 20);
  for (const k of ['rc-hall','rc-stand']) {
    const [, [ring]] = park.areas.find(([kind]) => k === kind);
    const faces = [];
    art.parkStructure(k, ring, p => faces.push(p));
    assert.ok(faces.length >= 15, k);
  }
});

test('Yamen walls and roofs respect the seven footprints and leave both courtyards open', () => {
  const park = art.data['walled-city'];
  const buildings = park.areas.filter(([k]) => k.startsWith('yamen-'));
  assert.equal(buildings.length, 7);
  assert.equal(buildings.filter(([k]) => k === 'yamen-hall').length, 3);
  assert.ok(art.isYamenSurveyBlock(-1439.625,11416.75,7.2));
  assert.equal(art.isYamenSurveyBlock(-1439.625,11416.75,12), false);
  const inside = (x,z,ring) => ring.slice(1).reduce((hit,[u,v],i) => {
    const [a,b]=ring[i];
    return (v>z)!==(b>z) && x<(a-u)*(z-v)/(b-v)+u ? !hit : hit;
  }, false);
  for(const [kind,[ring]] of buildings) {
    for(const [x,z] of [[-1447,11390],[-1442,11411]]) assert.equal(inside(x,z,ring), false);
    let roof = 0;
    art.parkStructure(kind,ring,face => {
      assert.ok(face.flat().every(Number.isFinite));
      const mid = i => face.reduce((s,p)=>s+p[i],0)/face.length;
      if(mid(1)>3 && inside(mid(0),mid(2),ring))roof++;
    });
    assert.ok(roof>=4);
  }
  for(const k of ['chess-garden','south-gate']){
    const [, [ring]] = park.areas.find(([kind]) => kind === k);
    let count=0;
    art.parkStructure(k,ring,face=>{count++;assert.ok(face.every(p=>p[1]<.5));});
    assert.ok(count>15,k);
  }
});

test('Kowloon Tsai stadium has an open eight-lane oval, distinct pitch surfaces and two outdoor pools', () => {
  const park = art.data['kowloon-tsai'];
  assert.equal(park.areas.find(([kind])=>kind==='athletics')[1].length,2);
  assert.equal(park.lines.filter(([kind])=>kind==='lane-paint').length,7);
  for(const k of ['turf-soccer','hard-soccer','soccer']){
    const pitches=park.areas.filter(([kind])=>kind===k);
    assert.equal(pitches.length,2,k);
    for(const [, [ring]] of pitches)assert.ok(art.courtLines(k,ring).length>=5);
  }
  assert.equal(park.areas.filter(([kind])=>kind==='pool').length,2);
});
