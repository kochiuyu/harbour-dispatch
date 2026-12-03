const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildings,neighbourhoods,campusPhotos}=require('../dist/terrain-data.json');

function checkBuildings(encoded,tile){
  const bytes=Buffer.from(encoded,'base64');
  let offset=0,count=0;
  function next(){const value=bytes.readInt16LE(offset);offset+=2;return value}
  while(offset<bytes.length){
    const height=next(),style=next(),rings=next(),points=next(),indices=next();
    assert.ok(height>0&&style>=0&&style<=3&&rings>0&&points>=3);
    const lengths=Array.from({length:rings},next);
    assert.ok(lengths.every(n=>n>=3));
    assert.equal(lengths.reduce((sum,n)=>sum+n,0),points);
    const coords=Array.from({length:points},()=>[next(),next()]);
    if(tile){
      // The outer ring determines the tile. Courtyard vertices do not affect it.
      const firstRing=coords.slice(0,lengths[0]);
      const centre=firstRing.reduce(([x,z],p)=>[x+p[0]/firstRing.length,z+p[1]/firstRing.length],[0,0]);
      assert.ok(Math.abs(centre[0]-tile.x)<=375.001 && Math.abs(centre[1]-tile.z)<=375.001);
    }
    assert.ok(indices>0&&indices%3===0);
    for(let i=0;i<indices;i++){const index=next();assert.ok(index>=0&&index<points)}
    count++;
  }
  assert.equal(offset,bytes.length);
  return count;
}
test('both scales of mapped buildings have closed wall rings and valid roof triangles',()=>{
  assert.ok(checkBuildings(buildings)>1000);
  const count=neighbourhoods.reduce((n,tile)=>n+checkBuildings(tile.buildings,tile),0);
  assert.ok(neighbourhoods.length>50 && count>3800);
});

test('campus photographs cover their landmarks in the projected scene coordinates',()=>{
  for(const [name,east,south] of [['science',694.3,961.6],['cuhk',191,1742]]){
    const [x,z,width,depth]=campusPhotos[name];
    const u=(.022*east-x)/width,v=(.022*south-z)/depth;
    assert.ok(u>.12 && u<.88 && v>.12 && v<.88);
  }
});
