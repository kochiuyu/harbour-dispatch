const {test}=require('node:test');
const assert=require('node:assert/strict');
const {appendDeck}=require('../dist/road-mesh.js');

test('both edges and the interior of a turning road clear each terrain facet',()=>{
  const grid={x0:0,z0:0,step:1,rows:4,cols:5};
  const heights=[[0,0,8,2,1],[8,12,0,2,7],[0,3,14,0,8],[6,8,0,11,1]];
  function height(x,z){
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
    const [a,b]=heights[j].slice(i,i+2),[c,d]=heights[j+1].slice(i,i+2);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  const vertices=[],lift=.055,width=18,points=[[15,16],[130,66],[150,95]];
  appendDeck(vertices,grid,height,points,width,lift);
  const expectedLength=Math.hypot(115,50)+Math.hypot(20,29);
  let area=0;
  for(let k=0;k<vertices.length;k+=21){
    const [a,b,c]=[0,7,14].map(offset=>vertices.slice(k+offset,k+offset+3));
    const [x,y,z]=a.map((v,i)=>(v+b[i]+c[i])/3);
    assert.ok(Math.abs(y-height(x,z)-lift)<1e-9,'entire triangle follows the ground');
    for(const p of [a,b,c])assert.ok(Math.abs(p[1]-height(p[0],p[2])-lift)<1e-9);
    area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
  }
  assert.ok(Math.abs(area-expectedLength*width*.022**2)<1e-8,'full deck area survives bends and grid crossings');
});
