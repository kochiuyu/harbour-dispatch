'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const {phrase}=require('../dist/language');
const lakeside=require('../dist/cuhk-lakeside');
const ctx=vm.createContext({});
for(const f of ['landmark-data.js','campuses.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',f),'utf8'),ctx,{filename:f});
}
const {CUHKGuide:guide,HarbourCampuses:campus}=vm.runInContext('({CUHKGuide,HarbourCampuses})',ctx);
test('the campus tour connects all landmark, lakeside and existing outdoor views exactly once',()=>{
  const ids=guide.sections.flatMap(([,items])=>items);
  assert.equal(ids.length,35);
  assert.deepEqual(new Set(ids),new Set([...Object.keys(guide.places),...lakeside.sites.map(s=>s.id),
    'outdoor-lingnan-stadium','outdoor-lake-ad-excellentiam','outdoor-pond-of-virtue']));
  assert.equal(campus.places.cuhk.campus,'cuhk');
  for(const lang of ['zh-HK','zh-CN']){
    for(const text of ['Campus overview','CUHK landmarks','Next campus stop','Previous campus stop',
      ...guide.sections.map(([t])=>t),...Object.values(guide.places).flatMap(p=>[p.name,p.detail])]){
      assert.notEqual(phrase(text,lang),text,lang+' '+text);
    }
  }
});
test('campus stops resolve to distinct CUHK footprints and two outdoor stops have no roof',()=>{
  const buildings=new Set();
  for(const [id,p] of Object.entries(guide.places)){
    assert.ok([p.x,p.y,p.zoom,p.detailZoom,p.bearing,p.tilt,p.lookHeight].every(Number.isFinite),id);
    const ring=campus.footprint((p.x-50)*87,(p.y-50)*58);
    if(['cuhk-gate','cuhk-mall'].includes(id))assert.ok(!ring,id);
    else {assert.ok(ring?.length>=3,id);buildings.add(ring)}
  }
  assert.equal(buildings.size,27);
});
test('the avenue, sculpture and library stay on Central Campus with finite heights',()=>{
  const anchors=new Set();
  let faces=0;
  guide.landscape((points,ink,x,z)=>{
    assert.match(ink,/^#[0-9a-f]{6}$/i);
    if(x!=null)anchors.add(x+','+z);
    for(const [east,h,south] of points){
      assert.ok(east>60&&east<315&&south>1710&&south<1780&&Number.isFinite(h));
    }
    faces++;
  });
  assert.ok(faces>500);
  assert.ok(anchors.has('91,1740'));
  assert.equal(anchors.size,33);
  for(const draw of [guide.entrance,guide.library]){
    let count=0;
    draw((x,z,h,w,d,r)=>{
      assert.ok([x,z,h,w,d,r].every(Number.isFinite));
      assert.ok(w>0&&d>0&&r>0);
      count++;
    });
    assert.ok(count>10);
  }
});

const upper=vm.runInContext('CUHKUpper',ctx);
test('college towers share the Finder anchors and have straight or flared shoulders on the correct axis',()=>{
  const tops=[];
  for(const t of upper.towers){
    const p=guide.places[t.id];
    assert.ok(Math.hypot((p.x-50)*87-t.x,(p.y-50)*58-t.z)<1e-6);
    const levels=new Set(),faces=[];
    upper.waterTower(t,(pts,ink,x,z)=>{
      assert.equal(t.x,x);assert.equal(t.z,z);
      assert.match(ink,/^#[0-9a-f]{6}$/i);
      for(const [a,h,b] of pts){
        assert.ok(Math.hypot(a-x,b-z)<8.4&&h>=-4&&h<t.h+1.2);
        if(h>t.h-10.4&&h<t.h-6.6&&Math.abs(t.curve?a-x:b-z)>t.stem+.001)levels.add(h);
      }
      faces.push(pts);
    });
    assert.equal(levels.size>5,t.curve);
    const lid=faces.find(ps=>ps.every(([,h])=>h===t.h));
    const widths=[0,2].map(i=>Math.max(...lid.map(a=>a[i]))-Math.min(...lid.map(a=>a[i])));
    assert.equal(widths[0]>widths[1],t.curve);
    tops.push(t.h);
  }
  assert.deepEqual(tops,[34.7,32.8]);
});
test('one existing Tolo science block matches every vertex, with no tower blocks to duplicate',()=>{
  const terrain=require('../dist/terrain-data.json');
  const matches=[];
  for(const tile of [...terrain.pakShekKok,...terrain.shaTin,...terrain.neighbourhoods,terrain]){
    for(const key of ['skyline','detail','buildings']){
      if(!tile[key])continue;
      const data=Buffer.from(tile[key],'base64');
      for(let i=0;i<data.length;){
        const h=data.readInt16LE(i)/10,n=data.readInt16LE(i+6),ix=data.readInt16LE(i+8);
        i+=10+2*data.readInt16LE(i+4);
        const base=Array.from({length:n},(_,j)=>[data.readInt16LE(i+4*j)*.022,0,data.readInt16LE(i+4*j+2)*.022]);
        if(upper.scienceMatch(base,h))matches.push(base);
        for(const t of upper.towers){
          if(Math.abs(h-t.h)<.01)assert.ok(base.some(([x,,z])=>Math.hypot(x/.022-t.x,z/.022-t.z)>9));
        }
        i+=4*n+ix*2;
      }
    }
  }
  assert.equal(matches.length,1);
  assert.equal(upper.scienceMatch(matches[0],40.6),false);
  matches[0][8][0]+=.022;
  assert.equal(upper.scienceMatch(matches[0],40.4),false);
});
test('patterned glass covers five storeys on both wings of the curved south wall',()=>{
  const rows=new Map(),inks=new Set(),turns=new Set(),marks=[];
  upper.science((ps,ink,mat)=>{
    assert.ok(ps.flat().every(Number.isFinite));
    if(mat!==58||ps[2][1]-ps[0][1]<4)return;
    inks.add(ink);
    const [x,h,z]=ps[0];
    if(!rows.has(h))rows.set(h,[]);
    rows.get(h).push(x);turns.add(z);
  },(...params)=>assert.ok(params.slice(0,6).every(Number.isFinite)));
  assert.equal(rows.size,5);
  assert.ok(inks.size>12&&turns.size>55);
  for(const xs of rows.values())assert.ok(Math.min(...xs)<=333&&Math.max(...xs)>=407);
  upper.chart((tag,color,attrs)=>marks.push(attrs));
  for(const t of upper.towers)assert.equal(marks.filter(a=>a['data-cuhk-roof']===t.id).length,5);
  assert.equal(marks.filter(a=>a['data-cuhk-front']==='south').length,24);
  guide.hillside((ps,ink,x,z)=>assert.ok([x,z,...ps.flat()].every(Number.isFinite)));
});

const east=vm.runInContext('CUHKEast',ctx);
test('Eastern Campus offers separate selections for the school, hotel and hospital',()=>{
  const chart=new Map();
  east.chart((tag,ink,attrs)=>{
    assert.equal(tag,'path');
    const id=attrs['data-cuhk-east'];
    assert.ok(guide.places[id]);
    assert.doesNotMatch(attrs.d,/NaN|Infinity|undefined/);
    if(!chart.has(id))chart.set(id,new Set());
    chart.get(id).add(attrs.d);
  });
  assert.equal(chart.size,3);
  for(const {id,anchor:[x,z],roof} of east.sites){
    const stop=guide.places[id];
    assert.ok(Math.hypot((stop.x-50)*87-x,(stop.y-50)*58-z)<1e-6);
    assert.equal(campus.footprint(x,z),roof);
    assert.ok(chart.get(id).has('M'+roof.map(p=>p.join(' ')).join('L')+'Z'));
  }
  assert.equal(campus.footprint(674,2485),undefined);
  assert.equal(new Set(east.sites.map(s=>guide.places[s.id].bearing)).size,3);
});
test('exactly eight blocks across the base map, Pak Shek Kok and University Station are replaced',()=>{
  const terrain=require('../dist/terrain-data.json'),station=require('../dist/station-areas/station-10-10.json');
  function matches(tiles){
    const hits=[];
    for(const tile of tiles)for(const key of ['skyline','detail','buildings']){
      if(!tile[key])continue;
      const data=Buffer.from(tile[key],'base64');
      for(let i=0;i<data.length;){
        const h=data.readInt16LE(i)/10,n=data.readInt16LE(i+6),ix=data.readInt16LE(i+8);
        i+=10+2*data.readInt16LE(i+4);
        const base=Array.from({length:n},(_,j)=>[data.readInt16LE(i+4*j)*.022,0,data.readInt16LE(i+4*j+2)*.022]);
        if(east.replaces(base,h)){
          hits.push(h);
          assert.equal(east.replaces(base,h+.1),false);
          base[n-1][0]+=.022;
          assert.equal(east.replaces(base,h),false);
        }
        i+=4*n+ix*2;
      }
    }
    return hits.sort((a,b)=>a-b);
  }
  assert.deepEqual(matches([terrain]),[71.8,91]);
  assert.deepEqual(matches(terrain.pakShekKok),[51,70.5]);
  assert.deepEqual(matches(station.tiles),[10.7,27.9,27.9,65.3]);
});
test('Eastern Campus surfaces include the staggered fins, room bands, outdoor pool and clinical terraces',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../dist/outdoors.js'),'utf8');
  const strips=vm.runInNewContext(src.slice(src.indexOf('  function strips('),src.indexOf('  function airportGround('))+';strips');
  const models=[];
  for(const {id,anchor:[x,z]} of east.sites){
    const heights=new Map(),inks=new Set();
    east.draw(id,(ps,ink,mat)=>{
      assert.ok(ps.length>=3&&ps.flat().every(Number.isFinite));
      assert.ok(!mat||mat===58);
      assert.match(ink,/^#[0-9a-f]{6}$/);
      for(const [a,h,b] of ps)assert.ok(h>=-5&&h<104&&Math.hypot(a-x,b-z)<115);
      inks.add(ink);
      if(!heights.has(ink))heights.set(ink,new Set());
      heights.get(ink).add(ps[0][1]);
    },strips);
    assert.ok(inks.size>=12);
    models.push(heights);
  }
  assert.ok(models[0].get('#f7f6f2').has(70.5));
  assert.equal(models[1].get('#4eb6c1').size,1);
  assert.ok(models[1].get('#b4cfcd').size>=20);
  assert.ok(models[2].get('#7c9858').has(33.5));
  assert.ok(models[2].get('#92a1a8').has(71.8));
});
const architecture=vm.runInContext('CUHKArchitecture',ctx);
test('all 15 detailed exteriors draw at their own anchors on the chart and in terrain',()=>{
 const ids=new Set();
 architecture.chart((type,ink,attrs)=>{
   if(attrs.d)assert.doesNotMatch(attrs.d,/NaN|undefined|Infinity/);
   if(attrs['data-cuhk-detail'])ids.add(attrs['data-cuhk-detail']);
 });
 assert.equal(ids.size,15);
 for(const site of architecture.sites){
   const {id,anchor:[x,z]}=site;
   assert.ok(ids.has(id));
   const p=guide.places[id];
   assert.ok(Math.abs((p.x-50)*87-x)<.001&&Math.abs((p.y-50)*58-z)<.001);
   assert.equal(campus.footprint(x,z),site.roof);
   const ink=new Set(),ys=[];
   architecture.draw(site,(ps,color)=>{
     assert.match(color,/^#[0-9a-f]{6}$/i);
     ink.add(color);
     for(const [e,h,s] of ps){
       assert.ok([e,h,s].every(Number.isFinite));
       assert.ok(Math.abs(x-e)<80&&Math.abs(z-s)<80,id);
       ys.push(h);
     }
   });
   assert.ok(ys.length>100&&ink.size>=3,id+' '+ink.size+' '+ys.length);
   if(site.model==='clock')assert.ok(Math.max(...ys)<11);
   if(site.model==='morning')assert.ok(Math.max(...ys)>50);
   if(site.model==='courtyard')assert.ok(ink.has('#648e83'));
   if(site.model==='harmony')assert.ok(ink.has('#83b3bd'));
   if(site.model==='chapel')assert.ok(ys.length>1400);
 }
});
test('replacement keys remove only the reviewed geometry and never a neighbour or a changed packet',()=>{
 const terrain=require('../dist/terrain-data.json');
 const touched=[];
 function scan(tile){
   if(typeof tile!=='object'||!tile)return;
   for(const [key,value]of Object.entries(tile)){
     if(typeof value==='object'){scan(value);continue}
     if(!['skyline','detail','buildings','neighbourhoods','cuhk'].includes(key)||typeof value!=='string')continue;
     const data=Buffer.from(value,'base64');
     for(let i=0;i+10<=data.length;){
       const h=data.readInt16LE(i)/10,rings=data.readInt16LE(i+4),n=data.readInt16LE(i+6),ix=data.readInt16LE(i+8);
       if(rings<1||n<3||n>3000)break;
       i+=10+2*rings;
       const base=Array.from({length:n},(_,j)=>[data.readInt16LE(i+4*j)*.022,0,data.readInt16LE(i+4*j+2)*.022]);
       if(architecture.replaces(base,h)){
         touched.push(h);
         assert.equal(architecture.replaces(base,h+.1),false);
         base[n-1][0]+=.022;
         assert.equal(architecture.replaces(base,h),false);
       }
       i+=4*n+ix*2;
     }
   }
 }
 scan(terrain);
 assert.deepEqual(touched.sort((a,b)=>a-b),[4.4,6.3,14.5,15.2,16.1,16.7,18,18.2,18.9,21.2,22.8,22.9,25.1,25.2,26.2,29,36,50.9]);
});
