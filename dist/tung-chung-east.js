/* Tung Chung East: mapped promenade boundary and one survey-bound CLC envelope.
   Boundary © OpenStreetMap contributors (ODbL 1.0).
   Building survey © Hong Kong SAR Government, Lands Department, via CSDI. */
const HarbourTungEast=(()=>{
  'use strict';
  const promenade='tung-chung-east-promenade',centre='tung-chung-community-liaison-centre';
  const boundary=[[-27099.943,15619.627],[-26849.898,15587.913],[-26791.782,15530.077],
    [-26785.577,15535.645],[-26767.623,15554.077],[-26772.247,15558.842],[-26810.867,15597.109],
    [-26807.424,15623.524],[-26914.213,15636.083],[-26923.138,15637.165],[-26947.329,15640.273],
    [-26947.971,15635.422],[-27089.061,15652.566],[-27091.171,15637.436],[-27159.166,15646.067],
    [-27159.814,15639.023],[-27099.149,15625.951],[-27099.943,15619.627]];
  const survey={oid:331009,id:1810096955,base:5.7,top:12.9,revision:'2023-12-27',
    ring:[[-26869.314,15629.175],[-26912.818,15634.509],[-26915.667,15611.591],
          [-26844.752,15602.863],[-26842.785,15618.919],[-26870.075,15622.362]],
    triangles:[[1,2,5],[1,5,0],[4,5,3],[3,5,2]]};
  const site={id:promenade,name:'Tung Chung East Promenade',point:[-26963,15596],zoom:17,detailZoom:5.7,bearing:356,tilt:42,chartOnly:true,
    detail:'The mapped waterfront boundary appears only in 2D. The 3D view keeps the existing terrain and shoreline. Promenade outline © OpenStreetMap contributors.'};
  const clc={id:centre,name:'Tung Chung Community Liaison Centre',point:[-26881.75,15617.99],zoom:35,detailZoom:47,bearing:168,tilt:63,lookHeight:3.9,
    detail:'The low purple centre sits beside the promenade. Its exterior is simplified. Footprint and height © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'};
  const base='https://sslo.cedd.gov.hk/en/clc-and-promenades/tung-chung/';
  const guides=[[promenade,[centre],base+'tung-chung-east-promenade/index.html'],
    [centre,[promenade],base+'tung-chung-clc/index.html']];
  const data={[centre]:{bounds:[-26916,15602,-26842,15635],areas:[],lines:[],points:[],trees:[],chartRoof:true,
    chartRoofPlan:[{oid:survey.oid,rings:[survey.ring],fill:'#865d99'}]}};
  function chart(parent,element){
    return element('path',{
      d:'M'+boundary.slice(0,-1).map(v=>v.join(',')).join('L')+'Z',fill:'#547e69','fill-opacity':.39,
      stroke:'#395f55','stroke-width':1.8,'stroke-linejoin':'round','pointer-events':'none','data-chart-only':promenade},parent);
  }
  function draw(put){
    const roof=survey.top-survey.base,ring=survey.ring,at=([x,z],h)=>[x,h,z];
    const face=(p,paint)=>put(p,paint,0,clc.point);
    // A level silhouette, not a fenestration or access plan. Leave terrain in place.
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      face([at(a,-.70),at(b,-.70),at(b,roof),at(a,roof)],i===2?'#80578f':'#745083');
    }
    for(const t of survey.triangles)face(t.map(i=>at(ring[i],roof)),'#8a6b92');
  }
  return {site,clc,boundary,survey,guides,data,chart,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourTungEast;
