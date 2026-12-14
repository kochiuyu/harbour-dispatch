/* CUHK lakeside in east/south metres. Source outlines and assumptions: docs/cuhk-lakeside.md. */
const HarbourCuhkLakeside=(()=>{
  'use strict';
  const arch=[[474,2133],[474,2150]];
  const crooked=[[551,2168],[569,2162],[573,2141],[595,2133]];
  const centre=[496.62,2120.83];
  const sites=[
    {id:'cuhk-arched-bridge',name:'Arched Bridge',point:[474,2141.5],zoom:65,detailZoom:95,bearing:80,tilt:67,lookHeight:1.2,
      detail:'A single stone arch carries the path between Lingnan Stadium and Lions Pavilion. Stone balustrades follow the rise of the deck.'},
    {id:'cuhk-crooked-bridge',name:'Crooked Bridge',point:[572,2152],zoom:50,detailZoom:43,bearing:345,tilt:45,lookHeight:1,
      detail:'Three spans cross the eastern arm of Lake Ad Excellentiam. A rectangular viewing platform widens the walkway at each turn.'},
    {id:'cuhk-lions-pavilion',name:'Lions Pavilion',point:centre,zoom:85,detailZoom:125,bearing:110,tilt:62,lookHeight:2,
      detail:'Red columns support a round green tiled roof beside the Pond of Virtue. The pavilion opened in 1980.'}
  ];
  const [archedBridge,crookedBridge,pavilion]=sites;
  const bounds=[[470,2130,478,2153],[548,2130,598,2171],[492,2116,502,2126]];
  const data=Object.fromEntries(sites.map((s,i)=>[s.id,{bounds:bounds[i],chartLayer:'tolo-shores',areas:[],lines:[],points:[],trees:[]}]));
  const stone='#acaaa0',paving='#ded5bf',rail='#d4d3c6',post='#e8e4d6';
  const red='#a83527',jade='#47794e';
  function frame(a,b){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
    return {length,at:(s,w,h)=>[a[0]+dx*s-dz*w,h,a[1]+dz*s+dx*w]};
  }
  // Low and high rings share a perimeter; varying their heights gives the arch its open soffit.
  function shell(low,high,side,top,face){
    low.forEach((p,i)=>{const j=(i+1)%low.length;face([p,low[j],high[j],high[i]],side)});
    face(high,top);
  }
  function slab(at,start,end,left,right,bottom,top,wall,ink,face){
    const quad=h=>[[start,left],[end,left],[end,right],[start,right]].map(([s,w])=>at(s,w,h(s)));
    shell(quad(bottom),quad(top),wall,ink,face);
  }
  const level=h=>()=>h;
  function handrail(at,start,end,w,deck,face,firstPost=true){
    slab(at,start,end,w-.09,w+.09,s=>deck(s)+.35,s=>deck(s)+.77,rail,post,face);
    const bays=Math.ceil((end-start)/2.3);
    for(let i=firstPost?0:1;i<=bays;i++){
      const s=start+(end-start)*i/bays,h=deck(s);
      slab(at,s-.14,s+.14,w-.15,w+.15,level(h),level(h+.99),stone,post,face);
    }
  }
  function arched(face){
    const {at,length}=frame(...arch);
    const deck=s=>.19+1.58*Math.sin(Math.PI*s/length);
    const soffit=s=>1.4*Math.sqrt(Math.max(0,1-((2*s-length)/12)**2))-.04;
    for(let i=0;i<24;i++){
      const a=i*length/24,b=(i+1)*length/24;
      slab(at,a,b,-1.65,1.65,soffit,deck,stone,paving,face);
      face([at(a,-1.65,soffit(a)),at(a,1.65,soffit(a)),at(b,1.65,soffit(b)),at(b,-1.65,soffit(b))],'#88877e');
    }
    for(const w of [-1.54,1.54]){
      // Split the rails so their top follows the curved deck.
      for(let i=0;i<8;i++)handrail(at,i*length/8,(i+1)*length/8,w,deck,face,i===0);
    }
  }
  function angled(face){
    const deck=level(.88);
    for(let i=0;i<3;i++){
      const {at,length}=frame(crooked[i],crooked[i+1]);
      slab(at,0,length,-1.45,1.45,level(.54),deck,stone,paving,face);
      for(const w of [-1.35,1.35])handrail(at,i?2.1:0,i===2?length:length-2.1,w,deck,face);
      if(i){
        slab(at,-2.4,2.4,-2.75,2.75,level(.50),deck,stone,'#e5dbc4',face);
        for(const w of [-2.65,2.65])handrail(at,-1.7,1.7,w,deck,face);
        slab(at,-.60,.60,-.6,.6,level(-.4),level(.51),'#89877a',stone,face);
      }
    }
  }
  function circle(c,r,y,n=32){
    return Array.from({length:n},(_,i)=>[c[0]+r*Math.cos(i*2*Math.PI/n),y,c[1]+r*Math.sin(i*2*Math.PI/n)]);
  }
  function shelter(face){
    shell(circle(centre,3.65,0),circle(centre,3.65,.18),stone,paving,face);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3,c=[centre[0]+2.78*Math.cos(angle),centre[1]+2.78*Math.sin(angle)];
      shell(circle(c,.21,.18,10),circle(c,.21,2.93,10),red,red,face);
    }
    const profile=[[3.38,2.86],[3.66,3.07],[3.65,3.28],[2.7,3.48],[1.58,3.88],[.48,4.5],[.18,4.7],[.18,4.95],[.04,5.15]];
    for(let i=1;i<profile.length;i++){
      const low=circle(centre,...profile[i-1]),hi=circle(centre,...profile[i]);
      low.forEach((p,j)=>{const k=(j+1)%low.length;face([p,low[k],hi[k],hi[j]],i<3?red:(j%2?jade:'#54865b'))});
    }
  }
  function fixtures(id,put){
    const draw=id===archedBridge.id?arched:id===crookedBridge.id?angled:shelter;
    const emit=(ps,ink)=>put(ps,ink,.079,id===pavilion.id?centre:undefined);
    draw(emit);
  }
  function chart(element,parent){
    for(const site of sites){
      const g=element('g',{'data-cuhk-lakeside':site.id,'pointer-events':'none'},parent);
      const polygon=(pts,ink)=>element('path',{d:'M'+pts.map(([x,,z])=>x.toFixed(2)+','+z.toFixed(2)).join('L')+'Z',fill:ink},g);
      if(site===pavilion){
        for(const [r,ink] of [[3.65,'#973e2b'],[3.35,jade],[.51,'#9cb188']])polygon(circle(centre,r,0),ink);
      }else{
        const path=site===archedBridge?arch:crooked;
        for(let i=1;i<path.length;i++){
          const {at,length}=frame(path[i-1],path[i]);
          const band=(a,b,w,ink)=>polygon([at(a,-w,0),at(b,-w,0),at(b,w,0),at(a,w,0)],ink);
          band(0,length,1.75,'#79786e');band(0,length,1.31,paving);
        }
        if(site===crookedBridge)for(const i of [1,2]){
          const {at}=frame(path[i],path[i+1]);
          for(const [w,l,ink] of [[2.75,2.4,'#79786e'],[2.4,2.05,paving]])
            polygon([at(-l,-w,0),at(l,-w,0),at(l,w,0),at(-l,w,0)],ink);
        }
      }
    }
  }
  function replacesPath([kind,line]){
    return kind==='path' && [arch,crooked].some(route=>line.length===route.length &&
      route.every(([x,z],i)=>line[i][0]===x && line[i][1]===z));
  }
  return {sites,data,fixtures,chart,replacesPath};
})();
if(typeof module!=='undefined')module.exports=HarbourCuhkLakeside;
