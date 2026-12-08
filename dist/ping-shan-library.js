/* Original 3D surface illustration of the existing high block; no new volume.
 * Outline and survey elevations: Lands Department, HKSAR Government, via CSDI.
 * ArchSD reference (gallery 01): https://www.archsd.gov.hk/en/exhibition/ping-shan-tin-shui-wai-leisure-and-cultural-building.html
 * No image, precise façade position, as-built façade dimensions or new floor/roof geometry.
 */
const HarbourPingShanLibrary=(()=>{
  'use strict';
  const ring=[
    [-20539,-1358],[-20536,-1352],[-20568,-1335],[-20562,-1323],[-20559,-1324],
    [-20556,-1317],[-20558,-1316],[-20552,-1306],[-20516,-1325],[-20537,-1364],
    [-20540,-1367],[-20539,-1368],[-20556,-1400],[-20581,-1387],[-20582,-1389],
    [-20593,-1383],[-20577,-1349],[-20575,-1350],[-20571,-1342]
  ];
  const tile=[-20625,-1125];
  function applies(district,layer,packet){
    return district==='yuen-long'&&layer==='skyline'&&packet.x===tile[0]&&packet.z===tile[1];
  }
  function matches(style,height,lengths,base){
    return style===0&&Math.abs(height-31.9)<.00001&&lengths.length===1&&
      lengths[0]===ring.length&&base.length===ring.length&&base.every(([x,,z],i)=>
        Math.abs(x-ring[i][0]*.022)<1e-7&&Math.abs(z-ring[i][1]*.022)<1e-7);
  }
  const ink={brick:'#a09587',stone:'#d4c9b5',window:'#555754',metal:'#747d79',
    timber:'#8b6e54',slats:'#6e5745',edge:'#bdb1a0'};
  // Composition only: existing long faces read as cabinet-like screened bays;
  // returns stay mostly solid. These bands are not surveyed storeys or openings.
  const timber=new Set([1,7,12,15]),steel=new Set([8,11,18]);
  function wall(a,b,roofY,i,emit){
    const low=.30;
    const mix=(x,y,t)=>x+(y-x)*t;
    const point=(u,v)=>[mix(a[0],b[0],u),mix(mix(a[1],b[1],u),roofY,v),mix(a[2],b[2],u)];
    const cell=(u,v,w,h,tone)=>emit([point(u,v),point(w,v),point(w,h),point(u,h)],tone);
    // Stock finish on the portion near the independently rendered podium.
    cell(0,0,1,low,null);
    if(!timber.has(i)&&!steel.has(i)){
      cell(0,low,1,1,i%3===0?ink.stone:ink.brick);
      return;
    }
    const isTimber=timber.has(i);
    const outer=isTimber?[.12,.86,.37,.83]:[.22,.74,.34,.93];
    const inner=isTimber?[.17,.81,.41,.79]:[.27,.69,.38,.90];
    const [l,r,bottom,top]=outer,[il,ir,ib,it]=inner;
    const us=[0,l,il,ir,r,1],vs=[low,bottom,ib,it,top,1];
    const count=isTimber?6:3;
    // Wide, flat painted battens and a darker backing; no extrusions or duplicate faces.
    for(let k=0;k<count;k++)us.push(il+(ir-il)*(k+.38)/count,il+(ir-il)*(k+.64)/count);
    if(!isTimber)vs.push(.55,.58,.72,.75);
    us.sort((x,y)=>x-y);vs.sort((x,y)=>x-y);
    for(let u=0;u<us.length-1;u++)for(let v=0;v<vs.length-1;v++){
      const p=(us[u]+us[u+1])/2,q=(vs[v]+vs[v+1])/2;
      let shade=i%2?ink.brick:ink.edge;
      if(l<p&&p<r&&bottom<q&&q<top)shade=ink.stone;
      if(il<p&&p<ir&&ib<q&&q<it){
        const x=(p-il)/(ir-il)*count,slat=x%1>.38&&x%1<.64;
        shade=isTimber?(slat?ink.slats:ink.timber):
          (slat||q>.55&&q<.58||q>.72&&q<.75?ink.metal:ink.window);
      }
      cell(us[u],vs[v],us[u+1],vs[v+1],shade);
    }
  }
  return {applies,matches,wall};
})();
if(typeof module!=='undefined')module.exports=HarbourPingShanLibrary;
