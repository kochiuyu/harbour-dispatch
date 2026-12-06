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
  const isNightShow=()=>enabled&&active==='show';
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
      if(closest>=0)flightMarkers.push([rows[closest].slice(5,7),rows[closest][4],'#422b50']);
      for(const [row,,color] of flightMarkers)svg('circle',{cx:row[0],cy:row[1],r:22,fill:color,stroke:'#fff4dc','stroke-width':5},layer);
    }
  }
  function drawRelief(ribbon,face,ground,disk,drapeTrail){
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
        const ring=[[x-r,y,z],[x,y,z-r],[x+r,y,z],[x,y,z+r]];
        for(let side=0;side<4;side++){
          const a=ring[side],b=ring[(side+1)%4];
          face([a,b,[x,y+r,z]],'#ffecaf',1,illuminated);face([a,b,[x,y-r,z]],'#ff96cb',1,illuminated);
        }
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
  function render(){
    $('scene').classList.toggle('show-night',isNightShow());
    $('study-panel').hidden=!enabled;
    $('study-kind').value=active||'';
    $('study-choices').hidden=!active;
    $('study-show-controls').hidden=active!=='show';
    const host=$('study-result');host.replaceChildren();
    drawChart();
    if(!enabled||!active)return;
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
  function init(places,focus,redraw,choose3D){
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
  return {modes,init,select,setEnabled,setTrailSurface,drawRelief,spectator,isNightShow,showTime,ferryTime,aircraftProfile,sightProfile,constraintIndex,corners,chartPlace};
})();
if(typeof module!=='undefined')module.exports=HarbourStudies;
