const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const dist=path.join(__dirname,'../dist');
const detail=require('../dist/territory-detail.js');
const marine=require('../dist/marine-data.js');
const {stations}=require('../dist/mtr-data.js');
const {landmarks}=require('../dist/station-areas.js');
const {phrase}=require('../dist/language.js');
const sights=require('../dist/sights.js');
const terrain=require('../dist/terrain-data.json');

function roofCount(packet){
  let count=0;
  for(const tile of packet.tiles)for(const layer of ['skyline','detail']){
    if(!tile[layer])continue;
    const data=Buffer.from(tile[layer],'base64');
    for(let at=0;at<data.length;){
      const rings=data.readInt16LE(at+4),points=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
      at+=10+2*rings+4*points+2*indices;
      count++;
    }
  }
  return count;
}
function roofPoints(packet){
  const points=[];
  for(const tile of packet.tiles)for(const layer of ['skyline','detail']){
    if(!tile[layer])continue;
    const data=Buffer.from(tile[layer],'base64');
    for(let at=0;at<data.length;){
      const rings=data.readInt16LE(at+4),pointsN=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
      at+=10+2*rings;
      points.push([data.readInt16LE(at),data.readInt16LE(at+2)]);
      at+=4*pointsN+2*indices;
    }
  }
  return points;
}
const near=(points,x,z,r)=>points.some(([a,b])=>(a-x)**2+(b-z)**2<=r*r);
const latin=/[A-Za-z]{4}/;

test('surveyed territory packets stay inside their frames and match the bake manifest',()=>{
  const expected=['peak','ocean-park','ngong-ping','lo-wu','sai-kung','tseung-kwan-o','stanley','lamma','cheung-chau','tung-ping-chau','hebe-haven','gold-coast','hung-shui-kiu','sham-tseng','shau-kei-wan','siu-sai-wan','shenzhen-lo-wu','shenzhen-futian','shenzhen-luohu','shenzhen-nanshan','shenzhen-qianhai','mai-po'];
  assert.deepEqual(detail.surveys.map(survey=>survey.name),expected);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  for(const survey of detail.surveys){
    const packet=require(path.join(dist,survey.name+'-buildings.json'));
    assert.equal(roofCount(packet),survey.roofs);
    assert.ok(survey.roofs>=(survey.name==='mai-po'?3:12),survey.name);
    assert.equal(packet.spaces.paths.filter(([kind])=>kind==='path').length,survey.paths);
    assert.equal(packet.spaces.areas.filter(([kind])=>kind==='pier').length,survey.piers);
    assert.equal(packet.spaces.areas.filter(([kind])=>kind==='park').length,survey.parks);
    if(survey.name.startsWith('shenzhen-')){
      assert.match(packet.source,/OpenStreetMap/);
      assert.match(packet.source,/not an official Shenzhen or border product/i);
      assert.doesNotMatch(packet.source,/Lands Department/);
    }else assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const loaded=outdoors.surveys.find(item=>item.name===survey.name);
    assert.equal(JSON.stringify(loaded.bounds),JSON.stringify(survey.bounds));
    const [left,top,right,bottom]=survey.bounds;
    for(const tile of packet.tiles){
      const [l,t,r,b]=tile.bounds;
      assert.ok(l>=left&&t>=top&&r<=right&&b<=bottom,survey.name);
    }
  }
  for(const anchor of detail.anchors){
    const packet=require(path.join(dist,anchor.survey+'-buildings.json'));
    assert.ok(near(roofPoints(packet),anchor.point[0],anchor.point[1],anchor.radius),anchor.survey);
  }
});

test('new places keep both Chinese scripts in step with the English detail',()=>{
  assert.ok(detail.places.length>=8);
  const names=new Set();
  for(const place of detail.places){
    assert.ok(!names.has(place.name),place.name);
    names.add(place.name);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.notEqual(place.hk,place.detail);
    assert.notEqual(place.cn,place.detail);
    assert.doesNotMatch(place.hk,latin);
    assert.doesNotMatch(place.cn,latin);
    assert.notEqual(phrase(place.name,'zh-HK'),place.name);
    assert.notEqual(phrase(place.name,'zh-CN'),place.name);
    const survey=detail.surveys.find(item=>item.bounds[0]<=place.point[0]&&place.point[0]<=item.bounds[2]
      &&item.bounds[1]<=place.point[1]&&place.point[1]<=item.bounds[3]);
    assert.ok(survey,place.name);
    const packet=require(path.join(dist,survey.name+'-buildings.json'));
    assert.ok(near(roofPoints(packet),place.point[0],place.point[1],850),place.name);
  }
  for(const id of ['the-peak','ocean-park','ngong-ping']){
    assert.ok(detail.blurbs.includes(id));
    const text=sights.places[id].detail;
    assert.match(text,/Surveyed (village )?roofs/);
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(text,lang),text);
  }
});

