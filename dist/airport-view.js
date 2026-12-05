/* Shared scenery controls, chart symbols and runway activity labels. */
function createAirportView(scene){
  const A=HarbourAirport,svg=document.getElementById('airport-traffic');
  const panel=document.getElementById('airport-guide'),tag=document.getElementById('airliner-marker');
  function element(type,attrs,parent){
    const node=document.createElementNS('http://www.w3.org/2000/svg',type);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    parent.append(node);return node;
  }
  const defs=element('defs',{},svg);
  const silhouette='M26 0 Q25 -2 18 -2.6 L5 -2.7 -8 -22 -12 -22 -6 -3 -15 -2.2 -21 -8 -24 -8 -21 -1.3 -23 0 -21 1.3 -24 8 -21 8 -15 2.2 -6 3 -12 22 -8 22 5 2.7 18 2.6 Q25 2 26 0Z';
  element('path',{id:'jet-shadow-shape',d:silhouette},defs);
  const symbol=element('g',{id:'passenger-jet'},defs);
  element('path',{d:silhouette,fill:'#f6f5e9',stroke:'#344e58','stroke-width':1.15,'stroke-linejoin':'round'},symbol);
  element('path',{d:'M23 -1.3 19 -2 18.4 -1 21 0 18.4 1 19 2 23 1.3Z',fill:'#26434c'},symbol);
  element('path',{d:'M-11 0 -20 -1.5 -23 0 -20 1.5Z',fill:'currentColor',stroke:'currentColor','stroke-width':1.2},symbol);
  for(const side of [-1,1])element('rect',{x:-2,y:side*8-1.2,width:5,height:2.4,rx:1.2,fill:'currentColor'},symbol);
  const standing=element('g',{},svg);
  for(const p of A.parked)element('use',{href:'#passenger-jet',color:p.colour,
    transform:'translate('+p.x+' '+p.z+') rotate('+p.heading*180/Math.PI+')'},standing);
  const sprites=A.routes.map(r=>({
    shadow:element('use',{href:'#jet-shadow-shape',fill:'#243e47'},svg),
    plane:element('use',{href:'#passenger-jet',color:r.colour,'data-runway':r.index},svg)
  }));
  const rows=A.routes.map(r=>{
    const row=document.createElement('div'),name=document.createElement('span'),status=document.createElement('strong');
    row.style.setProperty('--jet-colour',r.colour);name.textContent=r.name;row.append(name,status);
    panel.querySelector('.runway-activity').append(row);return status;
  });
  const offsets=A.routes.map(()=>0);
  let active=false,watching=null,started=0,chart=null;
  function select(place,seconds){
    active=!!place?.airport;watching=place?.airportEvent||null;
    tag.hidden=true;panel.hidden=!active;scene.dataset.airport=String(active);
    scene.dataset.airportWatch=String(!!watching);
    if(watching){
      started=seconds;
      const e=A.events[watching];offsets[e.route.index]=e.start-e.route.offset-seconds;
    }
    if(active)updateBoard(states(seconds));
  }
  function states(seconds){return A.routes.map(r=>A.position(r,seconds+offsets[r.index]))}
  function updateBoard(flights){
    if(!active)return;
    flights.forEach((p,i)=>{
      if(rows[i].dataset.phase!==p.phase){rows[i].dataset.phase=p.phase;rows[i].textContent=p.phase}
    });
  }
  function marker(p,u,v){
    tag.hidden=!watching||p.opacity<.2||u<2||u>98||v<6||v>98;
    if(tag.hidden)return;
    tag.style.left=u+'%';tag.style.top=v+'%';
    tag.style.setProperty('--jet-colour',p.colour);
    if(tag.dataset.phase!==p.phase){tag.dataset.phase=p.phase;tag.textContent=p.phase}
  }
  function subject(seconds){
    if(!watching)return null;
    const e=A.events[watching],age=seconds-started;
    // Hold the camera on the movement, then settle back beside the runway.
    if(age>=30)return {x:e.point[0],z:e.point[1],altitude:0};
    const u=Math.max(0,Math.min(1,(age-16)/14)),weight=1-u*u*(3-2*u);
    const p=A.position(e.route,Math.min(seconds,started+16)+offsets[e.route.index]);
    return {x:e.point[0]+weight*(p.x-e.point[0]),z:e.point[1]+weight*(p.z-e.point[1]),altitude:p.altitude*weight};
  }
  function setChart(frame){chart=frame}
  function draw(seconds){
    if(!chart)return;
    const {x,y,scale,c,s}=chart,cx=(x-50)*87,cz=(y-50)*58;
    const near=scale>=.32&&Math.abs(cx+30000)<7000+4350/scale&&Math.abs(cz-13400)<3800+2900/scale;
    const flights=states(seconds);updateBoard(flights);
    // The chart layer is the whole territory, so an airborne jet stays visible in overview
    // and wherever the camera has panned. Parked stands stay on the apron zoom gate.
    const show=near||active||flights.some(p=>A.showJet(p,true));
    svg.style.visibility=show?'visible':'hidden';
    if(!show){tag.hidden=true;return}
    const w=scene.clientWidth,h=scene.clientHeight;
    const metresPerPixel=8700/(Math.max(1,w)*scale);
    standing.style.display=A.showParked(near,scale)?'':'none';
    flights.forEach((p,i)=>{
      const watched=watching&&i===A.events[watching].route.index;
      const factor=Math.max(1,Math.min(9,(watched?30:17)*metresPerPixel/48));
      const {shadow,plane}=sprites[i],turn=' rotate('+(p.heading*180/Math.PI).toFixed(1)+') scale('+factor.toFixed(2)+')';
      const sx=Math.min(p.altitude*.30,150),sz=Math.min(p.altitude*.42,190);
      const visible=A.showJet(p,true);
      shadow.setAttribute('transform','translate('+(p.x+sx).toFixed(1)+' '+(p.z+sz).toFixed(1)+')'+turn);
      shadow.setAttribute('opacity',visible?(p.opacity*(.37-.19*Math.min(1,p.altitude/200))).toFixed(2):'0');
      plane.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.z.toFixed(1)+')'+turn);
      plane.setAttribute('opacity',visible?p.opacity.toFixed(2):'0');
      if(watching&&i===A.events[watching].route.index){
        const dx=(p.x-cx)*w*scale/8700,dy=(p.z-cz)*h*scale/5800;
        marker(p,50+100*(c*dx-s*dy)/w,50+100*(s*dx+c*dy)/h);
      }
    });
  }
  function terrain(flights,project){
    updateBoard(flights);
    if(watching){const p=flights[A.events[watching].route.index],pos=project(p);marker(p,...pos)}
  }
  return {select,states,subject,setChart,draw,terrain,get active(){return active}};
}
