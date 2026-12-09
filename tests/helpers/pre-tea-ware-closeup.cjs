'use strict';
const assert=require('node:assert/strict');
// Remove only the audited insertion when reconstructing an older release for hash checks.
const entries={
  "dist/recreation-sites.js": [
    "    // Main block only: LandsD Building 181560, original CBD survey. No new map geometry.\n",
    "    // Flagstaff House main block only: LandsD Building 178624. No new map geometry.\n    // https://hk.art.museum/en/web/ma/tea-ware.html\n    {id:'flagstaff-house-museum-of-tea-ware',name:'Flagstaff House Museum of Tea Ware',point:[-4327,17353],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'This 2D close-up centres on Flagstaff House, the main building of the Museum of Tea Ware, rather than the separate K.S. Lo Gallery.'},\n"
  ],
  "dist/ui.css": [
    "/* Medical museum: keep the surveyed roof clear when the optional name is shown. */\n",
    "/* Flagstaff House: put the optional label above the surveyed roof. */\n[data-page=\"explorer\"] .scene[data-north-place=\"flagstaff-house-museum-of-tea-ware\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker i { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"flagstaff-house-museum-of-tea-ware\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(60px,8vw,105px) }\n"
  ],
  "dist/zh.js": [
    "  [\"Hong Kong Museum of Medical Sciences\",",
    "  [\"Flagstaff House Museum of Tea Ware\",\"茶具文物館\",\"茶具文物馆\"],\n  [\"This 2D close-up centres on Flagstaff House, the main building of the Museum of Tea Ware, rather than the separate K.S. Lo Gallery.\",\"這個 2D 近景以茶具文物館的主館旗杆屋為中心，鄰近的羅桂祥茶藝館是另一座建築。\",\"这个 2D 近景以茶具文物馆的主馆旗杆屋为中心，附近的罗桂祥茶艺馆是另一座建筑。\"],\n"
  ]
};
function restore(file,source){
  const [anchor,insertion]=entries[file], text=(()=>{const raw=require('./pre-cwb-pingshan.cjs').restore(file,source);return file==='dist/ui.css'?require('./pre-phone-flight-card.cjs')('ui.css',raw):raw;})();
  assert.equal(text.split(insertion+anchor).length,2,'Exact insertion before its stable anchor: '+file);
  return text.replace(insertion+anchor,anchor);
}
module.exports={restore};
