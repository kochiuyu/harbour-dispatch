/* Main LandsD footprint of Yuen Long Theatre. No terrain or 3D geometry. */
const HarbourYuenLongTheatre=(()=>{
  'use strict';
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=61036&outSR=4326&returnGeometry=true&outFields=OBJECTID%2CBuildingNameEN%2CBuildingNameTC%2CBuildingID%2CBuildingCSUID%2CBaseHeight%2CTopHeight%2CDateStamp%2CShape__Area&f=geojson';
  const oid=61036;
  // WGS84 survey vertices in the chart's local east/south metres (bake_outdoors.grid).
  const outline=[
    [-18750.59,-730.00],[-18750.83,-712.56],[-18749.33,-712.57],[-18749.39,-699.99],
    [-18749.45,-688.44],[-18756.58,-688.56],[-18756.83,-671.56],[-18753.24,-671.50],
    [-18741.31,-671.33],[-18737.83,-671.29],[-18721.12,-671.12],[-18685.50,-670.76],
    [-18667.71,-670.60],[-18659.96,-670.61],[-18659.81,-679.27],[-18659.22,-679.28],
    [-18657.05,-679.43],[-18655.21,-680.37],[-18653.26,-681.97],[-18652.19,-683.69],
    [-18651.59,-685.62],[-18651.30,-687.87],[-18651.24,-689.79],[-18648.00,-689.78],
    [-18647.99,-694.36],[-18640.49,-694.28],[-18640.12,-723.89],[-18640.16,-733.11],
    [-18640.18,-735.98],[-18741.53,-737.40],[-18741.57,-735.74],[-18750.51,-735.80],
    [-18750.54,-733.11]
  ];
  const place={
    id:'yuen-long-theatre',name:'Yuen Long Theatre',point:[-18698.33,-704.56],
    zoom:28,detailZoom:28,chartOnly:true,recreationSite:true,
    detail:'The 2D map highlights the surveyed outline of Yuen Long Theatre’s main building beside Yuen Long Park. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M-18749,-713l0,25 -8,-1 0,17 97,1 0,-8 3,0 4,-3 2,-8 3,0 0,-4 8,0 0,-42 -102,-1 -9,1 0,23z';
  function replace(paths){
    // The surrounding stadium, pool and park are independent. Change just this subpath.
    let hits=0;
    const chart=paths.map(([style,d])=>[style,style==='shatin-low'?d.replace(/M[^Mz]*z/g,subpath=>{
      if(subpath!==legacy)return subpath;
      hits++;return '';
    }):d]);
    return hits===1?{chart,theatre:true}:{chart:paths,theatre:false};
  }
  function draw(layer,element){
    const group=element('g',{'data-model':place.id,'pointer-events':'none'},layer);
    element('path',{'data-survey-id':oid,d:'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      fill:'#edb48c',stroke:'#804627','stroke-width':.62},group);
  }
  return {place,outline,oid,source,replace,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourYuenLongTheatre;
