const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const site=require('../dist/old-tai-po-railway-station.js');
const {phrase}=require('../dist/language.js');
const data=require('../dist/terrain-data.json');
const load=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
const hash=p=>crypto.createHash('sha256').update(p==='dist/outdoor-data.js'?require('./helpers/pre-cuhk-water.cjs')(p,load(p)):load(p)).digest('hex');
const stock='M-4125,-1368l-6,-10 -1,1 -3,-4 -9,6 2,5 8,8z';
const m=.022;
function* packed(encoded){
  const b=Buffer.from(encoded,'base64');let k=0;
  const n=()=>{const v=b.readInt16LE(k);k+=2;return v;};
  while(k<b.length){
    const h=n()/10,s=n(),l=n(),p=n(),count=n();
    const lengths=Array.from({length:l},n),vs=Array.from({length:p},()=>[n()*m,0,n()*m]);
    k+=count*2;yield {h,s,lengths,vs};
  }
}
function ground(x,z){
  const u=(x*m-data.x0)/data.step, v=(z*m-data.z0)/data.step, i=Math.floor(u), j=Math.floor(v),a=u-i,b=v-j;
  const cells=Buffer.from(data.cells,'base64');
  const val=(col,row)=>{const n=4*(row*data.cols+col);return cells.readUInt16LE(n)*Math.min(1,Math.max(0,(cells[n+2]-128)/16));};
  const nw=val(i,j),ne=val(i+1,j),sw=val(i,j+1),se=val(i+1,j+1);
  return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
}
const stripSource=load('dist/outdoors.js').toString().match(/  function strips\(rings,emit\)\{[\s\S]*?\n  \}/)?.[0];
const strips=vm.runInNewContext(stripSource+'\nstrips;');
const polygonArea=r=>Math.abs(r.reduce((sum,[x,z],i)=>{const [a,b]=r[(i+1)%r.length];return sum+x*b-z*a;},0))/2;
test('the revised chart keeps only the surveyed Old Tai Po Market Railway Station outline',()=>{
  assert.equal(site.oid,100207);
  assert.equal(new URL(site.source).searchParams.get('objectIds'),'100207');
  assert.equal(site.outline.length,12);assert.equal(new Set(site.outline.map(p=>p.join(','))).size,12);
  assert.ok(Math.abs(polygonArea(site.outline)-193.7656)<.04);
  const outdoor=vm.runInNewContext(load('dist/outdoor-data.js').toString()+'\nHarbourOutdoorData;');
  const result=site.replaceChart(outdoor.buildings);
  assert.equal(result.matched,true);
  assert.equal(JSON.stringify(result.paths),JSON.stringify(outdoor.buildings.map(([k,d])=>[k,k==='shatin-low'?d.replace(stock,''):d])));
  for(const input of [[['shatin-low',stock+stock]],[['shatin-low','M0,0z']],[['unknown',stock]]]){
    const unchanged=site.replaceChart(input);assert.equal(unchanged.matched,false);assert.equal(unchanged.paths,input);
  }
  const created=[],attrs={};
  site.drawChart({appendChild:n=>created.push(n)},
    {createElementNS:(_,tag)=>({tag,setAttribute:(k,v)=>{attrs[k]=v;}})});
  assert.equal(created[0].tag,'path');assert.equal(attrs['data-survey-id'],100207);assert.equal(attrs['data-model'],site.place.id);
  assert.equal(attrs['d'],'M'+site.outline.map(p=>p.join(',')).join('L')+'Z');
});
test('exact historic station replaces one stock outline in only the expected Tai Po detail tile',()=>{
  const found=[];
  data.taiPo.forEach((tile,i)=>{
    for(const layer of ['skyline','detail']){
      assert.equal(site.applies(tile,layer),i===10&&layer==='detail');
      [...packed(tile[layer])].forEach(({s,h,lengths,vs},row)=>{if(site.matches(s,h,lengths,vs))found.push([i,layer,row]);});
    }
  });
  assert.deepEqual(found,[[10,'detail',147]]);
  assert.equal(site.applies({...data.taiPo[10],bounds:[...data.taiPo[10].bounds.slice(0,4),31]},'detail'),false);
  const rec=[...packed(data.taiPo[10].detail)][147];
  assert.equal(site.matches(1,rec.h,rec.lengths,rec.vs),false);
  assert.equal(site.matches(rec.s,rec.h+.01,rec.lengths,rec.vs),false);
  assert.equal(site.matches(rec.s,rec.h,rec.lengths,rec.vs.map(([x,y,z],i)=>[x+(i===3?.002:0),y,z])),false);
});
test('original illustrative roof stays within the surveyed footprint and height, with terrain-contact walls',()=>{
  const geometry=[];site.draw((points,ink)=>geometry.push({points,ink}),ground,strips);
  assert.ok(geometry.length>=50);
  const flat=geometry.flatMap(x=>x.points);
  assert.equal(site.baseHeight,12.4);assert.equal(site.topHeight,20);
  assert.equal(Math.max(...flat.map(p=>p[1])),site.topHeight);
  assert.ok(geometry.some(g=>g.ink==='#925650'),'track-side trim');
  assert.ok(geometry.some(g=>g.ink==='#416963'),'central ridge');
  const roof=geometry.filter(g=>['#525c5a','#616966','#416963','#495655','#3d5e58','#465451','#59635e','#68716c'].includes(g.ink));
  const roofArea=roof.reduce((sum,face)=>sum+polygonArea(face.points.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(roofArea-polygonArea(site.outline))<.02,String(roofArea));
  const feet=geometry.filter(g=>g.ink==='#d2c2a2').flatMap(g=>g.points.slice(0,2));
  assert.ok(feet.length>24);
  for(const [x,h,z] of feet)assert.ok(Math.abs(h-(Math.min(12.4,ground(x,z))-.05))<1e-8);
  assert.ok(Math.max(...site.outline.map(p=>ground(...p)))<13.8);
});
test('ordinary mode preference, localized heritage close-up and unchanged terrain, rails and neighbouring heritage assets',()=>{
  assert.equal(site.place.id,'old-tai-po-market-railway-station');
  assert.equal(site.place.recreationSite,true);
  assert.equal(site.place.chartOnly,undefined);
  assert.equal(phrase(site.place.name,'zh-HK'),'舊大埔墟火車站');
  assert.equal(phrase(site.place.name,'zh-CN'),'旧大埔墟火车站');
  assert.match(phrase(site.place.detail,'zh-HK'),/瓦頂及外觀細節為示意/);
  assert.match(phrase(site.place.detail,'zh-CN'),/瓦顶及外观细节为示意/);
  assert.match(load('dist/explore.html').toString(),/old-tai-po-railway-station\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/old-tai-po-railway-station\.js/);
  const render=load('dist/harbour-orbit.js').toString();
  const y=render.match(/heights\[k\]=(\.\d+)\+(\.\d+)\*metres\*clamp\(coast\[k\]/);
  assert.ok(y);
  assert.ok(render.includes('[x*.022,'+y[1]+'+h*'+y[2]+',z*.022]'));
  assert.ok(render.includes('(terrainHeight(x*.022,z*.022)-'+y[1]+')/'+y[2]));
  assert.match(render,/taiPoStationTiles\.has\(tile\)&&HarbourOldTaiPoRailwayStation\.applies\(tile,layer\)/);
  for(const [f,h] of Object.entries({
    'dist/terrain-data.json':'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c',
    'dist/outdoor-data.js':'87d6c3822bef54c1641ae9bb2635014cfe384ec1e3c4bd930ad7912630c9aa31',
    'dist/rail-paths.js':'98e3dfa2d44234c4065633f2689f81ac2553675c00175c6214347efd43320cb2',
    'dist/green-hub.js':'faf015a21fe78c9a7f852d7dea7b5c4cf88dc821f74e2c3472f5f030716301d9',
    'dist/ping-shan-library.js':'6ab62cfc8f32803c01dccd46a27f16b22726bd117aed89bb587c86a9552bc083'
  }))assert.equal(hash(f),h);
});
