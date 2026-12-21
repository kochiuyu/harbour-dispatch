// Peak Tram · alignments and stops © OpenStreetMap contributors (ODbL).
// Local metres from bake_outdoors.metres. Ways 265943512/3 are the two
// separate paths between the May Road and Barker Road switches.
const ExplorerPeak=(()=>{
  'use strict';
  if(new URLSearchParams(location.search).get('classic')==='1')return;
  const lower=[[-4730,17500],[-4751,17525],[-4755,17531],[-4759,17537],[-4765,17545],
    [-4781,17569],[-4789,17581],[-4799,17597],[-4843,17663],[-4880,17721],[-4910,17764],
    [-4954,17828],[-5008,17921],[-5029,17955]];
  const branches=[
    [[-5036,17962],[-5044,17970],[-5050,17976],[-5102,18056],[-5165,18152],[-5178,18172],
     [-5183,18180],[-5191,18187],[-5198,18193],[-5206,18198],[-5214,18203],[-5222,18206],
     [-5231,18208],[-5241,18210],[-5250,18211],[-5257,18210]],
    [[-5081,18033],[-5086,18039],[-5095,18048],[-5115,18079],[-5144,18124],[-5176,18173],
     [-5186,18187],[-5192,18194],[-5205,18202],[-5229,18211],[-5243,18213],[-5259,18213],
     [-5276,18210],[-5318,18205],[-5347,18201]]
  ];
  const upper=[[-5367,18196],[-5434,18188],[-5454,18185],[-5465,18184],[-5583,18171],[-5600,18169],[-5615,18168]];
  const stops=[
    ['garden','Garden Road','花園道',lower[0]],['kennedy','Kennedy Road','堅尼地道',lower[5]],
    ['macdonnell','MacDonnell Road','麥當勞道',lower[9]],['may','May Road','梅道',lower[12]],
    ['barker','Barker Road','白加道',upper[1]],['peak','The Peak','山頂',upper[5]]
  ];
  function path(points){
    const lengths=[0];
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i];
      lengths.push(lengths[i-1]+Math.hypot(u-x,v-z));
    }
    const length=lengths.at(-1);
    function at(d,offset=0){
      let i=1;
      while(i<points.length-1&&d>lengths[i])i++;
      const [x,z]=points[i-1],[u,v]=points[i],span=lengths[i]-lengths[i-1];
      const c=(u-x)/span,s=(v-z)/span;
      return [x+c*(d-lengths[i-1])-s*offset,z+s*(d-lengths[i-1])+c*offset];
    }
    return {points,length,at,distance:p=>lengths[points.indexOf(p)]};
  }
  const tracks=branches.map(branch=>path([...lower,...branch,...upper]));
  // Continue the rails beneath the downhill half of the car at Garden Road.
  const sections=[[tracks[0].at(-16),...lower],...branches.map(b=>[lower.at(-1),...b,upper[0]]),upper].map(path);
  const ends=tracks.map(t=>t.distance(upper[5]));
  // A single cable drives both cars. Pause both whenever either reaches a
  // platform. The demonstration is accelerated and repeats in reverse.
  const events=[0,1];
  for(const [,,,p] of stops.slice(1,-1)){
    events.push(tracks[0].distance(p)/ends[0],1-tracks[1].distance(p)/ends[1]);
  }
  events.sort((a,b)=>a-b);
  const legs=[];
  let duration=0;
  for(let i=1;i<events.length;i++){
    const start=events[i-1],end=events[i],travel=1+(end-start)*(start<.5&&end>.5?170:54);
    duration+=i===1?2:1.6;
    legs.push({start,end,travel,depart:duration});
    duration+=travel;
  }
  duration+=2; // Half of each terminal dwell falls on the return trip.
  function progress(seconds){
    const phase=seconds%(2*duration),t=phase<=duration?phase:2*duration-phase;
    for(const {start,end,depart,travel} of legs){
      if(t<depart)return start;
      if(t<=depart+travel){
        const u=(t-depart)/travel;
        const ramp=Math.min(u,1-u)*5;
        const eased=.25*ramp**3*(1-ramp/2);
        const f=u<.2?eased:u>.8?1-eased:(u-.1)/.8;
        return start+f*(end-start);
      }
    }
    return 1;
  }
  const crossing=legs.find(l=>l.start<=.5&&l.end>=.5);
  const offset=crossing.depart+crossing.travel*(.1+.8*(.5-crossing.start)/(crossing.end-crossing.start))-5;
  function cars(seconds){
    const f=progress(seconds+offset);
    return [f*ends[0],(1-f)*ends[1]];
  }
  const key='peak-tram',loop=tracks[0].at(ends[0]/2);
  function place(id,name,[x,z],zoom,detailZoom,bearing,tilt){
    HarbourOutdoors.places[id]={name,x:50+x/87,y:50+z/58,zoom,detailZoom,bearing,tilt,
      photoHeight:5,detail:'Peak Tram · 山頂纜車 · Accelerated simulation · © OpenStreetMap contributors'};
  }
  place(key,'Peak Tram · 山頂纜車',[-5160,17875],5,4.2,0,22);
  place(key+'-loop','Peak Tram · Passing loop · 會車處',loop,40,70,112,49);
  for(const [id,en,zh,p] of stops)place(key+'-'+id,'Peak Tram · '+en+' · '+zh,p,36,65,20,40);
  // Station labels are screen-sized in both cameras. On the overview the
  // thin route trace keeps the line legible behind trees and buildings.
  let epoch=0,guide;
  // Passenger playback uses the same cable positions as the overview, but
  // assigns each leg a duration based on its length and a 6 m/s cruise.
  // Integrating smoothstep gives continuous acceleration into and out of stops.
  let ride=null,invalidate;
  const runs=[];
  let journey=0,last=0;
  for(const leg of legs){
    const dwell=(leg.depart-last)*2;
    const cruise=(leg.end-leg.start)*Math.max(...ends)/6;
    const travel=cruise/.8;
    runs.push({...leg,from:last,begin:journey,dwell,travelTime:travel});
    last=leg.depart+leg.travel;
    journey+=dwell+travel;
  }
  journey+=(duration-last)*2;
  function scheduleTime(elapsed){
    for(const leg of runs){
      const d=elapsed-leg.begin;
      if(d<leg.dwell)return leg.from+(leg.depart-leg.from)*d/leg.dwell;
      if(d<leg.dwell+leg.travelTime)return leg.depart+leg.travel*(d-leg.dwell)/leg.travelTime;
    }
    return Math.min(duration,last+(elapsed-journey+2*(duration-last))/2);
  }
  // Integrate each speed transition analytically. The clock freezes on
  // pause, and neither a slow frame nor a second input can cause a jump.
  function playback(seconds,rate){
    let anchor=seconds,elapsed=0,from=rate,to=rate;
    const ramp=.85;
    function sample(now){
      const dt=Math.max(0,now-anchor),u=Math.min(1,dt/ramp);
      return {rate:from+(to-from)*u*u*(3-2*u),
        elapsed:elapsed+from*dt+(to-from)*(ramp*u**3*(1-u/2)+Math.max(0,dt-ramp))};
    }
    return {sample,change(now,value){
      const current=sample(now);
      elapsed=current.elapsed;from=current.rate;anchor=now;to=value;
    }};
  }
  function rideTime(seconds){
    return scheduleTime(ride.playback.sample(seconds).elapsed);
  }
  // Project the interior separately so the terrain depth buffer cannot clip
  // nearby fittings. The transparent panes expose the live orbit renderer.
  function interior(canvas){
    const ctx=canvas.getContext('2d');
    let previous;
    return (yaw,pitch,w,h,station)=>{
      const width=Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio));
      const height=Math.round(canvas.clientHeight*Math.min(2,devicePixelRatio));
      const key=[width,height,station,yaw.toFixed(4),pitch.toFixed(4)].join();
      if(!width||!height||previous===key)return;
      previous=key;
      canvas.width=width;canvas.height=height;
      const f=Math.max(w*.67,h*.49)*height/h;
      const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const wood='#94532b',trim='#643719',ink='#302b29',cream='#eee8da',steel='#a19d95';
      const X=Math.min(1.13,.64*width/f),Z=1.7,Y=Math.min(1.08,.62*height/f);
      function panel(points,colour){
        const v=points.map(([x,y,z])=>{
          const d=x*s+z*c;
          return [x*c-z*s,y*cp+d*sp,d*cp-y*sp];
        });
        const near=.04;
        if(v.every(p=>p[2]<=near))return;
        ctx.beginPath();
        const vertex=([x,y,d])=>ctx.lineTo(width*.5+x*f/d,height*.48-y*f/d);
        let a=v.at(-1);
        for(const b of v){
          if((a[2]>near)!==(b[2]>near)){
            const t=(near-a[2])/(b[2]-a[2]);
            vertex([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near]);
          }
          if(b[2]>near)vertex(b);
          a=b;
        }
        ctx.closePath();ctx.fillStyle=colour;ctx.fill();
      }
      function horizontal(y,x,r,a,b,col){
        panel([[x,y,a],[r,y,a],[r,y,b],[x,y,b]],col);
      }
      function wall(P,l,r,front,Y){
        const rect=(a,b,y,t,col)=>panel([P(a,y),P(b,y),P(b,t),P(a,t)],col);
        rect(l,r,-1.65,-Y,'#b99771');
        for(let i=1;i<12;i++){
          const u=l+(r-l)*i/12;
          rect(u,u+.003,-1.65,-Y,'#75533838');
        }
        rect(l,r,Y,1.65,cream);
        rect(l,r,Y+.085,Y+.115,'#fffcec');
        rect(l,r,Y+.127,Y+.14,'#c7bdac');
        for(const y of [-Y,Y]){
          rect(l,r,y-.055,y+.055,trim);
          rect(l,r,y-.025,y+.022,wood);
        }
        for(const x of [l,r]){
          rect(Math.max(l,x-.085),Math.min(r,x+.085),-Y-.05,Y+.05,ink);
          rect(Math.max(l,x-.069),Math.min(r,x+.069),-Y-.07,Y+.06,wood);
          rect(Math.max(l,x-.038),Math.min(r,x+.038),-Y-.09,Y+.08,cream);
        }
        // Glass highlights, sill and brushed handrail.
        for(const k of [.16,.26]){
          const x=l+(r-l)*k;
          panel([P(x,Y-.06),P(x+.052,Y-.06),P(x+.48,-Y+.06),P(x+.43,-Y+.06)],'#e4fff712');
        }
        rect(l,r,-Y-.11,-Y-.04,trim);
        rect(l,r,-Y-.08,-Y-.04,'#b97943');
        // Perforated speaker grilles above the glazing.
        for(const x of front?[l+.18,r-.18]:[(l+r)/2]){
          for(let j=-4;j<=4;j++){
            const d=.011*Math.sqrt(21-j*j);
            rect(x+j*.012,x+j*.012+.006,Y+.21-d,Y+.21+d,'#827e75');
          }
        }
      }
      horizontal(-1.65,-X,X,-7,Z,'#4b5054');
      horizontal(1.65,-X,X,-7,Z,'#a7c9c439');
      for(let j=0;j<7;j++){
        const z=Z-j*1.4;
        horizontal(1.64,-X,X,z-.09,z,steel);
        horizontal(1.63,-X,X,z-.06,z,cream);
      }
      // The central ventilation trunk divides two long roof lights.
      for(let j=-5;j<5;j++){
        const edge=i=>[i*.075*X,1.41+.007*i*i];
        const [l,y]=edge(j),[r,t]=edge(j+1);
        panel([[l,y,-7],[r,t,-7],[r,t,Z],[l,y,Z]],['#b9ae9c','#c6bcaa','#d2c9b9','#dbd3c5','#e3dccc'][j<0?j+5:4-j]);
      }
      for(let j=0;j<10;j++){
        const z=Z-j*.94;
        horizontal(1.405,-X*.17,X*.17,z-.025,z,'#80796e');
      }
      wall((x,y)=>[x,y,Z],-X,X,true,Y);
      wall((x,y)=>[x,y,-7],-X,X,true,Y);
      for(const side of [-1,1]){
        const x=side*X,sideY=Math.min(Y,.38*height*X/f);
        const pane=Math.min(Z,.435*width*X/f);
        for(const [a,b] of [[-7,-5],[-5,-3],[-3,-pane],[-pane,pane],[pane,Z]]){
          if(b<=a)continue;
          wall((z,y)=>[x,y,z],a,b,false,sideY);
        }
        horizontal(1.63,x,x*.84,-7,Z,cream);
        horizontal(1.62,x*.94,x*.89,-7,Z,'#fffbd9');
        horizontal(-sideY-.04,x,x*.88,-7,Z,'#be8350');
        // Horizontal timber slats on steel uprights, with a tubular grab rail.
        for(let j=5;j>=0;j--){
          const z=-.82-j*1.13;
          const seat=(a,b,y,t,col)=>panel([[x*a,y,z],[x*b,y,z],[x*b,t,z],[x*a,t,z]],col);
          for(let i=0;i<6;i++){
            const u=z+.088*i;
            horizontal(-.81,x*.98,x*.24,u,u+.083,i%2?wood:'#a76437');
          }
          for(const a of [.24,.89])seat(a,a+.055,-1.64,-.76,'#555355');
          for(let i=0;i<8;i++){
            const y=-.82+i*.084;
            seat(.23,.97,y,y+.078,i%2?'#995528':'#895032');
            seat(.23,.97,y+.067,y+.078,'#cb8a51');
            seat(.23,.97,y,y+.012,trim);
          }
          for(const a of [.23,.56,.92]){
            seat(a,a+.042,-.84,-.057,'#8b8881');
            seat(a,a+.009,-.84,-.057,'#ddd8c8');
            for(let i=0;i<4;i++)seat(a+.013,a+.028,-.76+i*.17,-.747+i*.17,'#504944');
          }
          seat(.22,.98,-.1,-.042,'#696662');
          seat(.22,.98,-.084,-.042,'#bbb8b0');
          seat(.22,.98,-.065,-.052,'#faf7e9');
        }
      }
      // Suspended passenger display. The diagram follows the next station.
      function screen(l,r,y,t,col){
        panel([[l*X,y,-2.9],[r*X,y,-2.9],[r*X,t,-2.9],[l*X,t,-2.9]],col);
      }
      screen(.46,.56,1.03,1.64,steel);
      screen(.08,.94,.66,1.17,cream);
      screen(.12,.90,.69,1.13,'#222827');
      screen(.16,.86,.74,1.08,'#183f4b');
      screen(.21,.81,.89,.91,'#e6c278');
      for(let i=0;i<6;i++){
        const x=.81-.12*i,r=i===station ? .055 : .027;
        screen(x-r,x+r,.9-r,.9+r,i===station?'#ffad54':'#fffdf2');
      }
      // Glass partition and four intermediate stop request buttons.
      const front=(l,r,y,t,col)=>panel([[l*X,y,Z],[r*X,y,Z],[r*X,t,Z],[l*X,t,Z]],col);
      const line=-Y*.69;
      for(const side of [-1,1]){
        const strip=(y,t,col)=>front(side*.46,side*.98,y,t,col);
        strip(-Y,line,'#9ed0d21f');
        strip(line-.055,line,'#716f69');
        strip(line-.041,line,'#c3c2b9');
        strip(line-.02,line-.009,'#fffdf0');
        front(side*.46,side*.49,-Y,line,steel);
      }
      const dx=.075,dy=Math.min(.086,Y*.145);
      front(.63-dx,.63+dx,line-dy*3.8,line+dy*.8,'#8c8880');
      front(.63-dx,.63+dx*.86,line-dy*3.8,line+dy*.8,'#c9c5ba');
      for(let i=0;i<4;i++){
        const y=line-dy*i;
        front(.585,.675,y+dy*.34,y+dy*.47,'#514b41');
        for(const [size,col] of [[.32,'#736d65'],[.23,'#faf6e8']]){
          panel(Array.from({length:12},(_,j)=>[.63*X+size*dy*Math.cos(j*Math.PI/6),y+size*dy*Math.sin(j*Math.PI/6),Z]),col);
        }
      }
    };
  }

  // The three banks of six 2.5-second slots follow station order.
  // The Cantonese call precedes English or Mandarin. At 4x, allow time
  // for one call in the selected language without speeding up the voice.
  function callSlots(station,lang,rate){
    const local=lang==='zh-CN'?2:lang==='zh-HK'?0:1;
    return (rate>2?[local]:[0,local===2?2:1]).map(bank=>(bank*6+station)*2.5);
  }
  function railAudio(withEffects=false){
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume();
    const master=ctx.createGain();
    master.gain.value=0;master.connect(ctx.destination);
    let calls,lastCall,paused=false;
    const voices=new Set();
    async function load(url){
      const response=await fetch(url.startsWith('data:')?url:url+'?v=gen6');
      if(!response.ok)throw new Error('Tram sound unavailable');
      return ctx.decodeAudioData(await response.arrayBuffer());
    }
    let loading=false;
    function effects(on){
      withEffects=on;
      fx.gain.value=on?1:0;
      if(!on){stopCalls();lastCall=undefined}
      else if(!loading&&!calls){
        loading=true;
        load('explorer-peak-pa.mp3').then(buffer=>{calls=buffer}).catch(()=>{}).finally(()=>{loading=false});
      }
    }
    // Keep the sixth-generation recordings separate from optional effects.
    const fx=ctx.createGain();
    fx.connect(master);
    effects(withEffects);
    let field;
    load('explorer-peak-rail.mp3').then(buffer=>{
      if(ctx.state==='closed')return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.value=0;
      source.connect(gain);gain.connect(master);
      source.start();field={gain:gain.gain,rate:source.playbackRate};
    }).catch(()=>{});
    function stopCalls(){
      for(const source of voices)source.stop();
      voices.clear();
    }
    function announce(station,lang,rate){
      if(station===lastCall)return;
      stopCalls();
      if(!calls||station==null)return;
      lastCall=station;
      for(const [i,offset] of callSlots(station,lang,rate).entries()){
        const source=ctx.createBufferSource();
        source.buffer=calls;
        source.connect(ctx.destination);
        voices.add(source);
        source.onended=()=>voices.delete(source);
        source.start(ctx.currentTime+.08+i*2.5,offset,2.5);
      }
    }
    function pause(){
      if(!paused){paused=true;ctx.suspend()}
    }
    const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    function voice(hz,noise){
      const gain=ctx.createGain(),source=noise?ctx.createBufferSource():ctx.createOscillator();
      gain.gain.value=0;gain.connect(fx);
      if(noise){
        source.buffer=buffer;source.loop=true;
        const filter=ctx.createBiquadFilter();
        filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.85;
        source.connect(filter);filter.connect(gain);
      }else{
        source.frequency.value=hz;source.connect(gain);
      }
      source.start();
      return {source,gain:gain.gain};
    }
    const roll=voice(155,true),air=voice(1300,true),motor=voice(67),wire=voice(175);
    function hit(hz,level,delay,decay){
      const node=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+delay;
      node.frequency.value=hz;node.connect(gain);gain.connect(fx);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(level,start+.006);
      gain.gain.exponentialRampToValueAtTime(.0001,start+decay);
      node.start(start);node.stop(start+decay);
    }
    let joint,rolling=false;
    const fade=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.07);
    return {
      effects,silence:pause,
      reset(){stopCalls();lastCall=joint=undefined;rolling=false},
      close(){ctx.close()},
      update(elapsed,rate,playing,station,lang){
        if(!playing){pause();return}
        if(paused){paused=false;ctx.resume()}
        if(withEffects)announce(station,lang,rate);
        const distance=t=>progress(scheduleTime(t))*ends[0];
        const d=distance(elapsed),v=Math.max(0,(distance(elapsed+.1)-d)/.6);
        const m=Math.min(1.45,v*Math.sqrt(rate));
        fade(master.gain,voices.size ? .21 : .44);
        if(field){
          fade(field.gain,Math.min(1,m)*1.6);
          fade(field.rate,withEffects ? .76+.24*m : 1);
        }
        if(!withEffects){joint=undefined;rolling=false;return}
        fade(roll.gain,m*(field ? .15 : .82));
        fade(air.gain,m*(field ? .038 : .115));
        fade(motor.gain,m*(field ? .023 : .068));fade(motor.source.frequency,51+m*31);
        fade(wire.gain,m*.012);fade(wire.source.frequency,164+m*91);
        const n=Math.floor(d/12);
        if(joint!==undefined&&n>joint){
          for(const t of [0,.24/rate]){
            hit(106,.15*m,t,.14);hit(375,.035*m,t,.06);
          }
        }
        if(n<joint)rolling=false;
        if(rolling&&v<.001){
          hit(784,.063,0,.72);hit(1046,.052,.17,.93);
        }
        joint=n;
        if(v>.2)rolling=true;
        if(v<.001)rolling=false;
      }
    };
  }

  function rideControls(root,scene,language,motion,bar){
    const board=document.createElement('button');
    board.type='button';board.id='peak-board';
    bar.append(board);
    const cabin=document.createElement('section');
    cabin.id='peak-passenger';cabin.hidden=true;
    cabin.innerHTML=`<div class="peak-glass" tabindex="0"><canvas aria-hidden="true"></canvas></div>
      <button class="port window-view">‹</button><button class="starboard window-view">›</button>
      <header><span><b></b><small></small></span>
        <button class="sound" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M3 9h4l6-5v16l-6-5H3Z"/><path class="muted" d="m16 9 6 6m0-6-6 6"/><path class="waves" d="M16 8q4 4 0 8m3-11q7 7 0 14"/></svg></button>
        <select class="ride-speed">
        <option value="0.5">½×</option><option value="1" selected>1×</option>
        <option value="2">2×</option><option value="4">4×</option>
      </select><button class="leave"></button></header>
      <footer><label class="ride-mix" hidden><input type="checkbox"><span></span></label><div class="ride-line"><i></i></div>
        <div class="ride-buttons"><button class="up"></button><button class="down"></button>
        <button class="aisle">↶</button><button class="centre"></button><button class="hold"></button></div></footer>`;
    root.append(cabin);
    const find=s=>cabin.querySelector(s),glass=find('.peak-glass'),rail=find('.ride-line');
    const exit=find('.leave'),up=find('.up'),down=find('.down'),hold=find('.hold'),centre=find('.centre');
    const aisle=find('.aisle');
    aisle.onclick=()=>{
      if(!ride)return;
      ride.harbour=false;ride.yaw=Math.PI;ride.pitch=-.18;
      localize();redraw();
    };
    const speed=find('.ride-speed'),sound=find('.sound'),draw=interior(find('canvas'));
    const mix=find('.ride-mix'),extras=mix.querySelector('input');
    extras.onchange=()=>{audio?.effects(extras.checked);redraw()};
    let audio;
    function mute(){
      audio?.close();audio=null;mix.hidden=true;
      sound.setAttribute('aria-pressed','false');
    }
    sound.disabled=!(window.AudioContext||window.webkitAudioContext);
    sound.onclick=()=>{
      if(!ride)return;
      if(audio)mute();
      else{
        audio=railAudio(extras.checked);mix.hidden=false;
        sound.setAttribute('aria-pressed','true');
        redraw();
      }
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)audio?.silence();
      else if(ride)redraw();
    });
    for(const [cls,dir] of [['.port',-1],['.starboard',1]]){
      find(cls).onclick=()=>{
        if(!ride)return;
        ride.harbour=false;ride.pitch=-.035;ride.yaw=dir*Math.PI/2;
        localize();redraw();
      };
    }
    speed.onchange=()=>{if(ride)ride.playback.change(clock.time(),Number(speed.value))};
    const mode=document.getElementById('view-3d');
    const names=()=>language.value==='en'?stops.map(s=>s[1]):language.value==='zh-CN'?
      ['花园道','坚尼地道','麦当劳道','梅道','白加道','山顶']:stops.map(s=>s[2]);
    const say=(en,hk,cn=hk)=>language.value==='en'?en:language.value==='zh-CN'?cn:hk;
    const redraw=()=>invalidate?.();
    let pointer,return2D,wasPlaying,pending=false;
    const markers=stops.map(([,,,p])=>{
      const marker=document.createElement('span');
      marker.style.left=100*tracks[0].distance(p)/ends[0]+'%';
      rail.append(marker);
      return marker;
    });
    function localize(){
      for(const [cls,title] of [['.aisle',say('Look inside the carriage','望向車廂','望向车厢')],['.port',say('Left window','左窗')],['.starboard',say('Right window','右窗')],['.sound',say('Peak Tram recordings','山頂纜車錄音','山顶缆车录音')]]){
        find(cls).title=title;find(cls).setAttribute('aria-label',title);
      }
      mix.querySelector('span').textContent=say('Add simulated calls and effects','加入模擬報站及音效','加入模拟报站和音效');
      speed.title=say('Ride speed','乘車速度','乘车速度');
      speed.setAttribute('aria-label',speed.title);
      board.textContent=say('Ride','乘搭');
      board.title=say('Passenger view in 3D','3D 乘客視角','3D 乘客视角');
      exit.textContent=say('Exit ride','離開','离开');
      up.textContent=say('↑ Uphill','↑ 上山');
      down.textContent=say('↓ Downhill','↓ 下山');
      centre.textContent=ride?.harbour||ride?.yaw||ride?.pitch?say('Look ahead','向前看'):say('Harbour','望向維港','望向维港');
      glass.setAttribute('aria-label',say('Drag or use arrow keys to look around','拖曳或按方向鍵環顧四周','拖动或按方向键环顾四周'));
      hold.textContent=clock.playing()?say('Pause','暫停','暂停'):say('Play','播放');
    }
    function status(time){
      if(!ride)return;
      const i=ride.index,t=tracks[i],d=cars(time-offset)[i];
      const pos=d/ends[i];
      rail.style.setProperty('--travel',(100*pos)+'%');
      const order=i?[5,4,3,2,1,0]:[0,1,2,3,4,5];
      const next=order.find(k=>(t.distance(stops[k][3])-d)*(i?-1:1)>=-.1)??order.at(-1);
      const at=Math.abs(t.distance(stops[next][3])-d)<.1;
      const state=[i,next,at,time>=duration].join();
      if(ride.state===state)return;
      ride.state=state;
      ride.next=at?null:next;
      ride.display=next;
      const label=names();
      const title=time>=duration?say('Arrived','已到達','已到达'):at?say('At','抵達','抵达'):say('Next','下一站');
      find('header b').textContent=title+' · '+label[next];
      find('header small').textContent=time>=duration?say('Choose a direction to ride again','選擇方向再次乘搭','选择方向再次乘搭'):
        say('Peak Tram · Drag to look around','山頂纜車 · 拖曳環顧四周','山顶缆车 · 拖动环顾四周');
      markers.forEach((m,k)=>m.classList.toggle('current',k===next));
      hold.disabled=time>=duration;
      up.setAttribute('aria-pressed',String(!i));down.setAttribute('aria-pressed',String(!!i));
    }
    function leave(){
      if(!ride&&!pending)return;
      pending=false;
      if(ride){
        epoch=clock.time()-rideTime(clock.time())+offset;
        ride=null;
        if(wasPlaying!==clock.playing())motion.click();
      }
      pointer=null;
      mute();cabin.hidden=true;
      root.classList.remove('peak-riding');
      if(return2D)document.getElementById('view-2d').click();
      redraw();
      board.focus({preventScroll:true});
    }
    function depart(index){
      audio?.reset();
      pending=false;
      ride={index,playback:playback(clock.time(),Number(speed.value)),yaw:0,pitch:0,status,frame(yaw,pitch,w,h,seconds){
        draw(yaw,pitch,w,h,ride.display);
        if(audio){
          const {elapsed,rate}=ride.playback.sample(seconds);
          audio.update(elapsed,rate,clock.playing()&&!document.hidden,ride.next,language.value);
        }
      }};
      if(!clock.playing())motion.click();
      localize();status(0);
      glass.focus({preventScroll:true});
      redraw();
    }
    function boardRide(index){
      if(!scene.dataset.northPlace?.startsWith(key)||pending||ride)return;
      if(mode.disabled){board.textContent=say('3D unavailable','無法使用3D','无法使用3D');return}
      return2D=scene.dataset.orbit!=='true';
      wasPlaying=clock.playing();
      root.classList.add('peak-riding');cabin.hidden=false;
      if(!return2D){depart(index);return}
      pending=true;
      find('header b').textContent=say('Loading 3D…','載入中…','载入中…');
      find('header small').textContent='';
      const observer=new MutationObserver(()=>{
        if(!pending){observer.disconnect();return}
        if(scene.dataset.orbit==='true'){
          observer.disconnect();depart(index);
        }else if(mode.disabled||document.getElementById('map-view-note').textContent.includes('could not load')){
          observer.disconnect();leave();board.textContent=say('3D unavailable','無法使用3D','无法使用3D');
        }
      });
      observer.observe(scene,{attributes:true,attributeFilter:['data-orbit']});
      observer.observe(mode,{attributes:true,attributeFilter:['disabled']});
      mode.click();
    }
    function look(dx,dy){
      if(!ride)return;
      if(ride.harbour){
        ride.harbour=false;
        ride.yaw=ride.relativeYaw||0;
        ride.pitch=ride.relativePitch||0;
      }
      const centred=!ride.yaw&&!ride.pitch;
      ride.yaw=Math.max(-Math.PI,Math.min(Math.PI,ride.yaw-dx));
      ride.pitch=Math.max(-.95,Math.min(.95,ride.pitch+dy));
      if(centred||(!ride.yaw&&!ride.pitch))localize();
      redraw();
    }
    glass.onpointerdown=e=>{
      if(!ride||pointer||e.button!==0)return;
      pointer=e;glass.setPointerCapture(e.pointerId);
    };
    glass.onpointermove=e=>{
      if(pointer?.pointerId!==e.pointerId)return;
      look((e.clientX-pointer.clientX)*3/scene.clientWidth,(e.clientY-pointer.clientY)*2/scene.clientHeight);
      pointer=e;
    };
    glass.onlostpointercapture=()=>{pointer=null};
    centre.onclick=()=>{
      if(!ride)return;
      ride.harbour=!ride.harbour&&!ride.yaw&&!ride.pitch;
      ride.yaw=ride.pitch=0;
      localize();redraw();
    };
    hold.onclick=()=>{if(ride)motion.click()};
    board.onclick=()=>boardRide(scene.dataset.northPlace===key+'-peak'?1:0);
    exit.onclick=leave;
    up.onclick=()=>{if(ride)depart(0)};
    down.onclick=()=>{if(ride)depart(1)};
    window.addEventListener('keydown',e=>{
      if(cabin.hidden)return;
      const moves={ArrowLeft:[.13,0],ArrowRight:[-.13,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};
      if(e.key==='Escape')leave();
      else if(e.target===speed)return;
      else if(Object.hasOwn(moves,e.key))look(...moves[e.key]);
      else if(e.code==='Space'&&e.target===glass)hold.click();
      else if(!e.ctrlKey&&!e.metaKey)return;
      else if(e.key.toLowerCase()!=='k')return;
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    scene.addEventListener('scenerychange',()=>{
      if(ride&&scene.dataset.orbit!=='true')leave();
      if(!clock.playing())audio?.silence();
      localize();
    });
    language.addEventListener('change',localize);
    localize();
    const requested=new URLSearchParams(location.search).get('ride');
    if(requested==='up'||requested==='down')requestAnimationFrame(()=>boardRide(requested==='down'?1:0));
  }
  function controls(root){
    const scene=document.getElementById('scene'),select=document.getElementById('place-select');
    const language=document.getElementById('language'),motion=document.getElementById('scenery-motion');
    const jump=id=>{
      select.value=id;
      select.dispatchEvent(new Event('change',{bubbles:true}));
    };
    const bar=document.createElement('div');
    bar.id='peak-tools';
    bar.innerHTML='<select></select><button type="button"></button><button type="button"></button>';
    const menu=bar.querySelector('select'),[watch,pause]=bar.querySelectorAll('button');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.id='peak-guide';
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path stroke="#fff4d3" stroke-width="5"/><path stroke="#116c52" stroke-width="2.6"/>'+
      stops.map(()=>'<g><circle r="4"/><text></text></g>').join('')+
      '<circle class="peak-dot" r="6"/><circle class="peak-dot" r="6"/>';
    root.prepend(svg,bar);
    rideControls(root,scene,language,motion,bar);
    guide={svg,scene,paths:svg.querySelectorAll('path'),labels:svg.querySelectorAll('g'),dots:svg.querySelectorAll('.peak-dot')};
    function update(){
      const active=scene.dataset.northPlace||'';
      bar.hidden=!active.startsWith(key)||scene.dataset.onboard==='true';
      svg.toggleAttribute('hidden',bar.hidden);
      if(bar.hidden)return;
      const zh=language.value!=='en',cn=language.value==='zh-CN';
      menu.replaceChildren(new Option(cn?'全线':zh?'全線':'Full route',key),new Option(cn?'会车处':zh?'會車處':'Passing loop',key+'-loop'));
      stops.forEach(([id,en,name],i)=>{
        const label=zh?(cn?['花园道','坚尼地道','麦当劳道','梅道','白加道','山顶'][i]:name):en;
        menu.append(new Option(label,key+'-'+id));
        guide.labels[i].querySelector('text').textContent=label;
      });
      menu.value=active;
      menu.setAttribute('aria-label',zh?'山頂纜車':'Peak Tram stops');
      watch.textContent=cn?'观看交会':zh?'觀看交會':'Watch pass';
      pause.innerHTML='<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="'+
        (clock.playing()?'M3 1H7V15H3ZM9 1H13V15H9Z':'M2 1L15 8L2 15Z')+'"/></svg>';
      pause.title=clock.playing()?(zh?'暫停場景':'Pause scenery'):(zh?'播放場景':'Play scenery');
      pause.setAttribute('aria-label',pause.title);
    }
    menu.onchange=()=>jump(menu.value);
    watch.onclick=()=>{
      epoch=clock.time();
      if(!clock.playing())motion.click();
      jump(key+'-loop');
    };
    pause.onclick=()=>motion.click();
    new MutationObserver(update).observe(scene,{attributes:true,attributeFilter:['data-north-place','data-onboard']});
    scene.addEventListener('scenerychange',update);
    language.addEventListener('change',update);
    update();
  }
  function layout(project,seconds,overview){
    if(!guide)return;
    const {scene,paths,labels,dots}=guide;
    if(!scene.dataset.northPlace?.startsWith(key)||scene.dataset.onboard==='true')return;
    guide.svg.style.display='';
    const w=scene.clientWidth,h=scene.clientHeight;
    const trace=overview?sections.map(t=>t.points.map((p,i)=>(i?'L':'M')+project(p).join(',')).join('')).join(''):'';
    for(const path of paths)if(path.getAttribute('d')!==trace)path.setAttribute('d',trace);
    const occupied=[];
    stops.forEach(([,,,p],i)=>{
      const [x,y]=project(p),group=labels[i],label=group.lastElementChild;
      group.style.display=x<0||x>w||y<0||y>h?'none':'';
      group.setAttribute('transform','translate('+x+' '+y+')');
      let dir=(i===0||i===2||i===5)?-1:1;
      if(x<110)dir=1;else if(x>w-110)dir=-1;
      const width=label.textContent.length*7+10;
      if(x>width+10&&i===5)dir=-1;
      if(i===5&&scene.dataset.orbit==='true'&&x<200)dir=1;
      const centre=x+dir*width/2;
      const dy=[0,-18,18,-36,36].find(offset=>!occupied.some(([a,b,size])=>
        Math.abs(a-centre)<(size+width)/2+4&&Math.abs(b-y-offset)<17));
      label.style.display=dy===undefined?'none':'';
      if(dy!==undefined)occupied.push([centre,y+dy,width]);
      label.setAttribute('text-anchor',dir<0?'end':'start');
      label.setAttribute('x',dir*8);label.setAttribute('y',4+(dy||0));
    });
    const positions=cars(seconds);
    dots.forEach((dot,i)=>{
      dot.style.display=overview?'':'none';
      if(!overview)return;
      const [x,y]=project(tracks[i].at(positions[i]));
      dot.setAttribute('cx',x);dot.setAttribute('cy',y);
    });
  }
  let chart,clock,frame,scale=1,visible=false;
  function makeChart(){
    const g=document.createElementNS('http://www.w3.org/2000/svg','g');
    g.id='peak-tram-line';
    g.setAttribute('pointer-events','none');
    const rails=sections.map(t=>'<path d="M'+t.points.join('L')+'"/>').join('');
    const colour='#075b48',cream='#fff1ca';
    g.innerHTML='<g fill="none" stroke-linejoin="round" stroke-linecap="round">'+
      '<g stroke="#59483d" stroke-width="3.7">'+rails+'</g><g stroke="#ebd5ad" stroke-width="2.3">'+rails+
      '</g><g stroke="#534d46" stroke-width="1.1">'+rails+'</g></g>'+
      stops.map(([id,,,p],i)=>{
        const [x,z]=p,[u,v]=tracks[0].at(tracks[0].distance(p)+1);
        const angle=Math.atan2(v-z,u-x)*180/Math.PI;
        return '<g transform="translate('+x+' '+z+') rotate('+angle+') translate(0 '+(i===2||i===4?4:-4)+')">'+
          '<rect x="-16" y="-2" width="32" height="4" fill="#f5ddb2" stroke="#735d49" stroke-width=".6"/>'+
          '<rect x="-7" y="-1.8" width="14" height="3.6" fill="#35806a"/></g>';
      }).join('')+
      stops.map(([id,en,zh,[x,z]])=>'<g transform="translate('+x+' '+z+')"><title>'+en+' · '+zh+'</title>'+
        '<circle r="5" fill="'+cream+'" stroke="'+colour+'" stroke-width="2"/></g>').join('')+
      [0,1].map(i=>'<g class="peak-car" data-car="'+i+'">'+
        '<rect x="-15" y="-2.4" width="30" height="4.8" rx="1.8" fill="'+colour+'" stroke="'+cream+'" stroke-width=".65"/>'+
        '<path d="M-12 -1.3H-2V1.3H-12ZM2 -1.3H12V1.3H2Z" fill="#93cdc5"/>'+
        '<path d="M0 -2V2M-7 -2V2M7 -2V2" stroke="#173c3a" stroke-width=".7"/></g>').join('');
    document.getElementById('rail-traffic').append(g);
    chart={g,cars:g.querySelectorAll('.peak-car')};
  }
  function draw(seconds){
    if(!visible||!chart||!frame)return;
    seconds-=epoch;
    layout(p=>frame.project(...p),seconds,frame.pixelsPerMetre<.65);
    cars(seconds).forEach((d,i)=>{
      const [x,z]=tracks[i].at(d),[u,v]=tracks[i].at(d+1);
      chart.cars[i].setAttribute('transform','translate('+x+' '+z+') rotate('+Math.atan2(v-z,u-x)*180/Math.PI+') scale('+scale+')');
    });
  }
  const attach=HarbourTraffic.attach;
  HarbourTraffic.attach=function(scene,svg,button,reduced,rail,objects,remember){
    const original=objects.draw;
    objects.draw=function(seconds){original.call(this,seconds);draw(seconds)};
    clock=attach(scene,svg,button,reduced,rail,objects,remember);
    return clock;
  };
  const init=HarbourOutdoors.init;
  HarbourOutdoors.init=(...args)=>{
    const update=init(...args),group=document.createElement('optgroup');
    group.label='Peak Tram · 山頂纜車';
    for(const [id,p] of Object.entries(HarbourOutdoors.places))if(id.startsWith(key))group.append(new Option(p.name,id));
    args[1].append(group);
    makeChart();
    return view=>{
      update(view);
      frame=view;
      if(!view){visible=false;return;}
      visible=view.pixelsPerMetre>.06&&Math.abs((view.x-50)*87+5160)<view.halfEast+500&&
        Math.abs((view.y-50)*58-17855)<view.halfSouth+410;
      chart.g.style.display=visible?'':'none';
      if(!visible&&guide)guide.svg.style.display='none';
      if(visible){
        scale=Math.max(1,Math.min(5,.85/view.pixelsPerMetre));
        draw(clock.time());
      }
    };
  };

  // All meshes use the same terrain sampler and metre grid as the city.
  function renderer(terrain,face,project,sync){
    invalidate=sync;
    const unit=.022,green='#087352',gold='#e7bc66',cream='#fff1cb',glass='#254650';
    const floor=([x,z])=>terrain(x*unit,z*unit)/unit;
    const world=([x,z],h)=>[x*unit,h*unit,z*unit];
    function basis(t,d){
      const [x,z]=t.at(d-3),[u,v]=t.at(d+3),angle=Math.atan2(v-z,u-x);
      const c=Math.cos(angle),s=Math.sin(angle),[a,b]=t.at(d);
      const slope=(floor(t.at(d+6))-floor(t.at(d-6)))/12;
      const h=floor([a,b])+1.6;
      return (f,r,y)=>world([a+c*f-s*r,b+s*f+c*r],h+slope*f+y);
    }
    function box(P,a,b,l,r,bottom,top,ink,lid=ink){
      const base=[[a,l],[b,l],[b,r],[a,r]].map(([x,z])=>P(x,z,bottom));
      const cap=[[a,l],[b,l],[b,r],[a,r]].map(([x,z])=>P(x,z,top));
      face(cap,lid,1.1);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([base[i],base[j],cap[j],cap[i]],ink);
      }
    }
    // Sampled within OSM woodland polygons 1324995555, 312387057,
    // 863591117 and 863760073. Individual crowns are illustrative.
    const groves=[
      [-4913,17789],[-4917,17796],[-4925,17805],[-4941,17828],[-4932,17839],[-4950,17836],[-4942,17845],
      [-4953,17843],[-4957,17850],[-4951,17858],[-4960,17857],[-4947,17874],[-4956,17874],[-4950,17882],
      [-4987,17861],[-4965,17878],[-4958,17886],[-4994,17866],[-4976,17881],[-4974,17887],[-4992,17876],
      [-4965,17896],[-4985,17912],[-4981,17924],[-4996,17920],[-4992,17927],[-4987,17935],[-4995,17940],
      [-5005,17938],[-4998,17947],[-5012,17943],[-4996,17958],[-5002,17959],[-5019,17953],[-5012,17962],
      [-5023,17962],[-5021,17976],[-5027,17987],[-5029,17993],[-5043,17989],[-5038,18007],[-5046,18006],
      [-5054,18011],[-5050,18018],[-5062,18020],[-5054,18030],[-5062,18030],[-5068,18030],[-5064,18038],
      [-5072,18037],[-5062,18049],[-5076,18044],[-5074,18050],[-5071,18057],[-5086,18057],[-5084,18072],
      [-5097,18068],[-5086,18086],[-5098,18082],[-5099,18091],[-5107,18096],[-5115,18095],[-5109,18104],
      [-5120,18111],[-5116,18119],[-5112,18126],[-5130,18119],[-5126,18126],[-5137,18129],[-5134,18135],
      [-5140,18146],[-5147,18151],[-5144,18158],[-5141,18169],[-5147,18170],[-5164,18168],[-5158,18177],
      [-5152,18186],[-5166,18181],[-5162,18188],[-5175,18187],[-5173,18197],[-5177,18205],[-5184,18212],
      [-5196,18211],[-5192,18225],[-5210,18215],[-5220,18216],[-5220,18234],[-5236,18221],[-5238,18240],
      [-5244,18234],[-5251,18241],[-5261,18231],[-5272,18222],[-5277,18235],[-5281,18228],[-5289,18232],
      [-5298,18235],[-5300,18220],[-5304,18226],[-5335,18215],[-5364,18221],[-5369,18227],[-5371,18213],
      [-5384,18218],[-5392,18217],[-5400,18218],[-5412,18219],[-5420,18213],[-5431,18211],[-5441,18217],
      [-5542,18193],[-5547,18199],[-5550,18193],[-5557,18188],[-5563,18201]
    ];
    function woodland(){
      const shades=['#5b8555','#3b7051','#71945c','#43765d','#628957'];
      for(const [x,z] of groves){
        const seed=Math.abs(x*19+z*37),base=floor([x,z]);
        const radius=1.6+(seed%17)*.11,height=radius*2.9;
        const P=(a,b,y)=>world([x+a,z+b],base+y);
        box(P,-.18,.18,-.18,.18,-1,height*.68,'#664f3f');
        function crown(dx,dz,y,r,shade){
          const belt=[],cap=[];
          for(let k=0;k<6;k++){
            const a=seed+k*Math.PI/3,c=Math.cos(a)*r,s=Math.sin(a)*r;
            belt.push(P(dx+c,dz+s,y+(k%3-1)*.16*r));
            cap.push(P(dx+c*.64+.18,dz+s*.64,y+.68*r));
          }
          const lo=P(dx,dz,y-r*.94),hi=P(dx+.1,dz-.2,y+r);
          for(let k=0;k<6;k++){
            const j=(k+1)%6;
            face([belt[k],belt[j],lo],shade,.76);
            face([belt[k],belt[j],cap[j],cap[k]],shade,1.06);
            face([cap[k],cap[j],hi],shade,1.22);
          }
        }
        crown(0,0,height*.74,radius,shades[seed%5]);
        crown(radius*.68,-radius*.46,height*.53,radius*.78,shades[(seed+2)%5]);
        if(seed%3===0)crown(-1,1,1,1.45,'#779652');
      }
    }
    function bridge(t,start,end){
      const span=end-start,n=Math.ceil(span/2.6);
      for(const side of [-1,1]){
        for(let k=0;k<=n;k++){
          const d=start+span*k/n,P=basis(t,d);
          const L=(x,r,y)=>P(x,side*r,y);
          box(L,-.09,.09,1.91,2.06,-.6,1.2,green);
          if(k===n)continue;
          const next=basis(t,d+span/n);
          for(const y of [.48,1.12]){
            face([L(0,2,y),next(0,side*2,y),next(0,side*2,y+.085),L(0,2,y+.085)],green);
          }
          face([L(0,1.6,0),L(0,2.15,0),next(0,side*2.15,0),next(0,side*1.6,0)],'#a6a796');
          face([L(0,2,-.75),L(0,2,.05),next(0,side*2,.05),next(0,side*2,-.75)],'#526665');
        }
      }
    }
    function platform(L,terminal){
      // Painted safety edge, drainage joints, slatted seat and shelter glazing.
      box(L,-15.9,15.9,1.77,2.02,.65,.69,'#efba43');
      for(let x=-15;x<16;x+=2){
        box(L,x-.035,x+.035,2.07,5.4,.652,.665,'#ad936f');
        box(L,x-.3,x+.3,1.79,1.99,.69,.7,'#ffe6a3');
      }
      for(const x of [-4,3]){
        for(const r of [3.25,3.48,3.71])box(L,x,x+2.2,r,r+.19,1.06,1.13,'#aa6b39');
        for(const f of [x+.2,x+2])box(L,f,f+.12,3.26,3.9,.65,1.1,green);
        box(L,x,x+2.2,3.86,3.96,1.2,1.64,'#985d38');
      }
      for(let x=-5;x<5;x+=2){
        box(L,x,x+1.93,4.88,4.98,.77,3.26,'#729d97');
        box(L,x-.045,x+.045,4.83,5,.65,3.96,green);
      }
      box(L,-5,5,4.76,4.85,1.72,1.8,cream);
      box(L,-2,2,2.36,2.5,2.81,3.68,green);
      box(L,-1.87,1.87,2.34,2.36,2.9,3.02,gold);
      for(const x of [-12,12]){
        box(L,x-.09,x+.09,4,4.17,.65,4.7,green);
        box(L,x-.34,x+.34,3.82,4.35,4.48,4.9,'#ffedb0');
        box(L,x-.42,x+.42,3.75,4.42,4.9,5.07,green);
      }
      for(const x of [-9,9]){
        box(L,x-.06,x+.06,3,4,.66,1.55,green);
        box(L,x-.34,x+.34,3.14,3.83,1.55,1.64,'#e2d0ae');
      }
      const width=terminal?14:6;
      for(let x=-width+1;x<width;x+=2)box(L,x,x+.09,1.79,terminal?8:5.5,4.35,4.41,'#397563');
    }
    function fixed(){
      woodland();
      // Bridge ways 1308940441, 1046739317, 85404052 and 622565242.
      for(const [part,a,b] of [[lower,1,2],[lower,3,4],[lower,6,7],[upper,2,3]]){
        const t=tracks[0];
        bridge(t,t.distance(part[a]),t.distance(part[b]));
      }
      for(const t of sections){
        let last;
        const steps=Math.ceil(t.length/3);
        for(let i=0;i<=steps;i++){
          const d=i*t.length/steps,h=floor(t.at(d))+1.6;
          // Ballast shoulders, raised steel rails, and the centre haul rope.
          const row=[[-1.65,-2.8],[-1.65,0],[-.81,0],[-.81,.16],[-.68,.16],[-.68,0],
            [-.045,0],[-.045,.12],[.045,.12],[.045,0],[.68,0],[.68,.16],[.81,.16],[.81,0],[1.65,0],[1.65,-2.8]]
            .map(([r,y])=>world(t.at(d,r),h+y));
          const colours=['#847765','#a89b87','#483e35','#c8c4af','#50463c','#988976','#423931','#52483d',
            '#423931','#988976','#50463c','#c8c4af','#483e35','#a89b87','#847765'];
          if(last)for(let j=0;j<colours.length;j++)face([last[j],row[j],row[j+1],last[j+1]],colours[j]);
          if(last){
            // Interpolate across the deck itself so ties follow the grade.
            const across=(r,f,y)=>last[r].map((v,k)=>v+(row[r][k]-v)*f+(k===1?y*unit:0));
            for(const f of [.16,.5,.84]){
              face([across(2,f-.046,.03),across(13,f-.046,.03),across(13,f+.046,.03),across(2,f+.046,.03)],'#685343');
            }
            if(i%3===0){
              const P=basis(t,d-.5);
              box(P,-.16,.16,-.26,.26,.05,.1,'#484846','#747773');
            }
          }
          last=row;
        }
      }
      stops.forEach(([id,,,p],i)=>{
        const t=tracks[0],d=t.distance(p),P=basis(t,d);
        const side=i===2||i===4?1:-1;
        const L=(x,r,h)=>P(x,side*r,h);
        const terminal=i===0||i===5;
        box(L,-16,16,1.65,terminal?8:5.5,-3,.65,'#b49878',cream);
        platform(L,terminal);
        const w=terminal?14:6;
        for(const x of [-w+1,w-1])for(const r of [2.3,4.8])box(L,x-.13,x+.13,r-.13,r+.13,.65,4,green);
        box(L,-w,w,1.8,terminal?8:5.5,3.95,4.35,cream,green);
        box(L,-w,w,1.78,1.94,3.55,3.96,green,gold);
      });
    }
    // Sample the rail every three metres, then use cubic B-splines for
    // continuous height, position and tangent over the angular survey polyline.
    const profiles=tracks.map(t=>Array.from({length:Math.ceil(t.length/3)+18},(_,n)=>{
      const [x,z]=t.at((n-8)*3);
      return [x,z,floor([x,z])];
    }));
    function smooth(i,d){
      const s=d/3+8,k=Math.floor(s),v=s-k,u=1-v;
      const a=profiles[i],weights=[u**3,4-6*v*v+3*v**3,4-6*u*u+3*u**3,v**3];
      return [0,1,2].map(j=>weights.reduce((n,w,l)=>n+w*a[k+l-1][j],0)/6);
    }
    function seat(time,w,h,state,seconds){
      const i=state.index,t=tracks[i],dir=i?-1:1;
      const d=cars(time-offset)[i];
      // Sit by the leading window. Stop outside the solid Peak Tower shell.
      // Ease away from the solid terminal shells instead of stopping the
      // camera abruptly while the tram is still braking.
      const ease=v=>v*v*(3-2*v);
      const eye=d+dir*11-(20+dir*11)*ease(Math.max(0,1-(ends[i]-d)/105))+
        (dir<0?16*ease(Math.max(0,1-d/75)):0);
      const [x,z,bed]=smooth(i,eye),p=smooth(i,eye-dir*11),q=smooth(i,eye+dir*11);
      const heading=Math.atan2(q[0]-p[0],p[1]-q[1]);
      // Keep the Central waterfront in view as the car rounds the bends.
      const yaw=state.harbour?Math.atan2(-4600-x,z-16400):heading+state.yaw;
      // The orbit renderer uses positive pitch for a downward gaze.
      const grade=Math.atan2(p[2]-q[2],22);
      const pitch=state.harbour?Math.atan2(bed,Math.hypot(-4600-x,z-16400)):
        grade*Math.cos(state.yaw)+state.pitch+.035;
      if(state.harbour){
        state.relativeYaw=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading));
        state.relativePitch=pitch-grade*Math.cos(state.relativeYaw)-.035;
      }
      state.frame?.(yaw-heading,pitch-grade*Math.cos(yaw-heading),w,h,seconds);
      const height=(smooth(i,eye-4)[2]+bed*2+smooth(i,eye+4)[2])/4+4.15;
      return {target:world([x,z],height),distance:0,c:Math.cos(yaw),s:Math.sin(yaw),
        sp:Math.sin(pitch),cp:Math.cos(pitch),f:Math.max(w*.67,h*.49),centreY:.48,lowCamera:true};
    }
    function passenger(seconds,w,h){
      if(!ride)return null;
      const time=rideTime(seconds);
      ride.status(time);
      return seat(time,w,h,ride,seconds);
    }
    function moving(seconds,view,w,h){
      seconds=ride?rideTime(seconds)-offset:seconds-epoch;
      if(!ride)layout(p=>{
        const [x,y,depth]=project(world(p,floor(p)+3));
        return depth>0?[x*guide.scene.clientWidth/w,y*guide.scene.clientHeight/h]:[-500,-500];
      },seconds,view.distance>6);
      if(Math.hypot(view.target[0]/unit+5160,view.target[2]/unit-17855)>1100+view.distance/unit)return;
      cars(seconds).forEach((d,i)=>{
        if(ride?.index===i)return; // The passenger sees through the front glass.
        const t=tracks[i];
        for(const shift of [-7.5,7.5]){
          const P=basis(t,d+shift);
          box(P,-7.38,7.38,-1.28,1.28,.15,1.55,green);
          box(P,-7.38,7.38,-1.29,1.29,1.46,1.62,gold);
          box(P,-7.32,7.32,-1.24,1.24,1.62,3.15,glass);
          box(P,-7.4,7.4,-1.31,1.31,3.15,3.48,green,'#19936a');
          for(let k=-7;k<=7;k+=2)box(P,k-.09,k+.09,-1.28,1.28,1.61,3.16,green);
          for(const k of [-4.7,0,4.7])box(P,k-1.75,k+1.75,-.93,.93,3.48,3.54,'#49888b');
          // Twin doors, brass belt and low underframe on each articulated half.
          box(P,-6.8,6.8,-1.12,1.12,.03,.46,'#263738');
          for(const side of [-1,1]){
            const L=(x,r,y)=>P(x,side*r,y);
            for(const k of [-5,5]){
              face([L(k-.77,1.3,.6),L(k+.77,1.3,.6),L(k+.77,1.3,3.16),L(k-.77,1.3,3.16)],'#229869');
              for(const dx of [-.36,.36])face([L(k+dx-.26,1.32,1.6),L(k+dx+.26,1.32,1.6),
                L(k+dx+.26,1.32,2.96),L(k+dx-.26,1.32,2.96)],glass);
            }
            const x=Math.sign(shift)*7.4;
            box(P,x-.06,x+.06,side*.85-.15,side*.85+.15,.96,1.21,cream);
          }
        }
      });
    }
    return {fixed,moving,passenger,seat};
  }
  return {callSlots,controls,renderer,tracks,stops,cars,ends,duration,playback,scheduleTime,journey,get riding(){return !!ride}};
})();
