/* Harbour geometry shared by the chart and the terrain renderer. */
const HarbourMarineArt=(()=>{
  const M=typeof module==='undefined'?HarbourMarine:require('./marine.js');
  const containerPaint=['#ae6747','#567787','#ca9e51','#5a8073','#a84f45'];
  const cargo=M.data.cargoScenery||{};
  const radians=Math.PI/180,stackLength=24.4,stackWidth=7.32;
  const yards={},cargoShips={};
  for(const [id,port] of Object.entries(cargo)){
    yards[id]={angle:port.axis*radians,cranes:port.cranes,
      boxes:port.stacks.map(([x,z,paint,tiers])=>({point:[x,z],colour:containerPaint[paint],height:tiers*2.59}))};
    cargoShips[id]=port.ships.map(([x,z,degrees,length,width])=>({
      type:'cargo',x,z,heading:degrees*radians,motion:degrees*radians,speed:0,length,width
    }));
  }
  function features(id){
    if(!cargo[id])return M.data.facilities[id];
    // A port boundary can enclose a wet dock. Paint only its mapped dry ground.
    return cargo[id].ground.concat(M.data.facilities[id].filter(([kind])=>kind!=='yard'));
  }
  const css={pier:'#bbafa1',hall:'#a7c5bd',cruiseHall:'#d4dece',club:'#ddd0b4',quay:'#aba89b',yard:'#c5c1ad',building:'#8d887c',pontoon:'#d5b383',breakwater:'#9d9c88'};
  // Place illustrative berthed yachts alongside the mapped pontoons, clear of the active fairway.
  function mooredYachts(id){
    const r=M.services[id],boats=[];
    function nearTrack(x,z,track){
      return track.points.slice(1).some((b,i)=>{
        const a=track.points[i],dx=b[0]-a[0],dz=b[1]-a[1];
        const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
        return Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz)<21;
      });
    }
    function place(a,b,f,side){
      const heading=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const x=a[0]+f*(b[0]-a[0])-side*5*Math.sin(heading),z=a[1]+f*(b[1]-a[1])+side*5*Math.cos(heading);
      if(boats.some(p=>Math.hypot(x-p.x,z-p.z)<22)||nearTrack(x,z,r.inbound)||nearTrack(x,z,r.outbound))return;
      boats.push({type:'yacht',x,z,heading,motion:heading,speed:0,length:12+boats.length%4,width:4});
    }
    for(const [kind,closed,pts] of M.data.facilities[id]){
      if(kind!=='pontoon')continue;
      if(id==='hebe-haven'&&!closed&&pts.length<=3&&Math.hypot(pts.at(-1)[0]-pts[0][0],pts.at(-1)[1]-pts[0][1])>13)
        place(pts[0],pts.at(-1),.5,1);
      if(id==='gold-coast'&&closed)for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i];
        if(a[0]-b[0]<130)continue;
        for(const f of [.2,.45,.72])place(a,b,f,-1);
      }
    }
    return boats;
  }
  const moorings=Object.fromEntries(['hebe-haven','gold-coast'].map(id=>[id,mooredYachts(id)]));
  const waterfront=M.data.waterfront;
  const yachtPaint=['#f3f3e9','#e4e7e0','#d9e9ea','#e7ddd1'];
  const fleets=Object.fromEntries(Object.entries(waterfront.fleets).map(([id,rows])=>[
    id,rows.map(([x,z,angle,length,width,rig,paint])=>({
      x,z,type:'yacht',heading:angle*radians,speed:0,length,width,rig,colour:yachtPaint[paint]
    }))
  ]));
  const workPaint=['#317d7d','#9d633e','#4a7289','#607a61'];
  const shelterBoats=Object.fromEntries(Object.entries(M.data.shelters).map(([id,site])=>[
    id,site.boats.map(([x,z,angle,length,width,rig,paint])=>({
      x,z,heading:angle*radians,length,width,rig,speed:0,type:'moored',
      colour:(rig==='sail'||rig==='motor'?yachtPaint:workPaint)[paint]
    }))
  ]));
  const pad=waterfront.heliport;
  // Both renderers use the same physical rings and paint polygons, in local metres.
  const centre=ring=>ring.slice(1).reduce(([x,z],p)=>[x+p[0]/(ring.length-1),z+p[1]/(ring.length-1)],[0,0]);
  const landing=centre(pad.landing),secondary=centre(pad.secondary);
  const padAngle=Math.atan2(secondary[1]-landing[1],secondary[0]-landing[0])-Math.PI/2;
  const glyphs={
    H:[[-.36,-.5,-.16,.5],[.16,-.5,.36,.5],[-.16,-.09,.16,.09]],
    T:[[-.44,-.5,.44,-.30],[-.10,-.30,.10,.5]]
  };
  const markings=[];
  for(const [ring,letter,c,size] of [[pad.landing,'H',landing,8],[pad.secondary,'T',secondary,5.3]]){
    const along=(p,f)=>[c[0]+(p[0]-c[0])*f,c[1]+(p[1]-c[1])*f];
    for(const [outer,inner] of [[1,.94],[.53,.50]]){
      for(let i=1;i<ring.length;i++)
        markings.push([along(ring[i-1],outer),along(ring[i],outer),along(ring[i],inner),along(ring[i-1],inner)]);
    }
    const a=padAngle+(letter==='T'?Math.PI/2:0),cs=Math.cos(a)*size,sn=Math.sin(a)*size;
    const point=(u,v)=>[c[0]+u*cs-v*sn,c[1]+u*sn+v*cs];
    for(const [l,t,r,b] of glyphs[letter])markings.push([point(l,t),point(r,t),point(r,b),point(l,b)]);
  }
  function chart(parent){
    const ns='http://www.w3.org/2000/svg',path=p=>'M'+p.map(pt=>pt.join(',')).join('L');
    const add=(tag,attributes)=>{
      const el=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attributes))el.setAttribute(k,v);parent.append(el);return el;
    };
    const shoreCss={park:'#96b694',pier:'#bda987',breakwater:'#9d9c88'};
    for(const [kind,rings] of M.data.shores?.areas||[]){
      const d=rings.map(ring=>path(ring)+'Z').join('');
      add('path',{'data-shore':kind,d,fill:shoreCss[kind]||'#bda987','fill-rule':'evenodd',stroke:'#718887','stroke-width':1.2});
    }
    for(const id of Object.keys(M.data.facilities)){
      for(const [kind,closed,points,holes] of features(id)){
        const rings=closed?[points,...(holes||[])]:[points];
        add('path',{'data-port':id,d:rings.map(ring=>path(ring)+(closed?'Z':'')).join(''),
          fill:closed?css[kind]:'none',stroke:closed?'#718887':css[kind],'stroke-width':closed?1.5:kind==='breakwater'?8:3.5,
          'fill-rule':'evenodd'});
      }
      for(const p of moorings[id]||[])add('path',{d:'M7 0Q5 2.3 1 2.3H-6V-2.3H1Q5 -2.3 7 0Z',fill:'#f5efd6',stroke:'#73908f','stroke-width':.8,
        transform:'translate('+p.x+' '+p.z+') rotate('+p.heading*180/Math.PI+')'});
      const yard=yards[id];if(!yard)continue;
      for(const boat of cargoShips[id]){
        add('use',{href:'#vessel-cargo','data-moored-cargo':id,
          transform:'translate('+boat.x+' '+boat.z+') rotate('+boat.heading/radians+') scale('+boat.length+' '+boat.width+')'});
      }
      // Batch the roofs by paint so a whole terminal costs only a few SVG nodes.
      const c=Math.cos(yard.angle),s=Math.sin(yard.angle),roofs=new Map(),seams=[];
      for(const {point:[x,z],colour} of yard.boxes){
        const at=(u,v)=>(x+u*c-v*s).toFixed(1)+' '+(z+u*s+v*c).toFixed(1);
        const l=stackLength/2,w=stackWidth/2;
        if(!roofs.has(colour))roofs.set(colour,[]);
        roofs.get(colour).push('M'+at(-l,-w)+'L'+at(l,-w)+'L'+at(l,w)+'L'+at(-l,w)+'Z');
        seams.push('M'+at(0,-w)+'L'+at(0,w));
      }
      for(const [fill,parts] of roofs)add('path',{'data-stacks':id,fill,d:parts.join('')});
      add('path',{d:seams.join(''),fill:'none',stroke:'#574c42','stroke-width':.6});
      for(const [x,z,degrees] of yard.cranes)add('path',{d:'M-8 8V-44M8 8V-44M-10 -31H10M-10 8H10',fill:'none',stroke:'#417782','stroke-width':3,
        transform:'translate('+x+' '+z+') rotate('+degrees+')'});
    }
    for(const [id,boats] of Object.entries(fleets)){
      for(const p of boats){
        add('use',{href:'#moored-'+p.rig,'data-yacht-site':id,fill:p.colour,
          transform:'translate('+p.x+' '+p.z+') rotate('+p.heading/radians+') scale('+p.length+' '+p.width+')'});
      }
    }
    for(const [id,boats] of Object.entries(shelterBoats)){
      for(const p of boats)add('use',{href:'#moored-'+p.rig,'data-shelter-vessel':id,fill:p.colour,
        transform:'translate('+p.x+' '+p.z+') rotate('+p.heading/radians+') scale('+p.length+' '+p.width+')'});
    }
    const deckPath=ring=>path(ring)+'Z';
    add('path',{'data-heliport':'deck',d:deckPath(pad.deck),fill:'#97958c',stroke:'#656f70','stroke-width':1});
    add('path',{d:deckPath(pad.apron),fill:'#b0aaa0'});
    for(const ring of [pad.landing,pad.secondary])add('path',{d:deckPath(ring),fill:'#777970'});
    add('path',{'data-heliport':'markings',d:markings.map(deckPath).join(''),fill:'#fff9e4'});
    // Promenade paths sit above the ground outlines.
    for(const [kind,points] of M.data.shores?.paths||[]){
      if(!Array.isArray(points)||points.length<2||typeof points[0]?.[0]!=='number')continue;
      add('path',{'data-shore':kind,d:path(points),fill:'none',stroke:'#e3d4b3','stroke-width':3.5,
        'stroke-linecap':'round','stroke-linejoin':'round'});
    }
  }
  // North-up plan: the wheel stands on edge. The axle crosses the paired rim rails.
  // Cabin roofs follow the same suspension points and scenery clock as the terrain model.
  function wheelPlan(svg,element,wheel){
    const [cx,cz]=wheel.centre,heading=Math.atan2(wheel.axis[1],wheel.axis[0])/radians;
    const group=element('g',{'data-landmark':'observation-wheel',transform:'translate('+cx+' '+cz+') rotate('+heading+')'},svg);
    const rect=(x,y,w,h,fill,attrs={})=>element('rect',{x,y,width:w,height:h,fill,...attrs},group);
    const stroke=(d,ink,width)=>element('path',{d,fill:'none',stroke:ink,'stroke-width':width,'stroke-linejoin':'round'},group);
    rect(-13,-5.9,26,11.8,'#bfb9b0',{rx:.3});
    for(const side of [-1,1]){
      stroke('M-12.2 '+side*5.35+'L0 '+side*2.7+'L12.2 '+side*5.35,'#eff1e9',1.1);
      for(const end of [-1,1])rect(end*12.2-1,side*5.35-.8,2,1.6,'#8d999d');
      stroke('M'+(-wheel.radius)+' '+side*1.75+'h'+(2*wheel.radius),'#697e84',.46);
    }
    stroke('M0 -4V4','#f1f0df',1.45);
    const roofs=Array.from({length:wheel.gondolaCount},(_,i)=>
      rect(0,-1.25,1.8,2.5,'#c94744',{rx:.55,stroke:'#823f40','stroke-width':.18,'data-wheel-cabin':i}));
    function draw(seconds){
      const phase=(seconds%wheel.period)/wheel.period;
      roofs.forEach((roof,i)=>{
        const along=wheel.hangerRadius*Math.cos(2*Math.PI*(phase+i/wheel.gondolaCount));
        roof.setAttribute('x',(along-.9).toFixed(2));
      });
    }
    draw(0);
    return draw;
  }
  function ship(p,scale,{face,block,local}){
    const c=Math.cos(p.heading),s=Math.sin(p.heading),unit=.022*scale,L=p.length,B=p.width;
    const P=(u,v,h)=>[p.x*.022+(u*c-v*s)*unit,.055+h*unit,p.z*.022+(u*s+v*c)*unit];
    const box=(u,v,y,w,d,h,col,top)=>block(P,u*L,v*B,y*B,w*L,d*B,h*B,col,top);
    const ferry=p.type==='ferry',cargo=p.type==='cargo',cruise=p.type==='cruise';
    const colour=ferry?(p.key==='sheung-wan'?'#1d5f86':p.key==='tolo-kaito'?'#307b98':'#256b54'):cargo?'#994a39':cruise?'#38566a':'#376c81';
    const deck=ferry?'#e7d5aa':cargo?'#8c796a':cruise?'#ddc39f':'#c0a079';
    const hull=ferry?[[.5,0],[.42,.39],[.29,.5],[-.29,.5],[-.42,.39],[-.5,0],[-.42,-.39],[-.29,-.5],[.29,-.5],[.42,-.39]]:
      [[.5,0],[.43,.24],[.28,.47],[.09,.50],[-.43,.50],[-.49,.36],[-.49,-.36],[-.43,-.50],[.09,-.50],[.28,-.47],[.43,-.24]];
    const freeboard=ferry?.23:cargo?.30:cruise?.35:.26;
    const top=hull.map(([u,v])=>P(u*L,v*B,freeboard*B)),bottom=hull.map(([u,v])=>P(u*L*.95,v*B*.80,0));
    hull.forEach((pt,i)=>{const j=(i+1)%hull.length;face([bottom[i],bottom[j],top[j],top[i]],colour)});
    face(top,p.rig?p.colour:deck);
    if(ferry){
      box(0,0,.23,.76,.88,.22,'#e6e4cb');box(0,0,.45,.73,.81,.21,'#34565a','#decea8');
      box(0,0,.67,.70,.86,.06,'#f0e3bd');
      for(const u of [-.27,-.16,-.05,.06,.17,.28])for(const side of [-1,1])box(u,side*.411,.46,.014,.02,.19,'#e8dfbc');
      for(const u of [-.30,.30])box(u,0,.72,.11,.47,.13,'#56716c','#e4d9b7');
    }else if(cargo){
      box(-.33,0,.30,.15,.82,.49,'#e3e7dc');
      box(-.31,0,.79,.16,.88,.09,'#496f78','#f2f2dd');
      box(-.40,0,.81,.05,.27,.23,'#ad6146','#344b54');
      for(let j=0;j<3;j++)for(let i=0;i<7;i++)
        box(-.17+i*.071,(j-1)*.25,.30,.063,.22,.15+.08*((i+j)%3),containerPaint[(3*i+j)%5]);
    }else if(cruise){
      for(let i=0;i<4;i++){
        const len=.80-.055*i,width=.89-.066*i,y=.35+i*.12;
        box(-.025,0,y,len,width,.083,'#f5f3e7','#e9e3ce');
        box(-.025,0,y+.083,len*.99,width*.99,.037,'#547789','#f6f0df');
      }
      box(.06,0,.84,.13,.25,.20,'#b26b49','#344d58');box(-.19,0,.833,.11,.25,.012,'#58a3ac');
      for(const side of [-1,1])for(let i=0;i<5;i++)box(-.24+i*.11,side*.454,.42,.08,.10,.07,'#d79054');
    }else if(p.rig==='barge'){
      box(-.02,0,.26,.78,.78,.12,'#6a5851','#9e856a');
      for(const side of [-1,1])box(0,side*.41,.32,.76,.045,.10,'#b2a189');
      box(-.39,0,.26,.12,.56,.26,'#cfc2a2','#537477');
    }else if(p.rig==='fishing'){
      box(-.19,0,.26,.29,.80,.33,'#e1cfaa','#657e73');
      box(-.18,0,.59,.24,.62,.14,'#435c61','#ebd9b4');
      box(.17,0,.26,.018,.07,1.17,'#6c6154');
      for(const side of [-1,1])box(.15,side*.23,.85,.03,.41,.045,'#887458');
    }else if(p.rig==='tug'){
      box(.05,0,.26,.42,.80,.38,'#ddceaf');
      box(.10,0,.64,.32,.66,.24,'#3d5861','#e6d8ab');
      box(-.18,0,.26,.11,.31,.54,'#444746','#a2856a');
    }else if(p.rig==='sampan'){
      box(-.10,0,.26,.43,.76,.21,'#9e886a','#d8b282');
      box(.25,0,.26,.043,.71,.08,'#d6ba8e');
    }else if(p.rig==='motor'){
      box(-.08,0,.26,.60,.78,.27,p.colour,'#acc0bf');
      box(-.12,0,.53,.46,.72,.15,'#446272',p.colour);
      box(-.16,0,.68,.28,.68,.06,p.colour);
    }else{
      box(-.07,0,.26,.36,.66,.18,p.colour||'#e1e7df','#c8d9d8');
      box(.03,0,.30,.015,.055,2.20,'#586e72');
      if(p.rig==='sail')box(-.12,0,.79,.33,.12,.10,'#4e727e');
      if(p.speed>1){
        face([P(.03*L,0,2.44*B),P(.03*L,0,.58*B),P(-.34*L,.13*B,.58*B)],'#f2e9cc');
        face([P(.05*L,0,2.25*B),P(.08*L,.035*B,.55*B),P(.37*L,0,.49*B)],'#c0d6d1');
      }
    }
    if(p.speed>1.1){
      const wakeScale=Math.min(1,p.speed/12),sign=Math.cos(p.heading-p.motion)>=0?1:-1;
      for(const side of [-1,1])
        face([P(-sign*.36*L,side*.4*B,.1),P(-sign*(.5+.40*wakeScale)*L,side*(.47+.38*wakeScale)*B,.1),P(-sign*.48*L,side*.35*B,.1)],'#b0d6d1');
    }
  }
  function terminal(id,{face,block,local,terrainHeight,strips}){
    const boats=fleets[id]||shelterBoats[id];
    if(boats){
      for(const p of boats)ship(p,1,{face,block,local});
      return;
    }
    if(id==='hkcec-heliport'){
      const base=Math.max(.18,...pad.deck.map(([x,z])=>terrainHeight(x*.022,z*.022)+.025));
      const vertex=([x,z],height)=>[x*.022,height,z*.022];
      for(let i=1;i<pad.deck.length;i++){
        const a=pad.deck[i-1],b=pad.deck[i];
        face([vertex(a,0),vertex(b,0),vertex(b,base),vertex(a,base)],'#7d827f');
      }
      const surface=(ring,y,colour)=>strips([ring],quad=>face(quad.map(p=>vertex(p,y)),colour));
      surface(pad.deck,base,'#97958c');
      surface(pad.apron,base+.004,'#b0aaa0');
      for(const ring of [pad.landing,pad.secondary])surface(ring,base+.004,'#777970');
      for(const quad of markings)face(quad.map(p=>vertex(p,base+.009)),'#fff9e4');
      return;
    }
    for(const feature of features(id)){
      const [kind,closed,points]=feature;
      const pier=kind==='pier'||kind==='pontoon'||kind==='breakwater';
      const height={pier:2.2,pontoon:1.1,breakwater:2.1,quay:3.1,yard:2.7,building:8,hall:8,cruiseHall:id==='kai-tak'?19:16,club:8}[kind];
      const colour=css[kind],wall=kind==='cruiseHall'?'#76939a':kind==='hall'?'#547778':'#8e8a7c';
      if(!closed){
        for(let i=1;i<points.length;i++){
          const a=points[i-1],b=points[i],x=(a[0]+b[0])*.011,z=(a[1]+b[1])*.011;
          const P=local(x,z,Math.atan2(b[1]-a[1],b[0]-a[0]));
          block(P,0,0,0,Math.hypot(a[0]-b[0],a[1]-b[1])*.022,(kind==='breakwater'?8:3.5)*.022,height*.022,wall,colour);
        }
        continue;
      }
      const bottom=pier?.01:Math.max(.035,Math.min(.38,terrainHeight(points[0][0]*.022,points[0][1]*.022)));
      const y=bottom+height*.022;
      const rings=[points,...(feature[3]||[])];
      // Reserve the low material range for the night glazing. Preserve the
      // daylight paint and pass wall height only on occupied halls.
      const ocean=id==='ocean'&&kind==='cruiseHall';
      const hall=kind==='hall'&&(id==='tst'||id==='central'||id==='wan-chai');
      for(const ring of rings)for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i];
        const axis=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0]) ? .01 : 0;
        const material=ocean ? .26+axis : hall ? .28+axis : 0;
        face([[a[0]*.022,0,a[1]*.022],[b[0]*.022,0,b[1]*.022],[b[0]*.022,y,b[1]*.022],[a[0]*.022,y,a[1]*.022]],wall,1,material,ocean||hall);
      }
      strips(rings,quad=>face(quad.map(([x,z])=>[x*.022,y,z*.022]),colour));
    }
    for(const p of moorings[id]||[])ship(p,1,{face,block,local});
    const yard=yards[id];if(!yard)return;
    for(const boat of cargoShips[id])ship(boat,1,{face,block,local});
    const base=(x,z,angle)=>local(x*.022,z*.022,angle,Math.max(terrainHeight(x*.022,z*.022),.45));
    for(const {point:[x,z],colour,height} of yard.boxes){
      const P=base(x,z,yard.angle),h=height*.022,l=stackLength*.011,w=stackWidth*.011;
      block(P,0,0,0,2*l,2*w,h,colour);
      face([P(-.006,-w,h+.002),P(.006,-w,h+.002),P(.006,w,h+.002),P(-.006,w,h+.002)],'#60554b');
    }
    for(const [x,z,degrees] of yard.cranes){
      const P=base(x,z,degrees*radians);
      for(const x of [-.15,.15])for(const z of [-.15,.15])block(P,x,z,0,.046,.046,.80,'#51838a');
      block(P,0,0,.78,.36,.40,.10,'#407780');
      for(const x of [-.12,.12])block(P,x,-.41,.86,.045,1.24,.065,'#67979a');
      block(P,0,-.86,.83,.28,.12,.07,'#55898b');
    }
  }
  const observationWheel=(()=>{
    const centre=[-4403.5,16599],length=Math.hypot(9,26),axis=[9/length,26/length];
    const radius=28.4,hubHeight=31.6,gondolaCount=42,period=360,tau=2*Math.PI;
    const hangerRadius=radius-.38;
    const point=(u,h,v)=>[centre[0]+u*axis[0]-v*axis[1],h,centre[1]+u*axis[1]+v*axis[0]];
    function turn(seconds){
      const angle=(seconds%period)*tau/period;
      return [Math.cos(angle)-1,Math.sin(angle)];
    }
    function geometry(emit){
      // Each moving vertex supplies its initial arm from the axle. All vertices
      // of one cabin use its hanger's arm, so its floor stays level at any angle.
      const fixed=null,rotor=true,steel='#e3e2da',red='#c82b3b',glass='#6b9aab';
      const redLight=.24,cabinLight=.25;
      function beam(a,b,half,ink,material,arm){
        const d=b.map((n,i)=>n-a[i]),len=Math.hypot(...d);
        const planar=Math.hypot(d[0],d[1]);
        const s=planar?[d[1]/planar,-d[0]/planar,0]:[1,0,0];
        const t=[-d[2]*s[1]/len,d[2]*s[0]/len,(d[0]*s[1]-d[1]*s[0])/len];
        const ends=[a,b].map(p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>
          p.map((v,k)=>v+half*(i*s[k]+j*t[k]))));
        for(let i=0;i<4;i++){const j=(i+1)%4;emit([ends[0][i],ends[0][j],ends[1][j],ends[1][i]],ink,material,arm)}
      }
      function shell(a,b,ink,material,arm){
        for(let i=0;i<a.length;i++){const j=(i+1)%a.length;emit([a[i],a[j],b[j],b[i]],ink,material,arm)}
      }
      const polar=(angle,r,v)=>[r*Math.cos(angle),hubHeight+r*Math.sin(angle),v];
      const axleRing=(r,v)=>Array.from({length:24},(_,i)=>polar(i*tau/24,r,v));
      const hubLeft=axleRing(2.8,-3),hubRight=axleRing(2.8,3);
      shell(hubLeft,hubRight,steel,0,fixed);
      emit(hubLeft,red,redLight,fixed);emit(hubRight,red,redLight,fixed);
      // Splayed pairs leave the boarding lane clear below the wheel.
      for(const side of [-1,1]){
        for(const foot of [-1,1]){
          const low=[foot*12.2,.55,side*5.35],top=[0,hubHeight,side*2.7];
          beam(low,top,.55,steel,0,fixed);
          const pad=(u,h,v)=>[low[0]+u,h,low[2]+v];
          emit([pad(-1,.6,-.8),pad(1,.6,-.8),pad(1,.6,.8),pad(-1,.6,.8)],'#acaaa3',0,fixed);
        }
      }
      const platform=[[-13,-5.9],[13,-5.9],[13,5.9],[-13,5.9]];
      const deck=h=>platform.map(([u,v])=>[u,h,v]);
      shell(deck(0),deck(.52),'#8e9092',0,fixed);emit(deck(.52),'#bfb9b0',0,fixed);

      // Joined annular faces keep the rim continuous around both sides.
      for(const side of [-1,1]){
        const z=side*1.75;
        for(let i=0;i<gondolaCount;i++){
          const a=tau*i/gondolaCount,b=tau*(i+1)/gondolaCount;
          const section=t=>[polar(t,radius,z-.18),polar(t,radius,z+.18),
            polar(t,radius-.55,z+.18),polar(t,radius-.55,z-.18)];
          shell(section(a),section(b),steel,redLight,rotor);
          if(i%2===0){
            beam(polar(a,2.2,side*2.35),polar(a,radius-.35,z),.17,steel,redLight,rotor);
            beam(polar(a,15,z),polar(b+tau/gondolaCount,15,z),.11,steel,0,rotor);
          }
        }
      }
      const cabinPlan=[[-.73,-1.51],[.73,-1.51],[1.07,-1.08],[1.07,1.08],
                       [.73,1.51],[-.73,1.51],[-1.07,1.08],[-1.07,-1.08]];
      for(let i=0;i<gondolaCount;i++){
        const a=tau*i/gondolaCount,pivot=polar(a,hangerRadius,0),arm=[pivot[0],pivot[1]-hubHeight];
        const at=(u,h,v)=>[pivot[0]+u,pivot[1]+h,v];
        beam(at(0,0,-1.75),at(0,0,1.75),.12,steel,0,rotor);
        beam(at(0,-.57,0),at(0,0,0),.12,'#757e81',0,arm);
        const ring=(depth,scale)=>cabinPlan.map(([u,v])=>at(u*scale,depth,v*scale));
        const bottom=ring(-2.53,.78),sill=ring(-1.91,1),eaves=ring(-.72,1),roof=ring(-.52,.83);
        shell(bottom,sill,red,redLight,arm);emit(bottom,red,0,arm);
        shell(sill,eaves,glass,cabinLight,arm);
        shell(eaves,roof,red,redLight,arm);emit(roof,red,redLight,arm);
        for(const v of [-1.52,1.52])
          emit([at(-.055,-1.91,v),at(.055,-1.91,v),at(.055,-.72,v),at(-.055,-.72,v)],steel,0,arm);
      }
    }
    return {centre,axis,radius,hubHeight,gondolaCount,period,hangerRadius,point,turn,geometry};
  })();
  return {chart,wheelPlan,ship,terminal,yards,moorings,cargoShips,fleets,shelterBoats,observationWheel};
})();
if(typeof module!=='undefined')module.exports=HarbourMarineArt;
