'use strict';
const assert=require('node:assert/strict');
const scopes={
  "dist/recreation-sites.js": [
    "    // Flagstaff House main block only: LandsD Building 178624. No new map geometry.\n",
    "    // Ping Shan Tang Ancestral Hall only: LandsD Building 234683. Do not include the southern Yu Kiu hall.\n    // https://www.amo.gov.hk/en/heritage-trails/ping-shan-heritage-trail/tang-ancestral-hall/index.html\n    {id:'ping-shan-tang-ancestral-hall',name:'Tang Ancestral Hall (Ping Shan)',point:[-20195,-1096],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'This 2D close-up centres on Ping Shan Tang Ancestral Hall, not the separate Yu Kiu Ancestral Hall to the south.'},\n    // Flagstaff House main block only: LandsD Building 178624. No new map geometry.\n"
  ],
  "dist/zh.js": [
    "  [\"Flagstaff House Museum of Tea Ware\",",
    "  [\"Tang Ancestral Hall (Ping Shan)\",\"屏山鄧氏宗祠\",\"屏山邓氏宗祠\"],\n  [\"This 2D close-up centres on Ping Shan Tang Ancestral Hall, not the separate Yu Kiu Ancestral Hall to the south.\",\"這個 2D 近景以屏山鄧氏宗祠為中心，不包括南面的愈喬二公祠。\",\"这个 2D 近景以屏山邓氏宗祠为中心，不包括南面的愈乔二公祠。\"],\n  [\"Flagstaff House Museum of Tea Ware\","
  ],
  "dist/ui.css": [
    "/* Flagstaff House: put the optional label above the surveyed roof. */\n",
    "/* Ping Shan Tang hall: keep the existing survey roof clear under the optional label. */\n[data-page=\"explorer\"] .scene[data-north-place=\"ping-shan-tang-ancestral-hall\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker i { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"ping-shan-tang-ancestral-hall\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(36px,6vw,76px) }\n/* Flagstaff House: put the optional label above the surveyed roof. */\n"
  ],
  "dist/play.js": [
    "      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':null;",
    "      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':\n      selectedPlace===places['outdoor-clear-water-bay-country-park']?'Clear Water Bay Country Park':null;"
  ],
  "dist/territory-detail.js": [
    "{\"name\":\"Clear Water Bay Country Park\",\"group\":\"New Territories\",\"point\":[9944,15992],\"bearing\":15,\"tilt\":73,\"detailZoom\":4.4,\"detail\":\"Surveyed roofs stand inside Clear Water Bay Country Park. Mapped paths cross the same ground.\",\"hk\":\"測量所得的屋頂位於清水灣郊野公園內。地圖上的小徑穿過同一帶地面。\",\"cn\":\"测绘屋顶位于清水湾郊野公园内。地图上的小路穿过同一带地面。\",\"groundMetres\":90}",
    "{\"name\":\"Clear Water Bay Country Park\",\"group\":\"New Territories\",\"point\":[9944,15992],\"bearing\":15,\"tilt\":73,\"detailZoom\":4.4,\"detail\":\"Surveyed roofs stand inside Clear Water Bay Country Park. Mapped paths cross the same ground.\",\"hk\":\"測量所得的屋頂位於清水灣郊野公園內。地圖上的小徑穿過同一帶地面。\",\"cn\":\"测绘屋顶位于清水湾郊野公园内。地图上的小路穿过同一带地面。\",\"groundMetres\":90,\"orbitView\":{\"point\":[9200,15750],\"zoom\":3.3,\"bearing\":15,\"tilt\":73}}"
  ]
};
exports.restore=(name,source)=>{
  const text=require('./pre-aberdeen-kom-tong.cjs').restore(name,source), [prior,added]=scopes[name];
  assert.equal(text.split(added).length,2,'Only remove the one exact map insertion: '+name);
  return text.replace(added,prior);
};
