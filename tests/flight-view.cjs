const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../dist/model.js');
const view = require('../dist/flight-view.js');

test('rotated map covers the viewport at every stop, including zoom and pan limits',()=>{
  const pose={x:83,y:48.4,lift:2,zoom:1.5},aspect=1.5;
  for(let angle=-180;angle<180;angle+=15){
    for(const zoom of [view.overviewZoom,.35,.5,.65,.8,1,1.25,2.5,4,6,8]){
      for(const focus of [[-230,140],[180,-255],[50,50]]){
        for(const follow of [0,.5,1]){
          const v=view.mapCamera(pose,follow,{angle,zoom,x:focus[0],y:focus[1]},aspect);
          for(const dx of [-50,50])for(const dy of [-50,50]){
            const p=view.panBy(v,dx,dy,aspect);
            assert.ok(p.x>=view.bounds.west-.00001&&p.x<=view.bounds.east+.00001);
            assert.ok(p.y>=view.bounds.north-.00001&&p.y<=view.bounds.south+.00001);
          }
          if(follow===1){
            const dx=pose.x-v.x,dy=pose.y-pose.lift-v.y;
            assert.ok(Math.abs(v.scale*(v.c*dx-v.s*dy/aspect))<50);
            assert.ok(Math.abs(v.scale*(v.s*dx*aspect+v.c*dy))<50);
          }
        }
      }
    }
  }
});

test('the Hong Kong overview spans 78.3 by 52.2 km and retains the harbour view at 50 percent',()=>{
  const pose={x:view.base[0],y:view.base[1],lift:0,zoom:1};
  const v=view.mapCamera(pose,0,{zoom:view.overviewZoom,x:50,y:50,angle:0},1.5);
  const nw=view.panBy(v,50,50,1.5),se=view.panBy(v,-50,-50,1.5);
  assert.ok(Math.abs((se.x-nw.x)*87-78300)<.001);
  assert.ok(Math.abs((se.y-nw.y)*58-52200)<.001);
  const harbour=view.mapCamera(pose,0,{zoom:.5,x:50,y:50,angle:0},1.5);
  assert.deepEqual([harbour.x,harbour.y,harbour.scale],[50,50,.5]);
  assert.ok(nw.x<0&&nw.y<0&&se.x>100&&se.y>100);
  const campus=view.mapCamera(pose,0,{zoom:3.5,x:pose.x,y:pose.y,angle:0},1.5);
  assert.deepEqual([campus.x,campus.y,campus.scale],[pose.x,pose.y,3.5]);
  for(const [a,b] of [[.5,.65],[.65,.8],[.8,1],[1,1.25],[3.75,4],[4,5],[5,6],[6,8]]){
    assert.equal(view.nextZoom(a,1),b);
    assert.equal(view.nextZoom(b,-1),a);
  }
  for(const [a,b] of [[4,5],[5,6],[6,8],[8,10]]){
    assert.equal(view.nextZoom(a,1,true),b);
    assert.equal(view.nextZoom(b,-1,true),a);
  }
  assert.equal(view.nextZoom(8,1),8);
  assert.equal(view.nextZoom(10,1,true),10);
  const packet=require('../dist/terrain-data.json');
  const [west,north,width,depth]=packet.roads.extent.map(n=>n/.022);
  assert.ok(west<=-8700 && west+width>=8700 && north<=-5800 && north+depth>=5800);
  const cells=Buffer.from(packet.cells,'base64');
  for(const [x,y] of [[-44.564,97.874],[85.607,-24.311]]){
    assert.ok(x< -12.5||x>112.5||y< -12.5||y>112.5);
    const col=Math.round(((x-50)*1.914-packet.x0)/packet.step);
    const row=Math.round(((y-50)*1.276-packet.z0)/packet.step);
    assert.ok(cells[(row*packet.cols+col)*4+2]>128,'regional landmark lies on land');
  }
  // District boundaries cut through these ridges in the western part of the chart.
  for(const [east,south] of [[-8340,-3280],[-8340,1919],[-6240,5719]]){
    const col=Math.round((east*.022-packet.x0)/packet.step);
    const row=Math.round((south*.022-packet.z0)/packet.step);
    const offset=(row*packet.cols+col)*4;
    assert.ok(cells.readUInt16LE(offset)>100 && cells[offset+2]>128);
  }
});

