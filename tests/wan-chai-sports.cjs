const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../dist/wan-chai-sports-data.js');
const art=require('../dist/wan-chai-sports-art.js');
const athletics=data['wan-chai-sports-ground'],southorn=data['southorn-playground'];
const of=(records,kind)=>records.filter(([k])=>k===kind).map(([,v])=>v);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const length=points=>points.slice(1).reduce((sum,b,i)=>sum+distance(points[i],b),0);

test('both baked sites retain valid shared chart and terrain geometry',()=>{
  assert.deepEqual(Object.keys(data).sort(),['southorn-playground','wan-chai-sports-ground']);
  for(const site of Object.values(data)){
    const [l,t,r,b]=site.bounds;
    function inBounds([x,z]){
      assert.ok(Number.isFinite(x)&&Number.isFinite(z)&&x>=l&&x<=r&&z>=t&&z<=b);
    }
    for(const [kind,rings] of site.areas){
      assert.ok(art.styles[kind],kind);
      for(const ring of rings){
        assert.ok(ring.length>=4);assert.deepEqual(ring[0],ring.at(-1));
        ring.forEach(inBounds);
      }
    }
    for(const [kind,path] of site.lines){
      assert.ok(art.lineStyles[kind],kind);
      assert.ok(path.length>=2);path.forEach(inBounds);
      for(let i=1;i<path.length;i++)assert.ok(distance(path[i-1],path[i])>.005,kind);
    }
    for(const tree of site.trees)inBounds(tree);
    assert.equal(new Set(site.sourceWays).size,site.sourceWays.length);
  }
});

test('the eight-lane circuit wraps the mapped infield and leaves two separate warm-up paths',()=>{
  assert.equal(athletics.sourceRelation,15569265);
  const [track]=of(athletics.areas,'wcs-track');
  assert.equal(track.length,2);
  const lanes=of(athletics.lines,'wcs-lane');
  assert.equal(lanes.length,9);
  for(const lane of lanes){
    assert.deepEqual(lane[0],lane.at(-1));
    assert.equal(lane.length,track[1].length);
  }
  // Lane one's running line is about 400 m, measured 30 cm off the kerb.
  const lap=length(lanes[0])+2*Math.PI*.3;
  assert.ok(lap>398&&lap<402);
  for(let i=1;i<lanes.length;i++){
    for(let p=0;p<lanes[i].length;p++){
      const w=distance(lanes[i-1][p],lanes[i][p]);
      assert.ok(w>1.05&&w<1.25,'unbroken, separately registered lanes');
    }
  }
  const warmup=of(athletics.lines,'wcs-warmup');
  assert.equal(warmup.length,2);
  assert.ok(Math.abs(length(warmup[0])-90)<2);
  assert.ok(Math.abs(length(warmup[1])-250)<2);
  assert.equal(of(athletics.areas,'wcs-sand').length,2);
  assert.equal(of(athletics.fixtures,'cage').length,2);
  const centres=[...of(athletics.fixtures,'throw-circle'),...of(athletics.fixtures,'discus-circle')].flat();
  for(const surveyed of [[-2682.62,17094.61],[-2718.14,16985.98],[-2764.42,17007.24]])
    assert.ok(centres.some(p=>distance(p,surveyed)<.1));
});

test('four separate basketball courts register eight hoops east of the seven-a-side pitch',()=>{
  const courts=of(southorn.areas,'southorn-basketball').map(([ring])=>ring);
  assert.equal(courts.length,4);assert.equal(of(southorn.areas,'southorn-key').length,8);
  const hoops=of(southorn.fixtures,'hoop');
  assert.equal(hoops.length,8);
  const [[pitch]]=of(southorn.areas,'southorn-football');
  const goals=of(southorn.fixtures,'goal');
  assert.equal(goals.length,2);
  for(const [a,b] of goals)assert.ok(Math.abs(distance(a,b)-5)<.03);
  for(const ring of courts){
    const centre=ring.slice(0,4).reduce(([x,z],p)=>[x+p[0]/4,z+p[1]/4],[0,0]);
    const pair=hoops.filter(([basket,post])=>distance(basket,centre)<13.4&&distance(post,centre)<15.5);
    assert.equal(pair.length,2);
    assert.ok(distance(pair[0][0],pair[1][0])>24&&distance(pair[0][0],pair[1][0])<25);
    assert.ok(centre[0]>Math.max(...pitch.map(p=>p[0])));
  }
  assert.equal(of(southorn.fixtures,'play-frame').length,1);
});

test('only the five matched Lands Department stand records are replaced',()=>{
  assert.equal(athletics.stands.length,1);assert.equal(southorn.stands.length,4);
  for(const site of [athletics,southorn])for(const {centre:[x,z],height} of site.stands){
    assert.ok(art.replaces(x,z,height));
    assert.equal(art.replaces(x,z,height+1),false);
    assert.equal(art.replaces(x+2,z,height),false);
  }
  for(const [x,z,h] of [[-3384.4,17542.7,9],[-3375.8,17493.5,2.8],[-2815.2,16978.5,7.3]])
    assert.equal(art.replaces(x,z,h),false);
});

test('the two venues take their grade from 19 local bare-earth grid samples',()=>{
  const grid={cols:805,rows:544,x0:-979.89783,z0:-406.56583,step:2.2};
  const heights=new Float32Array(grid.cols*grid.rows).fill(4);
  const coast=new Int16Array(heights.length).fill(200);
  art.applyGrade({...grid,x0:0},heights,coast);
  assert.ok(heights.every(h=>h===4));
  art.applyGrade(grid,heights,coast);
  assert.equal(heights.reduce((count,h)=>count+(h!==4),0),19);
  const level=.12+.029*5;
  for(const [col,row] of athletics.grade)assert.ok(Math.abs(heights[row*grid.cols+col]-level)<1e-6);
  assert.ok(Math.abs(heights[360*grid.cols+412]-level)<1e-6);
});

test('both fixture meshes use finite metre coordinates and local ground anchors',()=>{
  for(const [key,site] of Object.entries(data)){
    const points=[],anchorHeights=new Map();
    function put(face,ink,lift,anchor){
      assert.match(ink,/^#[a-f0-9]{6}$/);
      assert.ok(face.length>=3&&lift>=.08&&lift<.15);
      assert.ok(anchor.length===2&&anchor.every(Number.isFinite));
      const id=anchor.join(',');
      for(const p of face){
        assert.ok(p.length===3&&p.every(Number.isFinite)&&p[1]>=0);
        anchorHeights.set(id,Math.max(anchorHeights.get(id)||0,p[1]));
      }
      points.push(...face);
    }
    // Collect actual solids emitted directly and check shared primitive arguments.
    // The Explorer supplies the prism and rod tessellators for both views.
    const prism=(x,z,w,d,lo,hi,ink,emit)=>{
      assert.ok(w>0&&d>0&&hi>lo);
      emit([[x-w/2,lo,z],[x+w/2,lo,z],[x+w/2,hi,z]],ink);
    };
    const bar=(a,b,r,ink,emit)=>{
      assert.ok(distance(a,b)>0&&r>0);
      emit([a,b,[b[0]+r,b[1],b[2]]],ink);
    };
    art.fixtures(key,site,put,prism,bar);
    assert.ok(points.length>900&&points.length<16000);
    for(const stand of site.stands)assert.ok(Math.abs(anchorHeights.get(stand.centre.join(','))-stand.height)<.1);
    if(site===southorn){
      for(const [basket] of of(site.fixtures,'hoop'))
        assert.ok(Math.abs(anchorHeights.get(basket.join(','))-3.95)<.01);
    }
  }
});
