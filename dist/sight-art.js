/* The same architectural forms are projected onto the chart and into the terrain. */
const HarbourSightArt=(()=>{
  const S=typeof module==='undefined'?HarbourSights:require('./sights.js');
  const styles={garden:['#a9bd92',.025],plaza:['#ded3bc',.04],track:['#bd7964',.052],pitch:['#8faf82',.06],
    water:['#7eafb1',.067],walk:['#e7dbc5',.075,2.8],rail:['#70695b',.08,2.6]};
  const silks=['#f4bf43','#e65f66','#70b9d4'];
  Object.assign(styles,{turf:['#69a469',.106],'all-weather':['#c49b76',.105],paddock:['#7eb06d',.12],'field-line':['#edf0d5',.16,1.05],'running-path':['#bb836c',.09,3]});
  function model(stop,emit){
    if(!stop.model)return;
    const [length,width,angle]=stop.size,cs=Math.cos(angle),sn=Math.sin(angle);
    const point=(x,y,z)=>[stop.point[0]+x*cs-z*sn,y,stop.point[1]+x*sn+z*cs];
    const face=(pts,col)=>emit(pts.map(([x,y,z])=>point(x,y,z)),col);
    const rect=(x,z,w,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2,z+b*d/2]);
    const oval=(x,z,w,d,n=12)=>Array.from({length:n},(_,i)=>[x+w*Math.cos(i*2*Math.PI/n),z+d*Math.sin(i*2*Math.PI/n)]);
    function band(base,y,top,h,wall,roof){
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length,a=base[i],b=base[j],c=top[j],d=top[i];
        face([[a[0],y,a[1]],[b[0],y,b[1]],[c[0],h,c[1]],[d[0],h,d[1]]],wall);
      }
      if(roof)face(top.map(([x,z])=>[x,h,z]),roof);
    }
    function box(x,z,w,d,y,h,wall,roof){const r=rect(x,z,w,d);band(r,y,r,h,wall,roof||wall)}
    function drum(x,z,rx,rz,y,h,col,cap=col,n=12){const r=oval(x,z,rx,rz,n);band(r,y,r,h,col,cap)}
    function cone(x,z,rx,rz,y,h,col,n=12){
      const r=oval(x,z,rx,rz,n);
      for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];face([[a[0],y,a[1]],[b[0],y,b[1]],[x,h,z]],col)}
    }
    function sphere(x,z,y,rx,rz,ry,col){
      let prev=oval(x,z,.08,.08);
      for(let i=1;i<=8;i++){
        const a=-Math.PI/2+Math.PI*i/8,b=a-Math.PI/8;
        const next=oval(x,z,Math.max(.08,Math.cos(a)*rx),Math.max(.08,Math.cos(a)*rz));
        band(prev,y+ry*Math.sin(b),next,y+ry*Math.sin(a),col);prev=next;
      }
    }
    function hip(x,z,w,d,y,h,col){
      const bottom=rect(x,z,w,d),top=rect(x,z,Math.max(w-d*.77,w*.2),.22);
      band(bottom,y,top,h,col,col);
    }
    function turret(x,z,r,y,h,spire,col){
      drum(x,z,r,r,y,h,'#e6c8b0','#e3bea2',10);
      drum(x,z,r*1.13,r*1.13,h-.7,h+.3,'#e9d3ac',undefined,10);
      cone(x,z,r*1.24,r*1.24,h+.3,spire,col,10);cone(x,z,.24,.24,spire-.4,spire+1.8,'#d2a448',6);
    }
    if(stop.field){
 const L=length,D=width,W='#f8ebca',R='#ac4832',B='#256078',G='#447865',Y='#eeb044',T='#835239',S='#9bbec6',A='#403837',m=stop.model
 const hall=(w,d,h,c,roof)=>{box(0,0,w,d,0,h,c,roof)
 for(let j of [-1,1])for(let i=-3;i<=3;i++){box(i*w/8,j*d*.503,w*.088,.3,h*.27,h*.72,B);box((i+.48)*w/8,j*d*.51,.5,.5,0,h,W)}}
 const clock=(x,y,z,r)=>{for(let i=0;i<12;i++){const p=a=>[x+r*Math.sin(a*Math.PI/6),y+r*Math.cos(a*Math.PI/6),z]
 face([[x,y,z],p(i),p(i+1)],W)}box(x,z+.1,.22,.2,y,y+r*.78,A);box(x+r*.3,z+.1,r*.6,.2,y,y+.21,A)}
 const hut=(x,z,w,d,h,c,r)=>{box(x,z,w,d,0,h,c);hip(x,z,w+1,d+1,h,h+d*.31,r);box(x,z+d/2,w*.35,.45,0,h*.68,A)}
 switch(m){
 case 'arch':case 'gate':
 for(let i of [-1,1]){box(i*L*.43,0,3,4,0,12,W);cone(i*L*.43,0,3,3,12,16,B)}
 for(let i=-8;i<=8;i++){let y=12-i*i*.061;box(i*L/19,0,L/18,D*.6,y-2,y,B);box(i*L/19,0,L/18,D*.63,y,y+.32,Y)
 if(m==='gate'&&i%3===0){drum(i*L/19,0,.55,.55,0,10,W);cone(i*L/19,0,6,8,7,10,S)}}break
 case 'cable':case 'train':
 hall(L*.94,D*.84,9,m==='train'?R:S,B)
 for(let i=-6;i<6;i++){let f=(n,x)=>[x,10+7*Math.cos(n*.26),D*.48*Math.sin(n*.26)]
 face([f(i,-L/2),f(i,L/2),f(i+1,L/2),f(i+1,-L/2)],i%2?S:B)
 for(let j=-3;j<=3;j++){let x=L*j/6;face([f(i,x),f(i,x+.8),f(i+1,x+.8),f(i+1,x)].map(([a,b,c])=>[a,b+.3,c]),m==='train'?R:W)}}
 for(let j of [-1,1])for(let i of [-1,1])box(j*L*.47,i*D*.18,1,D*.28,0,8,A)
 break
 case 'street':case 'shops':case 'fjord':
 for(let j of m==='shops'?[-1,1]:[1])for(let i=-3;i<=3;i++){
 let x=i*L/7,z=m==='shops'?j*18:0,w=L/7-.2,h=11+(i*i%5),c=[W,'#ce9172','#8ab7a9',Y][i+3&3]
 box(x,z,w,D,0,h,c);hip(x,z,w,D,h,h+(m==='fjord'?10:2),i%2?G:R)
 for(let v of [-1,1]){for(let a of [-.22,.22])box(x+a*w,z+v*D/2,w*.27,.4,6,h-1.8,B)
 box(x,z+v*D/2,w,.9,4,5,W);box(x,z+v*D/2,w*.62,.4,0,3.7,T)}
 if(m==='street')box(x+w*.38,z+D*.61,1,2,5,11,R)}
 if(m==='fjord')turret(17,12,5,0,22,37,B);break
 case 'dome':drum(0,0,20,16,0,10,T);sphere(0,0,10,21,17,8,G);for(let i=-2;i<=2;i++)sphere(3*i,16,1,2,2,3,'#968570');break
 case 'round':
 drum(0,0,L*.48,L*.48,0,1,R);for(let i=0;i<16;i++){let p=oval(0,0,L*.5,L*.5,16)
 let [x,z]=p[i],[u,v]=p[(i+1)%16];drum(x*.86,z*.86,.22,.22,1,8,Y)
 face([[x,8,z],[u,8,v],[0,13,0]],i%2?W:stop.id==='merry'?R:B)}
 sphere(0,0,13,1,1,1,Y);break
 case 'ice':hall(L,D,12,S,W);for(let i=-2;i<=2;i++)cone(i*10,0,13,22,12,20+i*i,W,5);break
 case 'river':case 'shed':case 'market':
 for(let i=-1;i<=1;i++){let x=i*L*.33;box(x,0,L*.33,D*.7,0,2,T)
 for(let j of [-1,1])for(let v of [-1,1])box(x+j*L*.13,v*D*.29,.7,.7,2,8,T)
 hip(x,0,L*.35,D*.75,8,12+i%2,m==='market'?[Y,R,G][i+1]:m==='shed'?G:'#c19255')
 if(m==='shed')box(x,2,4,4,2,5+i,T)}break
 case 'tower':case 'drop':
 let H=m==='tower'?68:30
 drum(0,0,3,3,0,H,W);drum(0,0,5,5,H,H+2,R)
 if(m==='tower'){drum(0,0,9,9,44,49,B);cone(0,0,10,10,49,53,S);drum(0,0,10,10,43,44,Y)}
 else for(let [x,z] of oval(0,0,8,8,6)){drum(x,z,.14,.14,1,H,A);sphere(x,z,20+x,4,4,2,G);box(x,z,3,2,13+x,15+x,Y)}break
 case 'water':case 'spring':
 drum(0,0,12,12,0,1.5,W,'#56bccc',24)
 for(let [x,z]of oval(0,0,8,8,9))cone(x,z,.7,.7,1.5,5,S)
 if(m==='spring'){box(6,0,4,4,1,8,T);drum(6,0,4,4,8,13,T);cone(6,0,5,5,13,16,R)}
 else sphere(0,0,4,5,3,3,B)
 break
 case 'depot':hall(L,D,10,R,W);hip(0,0,L+2,D+2,10,15,G);box(0,0,8,9,10,19,W);clock(0,16,4.6,2);hip(0,0,10,11,19,26,G);break
 case 'clock':hall(L,D*.7,14,W,S)
 for(let i=-5;i<=5;i++){let h=18+(i*i%8);box(i*7,19,7,7,0,h,i%2?W:'#dfb9bc');cone(i*7,19,5,5,h,h+6,i%3?Y:B,4)}
 box(0,20,12,10,0,31,Y);clock(0,25,25.2,5);cone(0,20,8,8,31,39,Y,4);break
 case 'ridge':case 'mine':
 for(let i=-2;i<=2;i++){let x=i*L*.16,h=34-i*i*4,c=m==='mine'?'#ae6941':'#8298ad'
 band(oval(x,-5,16,16,7),0,oval(x+2,-5,6,5,7),h,c,c);cone(x+2,-5,7,6,h-1,h+5,m==='mine'?T:W,7)}
 hut(0,14,23,13,10,T,m==='mine'?R:G);break
 case 'track':
 for(let i=-16;i<16;i++){let p=(n,z)=>[24*Math.sin(n*.095),3+26*(1-Math.cos(n*.095)),z]
 face([p(i,-3),p(i,3),p(i+1,3),p(i+1,-3)],'#f57d22')
 if(i%3===0){let [x,y]=p(i,0);box(x,0,.7,4,0,y,B)}}break
 case 'orbit':
 drum(0,0,12,12,0,3,B);sphere(0,0,9,5,5,5,Y)
 for(let j of [-1,1])for(let i=0;i<28;i++){let p=(a,r)=>[r*Math.cos(a*.2244),10+j*r*.64*Math.sin(a*.2244),r*.66*Math.sin(a*.2244)]
 face([p(i,11),p(i,12),p(i+1,12),p(i+1,11)],j>0?R:S)}break
 case 'expo':hall(L,D,17,B,S);for(let i=-4;i<=4;i++)box(i*7,0,2,D+3,0,20-Math.abs(i)*.6,R);break
 default:throw Error(m)
 }
 return
}

    switch(stop.model){
    case 'grandstand':{
      // Cross sections follow the mapped footprint, including the bend at Happy Valley.
      // The last coordinate in each section is the side facing the home straight.
      const height=stop.id==='stand'?32:38;
      const strip=(a,t,y)=>[a[0],y,a[1]+(a[2]-a[1])*t];
      for(let i=1;i<stop.sections.length;i++){
        const a=stop.sections[i-1],b=stop.sections[i];
        const quad=(u,y,v,h,ink)=>face([strip(a,u,y),strip(b,u,y),strip(b,v,h),strip(a,v,h)],ink);
        quad(0,0,0,height*.85,'#aca99c');quad(0,height*.85,.39,height*.85,'#ccd0c4');
        quad(.39,0,.39,height*.85,'#afbbba');
        for(const level of [.37,.55,.72])quad(.393,height*level,.393,height*(level+.075),'#56818a');
        for(let row=0;row<10;row++){
          const front=1-.061*row,rear=front-.061,y=2+row*1.42;
          quad(front,y-1.48,front,y,'#e6d7b5');
          quad(front,y,rear,y,i%5===0?'#c7ba9f':row%3===0?'#7d9b8d':'#8ba9a1');
        }
        quad(.04,height*.92,.72,height,'#d4ddd4');quad(.72,height-1,.72,height,'#8a9c97');
        if(i%2===0){
          const [x,,z]=strip(a,.39,0);box(x,z,1.15,1.15,height*.82,height*.98,'#657c79');
        }
        if(i===1||i===stop.sections.length-1){
          const e=i===1?a:b,point=(t,y)=>strip(e,t,y);
          face([point(0,0),point(.39,0),point(.39,height*.85),point(0,height*.85)],'#b5afa1');
          face([point(.39,0),point(1,0),point(1,2),point(.39,16.1)],'#c2baa8');
        }
      }break;
    }
    case 'paddock-roof':{
      // Two open roof panels leave the parade ring visible between the galleries.
      const l=length*.77,w=width*.76;
      for(const side of [-1,1]){
        for(let bay=0;bay<8;bay++){
          const a=(-.5+bay/8)*l,b=a+l/8;
          const near=side*w*.25,far=side*w*.5,crest=side*w*.39;
          face([[a,15,near],[b,15,near],[b,18,crest],[a,18,crest]],bay%2?'#e2e6db':'#d8e0d7');
          face([[a,18,crest],[b,18,crest],[b,13,far],[a,13,far]],'#b5c5c3');
          box(a,far,1.1,1.1,0,13,'#6b8582');
        }
      }break;
    }
    case 'hku-main':{
      const brick='#b66d54',granite='#e7d5b4',slate='#85918b';
      const floor=14,roofPoints=[];
      for(const [ringIndex,ring] of stop.rings.entries()){
        const signed=ring.slice(1).reduce((sum,[x,z],i)=>sum+ring[i][0]*z-x*ring[i][1],0);
        const outside=Math.sign(signed)*(ringIndex===0?1:-1);
        for(let i=1;i<ring.length;i++){
          const [x,z]=ring[i-1],[u,v]=ring[i];
          face([[x,0,z],[u,0,v],[u,floor,v],[x,floor,z]],brick);
          face([[x,floor-.75,z],[u,floor-.75,v],[u,floor,v],[x,floor,z]],granite);
          const dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
          // Reveal the window bays at close range on both the street and courtyard elevations.
          const bays=Math.floor(len/4.7);
          const pane=(along,h,depth)=>[x+dx*along/len+outside*dz*depth/len,h,z+dz*along/len-outside*dx*depth/len];
          for(let k=0;k<bays;k++){
            const mid=len*(k+.5)/bays,half=Math.min(1.45,len/bays*.32);
            for(const sill of [1.1,5.5,9.9]){
              const top=sill+2.7;
              face([pane(mid-half,sill,.09),pane(mid+half,sill,.09),pane(mid+half,top-.55,.09),
                pane(mid+half*.60,top,.09),pane(mid-half*.60,top,.09),pane(mid-half,top-.55,.09)],'#465858');
              face([pane(mid-half-.16,sill-.18,.12),pane(mid+half+.16,sill-.18,.12),
                pane(mid+half+.16,sill+.06,.12),pane(mid-half-.16,sill+.06,.12)],granite);
            }
          }
          roofPoints.push([x,floor,z]);
        }
      }
      for(let i=0;i<stop.roof.length;i+=3)face(stop.roof.slice(i,i+3).map(k=>roofPoints[k]),slate);
      // Pitched wings surround the four wells, with Loke Yew Hall on the centre line.
      function pitched(x,z,w,d,rise){
        const base=rect(x,z,w,d),ridge=w>=d?rect(x,z,w-d*.68,.3):rect(x,z,.3,d-w*.68);
        for(let side=0;side<4;side++){
          const j=(side+1)%4,at=(p,y)=>[p[0],y,p[1]];
          face([at(base[side],floor),at(base[j],floor),at(ridge[j],floor+rise),at(ridge[side],floor+rise)],
            ['#87958f','#788a85','#93a099','#7f8d89'][side]);
        }
      }
      pitched(-31.5,0,18,68,4);pitched(33.6,.8,15.6,66,3.7);
      pitched(1.9,.3,15.2,60,5.2);pitched(.1,1.3,80,9.7,3.1);
      pitched(0,-26.2,80,12.8,3.6);pitched(0,28.4,81,12,3.4);
      box(0,-32,15,11,13,15.5,granite);hip(0,-31,19,13,15.5,18,slate);
      box(0,-34.5,8,7.2,17,23,granite);
      const dial=Array.from({length:16},(_,i)=>[2.2*Math.cos(i*Math.PI/8),20+2.2*Math.sin(i*Math.PI/8),-38.19]);
      face(dial,'#fff4ce');
      face([[-.15,19.9,-38.22],[.22,19.9,-38.22],[.17,21.65,-38.22],[-.12,21.65,-38.22]],'#41534e');
      face([[-.1,20,-38.24],[.05,19.78,-38.24],[-1.3,19.2,-38.24],[-1.4,19.5,-38.24]],'#41534e');
      hip(0,-34.5,9.6,8.5,23,26.4,slate);
      for(const x of [-35,-27,27,35]){
        drum(x,-32,2.25,2.25,13.8,17.8,granite);sphere(x,-32,17.9,2.4,2.4,2.3,slate);
      }
      for(const x of [-23,-17,-11,-5,1,7,13,19,25]){
        drum(x,-36.2,.62,.62,.1,10.5,granite,granite,8);
      }
      break;
    }
    case 'hku-dome':{
      const brick='#bd7059',stone='#ecdbba',slate='#82918c';
      for(const side of [-1,1]){
        box(side*length*.30,0,length*.38,width*.57,0,7.8,brick,stone);
        hip(side*length*.30,0,length*.41,width*.61,7.8,9.2,slate);
        for(const bay of [-1,0,1]){
          const x=side*length*.30+bay*length*.115;
          for(const z of [-1,1])for(const y of [1.4,4.7])
            box(x,z*width*.289,1.45,.2,y,y+2,'#526561',stone);
        }
      }
      drum(0,0,6.5,6.5,0,8.8,brick,stone,20);
      drum(0,0,6.8,6.8,8.2,9.2,stone,stone,20);
      sphere(0,0,9,6.1,6.1,4.9,slate);
      drum(0,0,1.2,1.2,13.5,15.1,stone);cone(0,0,1.55,1.55,15.1,16.1,slate);
      break;
    }
    case 'sundial':{
      drum(0,0,10,10,0,.36,'#a5c6c4','#759ba1',24);
      for(let i=0;i<3;i++)drum(0,0,5.8-i,5.8-i,.36+.28*i,.64+.28*i,'#e1d4bc',undefined,20);
      const red='#b23729',dark='#873528';
      for(const sign of [-1,1]){
        const a=[0,1.2,0],b=[sign*4.3,5.7,-1.3],c=[sign*1.4,4.7,1],d=[sign*.4,2,1.7];
        face([a,b,c,d],red);face([b,[sign*2.3,4.6,-1.8],a],dark);
      }
      face([[-.6,1.2,0],[.7,1.2,0],[1.9,7.4,-2.2]],red);break;
    }
    case 'castle':{
      const l=length,w=width;
      box(0,0,l*.80,w*.73,0,8,'#d8bdad','#d9ba9a');
      box(-1,0,l*.49,w*.71,8,17,'#efceb8');hip(-1,0,l*.55,w*.76,17,23,'#778eae');
      for(const [a,b,r,h,sp,col] of [[-.4,-.36,2.5,12,20,'#607ea8'],[.40,-.34,2.9,14,23,'#738eb7'],[-.33,.35,3.3,19,29,'#816e9f'],
        [.32,.36,3.0,17,27,'#7291b1'],[-.21,-.12,3.6,24,36,'#6786a4'],[.19,-.16,2.9,22,33,'#cc9970'],[.05,.13,3.4,28,40,'#777eae']])
        turret(l*a,w*b,r,4,h,sp,col);
      turret(-2,-.9,3.5,16,35,49,'#7c96ba');break;
    }
    case 'mountain':{
      const r=Math.min(length,width)*.48;
      drum(0,0,r,r,0,7,'#b4c5c9','#d9e3de',32);
      for(const [s,t,y,h] of [[1,.84,7,11],[.84,.62,11,14],[.62,.33,14,22],[.33,.10,22,26]])
        band(oval(0,0,r*s,r*s,32),y,oval(0,0,r*t,r*t,32),h,'#e6e9df');
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a),w=.55;
        face([[r*c-w*s,8,r*s+w*c],[r*c+w*s,8,r*s-w*c],[r*.31*c,24,r*.31*s]],'#a6bac2');
      }
      cone(0,0,r*.11,r*.11,26,30,'#d2dfe0');break;
    }
    case 'manor':{
      box(-length*.12,0,length*.7,width*.85,0,11,'#a99982','#a19885');
      box(length*.20,0,length*.42,width*.65,0,14,'#ceb78b');hip(length*.20,0,length*.46,width*.70,14,20,'#7e8b83');
      for(const [x,z,r,h] of [[.03,-.28,4,21],[.32,.24,5,25],[.37,-.24,3.1,18]]){
        drum(length*x,width*z,r,r,0,h,'#d1b296');sphere(length*x,width*z,h,r*1.16,r*1.16,4.3,'#7e9c8a');
        cone(length*x,width*z,.7,.7,h+3,h+7,'#9a8866');
      }break;
    }
    case 'aquarium':{
      const r=oval(0,0,length*.47,width*.45,24);
      band(r,0,r,10,'#869fa4','#a8c3c0');
      band(r,10,oval(0,0,length*.37,width*.36,24),14,'#c3cdbc','#bdcfc3');
      for(let i=0;i<3;i++)band(oval(0,0,length*(.38-i*.06),width*(.37-i*.06),24),14+i*.7,
        oval(0,0,length*(.34-i*.06),width*(.33-i*.06),24),14.7+i*.7,'#a5bdb7','#c3d1c5');
      break;
    }
    case 'theatre':{
      for(let i=0;i<6;i++)box(0,-width*.4+i*width*.14,length*(.75+.035*i),width*.135,0,2+i*1.2,'#b2a49b','#e3c39d');
      for(const x of [-.4,0,.4])box(x*length,width*.36,.8,.8,6,13,'#8b9b98');
      band(rect(0,width*.30,length,width*.38),12,rect(0,width*.30,length,width*.40),13,'#acbab4','#dbdfce');break;
    }
    case 'buddha':{
      for(let i=0;i<4;i++)drum(0,0,20-i*2.1,20-i*2.1,i*1.65,(i+1)*1.65,'#aea58d','#c6c0a3',28);
      drum(0,0,10,10,6.6,9,'#84735d','#94866c',24);
      const bronze='#6d7968',light='#7e8874';
      sphere(0,-.8,11.5,8.7,6.3,3.3,bronze);sphere(0,.9,18.2,5.9,3.8,8.8,bronze);
      sphere(-4.7,-1.5,18.9,2.1,2,4.1,bronze);sphere(-5.5,-2.9,22.9,1.4,1.1,2.8,light);
      sphere(4.3,-1.7,15.6,1.9,2.8,3.2,bronze);sphere(2.6,-4.1,13.9,2.7,1.5,1.1,light);
      sphere(0,.45,28.2,3.3,3.1,4.3,light);sphere(0,.8,30.0,3.4,3.1,2.8,'#576653');
      sphere(0,1,32.4,1.4,1.4,1.6,'#576653');break;
    }
    case 'temple':{
      const high=Math.min(16,Math.max(9,width*.58)),gold=stop.id==='grand-hall'||stop.id==='monastery';
      box(0,0,length,width,0,1.4,'#b5ad9b');box(0,0,length*.80,width*.75,1.4,high*.60,gold?'#ad6850':'#855c45');
      for(const s of [-1,1])for(let i=-2;i<=2;i++)box(i*length*.17,s*width*.4,.65,.65,1.4,high*.64,'#aa7450');
      const tiles=gold?'#bb985b':'#697b78';
      hip(0,0,length*1.03,width*1.04,high*.62,high*.89,tiles);
      box(0,0,length*.64,width*.48,high*.76,high*.91,'#916746');
      hip(0,0,length*.87,width*.74,high*.91,high*1.38,tiles);
      box(0,0,Math.max(length*.3,length*.87-width*.57),.65,high*1.38,high*1.42,gold?'#d3ae65':'#87918a');break;
    }
    case 'pavilion':{
      drum(0,0,6.5,6.5,0,.85,'#b08c53','#dfc280',8);
      for(let i=0;i<8;i++){const a=i*Math.PI/4;drum(4*Math.cos(a),4*Math.sin(a),.35,.35,.85,4.8,'#be9236',undefined,6)}
      for(const [r,y,h] of [[6,4.3,7],[4.6,7,9.5],[3.1,9.5,12.8]]){
        drum(0,0,r*.65,r*.65,y-1,y,'#bb913c',undefined,8);cone(0,0,r,r,y,h,'#e3b951',8);
      }
      cone(0,0,.4,.4,12,14,'#d7a73b');break;
    }
    case 'peak':{
      const l=length,w=width;
      box(0,0,l*.71,w*.78,0,15,'#91a4a6','#bdc8c8');
      for(const x of [-.22,.22])box(x*l,0,l*.12,w*.62,14,26,'#8e9c9e');
      for(const [a,b,y,h] of [[.53,.65,24,27],[.65,.78,27,30],[.78,.90,30,34],[.90,.99,34,39],[.99,1,39,44]])
        band(rect(0,0,l*a,w*(.40+a*.55)),y,rect(0,0,l*b,w*(.40+b*.55)),h,'#b2c2c4','#c8d1cf');
      box(0,0,l*.96,w*.89,44,45.5,'#7e989f','#b5c7c9');break;
    }
    }
  }
  function chart(parent,id){
    const ns='http://www.w3.org/2000/svg',make=(tag,attrs,group)=>{
      const el=document.createElementNS(ns,tag);for(const [key,v] of Object.entries(attrs))el.setAttribute(key,v);group.append(el);return el;
    },path=pts=>'M'+pts.map(p=>p.join(' ')).join('L');
    const site=S.sites[id];
    {
      const g=make('g',{'data-landmark-site':id},parent);
      for(const kind of ['garden','plaza','track','turf','all-weather','pitch','paddock','water'])for(const [key,rings] of site.spaces)
        if(key===kind)make('path',{d:rings.map(r=>path(r)+'Z').join(''),fill:styles[key][0],'fill-rule':'evenodd',
          ...(key==='turf'?{stroke:'#ececda','stroke-width':2.2}:key==='paddock'?{stroke:'#b48e76','stroke-width':4}:{})},g);
      for(const [key,pts] of site.routes)make('path',{d:path(pts),fill:'none',stroke:styles[key][0],'stroke-width':styles[key][2]||2},g);
      for(const [style,d] of site.chart)make('path',{d,class:style,'fill-rule':'evenodd'},g);
      for(const stop of site.stops)model(stop,(pts,colour)=>{
        let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=(a[0]-pts[0][0])*(b[2]-pts[0][2])-(a[2]-pts[0][2])*(b[0]-pts[0][0])}
        if(Math.abs(area)>.05)make('path',{d:path(pts.map(([x,,z])=>[+x.toFixed(1),+z.toFixed(1)]))+'Z',fill:colour,'data-roof':stop.id},g);
      });
      for(const pts of site.cables)make('path',{d:path(pts),fill:'none',stroke:'#627270','stroke-width':1.25},g);
      return g;
    }
  }
  return {model,chart,styles,silks};
})();
if(typeof module!=='undefined')module.exports=HarbourSightArt;
