const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const dist=path.join(__dirname,'../dist');
const terrain=require('../dist/terrain-data.json');
const {stations}=require('../dist/mtr-data.js');
const {landmarks}=require('../dist/station-areas.js');
const marine=require('../dist/marine-data.js');
const {phrase}=require('../dist/language.js');

function roofs(tiles){
  const points=[];
  for(const tile of tiles)for(const layer of ['skyline','detail']){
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

test('surveyed Tolo tiles replace the thin shores without emptying the campus mesh',()=>{
  assert.ok(terrain.toloShores.taiPo>2000);
  assert.ok(terrain.toloShores.taiMeiTuk>800);
  assert.ok(terrain.toloShores.pakShekKok>400);
  assert.ok(terrain.toloShores.shaTinFill>100);
  assert.ok(near(roofs(terrain.taiPo),-2518,-1664,40),'Lookout Tower');
  assert.ok(near(roofs(terrain.taiMeiTuk),3098,-4306,700),'Tai Mei Tuk village');
  assert.ok(roofs(terrain.pakShekKok).length>400);
  // The photographed campus stays on the original mesh.
  assert.ok(near(roofs([{skyline:terrain.buildings,detail:''}]),694,962,120));
});

test('park grounds and paths are mapped at the handoff shores and Sha Tin Park',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(dist,'outdoor-data.js'),'utf8'),ctx);
  const {shores}=vm.runInContext('HarbourOutdoorData',ctx);
  const parks=shores.areas.filter(([kind])=>kind==='park').flatMap(([,rings])=>rings[0]);
  const paths=shores.paths.filter(([kind])=>kind==='path').flatMap(([,line])=>line);
  const piers=shores.areas.filter(([kind])=>kind==='pier').flatMap(([,rings])=>rings[0]);
  for(const [name,x,z,radius] of [
    ['Tai Po waterfront',-2518,-1664,250],
    ['Ma On Shan Park',2687,918,350],
    ['Sha Tin Park',-1551,6131,250]
  ]){
    assert.ok(near(parks,x,z,radius),name+' park');
    assert.ok(near(paths,x,z,radius),name+' path');
  }
  // Tai Mei Tuk's mapped piers sit on the village shore. The recreation ground is the next bay.
  assert.ok(near(piers,3098,-4306,500),'Tai Mei Tuk pier');
  assert.ok(near(parks,3098,-4306,1200),'Tai Mei Tuk recreation ground');
  assert.equal(marine.facilities['ma-liu-shui'].length,2);
  assert.ok(near(piers,3101,695,80),'Wu Kwai Sha pier');
  assert.ok(marine.facilities['ma-liu-shui'].every(([,closed,ring])=>closed&&ring.length>=4));
});

test('desk-corridor stations name more buildings and University and Sha Tin list mapped exits',()=>{
  assert.deepEqual(stations.UNI.exits.map(exit=>exit[0]),['A','B','C','D']);
  assert.deepEqual(stations.SHT.exits.map(exit=>exit[0]),['A1','A2','A3','A4','B']);
  for(const code of ['UNI','SHT','TAP','MOS','HEO','WKS','TWO','TSH','FOT','RAC']){
    assert.ok(landmarks[code].length>=6,code);
    for(const building of landmarks[code]){
      assert.ok(Math.hypot(building.point[0]-stations[code].point[0],building.point[1]-stations[code].point[1])<=502);
      assert.equal(phrase(building.en,'zh-HK'),building.hk);
      assert.equal(phrase(building.en,'zh-CN'),building.cn);
    }
  }
});

test('Find a place frames the surveyed shores in both Chinese scripts',()=>{
  const real=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),real);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',real);
  for(const name of ['Tai Po','Sha Tin','Sha Tin Park']){
    const place=outdoors.places['outdoor-'+name.toLowerCase().replaceAll(' ','-')];
    assert.equal(place.name,name);
    assert.ok(Number.isFinite(place.bearing)&&place.detailZoom>=4);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(name,lang),name);
      assert.notEqual(phrase(place.detail,lang),place.detail);
    }
  }
  const town=outdoors.places['outdoor-ma-on-shan-town'];
  assert.equal(town.name,'Ma On Shan');
  assert.ok(Number.isFinite(town.bearing)&&town.detailZoom>=4);
  assert.match(town.detail,/Surveyed roofs fill the shore town between Heng On and Wu Kai Sha/);
  assert.match(outdoors.places['outdoor-ma-on-shan'].detail,/mapped summit of Ma On Shan/);
  for(const lang of ['zh-HK','zh-CN']){
    assert.notEqual(phrase(town.name,lang),town.name);
    assert.notEqual(phrase(town.detail,lang),town.detail);
  }
  const play=fs.readFileSync(path.join(dist,'play.js'),'utf8');
  for(const key of ['village','lookout','island','park','picnic','promenade']){
    assert.match(play,new RegExp(key+':\\{[^}]*bearing:'));
  }
  for(const detail of [
    'Tai Mei Tuk sits on the northeastern shore of Tolo Harbour, with the village, recreation grounds and piers beside Plover Cove.',
    'The Lookout Tower stands in Tai Po Waterfront Park, beside the picnic handoff.',
    'The picnic handoff is on Tai Po Waterfront Park, beside the lookout tower.',
    'The lunch handoff is on Ma On Shan Promenade, south of the park.',
    'Paths cross Ma On Shan Park above the promenade. Surveyed roofs fill the town between Heng On and Wu Kai Sha.',
    'Surveyed roofs fill the shore town between Heng On and Wu Kai Sha. Mapped paths still cross Ma On Shan Park and the promenade.'
  ]){
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(detail,lang),detail);
  }
});

