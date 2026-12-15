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

function pointInRing(ring,x,z){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,zi]=ring[i],[xj,zj]=ring[j];
    if((zi>z)!==(zj>z)&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside;
  }
  return inside;
}
function pointInRings(rings,x,z){
  return rings.reduce((inside,ring)=>pointInRing(ring,x,z)?!inside:inside,false);
}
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
  const expected=['peak','ocean-park','ngong-ping','lo-wu','sai-kung','tseung-kwan-o','stanley','lamma','cheung-chau','tung-ping-chau','hebe-haven','gold-coast','hung-shui-kiu','sham-tseng','shau-kei-wan','siu-sai-wan','shenzhen-lo-wu','shenzhen-futian','shenzhen-luohu','shenzhen-nanshan','shenzhen-qianhai','shenzhen-yantian','shenzhen-meisha','yat-tung','repulse-bay','sai-sha','discovery-bay','mui-wo','mai-po','wetland-park','lung-fu-shan','pok-fu-lam','aberdeen-country-park','eduhk','tai-tam-quarry-bay','tai-tam','shek-o','lion-rock','kam-shan','shing-mun','tai-mo-shan','tai-lam','lam-tsuen','sai-kung-west-wan-tsai','ma-on-shan','sai-kung-east','sai-kung-west','clear-water-bay','kiu-tsui','plover-cove-extension','plover-cove','robins-nest','lantau-north-extension','lantau-north','lantau-south','mid-levels'];
  assert.deepEqual(detail.surveys.map(survey=>survey.name),expected);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  for(const survey of detail.surveys){
    const packet=require(path.join(dist,survey.name+'-buildings.json'));
    assert.equal(roofCount(packet),survey.roofs);
    const floor={ 'mai-po':3, 'wetland-park':1, 'lung-fu-shan':0, 'pok-fu-lam':0, 'aberdeen-country-park':1, 'tai-tam-quarry-bay':0, 'tai-tam':0, 'shek-o':0, 'lion-rock':0, 'kam-shan':0, 'shing-mun':0, 'tai-mo-shan':0, 'tai-lam':0, 'lam-tsuen':0, 'sai-kung-west-wan-tsai':0, 'ma-on-shan':0, 'sai-kung-east':0, 'sai-kung-west':0, 'clear-water-bay':0, 'kiu-tsui':0, 'plover-cove-extension':0, 'plover-cove':0, 'robins-nest':0, 'lantau-north-extension':0, 'lantau-north':0, 'lantau-south':0, 'mid-levels':0 };
    assert.ok(survey.roofs>=(survey.name in floor?floor[survey.name]:12),survey.name);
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
    // A mapped brand such as GO PARK is part of the OSM name. Other English in the
    // Chinese sentence is still an untranslated leak.
    const brand=(place.name.match(/[A-Za-z]{4,}/g)||[]);
    const withoutBrand=text=>brand.reduce((line,word)=>line.replaceAll(word,''),text);
    assert.doesNotMatch(withoutBrand(place.hk),latin);
    assert.doesNotMatch(withoutBrand(place.cn),latin);
    assert.notEqual(phrase(place.name,'zh-HK'),place.name);
    assert.notEqual(phrase(place.name,'zh-CN'),place.name);
    const survey=detail.surveys.find(item=>item.bounds[0]<=place.point[0]&&place.point[0]<=item.bounds[2]
      &&item.bounds[1]<=place.point[1]&&place.point[1]<=item.bounds[3]);
    assert.ok(survey,place.name);
    const packet=require(path.join(dist,survey.name+'-buildings.json'));
    if(survey.roofs===0){
      if(survey.name==='mid-levels'){
        const nearPath=packet.spaces.paths.some(([kind,line])=>kind==='path'&&line.some(([x,z])=>Math.hypot(x-place.point[0],z-place.point[1])<40));
        assert.ok(nearPath,place.name);
      }else{
        const hit=packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,place.point[0],place.point[1]));
        assert.ok(hit,place.name);
      }
    }else assert.ok(near(roofPoints(packet),place.point[0],place.point[1],850),place.name);
  }
  for(const id of ['the-peak','ocean-park','ngong-ping']){
    assert.ok(detail.blurbs.includes(id));
    const text=sights.places[id].detail;
    if(id==='ocean-park')assert.equal(text,'Compare the cable car and Ocean Express stations between the Waterfront and the Summit. Park models and locations are approximate.');
    else assert.match(text,/Surveyed (village )?roofs/);
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(text,lang),text);
  }
});

test('Sai Sha is a lazy Lands window east of Ma On Shan town',()=>{
  const survey=detail.surveys.find(row=>row.name==='sai-sha');
  assert.ok(survey);
  assert.equal(survey.roofs,1223);
  assert.equal(survey.paths,148);
  assert.equal(survey.piers,4);
  assert.equal(survey.parks,4);
  const names=['Sai Sha','Nai Chung','Cheung Muk Tau','GO PARK Sai Sha'];
  for(const name of names){
    const place=detail.places.find(row=>row.name===name);
    assert.ok(place,name);
    assert.equal(place.group,'New Territories');
    assert.match(place.detail,/Surveyed roofs fill/);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
  }
  assert.equal(phrase('Sai Sha','zh-HK'),'西沙');
  assert.equal(phrase('Sai Sha','zh-CN'),'西沙');
  assert.equal(phrase('Nai Chung','zh-HK'),'泥涌');
  assert.equal(phrase('Cheung Muk Tau','zh-HK'),'樟木頭');
  assert.equal(phrase('Cheung Muk Tau','zh-CN'),'樟木头');
  assert.equal(phrase('GO PARK Sai Sha','zh-HK'),'西沙GO PARK');
  assert.equal(phrase('GO PARK Sai Sha','zh-CN'),'西沙GO PARK');
  for(const name of ['Symphony Bay','Sai Sha Villa','Zessa Vista','Sai Sha Residences','Tseng Tau Village','Kei Ling Ha','Kei Ling Ha Lo Wai','Yung Shue O']){
    assert.equal(detail.places.some(row=>row.name===name),false,name);
  }
  const packet=require('../dist/sai-sha-buildings.json');
  assert.match(packet.source,/Lands Department/);
  assert.match(packet.source,/landsd_rcd_1637211194312_35158/);
  assert.match(packet.spaces.source,/OpenStreetMap/);
  assert.ok(packet.spaces.areas.some(([kind])=>kind==='pier'));
  assert.equal(terrain.toloShores.maOnShan,856);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/id="offline-sai-sha"/);
  assert.match(index,/sai-sha-buildings\.json\?v=[0-9a-f]{12}/);
  assert.match(index,/Traffic, aircraft and timings in these views are simulated/);
  assert.match(detail.skipped.bus,/not baked/);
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

test('Wetland Park and three country parks are reserve fills clipped off existing packets',()=>{
  const labels=[
    ['Hong Kong Wetland Park','香港濕地公園','香港湿地公园','New Territories'],
    ['Lung Fu Shan Country Park','龍虎山郊野公園','龙虎山郊野公园','Hong Kong Island'],
    ['Pok Fu Lam Country Park','薄扶林郊野公園','薄扶林郊野公园','Hong Kong Island'],
    ['Aberdeen Country Park','香港仔郊野公園','香港仔郊野公园','Hong Kong Island']
  ];
  for(const [en,hk,cn,group] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,group);
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(place.hk.includes('阿伯丁'),false);
    assert.equal(place.cn.includes('阿伯丁'),false);
  }
  const wetland=detail.places.find(row=>row.name==='Hong Kong Wetland Park');
  assert.match(wetland.detail,/52\.7 ha/);
  assert.match(wetland.detail,/61 ha/);
  assert.match(wetland.detail,/wetland and ponds/);
  assert.doesNotMatch(wetland.detail,/Wetland Seasons|Hotel COZi|One Sky Mall|Tin Heng|Grandeur Terrace|Vianni Cove/);
  const probes=[[-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000]];
  const ids=['wetland-park','lung-fu-shan','pok-fu-lam','aberdeen-country-park'];
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id);
    }
  }
  const wetlandPacket=require('../dist/wetland-park-buildings.json');
  const wetlandKinds=wetlandPacket.spaces.areas.map(([kind])=>kind);
  assert.ok(wetlandKinds.includes('wetland'));
  assert.ok(wetlandKinds.includes('water'));
  assert.ok(wetlandKinds.includes('hide'));
  assert.equal(detail.surveys.find(row=>row.name==='wetland-park').roofs,3);
  assert.equal(detail.surveys.find(row=>row.name==='lung-fu-shan').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='pok-fu-lam').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='aberdeen-country-park').roofs,4);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  assert.equal(require('../dist/island-buildings.json').tiles.length>0,true);
});

