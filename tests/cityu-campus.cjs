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

test('City University keeps a Kowloon Tong colour mask and the western Lands fill',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(dist,'landmark-data.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.join(dist,'campuses.js'),'utf8'),ctx);
  const campus=vm.runInContext('HarbourCampuses.buildingCampus',ctx);
  const geo=vm.runInContext('CampusGeometry',ctx);
  const place=vm.runInContext('HarbourCampuses.places.cityu',ctx);
  assert.equal(geo.science.buildings.length,42);
  assert.equal(geo.cuhk.buildings.length,263);
  assert.equal(geo.cityu.buildings.length,60);
  assert.equal(geo.cityu.mask.length,6);
  assert.equal(geo.cityu.holes.length,0);
  assert.equal(place.name,'City University of Hong Kong');
  assert.equal(place.local,'香港城市大學');
  assert.equal(place.campus,'cityu');
  assert.equal(campus(-3068,10966),'cityu');
  assert.equal(campus(-3125,10974),'cityu');
  assert.equal(campus(-3168,10930),'cityu');
  assert.equal(campus(-2833,10893),null);
  assert.equal(campus(-3079.5,10841),null);
  assert.equal(campus(-3080.1,10825.1),null);
  assert.equal(campus(-3093.1,10824.8),null);
  assert.equal(campus(-4110.8,10556),null);
  assert.equal(campus(694.3,961.6),'science');
  assert.equal(campus(258.2,1793.2),'cuhk');
  const added=[[-3622.2,10565.5],[-3583.5,10574.6],[-3547.1,10582.6],[-3477.3,10591.6],[-3467.1,10510.4],
    [-3454.3,10546.3],[-3449.3,10504.8],[-3448.3,10533.0],[-3447.1,10520.1],[-3435.9,10584.7],
    [-3415.2,10506.5],[-3406.3,10560.4],[-3394.7,10528.1],[-3390.5,10577.7],[-3297.0,10676.3]];
  const packet=require('../dist/station-areas/station-9-12.json');
  const mesh=roofs(packet);
  assert.equal(mesh.length,5782);
  for(const [x,z] of added){
    assert.equal(campus(x,z),'cityu',x+','+z);
    assert.ok(mesh.some(row=>Math.hypot(row.x-x,row.z-z)<8),x+','+z);
  }
  assert.ok(mesh.every(row=>row.style>=0&&row.style<=2));
  const kowloon=require('../dist/kowloon-buildings.json');
  assert.equal(roofs(kowloon).length,6173);
  assert.equal(kowloon.spaces.areas.length,43);
  assert.equal(kowloon.spaces.paths.length,291);
  function near(kind,x,z,radius){
    return kowloon.spaces.areas.some(([got,rings])=>got===kind&&rings.some(ring=>ring.some(([a,b])=>Math.hypot(a-x,b-z)<=radius)));
  }
  assert.ok(near('park',-3186,10658,80),'Cornwall Street Park');
  assert.ok(near('hardcourt',-3388,10634,40));
  assert.ok(near('hardcourt',-3398,11059,40));
  assert.ok(kowloon.spaces.paths.some(([,line])=>line.some(([x,z])=>Math.hypot(x+3300,z-10640)<250)));
  assert.match(kowloon.spaces.source,/OpenStreetMap/);
  assert.match(kowloon.source,/Lands Department/);
  const outdoors=fs.readFileSync(path.join(dist,'outdoors.js'),'utf8');
  assert.match(outdoors,/name:'kowloon',bounds:\[-5700,10330,1177,15100\]/);
  assert.match(outdoors,/for\(const key of \['cityu','hkbu','polyu','lingnan','eduhk'\]\)/);
  assert.match(outdoors,/class:'footprint-'\+key/);
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  assert.match(orbit,/campus==='cityu'\?'#c2a79c'/);
  assert.match(orbit,/campus==='cityu'\?'#d8c4b8'/);
  const css=fs.readFileSync(path.join(dist,'ui.css'),'utf8');
  assert.match(css,/#northern-map \.footprint-cityu\{fill:#c9aa9c/);
  const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(html,/<option value="cityu">City University of Hong Kong<\/option>/);
  assert.doesNotMatch(html,/cityu-landmark|aerial-cityu/);
  assert.match(html,/Traffic, aircraft and timings in these views are simulated/);
  assert.equal(phrase(place.name,'zh-HK'),'香港城市大學');
  assert.equal(phrase(place.name,'zh-CN'),'香港城市大学');
  assert.equal(phrase(place.detail,'zh-HK'),'香港城市大學的九龍塘校園，旁邊是歌和老街公園。測量所得的建築物名稱包括張永珍學人樓、蒙民偉樓及方潤華樓。');
  assert.notEqual(phrase(place.detail,'zh-CN'),place.detail);
});