test('3D overview and remote landmark cameras keep visible ground on the surveyed terrain',()=>{
  const packet=require('../dist/terrain-data.json');
  const area=[packet.x0+packet.step,packet.z0+packet.step,
    packet.x0+(packet.cols-2)*packet.step,packet.z0+(packet.rows-2)*packet.step];
  for(const [target,zoom] of [[[0,2,0],.5],[[-181,29,61],2],[[68,2,-95],2.5],[[-180,30,115],.65]]){
    for(let degrees=0;degrees<360;degrees+=15){
      const angle=degrees*Math.PI/180;
      const v=view.terrainFrame(target,153/zoom,zoom===.5?1.35:.5,Math.cos(angle),Math.sin(angle),1.5,area);
      const eye=[v.target[0]-v.distance*v.cp*v.s,v.target[1]+v.distance*v.sp,v.target[2]+v.distance*v.cp*v.c];
      for(const u of [-.5/.78,.5/.78])for(const w of [-.52/(1.5*.78),.48/(1.5*.78)]){
        const dy=-v.sp-w*v.cp;
        const near=-v.cp+w*v.sp;
        const t=-eye[1]/dy;
        const x=eye[0]+t*(u*v.c-near*v.s),z=eye[2]+t*(u*v.s+near*v.c);
        assert.ok(t>0 && x>=area[0]-1e-6 && x<=area[2]+1e-6 && z>=area[1]-1e-6 && z<=area[3]+1e-6);
      }
    }
  }
});

test('the horizon camera has sky above level ground and clears intervening ridges',()=>{
  const extent=[-100,-65,100,65],target=[0,2,0];
  const flat=view.horizonFrame(target,30,1,0,extent,()=>0);
  assert.ok(.57-1.5*.78*flat.sp/flat.cp>.25,'more than a quarter of the level frame shows sky');
  const ridge=(x,z)=>Math.max(0,9-Math.hypot(x,z-15)*.5);
  for(const [aim,range] of [[target,30],[[95,5,59],306],[[-95,5,-59],150]]){
    for(let angle=0;angle<360;angle+=15){
      const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
      const v=view.horizonFrame(aim,range,c,s,extent,ridge);
      const reach=v.distance*v.cp,eye=[aim[0]-s*reach,aim[2]+c*reach];
      assert.ok(eye[0]>=extent[0]-1e-6 && eye[0]<=extent[2]+1e-6);
      assert.ok(eye[1]>=extent[1]-1e-6 && eye[1]<=extent[3]+1e-6);
      const steps=Math.ceil(reach/2.2);
      for(let i=1;i<=steps;i++){
        const f=i/steps;
        assert.ok(aim[1]+v.distance*v.sp*f>=ridge(aim[0]-s*reach*f,aim[2]+c*reach*f)+.399);
      }
    }
  }
});

test('manual tilt keeps the orbit centred and uses the selected angle on level ground',()=>{
  const target=[0,2,0],area=[-150,-150,150,150];
  for(const tilt of [0,1,20,45,65,80]){
    const pitch=(90-tilt)*Math.PI/180;
    const frame=view.horizonFrame(target,40,.6,.8,area,()=>0,pitch);
    assert.deepEqual(frame.target,target);
    assert.ok(Math.abs(Math.acos(frame.sp)*180/Math.PI-tilt)<1e-8);
    assert.ok(Math.abs(frame.distance-40)<1e-8);
  }
});

test('the onboard heading follows both routes, turns on the pad and faces home on return',()=>{
  const angleDifference=(a,b)=>((a-b+540)%360+360)%360-180;
  for(const [mode,key] of [['practice','ma'],['park','tai']]){
    const route=H.routes[key],plan=view.timeline(H.project(H.fresh(mode),key),route);
    for(const direction of [0,1]){
      const time=direction*plan.returnStart+plan.crossing*.5;
      const before=view.sample(plan,time-1),after=view.sample(plan,time+1);
      const expected=Math.atan2(87*(after.x-before.x),-58*(after.y-before.y))*180/Math.PI;
      assert.ok(Math.abs(angleDifference(view.sample(plan,time).heading,expected))<.001);
    }
    const arrival=view.sample(plan,plan.pickup);
    for(const [fraction,turn] of [[.5,90],[1,180]]){
      const pose=view.sample(plan,plan.pickup+(plan.returnStart-plan.pickup)*fraction);
      assert.deepEqual([pose.x,pose.y,pose.lift],[arrival.x,arrival.y,0]);
      assert.ok(Math.abs(angleDifference(pose.heading,arrival.heading+turn))<.001);
    }
    const departure=view.sample(plan,0);
    plan.initialHeading=view.sample(plan,plan.end).heading;
    assert.equal(view.sample(plan,0).heading,plan.initialHeading);
    const aligned=view.sample(plan,plan.crossing*.11);
    assert.deepEqual([aligned.x,aligned.y],[departure.x,departure.y]);
    assert.ok(Math.abs(angleDifference(departure.heading,aligned.heading))<.001);
  }
});

