/* Chart-only, survey-based exterior footprints. No terrain or 3D geometry. */
const HarbourYukHuiTemple=(()=>{
  'use strict';
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=107750%2C191734%2C202070%2C205887%2C208202%2C295239%2C295241&outFields=OBJECTID%2CBuildingID%2CBuildingCSUID%2CDateStamp%2CBaseHeight%2CTopHeight%2CShape__Area&outSR=4326&returnGeometry=true&f=geojson';
  // EPSG:4326 source rings in the chart's local east/south metres (bake_outdoors.grid).
  const footprints=[
    {id:107750,ring:[[-18210.02,24678.37],[-18204.36,24675.53],[-18206.57,24670.98],[-18212.33,24673.81]]},
    {id:191734,ring:[[-18200.58,24673.65],[-18195.21,24671.01],[-18197.52,24666.42],[-18202.87,24669.11]]},
    {id:202070,ring:[[-18212.86,24672.72],[-18198.13,24665.25],[-18202.29,24656.93],[-18217.04,24664.37]]},
    {id:205887,ring:[[-18219.89,24658.64],[-18217.69,24663.05],[-18212.21,24660.31],[-18214.39,24655.87]]},
    {id:208202,ring:[[-18210.38,24653.92],[-18208.25,24658.33],[-18202.93,24655.66],[-18205.18,24651.20]]},
    {id:295239,ring:[[-18199.71,24679.16],[-18194.96,24676.79],[-18196.48,24673.73],[-18201.23,24676.10]]},
    {id:295241,ring:[[-18205.83,24682.20],[-18201.02,24679.81],[-18202.57,24676.77],[-18207.35,24679.14]]}
  ];
  const place={
    id:'cheung-chau-yuk-hui-temple',
    name:'Cheung Chau Yuk Hui Temple (Pak Tai Temple)',
    point:[-18207.58,24664.82],zoom:40,detailZoom:40,chartOnly:true,recreationSite:true,
    detail:'The 2D map highlights the surveyed outlines of Cheung Chau’s Pak Tai Temple. The 3D view is unchanged. Outlines © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M-18198,24665l-4,-8 -15,7 4,9z';
  function replace(paths){
    // Match the exact original subpath once, never mask adjacent buildings.
    // If the source packet changes, retain the original geometry.
    let hits=0;
    const chart=paths.map(([style,d])=>[style,style==='shatin-low'?d.replace(/M[^Mz]*z/g,subpath=>{
      if(subpath!==legacy)return subpath;
      hits++;return '';
    }):d]);
    return hits===1?{chart,temple:true}:{chart:paths,temple:false};
  }
  function draw(layer,element){
    const group=element('g',{'data-model':place.id,'pointer-events':'none'},layer);
    for(const {id,ring} of footprints)element('path',{
      'data-survey-id':id,d:'M'+ring.map(p=>p.join(',')).join('L')+'Z',
      fill:id===202070?'#f5c778':'#f0dcb6',stroke:'#764829',
      'stroke-width':.48
    },group);
  }
  return {place,footprints,source,replace,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourYukHuiTemple;
