/* Perspective insert for the fare lesson. The map owns the geography and clock. */
window.TaxiCinema = function(base) {
  const T=window.THREE, chart=window.AirportMarketMap;
  if(!T||!chart?.loadRegion||!window.HarbourAirframe||navigator.connection?.saveData||
     navigator.deviceMemory<3||matchMedia('(prefers-reduced-motion: reduce)').matches||
     new URLSearchParams(location.search).get('graphics')==='light')return;
  const panel=base.parentElement, canvas=document.createElement('canvas');
  const menu=document.createElement('div');
  let mode=1,last,grid,paint,failed=false;
  const style=document.createElement('style');
  style.textContent=`
    .flight-window.cinematic{height:clamp(207px,36svh,445px);background:#87aebb}
    .flight-window .cine-controls{position:absolute;right:7px;bottom:7px;display:flex;gap:2px;padding:3px;background:#102d3eef;border:1px solid #cedfd63b;border-radius:10px;z-index:2}
    .flight-window .cine-controls button{font:600 12px system-ui;min-height:34px;padding:4px 10px;border:none;border-radius:7px;background:none;color:white;cursor:pointer}
    .flight-window .cine-controls button[aria-pressed=true]{background:#b8f3de;color:#103638}
    .flight-window.cinematic .flight-caption{background:#0c303aee;border:1px solid #bad3cd70;border-radius:8px}
    .flight-window .interactive-flight{cursor:grab;touch-action:none;user-select:none}
    .flight-window .interactive-flight:active{cursor:grabbing}
    .flight-window .interactive-flight:focus-visible{outline:3px solid #ffcd63;outline-offset:-4px}
    .flight-window :is(.cine-reset,.cine-guide){position:absolute;left:8px;bottom:8px;background:#102d3eef;z-index:2;font:600 12px system-ui;border-radius:8px;border:1px solid #bcdac359;padding:9px 12px;min-height:36px;box-sizing:border-box;color:white}
    .flight-window .cine-reset{cursor:pointer}
    .flight-window .cine-guide{pointer-events:none;color:#e6fffa}
    @media(max-width:480px){
      .flight-window :is(.cine-reset,.cine-guide){left:4px;bottom:5px;font-size:11px;padding:9px 7px}
      .flight-window .cine-controls{right:4px;bottom:4px}
      .flight-window .cine-controls button{min-height:33px;padding:4px 8px}
    }
  `;
  document.head.append(style);
  menu.className='cine-controls';
  canvas.style.cssText='position:absolute;inset:0;display:none';
  canvas.setAttribute('aria-hidden','true');base.after(canvas);panel.append(menu);
  menu.hidden=true;menu.style.display='none';
  let labels='',active=-1;
  const buttons=[0,1,2].map(i=>{
    const b=document.createElement('button');b.type='button';menu.append(b);
    b.onclick=()=>{if(mode===i)return;mode=i;if(last)(draw.refresh||draw)(...last)};
    return b
  });
  function disable(){
    if(failed)return;
    failed=true;menu.remove();canvas.remove();guide.remove();reset.remove();panel.classList.remove('cinematic');
    if(paint)paint.dispose();
    panel.dispatchEvent(new Event('taxi-light-view'));
    if(last&&!panel.hidden&&draw.refresh)draw.refresh(...last);
  }
  canvas.addEventListener('webglcontextlost',disable,{once:true});
  chart.loadRegion().then(g=>{grid=g;if(last&&!panel.hidden)draw(...last)},disable);
  function draw(...args){
    last=args;
    if(failed||!grid)return false;
    try{
      paint??=build();
      const l=document.documentElement.lang;
      const shown=args[0].showcase?1:mode;
      if(labels!==l||active!==shown){
        labels=l;active=shown;
        menu.hidden=false;menu.style.display='';
        const words=l==='zh-HK'?['2D','追蹤','駕駛艙']:l.startsWith('zh')?['2D','跟随','驾驶舱']:['2D','Follow','Pilot'];
        buttons.forEach((b,i)=>{if(b.textContent!==words[i])b.textContent=words[i];b.setAttribute('aria-pressed',String(shown===i))});
        panel.classList.toggle('cinematic',!!shown);
        canvas.style.display=shown?'block':'none';
      }
      orbitControls(l);
      if(!shown)return false;
      paint(...args);return true
    }catch(error){console.warn('Flight view unavailable',error);disable();return false}
  }

  // Drag the Follow camera in the expanded view. Only user input offsets
  // the shot, so the camera, water and airframe all freeze when paused.
  const orbit={angle:0,tilt:0,zoom:1};
  const contacts=new Map();
  let pending=0,orbitUI='',expanded=false;
  const guide=document.createElement('span'),reset=document.createElement('button');
  reset.type='button';guide.className='cine-guide';reset.className='cine-reset';
  guide.hidden=reset.hidden=true;panel.append(guide,reset);
  function refresh(){
    if(!pending)pending=requestAnimationFrame(()=>{
      pending=0;
      if(last&&!failed&&!panel.hidden)draw(...last);
    })
  }
  function centre(){
    orbit.angle=orbit.tilt=0;orbit.zoom=1;
  }
  function resetCamera(){
    centre();canvas.focus({preventScroll:true});refresh();
  }
  function orbitControls(l){
    const open=mode===1 && !!panel.closest('dialog[open]');
    const moved=orbit.angle!==0||orbit.tilt!==0||orbit.zoom!==1;
    const key=l+open+moved;
    if(orbitUI===key)return;
    orbitUI=key;expanded=open;
    canvas.classList.toggle('interactive-flight',open);
    guide.hidden=!open||moved;reset.hidden=!open||!moved;
    if(!open){
      centre();contacts.clear();
      canvas.removeAttribute('tabindex');canvas.removeAttribute('aria-label');
      canvas.removeAttribute('role');canvas.setAttribute('aria-hidden','true');
      return
    }
    const index=l==='zh-HK'?1:l.startsWith('zh')?2:0;
    guide.textContent=['Drag to orbit','拖曳環視','拖动环视'][index];
    reset.textContent=['Reset view','重設視角','重置视角'][index];
    canvas.removeAttribute('aria-hidden');canvas.tabIndex=0;canvas.setAttribute('role','group');
    canvas.setAttribute('aria-label',[
      'Flight camera. Drag or use arrow keys to orbit. Pinch, scroll or press plus and minus to zoom. Home resets the view.',
      '飛行鏡頭。拖曳或按方向鍵環視，雙指、滾輪或加減鍵縮放，Home 鍵重設視角。',
      '飞行镜头。拖动或按方向键环视，双指、滚轮或加减键缩放，Home 键重置视角。'
    ][index]);
  }
  function adjust(dx,dy,dz=0){
    orbit.angle=(orbit.angle+dx)%(2*Math.PI);
    orbit.tilt=Math.max(-.64,Math.min(1.04,orbit.tilt+dy));
    orbit.zoom=Math.max(.79,Math.min(2.28,orbit.zoom*Math.exp(dz)));
    refresh();
  }
  reset.onclick=resetCamera;
  canvas.addEventListener('pointerdown',e=>{
    if(!expanded||e.button!==0||contacts.size===2)return;
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({preventScroll:true});
  });
  for(const event of ['lostpointercapture','pointercancel','pointerup'])
    canvas.addEventListener(event,e=>contacts.delete(e.pointerId));
  canvas.addEventListener('pointermove',e=>{
    const previous=contacts.get(e.pointerId);
    if(!expanded||!previous)return;
    if(contacts.size===2){
      const [a,b]=contacts.values(),other=a===previous?b:a;
      const old=Math.hypot(previous.x-other.x,previous.y-other.y);
      const now=Math.hypot(e.clientX-other.x,e.clientY-other.y);
      if(old>6 && now>6)adjust(0,0,Math.log(old/now));
    }else{
      adjust((e.clientX-previous.x)*4.9/panel.clientWidth,(e.clientY-previous.y)*1.65/panel.clientHeight);
    }
    previous.x=e.clientX;previous.y=e.clientY;
  });
  canvas.addEventListener('wheel',e=>{
    if(!expanded||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    adjust(0,0,Math.sign(e.deltaY)*Math.min(.13,Math.abs(e.deltaY)*(e.deltaMode?.043:.0012)));
  },{passive:false});
  canvas.addEventListener('dblclick',()=>{if(expanded)resetCamera()});
  canvas.addEventListener('keydown',e=>{
    if(!expanded||e.ctrlKey||e.altKey||e.metaKey)return;
    switch(e.key){
      case 'ArrowLeft':adjust(-.16,0);break;
      case 'ArrowRight':adjust(.16,0);break;
      case 'ArrowUp':adjust(0,.095);break;
      case 'ArrowDown':adjust(0,-.095);break;
      case '=':case '+':adjust(0,0,-.09);break;
      case '-':adjust(0,0,.09);break;
      case 'Home':resetCamera();break;
      default:return
    }
    e.preventDefault();
  });
  return draw;
  function build(){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.025,5500);
    const V=(x,y,z)=>new T.Vector3(x,y,z), tau=2*Math.PI;
    // A distant terrain pass and a short-range aircraft pass each have a tight
    // depth interval. This avoids a depth precision trade-off at roof level.
    renderer.autoClear=false;
    const nearScene=new T.Scene(), nearCam=new T.PerspectiveCamera(46,1,.025,12);
    const sky=0xd8e9e7;
    scene.fog=new T.FogExp2(sky,.00114);
    for(const layer of [scene,nearScene]){
      const sun=new T.DirectionalLight(0xffdfb4,2.25);sun.position.set(-4,6,3);
      layer.add(sun,new T.HemisphereLight(0xe9f8ff,0x94a3ad,1.75));
    }
    const rim=new T.DirectionalLight(0xd7f5ff,1.35);
    rim.position.set(3,2,-5);nearScene.add(rim);
    // Deterministic cloud noise, generated once and shared by all views.
    const pixels=new Uint8Array(128*128*4);
    let seed=905;
    for(let i=0;i<pixels.length;i+=4){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      pixels[i]=seed>>>24;pixels[i+3]=255;
    }
    const noise=new T.DataTexture(pixels,128,128);
    noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter;
    noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true;
    const skyDome=new T.Mesh(new T.SphereGeometry(4200,32,18),new T.ShaderMaterial({
      uniforms:{clouds:{value:noise}},side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 ray;
      void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 ray;uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(ray);
        float high=max(0.,d.y);
        vec3 c=mix(vec3(.85,.916,.905),vec3(.22,.55,.77),smoothstep(-.02,.59,sqrt(high)*.78));
        vec2 q=.024*d.xz/(high+.047);
        float n=texture2D(clouds,q).r*.53+texture2D(clouds,q*2.13).r*.28+texture2D(clouds,q*4.52).r*.13+texture2D(clouds,q*8.91).r*.06;
        float veil=smoothstep(.47,.77,n)*smoothstep(.02,.14,high)*.53;
        c=mix(c,vec3(1.,.98,.935),veil);
        float sun=max(0.,dot(d,normalize(vec3(-.8,.37,.6))));
        c+=vec3(.18,.105,.045)*pow(sun,7.)+vec3(.58,.41,.21)*pow(sun,164.);
        gl_FragColor=vec4(c,1.);
      }`
    }));
    skyDome.renderOrder=20;scene.add(skyDome);
    const material=color=>new T.MeshStandardMaterial({color,roughness:.54,metalness:.12});
    function mesh(parent,geo,mat,x=0,y=0,z=0){
      const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o
    }
    const box=new T.BoxGeometry(), craft=new T.Group();nearScene.add(craft);
    const unit=.095;
    // Replace the fixed boarding-side porthole with the glass on the sliding
    // door. Pick it by its position in the shared model, not by face numbers.
    function openingFree(vertices,indices){
      const fixed=i=>vertices[3*i]>-9 && vertices[3*i]<5 && vertices[3*i+2]>11;
      const result=[];
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j],b=indices[j+1],c=indices[j+2];
        if(!(fixed(a)&&fixed(b)&&fixed(c)))result.push(a,b,c);
      }
      return result;
    }
    // Reflections move with the camera and bearing without a second scene
    // capture. Use the same sky and sun direction as the world pass.
    const glazing=new T.ShaderMaterial({
      side:T.DoubleSide,
      vertexShader:`varying vec3 vPoint;varying vec3 vNormal;
        void main(){
          vPoint=(modelMatrix*vec4(position,1.)).xyz;
          vNormal=mat3(modelMatrix)*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 vPoint;varying vec3 vNormal;
        void main(){
          vec3 eye=normalize(cameraPosition-vPoint);
          vec3 n=normalize(vNormal);
          vec3 r=reflect(-eye,n);
          float horizon=smoothstep(-.18,.09,r.y);
          float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.);
          vec3 tint=mix(vec3(.035,.171,.216),vec3(.177,.404,.522),horizon);
          tint+=vec3(.18,.21,.22)*exp(-12.*abs(r.y-.095));
          tint+=vec3(.55,.54,.45)*pow(max(dot(r,normalize(vec3(-.8,.37,.6))),0.),52.);
          gl_FragColor=vec4(mix(tint,vec3(.41,.72,.8),.47*rim),1.);
        }`
    });
    for(const [key,[color,vertices,indices]] of Object.entries(HarbourAirframe)){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(key==='glass'||key==='light'?openingFree(vertices,indices):indices);
      g.computeVertexNormals();
      const m=key==='glass'?glazing:material('#'+color);m.side=T.DoubleSide;
      if(key==='green'||key==='red'||key==='light'){
        m.emissive.copy(m.color);m.emissiveIntensity=.6
      }
      mesh(craft,g,m)
    }
    craft.scale.setScalar(unit);
    const smallBox=(parent,mat,x,y,z,w,h,d)=>{
      const o=mesh(parent,box,mat,x,y,z);o.scale.set(w,h,d);return o;
    };
    const blade=new T.MeshBasicMaterial({color:0x152936,transparent:true,depthWrite:false});
    const tips=new T.MeshBasicMaterial({color:0xffbd59,transparent:true,depthWrite:false});
    const hubs=[],dark=material(0x142831);
    const foil=material(0xdee6df),seal=material(0x144256);
    const stripe=material(0xff8a32);
    function canvasMap(width,height,draw) {
      const c=document.createElement('canvas');c.width=width;c.height=height;
      draw(c.getContext('2d'));
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      return map;
    }
    // An annular sweep replaces individual blades above the sampling limit.
    const sweep=canvasMap(128,128,ctx=>{
      const g=ctx.createRadialGradient(64,64,0,64,64,64);
      for(const [at,v] of [[0,'#11263100'],[.14,'#143444aa'],[.37,'#30485869'],[.81,'#b1dad947'],[.95,'#ffe1ae70'],[.97,'#fff7d7a3'],[1,'#ffda9800']])g.addColorStop(at,v);
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    });
    const disc=new T.MeshBasicMaterial({map:sweep,transparent:true,side:T.DoubleSide,depthWrite:false});
    for(const x of [-42,36])for(const z of [-34,34]){
      const h=new T.Group();craft.add(h);h.position.set(x,28,z);hubs.push(h);
      smallBox(h,blade,0,0,0,39,1,2.1);
      for(const sign of [-1,1])smallBox(h,tips,20*sign,0,0,1.7,1,2.1);
      const swept=mesh(craft,new T.PlaneGeometry(42,42),disc,x,28,z);
      swept.rotation.x=-Math.PI/2;
    }
    // Curved panels follow the two sections of the cabin and its lower trim.
    // A raised plug door slides over the aft window before the step extends.
    function skinPanel(parent,mat,x,y,w,h,corner,lift){
      const geo=new T.PlaneGeometry(w,h,12,22), pos=geo.attributes.position;
      const skin=(a,b)=>Math.sqrt(Math.max(0,1-a*a-b*b));
      for(let i=0;i<pos.count;i++){
        const v=pos.getY(i),cut=Math.max(0,Math.abs(v)-h/2+corner);
        const radius=Math.sqrt(Math.max(0,corner*corner-cut*cut));
        const px=x+pos.getX(i)*(1-(corner-radius)*2/w),py=y+v;
        const z=Math.max(15*skin(px/39,(py-2)/16),
          15.25*skin((px+1)/38,(py-4)/14.4),15.15*skin(px/38,(py+2)/11));
        pos.setXYZ(i,px,py,z+lift);
      }
      geo.computeVertexNormals();
      return mesh(parent,geo,mat)
    }
    const opening=skinPanel(craft,dark,-2,1.76,14.4,21.1,3.1,.24);
    const door=new T.Group();craft.add(door);
    const rubber=material(0x1a4350);
    skinPanel(door,rubber,-2,1.76,14.5,21.3,3.05,.42);
    skinPanel(door,foil,-2,1.76,13.98,20.78,2.84,.54);
    skinPanel(door,rubber,-2,6,11.7,10.4,3.9,.69);
    skinPanel(door,glazing,-2,6,10.86,9.55,3.45,.84);
    skinPanel(door,stripe,-2,-5.58,13.62,4.14,.85,.92);
    skinPanel(door,dark,1.9,-1.17,3.3,.95,.4,.8);
    skinPanel(door,foil,1.9,-.99,2.76,.23,.1,.96);
    const step=smallBox(craft,seal,-2,-12,18,12.5,1.4,7);
    const sill=smallBox(craft,stripe,-2,-11.21,21,12.5,.46,.83);
    const beacon=new T.MeshBasicMaterial({color:0xffefd5});
    const lampImage=canvasMap(64,64,c=>{
      const light=c.createRadialGradient(32,32,0,32,32,32);
      for(const [offset,color] of [[0,'#fffbe3'],[.18,'#fff5c9c9'],[.41,'#f8ffe753'],[1,'#edffff00']])light.addColorStop(offset,color);
      c.fillStyle=light;c.fillRect(0,0,64,64);
    });
    const halo=new T.SpriteMaterial({map:lampImage,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    for(const z of [-5,5]){
      mesh(craft,new T.SphereGeometry(1.5,8,6),beacon,37,4,z);
      const light=new T.Sprite(halo);
      light.position.set(38.5,4,z);light.scale.setScalar(9.5);
      craft.add(light);
    }
    const n=grid.n, geo=new T.PlaneGeometry(grid.width/20,grid.width/20,n-1,n-1);
    geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position;
    // The fine local terrain owns the ground inside each airport. Keep
    // the coarser estuary mesh below the streets and taxiways, with a
    // shoulder around the edges, so it cannot poke through the new hills.
    const localFrames=window.TaxiDistricts?[
      [-63176,31510,-5200,-3500,2000,3500],
      [-41249,-22669,-4700,-5500,5300,4400],
      [-29840,13637,-4200,-2800,5000,4000]
    ]:[];
    // Reuse the overview beyond each airport, including the bridge to
    // Lantau. Blend into the estuary at the edge of its coverage. Textures
    // get uploaded only for the two endpoints selected for this flight.
    const fringeMaps=new Map(),fringes=localFrames.map(([x,z],i)=>{
      const code=['MFM','SZX','HKG'][i],tile=window.TaxiDistricts.fringe?.(T,code);
      return tile?{tile,x,z,code}:null;
    }).filter(Boolean);
    function useTile(code,tex,frame){
      const area=fringes.find(a=>a.code===code);
      if(!area)return;
      let map=fringeMaps.get(code);
      if(!map){
        map=new T.CanvasTexture(area.tile.view().art);map.flipY=false;
        fringeMaps.set(code,map);
      }
      tex.value=map;frame.value.set(area.x/20,area.z/20,10/area.tile.limit);
    }
    function edgeDistance(x,z){
      let d=Infinity;
      for(const [cx,cz,l,n,r,b] of localFrames)d=Math.min(d,Math.max(l-x+cx,x-cx-r,n-z+cz,z-cz-b));
      return d;
    }
    for(let i=0;i<pos.count;i++){
      const x=grid.left+grid.width/2+pos.getX(i)*20;
      const z=grid.top+grid.width/2+pos.getZ(i)*20;
      const f=T.MathUtils.smoothstep(edgeDistance(x,z),500,1320);
      let height=grid.samples[i]*grid.heightStep;
      for(const a of fringes)height=a.tile.height(x-a.x,z-a.z,height);
      pos.setY(i,Math.max(.35,f*height/20));
    }
    geo.computeVertexNormals();
    const land=new T.CanvasTexture(grid.texture);land.colorSpace=T.SRGBColorSpace;
    // Long, low-contrast swells remain legible at the compressed cruise speed.
    // Mipmapped noise replaces tiny periodic crests that alias under movement.
    // The original 100 m land-cover colours still decide which parts are
    // built up. A low-contrast, mipmapped texture adds scale on close passes.
    const blocks=canvasMap(512,512,c=>{
      let state=327;
      const rand=()=>{state=Math.imul(state,16807)>>>0;return state/4294967296};
      c.fillStyle='#8c9f9c';c.fillRect(0,0,512,512);
      for(let x=0;x<512;x+=64)for(let z=0;z<512;z+=64){
        c.fillStyle=rand()<.2?'#94b493':'#c5c8bd';c.fillRect(x+3,z+3,58,58);
        for(let i=x+7;i<x+59;i+=16)for(let j=z+6;j<z+59;j+=23){
          const w=6+rand()*7,h=7+rand()*8;
          if(rand()<.09)continue;
          c.fillStyle='rgba(35,60,65,.36)';c.fillRect(i+2,j-3,w,h);
          c.fillStyle=['#c9cbc9','#ebedde','#b2c5c4','#ded2b7'][Math.floor(rand()*4)];
          c.fillRect(i,j,w,h);
        }
      }
    });
    blocks.wrapS=blocks.wrapT=T.RepeatWrapping;
    const water=new T.ShaderMaterial({
      uniforms:{time:{value:0},grain:{value:noise},shore:{value:land},blocks:{value:blocks},
        homeMap:{value:land},awayMap:{value:land},homeArea:{value:new T.Vector3()},awayArea:{value:new T.Vector3()},
        region:{value:new T.Vector3(grid.left/20,grid.top/20,20/grid.width)}},
      vertexShader:`varying vec3 p;varying vec3 rise;
        void main(){rise=normal;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec3 p;varying vec3 rise;uniform sampler2D blocks;uniform float time;uniform sampler2D grain;
        uniform sampler2D shore,homeMap,awayMap;uniform vec3 region,homeArea,awayArea;
        vec3 district(vec3 farColor,vec3 sea,vec3 zone,sampler2D chart,float cloud){
          if(zone.z<=0.)return farColor;
          vec2 uv=(p.xz-zone.xy)*zone.z;
          float edge=2.*max(abs(uv.x),abs(uv.y));
          if(edge>=.97)return farColor;
          vec4 surface=texture2D(chart,.5+uv);
          float normalLight=.81+.25*max(0.,dot(normalize(rise),normalize(vec3(-.44,.72,.49))));
          vec3 area=surface.rgb*normalLight*(.945+.107*cloud);
          vec3 nearColor=mix(sea,area,smoothstep(.12,.88,surface.a));
          return mix(nearColor,farColor,smoothstep(.72,.97,edge));
        }
        void main(){
          vec3 eye=normalize(cameraPosition-p);
          float d=length(cameraPosition-p);
          vec2 q=p.xz+vec2(.2,-.1)*time;
          vec2 r=mat2(.88,.47,-.47,.88)*q;
          float cloud=texture2D(grain,q*.00007).r;
          float tide=texture2D(grain,r*vec2(.00028,.00072)).r;
          float ripples=texture2D(grain,(q+4.*tide)*vec2(.0017,.0046)).r-.5;
          float detail=(1.-smoothstep(8.,160.,d))*(1.-smoothstep(6.,30.,cameraPosition.y));
          float fresnel=pow(1.-abs(eye.y),3.);
          vec3 deep=mix(vec3(.045,.376,.449),vec3(.086,.535,.558),.62*cloud+.38*tide);
          vec3 sea=mix(deep,vec3(.55,.794,.842),fresnel);
          float alignment=clamp(dot(eye.xz,vec2(.8,-.6)),0.,1.);
          float sun=alignment*alignment;sun*=sun;sun*=sun;
          sea+=vec3(1.,.9,.65)*sun*(.077+.065*tide+.095*detail*ripples);
          sea+=ripples*(.006+.062*detail);
          // Terrain samples are coarser than the land-cover image. Keep low
          // islands visible where the relief grid rounds the coast to zero.
          vec2 uv=(p.xz-region.xy)*region.z;
          vec3 rgb=texture2D(shore,vec2(uv.x,1.-uv.y)).rgb;
          float bay=smoothstep(.045,.175,min(rgb.g,rgb.b)-rgb.r);
          vec3 raw=sqrt(rgb);
          vec3 town=sqrt(texture2D(blocks,r*.0075).rgb);
          float built=smoothstep(.60,.76,raw.r)*(1.-smoothstep(.01,.08,raw.g-raw.r));
          vec3 coast=mix(raw*vec3(.88,.94,.903),town,.72*built);
          coast*=.76+.32*max(0.,dot(normalize(rise),normalize(vec3(-.44,.72,.49))));
          coast*=.93+.108*tide+.05*ripples;
          coast=mix(coast,vec3(.29,.5,.36),smoothstep(2.,20.,p.y)*.51);
          vec3 color=mix(coast,sea,bay);
          color=district(color,sea,homeArea,homeMap,cloud);
          color=district(color,sea,awayArea,awayMap,cloud);
          gl_FragColor=vec4(mix(color,vec3(.85,.916,.905),smoothstep(65.,1420.,d)),1.);
        }`
    });
    // A single continuous surface prevents seams or z-fighting between sea
    // and ground at the edges of the older, coarser elevation triangles.
    mesh(scene,geo,water,(grid.left+grid.width/2)/20,0,(grid.top+grid.width/2)/20);
    // A single set of mipmapped finishes keeps pavement joints, roofs and
    // windows rooted to the ground as the camera crosses each airport.
    const finishes=canvasMap(1024,1024,c=>{
      let seed=35769;
      function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
      c.fillStyle='#fff';c.fillRect(0,0,1024,1024);
      function slabs(y,h,step){
        for(let row=0;row<h;row+=step)for(let x=0;x<1024;x+=step){
          const v=240+Math.floor(15*random());
          c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(x,y+row,step,step);
        }
        c.fillStyle='#626a7538';
        for(let x=0;x<1024;x+=step)c.fillRect(x,y,1.5,h);
        for(let row=0;row<h;row+=step)c.fillRect(0,y+row,1024,1.5);
      }
      // Apron at a parked jet, including the jet's soft footprint.
      slabs(24,192,24);
      c.save();c.translate(110,120);
      c.fillStyle='#3148575e';c.fillRect(17,-96,17,54);
      c.fillRect(-56,-74,15,50);c.fillRect(69,-67,15,46);
      c.translate(6,-4);c.scale(2.7,2.55);
      const airliner=new Path2D('M0 -27Q4 -26 4 -15V-6L27 5V9L4 4L3 18L11 23V26L1 24L0 27L-1 24L-11 26V23L-3 18L-4 4L-27 9V5L-4 -6V-15Q-4 -26 0 -27');
      c.fillStyle='#38506772';c.shadowColor='#40566b99';c.shadowBlur=7;c.fill(airliner);
      c.restore();
      // Mown and weathered turf. Use broad, barely contrasting bands.
      c.fillStyle='#f6f6ed';c.fillRect(0,232,1024,352);
      for(let x=0;x<1024;x+=32){
        c.fillStyle=x%64?'#93a1820e':'#ffffff5c';c.fillRect(x,232,32,352);
      }
      for(let i=0;i<4700;i++){
        const x=random()*1024,y=232+random()*350;
        c.fillStyle=i%2?'#284a3215':'#e4e6ae24';
        c.beginPath();c.ellipse(x,y,1.5+random()*10,.2+random()*1.4,0,0,Math.PI*2);c.fill();
      }
      slabs(600,128,32);
      // Rows of glazing alternate opaque spandrels and sky reflections.
      const glass=c.createLinearGradient(0,744,0,932);
      glass.addColorStop(0,'#ffffff');glass.addColorStop(.52,'#d9e5ea');glass.addColorStop(1,'#859197');
      c.fillStyle=glass;c.fillRect(0,744,1024,188);
      for(let j=0;j<15;j++)for(let i=0;i<64;i++){
        const x=i*16,y=747+12*j;
        c.fillStyle=random()<.21?'#f5f4f385':random()<.45?'#2d465653':'#243b4a28';
        c.fillRect(x+1,y,14,8.5);
      }
      c.fillStyle='#ffffff7e';
      for(let x=0;x<1024;x+=96)c.fillRect(x,744,2,188);
      // Terminal glass and mullions. Texture filtering replaces thousands
      // of thin bars that used to flash when a gate passed behind the rotor.
      const pane=c.createLinearGradient(0,952,0,1016);
      pane.addColorStop(0,'#9dbcc6');pane.addColorStop(.31,'#70aaba');
      pane.addColorStop(.56,'#346984');pane.addColorStop(1,'#2e5062');
      c.fillStyle=pane;c.fillRect(0,952,1024,64);
      for(let x=0;x<1024;x+=16){
        if(random()<.47){c.fillStyle='#c7f8ff23';c.fillRect(x,953,15,62)}
        c.fillStyle=x%64?'#22364655':'#dae2df';c.fillRect(x,952,x%64?1.7:6,64);
      }
      c.fillStyle='#e5fff2bc';c.fillRect(0,973,1024,1.2);
      c.fillStyle='#1432407b';c.fillRect(0,996,1024,4);
      // Rooflights on the smaller outbuildings.
      c.fillStyle='#f9faf9';c.fillRect(252,28,752,182);
      for(let x=258;x<1000;x+=24){
        c.fillStyle='#d9e3e1';c.fillRect(x,28,2,182);
        if(x%96===18){c.fillStyle='#b5cdd2';c.fillRect(x,52,16,135)}
      }
    });
    finishes.flipY=false;finishes.wrapS=T.RepeatWrapping;
    finishes.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    const districts=window.TaxiDistricts?.(T,scene,.05,1,{paintDeck:true,finishes});
    // Illustrative maritime traffic. These tracks, including the wakes, stay
    // on the water in the offline land-cover map for both scheduled trips.
    // Midpoint x/z, bearing in radians, speed in map units/minute and model.
    const lanes=[
      [-1889.5,741.8,4.1,3.2,1],[-2062.6,827.8,4.06,4.8,2],[-2204.1,933.2,7.16,2.9,0],
      [-2408.8,983.9,3.98,4.8,1],[-2571.4,1025.9,3.95,4.8,2],[-2607,1214,7.05,8.5,0],
      [-2786.4,1150.7,3.89,4.8,1],[-2914,1277.9,3.86,4.8,2],[-3026.7,1366.8,6.97,2.9,0],
      [-3143.1,1453.8,3.8,3.2,1],[-1894.5,991.9,5.38,4.8,1],[-1984.1,1184.5,5.44,4.8,2],
      [-2227.7,1047.9,7.07,8.5,0],[-2209.6,1336.6,3.99,3.2,1],[-2490.8,1373.7,5.63,4.8,2],
      [-2580.7,1361.6,7.25,2.9,0],[-2619.2,1445.6,4.14,3.2,1],[-2771.1,1550.1,4.19,4.8,2],
      [-2998,1431.3,7.39,2.9,0],[-3078.2,1599.1,4.29,4.8,1],
      [-1475.1,423.6,-2.88,4.8,1],[-1533.1,331.4,-.93,1.6,2],[-1638.7,248.3,2.6,2.9,0],
      [-1480.4,54.6,-.57,4.8,1],[-1459.7,-192.5,-.62,3.2,2],[-1752.7,-289.6,1.29,8.5,0],
      [-1899.1,-470.8,-.72,3.2,1],[-1887.1,-726.3,-1.93,1.6,2],[-1746.9,560,-.89,4.8,1],
      [-1608.6,333.1,-1.27,3.2,2],[-1754.3,186.8,-.06,2.9,0],[-1853,25,-.72,1.6,1],
      [-1909.9,-71.7,-.67,4.8,2],[-1889.3,-268.3,2.53,2.9,0],[-1979.4,-369,-.56,3.2,1],
      [-2069,-479.8,-.51,4.8,2],[-2118.7,-746.7,.3,8.5,0],[-2079.9,-871.5,-.38,1.6,1]
    ];
    // A single instanced draw per silhouette instead of one object per crate.
    function trafficBatch(geometry,material){
      const batch=new T.InstancedMesh(geometry,material,lanes.length);
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.frustumCulled=false;scene.add(batch);return batch;
    }
    function vessel(type){
      const points=[],colors=[], white=0xe4e6da, hull=type===1?0x284458:0x8e4837;
      function panel(a,b,c,d,color,light){
        const col=new T.Color(color).multiplyScalar(light);
        for(const v of (c===d?[a,b,c]:[a,b,c,a,c,d])){
          points.push(...v);colors.push(col.r,col.g,col.b);
        }
      }
      function deck(x,y,w,h,d,color,bow=0,z=0){
        function rim(k){
          const r=x+w/2,l=x-w/2;
          const loop=[[l,k,z-d/2],[r-bow,k,z-d/2],[r-bow,k,z+d/2],[l,k,z+d/2]];
          if(bow)loop.splice(2,0,[r,k,z]);
          return loop;
        }
        const lo=rim(y),hi=rim(y+h);
        for(let j=0;j<lo.length;j++){
          const n=(j+1)%lo.length;
          panel(lo[j],lo[n],hi[n],hi[j],color,[.5,.68,1,.6,.48][j]);
        }
        panel(hi[0],hi[1],hi.at(-2),hi.at(-1),color,1);
        if(bow)panel(hi[1],hi[2],hi[3],hi[3],color,1)
      }
      if(type===0){
        deck(0,-.04,4,.31,.97,0x1d495e,.75);
        deck(-.1,.27,3.35,.27,.88,white,.55);
        deck(-.11,.54,2.45,.17,.72,0x27607d,.29);
        deck(-.12,.71,2.54,.075,.78,white,.37);
        deck(-.5,.79,.91,.1,.37,0xe0a43d);
      }else{
        deck(0,-.06,11,.65,1.89,hull,1.2);
        deck(-.3,.59,9.95,.12,1.87,0x909382,.69);
        deck(-4.29,.71,1.19,1,1.61,white);
        deck(-4.27,1.71,1.22,.22,1.73,0x335363);
        deck(-4.27,1.93,1.36,.13,1.79,white);
        deck(-4.77,2.06,.3,.23,.52,0xaf5a37);
        const containers=[0x316777,0xa9553e,0xd39a55,0x2c6565,0xb8b6a5];
        for(let i=0;i<6;i++)for(let j=0;j<2;j++){
          const n=i*2+j+type;
          deck(-2.9+i*1.25,.71,1.17,.43+.24*(n%3),.78,containers[(n*type)%5],0,j*.86-.43);
        }
      }
      const body=new T.BufferGeometry();
      body.setAttribute('position',new T.Float32BufferAttribute(points,3));
      body.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      return trafficBatch(body,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    const foam=canvasMap(256,128,c=>{
      const wash=c.createLinearGradient(0,0,256,0);
      for(const [at,col] of [[0,'#beece200'],[.45,'#abe5d944'],[.87,'#dbffffae'],[1,'#ffffff00']])wash.addColorStop(at,col);
      c.fillStyle=wash;
      c.translate(0,64);
      for(let i=0;i<2;i++){
        c.beginPath();c.moveTo(252,0);c.quadraticCurveTo(183,18,0,62);
        c.lineTo(2,44);c.lineTo(208,5);c.lineTo(0,11);
        c.lineTo(0,0);c.fill();c.scale(1,-1);
      }
    });
    const fleets=[0,1,2].map(vessel);
    const wakes=trafficBatch(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map:foam,transparent:true,opacity:.75,depthWrite:false}));
    const boat=new T.Object3D();
    function shipTraffic(t,p){
      for(const group of fleets)group.count=0;
      wakes.count=0;
      for(const [x,z,yaw,speed,type] of lanes){
        const dx=Math.cos(yaw),dz=Math.sin(yaw);
        const step=speed*T.MathUtils.clamp(t-36,-29,31);
        const u=x+step*dx,v=z+step*dz;
        if((p.x-u)**2+(p.z-v)**2>1750*1750)continue;
        boat.position.set(u,.35,v);boat.rotation.y=-yaw;
        boat.scale.setScalar(1);boat.updateMatrix();
        const fleet=fleets[type];
        fleet.setMatrixAt(fleet.count++,boat.matrix);
        const length=type?24:18;
        boat.position.set(u-7.5*dx,.395,v-7.5*dz);
        boat.scale.set(length,1,type?12:8);boat.updateMatrix();
        wakes.setMatrixAt(wakes.count++,boat.matrix);
      }
      for(const batch of fleets)batch.instanceMatrix.needsUpdate=true;
      wakes.instanceMatrix.needsUpdate=true;
    }
    const padMaps=[],padImages={};
    function paintDeck(code){
      const angle=districts[code].userData.deckAngle;
      if(angle==null)return;
      // One mipmapped surface for the rail markings, wayfinding and lights.
      const image=canvasMap(1000,840,c=>{
        c.translate(500,420);
        c.fillStyle='#334851';c.fillRect(-500,-420,1000,840);
        c.strokeStyle='#253c45';c.lineWidth=1.5;
        for(let i=-500;i<=500;i+=50){c.beginPath();c.moveTo(i,-420);c.lineTo(i,420);c.stroke()}
        for(let j=-420;j<=420;j+=50){c.beginPath();c.moveTo(-500,j);c.lineTo(500,j);c.stroke()}
        function circle(r,width,color,dash=[]){
          c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);
          c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.setLineDash([]);
        }
        circle(316,63,'#233a45');
        circle(346,8,'#f3f3dd');circle(280,5,'#eff2df',[19.56,9.78]);
        circle(215,9,'#efb85f');circle(235,1.6,'#edb36a');
        c.fillStyle='#f4f5e8';
        for(const sign of [-1,1])c.fillRect(sign*52-10,-83,20,166);
        c.fillRect(-53,-10,106,20);
        for(let i=0;i<4;i++){
          c.fillStyle='#faa94b';
          c.beginPath();c.moveTo(0,-298);c.lineTo(-15,-326);c.lineTo(15,-326);c.closePath();c.fill();
          c.fillRect(-2,-267,4,27);
          c.rotate(Math.PI/2)
        }
        c.textAlign='center';c.textBaseline='middle';c.font='bold 43px sans-serif';
        for(let i=0;i<2;i++){
          c.fillStyle='#d4e1dd';c.fillText(code,0,152);
          c.fillStyle='#f3bd59';c.fillRect(-92,181,184,4);
          c.rotate(Math.PI);
        }
        c.strokeStyle='#c5d4c9';c.lineWidth=4;c.strokeRect(-489,-409,978,818);
        for(const sign of [-1,1]){
          c.fillStyle='#eeb65b';c.fillRect(412*sign-32,-61,64,5);
          c.fillRect(412*sign-32,-188,64,5);
          c.fillStyle='#a4d6cc';
          for(let j=0;j<7;j++)c.fillRect(sign*415-23,99+j*16,46,5)
        }
      });
      image.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      padMaps.push(image);padImages[code]=image.image;
      const surface=mesh(places[code],new T.PlaneGeometry(5,4.2),new T.MeshBasicMaterial({map:image}));
      surface.rotation.order='YXZ';surface.rotation.y=-angle;surface.rotation.x=-Math.PI/2;
    }
    const places={},ice=material(0xf5fff5),gold=material(0xffbb43),steel=material(0x426070);
    const flat=(p,g,m,y)=>{const o=mesh(p,g,m,0,y,0);o.rotation.x=-Math.PI/2;return o};
    const dummy=new T.Object3D();
    const buildings=new T.InstancedMesh(box,material(0xffffff),360);
    scene.add(buildings);
    let count=0;
    const padHeight=code=>{const a=chart.airports[code];return chart.elevation(grid,a.x,a.z)/20+6};
    for(const [code,a] of Object.entries(chart.airports)){
      const pad=new T.Group();scene.add(pad);places[code]=pad;
      pad.position.set(a.x/20,padHeight(code),a.z/20);
      const roof=districts?.[code]?.userData.roof;
      if(roof){
        pad.position.set((a.x+roof[0])/20,(roof[1]+.105)/20,(a.z+roof[2])/20);
        paintDeck(code);
        continue;
      }
      mesh(pad,new T.CylinderGeometry(14,12,2,48),steel,0,-1,0);
      mesh(pad,new T.CylinderGeometry(8,9,15,24),dark,0,-9,0);
      flat(pad,new T.RingGeometry(12,12.35,64),ice,.025);
      flat(pad,new T.RingGeometry(7.6,8,64),gold,.04);
      for(let i of [-1,1])mesh(pad,box,ice,i*1.44,.045,0).scale.set(.72,.06,6);
      mesh(pad,box,ice,0,.05,0).scale.set(3,.06,.7);
      for(let i=0;i<16;i++)mesh(pad,new T.CylinderGeometry(.14,.2,.22,6),gold,13*Math.cos(i*tau/16),.11,13*Math.sin(i*tau/16));
      if(districts?.[code])continue;
      const angle=code==='HKG'?1.45:code==='SZX'?2.73:.95;
      const group=new T.Group();scene.add(group);group.position.set(pad.position.x,0,pad.position.z);group.rotation.y=-angle;
      const city=new T.Group();group.add(city);city.position.x=220;
      mesh(city,box,steel,36,-2,0).scale.set(210,11,670);
      for(let j=0;j<115;j++){
        const u=(j*67%119)/119, v=(j*19%127)/127;
        const h=10+Math.pow((j*47%113)/113,3)*62;
        const p=city.localToWorld(V(150*u-50,h/2+3,600*v-300));
        dummy.position.copy(p);dummy.scale.set(10+u*10,h,11+v*12);dummy.rotation.y=-angle;dummy.updateMatrix();
        buildings.setMatrixAt(count,dummy.matrix);buildings.setColorAt(count++,new T.Color([0x7396a4,0xced4cb,0x7191a0,0x9fb3b7,0xe7dabf][j%5]))
      }
      if(code==='MFM'){
        mesh(city,new T.CylinderGeometry(1,4,105,16),ice,0,55,0);
        mesh(city,new T.CylinderGeometry(8,5,7,24),steel,0,83,0);
        mesh(city,new T.CylinderGeometry(.5,1,22),gold,0,115,0)
      }else if(code==='SZX'){
        mesh(city,new T.CylinderGeometry(4,17,113,8),ice,0,60,0);
        mesh(city,new T.ConeGeometry(4,24,8),steel,0,128,0)
      }else{
        mesh(city,box,steel,0,53,0).scale.set(22,106,22);
        for(let i=0;i<4;i++)mesh(city,box,ice,-11.3,14+i*26,0).scale.set(1,34,1.6);
        for(let i=0;i<4;i++){const beam=mesh(city,box,ice,-11.6,14+i*26,0);beam.scale.set(1,34,1.3);beam.rotation.x=(i%2?1:-1)*.7}
        for(const z of [-8,8])mesh(city,box,ice,0,111,z).scale.set(.8,18,.8)
      }
    }
    buildings.count=count;
    // Illustrative low- and mid-rise blocks provide parallax over the urban
    // shore. Sample only the offline built-up colour, outside airport models.
    // One draw per neighbourhood, with no new network or per-frame work.
    const skyline=new T.Group();scene.add(skyline);
    function coastBuildings() {
      const {pixels,texture,left,top,width}=grid;
      if(!pixels||!texture.width||!districts)return;
      const step=width/texture.width,neighbourhoods=new Map();
      const locations=Object.values(chart.airports);
      const facade=canvasMap(128,128,c=>{
        c.fillStyle='#dae2e1';c.fillRect(0,0,128,128);
        c.fillStyle='#7993a0';c.fillRect(5,4,118,19);
        for(let i=24;i<118;i+=9){
          c.fillStyle=i<69?'#a3b7bf':'#97adb7';c.fillRect(4,i,120,6);
          for(let j=18;j<120;j+=18){c.fillStyle='#c7d1d2';c.fillRect(j,i,3,6)}
        }
        c.fillStyle='#f4f4ed';c.fillRect(0,119,128,9);
      });
      padMaps.push(facade);
      const mass=new T.BoxGeometry(),uvs=mass.attributes.uv,tones=[];
      for(let i=0;i<uvs.count;i++){
        const shade=[.81,.66,1,.61,.97,.63][i>>2];
        tones.push(shade,shade,shade);
        if(i>>2===2)uvs.setXY(i,.56,.032);
      }
      mass.setAttribute('color',new T.Float32BufferAttribute(tones,3));
      const cladding=new T.MeshBasicMaterial({map:facade,vertexColors:true});
      const palette=[0xacc3cb,0xf5ead3,0xe7dbcc,0xcedada,0xadc0c5,0xe2e1d4].map(c=>new T.Color(c));
      const built=(i,j)=>{
        const rgb=pixels[i+j*texture.width],r=rgb&255,g=rgb>>8&255,b=rgb>>16&255;
        return r>=190&&g-r<7&&b+12<r;
      };
      let state=91221;
      const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
      const interval=Math.max(1,Math.round(200/step));
      for(let j=Math.floor((-31500-top)/step);j<Math.ceil((18500-top)/step);j+=interval){
        for(let i=Math.floor((-51000-left)/step);i<Math.ceil((-18500-left)/step);i+=interval){
          if(!built(i,j)||!built(i+1,j)||!built(i,j+1))continue;
          const x=left+(i+1)*step,z=top+(j+1)*step;
          if(edgeDistance(x,z)<225||locations.some(a=>Math.hypot(x-a.x,z-a.z)<6200))continue;
          const y=chart.elevation(grid,x,z);
          if(y>100)continue;
          const key=Math.floor(x/5100)+':'+Math.floor(z/5100);
          if(!neighbourhoods.has(key))neighbourhoods.set(key,[]);
          const group=neighbourhoods.get(key);
          const tall=rand()<.16,angle=rand()<.77?.49:.12;
          const floor=tall?68+95*rand():14+42*rand();
          for(const sign of [-1,1]){
            const a=x+sign*38,b=z+sign*22;
            const roof=Math.max(7,chart.elevation(grid,a,b))+floor*(.63+.44*rand());
            const w=tall?29+rand()*19:36+rand()*30;
            const depth=26+rand()*28;
            group.push([a/20,(roof-5)/40,b/20,w/20,(roof+5)/20,depth/20,angle,Math.floor(rand()*palette.length)]);
          }
        }
      }
      for(const group of neighbourhoods.values()){
        const lot=new T.InstancedMesh(mass,cladding,group.length);
        group.forEach(([x,y,z,w,h,d,angle,color],i)=>{
          dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=angle;dummy.updateMatrix();
          lot.setMatrixAt(i,dummy.matrix);lot.setColorAt(i,palette[color]);
        });
        skyline.add(lot);
      }
    }
    coastBuildings();

    // Ambient airfield motion uses the existing marked runway axes and the
    // same model as the parked aircraft. It never enters the fare schedule.
    const apron=[];
    const breeze=[];
    const jetShade=canvasMap(160,160,c=>{
      c.translate(80,80);c.fillStyle='#1b3947';c.filter='blur(3px)';
      c.beginPath();c.ellipse(0,0,10,67,0,0,tau);c.fill();
      for(let i=0;i<2;i++){
        c.beginPath();c.moveTo(0,-18);c.lineTo(65,15);c.lineTo(65,23);c.lineTo(0,9);
        c.fill();c.fillRect(0,47,25,10);c.scale(-1,1);
      }
    });
    padMaps.push(jetShade);
    // A light windsock next to the lounge. Each joint trails the preceding one.
    const orange=material(0xf86e32);
    orange.side=T.DoubleSide;
    const white=material(0xfff8e1);white.side=T.DoubleSide;
    const cloth=Array.from({length:5},(_,i)=>new T.CylinderGeometry(.74-(i+1)*.098,.74-i*.098,1.34,10,1,true));
    const mast=new T.CylinderGeometry(.105,.16,7.6,8);
    for(const [code,field] of Object.entries(districts||{})){
      const pad=places[code],axis=field.userData.runway;
      if(!pad||!padImages[code])continue;
      const edge=new T.Group();pad.add(edge);
      edge.scale.setScalar(.05);edge.rotation.y=-field.userData.deckAngle;
      const post=mesh(edge,mast,white,code==='MFM'?43:-28,3.8,code==='MFM'?22:30.5);
      const hoop=new T.Group();post.add(hoop);hoop.position.y=3.76;
      let part=hoop;
      const fabric=cloth.map((shape,i)=>{
        const link=new T.Group();part.add(link);
        if(i)link.position.x=1.30;
        const sleeve=mesh(link,shape,i%2?white:orange,.65,0,0);
        sleeve.rotation.z=-Math.PI/2;part=link;
        return link;
      });
      breeze.push({edge,pad,hoop,fabric});
      if(!axis)continue;
      const jet=field.getObjectByName('Runway jet');
      if(!jet)continue;
      const [a,b]=axis,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      jet.rotation.order='YXZ';jet.rotation.y=Math.atan2(-dx,-dz);
      const shade=mesh(field,new T.PlaneGeometry(64,64),
        new T.MeshBasicMaterial({map:jetShade,transparent:true,depthWrite:false}));
      shade.rotation.order='YXZ';shade.rotation.y=jet.rotation.y;shade.rotation.x=-Math.PI/2;
      apron.push({jet,shade,code,a,dx,dz,length});
    }
    function airportMotion(t,p,thrust){
      for(const {edge,pad,hoop,fabric} of breeze){
        const range=p.distanceTo(pad.position);
        edge.visible=range<100;
        if(!edge.visible)continue;
        const wake=thrust*(1-smooth(range,1,6));
        hoop.rotation.y=.41-edge.rotation.y+.14*Math.sin(t*.97)+.09*wake;
        for(let i=0;i<fabric.length;i++){
          fabric[i].rotation.z=(i?-.035:-.25)+.105*wake*(i===0?1:0)
            +(.062+.032*wake)*Math.sin(2.54*t-.73*i);
          fabric[i].rotation.y=.038*Math.cos(3.72*t-i*.86);
        }
      }
      for(const {jet,shade,code,a,dx,dz,length} of apron){
        const home=code==='HKG';
        // At HKG a different airliner rolls on the same runway much later.
        // The hand-off occurs far beyond the visible airfield.
        const now=t-(home?(t>37?53:5):code==='MFM'?31:34);
        const u=Math.max(0,now/13.5);
        const travelled=.045+.125*u+.65*u*u;
        jet.visible=travelled<10 && jet.parent.visible;
        const climb=Math.max(0,travelled-.68)*length;
        const height=.145*climb*smooth(climb,0,340);
        shade.visible=jet.visible&&height<120;
        if(!jet.visible)continue;
        jet.position.set(a[0]+dx*travelled,1.8+height,a[1]+dz*travelled);
        jet.rotation.x=.178*smooth(travelled,.62,.78);
        if(shade.visible){
          shade.position.set(jet.position.x+height*.55,17.5,jet.position.z-height*.34);
          shade.material.opacity=.52*(1-smooth(height,0,120));
        }
      }
    }

    // Soft, oriented contact shadow. It stays on the pad during vertical lift.
    const shadowImage=canvasMap(192,192,c=>{
      c.translate(96,96);
      c.filter='blur(3px)';c.fillStyle='#122638';
      c.beginPath();c.ellipse(-5,0,46,17,0,0,tau);c.fill();
      for(const j of [-1,1]){
        c.fillRect(-43,j*34-3,81,6);
        for(const x of [-42,36]){
          c.beginPath();c.arc(x,34*j,20,0,tau);c.fill();
        }
        c.beginPath();c.moveTo(-25,0);c.lineTo(-74,j*18);c.lineTo(-60,j*18);c.fill();
      }
    });
    const shadeMat=new T.MeshBasicMaterial({map:shadowImage,transparent:true,opacity:.42,depthWrite:false});
    const shadow=new T.Group();scene.add(shadow);
    const outline=mesh(shadow,new T.PlaneGeometry(192*unit,192*unit),shadeMat);
    outline.rotation.x=-Math.PI/2;
    const skin=[material(0xac6e45),material(0xd79f77)];
    const personShade=new T.MeshBasicMaterial({color:0x192837,opacity:.33,transparent:true,depthWrite:false});
    const people=[gold,material(0x20aeb2)].map((coat,i)=>{
      const body=new T.Group();nearScene.add(body);
      const sphere=new T.SphereGeometry(1,10,8);
      mesh(body,sphere,skin[i],0,1.60,0).scale.set(.14,.18,.15);
      mesh(body,sphere,dark,0,1.70,-.015).scale.set(.153,.115,.15);
      mesh(body,new T.CylinderGeometry(.195,.15,.66,9),coat,0,1.12,0);
      const legs=[],arms=[];
      for(const j of [-1,1]){
        const hip=new T.Group();body.add(hip);hip.position.set(j*.11,.84,0);
        smallBox(hip,seal,0,-.36,0,.146,.72,.16);
        smallBox(hip,dark,0,-.77,.038,.16,.125,.265);
        legs.push(hip);
        const shoulder=new T.Group();body.add(shoulder);shoulder.position.set(j*.22,1.38,0);
        smallBox(shoulder,coat,0,-.23,0,.12,.46,.15);
        smallBox(shoulder,skin[i],0,-.5,0,.104,.11,.12);
        arms.push(shoulder);
      }
      smallBox(body,i?dark:seal,0,1.14,-.215,.35,.46,.21);
      smallBox(body,foil,0,1.23,-.33,.20,.04,.02);
      const foot=mesh(scene,new T.CircleGeometry(1,12),personShade);
      foot.rotation.x=-Math.PI/2;
      // A short contact shadow anchors the feet on the roof.
      return {body,legs,arms,foot}
    });
    function passengers(f,p,side,forward,yaw,scale){
      people.forEach(({body,legs,arms,foot},i)=>{
        const walk=f.walkers[i];
        body.visible=foot.visible=walk!=null && (f.boarding?walk<1:walk>0) && mode!==2;
        if(!body.visible)return;
        // Keep walking off camera once clear of the door.
        const k=f.boarding?1-walk:Math.max(0,(f.standTime-.243-i*.18)/.34);
        const stride=Math.sin((f.boarding?walk:k)*tau*(5+i*.45))*
          Math.min(1,k*10,f.boarding?walk*10:1);
        body.scale.setScalar(scale*.77);
        body.position.copy(p).addScaledVector(side,(1.25+k*((f.boarding?7.7:9.5)+i))*scale)
          .addScaledVector(forward,(-.28-k*i*.85)*scale);
        body.position.y+=scale*(-1.78+.045*Math.abs(stride)+.78*(1-T.MathUtils.smoothstep(k,0,.15)));
        body.rotation.y=-yaw+(f.boarding?Math.PI:0);
        foot.visible=k>.095;
        foot.position.copy(body.position);foot.position.y=p.y-1.78*scale+.0035;
        foot.position.x+=scale*.22;foot.position.z-=scale*.16;
        foot.rotation.z=.62;foot.scale.set(.49*scale,.22*scale,1);
        for(let j=0;j<2;j++){
          legs[j].rotation.x=stride*(j?-.46:.46);
          arms[j].rotation.x=stride*(j?.31:-.31);
        }
      });
    }
    // Interior belongs to the eye camera. Its struts and coaming stay clear
    // of the approach path even on a narrow phone.
    nearScene.add(nearCam);
    const cabin=new T.Group();nearCam.add(cabin);
    const graphite=new T.MeshBasicMaterial({color:0x0b202a});
    const edgeMat=new T.MeshBasicMaterial({color:0x395963});
    const bronze=new T.MeshBasicMaterial({color:0xf5ad58});
    const bar=smallBox(cabin,graphite,0,-.98,0,2.4,.31,.04);
    const lip=smallBox(cabin,edgeMat,0,-.82,0,2.4,.025,.05);
    const posts=[-1,1].map(sign=>{
      const post=new T.Group();cabin.add(post);
      smallBox(post,graphite,0,0,0,.133,2.5,.08);
      smallBox(post,edgeMat,-sign*.06,0,.05,.02,2.5,.016);
      smallBox(post,bronze,-sign*.057,-.36,.066,.019,.13,.008);
      return post;
    });
    const bezel=smallBox(cabin,graphite,0,-.87,0,1.18,.32,.07);
    const display=canvasMap(512,112,()=>{});
    const readout=mesh(cabin,new T.PlaneGeometry(1,.219),new T.MeshBasicMaterial({map:display}));
    const ctx=display.image.getContext('2d');
    let displayKey='';
    function instrument(aspect,yaw,roll,pitch,route,travel,w,h){
      const horiz=Math.tan(nearCam.fov*Math.PI/360);
      cabin.position.z=-1;cabin.scale.setScalar(horiz);
      bar.scale.x=lip.scale.x=2*aspect+.5;
      posts.forEach((o,i)=>{
        o.position.x=(i?1:-1)*(aspect-.045);
        o.rotation.z=(i?1:-1)*Math.min(.24,aspect*.13);
      });
      // Keep the heading legible in the short in-page player and clear of
      // the camera selector, including on tall portrait screens.
      const full=w>=620;
      const width=Math.max(72,Math.min(full?w-402:w-187,h*.85,Math.max(146,Math.min(300,h*.55))));
      const x=full?0:-w*.5+width*.5+Math.min(28,w*.045);
      const y=-h*.5+width*.11+Math.max(6,h*.023);
      const k=2*(1-.06*horiz)/h,size=width*k;
      bezel.position.set(x*k,y*k-.012,.02);bezel.scale.set(size*1.13,size*.32,.07);
      readout.position.set(x*k,y*k,.06);readout.scale.setScalar(size);
      const heading=(Math.round(yaw*180/Math.PI)+810)%360;
      const key=[heading,Math.round(roll*60),Math.round(pitch*60),route,Math.round(travel*100)].join('/');
      if(displayKey===key)return;
      displayKey=key;
      ctx.fillStyle='#09202a';ctx.fillRect(0,0,512,112);
      ctx.save();ctx.beginPath();ctx.arc(60,56,49,0,tau);ctx.clip();
      ctx.translate(60,56);ctx.rotate(-roll);
      ctx.fillStyle='#39849e';ctx.fillRect(-60,-60,120,120);
      ctx.fillStyle='#916842';ctx.fillRect(-60,pitch*106,120,76);
      ctx.fillStyle='#ebfff9';ctx.fillRect(-60,pitch*106-2,120,4);
      ctx.restore();
      ctx.fillStyle='#ffd880';ctx.fillRect(27,53,23,6);ctx.fillRect(70,53,23,6);ctx.fillRect(57,53,6,6);
      ctx.fillStyle='#f2fcf7';ctx.font='bold 53px monospace';ctx.textBaseline='middle';
      ctx.fillText(String(heading).padStart(3,'0')+'°',131,49);
      ctx.fillStyle='#88f4d2';ctx.fillText('→ '+route,312,49);
      ctx.fillStyle='#2c5462';ctx.fillRect(131,88,356,7);
      ctx.fillStyle='#65f0c4';ctx.fillRect(131,88,356*travel,7);
      display.needsUpdate=true;
    }
    // A vertical aircraft loses sight of its roof through the windscreen.
    // Draw a heading-up view of the same deck and aircraft coordinates.
    // This inset is a schematic, independent of the perspective camera.
    const landing=canvasMap(240,240,()=>{});
    const inset=mesh(cabin,new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({map:landing,transparent:true,depthWrite:false,depthTest:false}));
    inset.renderOrder=15;
    const dial=landing.image.getContext('2d');
    let landingKey='';
    function landingGuide(p,code,yaw,scale,w,h) {
      const pad=places[code],info=districts?.[code]?.userData;
      const dx=20*(pad.position.x-p.x),dz=20*(pad.position.z-p.z);
      const height=Math.max(0,(p.y-pad.position.y-1.78*scale)*20);
      const distance=Math.hypot(dx,dz);
      const opacity=1-smooth(distance,90,970);
      const size=Math.min(w*.29,Math.max(78,h*.32),151,h-107);
      inset.visible=!!padImages[code] && opacity>0 && size>=57;
      if(!inset.visible)return;
      inset.material.opacity=opacity;
      const z=.18,k=2*(1-z*cabin.scale.x)/h;
      inset.scale.setScalar(k*size);
      inset.position.set((w*.414-size*.5)*k,(-h*.5+Math.max(54,h*.165)+size*.5)*k,z);
      const metres=Math.round(height);
      const key=[code,metres,Math.round(dx),Math.round(dz),Math.round(yaw*100)].join('/');
      if(landingKey===key)return;
      landingKey=key;
      const c=dial;
      c.clearRect(0,0,240,240);c.save();c.translate(120,106);
      c.beginPath();c.arc(0,0,101,0,tau);c.fillStyle='#092732ed';c.fill();
      c.strokeStyle='#b8d9d4';c.lineWidth=3;c.stroke();
      c.save();
      c.beginPath();c.arc(0,0,92,0,tau);c.clip();
      const factor=92/Math.max(42,39+metres*.28,distance*1.24);
      c.scale(factor,factor);c.rotate(-yaw-Math.PI/2);
      c.translate(dx,dz);c.rotate(info.deckAngle);
      c.drawImage(padImages[code],-50,-42,100,84);
      c.beginPath();c.arc(0,0,35.3,0,tau);
      c.lineWidth=2.7/factor;c.strokeStyle='#77efcf';c.stroke();
      c.restore();
      c.fillStyle='#ffbd53';c.strokeStyle='#153137';c.lineWidth=3;
      c.beginPath();c.moveTo(0,-19);c.lineTo(14,14);c.lineTo(0,8);c.lineTo(-14,14);c.closePath();
      c.stroke();c.fill();
      c.fillStyle='#08212c';c.fillRect(-97,83,194,49);
      c.fillStyle='#baffec';c.font='bold 40px monospace';c.textAlign='center';
      c.fillText('↕ '+metres+' m',0,119);c.restore();
      landing.needsUpdate=true;
    }

    let lastW,lastH;
    const smooth=(x,lo=0,hi=1)=>T.MathUtils.smoothstep(x,lo,hi);
    const mix=T.MathUtils.lerp;
    function render(f,t,dest){
      const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;
      const pilot=mode===2&&!f.showcase;
      const still=panel.dataset.paused==='true';
      const ratio=Math.min(window.devicePixelRatio||1,
        still?1.65:Math.max(FlightQuality.ratio,w*h<250000?.94:.75),1.65,1920/w,1300/h);
      const width=Math.round(w*ratio),height=Math.round(h*ratio);
      if(lastW!==width||lastH!==height){
        renderer.setSize(lastW=width,lastH=height,false);
        cam.aspect=nearCam.aspect=w/h;cam.updateProjectionMatrix();nearCam.updateProjectionMatrix();
      }
      
      if(water.userData.route!==dest){
        const t=water.uniforms;
        useTile('HKG',t.homeMap,t.homeArea);useTile(dest,t.awayMap,t.awayArea);
        water.userData.route=dest;
      }
      const a=places.HKG.position,b=places[dest].position,delta=b.clone().sub(a);
      const u=f.position,back=f.returning||f.heading>0, bend=back?-.09:.055;
      const p=a.clone().lerp(b,u).addScaledVector(V(-delta.z,0,delta.x),4*u*(1-u)*bend);
      const localScale=districts?.HKG?.userData.roof&&districts?.[dest]?.userData.roof ? .066 : 1;
      // Constant airframe dimensions. Convert the map's 760 m climb to the
      // same 20 m world units as the airport and terrain.
      const far=localScale===1?180:12;
      if(nearCam.far!==far){nearCam.far=far;nearCam.updateProjectionMatrix()}
      craft.scale.setScalar(unit*localScale);
      shadow.scale.setScalar(localScale);
      const altitude=38*f.lift*(.045+.955*f.lift*f.lift);
      p.y+=1.78*localScale+altitude;
      if(districts)for(const [code,group] of Object.entries(districts)){
        const range=p.distanceTo(places[code].position);
        group.visible=(code===dest||code==='HKG')&&range<2460;
        group.geometry.setDrawRange(0,range>680?group.userData.farCount:Infinity);
        group.userData.scenery(range>680,FlightQuality.level);
        places[code].visible=group.visible && range<680;
      }
      skyline.visible=dest==='SZX';
      const baseYaw=Math.atan2(delta.z,delta.x);
      const yaw=baseYaw+(back?mix(Math.atan(-.22),-Math.PI+Math.atan(-.36*(1-2*u)),f.heading/Math.PI):Math.atan(.22*(1-2*u)));
      const forward=V(Math.cos(yaw),0,Math.sin(yaw)),side=V(-forward.z,0,forward.x);
      const leg=f.legTime??(f.phase==='boardingNow'?0:f.phase==='disembarking'||f.phase==='parked'?1:.5);
      const moving=smooth(leg,.135,.34)*(1-smooth(leg,.67,.866));
      const cruise=smooth(leg,.24,.48)*(1-smooth(leg,.54,.76));
      const pitch=moving*mix(-.105,.073,smooth(leg,.52,.815))+.036*cruise;
      const roll=-(back?.14:.105)*moving*(1-.32*Math.cos(leg*tau));
      craft.position.copy(p);craft.rotation.set(roll,-yaw,pitch,'YZX');
      craft.visible=!pilot;
      const open=f.door||0;
      door.position.set(-14.65*smooth(open,.12,1),0,2.72*smooth(open,0,.23));
      halo.opacity=.59*f.power*(1-.78*f.lift);
      step.visible=sill.visible=open>.13;
      step.scale.z=7*smooth(open,.13,.80);step.position.z=14.6+.5*step.scale.z;
      sill.position.z=14.6+step.scale.z;
      const blur=smooth(f.power,.13,.61);
      hubs.forEach((hub,i)=>hub.rotation.y=(f.rotorTime??t)*10.4*(i%2?1:-1)+i*.62);
      blade.opacity=tips.opacity=1-blur;
      blade.visible=tips.visible=blur<1;
      disc.opacity=blur*.74;disc.visible=blur>0;
      water.uniforms.time.value=t*.6;
      shipTraffic(t,p);
      airportMotion(t,p,f.power);
      shadow.visible=f.lift<.25;shadow.position.copy(u<.5?a:b);shadow.position.y+=.003;
      shadow.rotation.y=-yaw;
      shadow.position.x+=f.lift*3;shadow.position.z-=f.lift*2;
      shadeMat.opacity=.49*(1-smooth(f.lift,0,.25));
      passengers(f,p,side,forward,yaw,localScale);
      const high=smooth(f.lift);
      const boarding=f.boarding?1-smooth(f.standTime):0;
      const unload=f.phase==='disembarking'?Math.sin(Math.PI*f.standTime)**2:0;
      const settled=back?smooth(leg,.932,1):0;
      cam.position.copy(p);
      const target=p.clone();
      cabin.visible=pilot;
      if(pilot){
        cam.position.addScaledVector(forward,2.24*localScale);cam.position.y+=.92*localScale;
        // Look down on approach and keep the horizon level through the turn.
        const dip=.115+.145*high+.21*smooth(leg,.62,.79)*(1-smooth(leg,.8,.98));
        target.copy(cam.position).addScaledVector(forward,10);
        target.y-=10*Math.tan(dip-pitch*.45);
        instrument(cam.aspect,yaw,roll,pitch,back?'HKG':dest,back?1-u:u,w,h);
        landingGuide(p,u<.5?'HKG':dest,yaw,localScale,w,h);
      }else if(f.showcase){
        // A gentle orbit above the selected pad. Keep the full wingspan
        // inside the portrait crop, independent of the in-flight camera.
        const now=t-15;
        const azimuth=yaw+1.015+.34*Math.sin(now*.128);
        const elevation=.252+.065*Math.sin(now*.124+1.2);
        const radius=(18.9+.65*Math.cos(now*.14))*Math.max(1,1.33/cam.aspect)*localScale;
        cam.position.x+=Math.cos(azimuth)*radius*Math.cos(elevation);
        cam.position.z+=Math.sin(azimuth)*radius*Math.cos(elevation);
        cam.position.y+=Math.sin(elevation)*radius;
        target.y+=.04*localScale;
      }else{
        // Rotate the chase camera along its own arc. Stay near the same world
        // bearing for the turnaround so the aircraft turns in front of us.
        const depart=smooth(leg,.009,.34), arrive=smooth(leg,.68,.992);
        const trackYaw=baseYaw+(back?Math.atan(-.36*(1-2*u)):Math.atan(.22*(1-2*u)));
        const outbound=mix(mix(1.17,2.81,depart),1.02,arrive);
        const inbound=mix(mix(1.02-Math.atan(.22)-Math.atan(.36),-.38,depart),1.14,arrive);
        const azimuth=orbit.angle+trackYaw+(back?inbound:outbound)+boarding*.17+unload*.29+.16*settled;
        const elevation=T.MathUtils.clamp(orbit.tilt+.315-.08*boarding-.049*unload-.048*settled+.091*high+.38*smooth(leg,.64,.86)*(1-smooth(leg,.90,.995))
          +.18*smooth(leg,.03,.16)*(1-smooth(leg,.16,.31)),.105,1.36);
        const radius=Math.min(153,orbit.zoom*(18.3+1.77*boarding-1.9*unload-1.35*settled+4.22*high+2.9*moving)*Math.max(1,1.21/cam.aspect))*localScale;
        const level=radius*Math.cos(elevation);
        cam.position.x+=Math.cos(azimuth)*level;
        cam.position.z+=Math.sin(azimuth)*level;
        cam.position.y+=Math.sin(elevation)*radius;
        target.addScaledVector(forward,(moving*2-.6)*localScale);
        target.addScaledVector(side,localScale*(1.74*boarding+.57*unload));
        target.y+=localScale*(.46+.92*moving-.54*boarding);
      }
      const near=.047+2.5*smooth(altitude,.35,14);
      if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
      cam.lookAt(target);
      if(pilot)cam.rotateZ(-roll*.52);
      nearCam.position.copy(cam.position);nearCam.quaternion.copy(cam.quaternion);
      skyDome.position.copy(cam.position);
      if(!f.showcase && !still && (panel.closest('dialog') || panel.parentElement.dataset.view!=='3d'||!panel.parentElement.querySelector('[data-renderer=three]')))FlightQuality.sample(performance.now());
      renderer.clear();
      renderer.render(scene,cam);
      renderer.clearDepth();
      renderer.render(nearScene,nearCam);
      if(canvas.dataset.phase!==f.phase)canvas.dataset.phase=f.phase;
      const label=f.showcase?'hangar':pilot?'pilot':'follow';
      if(canvas.dataset.view!==label)canvas.dataset.view=label;
      if(canvas.dataset.seats!==String(f.onboard))canvas.dataset.seats=f.onboard;
    }
    render.dispose=()=>{
      const resources=new Set([land,noise,finishes,sweep,display,shadowImage,lampImage,foam,blocks,landing,...padMaps,...fringeMaps.values()]);
      for(const layer of [scene,nearScene])layer.traverse(o=>{
        if(o.isInstancedMesh&&o.dispose)resources.add(o);
        if(o.geometry&&!o.isSprite)resources.add(o.geometry);
        if(o.material)resources.add(o.material);
        if(o.material?.map)resources.add(o.material.map);
      });
      resources.forEach(r=>r.dispose());renderer.dispose()
    };
    return render;
  }
};
