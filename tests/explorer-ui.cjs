'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');

test('The dedicated map adds only the Explorer stylesheet, materials and controller to the reviewed host', () => {
  const page = read('explore.html');
  assert.match(page, /src="explorer\.js\?v=/);
  const prior = require('./helpers/pre-explorer.cjs')(page);
  assert.equal(createHash('sha256').update(prior).digest('hex'),
    'bd5897b2966d679d8b90efc4d315e36c2df019de9b33fd5a7a258d0f03a4eb09');
  assert.doesNotMatch(read('index.html'), /explorer\.(js|css)/);
});

test('Explorer applies close materials to the current terrain shader and restores the WebGL context', () => {
  const vm = require('node:vm');
  const page = read('explore.html');
  assert.ok(page.indexOf('src="explorer-orbit.js?') < page.indexOf('src="explorer-detail.js?'));
  assert.ok(page.indexOf('src="explorer-detail.js?') < page.indexOf('src="play.js?'));
  const fragment = read('harbour-orbit.js').split('const fragment=`')[1].split('`')[0];
  const window = {createHarbourOrbit(canvas,gl) { gl.shaderSource(null,fragment); }};
  const gl = {shaderSource(shader,src) {this.fragment=src;}};
  const submit = gl.shaderSource;
  vm.runInNewContext(read('explorer-detail.js'), {
    window, HarbourGroundDetail:{}, URLSearchParams, location:{search:''}
  });
  window.createHarbourOrbit(null,gl);
  assert.equal(gl.shaderSource,submit);
  assert.equal(gl.fragment.match(/closeSample\(/g)?.length,4);
  assert.doesNotMatch(gl.fragment,/const surveys|HarbourGroundDetail/);
  assert.match(gl.fragment,/uniform float surveyRoofs;/);
  assert.match(gl.fragment,/texture2D\(campusAtlas,roofUV\)/);
  assert.equal(gl.fragment.match(/float nearWall=/g)?.length,1);
  assert.match(gl.fragment,/color=mix\(color,wall,nearWall\)/);
});

test('Aerial and surveyed roof tiles are local, lazy and confined to Explorer', () => {
  const source = read('explorer-detail.js');
  for (const area of ['tst','central','wan-chai']) {
    const name = 'explorer-'+area+'.webp';
    const data = fs.readFileSync(path.join(__dirname,'../dist',name));
    assert.equal(data.toString('ascii',8,12),'WEBP');
    assert.ok(source.includes(name));
    assert.ok(!read('index.html').includes(name));
  }
});

test('Aerial texture is released on departure and stale decodes cannot replace native terrain', async () => {
  const uniforms = {}, released = [], queued = [];
  const gl = {
    getUniformLocation:(_,key)=>key,
    uniform4f:(key,...value)=>{ uniforms[key]=value; },
    uniform1f:(key,value)=>{ uniforms[key]=value; },
    activeTexture(){}, bindTexture(){}, isContextLost:()=>false,
    deleteTexture:t=>released.push(t)
  };
  const ground = { regionalPhoto:()=>()=>{ uniforms.native=true; } };
  class Image {
    decode() { return new Promise(resolve=>queued.push(resolve)); }
  }
  require('node:vm').runInNewContext(read('explorer-detail.js'), {
    window:{}, HarbourGroundDetail:ground, URLSearchParams, location:{search:''}, Image
  });
  assert.equal(ground.aerial.enabled,false);
  ground.aerial.enabled=true;
  const update = ground.regionalPhoto(gl,{},null,img=>img.src,()=>{});
  const tst = [-3600*.022,0,15681*.022], other = [0,0,0];
  update(tst,true);
  update(other,true);
  queued.shift()();
  await Promise.resolve();
  assert.equal(uniforms.surveyRoofs,undefined);
  update(tst,true);
  queued.shift()();
  await Promise.resolve();
  update(tst,true);
  assert.equal(uniforms.surveyRoofs,1);
  assert.equal(uniforms.regionalPhotoFrame[2],1024*.022);
  uniforms.native=false;
  update(other,true);
  assert.equal(uniforms.native,true);
  assert.equal(uniforms.surveyRoofs,0);
  assert.deepEqual(released,['explorer-tst.webp']);
});

test('Live terrain reuses tile decodes and its GPU texture when the camera crosses a window', async () => {
  const ground={regionalPhoto:()=>()=>{}};
  const calls=[], uploaded=[], decoded=[], timers=new Map();
  const gl={
    getUniformLocation:(_,key)=>key,uniform4f(){},uniform1f(){},
    activeTexture(){},bindTexture(){},isContextLost:()=>false,deleteTexture(){},
    texSubImage2D(){uploaded.push('update');},generateMipmap(){}
  };
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get:(target,key)=>target[key]||(()=>{})
  });
  const document={
    documentElement:{dataset:{survey:'live'}},
    getElementById:()=>({dataset:{orbit:'true'},textContent:'2800%'}),
    createElement:()=>({getContext:()=>ctx})
  };
  const tile=(id,x)=>[id,1,x,100,141,0,0,141];
  async function fetch(path) {
    if (path.includes('/window/')) return {ok:true,json:async()=>path.includes('/128/')
      ? [tile(2,113),tile(3,254)] : [tile(1,100),tile(2,241)]};
    calls.push(path);
    return {ok:true,headers:{get:()=>null},blob:async()=>({})};
  }
  require('node:vm').runInNewContext(read('explorer-detail.js'), {
    window:{},HarbourGroundDetail:ground,URLSearchParams,location:{search:''},document,
    navigator:{},innerWidth:390,AbortController,fetch,
    setTimeout:fn=>{timers.set(fn,fn);return fn;},clearTimeout:fn=>timers.delete(fn),
    createImageBitmap:async blob=>{decoded.push(blob);return {close(){}};}
  });
  ground.aerial.enabled=true;
  let position;
  const render=()=>update(position,true);
  const update=ground.regionalPhoto(gl,{},null,()=>{uploaded.push('allocate');return {};},render);
  for (const x of [0,128,0]) {
    position=[x*.022,0,0];
    render();
    for (const fn of timers.keys()) { timers.delete(fn); await fn(); }
  }
  assert.equal(calls.length,3);
  assert.equal(decoded.length,3);
  assert.deepEqual(uploaded,['allocate','update','update']);
});

