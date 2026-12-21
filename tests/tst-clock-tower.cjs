const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const clock=require('../dist/tst-clock-tower.js');
const art=require('../dist/urban-parks.js');
const {tiles}=require('../dist/cbd-buildings.json');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mean=(points)=>points.reduce(([x,z],p)=>[x+p[0]/points.length,z+p[1]/points.length],[0,0]);
const planPoint=([east,,south])=>[east,south];

// Lands Department Building 3551517187T20050430, in Explorer metres.
const survey=[[-3600.71,15676.34],[-3595.43,15680.91],[-3600.15,15686.22],[-3605.41,15681.71]];

test('Clock Tower has the four surveyed walls, four visible dials and a 7 m rod above its 44 m roof',()=>{
  assert.deepEqual(clock.outline,survey);
  const faces=[];
  clock.draw((points)=>faces.push(points));
  assert.ok(faces.flat(2).every(Number.isFinite));
  const vertices=faces.flat();
  for(const corner of survey)
    assert.ok(vertices.some(p=>p[1]>10&&p[1]<40&&distance(corner,planPoint(p))<.01),'wall must meet each surveyed corner');
  const heights=vertices.map(p=>p[1]);
  assert.equal(Math.min(...heights),0);
  assert.equal(Math.max(...heights),51);
  assert.ok(faces.some(face=>{
    const y=face.map(p=>p[1]);
    return face.length===4&&Math.min(...y)===44&&Math.max(...y)===51;
  }),'the rod must connect its 44 m base and 51 m tip');
  assert.ok(vertices.filter(p=>p[1]>44).every(p=>distance(planPoint(p),clock.centre)<.3),'only the narrow lightning rod extends above the roof');
  const dials=faces.filter(face=>{
    const y=face.map(p=>p[1]),span=Math.max(...y)-Math.min(...y);
    return face.length>=24&&span>2.8&&span<4&&Math.min(...y)>21&&Math.max(...y)<27;
  }).map(face=>mean(face.map(planPoint)));
  for(let i=0;i<4;i++){
    const midpoint=mean([survey[i],survey[(i+1)%4]]);
    assert.ok(dials.some(dial=>distance(dial,midpoint)<.4),'a dial belongs on every elevation');
  }
});

test('Exactly one local surveyed skyline block triggers the replacement, not its neighbours',()=>{
  const nearby=[], matches=[];
  for(const tile of tiles){
    const [l,t,r,b]=tile.bounds;
    if(clock.centre[0]+25<l||clock.centre[0]-25>r||clock.centre[1]+25<t||clock.centre[1]-25>b)continue;
    for(const layer of ['skyline','detail']){
      if(!tile[layer])continue;
      const buf=Buffer.from(tile[layer],'base64');
      for(let at=0;at<buf.length;){
        const height=buf.readUInt16LE(at)/10;
        const rings=buf.readUInt16LE(at+4),n=buf.readUInt16LE(at+6),indices=buf.readUInt16LE(at+8);
        at+=10+2*rings;
        const points=Array.from({length:n},(_,i)=>[buf.readInt16LE(at+4*i),buf.readInt16LE(at+4*i+2)]);
        at+=4*n+2*indices;
        const centre=mean(points);
        if(clock.matches(...centre,height))matches.push(points);
        if(distance(centre,clock.centre)<25)nearby.push(points);
      }
    }
  }
  assert.equal(matches.length,1,'one old mesh is replaced, not zero or multiple buildings');
  assert.ok(nearby.includes(matches[0]));
  assert.equal(matches[0].length,4);
  assert.ok(survey.every(corner=>matches[0].some(p=>distance(corner,p)<1)));
  assert.equal(clock.matches(-3600.25,15681.25,39.2),false,'wrong height is not the registered skyline block');
  assert.equal(clock.matches(-3599.25,15681.25,40.2),false,'same-height neighbouring block is not replaced');
});

test('Clock Tower bookmark opens on the monument and publishes the vector symbol in the roof layer',()=>{
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors'])
    vm.runInContext(read(name+'.js'),ctx);
  const place=vm.runInContext("HarbourOutdoors.places['outdoor-tsim-sha-tsui-clock-tower']",ctx);
  assert.equal(place.name,'Tsim Sha Tsui Clock Tower');
  assert.ok(distance([(place.x-50)*87,(place.y-50)*58],clock.centre)<.3);
  assert.ok(place.recreationSite&&place.zoom>=35&&place.detailZoom>=30);
  assert.ok(place.lookHeight>15&&place.lookHeight<32);
  const roof={}, chart=[];
  art.chart({},(tag,attrs,parent)=>{
    if(attrs['data-landmark']==='tst-clock-tower')chart.push({tag,attrs,parent});
    return {};
  },roof);
  assert.ok(chart.length>=3,'the roof-layer symbol includes the base and belfry');
  for(const {tag,attrs,parent} of chart){
    assert.equal(tag,'path');
    assert.equal(parent,roof);
    assert.match(attrs.d,/^M[^Z]+Z$/);
    for(const point of attrs.d.slice(1,-1).split('L').map(p=>p.split(',').map(Number)))
      assert.ok(distance(point,clock.centre)<6);
  }
});

test('Both hosted entries and the standalone builder load the Clock Tower before its consumers',()=>{
  for(const file of ['index.html','explore.html']){
    const scripts=[...read(file).matchAll(/<script\s+src="([^"?]+)(?:\?[^"]*)?"/g)].map(m=>m[1]);
    const modelAt=scripts.indexOf('tst-clock-tower.js');
    assert.ok(modelAt>=0,file);
    for(const consumer of ['urban-parks.js',file==='explore.html'?'explorer-orbit.js':'harbour-orbit.js'])
      assert.ok(scripts.indexOf(consumer)>modelAt,file+' '+consumer);
  }
  const builder=fs.readFileSync(path.join(dist,'../build_offline.py'),'utf8');
  assert.match(builder,/"tst-clock-tower\.js"[^\n]*"urban-parks\.js"[^\n]*"harbour-orbit\.js"/);
  assert.match(read('harbour-orbit.js'),/if\s*\(HarbourTstClock\.matches\(east,south,.*\)\)\s*\{[\s\S]*?HarbourTstClock\.draw\([\s\S]*?pos\+=indexCount\*2;continue;/,
    'the 3D renderer replaces the chart-area block with the detailed tower');
});
