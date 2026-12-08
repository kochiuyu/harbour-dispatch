/* Exterior village pilot: surveyed roofs, an illustrated gate and no travel directions. */
const HarbourLaiChiWo=(()=>{
  'use strict';
  const rows=typeof module==='undefined'?HarbourLaiChiWoData:require('./lai-chi-wo-data.js');
  const village='lai-chi-wo',gateView='lai-chi-wo-east-gate';
  const gate=rows.find(r=>r[0]===334424),anchor=[5694.97,-10136.12];
  const credit='© Hong Kong SAR Government, Lands Department, via CSDI Portal. Wall lines © OpenStreetMap contributors.';
  const sites=[
    {id:village,name:'Lai Chi Wo',point:[5792,-10143],zoom:9,detailZoom:13,bearing:263,tilt:46,lookHeight:4,
      detail:'From Double Haven, look inland towards the Hakka village and the fung shui woodland behind it. Only a small group of roofs near the East Gate is modelled. '+credit},
    {id:gateView,name:'Lai Chi Wo East Gate',point:anchor,zoom:40,detailZoom:127,bearing:280,tilt:66,lookHeight:1.5,
      detail:'The blue-brick East Gate stands in the fung shui wall. Look through the tiled gateway towards the gaps between rows of houses. Roof and gate details are illustrative. '+credit}
  ];
  // Clipped from OSM walls 1213533375 and 1213533376 (ODbL 1.0).
  // © OpenStreetMap contributors — https://www.openstreetmap.org/copyright
  const walls=[[[5699.98,-10153.22],[5696.90,-10137.99]],[[5695.88,-10133.59],[5691.60,-10117.08]]];
  const styles={'lai-chi-wo-footprint':['#635f52',.003,0]};
  const lineStyles={'lai-chi-wo-wall':['#6f6b56',.64,.009]};
  // Paint full surveyed house outlines bottom to top; mesh faces remain 3D only.
  const planRing=ring=>ring.map(([x,z])=>[x,z]);
  const roofTints=['#a0a79b','#aeb5a7','#a5ada7'];
  const chartRoofPlan=rows.filter(([id])=>id!==gate[0]).sort((a,b)=>a[2]-b[2]||a[0]-b[0])
    .map(([oid,,,ring])=>({oid,rings:[planRing(ring)],fill:roofTints[oid%roofTints.length]}));
  const data={[village]:{bounds:[5637,-10160,5704,-10112],areas:rows.map(([, , ,ring])=>{
    const plan=planRing(ring);return ['lai-chi-wo-footprint',[[...plan,plan[0]]]];
  }),lines:walls.map(line=>['lai-chi-wo-wall',line]),points:[],trees:[],chartRoof:true,
    chartRoofPlan,chartRoofFixtures:gateAndWalls}};
  // LandsD 5 m DTM points sampled on four-by-four EXISTING Explorer vertices.
  const grade=[[61,44,15,9],[27,12,6,4],[15,7,5,3],[5,5,7,6]];
  function applyGrade(grid,heights,coast){
    if(Math.abs(grid.x0+979.89783)>.001||Math.abs(grid.z0+406.56583)>.001||
       Math.abs(grid.step-2.2)>.00001||grid.cols<505||grid.rows<86)return;
    for(const [j,row] of grade.entries())for(const [i,metres] of row.entries()){
      const k=(j+82)*grid.cols+i+501;
      heights[k]=.12+.029*metres*Math.max(0,Math.min(1,coast[k]/32));
    }
  }
  function fixtures(put){
    for(const [id,base,top,ring,faces] of rows){
      if(id===gate[0])continue;
      // Use measured shell height over the local land surface. A below-ground
      // foundation reaches the terrain at the downhill corner of a footprint.
      const centre=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0]);
      const add=(face,ink)=>put(face,ink,.007,centre);
      const rise=Math.min(1.2,(top-base)*.24),eave=top-base-rise;
      const point=([x,z,r])=>[x,eave+r*rise,z];
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        add([[a[0],-2.4,a[1]],[b[0],-2.4,b[1]],point(b),point(a)],i%2?'#aaa28f':'#b8b19f');
      }
      const palettes=[['#696d64','#565d57'],['#778078','#5c6961'],['#646a68','#555d5a']];
      for(const [side,polygon] of faces)add(polygon.map(point),palettes[id%3][side]);
    }
    gateAndWalls(put);
  }
  function gateAndWalls(put){
    const add=(face,ink)=>put(face,ink,.009,anchor);
    for(const [a,b] of walls){
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const p=(u,v,h)=>[a[0]+dx*u-dz/len*v,h,a[1]+dz*u+dx/len*v];
      for(const side of [-.27,.27])add([p(0,side,-1.5),p(1,side,-1.5),p(1,side,1.9),p(0,side,1.9)],'#877d6a');
      add([p(0,-.27,1.9),p(1,-.27,1.9),p(1,.27,1.9),p(0,.27,1.9)],'#a6977f');
    }
    // Survey corners NE / NW / SW / SE; u along the front, v through the gap.
    const [,,top,corners]=gate,peak=top-gate[1],eave=peak-.84;
    const p=(u,v,h)=>{
      const m=i=>(1-v)*(corners[0][i]+u*(corners[3][i]-corners[0][i]))+
        v*(corners[1][i]+u*(corners[2][i]-corners[1][i]));
      return [m(0),h,m(1)];
    };
    const panel=(u0,u1,v,lo,hi,ink)=>add([p(u0,v,lo),p(u1,v,lo),p(u1,v,hi),p(u0,v,hi)],ink);
    for(const v of [0,1]){
      panel(0,.33,v,-1,eave,'#788587');panel(.67,1,v,-1,eave,'#788587');
      panel(.33,.67,v,2.55,eave,'#bdb4a1');
    }
    for(const u of [0,.33,.67,1])add([p(u,0,-1),p(u,1,-1),p(u,1,eave),p(u,0,eave)],'#687675');
    for(const u of [0,1])add([p(u,0,eave),p(u,1,eave),p(u,.5,peak)],'#b4af9d');
    panel(.33,.67,-.012,2.55,2.77,'#746348');panel(.39,.61,-.012,2.98,3.27,'#c9c5ab');
    for(const [v,ink] of [[-.05,'#53635c'],[1.05,'#5e6c63']])
      add([p(-.04,v,eave),p(1.04,v,eave),p(1.04,.5,peak),p(-.04,.5,peak)],ink);
  }
  const guide='https://cco.gov.hk/en/countrysidetrails/ct1/ct1-poi5';
  const historic='https://cco.gov.hk/en/project-stories/history-of-east-gate';
  return {village,gateView,sites,data,styles,lineStyles,guides:[[village,[gateView],guide],[gateView,[village],historic]],fixtures,applyGrade};
})();
if(typeof module!=='undefined')module.exports=HarbourLaiChiWo;
