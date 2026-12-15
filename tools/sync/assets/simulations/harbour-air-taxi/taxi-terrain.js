window.FlightQuality=(()=>{
 let mode='auto',level=0,last=0,avg=0,n=0,rev=0;
 const portable=()=>matchMedia('(max-width: 800px), (pointer:coarse)').matches;
 try{mode=localStorage.getItem('harbour-quality')||'auto'}catch{}
 function reset(){level=mode==='high'?0:mode==='fast'?2:portable()?1:0;last=avg=n=0;rev++}
 reset();matchMedia('(max-width: 800px), (pointer:coarse)').addEventListener('change',reset);
 function sample(t){
  const delta=t-last;last=t;
  if(mode!=='auto'||delta<=0||delta>1500||document.hidden)return;
  avg+=delta;
  if(++n>=10){if(avg/n>(portable()?45:28)&&level<2){level++;rev++}avg=n=0}
 }
 function menu(fn){
  const el=document.createElement('select');
  let lang='';
  el.translateLabels=l=>{if(lang===l)return;lang=l;
   const labels=!l.startsWith('zh')?['Graphics','Auto','Performance','High Quality']:/CN|Hans/i.test(l)?['画质','自动','流畅','高画质']:['畫質','自動','流暢','高畫質'];
   el.setAttribute('aria-label',labels[0]);el.title=labels[0];
   el.replaceChildren(...['auto','fast','high'].map((m,i)=>new Option(labels[i+1],m)));el.value=mode};
  el.translateLabels(document.documentElement.lang||'en');
  el.onchange=()=>{mode=el.value;try{localStorage.setItem('harbour-quality',mode)}catch{}reset();fn()};
  return el
 }
 return {sample,menu,get rev(){return rev},get level(){return level},get ratio(){return [1.6,1,.72][level]},get interval(){return 1000/(portable()||level===2?30:60)}}
})();
/* Regional adapter. Three.js and the Blender mesh are optional, local assets. */
(() => {
  'use strict';
  const T=window.THREE;
  function create(stage,layer,restore) {
    if (!T || !window.HarbourAirframe || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        navigator.connection?.saveData || navigator.deviceMemory<3 ||
        new URLSearchParams(location.search).get('graphics')==='light') return null;
    const surface=document.createElement('canvas');
    const gl=surface.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
    if (!gl) return null;
    const renderer=new T.WebGLRenderer({canvas:surface,context:gl,antialias:true});
    renderer.setClearColor(0xbfdad9);
    surface.setAttribute('aria-hidden','true');
    surface.dataset.renderer='three';
    stage.insertBefore(surface,layer);
    const world=new T.Scene();
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,500000);
    const terrain=new T.BufferGeometry();
    const uniforms={land:{value:null},time:{value:0}};
    const mat=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,
      vertexShader:`
        varying vec2 st;
        varying vec3 ground;
        varying vec3 slope;
        void main(){
          ground=position;
          slope=normal;
          st=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D land;
        uniform float time;
        varying vec2 st;
        varying vec3 ground;
        varying vec3 slope;
        void main(){
          vec3 raw=texture2D(land,st).rgb;
          float sea=smoothstep(.045,.12,raw.b-raw.r)*smoothstep(.04,.1,raw.g-raw.r);
          float light=clamp(dot(normalize(slope),normalize(vec3(-.65,.78,-.45))),0.,1.);
          vec3 soil=mix(raw,vec3(.16,.40,.27),smoothstep(60.,2000.,ground.y)*.60);
          soil*=.70+.52*light;
          vec2 p=ground.xz*.001;
          float ripple=sin(p.y*11.+sin(p.x*3.+p.y)+time)*sin(p.x*2.2-p.y*5.-time*.7);
          float glow=exp(-pow(abs(p.x+54.+p.y*.26)/7.,2.));
          vec3 bay=mix(vec3(.28,.59,.66),vec3(.55,.77,.76),.45+.25*sin(p.x*.18+p.y*.12)+.3*glow);
          bay+=.023*ripple+vec3(.32,.24,.13)*glow*smoothstep(.49,1.,ripple);
          gl_FragColor=vec4(mix(soil,bay,sea),1.);
        }`
    });
    const land=new T.Mesh(terrain,mat);
    world.add(land);
    world.add(new T.HemisphereLight(0xfff6e2,0x91b7d0,1.8));
    const sun=new T.DirectionalLight(0xfff1dc,2.6);
    sun.position.set(-5,8,-4);world.add(sun);
    const craft=new T.Group(), model=new T.Group();
    craft.add(model);world.add(craft);
    for(const [name,[color,coords,indices]] of Object.entries(window.HarbourAirframe)){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      const material=new T.MeshStandardMaterial({color:'#'+color,side:T.DoubleSide,
        roughness:name==='glass'?.16:.49,metalness:.12});
      model.add(new T.Mesh(geometry,material));
    }
    const blade=new T.BoxGeometry(42,1.5,3);
    const carbon=new T.MeshStandardMaterial({color:0x193745});
    const disk=new T.CircleGeometry(22,24);
    const blur=new T.MeshBasicMaterial({color:0xeaffff,opacity:.52,transparent:true,side:T.DoubleSide});
    const hubs=[];
    for(const x of [-42,36]) for(const z of [-34,34]){
      const hub=new T.Group();
      hub.position.set(x,27,z);
      const ring=new T.Mesh(disk,blur);ring.rotation.x=-Math.PI/2;hub.add(ring);
      hub.add(new T.Mesh(blade,carbon));model.add(hub);hubs.push(hub);
    }
    const shadow=new T.Mesh(new T.CircleGeometry(1,22),new T.MeshBasicMaterial({
      color:0x142e40,transparent:true,opacity:.38,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;
    world.add(shadow);
    const anchor=new T.Vector3();
    function setup(grid,cam,w,h,ratio,angle){
      surface.dataset.level=FlightQuality.level;
      if(!uniforms.land.value||terrain.userData.level!==FlightQuality.level){
        terrain.userData.level=FlightQuality.level;terrain.dispose();
        const stride=FlightQuality.level?2:1;
        const n=1+(grid.n-1)/stride,step=grid.width/(n-1),points=[],uv=[],tri=[];
        for(let j=0;j<n;j++) for(let i=0;i<n;i++){
          const k=j*n+i;
          points.push(grid.left+i*step,grid.samples[(j*grid.n+i)*stride]*grid.heightStep*4,grid.top+j*step);
          uv.push(i/(n-1),1-j/(n-1));
          if(i<n-1&&j<n-1) tri.push(k,k+n,k+1,k+1,k+n,k+n+1);
        }
        terrain.setAttribute('position',new T.Float32BufferAttribute(points,3));
        terrain.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        terrain.setIndex(tri);terrain.computeVertexNormals();
        surface.dataset.triangles=tri.length/3;if(!uniforms.land.value)uniforms.land.value=new T.CanvasTexture(grid.texture);
      }
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
      // Use the same ground transform as the route, markers and labels.
      const a=angle*Math.PI/180,tilt=49*Math.PI/180;
      const [ox,oy]=cam.project(0,0);
      camera.left=-ox/cam.scale;camera.right=(w-ox)/cam.scale;
      camera.top=oy/cam.scale;camera.bottom=(oy-h)/cam.scale;
      camera.position.set(-Math.sin(a)*Math.sin(tilt),Math.cos(tilt),Math.cos(a)*Math.sin(tilt)).multiplyScalar(220000);
      camera.lookAt(anchor);camera.updateProjectionMatrix();
      craft.scale.setScalar(Math.min(1,w/460)*.42/cam.scale);
      shadow.scale.set(17/cam.scale,8/cam.scale,1);
      surface.hidden=false;
    }
    function draw(p,heading,lift,minute,groundHeight){
      uniforms.time.value=minute*1.3;
      craft.position.set(p.x,p.h*4+20*craft.scale.x,p.z);
      // Project horizontal travel into the same oblique view as the terrain.
      const bearing=heading*Math.PI/180;
      craft.rotation.y=-Math.atan2(Math.sin(bearing)/Math.cos(49*Math.PI/180),Math.cos(bearing))-Math.atan2(-camera.position.x,camera.position.z);
      shadow.position.set(p.x+lift*300,groundHeight*4+25,p.z+lift*170);
      hubs.forEach((hub,i)=>{hub.rotation.y=minute*(i%2?4:-4)+i;});
      FlightQuality.sample(performance.now());renderer.render(world,camera);
    }
    function destroy(){
      surface.removeEventListener('webglcontextlost',lost);
      const resources=new Set();
      world.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
      resources.forEach(r=>r.dispose());uniforms.land.value?.dispose();
      renderer.dispose();surface.remove();
    }
    function lost(e){e.preventDefault();restore();}
    surface.addEventListener('webglcontextlost',lost);
    return {setup,draw,destroy,hide(){surface.hidden=true;}};
  }
  window.AirTaxiTerrain={create};
})();
