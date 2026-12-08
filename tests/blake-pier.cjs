const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const b=require('../dist/blake-pier.js'),stanley=require('../dist/stanley-buildings.json');
const r=require('../dist/recreation-sites.js'),u=require('../dist/urban-parks.js');
const north=require('../dist/north-district-lake.js'),f=require('../dist/film-archive.js');
const {phrase}=require('../dist/language.js');

test('the official roof outline is one 2D SVG path over the existing independent pier deck',()=>{
  assert.equal(b.oid,229353);
  assert.equal(b.ring.length,6);
  const area=ps=>Math.abs(ps.reduce((a,[x,y],i)=>{
    const [X,Y]=ps[(i+1)%ps.length];return a+x*Y-y*X;
  },0))/2;
  assert.ok(Math.abs(area(b.ring)-411.52)<.10);
  const decks=stanley.spaces.areas.filter(([s,rs])=>s==='pier'&&rs[0][0].join(',')==='569,24080');
  assert.equal(decks.length,1);
  assert.equal(new Set(decks[0][1][0].map(p=>p.join(","))).size,14);
  assert.equal(area(decks[0][1][0]),696);
  const parent={},items=[];
  b.chart(parent,(tag,attrs,node)=>items.push({tag,attrs,node}));
  assert.equal(items.length,1);
  assert.equal(items[0].tag,'path');
  assert.equal(items[0].node,parent);
  assert.equal(items[0].attrs['data-chart-only'],b.id);
  assert.equal(items[0].attrs['data-roof-id'],b.oid);
  assert.match(items[0].attrs.d,/^M[^Z]+Z$/);
  assert.equal(items[0].attrs['pointer-events'],'none');
});
test('Blake Pier has readable trilingual chart-only text and no 3D geometry; sibling locations stay registered',()=>{
  assert.equal(b.site.chartOnly,true);
  assert.equal(r.heritageSites.filter(p=>p.id===b.id).length,1);
  assert.equal(r.data[b.id],undefined);
  assert.equal(u.scenery[b.id],undefined);
  assert.ok(r.heritageSites.some(p=>p.id===f.id));
  assert.ok(u.scenery[f.id]);
  assert.equal(north.place.chartOnly,true);
  assert.equal(phrase(b.site.name,'zh-HK'),'赤柱卜公碼頭');
  assert.equal(phrase(b.site.name,'zh-CN'),'赤柱卜公码头');
  assert.match(phrase(b.site.detail,'zh-HK'),/只在 2D 顯示；3D 維持原有畫面/);
  assert.match(phrase(b.site.detail,'zh-CN'),/只在 2D 显示；3D 保持原有画面/);
  assert.match(b.site.detail,/only in 2D; the 3D view is unchanged/);
  for(const f of ['dist/index.html','build_offline.py']){
    assert.match(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),/blake-pier\.js/);
  }
});
