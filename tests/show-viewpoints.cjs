const test=require('node:test');
const assert=require('node:assert/strict');
const studies=require('../dist/teaching-studies.js');
const {show}=require('../dist/study-data.js');
const {mapFrame,nights,decide}=require('../dist/simulations/harbour-light-show/performance.js');
const terrain=require('../dist/terrain-data.json');
const cbd=require('../dist/cbd-buildings.json');
const coast=require('../dist/coast.js');
const unit=.022;
const cells=Buffer.from(terrain.cells,'base64');
function ground(x,z){
  const col=(x-terrain.x0)/terrain.step,row=(z-terrain.z0)/terrain.step;
  const k=Math.floor(row)*terrain.cols+Math.floor(col),u=col%1,v=row%1;
  const sample=i=>.12+.029*cells.readUInt16LE(i*4)*Math.max(0,Math.min(1,(cells[i*4+2]-128)/16));
  const a=sample(k),b=sample(k+1),c=sample(k+terrain.cols),d=sample(k+terrain.cols+1);
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
function inside(x,z,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}
function geometry(name,width=960,height=516){
  const map=studies.showCameraPreset(2,name);
  const frame=studies.showCameraFrame(map,width,height,ground);
  const {target,distance,sp,cp,c,s}=frame;
  const eye=[target[0]-distance*cp*s,target[1]+distance*sp,target[2]+distance*cp*c].map(n=>n/unit);
  return {map,frame,eye};
}
test('the yacht and drone station are over open water and the rooftop station sits above the surveyed tower',()=>{
  const shapes=coast.rings();
  for(const [name,expected] of Object.entries(studies.showStations)){
    const {eye:[east,height,south]}=geometry(name);
    assert.ok(Math.abs(east-expected.east)<.001&&Math.abs(south-expected.south)<.001);
    if(name!=='rooftop'){
      assert.ok(Math.abs(height-expected.eye)<.001);
      assert.equal(shapes.filter(r=>inside(east,south,r)).length%2,0);
    }
  }
  assert.ok(studies.showStations.yacht.eye<6);
  assert.ok(studies.showStations.drone.eye>180);
  assert.equal(studies.showCameraPreset(2,'unknown'),null);
});
const buildings=[];
for(const tile of cbd.tiles)for(const layer of ['skyline','detail']){
  const bytes=Buffer.from(tile[layer],'base64');
  let pos=0;
  const word=()=>{const n=bytes.readInt16LE(pos);pos+=2;return n};
  while(pos<bytes.length){
    const height=word()/10;word();
    const rings=word(),count=word(),indices=word(),lengths=Array.from({length:rings},word);
    const coords=Array.from({length:count},()=>[word(),word()]);
    pos+=indices*2;
    const xs=coords.map(p=>p[0]),zs=coords.map(p=>p[1]);
    const bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    if(bounds[0]>-2900||bounds[2]<-4500||bounds[1]>16500||bounds[3]<15450)continue;
    const floors=coords.map(([x,z])=>ground(x*unit,z*unit)/unit);
    const top=Math.max(height+floors.reduce((a,b)=>a+b,0)/count,Math.max(...floors)+Math.min(height,.04/unit));
    let offset=0;
    buildings.push({height,top,bounds,rings:lengths.map(n=>{const ring=coords.slice(offset,offset+n);offset+=n;return ring})});
  }
}
function contains(building,x,z){
  const [l,t,r,b]=building.bounds;
  return x>=l&&x<=r&&z>=t&&z<=b&&building.rings.filter(r=>inside(x,z,r)).length%2===1;
}
// Find every roof polygon boundary crossing, then check each interior segment.
// Linear eye-to-lamp rays reach their lowest clearance at a segment endpoint.
function clearance(eye,lamp,building){
  if(Math.max(eye[0],lamp[0])<building.bounds[0]||Math.min(eye[0],lamp[0])>building.bounds[2]||
     Math.max(eye[2],lamp[2])<building.bounds[1]||Math.min(eye[2],lamp[2])>building.bounds[3])return Infinity;
  const dx=lamp[0]-eye[0],dz=lamp[2]-eye[2],dy=lamp[1]-eye[1];
  const hits=[0,1];
  for(const ring of building.rings)ring.forEach(([a,b],i)=>{
    const [c,d]=ring[(i+1)%ring.length],ex=c-a,ez=d-b,den=dx*ez-dz*ex;
    if(Math.abs(den)<1e-9)return;
    const x=a-eye[0],z=b-eye[2],t=(x*ez-z*ex)/den,u=(x*dz-z*dx)/den;
    if(t>0&&t<1&&u>=0&&u<=1)hits.push(t);
  });
  hits.sort((a,b)=>a-b);
  let gap=Infinity;
  for(let i=1;i<hits.length;i++){
    const t=(hits[i-1]+hits[i])/2;
    if(contains(building,eye[0]+dx*t,eye[2]+dz*t))
      gap=Math.min(gap,eye[1]+dy*(dy>0?hits[i-1]:hits[i])-building.top);
  }
  return gap;
}
test('all three viewpoints frame the real cues and have unobstructed rays to the show',()=>{
  const {eye}=geometry('rooftop');
  const roof=buildings.filter(b=>contains(b,eye[0],eye[2])).sort((a,b)=>b.top-a.top)[0];
  assert.equal(roof.height,241.3);
  assert.ok(eye[1]-roof.top>1&&eye[1]-roof.top<3);
  const result=decide('run',nights[0]);
  const cues = [[0],[5],[10],[15],[19],[25],[13,'christmasday',2],[24,'christmasday',2],
    [26.2,'newyear',2],[28,'lunar_new_year_1st',0]];
  for(const [t,festival,program] of cues){
    const lights=mapFrame({...result,festival,program},t,nights[0],2).lights.map(studies.lampPosition);
    assert.equal(lights.length,80);
    for(const name of Object.keys(studies.showStations)){
      for(const [w,h] of [[960,516],[320,280],[1100,400]]){
        const {frame:v,eye}=geometry(name,w,h);
        for(const [east,south,height] of lights){
          const lamp=[east,ground(east*unit,south*unit)/unit+height,south];
          const [x,y,z]=lamp.map((n,i)=>n*unit-v.target[i]);
          const across=x*v.c+z*v.s,near=-x*v.s+z*v.c;
          const depth=v.distance-near*v.cp-y*v.sp;
          const sx=.5+across*v.f/depth/w,sy=v.centreY+(near*v.sp-y*v.cp)*v.f/depth/h;
          assert.ok(depth>0&&sx>.03&&sx<.97&&sy>.025&&sy<.975,name+' cue '+t+' outside frame: '+[sx,sy]);
          if(w===960)for(const b of buildings)assert.ok(clearance(eye,lamp,b)>.15,name+' line to '+lamp+' intersects roof');
        }
      }
    }
  }
});

test('Repulse Bay manual controls start at each fixed shore and respond across the zoom and tilt ranges', () => {
  const read = file => require('node:fs').readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
  const orbit = read('dist/harbour-orbit.js');
  const play = read('dist/play.js');
  const presetCode = play.slice(play.indexOf('function peakShowPresets()'), play.indexOf('/* /peak-show-orbit */const stage='));
  const cameraCode = orbit.slice(orbit.indexOf('function camera(forPan=false)'), orbit.indexOf('function project(p)'));
  const create = new Function('map', 'FlightView', 'terrainHeight', `
    let peakPreset, peakFree, terrainHeading;
    const HarbourStudies={performanceFrame:{place:'peak',origin:[-900,22052]}}, rad=Math.PI/180,
      W=800,H=500,survey=[],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
    ${presetCode}
    ${cameraCode}
    return {camera,writePeakPreset};
  `);
  for (const [key,back] of [['show',5],['beach',3.2],['bay',6.2]]) {
    const map = {};
    const {camera,writePeakPreset} = create(map,{horizonFrame:()=>({distance:20})},()=>0);
    assert.ok(writePeakPreset(key));
    const start = camera();
    assert.ok(Math.abs(start.distance*start.cp-back)<1e-10);
    map.peakFramed=false;
    map.angle+=.01;
    const first=camera();
    for(const k of ['sp','cp','distance','f','centreY'])assert.ok(Math.abs(first[k]-start[k])<1e-10,k);
    const lenses=[.11,2,4,5,6,8,10].map(zoom=>{map.zoom=zoom;return camera().f});
    assert.ok(lenses.every((v,i)=>v>0&&v<2*start.f&&(!i||v>lenses[i-1])));
    const slopes=[0,20,50,65,70,75,80].map(tilt=>{map.tilt=tilt;return camera().sp});
    assert.ok(slopes.every((v,i)=>Number.isFinite(v)&&(!i||v<slopes[i-1])));
    writePeakPreset(key);map.peakFramed=true;
    assert.deepEqual(camera(),start);
    writePeakPreset('lookup');
    assert.equal(map.peakShore,null);
  }
});
