/* Hong Kong City Hall Low Block. Main surveyed outline only; no 3D changes.
   The AMO monument boundary includes more than this building:
   https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_132/index.html */
const HarbourCityHallLowBlock=(()=>{
  'use strict';
  const oid=186550;
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=186550&outSR=4326&returnGeometry=true&outFields=OBJECTID%2CBuildingNameEN%2CBuildingNameTC%2CBuildingCSUID%2CBaseHeight%2CTopHeight%2CDateStamp%2CShape__Area&f=geojson';
  // The single LandsD ring in local chart metres (east, south).
  const outline=[
    [-4395.09,16933.32],[-4393.74,16933.69],[-4388.83,16935.06],[-4368.43,16940.75],
    [-4367.62,16940.97],[-4366.76,16941.21],[-4359.84,16943.14],[-4358.97,16943.38],
    [-4358.11,16943.62],[-4347.17,16946.67],[-4341.38,16926.06],[-4339.14,16918.01],
    [-4339.13,16918],[-4381.02,16906.27],[-4380.53,16904.6],[-4430.32,16890.63],
    [-4430.91,16892.7],[-4431.79,16895.76],[-4433.16,16900.52],[-4438.88,16920.49],
    [-4436.54,16921.09],[-4445.85,16954.21],[-4444.68,16954.56],[-4445.1,16956.28],
    [-4418.58,16963.79],[-4417.56,16964.1],[-4417.01,16962.21],[-4416.79,16961.47],
    [-4415.74,16957.89],[-4415.51,16957.1],[-4414.44,16953.46],[-4411.93,16954.18],
    [-4407.44,16955.49],[-4407.1,16954.32],[-4402.33,16937.84],[-4400.58,16931.79]
  ];
  const place={
    id:'hong-kong-city-hall-low-block',name:'Hong Kong City Hall (Low Block)',point:[-4399.90,16926.01],
    zoom:28,detailZoom:28,chartOnly:true,recreationSite:true,
    detail:'The 2D map highlights the surveyed outline of the main Low Block at Edinburgh Place. It does not include the adjoining passage, High Block or Memorial Garden. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M-4347,16947l8,-29 -91,-27 -9,29 2,1 -9,33 1,2 27,8 4,-11 7,2 6,-23z';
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
      fill:'#edc59b',stroke:'#70462b','stroke-width':.66},g);
  }
  return {place,oid,source,outline,replace,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourCityHallLowBlock;
