/* Chart-only canopy on the original Stanley pier deck.
   Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.
   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */
const HarbourBlakePier=(()=>{
  'use strict';
  const id='blake-pier-at-stanley';
  const oid=229353;
  const ring=[[591.2924,24137.8336],[582.6564,24121.0122],[592.3610,24116.0042],
    [601.1529,24132.6939],[609.5666,24148.8385],[599.6119,24154.0263]];
  const site={id,name:'Blake Pier at Stanley',point:[595.92,24134.72],zoom:35,detailZoom:12,bearing:210,tilt:46,chartOnly:true,
    detail:'The historic canopy stands beside Murray House. Its outline appears only in 2D; the 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'};
  const source='https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1484';
  function chart(parent,element){
    const d='M'+ring.map(p=>p.join(',')).join('L')+'Z';
    return element('path',{d,fill:'#586563',stroke:'#3c514c','stroke-width':.48,'stroke-linejoin':'round',
      'pointer-events':'none','data-chart-only':id,'data-roof-id':oid},parent);
  }
  return {id,oid,ring,site,source,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourBlakePier;
