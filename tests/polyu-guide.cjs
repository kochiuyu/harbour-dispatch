const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({});
for(const filename of ['landmark-data.js','campuses.js','zh.js'])
  vm.runInContext(fs.readFileSync(path.join(root,'dist',filename),'utf8'),ctx);
const {guide,geo,messages}=vm.runInContext('({guide:PolyUGuide,geo:CampusGeometry.polyu,messages:HarbourMessages})',ctx);
const labels=new Map(messages.map(([en,hk,cn])=>[en,[hk,cn]]));
const data=fs.readFileSync(path.join(root,'docs/polyu-guide.md'),'utf8')
  .split('\n').filter(line=>line.startsWith('| polyu-')).map(line=>line.split('|').slice(1,-1).map(s=>s.trim()));
function grid(lon,lat){
  const rad=x=>x*Math.PI/180,origin=rad(22+18/60+43.68/3600),phi=rad(lat+5.5/3600),delta=rad(lon-8.8/3600-(114+10/60+42.8/3600));
  const ecc=2/297-1/297**2,nu=6378388/Math.sqrt(1-ecc*Math.sin(phi)**2),rho=6378388*(1-ecc)/(1-ecc*Math.sin((phi+origin)/2)**2)**1.5;
  return [nu*delta*Math.cos(phi),rho*(phi-origin)+nu*delta**2*Math.sin(2*phi)/4];
}
function contains(ring,x,y){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[c,d]=ring[i];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
}return inside;}
test('35 distinct trilingual official pins survive projection; no rooms or campus aliases',()=>{
  const ids=new Set(),coords=new Set(),source=new Set(),[ox,oy]=grid(114.2045,22.4352);
  assert.equal(data.length,35);
  assert.deepEqual([...guide.sections.map(x=>x[1].length)],[13,15,7]);
  assert.deepEqual([...guide.sections.flatMap(x=>x[1])],Object.keys(guide.places));
  for(const [key,poi,lat,lon,x,z] of data){
    assert.match(poi,/^[0-9a-f]{24}$/);ids.add(key);source.add(poi);coords.add(x+','+z);
    const p=guide.places[key];assert.ok(p,key);const [xe,yn]=grid(+lon,+lat);
    assert.equal(Math.round(xe-ox),+x);assert.equal(Math.round(oy-yn),+z);
    assert.ok(Math.abs((p.x-50)*87-x)<1e-6&&Math.abs((p.y-50)*58-z)<1e-6,key);
    for (const value of [p.name,p.detail]){const ll=labels.get(value);assert.ok(ll,value);for(const l of ll)assert.match(l,/\p{Script=Han}/u);}
    assert.equal(p.recreationSite,true);assert.ok(p.zoom===40&&p.detailZoom>=34&&p.tilt>0);
  }
  assert.deepEqual([ids.size,source.size,coords.size],[35,35,35]);
  assert.ok(!Object.values(guide.places).some(p=>/West Kowloon|Hung Hom Bay|Hall of Residence|backstage/i.test(p.name)));
});
test('roof matches require named sources, exclude the podium, and frame the corroborated ring',()=>{
  const rings=new Set(),oids=new Set();assert.equal(geo.buildings.length,66);
  for(const [key,poi,lat,lon,x,z,ring,oid,overlap] of data){
    const p=guide.places[key];
    if(ring==='—'){assert.equal(p.campusAim,undefined);assert.equal(p.lookHeight,undefined);continue;}
    assert.notEqual(+ring,52);assert.ok(+overlap>=.92&&+overlap<=1);assert.ok(+oid>0);rings.add(+ring);oids.add(+oid);
    assert.ok(contains(geo.buildings[+ring],+x+p.campusAim[0],+z+p.campusAim[1]),key);
    assert.ok(p.lookHeight>0&&Number.isFinite(p.lookHeight));
  }
  assert.equal(rings.size,18);assert.equal(oids.size,18);
  assert.deepEqual(data.find(r=>r[0]==='polyu-library').slice(6,8),['54','305884']);
  assert.deepEqual(data.find(r=>r[0]==='polyu-lee-shau-kee').slice(6,8),['46','305655']);
  assert.equal(guide.places['polyu-bamboo-court'].campusAim,undefined);
});
