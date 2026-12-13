'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const load=name=>readFileSync(path.resolve(__dirname,'..',name));
const hash=content=>createHash('sha256').update(content).digest('hex');

test('Tai Mo Shan summit gets breathing room without changing terrain or the 2D place',()=>{
  const {places}=require('../dist/territory-detail');
  const park=places.find(p=>p.name==='Tai Mo Shan Country Park');
  assert.deepEqual({point:park.point,bearing:park.bearing,tilt:park.tilt,detailZoom:park.detailZoom,groundMetres:park.groundMetres},
    {point:[-10080,3335],bearing:60,tilt:76,detailZoom:4.2,groundMetres:490});
  assert.equal(places.find(p=>p.name==='Shing Mun Country Park').tilt,80);
  assert.equal(places.find(p=>p.name==='Tai Lam Country Park').tilt,73);
  const raw=require('./helpers/pre-kiu-tsui-tide-note.cjs').registry(require('./helpers/pre-shek-o-frame.cjs')(load('dist/territory-detail.js')));
  const pose=/("name":"Tai Mo Shan Country Park"[^{}]*?"tilt":)76(?=,)/g;
  assert.equal([...raw.matchAll(pose)].length,1);
  assert.equal(hash(raw.replace(pose,(_,prefix)=>prefix+'73')),
    '0e730c3e5e58834992a1542fa4c9cc1e36303aff509403755d1c5d156632a0da');
  const generator=load('bake_detail.py').toString();
  assert.match(generator,/dict\(id="tai-mo-shan",[^\n]*\n[^\n]*\n[^\n]*bearing=60, detail_zoom=4\.2, camera_tilt=76,/);
  assert.equal(hash(load('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash(require('./helpers/pre-moonlit.cjs').restore('dist/harbour-orbit.js',load('dist/harbour-orbit.js'))),'fb56d3a6da5df8b8edda5cabbf75adb6209677011ffd9520ea6f0ce56578748d');
});
