/* Passenger buildings on the Lands Department footprints bundled with Harbour Dispatch.
   The metres below are on the same east/south grid as airport-data.js. */
const HarbourHkgTerminals=(()=>{
  'use strict';
  // Match the vertex mean and height of each individual survey record. Adjacent
  // podiums and neighbouring airport buildings keep their original geometry.
  const sites=[
    ['hall',-27865,13278,35.3],['central',-28236,13406,21.4],
    ['northwest',-28704,13433,17.4],['southwest',-28614,13657,22.4],
    ['north',-27904,13033,19.4],['south',-27744,13495,27.4],
    ['midfield',-29550,13850,27.7],['satellite',-28256,13041,23.7],
    ['terminal2',-27402,13118,45.1],['t2-concourse',-29451,12120,45.8],
    ['bridge-north',-28182,13096,51.2],['bridge-south',-28092,13279,47.3]
  ];
  function identify(x,z,h){
    if(x< -29700||x> -27200||z<12000||z>14100)return;
    return sites.find(([,cx,cz,height])=>Math.abs(x-cx)<1.2&&Math.abs(z-cz)<1.2&&Math.abs(h-height)<.06)?.[0];
  }
  const materials={metal:0,glass:.21,rooflight:.22};
  const silver='#d7dcda',fascia='#cfdbdb',glass='#6b929e',skylight='#70929e';
  const c=Math.cos(19*Math.PI/180),s=-Math.sin(19*Math.PI/180);
  const mod=(n,period)=>((n%period)+period)%period;
  function unitFrame(key){
    // The Terminal 1 vaults run along the central pier, even on the two
    // oblique wings. Midfield's clerestories face geographic north.
    const northLight=key==='midfield',cs=northLight?1:c,sn=northLight?0:s;
    const ox=northLight?-29546:-28523,oz=northLight?13833:13505;
    return {
      plan:([x,z])=>[(x-ox)*cs+(z-oz)*sn,-(x-ox)*sn+(z-oz)*cs],
      point:(u,v,h)=>[ox+u*cs-v*sn,h,oz+u*sn+v*cs]
    };
  }
  function profile(key,h){
    if(key==='midfield')return {pitch:37,offset:0,breaks:[0,.09,.22,.45,.72,1],
      height:(u,v,p)=>h-2.1*Math.min(1,Math.abs(u-.345*v-10)/42)
        -(p<.09?4.2*(1-p/.09):4.2*((p-.09)/.91)**1.3),
      light:(_u,p)=>p<.09};
    if(key==='satellite')return {pitch:60,offset:-352,breaks:[0,.13,.35,.65,.87,1],
      height:(u,v)=>h-4.8-3.1*(1-Math.min(1,Math.abs(u-403)/39))+.45*Math.cos((v+352)*Math.PI/60),
      light:()=>false};
    if(key==='t2-concourse')return {pitch:34,offset:-1607,breaks:[0,.08,.25,.50,.75,.92,1],
      height:(u,v,p)=>h-3.8*(1-Math.sin(Math.PI*p))-2.5*Math.min(1,((u+500)/420)**2),
      light:(u,p,v)=>p<.08||((u+465)/45)**2+((v+1607)/24)**2<1};
    if(key==='terminal2')return {pitch:31.8,offset:0,breaks:[0,.08,.20,.40,.64,.83,1],
      height:(u,v,p)=>h-5.2*(1-Math.sin(p*Math.PI))**1.3-3.2*Math.min(1,((u-1185)/104)**2),
      light:(_u,p)=>p<.08};
    // Main hall arches rise gently at the centre. The grid is continuous
    // across the branching T1 piers. Ridge glazing is broken at frame bays.
    return {pitch:33.5,offset:-16.75,breaks:[0,.15,.33,.455,.545,.67,.85,1],
      height:(u,v,p)=>h-4.1*(2*p-1)**2-(key==='hall'?5*Math.min(1,((u-785)/196)**2):0),
      light:(u,p)=>p>.455&&p<.545&&mod(u,33.5)>2.2};
  }
  function clip(poly,axis,value,sign){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i];
      const da=(a[axis]-value)*sign,db=(b[axis]-value)*sign;
      if((da<0)!==(db<0)){
        const t=da/(da-db);
        out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
      if(db>=0)out.push(b);
    }
    return out;
  }
  const sorted=values=>[...new Set(values)].sort((a,b)=>a-b);
  function landing(ring,h,emit,strips){
    // At both ends of the high crossing the survey contains a separate
    // access tower. Its upper glazed gallery meets the bridge deck.
    strips([[...ring,ring[0]]],quad=>emit(quad.map(([x,z])=>[x,h,z]),silver,0));
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length],length=Math.hypot(X-x,Z-z);
      const bays=Math.max(1,Math.round(length/5.8));
      const at=(u,y)=>[x+(X-x)*u,y,z+(Z-z)*u];
      const panel=(a,b,y,Y,ink,mat=0)=>emit([at(a,y),at(b,y),at(b,Y),at(a,Y)],ink,mat);
      panel(0,1,-1.5,26,'#b1bdbe');
      panel(0,1,26,28.4,'#75888a');
      for(let j=0;j<bays;j++){
        const start=j/bays,post=start+Math.min(.65/length,.4/bays),end=(j+1)/bays;
        panel(start,post,28.4,h-1.1,fascia);
        panel(post,end,28.4,34.2,glass,materials.glass);
        panel(post,end,34.2,36,'#aab8b8');
        panel(post,end,36,h-1.1,glass,materials.glass);
      }
      panel(0,1,h-1.1,h,fascia);
    }
  }
  function draw(key,ring,h,emit,strips){
    if(key.startsWith('bridge-')){landing(ring,h,emit,strips);return}
    const frame=unitFrame(key),outline=ring.map(frame.plan),rule=profile(key,h);
    const uv=(u,v)=>rule.height(u,v,mod(v-rule.offset,rule.pitch)/rule.pitch);
    const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const crossCuts=[];
    for(let cell=Math.floor((minY-rule.offset)/rule.pitch);cell<=Math.ceil((maxY-rule.offset)/rule.pitch);cell++){
      for(const fraction of rule.breaks.slice(0,-1)){
        const v=rule.offset+(cell+fraction)*rule.pitch;
        if(v>minY&&v<maxY)crossCuts.push(v);
      }
    }
    const rows=sorted([...ys,...crossCuts]),columns=[];
    for(let u=Math.floor(minX/33.5)*33.5;u<maxX;u+=33.5){
      for(const t of [u,u+2.2])if(t>minX&&t<maxX)columns.push(t);
    }
    const col=sorted([minX,maxX,...columns]);
    const emitRoof=poly=>{
      const mr=poly.reduce((a,p)=>[a[0]+p[0]/poly.length,a[1]+p[1]/poly.length],[0,0]);
      const lit=rule.light(mr[0],mod(mr[1]-rule.offset,rule.pitch)/rule.pitch,mr[1]);
      emit(poly.map(([u,v])=>frame.point(u,v,uv(u,v))),lit?skylight:silver,lit?materials.rooflight:materials.metal);
    };
    // Even/odd strips retain the concave notches in the mapped fork and hall.
    // Clip only convex strips, so the renderer can safely fan-triangulate them.
    strips([[...outline,outline[0]]],quad=>{
      const low=quad[0][1],high=quad[2][1];
      const levels=rows.filter(v=>v>=low&&v<=high);
      for(let i=1;i<levels.length;i++){
        const band=clip(clip(quad,1,levels[i-1],1),1,levels[i],-1);
        const us=band.map(p=>p[0]),lo=Math.min(...us),hi=Math.max(...us);
        for(let j=1;j<col.length;j++){
          if(col[j]<=lo||col[j-1]>=hi)continue;
          const tile=clip(clip(band,0,col[j-1],1),0,col[j],-1);
          if(tile.length>=3)emitRoof(tile);
        }
      }
    });
    const deck=key==='terminal2'?22:Math.min(8.5,h*.34);
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length],du=b[0]-a[0],dv=b[1]-a[1];
      const length=Math.hypot(du,dv),bayCount=Math.max(1,Math.round(length/8.4));
      const breaks=[0,1];
      for(let j=1;j<bayCount;j++)breaks.push(j/bayCount,(j+Math.min(.09,.66*bayCount/length))/bayCount);
      for(const [d,start,cuts] of [[du,a[0],columns],[dv,a[1],crossCuts]])
        if(Math.abs(d)>.001)for(const cut of cuts){const t=(cut-start)/d;if(t>0&&t<1)breaks.push(t)}
      const edge=sorted(breaks);
      for(let j=1;j<edge.length;j++){
        const l=edge[j-1],r=edge[j];if((r-l)*length<.002)continue;
        const u=a[0]+du*l,v=a[1]+dv*l,U=a[0]+du*r,V=a[1]+dv*r,H=uv(u,v),K=uv(U,V);
        const band=(bottom,top,bottomR,topR,ink,mat=0)=>emit([
          frame.point(u,v,bottom),frame.point(U,V,bottomR),frame.point(U,V,topR),frame.point(u,v,top)],ink,mat);
        band(-1.5,deck,-1.5,deck,'#afb7b2');
        const pier=mod(.5*(l+r)*bayCount,1)<Math.min(.09,.66*bayCount/length);
        band(deck,H-1.1,deck,K-1.1,pier?fascia:glass,pier?0:materials.glass);
        band(H-1.1,H,K-1.1,K,fascia);
      }
    }
    if(key==='satellite'){
      // Elevated plant enclosure along the centre of the satellite's winged roof.
      const pod=[[386,-392],[395,-405],[411,-405],[420,-392],[420,-313],[411,-300],[395,-300],[386,-313]];
      const rim=pod.map(([u,v])=>frame.point(u,v,h-1));
      for(let i=0;i<pod.length;i++){
        const [u,v]=pod[i],[U,V]=pod[(i+1)%pod.length];
        emit([frame.point(u,v,uv(u,v)),frame.point(U,V,uv(U,V)),rim[(i+1)%pod.length],rim[i]],'#84949a',0);
        emit([rim[i],rim[(i+1)%pod.length],frame.point(403,-352,h)],silver,0);
      }
    }
  }
  function inside(ring,x,z){
    let hit=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,az]=ring[i],[bx,bz]=ring[j];
      if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))hit=!hit;
    }
    return hit;
  }
  function passengerPavement(airport){
    return airport.passengerAprons.flatMap(group=>group.indices.map(i=>airport.apron[i]));
  }
  function onApron(polygons,x,z){
    return polygons.some(([outer,...holes])=>inside(outer,x,z)&&!holes.some(r=>inside(r,x,z)));
  }
  function bridgeFrame(a,b,frame){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    return {length,P:frame((a[0]+b[0])/2,(a[1]+b[1])/2,angle)};
  }
  function glazing(P,a,b,side,h,height,emit){
    emit([P(a,side,h),P(b,side,h),P(b,side,h+height),P(a,side,h+height)],glass,materials.glass);
  }
  function boardingBridges(airport,{frame,box,emit,strips}){
    const standEnds=airport.stands.flatMap(line=>[line[0],line.at(-1)]);
    const nearStand=([x,z])=>Math.min(...standEnds.map(([sx,sz])=>Math.hypot(x-sx,z-sz)));
    for(const raw of airport.bridges){
      // Ways can be digitised in either direction. Articulated cabs face a
      // mapped stopping point. Long fixed corridors end without wheel gear.
      const first=nearStand(raw[0]),last=nearStand(raw.at(-1));
      const path=first<last?raw.slice().reverse():raw;
      for(let i=1;i<path.length;i++){
        const {length,P}=bridgeFrame(path[i-1],path[i],frame);
        if(length<1)continue;
        const half=length/2;
        box(P,0,0,4.2,length,3.6,2.85,'#9babad',silver);
        for(const side of [-1,1]){
          glazing(P,-half,half,side*1.83,5,1.25,emit);
          for(let u=-half+4;u<half;u+=5.5)
            box(P,u,side*1.85,4.9,.24,.12,1.5,fascia);
        }
        // Wheel bogie and weather bellows on the moving outer segment.
        if(i===path.length-1&&Math.min(first,last)<27&&length>=8){
          box(P,half-1.2,0,3.8,2.4,4.05,3.4,'#596568','#82908f');
          box(P,half-3,0,.65,1.25,1.6,3.65,'#788789');
          box(P,half-3,0,.12,1.45,2.9,.95,'#485454');
        }
      }
    }
    // The OSM outline includes a dogleg into the satellite. A single chord
    // between the ends would cut across the apron. Keep 28 m under the span.
    const ring=airport.skyBridgeOutline;
    const [ox,oz]=airport.skyBridge[0],origin=frame(ox,oz,0);
    const bridgePoint=(x,z,h)=>origin(x-ox,z-oz,h);
    strips([ring],quad=>{
      emit(quad.map(([x,z])=>bridgePoint(x,z,34.6)),silver,0);
      emit(quad.map(([x,z])=>bridgePoint(x,z,28)),'#778987',0);
    });
    let longest=0;
    for(let i=1;i<ring.length;i++){
      const [x,z]=ring[i-1],dx=ring[i][0]-x,dz=ring[i][1]-z,len=Math.hypot(dx,dz);
      if(len<.1)continue;
      const at=(t,h)=>bridgePoint(x+dx*t,z+dz*t,h);
      const panel=(a,b,lo,hi,ink,mat)=>emit([at(a,lo),at(b,lo),at(b,hi),at(a,hi)],ink,mat);
      panel(0,1,28,29,'#869b9d',0);
      panel(0,1,33.8,34.6,fascia,0);
      const bays=Math.max(1,Math.round(len/6.8)),post=Math.min(.42/len,1/bays);
      for(let j=0;j<bays;j++){
        panel(j/bays,j/bays+post,29,33.8,fascia,0);
        panel(j/bays+post,(j+1)/bays,29,33.8,glass,materials.glass);
      }
      if(len>longest)longest=len;
    }
    // The longest edge follows the straight main span. Put the two supports
    // inside it near the ends, preserving the crossing between them.
    const winding=Math.sign(ring.slice(1).reduce((sum,[x,z],i)=>sum+ring[i][0]*z-x*ring[i][1],0));
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len!==longest)continue;
      for(const t of [.10,.90]){
        const x=a[0]+t*dx-winding*8.5*dz/len,z=a[1]+t*dz+winding*8.5*dx/len;
        box(frame(x,z,Math.atan2(dz,dx)),0,0,-1,13,14,29,'#9ba8a6');
      }
    }
  }
  function stopMarks(airport){
    const pavement=passengerPavement(airport);
    const tips=airport.bridges.flatMap(line=>[line[0],line.at(-1)]),marks=[];
    const nearest=([x,z])=>Math.min(...tips.map(([tx,tz])=>Math.hypot(x-tx,z-tz)));
    for(const line of airport.stands){
      const a=line[0],b=line.at(-1),first=nearest(a),last=nearest(b);
      if(Math.min(first,last)>42)continue;
      const [nose,prev]=first<last?[a,line[1]]:[b,line.at(-2)];
      const dx=nose[0]-prev[0],dz=nose[1]-prev[1],length=Math.hypot(dx,dz);
      if(length<3)continue;
      const ends=[-2.8,2.8].map(side=>[nose[0]-side*dz/length,nose[1]+side*dx/length]);
      if(ends.every(([x,z])=>onApron(pavement,x,z)))marks.push(ends);
    }
    return marks;
  }
  function apronEquipment(airport,parked,{frame,box,emit}){
    const pavement=passengerPavement(airport);
    for(const p of parked){
      const P=frame(p.x,p.z,p.heading);
      // Equipment pockets off the starboard side of the parked aircraft.
      // Check all four corners on mapped pavement before placing a group.
      const allowed=(u,v,w,d)=>[-1,1].every(a=>[-1,1].every(b=>{
        const dx=u+a*w/2,dz=v+b*d/2;
        return onApron(pavement,p.x+dx*Math.cos(p.heading)-dz*Math.sin(p.heading),
          p.z+dx*Math.sin(p.heading)+dz*Math.cos(p.heading));
      }));
      if(!allowed(9,28,20,6))continue;
      box(P,16,28,.45,4.2,2.1,1.0,'#cb9c47','#e4bd69');
      box(P,16.6,28,1.45,1.6,1.85,1.1,'#58777f','#e0e3d6');
      for(let u=4;u<=12;u+=4){
        box(P,u,28,.27,3.2,1.8,.7,'#68787a');
        box(P,u,28,.97,2.7,1.6,1.45,'#acb7b8','#dae0db');
        box(P,u-1.75,28,.54,.55,.25,.18,'#657071');
      }
      for(const v of [25.3,30.7])
        emit([P(0,v,.17),P(20,v,.17),P(20,v+.28,.17),P(0,v+.28,.17)],'#e8dfc9',0);
    }
  }
  return {identify,draw,materials,passengerPavement,onApron,stopMarks,boardingBridges,apronEquipment};
})();
if(typeof module!=='undefined')module.exports=HarbourHkgTerminals;
