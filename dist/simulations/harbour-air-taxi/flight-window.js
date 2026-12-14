/* A tracking view of the same illustrative flight shown on the regional chart.
   The timetable is the only clock, including when the player pauses or replays. */
(() => {
  'use strict';
  const boardingMinutes = 8;
  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = v => { const x = clamp(v); return x*x*(3-2*x); };
  // Integral of smoothstep, used to stop the blades while the door is open.
  function spinUp(t) {
    const x=clamp(t);
    return x*x*x*(1-.5*x);
  }
  function sceneAt(minute, legs, profile) {
    const [out, back] = legs;
    if (minute < out.departure || (minute >= out.arrival && minute < back.departure)) {
      const boarding = minute < out.departure;
      const t = boarding ? 1-(out.departure-minute)/boardingMinutes : (minute-out.arrival)/(back.departure-out.arrival);
      const walkers = Array.from({length:out.load}, (_,i) => clamp((t-.04-i*.27)/.50));
      const onboard = walkers.filter(p => boarding ? p >= 1 : p <= 0).length;
      const stop = back.departure-out.arrival;
      const rotorTime = boarding
        ? out.departure + boardingMinutes*.24*(spinUp((t-.76)/.24)-.5)
        : out.arrival + stop*(.18*(.5-spinUp(1-t/.18)) + .16*spinUp((t-.84)/.16));
      return {rotorTime,phase:boarding?'boardingNow':'disembarking', at:boarding?out.from:out.to,
        lift:0, position:boarding?0:1, heading:0, onboard, walkers, boarding, door:smooth(t/.11)*smooth((1-t)/.14),
        power:boarding?smooth((t-.76)/.24):1-smooth(t/.18)+smooth((t-.84)/.16)};
    }
    if (minute >= back.arrival) return {phase:'parked',at:back.to,lift:0,position:0,heading:Math.PI,onboard:0,walkers:[],door:0,power:0};
    const leg = minute < out.arrival ? out : back;
    const t = clamp((minute-leg.departure)/(leg.arrival-leg.departure));
    const {phase, lift, along, turn} = profile(t);
    const rotorTime = leg===out ? minute : minute-.83*(back.departure-out.arrival);
    return {rotorTime,phase, at:phase==='liftOff'?leg.from:leg.to, lift,
      position:leg===out?along:1-along, heading:leg===out?0:Math.PI*turn,
      onboard:leg.load, walkers:[], door:0, power:1};
  }

  const paths = new Map();
  function shape(ctx, outline, fill, stroke, width=1) {
    if (!paths.has(outline)) paths.set(outline,new Path2D(outline));
    const path = paths.get(outline);
    if (fill) {ctx.fillStyle=fill;ctx.fill(path);}
    if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path);}
  }
  function oval(ctx,x,y,rx,ry,fill) {
    ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
  }
  const paint = ['#ffbe79','#a8decb'];
  function walker(ctx,x,y,index,t) {
    ctx.save();ctx.translate(x,y);
    const step = Math.sin(t*Math.PI*8)*2.8;
    ctx.strokeStyle='#263e49';ctx.lineWidth=2.8;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-1,-8);ctx.lineTo(-2+step,0);
    ctx.moveTo(1,-8);ctx.lineTo(2-step,0);ctx.stroke();
    shape(ctx,'M-3 -15Q0 -18 3 -15L4 -8H-3Z',paint[index]);
    oval(ctx,0,-19,2.8,3.1,index?'#b97954':'#7c4e3e');
    ctx.restore();
  }
  // Model space: x points towards the nose, y down, z towards the boarding side.
  // Project the same airframe throughout the turn, with the camera above the pad.
  function drawTaxi(ctx, frame, minute, size) {
    const {power, door, heading} = frame;
    const travel = Math.sin(Math.PI*frame.position);
    const angle = heading + (.16 + .46*travel)*Math.cos(heading);
    const elevation = .125 + .12*travel;
    const c = Math.cos(angle), s = Math.sin(angle);
    const up = Math.sin(elevation), flat = Math.cos(elevation);
    const project = ([x,y,z]) => {
      const depth = s*x+c*z;
      const zoom = 420/(420-depth*flat+y*up);
      return [(c*x-s*z)*zoom, (y*flat+depth*up)*zoom];
    };
    function polygon(points, color, edge, width=.36) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(...project(p));
      ctx.closePath();
      ctx.fillStyle=color;ctx.fill();
      if (edge) {ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
    }
    function strut(a,b,width,color,shine) {
      const [x,y]=project(a), [u,v]=project(b);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      if (shine) {
        ctx.beginPath();ctx.moveTo(x,y-width*.25);ctx.lineTo(u,v-width*.25);
        ctx.strokeStyle=shine;ctx.lineWidth=width*.32;ctx.stroke();
      }
    }
    function dot(point,r,color) {
      const [x,y]=project(point);
      oval(ctx,x,y,r,r,color);
    }
    ctx.save();
    ctx.scale(size,size);
    ctx.lineJoin='round';ctx.lineCap='round';
    const near = c>=0?1:-1;
    const ink='#142f40', silver='#dce9e6', amber='#ff922e';
    function gear(side) {
      const z=side*12;
      for(const x of [-19,18]) strut([x,5,z*.6],[x-4,16,z],2,ink,'#91a9ad');
      strut([-29,16,z],[25,16,z],2.3,ink,'#8eabad');
      strut([25,16,z],[29,13,z],2.3,ink,'#8eabad');
    }
    function arm(side) {
      const z=side*34;
      for(const x of [-19,12]) {
        strut([x,-15,side*6],[x-5,-21,z],4.1,'#385266',silver);
      }
      strut([-42,-21,z],[36,-21,z],3.5,'#264559',silver);
      strut([-37,-22,z],[31,-22,z],1,'#eff6ec');
    }
    gear(-near);
    gear(near);
    if(Math.abs(c)>.32) arm(-near);
    // Swept twin fins and stabiliser.
    polygon([[-35,-8,0],[-63,-10,-21],[-71,-10,-20],[-56,-10,0],[-71,-10,20],[-63,-10,21]],silver,ink);
    for (const side of [-near,near]) {
      const z=side*18;
      polygon([[-57,-10,z],[-72,-28,z],[-78,-28,z],[-70,-9,z]],side===near?'#245065':'#527081',ink);
      polygon([[-72,-28,z],[-78,-28,z],[-76,-23,z],[-68,-23,z]],amber);
      dot([-75,-28,z],.95,'#fff9da');
    }
    strut([-28,-4,0],[-60,-10,0],7,'#466376',silver);
    // Each station describes the centre, vertical radius and half-width of a
    // cross section. The canopy follows the curved shell around the nose.
    const stations=[
      [-43,-5,2,2],[-36,-5,9,8],[-28,-5,13,12],[-24,-5,14,13],
      [-12,-5,15,14],[-10,-5,15,14],[2,-5,15,14],[5,-5,15,14],
      [16,-4,14,13],[26,-2,11.5,11],[35,0,8,8],[41,1,5,5],[44,1,1,1]
    ];
    const rings=stations.map(([x,y,h,r])=>Array.from({length:24},(_,j)=>{
      const a=j*Math.PI/12;
      return [x,y-h*Math.cos(a),r*Math.sin(a)];
    }));
    const shade=['#fffef5','#f4faf4','#e5eeeb','#dbe8e6','#c7dcda','#aac6c9','#f5f7ed','#ff9c38','#ec7629','#294e62','#1e394c','#122c40'];
    const faces=[];
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<24;j++) {
      const k=(j+1)%24;
      const points=[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]];
      const [a,b,d]=points.map(project);
      if((b[0]-a[0])*(d[1]-a[1]) <= (b[1]-a[1])*(d[0]-a[0])) continue;
      const band=j<12?j:23-j;
      const glass=(i===3||i===5||i>=7&&i<=10)&&band>=2&&band<=5;
      const color=glass?['#79b9c8','#386d85','#1c445f','#102c41'][band-2]:shade[band];
      faces.push({points,color,depth:points.reduce((sum,[x,y,z])=>sum+s*x+c*z,0)});
    }
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces) polygon(face.points,face.color,face.color,.64);
    // Window reflections, occupants and the sliding boarding door.
    if(Math.abs(c)>.27) {
      for(const i of [3,5,7,8,9]) {
        const j=near>0?3:21;
        strut(rings[i][j],rings[i+1][j],.65,'#96d5db');
      }
      for(let i=0;i<2;i++){
        const seated=frame.walkers.length ? (frame.boarding?frame.walkers[i]===1:frame.walkers[i]===0) : i<frame.onboard;
        if(!seated) continue;
        const [x,y]=project([-18+14*i,-10,near*13]);
        oval(ctx,x,y+3,3.5*Math.abs(c),1.9,paint[i]);
        oval(ctx,x,y-1,2.25,2.5,i?'#d49063':'#f4bc87');
        oval(ctx,x-.2,y-2.5,2.25,1.35,'#312e35');
      }
      if(door>.01){
        const x=3-12*door;
        polygon([[x,-16,12],[3,-16,12],[3,5,13],[x,5,13]],ink,'#adc1bf');
        strut([x,-16,12],[x,5,13],1.1,silver);
        strut([x,5,13],[3,5,13],1.2,amber);
      }
    }
    // Centre windscreen post and a glint along the curved leading edge.
    if(s>.2) {
      strut(rings[10][0],rings[11][0],1.15,'#d3ebec');
      for(const j of [3,21]) strut(rings[9][j],rings[10][j],.85,'#a0d7dd');
    }
    for(const side of [-1,1]) dot([39,2,side*5],1.2,'#fff9d4');
    if(Math.abs(c)<=.32) arm(-near);
    arm(near);
    // Blades sweep a horizontal disc. Integrate a smooth start and stop so
    // returning to a paused frame also restores the exact rotor positions.
    const motors=[[-42,-34],[-42,34],[36,-34],[36,34]];
    motors.sort(([x,z],[u,v])=>s*(x-u)+c*(z-v));
    for(const [x,z] of motors){
      strut([x,-21,z],[x,-25,z],6,'#25475a',silver);
      strut([x,-25,z],[x,-27,z],2.6,ink);
      const blade=(a,r)=>[x+r*Math.cos(a),-27,z+r*Math.sin(a)];
      if(power>.02){
        const disc=Array.from({length:32},(_,j)=>blade(j*Math.PI/16,22));
        polygon(disc,'rgba(36,77,91,'+power*.15+')','rgba(241,255,255,'+power*.64+')',.65);
      }
      const rotation=(x*z>0?1:-1)*(frame.rotorTime ?? minute)*4.5+x+z;
      ctx.globalAlpha=1-.63*power;
      for(let j=0;j<3;j++){
        const a=rotation+j*Math.PI*2/3;
        strut(blade(a,1),blade(a,21),1.55,ink);
        strut(blade(a,19),blade(a,21),1.5,amber);
      }
      ctx.globalAlpha=1;
      dot([x,-27,z],2.1,silver);
      dot([x,-28,z],1.1,'#ffffff');
      dot([x,-20,z],1.25,z>0?'#ff6249':'#6affca');
    }
    ctx.restore();
  }
  function vertiport(ctx, x, size) {
    ctx.save();
    ctx.translate(x, 121);
    ctx.scale(size, 1);
    // A compact raised pad and a short boarding platform, seen from the side.
    shape(ctx,'M-123 -3H-94V4H-123Z','#809895');
    shape(ctx,'M-120 -3V-19H-101V-3Z','#496d70');
    shape(ctx,'M-122 -19L-104 -23H-98V-19Z','#d6e3d8');
    shape(ctx,'M-118 -16H-105V-8H-118Z','#a9d3d2');
    shape(ctx,'M-77 16H-70V28H-77Z M70 16H77V28H70Z','#456869');
    shape(ctx,'M-95 -1L-72 -12H72L95 -1V9L72 18H-72L-95 9Z','#48686a');
    shape(ctx,'M-95 -1L-72 -12H72L95 -1L72 11H-72Z','#769693','#dce6d6',1.2);
    ctx.beginPath();ctx.ellipse(0,0,69,8,0,0,2*Math.PI);
    ctx.strokeStyle='#fff4c7';ctx.lineWidth=1.7;ctx.stroke();
    shape(ctx,'M-14 -4H-7L0 3L7 -4H14L3 6H-3Z','#fff4c7');
    for (const light of [-70, 70]) {
      oval(ctx,light,-11,2,1.3,'#d7ffea');
      oval(ctx,light,11,2,1.3,'#d7ffea');
    }
    ctx.restore();
  }
  function background(ctx,w,position,scaleCraft) {
    const scroll=position*820;
    const sky=ctx.createLinearGradient(0,0,0,111);
    sky.addColorStop(0,'#89bdd0');sky.addColorStop(.65,'#d8e1cf');sky.addColorStop(1,'#ffe7bf');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,146);
    oval(ctx,w*.79-scroll*.014,37,13,13,'#ffefd0');
    for (let layer=0;layer<2;layer++) {
      const base=layer?93:87;
      ctx.beginPath();ctx.moveTo(0,112);
      for (let x=0;x<=w+4;x+=4) {
        const s=x+scroll*(layer?.13:.065)+layer*120;
        ctx.lineTo(x,base+6*Math.sin(s*.023)+3*Math.sin(s*.055)+2*Math.cos(s*.086));
      }
      ctx.lineTo(w,112);ctx.closePath();ctx.fillStyle=layer?'#85a9a4':'#b4c9bc';ctx.fill();
    }
    // Distant waterfront moves more slowly than the foreground water.
    const drift=scroll*.18;
    for(let i=Math.floor(drift/9);i<(w+drift)/9;i++) {
      const x=i*9-drift;
      const h=(5+9*Math.sin(i*1.75)**2)*(.55+.45*Math.cos(i*.27));
      ctx.fillStyle='#75979a';
      ctx.fillRect(x,95-h,7,h);
      ctx.fillStyle='#b6ccc2';
      ctx.fillRect(x,95-h,2,h);
      if(h>8) ctx.fillRect(x+3,92-h,1,3);
    }
    const water=ctx.createLinearGradient(0,95,0,146);
    water.addColorStop(0,'#9bc3ba');water.addColorStop(1,'#538f95');
    ctx.fillStyle=water;ctx.fillRect(0,95,w,51);
    for (let row=0;row<5;row++) {
      const gap=44+row*13, shift=(scroll*(.2+row*.11)+row*27)%gap;
      ctx.fillStyle=row%2?'#a8ccc0':'#c0d7c8';
      for (let x=-shift;x<w;x+=gap) ctx.fillRect(x,97+row*7,8+row*2,.9);
    }
    const distance = 4*(w+180);
    for (const end of [0,1]) {
      const x = w*.51+(end-position)*distance;
      if (x+95*scaleCraft>=0 && x-123*scaleCraft<=w) vertiport(ctx,x,scaleCraft);
    }
  }
  function mount(canvas) {
    const ctx=canvas.getContext('2d');
    return (frame,minute) => {
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if (!ctx||!width||!height) return;
      const ratio=Math.min(window.devicePixelRatio||1,2);
      const pw=Math.round(width*ratio),ph=Math.round(height*ratio);
      if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      const scale=ph/146,w=pw/scale;
      ctx.setTransform(scale,0,0,scale,0,0);
      const scaleCraft=Math.min(1.16,w/203);
      background(ctx,w,frame.position,scaleCraft);
      const x=w*.51, ground=121;
      const y=ground-16*scaleCraft-frame.lift*30;
      oval(ctx,x+5+frame.lift*10,ground+1,Math.max(9,45-23*frame.lift),2.8,'rgba(34,60,63,'+(.28*(1-frame.lift))+')');
      ctx.save();
      ctx.translate(x,y);
      drawTaxi(ctx,frame,minute,scaleCraft);
      ctx.restore();
      frame.walkers.forEach((p,i)=>{
        const approach=frame.boarding?p:1-p;
        if (approach>=1 || (!frame.boarding&&p>=1)) return;
        ctx.save();ctx.translate(x,ground);ctx.scale(scaleCraft,scaleCraft);
        walker(ctx,-62+(58*approach)-i*9*(1-approach),-8*smooth((approach-.85)/.15),i,p);
        ctx.restore();
      });
    };
  }
  const api={boardingMinutes,sceneAt,mount};
  if (typeof window!=='undefined') window.AirportFlightWindow=api;
  if (typeof module!=='undefined'&&module.exports) module.exports=api;
})();
