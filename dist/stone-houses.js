/* Stone Houses Family Garden. Only the retained row of five homes, not the annex or site boundary.
   Heritage context: https://www.heritage.gov.hk/en/about-us/revitalisation-scheme/stone-houses/index.html */
const HarbourStoneHouses=(()=>{
  'use strict';
  const oid=237874;
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=237874&outSR=4326&returnGeometry=true&outFields=OBJECTID%2CBuildingCSUID%2CBaseHeight%2CTopHeight%2CDateStamp%2CShape__Area&f=geojson';
  // A single surveyed ring projected to the chart's east/south grid.
  const outline=[
    [-1786.69,11307.93],[-1786.34,11304.92],[-1802.21,11302.99],
    [-1803.57,11312.07],[-1802.75,11312.17],[-1780.87,11314.71],
    [-1779.66,11305.73],[-1784.31,11305.15],[-1784.67,11308.16]
  ];
  const place={
    id:'stone-houses-family-garden',name:'Stone Houses Family Garden',point:[-1791.79,11308.95],
    zoom:40,detailZoom:40,chartOnly:true,recreationSite:true,
    detail:'The 2D map highlights one surveyed outline for the row of five historic stone houses. It does not show the whole garden or later additions. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M-1786,11305l-16,-2 -2,9 23,3 1,-9 -4,-1 -1,3 -2,0z';
  function replace(paths){
    let hits=0;
    const chart=paths.map(([style,d])=>[style,style==='shatin-low'?d.replace(/M[^Mz]*z/g,part=>{
      if(part!==legacy)return part;
      hits++;return '';
    }):d]);
    return hits===1?{chart,matched:true}:{chart:paths,matched:false};
  }
  function draw(parent,create){
    const g=create('g',{'data-model':place.id,'pointer-events':'none'},parent);
    create('path',{'data-survey-id':oid,d:'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      fill:'#c6ddd2',stroke:'#26584d','stroke-width':.58},g);
  }
  return {place,oid,source,outline,replace,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourStoneHouses;
