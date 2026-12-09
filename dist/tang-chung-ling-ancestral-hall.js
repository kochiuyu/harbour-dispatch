/* Tang Chung Ling: the two named Lands Department Building GPKG footprints
   (EPSG:2326), not a plan of the historical halls, courtyard, or annex.
   Building data: https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158
   Source terms: https://portal.csdi.gov.hk/csdi-webpage/doc/TNC
   Heritage context: https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_65/index.html */
const HarbourTangChungLing=(()=>{
  'use strict';
  // North first, south second. Preserve the surveyed geometry and the gap;
  // the similarly situated Tin Hau Temple (OID 230395) is a separate site.
  const survey=[
    {oid:230301,csuid:'3378339803T20050430',area:131.564,baseMPD:21,topMPD:27,stamp:'2011-02-07',
      outline:[[-5333.61,-6929.48],[-5336.79,-6937.41],[-5322.40,-6943.07],[-5319.27,-6935.17]]},
    {oid:230302,csuid:'3379439778T20050430',area:404.496,baseMPD:21,topMPD:29.6,stamp:'2011-01-26',
      outline:[[-5319.93,-6894.63],[-5329.46,-6919.07],[-5315.17,-6924.66],[-5305.48,-6900.33]]}
  ];
  const place={id:'tang-chung-ling-ancestral-hall',name:'Tang Chung Ling Ancestral Hall',point:[-5321,-6919],
    zoom:40,detailZoom:40,chartOnly:true,recreationSite:true,
    detail:"The 2D map shows two building footprints surveyed at the ancestral hall in Lung Yeuk Tau, Fanling. They do not show how the halls, courtyards and annex are laid out. Outline © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal."};
  function draw(parent,create){
    const group=create('g',{'data-model':place.id,'pointer-events':'none'},parent);
    for(const {oid,outline} of survey)create('path',{
      'data-survey-id':oid,d:'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      fill:'#c6ddd2',stroke:'#26584d','stroke-width':.58
    },group);
  }
  return {place,survey,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourTangChungLing;