test('North Point adds illustrated market geometry only to Explorer, preserving the base mesh', () => {
  const outdoors={places:{},pathLift:.078,terrain(vertices){ vertices.push(1,2,3,4,5,6,7); }};
  const run=search=>require('node:vm').runInNewContext(read('explorer-market.js'),{
    HarbourOutdoors:outdoors, HarbourStudies:{}, window:{location:{search}}, URLSearchParams
  });
  const original=outdoors.terrain;
  run('?classic=1');
  assert.equal(outdoors.terrain,original);
  run('');
  assert.match(outdoors.places['north-point-market'].name,/春秧街/);
  const vertices=[];
  outdoors.terrain(vertices,null,()=>0);
  assert.deepEqual(vertices.slice(0,7),[1,2,3,4,5,6,7]);
  assert.equal((vertices.length-7)%21,0);
  assert.ok(vertices.every(Number.isFinite));
  const panels=new Set();
  for(let i=7;i<vertices.length;i+=7){
    assert.ok([-70,-71].includes(vertices[i+6]));
    if(vertices[i+6]===-70){
      const [u,v]=vertices.slice(i+3,i+5);
      assert.ok(u>=0 && u<=1 && v>=0 && v<=1);
      panels.add(Math.floor(u*10)+10*Math.floor(v*10));
    }
  }
  // Original sixteen shop panels plus eight residential upper-floor variants.
  assert.deepEqual([...panels].sort((a,b)=>a-b),[
    ...Array.from({length:16},(_,i)=>i),88,89,90,91,92,93,94,95
  ]);
});

