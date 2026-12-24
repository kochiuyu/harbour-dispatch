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
﻿/* Shared optional renderer. Positions are metres east, up and south.
   The caller owns the animation loop and all objects added to viewer.scene. */
window.HarbourThree = (() => {
  'use strict';
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const radians = Math.PI / 180;
  const bytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));

  function makeTerrain(T, data) {
    const packed = new DataView(bytes(data.grid).buffer);
    const {cols, rows, step, x0, z0} = data;
    const positions = [], colors = [], indices = [];
    const heights = new Float32Array(cols * rows);
    const color = new T.Color();
    for (let j = 0; j < rows; ++j) for (let i = 0; i < cols; ++i) {
      const k = j * cols + i, offset = k * 5;
      heights[k] = packed.getInt16(offset, true);
      positions.push(x0 + i * step, heights[k], z0 + j * step);
      color.setRGB(packed.getUint8(offset+2)/255, packed.getUint8(offset+3)/255,
                   packed.getUint8(offset+4)/255, T.SRGBColorSpace);
      colors.push(color.r, color.g, color.b);
      if (i + 1 < cols && j + 1 < rows) indices.push(k, k+cols, k+1, k+1, k+cols, k+cols+1);
    }
    function grade(x,z) {
      const u=clamp((x-x0)/step,0,cols-1.00001), v=clamp((z-z0)/step,0,rows-1.00001);
      const i=Math.floor(u), j=Math.floor(v), k=j*cols+i, a=u-i, b=v-j;
      if (a+b<=1) return heights[k]*(1-a-b)+heights[k+1]*a+heights[k+cols]*b;
      return heights[k+cols+1]*(a+b-1)+heights[k+1]*(1-b)+heights[k+cols]*(1-a);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({vertexColors:true}));
    mesh.receiveShadow = true;
    return {mesh,grade};
  }

  function batch(T) {
    const positions=[], colors=[], uv=[], color=new T.Color();
    return {
      triangle(a,b,c,ink,coords=[0,0,0,0,0,0]) {
        positions.push(...a,...b,...c);
        color.set(ink);
        for(let n=0;n<3;n++) colors.push(color.r,color.g,color.b);
        uv.push(...coords);
      },
      mesh(material) {
        const geom=new T.BufferGeometry();
        geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geom.computeVertexNormals();
        return new T.Mesh(geom,material);
      }
    };
  }

  function windowTexture(T) {
    // One repeating bay with a recessed pane, shaded sill and sunlit spandrel.
    const tile=document.createElement('canvas'); tile.width=64; tile.height=64;
    const ctx=tile.getContext('2d');
    for(const [ink,x,y,w,h] of [
      ['#ede9df',0,0,64,64],['#777b79',0,7,64,4],['#3f555f',5,12,54,35],
      ['#748f9c',8,15,48,28],['#a6bcc5',8,15,48,5],['#616d70',31,14,3,30],
      ['#f8f4ea',3,46,58,4],['#96938c',3,50,58,3]]) {
      ctx.fillStyle=ink; ctx.fillRect(x,y,w,h);
    }
    const map=new T.CanvasTexture(tile);
    map.wrapS=map.wrapT=T.RepeatWrapping; map.colorSpace=T.SRGBColorSpace;
    return map;
  }

  // Project each perimeter edge onto the indexed terrain triangles under it.
  // Barycentric weights vary linearly along the edge. Their zeroes mark
  // triangle crossings, including diagonals and the reduced-quality grid.
  function groundProfile(T,data,terrain,stride) {
    const {cols,x0,z0,step}=data, pitch=step*stride;
    const {index,attributes:{position}}=terrain.mesh.geometry;
    const width=Math.ceil((cols-1)/stride);
    return ([x,z],[u,w])=>{
      const a=new T.Vector3(x,0,z), b=new T.Vector3(u,0,w);
      const spans=[];
      for(let j=Math.floor((Math.min(z,w)-z0)/pitch);j<=Math.floor((Math.max(z,w)-z0)/pitch);j++)
      for(let i=Math.floor((Math.min(x,u)-x0)/pitch);i<=Math.floor((Math.max(x,u)-x0)/pitch);i++)
      for(const offset of [0,3]){
        const start=6*(j*width+i)+offset;
        const tri=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(position,index.getX(start+k)));
        const y=new T.Vector3(...tri.map(v=>v.y));
        const plane=new T.Triangle(...tri.map(v=>v.setY(0)));
        const p=plane.getBarycoord(a,new T.Vector3()), q=plane.getBarycoord(b,new T.Vector3());
        let lo=0,hi=1;
        for(const key of ['x','y','z']){
          const d=q[key]-p[key];
          if(d>0)lo=Math.max(lo,-p[key]/d);
          else if(d<0)hi=Math.min(hi,-p[key]/d);
          else if(p[key]<0)hi=-1;
        }
        if(hi<=lo)continue;
        const point=t=>[x+t*(u-x),p.clone().lerp(q,t).dot(y),z+t*(w-z)];
        spans.push({lo,hi,point});
      }
      const line=[];
      let end=0;
      for(const {lo,hi,point} of spans.sort((a,b)=>a.lo-b.lo)){
        if(hi<=end)continue;
        if(!line.length)line.push(point(lo));
        const next=point(hi),last=line[line.length-1];
        if(Math.fround(next[0])!==Math.fround(last[0])||Math.fround(next[2])!==Math.fround(last[2]))line.push(next);
        end=hi;
      }
      return line;
    };
  }

  // Keep the top edge intact even where the ground crosses several triangles.
  function supportFace(batch,line,top,ink) {
    const cap=([x,,z])=>[x,top,z],left=cap(line[0]),right=cap(line[line.length-1]);
    for(let i=1;i<line.length;i++)batch.triangle(line[i-1],line[i],left,ink);
    batch.triangle(line[line.length-1],right,left,ink);
  }

  function contactProxy(T,blocks,grade,profile,material,outline) {
    const [x,z,w,d,h]=blocks;
    // Same Float32 translation and cap elevation as the instanced box.
    const centreY=Math.fround(Math.max(1,grade(x,z))+h/2);
    const ring=outline?.[0]??[[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2],[x-w/2,z-d/2]];
    const roof=ring.map(([e,s])=>[e-x,h/2,s-z]),shell=batch(T);
    if(outline){
      // Source roof triangles face down in XZ. The far material is one-sided.
      const indices=outline[1];
      for(let i=0;i<indices.length;i+=3)
        shell.triangle(roof[indices[i]],roof[indices[i+2]],roof[indices[i+1]],0xffffff);
    }else{
      shell.triangle(roof[3],roof[0],roof[2],0xffffff);
      shell.triangle(roof[0],roof[1],roof[2],0xffffff);
    }
    ring.forEach((p,i)=>{
      const line=profile(p,ring[(i+1)%ring.length]).map(([e,y,s])=>[e-x,y-centreY,s-z]);
      supportFace(shell,line,h/2,0xffffff);
    });
    const mesh=shell.mesh(material);
    mesh.position.set(x,centreY,z);
    return mesh;
  }

  function buildCity(T,data,grade,clock,profile=null) {
    const walls=batch(T), solids=batch(T), roads=batch(T);
    // Keep sub-metre terrain crossings precise in the Float32 position buffer.
    const support=profile ? batch(T) : null;
    let origin;
    const tones=['#d3ccc0','#b9c8c9','#e1d8c8','#bccdd1','#b2cbd7','#a7c1cb'];
    for(const packet of data.blocks) {
      const view=new DataView(bytes(packet).buffer);
      let offset=0;
      function word() {const n=view.getInt16(offset,true); offset+=2; return n;}
      while(offset<view.byteLength) {
        const height=word()/10, style=word(), rings=word(), count=word(), indices=word();
        const lengths=Array.from({length:rings},word);
        const points=Array.from({length:count},()=>[word(),word()]);
        const roofIndices=Array.from({length:indices},word);
        const x=points.reduce((s,p)=>s+p[0],0)/count, z=points.reduce((s,p)=>s+p[1],0)/count;
        if(window.HarbourLandmarks?.replaces(x,z,height) || (clock && clock.matches(x,z,height))) continue;
        const floors=points.map(([e,s])=>Math.max(1,grade(e,s)));
        const top=Math.max(Math.max(...floors)+1,floors.reduce((a,b)=>a+b,0)/count+height);
        const roof=points.map(([e,s])=>[e,top,s]);
        const ink=tones[Math.abs(style)%tones.length];
        // Restrict the repeating texture to complete bays above the contact line.
        // This is a material boundary only. Roof and cornice stay unchanged.
        const contacts=[];
        let base=null;
        if(profile){
          origin??=points[0];
          let first=0;
          for(const length of lengths){
            for(let k=0;k<length;k++)contacts.push(profile(points[first+k],points[first+(k+1)%length]));
            first+=length;
          }
          const high=Math.max(...contacts.flat().map(p=>p[1]));
          base=top-3.7*Math.floor((top-high)/3.7);
        }
        let start=0;
        for(const length of lengths) {
          for(let k=0;k<length;k++) {
            const i=start+k,j=start+(k+1)%length;
            const [ex,sz]=points[i],[fx,tz]=points[j];
            if(profile) supportFace(support,contacts[i].map(([e,y,s])=>[e-origin[0],y,s-origin[1]]),base,ink);
            const a=[ex,base??(floors[i]-1),sz],b=[fx,base??(floors[j]-1),tz];
            const span=Math.hypot(fx-ex,tz-sz)/4, h1=(top-a[1])/3.7,h2=(top-b[1])/3.7;
            walls.triangle(a,b,roof[j],ink,[0,-h1,span,-h2,span,0]);
            walls.triangle(a,roof[j],roof[i],ink,[0,-h1,span,0,0,0]);
            // Projecting cornice on taller blocks casts a small shadow onto the facade.
            if(height>28 && length>=3) {
              const dx=fx-ex,dz=tz-sz,len=Math.hypot(dx,dz);
              if(!len) continue;
              const sign=(dz*(ex-x)-dx*(sz-z))>=0?1:-1;
              const ox=sign*.45*dz/len,oz=-sign*.45*dx/len;
              const p=[ex+ox,top-.45,sz+oz],q=[fx+ox,top-.45,tz+oz];
              solids.triangle(p,q,roof[j],'#afbab9'); solids.triangle(p,roof[j],roof[i],'#e2dfd3');
            }
          }
          start+=length;
        }
        for(let k=0;k<indices;k+=3)
          solids.triangle(roof[roofIndices[k]],roof[roofIndices[k+1]],roof[roofIndices[k+2]],'#c5c9c3');
      }
    }
    // One permanent neutral shell per surveyed block. Both district detail
    // levels omit these records, so tile arrivals cannot double the buildings.
    for(const {old,height,ring,faces} of data.rentals || []) {
      const floors=old.map(([x,z])=>Math.max(1,grade(x,z)));
      const top=Math.max(Math.max(...floors)+1,floors.reduce((a,b)=>a+b,0)/old.length+height/10);
      const feet=ring.map(([x,z])=>[x,Math.max(1,grade(x,z))-1,z]);
      const roof=ring.map(([x,z])=>[x,top,z]);
      for(let i=0;i<ring.length;i++) {
        const j=(i+1)%ring.length;
        solids.triangle(feet[i],feet[j],roof[j],'#d8d6ca');
        solids.triangle(feet[i],roof[j],roof[i],'#d8d6ca');
      }
      for(const [i,j,k] of faces) solids.triangle(roof[i],roof[j],roof[k],'#afc4c2');
    }
    if(clock && !window.HarbourLandmarks) {
      const floor=Math.max(1,grade(...clock.centre));
      clock.draw((face,ink)=>{
        const pts=face.map(([x,h,z])=>[x,h+floor,z]);
        for(let i=1;i+1<pts.length;i++) solids.triangle(pts[0],pts[i],pts[i+1],ink);
      });
    }
    for(const [width,path] of data.roads) for(let i=1;i<path.length;i++) {
      const [x,z,lift=0]=path[i-1],[x2,z2,lift2=0]=path[i];
      const dx=x2-x,dz=z2-z,len=Math.hypot(dx,dz);
      if(!len) continue;
      const ox=dz/len*width/2, oz=-dx/len*width/2;
      function edge(t,side) {
        const e=x+dx*t+ox*side,s=z+dz*t+oz*side;
        return [e,Math.max(1,grade(e,s))+1.1+lift+(lift2-lift)*t,s];
      }
      const steps=Math.ceil(len/30);
      let a=edge(0,-1),b=edge(0,1);
      for(let k=1;k<=steps;k++) {
        const c=edge(k/steps,1),d=edge(k/steps,-1);
        roads.triangle(a,b,c,'#74787a'); roads.triangle(a,c,d,'#74787a');
        a=d;b=c;
      }
    }
    const mat=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const facade=illuminated(mat()); facade.map=windowTexture(T);
    const group=new T.Group();
    for(const mesh of [walls.mesh(facade),solids.mesh(mat()),roads.mesh(mat())]) {
      mesh.castShadow=true; mesh.receiveShadow=true; group.add(mesh);
    }
    if(origin){
      const mesh=support.mesh(mat());
      mesh.position.set(origin[0],0,origin[1]);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    return group;
  }

  function illuminated(material){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 facadePos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 pFacade=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
         pFacade=instanceMatrix*pFacade;
        #endif
        facadePos=(modelMatrix*pFacade).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec3 facadePos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(fogColor.r<0.27 && facadePos.y>9. && abs(normal.y)<.65){
          vec2 cell=vec2((facadePos.x+facadePos.z)*.17,facadePos.y*.21);
          float hash=fract(sin(dot(floor(cell),vec2(13.53,73.71)))*438.93);
          vec2 w=abs(fract(cell)-.5);
          if(hash>.56&&w.x<.38&&w.y<.33)outgoingLight+=mix(vec3(.25,.62,1.),vec3(1.,.63,.21),step(.77,hash))*2.15;
        }
        #include <opaque_fragment>`);
    };
    return material
  }
  function districts(T,data,terrain,environment){
 const {grade}=terrain;
 const tiles=data.tiles.map(([x,z,blocks,id])=>({x,z,blocks,id,sphere:new T.Sphere(new T.Vector3(x,120,z),840)}));
 // Only exact district contents with the corresponding pinned source packet.
 const hungFuk=tiles.find(t=>(
   (t.id===0xccc12beb31766 && t.blocks.length===20) ||
   (t.id===0x3fbedbb671623 && t.blocks.length===30)) &&
   data.sourceHashes?.['station-areas/station-5-9.json']==='327611c535015abf3bad390f7e2bf46a10ba552b3027aa27e85a306460759722');
 const hoiLai=tiles.filter(t=>(
   (t.id===0xa6efd294cd9e3 && t.blocks.length===10) ||
   (t.id===0x3cd509ff79836 && t.blocks.length===15)) &&
   data.sourceHashes?.['station-areas/station-8-12.json']==='b6882812e742b8f4e797d828788dc54f114fd303fcb46b1e4cd5efd8bd2874a2');
 for(const tile of hoiLai)tile.outlines=data.hoiLaiRoofs[tile.id];
 const kwaiChung=tiles.filter(t=>(
   (t.id===0xa33375e2f1402 && t.blocks.length===10) ||
   (t.id===0x4331d04f0750d && t.blocks.length===15) ||
   (t.id===0x64381bfff54d5 && t.blocks.length===10)) &&
   data.sourceHashes?.['station-areas/station-8-11.json']==='d3dab96021b95c1c865ad71181ec3c2e3a8b1cdb6cb95da87e4a1a8cdf791a0b');
 for(const tile of kwaiChung)tile.outlines=data.kwaiChungRoofs[tile.id];
 const siuHong=tiles.filter(t=>(t.id===0xdcf935dc73243 || t.id===0x92156829a237a) && t.blocks.length===15 &&
   data.sourceHashes?.['station-areas/station-4-10.json']==='290e0002398b05a5c5570be5e84da775bac792f86411e3848727bf9751191f55');
 const siuHo=tiles.find(t=>t.id===0x851b344f611a4 && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-4-10.json']==='290e0002398b05a5c5570be5e84da775bac792f86411e3848727bf9751191f55');
 if(siuHo)siuHo.outlines=[data.siuHoRoof];
 const richlandPsps=tiles.filter(t=>(
   (t.id===0x1ec7ce25d47e3 && t.blocks.length===25) ||
   (t.id===0x002c9a409324a && t.blocks.length===30)) &&
   data.sourceHashes?.['station-areas/station-10-12.json']==='df7301774ed5c9ef9dedeed39d6df6bed22cdc7c883be4cfdd4e7c9c351e58fb');
 for(const tile of richlandPsps)tile.outlines=data.richlandPspsRoofs[tile.id];
 const tsuiWan=tiles.find(t=>t.id===0x392d5c51e165a && t.blocks.length===10 &&
   data.sourceHashes?.['station-areas/station-10-14.json']==='9e91016c32e8099598fcc6d3ffcc8e8ce39fe29a56fd7bb394296fe7357b30f3');
 if(tsuiWan)tsuiWan.outlines=data.tsuiWanRoofs[tsuiWan.id];
 const tungNing=tiles.find(t=>t.id===0x0271fdcd2d005 && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-10-13.json']==='27ae18d2f281897b3a533a42da0e9cba91bb1f02cf70399c406ecbe4668735bc');
 if(tungNing)tungNing.outlines=data.tungNingRoofs[tungNing.id];
 const yuWai=tiles.find(t=>t.id===0x0dc726f7e22be && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-9-11.json']==='2577690e436695c10bd06254570189ee52de7da23af83c570c4c875e4057ca24');
 if(yuWai)yuWai.outlines=data.yuWaiRoofs[yuWai.id];
 const hinYiu=tiles.find(t=>t.id===0x341b01790efca && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-9-11.json']==='2577690e436695c10bd06254570189ee52de7da23af83c570c4c875e4057ca24');
 if(hinYiu)hinYiu.outlines=data.hinYiuRoofs[hinYiu.id];
 const kwaiChi=tiles.find(t=>t.id===0xf8af1e12e5619 && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-8-11.json']==='d3dab96021b95c1c865ad71181ec3c2e3a8b1cdb6cb95da87e4a1a8cdf791a0b');
 if(kwaiChi)kwaiChi.outlines=data.kwaiChiRoofs[kwaiChi.id];
 const hinKeng=tiles.filter(t=>(t.id===0x84e4923c3865a || t.id===0xe815b7821c5de) && t.blocks.length===5 &&
   data.sourceHashes?.['station-areas/station-9-11.json']==='2577690e436695c10bd06254570189ee52de7da23af83c570c4c875e4057ca24');
 for(const tile of hinKeng)tile.outlines=data.hinKengRoofs[tile.id];
 const supported=[...hinKeng,kwaiChi,tungNing,yuWai,hinYiu,tsuiWan,hungFuk,...hoiLai,...kwaiChung,...siuHong,siuHo,...richlandPsps].filter(Boolean);
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),box=new T.BoxGeometry(),mat=illuminated(new T.MeshLambertMaterial({color:0xa8bec4}));
 const detail=window.CityDetail??={};
 const url=new URL('districts/',document.currentScript?.src||location.href);
 let active=0,serial=0;
 function release(t){if(t.fine){environment.remove(t.fine);t.fine.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()});t.fine=null}}
 function update(cam){
  cam.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const q=FlightQuality.level;let pending=false,built=false;
  const stride=q?2:1;
  for(const tile of supported){
    if(tile.stride===stride)continue;
    release(tile);
    if(tile.coarse){
      environment.remove(tile.coarse);
      for(const mesh of tile.coarse.children)mesh.geometry.dispose();
      tile.coarse=null;
    }
    tile.stride=stride;
    tile.profile=groundProfile(T,data,terrain,stride);
  }
  for(const t of tiles)t.d=Math.hypot(cam.position.x-t.x,cam.position.z-t.z);
  tiles.sort((a,b)=>a.d-b.d);
  for(const t of tiles){
   const visible=t.d<[24000,14000,9500][q]&&frustum.intersectsSphere(t.sphere);
   if(t.coarse)t.coarse.visible=false;
   if(t.fine)t.fine.visible=false;
   if(t.d>[5600,3600,2400][q])release(t);
   if(!visible)continue;
   const near=t.d<[3600,2250,1400][q];
   if(near&&!t.fine&&!t.failed){
    pending=true;
    if(detail[t.id]&&!built){t.fine=buildCity(T,{blocks:[detail[t.id]],roads:[]},grade,null,t.profile);environment.add(t.fine);built=true}
    else if(!detail[t.id]&&!t.loading&&active<2){
     const tag=document.createElement('script');t.loading=true;active++;
     tag.src=new URL(t.id+'.js',url);
     tag.onload=tag.onerror=()=>{active--;t.failed=!detail[t.id];tag.remove()};document.head.append(tag)
    }
   }
   if(near&&t.fine){t.fine.visible=true;continue}
   if(t.profile&&!t.coarse){
    t.coarse=new T.Group();
    for(let i=0;i<t.blocks.length;i+=5){
      t.coarse.add(contactProxy(T,t.blocks.slice(i,i+5),grade,t.profile,mat,t.outlines?.[i/5]));
    }
    environment.add(t.coarse);
   }
   if(!t.coarse){
    const a=t.blocks,m=new T.InstancedMesh(box,mat,a.length/5);
    for(let i=0;i<a.length;i+=5){const [x,z,w,d,h]=a.slice(i,i+5);m.setMatrixAt(i/5,matrix.makeScale(w,h,d).setPosition(x,Math.max(1,grade(x,z))+h/2,z))}
    m.computeBoundingSphere();t.coarse=m;environment.add(m)
   }
   t.coarse.visible=true;
  }
  return pending
 }
 return update
}

  function create(canvas,options={}) {
    const T=window.THREE;
    if(!T || !canvas) return null;
    let renderer;
    try { renderer=new T.WebGLRenderer({canvas,antialias:options.antialias!==false,alpha:false}); }
    catch { return null; }
    const scene=new T.Scene(), environment=new T.Group();
    const camera=new T.PerspectiveCamera(51,1,1,140000);
    scene.add(environment);
    scene.background=new T.Color('#b1cee0');
    scene.fog=new T.FogExp2('#bad1d9',.000043);
    const dome=new T.Mesh(new T.SphereGeometry(95000,32,16),new T.ShaderMaterial({
      uniforms:{horizon:{value:new T.Color()},zenith:{value:new T.Color()},sunTint:{value:new T.Color()},sunDir:{value:new T.Vector3()}},
      side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform vec3 horizon,zenith,sunTint,sunDir; varying vec3 dir;void main(){vec3 n=normalize(dir);
        float t=pow(clamp(n.y,0.,1.),.48);
        vec3 c=mix(horizon,zenith,t);
        c+=sunTint*(.55*pow(max(0.,dot(n,sunDir)),24.)+smoothstep(.9996,.9999,dot(n,sunDir)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`
    }));
    dome.renderOrder=-9;
    environment.add(dome);
    const data=options.data || window.HarbourThreeData;
    let updateTiles,revision=-1;const terrain=data && makeTerrain(T,data);
    if(terrain) {
      environment.add(terrain.mesh);
      updateTiles=districts(T,data,terrain,environment);
      const geo=terrain.mesh.geometry,full=geo.index,low=[],n=data.cols;
      for(let j=0;j<data.rows-1;j+=2)for(let i=0;i<n-1;i+=2){
       const a=j*n+i,b=j*n+Math.min(i+2,n-1),c=Math.min(j+2,data.rows-1)*n+i;
       low.push(a,c,b,b,c,c+b-a)
      }
      const coarse=new T.Uint32BufferAttribute(low,1);
      terrain.detail=level=>geo.setIndex(level?coarse:full);
      environment.add(buildCity(T,data,terrain.grade,typeof HarbourTstClock==='undefined'?null:HarbourTstClock));
    }
    const sky=new T.HemisphereLight(0xddefff,0xbca68b,1.65);
    const sun=new T.DirectionalLight(0xffedcd,2.2);
    sun.castShadow=true; sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-800,right:800,top:800,bottom:-800,near:1,far:5600});
    sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias=.65;
    environment.add(sky,sun,sun.target);
    renderer.shadowMap.enabled=options.shadows!==false;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const mirror=new T.WebGLRenderTarget(512,384);
    const reflected=new T.PerspectiveCamera(), projection=new T.Matrix4();
    const waterMat=new T.ShaderMaterial({
      uniforms:{waterTint:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},sunTint:{value:new T.Color()},reflection:{value:mirror.texture},time:{value:0},projection:{value:projection}, useMirror:{value:options.reflections!==false?1:0}},
      vertexShader:`uniform mat4 projection; varying vec4 reflected; varying vec3 pos;
        void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;reflected=projection*w;
        gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:`uniform vec3 waterTint,horizon,sunDir,sunTint;uniform sampler2D reflection;uniform float time,useMirror;varying vec4 reflected;varying vec3 pos;
        void main(){vec3 v=normalize(cameraPosition-pos); vec2 p=pos.xz;
        vec2 waves=vec2(sin(p.x*.046+p.y*.029+time*.85)+.44*sin(p.y*.081-time),
                        cos(p.y*.051-p.x*.021+time*.64));
        vec2 uv=clamp(reflected.xy/reflected.w*.5+.5+waves*.0025,.002,.998);
        vec3 sky=horizon; if(useMirror>.5) sky=texture2D(reflection,uv).rgb;
        float fres=.18+.64*pow(1.-abs(v.y),3.);
        vec3 c=mix(waterTint,sky,fres)+waterTint*.045*waves.x+sunTint*.32*pow(max(0.,dot(reflect(-sunDir,normalize(vec3(waves.x*.065,1.,waves.y*.065))),v)),42.);
        if(horizon.r<.09 && v.y<.5){
          float angle=atan(v.x,v.z);float streak=sin(angle*72.+sin(angle*19.)*2.6+waves.x*.63);
          float glint=pow(max(streak,0.),12.)*pow(.5+.5*sin(pos.z*1.2+waves.y*2.+time),3.);
          c+=glint*mix(vec3(.22,.48,.78),vec3(.94,.51,.18),step(0.,sin(v.x*27.)))*.19*smoothstep(.0,.035,v.y)*(1.-smoothstep(.08,.38,v.y));
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
    });
    const water=new T.Mesh(new T.PlaneGeometry(170000,170000),waterMat);
    water.rotation.x=-Math.PI/2; environment.add(water);
    const desired=new T.Vector3(),aim=new T.Vector3(),target=new T.Vector3(),direction=new T.Vector3();
    let mode='orbit',heading=0,pitch=18,distance=1900,first=true,last=null,frame=0,disposed=false;
    target.set(-3600,65,15680);
    const spectatorEye=new T.Vector3(-3600,180,16100);
    function setCamera(pose={}) {
      if(pose.target) target.fromArray(pose.target);
      if(pose.eye) spectatorEye.fromArray(pose.eye);
      if(pose.mode && pose.mode!==mode) { mode=pose.mode; first=true; }
      if(Number.isFinite(pose.heading)) heading=pose.heading;
      if(Number.isFinite(pose.pitch)) pitch=clamp(pose.pitch,-85,89);
      if(Number.isFinite(pose.distance)) distance=clamp(pose.distance,.5,60000);
      if(pose.snap) first=true;
    }
    function resize() {
      const w=Math.max(1,canvas.clientWidth||canvas.width), h=Math.max(1,canvas.clientHeight||canvas.height);
      const ratio=Math.min(window.devicePixelRatio||1,FlightQuality.ratio);
      if(renderer.getPixelRatio()!==ratio) renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
    }
    const lightOffset=new T.Vector3(-1300,2300,-900), mirrorLook=new T.Vector3();
    const lighting={
      day:{horizon:0xc6dce5,zenith:0x649ac8,water:0x296b78,direct:0xffeed4,ambient:0xdcefff,ground:0xb4a38d,power:2.2,fill:1.65,offset:[-1300,2300,-900],fog:.000043},
      sunset:{horizon:0xffb288,zenith:0x686f9f,water:0x414d63,direct:0xffae69,ambient:0xf5c3b7,ground:0x947b82,power:2.1,fill:1.1,offset:[-1900,430,-1100],fog:.000065},
      night:{horizon:0x344459,zenith:0x0b132c,water:0x101f30,direct:0xa7cfff,ambient:0xaebfe1,ground:0x585571,power:.50,fill:.45,offset:[1100,1400,-1500],fog:.000067}
    };
    function setLighting(name){
      const preset=Object.hasOwn(lighting,name)?lighting[name]:lighting.day;
      scene.fog.color.setHex(preset.horizon);scene.fog.density=preset.fog;
      scene.background.copy(scene.fog.color);
      lightOffset.fromArray(preset.offset);
      sun.color.setHex(preset.direct);sun.intensity=preset.power;
      sky.color.setHex(preset.ambient);sky.groundColor.setHex(preset.ground);sky.intensity=preset.fill;
      for(const u of [dome.material.uniforms,waterMat.uniforms]){
        u.horizon.value.copy(scene.fog.color);
        u.sunDir.value.copy(lightOffset).normalize();
        u.sunTint.value.copy(sun.color).multiplyScalar(preset.power*.55);
      }
      dome.material.uniforms.zenith.value.setHex(preset.zenith);
      waterMat.uniforms.waterTint.value.setHex(preset.water);
      sun.shadow.bias=-.00012;frame=0;
    }
    const look=new T.Vector3(), seaPlane=new T.Plane(new T.Vector3(0,1,0),0);
    function render(seconds=0) {
      if(disposed || !Number.isFinite(seconds)) return;
      const dt=last===null?0:clamp(seconds-last,0,.16); last=seconds;
      const a=heading*radians,b=pitch*radians;
      direction.set(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b));
      if(mode==='spectator'){desired.copy(spectatorEye);aim.copy(target);}
      else if(mode==='first-person') {desired.copy(target);aim.copy(target).addScaledVector(direction,120);}
      else {
        desired.copy(target).addScaledVector(direction,-distance);
        desired.y=target.y+Math.sin(b)*distance;
        aim.copy(target);
      }
      const blend=first?1:1-Math.exp(-dt*(mode==='follow'?4:10));first=false;
      camera.position.lerp(desired,blend);look.lerp(aim,blend);camera.lookAt(look);
      sun.target.position.copy(target);sun.position.copy(target).add(lightOffset);
      FlightQuality.sample(performance.now());
      if(revision!==FlightQuality.rev){
        revision=FlightQuality.rev;resize();terrain?.detail(FlightQuality.level);
        renderer.shadowMap.enabled=options.shadows!==false && !FlightQuality.level;
        waterMat.uniforms.useMirror.value=FlightQuality.level || options.reflections===false?0:1;
        frame=0;canvas.dataset.level=FlightQuality.level;
      }
      canvas.dataset.loading=String(updateTiles?.(camera) || 0);
      if(waterMat.uniforms.useMirror.value && (frame++%3===0 || dt===0)) {
        camera.updateMatrixWorld();
        reflected.copy(camera);reflected.position.y*=-1;
        mirrorLook.copy(look);mirrorLook.y*=-1;reflected.up.set(0,-1,0);reflected.lookAt(mirrorLook);
        reflected.updateMatrixWorld();
        projection.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
        water.visible=false;renderer.clippingPlanes=[seaPlane];renderer.setRenderTarget(mirror);renderer.render(scene,reflected);
        renderer.setRenderTarget(null);renderer.clippingPlanes=[];water.visible=true;
      }
      waterMat.uniforms.time.value=seconds;
      renderer.render(scene,camera);canvas.dataset.triangles=renderer.info.render.triangles;canvas.dataset.draws=1+Number(canvas.dataset.draws||0);
    }
    function dispose() {
      if(disposed)return;disposed=true;
      environment.traverse(obj=>{if(obj.isInstancedMesh)obj.dispose();obj.geometry?.dispose(); if(obj.material){obj.material.map?.dispose();obj.material.dispose();}});
      sun.shadow.dispose(); mirror.dispose();renderer.dispose();scene.remove(environment);
    }
    resize();setCamera(options.camera);setLighting(options.lighting);
    return {scene,camera,renderer,grade:terrain?.grade || (()=>0),setCamera,setLighting,resize,render,dispose};
  }
  return {create};
})();


