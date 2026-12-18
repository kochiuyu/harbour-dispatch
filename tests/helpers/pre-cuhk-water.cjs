'use strict';
// Restore only the CUHK insertions for historical byte comparisons.
const assert=require('node:assert/strict');
const additions={
  "dist/outdoor-data.js": ",[\"water\",[[[463,2120],[460,2128],[459,2130],[449,2123],[454,2118],[458,2114],[463,2109],[466,2104],[470,2100],[475,2097],[481,2095],[486,2094],[492,2094],[536,2095],[542,2096],[551,2098],[562,2103],[575,2112],[586,2120],[594,2127],[595,2139],[590,2150],[581,2165],[579,2174],[583,2184],[581,2194],[577,2201],[575,2207],[576,2217],[578,2226],[580,2241],[580,2257],[566,2256],[565,2242],[565,2221],[563,2191],[561,2179],[553,2168],[540,2158],[525,2150],[506,2146],[487,2147],[454,2154],[446,2152],[438,2146],[436,2138],[441,2130],[449,2128],[457,2132],[461,2135],[493,2133],[499,2134],[504,2133],[507,2128],[509,2124],[510,2116],[509,2112],[508,2111],[505,2108],[499,2107],[495,2106],[489,2106],[484,2106],[478,2107],[473,2109],[469,2112],[465,2116],[463,2120]]]]",
  "dist/outdoors.js": "    {name:'Lake Ad Excellentiam',point:[545,2123],zoom:21,detailZoom:16,bearing:0,tilt:38,recreationSite:true,\n      detail:'The Crooked Bridge crosses the east side of Chung Chi College’s lake. The Arched Bridge crosses its western arm.'},\n    {name:'Pond of Virtue',point:[448,2141],zoom:35,detailZoom:24,bearing:0,tilt:38,recreationSite:true,\n      detail:'The Pond of Virtue is the duck pond in the western corner of Lake Ad Excellentiam, beside the Lions Pavilion.'},\n",
  "dist/zh.js": "  [\"Lake Ad Excellentiam\",\"未圓湖\",\"未圆湖\"],\n  [\"Pond of Virtue\",\"養德池\",\"养德池\"],\n  [\"The Crooked Bridge crosses the east side of Chung Chi College’s lake. The Arched Bridge crosses its western arm.\",\"曲橋橫跨崇基學院校湖東面，拱橋則跨過西面水道。\",\"曲桥横跨崇基学院校湖东面，拱桥则跨过西面水道。\"],\n  [\"The Pond of Virtue is the duck pond in the western corner of Lake Ad Excellentiam, beside the Lions Pavilion.\",\"養德池位於未圓湖西角，在獅子亭旁，是昔日養鴨的池塘。\",\"养德池位于未圆湖西角，在狮子亭旁，是昔日养鸭的池塘。\"],\n"
};
const tags=[
  [
    "outdoor-data.js?v=1404284007c8",
    "outdoor-data.js?v=87d6c3822bef"
  ],
  [
    "outdoors.js?v=09f70b47e811",
    "outdoors.js?v=541c976a8636"
  ],
  [
    "zh.js?v=3dcc83f13191",
    "zh.js?v=97c70ee7e3aa"
  ]
];
// Undo the exact new chart-only bookmark before replaying older releases.
const memorialInsertions={
  "dist/ui.css": "/* The small memorial point stays visible on the chart independently of optional names. */\n[data-page=\"explorer\"] .scene[data-north-place=\"tai-tam-tuk-memorial-stone\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"tai-tam-tuk-memorial-stone\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"tai-tam-tuk-memorial-stone\"][data-orbit=\"false\"] #place-marker i { width:9px;height:9px;left:-4.5px;top:-4.5px; }\n/* The ring points to the stone beside the road; it does not delineate the dam or the stone's boundary. */\n",
  "dist/recreation-sites.js": "    // AMO declared-monument polygon 23 (AM94-0563(02)); a point, not a footprint.\n    // Interior point EPSG:2326 E840924.4777254467 N811587.4748125352. See docs/recreation-sites.md.\n    {id:'tai-tam-tuk-memorial-stone',name:'Tai Tam Tuk Reservoir Memorial Stone',point:[1812.58,21279.94],\n      zoom:24,detailZoom:24,chartOnly:true,\n      detail:'The stone commemorates the completion of the Tai Tam Reservoir Scheme in 1918. The marker locates the stone, not the nearby valve house. Source: Antiquities and Monuments Office via CSDI.'},\n",
  "dist/zh.js": "  [\"Tai Tam Tuk Reservoir Memorial Stone\",\"大潭篤水塘紀念碑\",\"大潭笃水塘纪念碑\"],\n  [\"The stone commemorates the completion of the Tai Tam Reservoir Scheme in 1918. The marker locates the stone, not the nearby valve house. Source: Antiquities and Monuments Office via CSDI.\",\"這座紀念碑是為紀念大潭水塘計劃於1918年落成而豎立。圖上的標記指向紀念碑，並非附近的水掣房。資料來源：古物古蹟辦事處（空間數據共享平台）。\",\"这座纪念碑是为纪念大潭水塘计划于1918年竣工而设立的。图上的标记指向纪念碑，并非附近的阀门房。资料来源：古物古迹办事处（空间数据共享平台）。\"],\n"
};
const memorialTags=[
  [
    "ui.css?v=15213f38117b",
    "ui.css?v=550a11350be8"
  ],
  [
    "recreation-sites.js?v=b2372af39eb0",
    "recreation-sites.js?v=877077668834"
  ],
  [
    "zh.js?v=35660d6d94f7",
    "zh.js?v=3dcc83f13191"
  ]
];
function beforeMemorial(file,input){
  let s=input.toString();
  const edits=file==='host'?memorialTags:file==='standalone'?Object.values(memorialInsertions).map(x=>[x,'']):
    memorialInsertions[file]?[[memorialInsertions[file],'']]:[];
  for(const [added,previous] of edits){
    assert.equal(s.split(added).length,2,'One exact Tai Tam memorial addition in '+file);
    s=s.replace(added,previous);
  }
  return s;
}
function beforeCUHKOnly(file,content){
  let s=content.toString();
  const undo=file==='host'?tags:
    file==='standalone'?Object.values(additions).map(x=>[x,'']):
    additions[file]?[[additions[file],'']]:[];
  for(const [added,old] of undo){
    assert.equal(s.split(added).length,2,'One exact CUHK update in '+file);
    s=s.replace(added,old);
  }
  return s;
}
// Restore the exact Bride’s Pool chart point before replaying older releases.
const bridesPoolInsertions={
  "dist/outdoors.js": "      // AFCD CSDI nature trail 84 (nat_5), common start/finish; see docs/recreation-sites.md.\n      regional.push({id:'brides-pool-nature-trail',name:\"Bride's Pool Nature Trail (Start and Finish)\",point:[3294.17,-7532.97],\n        zoom:24,detailZoom:24,chartOnly:true,\n        detail:\"The Agriculture, Fisheries and Conservation Department identifies this as both the start and finish of the trail. The marker does not show the waterfall.\"});\n",
  "dist/zh.js": "  [\"Bride's Pool Nature Trail (Start and Finish)\",\"新娘潭自然教育徑（起點及終點）\",\"新娘潭自然教育径（起点及终点）\"],\n  [\"The Agriculture, Fisheries and Conservation Department identifies this as both the start and finish of the trail. The marker does not show the waterfall.\",\"漁農自然護理署把這裡標示為自然教育徑的起點和終點。圖上的標記並非瀑布的位置。\",\"渔农自然护理署将这里标为自然教育径的起点和终点。图中的标记并不是瀑布的位置。\"],\n",
  "dist/ui.css": "/* This chart-only ring identifies the shared trail endpoint, not the waterfall. */\n[data-page=\"explorer\"] .scene[data-north-place=\"brides-pool-nature-trail\"][data-orbit=\"false\"] #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene[data-north-place=\"brides-pool-nature-trail\"][data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"brides-pool-nature-trail\"][data-orbit=\"false\"] #place-marker i { width:9px;height:9px;left:-4.5px;top:-4.5px; }\n[data-page=\"explorer\"] .scene[data-north-place=\"brides-pool-nature-trail\"][data-orbit=\"false\"] #place-marker span { width:max-content;max-width:min(230px,65vw);white-space:normal;text-align:center }\n"
};
const bridesPoolTags=[
  [
    "outdoors.js?v=0ddf2a805db2",
    "outdoors.js?v=09f70b47e811"
  ],
  [
    "zh.js?v=c8896418a3ea",
    "zh.js?v=35660d6d94f7"
  ],
  [
    "ui.css?v=7b209483c261",
    "ui.css?v=d7d3d46196c9"
  ]
];
function beforeBridesPool(file,input){
  let s=require('./pre-lantau-hills.cjs').strip(file,input).toString();
  const edits=file==='host'?bridesPoolTags:file==='standalone'?Object.values(bridesPoolInsertions).map(x=>[x,'']):
    bridesPoolInsertions[file]?[[bridesPoolInsertions[file],'']]:[];
  for(const [added,previous] of edits){
    assert.equal(s.split(added).length,2,'One exact Bride’s Pool addition in '+file);
    s=s.replace(added,previous);
  }
  return s;
}
module.exports=(file,content)=>beforeCUHKOnly(file,beforeMemorial(file,beforeFinder(file,beforeBridesPool(file,require('./pre-cuhk-guide.cjs')(file,content)))));
module.exports.beforeBridesPool=beforeBridesPool;
module.exports.beforeMemorial=beforeMemorial;
module.exports.beforeCUHKOnly=beforeCUHKOnly;

