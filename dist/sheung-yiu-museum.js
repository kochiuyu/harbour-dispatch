/* Sheung Yiu: the named Lands Department building, not the declared monument parcel.
   Source terms: https://portal.csdi.gov.hk/csdi-webpage/doc/TNC
   Heritage context: https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_13/index.html */
const HarbourSheungYiu=(()=>{
  'use strict';
  const oid=57532;
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/MapServer/0/query?objectIds=57532&returnGeometry=true&outSR=4326&outFields=OBJECTID%2CBaseHeight%2CTopHeight%2CShape__Area&f=geojson';
  // One exterior ring, in the chart's east/south grid. No kiln or inferred internal divisions.
  const outline=[
    [12029.47,4730.30],[12029.89,4727.39],[12035.73,4728.25],[12040.54,4695.58],
    [12038.29,4695.25],[12038.81,4691.71],[12030.94,4690.55],[12030.37,4694.47],
    [12033.45,4694.93],[12028.92,4725.68],[12026.66,4725.35],[12026.81,4724.30],
    [12023.44,4723.80],[12022.63,4729.29]
  ];
  const place={id:'sheung-yiu-folk-museum',name:'Sheung Yiu Folk Museum',point:[12033.66,4711.31],
    zoom:40,detailZoom:40,chartOnly:true,recreationSite:true,
    detail:"The 2D outline traces the connected row of former Hakka village houses, not the whole museum site or the nearby lime kiln. Outline © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal."};
  function draw(parent,create){
    const g=create('g',{'data-model':place.id,'pointer-events':'none'},parent);
    create('path',{'data-survey-id':oid,d:'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      fill:'#c6ddd2',stroke:'#26584d','stroke-width':.58},g);
  }
  return {place,oid,source,outline,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourSheungYiu;
