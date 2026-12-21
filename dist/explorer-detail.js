// Dedicated map materials. The training desk and classroom builds use the base renderer.
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('classic') === '1') return;

  // Older preview links used walk=1 for this same camera.
  const query=new URLSearchParams(location.search);
  if(query.get('fly')==='1'||query.get('walk')==='1'){
    const note=document.getElementById('map-view-note');
    if(!note.dataset.pendingView)note.dataset.pendingView='first';
  }

  // Geometry and camera positions arrive in renderer units. Use metres for
  // clearance and keep only vertical building faces, indexed in 64 m cells.
  window.ExplorerCollision=function(){
    const unit=.022, radius=1.6, cells=new Map(), shops=new WeakSet();
    const bin=x=>Math.floor(x/64);
    const key=(i,j)=>i*8192+j;
    function wall(x,z,u,v,low,high){
      if(high-low<1 || Math.hypot(u-x,v-z)<.15)return;
      for(let i=bin(Math.min(x,u));i<=bin(Math.max(x,u));i++)
        for(let j=bin(Math.min(z,v));j<=bin(Math.max(z,v));j++){
          const id=key(i,j);
          let cell=cells.get(id);
          if(!cell)cells.set(id,cell={data:new Float32Array(96),size:0,top:-Infinity});
          if(cell.size===cell.data.length){
            const next=new Float32Array(cell.size*2);
            next.set(cell.data);
            cell.data=next;
          }
          const a=cell.data,k=cell.size;
          a[k]=x;a[k+1]=z;a[k+2]=u;a[k+3]=v;a[k+4]=low;a[k+5]=high;
          cell.size+=6;
          cell.top=Math.max(cell.top,high);
        }
    }
    function face(points){
      if(points.length!==4)return;
      const [a,b,c,d]=points;
      const low=Math.min(a[1],b[1],c[1],d[1]),high=Math.max(a[1],b[1],c[1],d[1]);
      if(high-low<unit)return;
      // Opposite corners span the full horizontal length for either winding.
      const dx=c[0]-a[0],dz=c[2]-a[2];
      const epsilon=.0001*(Math.abs(dx)+Math.abs(dz));
      if(Math.abs(dx*(b[2]-a[2])-dz*(b[0]-a[0]))>epsilon ||
         Math.abs(dx*(d[2]-a[2])-dz*(d[0]-a[0]))>epsilon)return;
      wall(a[0]/unit,a[2]/unit,c[0]/unit,c[2]/unit,low/unit,high/unit);
    }
    function shop(item,floor){
      if(shops.has(item))return;
      shops.add(item);
      const {x,z,w,c,s}=item;
      const a=x-.38*s,b=z+.38*c;
      wall(a,b,a+w*c,b+w*s,floor/unit-8,floor/unit+6.95);
    }
    // Sweep a disc against finite wall segments and their round ends. Project
    // the remaining motion onto the tangent, then check again at corners.
    function slide(from,to){
      let {x,z}=from,dx=to.x-x,dz=to.z-z;
      const bottom=Math.min(from.y,to.y)-.3,top=Math.max(from.y,to.y)+.3;
      for(let pass=0;pass<3;pass++){
        const speed2=dx*dx+dz*dz;
        if(speed2<1e-12)break;
        let hit=1,nx=0,nz=0;
        function contact(t,a,b){
          if(t<0||t>=hit||a*dx+b*dz>=-1e-9)return;
          hit=t;nx=a;nz=b;
        }
        function cap(a,b){
          const rx=x-a,rz=z-b,dot=rx*dx+rz*dz;
          if(dot>=0)return;
          const r2=rx*rx+rz*rz,det=dot*dot-speed2*(r2-radius*radius);
          if(det<0)return;
          const t=Math.max(0,(-dot-Math.sqrt(det))/speed2);
          if(t>=hit)return;
          const length=Math.hypot(rx+t*dx,rz+t*dz);
          if(length>0)contact(t,(rx+t*dx)/length,(rz+t*dz)/length);
        }
        const west=Math.min(x,x+dx)-radius,east=Math.max(x,x+dx)+radius;
        const north=Math.min(z,z+dz)-radius,south=Math.max(z,z+dz)+radius;
        for(let i=bin(west);i<=bin(east);i++)for(let j=bin(north);j<=bin(south);j++){
          const cell=cells.get(key(i,j));
          if(!cell||cell.top<bottom)continue;
          const data=cell.data;
          for(let k=0;k<cell.size;k+=6){
            if(data[k+5]<bottom||data[k+4]>top)continue;
            const a=data[k],b=data[k+1],u=data[k+2],v=data[k+3];
            if(Math.max(a,u)<west||Math.min(a,u)>east||Math.max(b,v)<north||Math.min(b,v)>south)continue;
            const length=Math.hypot(u-a,v-b),c=(u-a)/length,s=(v-b)/length;
            const gap=(z-b)*c-(x-a)*s,side=gap<0?-1:1,approach=side*(s*dx-c*dz);
            if(approach>1e-9){
              const t=Math.max(0,(Math.abs(gap)-radius)/approach);
              const along=(x+t*dx-a)*c+(z+t*dz-b)*s;
              if(along>=0&&along<=length)contact(t,-s*side,c*side);
            }
            cap(a,b);cap(u,v);
          }
        }
        x+=dx*hit;z+=dz*hit;
        if(hit===1)break;
        const normal=nx*dx+nz*dz;
        dx=(dx-normal*nx)*(1-hit);
        dz=(dz-normal*nz)*(1-hit);
      }
      return {x,z};
    }
    function constrain(map,next,eye){
      const start=eye(map),end=eye(next);
      // Don't race the first draw of a district when a deep link opens.
      if(typeof HarbourOutdoors!=='undefined' && HarbourOutdoors.surveys?.some(s=>{
        if(!s.loading || !s.near)return false;
        const [l,t,r,b]=s.bounds;
        return end.x>=l-10 && end.x<=r+10 && end.z>=t-10 && end.z<=b+10;
      }))return map;
      const safe=slide(start,end);
      if(Math.hypot(safe.x-end.x,safe.z-end.z)<1e-7)return next;
      return {x:next.x+(safe.x-end.x)/87,y:next.y+(safe.z-end.z)/58};
    }
    // At street height the normal orbital near plane would clip a wall
    // long before contact. Shorten it only near a cell with tall enough walls.
    function closeToWall(view){
      const reach=view.distance*view.cp;
      const x=(view.target[0]-view.s*reach)/unit,z=(view.target[2]+view.c*reach)/unit;
      const y=(view.target[1]+view.distance*view.sp)/unit;
      for(let i=bin(x-40);i<=bin(x+40);i++)for(let j=bin(z-40);j<=bin(z+40);j++){
        if(cells.get(key(i,j))?.top>=y-.3)return true;
      }
      return false;
    }
    return {face,shop,slide,constrain,closeToWall};
  };

  // Offset from the normal eye position, in the same metres as buildings.
  // Moving the target vertically translates the eye and focus together.
  let offset=0, minimum=0, step=1, place, onboard, redrawCamera;
  function updateAltitude(value){
    const next=Math.max(minimum,Math.min(10000,value));
    if(next===offset)return;
    offset=next;
    window.ExplorerAltitude.changed?.(offset);
  }
  window.ExplorerAltitude={
    get metres(){return offset;},
    refresh(){redrawCamera?.();},
    move(direction,rate=1){
      updateAltitude(direction ? offset+direction*step*rate : 0);
      redrawCamera?.();
    },
    apply(view,map,selected,height){
      const unit=.022;
      const [x,y,z]=view.target;
      const reach=view.distance*view.cp;
      const floor=height(x-view.s*reach,z+view.c*reach);
      const eye=y+view.distance*view.sp;
      // The market pavement is raised above the raw terrain surface.
      const pavement=(map.onboard && !selected?.terrace && !selected?.stadium) || (selected?.market && view.spectator)
        ? (typeof HarbourOutdoors==='undefined'?0:HarbourOutdoors.pathLift) : 0;
      minimum=Math.min(0,Math.ceil((floor+pavement+(map.onboard ? .65 : 1)*unit-eye)/unit-1e-6));
      step=map.onboard||view.spectator ? 1 : map.zoom>=12 ? 5 : map.zoom>=2 ? 25 : map.zoom>=.5 ? 100 : 500;
      updateAltitude(place!==selected||onboard!==!!map.onboard ? 0 : offset);
      place=selected;
      onboard=!!map.onboard;
      if(onboard)window.ExplorerAltitude.onFlight?.(map,eye/unit+offset,selected);
      if(!offset)return;
      view.target=[x,y+offset*unit,z];
      view.lowCamera=eye+offset*unit-floor<2;
    }
  };

  // Apply the extended limit before play.js frames direct links.
  if (typeof FlightView!=='undefined') FlightView.maxChartZoom=FlightView.maxParkChartZoom;

  // Only the additional survey layer is optional. Native terrain, local
  // landmark art and the illustrated exterior materials stay independent.
  let aerialOn=false, refreshChart, refreshOrbit;
  const preference='harbour.explorer.aerial';
  try { aerialOn=localStorage.getItem(preference)==='on'; } catch {}
  HarbourGroundDetail.aerial={
    get enabled() { return aerialOn; },
    set enabled(value) {
      aerialOn=!!value;
      try { localStorage.setItem(preference,aerialOn?'on':'off'); } catch {}
      if (!aerialOn && streaming) stop(streaming.owner);
      refreshChart?.();
      refreshOrbit?.();
    }
  };

  // Hong Kong SAR Government, Lands Department Imagery Map and CSDI
  // Building layer. Each atlas covers 1,024 metres at 0.5 m per sample.
  const surveys = [
    {x:-4096, z:14848, src:'explorer-tst.webp'},
    {x:-5376, z:16640, src:'explorer-central.webp'},
    {x:-3328, z:16896, src:'explorer-wan-chai.webp'}
  ];
  const span = 1024;
  function surveyAt(x,z) {
    const edge = live ? 96 : 0;
    return surveys.find(s => x>=s.x+edge && x<s.x+span-edge && z>=s.z+edge && z<s.z+span-edge);
  }

  // A static or offline build keeps the three embedded surveys. The preview
  // advertises a same-origin XYZ service with CSDI roof relief.
  const live = typeof document !== 'undefined' && document.documentElement.dataset.survey === 'live';
  const inHK = (x,z) => x>=-40000 && x<=26000 && z>=-16000 && z<=33000;
  const snap = m => Math.round(m/128)*128;
  // Keep compressed tiles across short pans and mode changes. Decoded
  // bitmaps are short-lived, and the SVG only retains its visible neighbourhood.
  const mobile = live && (innerWidth<760 || navigator.deviceMemory<=4);
  const blobs=new Map(), manifests=new Map(), requests=new Map();
  function remember(cache,key,value,limit) {
    cache.delete(key);
    cache.set(key,value);
    if (cache.size>limit) cache.delete(cache.keys().next().value);
    return value;
  }
  const idOf = ([i,j]) => i+'/'+j;
  let streaming;
  function stop(owner) {
    if (streaming?.owner !== owner) return;
    clearTimeout(streaming.timer);
    clearTimeout(streaming.flush);
    streaming.cancel.abort();
    streaming=null;
  }
  async function get(path,signal) {
    const response=await fetch('/survey/'+path,{signal});
    if (!response.ok) throw Error('Survey unavailable');
    return response;
  }
  const concurrency = live && navigator.connection?.saveData ? 2 : 3;
  async function tileData(id,signal) {
    // Bound requests across camera changes as well as within each window.
    while (!blobs.has(id) && !requests.has(id) && requests.size>=concurrency) {
      await Promise.race(requests.values()).catch(()=>{});
      if (signal.aborted) return;
    }
    if (blobs.has(id)) return remember(blobs,id,blobs.get(id),mobile?64:128);
    if (!requests.has(id)) {
      // Let up to three tiles finish through a camera change. A new
      // window sharing a pending XYZ request joins its existing promise.
      const job=get(id+'.webp').then(async response=>{
        const blob=await response.blob();
        if (!response.headers.get('cache-control')?.includes('no-store'))
          remember(blobs,id,blob,mobile?64:128);
        return blob;
      }).finally(()=>requests.delete(id));
      requests.set(id,job);
    }
    return requests.get(id);
  }
  function stream(owner,x,z,size,draw,view) {
    const cx=snap(x), cz=snap(z), key=[cx,cz,size].join('/');
    const east=view?Math.ceil(view.halfEast/64)*64:256;
    const south=view?Math.ceil(view.halfSouth/64)*64:256;
    if (streaming?.owner===owner && streaming.key===key &&
        streaming.east===east && streaming.south===south && !streaming.retry) return;
    if (streaming) stop(streaming.owner);
    const cancel=new AbortController(), signal=cancel.signal;
    const state=streaming={owner,key,cancel,x:cx-size/2,z:cz-size/2,size,east,south};
    async function load() {
      try {
        const list=manifests.get(key) || remember(manifests,key,
          await (await get('window/'+key,signal)).json(),24);
        if (signal.aborted) return;
        // The snapped camera can move another 64 m before the next
        // request. Include that margin, but skip distant off-screen tiles.
        const tiles=list.filter(([, ,u,v])=>
          Math.abs(u+71-size/2)<=east+145 && Math.abs(v+71-size/2)<=south+145);
        state.ids=new Set(tiles.map(idOf));
        // Preserve priority within each group. Reuse local imagery first.
        tiles.sort((a,b)=>Number(blobs.has(idOf(b)))-Number(blobs.has(idOf(a))));
        let count=0;
        const failed=new Set();
        async function worker() {
          while (!signal.aborted && tiles.length) {
            const tile=tiles.shift(), id=idOf(tile);
            try {
              const blob=await tileData(id,signal);
              if (!signal.aborted) await draw(state,tile,blob,++count);
            } catch {
              if (signal.aborted) return;
              blobs.delete(id);
              if (!failed.has(id)) { failed.add(id); tiles.push(tile); }
            }
          }
        }
        await Promise.all(Array.from({length:concurrency},worker));
      } catch {
        if (!signal.aborted) setTimeout(()=>{state.retry=true;},30000);
      }
    }
    // Coalesce fast pinches without waiting for a long idle period.
    state.timer=setTimeout(load,manifests.has(key)?0:65);
  }
  function paintTile(state,tile,image) {
    if (!state.canvas) {
      state.canvas=document.createElement('canvas');
      state.canvas.width=state.canvas.height=2*state.size;
    }
    const [,,x,z,ux,uz,vx,vz]=tile, ctx=state.canvas.getContext('2d');
    // Source axes are projected to local east/south metres by the server.
    // Overlap by half a source pixel to hide antialiased tile boundaries.
    ctx.setTransform(ux/128,uz/128,vx/128,vz/128,2*x,2*z);
    ctx.drawImage(image,-.5,-.5,257,257);
    ctx.resetTransform();
    // Feather the outside 36 metres of each map window. Clip to this tile
    // so arriving neighbours do not repeatedly dim previously drawn pixels.
    ctx.save();
    ctx.beginPath();
    ctx.rect(2*x-3,2*z-3,2*ux+6,2*vz+6);
    ctx.clip();
    ctx.globalCompositeOperation='destination-in';
    const width=state.canvas.width;
    for (const [dx,dy] of [[width,0],[0,width]]) {
      const mask=ctx.createLinearGradient(0,0,dx,dy);
      mask.addColorStop(0,'transparent');
      mask.addColorStop(72/width,'black');
      mask.addColorStop(1-72/width,'black');
      mask.addColorStop(1,'transparent');
      ctx.fillStyle=mask;
      ctx.fillRect(0,0,width,width);
    }
    ctx.restore();
  }
  // Share the regional sampler on eight-unit WebGL devices. Release our
  // texture when leaving the area and hand control back to the native atlas.
  const regional = HarbourGroundDetail.regionalPhoto;
  HarbourGroundDetail.regionalPhoto = (gl,program,campus,upload,redraw) => {
    const market = typeof ExplorerMarket!=='undefined' && ExplorerMarket.bind(gl,program,redraw);
    refreshOrbit=redraw;
    const fallback = regional(gl,program,campus,upload,redraw);
    const frame = gl.getUniformLocation(program,'regionalPhotoFrame');
    const measured = gl.getUniformLocation(program,'measuredPhoto');
    const roofs = gl.getUniformLocation(program,'surveyRoofs');
    let active, texture, pending, ready;
    function release() {
      if (!active) return;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,campus);
      gl.uniform4f(frame,0,0,0,0);
      gl.uniform1f(measured,0);
      gl.uniform1f(roofs,0);
      gl.deleteTexture(texture);
      active = texture = null;
    }
    function show(survey,image) {
      fallback([0,0,0],false);
      if (texture) gl.deleteTexture(texture);
      texture = upload(image);
      const width=(survey.size||span)*.022;
      gl.uniform4f(frame,survey.x*.022,survey.z*.022,width,width);
      gl.uniform1f(measured,1);
      gl.uniform1f(roofs,1);
      active = survey;
    }
    // Only the first allocation needs texImage2D. Reuse the live atlas
    // and upload the bounding rectangle of newly painted source tiles.
    let patch;
    function refresh(state) {
      if (!texture || !active?.size) {
        show(state,state.canvas);
      } else {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        const [left,top,right,bottom]=state.dirty;
        const w=right-left, h=bottom-top;
        if (active!==state || w*h>650000) {
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,state.canvas);
        } else {
          patch ||= document.createElement('canvas');
          if (patch.width!==w) patch.width=w;
          if (patch.height!==h) patch.height=h;
          const ctx=patch.getContext('2d');
          ctx.globalCompositeOperation='copy';
          ctx.drawImage(state.canvas,left,top,w,h,0,0,w,h);
          gl.texSubImage2D(gl.TEXTURE_2D,0,left,top,gl.RGBA,gl.UNSIGNED_BYTE,patch);
        }
        gl.generateMipmap(gl.TEXTURE_2D);
        if (active!==state) gl.uniform4f(frame,state.x*.022,state.z*.022,state.size*.022,state.size*.022);
        active=state;
      }
      state.dirty=null;
    }
    const decoded=new Map();
    async function draw(state,tile,blob) {
      if (gl.isContextLost() || document.getElementById('scene').dataset.orbit!=='true') {
        stop(gl);
        return;
      }
      // A short orbit typically crosses one column of the current atlas.
      // Keep at most 8 MiB of 256 x 256 RGBA samples on small screens.
      let image=decoded.get(blob);
      if (!image) {
        image=await createImageBitmap(blob);
        if (state.cancel.signal.aborted) { image.close(); return; }
        if (decoded.size>=(mobile?32:48)) {
          const oldest=decoded.keys().next().value;
          decoded.get(oldest).close();
          decoded.delete(oldest);
        }
      }
      decoded.delete(blob);
      decoded.set(blob,image);
      paintTile(state,tile,image);
      const [,,x,z]=tile, width=state.canvas.width;
      const [l,t,r,b]=state.dirty||[width,width,0,0];
      state.dirty=[Math.max(0,Math.min(l,Math.floor(2*x)-8)),Math.max(0,Math.min(t,Math.floor(2*z)-8)),
                   Math.min(width,Math.max(r,Math.ceil(2*x)+292)),Math.min(width,Math.max(b,Math.ceil(2*z)+292))];
      if (!state.flush) state.flush=setTimeout(()=>{
        state.flush=null;
        if (state===streaming && state.dirty) { ready=state; redraw(); }
      },active?.size ? 140 : 32);
    }
    return (target,close) => {
      if(market)market(target,close);
      const x=target[0]/.022, z=target[2]/.022;
      const next = aerialOn && close && surveyAt(x,z);
      if (aerialOn && !next && live && close && inHK(x,z) &&
          (parseInt(document.getElementById('map-zoom').textContent,10)>=600 ||
           document.getElementById('scene').dataset.onboard==='true')) {
        pending=null;
        stream(gl,x,z,512,draw);
        if (ready===streaming) refresh(ready);
        ready=null;
        if (active && (active===streaming || (active.size && Math.abs(x-active.x-256)<220 &&
                                              Math.abs(z-active.z-256)<220))) return;
        release();
        return fallback(target,close);
      }
      stop(gl);
      ready=null;
      if ((!close || !aerialOn) && decoded.size) {
        for (const bitmap of decoded.values()) bitmap.close();
        decoded.clear();
      }
      if (active && active!==next) release();
      if (!next) {
        pending = null;
        return fallback(target,close);
      }
      if (active === next) return;
      if (pending?.survey !== next) {
        const image = new Image();
        const task = pending = {survey:next};
        image.src = next.src;
        image.decode().then(() => {
          if (pending === task && !gl.isContextLost()) { task.image = image; redraw(); }
        }).catch(() => { task.failed = true; });
      }
      if (!pending.image) return fallback(target,close);
      show(next,pending.image);
      pending = null;
    };
  };

  // Reuse the chart's clipped tile mosaic, viewport bounds, decode cache and
  // cancellation. Hold its close-range blend at 40% under the vector streets.
  const chart = HarbourGroundDetail.chart;
  HarbourGroundDetail.chart = layer => {
    const paint = chart(layer);
    const scene = document.getElementById('scene');
    const defs = document.createElementNS(layer.namespaceURI, 'defs');
    // Metre-based illustration. Seams stay fixed to the roof while panning.
    for (const [name, color] of Object.entries({
      tower:'#aebfba', low:'#c9bead', podium:'#ded4c5', industrial:'#abb9be', public:'#c2aca0'
    })) {
      const pattern = document.createElementNS(layer.namespaceURI, 'pattern');
      pattern.id = 'hd-roof-' + name;
      pattern.setAttribute('patternUnits','userSpaceOnUse');
      pattern.setAttribute('patternTransform','rotate(-12)');
      pattern.setAttribute('width','36');
      pattern.setAttribute('height','24');
      pattern.innerHTML = `
        <rect width="36" height="24" fill="${color}"/>
        <path d="M0 .2H36M.2 0V24M9 0V24M18 0V24M27 0V24M0 6H36M0 12H36M0 18H36"
          fill="none" stroke="#384e52" stroke-opacity=".2" stroke-width=".3"/>
        <path d="M0 .6H36M.6 0V24M9.4 0V24M18.4 0V24M27.4 0V24M0 6.4H36M0 12.4H36M0 18.4H36"
          fill="none" stroke="#fffbee" stroke-opacity=".44" stroke-width=".33"/>
        <g transform="translate(${name==='tower'?'3 4':'19 15'})">
          <path d="M1 1h8v4H1z" fill="#33474b" opacity=".34"/>
          <rect width="8" height="4" rx=".35" fill="#e6e2d6" stroke="#748485" stroke-width=".32"/>
          <path d="M.3 3.5H7.7M5.8 .6v2.5M6.5 .6v2.5M7.2 .6v2.5" stroke="#8c9691" stroke-width=".35"/>
          <g fill="#64787b" stroke="#a5b4af" stroke-width=".32">
            <circle cx="1.6" cy="1.9" r="1.12"/><circle cx="4.1" cy="1.9" r="1.12"/>
          </g>
        </g>`;
      defs.append(pattern);
    }
    layer.before(defs);
    const aerial = document.createElementNS(layer.namespaceURI,'image');
    aerial.setAttribute('clip-path','url(#coast-land-clip)');
    aerial.setAttribute('width',span);
    aerial.setAttribute('height',span);
    aerial.setAttribute('pointer-events','none');
    const tiles = document.createElementNS(layer.namespaceURI,'g');
    tiles.setAttribute('clip-path','url(#coast-land-clip)');
    tiles.setAttribute('pointer-events','none');
    tiles.setAttribute('class','hd-aerial');
    const nodes=new Map();
    function prune(keep) {
      for (const [id,node] of nodes) {
        if (keep?.has(id)) continue;
        URL.revokeObjectURL(node.getAttribute('href'));
        node.remove();
        nodes.delete(id);
      }
      if (!nodes.size) tiles.remove();
    }
    function draw(state,tile,blob,count) {
      if (count===1) prune(state.ids);
      const id=idOf(tile);
      if (nodes.has(id)) return;
      const [,,x,z,ux,uz,vx,vz]=tile;
      const node=document.createElementNS(layer.namespaceURI,'image');
      node.setAttribute('transform','matrix('+[ux/256,uz/256,vx/256,vz/256,state.x+x,state.z+z].join(' ')+')');
      node.setAttribute('width',257);
      node.setAttribute('height',257);
      node.setAttribute('x',-.5);
      node.setAttribute('y',-.5);
      node.addEventListener('load',()=>node.classList.add('loaded'),{once:true});
      node.setAttribute('href',URL.createObjectURL(blob));
      nodes.set(id,node);
      if (!tiles.parentNode) layer.parentNode.append(tiles);
      tiles.append(node);
      if (nodes.size<=10) scene.style.setProperty('--hd-roof-opacity',String(Math.max(.22,1-nodes.size*.08)));
    }
    let current, lastView;
    refreshChart=()=>update(lastView);
    function update(view) {
      lastView=view;
      const scale = view?.pixelsPerMetre || 0;
      const x=(view?.x-50)*87, z=(view?.y-50)*58;
      const next = aerialOn && scale >= .5 && surveyAt(x,z);
      const moving = aerialOn && live && !next && scale>=.65 && inHK(x,z);
      const opacity=Math.min(.94,(scale-.5)*1.65);
      if (moving) {
        const size=Math.max(view.halfEast,view.halfSouth)>240?1024:512;
        stream(layer,x,z,size,draw,view);
        if (tiles.getAttribute('opacity')!==String(opacity)) tiles.setAttribute('opacity',opacity);
      } else {
        stop(layer);
        if (nodes.size) prune();
      }
      if (next!==current) {
        current=next;
        if (next) {
          aerial.setAttribute('x',next.x);
          aerial.setAttribute('y',next.z);
          aerial.setAttribute('href',next.src);
          layer.parentNode.append(aerial);
        } else aerial.remove();
      }
      if (next) {
        aerial.setAttribute('opacity',opacity);
        const margin = Math.min(x-next.x,next.x+span-x,z-next.z,next.z+span-z);
        const inside = Math.min(1,Math.max(0,(margin-Math.max(view.halfEast,view.halfSouth)+100)/100));
        scene.style.setProperty('--hd-roof-opacity',1-.78*inside);
      } else if (!nodes.size) scene.style.removeProperty('--hd-roof-opacity');
      scene.classList.toggle('hd-close', scale >= 1);
      paint(aerialOn && scale > .4 ? {...view, pixelsPerMetre:.4} : view);
    }
    return update;
  };

  // Only enhance resolved samples. Weight the neighbours by coverage to
  // prevent dark borders along transparent shorelines and missing tiles.
  const sharpen = `
      uniform float surveyRoofs;
      vec4 closeSample(sampler2D atlas, vec2 uv, vec2 stepUV) {
        vec4 c=texture2D(atlas,uv);
        float amount=smoothstep(.25,1.25,.022*pixelFocal/max(dist,.025));
        if(amount<=0. || c.a<.01) return c;
        vec2 x=vec2(stepUV.x,0.), y=vec2(0.,stepUV.y);
        vec4 a=texture2D(atlas,uv-x), b=texture2D(atlas,uv+x);
        vec4 d=texture2D(atlas,uv-y), e=texture2D(atlas,uv+y);
        vec3 delta=(c.rgb-a.rgb)*a.a+(c.rgb-b.rgb)*b.a+
                   (c.rgb-d.rgb)*d.a+(c.rgb-e.rgb)*e.a;
        float lum=dot(delta,vec3(.2126,.7152,.0722));
        c.rgb=clamp(c.rgb+amount*clamp(.36*lum,-.085,.085),0.,1.);
        return c;
      }
  `;
  const glazing = `
          // Reuse the actual facade's floor and bay coordinates. Fade the
          // reveals, split panes and sills separately as they become subpixel.
          float nearWall=smoothstep(.72,2.2,pixels);
          if(nearWall>0.){
            vec2 cell=floor(vec2(along/(.022*bayW),(wet-axis)/.45-loc.y/(.022*storey)));
            float shade=windowHash(cell);
            float u=.55/(pixels*bayW), v=.55/(pixels*storey);
            float inside=(1.-smoothstep(.37-u,.37+u,abs(bay-.5)))*
                         (1.-smoothstep(.30-v,.30+v,abs(row-.5)));
            vec3 paneColor=col*mix(.29,.61,shade)+glassTint+vec3(.01,.05,.075)*(1.-row);
            paneColor*=.73+.27*smoothstep(.2,.32+v,row);
            float split=1.-smoothstep(.018,.018+u,abs(bay-.5));
            paneColor=mix(paneColor,col*.79,split*smoothstep(2.,5.,pixels));
            vec3 wall=mix(col,paneColor,inside);
            float sill=(1.-smoothstep(.02,.02+v,abs(row-.84)))*pane;
            wall+=sill*vec3(.14,.135,.12)-.09*smoothstep(.89,1.,row);
            // Keep the palette tied to the roof phase shared by the walls
            // of a surveyed block. Continuous variation avoids floor flicker.
            float family=.5+.5*cos(13.962634*fract(wet));
            float housing=(1.-podium)*smoothstep(.24,.69,family);
            float pier=1.-smoothstep(.035,.035+u,min(bay,1.-bay));
            float fine=smoothstep(2.,5.,pixels);
            float vertical=1.-smoothstep(.055,.055+u,abs(fract((cell.x+bay)/4.)-.5));
            vec3 enamel=mix(vec3(.69,.81,.82),vec3(.92,.76,.60),family);
            // Curtain walls have alternating fins, blue spandrels and a
            // horizontal transom. Wider podium bays have a deeper overhang.
            vec3 curtain=mix(col*vec3(.45,.62,.69),paneColor+vec3(.025,.05,.065),
                              smoothstep(.11,.11+v,row)*(1.-smoothstep(.77,.77+v,row)));
            curtain=mix(curtain,col*1.12,pier);
            curtain+=col*(.19*vertical-.14*smoothstep(.82,.99,bay));
            curtain=mix(curtain,col*.86,(1.-smoothstep(.013,.013+v,abs(row-.36)))*fine);
            curtain*=1.-podium*.30*(1.-smoothstep(.04,.26,row));
            // Recessed balcony stacks with opaque slab edges and inset rails.
            float balcony=step(.5,mod(cell.x,3.))*housing;
            float recess=smoothstep(.06,.06+u,bay)*(1.-smoothstep(.94-u,.94,bay));
            wall*=1.-balcony*recess*.22*(1.-smoothstep(.12,.58,row));
            float rail=smoothstep(.56,.56+v,row)*(1.-smoothstep(.82,.82+v,row));
            float posts=1.-smoothstep(.07,.07+min(.35,4.*u),abs(fract(bay*5.)-.5));
            wall=mix(wall,col*vec3(.43,.60,.62),balcony*rail*recess*.73);
            wall=mix(wall,col*1.16,balcony*recess*max(rail*posts*fine,
                      1.-smoothstep(.018,.018+v,abs(row-.57))));
            wall=mix(wall,enamel,balcony*smoothstep(.78,.83+v,row)*(1.-smoothstep(.91,.95+v,row)));
            // A few non-balcony bays have a shaded condenser and fan grille.
            float kit=fine*(1.-balcony)*step(.45,shade);
            vec2 unit=(vec2(bay,row)-vec2(.67,.79))*vec2(1.,1.125);
            float box=(1.-smoothstep(.14,.14+u,abs(unit.x)))*
                      (1.-smoothstep(.085,.085+v,abs(unit.y)));
            float fan=1.-smoothstep(.052,.052+u,length(unit+vec2(.044,0.)));
            wall=mix(wall,vec3(.88,.85,.77)-.35*fan-.17*smoothstep(.0,.075,unit.y),kit*box);
            wall=mix(curtain,wall,housing);
            color=mix(color,wall,nearWall);
          }
  `;
  function material(source) {
    return source.replace('vec3 campusPhoto(', sharpen+'vec3 campusPhoto(')
      .replace('texture2D(detailMap,uv)', 'closeSample(detailMap,uv,vec2(1./2048.))')
      .replace('texture2D(campusAtlas,uv)', 'closeSample(campusAtlas,uv,mix(.044,.011,surveyRoofs)/regionalPhotoFrame.zw)')
      .replace('texture2D(campusAtlas,vec2((side+p.x)*.5,p.y))',
               'closeSample(campusAtlas,vec2((side+p.x)*.5,p.y),vec2(.011,.022)/frame.zw)')
      .replace('color=campusDetail(col,.87);', `
          color=campusDetail(col,.87);
          // Restrict the roof plan to the standard building palette. Other
          // material-4 surfaces include plazas and bespoke landmark geometry.
          vec3 paintCode=col*(255./.992);
          float towerRoof=distance(paintCode,vec3(211.,219.,207.));
          float commonRoof=min(min(distance(paintCode,vec3(214.,198.,178.)),
            distance(paintCode,vec3(194.,201.,201.))),distance(paintCode,vec3(224.,212.,197.)));
          float ppm=.022*pixelFocal/max(.025,dist);
          if(min(towerRoof,commonRoof)<.6 && ppm>.45){
            // Inverse of the SVG pattern's -12 degree rotation, in metres.
            vec2 q=mat2(.978148,.207912,-.207912,.978148)*loc.xz/.022;
            vec2 seam=abs(mod(q+vec2(4.5,3.),vec2(9.,6.))-vec2(4.5,3.));
            float aa=.48/ppm;
            float joint=1.-smoothstep(.08,.20+aa,min(seam.x,seam.y));
            color*=1.-joint*.14*smoothstep(.6,2.,ppm);
            vec2 unit=mod(q,vec2(36.,24.))-(towerRoof<.6?vec2(3.,4.):vec2(19.,15.));
            vec2 shadow=abs(unit-vec2(5.,3.))-vec2(4.,2.);
            float shade=1.-smoothstep(-aa,aa,max(shadow.x,shadow.y));
            vec2 box=abs(unit-vec2(4.,2.))-vec2(4.,2.);
            float cover=1.-smoothstep(-aa,aa,max(box.x,box.y));
            float radius=min(length(unit-vec2(1.6,1.9)),length(unit-vec2(4.1,1.9)));
            float fan=1.-smoothstep(1.-aa,1.+aa,radius);
            vec3 cap=mix(vec3(.91,.89,.84),vec3(.37,.46,.48),fan);
            float inset=1.-smoothstep(-.35-aa,-.35+aa,max(box.x,box.y));
            vec3 roofPlan=mix(color*(1.-.31*shade),mix(vec3(.46,.53,.53),cap,inset),cover);
            color=mix(color,roofPlan,smoothstep(.45,1.55,ppm));
          }
          if(surveyRoofs>.5){
            vec2 roofUV=(loc.xz-regionalPhotoFrame.xy)/regionalPhotoFrame.zw;
            vec4 roof=texture2D(campusAtlas,roofUV);
            vec2 rim=min(roofUV,1.-roofUV);
            roof.a*=smoothstep(0.,.04,min(rim.x,rim.y));
            float resolved=smoothstep(.2,1.,.022*pixelFocal/max(dist,.025));
            color=mix(color,roof.rgb*.91+col*.09,roof.a*.84*resolved);
          }`)
      .replace('}else if(wet>3.5){', glazing+'}else if(wet>3.5){');
  }

  // The stock renderer owns compilation. Scope the extension to its initial
  // synchronous compile on this canvas, leaving all other contexts untouched.
  const create = window.createHarbourOrbit;
  window.createHarbourOrbit = function(canvas, gl, ...args) {
    const submit = gl.shaderSource;
    const own = Object.hasOwn(gl,'shaderSource');
    gl.shaderSource = function(shader, source) {
      if (source.includes('vec3 groundSurface(')) {
        source=material(source);
        if (typeof ExplorerMarket!=='undefined') source=ExplorerMarket.shader(source,gl);
      }
      submit.call(gl,shader,source);
    };
    try {
      const orbit=create(canvas,gl,...args);
      redrawCamera=orbit?.invalidate;
      return typeof ExplorerMarket!=='undefined' ? ExplorerMarket.navigation(orbit) : orbit;
    }
    finally {
      if (own) gl.shaderSource = submit;
      else delete gl.shaderSource;
    }
  };
})();
