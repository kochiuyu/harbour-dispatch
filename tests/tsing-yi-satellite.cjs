const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist');
const sites=require('../dist/tsing-yi-terminals.js').sites;

test('the dated imagery is registered over the same island for every finder stop and embedded offline',()=>{
  const image=fs.readFileSync(path.join(dist,'tsing-yi-satellite.webp'));
  const revision=createHash('sha256').update(image).digest('hex').slice(0,12);
  // VP8X bit 4 indicates the WebP includes the island's alpha mask.
  assert.equal(image.toString('ascii',12,16),'VP8X');assert.ok(image[20]&16);
  const width=image.readUIntLE(24,3)+1,height=image.readUIntLE(27,3)+1;
  assert.deepEqual([width,height],[512,512]);
  for(const page of ['index.html','explore.html','Harbour-Dispatch-Split-Shift.html']){
    const html=fs.readFileSync(path.join(dist,page),'utf8');
    const tag=html.match(/<script id="tsing-yi-satellite"[^>]+>/)[0];
    const [x,z,w,h]=tag.match(/data-frame="([^"]+)"/)[1].split(',').map(Number);
    assert.equal(w/width,10);assert.equal(h/height,10);
    for(const {point:[east,south]} of sites)assert.ok(x<east&&east<x+w&&z<south&&south<z+h);
    if(page==='Harbour-Dispatch-Split-Shift.html')assert.ok(tag.includes('data:image/webp;base64,'+image.toString('base64')));
    else assert.ok(tag.includes('data-src="tsing-yi-satellite.webp?v='+revision+'"'));
  }
});

test('moving between regional photos while one loads preserves the current camera texture',async()=>{
  const tags={
    'airport-ground-photo':{dataset:{src:'airport',frame:'-30000,11000,4000,2000'}},
    'tsing-yi-satellite':{dataset:{src:'island',frame:'-13400,7500,5120,5120'}}
  };
  const requests={},uploads=[],bound=[];
  const ctx=vm.createContext({
    document:{getElementById:id=>tags[id]},
    Image:class {decode(){return new Promise(resolve=>{requests[this.src]=resolve})}}
  });
  vm.runInContext(fs.readFileSync(path.join(dist,'ground-detail.js'),'utf8'),ctx);
  const gl={getUniformLocation(){},activeTexture(){},bindTexture(_t,v){bound.push(v)},uniform4fv(){},uniform4f(){}};
  const update=vm.runInContext('HarbourGroundDetail',ctx).regionalPhoto(gl,{},'campus',img=>{uploads.push(img.src);return img.src},()=>{});
  const point=(x,z)=>[x*.022,0,z*.022],a=point(-28000,12000),b=point(-11000,10000);
  update(a,true);update(b,true);requests.island();await new Promise(setImmediate);
  update(b,true);assert.deepEqual(bound,['island']);
  requests.airport();await new Promise(setImmediate);
  update(b,true);assert.deepEqual(uploads,['island']);
  update(a,true);update(b,true);update(point(0,0),true);
  assert.deepEqual(uploads,['island','airport']);
  assert.deepEqual(bound,['island','airport','island','campus']);
});
