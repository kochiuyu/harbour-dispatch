const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../dist/sights.js');
const art=require('../dist/sight-art.js');
const flight=require('../dist/flight-view.js');
const {phrase}=require('../dist/language.js');

test('all landmark guides link to mapped grounds, buildings and translated viewpoints',()=>{
  assert.deepEqual(Object.keys(S.sites),['hkust','disneyland','ocean-park','ngong-ping','the-peak','chi-lin','sha-tin-racecourse','happy-valley-racecourse','hku']);
  assert.equal(Object.values(S.sites).reduce((n,s)=>n+s.stops.length,0),38);
  let parts=0;
  for(const [id,site] of Object.entries(S.sites)){
    const b=S.bounds[id],count=site.centres.length;
    assert.ok(count>0&&site.chart.length>0&&site.routes.length>0&&site.spaces.length>0);
    parts+=count;
    for(const [x,z] of site.centres)assert.ok(S.replacesBuilding(x,z));
    for(const stop of site.stops){
      const p=S.places[id+'-'+stop.id],[x,z]=stop.point;
      assert.ok(x>=b.left&&x<=b.right&&z>=b.top&&z<=b.bottom);
      assert.deepEqual([p.x,p.y,p.sight,p.sightStop],[50+x/87,50+z/58,id,stop.id]);
      for(const lang of ['zh-HK','zh-CN'])for(const name of [site.name,stop.name,p.detail])
        assert.notEqual(phrase(name,lang),name);
      assert.ok(p.detailZoom<=flight.maxLandmarkZoom);
    }
  }
  assert.ok(parts>=331);
  assert.equal(S.replacesBuilding(0,0),false);
  assert.equal(flight.nextZoom(10,1,true),10);
  assert.ok(flight.nextZoom(10,1,true,true)>10);
});

test('landmark silhouettes have finite mapped faces and distinct roof heights',()=>{
  const types=new Set();
  for(const site of Object.values(S.sites))for(const stop of site.stops){
    if(!stop.model)continue;
    let faces=0,highest=0;
    art.model(stop,(points,colour)=>{
      assert.match(colour,/^#[a-f0-9]{6}$/i);
      assert.ok(points.length>=3&&points.flat().every(Number.isFinite));
      for(const [x,y,z] of points){
        assert.ok(Math.hypot(x-stop.point[0],z-stop.point[1])<Math.max(140,Math.hypot(...stop.size.slice(0,2))*.65));
        highest=Math.max(highest,y);
      }
      faces++;
    });
    assert.ok(highest>3&&faces>20,stop.name);types.add(stop.model);
  }
  assert.equal(types.size,14);
});

test('both Ocean Park cable loops pass the two stations and carry continuously moving cabins',()=>{
  const site=S.sites['ocean-park'];
  assert.equal(S.cables.length,2);assert.ok(site.pylons.length>30);
  const positions=t=>{const out=[];S.cabins(t,(line,n,i,u,x,z)=>out.push([x,z]));return out};
  for(const c of S.cables){
    assert.deepEqual(c.points[0],c.points.at(-1));
    assert.ok(c.length>2100);
    for(const id of ['waterfront','summit']){
      const [x,z]=site.stops.find(p=>p.id===id).point;
      assert.ok(c.points.some(([a,b])=>Math.hypot(a-x,b-z)<60));
    }
  }
  const a=positions(52),b=positions(52.1);
  assert.deepEqual(a,positions(52));assert.equal(a.length,36);
  for(let i=0;i<a.length;i++){
    const d=Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1]);
    assert.ok(d>0&&d<=.331);
  }
});

test('simulated horses follow both mapped turf circuits clockwise and hold on a paused clock',()=>{
  const inRing=([x,z],ring)=>{
    let inside=false;
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[c,d]=ring[i];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  };
  for(const [id,c] of Object.entries(S.courses)){
    const site=S.sites[id],turf=site.spaces.find(([kind])=>kind==='turf')[1];
    assert.ok(turf.length>=2);
    assert.equal(site.spaces.some(([kind])=>kind==='all-weather'),id==='sha-tin-racecourse');
    const length=id==='sha-tin-racecourse'?1955:1438;
    assert.ok(Math.abs(c.length-length)<4);
    assert.deepEqual(c.points[0],c.points.at(-1));
    assert.ok(c.points.slice(1).reduce((sum,[x,z],i)=>sum+c.points[i][0]*z-x*c.points[i][1],0)>0);
    function runners(t){
      const positions=[];
      S.horses(id,t,(n,x,z,heading)=>{
        assert.ok(Number.isFinite(heading));
        assert.ok(inRing([x,z],turf[0])&&!turf.slice(1).some(r=>inRing([x,z],r)));
        positions[n]=[x,z];
      });
      return positions;
    }
    for(let t=0;t<170;t+=.71)runners(t);
    const first=runners(5),next=runners(5.05);
    assert.deepEqual(first,runners(5));assert.equal(first.length,9);
    first.forEach(([x,z],i)=>assert.ok(Math.hypot(x-next[i][0],z-next[i][1])>0));
  }
});

test('Happy Valley keeps its infield pitches and running path inside the turf loop',()=>{
  const site=S.sites['happy-valley-racecourse'];
  assert.ok(site.routes.filter(([kind])=>kind==='field-line').length>30);
  assert.ok(site.routes.some(([kind])=>kind==='running-path'));
  assert.ok(!site.spaces.some(([kind])=>kind==='track'));
  for(const [kind,points] of site.routes){
    assert.ok(art.styles[kind][2]>0);
    assert.ok(points.every(p=>p.every(Number.isFinite)));
  }
});

test('HKU roof triangles preserve all four mapped courtyard openings',()=>{
  const stop=S.sites.hku.stops.find(s=>s.model==='hku-main');
  assert.equal(stop.rings.length,5);
  const signed=ring=>ring.slice(1).reduce((sum,[x,z],i)=>sum+ring[i][0]*z-ring[i][1]*x,0)/2;
  const planArea=Math.abs(signed(stop.rings[0]))-stop.rings.slice(1).reduce((a,r)=>a+Math.abs(signed(r)),0);
  const points=stop.rings.flatMap(r=>r.slice(0,-1));
  let area=0;
  for(let i=0;i<stop.roof.length;i+=3){
    const [a,b,c]=stop.roof.slice(i,i+3).map(j=>points[j]);area+=Math.abs(signed([a,b,c,a]));
  }
  assert.ok(Math.abs(planArea-area)<.01);
});
