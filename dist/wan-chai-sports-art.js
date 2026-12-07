/* Native Wan Chai venue fixtures. Metres are [east,height,south], relative to a
   single local ground anchor per fixture. Sources and reconstruction limits are
   in docs/wan-chai-sports.md. No DOM, network or WebGL dependencies. */
const HarbourWanChaiSportsArt=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourWanChaiSportsData:require('./wan-chai-sports-data.js');
  const athletics='wan-chai-sports-ground',southorn='southorn-playground';
  // Insertion order also controls the chart's area and line paint order.
  const styles={
    'wcs-paving':['#a6aa9c',.081,0], 'southorn-paving':['#b18a79',.081,0],
    'wcs-apron':['#b86a56',.096,0], 'wcs-track':['#b36151',.100,0],
    'wcs-grass':['#77a56a',.102,0], 'wcs-runway':['#a95849',.104,0],
    'wcs-sand':['#dfc495',.107,0], 'wcs-vault-mat':['#59949c',.108,0],
    'wcs-stand':['#aaa89c',.101,0], 'southorn-football':['#638f7b',.103,0],
    'southorn-basketball':['#749d83',.103,0], 'southorn-key':['#7e9e72',.106,0],
    'southorn-play':['#c29172',.101,0]
  };
  const lineStyles={
    'wcs-warmup':['#aa6654',2.7,.102], 'wcs-warmup-centre':['#e6c7ac',.16,.107],
    'wcs-sector':['#d0d7ad',.17,.109], 'wcs-lane':['#f5ddc8',.20,.111],
    'wcs-sprint':['#f1d7c2',.20,.112], 'wcs-finish':['#f9e8d5',.36,.114],
    'southorn-paint':['#f0e9d1',.17,.113]
  };
  const stands=Object.values(data).flatMap(site=>site.stands);
  function applyGrade(grid,heights,coast){
    if(Math.abs(grid.x0+979.89783)>.001||Math.abs(grid.z0+406.56583)>.001||
       Math.abs(grid.step-2.2)>.00001)return;
    for(const site of Object.values(data))for(const [col,row,decimetres] of site.grade){
      if(col>=grid.cols||row>=grid.rows)continue;
      const i=row*grid.cols+col;
      heights[i]=.12+.0029*decimetres*Math.max(0,Math.min(1,coast[i]/32));
    }
  }
  function replaces(east,south,height){
    if(east<-3381||east>-2783||south<17059||south>17567)return false;
    return stands.some(s=>Math.abs(east-s.centre[0])<.12 && Math.abs(south-s.centre[1])<.12 &&
      Math.abs(height-s.height)<.051);
  }
  const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const mix=(a,b,t)=>a+(b-a)*t;
  const steel='#6b7777',concrete='#bdb8a8',seatBase='#a39d8d',light='#e5e0d3';

  function grandstand(record,large,put,bar){
    const ring=[...record.ring].sort((a,b)=>a[1]-b[1]);
    const [nw,ne]=ring.slice(0,2).sort((a,b)=>a[0]-b[0]);
    const [sw,se]=ring.slice(2).sort((a,b)=>a[0]-b[0]);
    // u goes south along the sideline. v runs from the rear edge to the pitch.
    const at=(u,v,h)=>[mix(mix(nw[0],sw[0],u),mix(ne[0],se[0],u),v),h,
      mix(mix(nw[1],sw[1],u),mix(ne[1],se[1],u),v)];
    const emit=(p,ink)=>put(p,ink,.103,record.centre);
    const tile=(u,v,U,V,h,ink)=>emit([at(u,v,h),at(U,v,h),at(U,V,h),at(u,V,h)],ink);
    const wall=(u,v,U,V,low,high,ink)=>emit([at(u,v,low),at(U,V,low),at(U,V,high),at(u,v,high)],ink);
    const rows=large?12:6,bays=large?8:2,top=record.height,rise=large?.46:.34;
    const palette=large?['#c56b66','#d9a654','#718e7c','#7094a4']:['#9fa99c','#a9afa3'];
    for(let row=0;row<rows;row++){
      const front=.99-.91*row/rows,back=front-.91/rows,bottom=row*rise,h=bottom+rise;
      wall(0,front,1,front,bottom,h,seatBase);
      tile(0,front,1,back,h,concrete);
      for(let bay=0;bay<bays;bay++){
        const aisle=large?.006:.021,lo=bay/bays+aisle,hi=(bay+1)/bays-aisle;
        tile(lo,front-.012,hi,back+.016,h+.08,palette[bay%palette.length]);
      }
      wall(0,back,0,front,0,h,concrete);wall(1,back,1,front,0,h,concrete);
    }
    wall(0,.08,1,.08,0,rows*rise,'#a8a699');
    // A shallow cantilever leaves the front seats visible from the field.
    const lip=large?.73:.89,eave=(v)=>top-(large?.95:.48)*(1-v/lip);
    const baysRoof=large?24:5;
    for(let i=0;i<baysRoof;i++){
      const lo=i/baysRoof,hi=(i+1)/baysRoof;
      emit([at(lo,.01,eave(.01)),at(hi,.01,eave(.01)),at(hi,lip,eave(lip)),at(lo,lip,eave(lip))],
        i%2?'#cdd0c8':'#d7d9d0');
    }
    wall(0,lip,1,lip,top-.30,top,'#899998');
    for(let i=0;i<=(large?10:2);i++){
      const u=.02+.96*i/(large?10:2);
      bar(at(u,.12,rows*rise),at(u,.12,eave(.12)-.15),large?.17:.10,steel,emit);
      bar(at(u,.12,eave(.12)-1.05),at(u,lip-.05,top-.30),large?.13:.09,steel,emit);
      bar(at(u,.015,eave(.015)+.04),at(u,lip,top+.04),.07,'#a7b1af',emit);
    }
  }

  function basket(coords,put,bar){
    const [centre,post]=coords,emit=(p,c)=>put(p,c,.106,centre);
    const length=Math.hypot(post[0]-centre[0],post[1]-centre[1]);
    const dx=(post[0]-centre[0])/length,dz=(post[1]-centre[1])/length;
    const at=(along,across,h)=>[centre[0]+dx*along-dz*across,h,centre[1]+dz*along+dx*across];
    bar(at(length,0,.02),at(length,0,3.30),.11,'#56716c',emit);
    bar(at(length,0,2.5),at(.38,0,3.38),.08,steel,emit);
    bar(at(length,0,3.3),at(.38,0,3.38),.075,steel,emit);
    emit([at(.38,-.9,2.90),at(.38,.9,2.90),at(.38,.9,3.95),at(.38,-.9,3.95)],'#dddcd0');
    const corners=[[-.30,3.04],[.30,3.04],[.30,3.49],[-.30,3.49]];
    corners.forEach(([v,h],i)=>{
      const [V,H]=corners[(i+1)%4];
      bar(at(.365,v,h),at(.365,V,H),.021,'#a16c52',emit);
    });
    for(let i=0;i<16;i++){
      const a=Math.PI*i/8,b=Math.PI*(i+1)/8;
      const hoop=(angle,r,h)=>at(r*Math.cos(angle),r*Math.sin(angle),h);
      bar(hoop(a,.235,3.05),hoop(b,.235,3.05),.034,'#cf744b',emit);
      if(i%2===0)bar(hoop(a,.23,3.04),hoop(b,.14,2.65),.018,light,emit);
    }
  }

  function goal(coords,put,bar){
    const [a,b,rear]=coords,anchor=midpoint(a,b),emit=(p,c)=>put(p,c,.103,anchor);
    const point=(u,depth,h)=>[mix(a[0],b[0],u)+depth*(rear[0]-anchor[0]),h,
      mix(a[1],b[1],u)+depth*(rear[1]-anchor[1])];
    for(const end of [0,1]){
      bar(point(end,0,0),point(end,0,2),.065,light,emit);
      bar(point(end,0,2),point(end,1,.12),.045,light,emit);
    }
    bar(point(0,0,2),point(1,0,2),.065,light,emit);
    for(let i=1;i<12;i++)bar(point(i/12,0,1.98),point(i/12,1,.12),.014,'#b6c0af',emit);
    for(let i=1;i<=5;i++)bar(point(0,i/5,2-i*.375),point(1,i/5,2-i*.375),.016,'#b6c0af',emit);
  }

  function throwingCage(path,put,bar){
    const anchor=midpoint(path[0],path[path.length-1]),emit=(p,c)=>put(p,c,.102,anchor);
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],length=Math.hypot(a[0]-b[0],a[1]-b[1]);
      const at=(u,h)=>[mix(a[0],b[0],u),h,mix(a[1],b[1],u)];
      bar(at(0,0),at(0,6),.085,steel,emit);
      bar(at(0,6),at(1,6),.045,steel,emit);
      for(let k=1;k<Math.ceil(length);k++)
        bar(at(k/Math.ceil(length),.3),at(k/Math.ceil(length),5.95),.022,'#728b7e',emit);
      for(const h of [1.4,3,4.6])bar(at(0,h),at(1,h),.022,'#728b7e',emit);
    }
    const [x,z]=path[path.length-1];bar([x,0,z],[x,6,z],.085,steel,emit);
  }
  function jumpMat(a,b,put,bar){
    const centre=midpoint(a,b),emit=(p,c)=>put(p,c,.108,centre);
    const span=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/span,dz=(b[1]-a[1])/span;
    const at=(along,side,h)=>[centre[0]+dx*along-dz*side,h,centre[1]+dz*along+dx*side];
    const corners=[[-span/2,-1.65],[span/2,-1.65],[span/2,1.65],[-span/2,1.65]];
    corners.forEach(([u,v],i)=>{
      const [U,V]=corners[(i+1)%4];emit([at(u,v,0),at(U,V,0),at(U,V,.74),at(u,v,.74)],'#497982');
    });
    emit(corners.map(([u,v])=>at(u,v,.74)),'#70a9aa');
    for(const end of [-1,1])bar(at(end*span*.52,-1.84,0),at(end*span*.52,-1.84,2.18),.046,steel,emit);
    bar(at(-span*.52,-1.84,1.73),at(span*.52,-1.84,1.73),.033,'#d5b565',emit);
  }
  function playFrame(a,b,put,prism,bar){
    const anchor=midpoint(a,b),emit=(p,c)=>put(p,c,.102,anchor);
    for(const [x,z] of [a,b]){
      for(const [dx,dz] of [[-.7,-.65],[.7,-.65],[-.7,.65],[.7,.65]])
        prism(x+dx,z+dz,.14,.14,0,2.45,'#687e72',emit);
      prism(x,z,1.6,1.5,1.08,1.24,'#cca765',emit);
      for(const side of [-1,1])emit([[x-1,2.46,z+side],[x+1,2.46,z+side],
        [x+1,3.08,z],[x-1,3.08,z]],side<0?'#c87854':'#d69567');
    }
    for(const dz of [-.55,.55]){
      bar([a[0],1.86,a[1]+dz],[b[0],1.86,b[1]+dz],.06,'#8a9476',emit);
      bar([a[0],1.16,a[1]+dz],[b[0],1.16,b[1]+dz],.10,'#c09a66',emit);
    }
    const [x,z]=b;
    emit([[x+.6,1.2,z-.43],[x+.6,1.2,z+.43],[x+3.0,.16,z+.43],[x+3.0,.16,z-.43]],'#a4b8b0');
  }
  function fixtures(key,site,put,prism,bar){
    if(key!==athletics && key!==southorn)return;
    for(const stand of site.stands)grandstand(stand,key===athletics,put,bar);
    for(const [type,coords] of site.fixtures){
      if(type==='goal')goal(coords,put,bar);
      if(type==='hoop')basket(coords,put,bar);
      if(type==='cage')throwingCage(coords,put,bar);
      if(type==='high-jump-mat')jumpMat(coords[0],coords[1],put,bar);
      if(type==='play-frame')playFrame(coords[0],coords[1],put,prism,bar);
      if(type==='pitch-light'){
        const [x,z]=coords[0],emit=(p,c)=>put(p,c,.103,coords[0]);
        prism(x,z,.23,.23,0,11.4,steel,emit);
        prism(x,z,1.65,.20,11.25,11.43,steel,emit);
        for(const u of [-.59,0,.59]){
          prism(x+u,z,.43,.39,11.42,11.76,'#727d7b',emit);
          prism(x+u,z,.38,.42,11.38,11.44,'#eae5cd',emit);
        }
      }
      if(type==='scoreboard'){
        const [a,b]=coords,anchor=midpoint(a,b),emit=(p,c)=>put(p,c,.102,anchor);
        const at=(t,h,dx)=>[mix(a[0],b[0],t)+dx,h,mix(a[1],b[1],t)];
        for(const t of [.15,.85])bar(at(t,0,.12),at(t,4.4,.12),.21,steel,emit);
        for(const dx of [-.2,.2])
          emit([at(0,2.9,dx),at(1,2.9,dx),at(1,7,dx),at(0,7,dx)],'#65716e');
        emit([at(.03,3.13,-.22),at(.97,3.13,-.22),at(.97,6.78,-.22),at(.03,6.78,-.22)],'#33444a');
        emit([at(0,7,-.2),at(1,7,-.2),at(1,7,.2),at(0,7,.2)],light);
      }
      if(type==='throw-circle'||type==='discus-circle'){
        const [x,z]=coords[0];
        const radius=type==='discus-circle'?1.25:1.07;
        const ring=Array.from({length:20},(_,i)=>[x+radius*Math.cos(i*Math.PI/10),.09,z+radius*Math.sin(i*Math.PI/10)]);
        put(ring,'#d6cdb8',.110,coords[0]);
      }
    }
    if(key===athletics){
      // Raise the actual mapped landing mat at the end of the pole vault runway.
      const ring=site.areas.find(([kind])=>kind==='wcs-vault-mat')[1][0].slice(0,-1);
      const anchor=midpoint(ring[0],ring[Math.floor(ring.length/2)]);
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        put([[a[0],0,a[1]],[b[0],0,b[1]],[b[0],.72,b[1]],[a[0],.72,a[1]]],'#4b8490',.108,anchor);
      }
      put(ring.map(([x,z])=>[x,.72,z]),'#679fa9',.108,anchor);
    }
  }
  return {styles,lineStyles,fixtures,replaces,applyGrade};
})();
if(typeof module!=='undefined')module.exports=HarbourWanChaiSportsArt;
