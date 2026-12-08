/* Southern waterfront gardens, the Wind Tower and the Phase III podium. */
const HarbourSouthernParks=(()=>{
  'use strict';
  const packet=typeof module==='undefined'?HarbourSouthernParkData:require('./southern-park-data.js');
  const exteriors=typeof module==='undefined'?HarbourAirportExteriorData:require('./airport-exterior-data.js');
  const sites=[
    {id:'ap-lei-chau-park',name:'Ap Lei Chau Park',point:[-4805,21060],zoom:20,detailZoom:18,bearing:15,tilt:39,
      detail:'The football pitch and two basketball courts sit behind Main Street. A childrenâ€™s play area shares the park.'},
    {id:'ap-lei-chau-wind-tower-park',name:'Ap Lei Chau Wind Tower Park',point:[-5554,21011],zoom:30,detailZoom:46,bearing:224,tilt:57,lookHeight:7,
      detail:'A steel tower shaped like a fishing junk overlooks Aberdeen Typhoon Shelter. The promenade continues east towards the exhibition gallery.'},
    {id:'cyberport-waterfront-park',name:'Cyberport Waterfront Park',point:[-7573,19675],zoom:10,detailZoom:9,bearing:40,tilt:39,
      detail:'The long waterfront lawn faces the East Lamma Channel at Telegraph Bay. Follow the shore between the water and the Cyberport and Bel-Air buildings.'},
    {id:'south-horizons-phase-3-garden',name:'South Horizons Phase 3 Garden',point:[-5786,21355],zoom:30,detailZoom:28,bearing:14,tilt:9,lookHeight:14,
      detail:'This residentsâ€™ garden sits on the Phase 3 podium between two rows of South Horizons towers. Planted beds and crossing paths fill the space between them.'}
  ];
  const pages=['https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=11&ftid=26','https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1588',
    'https://www.cyberport.hk/en/recharge/waterfront_park/','https://hk.centanet.com/estate/en/South-Horizons-Phase-3/2-SDDSGPWAAK'];
  const guides=sites.map((s,i)=>[s.id,sites.filter(p=>p!==s).map(p=>p.id),pages[i]]);
  function applyGrade(grid,heights,coast){
    if(Math.abs(grid.x0+979.89783)>.001||Math.abs(grid.z0+406.56583)>.001||Math.abs(grid.step-2.2)>.00001)return;
    for(const [col,row,dm] of packet.grade){
      const i=row*grid.cols+col;
      heights[i]=.12+.0029*dm*Math.max(0,Math.min(1,coast[i]/32));
    }
  }
  function windTower(put,bar){
    const anchor=[-5554,21011],emit=(p,c)=>put(p,c,.12,anchor);
    for(let i=1;i<packet.tower.length;i++){
      const a=packet.tower[i-1],b=packet.tower[i];
      emit([[anchor[0],.06,anchor[1]],[a[0],.06,a[1]],[b[0],.06,b[1]]],'#b6aea0');
    }
    // The open slatted sail tapers from its high end towards the bow.
    const p=(t,side,h)=>{
      const w=1.1+4.3*Math.sin(Math.PI*t);
      return [anchor[0]+(t-.5)*22.5+side*w*.82,h,anchor[1]+(t-.5)*32-side*w*.57];
    };
    const height=t=>3.4+20*Math.pow(t,.79);
    for(const side of [-1,1]){
      for(let i=0;i<=6;i++){
        const t=i/6;
        bar(p(t,side,0),p(t,side,height(t)),.23,'#768581',emit);
        if(i<6)bar(p(t,side,.5),p(t+1/6,side,height(t+1/6)),.12,'#6a7a7a',emit);
      }
      // The park photographs show broad louvred screens, not a wireframe.
      // A tilted slat has a face in elevation AND a narrow edge in plan.
      // Blade width, inclination and the warm finish are illustrative.
      for(let h=.9;h<23;h+=.65){
        for(let i=0;i<12;i++){
          const a=i/12,b=(i+1)/12,first=Math.max(a,Math.pow(Math.max(0,(h-3.4)/20),1/.79));
          if(first>=b)continue;
          const slat=(t,y,outset)=>{
            const q=p(t,side,y);
            return [q[0]+side*.82*outset,y,q[2]-side*.57*outset];
          };
          emit([slat(first,h,0),slat(b,h,0),slat(b,h+.33,.16),slat(first,h+.33,.16)],
            side===1?'#a08773':'#8d7568');
        }
      }
    }
    // A continuous top edge holds the tapered profile together at finder scale.
    for(const side of [-1,1])for(let i=0;i<12;i++){
      const a=i/12,b=(i+1)/12;
      emit([p(a,side,height(a)-.32),p(b,side,height(b)-.32),p(b,side,height(b)),p(a,side,height(a))],'#786a62');
    }
    for(const h of [3.6,7.2])for(let i=4;i<6;i++){
      const a=i/6,b=(i+1)/6;
      emit([p(a,-1,h),p(b,-1,h),p(b,1,h),p(a,1,h)],'#a09d87');
      for(const side of [-1,1])bar(p(a,side,h+1.1),p(b,side,h+1.1),.085,'#c5c9be',emit);
    }
    for(const t of [.78,.95])bar(p(t,0,0),p(t,0,height(t)+1.2),.29,'#829190',emit);
  }
  function estate(put,park){
    const anchor=sites[3].point,emit=(p,c)=>put(p,c,.015,anchor);
    const colors=['#b5beb5','#c5c9bd','#b0bdb9'];
    const towers=exteriors['south-horizons-towers'];
    for(const [number,tower] of towers.entries()){
      const ring=tower.rings[0],flat=tower.rings.flat();
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],at=(q,h)=>[q[0],h,q[1]];
        const wall=(l,h,c)=>emit([at(a,l),at(b,l),at(b,h),at(a,h)],c);
        wall(-13.7,.15,'#c0b9a7');
        const steps=Math.round(tower.top/3.05);
        for(let s=0;s<steps;s++){
          const bottom=tower.top*s/steps,top=tower.top*(s+1)/steps;
          const lintel=top-.7;
          wall(bottom,lintel,i%3===1?'#88a4a4':colors[number%3]);wall(lintel,top,'#c9cec1');
        }
      }
      for(let i=0;i<tower.triangles.length;i+=3)
        emit(tower.triangles.slice(i,i+3).map(j=>[flat[j][0],tower.top,flat[j][1]]),'#c5cbc4');
    }
    const r=park.deckEdge.slice(0,-1);
    for(let i=0;i<r.length;i++){
      const a=r[i],b=r[(i+1)%r.length];
      emit([[a[0],-13.7,a[1]],[b[0],-13.7,b[1]],[b[0],0,b[1]],[a[0],0,a[1]]],'#b8b2a3');
    }
  }
  function fixtures(key,park,put,bar){
    if(key===sites[1].id)windTower(put,bar);
    if(key===sites[3].id)estate(put,park);
  }
  return {sites,guides,data:packet.sites,applyGrade,fixtures};
})();
if(typeof module!=='undefined')module.exports=HarbourSouthernParks;
