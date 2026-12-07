const test=require('node:test');
const assert=require('node:assert/strict');
const rec=require('../dist/recreation-sites.js');
const parks=require('../dist/urban-parks.js');
const library=require('../dist/central-library.js');
const art=require('../dist/statue-square-art.js');
const {phrase}=require('../dist/language.js');
const square='statue-square-gardens',memorial='the-cenotaph';
const hall='hong-kong-central-library',pitch='causeway-bay-sports-ground';
const rings=(site,kind)=>rec.data[site].areas.filter(([k])=>k===kind).map(([,r])=>r[0]);

test('the two gardens and separate memorial keep their own pools, lawns and level monument anchors',()=>{
  const halves=rings(square,'square-paving');
  assert.equal(halves.length,2);
  assert.equal(rings(square,'square-basin').length,7);
  assert.equal(rings(square,'square-canopy').length,5);
  assert.equal(rings(memorial,'square-lawn').length,4);
  const medianZ=ring=>ring.reduce((s,p)=>s+p[1],0)/ring.length;
  assert.ok(Math.abs(medianZ(halves[0])-medianZ(halves[1]))>50);
  for(const [key,id] of [[square,'sir-thomas-jackson'],[memorial,'cenotaph']]){
    const location=art.sites[id].anchor,mapped=rec.data[key].points[0][1],anchored=[];
    assert.ok(Math.hypot(location[0]-mapped[0],location[1]-mapped[1])<1);
    parks.parkLandmarks(key,rec.data[key],(points,ink,lift,anchor)=>{
      assert.ok(points.flat().every(Number.isFinite));
      if(anchor)anchored.push(anchor);
    });
    assert.ok(anchored.length>100&&anchored.every(p=>p===location));
  }
});

test('Causeway Bay has a grass football configuration and five parallel sprint lanes beside the library',()=>{
  const ground=rings(pitch,'grass-football')[0],track=rings(pitch,'sprint-track')[0];
  assert.equal(ground.length,5);
  const {length,width}=rec.fieldFrame(ground);
  assert.ok(length>=95&&length<=102&&width>=63&&width<=66);
  const lanes=rec.data[pitch].lines.filter(([k])=>k==='lane-paint').map(([,p])=>p);
  assert.equal(lanes.length,6);
  assert.deepEqual(lanes[0],[track[0],track[3]]);
  assert.deepEqual(lanes.at(-1),[track[1],track[2]]);
  for(const [[x,z],[X,Z]] of lanes)assert.ok(Math.hypot(X-x,Z-z)>115);
  assert.ok(rec.data[hall].bounds[0]<rec.data[pitch].bounds[0]);
});

test('the library chart, hall and open terrace correspond to both survey roofs',()=>{
  const {building}=rec.data[hall],mapped=[];
  for(const [part,h] of [['hall',52],['podium',7.6]]){
    const points=building[part].flat(),mean=k=>points.reduce((s,p)=>s+p[k],0)/points.length;
    assert.equal(library.match(mean(0),mean(1),h),part);
  }
  assert.equal(library.match(-1526,17197,35),null);
  assert.equal(building.podium.length,2);
  library.chart(building,(rs,fill,part)=>{
    assert.ok(rs.every(r=>r.length>=3&&r.flat().every(Number.isFinite)));
    mapped.push(part);
  });
  assert.deepEqual(mapped,['podium','hall','crown','fountain','fountain','fountain']);
  const faceHeights=[];
  library.draw('hall',building.hall,points=>{assert.ok(points.flat().every(Number.isFinite));faceHeights.push(...points.map(p=>p[1]))},()=>{});
  assert.equal(Math.max(...faceHeights),52);
});

test('both neighbourhoods have translated names, notes and linked destinations',()=>{
  for(const key of [square,memorial,hall,pitch,'sir-thomas-jackson-statue']){
    const {name,detail}=rec.sites.find(s=>s.id===key);
    for(const lang of ['zh-HK','zh-CN']){
      assert.match(phrase(name,lang),/[\u3400-\u9fff]/u);
      assert.match(phrase(detail,lang),/[\u3400-\u9fff]/u);
    }
  }
  assert.ok(rec.guides.find(([k])=>k===square)[1].includes(memorial));
  assert.ok(rec.guides.find(([k])=>k===hall)[1].includes(pitch));
});
