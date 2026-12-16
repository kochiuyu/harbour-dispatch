(()=>{
'use strict';
const host=document.getElementById('scene'), params=new URLSearchParams(location.search);
if(!host||!window.HarbourThree||!window.HarbourLandmarks||!window.THREE)return;
const T=window.THREE, models=HarbourLandmarks.models;
const show=params.has('showStage')||params.has('peakShow'),rescue=params.has('rescue')||params.get('place')==='rescue-year';
let zh=document.documentElement.lang.startsWith('zh'),cn=document.documentElement.lang==='zh-CN';
const root=document.createElement('div');root.id='studio';root.style.cssText='position:absolute;inset:0;z-index:90;pointer-events:none;display:block!important';
host.append(root);
const box=root.attachShadow({mode:'open'});
box.innerHTML=`<style>
*{box-sizing:border-box}canvas{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;touch-action:none;cursor:grab}
[hidden]{display:none!important}div{position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;max-width:95%;gap:4px;pointer-events:auto}
button,select,output{background:#103436f5;color:#f4f8ef;font:600 13px/1.2 system-ui;border:1px solid #b8ddd899;border-radius:8px;min-height:35px;padding:6px 10px;white-space:nowrap}button{cursor:pointer}select{min-width:62px;max-width:42vw}button:hover{background:#206369}
output{position:absolute;bottom:10px;left:10px;white-space:normal;max-width:90%;font-size:12px;min-height:0}
@media(max-width:550px){button,select{font-size:12px;padding:5px 6px;min-height:36px}div select{max-width:30vw}div{gap:2px}}
</style><canvas hidden></canvas><div><button id="toggle"></button><select hidden aria-label="Camera"></select><button hidden aria-label="Zoom in">+</button><button hidden aria-label="Zoom out">−</button></div><output hidden></output>`;
const canvas=box.querySelector('canvas'),picker=box.querySelector('select'),note=box.querySelector('output'),[toggle,plus,minus]=box.querySelectorAll('button');
const quality=FlightQuality.menu(()=>{lastPose='';still=0});
quality.style.cssText='position:absolute;bottom:10px;right:10px;pointer-events:auto;max-width:35%';quality.hidden=true;box.append(quality);note.style.maxWidth='55%';
if(show){
 box.querySelector('div').style.top='8px';
 quality.style.cssText='position:absolute;top:50px;right:8px;pointer-events:auto;max-width:31%;font-size:11px';
 note.style.display='none';
}
let title=zh?'3D 景觀'.replace('觀',cn?'观':'觀'):'3D lens';
toggle.textContent=title;
picker.add(new Option(zh?(cn?'跟随':'跟隨'):'Follow','follow'));
picker.add(new Option(show||rescue?'Spectator':'Pilot',show||rescue?'spectator':'pilot'));
if(!show&&!rescue)for(const [k,n] of models)picker.add(new Option(n,k));
let lastPose="",lastLight,still=0;
let v,group,dots,trail,pin,alive=false,raf=0,last=0,turn=0,tilt=0,zoom=1,drag,previous;
let craft,rotors,cargo,cut=true,manual=false,active=false,sky=params.has('peakShow')?'sunset':show?'night':'day';
const sun=document.createElement('button');
sun.hidden=true;box.querySelector('div').append(sun);
function translate(){
 let lang=document.documentElement.lang;
 try{if(parent!==window&&parent.document.documentElement.lang)lang=parent.document.documentElement.lang}catch{}
 quality.translateLabels(lang);zh=lang.startsWith('zh');cn=lang==='zh-CN';
 title=zh?(cn?'3D 景观':'3D 景觀'):'3D lens';
 if(params.has('peakShow')&&parent!==window){
 try{if(parent.document.querySelector('#park-show'))toggle.hidden=picker.hidden=true}catch{}
 }
 toggle.textContent=alive?(zh?(cn?'地图':'地圖'):'Map'):title;
 picker.options[0].text=zh?(cn?'跟随':'跟隨'):'Follow';
 picker.options[1].text=show||rescue?(zh?(cn?'观众':'觀眾'):'Spectator'):(zh?(cn?'驾驶':'駕駛'):'Pilot');
 sun.textContent=({day:'☀',night:'☾',sunset:'◐'})[sky];sun.title=zh?'光線 / 光线':'Change lighting';sun.setAttribute('aria-label',sun.title);
}
sun.onclick=()=>{sky={day:'sunset',sunset:'night',night:'day'}[sky];v?.setLighting(sky);lastPose='';translate()};
function notify(){
 const mode=alive?picker.value:'map';root.dataset.mode=mode;
 if(parent!==window)parent.postMessage({type:'harbour-cinema-mode',mode},'*');
 translate();
}
function setMode(mode,user=true){
 if(user)manual=active||mode!=='map';
 if(mode==='map'){close();return 'map'}
 if(!Array.from(picker.options).some(o=>o.value===mode))return alive?picker.value:'map';
 picker.value=mode;reset();if(!alive)start();notify();return root.dataset.mode
}
if(parent!==window&&(show||rescue))window.addEventListener('message',event=>{
 if(event.source!==parent||!(event.origin===location.origin||(location.protocol==='file:'&&event.origin==='null')))return;
 if(event.data?.type==='harbour-cinema-select'&&['map','spectator','follow'].includes(event.data.mode))setMode(event.data.mode);
});
if(params.has('peakShow')&&parent!==window&&location.protocol==='file:'){
 document.documentElement.classList.add('show-stage-map');
 const mark=document.createElement('meta');mark.id='peak-show-bridge';document.head.append(mark);
 window.addEventListener('message',event=>{
  if(event.source!==parent||!['null',location.origin].includes(event.origin))return;
  const data=event.data;
  if(data?.type!=='peak-show'||!Array.isArray(data.lights)||data.lights.length>1200)return;
  if(HarbourStudies.setPerformanceFrame({place:'peak',tone:data.tone,fog:0,lights:data.lights,colours:data.colours,origin:[-900,22052],bearing:175,flat:true,lift:data.lift,lifts:data.lifts,depths:data.depths}))host.dispatchEvent(new Event('scenerychange'));
 });
 let n=0;
 const ready=setInterval(()=>{
  if(host.dataset.orbit==='true'){clearInterval(ready);parent.postMessage({type:'harbour-cinema-ready'},'*')}
  else if(++n>120)clearInterval(ready);
  else if(n===2||n===12||n===32)document.getElementById('view-3d')?.click()
 },300)
}
window.HarbourCinema={setMode,getMode:()=>alive?picker.value:'map'};
function vehicle(){
 craft=new T.Group();rotors=[];v.scene.add(craft);
 function block(w,h,l,color,x,y,z,glow=false){
  const m=new T.Mesh(new T.BoxGeometry(w,h,l),new (glow?T.MeshBasicMaterial:T.MeshStandardMaterial)({color}));
  m.position.set(x,y,z);craft.add(m);return m
 }
 block(1.5,.62,2.6,0x163243,0,0,0);block(1.36,.32,2.28,0xffa31c,0,.39,0);
 block(.94,.27,.18,0xbffaff,0,.04,-1.31,true);
 cargo=block(1.2,.73,1.45,0xe68a37,0,-.69,0);
 for(const i of [-1,1]){
  block(.12,.12,2.9,0x182a36,i*.89,-1.15,0);
  for(const j of [-1,1]){
   block(.1,1,.12,0x364d56,i*.89,-.69,j*.75);
   block(1.6,.16,.24,0x465d65,i*1.38,.1,j*1.46).rotation.y=-i*j*.55;
   block(.4,.44,.4,0x162329,i*2,.25,j*1.83);
   block(.26,.16,.26,i<0?0xff3445:0x35ff9f,i*2,.16,j*2.06,true);
   const blade=block(2.97,.06,.16,0xbad5da,i*2,.53,j*1.83);
   rotors.push([blade,i*j])
  }
 }
}
function reset(){cut=true;lastPose='';turn=tilt=0;zoom=1}
function close(failed=false){
 alive=false;sun.hidden=true;notify();cancelAnimationFrame(raf);root.dataset.state=failed?'fallback':'closed';
 quality.hidden=canvas.hidden=picker.hidden=plus.hidden=minus.hidden=true;toggle.textContent=title;
 note.hidden=!failed;note.textContent=failed?(zh?'使用原有地圖':'Using the original map'):'';
 if(v){for(const o of [group,dots,trail,pin,craft])o?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});v.dispose();v=null}
 previous=null;lastPose="";reset();
}
function start(){
 try{
  if(params.has('basic'))return close(true);
  quality.hidden=canvas.hidden=false;
  v=HarbourThree.create(canvas,{shadows:false,reflections:false,pixelRatio:.85,antialias:false});
  if(!v)return close(true);
  group=HarbourLandmarks.add(v.scene,v.grade);
  const geo=new T.BufferGeometry();
  for(const key of ['position','color'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(3600),3));
  dots=new T.Points(geo,new T.PointsMaterial({size:4,sizeAttenuation:false,vertexColors:true,depthWrite:false}));dots.frustumCulled=false;
  trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffce55,depthTest:false}));trail.renderOrder=5;
  pin=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xff6849,depthTest:false}));pin.renderOrder=6;
  v.scene.add(dots,trail,pin);
  v.setLighting(sky);vehicle();sun.hidden=show;
  picker.hidden=plus.hidden=minus.hidden=note.hidden=false;
  root.dataset.models=group.children.length;root.dataset.state='ready';alive=true;notify();draw(performance.now(),true);
 }catch(e){console.warn('3D lens',e);close(true)}
}
function draw(time,first=false){
 if(!alive)return;
 raf=requestAnimationFrame(t=>draw(t));
 if(!first&&(time-last<FlightQuality.interval-1||document.hidden))return;
 last=time;
 try{
 const frame=window.lensPose?.();if(!frame)return;
 const {map,pose,flight}=frame, lights=HarbourStudies.performanceFrame,leg=window.lensLeg;
 const model=models.find(m=>m[0]===picker.value);
 let x=(map.x-50)*87,z=(map.y-50)*58,h=Math.max(0,v.grade(x,z))+42,d=Math.max(180,5200/map.zoom),heading=map.angle,pitch=35,label=zh?'地圖':'Map';
 craft.visible=dots.visible=trail.visible=pin.visible=false;
 if(model){
  const [k,n,a,b,height]=model;
  x=a;z=b;h=Math.max(1,v.grade(x,z))+height*.5;d=height*1.75;heading=155;pitch=13;label=n;
 }else if(show){
  let peak=params.has('peakShow');
  [x,z]=lights?.origin|| (peak?[x,z]:HarbourStudyData.show.centre);
  h=Math.max(0,v.grade(x,z))+(peak?260:86);d=(peak?640:540)*Math.max(1,canvas.clientHeight/canvas.clientWidth);
  pitch=picker.value==='follow'?17:9;heading=peak?(lights?.bearing??175):180;
  if(picker.value==='follow')heading+=12*Math.sin(time/9000);
  const count=lights?.lights.length||0;label=count+' LED';
  const {position,color}=dots.geometry.attributes,c=new T.Color(),palette={pad:'#ffe2a6',wave:'#58e4fa',flower:'#f8a6d0',star:'#ffe697'};
  for(let i=0;i<count;i++){
   const [a,b,lift]=HarbourStudies.lampPosition(lights.lights[i],i);
   position.setXYZ(i,a,Math.max(0,v.grade(a,b))+lift,b);
   const ink=lights.colours?.[i]||lights.tone;c.set(palette[ink]||ink);color.setXYZ(i,c.r,c.g,c.b)
  }
  position.needsUpdate=color.needsUpdate=true;dots.geometry.setDrawRange(0,count);dots.visible=count>0;
 }else if(rescue&&leg){
  const {line,at,length}=leg;
  if(previous!==line){
   trail.geometry.dispose();trail.geometry=new T.BufferGeometry().setFromPoints(line.map(([a,b])=>new T.Vector3(a,v.grade(a,b)+6,b)));previous=line;
  }
  trail.visible=true;const state=window.lensRescue;
  const f=state.phase==='recovering'?1-state.progress:state.phase==='searching'?state.progress:state.phase==='complete'?0:1;
  const [a,b]=HarbourStudies.rescueSample(leg,f);x=a;z=b;h=v.grade(a,b)+25;d=Math.max(550,length*1.5);pitch=47;heading=0;
  if(picker.value==='follow'){
    const [u,w]=HarbourStudies.rescueSample(leg,Math.max(0,Math.min(1,f+(state.phase==='recovering'?-.025:.025))));
    heading=Math.atan2(u-a,b-w)*180/Math.PI;d=240;pitch=32;
  }
  pin.visible=true;label=zh?'救援':'Rescue · '+(state.phase||'route');
 }else if(flight){
  x=(pose.x-50)*87;z=(pose.y-50)*58;h=Math.max(0,v.grade(x,z))+Math.max(12,pose.lift*40);d=canvas.clientWidth<480?29:23;heading=pose.heading||0;pitch=17;
  craft.visible=picker.value!=='pilot';craft.position.set(x,h,z);
  craft.rotation.set(0,-heading*Math.PI/180,-(pose.bank||0)*Math.PI/180,'YXZ');
  cargo.visible=!!pose.carrying;
  for(const [blade,dir] of rotors)blade.rotation.y=pose.motors?time*.032*dir:dir;
  root.dataset.heading=heading;root.dataset.route=host.dataset.flying;
  label=zh?'飛行':'Flight';
 }
 if(pin.visible){pin.position.set(x,h,z);pin.scale.setScalar(d*.014)}
 const key=[x,z,h,d,heading,turn,pitch,tilt,zoom,FlightQuality.rev,canvas.width,canvas.height,label].join();
 if(canvas.dataset.loading!=="true"&&lastPose===key&&lastLight===lights&&!flight&&++still>8)return;
 if(lastPose!==key||lastLight!==lights)still=0;
 lastPose=key;lastLight=lights;
 const pilot=flight&&picker.value==='pilot';
 const angle=(heading+turn)*Math.PI/180,elev=Math.max(4,Math.min(85,pitch+tilt)),r=d*zoom;
 const camera={mode:pilot?'first-person':flight||rescue?'follow':'orbit',target:[x,h,z],heading:heading+turn,pitch:pilot?Math.max(-70,Math.min(65,tilt-12)):elev,distance:r,snap:cut||!!flight};
 if(picker.value==='spectator'){
   camera.mode='spectator';
   const q=elev*Math.PI/180;
   camera.eye=[x-r*Math.sin(angle)*Math.cos(q),h+r*Math.sin(q),z+r*Math.cos(angle)*Math.cos(q)];
 }
 dots.position.set(0,0,0);
 if(params.has('peakShow')&&picker.value==='spectator'){
  const ex=x-110*Math.sin(angle),ez=z+110*Math.cos(angle);
  dots.position.set(30.94,0,353.65);
  camera.eye=[ex,Math.max(5,v.grade(ex,ez)+3),ez];
  camera.target=[x+30.94,250+tilt*4,z+353.65];
  v.camera.fov=Math.max(35,Math.min(105,(canvas.clientWidth<canvas.clientHeight?80:61)*zoom));
  v.camera.updateProjectionMatrix();
 }else if(v.camera.fov!==51){v.camera.fov=51;v.camera.updateProjectionMatrix()}
 v.setCamera(camera);cut=false;
 v.render(time/1000);
 const text=pilot?picker.selectedOptions[0].text:label+'  ·  '+Math.round(d*zoom)+' m';if(note.textContent!==text)note.textContent=text;
 root.dataset.view=picker.value;root.dataset.frames=1+Number(root.dataset.frames||0);
 }catch(e){console.warn('3D lens frame',e);close(true)}
}
toggle.onclick=()=>setMode(alive?'map':picker.value);picker.onchange=()=>setMode(picker.value);
translate();
new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
try{if(parent!==window)new MutationObserver(translate).observe(parent.document.documentElement,{attributes:true,attributeFilter:['lang']})}catch{}
function sync(){
 const live=show?!!HarbourStudies.performanceFrame?.lights?.length&&HarbourStudies.performanceFrame.tone!=='pad':rescue?['searching','recovering'].includes(window.lensRescue?.phase):!!host.dataset.flying;
 if(live&&!active&&!manual&&!params.has('basic')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setMode(show?'spectator':'follow',false);
 if(!live&&active){if((!show||!manual)&&alive&&!models.some(m=>m[0]===picker.value))close();manual=false}
 active=live
}
if(show||rescue){if(parent===window)setInterval(sync,180)}
else new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['data-flying']});
if(parent===window||(!show&&!rescue))sync();
function scale(k){zoom=Math.min(6,Math.max(.25,zoom*k))}
plus.onclick=()=>scale(.8);minus.onclick=()=>scale(1.25);
for(const event of ['click','pointerdown','pointermove','pointerup','dblclick','keydown','mousedown','touchstart'])root.addEventListener(event,e=>e.stopPropagation());
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
canvas.onpointermove=e=>{if(drag){turn+=(drag[0]-e.clientX)*.33;tilt+=(e.clientY-drag[1])*.22;drag=[e.clientX,e.clientY]}};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();e.stopPropagation();scale(e.deltaY>0?1.13:.88)};
canvas.ondblclick=reset;
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();close(true)});
new ResizeObserver(()=>{if(alive){lastPose='';v.resize()}}).observe(host);
window.addEventListener('pagehide',()=>close());
if(params.has('lens')&&!alive){picker.value=models.some(m=>m[0]===params.get('lens'))?params.get('lens'):'follow';start()}
})();