test('All 18 district stops share nearby chart and perspective frontages with unique trade sets',()=>{
  const outdoors={places:{},pathLift:.078,terrain(){}};
  const context={HarbourOutdoors:outdoors,HarbourStudies:{},window:{location:{search:''}},URLSearchParams,
    document:{getElementById:()=>({dataset:{buildings:'true'}})}};
  const market=require('node:vm').runInNewContext(read('explorer-market.js')+'\nExplorerMarket',context);
  const stops=Object.entries(outdoors.places).filter(([id])=>id.startsWith('shops-'));
  assert.equal(stops.length,18);
  outdoors.terrain([],null,()=>0);
  let mesh;
  const draw=market.bind({
    getUniformLocation:()=>null,createBuffer(){},getAttribLocation(){},uniform1i(){},
    bindBuffer(){},bufferData(_,data){mesh=data;},vertexAttribPointer(){},drawArrays(){}
  },{});
  const trades=new Set(),facades=new Set();
  for(const [id,place] of stops){
    assert.match(place.name,/\p{Script=Han}/u);
    trades.add(place.detail);
    mesh=null;
    draw([(place.x-50)*87*.022,0,(place.y-50)*58*.022],true);
    assert.ok(mesh?.length>0 && mesh.length%21===0 && mesh.every(Number.isFinite),id);
    assert.ok(mesh.includes(-70),id);
    for(let i=0;i<mesh.length;i+=7){
      if(mesh[i+6]!==-70)continue;
      const cell=Math.floor(mesh[i+3]*10)+10*Math.floor(mesh[i+4]*10);
      if(cell>=88)facades.add(cell);
    }
    assert.ok(context.HarbourStudies.spectator({...place,angle:place.bearing},place,390).spectator);
  }
  assert.equal(trades.size,18);
  assert.deepEqual([...facades].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>88+i));
});

test('Street panning follows camera heading without jumping to the aerial camera',()=>{
  const outdoors={places:{}},studies={spectator:()=>null};
  const market=require('node:vm').runInNewContext(read('explorer-market.js')+'\nExplorerMarket',{
    HarbourOutdoors:outdoors,HarbourStudies:studies,window:{location:{search:''}},URLSearchParams
  });
  const orbit=market.navigation({set(){},pan(){return 'standard';}});
  const place=outdoors.places['shops-yuen-long'];
  const map={...place,angle:0};
  orbit.set(map,null,0,[],place);
  const move=orbit.pan(0,50);
  assert.equal(move.x,map.x);
  assert.ok(Math.abs((move.y-map.y)*58+10)<1e-6);
  Object.assign(map,move,{tilt:30,angle:90});
  assert.ok(studies.spectator(map,place,390).spectator);
  assert.ok(Math.abs((orbit.pan(0,50).x-map.x)*87-10)<1e-6);
  map.tilt=0;
  assert.equal(orbit.pan(10,0),'standard');
  assert.equal(studies.spectator(map,place,390),null);
  map.tilt=70;
  map.zoom=12;
  assert.equal(orbit.pan(10,0),'standard');
  orbit.set({...map,zoom:40},null,0,[],{});
  assert.equal(orbit.pan(10,0),'standard');
});

