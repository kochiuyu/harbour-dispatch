'use strict';
const assert=require('node:assert/strict');
const blocks={
  "dist/recreation-sites.js": [
    "    // Ping Shan Tang Ancestral Hall only: LandsD Building 234683. Do not include the southern Yu Kiu hall.\n",
    "    // Kom Tong Hall only: LandsD Building 116363. Use its surveyed stock outline.\n    // https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_98/index.html\n    {id:'kom-tong-hall',name:'Kom Tong Hall (Dr Sun Yat-sen Museum)',point:[-5531,16966],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'Built in 1914 as a residence, Kom Tong Hall now houses the Dr Sun Yat-sen Museum. The outline at the centre is the museum building, not its grounds.'},\n    // Ping Shan Tang Ancestral Hall only: LandsD Building 234683. Do not include the southern Yu Kiu hall.\n"
  ],
  "dist/zh.js": [
    "  [\"Tang Ancestral Hall (Ping Shan)\",",
    "  [\"Kom Tong Hall (Dr Sun Yat-sen Museum)\",\"甘棠第（孫中山紀念館）\",\"甘棠第（孙中山纪念馆）\"],\n  [\"Built in 1914 as a residence, Kom Tong Hall now houses the Dr Sun Yat-sen Museum. The outline at the centre is the museum building, not its grounds.\",\"甘棠第建於1914年，原是私人住宅，現為孫中山紀念館。圖中央勾勒出館舍的輪廓，並非整幅用地。\",\"甘棠第建于1914年，原是私人住宅，现为孙中山纪念馆。图中央勾勒出馆舍的轮廓，而非整个地块。\"],\n  [\"Tang Ancestral Hall (Ping Shan)\","
  ],
  "dist/ui.css": [
    "/* Ping Shan Tang hall: keep the existing survey roof clear under the optional label. */\n",
    "/* Kom Tong Hall: keep the optional label clear of the surveyed roof. */\n[data-page=\"explorer\"] .scene[data-north-place=\"kom-tong-hall\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker i { width:4px;height:4px;left:-2px;top:-2px;border:1px solid #ffdd78;box-shadow:0 0 0 1px #533c26 }\n[data-page=\"explorer\"] .scene[data-north-place=\"kom-tong-hall\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:calc(16px + 13px / var(--outdoor-unit,1)) }\n/* Ping Shan Tang hall: keep the existing survey roof clear under the optional label. */\n"
  ],
  "dist/territory-detail.js": [
    "{\"name\":\"Aberdeen Country Park\",\"group\":\"Hong Kong Island\",\"point\":[-4577,20070],\"bearing\":345,\"tilt\":73,\"detailZoom\":4.3,\"detail\":\"Surveyed roofs stand inside Aberdeen Country Park. Mapped paths cross the same ground.\",\"hk\":\"測量所得的屋頂位於香港仔郊野公園內。地圖上的小徑穿過同一帶地面。\",\"cn\":\"测绘屋顶位于香港仔郊野公园内。地图上的小路穿过同一带地面。\",\"groundMetres\":90}",
    "{\"name\":\"Aberdeen Country Park\",\"group\":\"Hong Kong Island\",\"point\":[-4577,20070],\"bearing\":345,\"tilt\":73,\"detailZoom\":4.3,\"detail\":\"Surveyed roofs stand inside Aberdeen Country Park. Mapped paths cross the same ground.\",\"hk\":\"測量所得的屋頂位於香港仔郊野公園內。地圖上的小徑穿過同一帶地面。\",\"cn\":\"测绘屋顶位于香港仔郊野公园内。地图上的小路穿过同一带地面。\",\"groundMetres\":90,\"orbitView\":{\"point\":[-3810,19860],\"zoom\":4.3,\"bearing\":345,\"tilt\":73}}"
  ],
  "dist/play.js": [
    "      selectedPlace===places['outdoor-clear-water-bay-country-park']?'Clear Water Bay Country Park':null;",
    "      selectedPlace===places['outdoor-clear-water-bay-country-park']?'Clear Water Bay Country Park':\n      selectedPlace===places['outdoor-aberdeen-country-park']?'Aberdeen Country Park':null;"
  ]
};
exports.restore=(file,source)=>{
 let s=source.toString();
 if(file==='dist/play.js'){
  const stripped=s.replace(/\/\* peak-show-orbit \*\/[\s\S]*?\/\* \/peak-show-orbit \*\//g,'');
  assert.notEqual(stripped,s,'Peak show orbit block should be present before restore');
  // pre-blue-house strips the orbit block after pre-moonlit verifies its exact contents.
 }
 s=require('./pre-wan-chai-yuk-hui.cjs').restore(file,require('./pre-lam-tsuen-frame.cjs').restore(file,s));
 if(file==='dist/play.js')assert.ok(!s.includes('/* peak-show-orbit */'));
 const [before,after]=blocks[file];
 assert.equal(s.split(after).length,2,'Exactly one audited map change in '+file);
 return s.replace(after,before);
};
