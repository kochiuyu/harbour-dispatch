/* Classroom map comparisons. Distances and profiles use metres in the map's local grid. */
const HarbourStudies=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourStudyData:require('./study-data.js');
  const marine=typeof module==='undefined'?HarbourMarine:require('./marine.js');
  const colours={show:'#a54789',ferry:'#19796c',flight:'#b64c37',ground:'#346e60',roof:'#756b80',trail:'#93601d'};
  const {centre,central,avenue}=data.show;
  const corners=[[-4135,15891],[-3855,15891],[-3855,16061],[-4135,16061],[-4135,15891]];
  const modes=[
    {key:'show',name:'Victoria Harbour light show',options:['Harbour overview','Central promenade viewpoint','Avenue of Stars viewpoint']},
    {key:'flight',name:'Harbour aircraft approaches',options:['Tsim Sha Tsui pier','Tsim Sha Tsui rooftop']},
    {key:'parcel',name:'Waterfront site comparison',options:data.parcels.map(p=>p.name)},
    {key:'route',name:'Water and land route comparison',options:['Waterfront route','Inland route']},
    {key:'trail',name:'Lion Rock trail search',options:['Trail section A','Trail section B']}
  ];
  let active=null,variant=0,enabled=false,height=90,seconds=0,jump,refresh,layer;
  let trails=data.trails;
  function setTrailSurface(sample){
    function profile(p){
      return {...p,rows:p.rows.map(([x,z,d,h,...rest])=>[x,z,d,sample(x,z),...rest])};
    }
    trails=sample?data.trails.map(t=>{
      const ray=profile(t.ray),sight=sightProfile({ray});
      return {...t,path:profile(t.path),ray,blocked:Math.round(Math.max(...ray.rows.map((r,i)=>r[3]-sight[i])))};
    }):data.trails;
    if(active==='trail'&&layer)render();
  }
  let performanceFrame=null;
  const festivalLights=new Map([['christmasday',1],['newyear',2],['lunar_new_year_1st',3]]);
  const lampColours={pad:'#ffe2a6',wave:'#58e4fa',flower:'#f8a6d0',star:'#ffe697'};
  // Camera stations in local survey metres. K11 Atelier / Rosewood Hong Kong
  // is LandsD building 3615217330T20180806 (264.6 mPD). The CBD mesh encodes
  // its roof 241.3 m above the rendered terrain. The seat is on the SW roof edge.
  const showStations={
    yacht:{east:-4375,south:16400,eye:5.2,aim:54,lens:1.13},
    drone:{east:-4425,south:15875,eye:210,aim:78,lens:1.30},
    rooftop:{east:-2981,south:15557,eye:243.7,aim:80,lens:2.15}
  };
  function showCameraPreset(i,viewpoint=null){
    if(viewpoint!==null){
      if(!Object.hasOwn(showStations,viewpoint))return null;
      const seat=showStations[viewpoint],dx=centre[0]-seat.east,dz=seat.south-centre[1];
      return {x:50+centre[0]/87,y:50+centre[1]/58,angle:Math.atan2(dx,dz)*180/Math.PI,
        tilt:65,zoom:153/(.022*Math.hypot(dx,dz)),showViewpoint:viewpoint};
    }
    const [east,south]=i===1?central:avenue;
    const dx=centre[0]-east,dz=south-centre[1];
    return {x:50+centre[0]/87,y:50+centre[1]/58,angle:Math.atan2(dx,dz)*180/Math.PI,
      tilt:80,zoom:153/(.022*Math.hypot(dx,dz))};
  }
  // The navigation pivot stays on the show. Zoom scales horizontal range and
  // tilt rotates around the selected sightline, including a view up from deck.
  function showCameraFrame(map,width,height,ground){
    const seat=showStations[map.showViewpoint],unit=.022;
    const cx=centre[0]*unit,cz=centre[1]*unit;
    const target=[(map.x-50)*87*unit,0,(map.y-50)*58*unit];
    const eyeHeight=seat.eye*unit+(map.showViewpoint==='rooftop'?ground(seat.east*unit,seat.south*unit):0);
    const aimHeight=ground(cx,cz)+seat.aim*unit;
    const range=unit*Math.hypot(centre[0]-seat.east,centre[1]-seat.south);
    const pitch=Math.min(Math.PI*.49,Math.atan2(eyeHeight-aimHeight,range)+(65-map.tilt)*Math.PI/180);
    const c=Math.cos(map.angle*Math.PI/180),s=Math.sin(map.angle*Math.PI/180);
    const distance=153/map.zoom/Math.cos(Math.atan2(eyeHeight-aimHeight,range));
    const cp=Math.cos(pitch),sp=Math.sin(pitch),reach=cp*distance;
    // Open water is drawn at zero while the ground sampler has a .12 datum.
    const eyeFloor=Math.max(0,ground(target[0]-s*reach,target[2]+c*reach)-.12)+.045;
    target[1]=Math.max(ground(target[0],target[2])+seat.aim*unit,eyeFloor-distance*sp);
    const deck=map.showViewpoint==='yacht';
    return {target,distance,c,s,cp,sp,f:Math.min(width*seat.lens,height*(deck?1.90:2.45)),
      centreY:deck?.41:.50};
  }
  // Fixed world axes orient the formation towards the two spectator shores.
  const shoreDistance=Math.hypot(avenue[0]-central[0],avenue[1]-central[1]);
  const normal=[(avenue[0]-central[0])/shoreDistance,(avenue[1]-central[1])/shoreDistance];
  function lampListOk(lights, limit){
    return Array.isArray(lights)&&lights.length<=limit&&
      lights.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.2));
  }
  const rgbLamp = colour => typeof colour === 'string' && /^#[0-9a-f]{6}$/i.test(colour);
  const validLift = lift => Number.isFinite(lift) && lift >= 0 && lift <= 1;
  function setPerformanceFrame(frame){
    if(!frame||!Object.hasOwn(lampColours,frame.tone)||!Number.isFinite(frame.fog)||frame.fog<0||frame.fog>1)return false;
    // The Repulse Bay page can send an individual height and colour for each lamp.
    if(frame.place==='peak'){
      if(!lampListOk(frame.lights,1200)||!Array.isArray(frame.origin)||frame.origin.length!==2||
        !frame.origin.every(Number.isFinite)||!Number.isFinite(frame.bearing))return false;
      if(frame.colours!=null&&(!Array.isArray(frame.colours)||frame.colours.length!==frame.lights.length||
        !frame.colours.every(colour=>rgbLamp(colour)||Object.hasOwn(lampColours,colour))))return false;
      if(frame.lift!=null&&!validLift(frame.lift))return false;
      if(frame.lifts!=null&&(!Array.isArray(frame.lifts)||frame.lifts.length!==frame.lights.length||
        !frame.lifts.every(validLift)))return false;
      if(frame.depths!=null&&(!Array.isArray(frame.depths)||frame.depths.length!==frame.lights.length||
        !frame.depths.every(d=>Number.isFinite(d)&&Math.abs(d)<=30)))return false;
      performanceFrame=frame;return true;
    }
    if(![1,2].includes(frame.shore)||!lampListOk(frame.lights,80)||![0,80].includes(frame.lights.length))return false;
    if (frame.colours !== undefined && (!Array.isArray(frame.colours) || frame.colours.length !== frame.lights.length ||
        !frame.colours.every(rgbLamp))) return false;
    performanceFrame=frame;return true;
  }
  let padCache=null;
  function padCells(count){
    if(padCache&&padCache.count===count)return padCache.cells;
    const radius=26;
    let gap=3.4,cells=[];
    while(gap>.7){
      cells=[];
      const dy=gap*.8660254037844386,n=Math.ceil(radius/gap);
      for(let row=-n;row<=n;row++)for(let col=-n;col<=n;col++){
        const u=col*gap+(row&1?gap*.5:0),v=row*dy;
        if(u*u+v*v<=radius*radius)cells.push([u,v]);
      }
      cells.sort((a,b)=>a[0]*a[0]+a[1]*a[1]-b[0]*b[0]-b[1]*b[1]||a[1]-b[1]||a[0]-b[0]);
      if(cells.length>=count)break;
      gap*=.88;
    }
    // Keep opposing sides of the launch and landing ripple on opposing sides of the disk.
    cells = cells.slice(0,count).sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
    padCache={count,cells};
    return cells;
  }
  function lampPosition([across,vertical],index){
    const depth=performanceFrame?.place==='peak' && performanceFrame.depths
      ? performanceFrame.depths[index] : performanceFrame?.flat?0:(Math.floor(index/20)-1.5)*3;
    if(performanceFrame?.place==='peak'){
      const [east,south]=performanceFrame.origin;
      const bearing=performanceFrame.bearing*Math.PI/180;
      const face=[Math.sin(bearing),-Math.cos(bearing)];
      // Lean the top of the picture towards the beach so it reads well looking up.
      const fromCenter=-.45-vertical;
      const lean=fromCenter*80;
      const sky=[east-across*235*face[1]+depth*face[0]-Math.sin(bearing)*lean,
        south+across*235*face[0]+depth*face[1]+Math.cos(bearing)*lean,
        280+fromCenter*120];
      const lift=performanceFrame.lifts?.[index] ?? performanceFrame.lift;
      if(!(lift>=0)||lift>=1)return sky;
      const cells=padCells(performanceFrame.lights.length);
      const [u,v]=cells[Math.min(index,cells.length-1)];
      const ground=[east-u*face[1]+v*face[0],south+u*face[0]+v*face[1],2];
      if(lift<=0)return ground;
      if(performanceFrame.lifts){
        const open=lift*lift, up=lift*(2-lift);
        return [ground[0]+(sky[0]-ground[0])*open,ground[1]+(sky[1]-ground[1])*open,
          ground[2]+(sky[2]-ground[2])*up];
      }
      const spread=Math.max(0,Math.min(1,(lift-.42)/.58));
      const rise=Math.max(0,Math.min(1,lift/.62));
      const open=spread*spread*(3-2*spread),up=rise*rise*(3-2*rise);
      return [ground[0]+(sky[0]-ground[0])*open,ground[1]+(sky[1]-ground[1])*open,
        ground[2]+(sky[2]-ground[2])*up];
    }
    return [centre[0]-across*235*normal[1]+depth*normal[0],
      centre[1]+across*235*normal[0]+depth*normal[1],2+Math.max(0,-vertical)*235];
  }
  function drawLamp(face,x,y,z,r,upper,lower){
    const ring=[[x-r,y,z],[x,y,z-r],[x+r,y,z],[x,y,z+r]];
    for(let side=0;side<4;side++){
      const a=ring[side],b=ring[(side+1)%4];
      face([a,b,[x,y+r,z]],upper,1,-.25);face([a,b,[x,y-r,z]],lower,1,-.25);
    }
  }
  const isNightShow=()=>(enabled&&active==='show')||performanceFrame?.place==='peak';
  // The show clock uses the existing exercise seconds, starting at a fictional 20:00 HKT.
  const showTime=t=>'20:'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  const $=id=>document.getElementById(id);
  const svgNS='http://www.w3.org/2000/svg';
  const id=(mode,i)=>'study-'+mode+'-'+i;
  const flightRoute=i=>data.routes[i?'roof':'pier'];
  const landRoute=i=>data.routes[i?'land':'water'];
  const km=n=>(n/1000).toFixed(2)+' km';
  const midpoint=p=>p.rows[Math.floor(p.rows.length/2)].slice(0,2);
  function chartPlace(mode,i){
    let point,zoom,bearing,tilt=48;
    if(mode==='show'){
      point=[centre,central,avenue][i];zoom=i?4:2.6;
      bearing=i?(360+Math.atan2(centre[0]-point[0],point[1]-centre[1])*180/Math.PI)%360:15;
      if(i)tilt=80;
    }else if(mode==='parcel'){
      point=data.parcels[i].centre;zoom=5;bearing=20;
    }else if(mode==='trail'){
      point=midpoint(data.trails[i].path);zoom=2.8;bearing=130;tilt=62;
    }else{
      point=midpoint(mode==='flight'?flightRoute(i):landRoute(i));zoom=2.4;bearing=15;
    }
    return {x:50+point[0]/87,y:50+point[1]/58,zoom,detailZoom:zoom,bearing,tilt,
      study:mode,variant:i,whatIf:true,name:modes.find(m=>m.key===mode).options[i],detail:''};
  }
  function aircraftProfile(route,i){
    const rows=route.rows,first=rows[0],last=rows.at(-1);
    const from=first[3]+3,to=last[3]+(i?route.arrivalHeight:3);
    return rows.map(r=>{
      const t=r[2]/route.length;
      if(t<.25)return from+(100-from)*t/.25;
      if(t>.75)return 100+(to-100)*(t-.75)/.25;
      return 100;
    });
  }
  function createAirTaxiMap(scene,redraw,reducedMotion){
    const route=flightRoute(0),rows=route.rows,heights=aircraftProfile(route,0);
    const overlay=svg('svg',{id:'air-taxi-overlay','aria-hidden':'true',focusable:'false'},scene);
    const colours=['#00677a','#a63e16'];
    const markers=new Map();
    let poses=[],minute=0,frame=0;

    function pose(aircraft){
      const distance=aircraft.position*route.length;
      const i=Math.max(1,rows.findIndex(r=>r[2]>=distance));
      const a=rows[i-1],b=rows[i],t=(distance-a[2])/(b[2]-a[2]);
      const blend=(u,v)=>u+(v-u)*t;
      const heading=Math.atan2(b[1]-a[1],b[0]-a[0])+(aircraft.to==='central'?Math.PI:0);
      // Use the same height above local ground as the visible study ribbon.
      return {...aircraft,east:blend(a[0],b[0]),south:blend(a[1],b[1]),
        lift:blend(heights[i-1]-a[3],heights[i]-b[3]),heading,colour:colours[aircraft.id-1]};
    }
    function marker(id){
      if(markers.has(id))return markers.get(id);
      const g=svg('g',{'data-aircraft':id},overlay);
      const leader=svg('line',{stroke:'#16343b','stroke-width':2},g);
      const body=svg('g',{},g);
      const symbol=svg('path',{d:'M16 0 Q12 -4 5 -3 L-3 -13 -7 -13 -4 -3 -10 -2 -15 -6 -16 -5 -14 0 -16 5 -15 6 -10 2 -4 3 -7 13 -3 13 5 3 Q12 4 16 0Z',
        fill:colours[id-1],stroke:'white','stroke-width':2,'stroke-linejoin':'round'},body);
      const badge=svg('g',{},body);
      svg('circle',{r:8,fill:colours[id-1],stroke:'white','stroke-width':1.6},badge);
      svg('text',{y:4,'text-anchor':'middle',fill:'white','font-size':11,'font-family':'system-ui','font-weight':750},badge).textContent=id;
      const result={g,body,symbol,badge,leader};
      markers.set(id,result);
      return result;
    }
    function layout(project,drawModel){
      const points=poses.map(p=>project(p.east,p.south,p.lift));
      const [a,b]=points;
      const crowded=a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<46;
      const firstIsLeft=crowded&&(a[0]===b[0] ? poses[0].id<poses[1].id : a[0]<b[0]);
      const spread=crowded?(46-Math.abs(a[0]-b[0]))/2:0;
      overlay.dataset.view=drawModel?'3d':'2d';
      poses.forEach((p,i)=>{
        const {g,body,symbol,badge,leader}=marker(p.id);
        const anchor=points[i];
        const nose=project(p.east,p.south,p.lift,10*Math.cos(p.heading),10*Math.sin(p.heading));
        g.style.display=anchor&&nose?'':'none';
        if(!anchor||!nose)return;
        const [x,y]=anchor,dx=(i===0)===firstIsLeft?-spread:spread,dy=drawModel?-24:0;
        if(drawModel)drawModel(p,dx);
        g.setAttribute('transform','translate('+x+' '+y+')');
        g.dataset.position=String(p.position);g.dataset.status=p.status;g.dataset.load=String(p.load);
        leader.setAttribute('x2',dx);leader.setAttribute('y2',dy);
        body.setAttribute('transform','translate('+dx+' '+dy+')');
        const degrees=Math.atan2(nose[1]-y,nose[0]-x)*180/Math.PI;
        symbol.setAttribute('transform','rotate('+degrees+') scale('+(drawModel ? .67 : 1)+')');
        badge.setAttribute('transform','translate('+(drawModel?10:14)+' -9)');
      });
    }
    function chart(view){
      layout((east,south,lift,offsetX=0,offsetZ=0)=>view.project(east+offsetX,south+offsetZ));
    }
    function terrain(project,drawAircraft){
      layout(project,drawAircraft);
    }
    function valid(state){
      return state?.type==='harbour-air-taxi-state'&&Number.isInteger(state.minute)&&state.minute>=1&&state.minute<=30&&
        typeof state.animate==='boolean'&&Array.isArray(state.fleet)&&state.fleet.length>=1&&state.fleet.length<=2&&
        Array.from(state.fleet).every(a=>a&&[1,2].includes(a.id)&&Number.isFinite(a.position)&&a.position>=0&&a.position<=1&&
          ['central','tst'].includes(a.to)&&['ready','turning','flying'].includes(a.status)&&Number.isInteger(a.load)&&a.load>=0&&a.load<=2)&&
        new Set(state.fleet.map(a=>a.id)).size===state.fleet.length;
    }
    function accept(state){
      if(frame)cancelAnimationFrame(frame);
      frame=0;
      const previous=new Map(poses.map(p=>[p.id,p.position]));
      const advance=minute>0&&state.animate&&state.minute>minute&&!reducedMotion.matches;
      minute=state.minute;overlay.dataset.minute=String(minute);
      const fleet=state.fleet;
      for(const [id,m] of markers)if(!fleet.some(a=>a.id===id)){m.g.remove();markers.delete(id)}
      const moving=advance&&fleet.some(a=>previous.has(a.id)&&previous.get(a.id)!==a.position);
      const start=performance.now();
      function draw(now){
        const t=moving?Math.max(0,Math.min(1,(now-start)/700)):1;
        poses=fleet.map(a=>{
          const from=previous.get(a.id)??a.position;
          return pose(t===1?a:{...a,position:from+(a.position-from)*t});
        });
        redraw();
        frame=t<1?requestAnimationFrame(draw):0;
      }
      draw(start);
    }
    function connect(){
      const local=location.protocol==='file:';
      if(window.parent===window||(!local&&!['https:','http:'].includes(location.protocol)))return;
      window.addEventListener('message',event=>{
        if(event.source!==window.parent)return;
        // Local files can serialize their origin as "null" or "file://".
        const trusted=local?(event.origin==='null'||event.origin==='file://'):event.origin===location.origin;
        if(trusted&&valid(event.data))accept(event.data);
      });
      window.parent.postMessage({type:'harbour-air-taxi-ready'},local?'*':location.origin);
    }
    return {chart,terrain,connect};
  }
  // The badge represents progress, not a proposed flight track or a landing location.
  function rescuePoint(index,phase,progress,air){
    const trail=trails[index];
    const section=phase==='recovering'&&!air?trail.path:trail.ray;
    const fraction=phase==='recovering'?1-progress:phase==='complete'?0:progress;
    const distance=fraction*section.length,rows=section.rows;
    const i=rows.findIndex(row=>row[2]>=distance);
    if(i<=0)return rows[i===0?0:rows.length-1].slice(0,2);
    const a=rows[i-1],b=rows[i],t=(distance-a[2])/(b[2]-a[2]||1);
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  // The annual desk supplies only a bounded trail segment and an existing vertex of it.
  function annualFrame(frame){
    if(frame?.type!=='rescue-year'||!Array.isArray(frame.line)||frame.line.length<2||frame.line.length>320||
       !Number.isInteger(frame.vertex)||frame.vertex<0||frame.vertex>=frame.line.length||
       typeof frame.label!=='string'||!/^(?:[123]?[A-E]|\+)$/.test(frame.label)||
       !['planning','searchWait','searching','queued','recovering','complete'].includes(frame.phase)||
       !Number.isFinite(frame.progress)||frame.progress<0||frame.progress>1)return null;
    if(!Array.from(frame.line).every(p=>Array.isArray(p)&&p.length===2&&
      Number.isFinite(p[0])&&Math.abs(p[0])<=39000&&Number.isFinite(p[1])&&Math.abs(p[1])<=34000))return null;
    const [east,south]=frame.line[frame.vertex];
    const span=Math.max(...frame.line.map(([x,y])=>Math.max(Math.abs(x-east),Math.abs(y-south)*1.5)));
    if(!span||span>5000)return null;
    const zoom=Math.min(8,2600/span);
    return {x:50+east/87,y:50+south/58,zoom,detailZoom:Math.min(6,zoom),bearing:18,tilt:43};
  }
  // Draw one selected call only. Trail endpoints stand for the extent of this
  // illustrative journey. They are not rescue facilities or proposed air routes.
  function rescueLeg(frame,kind){
    const annual=frame.type==='rescue-year';
    let line;
    if(annual){
      const a=frame.line.slice(0,frame.vertex+1),b=frame.line.slice(frame.vertex).reverse();
      const reach=p=>Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1]);
      line=reach(a)>=reach(b)?a:b;
      if(kind==='heli'||kind==='evtol')line=[line[0],line.at(-1)];
    }else{
      const trail=trails[frame.trail];
      const section=kind==='ground'?trail.path:trail.ray;
      return {line:section.rows.map(r=>r.slice(0,2)),at:section.rows.map(r=>r[2]),length:section.length};
    }
    const at=[0];
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i],p=line[i-1];
      at.push(at[i-1]+Math.hypot(x-p[0],y-p[1]));
    }
    return {line,at,length:at.at(-1)};
  }
  function rescueSample(leg,fraction){
    const {line,at,length}=leg, d=Math.max(0,Math.min(1,fraction))*length;
    let i=1;
    while(i<line.length-1&&at[i]<d)i++;
    const a=line[i-1],b=line[i],t=(d-at[i-1])/(at[i]-at[i-1]||1);
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  function rescueUnit(s){
    if(s.phase==='searching')return 'scout';
    if(s.phase!=='recovering')return '';
    if(s.kind==='evtol')return 'evtol';
    if(s.kind==='heli'||s.kind==='helicopter'||s.air===true)return 'heli';
    return 'ground';
  }
  // The tiny rescue models are projected into a transparent overlay. Keep
  // their scale readable at classroom zoom without redrawing the terrain.
  function rescueArtist(canvas){
    const ctx=canvas.getContext('2d');
    const ink='#0c2731',cream='#fffdf0',red='#ff5729',gold='#ffdc55',ice='#79f4ff';
    const tau=2*Math.PI;
    const dot=([x,y],r,col,border=0,outline=ink)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=col;ctx.fill();
      if(border){ctx.lineWidth=border;ctx.strokeStyle=outline;ctx.stroke()}
    };
    function path(points,col,width=0){
      ctx.beginPath();
      let started=false;
      for(const p of points){
        if(!p){started=false;continue}
        if(started)ctx.lineTo(...p);
        else ctx.moveTo(...p);
        started=true;
      }
      if(!width){ctx.closePath();ctx.fillStyle=col;ctx.fill()}
      else{ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}
    }
    function shaft(points,col,w){
      path(points,ink,w+2.3);path(points,col,w);
    }
    function disc(p,r,ratio,col){
      ctx.beginPath();ctx.ellipse(p[0],p[1],r,r*ratio,0,0,tau);
      ctx.fillStyle=col;ctx.fill();
    }
    function rotor(p,r,ratio,angle,large=false){
      disc(p,r,ratio,'#0a26393b');
      ctx.lineWidth=1;ctx.strokeStyle='#f8fffc99';ctx.stroke();
      const axis=(a,t)=>[p[0]+r*t*Math.cos(a),p[1]+ratio*r*t*Math.sin(a)];
      for(let i=0;i<(large?4:2);i++){
        const a=angle+i*(large?tau/4:Math.PI);
        path([axis(a,.06),axis(a,.95)],ink,large?2.3:1.5);
        path([axis(a,.77),axis(a,.96)],cream,large?1.8:1.2);
      }
      dot(p,large?2.6:1.6,gold,1);
    }
    // Paired litter bearers. Each foot alternates between a planted stance
    // and a lifted swing. Their hands stay attached to the carrying rails.
    function walkers(P,t){
      const sway=.7*Math.sin(2*t);
      const crew=[-1,1].sort((a,b)=>P(a*14,0)[1]-P(b*14,0)[1]);
      for(const side of crew)for(const foot of [-1,1]){
        const a=t+(foot===side?0:Math.PI);
        const x=side*14;
        const boot=P(x+4.1*Math.sin(a),foot*2.5,1+Math.max(0,2.3*Math.cos(a)));
        path([P(x,foot*1.6,8+sway),P(x+2+1.8*Math.sin(a),foot*2.5,5),boot],ink,3.4);
        dot(boot,1.5,'#444943');
      }
      for(const side of [-1,1])shaft([P(-14,side*3.6,8+sway),P(14,side*3.6,8+sway)],gold,1.5);
      shaft([P(-7,0,9+sway),P(7,0,9+sway)],red,8);
      shaft([P(-6,0,10+sway),P(2,0,10+sway)],cream,5);
      dot(P(6,0,11+sway),2.5,'#edbd8d',1);
      for(const side of crew){
        const x=side*14;
        const shoulder=P(x+.7,0,13+sway);
        for(const v of [-1,1])shaft([shoulder,P(x,v*4,11+sway),P(x-side*1.4,v*3.6,8+sway)],red,2.8);
        shaft([P(x,0,9+sway),shoulder],red,6.4);
        path([P(x+.4,-3,12+sway),P(x+.4,3,12+sway)],cream,1.6);
        dot(P(x+1.5,0,15+sway),3.2,'#e5a172',1.1);
        dot(P(x+.9,0,17+sway),4.1,gold,1.4);
        dot(P(x+.6,-1,18+sway),1.45,cream);
      }
    }
    function aircraft(P,kind,ratio,t){
      const arms=[];
      if(kind==='scout'){
        for(const i of [-1,1])for(const j of [-1,1]){
          shaft([P(0,0),P(11*i,11*j,1)],cream,2.7);
          arms.push([P(11*i,11*j,2),7.4,i*j]);
        }
        shaft([P(-3,0),P(4,0)],red,10);
        shaft([P(-2,0,2),P(2,0,2)],cream,6);
        dot(P(6,0,-1),3.3,ink,1,cream);
        dot(P(6,0,-1),1.7,ice);
      }else{
        const heli=kind==='heli',body=heli?red:'#12b4b5';
        if(heli){
          for(const v of [-5,5])shaft([P(-8,v,-6),P(9,v,-6),P(11,v,-4)],cream,1.4);
          shaft([P(-5,0),P(-24,0,3)],body,3.4);
          shaft([P(-24,0,2),P(-26,0,9)],red,3.5);
          shaft([P(-20,-5,3),P(-20,5,3)],cream,1.8);
          rotor(P(-25,1,6),4.3,.95,t*1.7);
        }else{
          shaft([P(-3,-17,1),P(0,0,2),P(-3,17,1)],cream,5);
          shaft([P(-16,-9,3),P(-14,0,1),P(-16,9,3)],body,3);
          for(const j of [-1,1]){
            shaft([P(-11,j*14,2),P(10,j*14,2)],body,2.7);
            for(const i of [-1,1])arms.push([P(i*10,j*14,4),8.7,i*j]);
          }
        }
        shaft([P(heli?-5:-11,0),P(8,0)],body,13);
        shaft([P(-4,0,2),P(7,0,2)],cream,10.5);
        shaft([P(6,0,2),P(10,0,1)],'#19495d',9);
        path([P(9,-3,3),P(11,0,3),P(9,2,3)],ice,1.5);
        for(const v of [-1,1])path([P(-6,v*5.5,1),P(1,v*5.5,1)],red,2);
        if(heli)rotor(P(0,0,8),21,ratio,t,true);
      }
      for(const [p,r,dir] of arms)rotor(p,r,ratio,t*dir);
    }
    function draw(o){
      const {w,h,phase,kind,position,from,to,track,terrain,progress,elapsed}=o;
      const dpr=Math.min(2,window.devicePixelRatio||1);
      const width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      if(!position||!kind||!w||!h)return;
      ctx.lineCap='round';ctx.lineJoin='round';
      const ground=kind==='ground',search=phase==='searching';
      const tint=search?ice:'#96ffbe';
      const scale=w<400?.91:1.18;
      const [x,y]=position;
      const angle=from&&to?Math.atan2(to[1]-from[1],to[0]-from[0]):0;
      const c=Math.cos(angle),s=Math.sin(angle);
      // Local ground plane is foreshortened in terrain mode. A small lift
      // separates the aircraft from its ground footprint in the oblique view.
      const ratio=terrain?.64:1;
      const a=Math.atan2(s/ratio,c),u=Math.cos(a),v=Math.sin(a);
      const lift=ground?0:terrain?Math.min(Math.max(y-32,0),scale*(search?30:37)*(search?1:Math.min(1,progress*7))):0;
      const P=(i,j,z=0)=>[x+scale*(u*i-v*j),y-lift+scale*((v*i+u*j)*ratio-z*(terrain?.85:ground?.34:.22))];
      if(track.length>1){
        ctx.setLineDash([]);
        path(track,'#0b2834ed',6.4);path(track,tint,3.5);
        ctx.setLineDash([1,8]);path(track,'#143a43',1.6);ctx.setLineDash([]);
      }
      if(search){
        const sweep=angle+.94*Math.sin(elapsed*.0034);
        const ray=(a,r)=>[x+r*Math.cos(a),y+r*Math.sin(a)*ratio];
        const fan=Array.from({length:19},(_,i)=>ray(sweep-.52+i*.058,46*scale));
        path([[x,y],...fan],'#86ffff52');
        path(fan,'#bbffff',1.8);
        path([fan[0],[x,y],fan.at(-1)],'#b7fffaab',1.2);
        path([[x,y],ray(sweep,46*scale)],'#eaffff',1.5);
      }
      disc([x,y+1],ground?16:13,ground?.37:.45,'#00191865');
      if(lift>3){
        path([[x,y],P(0,0)],'#ffffffcf',1.6);
        dot([x,y],4,tint,1.8);
      }
      ctx.save();
      ctx.shadowColor='#07262b55';ctx.shadowBlur=1;ctx.shadowOffsetY=.95;
      if(ground)walkers(P,elapsed*.008);
      else aircraft(P,kind,ratio,elapsed*.011);
      ctx.restore();
    }
    return draw;
  }
  function createRescueMap(scene,redraw,annualFocus){
    const root=document.documentElement;
    root.classList.add('rescue-map');
    const overlay=svg('svg',{id:'rescue-overlay','aria-hidden':'true',focusable:'false'},scene);
    const route=annualFocus?['#153e38','#ffd274'].map((stroke,i)=>svg('polyline',{
      stroke,'stroke-width':i?3:6,'stroke-linejoin':'round','stroke-linecap':'round',fill:'none'
    },overlay)):null;
    const foot=route?null:svg('g',{'data-contact':'',display:'none'},overlay);
    if(foot)svg('circle',{r:3,fill:'#e5fcfa',stroke:'#0d333b','stroke-width':1.5},foot);
    const pin=svg('g',{'data-incident':'',display:'none'},overlay);
    const stem=svg('path',{stroke:'white','stroke-width':2,fill:'none'},pin);
    const fill=svg('circle',{r:17.5,stroke:'white','stroke-width':2},pin);
    const ring=svg('circle',{r:14,pathLength:100,fill:'none','stroke-width':2.8,'stroke-linecap':'round'},pin);
    const label=svg('text',{'text-anchor':'middle',fill:'white','font-size':13,'font-weight':800},pin);
    const target=svg('circle',{r:4.5,stroke:'white','stroke-width':1.6},pin);
    const pulse=svg('circle',{fill:'none',stroke:'#ffecaa','stroke-width':2},pin);
    const tick=svg('path',{d:'M-3 0l2.4 2.5L4 -3',stroke:'white','stroke-width':2,fill:'none'},pin);
    const canvas=document.createElement?.('canvas');
    let draw,tag;
    if(canvas){
      canvas.id='rescue-units';canvas.setAttribute('aria-hidden','true');
      scene.appendChild(canvas);
      draw=rescueArtist(canvas);
      tag=document.createElement('span');
      tag.id='rescue-caption';tag.hidden=true;tag.setAttribute('aria-hidden','true');
      scene.appendChild(tag);
    }
    const names={
      ground:['Ground team','地面隊','地面队'],heli:['Helicopter','直升機','直升机'],
      scout:['Scout drone','搜索無人機','搜索无人机'],evtol:['eVTOL','電動垂直起降機','电动垂直起降机'],
      queued:['Hiker located','已找到求助者','已找到求助者'],complete:['Rescue complete','搜救完成','搜救完成'],
      searchWait:['Awaiting search','等待搜索','等待搜索']
    };
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let state,leg,kind,projection,projected,view,w,h,request=0,start=0,elapsed=0,baseTime=0;
    const show=(el,on)=>{if(on)el.removeAttribute('display');else el.setAttribute('display','none')};
    const translating=([x,y])=>'translate('+x+' '+y+')';
    // Choose one side for the entire leg. A steady leader stays clear of
    // both the trail and the rotor envelope while the unit travels past it.
    function badgeOffset(point){
      const [x,y]=point;
      const lift=kind&&view==='3d'&&kind!=='ground'?36:0;
      const candidates=kind?[[48,-36],[-48,-36],[54,12],[-54,12],[0,-54-lift],[42,40],[-42,40],[0,53]]:[[0,-35],[0,35]];
      let best=-Infinity,choice=candidates[0];
      for(const pair of candidates){
        const [dx,dy]=pair,px=x+dx,py=y+dy;
        let score=66;
        for(const p of projected)if(p){
          score=Math.min(score,Math.hypot(px-p[0],py-p[1]),Math.hypot(px-p[0],py-p[1]+lift));
        }
        if(px<23||px>w-23||py<22||py>h-22)score-=150;
        if((px<150||px>w-68)&&py<62)score-=90;
        if(dy>0)score-=4;
        if(score>best){best=score;choice=pair}
      }
      return choice;
    }
    let offset;
    function layout(project,mode){
      view=mode;projection=project;overlay.dataset.view=mode;
      w=scene.clientWidth;h=scene.clientHeight;
      if(!state?.phase)return;
      if(route){
        const points=state.line.map(([x,y])=>project(x,y,2)).filter(Boolean).map(p=>p.join(',')).join(' ');
        for(const path of route)path.setAttribute('points',points);
      }
      projected=leg.line.map(([x,y])=>project(x,y,2));
      offset=projected.at(-1)&&badgeOffset(projected.at(-1));
      paint();
    }
    function locate(point,phase,p){
      show(pin,!!point);
      if(!point)return;
      const done=phase==='complete',wait=phase==='queued'||phase==='searchWait'||phase==='unsearched';
      const colour=done?'#087650':wait?'#9a3b1b':phase==='searching'?'#13517a':'#064c46';
      const accent=wait?'#ffcb69':phase==='searching'?'#82f7ff':'#98ffc4';
      const [dx,dy]=offset;
      pin.setAttribute('transform',translating(point));
      stem.setAttribute('d','M0 0L'+dx+' '+dy);
      for(const c of [fill,ring]){c.setAttribute('cx',dx);c.setAttribute('cy',dy)}
      fill.setAttribute('fill',colour);
      target.setAttribute('fill',colour);target.setAttribute('r',done?8:4.5);
      tick.setAttribute('display',done?'inline':'none');
      label.setAttribute('x',dx);label.setAttribute('y',dy+4.5);
      label.textContent=route?state.label:state.trail?'B':'A';
      ring.setAttribute('transform','rotate(-90 '+dx+' '+dy+')');
      ring.setAttribute('stroke',accent);
      ring.setAttribute('stroke-dasharray',p*100+' 100');
      const wave=(elapsed%1500)/1500;
      show(pulse,wait);
      if(wait){
        pulse.setAttribute('r',10+wave*11);
        pulse.setAttribute('opacity',.95*(1-wave));
      }
    }
    function paint(){
      if(!state?.phase||!projection||!projected)return;
      const {phase}=state;
      const dt=elapsed-baseTime;
      const duration=Number.isFinite(state.stepMs)&&state.stepMs>=40&&state.stepMs<=5000?state.stepMs:0;
      const delta=Number.isFinite(state.stepProgress)&&state.stepProgress>0&&state.stepProgress<=1?state.stepProgress:0;
      const p=kind&&duration?Math.min(1,state.progress+Math.min(1,dt/duration)*delta):state.progress;
      const back=phase==='recovering',f=back?1-p:phase==='searching'?p:phase==='complete'?0:1;
      const sample=q=>projection(...rescueSample(leg,q),2);
      const position=sample(f);
      const incident=projected.at(-1);
      locate(incident,phase,p);
      if(foot){
        show(foot,!!position&&!!kind);
        if(position)foot.setAttribute('transform',translating(position));
      }
      overlay.dataset.progress=p.toFixed(5);
      if(!draw)return;
      const side=back?-1:1,look=.045*side;
      const track=[];
      if(kind){
        for(let j=0;j<leg.line.length;j++){
          const i=back?leg.line.length-1-j:j;
          if(side*(leg.at[i]-leg.length*f)>0)break;
          track.push(projected[i]);
        }
        track.push(position);
      }
      draw({w,h,kind,phase,position,from:sample(f-look),to:sample(f+look),track,
        terrain:view==='3d',progress:p,elapsed});
    }
    function cancel(){
      if(request)window.cancelAnimationFrame(request);
      request=0;
    }
    function animate(){
      cancel();
      const play=state?.playing===true&&!!state.phase&&!reduced?.matches&&!document.hidden;
      const moving=play&&(kind||['searchWait','queued','unsearched'].includes(state.phase));
      overlay.dataset.playing=String(!!moving);
      baseTime=elapsed;
      if(moving&&window.requestAnimationFrame){
        start=performance.now();
        const frame=now=>{
          elapsed=baseTime+Math.max(0,now-start);
          paint();
          request=window.requestAnimationFrame(frame);
        };
        request=window.requestAnimationFrame(frame);
      }
    }
    function update(frame,focus){
      const same=state&&state.trail===frame.trail&&state.label===frame.label&&state.phase===frame.phase&&
        frame.progress>=state.progress&&!focus;
      if(!same)elapsed=0;
      state=frame;
      kind=rescueUnit(state);
      leg=rescueLeg(state,kind);
      overlay.dataset.phase=state.phase||'study';
      overlay.dataset.unit=kind;
      if(tag){
        const word=names[kind||state.phase]||(state.phase==='unsearched'?names.searchWait:null);
        tag.hidden=!word;
        const i=['en','zh-HK','zh-CN'].indexOf(root.lang);
        tag.textContent=word?word[Math.max(i,0)]:'';
        tag.dataset.tone=kind==='scout'?'search':kind||state.phase==='complete'?'return':'wait';
      }
      animate();
      if(!state.phase){
        show(pin,false);
        if(foot)show(foot,false);
        if(draw)draw({w:scene.clientWidth,h:scene.clientHeight});
      }
      if(focus){
        projection=projected=null;
        if(annualFocus)annualFocus(focus);
        else jump(id('trail',frame.trail));
      }else if(projection)layout(projection,view);
      else redraw();
    }
    function connect(){
      const local=location.protocol==='file:';
      reduced?.addEventListener?.('change',()=>{animate();paint()});
      document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancel();else animate()});
      window.addEventListener('message',event=>{
        if(event.source!==window.parent)return;
        if(local?!['null','file://'].includes(event.origin):event.origin!==location.origin)return;
        const frame=event.data;
        if(annualFocus){
          const next=annualFrame(frame);
          if(!next)return;
          const previous=state?.line[state.vertex], point=frame.line[frame.vertex];
          const change=!previous||point[0]!==previous[0]||point[1]!==previous[1];
          if(change&&next.detailZoom===6){
            const [x,y]=rescueLeg(frame,'ground').line[0];
            // Look across short routes so a steep slope cannot hide most of the motion.
            next.bearing=(Math.atan2(point[1]-y,point[0]-x)*180/Math.PI+360)%360;
            next.tilt=37;
            next.detailZoom=Math.min(10,next.zoom*1.25);
          }
          update(frame,change?next:null);
          return;
        }
        if(frame?.type!=='lion-progress'||![0,1].includes(frame.trail)||
           ![null,'searching','recovering','queued','complete','unsearched'].includes(frame.phase)||
           typeof frame.study!=='boolean'||typeof frame.air!=='boolean'||
           !Number.isFinite(frame.progress)||frame.progress<0||frame.progress>1)return;
        root.classList.toggle('rescue-study',frame.study);
        update(frame,variant!==frame.trail);
      });
      window.parent.postMessage({type:annualFocus?'rescue-year-ready':'lion-map-ready'},local?'*':location.origin);
    }
    return {connect,chart:view=>layout(view.project,'2d'),terrain:project=>layout(project,'3d')};
  }
  function sightProfile(trail){
    const {rows,length}=trail.ray,from=rows[0][3]+25,to=rows.at(-1)[3]+2;
    return rows.map(r=>from+(to-from)*r[2]/length);
  }
  function constraintIndex(rows,alt){
    let index=-1,margin=Infinity;
    rows.forEach((r,i)=>{
      if(i===0||r[4]<=0)return;
      const m=alt[i]-r[3]-r[4];
      if(m<margin){margin=m;index=i}
    });
    return index;
  }
  function svg(tag,attrs,parent){
    const n=document.createElementNS(svgNS,tag);
    for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
    parent.appendChild(n);return n;
  }
  function element(tag,content,parent){
    const n=document.createElement(tag);n.textContent=content;parent.appendChild(n);return n;
  }
  function featureLines(){
    if(!enabled||!active)return [];
    const lines=[];
    const add=(points,color,fill=false)=>lines.push({points,color,fill});
    const over=(ring,h)=>ring.map(([x,z])=>[x,z,h]);
    if(active==='show'){
      add(over(corners,0),colours.show,true);add(over(corners,height),colours.show);
      for(const [x,z] of corners.slice(1))add([[x,z,0],[x,z,height]],colours.show);
      for(const key of ['central-star','wan-chai-star'])add(marine.data.ferries[key],colours.ferry);
    }else if(active==='parcel'){
      for(const ring of data.parcels[variant].rings)add(ring,colours.ground);
    }else if(active==='trail'){
      const t=trails[variant],rows=t.ray.rows;
      add(t.line,colours.trail);
      // Span the two observers directly so the terrain can hide the middle.
      add([[rows[0][0],rows[0][1],25],[rows.at(-1)[0],rows.at(-1)[1],2]],colours.flight);
    }else if(active==='route'){
      for(const i of [1-variant,variant])add(landRoute(i).rows.map(r=>r.slice(0,2)),i===variant?colours.flight:'#677989');
    }else{
      const route=flightRoute(variant),alt=aircraftProfile(route,variant);
      add(route.rows.map((r,i)=>[r[0],r[1],alt[i]-r[3]]),colours.flight);
    }
    return lines;
  }
  let geometry=[];
  let flightMarkers=[];
  function drawChart(){
    geometry=featureLines();
    flightMarkers=[];
    layer.replaceChildren();
    for(const {points,color,fill} of geometry){
      const coords=points.map(([x,z])=>x+','+z).join(' ');
      svg('polyline',{points:coords,stroke:color,'stroke-width':6,fill:fill?color:'none','fill-opacity':.20},layer);
    }
    if(enabled&&active==='show'&&variant){
      const eye=variant===1?central:avenue;
      svg('line',{x1:eye[0],y1:eye[1],x2:centre[0],y2:centre[1],stroke:'#97752c','stroke-width':5,'stroke-dasharray':'14 14'},layer);
    }
    if(enabled&&active==='flight'){
      const route=flightRoute(variant),rows=route.rows;
      const closest=constraintIndex(rows,aircraftProfile(route,variant));
      flightMarkers.push([rows[0],3,colours.flight],[rows.at(-1),variant?route.arrivalHeight:3,colours.flight]);
      if(closest>=0&&!livePier)flightMarkers.push([rows[closest].slice(5,7),rows[closest][4],'#422b50']);
      for(const [row,,color] of flightMarkers)svg('circle',{cx:row[0],cy:row[1],r:22,fill:color,stroke:'#fff4dc','stroke-width':5},layer);
    }
  }
  function drawRelief(ribbon,face,ground,disk,drapeTrail,writeLamp){
    if(isNightShow()&&performanceFrame){
      const {lights,tone,colours}=performanceFrame;
      const radius=tone==='pad' ? .021 : .037;
      lights.forEach((p,i)=>{
        const colour = colours?.[i];
        const ink = lampColours[colour] || colour || lampColours[tone];
        const [east,south,altitude]=lampPosition(p,i);
        const x=east*.022,z=south*.022,y=ground(x,z)+altitude*.022;
        if(writeLamp&&performanceFrame.place==='peak'){
          const size = performanceFrame.lifts ? .021 + .016 * performanceFrame.lifts[i] : radius;
          writeLamp(x,y,z,size,ink);
        }
        else drawLamp(face,x,y,z,radius,ink,ink);
      });
      return;
    }
    // The terrain renderer reserves this material for light emitted by the formation and its teaching guides.
    const illuminated=-.25,guideMaterial=isNightShow()?illuminated:0;
    for(const {points,color} of geometry){
      if(active==='trail'&&color===colours.trail&&drapeTrail){drapeTrail(points);continue}
      let prev=null;
      for(const [east,south,h=0] of points){
        const x=east*.022,z=south*.022,p=[x,ground(x,z)+h*(active==='trail'?.029:.022)+.06,z];
        if(prev){
          if(x===prev[0]&&z===prev[2]){
            for(const [dx,dz] of [[.06,0],[0,.06]])face([[x-dx,prev[1],z-dz],[x+dx,prev[1],z+dz],[x+dx,p[1],z+dz],[x-dx,p[1],z-dz]],color,1,guideMaterial);
          }else ribbon(prev,p,.14,color,guideMaterial);
        }
        prev=p;
      }
    }
    if(isNightShow()){
      // A stationary row of formation lights gives the slider a visible height reference.
      const y=ground(centre[0]*.022,centre[1]*.022)+height*.022+.06;
      for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
        const x=(centre[0]+i*48)*.022,z=(centre[1]+j*48)*.022,r=.095;
        drawLamp(face,x,y,z,r,'#ffecaf','#ff96cb');
      }
    }
    for(const [[east,south],height,color] of flightMarkers){
      const x=east*.022,z=south*.022,y=ground(x,z)+height*.022+.09;
      disk((u,v,h)=>[x+u,y+h,z+v],0,0,0,.52,'#fff4dc');
      disk((u,v,h)=>[x+u,y+h,z+v],0,0,.02,.36,color);
    }
  }
  function spectator(map,place,W){
    if(!enabled||active!=='show'||!variant||!place?.study||map.onboard||map.x!==place.x||map.y!==place.y||
      map.angle!==place.bearing||map.tilt!==place.tilt||map.zoom!==place.detailZoom)return null;
    const [x,z]=variant===1?central:avenue;
    const angle=place.bearing*Math.PI/180;
    return {spectator:true,x:x*.022,z:z*.022,c:Math.cos(angle),s:Math.sin(angle),sp:0,cp:1,distance:0,f:W*.78,centreY:.53};
  }
  function ferryTime(key){
    return enabled&&active==='show'&&['central-star','wan-chai-star'].includes(key)?seconds:null;
  }
  function plot(host,title,route,alt,altLabel,roof=false){
    const fig=element('figure','',host);
    element('figcaption',title,fig);
    const rows=route.rows,max=Math.max(25,...rows.map(r=>r[3]+(roof?r[4]:0)),...alt);
    const top=Math.ceil(max/25)*25;
    const graph=svg('svg',{viewBox:'0 0 430 110',role:'img','aria-label':title},fig);
    const x=d=>36+378*d/route.length,y=h=>89-80*h/top;
    for(const h of [0,top/2,top]){
      svg('line',{x1:35,x2:415,y1:y(h),y2:y(h),stroke:'#bfcfc4'},graph);
      svg('text',{x:31,y:y(h)+3,'text-anchor':'end'},graph).textContent=Math.round(h)+' m';
    }
    const terrain=rows.map(r=>x(r[2])+','+y(r[3])).join(' ');
    svg('polygon',{points:'36,89 '+terrain+' 414,89',fill:'#96af92'},graph);
    if(roof)rows.forEach((r,i)=>{
      if(i&&r[4])svg('rect',{x:x(rows[i-1][2]),width:x(r[2])-x(rows[i-1][2]),y:y(r[3]+r[4]),height:80*r[4]/top,fill:colours.roof},graph);
    });
    if(alt.length)svg('polyline',{points:rows.map((r,i)=>x(r[2])+','+y(alt[i])).join(' '),fill:'none',stroke:colours.flight,'stroke-width':2.6},graph);
    if(roof){const i=constraintIndex(rows,alt);if(i>=0)svg('circle',{cx:x(rows[i][2]),cy:y(rows[i][3]+rows[i][4]),r:4,fill:'#422b50',stroke:'white'},graph)}
    svg('text',{x:36,y:106},graph).textContent='0 km';
    svg('text',{x:414,y:106,'text-anchor':'end'},graph).textContent=km(route.length);
    element('small',altLabel,fig);
  }
  function facts(host,pairs){
    const dl=element('dl','',host);
    for(const [key,value] of pairs){element('dt',key,dl);element('dd',value,dl)}
  }
  let livePier=false;
  function render(){
    $('scene').classList.toggle('show-night',isNightShow());
    $('study-panel').hidden=!enabled||livePier;
    $('study-kind').value=active||'';
    $('study-choices').hidden=!active;
    $('study-show-controls').hidden=active!=='show';
    const host=$('study-result');host.replaceChildren();
    drawChart();
    if(!enabled||!active||livePier)return;
    if(active==='show'){
      $('study-height-value').textContent=height+' m';
      $('study-clock-value').textContent=seconds+' s';
      const inside=['central-star','wan-chai-star'].some(key=>{
        const p=marine.state(marine.services[key],seconds);
        return p.x>=corners[0][0]&&p.x<=corners[2][0]&&p.z>=corners[0][1]&&p.z<=corners[2][1];
      });
      element('p',inside?'A model ferry is under the show footprint.':'Both model ferries are outside the show footprint.',host);
      const clock=element('p','',host);
      element('span','Simulated Hong Kong time (UTC+8)',clock);
      clock.append(' ');
      element('time',showTime(seconds),clock);
      element('small','Purple marks the show volume. Green traces the two Star Ferry crossings. Select a shore viewpoint in 3D to look across the water.',host);
    }else if(active==='parcel'){
      const p=data.parcels[variant];
      facts(host,[['Mapped area',p.area+' m²'],['Area outside mapped roofs',p.openArea+' m²'],
        ['Highest nearby building (within 150 m)',p.roof+' m'],['Nearest mapped MTR exit',p.station+' · '+p.exit+' · '+p.exitDistance+' m']]);
      element('small','Areas use the mapped parcel fragment. Roof overlap is subtracted in plan, including podiums. Exit distance is straight-line from the parcel edge. Land availability and walking access need separate evidence.',host);
    }else if(active==='flight'){
      const route=flightRoute(variant),alt=aircraftProfile(route,variant),idx=constraintIndex(route.rows,alt);
      plot(host,'Central pier to '+(variant?'Tsim Sha Tsui rooftop':'Tsim Sha Tsui pier'),route,alt,'Green: terrain · Grey: roof · Red: illustrative aircraft',true);
      if(idx>=0){
        const gap=Math.round(alt[idx]-route.rows[idx][3]-route.rows[idx][4]);
        facts(host,[['Closest crossed roof (dot)',km(route.rows[idx][2])],
          [gap<0?'Flight path below model roof':'Flight path above model roof',Math.abs(gap)+' m']]);
      }
      element('small','Profile heights are approximate metres above sea level. Roofs use mapped building envelopes. Pier deck and aircraft heights are classroom assumptions.',host);
    }else if(active==='route'){
      const route=landRoute(variant);
      facts(host,[['Route length',km(route.length)],['Approximate distance over land',km(route.land)],['Approximate distance over water',km(route.length-route.land)]]);
      element('p','Both routes connect the Central promenade and Wan Chai pier. Red marks your selection. Over-land distance is a classroom exposure measure.',host);
    }else{
      const t=trails[variant];
      plot(host,'Scout sightline across the ridge',t.ray,sightProfile(t),'Green: terrain · Red: sightline from scout to walker');
      plot(host,'Ground team along the mapped trail',t.path,[],'Trail elevation in metres above sea level');
      facts(host,[['Direct search distance',km(t.ray.length)],['Ground-team distance',km(t.path.length)],['Terrain above sightline',t.blocked+' m']]);
      element('small',trails===data.trails?'The scout is modelled 25 m above the start and the walker 2 m above the far end. The brown line follows the mapped trail. The 100 m terrain grid cannot resolve landing clearings.':'The scout is 25 m above the start and the walker is 2 m above the far end. Both profiles use the 25 m Lion Rock terrain. Landing clearings require a site survey.',host);
    }
  }
  function select(place){
    const next=place?.study||null,i=place?.variant||0;
    if(next===active&&i===variant)return;
    active=next;variant=i;
    const options=$('study-variant');options.replaceChildren();
    if(active)modes.find(m=>m.key===active).options.forEach((name,i)=>options.appendChild(new Option(name,String(i))));
    options.value=String(i);render();
  }
  function setEnabled(on){enabled=on;if(layer)render()}
  function init(places,focus,redraw,choose3D,airTaxi=false){
    livePier=airTaxi;
    jump=focus;refresh=redraw;
    layer=svg('g',{id:'study-chart'},$('northern-map'));
    const finder=document.createElement('optgroup');finder.label='Map studies';
    for(const mode of modes){
      $('study-kind').appendChild(new Option(mode.name,mode.key));
      mode.options.forEach((name,i)=>{places[id(mode.key,i)]=chartPlace(mode.key,i)});
      finder.appendChild(new Option(mode.name,id(mode.key,0)));
    }
    $('place-select').appendChild(finder);
    $('study-kind').onchange=e=>{if(e.target.value)jump(id(e.target.value,0));else jump('')};
    $('study-variant').onchange=e=>{
      const i=Number(e.target.value);jump(id(active,i));
      if(active==='show'&&i)choose3D();
    };
    $('study-height').oninput=e=>{height=Number(e.target.value);render();refresh()};
    $('study-clock').oninput=e=>{seconds=Number(e.target.value);render();refresh()};
    setEnabled(HarbourWhatIf.enabled());
  }
  return {modes,init,select,setEnabled,setTrailSurface,drawRelief,spectator,isNightShow,showTime,ferryTime,aircraftProfile,sightProfile,constraintIndex,corners,chartPlace,
    annualFrame,createRescueMap,rescuePoint,rescueLeg,rescueSample,rescueUnit,createAirTaxiMap,setPerformanceFrame,lampPosition,showStations,showCameraFrame,showCameraPreset,get performanceFrame(){return performanceFrame},
    get festivalLighting(){return festivalLights.get(performanceFrame?.festival)||0}};
})();
if(typeof module!=='undefined')module.exports=HarbourStudies;
