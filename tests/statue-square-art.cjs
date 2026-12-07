const test=require('node:test');
const assert=require('node:assert/strict');
const {sites,draw}=require('../dist/statue-square-art.js');
function mesh(id,anchor=[0,0]){
  const faces=[];
  draw(id,anchor,(points,colour)=>faces.push({points,colour}));
  return faces;
}
function local(site,point){
  const [x,h,z]=point,t=site.bearing*Math.PI/180;
  return [x*Math.sin(t)-z*Math.cos(t),h,x*Math.cos(t)+z*Math.sin(t)];
}
function dimensions(points,axis){
  const values=points.map(p=>p[axis]);
  return [Math.min(...values),Math.max(...values)];
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`)}
test('each public anchor translates the same metre geometry, with finite nonzero triangles',()=>{
  for(const [id,site] of Object.entries(sites)){
    const origin=mesh(id),placed=mesh(id,site.anchor);
    assert.ok(origin.length>50&&origin.length<1800);
    assert.equal(origin.length,placed.length);
    origin.forEach(({points,colour},i)=>{
      assert.match(colour,/^#[0-9a-f]{6}$/);assert.ok(points.length>=3);
      points.forEach(([x,h,z],j)=>{
        assert.ok([x,h,z].every(Number.isFinite));
        const [east,y,south]=placed[i].points[j];
        near(east-x,site.anchor[0]);near(y,h);near(south-z,site.anchor[1]);
      });
      for(let j=1;j<points.length-1;j++){
        const a=points[j].map((v,k)=>v-points[0][k]),b=points[j+1].map((v,k)=>v-points[0][k]);
        assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-10);
      }
    });
    const [ground,crown]=dimensions(origin.flatMap(f=>f.points),1);
    near(ground,0);near(crown,site.height);
  }
});
test('Cenotaph platform reaches all four approach paths; monument outline fits mapped long and short axes',()=>{
  const site=sites.cenotaph,faces=mesh('cenotaph');
  const pts=faces.flatMap(f=>f.points).map(p=>local(site,p));
  const at=(h)=>pts.filter(p=>Math.abs(p[1]-h)<1e-6);
  for(const approach of [[-4534,17003],[-4522,16996],[-4514,17009],[-4527,17015]]){
    const [x,,z]=local(site,[approach[0]-site.anchor[0],0,approach[1]-site.anchor[1]]);
    assert.ok(Math.min(Math.abs(Math.abs(x)-10.4)+Math.abs(z),Math.abs(Math.abs(z)-9.8)+Math.abs(x))<1.1);
  }
  const plinth=at(.72);
  near(dimensions(plinth,0)[1]*2,5.12);near(dimensions(plinth,2)[1]*2,3.08);
  for(const corner of [[-4522.193,17007.907],[-4527.119,17006.511],[-4526.273,17003.554],[-4521.347,17004.950]]){
    assert.ok(mesh('cenotaph',site.anchor).some(({points})=>points.some(([x,h,z])=>h===.72&&Math.hypot(x-corner[0],z-corner[1])<.025)));
  }
  const staffs=faces.filter(f=>f.colour==='#715e4d'&&f.points.every(p=>p[1]===7.18));
  assert.equal(staffs.length,6);
  assert.equal(staffs.filter(f=>local(site,f.points[0])[2]>0).length,3);
  const wreaths=faces.filter(f=>['#c7b99e','#d2c4a9'].includes(f.colour)).flatMap(f=>f.points).map(p=>local(site,p));
  for(const sign of [-1,1])assert.ok(wreaths.some(([x,h])=>x*sign>1.95&&h>6&&h<8));
  assert.ok(wreaths.some(p=>p[1]>10.60));
});
test('Jackson looks toward the court, stands on a low granite block and holds one hand at the lapel',()=>{
  const site=sites['sir-thomas-jackson'],faces=mesh('sir-thomas-jackson');
  const inFront=p=>local(site,p)[0]>0;
  const plaque=faces.find(f=>f.colour==='#645447');
  assert.ok(plaque&&plaque.points.every(inFront));
  const gaze=[Math.sin(site.bearing*Math.PI/180),-Math.cos(site.bearing*Math.PI/180)];
  const toCourt=[-4547-site.anchor[0],17085-site.anchor[1]];
  assert.ok(gaze.reduce((n,v,i)=>n+v*toCourt[i],0)/Math.hypot(...toCourt)>.99);
  const points=faces.flatMap(f=>f.points).map(p=>local(site,p));
  assert.ok(points.some(([x,h,z])=>h>2.36&&h<2.48&&x>.16&&z<-.09)); // left hand
  assert.ok(points.some(([,h,z])=>h<2.01&&h>1.93&&z>.23)); // lowered right hand
  const feet=points.filter(([,h,z])=>h===1.09&&Math.abs(z)>.06);
  assert.ok(feet.some(p=>p[2]<0)&&feet.some(p=>p[2]>0));
});
test('an unknown landmark leaves the caller’s mesh untouched',()=>{
  for(const id of ['other','toString'])assert.deepEqual(mesh(id),[]);
});
