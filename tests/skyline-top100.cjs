const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const firstExtension=require('../skyline-sites.json');
const remaining=require('../skyline-remaining.json');
const sites=[...firstExtension,...remaining.filter(site=>site.members)];
const towers=require('../dist/ranked-towers.js');
const {phrase}=require('../dist/language.js');
const members=sites.flatMap(site=>site.members);

test('ranked finder covers the full list and retains the five-way tie and unranked neighbour',()=>{
  assert.equal(firstExtension.length,86);assert.equal(sites.length,157);
  assert.equal(towers.guide.length+2,178); // Bank of China and HSBC have their own models.
  assert.equal(new Set(towers.guide.map(t=>t[1])).size,176);
  assert.deepEqual(sites.filter(s=>s.rank===100).map(s=>s.listed),[
    'Banyan Garden 2','Banyan Garden 6','Banyan Garden 7','The Pacifica 6','The Pacifica 7']);
  assert.deepEqual(sites.filter(s=>s.rank===null).map(s=>s.listed),['39 Conduit Road']);
  assert.equal(sites.filter(s=>s.rank===62).length,5);
  assert.equal(members.length,230);
  assert.equal(new Set(members.map(m=>m.uid)).size,230);
  assert.equal(new Set(members.map(m=>m.centre.join(','))).size,230);
  for(const site of sites){
    assert.match(site.source,/^https?:\/\//);
    const selected=towers.guide.find(t=>t[1]===site.id);
    assert.ok(selected,site.listed);
    const [key,,name]=selected;
    assert.ok(site.members.some(member=>member.uid===key));
    assert.equal(towers.models[key].height,Math.max(...site.members.map(m=>m.height)));
    assert.equal(name,site.names[0]);
    assert.equal(phrase(name,'zh-HK'),site.names[1]);
    assert.equal(phrase(name,'zh-CN'),site.names[2]);
  }
});

test('all 230 exterior meshes share their 2D footprint including courtyards, their roof heights and valid day/night faces',()=>{
  assert.equal(towers.extended.length,230);
  const geometry=new Set();
  for(const m of members){
    const tower=towers.models[m.uid],levels=new Set(),finishes=new Set();
    assert.deepEqual(tower.centre,m.centre);assert.equal(tower.rings,m.rings.length);
    for(const [i,ring] of m.rings.entries())assert.deepEqual(tower.chart[i],[...ring,ring[0]]);
    let triangles=0;
    towers.draw(tower,(points,ink,material,glass)=>{
      assert.match(ink,/^#[0-9a-f]{6}$/);assert.ok((Number.isInteger(material)||[61.25,62.25].includes(material))&&material>0&&material<64);
      finishes.add(glass?'windows':'solid');
      for(const pt of points){assert.ok(pt.every(Number.isFinite));levels.add(pt[1])}
      for(let i=1;i<points.length-1;i++){
        const [a,b,c]=[points[0],points[i],points[i+1]],u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);
        assert.ok(Math.hypot(u[0]*v[1]-u[1]*v[0],u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2])>.0001,m.uid);
        triangles++;
      }
    });
    assert.deepEqual([...finishes].sort(),['solid','windows']);
    assert.equal(Math.min(...levels),0);assert.equal(Math.max(...levels),m.height);
    assert.ok(triangles>20&&triangles<900,m.uid+' triangle budget');
    geometry.add(JSON.stringify(tower.points));
  }
  assert.ok(geometry.size>100);
});

test('replacement keys match the actual legacy packet records and leave adjacent podiums selectable',()=>{
  const packets=new Map();
  for(const member of members)for(const [region,x,z,height] of member.registration){
    if(!packets.has(region))packets.set(region,[]);
    packets.get(region).push([member,x,z,height]);
    assert.ok(!towers.replaces(x,z,height+1));
  }
  const root=path.join(__dirname,'../dist'),terrain=require('../dist/terrain-data.json');
  const found=new Set();
  for(const [region,registered] of packets){
    const file=region.startsWith('station-')?path.join(root,'station-areas',region+'.json'):path.join(root,region+'-buildings.json');
    const tiles=region[0]==='@'?(region==='@base'?[terrain]:terrain[region.slice(1)]):JSON.parse(fs.readFileSync(file)).tiles;
    for(const tile of tiles){
      const data=Buffer.from(tile.skyline||tile.buildings||'','base64');
      for(let pos=0;pos<data.length;){
        const height=data.readInt16LE(pos)/10,n=data.readInt16LE(pos+4),v=data.readInt16LE(pos+6),t=data.readInt16LE(pos+8);
        const start=pos+10+n*2;pos=start+v*4+2*t;
        if(height<=100)continue;
        let sx=0,sz=0;
        for(let i=0;i<v;i++){sx+=data.readInt16LE(start+i*4)*.022;sz+=data.readInt16LE(start+i*4+2)*.022}
        const east=sx/(.022*v),south=sz/(.022*v);
        const hit=registered.find(([,x,z,h])=>Math.abs(h-height)<.01&&Math.abs(x-east)<.501&&Math.abs(z-south)<.501);
        if(hit){
          assert.ok(towers.replaces(east,south,height),hit[0].uid+' '+[east,south,height]);
          found.add(hit);
        }
      }
    }
    for(const record of registered)assert.ok(found.has(record),record[0].uid+' missing from '+region);
  }
  assert.equal(members.filter(m=>!m.registration.length).length,10);
});

