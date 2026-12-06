const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist');
const ground=require('../dist/airport-data.js');

function inside([x,z],ring){
  let hit=false;
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i];
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit;
  }
  return hit;
}
function covers(polygons,point){
  return polygons.some(([outer,...holes])=>inside(point,outer)&&!holes.some(r=>inside(point,r)));
}

test('passenger aprons fill the gate areas and preserve the midfield concourse hole',()=>{
  for(const point of [[-29454,13840],[-27978,13160],[-28523,13650]])assert.ok(covers(ground.apron,point));
  assert.equal(covers(ground.apron,[-29550,13826]),false);
  assert.ok(covers(ground.grass,[-30887,11650]));
  assert.ok(covers(ground.grass,[-29388,14714]));
  for(const rings of [...ground.apron,...ground.grass]){
    for(const ring of rings)assert.deepEqual(ring[0],ring.at(-1));
  }
});

test('the airport photograph is versioned online and identical offline',()=>{
  const photo=fs.readFileSync(path.join(dist,'hkia-ground.webp'));
  const hash=createHash('sha256').update(photo).digest('hex').slice(0,12);
  for(const file of ['index.html','explore.html']){
    const html=fs.readFileSync(path.join(dist,file),'utf8');
    assert.ok(html.includes('data-src="hkia-ground.webp?v='+hash+'"'));
  }
  const offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  assert.ok(offline.includes('data-src="data:image/webp;base64,'+photo.toString('base64')+'"'));
});

test('camera-gated photo waits for airport entry and restores the campus sampler when leaving',async()=>{
  let resolve,loaded=0,uploads=0;
  const bindings=[],frames=[];
  const ctx=vm.createContext({
    document:{getElementById:()=>({dataset:{frame:'-30461.895725,12442.418826,4096,2048',src:'hkia-ground.webp'}})},
    Image:class {decode(){loaded++;return new Promise(done=>{resolve=done})}}
  });
  vm.runInContext(fs.readFileSync(path.join(dist,'ground-detail.js'),'utf8'),ctx);
  const gl={getUniformLocation(){},activeTexture(){},bindTexture(_unit,image){bindings.push(image)},
    uniform4fv(_loc,values){frames.push([...values])},uniform4f(_loc,...values){frames.push(values)}};
  const update=vm.runInContext('HarbourGroundDetail',ctx).airportPhoto(gl,{},'campus',()=>{uploads++;return 'airport'},()=>{});
  const campus=[0,0,0],terminal=[-28082*.022,0,13336*.022];
  update(campus,true);update(terminal,false);assert.equal(loaded,0);
  update(terminal,true);update(terminal,true);update(campus,true);resolve();
  await new Promise(done=>setImmediate(done));update(campus,true);
  assert.equal(loaded,1);assert.equal(uploads,0);
  update(terminal,true);assert.equal(bindings.at(-1),'airport');assert.equal(frames.at(-1)[2],4096*.022);
  update(campus,true);assert.equal(bindings.at(-1),'campus');assert.deepEqual(frames.at(-1),[0,0,0,0]);
  update(terminal,true);assert.equal(loaded,1);assert.equal(uploads,1);
});
