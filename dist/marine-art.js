/* Harbour geometry shared by the chart and the terrain renderer. */
const HarbourMarineArt=(()=>{
  const M=typeof module==='undefined'?HarbourMarine:require('./marine.js');
  const containerPaint=['#ae6747','#567787','#ca9e51','#5a8073','#a84f45'];
  function ringContains(x,z,pts){
    let inside=false;
    for(let i=1;i<pts.length;i++){
      const x0=pts[i-1][0],z0=pts[i-1][1],x1=pts[i][0],z1=pts[i][1];
      if((z0>z)!==(z1>z)&&x<(x1-x0)*(z-z0)/(z1-z0)+x0)inside=!inside;
    }
    return inside;
  }
  function onYard(rings,x,z){return rings.some(pts=>ringContains(x,z,pts))}
  const yards={};
  for(const key of ['kwai-tsing','river-trade']){
    const r=M.services[key],a=r.outbound.points[0],b=r.outbound.points[1];
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle);
    const rings=M.data.facilities[key].filter(([kind,closed,pts])=>kind==='yard'&&closed&&pts.length>=4).map(feature=>feature[2]);
    const boxes=[],cranes=[];
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(const pts of rings)for(const [x,z] of pts){
      x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);
    }
    const step=key==='kwai-tsing'?140:180;
    let row=0;
    for(let z=z0+step/2;z<z1;z+=step,row++){
      let col=0;
      for(let x=x0+step/2;x<x1;x+=step,col++){
        if(!onYard(rings,x,z))continue;
        const band=(row*5+col)%7;
        const point=[Math.round(x),Math.round(z)];
        if(band===0)cranes.push(point);
        else if(band!==3)boxes.push({point,colour:containerPaint[(row+col*3)%5],height:5+(col+row)%3*2.6});
      }
    }
    // A short row beside the berth, still on the mapped yard rather than in the fairway.
    let sign=1,found=false;
    for(const candidate of [1,-1]){
      for(let v=24;v<=360;v+=8){
        if(onYard(rings,a[0]-candidate*v*s,a[1]+candidate*v*c)){sign=candidate;found=true;break}
      }
      if(found)break;
    }
    if(found){
      const pos=(u,v)=>[a[0]+u*c-sign*v*s,a[1]+u*s+sign*v*c];
      for(let i=0;i<3;i++){
        const p=pos(-70+i*70,48);
        if(onYard(rings,p[0],p[1]))cranes.push([Math.round(p[0]),Math.round(p[1])]);
      }
      for(let line=0;line<2;line++)for(let col=0;col<6;col++){
        const p=pos(-80+col*32,90+line*16);
        if(!onYard(rings,p[0],p[1]))continue;
        boxes.push({point:[Math.round(p[0]),Math.round(p[1])],colour:containerPaint[(line+col)%5],height:5+(col+line)%3*2.6});
      }
    }
    yards[key]={angle,cranes,boxes};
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
    for(const [id,features] of Object.entries(M.data.facilities)){
      for(const [kind,closed,points,holes] of features){
        const rings=closed?[points,...(holes||[])]:[points];
        add('path',{'data-port':id,d:rings.map(ring=>path(ring)+(closed?'Z':'')).join(''),
          fill:closed?css[kind]:'none',stroke:closed?'#718887':css[kind],'stroke-width':closed?1.5:kind==='breakwater'?8:3.5,
          'fill-rule':'evenodd'});
      }
      for(const p of moorings[id]||[])add('path',{d:'M7 0Q5 2.3 1 2.3H-6V-2.3H1Q5 -2.3 7 0Z',fill:'#f5efd6',stroke:'#73908f','stroke-width':.8,
        transform:'translate('+p.x+' '+p.z+') rotate('+p.heading*180/Math.PI+')'});
      const yard=yards[id];if(!yard)continue;
      const rotate=' rotate('+yard.angle*180/Math.PI+')';
      for(const b of yard.boxes)add('rect',{x:-9,y:-3,width:18,height:6,fill:b.colour,transform:'translate('+b.point.join(' ')+')'+rotate});
      for(const p of yard.cranes)add('path',{d:'M-8 8V-44M8 8V-44M-10 -31H10M-10 8H10',fill:'none',stroke:'#497d84','stroke-width':3,
        transform:'translate('+p.join(' ')+')'+rotate});
    }
    // Promenade footways sit on the park fills. The observation wheel is this outline, not a mesh.
    for(const [kind,points] of M.data.shores?.paths||[]){
      if(!Array.isArray(points)||points.length<2||typeof points[0]?.[0]!=='number')continue;
      add('path',{'data-shore':kind,d:path(points),fill:'none',stroke:'#e3d4b3','stroke-width':3.5,
        'stroke-linecap':'round','stroke-linejoin':'round'});
    }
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
    face(top,deck);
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
    }else{
      box(-.07,0,.26,.36,.66,.18,'#e1e7df','#c8d9d8');
      box(.03,0,.30,.015,.035,2.20,'#586e72');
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
    for(const feature of M.data.facilities[id]){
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
      for(const ring of rings)for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i];
        face([[a[0]*.022,0,a[1]*.022],[b[0]*.022,0,b[1]*.022],[b[0]*.022,y,b[1]*.022],[a[0]*.022,y,a[1]*.022]],wall);
      }
      strips(rings,quad=>face(quad.map(([x,z])=>[x*.022,y,z*.022]),colour));
    }
    for(const p of moorings[id]||[])ship(p,1,{face,block,local});
    const yard=yards[id];if(!yard)return;
    const base=([x,z])=>local(x*.022,z*.022,yard.angle,Math.max(terrainHeight(x*.022,z*.022),.24));
    for(const b of yard.boxes)block(base(b.point),0,0,0,.39,.13,b.height*.022,b.colour);
    for(const pt of yard.cranes){
      const P=base(pt);
      for(const x of [-.15,.15])for(const z of [-.15,.15])block(P,x,z,0,.046,.046,.80,'#51838a');
      block(P,0,0,.78,.36,.40,.10,'#407780');
      for(const x of [-.12,.12])block(P,x,-.41,.86,.045,1.24,.065,'#67979a');
      block(P,0,-.86,.83,.28,.12,.07,'#55898b');
    }
  }
  return {chart,ship,terminal,yards,moorings};
})();
if(typeof module!=='undefined')module.exports=HarbourMarineArt;