test('Tai Tam and Shek O country parks are reserve fills off the urban cameras',()=>{
  const labels=[
    ['Tai Tam Country Park (Quarry Bay Extension)','大潭郊野公園（鰂魚涌擴建部分）','大潭郊野公园（鲗鱼涌扩建部分）'],
    ['Tai Tam Country Park','大潭郊野公園','大潭郊野公园'],
    ['Shek O Country Park','石澳郊野公園','石澳郊野公园']
  ];
  assert.equal('鲗'.codePointAt(0),0x9c97);
  assert.equal('鰂'.codePointAt(0),0x9c02);
  assert.equal('鱿'.codePointAt(0),0x9c7f);
  for(const [en,hk,cn] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,'Hong Kong Island');
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(cn.includes('鰂'),false);
    assert.equal(cn.includes('部份'),false);
    assert.equal(hk.includes('部份'),false);
    assert.equal(place.cn.includes('鰂'),false);
    assert.equal(place.cn.includes('部份'),false);
  }
  const extension=labels[0][2];
  assert.equal(extension.includes('\u9c97鱼涌'),true);
  assert.equal(extension.includes('\u9c7f'),false);
  assert.equal(extension.includes('\u9c02'),false);
  assert.equal(extension.includes('鲗鱼涌'),true);
  assert.equal(extension.includes('扩建部分'),true);
  assert.equal(labels[0][1].includes('擴建部分'),true);
  assert.equal(labels[2][1].includes('石澳'),true);
  assert.equal(labels[2][2].includes('石澳'),true);
  const zh=fs.readFileSync(path.join(dist,'zh.js'),'utf8');
  assert.equal(zh.includes('阿伯丁'),false);
  // The old prohibition on urban-campus names still applies to the pre-guide
  // dictionary. Reverse only the exact PolyU strings in the reviewed addition.
  const beforePolyU=require('./helpers/pre-polyu-guide.cjs').restore('dist/zh.js',zh);
  assert.equal(beforePolyU.includes('PolyU'),false);
  assert.equal(zh.includes('Festival Walk'),false);
  assert.equal(zh.includes('Hotel ICON'),false);
  assert.equal(beforePolyU.includes('理大'),false);
  assert.equal(phrase('PolyU · Hung Hom campus','zh-HK'),'理大 · 紅磡校園');
  assert.equal(phrase('PolyU · Hung Hom campus','zh-CN'),'理大 · 红磡校园');
  assert.equal(phrase('Quarry Bay','zh-HK'),'鰂魚涌');
  assert.equal(phrase('Quarry Bay','zh-CN'),'鲗鱼涌');
  assert.equal(phrase('Aberdeen Country Park','zh-HK'),'香港仔郊野公園');
  assert.equal(phrase('Aberdeen Country Park','zh-CN'),'香港仔郊野公园');
  assert.equal(phrase('Lung Fu Shan Country Park','zh-CN'),'龙虎山郊野公园');
  assert.equal(phrase('Pok Fu Lam Country Park','zh-HK'),'薄扶林郊野公園');
  assert.equal(phrase('Hong Kong Wetland Park','zh-HK'),'香港濕地公園');
  assert.equal(phrase('Hong Kong Wetland Park','zh-CN'),'香港湿地公园');
  assert.equal(phrase('Hong Kong Baptist University','zh-HK'),'香港浸會大學');
  assert.equal(phrase('Hong Kong Baptist University','zh-CN'),'香港浸会大学');
  assert.equal(phrase('The Hong Kong Polytechnic University','zh-HK'),'香港理工大學');
  assert.equal(phrase('The Hong Kong Polytechnic University','zh-CN'),'香港理工大学');
  assert.equal(phrase('Lingnan University','zh-HK'),'嶺南大學');
  assert.equal(phrase('Lingnan University','zh-CN'),'岭南大学');
  assert.equal(phrase('The Education University of Hong Kong','zh-HK'),'香港教育大學');
  assert.equal(phrase('The Education University of Hong Kong','zh-CN'),'香港教育大学');
  for(const banned of ['Shek O','Shek O Beach','Shek O Village','Big Wave Bay','Big Wave Bay Beach','Tai Tam Reservoir','PolyU','Festival Walk','Hotel ICON']){
    assert.equal(detail.places.some(row=>row.name===banned),false,banned);
  }
  const probes=[
    [-2131,17209,5000/3.7],[-1622,16906,1000],[-765,15957,5000/4.6],[-425,15635,5000/5.4],
    [-2330,18001,5000/3.5],[853,16349,5000/3.5],[1181,24451,5000/4.6],[2517,17259,5000/4.8],
    [1755,16915,5000/4.8],[3452,18779,5000/4.8],[4714,18987,5000/4.8],
    [-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000]
  ];
  const ids=['tai-tam-quarry-bay','tai-tam','shek-o'];
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.ok(survey.paths>=1,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
    const place=detail.places.find(row=>row.point[0]>=left&&row.point[0]<=right&&row.point[1]>=top&&row.point[1]<=bottom&&ids.includes(survey.name)&&row.name.includes('Country Park'));
    assert.ok(place,id);
  }
  const quarry=require('../dist/tai-tam-quarry-bay-buildings.json');
  const taiTam=require('../dist/tai-tam-buildings.json');
  const shekO=require('../dist/shek-o-buildings.json');
  const outside=(packet,x,z)=>!packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(outside(quarry,775,16411),true,'urban Quarry Bay');
  assert.equal(outside(quarry,1291,16522),true,'Taikoo');
  assert.equal(outside(quarry,1806,17186),true,'Sai Wan Ho');
  assert.equal(outside(taiTam,-2110,17187),true,'Causeway Bay');
  assert.equal(outside(taiTam,674,23941),true,'Stanley town');
  assert.equal(outside(shekO,4839,22633),true,'Shek O village');
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam-quarry-bay').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam-quarry-bay').paths,148);
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam-quarry-bay').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam').roofs,3);
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam').paths,320);
  assert.equal(detail.surveys.find(row=>row.name==='tai-tam').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='shek-o').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='shek-o').paths,146);
  assert.equal(detail.surveys.find(row=>row.name==='shek-o').reserves,4);
  assert.equal(detail.surveys.find(row=>row.name==='lung-fu-shan').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='pok-fu-lam').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='aberdeen-country-park').roofs,4);
  assert.equal(detail.surveys.find(row=>row.name==='wetland-park').roofs,3);
  const counts={cbd:6942,island:4865,kowloon:6173};
  const roofN=packet=>{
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
  };
  assert.equal(roofN(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofN(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofN(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
});

test('Kowloon belt country parks are reserve fills with full official names',()=>{
  const labels=[
    ['Lion Rock Country Park','獅子山郊野公園','狮子山郊野公园','Kowloon'],
    ['Kam Shan Country Park','金山郊野公園','金山郊野公园','Kowloon'],
    ['Shing Mun Country Park','城門郊野公園','城门郊野公园','New Territories'],
    ['Tai Mo Shan Country Park','大帽山郊野公園','大帽山郊野公园','New Territories']
  ];
  for(const [en,hk,cn,group] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,group);
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(hk.endsWith('郊野公園'),true);
    assert.equal(cn.endsWith('郊野公园'),true);
    assert.equal(hk.includes('部份'),false);
    assert.equal(cn.includes('部份'),false);
    assert.equal(place.hk.includes('部份'),false);
    assert.equal(place.cn.includes('部份'),false);
  }
  assert.equal(phrase('Tai Mo Shan','zh-HK'),'大帽山');
  assert.equal(phrase('Tai Mo Shan','zh-CN'),'大帽山');
  assert.equal(phrase('Tai Mo Shan rises west of Sha Tin and north of Tsuen Wan.','zh-HK'),'大帽山位於沙田以西、荃灣以北。');
  assert.equal(phrase('Tai Mo Shan rises west of Sha Tin and north of Tsuen Wan.','zh-CN'),'大帽山位于沙田以西、荃湾以北。');
  assert.equal(phrase('Look for the rows of cross-shaped residential towers beside the Shing Mun River.','zh-HK'),'沿城門河望去，可見一排排呈十字形的住宅大廈。');
  assert.equal(phrase('Look for the rows of cross-shaped residential towers beside the Shing Mun River.','zh-CN'),'沿城门河望去，可以看到一排排十字形住宅楼。');
  assert.equal(phrase('Follow the paths through Sha Tin Park, beside the town centre and the Shing Mun River.','zh-HK'),'沿沙田公園的小徑而行，旁邊是市中心和城門河。');
  assert.equal(phrase('Follow the paths through Sha Tin Park, beside the town centre and the Shing Mun River.','zh-CN'),'沿沙田公园的小径而行，旁边是市中心和城门河。');
  assert.equal(phrase('Tai Mo Shan Country Park','zh-HK').includes('大帽山郊野公園'),true);
  assert.equal(phrase('Shing Mun Country Park','zh-HK').includes('城門郊野公園'),true);
  assert.equal(phrase('Shing Mun Country Park','zh-CN').includes('城门郊野公园'),true);
  const probes=[
    [-2131,17209,5000/3.7],[-1622,16906,1000],[-765,15957,5000/4.6],[-425,15635,5000/5.4],
    [-2330,18001,5000/3.5],[853,16349,5000/3.5],[1181,24451,5000/4.6],[2517,17259,5000/4.8],
    [1755,16915,5000/4.8],[3452,18779,5000/4.8],[4714,18987,5000/4.8],
    [-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000],
    [759,883,1800],[2100,13600,300],[-23781,4837,800],[-10212,8764,800],
    [-1444,5941,5000/4.2],[-1551,6131,5000/5.2],[-9460,7360,5000/4]
  ];
  const ids=['lion-rock','kam-shan','shing-mun','tai-mo-shan'];
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.ok(survey.paths>=1&&survey.paths<=320,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
  }
  assert.equal(detail.surveys.find(row=>row.name==='lion-rock').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='lion-rock').paths,258);
  assert.equal(detail.surveys.find(row=>row.name==='lion-rock').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='kam-shan').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='kam-shan').paths,144);
  assert.equal(detail.surveys.find(row=>row.name==='kam-shan').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='shing-mun').roofs,11);
  assert.equal(detail.surveys.find(row=>row.name==='shing-mun').paths,169);
  assert.equal(detail.surveys.find(row=>row.name==='shing-mun').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='tai-mo-shan').roofs,5);
  assert.equal(detail.surveys.find(row=>row.name==='tai-mo-shan').paths,223);
  assert.equal(detail.surveys.find(row=>row.name==='tai-mo-shan').reserves,2);
  const lion=require('../dist/lion-rock-buildings.json');
  const kam=require('../dist/kam-shan-buildings.json');
  const inside=(packet,x,z)=>packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(inside(lion,-1958,8543),true,'Lion Rock label');
  assert.equal(inside(kam,-5484,8122),true,'Kam Shan label');
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  for(const [en,hk,cn] of labels){
    const id='outdoor-'+en.toLowerCase().replaceAll(' ','-');
    assert.equal(outdoors.places[id].name,en);
    assert.equal(phrase(outdoors.places[id].detail,'zh-HK').includes(hk.slice(0,2)),true,en);
    assert.equal(cn.includes('郊野公园'),true);
  }
  assert.equal(outdoors.places['outdoor-tai-mo-shan-country-park'].name,'Tai Mo Shan Country Park');
  assert.equal(Object.values(outdoors.places).some(place=>place.name==='Tai Mo Shan'),false);
});

