const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const A=require('../dist/airport.js');
const T=require('../dist/hkg-terminals.js');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8').replaceAll('\r\n','\n');
const O=vm.runInNewContext(read('outdoors.js')+';HarbourOutdoors',{
  FlightView:{bounds:{}},HarbourNorth:{regions:{},places:[],labels:[],boundary:[[0,0]]},
  HarbourOutdoorData:{sites:[],trails:[],peaks:[]}
});
const area=points=>Math.abs(points.reduce((sum,[x,z],i)=>{
  const [a,b]=points[(i+1)%points.length];return sum+x*b-a*z;
},0))/2;

function buildings(){
  const records=[];
  for(const tile of JSON.parse(read('airport-buildings.json')).tiles)for(const layer of ['skyline','detail']){
    const bytes=Buffer.from(tile[layer],'base64');let pos=0;
    const next=()=>{const n=bytes.readInt16LE(pos);pos+=2;return n};
    while(pos<bytes.length){
      const height=next()/10;next();
      const rings=next(),count=next(),indices=next();
      const lengths=Array.from({length:rings},next);
      const coords=Array.from({length:count},()=>[next(),next()]);
      const [x,z]=coords.reduce(([a,b],[u,v])=>[a+u/count,b+v/count],[0,0]);
      const key=T.identify(x,z,height);
      if(key){assert.equal(lengths.length,1);records.push({key,coords,height})}
      pos+=2*indices;
    }
  }
  return records;
}
test('all ten HKG roofs tessellate their survey footprint and retain a profiled roof and glazed walls',()=>{
  const records=buildings().filter(r=>!r.key.startsWith('bridge-'));
  assert.deepEqual(records.map(r=>r.key).sort(),['central','hall','midfield','north','northwest','satellite','south','southwest','t2-concourse','terminal2']);
  let triangles=0;
  for(const {key,coords,height} of records){
    let planArea=0,glassArea=0,rooflights=0;
    const roofHeights=[];
    T.draw(key,coords,height,(points,ink,material)=>{
      assert.ok(points.every(p=>p.every(Number.isFinite)),key);
      const projected=area(points.map(([x,,z])=>[x,z]));
      if(material===T.materials.glass)glassArea+=points.length;
      if(material===T.materials.rooflight)rooflights+=projected;
      if(projected>.0001){planArea+=projected;roofHeights.push(...points.map(p=>p[1]))}
      triangles+=points.length-2;
    },O.strips);
    const footprint=area(coords);
    // The sky-pod is on top of the satellite's roof.
    if(key==='satellite')assert.ok(planArea>footprint&&planArea<1.5*footprint);
    else assert.ok(Math.abs(planArea-footprint)<.1,key+' roof coverage');
    assert.ok(Math.max(...roofHeights)<=height+.001&&Math.max(...roofHeights)>height-.35,key+' crest');
    assert.ok(Math.max(...roofHeights)-Math.min(...roofHeights)>2.5,key+' silhouette');
    assert.ok(glassArea>0,key+' glazing');
    if(key!=='satellite')assert.ok(rooflights>footprint*.02&&rooflights<footprint*.17,key+' rooflights');
  }
  assert.ok(triangles<85000,'static district mesh budget: '+triangles);
  assert.equal(T.identify(-27865,13278,60),undefined);
  assert.equal(T.identify(-4658,16600,35.3),undefined);
});
test('four mapped passenger aprons retain their separate paved areas and terminal cutouts',()=>{
  const areas=T.passengerPavement(A.data);
  assert.deepEqual(A.data.passengerAprons.map(a=>a.relation),[7102884,10953711,10953712,10953713]);
  let parts=0,holes=0,total=0;
  for(const polygon of areas){
    parts++;holes+=polygon.length-1;
    const expected=area(polygon[0])-polygon.slice(1).reduce((sum,hole)=>sum+area(hole),0);
    let actual=0;O.strips(polygon,quad=>{actual+=area(quad)});
    assert.ok(Math.abs(actual-expected)<.1);total+=actual;
  }
  assert.equal(parts,11);assert.equal(holes,2);
  assert.ok(total>870000&&total<880000);
  for(const [x,z] of [[-28256,13041],[-29546,13833]])assert.equal(T.onApron(areas,x,z),false);
  const stops=T.stopMarks(A.data);
  assert.ok(stops.length>50&&stops.length<=A.data.stands.length);
  for(const [a,b] of stops){
    assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-5.6)<1e-6);
    assert.ok([a,b].every(([x,z])=>T.onApron(areas,x,z)));
  }
  const groups=new Set();
  const frame=(x,z,h)=>(u,v,y)=>[x+u*Math.cos(h)-v*Math.sin(h),y,z+u*Math.sin(h)+v*Math.cos(h)];
  T.apronEquipment(A.data,A.parked,{frame,emit(){},box(P,u,v,y,w,d){
    groups.add(P);
    for(const a of [-1,1])for(const b of [-1,1]){
      const [x,,z]=P(u+a*w/2,v+b*d/2,y);assert.ok(T.onApron(areas,x,z));
    }
  }});
  assert.equal(groups.size,17);
});
test('the Sky Bridge follows its mapped dogleg with a glazed enclosure and clear crossing',()=>{
  const towers=buildings().filter(r=>r.key.startsWith('bridge-'));
  assert.equal(towers.length,2);
  for(const {key,coords,height} of towers){
    let roofArea=0,windowPanels=0;
    T.draw(key,coords,height,(face,ink,material)=>{
      if(face.every(p=>p[1]===height))roofArea+=area(face.map(([x,,z])=>[x,z]));
      if(material===T.materials.glass&&face.every(p=>p[1]>=28))windowPanels++;
    },O.strips);
    assert.ok(Math.abs(roofArea-area(coords))<.1&&windowPanels>20);
  }
  const ring=A.data.skyBridgeOutline,roof=[],glazing=[];
  const testAirport={...A.data,bridges:[]};
  const supports=[];
  T.boardingBridges(testAirport,{
    strips:O.strips,frame:(x,z,h)=>(u,v,y)=>[x+u*Math.cos(h)-v*Math.sin(h),y,z+u*Math.sin(h)+v*Math.cos(h)],
    box(P,u,v,y){supports.push(P(u,v,y))},
    emit(points,ink,material){
      if(points.every(p=>p[1]===34.6))roof.push(points);
      if(material===T.materials.glass)glazing.push(points);
      assert.ok(points.every(p=>p[1]>=28));
    }
  });
  assert.ok(Math.abs(roof.reduce((n,f)=>n+area(f.map(([x,,z])=>[x,z])),0)-area(ring))<.01);
  assert.equal(supports.length,2);
  assert.ok(Math.hypot(supports[0][0]-supports[1][0],supports[0][2]-supports[1][2])>190);
  assert.ok(glazing.length>60);
});
test('hosted and standalone maps include the same HKG model before the orbit renderer',()=>{
  for(const file of ['index.html','explore.html']){
    const html=read(file);
    assert.ok(html.indexOf('hkg-terminals.js')>0&&html.indexOf('hkg-terminals.js')<html.indexOf(file==='explore.html'?'explorer-orbit.js':'harbour-orbit.js'));
  }
  const offline=read('Harbour-Dispatch-Split-Shift.html');
  assert.ok(offline.includes(read('hkg-terminals.js').trim()));
  assert.ok(offline.includes(read('airport-data.js').trim()));
});
