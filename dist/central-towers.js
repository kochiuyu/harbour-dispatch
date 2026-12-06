/* Simplified exteriors, in metres above the local ground. The 2D roof
 * diagrams and the 3D mesh use the same surveyed footprint registration. */
const HarbourCentralTowers=(()=>{
  'use strict';
  // Pei Cobb Freed's four successive plans and the owner's mast-inclusive height:
  // https://www.pcf-p.com/projects/bank-of-china-tower/
  // https://www.bochk.com/en/aboutus/corpprofile/boctower.html
  // Foster Associates' section and HSBC's account of the open plaza:
  // https://assets.moma.org/documents/moma_catalogue_1780_300296407.pdf#page=9
  // https://history.hsbc.com/exhibitions/queens-road-a-unique-proposition
  const sites={
    boc:{centre:[-4421.33,17265.20],along:[.960,.280],roof:315,tip:367.4},
    hsbc:{centre:[-4630.5,17153.5],along:[.964,.266],roof:178.8}
  };
  const half=23.4;
  const corners=[[-half,-half],[half,-half],[half,half],[-half,half]];
  const hsbcBays=[[-20.8,-7.2,144],[-7.2,7.2,173.6],[7.2,20.8,116]];
  function position(site,[u,h,v]){
    const [c,s]=site.along,[x,z]=site.centre;
    return [x+c*u-s*v,h,z+s*u+c*v];
  }
  function draw(key,emit){
    const site=sites[key];
    const face=(p,colour,material)=>emit(p.map(a=>position(site,a)),colour,material);
    // All beams are closed square sections so they read under free orbit.
    function beam(a,b,r,colour,material){
      const [dx,dy,dz]=b.map((v,i)=>v-a[i]);
      const length=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz);
      const side=flat?[dz/flat,0,-dx/flat]:[1,0,0];
      const up=[-dy*side[2]/length,(dx*side[2]-dz*side[0])/length,dy*side[0]/length];
      const offsets=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>side.map((n,i)=>r*(n*s+up[i]*t)));
      const ring=p=>offsets.map(o=>o.map((n,i)=>n+p[i]));
      const low=ring(a),high=ring(b);
      for(let i=0;i<4;i++){const j=(i+1)%4;face([low[i],low[j],high[j],high[i]],colour,material)}
      face(low,colour,material);face(high,colour,material);
    }
    const glass='#497587',steel='#cad4d7',roof='#849fa6';
    if(key==='boc'){
      // Four triangular shafts on the registered survey outline. The highest
      // quarter is east on the gridded footprint (north-up imagery).
      // The intermediate eaves are fitted to the architect's exterior views.
      const quarters=[[207,252,242],[276,286,site.roof],[165,195,184],[72,106,100]];
      const points=(i,h)=>[corners[i][0],h,corners[i][1]];
      const middle=h=>[0,h,0];
      for(let i=0;i<4;i++){
        const j=(i+1)%4,[a,b,c]=quarters[i],A=points(i,a),B=points(j,b),C=middle(c);
        const side=i%2?13:12;
        face([points(i,0),points(j,0),B,A],glass,side);
        face([A,B,C],roof,4);
        beam(A,B,.62,steel,57);beam(B,C,.58,steel,57);
        beam(points(i,0),A,.77,steel,57);
        // Each radial interface exposes only the portion above its neighbour.
        const neighbor=quarters[(i+3)%4];
        if(c>neighbor[2]){
          face([points(i,neighbor[1]),middle(neighbor[2]),C,A],glass,side);
          beam(points(i,neighbor[1]),C,.77,steel,57);
          beam(middle(neighbor[2]),C,.68,steel,57);
        }else{
          face([A,C,middle(neighbor[2]),points(i,neighbor[1])],glass,side);
        }
        // Alternating corner-to-corner diagonals form a single large X across
        // each pair of bays; their ends are clipped by the inclined roof.
        for(let z=10;z<Math.max(a,b);z+=51){
          for(const forward of [true,false]){
            const e0=forward?i:j,e1=forward?j:i,h0=forward?a:b,h1=forward?b:a;
            if(z>=h0)continue;
            const t=z+51<=h1?1:(h0-z)/(51+h0-h1);
            const start=points(e0,z),finish=points(e1,z+51);
            beam(start,start.map((n,k)=>n+(finish[k]-n)*t),.60,steel,57);
          }
        }
      }
      // Both slim masts rise from the last triangular roof.
      for(const v of [-4,4])beam([6,299,v],[6,site.tip,v],.55,'#d8e0e1',57);
    }else{
      const outer=29,glassEdge=23.4;
      // The lowest occupied floor bridges the public plaza between four mast pairs.
      for(const [index,[front,back,h]] of hsbcBays.entries()){
        const ring=[[-glassEdge,front],[glassEdge,front],[glassEdge,back],[-glassEdge,back]];
        const at=(i,y)=>[ring[i][0],y,ring[i][1]];
        const north=hsbcBays[index-1]?.[2]??12,south=hsbcBays[index+1]?.[2]??12;
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          const low=i===0?north:i===2?south:12;
          if(low<h)face([at(i,low),at(j,low),at(j,h),at(i,h)],'#6e8791',i%2?13:12);
        }
        face(ring.map((_,i)=>at(i,h)),'#a7b1b1',4);
        face(ring.map((_,i)=>at(i,12)),'#b6c1c1',4);
        // External sunshades span the exposed north and south office fronts.
        for(const [v,below] of [[front,north],[back,south]]){
          for(let y=18;y<h-1;y+=3.6){
            if(y<=below)continue;
            face([[-glassEdge,y,v-.7],[glassEdge,y,v-.7],[glassEdge,y,v+.7],[-glassEdge,y,v+.7]],'#b9c5c8',4);
          }
        }
        for(const sign of [-1,1]){
          const x=sign*glassEdge;
          for(let y=18;y<h-2;y+=7.2)
            face([[x,y,front],[x+sign*.95,y,front],[x+sign*.95,y,back],[x,y,back]],steel,4);
        }
      }
      const columns=[[-22,144],[-8,173.6],[8,173.6],[22,116]];
      for(const [v,h] of columns){
        for(const s of [-1,1]){
          const u=outer*s;
          for(const x of [-.85,.85])for(const z of [-.85,.85])
            beam([u+x,0,v+z],[u+x,h-1,v+z],.51,steel,58);
        }
        for(const level of [39,73,104,133,162]){
          if(level+6>h)continue;
          beam([-outer,level,v],[outer,level,v],.64,steel,58);
          beam([-outer,level+5.5,v],[outer,level+5.5,v],.52,steel,58);
          for(const s of [-1,1]){
            // The suspended glass decks hang from doubled, triangular trusses.
            beam([s*outer,level+5.5,v],[0,level,v],.86,steel,58);
            beam([s*outer,level,v],[s*12,level+5.5,v],.54,steel,58);
            beam([s*18,level-11,v],[s*18,level+1.8,v],.36,steel,58);
          }
        }
      }
      for(const s of [-1,1])for(const [front,back,h] of hsbcBays){
        const x=s*outer;
        for(const level of [39,73,104,133,162]){
          if(level+5.5>h)continue;
          beam([x,level,front],[x,level+5.5,back],.64,steel,58);
          beam([x,level+5.5,front],[x,level,back],.64,steel,58);
        }
      }
      // Rounded metal screen and two parked maintenance jibs above the high bay.
      const cap=[];
      for(const side of [1,-1])for(let i=0;i<=6;i++){
        const t=(side===1?-.5:.5)*Math.PI+i*Math.PI/6;
        cap.push([side*9+4.4*Math.cos(t),4.4*Math.sin(t)]);
      }
      const rim=(i,h)=>[cap[i][0],h,cap[i][1]];
      for(let i=0;i<cap.length;i++){
        const j=(i+1)%cap.length;
        face([rim(i,173.6),rim(j,173.6),rim(j,site.roof),rim(i,site.roof)],'#a1adb0',4);
      }
      face(cap.map((_,i)=>rim(i,site.roof)),'#bac5c7',4);
      for(const v of [-8,8]){
        beam([21,171.8,v],[21,177.2,v],.75,steel,4);
        beam([20.2,173.2,Math.sign(v)*6.3],[21,174.9,v],.53,steel,4);
        beam([17.3,176.8,v],[30.2,177.6,v],.50,steel,4);
        beam([21,174.7,v],[25.5,177.2,v],.31,steel,4);
      }
      // Escalators cross the open undercroft to the banking hall.
      for(const u of [-2.3,2.3])beam([u,1,-16],[u,12,6],1.06,'#89969a',4);
    }
  }
  function chart(key){
    const path=lines=>lines.map(line=>line.map(([u,v],i)=>{
      const [x,,z]=position(sites[key],[u,0,v]);
      return (i?'L':'M')+x.toFixed(1)+' '+z.toFixed(1);
    }).join('')).join('');
    if(key==='boc')return path([[corners[0],corners[2]],[corners[1],corners[3]]]);
    return path([[-22,22].map(v=>[-29,v]),[-22,22].map(v=>[29,v]),...[-8,8].map(v=>[[-29,v],[29,v]]),
      ...[-22,-8,8,22].flatMap(v=>[-29,29].map(u=>[[u-1.8,v],[u+1.8,v]]))]);
  }
  return {sites,draw,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourCentralTowers;