test('Lo Wu gains surveyed roofs without new border claims or ferry routes',()=>{
  const real=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),real);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',real);
  const note=outdoors.places['outdoor-lo-wu'].detail;
  assert.match(note,/Surveyed roofs stand beside Lo Wu Station/);
  assert.match(note,/Shenzhen River/);
  assert.doesNotMatch(note,/checkpoint|immigration|customs|procedure/i);
  for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(note,lang),note);
  const packet=require('../dist/lo-wu-buildings.json');
  assert.ok(near(roofPoints(packet),stations.LOW.point[0],stations.LOW.point[1],1100));
  assert.ok(landmarks.LOW.length>=1&&landmarks.LOW.length<=8);
  for(const building of landmarks.LOW){
    assert.ok(Math.hypot(building.point[0]-stations.LOW.point[0],building.point[1]-stations.LOW.point[1])<=502);
    assert.equal(phrase(building.en,'zh-HK'),building.hk);
    assert.equal(phrase(building.en,'zh-CN'),building.cn);
  }
  assert.deepEqual(Object.keys(marine.ferries).sort(),['central-star','north-point-ferry','tolo-kaito','wan-chai-star']);
  assert.equal(marine.facilities['gold-coast'].length,5);
  assert.equal(marine.facilities['hebe-haven'].length,23);
  assert.equal(marine.facilities['tung-ping-chau'].length,1);
  assert.equal(marine.facilities['ma-liu-shui'].length,2);
});

test('the campus mesh, simulated labels and closed Explore control stay as they are',()=>{
  assert.ok(terrain.toloShores.pakShekKok>400);
  assert.ok(terrain.toloShores.taiPo>2000);
  const campus=[];
  const data=Buffer.from(terrain.buildings,'base64');
  for(let at=0;at<data.length;){
    const rings=data.readInt16LE(at+4),pointsN=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
    at+=10+2*rings;
    campus.push([data.readInt16LE(at),data.readInt16LE(at+2)]);
    at+=4*pointsN+2*indices;
  }
  assert.ok(near(campus,694,962,120));
  assert.deepEqual(stations.UNI.exits.map(exit=>exit[0]),['A','B','C','D']);
  assert.deepEqual(stations.SHT.exits.map(exit=>exit[0]),['A1','A2','A3','A4','B']);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  const play=fs.readFileSync(path.join(dist,'play.js'),'utf8');
  assert.match(index,/Traffic, aircraft and timings in these views are simulated/);
  assert.match(index,/illustrative/i);
  assert.doesNotMatch(index,/Regulatory Sandbox|Sandbox X|Cap\. 448G|Our Hong Kong Foundation/);
  assert.match(play,/camera:'follow'/);
  assert.match(index,/<details class="explore-hong-kong" id="explore-hong-kong">/);
  assert.doesNotMatch(index,/<details class="explore-hong-kong"[^>]*\sopen/);
  assert.match(detail.skipped.bus,/not baked/);
  assert.match(detail.skipped.victoriaHarbour,/already/);
  assert.match(detail.skipped.unmodelledKaito,/not added/);
});

test('Mai Po keeps a tight reserve window with sourced names and no giant stock park',()=>{
  const place=detail.places.find(row=>row.name==='Mai Po Nature Reserve');
  assert.ok(place);
  assert.equal(phrase('Mai Po Nature Reserve','zh-HK'),'米埔自然護理區');
  assert.equal(phrase('Mai Po Nature Reserve','zh-CN'),'米埔自然护理区');
  assert.equal(phrase(place.detail,'zh-HK'),place.hk);
  assert.equal(phrase(place.detail,'zh-CN'),place.cn);
  assert.match(place.detail,/ponds and wetland/);
  const survey=detail.surveys.find(row=>row.name==='mai-po');
  assert.ok(survey.roofs>=3&&survey.roofs<=12);
  assert.equal(survey.parks,0);
  const packet=require('../dist/mai-po-buildings.json');
  assert.match(packet.source,/Lands Department/);
  assert.match(packet.source,/landsd_rcd_1637211194312_35158/);
  assert.match(packet.spaces.source,/OpenStreetMap/);
  const kinds=packet.spaces.areas.map(([kind])=>kind);
  assert.ok(kinds.includes('reserve'));
  assert.ok(kinds.includes('water')||kinds.includes('wetland'));
  assert.ok(kinds.includes('hide'));
  assert.equal(kinds.filter(kind=>kind==='park').length,0);
  assert.ok(near(roofPoints(packet),-16735,-5832,80),'education centre');
  assert.ok(near(roofPoints(packet),-15985,-6657,120),'field studies centre');
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/id="offline-mai-po"/);
  assert.match(index,/mai-po-buildings\.json\?v=[0-9a-f]{12}/);
});