test('Tai Lam and Lam Tsuen country parks are reserve fills with locked names',()=>{
  const labels=[
    ['Tai Lam Country Park','大欖郊野公園','大榄郊野公园'],
    ['Lam Tsuen Country Park','林村郊野公園','林村郊野公园']
  ];
  assert.equal('欖'.codePointAt(0),0x6b16);
  assert.equal('榄'.codePointAt(0),0x6984);
  assert.equal('欗'.codePointAt(0),0x6b17);
  assert.equal('檔'.codePointAt(0),0x6a94);
  assert.equal('村'.codePointAt(0),0x6751);
  const lookalike=new Set([0x6b17,0x6a94]);
  for(const [en,hk,cn] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,'New Territories');
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(hk.endsWith('郊野公園'),true);
    assert.equal(cn.endsWith('郊野公园'),true);
    assert.equal(hk.includes('部份'),false);
    assert.equal(cn.includes('部份'),false);
    for(const text of [hk,cn,place.hk,place.cn,place.detail]){
      for(const ch of text)assert.equal(lookalike.has(ch.codePointAt(0)),false,en);
    }
  }
  const taiHK=labels[0][1],taiCN=labels[0][2];
  assert.equal(taiHK.codePointAt(1),0x6b16);
  assert.equal(taiCN.codePointAt(1),0x6984);
  assert.equal(taiHK.includes('\u6b17'),false);
  assert.equal(taiHK.includes('檔'),false);
  assert.equal(taiCN.includes('\u6b17'),false);
  assert.equal(taiCN.includes('檔'),false);
  assert.equal(taiCN.includes('\u6b16'),false);
  assert.equal(labels[1][1].includes('林村'),true);
  assert.equal(labels[1][2].includes('林村'),true);
  assert.equal(phrase('Tai Mo Shan','zh-HK'),'大帽山');
  assert.equal(phrase('Tai Mo Shan','zh-CN'),'大帽山');
  assert.equal(phrase('Tai Mo Shan rises west of Sha Tin and north of Tsuen Wan.','zh-HK'),'大帽山位於沙田以西、荃灣以北。');
  assert.equal(phrase('Tai Mo Shan rises west of Sha Tin and north of Tsuen Wan.','zh-CN'),'大帽山位于沙田以西、荃湾以北。');
  assert.equal(phrase('Look for the rows of cross-shaped residential towers beside the Shing Mun River.','zh-HK'),'沿城門河望去，可見一排排呈十字形的住宅大廈。');
  assert.equal(phrase('Follow the paths through Sha Tin Park, beside the town centre and the Shing Mun River.','zh-HK'),'沿沙田公園的小徑而行，旁邊是市中心和城門河。');
  assert.equal(phrase('Lion Rock Country Park','zh-HK'),'獅子山郊野公園');
  assert.equal(phrase('Tai Mo Shan Country Park','zh-HK'),'大帽山郊野公園');
  assert.equal(phrase('Shing Mun Country Park','zh-CN'),'城门郊野公园');
  const probes=[
    [-2131,17209,5000/3.7],[-1622,16906,1000],[-765,15957,5000/4.6],[-425,15635,5000/5.4],
    [-2330,18001,5000/3.5],[853,16349,5000/3.5],[1181,24451,5000/4.6],[2517,17259,5000/4.8],
    [1755,16915,5000/4.8],[3452,18779,5000/4.8],[4714,18987,5000/4.8],
    [-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000],
    [759,883,1800],[2100,13600,300],[-23781,4837,800],[-10212,8764,800],
    [-1444,5941,5000/4.2],[-1551,6131,5000/5.2],[-9460,7360,5000/4],
    [-23447,4715,5000/4.2],[-23781,4837,5000/4.9],[-24562,7010,5000/4.6],
    [-21399,203,5000/4.6],[-14905,7475,5000/4.6],[-10212,8764,5000/4.2],[-14710,-617,5000/5.3]
  ];
  const ids=['tai-lam','lam-tsuen'];
  function reserveHa(packet){
    const signed=ring=>ring.reduce((sum,p,i)=>{
      const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
    },0)/2;
    let total=0;
    for(const [kind,rings] of packet.spaces.areas){
      if(kind==='reserve')total+=rings.reduce((sum,ring)=>sum+signed(ring),0);
    }
    return Math.abs(total)/10000;
  }
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.ok(survey.paths>=1&&survey.paths<=320,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
  }
  assert.equal(detail.surveys.find(row=>row.name==='tai-lam').roofs,4);
  assert.equal(detail.surveys.find(row=>row.name==='tai-lam').paths,320);
  assert.equal(detail.surveys.find(row=>row.name==='tai-lam').reserves,3);
  assert.equal(detail.surveys.find(row=>row.name==='lam-tsuen').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='lam-tsuen').paths,212);
  assert.equal(detail.surveys.find(row=>row.name==='lam-tsuen').reserves,2);
  const tai=require('../dist/tai-lam-buildings.json');
  const lam=require('../dist/lam-tsuen-buildings.json');
  assert.equal(Math.round(reserveHa(tai)*100)/100,5434.56);
  assert.equal(Math.round(reserveHa(lam)*100)/100,1546.91);
  const inside=(packet,x,z)=>packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(inside(tai,-17676,2810),true,'Tai Lam label');
  assert.equal(inside(lam,-11760,-3144),true,'Lam Tsuen label');
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  assert.equal(outdoors.places['outdoor-tai-lam-country-park'].name,'Tai Lam Country Park');
  assert.equal(outdoors.places['outdoor-lam-tsuen-country-park'].name,'Lam Tsuen Country Park');
  assert.equal(outdoors.places['outdoor-tai-mo-shan-country-park'].name,'Tai Mo Shan Country Park');
  assert.equal(phrase(outdoors.places['outdoor-tai-lam-country-park'].detail,'zh-HK').includes('大欖郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-lam-tsuen-country-park'].detail,'zh-HK').includes('林村郊野公園'),true);
});

