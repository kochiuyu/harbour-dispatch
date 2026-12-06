const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../dist/marine.js');
const art=require('../dist/marine-art.js');
const {phrase}=require('../dist/language.js');
const coast=require('../dist/coast.js').rings();
const {fleets,heliport,shelterAreas}=M.data.waterfront;

function contains(x,z,ring){
  let inside=false;
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside;
  }
  return inside;
}

test('sheltered yachts stay off land and out of the Causeway Bay passage areas',()=>{
  for(const [id,boats] of Object.entries(art.fleets)){
    assert.ok(boats.length>=50);
    assert.deepEqual(new Set(boats.map(p=>p.rig)),new Set(['sail','motor']));
    for(const boat of boats){
      const {x,z,width,length,heading}=boat;
      for(const u of [-length/2,length/2])for(const v of [-width/2,width/2]){
        const px=x+u*Math.cos(heading)-v*Math.sin(heading),pz=z+u*Math.sin(heading)+v*Math.cos(heading);
        assert.equal(coast.filter(r=>contains(px,pz,r)).length%2,0,id+' grounded hull');
        if(id==='causeway-yachts')assert.ok(shelterAreas.some(r=>contains(px,pz,r)),'hull in passage');
      }
      for(const other of boats)if(other!==boat)
        assert.ok(Math.hypot(x-other.x,z-other.z)>(length+other.length)/2+4,'crowded moorings');
      assert.equal(boat.speed,0);
    }
  }
});

test('HKCEC has the harbour-end landing circle, smaller inshore circle and separate apron',()=>{
  for(const ring of [heliport.landing,heliport.secondary,heliport.apron]){
    assert.deepEqual(ring[0],ring.at(-1));
    for(const [x,z] of ring)assert.ok(contains(x,z,heliport.deck));
  }
  const centre=ring=>ring.slice(1).reduce(([x,z],p)=>[x+p[0]/(ring.length-1),z+p[1]/(ring.length-1)],[0,0]);
  const [x,z]=centre(heliport.landing),[tx,tz]=centre(heliport.secondary);
  assert.ok(Math.hypot(x+3111,z-16628)<2,'landing location in map metres');
  assert.ok(tz-z>33&&tx>x&&Math.hypot(tx-x,tz-z)<43);
  const diameter=ring=>Math.max(...ring.map(p=>p[0]))-Math.min(...ring.map(p=>p[0]));
  assert.ok(diameter(heliport.landing)>26&&diameter(heliport.secondary)<19);
});

test('chart and terrain draw both fleets and the same H/T paint at every waterfront destination',()=>{
  const nodes=[],previous=global.document;
  global.document={createElementNS:()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v}})};
  try{art.chart({append:n=>nodes.push(n.attrs)})}finally{global.document=previous}
  for(const [id,boats] of Object.entries(fleets)){
    const uses=nodes.filter(n=>n['data-yacht-site']===id);
    assert.equal(uses.length,boats.length);
    assert.ok(uses.every((n,i)=>n.href==='#moored-'+boats[i][5]));
    let decks=0;
    art.terminal(id,{face(points,colour){if(points.length===11)decks++},block(){}});
    assert.equal(decks,boats.length);
  }
  const paint=nodes.find(n=>n['data-heliport']==='markings');
  const faces=[];
  art.terminal('hkcec-heliport',{terrainHeight:()=>.25,strips(){},face(points,colour){if(colour===paint.fill)faces.push(points)}});
  const parts=paint.d.match(/M[^Z]+Z/g);
  assert.equal(parts.length,faces.length);
  assert.ok(parts.length>70);
  parts.forEach((part,i)=>{
    const points=part.slice(1,-1).split('L').map(pair=>pair.split(',').map(Number));
    points.forEach(([x,z],j)=>{
      assert.ok(Math.abs(x*.022-faces[i][j][0])<1e-6);
      assert.ok(Math.abs(z*.022-faces[i][j][2])<1e-6);
      assert.ok(faces[i][j][1]>.25);
    });
  });
  for(const id of Object.keys(M.waterfrontViews)){
    const p=M.places[id];
    assert.ok(p.waterfront&&p.zoom<=8);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(p.name,lang),p.name);
      assert.notEqual(phrase(p.detail,lang),p.detail);
    }
  }
});
