const test=require('node:test');
const assert=require('node:assert/strict');
const art=require('../dist/asia-airfreight.js');

const first='asia-airfreight-terminal-1',second='asia-airfreight-terminal-2';
function collect(id){
  const faces=[];
  art.fixtures(id,(p,ink,lift,anchor)=>faces.push({p,ink,lift,anchor}));
  return faces;
}
function planArea(ring){
  const [x0,z0]=ring[0];
  return Math.abs(ring.reduce((sum,[x,z],i)=>{
    const [X,Z]=ring[(i+1)%ring.length];
    return sum+(x-x0)*(Z-z0)-(X-x0)*(z-z0);
  },0))/2;
}

test('the two concave podiums cover their separate surveyed shells on a single ground sample each',()=>{
  for(const [id,anchor,height,roofInk,area] of [
    [first,[-29128,15225],10.8,'#bfc9c8',22783],
    [second,[-29085,15350],13.6,'#aab2b3',36265]
  ]){
    const {point,ring}=art.terminals[id],faces=collect(id);
    assert.deepEqual(point,anchor);
    assert.equal(planArea(ring),area);
    let covered=0;
    const corners=new Set();
    for(const {p,ink,lift,anchor} of faces){
      assert.equal(anchor,point);assert.equal(lift,.012);
      assert.match(ink,/^#[\da-f]{6}$/);
      assert.ok(p.length>=3&&p.every(q=>q.length===3&&q.every(Number.isFinite)));
      const [a,b,c]=p,u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
      assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.00001);
      if(ink===roofInk){
        assert.ok(p.every(q=>q[1]===height));
        const roof=p.map(([x,,z])=>[x,z]);
        for(const q of roof)corners.add(q.join(','));
        covered+=planArea(roof);
      }
    }
    assert.equal(covered,area);
    assert.deepEqual(corners,new Set(ring.map(q=>q.join(','))));
  }
  assert.deepEqual(collect('cathay-pacific-cargo-terminal'),[]);
});

test('the original terminal has two raised banks of barrel roofs and a lower glazed frontage',()=>{
  const faces=collect(first);
  // Count the first roof strip of each individual raised vault at springing height.
  const archesAt=h=>faces.filter(({p,ink})=>ink==='#b8c5c8'&&Math.abs(p[0][1]-h)<.00001);
  assert.equal(archesAt(20.2).length,8);
  assert.equal(archesAt(21.1).length,5);
  assert.ok(Math.abs(Math.max(...faces.flatMap(({p})=>p.map(q=>q[1])))-23.445)<.01);
  assert.ok(faces.some(({ink,p})=>ink==='#51787e'&&p.every(q=>q[1]<11)));
});

test('the later terminal retains both measured upper outlines and its street-facing name band',()=>{
  const faces=collect(second);
  assert.equal(Math.max(...faces.flatMap(({p})=>p.map(q=>q[1]))),47.2);
  for(const roof of [[[-29145,15410],[-28989,15337]],[[-29165,15417],[-29184,15329]]]){
    for(const [x,z] of roof)assert.ok(faces.some(({p})=>p.some(q=>q[0]===x&&q[1]===47.2&&q[2]===z)));
  }
  const letters=faces.filter(({ink})=>ink==='#374450');
  assert.ok(letters.length>30);
  assert.ok(letters.every(({p})=>p.every(q=>q[1]>38.3&&q[1]<41.7)));
  assert.ok(faces.some(({ink})=>ink==='#607e8e'));
});