test('Altitude translates only the camera frame vertically and clamps at local terrain',()=>{
  const window={};
  require('node:vm').runInNewContext(read('explorer-detail.js'),{
    window,HarbourGroundDetail:{},HarbourOutdoors:{pathLift:.078},location:{search:''},URLSearchParams
  });
  const lift=window.ExplorerAltitude;
  const place={},map={zoom:15};
  const frame={distance:2,cp:.8,sp:.6,c:0,s:1,f:430,centreY:.5,target:[12,1,8]};
  const measure=()=>{
    const view={...frame};
    lift.apply(view,map,place,(x,z)=>{
      assert.equal(x,10.4);
      assert.equal(z,8);
      return 1.1;
    });
    const y=view.target[1];
    assert.deepEqual({...view,target:[view.target[0],1,view.target[2]],lowCamera:undefined},
      {...frame,lowCamera:undefined});
    assert.equal(frame.target[1],1);
    return y;
  };
  assert.equal(measure(),1);
  lift.move(1);
  assert.ok(Math.abs(measure()-1.11)<1e-8);
  lift.move(-1);
  assert.equal(measure(),1);
  lift.move(-1,100);
  assert.ok(measure()+frame.distance*frame.sp>=1.1+.022-1e-8);
  assert.ok(lift.metres<0);
  let elevation;
  lift.onFlight=(_,value)=>{elevation=value;};
  map.onboard={};
  assert.equal(measure(),1);
  const origin=elevation;
  lift.move(1);
  measure();
  assert.ok(Math.abs(elevation-origin-1)<1e-8);
  assert.equal(lift.metres,1);
  lift.move(0);
  assert.equal(measure(),1);
});

test('Joystick follows heading and first-person yaw without changing tilt, altitude or zoom',()=>{
  const outdoors={places:{},loadDistrictsNear(){}};
  const market=require('node:vm').runInNewContext(read('explorer-market.js')+'\nExplorerMarket',{
    HarbourOutdoors:outdoors,HarbourStudies:{},window:{location:{search:''}},URLSearchParams
  });
  const place=outdoors.places['shops-yuen-long'];
  const map={...place,angle:0,regionalLimits:{west:-450,east:450,north:-250,south:650}};
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
  const move=(right,forward)=>{
    const next=market.travel(map,place,right,forward,1);
    return [(next.x-map.x)*87,(next.y-map.y)*58];
  };
  near(move(0,1)[1],-7);
  near(move(0,-1)[1],7);
  near(move(-1,0)[0],-7);
  near(move(1,0)[0],7);
  near(Math.hypot(...move(Math.SQRT1_2,Math.SQRT1_2)),7);
  map.angle=30;
  map.onboard={yaw:60,zoom:1,pitch:12};
  near(move(0,1)[0],7);
  near(move(1,0)[1],7);
  const orbit=market.navigation({set(){},invalidate(){}});
  orbit.set(map,null,0,[],place);
  const prior={...map};
  market.move(0,1,.1);
  near((map.x-prior.x)*87,.7);
  near(market.travelled,.7);
  orbit.joystick=(current,next)=>({...next,x:current.x+.12/87});
  market.move(0,1,.1);
  near(market.travelled,.12);
  orbit.joystick=current=>current;
  market.move(0,1,.1);
  near(market.travelled,0);
  assert.deepEqual({...map,x:prior.x},prior);
  map.x=map.regionalLimits.east;
  near(move(0,1)[0],0);
});

function collisionWorld(){
  const window={};
  require('node:vm').runInNewContext(read('explorer-detail.js'),{
    window,HarbourGroundDetail:{},URLSearchParams,location:{search:''}
  });
  const world=window.ExplorerCollision();
  const wall=(x,z,u,v,top=18,low=0)=>world.face(
    [[x,low,z],[u,low,v],[u,top,v],[x,top,z]].map(p=>p.map(a=>a*.022)));
  return {world,wall};
}

test('Swept joystick motion stops on either side, slides along walls and respects roof and base heights',()=>{
  const {world,wall}=collisionWorld();
  wall(-100,0,100,0,18,2);
  const move=(x,z,y=6)=>world.slide({x:-22,z:10,y},{x,z,y});
  assert.ok(Math.abs(move(20,-120).z-1.6)<1e-5);
  assert.equal(move(20,-120).x,20);
  assert.equal(move(20,-120,20).z,-120);
  assert.equal(move(20,-120,1).z,-120);
  assert.ok(world.slide({x:0,z:-5,y:7},{x:0,z:100,y:7}).z<0);
  wall(8,0,8,30);
  const corner=move(60,-40);
  assert.ok(corner.x<=6.401 && corner.z>=1.599);
  assert.ok(world.slide({...corner,y:6},{x:1,z:7,y:6}).z>6.9);
});