test('remaining source rows resolve to physical sites, including the two repeated listings and the native HSBC model',()=>{
  assert.equal(remaining.length,74);
  assert.equal(remaining.at(-1).rank,178);
  const ids=remaining.map(row=>row.id||row.existing);
  assert.equal(new Set(ids).size,72);
  const built=remaining.filter(row=>row.members);
  assert.equal(built.flatMap(s=>s.members).length,112);
  assert.deepEqual(remaining.filter(r=>r.existing).map(r=>r.existing),
    ['hsbc-main-building','ranked-manhattan-place','ranked-one-silversea']);
  const family=id=>built.find(row=>row.family===id).members;
  assert.deepEqual(family('lippo').map(m=>[m.surveyName,m.height]),
    [['Lippo Centre Tower 1',186],['Lippo Centre Tower 2',172]]);
  assert.deepEqual(family('belair').map(m=>m.surveyName),['Bel-Air No.8 Tower 8A','Bel-Air No.8 Tower 8B']);
  assert.deepEqual(['oceanshores','metroharbour','silversea'].map(id=>family(id).length),[15,10,7]);
  const jardine=towers.models[family('jardine')[0].uid],axes=new Set();
  towers.draw(jardine,(_,ink,material)=>{if(material%1)axes.add(material)});
  assert.deepEqual([...axes].sort(),[61.25,62.25]);
  assert.equal(jardine.height,178.5);
  const henderson=towers.models[family('henderson')[0].uid];
  assert.ok(new Set(henderson.points.map(p=>p[1])).size>30);
  assert.ok(towers.models[family('sinoplaza')[0].uid].panel);
  assert.ok(towers.replaces(-3358.625,17216.562500000004,175));
  assert.ok(!towers.replaces(-3358.625,17216.57,175));
});

test('sun and moon towers leave an open arch, the sky gardens have two open levels, and estate members retain individual tops',()=>{
  const byFamily=f=>sites.find(s=>s.family===f),arch=byFamily('arch').members;
  const [a,b]=arch.map(m=>m.centre);
  const u=b[0]-a[0],v=b[1]-a[1],mid=(u*u+v*v)/2;
  for(const level of [75,150,190,227]){
    let crosses=false;
    for(const m of arch)towers.draw(towers.models[m.uid],p=>{
      const ys=p.map(q=>q[1]);if(Math.min(...ys)>=level||Math.max(...ys)<=level)return;
      const xs=p.map(q=>(q[0]-a[0])*u+(q[2]-a[1])*v);
      if(Math.min(...xs)<=mid&&Math.max(...xs)>=mid)crosses=true;
    });
    assert.equal(crosses,level===150||level===190,'arch sightline at '+level);
  }
  const hysan=towers.models[byFamily('hysan').members[0].uid];
  assert.equal(new Set(hysan.faces.filter(([m])=>m==='garden').flatMap(([, ...ids])=>ids.map(i=>hysan.points[i][1]))).size,2);
  assert.deepEqual(byFamily('lp6').members.map(m=>m.height),[212,212,206,206]);
  assert.deepEqual(sites.find(s=>s.listed.includes('Le Splendeur')).members.map(m=>m.height),[209,200,191]);
  assert.deepEqual(sites.find(s=>s.listed.includes('Le Prestige')).members.map(m=>m.height),[189,200,200,200]);
  assert.deepEqual(sites.filter(s=>s.family==='capitol').map(s=>s.members[0].height),[200,206,206,212.1,212.1]);
  const ifc=towers.models[byFamily('oneifc').members[0].uid];
  assert.ok(ifc.faces.some(([m])=>m==='silver')&&ifc.panel&&ifc.registration.length===1);
});
