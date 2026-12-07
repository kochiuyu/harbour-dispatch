/* Port finder, vessel previews and north-up chart. Both renderers share one clock. */
function createMarineView(scene,finder,jump){
  const M=HarbourMarine,svg=document.getElementById('marine-traffic'),panel=document.getElementById('marine-guide');
  const kind=document.getElementById('marine-kind'),port=document.getElementById('marine-port'),line=document.getElementById('marine-service');
  const report=document.getElementById('marine-status'),terminal=document.getElementById('marine-name');
  const note=document.getElementById('marine-note');
  const simulated='Vessel movements are simulated.';
  const cargoNote=simulated+' Quays, yards and building outlines follow OpenStreetMap. Building heights, cranes and container stacks are illustrative. Loaded ships stay at the quay while another cargo ship arrives or departs.';
  const macauNote=simulated+' This high-speed ferry follows the mapped Sheung Wan–Macau route until it leaves the chart. Timings are simulated.';
  const all=Object.values(M.services),offsets=new Map(),nodes=new Map();
  const ns='http://www.w3.org/2000/svg';
  function el(type,props,parent){
    const n=document.createElementNS(ns,type);
    for(const [k,v] of Object.entries(props))n.setAttribute(k,v);parent.append(n);return n;
  }
  const wheel=HarbourMarineArt.observationWheel;
  const drawWheel=HarbourMarineArt.wheelPlan(svg,el,wheel);
  const defs=el('defs',{},svg),group=document.createElement('optgroup');
  group.label='Harbour traffic';
  for(const [key,name] of Object.entries(M.ports))group.append(new Option(name,'marine-'+key));
  for(const id of Object.keys(M.waterfrontViews))group.append(new Option(M.places[id].name,id));
  finder.append(group);
  for(const [key,name] of Object.entries(M.types))kind.append(new Option(name,key));
  const colours={ferry:'#217355',cargo:'#af4e38',cruise:'#385d78',yacht:'#2b708b'};
  for(const type of Object.keys(colours)){
    const g=el('g',{id:'vessel-'+type},defs),ink=colours[type];
    const path=(d,fill,stroke='none',width=.018)=>el('path',{d,fill,stroke,'stroke-width':width,'stroke-linejoin':'round'},g);
    const rect=(x,y,w,h,fill)=>el('rect',{x,y,width:w,height:h,fill},g);
    path(type==='ferry'?'M.50 0Q.46 .48 .28 .48H-.28Q-.47 .48 -.50 0Q-.47 -.48 -.28 -.48H.28Q.46 -.48 .50 0Z':
      'M.5 0Q.42 .30 .24 .48L-.43 .48Q-.49 .40 -.49 .26V-.26Q-.49 -.40 -.43 -.48L.24 -.48Q.42 -.30 .5 0Z',ink,'#1f3843');
    if(type==='ferry'){
      rect(-.32,-.37,.64,.74,'#e7e9cd');rect(-.24,-.26,.48,.52,'#e9c387');
      for(const x of [-.27,.21])rect(x,-.29,.06,.58,'#285564');
    }else if(type==='cargo'){
      rect(-.39,-.42,.15,.84,'#eee9d8');
      for(let i=0;i<6;i++)for(let j=0;j<3;j++)rect(-.20+i*.091,-.37+j*.26,.078,.22,['#b16741','#557c86','#cfaa5d','#577c69'][(i*3+j)%4]);
    }else if(type==='cruise'){
      path('M.40 0L.25 .40H-.40V-.40H.25Z','#f9f3df');
      rect(-.33,-.29,.56,.58,'#d9bc8e');rect(-.15,-.13,.15,.26,'#4e9da2');rect(.08,-.12,.10,.24,'#c36943');
    }else{
      path('M.37 0L-.26 .32L-.26 -.32Z','#fff3d5');path('M.15 0L-.24 -.29L-.12 0Z','#d2e4df');
      rect(-.37,-.22,.11,.44,'#b58b62');
    }
  }
  for(const rig of ['sail','motor']){
    const symbol=el('g',{id:'moored-'+rig},defs);
    const shape=(d,fill)=>el('path',{d,fill},symbol);
    el('path',{d:'M.5 0Q.31 .50 -.08 .50L-.46 .42Q-.53 0 -.46 -.42L-.08 -.50Q.31 -.50 .5 0Z',
      stroke:'#4b6974','stroke-width':.035},symbol);
    if(rig==='sail'){
      shape('M.18 0L.02 .20H-.23V-.20H.02Z','#7a9aa5');
      shape('M.08 -.035H-.31V.035H.08Z','#416379');
    }else{
      shape('M.23 0L.10 .37H-.34V-.37H.10Z','#637c89');
      shape('M.08 .26H-.24V-.26H.08Z','#e2edeb');
    }
  }
  for(const rig of ['barge','fishing','tug','sampan']){
    const symbol=el('g',{id:'moored-'+rig},defs);
    el('path',{d:rig==='barge'?'M-.48 -.46H.43L.49 -.36V.36L.43 .46H-.48Z':'M.5 0Q.31 .48 -.08 .50L-.48 .40V-.40L-.08 -.50Q.31 -.48 .5 0Z',
      stroke:'#344d52','stroke-width':.035},symbol);
    const rect=(x,y,width,height,fill)=>el('rect',{x,y,width,height,fill},symbol);
    if(rig==='barge'){rect(-.29,-.36,.67,.72,'#ac9477');rect(-.42,-.29,.10,.58,'#ddd5be')}
    if(rig==='fishing'){rect(-.34,-.37,.32,.74,'#dfc599');rect(.15,-.34,.035,.68,'#655642')}
    if(rig==='tug'){rect(-.18,-.36,.42,.72,'#e5d5a8');rect(-.02,-.26,.22,.52,'#46626b')}
    if(rig==='sampan'){rect(-.31,-.36,.43,.72,'#d5ae7c');rect(.21,-.32,.05,.64,'#dec6a1')}
  }
  for(const r of all){
    const g=el('g',{'data-vessel':r.key},svg),wake=el('path',{d:'M-.44 -.25L-1.2 -.68M-.44 .25L-1.2 .68',stroke:'#e3f4ed','stroke-width':.075,fill:'none'},g);
    const hull=el('use',{href:'#vessel-'+r.type},g);nodes.set(r.key,{g,wake,hull});
  }
  let current=null,frame=null;
  const option=(sel,v,text)=>sel.append(new Option(text,v));
  function select(p,seconds){
    const changed=p?.port!==current?.port||p?.service!==current?.service;
    current=p?.marine?p:null;panel.hidden=!current;scene.dataset.marine=String(!!current);
    if(!current)return;
    const r=M.services[current.service];kind.value=r.type;
    port.replaceChildren();line.replaceChildren();
    for(const [id,name] of Object.entries(M.ports))if(M.byPort(id)[0].type===r.type)option(port,id,name);
    port.value=current.port;
    for(const s of M.byPort(current.port))option(line,s.key,s.title);
    line.value=r.key;line.parentElement.hidden=line.options.length<2;
    terminal.textContent=M.ports[p.port];report.dataset.message='';
    if(note)note.textContent=r.key==='sheung-wan'?macauNote:r.type==='cargo'?cargoNote:simulated;
    const boat=state(r,seconds),[x,z]=M.berth(r,p.port);
    if(changed&&(boat.opacity<.1||Math.hypot(boat.x-x,boat.z-z)>Math.max(120,r.length*2)))cue('arrival',seconds);
    else board(boat);
  }
  kind.onchange=()=>jump('marine-'+kind.value);
  port.onchange=()=>jump('marine-'+port.value);
  line.onchange=()=>jump('marine-'+port.value+'-'+line.value);
  function state(r,seconds){return M.state(r,HarbourStudies.ferryTime(r.key)??(seconds+(offsets.get(r.key)||0)))}
  function cue(action,seconds){
    if(!current)return;
    const r=M.services[current.service];
    offsets.set(r.key,M.cue(r,current.port,action)-r.offset-seconds);
    board(state(r,seconds));
  }
  function board(p){
    if(!current||p.key!==current.service)return;
    const msg=M.types[p.type]+' · '+p.status+(p.port?' · '+M.ports[p.port]:'');
    if(report.dataset.message!==msg){report.dataset.message=msg;report.textContent=msg}
  }
  function draw(seconds){
    if(!frame)return;
    const {x,y,scale,halfEast,halfSouth,pixelsPerMetre}=frame,cx=(x-50)*87,cz=(y-50)*58;
    const metres=1/pixelsPerMetre,radius=Math.hypot(halfEast,halfSouth)+250;
    if(wheel.radius*pixelsPerMetre>2&&Math.abs(cx-wheel.centre[0])<=halfEast+wheel.radius&&
      Math.abs(cz-wheel.centre[1])<=halfSouth+wheel.radius)drawWheel(seconds);
    for(const r of all){
      const p=state(r,seconds),{g,wake,hull}=nodes.get(r.key);board(p);
      const visible=p.opacity>.01&&scale>.20&&Math.hypot(p.x-cx,p.z-cz)<radius;
      g.style.display=visible?'':'none';if(!visible)continue;
      const factor=Math.min(p.type==='yacht'?4:2.6,Math.max(1,17*metres/p.length));
      g.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.z.toFixed(1)+') rotate('+(p.motion*180/Math.PI).toFixed(1)+') scale('+(p.length*factor).toFixed(1)+' '+(p.width*factor).toFixed(1)+')');
      g.setAttribute('opacity',p.opacity.toFixed(2));
      hull.setAttribute('transform',Math.cos(p.heading-p.motion)<0?'rotate(180)':'rotate(0)');
      wake.setAttribute('opacity',Math.min(.85,p.speed/14).toFixed(2));
    }
  }
  function visit(seconds,render){for(const r of all){const p=state(r,seconds);board(p);if(p.opacity>.01)render(p)}}
  return {select,cue,draw,visit,setChart(f){frame=f},get active(){return current}};
}
