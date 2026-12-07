const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const towers=require('../dist/ranked-towers.js');
const {phrase}=require('../dist/language.js');

function matches(packet){
  const found=new Map();
  for(const tile of packet.tiles){
    for(const layer of ['skyline','detail']){
      const raw=Buffer.from(tile[layer]||'','base64');let pos=0;
      const word=()=>{const n=raw.readInt16LE(pos);pos+=2;return n};
      while(pos<raw.length){
        const h=word()/10;word();
        const rings=word(),count=word(),indices=word(),lengths=Array.from({length:rings},word);
        const ring=Array.from({length:count},()=>[word(),word()]);pos+=indices*2;
        const [x,z]=ring.reduce(([x,z],[a,b])=>[x+a/count,z+b/count],[0,0]);
        const model=towers.match(x,z,h);
        if(!model)continue;
        assert.equal(lengths.length,1);assert.equal(layer,'skyline');
        assert.ok(!found.has(model));found.set(model,ring);
      }
    }
  }
  return found;
}
function nearPolygon(x,z,ring){
  let inside=false,min=Infinity;
  for(let i=0;i<ring.length;i++){
    const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length],dx=c-a,dz=d-b;
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    min=Math.min(min,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return inside||min<1.05; // Thin exterior ribs project by at most one metre.
}
test('every identity selects exactly one real skyline record; mesh heights use the architectural datum',()=>{
  const footprints=new Map(['cbd','tsuen-wan','kowloon','island'].flatMap(region=>
    [...matches(require('../dist/'+region+'-buildings.json'))]));
  const heights={icc:484,ifc:412,plaza:373.9,center:346,nina:320.4,companion:170.4,east:298.1,dock:272.5,ck:282.8,north:269.9,south:269.9,
    masterpiece:257,sorrento1:256,langham:255,highcliff:252,harbourside:251.2,harboursideWest:251.2,harboursideEast:251.2,
    leeGarden:240.4,sorrento2:236,hermitage:233.8,hermitageMiddle:228.3,hermitageWest:222.2,harbourfront:232.6,harbourfrontMiddle:227.2,harbourfrontNorth:223.6};
  assert.equal(footprints.size,Object.keys(heights).length);
  for(const [key,h] of Object.entries(heights)){
    const model=towers.models[key],ring=footprints.get(model);
    assert.ok(ring);assert.equal(model.height,h);
    assert.equal(towers.match(...model.centre,model.survey+1),null);
    let high=0,triangles=0;
    towers.draw(model,(p,ink,material)=>{
      assert.match(ink,/^#[0-9a-f]{6}$/);assert.ok(material>=0&&material<64);
      for(const [x,y,z] of p){
        assert.ok([x,y,z].every(Number.isFinite));high=Math.max(high,y);
        // The sky-lobby and the link floors cross between registered footprints.
        if(key==='nina'&&[156,160].includes(y))continue;
        if(key==='harbourside'&&[23,82,112,166,195,242].includes(y))continue;
        assert.ok(nearPolygon(x,z,ring),key+' outside footprint: '+[x,z]);
      }
      for(let i=1;i<p.length-1;i++){
        const u=p[i].map((n,j)=>n-p[0][j]),v=p[i+1].map((n,j)=>n-p[0][j]);
        assert.ok(Math.hypot(u[0]*v[1]-u[1]*v[0],u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2])>.001,key+' degenerate face');
        triangles++;
      }
    });
    assert.equal(high,h);assert.ok(triangles<700);
  }
});
test('crown profiles and shared festival wall registrations survive changing camera or edition',()=>{
  const m=towers.models;
  function top(key,finish){
    return Math.max(...m[key].faces.filter(([f])=>f===finish).flatMap(([, ...ids])=>ids.map(i=>m[key].points[i][1]/10)));
  }
  assert.equal(top('plaza','plaza'),299);assert.equal(top('plaza','steel'),373.9);
  assert.equal(top('ifc','ifc'),397);assert.equal(top('ifc','silver'),412);
  assert.ok(m.dock.chart.length>=2);
  assert.notDeepEqual(m.north.chart,m.south.chart);
  assert.ok(m.nina.faces.some(([f,...ids])=>f==='nina'&&ids.some(i=>m.nina.points[i][0]>400)));
  for(const k of ['center','plaza']){
    const [ring,h]=m[k].panel;
    for(const [x,z] of ring){
      assert.ok(m[k].points.some(([dx,y,dz])=>dx===Math.round(x*10)&&y===h*10&&dz===Math.round(z*10)));
    }
  }
  assert.equal(towers.chart('cbd').length,15);assert.equal(towers.chart('tsuen-wan').length,2);
  assert.equal(towers.chart('kowloon').length,7);assert.equal(towers.chart('island').length,2);
  assert.equal(towers.chart('science').length,0);
  for(const [,id,name] of towers.guide){
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(name,lang),name,id);
  }
  const dist=path.join(__dirname,'../dist'),offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'));
  for(const file of ['ranked-tower-data.js','ranked-towers.js']){
    const source=fs.readFileSync(path.join(dist,file),'utf8').replace(/\r\n/g,'\n').trim();
    assert.ok(offline.includes(source));
  }
});

