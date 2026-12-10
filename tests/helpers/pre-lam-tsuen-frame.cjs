'use strict';
const assert=require('node:assert/strict');
const scopes={
  "dist/territory-detail.js": [
    "過林村郊野公園。\",\"cn\":\"地图上的小路穿过林村郊野公园。\",\"groundMetres\":430},{\"name\":\"Sai Kung West Country Park (Wan Tsai Extension)\",\"group\":\"New Territories\",\"point\":[",
    "過林村郊野公園。\",\"cn\":\"地图上的小路穿过林村郊野公园。\",\"groundMetres\":430,\"orbitView\":{\"point\":[-8370,-2610],\"zoom\":2.8,\"bearing\":300,\"tilt\":55}},{\"name\":\"Sai Kung West Country Park (Wan Tsai Extension)\",\"group\":\"New Territories\",\"point\":["
  ],
  "dist/play.js": [
    "oor-ma-on-shan-country-park']?'Ma On Shan Country Park':\n      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':\n      selectedPlace===places['outdoor-clear-water-",
    "oor-ma-on-shan-country-park']?'Ma On Shan Country Park':\n      selectedPlace===places['outdoor-lam-tsuen-country-park']?'Lam Tsuen Country Park':\n      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':\n      selectedPlace===places['outdoor-clear-water-"
  ]
};
exports.restore=(file,source)=>{
 const s=require('./pre-blue-house.cjs').restore(file,source);
 if(!Object.hasOwn(scopes,file))return s;
 const [old,after]=scopes[file];
 assert.equal(s.split(after).length,2,'Exactly one Lam Tsuen change in '+file);
 return s.replace(after,old);
};