test('Ma On Shan and Sai Kung country parks are reserve fills with locked names',()=>{
  const labels=[
    ['Ma On Shan Country Park','馬鞍山郊野公園','马鞍山郊野公园'],
    ['Sai Kung East Country Park','西貢東郊野公園','西贡东郊野公园'],
    ['Sai Kung West Country Park','西貢西郊野公園','西贡西郊野公园'],
    ['Sai Kung West Country Park (Wan Tsai Extension)','西貢西郊野公園（灣仔擴建部分）','西贡西郊野公园（湾仔扩建部分）']
  ];
  assert.equal('馬'.codePointAt(0),0x99ac);
  assert.equal('马'.codePointAt(0),0x9a6c);
  assert.equal('貢'.codePointAt(0),0x8ca2);
  assert.equal('贡'.codePointAt(0),0x8d21);
  assert.equal('東'.codePointAt(0),0x6771);
  assert.equal('东'.codePointAt(0),0x4e1c);
  assert.equal('灣'.codePointAt(0),0x7063);
  assert.equal('湾'.codePointAt(0),0x6e7e);
  assert.equal('擴'.codePointAt(0),0x64f4);
  assert.equal('扩'.codePointAt(0),0x6269);
  assert.equal('柬'.codePointAt(0),0x67ec);
  assert.equal('彎'.codePointAt(0),0x5f4e);
  assert.equal('弯'.codePointAt(0),0x5f2f);
  const lookalike=new Set([0x67ec,0x5f4e,0x5f2f]);
  for(const [en,hk,cn] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,'New Territories');
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(hk.includes('郊野公園'),true);
    assert.equal(cn.includes('郊野公园'),true);
    assert.equal(hk.includes('部份'),false);
    assert.equal(cn.includes('部份'),false);
    assert.equal(place.hk.includes('部份'),false);
    assert.equal(place.cn.includes('部份'),false);
    for(const text of [hk,cn,place.hk,place.cn,place.detail]){
      for(const ch of text)assert.equal(lookalike.has(ch.codePointAt(0)),false,en);
    }
  }
  const maHK=labels[0][1],maCN=labels[0][2];
  assert.equal(maHK.codePointAt(0),0x99ac);
  assert.equal(maCN.codePointAt(0),0x9a6c);
  assert.equal(maHK.includes('\u9a6c'),false);
  assert.equal(maCN.includes('\u99ac'),false);
  const eastHK=labels[1][1],eastCN=labels[1][2];
  assert.equal(eastHK.codePointAt(1),0x8ca2);
  assert.equal(eastHK.codePointAt(2),0x6771);
  assert.equal(eastCN.codePointAt(1),0x8d21);
  assert.equal(eastCN.codePointAt(2),0x4e1c);
  assert.equal(eastHK.includes('\u8d21'),false);
  assert.equal(eastHK.includes('\u4e1c'),false);
  assert.equal(eastCN.includes('\u8ca2'),false);
  assert.equal(eastCN.includes('\u6771'),false);
  assert.equal(eastHK.includes('\u67ec'),false);
  assert.equal(labels[2][1].codePointAt(1),0x8ca2);
  assert.equal(labels[2][2].codePointAt(1),0x8d21);
  const wanHK=labels[3][1],wanCN=labels[3][2];
  assert.equal(wanHK.includes('灣仔擴建部分'),true);
  assert.equal(wanCN.includes('湾仔扩建部分'),true);
  assert.equal(wanHK.includes('部份'),false);
  assert.equal(wanCN.includes('部份'),false);
  assert.equal(wanHK.codePointAt(wanHK.indexOf('灣')),0x7063);
  assert.equal(wanCN.codePointAt(wanCN.indexOf('湾')),0x6e7e);
  assert.equal(wanHK.codePointAt(wanHK.indexOf('擴')),0x64f4);
  assert.equal(wanCN.codePointAt(wanCN.indexOf('扩')),0x6269);
  assert.equal(phrase('Ma On Shan','zh-HK'),'馬鞍山');
  assert.equal(phrase('Ma On Shan','zh-CN'),'马鞍山');
  assert.equal(phrase('Ma On Shan Park','zh-HK'),'馬鞍山公園');
  assert.equal(phrase('Ma On Shan Park','zh-CN'),'马鞍山公园');
  assert.equal(phrase('Sai Kung','zh-HK'),'西貢');
  assert.equal(phrase('Sai Kung','zh-CN'),'西贡');
  assert.equal(phrase('Tai Mo Shan','zh-HK'),'大帽山');
  assert.equal(phrase('Tai Lam Country Park','zh-HK'),'大欖郊野公園');
  assert.equal(phrase('Lam Tsuen Country Park','zh-HK'),'林村郊野公園');
  assert.equal(phrase('Look for the rows of cross-shaped residential towers beside the Shing Mun River.','zh-HK'),'沿城門河望去，可見一排排呈十字形的住宅大廈。');
  const probes=[
    [-2131,17209,5000/3.7],[-1622,16906,1000],[-765,15957,5000/4.6],[-425,15635,5000/5.4],
    [-2330,18001,5000/3.5],[853,16349,5000/3.5],[1181,24451,5000/4.6],[2517,17259,5000/4.8],
    [1755,16915,5000/4.8],[3452,18779,5000/4.8],[4714,18987,5000/4.8],
    [-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000],
    [759,883,1800],[2100,13600,300],[-23781,4837,800],[-10212,8764,800],
    [-1444,5941,5000/4.2],[-1551,6131,5000/5.2],[-9460,7360,5000/4],
    [182,4030,5000/3.75],[2795,1150,5000/4.4],[(80.89-50)*87,(65.84-50)*58,5000/5.6],
    [(72.01-50)*87,(83.31-50)*58,5000/6.2],[2465,1604,5000/8],
    [4052,668,1000],[2188,1959,1000],[1886,2944,1000],[577,2395,1000],
    [1062,1996,5000/7],[494,2210,5000/8],
    [6349,974,5000/4.6],[5359,479,5000/4.6],[4725,600,5000/4.6],[6390,954,5000/4.6],
    [7038,5861,5000/4.6],[5683,13997,5000/4.6],[5912,7836,5000/8],[6304,10793,5000/6]
  ];
  const ids=['sai-kung-west-wan-tsai','ma-on-shan','sai-kung-east','sai-kung-west'];
  function reserveHa(packet){
    const signed=ring=>ring.reduce((sum,p,i)=>{
      const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
    },0)/2;
    let total=0;
    for(const [kind,rings] of packet.spaces.areas){
      if(kind==='reserve')total+=rings.reduce((sum,ring)=>sum+signed(ring),0);
    }
    return Math.abs(total)/10000;
  }
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.ok(survey.paths>=1&&survey.paths<=320,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
  }
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west-wan-tsai').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west-wan-tsai').paths,12);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west-wan-tsai').reserves,4);
  assert.equal(detail.surveys.find(row=>row.name==='ma-on-shan').roofs,5);
  assert.equal(detail.surveys.find(row=>row.name==='ma-on-shan').paths,320);
  assert.equal(detail.surveys.find(row=>row.name==='ma-on-shan').reserves,13);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-east').roofs,2);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-east').paths,320);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-east').reserves,1);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west').roofs,15);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west').paths,304);
  assert.equal(detail.surveys.find(row=>row.name==='sai-kung-west').reserves,9);
  const wan=require('../dist/sai-kung-west-wan-tsai-buildings.json');
  const ma=require('../dist/ma-on-shan-buildings.json');
  const east=require('../dist/sai-kung-east-buildings.json');
  const west=require('../dist/sai-kung-west-buildings.json');
  assert.equal(Math.round(reserveHa(wan)*100)/100,131.17);
  assert.equal(Math.round(reserveHa(ma)*100)/100,2823.34);
  assert.equal(Math.round(reserveHa(east)*100)/100,5575.95);
  assert.equal(Math.round(reserveHa(west)*100)/100,3779.45);
  const inside=(packet,x,z)=>packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(inside(wan,14098,-3840),true,'Wan Tsai label');
  assert.equal(inside(ma,7549,3419),true,'Ma On Shan label');
  assert.equal(inside(east,13608,1489),true,'Sai Kung East label');
  assert.equal(inside(west,11945,4229),true,'Sai Kung West label');
  const ridge=[[4533,2286,5000/3],[4931,2893,5000/3],[4978,4255,5000/3],[4669,4247,5000/3.5]];
  const maBounds=detail.surveys.find(row=>row.name==='ma-on-shan').bounds;
  for(const [x,z,margin] of ridge){
    const hit=x+margin>=maBounds[0]&&x-margin<=maBounds[2]&&z+margin>=maBounds[1]&&z-margin<=maBounds[3];
    assert.equal(hit,true,'ridge '+x+','+z);
  }
  const town=detail.surveys.find(row=>row.name==='sai-kung');
  assert.equal(town.roofs,384);
  assert.equal(town.paths,320);
  assert.equal(town.parks,8);
  assert.deepEqual(town.bounds,[5797,4761,7499,6686]);
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  assert.equal(outdoors.places['outdoor-ma-on-shan-country-park'].name,'Ma On Shan Country Park');
  assert.equal(outdoors.places['outdoor-sai-kung-east-country-park'].name,'Sai Kung East Country Park');
  assert.equal(outdoors.places['outdoor-sai-kung-west-country-park'].name,'Sai Kung West Country Park');
  assert.equal(outdoors.places['outdoor-sai-kung-west-country-park-(wan-tsai-extension)'].name,'Sai Kung West Country Park (Wan Tsai Extension)');
  assert.equal(outdoors.places['outdoor-ma-on-shan-town'].name,'Ma On Shan');
  assert.equal(phrase(outdoors.places['outdoor-ma-on-shan-country-park'].detail,'zh-HK').includes('馬鞍山郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-sai-kung-east-country-park'].detail,'zh-HK').includes('西貢東郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-sai-kung-west-country-park'].detail,'zh-HK').includes('西貢西郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-sai-kung-west-country-park-(wan-tsai-extension)'].detail,'zh-HK').includes('西貢西郊野公園（灣仔擴建部分）'),true);
});

