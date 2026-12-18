const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const dist=path.join(__dirname,'../dist');

const lantau=[-31500,15600,8000,6000];
const airport=[-30461.895725,12442.418826,4096,2048];

function overlaps(a,b){
  return a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
}

test('survey photographs keep sourced detail without covering the published Lantau frame',()=>{
  const photos=JSON.parse(fs.readFileSync(path.join(dist,'survey-hill-photos.json'),'utf8'));
  assert.ok(photos.length>=10);
  const lantauImage=fs.readFileSync(path.join(dist,'lantau-hills-ground.webp'));
  assert.equal(createHash('sha256').update(lantauImage).digest('hex').slice(0,12),'b82b71f0468c');
  const ground=fs.readFileSync(path.join(dist,'ground-detail.js'),'utf8');
  const coast=fs.readFileSync(path.join(dist,'coast.js'),'utf8');
  assert.ok(ground.indexOf('lantau-hills-ground.webp')<ground.indexOf('survey-hill-photos'));
  for(const photo of photos){
    const image=fs.readFileSync(path.join(dist,photo.file));
    assert.equal(image.toString('ascii',12,16),'VP8X',photo.id);
    assert.ok(image[20]&16,photo.id+' alpha');
    const hash=createHash('sha256').update(image).digest('hex').slice(0,12);
    const src=photo.file+'?v='+hash;
    assert.ok(ground.includes(src),photo.id);
    assert.ok(coast.includes(src),photo.id);
    assert.ok(ground.includes(photo.frame.join(',')),photo.id);
    assert.equal(overlaps(photo.frame,lantau),false,photo.id+' overlaps Lantau');
    assert.equal(overlaps(photo.frame,airport),false,photo.id+' overlaps the airport photograph');
  }
  const tsing=photos.find(photo=>photo.id==='tsing-yi');
  assert.equal(tsing.before,'tsing-yi-satellite');
  assert.equal(photos.some(photo=>photo.id==='ngong-ping'),false);
  const ngong=[-30868,19819];
  assert.ok(ngong[0]>lantau[0]&&ngong[0]<lantau[0]+lantau[2]&&ngong[1]>lantau[1]&&ngong[1]<lantau[1]+lantau[3]);
});

test('the new ground credits stay in English and both Chinese editions',()=>{
  for(const page of ['explore.html','index.html']){
    const html=fs.readFileSync(path.join(dist,page),'utf8');
    assert.match(html,/Repulse Bay, Stanley, Shek O, Tsing Yi/);
    assert.match(html,/Dameisha, Xiaomeisha and Yantian use ESA WorldCover 2021/);
    assert.match(html,/North Lamma, Tai O, Peng Chau, Waglan Island, Po Toi, Hei Ling Chau/);
    assert.match(html,/Kam Shan and the west side of The Peak/);
  }
  const zh=fs.readFileSync(path.join(dist,'zh.js'),'utf8');
  assert.match(zh,/淺水灣、赤柱、石澳、青衣/);
  assert.match(zh,/浅水湾、赤柱、石澳、青衣/);
  assert.match(zh,/大梅沙、小梅沙和鹽田/);
  assert.match(zh,/大梅沙、小梅沙和盐田/);
  assert.match(zh,/南丫島北面、大澳、坪洲、橫瀾島、蒲台島、喜靈洲/);
  assert.match(zh,/南丫岛北面、大澳、坪洲、横澜岛、蒲台岛、喜灵洲/);
  assert.match(zh,/金山和太平山以西/);
  assert.match(zh,/这些图幅不与已发布的影像相接/);
  assert.equal(zh.includes('嘴'), false);
});
