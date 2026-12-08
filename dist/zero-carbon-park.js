/* Surveyed main building of CIC Zero Carbon Park. Chart annotation only. */
const HarbourZeroCarbonPark=(()=>{
  'use strict';
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=229184%2C310334&outSR=4326&returnGeometry=true&outFields=OBJECTID%2CBuildingNameEN%2CBuildingNameTC%2CBuildingID%2CBuildingCSUID%2CBuildingBlockType%2CBaseHeight%2CTopHeight%2CDateStamp%2CShape__Area&f=geojson';
  const oid=229184;
  // WGS84 survey vertices in the chart's local east/south metres (bake_outdoors.grid).
  const outline=[
    [406.76,12611.17],[392.30,12596.73],[390.64,12596.89],[388.96,12597.12],
    [383.76,12598.27],[378.71,12600.07],[381.95,12603.52],[378.26,12607.18],
    [380.44,12609.39],[371.46,12618.52],[371.12,12618.23],[351.98,12637.29],
    [353.73,12639.12],[351.88,12641.00],[357.22,12646.43],[353.57,12649.92],
    [360.76,12657.03],[364.57,12653.33],[366.10,12651.76],[372.71,12645.19],
    [368.68,12641.02],[370.83,12638.93],[374.85,12643.01],[379.03,12638.81],
    [375.00,12634.67],[377.08,12632.66],[381.20,12636.67],[385.49,12632.44],
    [381.39,12628.43],[383.48,12626.34],[383.85,12626.78],[392.45,12618.29],
    [396.18,12621.86]
  ];
  const place={
    id:'cic-zero-carbon-park',name:'CIC Zero Carbon Park',point:[377.50,12624.60],
    zoom:40,detailZoom:40,chartOnly:true,recreationSite:true,
    detail:'The 2D map highlights the surveyed outline of the main building in Kowloon Bay, not the whole park. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M392,12597l-13,3 3,4 -4,3 2,2 -28,28 2,2 -2,2 5,5 -3,4 7,7 12,-12 -4,-4 2,-2 4,4 4,-4 -4,-4 2,-2 4,4 4,-5 -4,-4 2,-2 1,1 8,-9 4,4 11,-11z';
  function replace(paths){
    // The podium shares edges with the main footprint but is an independent record.
    let hits=0;
    const chart=paths.map(([style,d])=>[style,style==='shatin-low'?d.replace(/M[^Mz]*z/g,subpath=>{
      if(subpath!==legacy)return subpath;
      hits++;return '';
    }):d]);
    return hits===1?{chart,park:true}:{chart:paths,park:false};
  }
  function draw(layer,element){
    const group=element('g',{'data-model':place.id,'pointer-events':'none'},layer);
    element('path',{'data-survey-id':oid,d:'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      fill:'#a9d8af',stroke:'#245541','stroke-width':.60},group);
  }
  return {place,outline,oid,source,replace,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourZeroCarbonPark;
