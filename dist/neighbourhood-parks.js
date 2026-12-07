/* Neighbourhood garden details. Coordinates are metres east and south in the shared map. */
const HarbourNeighbourhoodParks=(()=>{
  'use strict';
  const sites=[
    {id:"chater-garden",name:"Chater Garden",point:[-4455,17118],zoom:32,detailZoom:29,bearing:95,tilt:29,
      detail:"Tree-lined paths wrap around the angular pond on the former Hong Kong Cricket Club ground, east of the Court of Final Appeal."},
    {id:"cheung-kong-park",name:"Cheung Kong Park",point:[-4570,17283],zoom:48,detailZoom:43,bearing:146,tilt:51,lookHeight:13,
      detail:"Water runs over rocks into a small pool in the podium garden beside Cheung Kong Center and St John’s Cathedral."},
    {id:"zoological-botanical-gardens",name:"Hong Kong Zoological and Botanical Gardens",point:[-4989,17439],zoom:15,detailZoom:12,bearing:141,tilt:46,
      detail:"The fountain terrace and aviaries occupy the Old Garden. Across Albany Road, winding paths lead between the New Garden’s enclosures."},
    {id:"blake-gardens",name:"Blake Gardens",point:[-5814,16705],zoom:26,detailZoom:24,bearing:125,tilt:37,
      detail:"Six courts fit between the hillside paths in Tai Ping Shan. Look for three basketball courts, two football pitches and the volleyball court."},
    {id:"caine-road-garden",name:"Caine Road Garden",point:[-5819,16862],zoom:42,detailZoom:34,bearing:170,tilt:42,
      detail:"Walk past the two shelters and play areas on the narrow hillside garden above Caine Road."},
    {id:"hollywood-road-park",name:"Hollywood Road Park",point:[-5851,16512],zoom:36,detailZoom:32,bearing:198,tilt:43,
      detail:"A pavilion overlooks the pond in this Chinese-style garden. The old shoreline at Possession Point once ran through this part of Sheung Wan."},
    {id:"king-george-v-memorial-park",name:"King George V Memorial Park, Hong Kong",point:[-6190,16553],zoom:25,detailZoom:21,bearing:178,tilt:43,
      detail:"In Sai Ying Pun, the football pitch lies between the basketball court and the play area. Steps link the terraces above Hospital Road."},
    {id:"cadogan-street-promenade",name:"Cadogan Street Promenade",point:[-8257,16842],zoom:18,detailZoom:15,bearing:160,tilt:42,
      detail:"The narrow seafront walk follows the seawall between Cadogan Street and Sai Ning Street, with four shelters along the way."},
    {id:"sun-yat-sen-memorial-park",name:"Sun Yat Sen Memorial Park",point:[-6072,16099],zoom:21,detailZoom:17,bearing:165,tilt:42,
      detail:"Sun Yat-sen’s statue stands at the centre of the circular Memorial Lawn. The reflecting pond lies between the lawn and Victoria Harbour."},
    {id:"fung-mat-road-promenade",name:"Fung Mat Road Promenade",point:[-6481,16020],zoom:15,detailZoom:11,bearing:175,tilt:41,
      detail:"Follow the waterfront through Sai Ying Pun Harbourfront Park between Sun Yat Sen Memorial Park and the Western Wholesale Food Market."},
    {id:"west-kowloon-art-park",name:"West Kowloon Art Park",point:[-4895,15006],zoom:15,detailZoom:10,bearing:12,tilt:39,
      detail:"Paths fan out from Freespace through open lawns and groves to the waterfront promenade facing Hong Kong Island."},
    {id:"wan-chai-temporary-promenade",name:"Wan Chai Temporary Promenade",point:[-3274,16662],zoom:25,detailZoom:19,bearing:166,tilt:41,
      detail:"Follow the curved seawall in front of the convention centre toward Golden Bauhinia Square. HarbourChill lies farther east by the ferry pier."}
  ];
  const styles={
    'garden-ground':['#9eac89',.081,0], 'garden-paving':['#c8beb0',.081,0],
    'garden-plaza':['#d7cabc',.088,0], 'garden-wood':['#829675',.091,0],
    'garden-lawn':['#94b47a',.094,0], 'memorial-lawn':['#84ae73',.095,0],
    'garden-water':['#72a7ab',.105,0], 'garden-shelter':['#bcb49e',.110,0],
    'garden-bridge':['#bdac93',.110,0], 'aviary-yard':['#90a58a',.096,0],
    'animal-yard':['#a7a382',.096,0]
  };
  const lineStyles={'garden-path':['#dfd1b9',2.0,.121],'lawn-circuit':['#c6af95',3.2,.121],
    'terrace-wall':['#afa89a',.55,.123],'harbour-rail':['#91a5a3',.28,.123]};

  function fixtures(key,site,put,prism,bar,fieldFrame){
    const emit=(p,c)=>put(p,c,.122);
    const block=(x,z,w,d,base,top,ink)=>prism(x,z,w,d,base,top,ink,emit);
    const beam=(a,b,r,ink)=>bar(a,b,r,ink,emit);
    function canopy(x,z,r,ink,tiled=false){
      const sides=tiled?8:4,base=tiled?2.9:2.65,phase=tiled?Math.PI/8:Math.PI/4;
      const p=(i,scale,h)=>[x+Math.cos(phase+i*2*Math.PI/sides)*r*scale,h,z+Math.sin(phase+i*2*Math.PI/sides)*r*scale];
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides,a=p(i,.75,0);
        if(!tiled||i%2===0)block(a[0],a[2],.22,.22,0,base,tiled?'#a95e47':'#97968a');
        emit([p(i,1,base),p(j,1,base),p(j,.62,base+.34),p(i,.62,base+.34)],ink);
        emit([p(i,.62,base+.34),p(j,.62,base+.34),[x,base+(tiled?1.8:1),z]],ink);
      }
    }
    function bench(x,z,ink='#ad8763'){
      block(x,z,2.1,.53,.35,.51,ink);
      for(const dx of [-.67,.67])block(x+dx,z,.18,.45,0,.35,'#89867a');
    }
    function fountain(x,z,r){
      // Short streams arc back into the basin. The flow pattern is illustrative.
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
        let prev=[x+u*r*.25,.03,z+v*r*.25];
        for(let j=1;j<=6;j++){
          const t=j/6,R=r*(.25+.7*t),q=[x+u*R,.05+1.7*4*t*(1-t),z+v*R];
          beam(prev,q,.07,'#d2e8e3');prev=q;
        }
      }
    }
    function fence(line,h,ink){
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[X,Z]=line[i],len=Math.hypot(X-x,Z-z);
        if(len<.3)continue;
        for(const y of [h*.46,h])beam([x,y,z],[X,y,Z],.07,ink);
        const n=Math.ceil(len/4);
        for(let j=0;j<n;j++)block(x+(X-x)*j/n,z+(Z-z)*j/n,.14,.14,0,h,ink);
      }
    }
    function dome(x,z,rx,rz,height,ink){
      const n=12;
      const point=(i,t)=>[x+Math.cos(i*2*Math.PI/n)*rx*Math.cos(t),height*Math.sin(t),z+Math.sin(i*2*Math.PI/n)*rz*Math.cos(t)];
      for(let i=0;i<n;i++)for(let j=0;j<3;j++){
        const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
        emit([point(i,a),point(i+1,a),point(i+1,b),point(i,b)],ink);
      }
    }
    function portrait(x,z){
      const foot=(dx,y,dz)=>[x+dx,y,z+dz];
      block(x,z,4.0,3.6,0,.30,'#a6a399');block(x,z,2.45,2.3,.30,1.65,'#b5ad9c');
      const bronze='#5d6356';
      for(const dx of [-.23,.23])block(x+dx,z,.31,.48,1.65,2.7,bronze);
      block(x,z,.85,.58,2.6,3.64,bronze);
      for(const side of [-1,1])beam(foot(side*.38,3.48,0),foot(side*.49,2.84,.16),.12,bronze);
      block(x,z,.4,.39,3.64,4.14,bronze);
    }
    function courts(kind,ring){
      if(ring.length!==5)return;
      const {at,length:L,width:W}=fieldFrame(ring);
      if(kind==='basketball'){
        for(const end of [-1,1]){
          const x=end*(L/2-1.4);
          beam(at(x+end*1.3,0),at(x+end*1.3,0,3.5),.11,'#687d80');
          emit([at(x,-.90,2.91),at(x,.90,2.91),at(x,.90,3.99),at(x,-.90,3.99)],'#e1dfcf');
          const side=x-end*.52;
          for(let j=0;j<12;j++){
            const rim=i=>at(side+.23*Math.cos(i*Math.PI/6),.23*Math.sin(i*Math.PI/6),3.05);
            beam(rim(j),rim(j+1),.045,'#b75e47');
          }
        }
      }else if(kind==='volleyball'){
        for(const sign of [-1,1])beam(at(0,sign*(W/2+.35)),at(0,sign*(W/2+.35),2.55),.08,'#787e78');
        for(const y of [1.55,1.86,2.16,2.43])beam(at(0,-W/2,y),at(0,W/2,y),.035,'#dce0d3');
        for(let v=-W/2;v<=W/2;v+=.52)beam(at(0,v,1.55),at(0,v,2.43),.024,'#a7b0a9');
      }else if(kind==='soccer'){
        for(const sign of [-1,1]){
          const goal=sign*(L/2-.7),w=Math.min(2.8,W*.18),h=Math.min(2.2,w);
          for(const side of [-w,w])beam(at(goal,side),at(goal,side,h),.085,'#e8e4cc');
          beam(at(goal,-w,h),at(goal,w,h),.085,'#e8e4cc');
        }
      }
    }
    for(const [kind,[ring]] of site.areas){
      if(['basketball','volleyball','soccer'].includes(kind))courts(kind,ring);
      if(kind==='aviary-yard'||kind==='animal-yard'){
        const h=kind==='aviary-yard'?4.8:2.5;
        fence(ring,h,'#71847c');
        if(kind==='aviary-yard'){
          const pts=ring.slice(0,-1),cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length;
          for(const [x,z] of pts)beam([x,h,z],[cx,h+1.5,cz],.07,'#81918b');
        }
      }
      if(kind==='garden-shelter'&&key!=='hutchison-park'){
        const pts=ring.slice(0,-1),x=pts.reduce((s,p)=>s+p[0],0)/pts.length,z=pts.reduce((s,p)=>s+p[1],0)/pts.length;
        canopy(x,z,Math.max(1.8,...pts.map(p=>Math.hypot(p[0]-x,p[1]-z))),'#b4a697');
      }
      if(kind==='garden-water'&&key==='chater-garden'){
        for(let i=1;i<ring.length;i++)beam([ring[i-1][0],.17,ring[i-1][1]],[ring[i][0],.17,ring[i][1]],.23,'#b9b5a4');
        fountain(-4476.5,17092,1.7);
      }
    }
    for(const [kind,[x,z]] of site.points){
      if(kind==='shelter')canopy(x,z,key==='hollywood-road-park'?4.4:2.8,key==='hollywood-road-park'?'#51816e':'#a9aba3',key==='hollywood-road-park');
      if(kind==='sun-statue')portrait(x,z);
      if(kind==='fountain-jet')fountain(x,z,4.6);
    }
    for(const [kind,ls] of site.lines){
      if(kind==='harbour-rail')fence(ls,1.1,'#9aa9a7');
      if(kind==='terrace-wall')for(let i=1;i<ls.length;i++){
        const [a,b]=[ls[i-1],ls[i]];
        emit([[a[0],0,a[1]],[b[0],0,b[1]],[b[0],.82,b[1]],[a[0],.82,a[1]]],'#9c9588');
      }
    }
    if(key==='chater-garden'){
      for(const [x,z] of [[-4494,17122],[-4496,17128],[-4489,17144],[-4430,17145]])bench(x,z);
    }
    if(key==='cheung-kong-park'){
      for(const [x,z,h] of [[-4580,17271,1.9],[-4577,17274,1.2],[-4579,17278,.8],[-4574,17281,.44]]){
        dome(x-1.75,z,2.1,1.45,h,'#918d7e');dome(x+1.65,z-.35,1.8,1.24,h*.86,'#85857b');
        emit([[x-.85,h*.70,z-.4],[x+.68,h*.70,z-.4],[x+.74,.08,z+1.25],[x-.66,.08,z+1.3]],'#b4d4d1');
      }
    }
    if(key==='wan-chai-pierside'){
      for(const [x,z] of [[-2878,16903],[-2863,16909],[-2842,16899]]){
        canopy(x,z,2.45,'#d59a9b');block(x,z,1.65,.90,.69,.78,'#cfaba3');block(x,z,.25,.26,0,.69,'#927f77');
        bench(x,z+1.25,'#cd9493');bench(x,z-1.25,'#cd9493');
      }
      for(const x of [-2861,-2853]){
        const z=16893;
        for(const dx of [-1.55,1.55]){
          for(const dz of [-.82,.82])beam([x+dx,0,z+dz],[x+dx,2.45,z],.10,'#b98385');
        }
        beam([x-1.55,2.45,z],[x+1.55,2.45,z],.11,'#ca9697');
        for(const dx of [-.48,.48])beam([x+dx,2.38,z],[x+dx,.52,z],.04,'#8c8580');
        block(x,z,1.1,.45,.45,.55,'#ce9392');
      }
    }
    if(key==='fung-mat-road-promenade'){
      // Approximate footprints of the play pockets on the broader western part of the promenade.
      for(const [dx,dz,r] of [[0,0,3.4],[3.6,0,2.9],[-3.5,-.5,2.8],[.8,-2.3,2.7]]){
        dome(-6643+dx,16034+dz,r,r*.78,1.15,'#ede9da');
      }
      for(const [x,z] of [[-6665,16035],[-6586,16019],[-6495,16015],[-6397,16024]]){
        canopy(x,z,2.8,'#c5b8a4');bench(x,z);
      }
    }
  }
  return {sites,styles,lineStyles,fixtures};
})();
if(typeof module!=='undefined')module.exports=HarbourNeighbourhoodParks;
