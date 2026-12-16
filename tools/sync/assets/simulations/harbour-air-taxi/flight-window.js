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
  function drawTaxi(ctx, frame, minute, size, overhead=false) {
    const {power, door, heading} = frame;
    // Fixed tracking camera. Only the aircraft changes heading at the pad.
    const angle = overhead ? 0 : .34 + heading*(1-.68/Math.PI);
    const elevation = overhead ? Math.PI/2 : .18;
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
    arm(-near);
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
    if(!overhead && Math.abs(c)>.27) {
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
    if(overhead) {
      shape(ctx,'M5 -10Q26 -11 36 0Q26 11 5 10Z','#20445a','#a5d7d8',1);
      shape(ctx,'M9 -8Q23 -8 31 -1H9Z','#568da0');
      shape(ctx,'M-26 -6H-2V6H-26Z','#467389','#cbe5e4',1);
      for(let i=0;i<frame.onboard;i++) oval(ctx,-20+12*i,0,3,3,paint[i]);
      strut([-14,-21,-8],[-14,-21,8],1,silver);
    }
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
      ctx.globalAlpha=1-.81*power;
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
  function vertiport(ctx, x, size, label) {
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
    shape(ctx,'M-95 -1L-72 11V18L-95 9Z','#385564');
    shape(ctx,'M95 -1L72 11V18L95 9Z','#779697');
    shape(ctx,'M-72 12H72',null,'#abccbf',.6);
    for(const x of [-67,-53,-39,39,53,67]) {
      ctx.fillStyle='#233e4d';ctx.fillRect(x-4,13,8,3);
      ctx.fillStyle='#9ae5de';ctx.fillRect(x-3,13.5,6,.8);
    }
    if (label) {
      ctx.textAlign='center';
      ctx.font='bold 6px system-ui,sans-serif';
      ctx.fillStyle='#fff6cf';
      ctx.fillText(label.toUpperCase(),0,17,100);
    }
    for (const light of [-70, 70]) {
      oval(ctx,light,-11,2,1.3,'#d7ffea');
      oval(ctx,light,11,2,1.3,'#d7ffea');
    }
    ctx.restore();
  }
  // Illustrative city portraits, compressed to keep landmarks on either side
  // of the taxi. Distances and bearings belong to the regional map.
  function landmark(ctx, x, scale, draw) {
    ctx.save();
    ctx.translate(x,95);
    ctx.scale(scale,scale);
    draw();
    ctx.restore();
  }
  function face(ctx,points,fill) {
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
  }

  // Looking across the bay at two rows of buildings. The near row passes
  // faster, and the visible return wall changes as the camera travels past.
  function blocks(ctx,w,offset,city) {
    const horizon=70, focal=300;
    for(const far of [true,false]) {
      const depth=far?430:300;
      const project=(x,h,z)=>{
        const scale=focal/z;
        return [w/2+(x+offset)*scale,horizon+(25-h)*scale];
      };
      const spacing=far?15:17;
      const count=Math.ceil(w*depth/focal/spacing/2)+1;
      for(let i=-count;i<=count;i++) {
        const x=i*spacing+(far?4:0);
        const width=8+3*Math.cos(i*7.69);
        const h=(far?22:8)+(far?19:13)*Math.sin(i*2.19+1)**2;
        const height=city==='MFM'?h*.55:h;
        const [l,t]=project(x,height,depth);
        const [r,b]=project(x+width,0,depth);
        if(r < -15 || l>w+15) continue;
        const side=x+offset<0?x+width:x;
        const [u,v]=project(side,height,depth+19);
        const [a,k]=project(side,0,depth+19);
        const edge=side===x?l:r;
        face(ctx,[[edge,t],[u,v],[a,k],[edge,b]],far?'#70909c':'#456879');
        if(t>horizon) face(ctx,[[l,t],[r,t],project(x+width,height,depth+19),project(x,height,depth+19)],'#e6dcc0');
        const glass=ctx.createLinearGradient(l,t,l,b);
        glass.addColorStop(0,far?'#b9d1cf':'#afc7cb');
        glass.addColorStop(1,far?'#7195a3':'#527d8c');
        ctx.fillStyle=glass;ctx.fillRect(l,t,r-l,b-t);
        ctx.fillStyle='#ffe5b0';ctx.fillRect(l,t,.8,b-t);
        for(let y=t+2;y<b-1;y+=far?3:3.6) {
          ctx.fillStyle=far?'#779daa':'#3e697c';
          ctx.fillRect(l+1,y,r-l-1,.9);
          if(!far) {
            ctx.fillStyle='#ffe1a2';
            ctx.fillRect(l+1+(y%2),y,1.6,.8);
          }
        }
      }
    }
  }

  function bay(ctx,w,scroll,mirror) {
    const water=ctx.createLinearGradient(0,95,0,146);
    water.addColorStop(0,'#9bc3c2');water.addColorStop(.42,'#518da1');water.addColorStop(1,'#20566e');
    ctx.fillStyle=water;ctx.fillRect(0,95,w,51);
    // Mirror strips from the rendered shore, before drawing boats or the pad.
    const pixels=ctx.canvas.height/146;
    // Copy the skyline once; reading from the target on every strip can
    // force a full canvas copy per ripple on mobile GPUs.
    const sourceHeight=Math.ceil(95*pixels);
    if(mirror.width!==ctx.canvas.width || mirror.height!==sourceHeight){
      mirror.width=ctx.canvas.width;
      mirror.height=sourceHeight;
    }
    mirror.getContext('2d').drawImage(ctx.canvas,0,0);
    ctx.save();
    for(let row=0;row<26;row++) {
      const y=95+row*1.5;
      const ripple=Math.sin(row*1.73+scroll*.03)*(.4+row*.13);
      ctx.globalAlpha=.44*(1-row/26);
      ctx.drawImage(mirror,0,(92-row*2.6)*pixels,ctx.canvas.width,2.6*pixels,ripple,y,w,1.6);
    }
    ctx.restore();
    for(let row=0;row<17;row++) {
      const gap=22+row*4,shift=(scroll*(.15+row*.035)+row*47)%gap;
      ctx.fillStyle=row%2?'#deede768':'#17486355';
      for(let x=-shift;x<w;x+=gap) ctx.fillRect(x,96+row*2.9,3+row*.9,.35+row*.055);
      ctx.fillStyle='#ffebbbad';
      ctx.fillRect(w*.64-scroll*.014+Math.sin(row*7)*row*.82,96+row*2.9,3+row*.56,.75);
    }
  }
  function waterfront(ctx,w,city,offset) {
    const size=Math.min(1,w/215);
    const left=w*.105, right=w*.835;
    const glass=ctx.createLinearGradient(-10,-50,11,-35);
    glass.addColorStop(0,'#bedce2');glass.addColorStop(.5,'#699db3');glass.addColorStop(.54,'#4b829e');glass.addColorStop(1,'#305773');
    const lit='#c6e2dd',dark='#305368';
    const gold=ctx.createLinearGradient(-14,0,14,0);
    gold.addColorStop(0,'#c26a2d');gold.addColorStop(.4,'#ffdf80');gold.addColorStop(.7,'#f59e37');gold.addColorStop(1,'#ad4c23');
    ctx.save();
    ctx.translate(offset*.62,0);
    // Layered foothills behind the towers of Victoria Harbour.
    if(city==='HKG') {
      landmark(ctx,w*.53,1,()=>{
        ctx.scale(w/230,1);
        shape(ctx,'M-118 0V-19L-93 -24L-76 -23L-54 -34L-40 -32L-15 -44L-3 -43L9 -51L22 -48L41 -35L54 -36L76 -23L116 -17V0Z','#719d94');
        shape(ctx,'M-90 0L-35 -28L-20 -26L9 -47L1 -31L28 -22L73 0Z','#54877f');
        shape(ctx,'M9 -51V-58M12 -50V-55',null,dark,.65);
      });
    }
    ctx.restore();
    ctx.save();
    blocks(ctx,w,offset,city);
    ctx.translate(offset,0);
    if(city==='HKG') {
      // Bank of China Tower with its stepped prism and diagonal bracing.
      landmark(ctx,left,size,()=>{
        shape(ctx,'M-12 0V-37L-6 -32V-51L5 -41V-29L11 -23V0Z',dark);
        shape(ctx,'M-6 -51L5 -41L-6 -30ZM-12 -36L5 -20L-12 -4ZM5 -41V-20L-6 -30Z',glass);
        shape(ctx,'M-6 -51V-60M-3 -48V-58',null,dark,.8);
        shape(ctx,'M-12 -36L5 -20L-12 -4M-6 -51L5 -41L-6 -30L11 -14L-3 0M-6 -51V-30M5 -41V0M-12 -20L5 -4',null,lit,1);
      });
      // Two IFC, with a ribbed facade and scalloped crown.
      landmark(ctx,right,size,()=>{
        shape(ctx,'M-11 0L-9 -49L-6 -56V-59H-3V-56H3V-59H6V-56L9 -49L11 0Z',glass);
        shape(ctx,'M2 -56H6L9 -49L11 0H2Z',dark);
        for(let i=-6;i<=6;i+=3) {
          ctx.fillStyle=lit;ctx.fillRect(i,-54,.75,54);
        }
        shape(ctx,'M-10 -37H10M-10 -17H10',null,lit,1);
      });
      landmark(ctx,w*.35,size,()=>{
        shape(ctx,'M-23 -5Q-14 -19 -4 -18Q8 -14 21 -18L13 -5Z','#d8e7db',glass,.8);
        shape(ctx,'M-20 -6L-3 -16L15 -8H-4Z','#83aab4');
      });
    } else if(city==='SZX') {
      // Ping An Finance Centre and the tapered China Resources "Bamboo Shoot".
      landmark(ctx,right,size,()=>{
        shape(ctx,'M-13 0L-8 -50L0 -69L8 -50L13 0Z',dark);
        shape(ctx,'M-12 0L-8 -50L0 -69V0Z','#6596ad');
        shape(ctx,'M-10 0L-6 -49L0 -69L6 -49L10 0M-4 0L-2 -49L0 -69L2 -49L4 0',null,lit,1);
        for(let y=-45;y<0;y+=6){ctx.fillStyle='#a9c8c8';ctx.fillRect(-7,y,14,.5);}
      });
      landmark(ctx,left,size,()=>{
        shape(ctx,'M-10 0Q-17 -35 0 -55Q17 -35 10 0Z',glass);
        shape(ctx,'M0 -55Q17 -35 10 0H4Q11 -35 0 -55',dark);
        shape(ctx,'M-9 0Q-10 -38 0 -55Q10 -38 9 0M-3 0Q-7 -30 0 -55Q7 -30 3 0',null,lit,.85);
      });
      landmark(ctx,w*.5,size,()=>{
        shape(ctx,'M-30 0V-25H-17V0Z','#c46545');
        shape(ctx,'M17 0V-26H30V0Z',gold);
        shape(ctx,'M-48 -35Q-16 -26 0 -30T48 -35L38 -28Q0 -22 -38 -28Z','#356387',lit,.8);
      });
    } else if(city==='MFM') {
      // Macau Tower and the golden lotus silhouette of Grand Lisboa.
      landmark(ctx,right,size,()=>{
        shape(ctx,'M-5 0L-1 -52H1L5 0Z','#ece6d4','#556e78',.8);
        shape(ctx,'M0 -46V-69',null,dark,1.6);
        shape(ctx,'M0 -62V-66M0 -53V-57',null,'#ea8153',1.8);
        shape(ctx,'M-9 -48H9L6 -41L2 -38H-2L-6 -41Z',dark);
        oval(ctx,0,-48,9.5,2,'#f2ecdc');
        shape(ctx,'M-8 -44H8M-4 -40H4',null,gold,1.2);
      });
      landmark(ctx,left,size,()=>{
        shape(ctx,'M-6 -9Q-20 -30 -14 -48L-8 -39L-6 -55L0 -43L6 -55L8 -39L14 -48Q20 -30 6 -9Z','#bc753b');
        shape(ctx,'M0 -9L-13 -46L-4 -33L0 -51L4 -33L13 -46L6 -16Z',gold);
        shape(ctx,'M-5 -10L-14 -46M0 -10L-6 -53M0 -10L6 -53M5 -10L14 -46',null,'#fff2ae',1.1);
        oval(ctx,0,-6,16,10,'#d49043');
        oval(ctx,-3,-9,10,5,'#ffe39a');
      });
      landmark(ctx,w*.52,size,()=>{
        shape(ctx,'M-65 -5Q-30 -6 -18 -17Q0 -25 18 -17Q30 -6 65 -5',null,'#f8edd1',3);
        shape(ctx,'M-20 0V-16M20 0V-16M-38 0V-9M38 0V-9',null,dark,2);
      });
    }
    ctx.fillStyle='#446f78';ctx.fillRect(0,92,w,3);
    ctx.restore();
  }
  function harbourBoat(ctx,x,city,size) {
    ctx.save();ctx.translate(x,101);ctx.scale(size,size);
    shape(ctx,'M-21 1H15M-13 3H9',null,'#f3f1d9',.8);
    if(city==='HKG'){
      shape(ctx,'M-12 -4L12 -5L8 0H-8Z','#543e36');
      shape(ctx,'M-1 -4V-25M6 -5V-20',null,'#573f35',1);
      shape(ctx,'M-2 -24Q-11 -21 -11 -7L-2 -6ZM6 -19Q0 -17 0 -7H6Z','#c74931');
      shape(ctx,'M-7 -19L-2 -18M-10 -14L-2 -13M-11 -10L-2 -9M2 -14L6 -13',null,'#f79860',.8);
    } else {
      shape(ctx,'M-13 -4H15L9 0H-10Z',city==='MFM'?'#bc5138':'#235572');
      shape(ctx,'M-9 -4V-9H5L11 -4Z','#f6f3db');
      shape(ctx,'M-7 -7H5',null,'#386576',1.6);
    }
    ctx.restore();
  }
  function background(ctx,w,position,scaleCraft,destination,label,mirror) {
    const scroll=position*820;
    const sky=ctx.createLinearGradient(0,0,0,111);
    sky.addColorStop(0,'#5c9bc1');sky.addColorStop(.55,'#c3deda');sky.addColorStop(.85,'#ffe0b0');sky.addColorStop(1,'#f7c693');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,146);
    const sun=w*.64-scroll*.014;
    const glow=ctx.createRadialGradient(sun,40,10,sun,40,63);
    glow.addColorStop(0,'#ffe4b1e6');glow.addColorStop(1,'#ffdfaa00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,95);
    oval(ctx,w*.64-scroll*.014,40,13,13,'#ffefd0');
    for (let layer=0;layer<2;layer++) {
      const base=layer?87:75;
      ctx.beginPath();ctx.moveTo(0,112);
      for (let x=0;x<=w+4;x+=4) {
        const s=x+scroll*(layer?.13:.065)+layer*120;
        ctx.lineTo(x,base+6*Math.sin(s*.023)+3*Math.sin(s*.055)+2*Math.cos(s*.086));
      }
      ctx.lineTo(w,112);ctx.closePath();ctx.fillStyle=layer?'#527e82':'#93afb2';ctx.fill();
    }
    const city = position < .5 ? 'HKG' : destination;
    const offset = (position < .5 ? -position : 1-position)*w*1.85;
    const strength = 1-smooth((Math.abs(offset)/w-.19)/.56);
    if (strength>0) {
      ctx.save();ctx.globalAlpha=strength;
      waterfront(ctx,w,city,offset);
      ctx.restore();
    }
    bay(ctx,w,scroll,mirror);
    if (strength>0) {
      ctx.save();ctx.globalAlpha=strength;
      harbourBoat(ctx,w*.935+offset*1.32,city,Math.min(1,w/240));
      ctx.restore();
    }
    const distance = 4*(w+180);
    for (const end of [0,1]) {
      const x = w*.51+(end-position)*distance;
      if (x+95*scaleCraft>=0 && x-123*scaleCraft<=w) vertiport(ctx,x,scaleCraft,label);
    }
  }
  // The aerial camera translates without rolling. Keep the sea, docks and
  // vessels anchored in chart coordinates, even during the return pivot.
  function aerial(ctx,w,frame,minute,pose) {
    const {x,y,dx,dy,bearing}=pose;
    const span=Math.max(w*1.65,640), cx=w*.5, cy=83;
    const water=ctx.createLinearGradient(0,0,w,146);
    water.addColorStop(0,'#16627a');water.addColorStop(.62,'#38919a');water.addColorStop(1,'#86bfb2');
    ctx.fillStyle=water;ctx.fillRect(0,0,w,146);
    ctx.save();
    ctx.translate(cx-x*span,cy-y*span);
    const start=Math.floor((x*span-cx)/36), top=Math.floor((y*span-cy)/13);
    for(let i=start-1;i<=start+w/36+1;i++) for(let j=top-1;j<top+13;j++) {
      const u=36*i+13*Math.sin(i*6.72+j*5.3),v=13*j+5*Math.cos(i*2+j*1.3);
      ctx.fillStyle=(i+j)%3?'#c9f6e939':'#0f4b6433';
      ctx.fillRect(u,v,5+4*Math.sin(i+j*8),.7);
      ctx.fillRect(u+3,v+2,3,.5);
    }
    const course=Math.atan2(dy,dx);
    for(const end of [0,1]) {
      ctx.save();
      ctx.translate(dx*span*end,dy*span*end);
      ctx.rotate(course+Math.PI*end);
      const s=1-.42*frame.lift;
      ctx.scale(s,s);
      ctx.fillStyle='#355866';ctx.fillRect(-420,-23,420,46);
      ctx.fillStyle='#b0c1b9';ctx.fillRect(-420,-20,420,40);
      ctx.fillStyle='#627d7c';ctx.fillRect(-420,-15,420,30);
      for(let i=-400;i<-62;i+=18) {
        ctx.fillStyle='#f8dfa2';ctx.fillRect(i,-1,10,2);
      }
      shape(ctx,'M-67 -29L-29 -67H29L67 -29V29L29 67H-29L-67 29Z','#42616a','#b2d1c5',3);
      oval(ctx,0,0,56,56,'#789392');
      ctx.beginPath();ctx.arc(0,0,50,0,Math.PI*2);ctx.strokeStyle='#ffe7a5';ctx.lineWidth=2;ctx.stroke();
      shape(ctx,'M-16 -14H-8L0 5L8 -14H16L4 15H-4Z','#fff2bf');
      for(let i=0;i<8;i++) oval(ctx,60*Math.cos(i*Math.PI/4),60*Math.sin(i*Math.PI/4),1.6,1.6,'#edffcc');
      ctx.restore();
    }
    // Passing ferries and their wakes give a visible reference for speed.
    for(const [part,side] of [[.23,-60],[.46,68],[.69,-76],[.82,54]]) {
      ctx.save();
      ctx.translate(dx*span*part-dy*side,dy*span*part+dx*side);
      ctx.rotate(course+(side>0?2.8:-.4));
      shape(ctx,'M-12 -5L-68 -16L-27 -4L-62 0L-27 4L-68 16L-12 5Z','#effffb59');
      shape(ctx,'M-15 -5H8L17 0L8 5H-15Z','#fcf6df','#25586b',1);
      ctx.fillStyle=side>0?'#e97541':'#376785';ctx.fillRect(-10,-3,16,6);
      ctx.fillStyle='#214456';ctx.fillRect(7,-3,2,6);
      ctx.restore();
    }
    ctx.restore();
    const size=Math.min(.68,w/212);
    // Rotate the entire model about its vertical axis, never its individual parts.
    ctx.save();
    ctx.translate(cx+9*frame.lift,cy+11*frame.lift);
    ctx.rotate(bearing);
    oval(ctx,-3,0,32,11,'#1039514d');
    ctx.restore();
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(bearing);
    drawTaxi(ctx,frame,minute,size,true);
    ctx.restore();
  }
  function mount(canvas) {
    const cinema=window.TaxiCinema?.(canvas);
    const ctx=canvas.getContext('2d');
    const mirror=canvas.ownerDocument.createElement('canvas');
    let scenery=canvas.ownerDocument.createElement('canvas');
    let scene=scenery.getContext('2d'),prepared,queued='';
    let previous='';
    return (frame,minute,destination,label,pose) => {
      if(cinema?.(frame,minute,destination,label,pose))return;
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if (!ctx||!width||!height) return;
      const ratio=Math.min(window.devicePixelRatio||1,FlightQuality.ratio);
      const pw=Math.round(width*ratio),ph=Math.round(height*ratio);
      if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      const scale=ph/146,w=pw/scale;
      ctx.setTransform(scale,0,0,scale,0,0);
      // Cut to a chart-aligned view before yaw starts, and back at touchdown.
      if (pose && frame.lift>(frame.at===destination && frame.phase==='liftOff' ? .06 : .5)) {
        const end=frame.position>.5?1:0;
        const next=[pw,ph,end,destination,label].join('/');
        if(next!==previous&&next!==queued&&next!==prepared?.key){
          queued=next;
          const prepare=()=>{
            if(queued!==next||previous===next)return;
            const bg=canvas.ownerDocument.createElement('canvas');bg.width=pw;bg.height=ph;
            const c=bg.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
            background(c,w,end,Math.min(1.16,w/203),destination,label,mirror);
            prepared={key:next,bg};queued='';
          };
          if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:400});else setTimeout(prepare,20)
        }
        aerial(ctx,w,frame,minute,pose);
        return;
      }
      const scaleCraft=Math.min(1.16,w/203);
      // Reuse the waterfront during boarding, vertical movement and yaw.
      const key=[pw,ph,frame.position,destination,label].join('/');
      queued='';
      if(prepared?.key===key){scenery=prepared.bg;scene=scenery.getContext('2d');prepared=null;previous=key}
      if(key!==previous) {
        if(scenery.width!==pw||scenery.height!==ph){scenery.width=pw;scenery.height=ph;}
        scene.setTransform(scale,0,0,scale,0,0);
        background(scene,w,frame.position,scaleCraft,destination,label,mirror);
        previous=key;
      }
      ctx.drawImage(scenery,0,0,w,146);
      const x=w*.51, ground=121;
      const y=ground-16*scaleCraft-frame.lift*30;
      oval(ctx,x+5+frame.lift*10,ground+1,Math.max(9,45-23*frame.lift),2.8,'rgba(34,60,63,'+(.28*(1-frame.lift))+')');
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(-1,1);
      drawTaxi(ctx,frame,minute,scaleCraft);
      ctx.restore();
      frame.walkers.forEach((p,i)=>{
        const approach=frame.boarding?p:1-p;
        if (approach>=1 || (!frame.boarding&&p>=1)) return;
        ctx.save();ctx.translate(x,ground);ctx.scale(-scaleCraft,scaleCraft);
        walker(ctx,-62+(58*approach)-i*9*(1-approach),-8*smooth((approach-.85)/.15),i,p);
        ctx.restore();
      });
    };
  }
  const api={boardingMinutes,sceneAt,mount};
  if (typeof window!=='undefined') window.AirportFlightWindow=api;
  if (typeof module!=='undefined'&&module.exports) module.exports=api;
})();