test('Clear Water Bay, Plover Cove, Kiu Tsui and Robin\'s Nest are reserve fills with locked names',()=>{
  const labels=[
    ['Clear Water Bay Country Park','清水灣郊野公園','清水湾郊野公园'],
    ['Plover Cove Country Park','船灣郊野公園','船湾郊野公园'],
    ['Plover Cove Country Park (Extension)','船灣郊野公園（擴建部分）','船湾郊野公园（扩建部分）'],
    ['Kiu Tsui Country Park','橋咀郊野公園','桥咀郊野公园'],
    ['Robin\'s Nest Country Park','紅花嶺郊野公園','红花岭郊野公园']
  ];
  assert.equal('灣'.codePointAt(0),0x7063);
  assert.equal('湾'.codePointAt(0),0x6e7e);
  assert.equal('彎'.codePointAt(0),0x5f4e);
  assert.equal('弯'.codePointAt(0),0x5f2f);
  assert.equal('橋'.codePointAt(0),0x6a4b);
  assert.equal('桥'.codePointAt(0),0x6865);
  assert.equal('咀'.codePointAt(0),0x5480);
  assert.equal('嘴'.codePointAt(0),0x5634);
  assert.equal('紅'.codePointAt(0),0x7d05);
  assert.equal('红'.codePointAt(0),0x7ea2);
  assert.equal('嶺'.codePointAt(0),0x5dba);
  assert.equal('岭'.codePointAt(0),0x5cad);
  const lookalike=new Set([0x5f4e,0x5f2f,0x5634]);
  for(const [en,hk,cn] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,'New Territories');
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(hk.includes('郊野公園'),true);
    assert.equal(cn.includes('郊野公园'),true);
    assert.equal(hk.includes('部份'),false);
    assert.equal(cn.includes('部份'),false);
    assert.equal(place.hk.includes('部份'),false);
    assert.equal(place.cn.includes('部份'),false);
    for(const text of [hk,cn,place.hk,place.cn,place.detail]){
      for(const ch of text)assert.equal(lookalike.has(ch.codePointAt(0)),false,en+' '+ch);
    }
  }
  const bayHK=labels[0][1],bayCN=labels[0][2];
  assert.equal(bayHK.codePointAt(bayHK.indexOf('灣')),0x7063);
  assert.equal(bayCN.codePointAt(bayCN.indexOf('湾')),0x6e7e);
  assert.equal(bayHK.includes('\u5f4e'),false);
  assert.equal(bayCN.includes('\u5f2f'),false);
  const coveHK=labels[1][1],coveCN=labels[1][2];
  assert.equal(coveHK.codePointAt(coveHK.indexOf('灣')),0x7063);
  assert.equal(coveCN.codePointAt(coveCN.indexOf('湾')),0x6e7e);
  const extHK=labels[2][1],extCN=labels[2][2];
  assert.equal(extHK.includes('擴建部分'),true);
  assert.equal(extCN.includes('扩建部分'),true);
  assert.equal(extHK.includes('部份'),false);
  assert.equal(extCN.includes('部份'),false);
  assert.equal(extHK.codePointAt(extHK.indexOf('灣')),0x7063);
  assert.equal(extCN.codePointAt(extCN.indexOf('湾')),0x6e7e);
  const kiuHK=labels[3][1],kiuCN=labels[3][2];
  assert.equal(kiuHK.codePointAt(0),0x6a4b);
  assert.equal(kiuHK.codePointAt(1),0x5480);
  assert.equal(kiuCN.codePointAt(0),0x6865);
  assert.equal(kiuCN.codePointAt(1),0x5480);
  assert.equal(kiuHK.includes('\u5634'),false);
  assert.equal(kiuCN.includes('\u5634'),false);
  assert.equal(kiuHK.includes('\u6865'),false);
  assert.equal(kiuCN.includes('\u6a4b'),false);
  const robinHK=labels[4][1],robinCN=labels[4][2];
  assert.equal(labels[4][0].includes("'"),true);
  assert.equal(labels[4][0].includes('\u2019'),false);
  assert.equal(robinHK.codePointAt(0),0x7d05);
  assert.equal(robinHK.codePointAt(2),0x5dba);
  assert.equal(robinCN.codePointAt(0),0x7ea2);
  assert.equal(robinCN.codePointAt(2),0x5cad);
  assert.equal(robinHK.includes('\u7ea2'),false);
  assert.equal(robinCN.includes('\u7d05'),false);
  assert.equal(phrase('Tai Mo Shan','zh-HK'),'大帽山');
  assert.equal(phrase('Tai Lam Country Park','zh-HK'),'大欖郊野公園');
  assert.equal(phrase('Lam Tsuen Country Park','zh-HK'),'林村郊野公園');
  assert.equal(phrase('Ma On Shan Country Park','zh-HK'),'馬鞍山郊野公園');
  assert.equal(phrase('Sai Kung East Country Park','zh-HK'),'西貢東郊野公園');
  assert.equal(phrase('Sai Kung West Country Park','zh-HK'),'西貢西郊野公園');
  assert.equal(phrase('Sai Kung West Country Park (Wan Tsai Extension)','zh-HK'),'西貢西郊野公園（灣仔擴建部分）');
  assert.equal(phrase('Look for the rows of cross-shaped residential towers beside the Shing Mun River.','zh-HK'),'沿城門河望去，可見一排排呈十字形的住宅大廈。');
  assert.equal(phrase('Sai Kung','zh-HK'),'西貢');
  assert.equal(phrase('Tai Po','zh-HK'),'大埔');
  assert.equal(phrase('Sha Tau Kok','zh-HK'),'沙頭角');
  const probes=[
    [-2131,17209,5000/3.7],[-1622,16906,1000],[-765,15957,5000/4.6],[-425,15635,5000/5.4],
    [-2330,18001,5000/3.5],[853,16349,5000/3.5],[1181,24451,5000/4.6],[2517,17259,5000/4.8],
    [1755,16915,5000/4.8],[3452,18779,5000/4.8],[4714,18987,5000/4.8],
    [-7619,19285,700],[-18386,-1030,800],[-29546,13833,1000],[-3708,12886,1000],
    [759,883,1800],[2100,13600,300],[-23781,4837,800],[-10212,8764,800],
    [-1444,5941,5000/4.2],[-1551,6131,5000/5.2],[-9460,7360,5000/4],
    [182,4030,5000/3.75],[2795,1150,5000/4.4],[(80.89-50)*87,(65.84-50)*58,5000/5.6],
    [(72.01-50)*87,(83.31-50)*58,5000/6.2],[2465,1604,5000/8],
    [4052,668,1000],[2188,1959,1000],[1886,2944,1000],[577,2395,1000],
    [1062,1996,5000/7],[494,2210,5000/8],
    [6349,974,5000/4.6],[5359,479,5000/4.6],[4725,600,5000/4.6],[6390,954,5000/4.6],
    [7038,5861,5000/4.6],[5683,13997,5000/4.6],[5912,7836,5000/8],[6304,10793,5000/6],
    [-3435,-1573,5000/4.4],[(85.607-50)*87,(-24.311-50)*58,5000/5.4],
    [1755,-12218,5000/3.5],[23238,-12003,5000/5.6]
  ];
  const ids=['clear-water-bay','kiu-tsui','plover-cove-extension','plover-cove','robins-nest'];
  function reserveHa(packet){
    const signed=ring=>ring.reduce((sum,p,i)=>{
      const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
    },0)/2;
    let total=0;
    for(const [kind,rings] of packet.spaces.areas){
      if(kind==='reserve')total+=rings.reduce((sum,ring)=>sum+signed(ring),0);
    }
    return Math.abs(total)/10000;
  }
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.ok(survey.paths>=1&&survey.paths<=320,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
  }
  assert.equal(detail.surveys.find(row=>row.name==='clear-water-bay').roofs,4);
  assert.equal(detail.surveys.find(row=>row.name==='clear-water-bay').paths,120);
  assert.equal(detail.surveys.find(row=>row.name==='clear-water-bay').reserves,5);
  assert.equal(detail.surveys.find(row=>row.name==='kiu-tsui').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='kiu-tsui').paths,12);
  assert.equal(detail.surveys.find(row=>row.name==='kiu-tsui').reserves,9);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove-extension').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove-extension').paths,40);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove-extension').reserves,12);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove').paths,273);
  assert.equal(detail.surveys.find(row=>row.name==='plover-cove').reserves,3);
  assert.equal(detail.surveys.find(row=>row.name==='robins-nest').roofs,0);
  assert.equal(detail.surveys.find(row=>row.name==='robins-nest').paths,84);
  assert.equal(detail.surveys.find(row=>row.name==='robins-nest').reserves,1);
  const bay=require('../dist/clear-water-bay-buildings.json');
  const kiu=require('../dist/kiu-tsui-buildings.json');
  const ext=require('../dist/plover-cove-extension-buildings.json');
  const cove=require('../dist/plover-cove-buildings.json');
  const robin=require('../dist/robins-nest-buildings.json');
  assert.equal(Math.round(reserveHa(bay)*100)/100,616.09);
  assert.equal(Math.round(reserveHa(kiu)*100)/100,98.91);
  assert.equal(Math.round(reserveHa(ext)*100)/100,654.86);
  assert.equal(Math.round(reserveHa(cove)*100)/100,4713.75);
  assert.equal(Math.round(reserveHa(robin)*100)/100,503.17);
  const inside=(packet,x,z)=>packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(inside(bay,9944,15992),true,'Clear Water Bay label');
  assert.equal(inside(kiu,9134,7626),true,'Kiu Tsui label');
  assert.equal(inside(ext,9206,-11384),true,'Plover Cove extension label');
  assert.equal(inside(cove,6998,-7134),true,'Plover Cove label');
  assert.equal(inside(robin,-740,-12094),true,'Robin\'s Nest label');
  const town=detail.surveys.find(row=>row.name==='sai-kung');
  assert.equal(town.roofs,384);
  assert.equal(town.paths,320);
  assert.equal(town.parks,8);
  assert.deepEqual(town.bounds,[5797,4761,7499,6686]);
  const tko=detail.surveys.find(row=>row.name==='tseung-kwan-o');
  assert.equal(tko.roofs,268);
  assert.equal(tko.paths,320);
  assert.equal(tko.parks,57);
  assert.deepEqual(tko.bounds,[4444,11840,7127,14979]);
  const hebe=detail.surveys.find(row=>row.name==='hebe-haven');
  assert.equal(hebe.roofs,266);
  assert.equal(hebe.paths,94);
  assert.equal(hebe.piers,136);
  assert.deepEqual(hebe.bounds,[5498,6538,7229,7763]);
  const sha=detail.surveys.find(row=>row.name==='sai-sha');
  assert.equal(sha.roofs,1223);
  assert.equal(sha.paths,148);
  assert.deepEqual(sha.bounds,[4725,369,6833,2226]);
  const ping=detail.surveys.find(row=>row.name==='tung-ping-chau');
  assert.equal(ping.roofs,59);
  assert.equal(ping.paths,32);
  assert.deepEqual(ping.bounds,[22936,-12509,23898,-11628]);
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/terrain-data\.json\?v=5614bade31fa/);
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  assert.equal(outdoors.places['outdoor-clear-water-bay-country-park'].name,'Clear Water Bay Country Park');
  assert.equal(outdoors.places['outdoor-kiu-tsui-country-park'].name,'Kiu Tsui Country Park');
  assert.equal(outdoors.places['outdoor-plover-cove-country-park'].name,'Plover Cove Country Park');
  assert.equal(outdoors.places['outdoor-plover-cove-country-park-(extension)'].name,'Plover Cove Country Park (Extension)');
  assert.equal(outdoors.places['outdoor-robin\'s-nest-country-park'].name,'Robin\'s Nest Country Park');
  assert.equal(phrase(outdoors.places['outdoor-clear-water-bay-country-park'].detail,'zh-HK').includes('清水灣郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-kiu-tsui-country-park'].name,'zh-HK'),'橋咀郊野公園');
  assert.match(phrase(outdoors.places['outdoor-kiu-tsui-country-park'].detail,'zh-HK'),/連島沙洲只在低潮時露出水面/);
  assert.equal(phrase(outdoors.places['outdoor-plover-cove-country-park'].detail,'zh-HK').includes('船灣郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-plover-cove-country-park-(extension)'].detail,'zh-HK').includes('船灣郊野公園（擴建部分）'),true);
  assert.equal(phrase(outdoors.places['outdoor-robin\'s-nest-country-park'].detail,'zh-HK').includes('紅花嶺郊野公園'),true);
  assert.equal(outdoors.places['outdoor-ma-on-shan-country-park'].name,'Ma On Shan Country Park');
  assert.equal(outdoors.places['outdoor-tai-mo-shan-country-park'].name,'Tai Mo Shan Country Park');
});

