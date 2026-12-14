/* A side view of the same illustrative flight shown on the regional chart.
   The timetable is the only clock, including when the player pauses or replays. */
(() => {
  'use strict';
  const boardingMinutes = 8;
  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = v => { const x = clamp(v); return x*x*(3-2*x); };
  function sceneAt(minute, legs, profile) {
    const [out, back] = legs;
    if (minute < out.departure || (minute >= out.arrival && minute < back.departure)) {
      const boarding = minute < out.departure;
      const t = boarding ? 1-(out.departure-minute)/boardingMinutes : (minute-out.arrival)/(back.departure-out.arrival);
      const walkers = Array.from({length:out.load}, (_,i) => clamp((t-.04-i*.27)/.50));
      const onboard = walkers.filter(p => boarding ? p >= 1 : p <= 0).length;
      return {phase:boarding?'boardingNow':'disembarking', at:boarding?out.from:out.to,
        lift:0, position:boarding?0:1, heading:0, onboard, walkers, boarding, door:smooth(t/.11)*smooth((1-t)/.14),
        power:boarding?smooth((t-.76)/.24):1-smooth(t/.18)+smooth((t-.84)/.16)};
    }
    if (minute >= back.arrival) return {phase:'parked',at:back.to,lift:0,position:0,heading:Math.PI,onboard:0,walkers:[],door:0,power:0};
    const leg = minute < out.arrival ? out : back;
    const t = clamp((minute-leg.departure)/(leg.arrival-leg.departure));
    const {phase, lift, along, turn} = profile(t);
    return {phase, at:phase==='liftOff'?leg.from:leg.to, lift,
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
  function nacelle(ctx,x,y,power,turn) {
    ctx.save();ctx.translate(x,y);
    const blur = power*.28;
    oval(ctx,0,-3,23,2.4,'rgba(215,242,232,'+blur+')');
    const length = 21-power*16*(1-Math.abs(Math.cos(turn)));
    oval(ctx,0,-3,length,1.1,'#33525a');
    shape(ctx,'M-4 2L-3 -1Q0 -4 3 -1L4 2Z','#d9e7df','#304c51');
    ctx.restore();
  }
  function aircraft(ctx,frame,time) {
    const {lift,onboard,door,power} = frame;
    ctx.rotate(-.026*lift);
    ctx.lineJoin='round';ctx.lineCap='round';
    // Far boom, skids and twin lift beams behind a two-window passenger cabin.
    shape(ctx,'M-46 -24H37L34 -21H-46Z M-26 -21H-20L-9 -12H-16Z','#88a49e','#31565e',1.4);
    nacelle(ctx,-47,-24,power,time+.9);nacelle(ctx,36,-24,power,time+1.7);
    shape(ctx,'M-19 7L-24 17 M19 7L15 17 M-34 17H23Q28 17 30 14',null,'#263f46',2.6);
    shape(ctx,'M-33 -5L-62 -9L-73 -26L-69 -27L-52 -14L-27 -11Z','#e7efe7','#2a4b4e',1.5);
    // A rear propeller supplies forward thrust in cruise.
    shape(ctx,'M-40 -6L-50 -5V-2L-38 -1Z','#517377','#2a4b4e',1);
    oval(ctx,-51,-4,1.5,5+6*Math.abs(Math.cos(time))*lift,'#415d61');
    shape(ctx,'M-40 -7Q-34 -18 -18 -19L9 -19Q21 -17 33 -9L47 -3Q52 1 45 5Q32 11 5 12H-20Q-35 11 -40 3Z','#f6f6df','#26464c',1.7);
    shape(ctx,'M-38 3Q-9 8 47 0L46 5Q28 12 -15 12Q-32 11 -38 6Z','#da8943');
    shape(ctx,'M-31 -11Q-29 -15 -24 -16H-17L-18 -4H-32Z M-14 -16H-2L-3 -4H-15Z M2 -16L12 -15Q24 -11 31 -6L1 -4Z','#265364');
    shape(ctx,'M5 -15L10 -15L3 -5H1Z M17 -12L19 -11L14 -5H11Z','#699598');
    for (let i=0;i<2;i++) {
      const inSeat = frame.walkers.length
        ? frame.boarding ? frame.walkers[i]===1 : frame.walkers[i]===0
        : i<onboard;
      if (!inSeat) continue;
      const x = -25+i*15;
      oval(ctx,x,-10,2.4,2.4,'#eac09a');
      oval(ctx,x,-6.4,3.4,1.9,paint[i]);
    }
    // The door slides alongside the fuselage while passengers cross the apron.
    if (door>.01) {
      ctx.fillStyle='#23444a';ctx.fillRect(-7,-14,8*door,21);
      ctx.fillStyle='#dce6d8';ctx.fillRect(-7+8*door,-14,1.3,21);
    }
    shape(ctx,'M-16 -14L-26 -27L-22 -28L-6 -16Z','#b9cec8','#34535b',1.3);
    shape(ctx,'M-54 -28H39L41 -25H-55Z','#e9eddb','#36575b',1.3);
    nacelle(ctx,-52,-30,power,time+1.1);nacelle(ctx,39,-30,power,time);
    oval(ctx,-17,4,1.7,1,'#fff7c1');
  }
  function frontProfile(ctx,power,time) {
    // Show the cabin and the rotor span as the side profile turns into view.
    shape(ctx,'M-29 -24H29L26 -20H-26Z M-24 -22L-8 -9H-4L-17 -22Z M24 -22L8 -9H4L17 -22Z','#97b0a5','#34535b',1.4);
    nacelle(ctx,-30,-25,power,time);nacelle(ctx,30,-25,power,time+1.7);
    shape(ctx,'M-9 7L-13 17H-17 M9 7L13 17H17',null,'#263f46',2.6);
    shape(ctx,'M-15 -6Q-14 -20 0 -20Q14 -20 15 -6L14 4Q12 12 0 12Q-12 12 -14 4Z','#f6f6df','#26464c',1.6);
    shape(ctx,'M-12 -7Q-11 -16 -2 -17V-6Z M2 -17Q11 -16 12 -7L2 -6Z','#265364');
    shape(ctx,'M-13 3Q0 7 13 3Q10 11 0 11Q-10 11 -13 3Z','#da8943');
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
      const scaleCraft=Math.min(1.28,w/230);
      background(ctx,w,frame.position,scaleCraft);
      const side=Math.cos(frame.heading),front=Math.sin(frame.heading);
      const x=w*.51, ground=121;
      const y=ground-17*scaleCraft-frame.lift*43;
      oval(ctx,x+5+frame.lift*10,ground+1,Math.max(9,45-23*frame.lift),2.8,'rgba(34,60,63,'+(.28*(1-frame.lift))+')');
      if (front>.001) {
        ctx.save();ctx.translate(x,y);ctx.scale(scaleCraft*front,scaleCraft);
        frontProfile(ctx,frame.power,minute*3.8);ctx.restore();
      }
      if (Math.abs(side)>.001) {
        ctx.save();ctx.translate(x,y);ctx.scale(scaleCraft*side,scaleCraft);
        aircraft(ctx,frame,minute*3.8);ctx.restore();
      }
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