// Undo only the Finder display. Each insertion must be unique before historical checks.
const finderCSS=["\n#finder-name{display:none}\n@media(max-width:520px){\n  .place-finder:has(#finder-name) label{grid-area:1/1}\n  .place-finder:has(#finder-name) #place-select,#finder-name{\n    grid-area:1/1/2/-1;align-self:stretch;justify-self:end;\n    width:calc(100% - 7em);margin:0;font-size:.88rem;box-sizing:border-box;\n  }\n  #finder-name:not(:empty){\n    display:flex;align-items:center;position:relative;pointer-events:none;\n    background:#f1f1de;color:#173d35;border:1px solid #95ad92;border-radius:4px;\n    padding:7px 24px 7px 9px;line-height:1.35;overflow-wrap:anywhere;\n  }\n  #finder-name::after{\n    content:\"\";position:absolute;right:9px;width:6px;height:6px;\n    border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-2px);\n  }\n  #place-select:focus-visible + #finder-name{outline:2px solid #f1c86a;outline-offset:2px}\n}\n",''];
const finderJS=[
  [
    "  function syncFinderName(){\n    const name=$('finder-name');\n    if(name)name.textContent=$('place-select').selectedOptions[0]?.label||'';\n  }\n  function describeMap(){",
    "  function describeMap(){"
  ],
  [
    "      syncFinderName();\n      const view=map.onboard?",
    "      const view=map.onboard?"
  ],
  [
    "    HarbourLanguage.init();\n    if(explorer){\n      // Keep the native picker and accessible value. Mirror its localized text only for wrapping.\n      const select=$('place-select'),name=document.createElement('span');\n      name.id='finder-name';name.setAttribute('aria-hidden','true');name.translate=false;\n      select.after(name);\n      select.addEventListener('input',syncFinderName);\n      $('language').addEventListener('change',syncFinderName);\n      syncFinderName();\n    }",
    "    HarbourLanguage.init();"
  ]
];
function beforeFinder(file,input){
  let s=input.toString();
  const edits=file==='host'?[['ui.css?v=d7d3d46196c9','ui.css?v=15213f38117b']]:
    (file==='standalone'?[finderCSS,...finderJS]:file==='dist/ui.css'?[finderCSS]:file==='dist/play.js'?finderJS:[]);
  for(const [added,old] of edits){
    assert.equal(s.split(added).length,2,'One exact narrow Finder insertion in '+file);
    s=s.replace(added,old);
  }
  return s;
}
module.exports.beforeFinder=beforeFinder;