function roofPieces(tiles){
  const rows=[];
  for(const tile of tiles)for(const layer of ['skyline','detail']){
    if(!tile[layer])continue;
    const data=Buffer.from(tile[layer],'base64');
    for(let at=0;at<data.length;){
      const height=data.readInt16LE(at)/10,style=data.readInt16LE(at+2);
      const rings=data.readInt16LE(at+4),pointsN=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
      at+=10+2*rings;
      const x=data.readInt16LE(at),z=data.readInt16LE(at+2);
      at+=4*pointsN+2*indices;
      rows.push({x,z,style,height});
    }
  }
  return rows;
}

test('Ma On Shan town is a Lands roof fill in the Sha Tin palette',()=>{
  const pieces=roofPieces(terrain.maOnShan);
  assert.equal(terrain.toloShores.maOnShan,856);
  assert.equal(pieces.length,856);
  assert.ok(pieces.every(row=>row.style===0||row.style===1||row.style===2));
  assert.ok(pieces.some(row=>row.style===1),'podiums');
  assert.ok(pieces.some(row=>row.style===2),'towers');
  assert.ok(near(pieces.map(row=>[row.x,row.z]),2795,1150,160),'Ma On Shan station');
  assert.ok(pieces.every(row=>row.x>1650),'east of the Science Park box');
  const campus=roofs([{skyline:terrain.buildings,detail:''}]);
  assert.ok(near(campus,694,962,120),'Science Park campus mesh');
  assert.equal(terrain.sciencePier.length,4);
  const counts={cbd:6942,island:4865,kowloon:6173};
  for(const [name,expected] of Object.entries(counts)){
    const packet=require('../dist/'+name+'-buildings.json');
    assert.equal(roofPieces(packet.tiles).length,expected,name);
  }
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  assert.match(orbit,/data\.maOnShan\|\|\[\]/);
  const play=fs.readFileSync(path.join(dist,'play.js'),'utf8');
  assert.doesNotMatch(play,/town blocks stay as they are/);
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(dist,'outdoor-data.js'),'utf8'),ctx);
  const {buildings}=vm.runInContext('HarbourOutdoorData',ctx);
  const starts=style=>{
    const points=[];
    for(const [kind,path] of buildings){
      if(kind!==style)continue;
      for(const match of path.matchAll(/M(-?\d+),(-?\d+)/g))points.push([Number(match[1]),Number(match[2])]);
    }
    return points;
  };
  for(const style of ['shatin-low','shatin-podium','shatin-tower']){
    assert.ok(near(starts(style),2795,1150,250),style);
  }
});

test('Science Park and CUHK colours follow named survey footprints',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(dist,'landmark-data.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.join(dist,'campuses.js'),'utf8'),ctx);
  const campus=vm.runInContext('HarbourCampuses.buildingCampus',ctx);
  const geo=vm.runInContext('CampusGeometry',ctx);
  // 18 and 10 are the authored core. The rest are Lands footprints inside the named
  // Science Park and CUHK estates, plus OpenStreetMap buildings the survey does not cover.
  assert.equal(geo.science.buildings.length,42);
  assert.equal(geo.cuhk.buildings.length,263);
  assert.equal(geo.science.paths.length,0);
  assert.equal(campus(694.3,961.6),'science');
  assert.equal(campus(862.8,1236.8),'science');
  assert.equal(campus(911.5,1312.2),'science');
  assert.equal(campus(969.1,1094.5),'science');
  assert.equal(campus(258.2,1793.2),'cuhk');
  assert.equal(campus(44.5,1739.5),'cuhk');
  assert.equal(campus(-169.5,1447.5),'cuhk');
  assert.equal(campus(183.1,1099),'cuhk');
  assert.equal(campus(2795,1150),null);
  assert.equal(campus(-400,1690),null);
  assert.equal(campus(-2518,-1664),null);
  assert.deepEqual(terrain.campusPhotos.science,[1.133101,10.234208,24.92157,24.353085]);
  assert.deepEqual(terrain.campusPhotos.cuhk,[-14.721336,16.44499,38.857577,44.945091]);
  assert.equal(terrain.toloShores.pakShekKok,1056);
  assert.equal(terrain.toloShores.maOnShan,856);
  vm.runInContext(fs.readFileSync(path.join(dist,'outdoor-data.js'),'utf8'),ctx);
  const paths=vm.runInContext('HarbourOutdoorData.shores.paths',ctx);
  assert.ok(near(paths.filter(([kind])=>kind==='path').flatMap(([,line])=>line),766,857,40),'Science Park footway');
});
