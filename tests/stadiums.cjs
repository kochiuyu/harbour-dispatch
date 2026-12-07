const test=require('node:test');
const assert=require('node:assert/strict');
const stadiums=require('../dist/stadiums.js');
const {phrase}=require('../dist/language.js');

test('both stadiums have finite exterior meshes, level green pitches and distinct skyline profiles',()=>{
  for(const site of stadiums.sites){
    const grid=[],field=[],lights=[];
    stadiums.draw(site,(points,ink,material)=>{
      assert.ok(points.length===3||points.length===4);
      for(const p of points)assert.ok(p.every(Number.isFinite));
      assert.match(ink,/^#[0-9a-f]{6}$/);
      grid.push(...points);
      if(ink==='#53995a')field.push(...points);
      if(material===57)lights.push(...points);
    });
    assert.ok(grid.length>3000&&grid.length<65000);
    assert.deepEqual([...new Set(field.map(p=>p[1]))],[.16]);
    assert.ok(lights.length>40);
    assert.ok(Math.max(...grid.map(p=>p[1]))>=55);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(site.name,lang),site.name);
      assert.notEqual(phrase(site.detail,lang),site.detail);
    }
  }
  const [hk,kt]=stadiums.sites;
  const white=[];
  stadiums.draw(hk,(ps,ink)=>{if(ink==='#efefdf')white.push(...ps)});
  assert.ok(white.some(([x])=>x< -70)&&white.some(([x])=>x>70));
  assert.ok(white.every(([x])=>Math.abs(x)>30));
  const glass=[],aperture=[];
  stadiums.draw(kt,(ps,ink,material)=>{
    if(material===.21)glass.push(...ps);
    if(ink==='#9caaad')aperture.push(...ps);
  });
  assert.ok(glass.length>20&&glass.every(p=>p[2]>75));
  assert.ok(aperture.length>150);
  assert.deepEqual([...new Set(aperture.map(p=>p[1]))].sort((a,b)=>a-b),[53,56]);
});

test('football fields remain level, and only the generic Kai Tak stadium is replaced',()=>{
  const [hk,kt]=stadiums.sites;
  assert.equal(stadiums.floor(kt,()=>6),22);
  assert.ok(stadiums.floor(hk,(x,z)=>6+.3*(z-hk.point[1]))>26);
  assert.ok(stadiums.replaces(-736.39,12503.79,54,8));
  assert.equal(stadiums.replaces(-807.21,12421.74,9.9,3),false);
  assert.equal(stadiums.replaces(-736.39,12503.79,54,0),false);
  const {readFileSync}=require('node:fs');
  const survey=JSON.parse(readFileSync(require.resolve('../dist/kowloon-buildings.json')));
  let matches=0;
  for(const tile of survey.tiles){
    const data=Buffer.from(tile.skyline,'base64');
    for(let i=0;i<data.length;){
      const word=k=>data.readInt16LE(i+k);
      const h=word(0)/10,style=word(2),rings=word(4),vertices=word(6),indices=word(8);
      const start=10+2*rings;
      let x=0,z=0;
      for(let j=0;j<vertices;j++){x+=word(start+4*j);z+=word(start+4*j+2)}
      if(stadiums.replaces(x/vertices,z/vertices,h,style))matches++;
      i+=start+4*vertices+2*indices;
    }
  }
  assert.equal(matches,1);
});

test('both chart plans include pitch markings, separate roof outlines and a clear centre',()=>{
  const nodes=[];
  const element=(tag,attrs,parent)=>{const item={tag,attrs,parent};nodes.push(item);return item};
  stadiums.chart({},element);
  for(const site of stadiums.sites){
    const group=nodes.find(n=>n.attrs['data-stadium']===site.id);
    assert.equal(group.attrs.transform,'translate('+site.point.join(' ')+')');
    const paths=nodes.filter(n=>n.parent===group);
    assert.ok(paths.every(n=>!n.attrs.d.match(/NaN|Infinity/)));
    assert.ok(paths.filter(n=>n.attrs.stroke==='#f3f2dc').length>=7);
    if(site.canopies)assert.equal(paths.filter(n=>n.attrs.fill==='#eeeede').length,2);
    else assert.ok(paths.some(n=>n.attrs['fill-rule']==='evenodd'&&n.attrs.d.split('M').length===3));
  }
});

test('the Kai Tak pitch clears the existing sports park podium roof',()=>{
  const terrain=require('../dist/terrain-data.json'),cells=Buffer.from(terrain.cells,'base64');
  function ground(east,south){
    const x=(east*.022-terrain.x0)/terrain.step,z=(south*.022-terrain.z0)/terrain.step;
    const col=Math.floor(x),row=Math.floor(z),u=x-col,v=z-row;
    const sample=(dx,dz)=>{
      const k=4*((row+dz)*terrain.cols+col+dx);
      const coast=Math.max(0,Math.min(1,(cells[k+2]-128)/16));
      return (.12+.029*cells.readUInt16LE(k)*coast)/.022;
    };
    const a=sample(0,0),b=sample(1,0),c=sample(0,1),d=sample(1,1);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  const tiles=require('../dist/kowloon-buildings.json').tiles;
  let deck;
  for(const tile of tiles){
    const blob=Buffer.from(tile.skyline,'base64');
    for(let off=0;off<blob.length;){
      const word=i=>blob.readInt16LE(off+i);
      const h=word(0)/10,style=word(2),count=word(6),indices=word(8),start=10+word(4)*2;
      if(style===3&&count===105&&h===9.9){
        const grades=Array.from({length:count},(_,j)=>ground(word(start+4*j),word(start+4*j+2)));
        deck=Math.max(grades.reduce((sum,v)=>sum+v,0)/count+h,Math.max(...grades)+.04/.022);
      }
      off+=start+4*count+2*indices;
    }
  }
  assert.ok(Number.isFinite(deck));
  const floor=stadiums.floor(stadiums.sites[1],ground);
  assert.ok(floor>deck+.1&&floor<deck+3,'exposed pitch close to the retained podium');
});
