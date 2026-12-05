const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
const {stations}=require('../dist/mtr-data.js');
const {packets,landmarks}=require('../dist/station-areas.js');
const {phrase}=require('../dist/language.js');

test('station packets have intact local roofs and charts in both distributions',()=>{
  const offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  const hosted=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  assert.match(hosted,/src="station-areas\.js\?v=/);
  const shapes=new Set();
  for(const {name,src,bounds} of packets){
    const [filename,version]=src.split('?v=');
    const raw=fs.readFileSync(path.join(dist,filename));
    assert.equal(createHash('sha256').update(raw).digest('hex').slice(0,12),version);
    const tag='<script type="application/json" id="offline-'+name+'">';
    assert.ok(offline.includes(tag+raw.toString()+'</script>'),name);
    assert.ok(!hosted.includes(tag));
    const data=JSON.parse(raw);
    assert.ok(data.chart.length);
    for(const tile of data.tiles){
      for(const layer of ['skyline','detail']){
        const bytes=Buffer.from(tile[layer],'base64');
        let at=0;
        const next=()=>{const word=bytes.readInt16LE(at);at+=2;return word};
        while(at<bytes.length){
          const start=at,height=next(),style=next(),rings=next(),points=next(),indices=next();
          assert.ok(height>0&&style>=0&&style<=2&&rings>0&&indices>0&&indices%3===0);
          const sizes=Array.from({length:rings},next);
          assert.ok(sizes.every(n=>n>=3)&&sizes.reduce((a,b)=>a+b,0)===points);
          for(let i=0;i<points;i++){
            const x=next(),z=next();
            assert.ok(x>=bounds[0]&&x<=bounds[2]&&z>=bounds[1]&&z<=bounds[3]);
          }
          for(let i=0;i<indices;i++){const index=next();assert.ok(index>=0&&index<points)}
          const key=bytes.subarray(start,at).toString('base64');
          assert.ok(!shapes.has(key),'duplicated station-area roof');shapes.add(key);
        }
      }
    }
  }
  assert.ok(shapes.size>20000);
});

test('every station and mapped exit has neighbourhood buildings on both maps',()=>{
  const chart=[],roofs=[];
  function readChart(paths){
    for(const [,d] of paths)for(const match of d.matchAll(/M(-?\d+),(-?\d+)/g)){
      chart.push([Number(match[1]),Number(match[2])]);
    }
  }
  function readMesh(encoded){
    const data=Buffer.from(encoded,'base64');
    for(let at=0;at<data.length;){
      const rings=data.readInt16LE(at+4),points=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
      at+=10+2*rings;
      roofs.push([data.readInt16LE(at),data.readInt16LE(at+2)]);
      at+=4*points+2*indices;
    }
  }
  const terrain=require('../dist/terrain-data.json');
  const readTiles=tiles=>tiles.forEach(t=>{readMesh(t.skyline);readMesh(t.detail)});
  readMesh(terrain.buildings);terrain.neighbourhoods.forEach(t=>readMesh(t.buildings));
  readTiles(terrain.shaTin);readTiles(terrain.northernBuildings);
  const ctx=vm.createContext({});
  for(const [file,key] of [['outdoor-data','HarbourOutdoorData'],['north-data','HarbourNorth']]){
    vm.runInContext(fs.readFileSync(path.join(dist,file+'.js'),'utf8'),ctx);
    readChart(vm.runInContext(key+'.buildings',ctx));
  }
  const files=[...fs.readdirSync(dist).filter(p=>p.endsWith('-buildings.json')),
    ...packets.map(p=>p.src.split('?')[0])];
  for(const file of files){
    const data=JSON.parse(fs.readFileSync(path.join(dist,file)));readTiles(data.tiles);readChart(data.chart);
  }
  const near=(points,x,z,r)=>points.some(([a,b])=>(a-x)**2+(b-z)**2<=r*r);
  for(const [code,{point:[x,z],exits}] of Object.entries(stations)){
    for(const points of [chart,roofs]){
      assert.ok(near(points,x,z,400),code);
      for(const [ref,ex,ez] of exits)assert.ok(near(points,ex,ez,200),code+' exit '+ref);
    }
    assert.ok(landmarks[code].length>0,code);
    for(const p of landmarks[code]){
      assert.ok(Math.hypot(p.point[0]-x,p.point[1]-z)<=502);
      assert.ok(Number.isFinite(p.height)&&p.height>=0);
      assert.equal(phrase(p.en,'zh-HK'),p.hk);
      assert.equal(phrase(p.en,'zh-CN'),p.cn);
    }
  }
});
