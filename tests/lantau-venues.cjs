const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const venues=require('../dist/lantau-venues.js');
const recreation=require('../dist/recreation-sites.js');
const {phrase}=require('../dist/language.js');
const dist=path.join(__dirname,'../dist');

test('the Discovery Bay overlay replaces just the course fill and survives the offline build',()=>{
  const packet=require('../dist/discovery-bay-buildings.json');
  const hidden=packet.spaces.areas.filter(([kind,rings])=>venues.isGolfSurface(kind,rings));
  assert.equal(hidden.length,1);
  for(const site of venues.golf){
    assert.ok(recreation.sites.includes(site));
    assert.ok(site.point[0]>=-21950&&site.point[0]<=-19262&&site.point[1]>=15975&&site.point[1]<=17063);
  }
  const [,stops,source]=recreation.guides.find(([id])=>id===venues.golf[0].id);
  assert.deepEqual(stops,venues.golf.slice(1).map(site=>site.id));
  assert.equal(source,venues.scorecard);
  const image=fs.readFileSync(path.join(dist,'discovery-bay-golf.webp'));
  assert.equal(image.toString('ascii',12,16),'VP8X');
  assert.ok(image[20]&16);
  assert.deepEqual([image.readUIntLE(24,3)+1,image.readUIntLE(27,3)+1],[2688,1088]);
  const html=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  assert.ok(html.includes('data:image/webp;base64,'+image.toString('base64')));
  for(const site of [...venues.golf,venues.cargo])for(const field of ['name','detail'])
    for(const lang of ['zh-HK','zh-CN'])assert.match(phrase(site[field],lang),/[\u3400-\u9fff]/);
});

test('the Cathay exterior shares one ground plane, reaches the surveyed roof and draws in both views',()=>{
  const park=recreation.data[venues.cargo.id],faces=[];
  const floor=recreation.waterfrontFloor(park,()=>.2);
  assert.equal(floor(-630,330),.2);
  recreation.fixtures(venues.cargo.id,park,(points,ink,lift,anchor)=>{
    assert.deepEqual(anchor,venues.cargo.point);
    assert.ok(points.every(p=>p.length===3&&p.every(Number.isFinite)));
    faces.push(points);
  });
  const all=faces.flat();
  assert.ok(faces.length>100);
  assert.equal(Math.max(...all.map(p=>p[1])),37.9);
  for(const [x,z] of venues.ring)assert.ok(all.some(p=>p[0]===x&&p[2]===z));
  assert.equal(park.chartRoof,true);
});
