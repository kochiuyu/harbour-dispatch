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
      const walkers = Array.from({length:out.load}, (_,i) => clamp((t-(boarding?.065:.243)-i*(boarding?.235:.18))/(boarding?.39:.34)));
      const onboard = walkers.filter(p => boarding ? p >= 1 : p <= 0).length;
      const stop = back.departure-out.arrival;
      const rotorTime = boarding
        ? out.departure + boardingMinutes*.24*(spinUp((t-.76)/.24)-.5)
        : out.arrival + stop*(.18*(.5-spinUp(1-t/.18)) + .16*spinUp((t-.84)/.16));
      return {rotorTime,standTime:t,phase:boarding?'boardingNow':'disembarking', at:boarding?out.from:out.to,
        lift:0, position:boarding?0:1, heading:0, onboard, walkers, boarding, door:smooth((t-(boarding?0:.18))/.06)*smooth(((boarding?.752:.83)-t)/.06),
        power:boarding?smooth((t-.76)/.24):1-smooth(t/.18)+smooth((t-.84)/.16)};
    }
    // Keep the last touchdown visible while the empty aircraft powers down.
    const stop=back.departure-out.arrival;
    const spool=(back.arrival-back.departure)*.022;
    const coast=clamp(1-(back.arrival-minute)/spool);
    const endSpin=back.arrival-.83*stop-.5*spool;
    if (minute >= back.arrival) return {rotorTime:endSpin,phase:'parked',at:back.to,lift:0,position:0,heading:Math.PI,onboard:0,walkers:[],door:0,power:0};
    const leg = minute < out.arrival ? out : back;
    const t = clamp((minute-leg.departure)/(leg.arrival-leg.departure));
    const {phase, lift, along, turn} = profile(t);
    const rotorTime = leg===out ? minute : minute-.83*stop-spool*spinUp(coast);
    return {rotorTime,phase:coast>0?'parked':phase,legTime:t,returning:leg===back, at:phase==='liftOff'?leg.from:leg.to, lift:leg===back ? lift*smooth((.978-t)/.022) : lift,
      position:leg===out?along:1-along, heading:leg===out?0:Math.PI*turn,
      onboard:leg.load, walkers:[], door:0, power:1-smooth(coast)};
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
  // Project the two cabin profiles in the lightweight (including reduced
  // motion) view. Positive y is down here, and the camera can rise above
  // the rotors in the route map. The map transform owns the heading.
  const frames=new WeakMap();
  function hull(a){
    if(frames.has(a))return frames.get(a);
    const stations=a.sections;
    const ends=[-22.6,-11.2,-7.7,3.9,6.4,a.duct?30.7:41.5];
    const xs=[...new Set(stations.map(p=>p[0]).concat(ends))].sort((x,y)=>x-y);
    const rings=xs.map(x=>{
      const i=Math.max(1,stations.findIndex(p=>p[0]>=x));
      const p=stations[i-1],q=stations[i],k=(x-p[0])/(q[0]-p[0]);
      const [_,y,h,w]=p.map((n,j)=>n+(q[j]-n)*k);
      return Array.from({length:24},(_,j)=>{
        const t=j*Math.PI/12;
        return [x,-y-h*Math.cos(t),w*Math.sin(t)];
      });
    });
    const shade=a.duct?
      ['#fff7de','#fff4d0','#ffc341','#ff6533','#fc552a','#e9421d','#ec431e','#ffc058','#fff2c5','#bc3125','#95212a','#602134']:
      ['#a2f3ee','#1663dc','#104cae','#0a234c','#071933','#0b2c5a','#00d5c2','#124cca','#ace5eb','#104192','#082554','#061939'];
    const glass=['#447e9a','#67b9cc','#468ca9','#204664','#142d46','#0a2131'];
    const facets=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<24;j++){
      const k=(j+1)%24,b=j<12?j:23-j;
      const x=(xs[i]+xs[i+1])/2;
      const side=(x>ends[0]&&x<ends[1]||x>ends[2]&&x<ends[3]);
      const windowed=side&&b>=3&&b<=5||x>ends[4]&&x<ends[5]&&b<=5;
      let colour=windowed?glass[b]:shade[b];
      if(!windowed){
        if(!a.duct&&x<-24&&b>1&&b<6)colour=b===4?'#28dfcf':'#154ba4';
        if(a.duct&&x<-24&&b>=6&&b<9)colour=b===6?a.bright:a.paint;
      }
      facets.push({points:[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],colour});
    }
    const result={rings,facets,nose:xs.indexOf(ends[4])};
    frames.set(a,result);return result;
  }
  function drawTaxi(ctx,frame,minute,size,overhead,a) {
    const {power,door,heading}=frame;
    const west=a.duct,ink=west?'#481e2a':'#071f3a',silver=west?'#fff5d7':'#a8f7f2';
    const angle=(1-overhead)*(.34+heading*(1-.68/Math.PI));
    const elevation=.225+overhead*(Math.PI/2-.225);
    const c=Math.cos(angle),s=Math.sin(angle),near=c>=0?1:-1;
    const up=Math.sin(elevation),flat=Math.cos(elevation);
    const project=([x,y,z])=>{
      const depth=s*x+c*z;
      const zoom=420/(420-depth*flat+y*up);
      return [(c*x-s*z)*zoom,(y*flat+depth*up)*zoom];
    };
    function polygon(points,colour,edge,width=.36) {
      ctx.beginPath();for(const p of points)ctx.lineTo(...project(p));
      ctx.closePath();
      if(colour){ctx.fillStyle=colour;ctx.fill()}
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()}
    }
    function strut(a,b,width,colour,shine){
      const [x,y]=project(a),[u,v]=project(b);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
      if(shine){
        ctx.beginPath();ctx.moveTo(x,y-width*.25);ctx.lineTo(u,v-width*.25);
        ctx.strokeStyle=shine;ctx.lineWidth=width*.32;ctx.stroke();
      }
    }
    function dot(p,r,colour){const [x,y]=project(p);oval(ctx,x,y,r,r,colour)}
    ctx.save();ctx.scale(size,size);
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const side of [-near,near]){
      const z=side*12,d=a.gear;
      for(const x of [-19,18])strut([x*d,6,z*.59],[(x-4)*d,16,z],2,ink,'#aabcbc');
      strut([-29*d,16,z],[24*d,16,z],2.25,ink,'#7b9bac');
      strut([24*d,16,z],[30*d,13,z],2.1,ink,'#8eabad');
    }
    function fin(x,y,z){
      if(overhead>.66||Math.abs(c)<.31)return;
      const [u,v]=project([x,y,z]);
      ctx.save();ctx.translate(u,v);ctx.scale(c,flat);
      window.AirTaxiFleet.emblem(ctx,a,0,0,west?9.6:8.7,'#fff8da');
      ctx.restore();
    }
    if(west){
      strut([-23,-4,0],[-43,-6,0],8,a.paint,a.trim);
      polygon([[-31,-7,0],[-45,-8,-14],[-48,-8,-14],[-43,-8,0],[-48,-8,14],[-45,-8,14]],a.paint,ink);
      polygon([[-25,-5,0],[-31,-21,0],[-36,-26,0],[-46,-26,0],[-49,-23,0],[-48,-11,0],[-42,-6,0]],a.paint,ink);
      strut([-36,-26,0],[-46,-26,0],2.5,a.trim,silver);fin(-39,-17.5,0);
    }else{
      polygon([[-52,-9,0],[-64,-9,-20],[-71,-9,-20],[-67,-9,0],[-71,-9,20],[-64,-9,20]],a.trim,ink);
      for(const side of [-near,near]){
        const z=side*16;
        strut([-24,-2,side*4],[-65,-9,z],5.4,a.ink,a.paint);
        polygon([[-52,-9,z],[-67,-33,1.48*z],[-80,-33,1.48*z],[-72,-9,z]],a.paint,ink);
        polygon([[-67,-33,1.48*z],[-80,-33,1.48*z],[-79,-28,1.38*z],[-64,-28,1.38*z]],a.trim,ink);
        fin(-67,-20,1.2*z);dot([-80,-32,1.48*z],1,'#c7ffff');
      }
    }
    function wings(side) {
      const z=side*a.span;
      for(const x of [-18,17]){
        const tip=west?Math.sign(x)*28:x<0?-32:12;
        polygon([[x-6,-13,side*6],[x+7,-13,side*6],[tip+4,-20,z],[tip-4,-20,z]],west?a.bright:a.trim,ink,.8);
        strut([x-6,-13,side*6],[tip-4,-20,z],1.3,west?a.trim:a.paint);
      }
      if(!west)strut([-46,-20,z],[40,-20,z],4.3,a.ink,a.trim);
    }
    wings(-near);
    const {rings,nose,facets}=hull(a);
    for(const face of facets){
      const [p,q,r]=face.points;
      const [u,v]=project(p),[w,h]=project(q),[x,y]=project(r);
      if((w-u)*(y-v)<=(h-v)*(x-u))continue;
      polygon(face.points,face.colour,face.colour,.65);
    }
    if(overhead<.7&&Math.abs(c)>.24){
      ctx.save();ctx.globalAlpha=1-smooth((overhead-.2)/.5);
      const z=near*(west?15.4:14.3);
      // Window highlights, two seat positions and a flush sliding door.
      for(const x of [-17,-2]){
        strut([x-4,-9,z],[x+3.8,-10,z],.7,'#9ae4eb');
      }
      for(let i=0;i<2;i++){
        const seated=frame.walkers.length?(frame.boarding?frame.walkers[i]===1:frame.walkers[i]===0):i<frame.onboard;
        if(!seated)continue;
        const [x,y]=project([-16.8+14.8*i,-5.83,z]);
        oval(ctx,x,y+2.7,3.4*Math.abs(c),1.85,paint[i]);
        oval(ctx,x,y-1,2.25,2.5,i?'#d49063':'#f4bc87');
        oval(ctx,x-.2,y-2.5,2.25,1.35,'#312e35');
      }
      const x=west?18:23;
      const [u,v]=project([x,west?3.8:4.8,z*.89]);
      ctx.save();ctx.translate(u,v);ctx.rotate(Math.atan2(s*up*Math.sign(c),Math.abs(c)));
      ctx.scale(-Math.abs(c),flat);
      ctx.fillStyle=west?'#fff6d0':'#0c2e55';ctx.fillRect(-8.5,-3.4,17,6.8);
      ctx.fillStyle=west?'#8b211e':'#eaffff';ctx.font='900 6.1px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(a.code,0,.38,15.4);ctx.restore();
      if(near===1){
        const x=5-14*door;
        polygon([[-9,-11,z],[5,-11,z],[5,8,z],[-9,8,z]],null,ink,.66);
        if(door>.01){
          polygon([[x,-11,z],[5,-11,z],[5,8,z],[x,8,z]],'#0b2535',ink);
          strut([x,-11,z],[x,8,z],1.08,silver);
          strut([-9,9,z+5*door],[5,9,z+5*door],1.7,a.trim);
        }
        strut([x-3,.6,z],[x-1,.6,z],.86,ink);
      }
      ctx.restore();
    }
    if(s>.2||overhead>.6){
      for(let i=nose;i<rings.length-2;i++)strut(rings[i][0],rings[i+1][0],.96,silver);
      for(const j of [3,21])strut(rings[nose+1][j],rings[nose+2][j],.76,'#b3e9e9');
    }
    for(const side of [-1,1])dot([west?33.2:47.5,west?-1:2.6,side*4.5],1.34,'#fff9d4');
    if(overhead>.7){
      ctx.save();ctx.globalAlpha=smooth((overhead-.70)/.3);
      shape(ctx,'M-24 -6H3V6H-24Z','#295070',a.bright,1);
      for(let i=0;i<frame.onboard;i++)oval(ctx,-17+13*i,0,3,3,paint[i]);
      strut([-10,-21,-7],[-10,-21,7],1,silver);ctx.restore();
    }
    wings(near);
    // Keep crisp blades at the stand. Fade into a continuous disc as
    // power rises, using the same smooth transition as the 3D motors.
    const motors=a.motors.slice().sort(([x,z],[u,v])=>s*(x-u)+c*(z-v));
    const blur=smooth((power-.13)/.48);
    for(const motor of motors){
      const [x,z,dir]=motor;
      const lamp=z>0?'#4fffc3':'#ff5754',hub=-a.hub-(west?.95:0);
      strut([x,-20,z],[x,hub,z],2.7,ink,silver);
      const blade=(t,r,h=hub)=>[x+r*Math.cos(t),h,z+r*Math.sin(t)];
      const rim=(r,h)=>Array.from({length:32},(_,j)=>blade(j*Math.PI/16,r,h));
      if(west){
        polygon(rim(20,-22),a.ink,ink,.85);
        for(let j=0;j<3;j++)strut(blade(0,0),blade(j*2*Math.PI/3+.36,17,-22),1.5,'#173043');
        polygon(rim(18.5,-27.6),'#102536',a.trim,1.4);
      }else{
        strut([x-4,-21,z],[x+4,-21,z],6.9,a.paint,a.trim);
        dot([x,-21,z+4*Math.sign(z)],1.2,lamp);
      }
      if(blur>0){
        ctx.globalAlpha=blur;
        polygon(rim(a.radius,hub),'#8bc9d352',silver,.66);
        polygon(rim(a.radius-1,hub),null,a.trim,.56);
      }
      if(blur<1){
        const rotation=-(frame.rotorTime??minute)*(west?10.4:9.4)*dir-a.motors.indexOf(motor)*.72;
        ctx.globalAlpha=1-blur;
        for(let j=0;j<3;j++){
          const t=rotation+j*Math.PI*2/3;
          strut(blade(t,1),blade(t,a.radius),2.1,west?'#b6d3da':ink);
          strut(blade(t,a.radius*.85),blade(t,a.radius),2.1,a.trim);
        }
      }
      ctx.globalAlpha=1;
      dot([x,hub,z],2.6,silver);dot([x,hub-1,z],1.62,west?a.paint:a.trim);
      if(west){
        const ring=(h,rad)=>Array.from({length:17},(_,j)=>blade(Math.PI*j/16-angle,rad,h));
        // The shroud facing the viewer is in front of the blade tips.
        polygon([...ring(-27.7,20),...ring(-22.8,20).reverse()],a.paint,ink,.68);
        ctx.beginPath();
        for(const r of [20,16.5]){
          ctx.moveTo(...project(blade(0,r,-27.7)));
          for(const p of rim(r,-27.7))ctx.lineTo(...project(p));
          ctx.closePath();
        }
        ctx.fillStyle=a.trim;ctx.fill('evenodd');
        polygon(rim(19.4,-27.7),null,silver,.74);
        if(c*z>0)dot([x,-24.6,z+Math.sign(z)*20],1.6,lamp);
      }
    }
    ctx.restore();
  }
  // One pad changes perspective beneath the aircraft from the side view
  // through vertical ascent. It stays in map coordinates once airborne.
  function platform(ctx,w,frame,pose,tilt,size,label){
    const span=Math.max(w*1.65,640);
    const {x=0,y=0,dx=0,dy=0}=pose||{};
    const course=Math.atan2(dy,dx);
    const mapRadius=67*(1-.42*frame.lift);
    const r=95*size*(1-tilt)+mapRadius*tilt;
    const depth=8*(1-tilt),height=12*(1-tilt)+r*tilt;
    for(const end of [0,1]){
      if(tilt<1&&end!==Math.round(frame.position))continue;
      const cx=w*(.51-.01*tilt)+(dx*end-x)*span*tilt;
      const cy=121-38*tilt+(dy*end-y)*span*tilt;
      if(cx<-r-420||cx>w+r+420||cy<-r-420||cy>146+r+420)continue;
      ctx.save();ctx.translate(cx,cy);
      if(tilt>.38){
        ctx.save();ctx.globalAlpha=smooth((tilt-.38)/.62);
        ctx.scale(1,height/r);ctx.rotate(course+Math.PI*end);
        ctx.scale(r/67,r/67);
        ctx.fillStyle='#355866';ctx.fillRect(-420,-23,420,46);
        ctx.fillStyle='#b0c1b9';ctx.fillRect(-420,-20,420,40);
        ctx.fillStyle='#627d7c';ctx.fillRect(-420,-15,420,30);
        ctx.fillStyle='#f8dfa2';for(let i=-400;i<-62;i+=18)ctx.fillRect(i,-1,10,2);
        ctx.restore();
      }
      if(cx<-1.4*r||cx>w+r||cy<-r||cy>146+height){ctx.restore();continue}
      if(depth>.01){
        ctx.save();ctx.scale(r/95,1);ctx.globalAlpha=1-smooth(tilt*1.7);
        shape(ctx,'M-123 -3H-94V4H-123Z','#809895');
        shape(ctx,'M-120 -3V-19H-101V-3Z','#496d70');
        shape(ctx,'M-122 -19L-104 -23H-98V-19Z','#d6e3d8');
        shape(ctx,'M-118 -16H-105V-8H-118Z','#a9d3d2');
        shape(ctx,'M-77 16H-70V28H-77Z M70 16H77V28H70Z','#456869');
        ctx.restore();
      }
      const k=.74-.32*tilt;
      const pts=[[-1,-k*tilt],[-k,-1],[k,-1],[1,-k*tilt],[1,k*tilt],[k,1],[-k,1],[-1,k*tilt]].map(([a,b])=>[r*a,height*b]);
      if(depth>0){
        face(ctx,[...pts.slice(3),...pts.slice(3).reverse().map(([x,y])=>[x,y+depth])],'#3e626f');
        if(tilt<.41){
          ctx.save();ctx.globalAlpha=1-smooth(tilt/.41);
          ctx.translate(0,height);ctx.scale(r/95,depth/8);
          for(const x of [-67,-54,-41,41,54,67]){
            ctx.fillStyle='#193949';ctx.fillRect(x-4,1.7,8,3);
            ctx.fillStyle='#9ae5de';ctx.fillRect(x-3,2.1,6,.8);
          }
          ctx.textAlign='center';ctx.font='bold 6px system-ui,sans-serif';
          ctx.fillStyle='#fff6cf';ctx.fillText(label.toUpperCase(),0,6,70);
          ctx.restore();
        }
      }
      face(ctx,pts,'#66878b');ctx.strokeStyle='#c4d9cc';ctx.lineWidth=1.2;ctx.stroke();
      ctx.beginPath();ctx.ellipse(0,0,r*.74,height*.75,0,0,Math.PI*2);
      ctx.strokeStyle='#ffe8a9';ctx.lineWidth=1.8;ctx.stroke();
      ctx.save();ctx.scale(r/95,height/16);
      shape(ctx,'M-14 -6H-7L0 3L7 -6H14L3 7H-3Z','#fff4c7');
      ctx.restore();
      for(const [x,y] of [pts[1],pts[2],pts[5],pts[6]])oval(ctx,x,y,1.75,1.25,'#d8ffed');
      ctx.restore();
    }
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
  function background(ctx,w,position,destination,mirror) {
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
    // Fade the far edge of the water as the horizon lifts out of frame.
    const fade=ctx.createLinearGradient(0,114,0,146);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle=fade;
    ctx.fillRect(0,114,w,32);ctx.restore();
  }
  // The aerial camera translates without rolling. Keep the sea, docks and
  // vessels anchored in chart coordinates, even during the return pivot.
  function aerial(ctx,w,frame,minute,pose) {
    const {x,y,dx,dy}=pose;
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

    // Passing ferries and their wakes give a visible reference for speed.
    for(const [part,side] of [[.23,-60],[.46,68],[.69,-76],[.82,54]]) {
      ctx.save();
      ctx.translate(dx*span*part-dy*side,dy*span*part+dx*side);
      ctx.rotate(course+(side>0?2.8:-.4));
      ctx.translate((minute-36)*.76,1.7*Math.sin(minute*.62+part*9));
      shape(ctx,'M-12 -5L-68 -16L-27 -4L-62 0L-27 4L-68 16L-12 5Z','#effffb59');
      shape(ctx,'M-15 -5H8L17 0L8 5H-15Z','#fcf6df','#25586b',1);
      ctx.fillStyle=side>0?'#e97541':'#376785';ctx.fillRect(-10,-3,16,6);
      ctx.fillStyle='#214456';ctx.fillRect(7,-3,2,6);
      ctx.restore();
    }
    ctx.restore();
  }
  function mount(canvas) {
    const cinema=window.TaxiCinema?.(canvas);
    const ctx=canvas.getContext('2d');
    const mirror=canvas.ownerDocument.createElement('canvas');
    let scenery=canvas.ownerDocument.createElement('canvas');
    let scene=scenery.getContext('2d'),prepared,queued='';
    let previous='';
    const paintFrame = (frame,minute,destination,label,pose) => {
      const rendered=cinema?.(frame,minute,destination,label,pose);
      if(rendered)return;
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if (!ctx||!width||!height) return;
      const ratio=Math.min(window.devicePixelRatio||1,FlightQuality.ratio);
      const pw=Math.round(width*ratio),ph=Math.round(height*ratio);
      if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      const scale=ph/146,w=pw/scale;
      ctx.setTransform(scale,0,0,scale,0,0);
      // Tilt one aircraft continuously into the overhead chart. Only the
      // scenery blends, so a crossing never shows two copies of the taxi.
      const overhead=pose?smooth((frame.lift-.09)/.53):0;
      const end=frame.position>.5?1:0;
      const key=[pw,ph,end,destination,label].join('/');
      const a=window.AirTaxiFleet.model(frame.modelRoute||destination);
      if(canvas.dataset.aircraft!==a.code)canvas.dataset.aircraft=a.code;
      const scaleCraft=Math.min(1.16,w/203);
      if(overhead>0)aerial(ctx,w,frame,minute,pose);
      else{ctx.fillStyle='#86bfb2';ctx.fillRect(0,0,w,146)}
      if(overhead===1){
        if(key!==previous&&key!==queued&&key!==prepared?.key){
          queued=key;
          const prepare=()=>{
            if(queued!==key||previous===key)return;
            const bg=canvas.ownerDocument.createElement('canvas');bg.width=pw;bg.height=ph;
            const c=bg.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
            background(c,w,end,destination,mirror);
            prepared={key,bg};queued='';
          };
          if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:400});else setTimeout(prepare,20)
        }
      }else{
        queued='';
        if(prepared?.key===key){scenery=prepared.bg;scene=scenery.getContext('2d');prepared=null;previous=key}
        if(key!==previous){
          if(scenery.width!==pw||scenery.height!==ph){scenery.width=pw;scenery.height=ph;}
          scene.setTransform(scale,0,0,scale,0,0);
          background(scene,w,end,destination,mirror);
          previous=key;
        }
        ctx.globalAlpha=1-smooth((overhead-.21)/.59);
        ctx.drawImage(scenery,0,-138*overhead,w,146);
        ctx.globalAlpha=1;
      }
      const mix=(a,b)=>a+overhead*(b-a);
      const x=w*mix(.51,.5),ground=121;
      platform(ctx,w,frame,pose,overhead,scaleCraft,label);
      const y=mix(ground-16*scaleCraft-frame.lift*30,83)-10*Math.sin(Math.PI*overhead);
      const size=scaleCraft+(Math.min(.68,w/212)-scaleCraft)*smooth(overhead*1.45);
      const angle=.34+frame.heading*(1-.68/Math.PI);
      const delta=(pose?.bearing??0)-Math.PI+angle;
      // Use the same side of the 180° wrap throughout a tilt, also on a
      // rotated terrain map. Wrapping an angle after the blend causes a flip.
      const reference=Math.atan2(pose?.dy??0,pose?.dx??1)-Math.PI
        +(frame.returning&&frame.legTime>.5?-.34:.34);
      const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
      const turn=(wrap(reference)+wrap(delta-reference)-angle)*overhead;
      ctx.save();
      ctx.translate(x+mix(5+frame.lift*10,9*frame.lift),mix(ground+1,83+11*frame.lift));
      ctx.rotate(turn*overhead);
      oval(ctx,0,0,mix((a.duct?37:52)-22*frame.lift,a.duct?29:37)*Math.min(1,scaleCraft),mix(2.8,11),'#10395144');
      ctx.restore();
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(turn);ctx.scale(-1,1);
      drawTaxi(ctx,frame,minute,size,overhead,a);
      ctx.restore();
      frame.walkers.forEach((walk,i)=>{
        const progress=frame.boarding?walk:Math.max(0,(frame.standTime-.243-i*.18)/.34);
        const approach=frame.boarding?progress:1-progress;
        if(approach>=1||approach<-.69)return;
        ctx.save();ctx.translate(x,ground);ctx.scale(-scaleCraft,scaleCraft);
        if(approach<0)ctx.globalAlpha=smooth(1+approach/.69);
        walker(ctx,-62+(58*approach)-i*9*(1-approach),-8*smooth((approach-.85)/.15),i,progress);
        ctx.restore();
      });
    };
    if(cinema)cinema.refresh=paintFrame;
    return paintFrame;
  }
  // The animation can linger over each pad without changing scheduled times.
  // Cubic interpolation keeps the clock rate continuous through each cut point.
  function playback(legs) {
    const [out,back]=legs, start=out.departure-boardingMinutes;
    const minutes=[start,out.departure], seconds=[0,2.85];
    function leg(l,rise,cross,land) {
      const span=l.arrival-l.departure;
      minutes.push(l.departure+.19*span,l.arrival-.19*span,l.arrival);
      const s=seconds.at(-1);
      seconds.push(s+rise,s+rise+cross,s+rise+cross+land);
    }
    leg(out,2.55,5.6,2.75);
    minutes.push(back.departure);seconds.push(seconds.at(-1)+3.05);
    leg(back,3.9,5.5,2.75);
    minutes.splice(-1,0,back.arrival-.022*(back.arrival-back.departure));
    seconds.splice(-1,0,seconds.at(-1)-.25);
    seconds[seconds.length-1]+=1.05;
    const rates=seconds.slice(1).map((v,i)=>(minutes[i+1]-minutes[i])/(v-seconds[i]));
    const slope=seconds.map((_,i)=>i===0?rates[0]:i===rates.length?rates.at(-1):
      2*rates[i]*rates[i-1]/(rates[i]+rates[i-1]));
    const duration=+seconds.at(-1).toFixed(2);
    function timeAt(s) {
      if(s<=0)return start;
      if(s>=duration)return back.arrival;
      const i=seconds.findIndex(x=>x>s)-1, span=seconds[i+1]-seconds[i];
      const t=(s-seconds[i])/span, a=minutes[i], b=minutes[i+1];
      return a+(b-a)*t*t*(3-2*t)+span*t*(1-t)*((1-t)*slope[i]-t*slope[i+1]);
    }
    function offsetAt(m) {
      if(m<=start)return 0;
      if(m>=back.arrival)return duration;
      let a=0,b=duration;
      for(let i=0;i<40;i++){
        const mid=(a+b)*.5;
        if(timeAt(mid)<m)a=mid;else b=mid;
      }
      return b;
    }
    return {timeAt,offsetAt,duration,touchdown:minutes.at(-2)};
  }
  const api={boardingMinutes,sceneAt,mount,playback};
  if (typeof window!=='undefined') window.AirportFlightWindow=api;
  if (typeof module!=='undefined'&&module.exports) module.exports=api;
})();
