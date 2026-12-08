const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const t=require('../dist/tung-chung-east.js'),r=require('../dist/recreation-sites.js');
const parks=require('../dist/urban-parks.js'),coast=require('../dist/coast.js');
const {phrase}=require('../dist/language.js');
const area=ps=>Math.abs(ps.reduce((sum,[x,z],i)=>{
  const [X,Z]=ps[(i+1)%ps.length];return sum+x*Z-z*X;
},0))/2;
const contains=(r,x,z)=>r.reduce((inside,[x1,z1],i)=>{
  const [x2,z2]=r[(i+1)%r.length];
  return (z1>z)!==(z2>z)&&x<(x2-x1)*(z-z1)/(z2-z1)+x1?!inside:inside;
},false);
test('the mapped promenade is 2D only and both surveyed outlines remain inside existing detailed land',()=>{
  assert.equal(t.boundary.length,18);
  assert.deepEqual(t.boundary[0],t.boundary.at(-1));
  assert.equal(new Set(t.boundary.slice(0,-1).map(p=>p.join(','))).size,17);
  assert.ok(Math.abs(area(t.boundary)-13445.8)<.1);
  assert.equal(r.data[t.site.id],undefined);
  assert.equal(parks.scenery[t.site.id],undefined);
  const parent={},results=[];
  t.chart(parent,(tag,attrs,node)=>results.push({tag,attrs,node}));
  const [{tag,attrs,node}]=results;
  assert.equal(results.length,1);assert.equal(tag,'path');assert.equal(node,parent);
  assert.equal(attrs['data-chart-only'],t.site.id);
  assert.equal(attrs['pointer-events'],'none');
  assert.match(attrs.d,/^M[^Z]+Z$/);
  const near=coast.rings().map(a=>[a,a.reduce(([l,t,r,b],[x,z])=>[
    Math.min(x,l),Math.min(z,t),Math.max(x,r),Math.max(z,b)],[Infinity,Infinity,-Infinity,-Infinity])])
    .filter(([,b])=>b[0]<-26767&&b[2]>-27160&&b[1]<15653&&b[3]>15530);
  const land=(x,z)=>near.reduce((inside,[r,[l,t,R,B]])=>
    x>=l&&x<=R&&z>=t&&z<=B&&contains(r,x,z)?!inside:inside,false);
  const sample=([l,t,r,b],poly,step,inside)=>{
    let n=0;
    for(let x=l+.5;x<r;x+=step)for(let z=t+.5;z<b;z+=step)if(contains(poly,x,z)){
      assert.ok(land(x,z),'outside chart land: '+x+','+z);
      assert.ok(!inside||contains(inside,x,z),'CLC outside promenade: '+x+','+z);n++;
    }
    return n;
  };
  assert.equal(sample([-27160,15530,-26767,15653],t.boundary,2),3359);
  assert.equal(sample([-26916,15602,-26842,15635],t.survey.ring,1,t.boundary),1460);
});
test('the bound main CLC uses the measured roof and one simplified exterior without adding grounds',()=>{
  const {survey,clc,data}=t;
  assert.equal(survey.oid,331009);assert.equal(survey.id,1810096955);
  assert.ok(Math.abs(area(survey.ring)-1460.68)<.1);
  const roof=data[clc.id];assert.equal(roof.chartRoofPlan.length,1);
  assert.deepEqual(roof.areas,[]);assert.deepEqual(roof.lines,[]);assert.deepEqual(roof.points,[]);
  const faces=[];
  t.draw((points,ink,lift,anchor)=>faces.push({points,ink,lift,anchor}));
  assert.equal(faces.length,10);
  assert.ok(faces.every(f=>f.lift===0&&f.anchor===clc.point));
  assert.ok(faces.every(f=>f.points.every(([x,y,z])=>survey.ring.some(p=>p[0]===x&&p[1]===z)
    &&(y===-.70||Math.abs(y-7.2)<.0001))));
  const tops=faces.filter(f=>f.points.every(p=>p[1]>0));
  assert.equal(tops.length,4);
  assert.ok(Math.abs(tops.reduce((a,f)=>a+area(f.points.map(([x,,z])=>[x,z])),0)-area(survey.ring))<.0001);
});
test('both named locations and chart/terrain distinction are trilingual and registered in the two builds',()=>{
  assert.equal(t.site.chartOnly,true);assert.equal(t.clc.chartOnly,undefined);
  assert.ok(r.sites.includes(t.site)&&r.sites.includes(t.clc));
  assert.equal(phrase(t.site.name,'zh-HK'),'東涌東海濱長廊');
  assert.equal(phrase(t.site.name,'zh-CN'),'东涌东海滨长廊');
  assert.equal(phrase(t.clc.name,'zh-HK'),'東涌社區聯絡中心');
  assert.equal(phrase(t.clc.name,'zh-CN'),'东涌社区联络中心');
  assert.match(phrase(t.site.detail,'zh-HK'),/只在 2D 地圖顯示/);
  assert.match(phrase(t.site.detail,'zh-CN'),/仅在 2D 地图中显示/);
  assert.match(phrase(t.clc.detail,'zh-HK'),/外觀已簡化/);
  assert.match(phrase(t.clc.detail,'zh-CN'),/外观作了简化/);
  for(const n of ['dist/index.html','build_offline.py'])
    assert.match(fs.readFileSync(path.join(__dirname,'..',n),'utf8'),/tung-chung-east\.js/);
});
