(()=>{
'use strict';
const host=document.getElementById('scene'), params=new URLSearchParams(location.search);
if(!host||!window.HarbourThree||!window.HarbourLandmarks||!window.THREE)return;
const T=window.THREE, models=HarbourLandmarks.models;
const show=params.has('showStage')||params.has('peakShow'),rescue=params.has('rescue')||params.get('place')==='rescue-year';
const zh=document.documentElement.lang.startsWith('zh'),cn=document.documentElement.lang==='zh-CN';
const root=document.createElement('div');root.id='studio';root.style.cssText='position:absolute;inset:0;z-index:90;pointer-events:none;display:block!important';
host.append(root);
const box=root.attachShadow({mode:'open'});
box.innerHTML=`<style>
*{box-sizing:border-box}canvas{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;touch-action:none;cursor:grab}
[hidden]{display:none!important}div{position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;max-width:95%;gap:4px;pointer-events:auto}
button,select,output{background:#103436f5;color:#f4f8ef;font:600 13px/1.2 system-ui;border:1px solid #b8ddd899;border-radius:8px;min-height:35px;padding:6px 10px;white-space:nowrap}button{cursor:pointer}select{min-width:62px;max-width:42vw}button:hover{background:#206369}
output{position:absolute;bottom:10px;left:10px;white-space:normal;max-width:90%;font-size:12px;min-height:0}
</style><canvas hidden></canvas><div><button id="toggle"></button><select hidden aria-label="Camera"></select><button hidden aria-label="Zoom in">+</button><button hidden aria-label="Zoom out">−</button></div><output hidden></output>`;
const canvas=box.querySelector('canvas'),picker=box.querySelector('select'),note=box.querySelector('output'),[toggle,plus,minus]=box.querySelectorAll('button');
const quality=FlightQuality.menu(()=>{lastPose='';still=0});
quality.style.cssText='position:absolute;bottom:10px;right:10px;pointer-events:auto;max-width:35%';quality.hidden=true;box.append(quality);note.style.maxWidth='55%';
if(show)box.querySelector('div').style.top='45px';
const title=zh?'3D 景觀'.replace('觀',cn?'观':'觀'):'3D lens';
toggle.textContent=title;
picker.add(new Option(zh?(cn?'跟随':'跟隨'):'Follow','follow'));
if(!show&&!rescue)for(const [k,n] of models)picker.add(new Option(n,k));
let lastPose="",lastLight,still=0;
let v,group,dots,trail,pin,alive=false,raf=0,last=0,turn=0,tilt=0,zoom=1,drag,previous;
function reset(){turn=tilt=0;zoom=1}
function close(failed=false){
 alive=false;cancelAnimationFrame(raf);root.dataset.state=failed?'fallback':'closed';
 quality.hidden=canvas.hidden=picker.hidden=plus.hidden=minus.hidden=true;toggle.textContent=title;
 note.hidden=!failed;note.textContent=failed?(zh?'使用原有地圖':'Using the original map'):'';
 if(v){for(const o of [group,dots,trail,pin])o?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});v.dispose();v=null}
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
  if(show){v.scene.background=new T.Color(0x071c32);v.scene.traverse(o=>{if(o.isLight)o.intensity*=.19;if(o.renderOrder===-9)o.visible=false});if(v.scene.fog)v.scene.fog.color.copy(v.scene.background)}
  toggle.textContent=zh?'返回':'Back';picker.hidden=show||rescue;plus.hidden=minus.hidden=note.hidden=false;
  root.dataset.models=group.children.length;root.dataset.state='ready';alive=true;draw(performance.now(),true);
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
 dots.visible=trail.visible=pin.visible=false;
 if(model){
  const [k,n,a,b,height]=model;
  x=a;z=b;h=Math.max(1,v.grade(x,z))+height*.5;d=height*1.75;heading=155;pitch=13;label=n;
 }else if(show){
  let peak=params.has('peakShow');
  [x,z]=lights?.origin|| (peak?[x,z]:HarbourStudyData.show.centre);
  h=Math.max(0,v.grade(x,z))+(peak?260:86);d=(peak?640:540)*Math.max(1,canvas.clientHeight/canvas.clientWidth);
  pitch=9;heading=peak?(lights?.bearing||0)+180:180;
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
  pin.visible=true;label=zh?'救援':'Rescue · '+(state.phase||'route');
 }else if(flight){
  x=(pose.x-50)*87;z=(pose.y-50)*58;h=Math.max(0,v.grade(x,z))+Math.max(12,pose.lift*40);d=975;heading=0;pitch=28;pin.visible=true;label=zh?'飛行':'Flight';
 }
 if(pin.visible){pin.position.set(x,h,z);pin.scale.setScalar(d*.014)}
 const key=[x,z,h,d,heading,turn,pitch,tilt,zoom,FlightQuality.rev,canvas.width,canvas.height,label].join();
 if(canvas.dataset.loading!=="true"&&lastPose===key&&lastLight===lights&&!flight&&++still>8)return;
 if(lastPose!==key||lastLight!==lights)still=0;
 lastPose=key;lastLight=lights;
 v.setCamera({mode:'orbit',target:[x,h,z],heading:heading+turn,pitch:Math.max(4,Math.min(85,pitch+tilt)),distance:d*zoom});
 v.render(time/1000);
 const text=label+'  ·  '+Math.round(d*zoom)+' m';if(note.textContent!==text)note.textContent=text;
 root.dataset.view=picker.value;root.dataset.frames=1+Number(root.dataset.frames||0);
 }catch(e){console.warn('3D lens frame',e);close(true)}
}
toggle.onclick=()=>alive?close():start();picker.onchange=reset;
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
if(params.has('lens')){picker.value=models.some(m=>m[0]===params.get('lens'))?params.get('lens'):'follow';start()}
})();
