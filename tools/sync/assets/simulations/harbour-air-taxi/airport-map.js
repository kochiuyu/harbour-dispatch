/* Regional airport exercise. The horizontal grid matches the harbour map's HK1980
   east/south metres from 114.2045 E, 22.4352 N. Only the lesson loads its region. */
(() => {
  'use strict';
  const airports = {
    HKG: {lon:113.914862, lat:22.311840, x:-29840.390, z:13637.156, name:['Hong Kong International Airport','香港國際機場','香港国际机场'], city:['Hong Kong','香港','香港']},
    SZX: {lon:113.803262, lat:22.639474, x:-41248.776, z:-22668.758, name:["Shenzhen Bao'an International Airport",'深圳寶安國際機場','深圳宝安国际机场'], city:['Shenzhen','深圳','深圳']},
    MFM: {lon:113.592003, lat:22.149599, x:-63176.220, z:31510.008, name:['Macau International Airport','澳門國際機場','澳门国际机场'], city:['Macau','澳門','澳门']}
  };
  const words = {
    expert:['Expert settings','進階設定','高级设置'],
    progress:['Flight progress','飛行進度','飞行进度'],
    aircraft:['Aircraft 1','飛行器 1','飞行器 1'],
    ground:['At {city}','停靠於{city}','停靠于{city}'],
    name:['Simulated vertiports in the Pearl River Estuary','珠江口模擬垂直起降場','珠江口模拟垂直起降场'],
    vertiport:['{city} vertiport (simulated)','{city}垂直起降場（模擬）','{city}垂直起降场（模拟）'],
    chart:['2D map','平面地圖','平面地图'], relief:['3D terrain','立體地形','立体地形'],
    left:['Rotate left','向左旋轉','向左旋转'], right:['Rotate right','向右旋轉','向右旋转'],
    water:['Pearl River Estuary','珠江口','珠江口'],
    route:['Illustrative flights','模擬航線','模拟航线'], occupied:['Passengers aboard','載客','载客'],
    planned:['Planned flight','預定航線','预定航线'],
    empty:['Empty flight','空載航班','空载航班'], exaggeration:['Terrain height ×4','地形高度 ×4','地形高度 ×4'],
    parked:['Aircraft 1 at {at}','1 號機停在 {at}','1 号机停在 {at}'],
    flying:['Aircraft 1 · {from} → {to}','1 號機 · {from} → {to}','1 号机 · {from} → {to}'],
    seats:['{n} aboard','機上 {n} 人','机上 {n} 人'], one:['1 aboard','機上 1 人','机上 1 人'],
    credit:['Map sources','地圖資料來源','地图资料来源'], airports:['Airport coordinates','機場座標','机场坐标'],
    terrain:['Terrain','地形','地形'], cover:['Land cover','地表覆蓋','地表覆盖'],
    waiting:['Loading regional geography…','正在載入區域地圖…','正在加载区域地图…'],
    failed:['Regional map data could not load.','無法載入區域地圖資料。','无法加载区域地图数据。']
  };
  const rad = Math.PI/180, ns = 'http://www.w3.org/2000/svg';
  const defaultView = {mode:'2d', angle:0};
  const known = code => Object.hasOwn(airports,code);
  const minutes = n => Math.max(0,Number.isFinite(n)?n:0);
  const clock = m => String(9+Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m)%60).padStart(2,'0');

  function schedule(legs) {
    if (!Array.isArray(legs)) return [];
    return legs.filter(l => l && known(l.from) && known(l.to) && l.from!==l.to &&
      Number.isFinite(l.departure) && Number.isFinite(l.arrival) && l.arrival>l.departure &&
      Number.isInteger(l.load) && l.load>=0).map(({from,to,departure,arrival,load}) =>
        ({from,to,departure,arrival,load})).sort((a,b)=>a.departure-b.departure);
  }
  function flightAt(time,legs) {
    let at='HKG';
    for (const leg of legs) {
      if (time<leg.departure) break;
      if (time<leg.arrival) return {leg, fraction:(time-leg.departure)/(leg.arrival-leg.departure)};
      at=leg.to;
    }
    return {at};
  }
  function elevation(grid,x,z) {
    if (!grid) return 0;
    const edge=grid.n-1;
    const u=Math.min(edge,Math.max(0,(x-grid.left)*edge/grid.width));
    const v=Math.min(edge,Math.max(0,(z-grid.top)*edge/grid.width));
    const i=Math.min(edge-1,Math.floor(u)),j=Math.min(edge-1,Math.floor(v));
    const k=j*grid.n+i, a=u-i,b=v-j,h=grid.samples;
    return grid.heightStep*(a+b<=1 ? h[k]*(1-a-b)+h[k+1]*a+h[k+grid.n]*b :
      h[k+grid.n+1]*(a+b-1)+h[k+1]*(1-b)+h[k+grid.n]*(1-a));
  }
  const verticalFraction = .19;
  function flightProfile(fraction) {
    const ease = value => {
      const v = Math.max(0, Math.min(1, value));
      return v * v * (3 - 2 * v);
    };
    const edge = Math.min(fraction, 1 - fraction);
    return {
      along: ease((fraction - verticalFraction) / (1 - 2*verticalFraction)),
      turn: ease((fraction - .04) / .15),
      lift: .38 * ease(edge / .10) + .62 * ease((edge - .10) / .16),
      phase: fraction < verticalFraction ? 'liftOff' : fraction > 1-verticalFraction ? 'landing' : 'cruise'
    };
  }
  function pointOnLeg(leg,fraction,grid) {
    const {along:t,lift} = flightProfile(fraction);
    const a=airports[leg.from],b=airports[leg.to], dx=b.x-a.x,dz=b.z-a.z;
    // Opposing tracks bow to opposite sides so the return remains legible.
    const arc=4*t*(1-t), bend=arc*(leg.load===0 ? .09 : .055);
    const x=a.x+dx*t-dz*bend, z=a.z+dz*t+dx*bend;
    return {x,z,h:elevation(grid,x,z)+760*lift};
  }
  function camera(w,h,view,pair) {
    const oblique=view.mode==='3d', yaw=(oblique?view.angle:0)*rad, tilt=(oblique?49:0)*rad;
    const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    // An optional pair frames one trip. The default anchor still fits every airport.
    const focused=Array.isArray(pair)&&pair.length===2&&pair.every(known)?pair.map(code=>airports[code]):null;
    const anchor=focused?{x:(focused[0].x+focused[1].x)/2,z:(focused[0].z+focused[1].z)/2}:{x:-46508,z:4421};
    const local=(x,z)=>[c*(x-anchor.x)+s*(z-anchor.z),-s*(x-anchor.x)+c*(z-anchor.z)];
    const points=(focused||Object.values(airports)).map(a=>local(a.x,a.z));
    const halfX=Math.max(...points.map(p=>Math.abs(p[0])))+(focused?14000:8500);
    const halfY=Math.max(...points.map(p=>Math.abs(p[1])*ct))+(focused?11000:6500);
    const scale=Math.min(w/(2*halfX),h/(2*halfY));
    // On a short phone chart the upper-right controls sit over the route unless the pair is shifted left.
    if(oblique && view.district){
      const code=view.district, a=airports[code], mac=code==='MFM';
      const hk=code==='HKG';
      const span=hk?(view.gates?1510:9700):view.gates?(mac?510:735):mac?4260:6060;
      const zoom=Math.min(w/span,Math.max(100,h-38)/(span*.64));
      const cx=a.x+(hk?(view.gates?1690:470):view.gates?(mac?-1822:235):(mac?-730:-150));
      const cz=a.z+(hk?(view.gates?-282:-77):view.gates?(mac?-857:700):(mac?-30:-180));
      return {district:code,gates:view.gates,scale:zoom,project(x,z,alt=0){
        const dx=x-cx,dz=z-cz;
        return [w/2+zoom*(c*dx+s*dz),h/2-5+zoom*(view.gates?36:0)+zoom*((-s*dx+c*dz)*ct-alt*4*st),0];
      }};
    }
    const shiftX=focused&&h<220?-28:0;
    return {scale, project(x,z,alt=0) {
      const [u,v]=local(x,z);
      return [w/2+scale*u+shiftX,h/2+scale*(v*ct-alt*4*st),v*st+alt*4*ct];
    }};
  }

  // Frame the two arcs once, including the oblique altitude and space for
  // the aircraft at both ends. The planner keeps its own static camera.
  function journeyCamera(w,h,view,legs,grid,gutter=0) {
    const base=camera(w,h,view,[legs[0].from,legs[0].to]);
    const samples=legs.map(leg=>Array.from({length:33},(_,i)=>{
      const p=pointOnLeg(leg,i/32,grid);
      return base.project(p.x,p.z,p.h);
    }));
    const points=samples.flat();
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const oblique=view.mode==='3d';
    const top=oblique?40:28, bottom=oblique?33:28, side=oblique?39:28;
    const margin=Math.min(gutter,w*.36);
    const zoom=Math.max(.01,Math.min((w-margin-2*side-46)/Math.max(.01,x1-x0),
      (h-top-bottom)/Math.max(.01,y1-y0)));
    // The compass occupies the upper-right corner on the price page.
    const cx=Math.min((w+margin)*.5,w-46-side-(x1-x0)*zoom*.5);
    const fit=([x,y,z])=>[cx+zoom*(x-(x0+x1)*.5),(h+top-bottom+zoom*(2*y-y0-y1))*.5,z];
    const modelScale=oblique?Math.min(1,w/460):0;
    return {scale:base.scale*zoom,project:(x,z,alt)=>fit(base.project(x,z,alt)),
      radius:31*modelScale,offset:20*.42*modelScale*Math.sin(49*rad),
      paths:samples.map(row=>row.map(fit))};
  }

  // Reserve text positions for the entire journey. Labels do not jump to
  // the opposite side of the plane, including while seeking backwards.
  function routeLabels(w,h,cam,controls) {
    const occupied=[{x:w-43,y:5,w:43,h:57}];
    if(controls)occupied.push(controls);
    const points=cam.paths.flat().map(([x,y])=>[x,y-cam.offset]);
    const clearance=Math.max(25,cam.radius+3);
    return (node,x,y,compact=false,water=false)=>{
      const box=node.getBBox(),a=box.width,b=box.height;
      const gap=clearance+5;
      const choices=water?[[x-a/2,y-b/2]]:[];
      for (const d of [gap,gap+13]){
        choices.push([x+d,y-b/2],[x-d-a,y-b/2],[x-a/2,y+d],[x-a/2,y-d-b],
          [x+d*.7,y-d*.7-b],[x+d*.7,y+d*.7],[x-d*.7-a,y-d*.7-b],[x-d*.7-a,y+d*.7]);
      }
      // In a short landscape viewport place the three-letter airport code
      // in the nearest free space instead of under the aircraft or compass.
      if(compact){
        const options=[];
        for(let v=Math.max(5,y-90);v<=Math.min(h-b-4,y+90);v+=8)for(let u=Math.max(5,x-90);u<=Math.min(w-a-4,x+90);u+=10){
          const distance=Math.hypot(u+a/2-x,v+b/2-y);
          if(distance<=90)options.push([u,v,distance]);
        }
        choices.push(...options.sort((a,b)=>a[2]-b[2]));
      }
      for (const [u,v] of choices){
        const ox=Math.max(5,Math.min(w-a-5,u)),oy=Math.max(5,Math.min(h-b-5,v));
        if(occupied.some(r=>ox+a+5>r.x && ox<r.x+r.w+5 && oy+b+5>r.y && oy<r.y+r.h+5))continue;
        if(points.some(([px,py])=>Math.hypot(Math.max(0,ox-px,px-ox-a),Math.max(0,oy-py,py-oy-b))<clearance))continue;
        occupied.push({x:ox,y:oy,w:a,h:b});
        node.setAttribute('transform','translate('+(ox-(water?0:x)-box.x)+' '+(oy-(water?0:y)-box.y)+')');
        return true;
      }
      return false;
    };
  }
  function traceRoute(group,d,pts,leg) {
    // A warm or cool edge marks distance flown. The original dashed
    // empty-flight line and its arrow remain visible above this stroke.
    const trace=svg('path',{d,fill:'none',stroke:leg.load?'#57e6cd':'#ffb54d',
      'stroke-width':8,'stroke-opacity':.9,'stroke-linecap':'round',pathLength:1,
      'stroke-dasharray':'1 2','stroke-dashoffset':1,'pointer-events':'none'},group);
    const lengths=[0];
    for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+Math.hypot(
      pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    let last;
    return minute=>{
      const u=Math.min(1,Math.max(0,(minute-leg.departure)/(leg.arrival-leg.departure)));
      const k=u*(pts.length-1),i=Math.min(pts.length-2,Math.floor(k));
      const distance=lengths[i]+(k-i)*(lengths[i+1]-lengths[i]);
      const offset=(1-distance/(lengths.at(-1)||1)).toFixed(4);
      if(offset!==last){trace.setAttribute('stroke-dashoffset',offset);last=offset}
    };
  }
  // The regional WebGL model sits on the canvas under the SVG. Cut a
  // moving window through the route ink so it never runs over the cabin.
  let markerID=0;
  function aircraftWindow(layer,cam,w,h) {
    const id='taxi-flight-'+(++markerID);
    const clip=svg('clipPath',{id},svg('defs',{},layer));
    const r=cam.radius;
    const hole=svg('path',{'clip-rule':'evenodd',
      d:'M-'+w+' -'+h+'h'+2*w+'v'+2*h+'h-'+2*w+'Z M'+r+' 0A'+r+' '+r+' 0 1 1 -'+r+' 0A'+r+' '+r+' 0 1 1 '+r+' 0Z'},clip);
    const routes=svg('g',{'clip-path':'url(#'+id+')'},layer);
    const outline=svg('g',{fill:'none','pointer-events':'none','class':'amm-flight-ring'},layer);
    svg('circle',{r,stroke:'#173b43','stroke-width':3,'stroke-opacity':.82},outline);
    svg('circle',{r,stroke:'#ffefb9','stroke-width':1.4},outline);
    return {routes,move(x,y){
      const t='translate('+x.toFixed(2)+' '+(y-cam.offset).toFixed(2)+')';
      hole.setAttribute('transform',t);
      outline.setAttribute('transform',t);
    }};
  }

  // The estuary name is drawn at a surveyed point. On a phone that point can sit
  // under the aircraft, under the mode buttons, or past the stage edge, so the
  // glyphs are slid until the whole label is inside the stage and clear of both.
  function fitWaterLabel(box, stage, blocker, panel) {
    const margin=8, width=box.width, height=box.height;
    const limit=(value,size,span)=>{
      const max=span-margin-size;
      return max<margin?margin:Math.min(Math.max(value,margin),max);
    };
    const gap=(px,py)=>blocker?(()=>{
      const nx=Math.max(px,Math.min(blocker.x,px+width));
      const ny=Math.max(py,Math.min(blocker.y,py+height));
      return Math.hypot(nx-blocker.x,ny-blocker.y);
    })():Infinity;
    const clearPanel=(px,py)=>!panel||px+width<=panel.x||px>=panel.x+panel.w||py+height<=panel.y||py>=panel.y+panel.h;
    let x=limit(box.x,width,stage.w), y=limit(box.y,height,stage.h);
    if (blocker&&gap(x,y)<blocker.r) {
      const options=[
        [blocker.x-blocker.r-6-width,y],
        [x,blocker.y-blocker.r-6-height],
        [blocker.x+blocker.r+6,y],
        [x,blocker.y+blocker.r+6]
      ];
      let best=null,bestGap=-1,bestShift=Infinity;
      for (const [nx,ny] of options) {
        const tx=limit(nx,width,stage.w), ty=limit(ny,height,stage.h);
        const clearance=gap(tx,ty), shift=(tx-box.x)**2+(ty-box.y)**2;
        if (clearance>bestGap+.01||(Math.abs(clearance-bestGap)<=.01&&shift<bestShift)) {
          bestGap=clearance;bestShift=shift;best=[tx,ty];
        }
      }
      x=best[0];y=best[1];
    }
    if (!clearPanel(x,y)) {
      const options=[
        [panel.x-6-width,y],
        [x,panel.y+panel.h+6],
        [x,panel.y-6-height],
        [panel.x+panel.w+6,y]
      ];
      let best=null,bestShift=Infinity,bestClear=false;
      for (const [nx,ny] of options) {
        const tx=limit(nx,width,stage.w), ty=limit(ny,height,stage.h);
        const clear=clearPanel(tx,ty)&&( !blocker||gap(tx,ty)>=blocker.r);
        const shift=(tx-box.x)**2+(ty-box.y)**2;
        if (clear&&(!bestClear||shift<bestShift)) { bestClear=true;bestShift=shift;best=[tx,ty]; }
      }
      if (best) { x=best[0];y=best[1]; }
    }
    return {x,y};
  }

  // Rasterize the textured elevation triangles only when the camera or size changes.
  // The lesson clock redraws the SVG aircraft and routes independently.
  function drawTerrain(ctx,grid,cam,w,h,ratio) {
    const texture=grid.pixels,side=grid.texture.width,n=grid.n,step=grid.width/(n-1);
    const output=ctx.createImageData(w,h),pixels=new Uint32Array(output.data.buffer);
    const depth=new Float32Array(w*h);depth.fill(-Infinity);
    pixels.fill(grid.background);
    const vertices=[];
    for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
      const [x,y,d]=cam.project(grid.left+i*step,grid.top+j*step,grid.samples[j*n+i]*grid.heightStep);
      vertices.push([x*ratio,y*ratio,d,i/(n-1)*(side-1),j/(n-1)*(side-1)]);
    }
    function triangle(a,b,c) {
      const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
      const det=ux*vy-uy*vx;
      if (Math.abs(det)<.001) return;
      const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5));
      const right=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
      const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5));
      const bottom=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
      const ex=vy/det,fx=-uy/det;
      for (let y=top;y<=bottom;y++) {
        const row=y+.5-a[1],col=left+.5-a[0];
        let e=col*ex-row*vx/det,f=col*fx+row*ux/det;
        for (let x=left;x<=right;x++,e+=ex,f+=fx) {
          if (e<-.000001||f<-.000001||e+f>1.000001) continue;
          const k=y*w+x,d=a[2]+e*(b[2]-a[2])+f*(c[2]-a[2]);
          if (d<depth[k]) continue;
          depth[k]=d;
          const tx=Math.round(a[3]+e*(b[3]-a[3])+f*(c[3]-a[3]));
          const ty=Math.round(a[4]+e*(b[4]-a[4])+f*(c[4]-a[4]));
          pixels[k]=texture[ty*side+tx];
        }
      }
    }
    for (let j=0;j<n-1;j++) for (let i=0;i<n-1;i++) {
      const k=j*n+i;
      triangle(vertices[k],vertices[k+1],vertices[k+n]);
      triangle(vertices[k+n+1],vertices[k+n],vertices[k+1]);
    }
    ctx.putImageData(output,0,0);
  }

  const source=typeof document!=='undefined' ? document.currentScript?.src : null;
  let loading;
  function loadRegion() {
    if (loading) return loading;
    loading=(async()=>{
      if (!window.AirportMarketRegion) {
        await new Promise((resolve,reject)=>{
          const s=document.createElement('script');s.src=new URL('airport-region.js',source||document.baseURI);
          s.onload=resolve;s.onerror=reject;document.head.append(s);
        });
      }
      const data=window.AirportMarketRegion,image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=data.image});
      const texture=document.createElement('canvas');texture.width=image.width;texture.height=image.height;
      const ctx=texture.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
      const pixels=new Uint32Array(ctx.getImageData(0,0,image.width,image.height).data.buffer);
      const samples=Uint8Array.from(atob(data.heights),c=>c.charCodeAt(0));
      return {...data,texture,pixels,samples,background:new Uint32Array(new Uint8Array([228,236,230,255]).buffer)[0]};
    })().catch(e=>{loading=null;throw e});
    return loading;
  }
  function el(tag,cls,parent) {
    const node=document.createElement(tag);if(cls)node.className=cls;parent.append(node);return node;
  }
  function svg(tag,attrs,parent,content) {
    const node=document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
    if (content!==undefined) node.textContent=content;parent.append(node);return node;
  }
  const mounted=new WeakMap();
  // Horizontal positions in the same projection as the route. Ignore altitude
  // here so a vertical lift never sends the shoreline sliding under the pad.
  function flightPose(cam,point,route,heading) {
    const project = code => cam.project(airports[code].x,airports[code].z);
    const [x0,y0]=project(route.from), [x1,y1]=project(route.to);
    const [x,y]=cam.project(point.x,point.z);
    const k=1/Math.hypot(x1-x0,y1-y0);
    return {bearing:heading*rad,x:(x-x0)*k,y:(y-y0)*k,dx:(x1-x0)*k,dy:(y1-y0)*k};
  }
  function mount(host, {onPose, phoneCreditsHost, foldPhoneLegend = false} = {}) {
    if (mounted.has(host)) return mounted.get(host);
    const root=el('section','airport-market-map',host);
    const bar=el('div','amm-tools',root),modes=el('div','amm-modes',bar);
    const view={...defaultView};
    const buttons={};
    function button(key,parent,action) {
      const b=el('button','',parent);b.type='button';b.onclick=action;buttons[key]=b;
    }
    button('chart',modes,()=>changeView('2d'));button('relief',modes,()=>changeView('3d'));
    const orbit=el('div','amm-orbit',bar);
    button('left',orbit,()=>smoothOrbit(-30));button('right',orbit,()=>smoothOrbit(30));
    const stage=el('div','amm-stage',root),canvas=el('canvas','',stage);
    canvas.setAttribute('aria-hidden','true');
    const layer=svg('svg',{'class':'amm-layer','aria-hidden':'true'},stage);
    const badge=el('span','amm-loading',stage);
    const districtStyle=el('style','',root);
    districtStyle.textContent=`
      @media(max-width:820px){
        .pricing-desk .market-map-card:has(.amm-inspecting){flex-basis:clamp(270px,54svh,470px)}
        .pricing-desk .amm-inspecting .amm-stage{min-height:clamp(270px,54svh,470px)}
        .pricing-desk .amm-inspecting .amm-tools .amm-orbit{display:flex!important}
        .pricing-desk .amm-inspecting .amm-tools .amm-orbit button{min-width:34px}
      }`;
    const detail=el('button','amm-district',stage);
    detail.type='button';detail.hidden=true;
    detail.style.cssText='position:absolute;bottom:7px;left:8px;z-index:3;min-height:36px;padding:5px 11px;border-radius:9px;border:1px solid #b3e3de;color:white;background:#113944ed;font:600 13px system-ui;cursor:pointer';
    const gates=el('button','amm-gates',stage);
    gates.type='button';gates.hidden=true;
    gates.style.cssText=detail.style.cssText+';left:8px;bottom:49px';
    const origin=el('button','amm-origin',stage);
    origin.type='button';origin.hidden=true;
    origin.style.cssText=detail.style.cssText+';left:auto;right:8px;bottom:49px';
    origin.onclick=()=>{
      view.district=view.district==='HKG'?(previewRoute||frameCodes?.find(c=>c!=='HKG')):'HKG';
      view.gates=true;view.mode='3d';render();
      stage.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    gates.onclick=()=>{view.gates=!view.gates;render()};
    detail.onclick=()=>{
      if(view.district)view.district=null;
      else {view.gates=true;view.district=previewRoute||frameCodes?.find(code=>code!=='HKG');view.mode='3d'}
      render();
      if(view.district)stage.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    const status=el('p','amm-status',root);status.setAttribute('role','status');
    const label=el('span','amm-summary',status);
    const percentage=el('span','amm-percent',status);
    percentage.setAttribute('aria-hidden','true');
    const progress=el('progress','amm-progress',root);
    progress.max=100;
    const description=el('p','amm-sr',root);
    const expert=el('details','amm-expert',root);
    const toggle=el('summary','',expert);
    const toolsBody=el('div','amm-expert-body',expert);
    const technical=el('p','amm-technical',toolsBody);
    const graphics=el('label','amm-graphics',toolsBody);
    const graphicsTitle=el('span','',graphics);
    const legend=el('div','amm-legend',toolsBody),details=el('details','amm-credits',toolsBody);
    const summary=el('summary','',details),references=el('div','',details);
    const phone = phoneCreditsHost && window.matchMedia('(max-width: 700px)');
    function placeCredits() {
      details.open = false;
      if (phone.matches) {
        phoneCreditsHost.append(details);
      } else {
        toolsBody.append(details);
      }
    }
    if (phone) {
      placeCredits();
      phone.addEventListener('change',placeCredits);
    }
    let lang='en',minute=0,legs=[],previewRoute=null,frameCodes=null,tracking=false,grid=null,failed=false,disposed=false,lastState='',mapKey='';
    const t=(key,vars={})=>words[key][index()].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
    const index=()=>lang==='zh-HK'?1:lang==='zh-CN'?2:0;
    function changeView(mode) { if (view.mode!==mode||view.district) {view.district=null;view.mode=mode;render()} }
    function rotate(delta) { view.angle=(view.angle+delta+360)%360;render() }
    function link(parent,text,url) {
      const a=el('a','',parent);a.textContent=text;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
    }
    function text() {
      toggle.textContent=t('expert');
      progress.setAttribute('aria-label',t('progress'));
      root.lang=lang;root.setAttribute('aria-label',t('name'));
      for (const [key,b] of Object.entries(buttons)) {
        b.textContent=key==='left'?'↶':key==='right'?'↷':t(key);
        b.setAttribute('aria-label',t(key));b.title=t(key);
      }
      summary.textContent=t('credit')+' · ESA WorldCover / Mapzen / OurAirports';references.replaceChildren();
      const positions=el('p','',references);positions.append(t('airports')+' · ');
      for (const [i,[code,icao]] of [['HKG','VHHH'],['SZX','ZGSZ'],['MFM','VMMC']].entries()) {
        if (i) positions.append(' · ');
        link(positions,code+' · '+airports[code].name[index()],'https://ourairports.com/airports/'+icao+'/');
      }
      const relief=el('p','',references);relief.append(t('terrain')+' · ');
      link(relief,'Lands Department / CSDI','https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158');
      relief.append(' · ');
      link(relief,'Mapzen / NASA SRTM','https://github.com/tilezen/joerd/blob/master/docs/attribution.md');
      relief.append(' · ');link(relief,'© OpenStreetMap contributors','https://www.openstreetmap.org/copyright');
      const cover=el('p','',references);
      link(cover,'© ESA WorldCover project 2021','https://doi.org/10.5281/zenodo.7254221');
      cover.append(' · Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium · ');
      link(cover,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
    }
    let revision=-1, paintAircraft, engine, orbitFrame=0;
    const quality=FlightQuality.menu(()=>{mapKey='';render()});
    quality.style.cssText='max-width:26%;font:600 12px system-ui;height:34px;border-radius:5px;color:#163c39;background:#f7efda';
    bar.style.gap='4px';bar.style.flexWrap='wrap';graphics.append(quality);
    // Fall back to the original CPU terrain if WebGL is unavailable or lost.
    function useLightMap(){
      engine?.destroy();
      engine=null;
      mapKey='';
      if(!disposed) render();
    }
    function smoothOrbit(delta){
      if(!engine) {rotate(delta);return;}
      cancelAnimationFrame(orbitFrame);
      const start=performance.now(),from=view.angle;
      function step(now){
        if(disposed || view.mode!=='3d') return;
        const t=Math.min(1,Math.max(0,(now-start)/420));
        view.angle=(from+delta*t*t*(3-2*t)+360)%360;
        render();
        if(t<1) orbitFrame=requestAnimationFrame(step);
      }
      orbitFrame=requestAnimationFrame(step);
    }
    function seek(time) {
      minute = minutes(time);if(engine&&view.mode==="3d"&&revision!==FlightQuality.rev){render();return}
      paintAircraft?.();
    }
    function render() {
      if (disposed) return;
      const destination=previewRoute||frameCodes?.find(code=>code!=='HKG');
      if(!destination||(view.district!=='HKG'&&view.district!==destination)||engine===null)view.district=null;
      root.classList.toggle('amm-inspecting',!!view.district);
      root.classList.toggle('amm-tracking',tracking);
      const w=stage.clientWidth,h=stage.clientHeight;
      if (!w||!h) return;
      const is3d=view.mode==='3d';
      buttons.chart.setAttribute('aria-pressed',String(!is3d));buttons.relief.setAttribute('aria-pressed',String(is3d));
      quality.translateLabels(String(lang));graphicsTitle.textContent=quality.getAttribute('aria-label');
      graphics.hidden=!is3d||engine===null;orbit.hidden=!is3d;root.dataset.view=view.mode;
      const barPanel=root.querySelector('.amm-tools');
      const gutter=tracking&&getComputedStyle(barPanel).position==='absolute'?barPanel.offsetWidth+11:0;
      const cam=tracking?journeyCamera(w,h,view,legs,grid,gutter):camera(w,h,view,frameCodes);
      const ratio=Math.min(window.devicePixelRatio||1,1.5,1280/w,is3d?FlightQuality.ratio:1.5);
      const key=[w,h,ratio,FlightQuality.rev,view.mode,view.district,view.gates,is3d?view.angle:0,gutter,tracking?legs[0].to:frameCodes?frameCodes.join('/'):'all'].join('/');
      if (grid&&key!==mapKey) {
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        const ctx=canvas.getContext('2d');
        if (is3d) {
          try {
            if(engine===undefined) engine=window.AirTaxiTerrain?.create(stage,layer,useLightMap) ?? null;
            graphics.hidden=!engine;engine?.setup(grid,cam,w,h,ratio,view.angle);
          } catch(error) {
            engine?.destroy();engine=null;
            console.warn('Using lightweight terrain',error);
          }
          if(!engine && view.district){view.district=null;mapKey='';return render()}
          if(!engine) drawTerrain(ctx,grid,cam,canvas.width,canvas.height,ratio);
        }
        else {
          engine?.hide();
          const [x,y]=cam.project(grid.left,grid.top),size=grid.width*cam.scale;
          ctx.fillStyle='#e4ece6';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(grid.texture,x*ratio,y*ratio,size*ratio,size*ratio);
        }
        revision=FlightQuality.rev;mapKey=key;
      }
      badge.hidden=!!grid;badge.textContent=grid?'':t(failed?'failed':'waiting');
      const locale=index();
      layer.setAttribute('viewBox','0 0 '+w+' '+h);layer.replaceChildren();
      gates.hidden=!view.district;
      gates.textContent=(view.gates?['Full airport','機場全景','机场全景']:['Terminal & gates','客運大樓及登機閘','航站楼及登机口'])[locale];
      gates.setAttribute('aria-pressed',String(!!view.gates));
      detail.hidden=!destination||!grid||engine===null||!window.TaxiDistricts||!window.THREE||
        matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData||navigator.deviceMemory<3||
        new URLSearchParams(location.search).get('graphics')==='light';
      origin.hidden=detail.hidden;
      const targetAirport=view.district==='HKG'?destination:'HKG';
      origin.textContent=targetAirport+' 3D';
      origin.setAttribute('aria-label',['Explore '+targetAirport+' in 3D','探索 '+targetAirport+' 立體機場','探索 '+targetAirport+' 立体机场'][locale]);
      detail.textContent=!destination?'':view.district?['↩ Route map','↩ 航線圖','↩ 航线图'][locale]:['Explore '+destination+' in 3D','探索 '+destination+' 立體機場','探索 '+destination+' 立体机场'][locale];
      detail.setAttribute('aria-pressed',String(!!view.district));
      if(view.district)svg('text',{x:w-8,y:h-12,'text-anchor':'end',fill:'#fff',style:'font:600 11px system-ui;paint-order:stroke;stroke:#183e3b;stroke-width:3px'},layer,
        view.district+' · '+['Simulated airport','模擬機場','模拟机场'][locale]);
      const estuary=cam.project(-50700,10000);
      const water=svg('text',{x:estuary[0],y:estuary[1],'class':'amm-water','text-anchor':'middle'},layer,t('water'));
      // All selected legs are visible, even before departure; repeated tracks share one stroke.
      const routes=new Map(),traces=[],names=[];
      const locator=tracking&&is3d&&engine?aircraftWindow(layer,cam,w,h):null;
      const chartInk=locator?.routes||layer;
      if (previewRoute) routes.set('preview',{from:'HKG',to:previewRoute});
      for (const leg of legs) {
        const key=[leg.from,leg.to,leg.load===0].join('/');
        if (!routes.has(key)) routes.set(key,leg);
      }
      for (const leg of routes.values()) {
        const pts=tracking?cam.paths[traces.length]:Array.from({length:33},(_,i)=>{const p=pointOnLeg(leg,i/32,grid);return cam.project(p.x,p.z,p.h)});
        const d=pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
        const style=previewRoute?' amm-planned':leg.load===0?' amm-empty':'';
        const g=svg('g',{'data-from':leg.from,'data-to':leg.to},chartInk);
        if (!previewRoute) g.setAttribute('data-empty',String(leg.load===0));
        if(tracking)traces.push(traceRoute(g,d,pts,leg));
        svg('path',{d,'class':'amm-casing'},g);svg('path',{d,'class':'amm-track'+style},g);
        const [x,y]=pts[19],next=pts[20],angle=Math.atan2(next[1]-y,next[0]-x)/rad;
        svg('path',{d:'M-4 -3 2 0 -4 3',transform:'translate('+x+' '+y+') rotate('+angle+')','class':'amm-arrow'+style},g);
      }
      for (const [code,a] of Object.entries(airports)) {
        if(tracking&&code!==legs[0].from&&code!==legs[0].to)continue;
        const [x,y]=cam.project(a.x,a.z,elevation(grid,a.x,a.z));
        const g=svg('g',{transform:'translate('+x+' '+y+')','data-airport':code},chartInk);
        svg('title',{},g,t('vertiport',{city:a.city[locale]}));
        svg('circle',{r:7,'class':'amm-port'},g);
        svg('path',{d:'M-3 -2.5 0 3 3 -2.5',fill:'none',stroke:'#fff4c7','stroke-width':1.6},g);
        const underTools=frameCodes&&y<56;
        const reserve=underTools?172:4;
        const label=code+' · '+a.city[locale],left=x+16+label.length*7.4>w-reserve;
        const tag=svg('text',{x:left?-11:11,y:16,'text-anchor':left?'end':'start','class':'amm-airport-name'},g,label);
        if(tracking)names.push({tag,x,y,code});
      }
      const waterBox=water.getBBox();
      if(view.district)for(const child of layer.children)if(child!==layer.firstElementChild)child.setAttribute('visibility','hidden');
      const tools=barPanel.getBoundingClientRect();
      const stageBox=stage.getBoundingClientRect();
      const panel=tools.bottom>stageBox.top&&tools.top<stageBox.bottom&&tools.left<stageBox.right&&tools.right>stageBox.left
        ?{x:tools.left-stageBox.left,y:tools.top-stageBox.top,w:tools.width,h:tools.height}:null;
      if(tracking){
        const place=routeLabels(w,h,cam,panel);
        for(const {tag,x,y,code} of names)if(!place(tag,x,y)){
          tag.textContent=airports[code].city[locale];
          if(!place(tag,x,y)){
            tag.textContent=code;
            if(!place(tag,x,y,true))tag.setAttribute('visibility','hidden');
          }
        }
        if(!place(water,estuary[0],estuary[1],false,true))water.setAttribute('visibility','hidden');
      }
      const shadow = svg('ellipse',{rx:11,ry:4,fill:'#233e42','pointer-events':'none'},layer);
      const craft = svg('g',{'data-plane':'1'},layer);
      const body = svg('g',{},craft);
      svg('path',{d:'M-10 -9 H8 M-10 9 H8 M-1 -9 V9',fill:'none',stroke:'#21484b','stroke-width':2.8},body);
      for (const x of [-10,8]) for (const y of [-9,9]) {
        svg('circle',{cx:x,cy:y,r:4.4,fill:'#e1f0e9','fill-opacity':.8,stroke:'#24494b','stroke-width':1.2},body);
      }
      svg('path',{d:'M15 0Q13 -4 6 -4H-5L-12 -2H-16V2H-12L-5 4H6Q13 4 15 0Z','class':'amm-plane'},body);
      svg('path',{d:'M4 -2.9Q11 -3 12 0Q11 3 4 2.9Z',fill:'#183f4b'},body);
      function trackHeading(leg,fraction) {
        // Keep the nose aligned with the route during the vertical part of a flight.
        const t = Math.max(verticalFraction,Math.min(1-verticalFraction-.005,fraction));
        const a = pointOnLeg(leg,t,grid), b = pointOnLeg(leg,t+.005,grid);
        const start = cam.project(a.x,a.z), end = cam.project(b.x,b.z);
        return Math.atan2(end[1]-start[1],end[0]-start[0])/rad;
      }
      paintAircraft = () => {
        for(const draw of traces)draw(minute);
        const state = flightAt(minute,legs);
        const arrived = legs.findLast(l => l.arrival <= minute);
        const leg = state.leg || arrived || legs[0];
        const fraction = state.leg ? state.fraction : leg && minute >= leg.arrival ? 1 : 0;
        const airport = airports[state.at || 'HKG'];
        const p = state.leg ? pointOnLeg(leg,fraction,grid) : {...airport,h:elevation(grid,airport.x,airport.z)};
        const pos = cam.project(p.x,p.z,p.h);
        const {lift,turn} = flightProfile(fraction);
        const ground = cam.project(p.x,p.z,elevation(grid,p.x,p.z));
        shadow.setAttribute('cx',ground[0]+lift*4);
        shadow.setAttribute('cy',ground[1]+lift*5);
        shadow.setAttribute('opacity',.3-lift*.15);
        let heading = leg ? trackHeading(leg,fraction) : -45;
        if (state.leg && arrived?.to === leg.from && turn < 1) {
          const approach = trackHeading(arrived,1);
          heading = approach + ((heading-approach+540)%360-180)*turn;
        }
        craft.setAttribute('transform','translate('+pos[0]+' '+pos[1]+')');
        body.setAttribute('transform','rotate('+heading+') scale('+(1+lift*.10)+')');
        if (is3d && engine) {
          try {
            engine.draw(p,heading,lift,minute,elevation(grid,p.x,p.z));
            locator?.move(pos[0],pos[1]);
            craft.setAttribute('visibility','hidden');
            shadow.setAttribute('visibility','hidden');
          } catch(error) {
            console.warn('Using lightweight aircraft',error);
            useLightMap();
            return;
          }
        }
        if (onPose && legs.length) onPose(flightPose(cam,p,legs[0],heading));
        if(!tracking){
          const fitted = fitWaterLabel(waterBox,{w,h},{x:pos[0],y:pos[1],r:24},panel);
          water.setAttribute('x',estuary[0]+fitted.x-waterBox.x);
          water.setAttribute('y',estuary[1]+fitted.y-waterBox.y);
        }
        const n=state.leg?.load||0,occupancy=n===1?t('one'):n?t('seats',{n}):t('empty');
        const message=clock(minute)+' HKT · '+(state.leg?t('flying',state.leg)+' · '+occupancy:t('parked',{at:t('vertiport',{city:airports[state.at].city[locale]})}));
        if (technical.textContent!==message) technical.textContent=message;
        const next=state.leg||(!arrived ? legs[0] : null);
        const destination=next?.to||previewRoute;
        const location=destination ? airports[next?.from||state.at].city[locale]+' → '+airports[destination].city[locale] :
          t('ground',{city:airports[state.at].city[locale]});
        const headline=t('aircraft')+' · '+location+(state.leg?' · '+occupancy:'');
        if(label.textContent!==headline) label.textContent=headline;
        // The fare exercise includes boarding, disembarking and the empty return.
        // The timetable planner uses the time span of the scheduled flights.
        const start=(legs[0]?.departure??0)-(onPose ? window.AirportFlightWindow?.boardingMinutes||0 : 0);
        const end=legs.at(-1)?.arrival??0;
        const pct=legs.length?Math.max(0,Math.min(100,Math.floor(100*(minute-start)/(end-start)))):0;
        progress.hidden=percentage.hidden=!legs.length;
        if(progress.value!==pct||!progress.hasAttribute('value')) progress.value=pct;
        if(percentage.textContent!==pct+'%') percentage.textContent=pct+'%';
      };
      paintAircraft();
      const north=cam.project(-46508,3421),centre=cam.project(-46508,4421);
      const bearing=Math.atan2(north[1]-centre[1],north[0]-centre[0])/rad+90;
      const compass=svg('g',{transform:'translate('+(w-22)+' 27)'},layer);
      svg('circle',{r:16,'class':'amm-compass'},compass);
      svg('path',{d:'M0 -11 4 6 0 3 -4 6Z',transform:'rotate('+bearing+')','class':'amm-pointer'},compass);
      svg('text',{x:0,y:28,'text-anchor':'middle','class':'amm-metric'},compass,locale?'北':'N');
      const bar=svg('g',{'class':'amm-scale',transform:'translate(12 '+(h-9)+')'},layer);
      svg('path',{d:'M0 -4V0H'+10000*cam.scale+'V-4','class':'amm-ruler'},bar);
      svg('text',{x:5000*cam.scale,y:-6,'text-anchor':'middle','class':'amm-metric'},bar,locale?'10 公里':'10 km');
      legend.replaceChildren();
      if (previewRoute) el('span','amm-key amm-planned',legend).textContent=t('planned')+' · HKG → '+previewRoute;
      if (legs.length) {
        el('span','',legend).textContent=t('route');
        for (const [key,visible] of [['occupied',legs.some(l=>l.load>0)],['empty',legs.some(l=>l.load===0)]]) {
          if (visible) el('span','amm-key amm-'+key,legend).textContent=t(key);
        }
      }
      if (is3d) el('span','',legend).textContent=t('exaggeration');
      legend.hidden=!legend.children.length;
    }
    function update(input={}) {
      const language=['en','zh-HK','zh-CN'].includes(input.lang)?input.lang:'en';
      const time=minutes(input.minute),next=schedule(input.legs);
      const proposed=!next.length && ['SZX','MFM'].includes(input.previewRoute) ? input.previewRoute : null;
      const ends=new Set();
      if (input.framePair===true) {
        if (proposed) { ends.add('HKG'); ends.add(proposed); }
        for (const leg of next) { ends.add(leg.from); ends.add(leg.to); }
      }
      const framed=input.framePair===true && ends.size===2 ? [...ends] : null;
      const flight=input.inFlight===true&&!!onPose&&next.length===2&&!framed;
      const signature=JSON.stringify([language,next,proposed,framed,flight]);
      if (lastState===signature) {seek(time);return;}
      const translate=!lastState||lang!==language;
      if(next.length && !legs.length)view.district=null;
      lang=language;minute=time;legs=next;previewRoute=proposed;frameCodes=framed;tracking=flight;lastState=signature;
      if (translate) text();
      const names=Object.entries(airports).map(([code,a])=>code+' · '+t('vertiport',{city:a.city[index()]}));
      const selected=legs.map(l=>l.from+' → '+l.to+' · '+clock(l.departure)+'–'+clock(l.arrival)+' · '+
        (l.load===0?t('empty'):l.load===1?t('one'):t('seats',{n:l.load})));
      const descriptionText=[...names,...selected].join('. ');
      if (description.textContent!==descriptionText) description.textContent=descriptionText;
      render();
    }
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(render):null;
    if (observer) observer.observe(stage);else window.addEventListener('resize',render);
    function destroy() {
      phone?.removeEventListener('change',placeCredits);
      details.remove();
      cancelAnimationFrame(orbitFrame);engine?.destroy();
      disposed=true;observer?.disconnect();window.removeEventListener('resize',render);
      root.remove();mounted.delete(host);
    }
    const api={update,seek,destroy};mounted.set(host,api);update({});
    loadRegion().then(result=>{grid=result;render()},()=>{failed=true;render()});
    return api;
  }
  if (typeof window!=='undefined') window.AirportMarketMap={mount,flightProfile,loadRegion,airports,elevation};
  if (typeof module!=='undefined'&&module.exports) module.exports={mount,flightPose,airports,schedule,flightAt,flightProfile,pointOnLeg,camera,journeyCamera,elevation,drawTerrain,fitWaterLabel};
})();