test('Discovery Bay and Mui Wo are separate windows with beaches, golf grounds and piers',()=>{
  const names=detail.places.map(place=>place.name);
  assert.deepEqual(names,[
    'Sai Kung','Tseung Kwan O','Stanley','Lamma Island','Cheung Chau','Tung Ping Chau',
    'Hung Shui Kiu','Sham Tseng','Shau Kei Wan','Sai Wan Ho','Aldrich Bay','Chai Wan','Siu Sai Wan',
    'Yat Tung Estate','Sai Sha','Nai Chung','Cheung Muk Tau','GO PARK Sai Sha','Discovery Bay','Mui Wo',
    'Mai Po Nature Reserve','Hong Kong Wetland Park','Lung Fu Shan Country Park','Pok Fu Lam Country Park',
    'Aberdeen Country Park','Tai Tam Country Park (Quarry Bay Extension)','Tai Tam Country Park','Shek O Country Park',
    'Lion Rock Country Park','Kam Shan Country Park','Shing Mun Country Park','Tai Mo Shan Country Park',
    'Tai Lam Country Park','Lam Tsuen Country Park',
    'Sai Kung West Country Park (Wan Tsai Extension)','Ma On Shan Country Park',
    'Sai Kung East Country Park','Sai Kung West Country Park',
    'Clear Water Bay Country Park','Kiu Tsui Country Park',
    'Plover Cove Country Park (Extension)','Plover Cove Country Park',
    'Robin\'s Nest Country Park',
    'Lantau North Country Park (Extension)','Lantau North Country Park','Lantau South Country Park',
    'Mid-Levels', 'Repulse Bay', 'Dameisha', 'Xiaomeisha', 'Yantian', 'Yantian Port', 'Shatoujiao', 'Haishan'
  ]);
  const discovery=detail.places.find(place=>place.name==='Discovery Bay');
  const muiWo=detail.places.find(place=>place.name==='Mui Wo');
  assert.equal(discovery.group,'Outlying islands');
  assert.equal(muiWo.group,'Outlying islands');
  assert.equal(phrase('Discovery Bay','zh-HK'),'愉景灣');
  assert.equal(phrase('Discovery Bay','zh-CN'),'愉景湾');
  assert.equal(phrase('Mui Wo','zh-HK'),'梅窩');
  assert.equal(phrase('Mui Wo','zh-CN'),'梅窝');
  assert.equal(discovery.hk.includes('愉景灣'),true);
  assert.equal(discovery.cn.includes('愉景湾'),true);
  assert.equal(discovery.hk.includes('愈'),false);
  assert.equal(discovery.cn.includes('愈'),false);
  assert.match(discovery.detail,/Surveyed roofs fill Discovery Bay/);
  assert.match(muiWo.detail,/Surveyed roofs fill Mui Wo/);
  for(const banned of ['Peng Chau','Siu Ho Wan','Luk Tei Tong','Tai Shui Hang','DB Plaza',"D'Deck",'Yat Tung','Tung Chung','Disneyland']){
    assert.equal(names.includes(banned),false,banned);
  }
  const dbSurvey=detail.surveys.find(row=>row.name==='discovery-bay');
  const mwSurvey=detail.surveys.find(row=>row.name==='mui-wo');
  assert.ok(dbSurvey.roofs>=12&&mwSurvey.roofs>=12);
  assert.ok(dbSurvey.paths<=320&&mwSurvey.paths<=320);
  assert.ok(dbSurvey.paths>=8&&mwSurvey.paths>=8);
  assert.ok(dbSurvey.grounds>=1&&dbSurvey.beaches>=1&&dbSurvey.piers>=1);
  assert.equal(mwSurvey.grounds,0);
  assert.ok(mwSurvey.beaches>=1&&mwSurvey.piers>=1&&mwSurvey.parks>=1);
  const [dbLeft,dbTop,dbRight,dbBottom]=dbSurvey.bounds;
  const [mwLeft,mwTop,mwRight,mwBottom]=mwSurvey.bounds;
  const overlap=dbLeft<=mwRight&&mwLeft<=dbRight&&dbTop<=mwBottom&&mwTop<=dbBottom;
  assert.equal(overlap,false);
  const outside=(bounds,x,z)=>x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3];
  assert.equal(outside(dbSurvey.bounds,-16844,13526),true);
  assert.equal(outside(mwSurvey.bounds,-16844,13526),true);
  const probes=[[-29546,13833,1000],[-3708,12886,1000],[759,883,1800]];
  for(const bounds of [dbSurvey.bounds,mwSurvey.bounds]){
    for(const [x,z,margin] of probes){
      const hit=x+margin>=bounds[0]&&x-margin<=bounds[2]&&z+margin>=bounds[1]&&z-margin<=bounds[3];
      assert.equal(hit,false);
    }
  }
  const db=require('../dist/discovery-bay-buildings.json');
  const mw=require('../dist/mui-wo-buildings.json');
  assert.match(db.source,/Lands Department/);
  assert.match(mw.source,/Lands Department/);
  const ringArea=ring=>Math.abs(ring.reduce((sum,p,i)=>{
    const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
  },0))/2;
  const nearArea=(packet,kind,x,z,r)=>packet.spaces.areas.some(([k,rings])=>k===kind&&rings[0].some(([a,b])=>(a-x)**2+(b-z)**2<=r*r));
  assert.ok(nearArea(db,'grounds',-20225,16503,400));
  assert.ok(nearArea(db,'beach',-19511,15102,80));
  assert.ok(nearArea(db,'beach',-19211,13793,80));
  assert.ok(nearArea(db,'park',-19707,14407,80));
  assert.ok(nearArea(db,'pier',-19235,15306,40));
  assert.ok(nearArea(db,'pier',-19303,14258,40));
  assert.ok(nearArea(db,'pier',-19065,15727,40));
  assert.ok(nearArea(mw,'beach',-21204,18334,80));
  assert.ok(nearArea(mw,'park',-21110,18673,80));
  assert.ok(nearArea(mw,'park',-20898,19608,80));
  assert.ok(nearArea(mw,'park',-21449,18686,80));
  assert.ok(nearArea(mw,'park',-21943,17902,30));
  assert.ok(nearArea(mw,'pier',-20837,18824,40));
  assert.ok(nearArea(mw,'pier',-20860,18861,30));
  assert.ok(nearArea(mw,'pier',-20864,18852,30));
  assert.ok(nearArea(mw,'pier',-20889,18756,30));
  const golf=db.spaces.areas.filter(([kind])=>kind==='grounds').reduce((sum,[,rings])=>sum+ringArea(rings[0]),0);
  assert.ok(golf>250000&&golf<1200000);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const lifts=new Map();
  ctx.HarbourRoadMesh={
    appendSurface(_v,_g,_h,_quad,_color,lift){lifts.set(lift,(lifts.get(lift)||0)+1)},
    appendDeck(){}
  };
  vm.runInContext('HarbourOutdoors',ctx).buildPublicSpaces([],{},()=>0,db.spaces);
  assert.ok(lifts.get(0.04)>0);
  assert.ok(lifts.get(0.046)>0);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ['discovery-bay','mui-wo']){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  assert.deepEqual(Object.keys(marine.ferries).sort(),['central-star','north-point-ferry','tolo-kaito','wan-chai-star']);
});

