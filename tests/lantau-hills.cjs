const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist');

const frame=[-31500,15600,8000,6000];
const airport=[-30461.895725,12442.418826,4096,2048];
const golf=[-21950,15975,2688,1088];

function overlaps(a,b){
  return a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
}

test('the Tung Chung hillside photograph is a masked Lands image on rising ground only',()=>{
  const image=fs.readFileSync(path.join(dist,'lantau-hills-ground.webp'));
  const hash=createHash('sha256').update(image).digest('hex').slice(0,12);
  assert.equal(image.toString('ascii',12,16),'VP8X');
  assert.ok(image[20]&16,'alpha mask');
  const width=image.readUIntLE(24,3)+1,height=image.readUIntLE(27,3)+1;
  assert.deepEqual([width,height],[frame[2]/2,frame[3]/2]);
  assert.equal(overlaps(frame,airport),false);
  assert.equal(overlaps(frame,golf),false);
  const lantau=[-26950,19714];
  assert.ok(lantau[0]>frame[0]&&lantau[0]<frame[0]+frame[2]&&lantau[1]>frame[1]&&lantau[1]<frame[1]+frame[3]);
  for(const file of ['ground-detail.js','coast.js']){
    const source=fs.readFileSync(path.join(dist,file),'utf8');
    assert.ok(source.includes('lantau-hills-ground.webp?v='+hash),file);
    assert.ok(source.includes(frame.join(',')),file);
  }
  const orbit=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  assert.match(orbit,/measuredCover=measuredPhoto\*weight/);
  for(const page of ['explore.html','index.html']){
    const html=fs.readFileSync(path.join(dist,page),'utf8');
    assert.match(html,/Hills behind Tung Chung use the Lands Department Imagery Map/);
  }
  const zh=fs.readFileSync(path.join(dist,'zh.js'),'utf8');
  assert.match(zh,/東涌背後的山坡使用地政總署影像地圖/);
});
