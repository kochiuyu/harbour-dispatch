  let ride=null;
  // Ride platform IDs, not sequence numbers. The two valley tracks share one terminus.
  const platformCode={
    'tram-99109':'18W',
    "tram-3005247187": "02W", "tram-3005247188": "101E", "tram-3005247199": "89E", "tram-3005247200": "12W", "tram-2498627211": "54W", "tram-2498627270": "43E", "tram-2498627280": "56W", "tram-2498627289": "58W", "tram-2498627254": "60W", "tram-2498627220": "39E", "tram-6233384588": "31E", "tram-2496629550": "68W", "tram-3112114534": "27E", "tram-3112114533": "70W", "tram-3112114535": "72W", "tram-3112111427": "23E", "tram-3112111426": "74W", "tram-3112114531": "76W", "tram-24358851": "WMT", "tram-3112114537": "WMT", "tram-24358842": "19E", "tram-3112114530": "78W", "tram-420051261": "80W", "tram-2494957339": "82W", "tram-1923609329": "100W", "tram-1923609298": "102W", "tram-1923609288": "104W", "tram-1923609213": "KTT", "tram-1923609311": "01E", "tram-2494957359": "17E", "tram-2559285914": "21E", "tram-3112114529": "25E", "tram-3112111428": "29E", "tram-2498627259": "41E", "tram-2498627238": "45E", "tram-293572259": "CBT", "tram-3005247194": "99E", "tram-984409308": "SKT", "tram-296293116": "NPT", "tram-3112415527": "67E",

    'tram-1923609366':'03E',
    'tram-1923609360':'98W',
    'tram-2156469183':'05E', 'tram-2156469182':'96W',
    'tram-2156469181':'07E', 'tram-2156469180':'92W',
    'tram-2494747896':'09E', 'tram-2494747895':'90W',
    'tram-293661658':'WST',
    'tram-2496629601':'33E',
    'tram-2496629587':'66W',
    'tram-2496629534':'35E', 'tram-601280766':'64W',
    'tram-2495743724':'37E', 'tram-2495743723':'62W',
    'tram-2300434310':'47E', 'tram-3112114536':'52W',
    'tram-2300434361':'49E', 'tram-2300434366':'50W',
    'tram-2300360770':'51E',
    'tram-2957737059':'105',
    'tram-2957737064':'106',
    'tram-3112111425':'109',
    'tram-982743784':'110',
    'tram-3112114532':'111',
    'tram-2007744664':'112',

    'tram-1623825582':'57E', 'tram-1898507959':'42W',
    'tram-1623825560':'55E', 'tram-1898507951':'44W',
    'tram-1898507940':'59E',
    'tram-1898507944':'40W',
    'tram-1898291240':'61E',
    'tram-1898291227':'38W',
    'tram-3112418734':'73E', 'tram-3112418733':'28W',
    'tram-3112418732':'71E', 'tram-3112418731':'30W',
    'tram-3005197214':'77E', 'tram-3005247190':'24W',
    'tram-3005197215':'75E', 'tram-2941505617':'26W',
    'tram-2941505392':'79E', 'tram-2941505389':'22W',
    'tram-3005247201':'93E',
    'tram-3005247191':'95E', 'tram-2978559566':'06W',
    'tram-3005247196':'04W',
    'tram-3005247192':'08W',
    'tram-3005247197':'91E', 'tram-3005247198':'10W',
    'tram-3112418729':'32W', 'tram-3112418730':'69E',

    'tram-2494957355':'11E','tram-2494957351':'88W','tram-2494747888':'13E','tram-2494957363':'86W',
    'tram-2494957347':'15E','tram-7618472531':'84W','tram-2300434248':'53E','tram-2300434263':'48W',
    'tram-1898508075':'46W','tram-5470724238':'107','tram-3112114538':'108',
    'tram-2978939692':'HVT','tram-292205443':'HVT','tram-2099848103':'63E','tram-2099848104':'36W',
    'tram-2099848102':'65E','tram-2099848101':'34W','tram-3005197213':'81E','tram-3005247189':'20W',
    'tram-2941505370':'83E','tram-3005197216':'85E','tram-3005247195':'16W',
    'tram-2941505318':'87E','tram-3005247193':'14W'
  };

  const newEast=new Set(['57E', '42W', '55E', '44W', '59E', '40W', '61E', '38W', '73E', '28W', '71E', '30W', '77E', '24W', '75E', '26W', '79E', '22W', '93E', '95E', '06W', '04W', '08W', '91E', '10W', '32W', '69E']);
  const newLinks=new Set(['03E', '98W', '05E', '96W', '07E', '92W', '09E', '90W', 'WST', '33E', '66W', '35E', '64W', '37E', '62W', '47E', '52W', '49E', '50W', '51E', '105', '106', '109', '110', '111', '112']);
  const remaining=new Set(["02W", "101E", "89E", "12W", "54W", "43E", "56W", "58W", "60W", "39E", "31E", "68W", "27E", "70W", "72W", "23E", "74W", "76W", "WMT", "19E", "78W", "80W", "82W", "100W", "102W", "104W", "KTT", "01E", "17E", "21E", "25E", "29E", "41E", "45E", "CBT", "99E", "SKT", "NPT", "67E"]);
  const tramPose=HarbourRail.point;
  function endIsland(){
    if(!ride)return;
    scene.classList.remove("tram-riding");ride.bar.remove();ride=null;sync();
  }
  function startIsland(){
    const request=scene.islandRequest;
    if(!request)return;
    delete scene.islandRequest;endIsland();
    const train=HarbourRail.trains.find(t=>t.plan.legs[0]===request.service);
    if(!train)return;
    const {plan}=train,stops=plan.phases.filter(p=>p.dwell);
    const bar=document.createElement('div');
    bar.style.cssText='position:absolute;bottom:12%;left:50%;transform:translateX(-50%);z-index:100;display:flex;gap:6px;max-width:96%;padding:6px;background:#113635ee;border-radius:12px;color:white;pointer-events:auto';
    bar.addEventListener('pointerdown',e=>e.stopPropagation());
    bar.id='island-ride';
    const lang=({'zh-HK':1,'zh-CN':2}[document.documentElement.lang]||0);
    const words=[
      ['Next','Arriving','Stopped','Terminus','Paused','Restart','Choose stop'],
      ['下一站','即將到站','已停站','終點站','已暫停','重新乘搭','選擇車站'],
      ['下一站','即将到站','已停站','终点站','已暂停','重新乘坐','选择车站']
    ][lang];
    const names=new Map(Object.values(HarbourTransitGuide.tramAtlas.stops).map(row=>[row[0],row[lang]]));
    names.set('Man Wa Lane',names.get('Man Wah Lane'));
    names.set('Western Market',['Western Market','西港城','西港城'][lang]);
    const terminal=name=>(names.get(name+' Terminus')||name).replace(/ Terminus$|總站$|总站$/u,'').trim();
    const info=document.createElement('div'),state=document.createElement('b'),place=document.createElement('span'),progress=document.createElement('small');
    info.className='island-status';info.setAttribute('role','status');info.setAttribute('aria-atomic','true');
    info.append(state,place,progress);bar.append(info);
    const show=(run,ended)=>{
      // A movement phase carries the destination stop's id, even on a curve.
      const i=ended?stops.length-1:stops.findIndex(s=>s.at>=run.phase.at-.00001);
      if(i<0)return;
      const at=run.phase.dwell||ended,approach=!at&&run.phase.end-run.d<=45;
      const label=ended?3:at?2:approach?1:0;
      const key=i+'/'+label+'/'+ride.paused;
      if(key===ride.display)return;
      ride.display=key;
      if(jump.selectedIndex!==i)jump.selectedIndex=i;
      info.dataset.phase=ended?'end':ride.paused?'pause':at?'stop':approach?'approach':'next';
      state.textContent=ride.paused&&!ended?words[4]+' · '+words[label]:words[label];
      place.textContent=jump.options[i].text;
      progress.textContent=(platformCode[stops[i].id]?platformCode[stops[i].id]+' · ':'')+(i+1)+' / '+stops.length;
      pause.textContent=ended?words[5]:request.labels[ride.paused?2:1];
    };

    const jump=document.createElement('select');
    jump.style.cssText='min-width:0;max-width:38vw;color:#133c37;background:white;border-radius:7px';
    stops.forEach((p,i)=>jump.add(new Option(names.get(p.station)||p.station,i)));
    jump.setAttribute('aria-label',words[6]);
    const route=document.createElement('select');
    route.style.cssText=jump.style.cssText;
    route.setAttribute('aria-label',request.routeLabel);
    const services=HarbourRail.services.filter(s=>s.mode==='tram');
    services.forEach((s,i)=>route.add(new Option(terminal(s.origin)+' → '+terminal(s.dest),i)));
    route.selectedIndex=services.indexOf(request.service);
    route.onchange=()=>{
      scene.islandRequest={...request,service:services[route.selectedIndex],index:0};
      sync();
    };
    const direction=document.createElement('label'),to=document.createElement('span');
    direction.className='island-direction';
    direction.title=route.selectedOptions[0].text;
    to.textContent='→ '+terminal(request.service.dest);
    to.setAttribute('aria-hidden','true');
    direction.append(route,to);
    bar.append(direction,jump);
    const button=(name,fn)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;
      b.style.cssText='white-space:nowrap;background:#f5edcc;color:#103a35;border-radius:6px;padding:5px 9px';
      bar.append(b);return b;
    };
    const pause=button(request.labels[1],()=>{
      if(ride.paused&&ride.time>=stops.at(-1).at){jump.selectedIndex=0;jump.onchange()}
      ride.paused=!ride.paused;ride.last=performance.now();
      refreshStatus();sync();
    });
    button(request.labels[3],endIsland);
    scene.append(bar);scene.classList.add("tram-riding");
    ride={bar,train,stops,jump,show,request,last:performance.now(),time:0,paused:false,pause};
    function refreshStatus(){
      show(HarbourRail.state(train,(ride.time-train.offset+plan.period)/3),ride.time>=stops.at(-1).at);
    }
    jump.onchange=()=>{
      const i=jump.selectedIndex;
      ride.display=null;ride.rate=undefined;
      ride.time=i===stops.length-1?stops[i].at:stops[i].until-(i===0?.35:5.6);ride.last=performance.now();refreshStatus();sync();
    };
    jump.selectedIndex=request.index;jump.onchange();
  }
  scene.addEventListener('islandride',()=>{if(active)sync()});
  for(const id of ['view-2d','view-first'])el(id)?.addEventListener('click',endIsland);
  function islandCamera(){
    startIsland();
    if(!ride)return;
    if(!selected?.tramGuide||map.onboard||scene.dataset.northPlace!==ride.request.key){endIsland();return}
    const {train,stops,jump}=ride,now=performance.now();
    if(!ride.paused){
      // Ease into bends before the front of the car reaches them.
      const pos=HarbourRail.state(train,(ride.time-train.offset+train.plan.period)/3);
      const angle=k=>tramPose(pos.phase.track,clamp(pos.d+k,0,pos.phase.track.length)).angle;
      // Look ahead along the wheelbase chord. Blend curvature across
      // the entry and exit instead of changing speed at a single sample.
      const bend=k=>{
        const a=angle(k+7)-angle(k-6);
        return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
      };
      const curve=(bend(-4)+2*bend(2)+2*bend(8)+bend(14))/6;
      const dt=Math.min(.12,(now-ride.last)/1000);
      // Ease the first and last metres without changing the rail timetable.
      const gap=Math.min(pos.d-pos.phase.start,pos.phase.end-pos.d);
      const u=clamp(gap/6,0,1);
      const target=(.72+.28*u*u*(3-2*u))/(1+3.15*curve);
      ride.rate=(ride.rate??target)+clamp(target-(ride.rate??target),-.19*dt,.13*dt);
      // Spend about five seconds at intermediate stops. The railway
      // acceleration ramp begins only after dwell has finished.
      const step=pos.phase.dwell?Math.min(pos.remain+1e-7,Math.min(.5,(now-ride.last)/1000)*2.8):dt*ride.rate;
      ride.time+=step;
    }
    ride.last=now;
    if(ride.time>=stops.at(-1).at){
      ride.time=stops.at(-1).at;ride.paused=true;

    }
    watch=(ride.time-train.offset+train.plan.period)/3;
    const run=HarbourRail.state(train,watch),track=run.phase.track,d=run.d;
    const p=tramPose(track,d),x=p.x*.022,z=p.z*.022;
    if(!ride.load||Math.hypot(p.x-ride.load.x,p.z-ride.load.z)>250){
      ride.load=p;HarbourOutdoors.loadDistrictsNear(p.x,p.z,1500,sync);
    }
    ride.show(run,ride.time>=stops.at(-1).at);
    const pitch=.095;
    return {target:[x,terrainHeight(x,z)+.102+.022*3.55,z],distance:0,
      c:-Math.sin(p.angle),s:Math.cos(p.angle),sp:Math.sin(pitch),cp:Math.cos(pitch),
      f:Math.max(W*.68,H*.74),centreY:.5,lowCamera:true};
  }
  function islandStreet(){
    const {train,stops}=ride,run=HarbourRail.state(train,watch),track=run.phase.track,d=run.d;
    const at=t=>{
      const p=tramPose(track,t),x=p.x*.022,z=p.z*.022;
      const base=local(x,z,p.angle,terrainHeight(x,z)+.101);
      return (u,v,h)=>base(.022*u,.022*v,.022*h);
    };
    const box=(P,u,v,h,w,b,l,color)=>block((i,j,k)=>P(i,j,k),u,v,h,w,b,l,color);
    // Fixed street furniture, independent of direction and stop spacing.
    const here=tramPose(track,d);
    const anchor=(east,south,a=0)=>{
      const x=east*.022,z=south*.022,frame=local(x,z,a,terrainHeight(x,z)+.101);
      return (u,v,h)=>frame(u*.022,v*.022,h*.022);
    };
    const near=(x,z,r)=>Math.hypot(here.x-x,here.z-z)<r;
    // Street references in sources.txt. Shared landmarks use map coordinates
    // so that the reverse journey sees the opposite side of the same structure.
    const spots=stops.filter(s=>platformCode[s.id]&&s.end>d-145&&s.end<d+365);
    const districtAt=t=>{
      let best=94,code='';
      for(const s of spots){
        const delta=Math.abs(s.end-t);
        if(delta<best){best=delta;code=platformCode[s.id]}
      }
      return code;
    };
    const tree=(P,v)=>{
      box(P,0,v,-1,.38,.38,6.7,'#6a5848');
      oval(P,0,v,5.7,3.4+.5*Math.cos(v*5),2.4,3+.8*Math.sin(v*5),'#466b47',7);
      oval(P,1.65,v-.4,7.6,2.5,1.8,2.3,'#71935b',6);
    };
    if(near(-1868,17230,215)){
      // Yee Wo Street circular footbridge with scalloped open sides.
      const B=anchor(-1868,17230,.33),tau=Math.PI*2;
      const pt=(i,r,h)=>B(r*Math.cos(tau*i/96),1.25+r*Math.sin(tau*i/96),h);
      for(let i=0;i<96;i++){
        const rim=(r,a,b,c,color)=>face([pt(i,r,a),pt(i+1,r,b),pt(i+1,r,b+c),pt(i,r,a+c)],color);
        for(const y of [6.85,10.54])face([pt(i,12,y),pt(i,15.2,y),pt(i+1,15.2,y),pt(i+1,12,y)],'#956e65');
        const arch=k=>6.97+3.34*Math.sin(Math.PI*(k%8)/8);
        for(const r of [12,15.2]){
          rim(r,6.48,6.48,.44,'#d19b89');rim(r,10.48,10.48,.32,'#e7b8aa');
          rim(r,7.77,7.77,.1,'#325756');rim(r,arch(i),arch(i+1),.41,'#f5c9b5');
          if(i%2===0){box((u,v,h)=>B(r*Math.cos(tau*i/96)+u,1.25+r*Math.sin(tau*i/96)+v,h),0,0,6.9,.08,.08,.9,'#365652')}
        }
      }
      for(const u of [-10.3,10.3])for(const v of [-7.7,10.2])box(B,u,v,-3,.94,.94,9.52,'#d1c2ae');
    }
    if(near(-1053,16174,195)){
      // Fortress Hill, alternating pale and green wall tiles below the stairs.
      const F=anchor(-1053,16174,-.85);
      for(let j=0;j<24;j++){
        const x=j-12,h=1+j*.43;
        box(F,x,12,-4,1.01,5,h+4,'#c8d8cf');
        for(let k=0;k<h;k++)face([F(x-.49,9.48,k),F(x+.49,9.48,k),F(x+.49,9.48,k+.98),F(x-.49,9.48,k+.98)],['#edf1df','#5b827e','#95b2af','#d4dace'][(j*3+k+(j%3)*k)%4]);
        box(F,x,10.9,h,1,2.85,.15,'#475655');
        face([F(x-.5,9.5,h+1),F(x+.5,9.5,h+1.43),F(x+.5,9.5,h+1.59),F(x-.5,9.5,h+1.16)],'#253f40');
        if(!(j%2))box(F,x,9.55,h,.08,.08,1.31,'#354748');
      }
      box(F,-16,12,-3,7,5,14,'#637f80');
      for(let j=0;j<4;j++)box(F,-16,9.39,2+j*2.5,7,.24,.22,'#d6dfdc');
    }
    if(near(-2084,18306,185)){
      const H=anchor(-2084,18306,2.69);
      box(H,2,10,-2,17,7,2.03,'#c9b69d');
      box(H,1,10,.03,4.5,3.3,3,'#206350');
      box(H,1,10,3,4.9,3.6,.19,'#d0d9cf');
      box(H,1,8.3,1.18,3.4,.12,1.28,'#f0e0ba');
      for(const x of [-.12,1,2.12])box(H,x,8.21,1.28,1.02,.08,1.09,'#396273');
      for(const x of [-1.29,3.29])box(H,x,9.68,.95,.07,1.46,1.5,'#e2eee2');
      tree(H,14);
    }
    if(near(555,16233,180)){
      const F=anchor(555,16233,1.28);
      // Covered pedestrian crossing on the King's Road approach.
      for(const v of [-6.8,9.2])box(F,22,v,-3,1.3,1.2,10,'#a19c8a');
      box(F,22,1,6.75,4,21,.6,'#b4afa3');
      box(F,22,1,10,4.3,21,.3,'#556a62');
      for(const x of [20,24]){
        box(F,x,1,7.35,.16,21,1,'#829390');
        for(let v=-9;v<12;v+=3)box(F,x,v,8.35,.13,.13,1.7,'#50645e');
      }
    }

    // Approximate street furniture anchored in local map metres. Bridge centres
    // sit midway between running rails, independently of the active service.
    const walk=(x,z,a,style)=>{
      if(!near(x,z,216))return;
      const F=anchor(x,z,a),cream=style===0?'#e4d5bb':'#dedfd6',edge=style===1?'#8c8273':'#929993';
      box(F,0,0,6.85,3.6,23,.58,edge);
      box(F,0,0,7.39,3.7,23,.24,cream);
      box(F,0,0,10.08,3.95,23,.21,cream);
      for(const u of [-1.78,1.78]){
        box(F,u,0,7.61,.12,23,.63,style===0?'#789ba8':'#8e999b');
        box(F,u,0,8.51,.08,23,.08,'#506664');
        for(let j=-5;j<=5;j++){
          const v=j*2.12;
          if(style===0){
            const rib=(y,Y)=>face([F(u,v,y),F(u,v+1.06,Y),F(u,v+1.06,Y+.19),F(u,v,y+.19)],cream);
            rib(7.59,9.88);
            face([F(u,v-1.06,9.88),F(u,v,7.59),F(u,v,7.78),F(u,v-1.06,10.07)],cream);
          }else{
            box(F,u,v,7.56,.22,.26,2.55,cream);
            for(const sign of [-1,1])face([F(u,v,9.54),F(u,v,10.07),F(u,v+sign*.54,10.07)],cream);
          }
        }
      }
      for(const side of [-1,1]){
        box(F,0,side*8.2,-3,1.25,1.03,10,edge);
        box(F,0,side*8.2,6.2,3.2,1.3,.68,cream);
      }
      if(style===2){
        for(let j=0;j<23;j++){
          box(F,2+j*.48,8.55,6.97-j*.31,.51,2.5,.49,'#a19c8f');
          for(const v of [7.31,9.79])box(F,2+j*.48,v,7.38-j*.31,.5,.1,1,'#768484');
        }
      }
    };
    walk(-1587,17147,-.62,0);
    walk(-733,16014,-.21,1);
    walk(-75,15869,-.21,2);
    // Look across the tracks as well as ahead, even where a stop is
    // served in one direction only. No new stops are added to the plan.
    const areas=[
      [-1696,17226,82,'shelter'],[-1551,17121,139,'park'],[-1378,16994,108,'gate'],
      [-1263,16881,85,'station'],[-1208,16688,68,'taxi'],[-1199,16632,68,'wing'],
      [-758,16019,102,'point'],[-395,15939,89,'shops'],[-98,15874,91,'skyway'],
      [72,15846,92,'village'],[314,15887,103,'glass'],[476,15994,83,'office'],
      [1712,16836,90,'estate'],[1779,16927,88,'taiOn'],[1873,17051,91,'civic'],
      [2055,17140,83,'clinic'],[2202,17239,78,'sun']
    ].filter(([x,z])=>near(x,z,350));
    const areaAt=p=>{
      let found='',min=Infinity;
      for(const [x,z,r,name] of areas){
        const q=(x-p.x)**2+(z-p.z)**2;
        if(q<min&&q<r*r){min=q;found=name}
      }
      return found;
    };
    const parkEdge=(P,v,seed,gate)=>{
      const side=Math.sign(v);
      box(P,0,v,-1,12,1,1.22,'#a9a28b');
      box(P,0,v+side*4,-1,12,8,1.05,'#779061');
      if(!gate){
        for(const h of [.54,1.54])box(P,0,v,h,12,.095,.085,'#36584a');
        for(let u=-6;u<6;u+=.75)box(P,u,v,.21,.065,.085,1.39,'#395148');
      }
      tree(P,v+side*(2+.26*seed));
      const tone=['#587548','#859e54','#456639','#6f8946'][seed%4];
      oval(P,-3,v+side*2.1,7.65+seed*.28,4.8,3.85,2.8,tone,7);
      oval(P,3,v+side*3.9,2.05,3.5,2,1.9,'#537345',6);
      if(gate){
        for(const u of [-4,4])box(P,u,v,0,.72,.72,2.5,'#bab7a1');
        box(P,-3,v,1.45,2,.19,.89,'#295d49');
      }
    };


    // Transverse structures stay in world space on both journeys.
    walk(-4111,17376,.32,2);
    walk(-4392,17217,.33,1);
    for(const [x,z,a,hill] of [[-2410,17261,-.37,false],[-7240,16397,.26,true]]){
      if(!near(x,z,215))continue;
      const F=anchor(x,z,a);
      const w=hill?4.5:9;
      const deck=(v,u,h)=>F(u+(hill?.014*v*v:0),v,h);
      for(let i=-10;i<10;i++){
        const quad=(a,y,b,z,tint)=>face([deck(i*2,a,y),deck(i*2,b,z),deck(i*2+2,b,z),deck(i*2+2,a,y)],tint);
        quad(-w,7.8,w,7.8,'#77736a');
        for(const side of [-1,1]){
          quad(side*w,7.8,side*w,8.86,'#a59e90');
          quad(side*w,8.86,side*w,9.54,'#ded9c9');
          quad(side*3,7.48,side*3,7.8,'#69635b');
        }
      }
      for(const v of [-6.65,6.65]){
        const u=hill?.014*v*v:0;
        box(F,u,v,-4,2.2,1.12,11.38,'#9e968a');
        box(F,u,v,6.86,w*1.7,1.28,.96,'#ada699');
        box(F,u,v,6,3.6,1.18,.91,'#aaa294');
      }
    }
    if(near(-7155,16397,165)){
      const F=anchor(-7155,16397,.24);
      box(F,6,-6,-1,2,14,2,'#999384');
      box(F,6,-6,1,2,14,1.4,'#547745');
      for(let j=-10;j<=0;j+=2)box(F,5,j,0,.11,.12,3,'#265349');
      box(F,5,-5,2.9,.14,10,.14,'#265349');
    }
    const terrace=(x,z,a,n,pink)=>{
      for(let k=0;k<n;k++){
        const P=anchor(x+k*11*Math.cos(a),z+k*11*Math.sin(a),a);
        const stone=(pink?['#cfaba9','#cec0ad','#d4b4af']:['#d9d4c6','#bdb7a9','#bd9891'])[k%3];
        const glass=['#415761','#53636a','#354f53'][k%3];
        if(pink){
          box(P,0,1.9,-.62,11,4,.65,'#d3c6b4');
          box(P,0,3.92,-.27,11,.16,.33,'#a99481');
          if(k%2===0){
            box(P,-2,1.9,3.69,.2,3.8,1.04,'#226043');
            for(let j=0;j<4;j++)box(P,-2.11,.78+j*.74,3.91,.07,.38,.51,'#efd998');
          }
        }
        box(P,0,-4,-4,10.98,8,24+k%3*3,stone);
        box(P,0,.08,.03,10.4,.23,3.25,'#233e42');
        for(const u of [-5,-2,2,5])box(P,u,.4,-.1,.42,1.1,3.8,stone);
        box(P,0,.7,3.26,10.99,2.4,.38,'#ded8c9');
        box(P,0,1.35,2.7,8.7,.21,.55,['#7e3b39','#135844','#bf8853'][k%3]);
        for(let j=0;j<5+k%3;j++){
          const y=4.2+j*3;
          box(P,0,.16,y-.28,11,.66,.18,stone);
          for(const u of [-3.6,0,3.6]){
            box(P,u,.09,y,3.05,.28,1.93,glass);
            for(const du of [-.78,.78])box(P,u+du,.25,y,.065,.09,1.93,'#c4ccca');
            if((j+k+u*5)%3===0){
              box(P,u,.46,y-.33,.99,.66,.61,'#dfd7c9');
              box(P,u,.81,y-.22,.75,.06,.4,'#657173');
            }
          }
        }
      }
    };
    const shelter=(P,west)=>{
      const paint=west?'#803347':'#4c5150';
      for(const u of [-9,-5,-1]){
        box(P,u,-2.77,.1,.23,.31,2.91,paint);
        box(P,u,-2.28,2.84,.28,1.64,.17,paint);
      }
      box(P,-5,-2.2,3,10.8,1.83,.15,west?'#bac7c3':'#b6afa0');
      box(P,-5,-1.32,2.76,10.8,.13,west?.64:.26,paint);
      for(const u of [-8,-4])box(P,u,-2.14,2.77,1.4,.23,.08,'#fff2c8');
      if(!west){
        for(let j=0;j<22;j++)box(P,-10+j*.43,-3,.13,.045,.05,1,'#444d4e');
        box(P,-10.6,-2.35,.1,.15,.52,.91,'#e5ac24');
        box(P,-10.71,-2.35,.8,.08,.45,.45,'#265a91');
        box(P,-10.77,-2.35,.97,.045,.32,.07,'#fffbe9');
      }
    };
    if(near(-7840,16820,310)){
      terrace(-7935,16824,-.183,14,false);
      terrace(-7781,16819,Math.PI-.19,10,false);
    }
    if(near(-5534,16423,245)){
      terrace(-5594,16422,Math.PI/2+.23,4,false);

    }
    // Fill the space below the raised tramway with paving at the same
    // local grade. Keep it below both the rail deck and the road surface.
    const paving=(x,z,w,h,c)=>{
      const corner=(u,v)=>anchor(u,v)(0,0,-.38);
      for(let i=x;i<x+w;i+=6)for(let j=z;j<z+h;j+=6)
        face([corner(i,j),corner(i+6,j),corner(i+6,j+6),corner(i,j+6)],c);
    };
    if(near(-5534,16423,205))paving(-5580,16404,90,48,'#898680');
    const loop=near(2648,17434,270);
    if(loop){
      paving(2606,17398,78,78,'#bea997');
      terrace(2677,17390,Math.PI/2,7,true);
      terrace(2610,17401,.02,7,true);
      terrace(2607,17472,-1.11,5,true);
      // Paved inner island, green booth and circular planting tubs.
      const B=anchor(2648,17434,-1.15);
      for(let j=0;j<24;j++){
        const rim=i=>B(10*Math.cos(i*Math.PI/12),7*Math.sin(i*Math.PI/12),.09);
        face([B(0,0,.09),rim(j),rim(j+1)],j%2?'#c59372':'#c99777');
      }
      box(B,0,0,.06,4,2.7,2.68,'#18564a');
      box(B,0,0,2.71,4.7,3.38,.24,'#267563');
      box(B,0,0,1.28,4.08,2.8,1.12,'#233a3b');
      for(const u of [-1.95,-.7,.7,1.95])box(B,u,0,1.25,.09,2.85,1.21,'#5c9181');
      for(const [u,v] of [[-7,0],[-4,3],[0,4.7],[4,3],[6,-2],[-4,-3]]){
        oval(B,u,v,.29,1.09,1.09,.32,'#cabb9e',10);
        oval(B,u,v,.86,.94,.93,.73,'#42633e',9);
      }
    }
    // Continue the draped street beyond the passenger service boundary.
    const link=near(2648,17434,180)?'Shau Kei Wan':near(-5534,16423,185)?'Western Market':null;
    const wire=(a,b)=>{
      const top=q=>[q[0],q[1]+.00115,q[2]];
      face([a,b,top(b),top(a)],'#30383b');
      face([a,b,[b[0]+.00065,b[1],b[2]+.00065],[a[0]+.00065,a[1],a[2]+.00065]],'#30383b');
    };
    if(link){
      const other=HarbourRail.services.find(s=>s.mode==='tram'&&s.track!==track&&
        (train.plan.legs[0].dest===link?s.origin===link:train.plan.legs[0].origin===link&&s.dest===link));
      if(other){
        const start=other.origin===link?0:other.track.length-114;
        let prev;
        for(let i=0;i<=114;i++){
          const p=tramPose(other.track,start+i),Q=anchor(p.x,p.z,p.angle);
          if(prev){
            face([prev(0,-5,-.27),prev(0,5,-.27),Q(0,5,-.27),Q(0,-5,-.27)],'#73787a');
            wire(prev(0,0,5.65),Q(0,0,5.65));
          }
          prev=Q;
        }
      }
    }

    // Illustrative street cross-section. Existing district buildings and
    // traffic remain in place. Omit raised kerbs across tight junctions.
    let last,edges;
    for(let t=Math.max(0,Math.floor(d/4)*4-12);t<=Math.min(track.length,d+244);t+=1){
      const P=at(t),p=tramPose(track,t);
      // Only the eastbound terminus approach uses the market street.
      const market=p.x>-795&&p.x< -610&&Math.abs(p.z-(15958-(p.x+800)*.22))<9;
      const central=p.x>-5400&&p.x< -4480&&p.z>16370&&p.z<17230;
      const johnston=p.x>-3540&&p.x< -2940&&p.z>17460&&p.z<17640;
      const eastLoop=Math.hypot(p.x-2648,p.z-17434);
      const junction=eastLoop<47||Math.hypot(p.x+5534,p.z-16423)<66;
      const taper=clamp(Math.min(p.x+795,-610-p.x)/17,0,1)*(market?1:0);
      const nextEdges=[-5.2+.85*taper,8.1-3.75*taper];
      if(last){
        const strip=(a,b,h,color)=>face([last(0,a,h),last(0,b,h),P(0,b,h),P(0,a,h)],color);
        strip(-5.2,8.1,-.23,market?'#89837c':'#72787a');
        strip(-.93,.93,-.12,market?'#aa9e91':'#858887');
        for(const v of [-.73,.73])strip(v-.05,v+.05,-.08,'#535453');
        if(!junction&&t%8<4)for(const v of [-1.7,4.9-3.2*taper])strip(v,v+.11,-.19,'#e5e0cf');
        for(const side of [-1,1]){
          if(eastLoop<47)continue;
          const key=side<0?0:1,edge=nextEdges[key],old=edges[key];
          const kerb=(a,b,h,color)=>face([last(0,old+a,h),last(0,old+b,h),P(0,edge+b,h),P(0,edge+a,h)],color);
          kerb(0,side*3.5,-.12,central?'#bbb7b0':'#c0b7aa');
          face([last(0,old,-.32),P(0,edge,-.32),P(0,edge,-.08),last(0,old,-.08)],'#a8a396');
          kerb(0,side*.18,-.08,'#e3ded0');
          if(!market)kerb(-side*.19,-side*.10,-.18,'#f1be45');
        }
      }
      last=P;edges=nextEdges;
      if(junction||eastLoop<74||(p.x>-7940&&p.x< -7760))continue;
      if(t% (market?6:12)||t>d+144||Math.abs(Math.sin(p.angle-tramPose(track,t+9).angle))>.09)continue;
      const candidate=districtAt(t);
      const code=candidate==='18W'||remaining.has(candidate)||newEast.has(candidate)||newLinks.has(candidate)?'':candidate;
      if(newLinks.has(candidate)){
        const c=candidate,seed=Math.abs(Math.floor((p.x*.73+p.z*.33)/8))%7;
        const hill=['07E','92W','WST'].includes(c),praya=['03E','98W'].includes(c);
        const offices=['33E','66W','35E','64W','37E','62W'].includes(c);
        const mall=c==='51E',gold=c==='05E'||c==='96W',whitty=c==='09E'||c==='90W';
        const northSide=Math.cos(p.angle)>0?-1:1;
        for(const side of [-1,1]){
          const v=side<0?8:10.9,north=side===northSide;
          const part=(u,r,y,w,b,h,color)=>box(P,u,side*(v+r),y,w,b,h,color);
          const pane=(u,y,w,h,r,color)=>face([P(u,side*(v+r),y),P(u+w,side*(v+r),y),P(u+w,side*(v+r),y+h),P(u,side*(v+r),y+h)],color);
          if(hill&&Math.hypot(p.x+7170,p.z-16408)<34)continue;
          if((c==='109'&&side<0)||c==='110'||(c==='111'&&side>0)||(whitty&&north)){
            parkEdge(P,side*(v+.9),seed,false);
            if(c==='109'){
              part(0,6,-1,12,6,2,'#6b8651');
              for(let i=-5;i<=5;i+=2)part(i,5+Math.cos(i),1,.73,.36,1.12+.4*Math.sin(i),'#a39e8c');
            }
            if(whitty)part(0,-1.12,-.18,12,2,.24,'#b88465');
            if(c==='111'||c==='110')tree(P,side*(v-.65));
            continue;
          }
          const color=offices?['#73919d','#405e70','#506d80'][seed%3]:mall?'#efece5':gold?'#bb8b78':praya?'#dbcba9':['#c6b9aa','#bbaca2','#d6d4cc','#b5b9be'][seed%4];
          const height=offices?28:mall?17:10+seed;
          part(0,3,-4,12,6,height+4,color);
          pane(-5.7,.12,11.4,3.24,-.06,offices?'#253946':'#423c39');
          for(let i=-5;i<=5;i+=2)part(i,-.13,0,.11,.16,3.4,'#c4c2b4');
          if(offices){
            for(let j=4;j<28;j+=3)pane(-6,j,12,.43,-.07,'#b6c3c5');
            for(let j=-6;j<6;j+=2)pane(j,4,.18,24,-.1,'#c7cfce');
            part(0,-1,3.55,12,2.1,.49,'#b8b4a7');
            if(c==='66W'||(c==='33E'&&north))tree(P,side*(v-1.3));
            if((c==='35E'||c==='64W')&&!north)part(0,-.45,4.1,12,.8,2.2,'#48494e');
          }else{
            for(let y=4.8;y<height-1;y+=3){
              if(mall)pane(-6,y,12,1.23,-.06,'#384d60');
              else for(let j=-5;j<=4;j+=3){
                pane(j,y,2.16,1.75,-.07,'#52616a');
                pane(j+1,y,.1,1.75,-.1,'#d3cabe');
                if((seed+j)%3===0)part(j+.36,-.28,y,.82,.55,.54,'#d5cfc1');
              }
            }
            for(let j=0;j<2;j++){
              const ink=gold?'#daa247':praya?'#224369':c==='105'?'#393636':['#a34438','#207667','#c47d39','#36557e','#7d3341'][(seed+j)%5];
              part(j*6-3,-.52,3.25,5.94,1.1,1.14,ink);
              pane(j*6-5,3.61,3.4,.22,-1.1,'#f2e4c0');
              if(c==='112'||c==='47E'||c==='52W'||mall)part(j*6-5,-1.2,5,1.04,2.5,2.1,ink);
            }
            if(praya&&!north&&seed%2)tree(P,side*(v-1.48));
          }
          if(gold||c==='112'||offices||c==='49E'||c==='50W'){
            part(0,-2.09,.91,11.8,.08,.09,'#8b9591');
            for(let i=-5;i<6;i+=2)part(i,-2.09,-.1,.07,.08,1.05,'#838d8b');
          }
        }
        continue;
      }
      if(candidate==='18W'){
        // King's Road block frontage, westbound. Keep the opposite track clear.
        for(const side of [-1,1]){
          const offset=side<0?8.1:11.3;
          const part=(u,r,y,w,b,h,col)=>box(P,u,side*(offset+r),y,w,b,h,col);
          const panel=(x,r,y,w,h,col)=>face([P(x,side*(offset+r),y),P(x+w,side*(offset+r),y),P(x+w,side*(offset+r),y+h),P(x,side*(offset+r),y+h)],col);
          if(side>0){
            if(t%48===0)tree(P,side*9.6);
            part(0,3,-3,12,6,21,'#b5aca3');
            for(let j=0;j<5;j++)panel(-6,-.06,1+j*3.4,12,2.3,'#49606b');
            part(0,-.54,3.4,12,1.28,.42,'#e7dac8');
            continue;
          }
          part(0,3,-4,12,6,27,'#c9c7be');
          for(let row=0;row<6;row++){
            const y=4.1+row*3;
            panel(-6,-.05,y,12,1.94,row%2?'#565d5f':'#545860');
            part(0,-.3,y-.25,12,.7,.26,'#e2ddd4');
            for(let j=-5;j<=5;j+=2){
              panel(j,-.11,y,.21,1.95,'#dedad1');
              if((j+row+t/12)%3===0)part(j+.51,-.46,y+.06,.82,.76,.61,'#aaa99e');
            }
          }
          panel(-6,-.08,.08,12,3.2,'#333b3f');
          for(let j=-4;j<=4;j+=4){
            part(j,-.73,2.97,3.92,1.58,.91,['#a74b36','#697e6c','#d5be95','#3c576c'][Math.abs(t/12+j/4)%4]);
            panel(j-1.52,-1.55,3.28,2.94,.2,'#fff5d4');
            part(j-1.92,-.14,0,.23,.4,3,'#d3cabc');
          }
        }
        continue;
      }
      const area=market?'':areaAt(p);
      if(area&&!code){
        const east=Math.cos(p.angle-(p.x< -1100?-.85:p.x>400?.84:0))>0;
        const seed=Math.abs(Math.floor((p.x*.73+p.z*.33)/8))%7;
        const besidePark=area==='park'||area==='gate';
        for(const side of [-1,1]){
          const north=side===(east?-1:1),v=side<0?7.8:10.65;
          if(north&&besidePark){
            parkEdge(P,side*(v+.9),seed,area==='gate'&&Math.abs(p.x+1378)<13);
            continue;
          }
          if(area==='skyway'&&Math.abs(p.x+70)<12&&!north)continue;
          if(area==='skyway'&&north&&p.x>-114&&p.x< -69){parkEdge(P,side*(v+1.4),seed,false);continue}
          const place=(u,r,h,w,b,l,c)=>box(P,u,side*(v+r),h,w,b,l,c);
          const sheet=(x,y,w,h,r,c)=>face([P(x,side*(v+r),y),P(x+w,side*(v+r),y),P(x+w,side*(v+r),y+h),P(x,side*(v+r),y+h)],c);
          const estate=(area==='estate'||area==='taiOn')&&north;
          const civic=area==='civic'&&!north&&Math.hypot(p.x-1873,p.z-17051)<36,metro=area==='station'&&!north&&Math.hypot(p.x+1263,p.z-16881)<30;
          const glass=(area==='glass'&&!north&&Math.abs(p.x-314)<49)||(area==='office'&&north);
          if(civic||metro){
            // Faceted fins of the civic building and the dark station base.
            const height=civic?15:8;
            place(0,3,-4,12,6,height+4,civic?'#696661':'#3f454b');
            sheet(-4.8,.1,9.6,3.48,-.03,'#263640');
            for(let i=-4;i<=4;i+=2)place(i,-.11,.08,.12,.19,3.46,'#a6a59e');
            if(civic){
              for(let i=0;i<12;i++){
                const u=i-6;
                for(let j=0;j<3;j++){
                  const y=3.65+j*3.75;
                  face([P(u,side*(v-.15),y),P(u+.76,side*(v-.15),y),P(u+1,side*(v-.15),y+3.6),P(u+.24,side*(v-.15),y+3.6)],['#c7bfb0','#928e88','#ddd4c7','#aba7a4'][(i+j*3)%4]);
                }
              }
              for(let j=0;j<4;j++)sheet(-5+j*2.5,.55,2,2.2,-.2,['#b44e53','#ab802e','#45838a','#927385'][j]);
            }else{
              place(0,-.92,3.45,11.96,2,.37,'#8e9694');
              sheet(-4,3.98,6.2,1.02,-.16,'#f1e9df');
              sheet(-3.8,4.08,1.24,.82,-.18,'#be3f43');
              sheet(-2.2,4.36,3.95,.21,-.18,'#2c4956');
            }
            continue;
          }
          if(glass){
            const office=area==='office';
            place(0,3,-4,11.95,6,office?32:20,office?'#3c596c':'#726d61');
            for(let k=0;k<6;k++){
              sheet(-5.87+k*1.97,.1,1.88,office?25:10,-.08,office?'#486779':k%2?'#8c8170':'#b6a17a');
              place(-5.91+1.97*k,-.2,.05,.11,.3,office?25:14,'#bfbbb2');
            }
            for(let h=3;h<=(office?25:10);h+=3.5)place(0,-.28,h,12,.29,.11,'#586064');
            place(0,-1,3.1,11.9,1.87,.22,'#c7c4b5');
            if(!office)for(let j=0;j<17;j++)place(j*.7-5.6,-.23,10,.14,.5,6,'#d4ccbd');
            if(office&&seed%3===0)tree(P,side*(v-1.7));
            continue;
          }
          const green=area==='village'&&north,ochre=area==='shops',busy=area==='sun'||area==='point',lane=area==='shelter';
          if(seed===4&&north&&!estate&&!green&&area!=='skyway'){
            tree(P,side*(v+.4));
            continue;
          }
          const levels=estate?11:lane?3:busy?7:5+seed%3;
          const trim=estate?'#e6d7ac':green?'#416a60':ochre?'#e2bf74':area==='wing'?'#e9d99e':lane?'#ada08a':['#d8d4c5','#b89583','#aab7b0','#dbcec0'][(seed+(north?0:2))%4];
          place(0,2.96,-4,11.91,5.92,8+levels*2.95,estate?'#b2a999':green?'#e7e0cd':trim);
          for(let j=0;j<levels;j++){
            const y=4.09+j*2.95;
            sheet(-5.68,y,11.36,1.89,-.045,estate?'#565e62':green?'#758486':'#475f6a');
            for(let k=0;k<12;k+=1.5)sheet(-5.72+k,y,.09,1.89,-.069,'#cfcdc2');
            if(!estate)place(0,-.18,y+1.94,11.9,.36,.13,green?'#477064':trim);
            for(let k=-4;k<=4;k+=4)if((k+seed+j)%3===0)place(k,-.31,y+.06,.89,.48,.55,'#dfded6');
          }
          for(let u=-5.72;u<6;u+=estate?3.84:5.72)place(u,-.23,3.82,estate?.49:.24,.47,levels*2.95,trim);
          if(area==='taxi'&&north&&Math.abs(p.z-16688)<13){place(0,-1.18,3.48,11.85,2.68,.44,'#484b4e');place(2,-1.97,1.2,.1,.1,1.7,'#767873');place(2,-1.97,2.51,.12,1.14,.52,'#217052')}
          const colours=area==='clinic'&&Math.abs(p.x-2055)<25?['#246859','#eeebe2','#418676']:green?['#ce9c34','#2f7862','#923826']:['#8b3c3d','#2b6868','#b8733f','#4e4764','#923548'];
          for(let j=0;j<3;j++){
            const u=j*4-4,c=colours[(seed+j)%colours.length];
            sheet(u-1.88,.05,3.76,3.45,-.07,(j+seed)%3?'#30454a':'#68513c');
            place(u,-.33,3,3.93,.67,.79,c);
            place(u,-.83,2.86,3.9,1.74,.18,green?c:'#e0cba7');
            for(let k=0;k<4;k++)sheet(u-1.27+k*.73,3.28,.38,.24,-.69,'#f4e1b9');
            sheet(u-1.73,2.36,3.46,.12,-.11,'#ffe7af');
            if((busy||green)&&j===seed%3){
              place(u,-.74,.13,2.62,1,.94,'#997b57');
              for(let k=0;k<3;k++)place(u-.8+k*.8,-.72,1.08,.74,.78,.22,['#d99f4b','#afd092','#dda982'][k]);
            }
          }
          if((busy||ochre||area==='wing')&&seed%2===0){
            place(3,-1.4,4.22,.21,2.46,3.91,ochre?'#983443':'#286358');
            for(let j=0;j<4;j++)for(const a of [2.88,3.12])place(a,-1.46,4.64+j*.88,.06,1.05,.39,'#f6e6c3');
          }
        }
        continue;
      }

      if(code){
        const valley=['107','108','HVT'].includes(code),bay=['53E','48W','46W'].includes(code);
        const west=['11E','88W','13E','86W','15E','84W'].includes(code);
        const hill=['65E','34W'].includes(code),bank=['63E','36W'].includes(code);
        const mall=['87E','14W'].includes(code),east=code.endsWith('E');
        const seed=Math.floor(t/12)%7;
        for(const side of [-1,1]){
          const v=side<0?7.6:10.5,land=side===(east?1:-1);
          const bayBox=(u,b,y,w,l,h,c)=>box(P,u,side*(v+b),y,w,l,h,c);
          if(hill&&land&&Math.hypot(p.x+1053,p.z-16174)<29)continue;
          if(valley&&side===1){
            bayBox(0,0,-1,12,.34,2.75,code==='107'?'#ae6149':'#526d59');
            for(const u of [-5,0,5])bayBox(u,-.2,0,.35,.3,2,'#e3ddca');
            if(Math.hypot(p.x+2084,p.z-18306)>11)tree(P,side*(v+2+seed*.18));
            continue;
          }
          if(mall&&land&&p.x<1185){
            bayBox(0,1,-3,12,2,9,'#938a77');
            for(let j=-5;j<=5;j+=2)bayBox(j,0,0,1.95,.66,4+Math.cos(j+seed),'#797868');
            bayBox(0,0,5.55,12,.66,.55,'#c2bcae');tree(P,side*(v+2));
            continue;
          }
          const retail=bay||mall,levels=retail?3:valley?5:west?4:6;
          const palette=retail?['#ebe5da','#6a7173','#cbc5b9']:west?['#ceb994','#b2b1a3','#e1dac5']:valley?['#cd9785','#ded4cb','#ceb595']:['#cecbc3','#adc0c1','#c6b59d'];
          const hue=palette[(seed+(side===1?1:0))%3],glazing=retail?'#284252':'#536877';
          bayBox(0,2.8,-4,11.83,5.6,8+levels*3.05,hue);
          for(let j=0;j<levels;j++){
            const h=4+j*3.05;
            bayBox(0,-.07,h+.32,11.3,.22,2.03,glazing);
            for(let k=-5;k<=5;k+=retail?2:2.5)bayBox(k,-.21,h+.3,.1,.19,2.1,hue);
            bayBox(0,-.22,h+2.49,11.85,.54,.24,hue);
            if(!retail)for(let k=-4;k<=4;k+=4)if((j+k+seed)%3!==0)bayBox(k,-.45,h+.14,.93,.64,.51,'#d5d2c6');
          }
          const paint=bank?'#b52b37':mall?'#a52463':west?['#993a31','#bf8e45','#21594d'][seed%3]:['#445464','#a23e36','#265979'][seed%3];
          bayBox(0,-.2,.05,11.4,.44,3.31,'#203e49');
          for(const u of [-5.5,-2.75,0,2.75,5.5])bayBox(u,-.47,0,.16,.28,3.35,'#e8e1ce');
          bayBox(0,-.63,3.21,11.76,.46,.72,paint);
          bayBox(0,-.85,3.02,11.78,1.41,.18,retail?'#333e43':'#ddcaa6');
          if((seed+side)%3===0){
            for(const u of [-4,-1.4,1.4,4]){
              bayBox(u,-.51,1.99,2.24,.06,.13,'#f0ce94');
              bayBox(u,-.51,.45,2.12,.08,.67,seed%2?'#885945':'#627c80');
            }
          }else{
            for(let j=0;j<5;j++)bayBox((j-2)*.85,-.88,3.42,.55,.08,.23,'#ffe4b6');
          }
          if(retail&&(seed+side)%3!==0){
            const poster=mall?'#bb437a':['#736283','#b6593e','#2d837f'][seed%3];
            bayBox(0,-.63,4,8,.23,7.6,'#ece6d6');
            bayBox(0,-.8,4.2,7.6,.13,7.2,poster);
            if(seed%2){
              bayBox(-1.7,-.91,4.85,2.8,.08,5.86,'#e5cdaf');
              for(let j=0;j<3;j++)bayBox(1.55,-.93,7.2+j,2.6-j*.55,.1,.2,'#fff2cb');
            }else{
              bayBox(0,-.92,7.15,6,.1,2.56,'#303e53');
              for(let j=0;j<4;j++)bayBox(-2.1+j*1.4,-1,8,.82,.1,.83,'#e7d7a7');
            }
          }else if(west||bank||code==='83E'){
            bayBox(3,-1.33,4,.3,2.53,2.23,paint);
            for(const x of [2.82,3.18])for(const h of [4.4,5.1,5.8])bayBox(x,-1.46,h,.08,1.7,.15,'#ffe7b2');
            if(west)for(let k=-4;k<5;k+=2){
              bayBox(k,-1,.05,1.85,.75,.68,'#94653a');
              bayBox(k,-1,.74,1.68,.63,.21,k%4?'#d7a360':'#e5d5a6');
            }
          }
        }
        continue;
      }

      if(market||central||johnston||remaining.has(candidate)){
        for(const side of [-1,1]){
          const seed=(Math.floor(t/6)*37+(side>0?17:8))%101;
          if(!market&&seed%6===0)continue;
          const v=(market?5.7:side<0?7.7:10.5)+.29*(seed%4);
          const bay=(u,setback,y,w,b,h,c)=>box(P,u,side*(v+setback),y,w,b,h,c);
          const width=market?5.84:11.7;
          const color=['#a23b30','#236253','#2e5476','#bc7338','#74324c'][seed%5];
          const stone=central?['#c1b6a9','#b3afa5','#999c9b'][seed%3]:['#d6bb9e','#c29c89','#a3b5b3','#cbbfae'][seed%4];
          bay(0,3,-5,width,6,central?14+(seed%3)*3:15,stone);
          bay(0,-.08,.05,width-.3,.17,3.14,central?'#18354e':'#33494f');
          for(let u=-width/2+.18;u<width/2;u+=central?2.85:1.8){
            bay(u,-.22,0,central?.42:.08,.34,central?7.5:3.3,central?stone:'#d2c8ac');
          }
          for(let floor=0;floor<(central?1+seed%3:2);floor++){
            const y=4.1+floor*3.15;
            bay(0,-.17,y-.22,width,.54,.2,'#e0d6c5');
            const n=market?3:4;
            for(let j=0;j<n;j++){
              const u=(j+.5-n/2)*width/n;
              bay(u,-.06,y+.14,width/n*(central?.64:.84),.18,2.25,central?'#233844':'#516673');
              bay(u,-.19,y+.14,.08,.12,2.25,'#a8aca7');
              if(!central&&(j+seed+floor)%2){
                bay(u,-.45,y-.15,.84,.57,.53,'#d1cdc2');
                bay(u,-.75,y-.08,.6,.06,.36,'#737875');
              }
            }
          }
          if(central&&seed%3===0){
            bay(0,-.42,.16,width-.35,.13,5.1,'#364e61');
            for(let j=-3;j<=3;j++)bay(j*1.6,-.53,.16,.08,.12,5.1,'#b1babb');
            bay(0,-.56,2.83,width-.28,.12,.13,'#b1babb');
          }
          if(remaining.has(candidate)){
            const c=candidate;
            const steelGrid=c==='31E'||c==='68W',pedder=c==='27E'||c==='70W';
            const east=['02W','101E','12W','89E','99E'].includes(c);
            const west=['19E','78W','17E','80W','82W','100W','104W'].includes(c);
            const mirror=Math.cos(p.angle)>0?1:-1;
            if(steelGrid&&side===mirror){
              bay(0,-.57,0,12,1,16,'#324955');
              for(let j=0;j<5;j++){
                bay(0,-1.14,3.8+j*2.65,12,.24,.23,'#97aab0');
                for(let k=-5;k<=5;k+=2)bay(k,-1.22,3.8+j*2.65,.13,.12,2.6,'#81989e');
              }
              for(const k of [-5.4,5.4]){
                bay(k,-1.45,0,.8,.95,17,'#ccceca');
                for(let j=0;j<3;j++)bay(k,-1.65,4+j*4,1.32,1.13,.65,'#a2a8a4');
              }
              bay(0,-1.6,4,12,.92,.61,'#dfdcd0');
              bay(0,-1.7,10,12,.9,.62,'#dad9cd');
              continue;
            }
            if(c==='72W'||c==='39E'||c==='21E'||pedder){
              const tint=pedder?'#475c6c':'#577482';
              for(let k=-2;k<=2;k++){
                const r=c==='72W'?1.4-.21*k*k:.86;
                bay(k*2.36,-r,3.5,2.37,.55,5.25,tint);
                bay(k*2.36,-r-.29,3.5,.11,.14,5.25,'#b7c2c4');
                for(const y of [3.3,6.1,8.7])bay(k*2.36,-r,y,2.4,1,.32,'#cbcdca');
              }
              if(pedder)bay(0,-.64,.04,11.85,1,3.24,'#252b30');
              continue;
            }
            if(c==='29E'||c==='25E'||c==='23E'||c==='74W'||c==='76W'){
              const dark=c==='29E'||c==='76W';
              bay(0,-.58,3.18,12,1.26,1.53,dark?'#29282a':'#e1d9c6');
              for(let j=-4;j<=4;j+=2)bay(j,-1.23,3.81,1.36,.1,.23,dark?'#f7e7ba':'#537786');
              for(let j=-5;j<6;j+=2)bay(j,-.4,4.72,.42,.76,9,'#dedbd3');
              continue;
            }
            if(c==='43E'||c==='56W'){
              bay(0,-1,4.35,12,2,.44,'#457068');
              bay(0,-1,7.16,12,2,.31,'#46746d');
              for(let k=-6;k<6;k+=3){
                const R=(x,y)=>P(x,side*(v-2),y);
                face([R(k,4.75),R(k+.32,4.75),R(k+3,7.18),R(k+2.68,7.18)],'#618a7d');
                face([R(k,7.18),R(k+.32,7.18),R(k+3,4.75),R(k+2.68,4.75)],'#618a7d');
              }
            }
            if(east||west||c==='58W'||c==='54W'||c==='41E'){
              const paint=c==='82W'?'#b97452':east?'#e0c9ad':c==='58W'?'#ac927b':c==='54W'?'#cb786c':'#dab6a2';
              for(let row=0;row<3;row++){
                const h=4.3+row*3.15;
                bay(0,-.39,h,11.99,.64,2.9,paint);
                for(let k=-4;k<=4;k+=2){
                  bay(k,-.76,h+.21,1.56,.15,1.98,'#465963');
                  if((seed+k+row)%3===0)bay(k,-1,h+.15,.84,.58,.53,'#d4cdbb');
                }
                if(c==='58W'||east)bay(0,-.85,h-.13,12,.68,.34,'#e6ded0');
              }
              if(c==='99E'||c==='54W'||c==='17E')bay(-4,-1.37,4,.32,2.62,3.7,'#ad3534');
            }
            if(c==='60W'||market){
              for(const u of [-1.3,1.3]){
                bay(u,-1.79,1.03,1.65,.84,.35,'#ad8246');
                for(let k=0;k<4;k++)bay(u-.55+k*.36,-1.89,1.38,.32,.47,.24,['#ce6337','#9db33c','#efb840','#65925b'][k]);
              }
            }
          }

          if(central){
            bay(0,-.7,3.37,width,1.85,.26,'#5e6768');
            bay(0,-.35,3.17,width,.35,.11,'#edddbc');
            for(const u of [-4,4])bay(u,-.35,.03,.6,.8,3.27,'#6e655d');
            continue;
          }
          if(johnston&&seed%4===1){
            bay(0,-.52,3.11,width,1.28,.5,color);
            for(let j=-2;j<=2;j++)bay(j*1.65,-.56,1.27,1.46,.16,1.26,'#b49d76');
            continue;
          }
          const reach=market?2.1+.25*(seed%4):1.2+.23*(seed%3);
          bay(0,-.17,3.1,width-.15,.45,.76,color);
          bay(0,-.88,2.82,width-.2,1.58,.09,'#ffedb5');
          for(let j=0;j<3;j++)bay(0,-.45-(reach-.45)*(j+.5)/3,3.14-j*.19,width-.15,(reach-.45)/3+.03,.2,color);
          bay(0,-reach,2.48,width-.15,.12,.31,color);
          if(seed%3===1||johnston&&seed%5===0){
            bay(-1.8,-1.31,3.66,.22,2.55,1.38,color);
            for(let j=0;j<4;j++)bay(-1.93,-.58-j*.49,3.98,.05,.31,.69,'#ffe5a2');
          }
          if(market&&seed%5!==0){
            for(const u of [-2.55,2.55])bay(u,-2.26,-.12,.07,.07,2.88,'#586353');
            bay(0,-1.68,-.15,4.66,1.12,.91,'#695342');
            for(let j=0;j<5;j++){
              const u=(j-2)*.88;
              bay(u,-1.72,.75,.84,1,.23,seed%2?'#ae8950':'#586554');
              bay(u,-1.73,.98,.76,.81,.15,['#d6893e','#799348','#aa4533','#cdbc60'][(seed+j)%4]);
            }
          }
        }
        continue;
      }

      const business=p.x>-6000&&p.x< -3500;
      const shade=['#a23c32','#246453','#23597c','#bc7338','#76364c'][(t/12)%5];
      const side=t%24?1:-1,v=side<0?-8:11;
      if(!stops.some(s=>Math.abs(s.end-t)<55))continue;
      const floors=business?2:2+(t/12)%3;
      const finish=business?'#ada9a1':['#cfb585','#c08c77','#d5cab7','#9eafa8'][(t/12)%4];
      box(P,0,v+side*3.45,-5,10,8,8.85+floors*3,finish);
      for(let f=0;f<floors;f++){
        const bottom=3.85+3*f;
        box(P,0,v-side*.58,bottom,10.1,.38,.19,'#e6ddca');
        for(const j of [-3.45,0,3.45]){
          box(P,j,v-side*.6,bottom+.57,2.86,.14,1.99,'#395565');
          box(P,j,v-side*.69,bottom+.57,.08,.07,1.99,'#d5d3c8');
          box(P,j,v-side*.69,bottom+1.98,2.86,.07,.07,'#d5d3c8');
        }
        for(const j of [-2,2])box(P,4.99,j*side+v+side*3.45,bottom+.57,.06,2.88,1.97,'#425e6e');
      }
      for(let j=-4;j<=4;j+=2){
        box(P,j,v-side*.58,.15,1.81,.09,2.68,'#284352');
        box(P,j,v-side*.65,2.61,1.75,.09,.09,'#ffe7ac');
        box(P,j+.57,v-side*.65,.19,.06,.1,2.42,'#a9bbba');
      }
      box(P,0,v-side*.98,2.88,10,.96,.24,business?'#4d5456':shade);
      box(P,0,v-side*.6,3.15,9.8,.16,.57,business?'#544c45':shade);
      for(let j=-2;j<=2;j++)box(P,j*.68,v-side*.7,3.3,.4,.05,.25,'#fff2d2');
      if(!business){
        box(P,3,v-side*1.3,3.55,.22,1.36,1.95,shade);
        for(let j=0;j<3;j++)box(P,2.87,v-side*1.35,3.83+j*.55,.06,.6,.26,'#ffe4b2');
      }
    }
    // Contact wire, transverse stays and kerb poles at illustrative spans.
    let prev;
    const finish=Math.min(track.length,d+240);
    for(let j=Math.max(0,Math.floor(d)-20);j<=Math.ceil(finish);j++){
      const t=Math.min(j,finish),P=at(t),a=P(0,0,5.65);
      if(prev)wire(prev,a);
      prev=a;
      const pole=tramPose(track,t);
      if(t%30||Math.hypot(pole.x-2648,pole.z-17434)<34)continue;
      face([P(0,-8,5.86),P(0,8,5.86),P(0,8,5.91),P(0,-8,5.91)],'#343e41');
      box(P,0,0,5.63,.09,.09,.25,'#303639');
      for(const side of [-1,1]){
        box(P,0,side*8,-5,.13,.13,11.1,'#43565b');
        box(P,0,side*8,-5,.26,.26,5.9,'#234843');
      }
    }
    for(const stop of stops){
      if(stop.end<d-12||stop.end>d+170)continue;
      const P=at(stop.end),green='#12604e';
      // Green framed stop flag and tram pictogram. No invented stop codes.
      box(P,0,-2,-.2,.11,.11,3.62,green);
      box(P,0,-2,3.43,.14,.14,.09,'#e1e1cd');
      box(P,-.11,-2,2.66,.04,.48,.035,green);
      for(const v of [-2.17,-1.83])box(P,-.12,v,2.73,.045,.072,.07,green);
      for(let i=0;i<5;i++)box(P,-.12,-2.24+i*.12,3.02,.04,.077,.074,'#faf8ea');
      const printed=platformCode[stop.id];
      if(printed){
        // White header and green lower panel, with the route-specific code.
        box(P,-.132,-2,3.46,.07,1.04,.4,'#faf8ef');
        box(P,-.134,-2,2.57,.06,1.04,.89,'#187455');
        const glyph={0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71111',8:'75757',9:'75717',E:'74647',W:'55575'};
        if(/^[0-9]/.test(printed))Array.from(printed).forEach((ch,i)=>{
          for(let r=0;r<5;r++)for(let c=0;c<3;c++)if(+glyph[ch][r]&(4>>c)){
            const step=printed.length===4?.058:.073,a=-2.45+(i*4+c)*step,b=3.36-r*.068;
            face([P(-.17,a,b),P(-.17,a+step,b),P(-.17,a+step,b+.068),P(-.17,a,b+.068)],'#ffffef');
          }
        });
        box(P,-.18,-2,2.66,.04,.26,.23,'#f5f6df');
        box(P,-.21,-2,2.77,.035,.18,.06,'#187455');
        if(remaining.has(printed)||printed==='18W'){
          // Narrow green and ivory information case, seen from the arriving car.
          box(P,-.12,-2,1.12,.14,.69,1.02,'#195d50');
          box(P,-.21,-2,1.19,.05,.59,.81,'#f4efd9');
          for(let j=0;j<4;j++)box(P,-.25,-2,1.34+j*.14,.04,.45,.045,'#436862');
          if(['KTT','SKT','CBT','NPT'].includes(printed)){
            for(const side of [-1,1]){
              const u=side*(stop.end<12?3:-3);
              if(u>0&&stop.end>12||u<0&&stop.end<12)continue;
              box(P,u,-3.6,-.25,1.9,1.1,.82,printed==='CBT'?'#a95448':'#bcaa8f');
              oval(P,u,-3.6,.86,.97,.56,.52,'#638344',7);
            }
          }
        }
        if((newLinks.has(printed)||remaining.has(printed))&&stop.end>12){
          const A=at(stop.end-11.45);
          box(A,0,-2.11,.12,.22,.31,.82,'#f3bd38');
          box(A,0,-2.11,.71,.24,.33,.12,'#353c38');
          if(printed==='37E'||printed==='62W'){
            box(P,-.37,-2,1.28,.11,1,.95,'#f5f2e1');
            box(P,-.44,-2,1.58,.05,1,.17,'#187455');
          }
        }
        if(['45E','102W','105','106','32W','69E','53E','81E','20W','83E','15E','84W'].includes(printed)&&stop.end>12&&Math.abs(Math.sin(tramPose(track,stop.end-11).angle-tramPose(track,stop.end).angle))<.085)shelter(P,false);
      }

      // Offset short sections from the same curved, graded centreline as
      // the passenger camera. The outer rail follows the platform edge.
      // 99140 is used for westbound calls including the arriving terminator.
      // 99212 starts the eastbound service on the return curve.
      const departure=printed==='WMT'&&stop.end===0;
      if(printed==='18W'){
        shelter(P,false);
        box(P,-5,-1.36,3.09,10.76,.13,.23,'#efece0');
        box(P,-10.52,-2.2,2.78,.19,1.76,.53,'#e0ded4');
      }
      if(printed==='WMT'){
        const B=departure?at(10.6):P;
        if(!departure)shelter(B,true);
        for(let j=0;j<5;j++){
          const Q=departure?at(.65+2.35*j):at(stop.end-10.1+2.35*j);
          box(Q,0,-2.92,.12,.14,.16,2.89,'#4d5152');
          if(departure){
            box(Q,0,-2.3,3.02,2.48,1.66,.18,'#d3cfbb');
            box(Q,0,-1.52,2.72,2.48,.09,.48,'#86394a');
          }else{
            box(Q,0,-2.81,3.25,.11,.11,.69,'#336f59');
            box(Q,0,-2.81,3.86,2.4,.12,.1,'#336f59');
          }
        }
        if(!departure){
          box(B,-10.31,-2.2,2.84,.18,1.89,.64,'#862f48');
          box(B,-10.42,-2.19,3.12,.08,1.3,.09,'#f6e9d5');
        }
      }
      if(stop.end>=12||departure){
        const shelterHere=stop.station==='North Street';
        if(shelterHere)shelter(P,stop.station==='Western Market Terminus');
        let prev;
        for(let j=0;j<=24;j++){
          const Q=at((departure?0:stop.end-12)+j*.5);
          if(prev){
            const band=(v,w,h,c)=>face([prev(0,v,h),prev(0,w,h),Q(0,w,h),Q(0,v,h)],c);
            const side=(v,a,b,c)=>face([prev(0,v,a),Q(0,v,a),Q(0,v,b),prev(0,v,b)],c);
            band(-3.18,-1.5,.1,'#c6bfb0');
            band(-1.73,-1.57,.116,'#ffca48');
            side(-1.5,-.25,.1,'#908979');
            side(-3.18,-.25,.1,'#928b7e');
            if(j>2&&j<=22)for(const h of [.56,1.13])side(-3.08,h,h+.07,'#536b69');
          }
          if(j===0||j===24)face([Q(0,-3.18,-.24),Q(0,-1.5,-.24),Q(0,-1.5,.1),Q(0,-3.18,.1)],'#918a7e');
          if(j%4===2)box(Q,0,-3.08,.1,.079,.079,1.1,'#536b69');
          prev=Q;
        }
      }
      box(P,0,-2,2.48,.105,.91,.91,green);
      box(P,-.06,-2,2.53,.02,.81,.81,'#faf8ea');
      box(P,-.08,-2,2.77,.03,.58,.38,green);
      for(const h of [2.82,3])for(let i=-2;i<=2;i++)box(P,-.1,-2+i*.107,h,.02,.077,.093,'#f6f8eb');
      box(P,-.08,-2,2.62,.02,.55,.05,green);
    }
  }