test('Lantau country parks are reserve fills with locked 嶼 names',()=>{
  const labels=[
    ['Lantau South Country Park','南大嶼郊野公園','南大屿郊野公园'],
    ['Lantau North Country Park','北大嶼郊野公園','北大屿郊野公园'],
    ['Lantau North Country Park (Extension)','北大嶼郊野公園（擴建部分）','北大屿郊野公园（扩建部分）']
  ];
  assert.equal('嶼'.codePointAt(0),0x5dbc);
  assert.equal('屿'.codePointAt(0),0x5c7f);
  assert.equal('島'.codePointAt(0),0x5cf6);
  assert.equal('岛'.codePointAt(0),0x5c9b);
  const island=new Set([0x5cf6,0x5c9b]);
  for(const [en,hk,cn] of labels){
    const place=detail.places.find(row=>row.name===en);
    assert.ok(place,en);
    assert.equal(place.group,'Outlying islands');
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(hk.includes('郊野公園'),true);
    assert.equal(cn.includes('郊野公园'),true);
    assert.equal(hk.includes('\u5dbc'),true,en);
    assert.equal(cn.includes('\u5c7f'),true,en);
    assert.equal(hk.includes('\u5c7f'),false,en);
    assert.equal(cn.includes('\u5dbc'),false,en);
    assert.equal(hk.includes('部份'),false);
    assert.equal(cn.includes('部份'),false);
    assert.equal(place.hk.includes('部份'),false);
    assert.equal(place.cn.includes('部份'),false);
    for(const text of [hk,cn,place.hk,place.cn,place.detail]){
      for(const ch of text)assert.equal(island.has(ch.codePointAt(0)),false,en+' used 島 or 岛');
    }
  }
  const southHK=labels[0][1],southCN=labels[0][2];
  assert.equal(southHK.codePointAt(southHK.indexOf('嶼')),0x5dbc);
  assert.equal(southCN.codePointAt(southCN.indexOf('屿')),0x5c7f);
  const northHK=labels[1][1],northCN=labels[1][2];
  assert.equal(northHK.codePointAt(northHK.indexOf('嶼')),0x5dbc);
  assert.equal(northCN.codePointAt(northCN.indexOf('屿')),0x5c7f);
  const extHK=labels[2][1],extCN=labels[2][2];
  assert.equal(extHK.codePointAt(extHK.indexOf('嶼')),0x5dbc);
  assert.equal(extCN.codePointAt(extCN.indexOf('屿')),0x5c7f);
  assert.equal(extHK.includes('擴建部分'),true);
  assert.equal(extCN.includes('扩建部分'),true);
  assert.equal(extHK.includes('（'),true);
  assert.equal(extCN.includes('（'),true);
  assert.equal(extHK.includes('部份'),false);
  assert.equal(extCN.includes('部份'),false);
  assert.equal(phrase('Discovery Bay','zh-HK'),'愉景灣');
  assert.equal(phrase('Discovery Bay','zh-CN'),'愉景湾');
  assert.equal(phrase('Yat Tung Estate','zh-HK'),'逸東邨');
  assert.equal(phrase('Yat Tung Estate','zh-CN'),'逸东邨');
  assert.equal(phrase('Ngong Ping','zh-HK'),'昂坪');
  assert.equal(phrase('Mui Wo','zh-HK'),'梅窩');
  assert.equal(phrase('Lantau Island','zh-HK'),'大嶼山');
  assert.equal(phrase('Lantau Island','zh-CN'),'大屿山');
  assert.equal(phrase('Tai Lam Country Park','zh-HK'),'大欖郊野公園');
  assert.equal(phrase('Lam Tsuen Country Park','zh-HK'),'林村郊野公園');
  assert.equal(phrase('Tai Mo Shan','zh-HK'),'大帽山');
  assert.equal(phrase('Robin\'s Nest Country Park','zh-HK'),'紅花嶺郊野公園');
  assert.equal(phrase('Plover Cove Country Park (Extension)','zh-HK'),'船灣郊野公園（擴建部分）');
  const probes=[
    [-27215,16375,5000/1.25],[-27592,17021,5000/5.2],[-19569,15031,5000/4.4],
    [-20941,18887,5000/4.8],[-30703,19958,5000/8],[-35135,20015,5000/1.25],
    [-16754,13651,5000/7],[-17034,16597,5000/1.25],[-18034,25061,5000/4.6],
    [-29546,13833,1000],[-30000,13300,5000/1.05],
    [-2131,17209,5000/3.7],[-7619,19285,700],[-18386,-1030,800],[-3708,12886,1000]
  ];
  const ids=['lantau-north-extension','lantau-north','lantau-south'];
  function reserveHa(packet){
    const signed=ring=>ring.reduce((sum,p,i)=>{
      const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
    },0)/2;
    let total=0;
    for(const [kind,rings] of packet.spaces.areas){
      if(kind==='reserve')total+=rings.reduce((sum,ring)=>sum+signed(ring),0);
    }
    return Math.abs(total)/10000;
  }
  for(const id of ids){
    const survey=detail.surveys.find(row=>row.name===id);
    const packet=require(path.join(dist,id+'-buildings.json'));
    assert.match(packet.source,/Lands Department/);
    assert.match(packet.spaces.source,/OpenStreetMap/);
    const kinds=packet.spaces.areas.map(([kind])=>kind);
    assert.equal(kinds.filter(kind=>kind==='park').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='beach').length,0,id);
    assert.equal(kinds.filter(kind=>kind==='water').length,0,id);
    assert.equal(kinds.includes('wood')||kinds.includes('forest'),false,id);
    assert.ok(kinds.includes('reserve'),id);
    assert.equal(survey.roofs,0,id);
    assert.ok(survey.paths>=1&&survey.paths<=320,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,id+' '+x+','+z);
    }
  }
  assert.equal(detail.surveys.find(row=>row.name==='lantau-north-extension').paths,221);
  assert.equal(detail.surveys.find(row=>row.name==='lantau-north-extension').reserves,3);
  assert.equal(detail.surveys.find(row=>row.name==='lantau-north').paths,249);
  assert.equal(detail.surveys.find(row=>row.name==='lantau-north').reserves,2);
  assert.equal(detail.surveys.find(row=>row.name==='lantau-south').paths,320);
  assert.equal(detail.surveys.find(row=>row.name==='lantau-south').reserves,6);
  const ext=require('../dist/lantau-north-extension-buildings.json');
  const north=require('../dist/lantau-north-buildings.json');
  const south=require('../dist/lantau-south-buildings.json');
  assert.equal(Math.round(reserveHa(ext)*100)/100,2360.74);
  assert.equal(Math.round(reserveHa(north)*100)/100,2132.63);
  assert.equal(Math.round(reserveHa(south)*100)/100,5189.81);
  const inside=(packet,x,z)=>packet.spaces.areas.some(([kind,rings])=>kind==='reserve'&&pointInRings(rings,x,z));
  assert.equal(inside(ext,-22195,15761),true,'Lantau North extension label');
  assert.equal(inside(north,-22956,18625),true,'Lantau North label');
  assert.equal(inside(south,-28958,21906),true,'Lantau South label');
  const ngong=detail.surveys.find(row=>row.name==='ngong-ping');
  assert.equal(ngong.roofs,173);
  assert.equal(ngong.paths,136);
  assert.deepEqual(ngong.bounds,[-31366,19555,-30209,20065]);
  const yat=detail.surveys.find(row=>row.name==='yat-tung');
  assert.equal(yat.roofs,74);
  assert.equal(yat.paths,61);
  assert.deepEqual(yat.bounds,[-27844,16698,-27241,17239]);
  const discovery=detail.surveys.find(row=>row.name==='discovery-bay');
  assert.equal(discovery.roofs,861);
  assert.equal(discovery.paths,281);
  assert.deepEqual(discovery.bounds,[-20764,13867,-18375,17188]);
  const mui=detail.surveys.find(row=>row.name==='mui-wo');
  assert.equal(mui.roofs,959);
  assert.equal(mui.paths,246);
  assert.deepEqual(mui.bounds,[-22323,17675,-20370,19805]);
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/terrain-data\.json\?v=5614bade31fa/);
  for(const id of ids){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  assert.equal(outdoors.places['outdoor-lantau-south-country-park'].name,'Lantau South Country Park');
  assert.equal(outdoors.places['outdoor-lantau-north-country-park'].name,'Lantau North Country Park');
  assert.equal(outdoors.places['outdoor-lantau-north-country-park-(extension)'].name,'Lantau North Country Park (Extension)');
  assert.equal(phrase(outdoors.places['outdoor-lantau-south-country-park'].detail,'zh-HK').includes('南大嶼郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-lantau-north-country-park'].detail,'zh-HK').includes('北大嶼郊野公園'),true);
  assert.equal(phrase(outdoors.places['outdoor-lantau-north-country-park-(extension)'].detail,'zh-HK').includes('北大嶼郊野公園（擴建部分）'),true);
  assert.equal(phrase('Ngong Ping','zh-HK'),'昂坪');
  assert.equal(phrase('Tai Mo Shan Country Park','zh-HK'),'大帽山郊野公園');
});

