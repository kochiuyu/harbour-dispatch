/* AFCD Viewing Points record OID 8, LS/VW/001, public CSDI. */
const HarbourNamShan=(()=>{
  'use strict';
  const source='https://portal.csdi.gov.hk/server/rest/services/common/afcd_rcd_1635142967951_6079/FeatureServer/0/query?objectIds=8&returnGeometry=true&outSR=4326&outFields=FAC_ID,FACILITY_NAME_EN,FACILITY_NAME_TC&f=geojson';
  const directions='https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_cam/cou_vis_cam_cam/cou_vis_cam_27_NamShan.html';
  const wgs84=[113.98807313565567,22.255073671364944];
  const place={
    id:'nam-shan-viewing-point',name:'Nam Shan Viewing Point',point:[-22306.09,19934.13],zoom:3.45,detailZoom:3.45,
    chartOnly:true,
    detail:'AFCD identifies Mui Wo and Pui O Bay as views from this hill. The 2D marker shows the mapped viewpoint, not a recreation of the view.'
  };
  return {place,source,directions,wgs84};
})();
if(typeof module!=='undefined')module.exports=HarbourNamShan;
