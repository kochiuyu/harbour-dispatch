/* Public Route 3 centrelines Â© OpenStreetMap contributors (ODbL 1.0), from
   highway-data.js. Portal exteriors and drawing conventions: docs/western-harbour-crossing.md. */
const HarbourWesternCrossing=(()=>{
  'use strict';
  const roads=typeof module==='undefined'?HarbourHighwayData:require('./highway-data.js');
  const road=roads.names.findIndex(([name])=>name==='Western Harbour Crossing');
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const middle=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const mix=(a,b,t)=>a+(b-a)*t;

  // The road bake splits each directed bore when its lane tags change.
  // Rejoin only the ends of named, covered Route 3 carriageways.
  function tunnelPaths(){
    const pieces=roads.segments.filter(s=>s.routes.includes(3)&&s.road===road&&s.kind==='tunnel'&&!s.ramp)
      .flatMap(s=>s.paths).map(path=>path.slice());
    const tracks=[];
    while(pieces.length){
      let path=pieces.pop();
      for(;;){
        const i=pieces.findIndex(q=>same(q[0],path.at(-1))||same(q.at(-1),path[0]));
        if(i<0)break;
        const [q]=pieces.splice(i,1);
        path=same(q[0],path.at(-1))?path.concat(q.slice(1)):q.concat(path.slice(1));
      }
      tracks.push(path);
    }
    return tracks.sort((a,b)=>a[0][0]-b[0][0]);
  }
  function measure(path){
    const stations=[0];
    for(let i=1;i<path.length;i++)stations.push(stations[i-1]+distance(path[i-1],path[i]));
    return {path,stations,length:stations.at(-1)};
  }
  function along(line,s){
    const {path,stations}=line;
    if(s<=0)return path[0];
    const i=stations.findIndex(m=>m>=s);
    if(i<0)return path.at(-1);
    const t=(s-stations[i-1])/(stations[i]-stations[i-1]);
    return path[i-1].map((v,k)=>mix(v,path[i][k],t));
  }
  const bores=tunnelPaths();
  // Keep lesson pages usable if a future road bake no longer contains both bores.
  const scenery={},route=[];
  const island='western-crossing-island-portal',kowloon='western-crossing-kowloon-portal';
  if(bores.length===2){
    const tracks=bores.map(path=>measure(path[0][0]<path.at(-1)[0]?path:[...path].reverse()));
    const fractions=new Set([0,1]);
    for(const line of tracks)for(const s of line.stations)fractions.add(s/line.length);
    for(let s=50;s<tracks[0].length;s+=50)fractions.add(s/tracks[0].length);
    for(const f of [...fractions].sort((a,b)=>a-b))route.push(middle(...tracks.map(t=>along(t,f*t.length))));
    for(const [key,end] of [[island,0],[kowloon,-1]]){
      const [a,b]=tracks.map(t=>t.path.at(end)),centre=middle(a,b);
      const interior=middle(...tracks.map(t=>along(t,end===0?22:t.length-22)));
      const distanceIn=distance(centre,interior),inward=centre.map((v,i)=>(interior[i]-v)/distanceIn);
      const approaches=[a,b].map(p=>{
        const connected=roads.segments.filter(s=>s.routes.includes(3)&&s.kind==='surface'&&!s.ramp)
          .flatMap(s=>s.paths).find(q=>same(q[0],p)||same(q.at(-1),p));
        if(!connected)return null;
        return measure(same(p,connected[0])?connected:[...connected].reverse());
      });
      if(approaches.some(p=>!p))continue;
      const extent=key===island?62:70;
      // Bound the visible reconstruction including the outer retaining walls.
      const back=centre.map((v,i)=>v+22*inward[i]);
      const points=[back,centre,...approaches.map(q=>along(q,extent))];
      scenery[key]={centre,inward,approaches,extent,bounds:[
        Math.min(...points.map(p=>p[0]))-22,Math.min(...points.map(p=>p[1]))-22,
        Math.max(...points.map(p=>p[0]))+22,Math.max(...points.map(p=>p[1]))+22],
        areas:[],lines:[],trees:[]};
    }
  }

  function fixtures(key,site,put){
    if(!Object.hasOwn(scenery,key))return;
    const {centre,inward,approaches,extent}=site;
    // Forward points into the bore; positive across is to the driver's right.
    const point=(forward,across,h)=>[centre[0]+forward*inward[0]-across*inward[1],h,
      centre[1]+forward*inward[1]+across*inward[0]];
    const emit=(face,ink)=>put(face,ink,.090,centre);
    const quad=(a,b,c,d,ink)=>emit([a,b,c,d],ink);
    const beam=(f,F,l,r,bottom,top,ink)=>{
      quad(point(f,l,bottom),point(f,r,bottom),point(f,r,top),point(f,l,top),ink);
      quad(point(f,l,top),point(f,r,top),point(F,r,top),point(F,l,top),ink);
      quad(point(f,l,bottom),point(f,l,top),point(F,l,top),point(F,l,bottom),ink);
      quad(point(f,r,bottom),point(F,r,bottom),point(F,r,top),point(f,r,top),ink);
      quad(point(F,l,bottom),point(F,l,top),point(F,r,top),point(F,r,bottom),ink);
    };
    const stone='#bcb9ad',kerb='#d4cec0',concrete='#a6a59b';
    const span=distance(approaches[0].path[0],approaches[1].path[0]);
    const half=span/2+6.6,clear=5.25,top=7.9,cover=key===kowloon?12:8;
    // Planting behind the concrete headwall follows the visible reclaimed verge.
    // Keep the Island's south verge narrow beside Connaught Road West.
    const planting='#879981',shoulder='#7c8c74';
    quad(point(cover,-half,top),point(cover,half,top),
      point(cover+9,half+1,.15),point(cover+9,-half-1,.15),planting);
    // Recess the shaded mouths behind the lip; their apparent depth is illustrative.
    for(const side of [-1,1]){
      const outer=side*(half-.6),inner=side*.53;
      const l=Math.min(outer,inner),r=Math.max(outer,inner);
      quad(point(cover,l,0),point(cover,r,0),point(cover,r,clear),point(cover,l,clear),'#242c2e');
      quad(point(0,l,0),point(0,r,0),point(cover,r,0),point(cover,l,0),'#4e5050');
      quad(point(0,outer,0),point(cover,outer,0),point(cover,outer,clear),point(0,outer,clear),'#626258');
      quad(point(0,l,clear),point(cover,l,clear),point(cover,r,clear),point(0,r,clear),'#595a52');
      for(const boundary of [1,2]){
        const x=mix(l,r,boundary/3);
        quad(point(0,x-.07,.025),point(4,x-.07,.025),point(4,x+.07,.025),point(0,x+.07,.025),'#bdbba7');
      }
    }
    beam(0,cover,-half-.5,-half+.55,0,clear,stone);
    beam(0,cover,half-.55,half+.5,0,clear,stone);
    beam(-.25,cover,-.53,.53,0,clear,kerb);
    beam(0,cover,-half-.5,half+.5,clear,top,concrete);
    // A shallow parapet carries an unlettered panel on the photographed entrances.
    beam(-.12,.06,-half+.55,half-.55,clear+.90,top-.15,'#91948c');
    beam(-.19,.10,-half-.5,half+.5,top-.16,top+.04,kerb);
    // The Island approach has a projecting white lane-signal gantry in front of the headwall.
    const rack=key===island?-4.8:-.29;
    if(key===island){
      beam(rack,rack+.42,-half-.35,half+.35,clear+.07,clear+.64,'#d6dbd5');
      for(const across of [-half+.20,half-.20])beam(rack,0,across-.23,across+.23,clear+.08,clear+.44,stone);
    }
    for(const side of [-1,1])for(const lane of [0,1,2]){
      const x=side*(.6+(lane+.5)*(half-1.24)/3);
      beam(rack-.12,rack-.02,x-.53,x+.53,clear+.12,clear+.56,'#394742');
    }
    // Follow the approach bend with the true carriageway centres. Each short
    // section is seated on the terrain so its paint meets the live road mesh.
    function section(s){
      const c=middle(...approaches.map(a=>along(a,s)));
      const next=middle(...approaches.map(a=>along(a,Math.min(extent+.5,s+.5))));
      const len=distance(c,next);
      const blend=Math.min(1,s/10);
      const tangent=len>.01?[(c[0]-next[0])/len,(c[1]-next[1])/len]:inward;
      const smooth=tangent.map((v,i)=>mix(inward[i],v,blend));
      const norm=Math.hypot(...smooth),dir=smooth.map(v=>v/norm);
      return (across,h)=>[c[0]-dir[1]*across,h,c[1]+dir[0]*across];
    }
    const routeFace=(points,ink,lift=.093)=>put(points,ink,lift);
    for(let d=0;d<extent;d+=2){
      const D=Math.min(d+2,extent),p=section(d),q=section(D);
      const h=s=>mix(top,1.05,s/extent);
      routeFace([p(-half,.03),p(half,.03),q(half,.03),q(-half,.03)],'#737371');
      for(const side of [-1,1]){
        const x=side*half,X=side*(half+.62);
        const verge=key===island&&side===1?1.5:4.4;
        routeFace([p(X,h(d)-.12),q(X,h(D)-.12),q(X+side*verge,.1),p(X+side*verge,.1)],shoulder);
        const inside=d%8===0?'#b0ada1':'#bdb9ad';
        routeFace([p(x,0),p(x,h(d)),q(x,h(D)),q(x,0)],inside);
        routeFace([p(X,0),q(X,0),q(X,h(D)),p(X,h(d))],concrete);
        routeFace([p(x,h(d)),p(X,h(d)),q(X,h(D)),q(x,h(D))],kerb);
        routeFace([p(x-side*.50,.045),q(x-side*.50,.045),q(x-side*.67,.045),p(x-side*.67,.045)],'#e1d8be',.095);
        if(d%8<4)for(const mark of [1,2]){
          const a=side*(.6+mark*(half-1.24)/3);
          routeFace([p(a-.075,.05),p(a+.075,.05),q(a+.075,.05),q(a-.075,.05)],'#f4e9cd',.095);
        }
      }
      routeFace([p(-.45,.18),p(.45,.18),q(.45,.18),q(-.45,.18)],'#c6beb0',.095);
      if(d%8===0){
        const r=section(d+.38);
        routeFace([p(1.1,.07),p(half-.84,.07),r(half-.84,.07),r(1.1,.07)],'#ddba65',.096);
      }
    }
  }

  // Paint the small top-down plans on the roadway layer. This leaves animated
  // traffic above them. Ignore vertical faces and draw lane paint over asphalt.
  function chart(layer){
    if(layer.querySelector('[data-western-crossing-plan]'))return;
    const fills=['#4e5050','#737371','#c6beb0','#e1d8be','#f4e9cd','#ddba65','#bdbba7',
      '#879981','#7c8c74','#a6a59b','#bcb9ad','#d4cec0','#91948c','#d6dbd5','#394742'];
    for(const [key,site] of Object.entries(scenery)){
      const group=(layer.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg','g');
      group.setAttribute('data-western-crossing-plan',key);group.setAttribute('stroke','none');layer.append(group);
      const byInk=new Map(fills.map(fill=>[fill,[]]));
      fixtures(key,site,(face,ink)=>{
        if(!byInk.has(ink))return;
        const ring=face.map(([x,,z])=>[x,z]);
        const area=ring.reduce((sum,[x,z],i)=>{
          const [X,Z]=ring[(i+1)%ring.length];return sum+x*Z-z*X;
        },0);
        if(Math.abs(area)<.02)return;
        if(area<0)ring.reverse();
        byInk.get(ink).push('M'+ring.map(p=>p.map(v=>v.toFixed(2)).join(',')).join('L')+'Z');
      });
      for(const [fill,parts] of byInk){
        if(!parts.length)continue;
        const el=(layer.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg','path');
        el.setAttribute('fill',fill);el.setAttribute('d',parts.join(''));group.append(el);
      }
    }
  }

  // Screen-space annotation only. The 3D water and native road/traffic meshes
  // keep their usual behavior. Share the host's projection and frame signature.
  function overlay(svg){
    const add=(tag,attrs,parent=svg)=>{
      const el=(svg.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      parent.append(el);return el;
    };
    const g=add('g',{display:'none','pointer-events':'none','aria-hidden':'true'});
    const pathAttrs={fill:'none','stroke-linecap':'round','stroke-linejoin':'round','stroke-dasharray':'6 7'};
    const rim=add('path',{...pathAttrs,stroke:'#27414d','stroke-width':4.8},g);
    const ink=add('path',{...pathAttrs,stroke:'#f9d981','stroke-width':2.4},g);
    const portals=Object.values(scenery).map(site=>{
      const mark=add('g',{},g);
      add('rect',{x:-7.5,y:-5.5,width:15,height:11,rx:2.2,fill:'#f7f1dd',stroke:'#233e48','stroke-width':1.6},mark);
      for(const x of [-5.6,1])add('rect',{x,y:-2.4,width:4.6,height:5.8,rx:.6,fill:'#244451'},mark);
      return {site,mark};
    });
    let last=null,visible=false;
    return (active,signature,width,height,project)=>{
      const show=Boolean(active&&width&&height&&route.length);
      if(show!==visible){visible=show;g.setAttribute('display',show?'inline':'none');last=null}
      if(!show||signature===last)return;
      last=signature;svg.setAttribute('viewBox','0 0 '+width+' '+height);
      let path='',prev=null,joined=false;
      for(const pt of route){
        const p=project(pt);
        if(p&&prev&&!(p[0]<-12&&prev[0]<-12||p[0]>width+12&&prev[0]>width+12||
                      p[1]<-12&&prev[1]<-12||p[1]>height+12&&prev[1]>height+12)){
          if(!joined)path+='M'+prev[0].toFixed(1)+','+prev[1].toFixed(1);
          path+='L'+p[0].toFixed(1)+','+p[1].toFixed(1);joined=true;
        }else joined=false;
        prev=p;
      }
      rim.setAttribute('d',path);ink.setAttribute('d',path);
      for(const {site,mark} of portals){
        const centre=project(site.centre),a=project(site.approaches[0].path[0]),b=project(site.approaches[1].path[0]);
        const onScreen=centre&&centre[0]>=0&&centre[0]<=width&&centre[1]>=0&&centre[1]<=height;
        const large=a&&b&&distance(a,b)>10;
        mark.setAttribute('display',onScreen&&!large?'inline':'none');
        if(onScreen)mark.setAttribute('transform','translate('+centre[0]+','+centre[1]+')');
      }
    };
  }
  return {bores,route,scenery,fixtures,chart,overlay};
})();
if(typeof module!=='undefined')module.exports=HarbourWesternCrossing;
