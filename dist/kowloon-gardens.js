/* Kowloon park plans and street-facing fixtures, in the shared east/south metre grid. */
const HarbourKowloonGardens=(()=>{
  'use strict';
  const packet=typeof module==='undefined'?HarbourKowloonGardenData:require('./kowloon-garden-data.js');
  const heritage=typeof module==='undefined'?HarbourKowloonHeritage:require('./kowloon-heritage.js');
  const sites=[
    {id:"signal-hill-garden", name:"Signal Hill Garden", point:[-3066,15384], zoom:37, detailZoom:62, bearing:337, tilt:46,
      detail:"Climb the wooded paths above Minden Row to the red-brick Signal Tower, where a time ball once gave ships their time signal."},
    {id:"urban-council-centenary-garden-west", name:"Urban Council Centenary Garden – West Area", point:[-2900,15077], zoom:37, detailZoom:26, bearing:245, tilt:36,
      detail:"Six stone columns from the former Kowloon railway terminus stand beside the long fountain in the Chatham Road South section."},
    {id:"mody-road-garden", name:"Mody Road Garden", point:[-2639,15121], zoom:48, detailZoom:34, bearing:132, tilt:32,
      detail:"Rounded planting beds and benches frame the walking space between the Mody Road bus terminus and the waterfront hotels."},
    {id:"salisbury-road-garden", name:"Salisbury Road Garden", point:[-2783,15259], zoom:67, detailZoom:46, bearing:145, tilt:29,
      detail:"A curved walk crosses this small garden beside Salisbury Road in Tsim Sha Tsui East. The footbridge passes its edge."},
    {id:"hong-tat-path-garden", name:"Hong Tat Path Garden", point:[-2593,14844], zoom:44, detailZoom:35, bearing:230, tilt:32,
      detail:"Two basketball courts sit beside the children's play area near Science Museum Road."},
    {id:"club-de-recreio", name:"Club de Recreio", point:[-2925,14135], zoom:25, detailZoom:17, bearing:162, tilt:37,
      detail:"The club grounds off Gascoigne Road include outdoor lawn bowls and tennis, with grass and hard playing surfaces."},
    {id:"hutchison-park", name:"Hutchison Park", point:[-1394,14131], zoom:29, detailZoom:22, bearing:40, tilt:36,
      detail:"Paths and stone bridges wind between the ponds and pavilions of this Chinese garden in Hung Hom."},
    {id:"tai-wan-shan-park-childrens-playground", name:"Tai Wan Shan Park Children's Playground", point:[-1174,14325], zoom:51, detailZoom:38, bearing:123, tilt:35,
      detail:"The children's play area is on the harbour side of Tai Wan Shan Park, south of the two basketball courts."},
    {id:"ho-man-tin-east-service-reservoir-playground", name:"Ho Man Tin East Service Reservoir Playground", point:[-2170,13527], zoom:22, detailZoom:16, bearing:196, tilt:34,
      detail:"Two grass football pitches share the service reservoir's hilltop platform off Fat Kwong Street."},
    {id:"ko-shan-road-park", name:"Ko Shan Road Park", point:[-1945,13407], zoom:23, detailZoom:17, bearing:115, tilt:38,
      detail:"Ko Shan Theatre and its New Wing occupy the hillside. The football pitch lies at the northern end of the park."},
    {id:"ho-man-tin-park", name:"Ho Man Tin Park", point:[-2462,13640], zoom:31, detailZoom:24, bearing:219, tilt:32,
      detail:"The hard-surface football and handball pitch and two basketball courts lie beside Ho Man Tin Sports Centre."},
    {id:"chung-yee-street-garden", name:"Chung Yee Street Garden", point:[-2423,13773], zoom:41, detailZoom:33, bearing:108, tilt:32,
      detail:"Walk the terraces south of Chung Yee Street, where steps link the planted courts and fitness area."},
    {id:"kings-park-recreation-ground", name:"King's Park Recreation Ground", point:[-3202,13808], zoom:31, detailZoom:21, bearing:252, tilt:37,
      detail:"The six tennis courts off King's Park Rise share the recreation ground with a basketball court and children's play space."},
    {id:"yau-ma-tei-service-reservoir-rest-garden", name:"Yau Ma Tei Service Reservoir Rest Garden", point:[-3263,13613], zoom:41, detailZoom:33, bearing:222, tilt:34,
      detail:"A hilltop jogging path, rain shelters and fitness area sit beside the King's Park weather station."},
    {id:"observatory-meteorological-station", name:"Hong Kong Observatory – King's Park Meteorological Station", point:[-3292,13666], zoom:45, detailZoom:31, bearing:148, tilt:38,
      detail:"The Observatory uses this hilltop station to measure surface weather and launch weather balloons for upper-air observations."},
    {id:"yaumatei-tin-hau-temple", name:"Yau Ma Tei Tin Hau Temple", point:[-3482,13875], zoom:50, detailZoom:55, bearing:87, tilt:49,
      detail:"Five adjoining traditional buildings face the public square on Temple Street, with Tin Hau Temple in the middle."},
    {id:"cherry-street-park", name:"Cherry Street Park", point:[-3992,13312], zoom:9, detailZoom:7, bearing:261, tilt:33,
      detail:"This long park runs from the tennis courts in the north past the basketball courts to a seven-a-side football pitch in the south."},
    {id:"sheung-shing-street-park", name:"Sheung Shing Street Park", point:[-2579,12930], zoom:22, detailZoom:18, bearing:257, tilt:34,
      detail:"A winding footpath links the play terrace and wooded slopes in the narrow park beside Princess Margaret Road."}
  ];
  const lineStyles={'garden-footbridge':['#d1c6b2',2.4,.158]};
  function applyGrade(grid,heights,coast){
    if(Math.abs(grid.x0+979.89783)>.001||Math.abs(grid.z0+406.56583)>.001||Math.abs(grid.step-2.2)>.00001)return;
    for(const [col,row,dm] of packet.grade){
      const index=row*grid.cols+col;
      heights[index]=.12+.0029*dm*Math.max(0,Math.min(1,coast[index]/32));
    }
  }
  // Planted terrace on the rounded end of the New Wing. The roof elevation comes from the surveyed block.
  function theatreGarden(emit){
    const centre=[-1943,13387], n=28;
    const pt=(i,rx,rz,h)=>[centre[0]+Math.cos(i*2*Math.PI/n)*rx,h,centre[1]+Math.sin(i*2*Math.PI/n)*rz];
    for(let i=0;i<n;i++){
      emit([pt(i,12.5,14,.16),pt(i+1,12.5,14,.16),pt(i+1,9.5,10.6,.16),pt(i,9.5,10.6,.16)],'#cfbdad');
      emit([[centre[0],.24,centre[1]],pt(i,9.5,10.6,.24),pt(i+1,9.5,10.6,.24)],'#819761');
    }
  }
  function fixtures(key,site,put,prism,bar,fieldFrame){
    const leaf='#557d63',metal='#738584',stone='#c7beb0',ochre='#dca864',blue='#3b8496';
    heritage.fixtures(key,site,put);
    function at(x,z){
      const emit=(face,ink)=>put(face,ink,.148,[x,z]);
      const box=(dx,dz,w,d,b,h,ink)=>prism(x+dx,z+dz,w,d,b,h,ink,emit);
      const beam=(a,b,r,ink)=>bar([x+a[0],a[1],z+a[2]],[x+b[0],b[1],z+b[2]],r,ink,emit);
      return {emit,box,beam};
    }
    function play(x,z){
      const {box,beam,emit}=at(x,z);
      for(const dx of [-1.25,1.25])for(const dz of [-1.2,1.2])box(dx,dz,.16,.16,0,2.85,blue);
      box(0,0,2.7,2.6,1.31,1.48,ochre);
      const roof=[[-1.65,-1.6],[1.65,-1.6],[1.65,1.6],[-1.65,1.6]];
      roof.forEach(([a,b],i)=>{const [c,d]=roof[(i+1)%4];emit([[x+a,2.85,z+b],[x+c,2.85,z+d],[x,3.75,z]],i%2?'#dd8d5c':'#cf7352')});
      emit([[x-.55,1.49,z+1.25],[x+.55,1.49,z+1.25],[x+.55,.24,z+4.75],[x-.55,.24,z+4.75]],'#ddba62');
      for(const dx of [-.63,.63])beam([dx,1.65,1.25],[dx,.4,4.8],.1,ochre);
      for(const dz of [-.5,.5])beam([-1.33,1.45,dz],[-2.5,.12,dz],.07,metal);
      for(let i=1;i<=4;i++)beam([-1.33-i*.26,1.45-i*.29,-.5],[-1.33-i*.26,1.45-i*.29,.5],.08,ochre);
    }
    for(const [kind,[x,z]] of site.points){
      const {box,beam}=at(x,z);
      if(kind==='climber')play(x,z);
      if(kind==='swing'){
        for(const side of [-2.8,2.8])for(const dz of [-1.3,1.3])beam([side,0,dz],[side,2.9,0],.11,blue);
        beam([-2.9,2.9,0],[2.9,2.9,0],.12,ochre);
        for(const dx of [-1.2,1.2]){
          for(const edge of [-.38,.38])beam([dx+edge,2.84,0],[dx+edge,.52,0],.033,metal);
          box(dx,0,.88,.4,.44,.54,'#cc8558');
        }
      }
      if(kind==='exercise'){
        for(const dx of [-1.4,1.4])for(const dz of [-.7,.7])box(dx,dz,.12,.12,0,1.15,leaf);
        for(const dz of [-.7,.7])beam([-1.4,1.15,dz],[1.4,1.15,dz],.08,ochre);
      }
      if(kind==='bench'){
        box(0,0,2.05,.58,.41,.54,'#a98060');
        for(const dx of [-.7,.7])box(dx,0,.19,.45,0,.41,stone);
      }
      if(kind==='fountain'){
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          beam([0,.05,0],[Math.cos(a)*.24,1.35,Math.sin(a)*.24],.10,'#c8e9e5');
        }
      }
    }
    if(key==='urban-council-centenary-garden-west'){
      // Three paired stone columns beside the fountain. The capitals and entablatures are simplified.
      for(let i=-1;i<=1;i++){
        const {box}=at(-2881,15076+i*4.2);
        for(const dx of [-2,2]){
          box(dx,0,1.12,1.12,0,.35,stone);box(dx,0,.76,.76,.35,3.85,'#cebea9');
          box(dx,0,1.15,1.15,3.85,4.25,stone);
        }
        box(0,0,5.25,1.17,4.25,4.72,'#c0b09b');
      }
    }
    // Match each waterside roof to its own surveyed plan, including the long gallery.
    function pondShelter(ring){
      const corners=ring.slice(0,-1),n=corners.length;
      const x=corners.reduce((v,p)=>v+p[0],0)/n,z=corners.reduce((v,p)=>v+p[1],0)/n;
      const {emit,box}=at(x,z);
      const corner=(i,scale,h)=>[x+(corners[i][0]-x)*scale,h,z+(corners[i][1]-z)*scale];
      let start=0;
      const edge=i=>Math.hypot(corners[(i+1)%n][0]-corners[i][0],corners[(i+1)%n][1]-corners[i][1]);
      for(let i=1;i<n;i++)if(edge(i)>edge(start))start=i;
      const a=corners[start],b=corners[(start+1)%n],length=edge(start);
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
      const ridgeHalf=n<8?Math.max(0,(length-5)/2):0;
      const ridge=i=>{
        const along=(corners[i][0]-x)*ux+(corners[i][1]-z)*uz;
        const d=ridgeHalf*Math.sign(along);
        return [x+ux*d,4.55,z+uz*d];
      };
      for(let i=0;i<n;i++){
        const j=(i+1)%n,tip=ridge(i),next=ridge(j);
        const pillar=corner(i,.75,0);
        box(pillar[0]-x,pillar[2]-z,.28,.28,0,2.8,'#a45943');
        emit([corner(i,1,2.94),corner(j,1,2.94),corner(j,.8,3.13),corner(i,.8,3.13)],'#698478');
        const slope=[corner(i,.8,3.13),corner(j,.8,3.13),next];
        if(tip[0]!==next[0]||tip[2]!==next[2])slope.push(tip);
        emit(slope,i%2?'#587971':'#668279');
      }
    }
    for(const [kind,[ring]] of site.areas){
      if(kind==='garden-shelter'&&key==='hutchison-park')pondShelter(ring);
      if(!['tennis','grass-tennis','turf-soccer'].includes(kind)||ring.length!==5)continue;
      const {at:pos,length,width}=fieldFrame(ring);
      const emit=(face,ink)=>put(face,ink,.139);
      if(kind.endsWith('tennis')){
        for(const end of [-1,1])bar(pos(0,end*width*.45),pos(0,end*width*.45,1.08),.075,metal,emit);
        for(const h of [.33,.68,.97])bar(pos(0,-width*.45,h),pos(0,width*.45,h),.045,h>.9?'#e3e5d9':metal,emit);
      }else{
        for(const end of [-1,1]){
          const u=end*(length/2-1);
          for(const v of [-3.5,3.5])bar(pos(u,v),pos(u,v,2.4),.095,'#edf0dc',emit);
          bar(pos(u,-3.5,2.4),pos(u,3.5,2.4),.095,'#edf0dc',emit);
        }
      }
    }
    for(const [kind,ls] of site.lines){
      if(kind!=='garden-footbridge')continue;
      const [a,b]=[ls[0],ls.at(-1)],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
      const bridge=(u,v,h)=>[a[0]+dx*u-dz*v,h,a[1]+dz*u+dx*v];
      const emit=(face,ink)=>put(face,ink,.157);
      for(const side of [-1.1,1.1]){
        for(let i=0;i<=4;i++)bar(bridge(i*len/4,side,0),bridge(i*len/4,side,1.0),.085,stone,emit);
        bar(bridge(0,side,1),bridge(len,side,1),.09,stone,emit);
      }
    }
  }
  return {sites,data:packet.sites,lineStyles,fixtures,applyGrade,theatreGarden};
})();
if(typeof module!=='undefined')module.exports=HarbourKowloonGardens;
