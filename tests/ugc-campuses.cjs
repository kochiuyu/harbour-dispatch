const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {phrase}=require('../dist/language.js');

const dist=path.join(__dirname,'../dist');

function roofs(packet){
  const rows=[];
  for(const tile of packet.tiles){
    for(const layer of ['skyline','detail']){
      const data=Buffer.from(tile[layer]||'','base64');
      for(let at=0;at<data.length;){
        const height=data.readInt16LE(at)/10,style=data.readInt16LE(at+2);
        const rings=data.readInt16LE(at+4),points=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
        at+=10+2*rings;
        let x=0,z=0;
        for(let i=0;i<points;i++){x+=data.readInt16LE(at);z+=data.readInt16LE(at+2);at+=4}
        at+=2*indices;
        rows.push({x:x/points,z:z/points,height,style});
      }
    }
  }
  return rows;
}

test('four UGC campuses keep distinct clips, labels and roof locks',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(dist,'landmark-data.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.join(dist,'campuses.js'),'utf8'),ctx);
  const campus=vm.runInContext('HarbourCampuses.buildingCampus',ctx);
  const geo=vm.runInContext('CampusGeometry',ctx);
  const places=vm.runInContext('HarbourCampuses.places',ctx);
  assert.equal(geo.science.buildings.length,42);
  assert.equal(geo.cuhk.buildings.length,263);
  assert.equal(geo.cityu.buildings.length,60);
  assert.equal(geo.cityu.mask.length,6);
  assert.equal(geo.hkbu.buildings.length,37);
  assert.equal(geo.hkbu.mask.length,5);
  assert.equal(geo.polyu.buildings.length,66);
  assert.equal(geo.polyu.mask.length,1);
  assert.equal(geo.lingnan.buildings.length,35);
  assert.equal(geo.lingnan.mask.length,3);
  assert.equal(geo.eduhk.buildings.length,26);
  assert.equal(geo.eduhk.mask.length,1);
  const labels={
    hkbu:['Hong Kong Baptist University','香港浸會大學','香港浸会大学'],
    polyu:['The Hong Kong Polytechnic University','香港理工大學','香港理工大学'],
    lingnan:['Lingnan University','嶺南大學','岭南大学'],
    eduhk:['The Education University of Hong Kong','香港教育大學','香港教育大学']
  };
  for(const [key,[en,hk,cn]] of Object.entries(labels)){
    assert.equal(places[key].name,en);
    assert.equal(places[key].local,hk);
    assert.equal(places[key].campus,key);
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(hk,'zh-CN'),cn);
    assert.equal(phrase(places[key].detail,'zh-HK')===places[key].detail,false);
    assert.notEqual(phrase(places[key].detail,'zh-CN'),places[key].detail);
    assert.equal(campus(geo[key].point[0],geo[key].point[1]),key);
  }
  assert.equal(phrase('Hong Kong Baptist University','zh-CN').includes('浸会'),true);
  assert.equal(phrase('Hong Kong Baptist University','zh-CN').includes('浸會'),false);
  assert.equal('会'.codePointAt(0),0x4f1a);
  assert.equal('岭'.codePointAt(0),0x5cad);
  assert.equal(phrase('Fu Tei','zh-HK'),'虎地');
  assert.equal(phrase('Fu Tei','zh-CN'),'虎地');
  assert.equal(places.polyu.short,undefined);
  assert.equal(places.hkbu.short,undefined);
  // CUHK Lingnan Stadium is the Sha Tin sports ground. Fu Tei does not retarget that label or that point.
  assert.notEqual(campus(494,2210),'lingnan');
  assert.equal(campus(258.2,1793.2),'cuhk');
  assert.match(fs.readFileSync(path.join(dist,'outdoors.js'),'utf8'),/Lingnan Stadium on the CUHK campus/);
  assert.equal(phrase('Lingnan Stadium','zh-HK'),'嶺南運動場');
  assert.equal(phrase('Lingnan Stadium','zh-CN'),'岭南运动场');
  assert.equal(campus(694.3,961.6),'science');
  assert.equal(campus(-3068,10966),'cityu');
  assert.equal(campus(-3125,10974),'cityu');
  assert.equal(campus(-3168,10930),'cityu');
  for(const [x,z] of [
    [-3079.5,10841],[-2833,10893],[-4110.8,10556],[-2558.2,14883],[-2572.1,14235.5],
    [-4042.1,13571],[-2034.2,14589],[605.4,5248],[-9341.3,8147],[614.4,11453.5],[-2291,14651]
  ])assert.equal(campus(x,z),null,x+','+z);
  const counts={cbd:6942,island:4865,kowloon:6173};
  for(const [name,expected] of Object.entries(counts)){
    assert.equal(roofs(require(path.join(dist,name+'-buildings.json'))).length,expected,name);
  }
  const station=roofs(require('../dist/station-areas/station-9-12.json'));
  assert.equal(station.length,5782);
  assert.ok(station.some(row=>campus(row.x,row.z)==='hkbu'));
  assert.ok(station.every(row=>row.style>=0&&row.style<=2));
  const eduhk=require('../dist/eduhk-buildings.json');
  const eduhkRoofs=roofs(eduhk);
  assert.equal(eduhkRoofs.length,26);
  assert.equal(eduhkRoofs.filter(row=>campus(row.x,row.z)==='eduhk').length,eduhkRoofs.length);
  assert.match(eduhk.source,/Lands Department/);
  assert.match(eduhk.spaces.source,/OpenStreetMap/);
  assert.equal(eduhk.spaces.paths.filter(([kind])=>kind==='path').length,37);
  assert.equal(eduhk.spaces.areas.filter(([kind])=>kind==='park').length,1);
  const kowloon=require('../dist/kowloon-buildings.json');
  const tuenMun=require('../dist/tuen-mun-buildings.json');
  function near(spaces,x,z,radius){
    const area=spaces.areas.some(([,rings])=>rings.some(ring=>ring.some(([a,b])=>Math.hypot(a-x,b-z)<=radius)));
    const line=spaces.paths.some(([,points])=>points.some(([a,b])=>Math.hypot(a-x,b-z)<=radius));
    return area&&line;
  }
  assert.ok(near(kowloon.spaces,-2251.6,10765,450),'HKBU grounds');
  assert.ok(near(kowloon.spaces,-2553.9,14475,450),'PolyU grounds');
  assert.ok(near(tuenMun.spaces,-22778.2,2749.5,450),'Lingnan grounds');
  assert.ok(near(eduhk.spaces,-1009.2,-3777.5,450),'EduHK grounds');
  const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  const css=fs.readFileSync(path.join(dist,'ui.css'),'utf8');
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  const outdoors=fs.readFileSync(path.join(dist,'outdoors.js'),'utf8');
  for(const [key,en] of Object.entries({
    hkbu:'Hong Kong Baptist University',
    polyu:'The Hong Kong Polytechnic University',
    lingnan:'Lingnan University',
    eduhk:'The Education University of Hong Kong'
  })){
    assert.match(html,new RegExp('<option value="'+key+'">'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</option>'));
    assert.match(css,new RegExp('#northern-map \\.footprint-'+key+'\\{fill:#'));
    assert.match(orbit,new RegExp("campus==='"+key+"'"));
    assert.doesNotMatch(html,new RegExp('label-'+key+'|'+key+'-landmark|aerial-'+key));
  }
  assert.match(outdoors,/footprint-'\+key/);
  assert.doesNotMatch(outdoors,/footprint-hkbu'[\s\S]*campus-ground/);
  assert.match(css,/#campus-ground \.footprint-cuhk\{fill:#b998bc/);
  assert.match(css,/#northern-map \.footprint-cityu\{fill:#c9aa9c/);
  assert.match(orbit,/campus==='cityu'\?'#c2a79c'/);
  assert.match(orbit,/campus==='cuhk'\?'#cdc0d0'/);
  const fills=[...css.matchAll(/#northern-map \.footprint-(?:hkbu|polyu|lingnan|eduhk)\{fill:(#[0-9a-f]{6})/g)].map(match=>match[1]);
  assert.deepEqual(fills,['#8eabcb','#d48993','#8fb58a','#e0b45c']);
  for(const city of ['#c9aa9c','#d8c4b8','#c2a79c','#b998bc','#cdc0d0','#a1c7bd'])assert.equal(fills.includes(city),false);
  assert.match(html,/Traffic, aircraft and timings in these views are simulated/);
  assert.doesNotMatch(html,/Regulatory Sandbox|Cap\. 448G/);
});
