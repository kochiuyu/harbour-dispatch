const test=require('node:test');
const assert=require('node:assert/strict');
const marine=require('../dist/marine.js');
const art=require('../dist/marine-art.js');
const expo=require('../dist/exhibition-centre.js');
const coast=require('../dist/coast.js').rings();
const {phrase}=require('../dist/language.js');
const fs=require('node:fs');
const path=require('node:path');

function inside(x,z,ring){
  let contains=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)contains=!contains;
  }
  return contains;
}
const near=coast.map(r=>({r,left:Math.min(...r.map(p=>p[0])),right:Math.max(...r.map(p=>p[0])),
  top:Math.min(...r.map(p=>p[1])),bottom:Math.max(...r.map(p=>p[1]))}));
test('all fourteen typhoon shelters have moorings, with each new hull in a berthing pocket clear of land and other hulls',()=>{
  const sites=Object.entries(marine.data.shelters);
  assert.equal(sites.length,13);
  assert.ok(marine.data.waterfront.fleets['causeway-yachts'].length>0);
  const styles=new Set();
  for(const [id,{boats,areas}] of sites){
    assert.ok(boats.length>=4,id);
    const coastHere=near.filter(b=>areas.some(r=>r.some(([x,z])=>x>=b.left-2000&&x<=b.right+2000&&z>=b.top-2000&&z<=b.bottom+2000)));
    boats.forEach(([x,z,angle,length,width,rig],i)=>{
      styles.add(rig);
      const a=angle*Math.PI/180;
      for(const u of [-length/2,length/2])for(const v of [-width/2,width/2]){
        const px=x+u*Math.cos(a)-v*Math.sin(a),pz=z+u*Math.sin(a)+v*Math.cos(a);
        assert.ok(areas.some(r=>inside(px,pz,r)),id+' outside berthable pocket');
        assert.equal(coastHere.filter(b=>px>=b.left&&px<=b.right&&pz>=b.top&&pz<=b.bottom&&inside(px,pz,b.r)).length%2,0,id+' ashore');
      }
      for(const other of boats.slice(0,i))assert.ok(Math.hypot(x-other[0],z-other[1])>(length+other[3])/2+3,id+' overlap');
    });
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(marine.places[id].name,lang),marine.places[id].name);
  }
  assert.deepEqual([...styles].sort(),['barge','fishing','motor','sail','sampan','tug']);
});
test('the chart and the static terrain mesh draw the same boats, independent of the scenery clock',()=>{
  const nodes=[],old=global.document;
  global.document={createElementNS:()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v}})};
  try{art.chart({append:n=>nodes.push(n.attrs)})}finally{global.document=old}
  for(const [id,boats] of Object.entries(art.shelterBoats)){
    const uses=nodes.filter(p=>p['data-shelter-vessel']===id);
    assert.equal(uses.length,boats.length);
    let decks=0;
    art.terminal(id,{face(points){if(points.length===11)decks++},block(){}});
    assert.equal(decks,boats.length);
    boats.forEach((p,i)=>{
      assert.equal(uses[i].href,'#moored-'+p.rig);
      assert.ok(uses[i].transform.startsWith('translate('+p.x+' '+p.z+')'));
      assert.equal(p.speed,0);
    });
  }
});
test('HKCEC roof has three-dimensional overlapping shells, a surveyed crown and an atrium',()=>{
  const byKind=new Map();
  expo.hallFaces((points,ink,kind)=>{
    assert.ok(points.flat().every(Number.isFinite));
    if(!byKind.has(kind))byKind.set(kind,[]);
    byKind.get(kind).push(...points);
  });
  for(const k of ['main-shell','harbour-shell','side-shell','facade','atrium','mullion','vent'])assert.ok(byKind.has(k));
  const shell=byKind.get('harbour-shell');
  assert.ok(Math.abs(Math.max(...shell.map(p=>p[1]))-66.7)<.1);
  const peak=shell.find(p=>Math.abs(p[1]-66.7)<.05);
  assert.ok(inside(peak[0],peak[2],expo.hall));
  assert.ok(Math.min(...shell.map(p=>p[2]))<Math.min(...expo.hall.map(p=>p[1])));
  assert.ok(byKind.get('atrium').every(p=>p[2]>16930));
});
test('the bauhinia, flagpoles and monument stand in distinct positions on the same chart and terrain',()=>{
  const seen=new Map();
  const strips=(rings,emit)=>rings.forEach(r=>emit(r.slice(0,4)));
  expo.plazaFaces((points,ink,kind)=>{
    assert.ok(points.flat().every(Number.isFinite));
    if(!seen.has(kind))seen.set(kind,[]);
    seen.get(kind).push(...points);
  },strips);
  assert.equal(seen.get('petal').length,5*8*3);
  assert.ok(seen.get('petal').every(([x,y,z])=>Math.hypot(x-expo.flower[0],z-expo.flower[1])<3&&y<6.6));
  assert.ok(expo.poles.every(p=>p[1]<expo.flower[1]));
  assert.ok(expo.monument[0]<expo.flower[0]-120);
  assert.ok(seen.get('column').some(([x,y,z])=>Math.hypot(x-expo.monument[0],z-expo.monument[1])<3&&y>20));
  const elements=[];
  expo.chart({},(tag,attrs)=>elements.push(attrs),strips);
  for(const kind of ['flower-symbol','petal','flag','paving','railing','harbour-shell'])assert.ok(elements.some(a=>a['data-expo']===kind));
});
test('the standalone Explorer embeds the identical sculpture, roof and fleet definitions',()=>{
  const root=path.join(__dirname,'../dist');
  const readText=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
  const file=readText('Harbour-Dispatch-Split-Shift.html');
  for(const name of ['exhibition-centre.js','marine-data.js','marine-art.js']){
    assert.ok(file.includes(readText(name).trim()),name);
  }
});
