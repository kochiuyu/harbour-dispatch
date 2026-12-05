/* Simulated traffic on directed road geometry. Distances are metres and time is seconds. */
const HarbourRoadTraffic=(()=>{
  'use strict';
  const cell=800,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const key=p=>p[0]+','+p[1];
  const bucket=(map,id,value)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(value)};
  function unit(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    return [dx/length,dz/length];
  }
  function mix(n){
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return (n^(n>>>16))>>>0;
  }
  function build(segments,names,toloLanes=[]){
    const arcs=[],starts=new Map(),tiles=new Map(),lanes=[];
    const tolo=names.findIndex(n=>n[0]==='Tolo Highway');
    function legacyTolo(a,b){
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      for(const lane of toloLanes)for(let i=1;i<lane.points.length;i++){
        const p=lane.points[i-1],q=lane.points[i],dx=q[0]-p[0],dz=q[1]-p[1];
        const t=clamp(((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz),0,1);
        if((p[0]+t*dx-x)**2+(p[1]+t*dz-z)**2<17**2)return true;
      }
      return false;
    }
    function arc(s,points){
      const a={s,points,first:unit(points[0],points[1]),last:unit(points.at(-2),points.at(-1))};
      arcs.push(a);bucket(starts,key(points[0]),a);
    }
    for(const s of segments){
      if(s.pending||!s.traffic)continue;
      for(const path of s.paths){
        arc(s,path);
        if(!s.oneway)arc(s,[...path].reverse());
      }
    }
    // Continue straight along the same named street across OSM way, bridge and tunnel boundaries.
    // Unnamed slip roads remain independent. Never join two merely nearby carriageways.
    for(const a of arcs){
      if(a.s.road<0)continue;
      let best=null,score=.5;
      for(const b of starts.get(key(a.points.at(-1)))||[]){
        if(b.previous||b.s.road!==a.s.road||b.s.traffic!==a.s.traffic||b.s.ramp!==a.s.ramp)continue;
        const alignment=a.last[0]*b.first[0]+a.last[1]*b.first[1];
        if(alignment>score){best=b;score=alignment}
      }
      if(best){a.next=best;best.previous=a}
    }
    function makeLane(first){
      const edges=[],lane={id:lanes.length,road:first.s.road,access:first.s.traffic,edges};
      let length=0,fastest=4,arc=first;
      while(arc&&!arc.visited){
        arc.visited=true;
        const {s,points}=arc;fastest=Math.min(fastest,s.rank);
        const offset=s.oneway?(s.lanes>=2?1.4:0):(s.lanes===1?.95:1.65);
        for(let i=1;i<points.length;i++){
          const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
          const edge={a,b,dx:dx/len,dz:dz/len,len,start:length,offset};
          length+=len;edges.push(edge);
          if(s.kind==='tunnel'||(s.road===tolo&&tolo>=0&&legacyTolo(a,b)))continue;
          // Index each visible interval in the cells it crosses, including long straight sections.
          const steps=Math.max(1,Math.ceil(len/(cell/2)));
          for(let j=0;j<steps;j++){
            const t=(j+.5)/steps;
            const tile=Math.floor((a[0]+dx*t)/cell)+','+Math.floor((a[1]+dz*t)/cell);
            const from=edge.start+len*j/steps,to=edge.start+len*(j+1)/steps;
            const spans=tiles.get(tile);
            const last=spans?.at(-1);
            if(last?.lane===lane&&Math.abs(last.to-from)<.001)last.to=to;
            else bucket(tiles,tile,{lane,from,to});
          }
        }
        arc=arc.next;
      }
      lane.length=length;lane.loop=arc===first;lane.rank=fastest;
      for(let i=0;i<edges.length;i++){
        const e=edges[i],prev=edges[i-1]||(lane.loop?edges.at(-1):e);
        const next=edges[i+1]||(lane.loop?edges[0]:e);
        e.leftA=[(e.dz*e.offset+prev.dz*prev.offset)/2,-(e.dx*e.offset+prev.dx*prev.offset)/2];
        e.leftB=[(e.dz*e.offset+next.dz*next.offset)/2,-(e.dx*e.offset+next.dx*next.offset)/2];
      }
      lane.speed=(first.s.ramp?10:[21,18,12,9,7][fastest])*(.9+(mix(lane.id)%20)/100);
      // A short isolated link can be empty between passing vehicles.
      const spacing=[200,180,150,180,230][fastest]*(lane.access&4?2.5:1);
      lane.count=Math.max(1,Math.round(length/spacing));
      lane.circuit=Math.max(length,spacing*.85);lane.gap=lane.circuit/lane.count;
      lane.phase=mix(lane.id+913)/4294967296*lane.gap;
      lanes.push(lane);
    }
    for(const a of arcs)if(!a.previous&&!a.visited)makeLane(a);
    for(const a of arcs)if(!a.visited)makeLane(a);
    let lastWindow='',spans=[];
    function nearby(x,z,radius,time,focus=-1,limit=160){
      if(radius<=0)return [];
      const left=Math.floor((x-radius)/cell)-1,right=Math.floor((x+radius)/cell)+1;
      const top=Math.floor((z-radius)/cell)-1,bottom=Math.floor((z+radius)/cell)+1;
      const window=[left,top,right,bottom].join();
      if(window!==lastWindow){
        spans=[];
        for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
          const local=tiles.get(i+','+j);if(local)spans.push(...local);
        }
        lastWindow=window;
      }
      const visible=[];
      for(const {lane,from,to} of spans){
        const total=lane.phase+time*lane.speed,head=total%lane.gap,turn=Math.floor(total/lane.gap);
        for(let n=Math.max(0,Math.ceil((from-head)/lane.gap)),d=head+n*lane.gap;d<to&&n<lane.count;n++,d+=lane.gap){
          const p=position(lane,d);
          if((p.x-x)**2+(p.z-z)**2>radius*radius||p.size<=.035)continue;
          const slot=((n-turn)%lane.count+lane.count)%lane.count,seed=mix(Math.imul(lane.id+1,65537)+slot);
          const types=lane.access&3;
          const kind=types===2?'bus':seed%100<10&&types===3?'bus':seed%100<31?'van':'car';
          visible.push({id:lane.id+'-'+slot,road:lane.road,kind,colour:kind==='bus'?'#f0b85c':
            ['#c94f41','#f2e8ce','#7ba6b1','#396e92','#d6a04d','#d7dce5'][seed%6],p,
            priority:(focus>=0&&lane.road===focus?0:1)+seed/4294967296});
        }
      }
      if(visible.length>limit){visible.sort((a,b)=>a.priority-b.priority);visible.length=limit}
      return visible;
    }
    return {lanes,nearby};
  }
  function position(lane,d){
    let lo=0,hi=lane.edges.length;
    while(hi-lo>1){const m=(lo+hi)>>1;if(lane.edges[m].start<=d)lo=m;else hi=m}
    const e=lane.edges[lo],t=clamp((d-e.start)/e.len,0,1),{a,b}=e;
    return {x:a[0]+(b[0]-a[0])*t+e.leftA[0]*(1-t)+e.leftB[0]*t,
      z:a[1]+(b[1]-a[1])*t+e.leftA[1]*(1-t)+e.leftB[1]*t,
      rise:(a[2]||0)+((b[2]||0)-(a[2]||0))*t,slope:((b[2]||0)-(a[2]||0))/e.len,
      angle:Math.atan2(e.dz,e.dx),size:lane.loop?1:Math.min(1,d/12,(lane.length-d)/12)};
  }
  return {build,position};
})();
if(typeof module!=='undefined')module.exports=HarbourRoadTraffic;
