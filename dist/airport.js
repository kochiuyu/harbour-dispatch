/* A repeating illustrative flight circuit for each runway. Coordinates are map metres.
   Departures follow the runway axis to the drawn chart edge; arrivals enter from beyond it. */
const HarbourAirport=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourAirportData:require('./airport-data.js');
  const clamp=x=>Math.max(0,Math.min(1,x)), mix=(a,b,u)=>a+(b-a)*u;
  const smooth=u=>u*u*(3-2*u);
  const colours=['#187c79','#b54d40','#475d9a'];
  const names=['North runway','Centre runway','South runway'];
  const taxiSpeed=31,airSpeed=142;
  // Drawn chart viewBox and terrain grid, in map metres. Camera pan limits sit slightly inside this.
  const chart={west:-44540.81,north:-18480.265,east:35859.19,south:35819.735};
  const fade=2,glide=22,climbCap=25,pastEdge=24;
  const climbCeiling=14*(climbCap-1+Math.exp(-climbCap));
  function edgeDistance(x,z,dx,dz){
    let best=Infinity;
    if(dx>1e-12)best=Math.min(best,(chart.east-x)/dx);
    else if(dx<-1e-12)best=Math.min(best,(chart.west-x)/dx);
    if(dz>1e-12)best=Math.min(best,(chart.south-z)/dz);
    else if(dz<-1e-12)best=Math.min(best,(chart.north-z)/dz);
    return best;
  }
  function onChart(x,z){
    return x>=chart.west&&x<=chart.east&&z>=chart.north&&z<=chart.south;
  }
  // Moving jets are drawn wherever they project, including the territory overview.
  // Parked stands keep the apron zoom gate.
  function showJet(p,onScreen){return p.opacity>0&&!!onScreen}
  function showParked(nearAirport,scale){return !!nearAirport&&scale>=1}
  function along(route,d){
    const [x,z]=route.ends[0];return [x+route.dx*d,z+route.dz*d];
  }
  function build(r,index){
    const [[x,z],[ex,ez]]=r.ends,length=Math.hypot(ex-x,ez-z);
    const dx=(ex-x)/length,dz=(ez-z)/length;
    const distance=p=>(p[0]-x)*dx+(p[1]-z)*dz;
    const exit=distance(r.taxi[0]),entry=distance(r.taxi.at(-1));
    const distances=[0];
    for(let i=1;i<r.taxi.length;i++)distances.push(distances[i-1]+Math.hypot(
      r.taxi[i][0]-r.taxi[i-1][0],r.taxi[i][1]-r.taxi[i-1][1]));
    const taxiLength=distances.at(-1),touch=length*.16,rotate=length*.61;
    const inbound=edgeDistance(x+dx*touch,z+dz*touch,-dx,-dz);
    const outbound=edgeDistance(x+dx*rotate,z+dz*rotate,dx,dz);
    const approach=inbound/airSpeed+fade,rollout=approach+2*(exit-touch)/(airSpeed+taxiSpeed);
    const linedUp=rollout+taxiLength/taxiSpeed+3,depart=linedUp+4;
    const lift=depart+2*(rotate-entry)/airSpeed,climbOut=(outbound+pastEdge)/airSpeed;
    const end=lift+climbOut+fade;
    return {...r,dx,dz,length,distances,taxiLength,exit,entry,touch,rotate,approach,rollout,linedUp,depart,lift,end,
      inbound,outbound,climbOut,glide,fade,climbCap,climbCeiling,pastEdge,
      period:end+8,offset:[approach-5,rollout+10,lift-6][index],index,name:names[index],colour:colours[index]};
  }
  const routes=data.runways.map(build);
  function taxiPoint(route,d){
    const {taxi,distances}=route;d=Math.max(0,Math.min(route.taxiLength,d));
    let lo=0,hi=distances.length-1;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(distances[mid]<=d)lo=mid;else hi=mid}
    const u=(d-distances[lo])/(distances[hi]-distances[lo]);
    return [mix(taxi[lo][0],taxi[hi][0],u),mix(taxi[lo][1],taxi[hi][1],u)];
  }
  function position(route,time){
    const t=((time+route.offset)%route.period+route.period)%route.period;
    const {approach,rollout,linedUp,depart,lift}=route;
    let d,point,altitude=0,pitch=0,heading=Math.atan2(route.dz,route.dx),phase,opacity=1;
    if(t<approach){
      const remaining=approach-t;
      d=route.touch-airSpeed*remaining;
      // Level at the start of the existing descent, then follow that curve onto the runway.
      const descent=Math.min(remaining,route.glide);
      altitude=9*(descent-1+Math.exp(-descent));
      pitch=.04+.055*Math.exp(-descent/2);phase='Final approach';
      opacity=clamp((t-route.fade)/route.fade);
    }else if(t<rollout){
      const u=(t-approach)/(rollout-approach);
      d=route.touch+(rollout-approach)*(airSpeed*u+(taxiSpeed-airSpeed)*u*u/2);
      pitch=.095*(1-smooth(clamp((t-approach)/2)));
      phase=t<approach+2?'Touchdown':'Landing roll';
    }else if(t<linedUp){
      const remaining=linedUp-t;
      const travel=remaining<6?route.taxiLength-taxiSpeed*remaining*remaining/12:(t-rollout)*taxiSpeed;
      point=taxiPoint(route,travel);
      const a=taxiPoint(route,travel-8),b=taxiPoint(route,travel+8);
      const taxiHeading=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const blend=smooth(clamp(Math.min(travel,route.taxiLength-travel)/24));
      heading+=Math.atan2(Math.sin(taxiHeading-heading),Math.cos(taxiHeading-heading))*blend;
      phase=remaining<5?'Lining up':'Taxiing';
    }else if(t<depart){
      d=route.entry;phase='Lined up';
    }else if(t<lift){
      const u=(t-depart)/(lift-depart);
      d=mix(route.entry,route.rotate,u*u);
      pitch=.105*smooth(clamp(1-(lift-t)/3));phase='Takeoff roll';
    }else{
      const elapsed=t-lift,climbed=Math.min(elapsed,route.climbCap);
      const flown=Math.min(elapsed,route.climbOut+route.fade);
      d=route.rotate+airSpeed*flown;
      altitude=climbed<route.climbCap?14*(climbed-1+Math.exp(-climbed)):route.climbCeiling;
      pitch=.105+.025*smooth(clamp(climbed/4));
      phase=elapsed<3?'Liftoff':elapsed<route.climbOut?'Climbing away':'Off the map';
      opacity=clamp((route.end-t)/route.fade);
    }
    const [x,z]=point||along(route,d);
    return {x,z,altitude,pitch,heading,phase,opacity,colour:route.colour,index:route.index};
  }
  const markings=[];
  for(const r of routes)for(const dir of [-1,1]){
    const base=dir===1?0:r.length;
    const stroke=(start,end,side)=>{
      markings.push([start,end].map(d=>{
        const [x,z]=along(r,base+dir*d);return [x-r.dz*side,z+r.dx*side];
      }));
    };
    for(const side of [-22,-16,-10,10,16,22])stroke(85,135,side);
    for(const side of [-15,15])stroke(315,355,side);
  }
  const events={
    takeoff:{route:routes[2],start:routes[2].lift-5,point:along(routes[2],routes[2].rotate),name:'Watch takeoff'},
    landing:{route:routes[0],start:routes[0].approach-5,point:along(routes[0],routes[0].touch),name:'Watch landing'}
  };
  // Park a handful of aircraft nose-in near mapped boarding bridges.
  const parked=[];
  const bridgePoints=data.bridges.flatMap(path=>[path[0],path.at(-1)]);
  for(const line of data.stands){
    const a=line[0],b=line.at(-1),len=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(len<50)continue;
    const near=p=>Math.min(...bridgePoints.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
    const da=near(a),db=near(b);
    if(Math.min(da,db)>42)continue;
    const [nose,back]=da<db?[a,b]:[b,a],heading=Math.atan2(nose[1]-back[1],nose[0]-back[0]);
    const x=nose[0]-18*Math.cos(heading),z=nose[1]-18*Math.sin(heading);
    if(parked.some(p=>Math.hypot(x-p.x,z-p.z)<160))continue;
    parked.push({x,z,altitude:0,pitch:0,heading,colour:colours[parked.length%3],opacity:1});
    if(parked.length===18)break;
  }
  return {data,routes,position,events,parked,markings,chart,onChart,showJet,showParked,airSpeed,climbCeiling};
})();
if(typeof module!=='undefined')module.exports=HarbourAirport;
