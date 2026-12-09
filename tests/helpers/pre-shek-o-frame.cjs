'use strict';
const assert=require('node:assert/strict');
// Reconstruct prior releases for older byte-lock tests. Unscoped edits must still fail.
module.exports=source=>{
  const text=require('./pre-cwb-pingshan.cjs').restore('dist/territory-detail.js',source);
  const before="{\"name\":\"Shek O Country Park\",\"group\":\"Hong Kong Island\",\"point\":[4647,23980],\"bearing\":195,\"tilt\":73,\"detailZoom\":4.4,\"detail\":\"Mapped paths cross Shek O Country Park.\",\"hk\":\"地圖上的小徑穿過石澳郊野公園。\",\"cn\":\"地图上的小路穿过石澳郊野公园。\",\"groundMetres\":290}";
  const after="{\"name\":\"Shek O Country Park\",\"group\":\"Hong Kong Island\",\"point\":[4647,23980],\"bearing\":195,\"tilt\":73,\"detailZoom\":4.4,\"detail\":\"Mapped paths cross Shek O Country Park.\",\"hk\":\"地圖上的小徑穿過石澳郊野公園。\",\"cn\":\"地图上的小路穿过石澳郊野公园。\",\"groundMetres\":290,\"orbitView\":{\"point\":[3700,21800],\"zoom\":7,\"bearing\":70,\"tilt\":66}}";
  assert.equal(text.split(after).length,2,'Expected one exact Shek O orbit bookmark addition');
  return text.replace(after,before);
};

module.exports.runtime=source=>{
  const before="  function maOnShanParkOrbit(external){\n    if(!external||selectedPlace!==places['outdoor-ma-on-shan-country-park']\n        ||typeof HarbourTerritoryDetail==='undefined')return null;\n    const preset=HarbourTerritoryDetail.places.find(p=>p.name==='Ma On Shan Country Park')?.orbitView;\n    if(!preset)return null;\n";
  const after="  function stockParkOrbit(external){\n    if(!external||!selectedPlace||typeof HarbourTerritoryDetail==='undefined')return null;\n    const parkName=selectedPlace===places['outdoor-ma-on-shan-country-park']?'Ma On Shan Country Park':\n      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':null;\n    if(!parkName)return null;\n    const preset=HarbourTerritoryDetail.places.find(p=>p.name===parkName)?.orbitView;\n    if(!preset)return null;\n";
  const restore=(text,needle,replacement)=>{
    assert.equal(text.split(needle).length,2,'One exact scoped park runtime edit');
    return text.replace(needle,replacement);
  };
  let text=restore(require('./pre-phone-flight-card.cjs')('play.js',require('./pre-cwb-pingshan.cjs').restore('dist/play.js',source)),after,before);
  for(const name of ['previousParkFrame','nextParkFrame','parkFrame'])
    text=restore(text,'const '+name+'=stockParkOrbit(', 'const '+name+'=maOnShanParkOrbit(');
  return text;
};
