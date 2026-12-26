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
  style.textContent='.flight-window.cinematic{height:clamp(190px,34svh,400px)}.flight-window .cine-controls{position:absolute;right:7px;bottom:7px;display:flex;gap:3px;padding:3px;background:#102d3edd;border-radius:9px}.flight-window .cine-controls button{font:600 12px system-ui;min-height:34px;padding:4px 10px;border:none;border-radius:6px;background:none;color:white;cursor:pointer}.flight-window .cine-controls button[aria-pressed=true]{background:#b8f3de;color:#103638}.flight-window.cinematic .flight-caption{pointer-events:none}';
  document.head.append(style);
  menu.className='cine-controls';
  canvas.style.cssText='position:absolute;inset:0;display:none';
  canvas.setAttribute('aria-hidden','true');base.after(canvas);panel.append(menu);
  menu.hidden=true;menu.style.display='none';
  const buttons=[0,1,2].map(i=>{
    const b=document.createElement('button');b.type='button';menu.append(b);
    b.onclick=()=>{mode=i;if(last)draw(...last)};return b
  });
  function disable(){
    failed=true;menu.remove();canvas.remove();panel.classList.remove('cinematic');
    if(paint)paint.dispose();
  }
  canvas.addEventListener('webglcontextlost',disable,{once:true});
  chart.loadRegion().then(g=>{grid=g;if(last&&!panel.hidden)draw(...last)},disable);
  function draw(...args){
    last=args;
    if(failed||!grid)return false;
    try{
      paint??=build();
      menu.hidden=false;menu.style.display='';
      const l=document.documentElement.lang;
      const words=l==='zh-HK'?['地圖','追蹤','駕駛艙']:l.startsWith('zh')?['地图','跟随','驾驶舱']:['Map','Follow','Pilot'];
      buttons.forEach((b,i)=>{if(b.textContent!==words[i])b.textContent=words[i];b.setAttribute('aria-pressed',String(mode===i))});
      panel.classList.toggle('cinematic',!!mode);
      canvas.style.display=mode?'block':'none';
      if(!mode)return false;
      paint(...args);return true
    }catch(error){console.warn('Flight view unavailable',error);disable();return false}
  }
  return draw;
  function build(){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.025,5500);
    const V=(x,y,z)=>new T.Vector3(x,y,z), tau=2*Math.PI;
    const sky=0xbddfea;
    scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.00086);
    const sun=new T.DirectionalLight(0xffe0af,2.25);sun.position.set(-4,6,3);
    scene.add(sun,new T.HemisphereLight(0xf4faff,0x7897ac,1.95));
    const material=color=>new T.MeshStandardMaterial({color,roughness:.54,metalness:.12});
    function mesh(parent,geo,mat,x=0,y=0,z=0){
      const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o
    }
    const box=new T.BoxGeometry(), craft=new T.Group();scene.add(craft);
    const unit=.095;
    for(const [key,[color,vertices,indices]] of Object.entries(HarbourAirframe)){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
      const m=material('#'+color);m.side=T.DoubleSide;if(key==='glass'){m.roughness=.18;m.metalness=.34}
      mesh(craft,g,m)
    }
    craft.scale.setScalar(unit);
    const blade=new T.MeshBasicMaterial({color:0x142831,transparent:true,depthWrite:false});
    const hubs=[],dark=material(0x142831),disc=new T.MeshBasicMaterial({color:0xe8ffff,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false});
    for(const x of [-42,36])for(const z of [-34,34]){
      const h=new T.Group();craft.add(h);h.position.set(x,28,z);hubs.push(h);
      mesh(h,box,blade).scale.set(42,1.1,2.3);
      mesh(h,new T.CircleGeometry(21,36),disc).rotation.x=-Math.PI/2;
    }
    const n=grid.n, geo=new T.PlaneGeometry(grid.width/20,grid.width/20,n-1,n-1);
    geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,grid.samples[i]*grid.heightStep/20);
    geo.computeVertexNormals();
    const land=new T.CanvasTexture(grid.texture);land.colorSpace=T.SRGBColorSpace;
    const ground=mesh(scene,geo,new T.MeshLambertMaterial({map:land}), (grid.left+grid.width/2)/20,0,(grid.top+grid.width/2)/20);
    const water=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:
    'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec3 p;uniform float time;
    void main(){vec3 eye=normalize(cameraPosition-p);float d=length(cameraPosition-p);
    vec2 q=p.xz+vec2(sin(p.z*.4+p.x*.11),cos(p.x*.31-p.z*.09))*1.8;
    float wave=(sin(q.y*1.8+time+sin(q.x*.5))+sin(q.x*.76-q.y*2.4+time*.7))* (1.-smoothstep(45.,240.,d));
    // Fade subpixel ripples instead of sampling a new bright crest every frame.
    float footprint=max(fwidth(p.x),fwidth(p.z));
    wave*=1.-smoothstep(.35,1.8,footprint);
    wave+=.44*sin(q.y*.24+time*.3+sin(q.x*.17))+.33*cos(q.x*.13+q.y*.18);
    wave*=1.-smoothstep(2.,9.,footprint);
    vec3 sea=mix(vec3(.06,.43,.49),vec3(.53,.77,.84),pow(1.-abs(eye.y),3.));
    float glint=pow(max(0.,dot(normalize(eye.xz),normalize(vec2(4.,-3.)))),16.);
    sea+=vec3(1.,.87,.62)*glint*smoothstep(.7,2.,wave)*.37+.026*wave;
    gl_FragColor=vec4(mix(sea,vec3(.74,.87,.92),smoothstep(80.,1450.,d)),1.);}`});
    mesh(scene,new T.PlaneGeometry(10500,10500),water,-1800,.35,0).rotation.x=-Math.PI/2;
    const districts=window.TaxiDistricts?.(T,scene,.05,1);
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
        pad.position.set((a.x+roof[0])/20,(roof[1]+.65)/20,(a.z+roof[2])/20);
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
    const shadeMat=new T.MeshBasicMaterial({color:0x102533,transparent:true,opacity:.38,depthWrite:false});
    const shadow=flat(scene,new T.CircleGeometry(4,32),shadeMat,0);
    const people=[gold,material(0x20aeb2)].map(m=>{
      const p=new T.Group();scene.add(p);
      mesh(p,new T.SphereGeometry(.19,10,8),material(0xc78e64),0,1.58,0);
      mesh(p,new T.CylinderGeometry(.22,.18,.69,10),m,0,1.06,0);
      for(const i of [-1,1])mesh(p,box,dark,0,.38,i*.115).scale.set(.16,.77,.15);
      return p
    });
    let lastW,lastH;
    function render(f,t,dest){
      const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;
      const ratio=Math.min(devicePixelRatio,Math.max(1,FlightQuality.ratio),1.4);
      if(lastW!==w*ratio||lastH!==h*ratio){
        renderer.setSize(lastW=w*ratio,lastH=h*ratio,false);
        cam.aspect=w/h;cam.updateProjectionMatrix()
      }
      if(districts)for(const [code,group] of Object.entries(districts))group.visible=code===dest||code==='HKG';
      const a=places.HKG.position,b=places[dest].position,delta=b.clone().sub(a);
      const u=f.position,back=f.heading>0, bend=back?-.09:.055;
      const p=a.clone().lerp(b,u).addScaledVector(V(-delta.z,0,delta.x),4*u*(1-u)*bend);
      const close=districts?.[dest]?.userData.roof?Math.max(0,Math.min(1,((districts?.HKG?.userData.roof?Math.max(u,1-u):u)-.78)/.22)):0;
      const localScale=1-.88*close*close*(3-2*close);
      craft.scale.setScalar(unit*localScale);
      shadow.scale.setScalar(localScale);
      p.y+=1.78*localScale+f.lift*91;
      const baseYaw=Math.atan2(delta.z,delta.x);
      const yaw=baseYaw+(back?Math.atan(-.22)+(-Math.PI+Math.atan(-.36*(1-2*u))-Math.atan(-.22))*f.heading/Math.PI:Math.atan(.22*(1-2*u)));
      const forward=V(Math.cos(yaw),0,Math.sin(yaw)),side=V(-forward.z,0,forward.x);
      craft.position.copy(p);craft.rotation.y=-yaw;craft.visible=mode!==2;
      hubs.forEach((hub,i)=>hub.rotation.y=(f.rotorTime??t)*9*(i%2?1:-1));
      // Blend to a continuous swept disc before rotation exceeds the frame rate.
      const blur=T.MathUtils.smoothstep(f.power,.08,.52);
      blade.opacity=1-blur;
      blade.visible=blur<1;
      disc.opacity=blur*.24;water.uniforms.time.value=t*.6;
      shadow.visible=f.lift<.26;shadow.position.copy(u<.5?a:b);shadow.position.y+=.11;
      shadeMat.opacity=.48*Math.max(0,1-f.lift*4);
      people.forEach((o,i)=>{
        const progress=f.walkers[i];o.visible=progress!=null&&progress<1&&mode!==2;if(!o.visible)return;
        const k=f.boarding?1-progress:progress;
        o.scale.setScalar(localScale);
        o.position.copy(p).addScaledVector(side,(1.2+k*(10+i))*localScale).addScaledVector(forward,(i-1)*localScale);
        o.position.y-=(1.78-.07*Math.abs(Math.sin(k*31)))*localScale;
        o.children[2].rotation.z=.44*Math.sin(k*32);o.children[3].rotation.z=-o.children[2].rotation.z
      });
      const high=f.lift*f.lift*(3-2*f.lift);
      cam.position.copy(p);
      const target=p.clone();
      if(mode===2){
        cam.position.addScaledVector(forward,2*localScale);cam.position.y+=localScale;
        target.addScaledVector(forward,60);target.y-=6+high*12+close*6
      }else{
        const range=Math.max(1,1.7/cam.aspect)*(localScale+.045*close);
        cam.position.addScaledVector(side,(19-15*high)*range).addScaledVector(forward,(9-32*high)*range);
        cam.position.y+=(6+high*5+close*4)*range;
        target.addScaledVector(forward,high*3*localScale);target.y+=high*1.4*localScale
      }
      // Reserve depth precision for the distant coastline. The rooftop camera
      // needs a shorter near plane than the airborne camera.
      const near=mode===2 ? Math.min(2.4,.18+f.lift*15) : 2.4*localScale;
      if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
      cam.lookAt(target);renderer.render(scene,cam);
      canvas.dataset.phase=f.phase;canvas.dataset.view=mode===1?'follow':'pilot';canvas.dataset.seats=f.onboard;
    }
    render.dispose=()=>{scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});land.dispose();renderer.dispose()};
    return render;
  }
};
