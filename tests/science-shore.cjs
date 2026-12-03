const test=require('node:test');
const assert=require('node:assert/strict');
const map=require('../dist/terrain-data.json');
const flight=require('../dist/flight-view.js');
const cells=Buffer.from(map.cells,'base64');

// Use the signed distances on the two triangles actually drawn by landFace.
function shoreline(x,z){
  const col=(x*.022-map.x0)/map.step,row=(z*.022-map.z0)/map.step;
  const i=Math.floor(col),j=Math.floor(row),u=col-i,v=row-j;
  const at=(dx,dz)=>(cells[4*((j+dz)*map.cols+i+dx)+2]-128)*2;
  return u+v<=1 ? at(0,0)*(1-u-v)+at(1,0)*u+at(0,1)*v
    : at(1,1)*(u+v-1)+at(1,0)*(1-v)+at(0,1)*(1-u);
}
function onPier(x,z){
  const sides=map.sciencePier.map(([ax,az],i)=>{
    const [bx,bz]=map.sciencePier[(i+1)%map.sciencePier.length];
    return (bx-ax)*(z-az)-(bz-az)*(x-ax);
  });
  return sides.every(v=>v>=0)||sides.every(v=>v<=0);
}
test('waterfront building walls are supported by terrain or the mapped pier',()=>{
  const bytes=Buffer.concat([map.buildings,...map.neighbourhoods.map(tile=>tile.buildings)].map(s=>Buffer.from(s,'base64')));
  let pos=0,count=0;
  function word(){const v=bytes.readInt16LE(pos);pos+=2;return v}
  while(pos<bytes.length){
    word();word();
    const rings=word(),points=word(),indices=word();
    const lengths=Array.from({length:rings},word);
    const coords=Array.from({length:points},()=>[word(),word()]);
    pos+=2*indices;
    const [cx,cz]=coords.reduce(([a,b],[x,z])=>[a+x/points,b+z/points],[0,0]);
    if(cx< -350||cx>1200||cz<45||cz>1380)continue;
    count++;
    let first=0;
    for(const length of lengths){
      for(let i=0;i<length;i++){
        const [ax,az]=coords[first+i],[bx,bz]=coords[first+(i+1)%length];
        const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/2));
        for(let k=0;k<steps;k++){
          const x=ax+(bx-ax)*k/steps,z=az+(bz-az)*k/steps;
          assert.ok(shoreline(x,z)>0||onPier(x,z),`unsupported waterfront wall at ${x}, ${z}`);
        }
      }
      first+=length;
    }
  }
  assert.ok(count>200);
});
test('the Golden Egg and complete launch pad are inland and the harbour stays open',()=>{
  assert.deepEqual(flight.base,map.stops.base);
  assert.ok(shoreline(694.3,961.6)>100);
  const bx=(flight.base[0]-50)*87,bz=(flight.base[1]-50)*58;
  for(const dx of [-15,0,15])for(const dz of [-13,0,13])assert.ok(shoreline(bx+dx,bz+dz)>35);
  for(const [x,z] of [[900,800],[1150,1180],[1100,950]])assert.ok(shoreline(x,z)<-40&&!onPier(x,z));
});
