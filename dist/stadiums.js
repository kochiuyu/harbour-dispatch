/* Hong Kong Stadium and Kai Tak Stadium. Plan coordinates are metres east/south
   of each mapped pitch centre. Sources and model limitations: docs/stadiums.md. */
const HarbourStadiums=(()=>{
  'use strict';
  const hongKong={
    id:'hong-kong-stadium',name:'Hong Kong Stadium',point:[-1633,17975],
    zoom:20,detailZoom:12,bearing:165,tilt:49,
    detail:'Two white arches carry the east and west canopies. The open ends reveal the turf and the South Stand.',
    outer:[[-38,-76],[-24,-86],[30,-84],[43,-75],[66,-88],[75,-76],[89,-34],[93,6],[91,30],[85,51],[77,75],[66,91],[56,89],[38,101],[16,106],[-19,105],[-43,93],[-52,85],[-62,93],[-73,74],[-86,26],[-88,-3],[-86,-24],[-74,-68],[-58,-89]],
    canopies:[
      [[-33,-72],[-39,6],[-36,69],[-62,93],[-81,47],[-86,26],[-88,-3],[-86,-24],[-74,-68],[-58,-89]],
      [[37,73],[39,6],[36,-71],[66,-88],[75,-76],[89,-34],[93,6],[91,30],[77,75],[66,91]]
    ]
  };
  const kaiTak={
    id:'kai-tak-stadium',name:'Kai Tak Stadium',point:[-732,12515],
    zoom:16,detailZoom:10,bearing:335,tilt:53,
    detail:'The open retractable roof frames the pitch. The blue-violet shell gives way to the tall glass wall at the harbour-facing South Terrace.',
    outer:[[-106,59],[-113,25],[-115,-13],[-114,-51],[-111,-65],[-102,-88],[-90,-105],[-76,-120],[-60,-131],[-47,-136],[-22,-143],[1,-144],[47,-137],[68,-125],[88,-108],[102,-82],[108,-55],[111,-19],[111,28],[107,57],[97,80],[91,90],[64,118],[38,131],[23,135],[-4,138],[-31,134],[-58,123],[-78,108],[-98,80]]
  };
  const sites=[hongKong,kaiTak];
  const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const at=(p,h)=>[p[0],h,p[1]];
  const rect=(w,l)=>[[-w,-l],[w,-l],[w,l],[-w,l]];
  const turf='#53995a',paint='#f3f2dc',concrete='#b9b7ad',steel='#dce0de';
  const circle=Array.from({length:41},(_,i)=>[Math.sin(i*Math.PI/20)*9.15,Math.cos(i*Math.PI/20)*9.15]);
  const pitchLines=[[...rect(33,51),[-33,-51]],[[-33,0],[33,0]],circle];
  for(const sign of [-1,1])for(const [w,depth] of [[20.16,16.5],[9.16,5.5]]){
    pitchLines.push([[-w,sign*51],[-w,sign*(51-depth)],[w,sign*(51-depth)],[w,sign*51]]);
  }
  const localPitch=(site,x,z)=>site===hongKong?[x-.022*z,z+.022*x]:[x+.014*z,z-.014*x];

  // Intersect a ray from the field with the mapped exterior. Sampling from each
  // side of the rectangle keeps the corners of the bowl and roof opening sharp.
  function outerAt(ring,p){
    let reach=Infinity;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
      const det=p[0]*dz-p[1]*dx;
      if(Math.abs(det)<1e-8)continue;
      const t=(a[0]*dz-a[1]*dx)/det,u=(a[0]*p[1]-a[1]*p[0])/det;
      if(t>0&&u>=-1e-8&&u<=1+1e-8)reach=Math.min(reach,t);
    }
    return [p[0]*reach,p[1]*reach];
  }
  function sections(site){
    const corners=rect(site===kaiTak?43.5:38,site===kaiTak?70.5:66);
    const rows=[];
    for(let side=0;side<4;side++)for(let j=0;j<18;j++){
      const p=blend(corners[side],corners[(side+1)%4],j/18);
      const inner=localPitch(site,...p);
      rows.push({inner,outer:outerAt(site.outer,inner)});
    }
    return rows;
  }
  function band(face,a,b,c,d,ink,material=0){face([a,b,c,d],ink,material)}
  // A three-dimensional square-section member, including vertical mullions.
  function bar(face,a,b,width,ink,material=0){
    const d=b.map((v,i)=>v-a[i]),length=Math.hypot(...d);
    if(length<.01)return;
    const span=Math.hypot(d[0],d[2]);
    const u=span>.001?[d[2]/span,0,-d[0]/span]:[1,0,0];
    const v=[-d[1]*u[2],d[0]*u[2]-d[2]*u[0],d[1]*u[0]].map(n=>n/length);
    const corners=q=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>q.map((n,i)=>n+(u[i]*s+v[i]*t)*width/2));
    const lo=corners(a),hi=corners(b);
    for(let i=0;i<4;i++)band(face,lo[i],lo[(i+1)%4],hi[(i+1)%4],hi[i],ink,material);
  }
  function drawPitch(site,face){
    const halfW=site===hongKong?37:42,halfL=site===hongKong?65:61.5;
    const p=(x,z,h)=>at(localPitch(site,x,z),h);
    for(let j=0;j<12;j++){
      const z=-halfL+2*halfL*j/12,next=z+halfL/6;
      band(face,p(-halfW,z,.16),p(halfW,z,.16),p(halfW,next,.16),p(-halfW,next,.16),j%2?turf:'#66a263');
    }
    for(const line of pitchLines)for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[x2,z2]=line[i],d=Math.hypot(x2-x,z2-z);
      const dx=(z2-z)*.27/d,dz=(x-x2)*.27/d;
      band(face,p(x+dx,z+dz,.22),p(x2+dx,z2+dz,.22),p(x2-dx,z2-dz,.22),p(x-dx,z-dz,.22),paint);
    }
    for(const end of [-51,51]){
      for(const x of [-3.66,3.66])bar(face,p(x,end,.2),p(x,end,2.65),.3,paint);
      bar(face,p(-3.66,end,2.65),p(3.66,end,2.65),.3,paint);
    }
  }
  function bowl(site,rows,face){
    const pearl=site===kaiTak;
    const point=(section,t)=>{
      const {inner,outer}=section;
      const sideWeight=Math.min(1,Math.abs(outer[0])/(pearl?84:61));
      const h=pearl?31:11+18*sideWeight**2*Math.max(0,1-(outer[1]/98)**4);
      return at(blend(inner,outer,t*(pearl?.81:.94)),.5+h*t);
    };
    for(let i=0;i<rows.length;i++){
      const a=rows[i],b=rows[(i+1)%rows.length],lastA=point(a,1),lastB=point(b,1);
      // Outside of the bowl doubles as a retaining wall on the So Kon Po slope.
      band(face,at([lastA[0],lastA[2]],-50),at([lastB[0],lastB[2]],-50),lastB,lastA,concrete);
      if(!pearl){
        const edge=(p,y)=>[p[0]*1.005,y,p[2]*1.005];
        for(const y of [-16,-8,0,8]){
          const top=Math.min(y+3.8,lastA[1]-.2,lastB[1]-.2);
          band(face,edge(lastA,y),edge(lastB,y),edge(lastB,top),edge(lastA,top),'#697878');
          bar(face,edge(lastA,y),edge(lastA,top),.8,concrete);
        }
      }
      for(let j=0;j<14;j++){
        const t=j/14,next=(j+1)/14,lo=point(a,t),end=point(b,t),hi=point(a,next),far=point(b,next);
        const lip=[hi[0],lo[1],hi[2]],lipB=[far[0],end[1],far[2]];
        const aisle=i%3===0;
        const palette=pearl?['#53758c','#456e87','#7577a3','#8d8dac']:['#477269','#55786c','#788176','#6a756f'];
        const ink=j===6||j===10?'#d2ccb7':palette[(Math.floor(i/3)+Math.floor(j/4))%4];
        band(face,lo,end,lipB,lip,ink);
        band(face,lip,lipB,far,hi,j===6?'#aaa99d':ink);
        if(aisle){
          const section=Math.min(.18,1.6/Math.max(1,Math.hypot(end[0]-lo[0],end[2]-lo[2])));
          const lift=p=>[p[0],p[1]+.12,p[2]];
          band(face,lift(lo),lift(blend(lo,end,section)),lift(blend(hi,far,section)),lift(hi),'#c8c6b7');
        }
      }
      face([[0,0,0],at(a.inner,0),at(b.inner,0)],'#70846b');
    }
  }
  function slice(ring,z){
    const hits=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      if((a[1]<=z&&b[1]>z)||(b[1]<=z&&a[1]>z))hits.push(blend(a,b,(z-a[1])/(b[1]-a[1]))[0]);
    }
    return [Math.min(...hits),Math.max(...hits)];
  }
  const archRise=z=>56*(1-(z/121)**2);
  const archX=(s,z)=>s*(37+4*(z/121)**2)-.021*z;
  function hongKongRoof(face){
    for(const [i,ring] of hongKong.canopies.entries()){
      const sign=i===0?-1:1;
      const zs=ring.map(p=>p[1]),lo=Math.min(...zs)+.01,hi=Math.max(...zs)-.01;
      const profile=(z,v)=>{
        const xs=slice(ring,z),x=sign<0?xs[1]+v*(xs[0]-xs[1]):xs[0]+v*(xs[1]-xs[0]);
        const scallop=2.1*(1-Math.cos((z-lo)*Math.PI/6))*.5;
        return [x,archRise(z)-3-7*v-2*Math.sin(v*Math.PI)+scallop*Math.sin(Math.PI*v),z];
      };
      const steps=[lo,hi,...zs.filter(z=>z>lo&&z<hi)];
      for(let z=lo+4;z<hi;z+=4)steps.push(z);
      const cuts=[...new Set(steps)].sort((a,b)=>a-b);
      for(let j=1;j<cuts.length;j++){
        const a=cuts[j-1],b=cuts[j];
        for(let k=0;k<4;k++)band(face,profile(a,k/4),profile(b,k/4),profile(b,(k+1)/4),profile(a,(k+1)/4),'#efefdf');
        bar(face,profile(a,1),profile(b,1),.55,'#b1bab8');
      }
      const top=z=>[archX(sign,z),archRise(z)+.6,z];
      const chord=(z,side)=>[archX(sign,z)+side*1.6,Math.max(.4,archRise(z)-3.1),z];
      for(const end of [-120,120]){
        const x=archX(sign,end);
        for(const side of [-1,1]){
          band(face,[x-3,-40,end+side*4],[x+3,-40,end+side*4],[x+2,2,end+side*2],[x-2,2,end+side*2],'#bfc3ba');
          band(face,[x+side*3,-40,end-4],[x+side*3,-40,end+4],[x+side*2,2,end+2],[x+side*2,2,end-2],'#bfc3ba');
        }
      }
      for(let j=0;j<40;j++){
        const a=-120+j*6,b=a+6;
        bar(face,top(a),top(b),.82,steel);
        for(const side of [-1,1]){
          bar(face,chord(a,side),chord(b,side),.65,steel);
          bar(face,chord(a,side),top(b),.44,'#bec8cb');
          if(j%2===0)bar(face,chord(a,side),top(a),.35,'#bdc8c9');
        }
        if(j>7&&j<33&&j%2===0)bar(face,chord(a,-1),chord(a,1),.8,'#edf1dd',57);
      }
    }
    // Curved stepped approach beneath the north arch springings. The stairs
    // return to the low end of the coarse hillside outside the stadium bowl.
    function stepPoint(u,t){
      const c=Math.sqrt(1-u*u*.68);
      return [u*(78+10*t),5-29*t,-46-(49+48*t)*c];
    }
    for(let row=0;row<15;row++){
      const t=row/15,next=(row+1)/15;
      for(let n=0;n<24;n++){
        const u=n/12-1,v=(n+1)/12-1;
        const a=stepPoint(u,t),b=stepPoint(v,t),c=stepPoint(v,next),d=stepPoint(u,next);
        const lo=[d[0],a[1],d[2]],hi=[c[0],b[1],c[2]];
        band(face,a,b,hi,lo,row%3===0?'#c9c5b9':'#b1b2ab');
        band(face,lo,hi,c,d,'#96978d');
      }
    }
    // The two south-end screen housings are visible between the canopies.
    for(const x of [-10,10]){
      for(const dx of [-5,5])bar(face,[x+dx,9,95],[x+dx,21,95],.9,steel);
      band(face,[x-7,16,95],[x+7,16,95],[x+7,23,95],[x-7,23,95],'#3a484a');
    }
  }
  function kaiTakRoof(rows,face){
    const panels=['#657ea8','#777cb0','#748bb5','#558eaa','#768db9','#8e83b2','#6097a7'];
    const rim=(s,f,h)=>at(s.outer.map(k=>k*f),h);
    for(let i=0;i<rows.length;i++){
      const a=rows[i],b=rows[(i+1)%rows.length];
      // The flared lower shell, full outer rim and tapering shoulders wrap the oval.
      const levels=[[.84,-1],[.87,9],[.98,27],[1,37],[.97,44]];
      const glass=a.outer[1]>94&&b.outer[1]>94&&Math.abs((a.outer[0]+b.outer[0])/2)<57;
      for(let j=1;j<levels.length;j++){
        const lo=levels[j-1],hi=levels[j],p=rim(a,...lo),q=rim(b,...lo),r=rim(b,...hi),s=rim(a,...hi);
        const glazed=glass&&j<=3;
        if(glazed){
          band(face,p,q,r,s,'#7cabb1',.21);
          bar(face,p,s,.62,'#b5c6cc');bar(face,s,r,.52,'#cedcdc');
        }else{
          face([p,q,r],panels[(i+j)%panels.length],21);
          face([p,r,s],panels[(i+2*j+1)%panels.length],21);
        }
      }
      const crown=(s,t)=>at(blend(s.outer.map(v=>v*.97),s.inner,t),44+12*Math.sin(t*Math.PI/2));
      for(let j=0;j<4;j++)band(face,crown(a,j/4),crown(b,j/4),crown(b,(j+1)/4),crown(a,(j+1)/4),
        j===3?'#dadbdb':['#c5c9cc','#d1d2d0','#e3e2dd'][j]);
      const e=crown(a,1),f=crown(b,1);
      band(face,e,f,[f[0],f[1]-3,f[2]],[e[0],e[1]-3,e[2]],'#9caaad');
      if(i%2===0)bar(face,crown(a,.08),crown(a,.96),.44,'#b2b9bd');
      if(i%3===0)bar(face,[e[0],e[1]-2.6,e[2]],[f[0],f[1]-2.6,f[2]],.65,'#fcf1ce',57);
    }
    // Four east–west rail trusses. Their top chords and cross-bracing span the opening.
    for(const z of [-65,-22,22,65]){
      for(const side of [-1,1]){
        bar(face,[-45,55,z+side*.85],[45,55,z+side*.85],.54,'#9ba8b2');
      }
      bar(face,[-45,51.8,z],[45,51.8,z],.62,'#9ba8b2');
      for(let x=-43;x<42.9;x+=8.6){
        bar(face,[x,55,z],[x+4.3,51.8,z],.38,steel);
        bar(face,[x+4.3,51.8,z],[x+8.6,55,z],.38,steel);
      }
    }
    // Parked sliding leaves sit on opposite sides of the rectangular oculus.
    for(const side of [-1,1]){
      for(let j=0;j<8;j++){
        const z=-71+j*17.75,next=z+17.75;
        const p=(width,h,v)=>at(localPitch(kaiTak,side*width,v),h);
        band(face,p(44.4,56.8,z),p(79,51.1,z),p(79,51.1,next),p(44.4,56.8,next),j%2?'#d4d7d8':'#e2e2de');
        bar(face,p(44.4,56.9,z),p(79,51.2,z),.55,'#b7c0c4');
      }
    }
  }
  function draw(site,face){
    const rows=sections(site);
    bowl(site,rows,face);
    drawPitch(site,face);
    if(site===hongKong)hongKongRoof(face);
    else kaiTakRoof(rows,face);
  }
  // Pitch and stands use a single level deck in the relief model. The broad Kai Tak
  // podium remains in the city packet. At So Kon Po the coarse hillside rises west.
  function floor(site,ground){
    const [x,z]=site.point;
    if(site===kaiTak)return ground(x,z)+16;
    return Math.max(...rect(40,67).map(([u,v])=>ground(x+u,z+v)),ground(x,z))+1.2;
  }
  function replaces(east,south,height,style){
    return style===8&&Math.abs(height-54)<.1&&Math.abs(east+736.39)<1&&Math.abs(south-12503.79)<1;
  }
  function chart(parent,element){
    for(const site of sites){
      const [cx,cz]=site.point,g=element('g',{'data-stadium':site.id,transform:'translate('+cx+' '+cz+')'},parent);
      const shape=(points,fill,stroke='none',weight=0,close=true)=>element('path',{
        d:'M'+points.map(p=>p.map(v=>+v.toFixed(2)).join(' ')).join('L')+(close?'Z':''),
        fill,stroke,'stroke-width':weight,'stroke-linejoin':'round'},g);
      shape(site.outer,site===kaiTak?'#758cb0':'#babcae','#586c71',1.4);
      const rows=sections(site);
      for(const t of [.83,.66,.49,.3,.15]){
        shape(rows.map(s=>blend(s.inner,s.outer,t)),site===kaiTak?'#7994ab':'#849890','#a8ad9c',.8);
      }
      const extent=site===kaiTak?[42,61.5]:[37,65];
      shape(rect(...extent).map(p=>localPitch(site,...p)),turf);
      for(const line of pitchLines)shape(line.map(p=>localPitch(site,...p)),'none',paint,.55,false);
      if(site===hongKong){
        for(const [i,r] of site.canopies.entries()){
          shape(r,'#eeeede','#85959c',1);
          for(let z=-66;z<80;z+=12)shape(slice(r,z).map(x=>[x,z]),'none','#b2c0bd',.65,false);
          shape(Array.from({length:21},(_,n)=>[archX(i?1:-1,n*12-120),n*12-120]),'none','#617784',1.2,false);
        }
      }else{
        const outline=rows.map(s=>s.outer.map(v=>v*.97)),inner=rows.map(s=>s.inner);
        const path=r=>'M'+r.map(p=>p.map(v=>+v.toFixed(2)).join(' ')).join('L')+'Z';
        element('path',{d:path(outline)+path(inner),fill:'#dddedb','fill-rule':'evenodd',stroke:'#8995ac','stroke-width':1.3},g);
        for(const z of [-65,-22,22,65])shape([[-86,z],[86,z]],'none','#adb7bf',.9,false);
      }
    }
  }
  return {sites,draw,floor,chart,replaces};
})();
if(typeof module!=='undefined')module.exports=HarbourStadiums;
