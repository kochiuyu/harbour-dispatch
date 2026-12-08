const test=require('node:test');
const assert=require('node:assert/strict');
const site=require('../dist/southern-parks.js');
const raw=require('../dist/southern-park-data.js');
const key='ap-lei-chau-wind-tower-park';

test('Wind Tower bookmark frames the mapped tower and retains its promenade context',()=>{
  const bookmark=site.sites.find(s=>s.id===key);
  const [x,z]=bookmark.point;
  // Shoot through the actual mapped footprint rather than aiming at a nearby path.
  let inside=false;
  for(let i=1;i<raw.tower.length;i++){
    const [a,b]=raw.tower[i-1],[c,d]=raw.tower[i];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside;
  }
  assert.ok(inside);
  assert.ok(bookmark.lookHeight>0&&bookmark.lookHeight<15);
  assert.ok(bookmark.detailZoom>30&&bookmark.zoom<=40);
  assert.ok(raw.sites[key].lines.filter(([kind])=>kind==='garden-path').length>=4);
});
test('the open louvres have a front in elevation and an edge in plan on both sides of the tower',()=>{
  const faces=[];
  // Stub bar(): only structurally modelled faces, not line primitives.
  site.fixtures(key,raw.sites[key],(face,ink)=>faces.push({face,ink}),()=>{});
  const slats=faces.filter(({ink})=>['#a08773','#8d7568'].includes(ink));
  assert.deepEqual(new Set(slats.map(s=>s.ink)),new Set(['#a08773','#8d7568']));
  for(const {face} of slats){
    assert.ok(face.flat().every(Number.isFinite));
    const [a,b,c]=face;
    assert.ok(c[1]-b[1]>.20 && c[1]-b[1]<.65);
    assert.ok(Math.hypot(c[0]-b[0],c[2]-b[2])>.1);
    assert.equal(a[1],b[1]);
  }
  assert.ok(Math.max(...slats.map(s=>s.face[2][1]))>20);
});
