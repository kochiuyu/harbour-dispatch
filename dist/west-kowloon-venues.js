/* WestK performance and pet facilities. Shared chart and terrain geometry, in metres. */
const HarbourWestKVenues=(()=>{
  'use strict';
  const wonder='west-kowloon-wonderland',dogs='west-kowloon-dog-park';
  const sites=[
    {id:wonder,name:'Wonderland',point:[-5016,14702],zoom:26,detailZoom:25,bearing:263,tilt:40,
      detail:'An open-air concert ground beside the Palace Museum. This concert layout shows a roofed stage, side screens and audience blocks facing the stage.'},
    {id:dogs,name:'West Kowloon Dog Park (WestK Pet Club)',point:[-4773,14488],zoom:35,detailZoom:36,bearing:128,tilt:42,
      detail:'The WestK Pet Club at the West Gate has a fenced agility lawn and a separate, colourful Runway Zone beside the typhoon shelter.'}
  ];
  const styles={'concert-ground':['#9b9e8c',.094,0],'dog-lawn':['#88af69',.097,0],'dog-runway':['#64adb0',.097,0]};

  function fixtures(key,site,put,prism,bar){
    const emit=(p,c)=>put(p,c,.127);
    const box=(x,z,w,d,b,t,c)=>prism(x,z,w,d,b,t,c,emit);
    const rail=(a,b,w,c)=>bar(a,b,w,c,emit);
    if(key===wonder){
      // A concert setup is temporary. Model the stage, trusses and seating as one example.
      const x=-5055,z=14696,steel='#a4a8a4';
      box(x,z,15,35,0,1.6,'#3c4145');
      box(x,z,18,37,11.2,12.1,'#47515b');
      box(x-5,z,.5,23,2,9.8,'#293645');
      // Three angled light strips give the screen a visible concert graphic.
      for(let i=0;i<3;i++){
        const ez=z-8+i*5;
        rail([x-4.72,3.8,ez],[x-4.72,7.7,ez+2.4],.35,['#6aafaa','#aba2d1','#d6a868'][i]);
      }
      for(const side of [-1,1]){
        const edge=z+side*16;
        for(const dx of [-6,6])box(x+dx,edge,.65,.65,1.6,11.2,steel);
        for(let j=0;j<4;j++){
          const a=x-6+j*3;
          rail([a,9.8,edge],[a+3,11.2,edge],.15,steel);
          rail([a,11.2,edge],[a+3,9.8,edge],.15,steel);
        }
        rail([x-6,9.8,edge],[x+6,9.8,edge],.17,steel);
        box(x+3,z+side*22,1,8,3.5,9,'#293642');
        box(x+3,z+side*25.6,.5,.5,0,9.15,steel);
        box(x+3,z+side*18.4,.5,.5,0,9.15,steel);
      }
      for(let j=-4;j<=4;j++){
        const edge=z+j*3;
        rail([x+6,10.2,edge-1.5],[x+6,11.2,edge+1.5],.14,steel);
        if(j%2===0)box(x+5.6,edge,.7,.8,9.3,10.1,'#d3d3bf');
      }
      for(let row=0;row<13;row++)for(const offset of [-14,-4.8,4.8,14]){
        const seat=x+20+row*2.65+(row>=7?3:0);
        box(seat,z+offset,1.05,7.7,0,.48,row%2?'#6a7884':'#768493');
        box(seat+.45,z+offset,.23,7.7,.48,.88,'#546673');
      }
      return;
    }
    if(key!==dogs)return;
    const cream='#e9ce79',teal='#319897',terracotta='#d98671';
    // Gates face the pedestrian gap between the two mapped enclosures.
    for(const [kind,[ring]] of site.areas){
      for(let i=0;i<ring.length-1;i++){
        const a=ring[i],b=ring[i+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        const gate=(kind==='dog-lawn'&&i===3)||(kind==='dog-runway'&&i===1);
        const start=gate?.35:0,end=gate?.65:1;
        const pos=(t,h)=>[a[0]+t*dx,h,a[1]+t*dz];
        const sections=gate?[[0,start],[end,1]]:[[0,1]];
        for(const [lo,hi] of sections){
          if((hi-lo)*len<.25)continue;
          for(const h of [.42,1.13])rail(pos(lo,h),pos(hi,h),.065,'#888e7c');
          const count=Math.ceil((hi-lo)*len/2.8);
          for(let k=0;k<=count;k++){const [x,,z]=pos(lo+(hi-lo)*k/count,0);box(x,z,.14,.14,0,1.17,'#77826e')}
        }
      }
    }
    const runway=(d,y,v)=>[-4787-.573*d+.820*v,y,14494+.820*d+.573*v];
    for(const [s,e,w,ink] of [[8,46,1.35,cream],[21,25,2.8,terracotta],[35,39,2.8,'#e7c2aa']]){
      emit([runway(s,.12,-w),runway(e,.12,-w),runway(e,.12,w),runway(s,.12,w)],ink);
    }
    // Painted disks echo the Runway Zone's coloured path.
    for(const [d,v] of [[13,2.3],[28,-2.6],[43,2.0]]){
      const shape=Array.from({length:14},(_,i)=>runway(d+1.15*Math.cos(i*Math.PI/7),.15,v+1.15*Math.sin(i*Math.PI/7)));
      emit(shape,'#ecae84');
    }
    for(const [x,z,r] of [[-4751,14468,.9],[-4754,14465,.74]]){
      const hoop=a=>[x+r*Math.cos(a),1.03+r*Math.sin(a),z];
      for(let k=0;k<16;k++)rail(hoop(k*Math.PI/8),hoop((k+1)*Math.PI/8),.13,terracotta);
      box(x,z,.43,1.1,0,.24,teal);
    }
    // Slatted A-frame and low jumps on the Lawn Zone.
    const ax=-4756,az=14472;
    for(const side of [-1,1]){
      const near=az+side*3.0;
      emit([[ax-1.0,.12,near],[ax+1.0,.12,near],[ax+1.0,1.65,az],[ax-1.0,1.65,az]],teal);
      for(let j=1;j<5;j++){const t=j/5;rail([ax-.95,.15+t*1.53,near+(az-near)*t],[ax+.95,.15+t*1.53,near+(az-near)*t],.055,cream)}
    }
    for(const [x,z,h] of [[-4751,14479,.55],[-4754,14482,.7],[-4757,14485,.6]]){
      for(const side of [-1,1])box(x+side*1.5,z,.27,.35,0,h+.3,terracotta);
      rail([x-1.5,h,z],[x+1.5,h,z],.1,cream);
    }
    for(let k=0;k<6;k++)box(-4767+k*1.2,14467+k*.7,.20,.20,0,.85,k%2?cream:teal);
  }
  return {sites,styles,fixtures};
})();
if(typeof module!=='undefined')module.exports=HarbourWestKVenues;