test('onboard playback slows crossings and pad turns without skipping a phase', () => {
  const flight=H.project(H.fresh('practice'),'ma');
  const plan=view.timeline(flight,H.routes.ma);
  const advance=view.onboardPlayback(plan);
  function play(tick,from,wallMs,step) {
    let elapsed=from;
    for(let ms=0;ms<wallMs;ms+=step)elapsed=tick(elapsed,Math.min(step,wallMs-ms));
    return elapsed;
  }
  assert.equal(advance(1000,80),1040);
  assert.equal(advance(1000,5000),1050);
  assert.equal(advance(plan.pickup-10,60),plan.pickup+10);
  assert.equal(play(advance,plan.pickup,3400,20),plan.returnStart);
  assert.equal(play(advance,0,13700,20),plan.end);

  plan.initialHeading=view.routeHeading('ma',H.routes.ma.point,0)+180;
  const nextFlight=view.onboardPlayback(plan);
  const halfway=play(nextFlight,0,1700,100);
  const pose=view.sample(plan,halfway);
  assert.deepEqual([pose.x,pose.y],view.base);
  assert.ok(Math.abs(Math.abs(pose.heading-plan.initialHeading)-90)<.001);
});

for (const [mode, key, at] of [['practice','ma',0], ['park','tai',3], ['park','tai',2], ['split','ma',2]]) {
  test(mode+' at '+H.time(at)+' follows the actual flight through pickup and return', () => {
    const start=H.fresh(mode);
    const f=H.project(at?H.step(start,at):start,key);
    const plan=view.timeline(f,H.routes[key]);
    const [dx,dy]=H.routes[key].point;
    const arrival=view.sample(plan,plan.crossing);
    assert.deepEqual([arrival.x,arrival.y,arrival.lift,arrival.minute],[dx,dy,0,f.arrival]);
    if(f.handoff>f.arrival){
      assert.equal(arrival.phase,'Waiting for pickup');
      assert.equal(arrival.carrying,true);
      assert.equal(view.sample(plan,plan.pickup-.01).carrying,true);
    }
    const exchange=view.sample(plan,plan.pickup);
    assert.equal(exchange.minute,f.handoff);
    assert.equal(exchange.carrying,false);
    assert.equal(exchange.phase,'Customer handoff');
    assert.equal(exchange.groundParcel,1);
    assert.equal(view.sample(plan,plan.returnStart).minute,f.handoff+1);
    assert.ok(view.sample(plan,plan.crossing*.5).lift>2);
    const end=view.sample(plan,plan.end);
    assert.deepEqual([end.x,end.y,end.lift,end.zoom,end.minute],[...view.base,0,1,f.back]);
    let previous=f.start;
    for(let ms=0;ms<=plan.end;ms+=17) {
      const pose=view.sample(plan,ms);
      assert.ok(pose.minute>=previous);
      previous=pose.minute;
      for(const follow of [0,.5,1]) {
        const camera=view.camera(pose,follow);
        assert.ok(camera.left<=0 && camera.top<=0);
        assert.ok(camera.left+camera.scale*100>=99.999 && camera.top+camera.scale*100>=99.999);
        assert.ok(camera.left+pose.x*camera.scale>7 && camera.left+pose.x*camera.scale<93);
        assert.ok(camera.top+(pose.y-pose.lift)*camera.scale>8 && camera.top+pose.y*camera.scale<94);
        if(!follow)assert.deepEqual(camera,{scale:1,left:0,top:0});
      }
    }
  });
}
