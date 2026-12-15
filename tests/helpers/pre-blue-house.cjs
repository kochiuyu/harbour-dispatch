'use strict';
const assert=require('node:assert/strict');
// Roll back the exact phone mast fix before the previously locked Blue House edits.
const edits={
  "dist/recreation-sites.js": [
    [
      "    // Wan Chai temple building only:",
      "    // Four surveyed buildings fronting Stone Nullah Lane; see docs/blue-house-chart.md.\n    {id:'blue-house-wan-chai',name:'Blue House (Wan Chai)',point:[-3125.44,17861.33],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'The four adjoining outlines mark the Blue House frontage on Stone Nullah Lane. The rest of the Blue House Cluster is not highlighted.'},\n    // Wan Chai temple building only:"
    ]
  ],
  "dist/zh.js": [
    [
      "  [\"Wan Chai Yuk Hui Temple (Pak Tai Temple)\",",
      "  [\"Blue House (Wan Chai)\",\"灣仔藍屋\",\"湾仔蓝屋\"],\n  [\"The four adjoining outlines mark the Blue House frontage on Stone Nullah Lane. The rest of the Blue House Cluster is not highlighted.\",\"圖中相連的四個輪廓是石水渠街的藍屋，並不包括藍屋建築群的其他部分。\",\"图中相连的四个轮廓是石水渠街的蓝屋，不包括蓝屋建筑群的其他部分。\"],\n  [\"Blue House building outlines: Hong Kong SAR Government, Lands Department, via the CSDI Portal. Intellectual property rights belong to the Government and the relevant rights holders.\",\"藍屋建築物輪廓資料由香港特別行政區政府地政總署經空間數據共享平台提供。知識產權屬政府及相關權利人所有。\",\"蓝屋建筑物轮廓数据由香港特别行政区政府地政总署经空间数据共享平台提供。知识产权归政府及相关权利人所有。\"],\n  [\"Building survey\",\"建築物測量資料\",\"建筑物测量数据\"],\n  [\"Wan Chai Yuk Hui Temple (Pak Tai Temple)\","
    ]
  ],
  "dist/ui.css": [
    [
      "  /* The brand yields space so Simple and Expert stay inside the bar. The language control uses leftover room and cannot paint over either word or the back control. */\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .mast { overflow: hidden }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .mast-in {\n    padding-inline: 8px; gap: 4px; min-width: 0; max-width: 100%;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .brand {\n    flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .8rem;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .language-picker {\n    flex: 1 1 5.6rem; width: auto; min-width: 5.6rem; max-width: 10.5rem; margin-left: 0; overflow: hidden;\n  }\n",
      "  /* The brand yields space and wraps when fallback fonts need more width. */\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .mast { overflow: hidden }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .mast-in {\n    padding-inline: 8px; gap: 4px; min-width: 0; max-width: 100%; height: auto;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .brand {\n    flex: 0 1 auto; min-width: 0; white-space: normal; overflow-wrap: anywhere; font-size: .8rem; line-height: 1.15;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .language-picker {\n    flex: 1 1 5.6rem; width: auto; min-width: 5.6rem; max-width: 10.5rem; margin-left: 0; overflow: hidden;\n  }\n  @media (max-width: 340px) {\n    html[data-detail=\"simple\"]:lang(en):not([data-page=\"explorer\"]):not(.lesson-map) .language-picker { min-width: 4.25rem }\n  }\n"
    ],
    [
      ".scene[data-north-place=\"wan-chai-yuk-hui-temple\"][data-orbit=\"false\"] #place-marker i",
      "/* Draw only the four Blue House survey polygons on their named 2D chart. */\n#blue-house-survey { display:none;position:absolute;pointer-events:none;overflow:visible;fill:#98bfcd;stroke:#24536a;stroke-width:.5;stroke-linejoin:round }\n.scene[data-north-place=\"blue-house-wan-chai\"][data-orbit=\"false\"] #blue-house-survey { display:inline }\n.scene[data-north-place=\"blue-house-wan-chai\"][data-orbit=\"false\"] #place-marker i { display:none }\n.scene[data-north-place=\"blue-house-wan-chai\"][data-orbit=\"false\"] #place-marker span { bottom:calc(30px + 16px / var(--outdoor-unit,1)) }\n.scene[data-north-place=\"wan-chai-yuk-hui-temple\"][data-orbit=\"false\"] #place-marker i"
    ]
  ],
  "dist/play.js": [
    [
      "  const stageOrigin=parentOrigin==='null'?'*':parentOrigin;",
      "  // A local srcdoc stage can see file:// or an opaque origin. Only the\n  // actual parent may control it, and network pages require an exact match.\n  const localStage=showStage&&(parentOrigin==='file://'||parentOrigin==='null');\n  const stageOrigin=localStage||parentOrigin==='null'?'*':parentOrigin;\n  function fromShowParent(event){\n    if(event.source!==window.parent)return false;\n    if(localStage)return event.origin==='null'||event.origin==='file://';\n    return event.origin===parentOrigin;\n  }"
    ],
    [
      "        if(event.source!==window.parent||event.origin!==parentOrigin)return;\n        const frame=event.data;\n        if(frame?.type==='harbour-show-camera'){",
      "        if(!fromShowParent(event))return;\n        const frame=event.data;\n        if(frame?.type==='harbour-show-camera'){"
    ],
    [
      "      const gl=canvas.getContext?.('webgl',{alpha:true,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:automatic});",
      "      let gl=canvas.getContext?.('webgl',{alpha:true,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:automatic});\n      if(!gl&&showStage)gl=canvas.getContext?.('webgl',{alpha:true,antialias:false});"
    ],
    [
      "    if(height<80){requestAnimationFrame(framePhoneCoast);return}",
      "    if(scene.dataset.northPlace==='blue-house-wan-chai')return;\n    if(height<80){requestAnimationFrame(framePhoneCoast);return}"
    ]
  ]
};
// Only undo the three exact school insertions when replaying older digests.
const school={
  "dist/recreation-sites.js": "    // AMO plan KM 4, plan_45.pdf. LandsD Building 261017 in the CBD chart.\n    {id:'former-kowloon-british-school',name:'Former Kowloon British School',point:[-3329,14798],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'The former school at 136 Nathan Road, Tsim Sha Tsui, was declared a monument in 1991. The pin marks the school building.'},\n",
  "dist/zh.js": "  [\"Former Kowloon British School\",\"前九龍英童學校\",\"前九龙英童学校\"],\n  [\"The former school at 136 Nathan Road, Tsim Sha Tsui, was declared a monument in 1991. The pin marks the school building.\",\"位於尖沙咀彌敦道136號的前九龍英童學校於1991年列為法定古蹟。圖釘標示校舍。\",\"位于尖沙咀弥敦道136号的前九龙英童学校于1991年列为法定古迹。图钉标示校舍。\"],\n",
  "dist/ui.css": "[data-page=\"explorer\"] .scene[data-north-place=\"former-kowloon-british-school\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"former-kowloon-british-school\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"former-kowloon-british-school\"][data-orbit=\"false\"] #place-marker i { width:5px;height:5px;left:-2.5px;top:-2.5px;border:1px solid #ffdd78;box-shadow:0 0 0 1px #533c26 }\n[data-page=\"explorer\"] .scene[data-north-place=\"former-kowloon-british-school\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(54px,8vw,100px) }\n"
};
exports.beforeSchool=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(school)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact school addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
// Only undo the three exact observatory insertions when replaying older digests.
const observatory={
  "dist/recreation-sites.js": "    // AMO plan KM 1, plan_24.pdf. LandsD Building 118248 in the CBD chart.\n    {id:'hong-kong-observatory-1883-building',name:'Hong Kong Observatory (1883 Building)',point:[-3124,14731],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'The 1883 Building at 134A Nathan Road has arched windows and long verandas. Hong Kong Observatory was declared a monument in 1984.'},\n",
  "dist/zh.js": "  [\"Hong Kong Observatory (1883 Building)\",\"香港天文台一八八三大樓\",\"香港天文台一八八三大楼\"],\n  [\"The 1883 Building at 134A Nathan Road has arched windows and long verandas. Hong Kong Observatory was declared a monument in 1984.\",\"彌敦道134A號的一八八三大樓設有拱形窗和長廊。香港天文台於1984年列為法定古蹟。\",\"弥敦道134A号的一八八三大楼设有拱形窗和长廊。香港天文台于1984年列为法定古迹。\"],\n",
  "dist/ui.css": "[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-observatory-1883-building\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-observatory-1883-building\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-observatory-1883-building\"][data-orbit=\"false\"] #place-marker i { width:5px;height:5px;left:-2.5px;top:-2.5px;border:1px solid #ffdd78;box-shadow:0 0 0 1px #533c26 }\n[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-observatory-1883-building\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(54px,8vw,100px) }\n"
};
exports.beforeObservatory=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(observatory)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact observatory addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
// Only undo the three exact church insertions when replaying older digests.
const church={
  "dist/recreation-sites.js": "    // AMO plan KM9818, plan_116.pdf. LandsD Building 223210 in the CBD chart.\n    {id:'kowloon-union-church',name:'Kowloon Union Church',point:[-3281,14356],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'This red-brick church at 4 Jordan Road opened in 1931. It was declared a monument in 2017.'},\n",
  "dist/zh.js": "  [\"Kowloon Union Church\",\"九龍佑寧堂\",\"九龙佑宁堂\"],\n  [\"This red-brick church at 4 Jordan Road opened in 1931. It was declared a monument in 2017.\",\"這座位於佐敦道4號的紅磚教堂於1931年啟用，2017年列為法定古蹟。\",\"这座位于佐敦道4号的红砖教堂于1931年启用，2017年列为法定古迹。\"],\n",
  "dist/ui.css": "[data-page=\"explorer\"] .scene[data-north-place=\"kowloon-union-church\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"kowloon-union-church\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"kowloon-union-church\"][data-orbit=\"false\"] #place-marker i { width:5px;height:5px;left:-2.5px;top:-2.5px;border:1px solid #ffdd78;box-shadow:0 0 0 1px #533c26 }\n[data-page=\"explorer\"] .scene[data-north-place=\"kowloon-union-church\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(54px,8vw,100px) }\n"
};
exports.beforeChurch=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(church)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact church addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
// Only undo the four exact Hoi Ha insertions when replaying older digests.
const hoiHa={
  "dist/urban-parks.js": "    const centre=recreation.heritageSites.find(site=>site.id==='hoi-ha-visitor-centre');\n    element('path',{d:centre.chartOutline,fill:'#c3b79f',stroke:'#685e50','stroke-width':.25,\n      'pointer-events':'none','data-building-id':'307416'},rooftops||parent);\n    // Keep the locator and the surveyed outline in the same SVG coordinate space.\n    element('circle',{cx:centre.point[0],cy:centre.point[1],r:1.15,fill:'#ffdd78',stroke:'#533c26',\n      'stroke-width':.55,'pointer-events':'none',display:'none','data-locator':centre.id},rooftops||parent);\n",
  "dist/recreation-sites.js": "    // LandsD via CSDI landsd_rcd_1637211194312_35158, layer 0, Building 5160035449T20210324.\n    // EPSG:2326 to chart metres [E-839111.8957254,832867.418826-N]. AFCD point E851596 N835445.\n    {id:'hoi-ha-visitor-centre',name:'Hoi Ha Visitor Centre',point:[12484.10427,-2577.58117],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      chartOutline:'M12487.34273,-2591.03343L12492.19652,-2588.23985L12496.99691,-2585.47701L12489.41657,-2571.58636L12479.52262,-2577.08727L12484.56274,-2586.07568Z',\n      detail:'The outline shows one surveyed building at 333 Hoi Ha Road. © Hong Kong SAR Government, Lands Department via CSDI.'},\n",
  "dist/zh.js": "  [\"Hoi Ha Visitor Centre\",\"海下遊客中心\",\"海下游客中心\"],\n  [\"The outline shows one surveyed building at 333 Hoi Ha Road. © Hong Kong SAR Government, Lands Department via CSDI.\",\"圖中標示海下路333號其中一座建築物的測繪輪廓。© 香港特別行政區政府地政總署，經 CSDI 提供。\",\"图中标示海下路333号其中一座建筑物的测绘轮廓。© 香港特别行政区政府地政总署，经 CSDI 提供。\"],\n",
  "dist/ui.css": "[data-page=\"explorer\"] .scene[data-north-place=\"hoi-ha-visitor-centre\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"hoi-ha-visitor-centre\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"hoi-ha-visitor-centre\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(54px,8vw,100px) }\n.scene[data-north-place=\"hoi-ha-visitor-centre\"][data-orbit=\"false\"] #place-marker i { display:none }\n.scene[data-north-place=\"hoi-ha-visitor-centre\"][data-orbit=\"false\"] [data-locator=\"hoi-ha-visitor-centre\"] { display:inline }\n"
};
exports.beforeHoiHa=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(hoiHa)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact hoiHa addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
// Only undo the two exact Wan Tsai insertions when replaying older digests.
const wanTsai={
  "dist/territory-detail.js": ",\"orbitView\":{\"point\":[14000,-3800],\"zoom\":2.7,\"bearing\":90,\"tilt\":41}",
  "dist/play.js": "      selectedPlace===places['outdoor-sai-kung-west-country-park-(wan-tsai-extension)']?'Sai Kung West Country Park (Wan Tsai Extension)':\n"
};
exports.beforeWanTsai=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(wanTsai)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact wanTsai addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
// Only undo the two exact Tai Mo Shan lower park insertions when replaying older digests.
const lowerPark={
  "dist/territory-detail.js": ",\"orbitView\":{\"point\":[-10080,3450],\"zoom\":8,\"bearing\":0,\"tilt\":56}",
  "dist/play.js": "      selectedPlace===places['outdoor-tai-mo-shan-country-park']?'Tai Mo Shan Country Park':\n"
};
exports.beforeLowerPark=(file,input)=>{
 let s=input.toString();
 for(const [path,addition] of Object.entries(lowerPark)){
   if(file!==path&&file!=='dist/Harbour-Dispatch-Split-Shift.html')continue;
   assert.equal(s.split(addition).length,2,'One exact lowerPark addition in '+path);
   s=s.replace(addition,'');
 }
 return s;
};
exports.restore=(f,input)=>{
 if(f==="dist/play.js")input=require("./pre-tram-street.cjs").restore(f,input);
 input=require('./pre-rescue.cjs').restore(f,input);
 let s=exports.beforeSchool(f,exports.beforeObservatory(f,exports.beforeChurch(f,exports.beforeHoiHa(f,exports.beforeWanTsai(f,exports.beforeLowerPark(f,input))))));
 // The Peak preview is wrapped so the earlier map snapshots stay exact.
 if(f==='dist/play.js')s=s.replace(/\/\* peak-show-orbit \*\/[\s\S]*?\/\* \/peak-show-orbit \*\//g,'');
 for(const [old,added] of edits[f]||[]){assert.equal(s.split(added).length,2,'Only remove one exact reviewed change from '+f);s=s.replace(added,old)}
 return s;
};
