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
  const play=fs.readFileSync(path.join(dist,'play.js'),'utf8');
  for(const key of ['village','lookout','island','park','picnic','promenade']){
    assert.match(play,new RegExp(key+':\\{[^}]*bearing:'));
  }
  for(const detail of [
    'Tai Mei Tuk sits on the northeastern shore of Tolo Harbour, with the village, recreation grounds and piers beside Plover Cove.',
    'The Lookout Tower stands in Tai Po Waterfront Park, beside the picnic handoff.',
    'The picnic handoff is on Tai Po Waterfront Park, beside the lookout tower.',
    'The lunch handoff is on Ma On Shan Promenade, south of the park.'
  ]){
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(detail,lang),detail);
  }
});