test('Mid-Levels is a slim slope corridor above the harbour',()=>{
  const survey=detail.surveys.find(row=>row.name==='mid-levels');
  assert.ok(survey);
  assert.equal(survey.roofs,0);
  assert.equal(survey.paths,34);
  assert.equal(survey.parks,1);
  assert.equal(survey.piers,0);
  assert.ok(survey.paths<=320);
  assert.deepEqual(survey.bounds,[-5546,17150,-5030,17610]);
  const packet=require('../dist/mid-levels-buildings.json');
  assert.match(packet.source,/Lands Department/);
  assert.match(packet.spaces.source,/OpenStreetMap/);
  const kinds=packet.spaces.areas.map(([kind])=>kind);
  assert.equal(kinds.includes('reserve'),false);
  assert.equal(kinds.includes('water'),false);
  assert.equal(kinds.includes('beach'),false);
  assert.equal(kinds.filter(kind=>kind==='park').length,1);
  assert.equal(packet.spaces.paths.filter(([kind])=>kind==='path').length,34);
  assert.equal(packet.tiles.length,0);
  const place=detail.places.find(row=>row.name==='Mid-Levels');
  assert.ok(place);
  assert.equal(place.group,'Hong Kong Island');
  assert.equal(phrase('Mid-Levels','zh-HK'),'半山');
  assert.equal(phrase('Mid-Levels','zh-CN'),'半山');
  assert.equal('半'.codePointAt(0),0x534a);
  assert.equal('山'.codePointAt(0),0x5c71);
  assert.equal('動'.codePointAt(0),0x52d5);
  assert.equal('动'.codePointAt(0),0x52a8);
  assert.equal('園'.codePointAt(0),0x5712);
  assert.equal('园'.codePointAt(0),0x56ed);
  for(const text of ['半山',place.hk,place.cn,place.detail]){
    assert.equal(text.includes('\u5634'),false);
    assert.equal(text.includes('\u5f4e'),false);
    assert.equal(text.includes('\u5f2f'),false);
  }
  assert.equal(place.hk.includes('\u534a\u5c71'),true);
  assert.equal(place.cn.includes('\u534a\u5c71'),true);
  assert.equal(place.hk.includes('\u52d5\u690d\u7269\u516c\u5712'),true);
  assert.equal(place.cn.includes('\u52a8\u690d\u7269\u516c\u56ed'),true);
  assert.equal(phrase(place.detail,'zh-HK'),place.hk);
  assert.equal(phrase(place.detail,'zh-CN'),place.cn);
  const [x,z]=place.point;
  const [left,top,right,bottom]=survey.bounds;
  assert.ok(x>=left&&x<=right&&z>=top&&z<=bottom);
  assert.ok(packet.spaces.paths.some(([kind,line])=>kind==='path'&&line.some(([px,pz])=>Math.hypot(px-x,pz-z)<40)));
  const probes=[
    [-3189,17182,5000/3.5],[-3739,15299,5000/3.5],[-2934,15594,5000/5.4],
    [-3602,15681,5000/6.2],[-3536,15662,5000/4.8],[-3334,15687,5000/5.2],
    [-3254,15622,5000/5.6],[-2947,15369,5000/5.6],[-5638,16176,5000/5.2],
    [-6487,16032,5000/5.2],[-7008,16108,5000/5.2],[-4002,16849,5000/5],
    [-4404,16586,5000/8],[-7520,16511,5000/4],[-2330,18001,5000/3.5],
    [-2131,17209,5000/3.7],[-1622,16906,5000/5],[-765,15957,5000/4.6],
    [-7619,19285,700],[759,883,1800],[-3708,12886,1000],[-29546,13833,1000]
  ];
  for(const [cx,cz,margin] of probes){
    const hit=cx+margin>=left&&cx-margin<=right&&cz+margin>=top&&cz-margin<=bottom;
    assert.equal(hit,false,cx+','+cz);
  }
  assert.equal(bottom<17628||top>19043,true);
  const counts={cbd:6942,island:4865,kowloon:6173};
  assert.equal(roofCount(require('../dist/cbd-buildings.json')),counts.cbd);
  assert.equal(roofCount(require('../dist/island-buildings.json')),counts.island);
  assert.equal(roofCount(require('../dist/kowloon-buildings.json')),counts.kowloon);
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(index,/terrain-data\.json\?v=5614bade31fa/);
  assert.match(index,/id="offline-mid-levels"/);
  assert.match(index,/mid-levels-buildings\.json\?v=[0-9a-f]{12}/);
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  assert.equal(outdoors.places['outdoor-mid-levels'].name,'Mid-Levels');
  assert.equal(phrase(outdoors.places['outdoor-mid-levels'].detail,'zh-HK').includes('半山'),true);
  assert.equal(phrase('Tsim Sha Tsui','zh-HK'),'尖沙咀');
  assert.equal(phrase('Tsim Sha Tsui','zh-CN'),'尖沙咀');
  assert.equal(phrase('Tsim Sha Tsui','zh-HK').includes('\u5634'),false);
});