test('Joystick collision uses the orbit eye, handles thin edges, and leaves openings clear',()=>{
  const {world,wall}=collisionWorld();
  wall(0,-5,0,5);
  wall(0,10,0,22);
  const pass=z=>world.slide({x:-9,z,y:4},{x:9,z,y:4});
  assert.equal(pass(7.5).x,9);
  assert.ok(pass(5.1).x<0);
  const eye=map=>({x:map.x*87-50,z:map.y*58,y:5});
  const stopped=world.constrain({x:40/87,y:0},{x:60/87,y:0},eye);
  assert.ok(Math.abs(eye(stopped).x+1.6)<1e-6);
  const empty=world.constrain({x:-10/87,y:0},{x:10/87,y:0},eye);
  assert.equal(empty.x,10/87);
});

test('Exterior photographs are distinct, locally available and attributed at their own sites',()=>{
  const outdoors={places:{}};
  const layer=require('node:vm').runInNewContext(read('explorer-facades.js')+'\nExplorerFacades',{
    HarbourOutdoors:outdoors,location:{search:''},URLSearchParams
  });
  assert.equal(layer.photos.size,262);
  const mapped=new Set(),files=new Set();
  for(const [key,photo] of layer.photos){
    assert.ok(outdoors.places[key]);
    assert.match(photo.source,/^https:\/\/commons.wikimedia.org\/wiki\/File:/);
    assert.match(photo.year,/^(?:by )?20\d\d$/);
    assert.ok(photo.author && photo.license);
    if(photo.license!=='Public domain')assert.match(photo.terms,/^https:\/\/creativecommons.org\//);
    const file=fs.readFileSync(path.join(__dirname,'../dist',photo.url));
    assert.equal(file.readUInt16BE(0),0xffd8);
    files.add(createHash('sha256').update(file).digest('hex'));
    if(!photo.wall)continue;
    mapped.add(photo.kind);
    for(const [x,z,X,Z,base,top,quad] of photo.wall.edges){
      assert.ok(Math.hypot(x-photo.x,z-photo.z)<100 && Math.hypot(X-photo.x,Z-photo.z)<100);
      assert.ok(top>base && quad.length===8 && quad.every(Number.isFinite));
    }
  }
  const offices=[...layer.photos.values()].filter(p=>p.kind===4 && p.wall);
  assert.deepEqual(offices.map(p=>p.slug),[
    'jardine-house','cheung-kong-center','chater-house','world-wide-house',
    'wing-on-house','bank-of-china-tower','hsbc-building','standard-chartered-bank-building',
    'exchange-square','entertainment-building','central-building','alexandra-house',
    'man-yee-building','hang-seng-bank-headquarters-building','the-center',
    'citic-tower','far-east-finance-centre','hopewell-centre','harcourt-house',
    'china-resources-building','lippo-centre','central-plaza','the-murray',
    'bank-of-america-tower','hong-kong-arts-centre','hong-kong-club-building','immigration-tower',
    'revenue-tower'
  ]);
  const districts=[...layer.photos.values()].filter(p=>p.kind>4);
  assert.deepEqual(Array.from(layer.types).slice(5).map((_,i)=>districts.filter(p=>p.kind===5+i).length),
    [20,18,26,2,8,1,12,1,19,16,4,7,5,7,4,9,8,5,10,6]);
  for(const photo of districts){
    assert.ok(photo.wall?.edges.length && photo.aliases);
    assert.ok(photo.thumb!==photo.url);
    assert.ok(layer.nearby(photo.x,photo.z).includes(photo));
    if(photo.kind===5)assert.ok(photo.x>-2400&&photo.x<-1700&&photo.z>16900&&photo.z<17500);
    if(photo.wall.group){
      const linked=districts.filter(p=>p!==photo&&p.wall.group===photo.wall.group);
      assert.ok(linked.length);
      const others=layer.nearby(photo.x,photo.z,photo);
      assert.ok(!others.includes(photo));
      assert.ok(linked.every(p=>others.includes(p)),photo.slug);
    }
    if(photo.kind===9)assert.ok(photo.x>600&&photo.x<1050&&photo.z>16200&&photo.z<16900);
    if(photo.kind===17)assert.ok(photo.x>1100&&photo.x<1450&&photo.z>16300&&photo.z<16800);
    if(photo.kind===18)assert.ok(photo.x>2200&&photo.x<2800&&photo.z>17000&&photo.z<17600);
    if(photo.kind===19)assert.ok(photo.x>1700&&photo.x<1950&&photo.z>16800&&photo.z<17100);
    if(photo.kind===20)assert.ok(photo.x>3000&&photo.x<3750&&photo.z>18600&&photo.z<19100);
    if(photo.kind===21)assert.ok(photo.x>4400&&photo.x<4800&&photo.z>18600&&photo.z<19200);
    if(photo.kind===22)assert.ok(photo.x>-5450&&photo.x<-4900&&photo.z>20400&&photo.z<20900);
    if(photo.kind===23)assert.ok(photo.x>-6100&&photo.x<-4800&&photo.z>21000&&photo.z<21400);
    if(photo.kind===24)assert.ok(photo.x>-4450&&photo.x<-3600&&photo.z>20400&&photo.z<20900);
    if(photo.kind===11)assert.ok(photo.x>-3800&&photo.x<-2500&&photo.z>17000&&photo.z<18000);
    if(photo.kind===15)assert.ok(photo.x>-5850&&photo.x<-5200&&photo.z>16200&&photo.z<16700);
    if(photo.kind===16)assert.ok(photo.x>-950&&photo.x<-300&&photo.z>15700&&photo.z<16100);
    if(photo.kind===13)assert.ok(photo.x>-3800&&photo.x<-3200&&photo.z>13400&&photo.z<14300);
    if(photo.kind===14)assert.ok(photo.x>-4800&&photo.x<-3800&&photo.z>11000&&photo.z<12000);
    if(photo.kind===6)assert.ok(photo.x>-4100&&photo.x<-2400&&photo.z>14700&&photo.z<15700);
  }
  for(const office of [...offices,...districts]){
    if(office.kind===4)assert.ok(office.x > -5200 && office.x < -2900 && office.z > 16600 && office.z < 17800);
    assert.ok(fs.existsSync(path.join(__dirname,'../dist',office.thumb)));
    for(const [,,,,,,q] of office.wall.edges){
      // Convex clockwise source quads keep the perspective denominator positive.
      for(let j=0;j<8;j+=2){
        const [x,y,X,Y,u,v]=q.concat(q).slice(j,j+6);
        assert.ok((X-x)*(v-y)>(Y-y)*(u-x));
      }
    }
  }
  // No texture should bridge either of the sky gardens. The top
  // eight metres are on a smaller ring of the ranked tower.
  for(const [side,low,high] of [['tower',87.8,99.8],['south',142.9,154.9]]){
    const site=layer.photos.get('photo-hysan-place-'+side);
    const face=site.wall.edges.filter(([x,z])=>side==='tower'?x===-2111&&z===17188:x===-2141&&z===17234);
    assert.ok(face.some(e=>e[5]===low)&&face.some(e=>e[4]===high));
    assert.ok(face.every(e=>e[5]<=low||e[4]>=high));
    assert.ok(site.wall.edges.some(e=>e[4]===196.1&&e[5]===204.1));
  }
  const selected=layer.photos.get('photo-chater-house');
  const around=layer.nearby(selected.x,selected.z,selected);
  assert.equal(around.length,3);
  assert.ok(!around.includes(selected));
  assert.ok(around.every(p=>Math.hypot(p.x-selected.x,p.z-selected.z)<225));
  assert.equal(layer.nearby(0,0).length,0);
  assert.equal(files.size,262);
  assert.equal(mapped.size,25);
});
