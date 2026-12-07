/* Public industrial landmarks on Tsing Yi. The same map symbol represents each terminal. */
const HarbourTsingYiTerminals=(()=>{
  'use strict';
  const sites=[
    ['sinopec-tsing-yi-oil-terminal','Sinopec Hong Kong Oil Terminal',[-10150,11800],150,
      'Sinopec’s oil depot is on Tsing Yi’s southern waterfront, east of the ExxonMobil terminals.'],
    ['shell-tsing-yi-oil-terminal','Shell Tsing Yi Oil Terminal',[-11900,10000],248,
      'Shell’s waterfront installation is at Sai Tso Wan on the west side of Tsing Yi.'],
    ['chevron-tsing-yi-oil-terminal','Chevron Tsing Yi Oil Terminal',[-11600,10450],242,
      'The Chevron terminal lies south of Shell along the western industrial shore of Tsing Yi.'],
    ['exxonmobil-tsing-yi-west','ExxonMobil Tsing Yi West Terminal',[-11450,11950],193,
      'The western ExxonMobil terminal is on the southwest coast of Tsing Yi.'],
    ['exxonmobil-tsing-yi-east','ExxonMobil Tsing Yi East Terminal',[-10600,11750],175,
      'ExxonMobil’s eastern terminal lies on the south side of the island, west of Sinopec.']
  ].map(([id,name,point,bearing,detail])=>({
    id,name,point,bearing,detail:detail+' The tank symbol marks the terminal area.',zoom:5,detailZoom:4.8,tilt:39
  }));
  const data=Object.fromEntries(sites.map(({id,point:[x,z]})=>[id,{
    bounds:[x-56,z-48,x+56,z+48],areas:[],lines:[],points:[],trees:[],terminalSymbol:true
  }]));
  function fixtures(site,put){
    const [left,top,right,bottom]=site.bounds,cx=(left+right)/2,cz=(top+bottom)/2;
    // Deliberately uniform cartographic symbols with no measured equipment layout.
    for(const [dx,dz] of [[-17,-13],[17,-13],[0,17]]){
      const x=cx+dx,z=cz+dz,n=16,anchor=[x,z];
      const p=(i,h,r)=>[x+r*Math.cos(i*2*Math.PI/n),h,z+r*Math.sin(i*2*Math.PI/n)];
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        put([p(i,0,13),p(j,0,13),p(j,13,13),p(i,13,13)],'#babdb8',.13,anchor);
        put([p(i,13,13),p(j,13,13),[x,14.5,z]],'#e2dfd4',.13,anchor);
      }
    }
  }
  return {sites,data,fixtures};
})();
if(typeof module!=='undefined')module.exports=HarbourTsingYiTerminals;
