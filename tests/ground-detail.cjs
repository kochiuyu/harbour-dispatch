const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist');
const {windowAt}=require('../dist/ground-detail.js');
const manifest=require('../dist/ground-detail/index.json');

test('town, wetland, ridge and island cameras have a measured surface under the target',()=>{
  for(const [x,z] of [[-18386,-1030],[-15800,-6700],[-1710,9200],[-20941,18887],[23300,-12000]]){
    const view=windowAt(manifest,x,z);
    const col=Math.floor((x-view.x)/manifest.span),row=Math.floor((z-view.z)/manifest.span);
    assert.ok(manifest.tiles[view.keys[row*2+col]],'tile under '+[x,z]);
    for(const offset of [(x-view.x)/manifest.span,(z-view.z)/manifest.span])
      assert.ok(offset>=.5&&offset<1.5,'half a tile of surrounding detail');
  }
  assert.equal(manifest.span/manifest.pixels,5);
});

test('each surface tile is versioned and the offline game contains the identical image',()=>{
  const offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  const embedded=new Map([...offline.matchAll(/id="ground-tile-([\d-]+)">([\w/+=]+)<\/script>/g)]
    .map(match=>[match[1],match[2]]));
  assert.equal(embedded.size,Object.keys(manifest.tiles).length);
  for(const [key,digest] of Object.entries(manifest.tiles)){
    const tile=fs.readFileSync(path.join(dist,'ground-detail',key+'.webp'));
    assert.equal(createHash('sha256').update(tile).digest('hex').slice(0,12),digest);
    assert.equal(embedded.get(key),tile.toString('base64'));
  }
});

test('looking towards Kowloon from the north loads its skyline without marking it as a local district',async()=>{
  const requests=[];
  const ctx=vm.createContext({
    document:{getElementById:id=>({dataset:{src:id.slice(8)}})},
    fetch:async name=>{requests.push(name);return {ok:true,json:async()=>({tiles:[],chart:[]})}}
  });
  for(const file of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors'])
    vm.runInContext(fs.readFileSync(path.join(dist,file+'.js'),'utf8'),ctx);
  const outdoors=vm.runInContext('HarbourOutdoors',ctx);
  await outdoors.loadSkylineAhead(-1900,8000,0,1,4000,()=>{});
  assert.deepEqual(requests,[]);
  await outdoors.loadSkylineAhead(-1900,8000,0,-1,4000,()=>{});
  assert.deepEqual(requests,['kowloon']);
  const kowloon=outdoors.surveys.find(area=>area.name==='kowloon');
  assert.ok(kowloon.data);
  assert.ok(!kowloon.near);
  assert.ok(kowloon.skylineOnly);
  await outdoors.loadDistrictsNear(-3708,12886,300,()=>{});
  assert.equal(kowloon.skylineOnly,false);
  assert.equal(requests.filter(name=>name==='kowloon').length,1);
});

test('a pending close view cannot replace the surface after the camera has moved',async()=>{
  const resolves=[],requests=[],frames=[],uploads=[];
  const index={origin:[0,0],span:100,pixels:1024,
    tiles:Object.fromEntries(['0-0','1-0','0-1','1-1','3-0','4-0','3-1','4-1'].map(key=>[key,'abc']))};
  const ctx=vm.createContext({
    document:{getElementById:id=>id==='ground-detail-index'?{textContent:JSON.stringify(index)}:null},
    Image:class {decode(){requests.push(this.src);return new Promise(resolve=>resolves.push(resolve))}}
  });
  const gl={createTexture(){},activeTexture(){},bindTexture(){},texParameteri(){},
    getUniformLocation(){},uniform1i(){},getExtension(){return null},getParameter(){return 2048},isContextLost(){return false},
    texImage2D(...args){if(args.at(-1)===null)uploads.push(args[3])},texSubImage2D(){},generateMipmap(){},
    uniform4f(_loc,...values){frames.push(values)}};
  vm.runInContext(fs.readFileSync(path.join(dist,'ground-detail.js'),'utf8'),ctx);
  const draw=vm.runInContext('HarbourGroundDetail',ctx).create(gl,{},()=>{});
  const target=x=>[x*.022,0,100*.022];
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  draw(target(100),false);
  assert.equal(requests.length,0);
  draw(target(100),true);
  assert.equal(requests.length,4);
  draw(target(400),true);
  resolves.splice(0).forEach(resolve=>resolve());
  await settle();
  assert.equal(uploads.length,0);
  assert.equal(requests.length,8);
  resolves.splice(0).forEach(resolve=>resolve());
  await settle();
  draw(target(400),true);
  assert.deepEqual(uploads,[2048]);
  assert.deepEqual(frames.at(-1),[300*.022,0,200*.022,1]);
  draw(target(400),false);
  assert.equal(frames.at(-1)[3],0);
});
