const {test}=require('node:test');
const assert=require('node:assert/strict');
const urban=require('../dist/urban-parks.js');
const parks=require('../dist/kowloon-gardens.js');
const recreation=require('../dist/recreation-sites.js');
const {phrase}=require('../dist/language.js');
const kinds=(id,k)=>parks.data[id].areas.filter(([kind])=>kind===k);

test('each Kowloon place has its own mapped ground, translated description and finder camera',()=>{
  assert.equal(parks.sites.length,18);
  assert.equal(new Set(parks.sites.map(p=>p.id)).size,18);
  for(const site of parks.sites){
    const {id,point:[x,z]}=site;
    assert.equal(urban.scenery[id],parks.data[id],id);
    assert.equal(recreation.sites.find(s=>s.id===id).name,site.name,id);
    const [l,t,r,b]=parks.data[id].bounds;
    assert.ok(x>=l&&x<=r&&z>=t&&z<=b,id);
    for(const field of ['name','detail'])for(const language of ['zh-HK','zh-CN']){
      const translated=phrase(site[field],language);
      assert.match(translated,/[\u3400-\u9fff]/,site[field]);
    }
    for(const [kind,rings] of parks.data[id].areas){
      assert.ok(urban.styles[kind],id+': '+kind);
      assert.ok(rings.every(ring=>ring.length>=4),id);
    }
    for(const [kind] of parks.data[id].lines)assert.ok(urban.lineStyles[kind],id+': '+kind);
  }
});
test('the western fountain and the two different Salisbury gardens stay geographically distinct',()=>{
  const id='urban-council-centenary-garden-west';
  assert.equal(kinds(id,'garden-water').length,1);
  assert.equal(parks.data[id].points.filter(([k])=>k==='fountain').length,7);
  assert.ok(parks.data[id].bounds[2]<-2800);
  assert.ok(parks.data['salisbury-road-garden'].bounds[0]>-2850);
  assert.ok(parks.data['salisbury-road-garden'].lines.length>=2);
});
test('court layouts and harbour-side playground survive the data bake',()=>{
  assert.equal(kinds('kings-park-recreation-ground','tennis').length,6);
  assert.equal(kinds('cherry-street-park','tennis').length,4);
  assert.equal(kinds('club-de-recreio','tennis').length,6);
  assert.equal(kinds('club-de-recreio','grass-tennis').length,1);
  assert.equal(kinds('ho-man-tin-east-service-reservoir-playground','turf-soccer').length,2);
  const play=parks.data['tai-wan-shan-park-childrens-playground'];
  assert.equal(kinds('tai-wan-shan-park-childrens-playground','basketball').length,2);
  assert.ok(play.points.some(([kind])=>kind==='swing'));
  assert.ok(kinds('hutchison-park','garden-water').length>=2);
  assert.equal(parks.data['hutchison-park'].lines.filter(([kind])=>kind==='garden-footbridge').length,3);
});
test('park meshes produce finite geometry in the same area as their finder entry',()=>{
  for(const id of ['urban-council-centenary-garden-west','tai-wan-shan-park-childrens-playground','hutchison-park','kings-park-recreation-ground']){
    const park=parks.data[id],[l,t,r,b]=park.bounds;
    let count=0;
    urban.parkLandmarks(id,park,(ps,c)=>{
      assert.match(c,/^#[0-9a-f]{6}$/i);
      assert.ok(ps.every(([x,y,z])=>Number.isFinite(y)&&x>=l-5&&x<=r+5&&z>=t-5&&z<=b+5),id);
      count++;
    });
    assert.ok(count>10,id);
  }
  const stops=new Set(recreation.guides.map(([id])=>id));
  assert.ok(parks.sites.every(({id})=>stops.has(id)));
});
