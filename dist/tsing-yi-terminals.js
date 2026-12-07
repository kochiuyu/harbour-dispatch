/* Public industrial landmarks on Tsing Yi. Area viewpoints use the island-wide Sentinel-2 base image. */
const HarbourTsingYiTerminals=(()=>{
  'use strict';
  const sites=[
    ['sinopec-tsing-yi-oil-terminal','Sinopec Hong Kong Oil Terminal',[-10150,11800],150,
      'Sinopec’s oil depot is on Tsing Yi’s southern waterfront, east of the ExxonMobil terminals.'],
    ['shell-tsing-yi-oil-terminal','Shell Tsing Yi Oil Terminal',[-11900,10000],248,
      'Shell’s waterfront installation is at Sai Tso Wan on the west side of Tsing Yi.'],
    ['chevron-tsing-yi-oil-terminal','Chevron Tsing Yi Oil Terminal',[-11600,10450],242,
      'The Chevron terminal lies south of Shell along the western industrial shore of Tsing Yi.'],
    ['exxonmobil-tsing-yi-west','ExxonMobil Tsing Yi West Terminal',[-11450,11950],193,
      'The western ExxonMobil terminal is on the southwest coast of Tsing Yi.'],
    ['exxonmobil-tsing-yi-east','ExxonMobil Tsing Yi East Terminal',[-10600,11750],175,
      'ExxonMobil’s eastern terminal lies on the south side of the island, west of Sinopec.']
  ].map(([id,name,point,bearing,detail])=>({
    id,name,point,bearing,detail:detail+' The satellite image was taken on 14 March 2026.',zoom:3.6,detailZoom:3.3,tilt:32
  }));
  return {sites};
})();
if(typeof module!=='undefined')module.exports=HarbourTsingYiTerminals;