test('ranked destinations reach twenty entries with distinct roofs and four Harbourside air slots',()=>{
  // BOC is registered separately by the original Central-landmark finder.
  assert.equal(new Set(towers.guide.filter(([key])=>towers.models[key].district!=='ranked').map(entry=>entry[1])).size+1,20);
  const m=towers.models;
  assert.ok(m.sorrento1.height>m.sorrento2.height);
  assert.ok(m.hermitage.height>m.hermitageMiddle.height&&m.hermitageMiddle.height>m.hermitageWest.height);
  assert.ok(m.harbourfront.height>m.harbourfrontMiddle.height&&m.harbourfrontMiddle.height>m.harbourfrontNorth.height);
  assert.ok(new Set(m.langham.faces.filter(([f])=>f==='dome').flatMap(([, ...ids])=>ids.map(i=>m.langham.points[i][1]))).size>=5);
  const highLip=m.highcliff.points.filter(([,h])=>h>2390);
  assert.ok(new Set(highLip.map(p=>p[1])).size>5);
  const [mastX,,mastZ]=m.leeGarden.points.find(([,h])=>h===2404);
  assert.ok(mastX<0&&mastZ>0);
  const crossings=[[],[]];
  for(const [material,...ids] of m.harbourside.faces){
    if(material!=='harbourside')continue;
    const points=ids.map(id=>m.harbourside.points[id]);
    const x=points.map(p=>p[0]/10),y=points.map(p=>p[1]/10);
    if(Math.min(...y)===Math.max(...y))continue;
    for(const [side,section] of [-25,25].entries()){
      if(Math.min(...x)<section&&Math.max(...x)>section)crossings[side].push([Math.min(...y),Math.max(...y)]);
    }
  }
  for(const spans of crossings){
    assert.deepEqual([...new Set(spans.map(span=>span.join('-')))].sort(),['112-166','195-242','23-82']);
  }
  // Cast a horizontal sightline through the centre of each opening. A
  // correct link schedule alone could leave an adjacent bay blocking it.
  const centre=m.harbourside.centre;
  const wings=[m.harboursideWest,m.harboursideEast];
  for(const wing of wings){
    const dx=wing.centre[0]-centre[0],dz=wing.centre[1]-centre[1],limit=(dx*dx+dz*dz)/2;
    for(const height of [97,180,140]){
      let hit=false;
      for(const segment of [m.harbourside,...wings]){
        towers.draw(segment,points=>{
          const ys=points.map(p=>p[1]);
          if(Math.min(...ys)>=height||Math.max(...ys)<=height)return;
          const across=points.map(([x,,z])=>(x-centre[0])*dx+(z-centre[1])*dz);
          if(Math.min(...across)<limit&&Math.max(...across)>limit)hit=true;
        });
      }
      assert.equal(hit,height===140);
    }
  }
});
