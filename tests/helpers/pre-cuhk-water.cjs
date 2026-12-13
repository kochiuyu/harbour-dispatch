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
module.exports=function beforeCUHK(file,content){
  let s=content.toString();
  const undo=file==='host'?tags:
    file==='standalone'?Object.values(additions).map(x=>[x,'']):
    additions[file]?[[additions[file],'']]:[];
  for(const [added,old] of undo){
    assert.equal(s.split(added).length,2,'One exact CUHK update in '+file);
    s=s.replace(added,old);
  }
  return s;
};
