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
  const expected=['peak','ocean-park','ngong-ping','lo-wu','sai-kung','tseung-kwan-o','stanley','lamma','cheung-chau','tung-ping-chau','hebe-haven','gold-coast','hung-shui-kiu','sham-tseng','shau-kei-wan','siu-sai-wan','shenzhen-lo-wu','shenzhen-futian','shenzhen-luohu','shenzhen-nanshan','shenzhen-qianhai','yat-tung','repulse-bay'];
  assert.deepEqual(detail.surveys.map(survey=>survey.name),expected);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  for(const survey of detail.surveys){
    const packet=require(path.join(dist,survey.name+'-buildings.json'));
    assert.equal(roofCount(packet),survey.roofs);
    assert.ok(survey.roofs>=12,survey.name);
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

test('Yat Tung Estate is a lazy Lands window on Lantau, outside the Tung Chung station circle',()=>{
  const survey=detail.surveys.find(row=>row.name==='yat-tung');
  assert.ok(survey);
  const place=detail.places.find(row=>row.name==='Yat Tung Estate');
  assert.equal(place.group,'Outlying islands');
  assert.equal(phrase('Yat Tung Estate','zh-HK'),'逸東邨');
  assert.equal(phrase('Yat Tung Estate','zh-CN'),'逸东邨');
  assert.equal('逸東邨'.codePointAt(2), 0x90A8);
  assert.equal('逸东邨'.codePointAt(2), 0x90A8);
  assert.match(place.hk,/逸東邨/);
  assert.match(place.cn,/逸东邨/);
  assert.doesNotMatch(place.hk,/[\u90ad\u90b8]/);
  assert.doesNotMatch(place.cn,/[\u90ad\u90b8村]/);
  assert.match(place.detail,/Surveyed roofs fill Yat Tung Estate/);
  const packet=require('../dist/yat-tung-buildings.json');
  assert.match(packet.source,/Lands Department/);
  assert.match(packet.spaces.source,/OpenStreetMap/);
  const [x,z]=stations.TUC.point;
  const [left,top,right,bottom]=survey.bounds;
  for(const [a,b] of [[left,top],[right,top],[left,bottom],[right,bottom]]){
    assert.ok(Math.hypot(a-x,b-z)>500,'window stays outside the Tung Chung station circle');
  }
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/id="offline-yat-tung"/);
  assert.match(index,/yat-tung-buildings\.json\?v=[0-9a-f]{12}/);
  assert.equal(Object.keys(stations).length,98);
});

test('Repulse Bay is a lazy south-coast window with the swimming beach and one finder label',()=>{
  const survey=detail.surveys.find(row=>row.name==='repulse-bay');
  assert.ok(survey);
  assert.equal(survey.roofs,353);
  assert.equal(survey.paths,47);
  assert.equal(survey.piers,3);
  assert.equal(survey.parks,2);
  const place=detail.places.find(row=>row.name==='Repulse Bay');
  assert.equal(place.group,'Hong Kong Island');
  assert.equal(place.bearing,175);
  assert.equal(phrase('Repulse Bay','zh-HK'),'淺水灣');
  assert.equal(phrase('Repulse Bay','zh-CN'),'浅水湾');
  assert.match(place.hk,/淺水灣/);
  assert.match(place.cn,/浅水湾/);
  assert.match(place.detail,/Surveyed roofs fill Repulse Bay/);
  for(const banned of ['The Pulse','The Repulse Bay','South Bay Garden','Tin Hau and Kwun Yim Statues']){
    assert.equal(detail.places.some(row=>row.name===banned),false,banned);
  }
  const packet=require('../dist/repulse-bay-buildings.json');
  assert.match(packet.source,/Lands Department/);
  assert.match(packet.source,/landsd_rcd_1637211194312_35158/);
  assert.match(packet.spaces.source,/OpenStreetMap/);
  const beaches=packet.spaces.areas.filter(([kind])=>kind==='beach');
  assert.equal(beaches.length,1);
  const ringArea=ring=>{
    let sum=0;
    for(let i=0;i<ring.length;i++){
      const q=ring[(i+1)%ring.length];
      sum+=ring[i][0]*q[1]-q[0]*ring[i][1];
    }
    return Math.abs(sum)/2;
  };
  // natural=beach (way 155997180) is about 39,000 m². The beach_resort outline is much larger.
  assert.ok(ringArea(beaches[0][1][0])>30000&&ringArea(beaches[0][1][0])<50000);
  for(const [kind,rings] of packet.spaces.areas){
    if(kind==='park')assert.ok(ringArea(rings[0])<20000,'country park and golf stay out of the park fill');
  }
  const [px,pz]=place.point;
  assert.ok(beaches[0][1][0].some(([x,z])=>Math.hypot(x-px,z-pz)<450),'beach meets the suburb label');
  assert.ok(survey.paths>=8&&survey.piers>=1&&survey.parks>=1);
  const ocean=detail.surveys.find(row=>row.name==='ocean-park');
  const stanley=detail.surveys.find(row=>row.name==='stanley');
  const overlaps=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
  assert.equal(overlaps(survey.bounds,ocean.bounds),false);
  assert.equal(overlaps(survey.bounds,stanley.bounds),false);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/id="offline-repulse-bay"/);
  assert.match(index,/repulse-bay-buildings\.json\?v=[0-9a-f]{12}/);
  const bake=fs.readFileSync(path.join(__dirname,'../bake_detail.py'),'utf8');
  assert.match(bake,/id="repulse-bay"[\s\S]*?min_area=55/);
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
