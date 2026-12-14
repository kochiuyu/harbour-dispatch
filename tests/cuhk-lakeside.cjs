const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const art=require('../dist/cuhk-lakeside');
const recreation=require('../dist/recreation-sites');
const {phrase}=require('../dist/language');
const source=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const shores=vm.runInNewContext(source('outdoor-data.js')+';HarbourOutdoorData.shores');
test('only the two complete mapped bridge paths receive raised models',()=>{
  const paths=Array.from(shores.paths.filter(art.replacesPath),p=>JSON.parse(JSON.stringify(p[1])));
  assert.deepEqual(paths.sort((a,b)=>a.length-b.length),[
    [[474,2133],[474,2150]],[[551,2168],[569,2162],[573,2141],[595,2133]]]);
  assert.equal(art.replacesPath(['path',[[474,2133],[475,2150]]]),false);
  assert.equal(art.replacesPath(['road',paths[0]]),false);
});
test('three translated recreation stops emit finite, bounded faces above their mapped anchors',()=>{
  for(const s of art.sites){
    assert.equal(recreation.sites.filter(p=>p.id===s.id).length,1);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(s.name,lang),s.name);
      assert.notEqual(phrase(s.detail,lang),s.detail);
    }
    const [l,t,r,b]=art.data[s.id].bounds,faces=[];
    recreation.fixtures(s.id,recreation.data[s.id],(ps,ink,lift)=>{
      assert.match(ink,/^#[0-9a-f]{6}$/);
      assert.ok(lift>.062);
      for(const [x,h,z] of ps)assert.ok(x>=l&&x<=r&&z>=t&&z<=b&&Number.isFinite(h));
      faces.push(ps);
    });
    assert.ok(faces.length>30);
    if(s.id==='cuhk-arched-bridge'){
      const soffit=faces.filter(ps=>ps.every(p=>Math.abs(p[2]-2141.5)<2));
      assert.ok(soffit.length && soffit.every(ps=>ps.every(p=>p[1]>1)));
    }
    if(s.id==='cuhk-lions-pavilion'){
      assert.ok(Math.abs(s.point[0]-496.62)<.01&&Math.abs(s.point[1]-2120.83)<.01);
      assert.ok(Math.max(...faces.flat().map(p=>p[1]))>5);
    }
  }
});
test('chart places decks and both viewing platforms over the Tolo paths',()=>{
  const groups=new Map();
  art.chart((tag,attrs,parent)=>{
    if(tag==='g'){const paths=[];groups.set(attrs['data-cuhk-lakeside'],paths);return paths}
    parent.push(attrs);
  },[]);
  assert.equal(groups.get('cuhk-arched-bridge').length,2);
  assert.equal(groups.get('cuhk-crooked-bridge').length,10);
  assert.equal(groups.get('cuhk-lions-pavilion').length,3);
  for(const paths of groups.values())for(const p of paths)assert.match(p.d,/^M[\d.,L]+Z$/);
  const renderer=source('outdoors.js');
  assert.ok(renderer.indexOf('HarbourCuhkLakeside.chart(element,shoreLayer)')>renderer.indexOf('paintSpaces(shoreLayer,'));
});
