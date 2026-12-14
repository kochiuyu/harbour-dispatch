'use strict';
// Historical release tests only. Validate each CUHK insertion before reconstructing its predecessor.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const changes={
  "host":[
    ["ui.css?v=caf18dad7ff1", "ui.css?v=7b209483c261"],
    ["zh.js?v=9226de9c02ff", "zh.js?v=c8896418a3ea"],
    ["campuses.js?v=9bc4ecfdc608", "campuses.js?v=98ff933c0f23"],
    ["<script src=\"cuhk-lakeside.js?v=ff08003ed86b\"></script>", ""],
    ["recreation-sites.js?v=a57eea6ecca7", "recreation-sites.js?v=b2372af39eb0"],
    ["outdoors.js?v=8b815c89ffa1", "outdoors.js?v=0ddf2a805db2"],
    ["harbour-orbit.js?v=5dca667118e7", "harbour-orbit.js?v=cc23f9b4770e"],
    ["play.js?v=c2a6e9b616f9", "play.js?v=ab75766fff35"],
  ],
  "dist/campuses.js":[
    ["    cuhk:{name:'The Chinese University of Hong K", "    cuhk:{name:'The Chinese University of Hong Kong',short:'CUHK',local:'香港中文大學',detail:'University Mall runs east from the University Library on the hillside above University station.'},\n", 222, "979f5f36275f9c537b3ee7b5535a829d820ea1714ec9d341b1e2926dd39297e2"],
    ["  function footprint(x,z){\n    const east=CUHKEa", "  return {places,buildingCampus};\n", 286, "9b0bd3e9b11ea8f6637bbfce9459b090fc03a1819f37a398446aecf2165cf28c"],
    ["// Tower shafts use the two existing survey foot", "function createCampusGuide(scene){\n", 39587, "e4ed04f4cc3d9903edd409e8dd41bea7aa423a956ec608b14a31ca7a230b2e6c"],
    ["  const tour=CUHKGuide.mount(scene,focus);\n  CUH", "", 281, "172d3a4e2555cec94d4e8983d7d9bd08b80b9c4db448b000627ae60c2e4d9e92"],
    ["    const id=el('place-select').value;\n    tour(", "    panel.hidden=!key;overlay.hidden=!!place&&!key;chart.hidden=!!place&&!key;\n    scene.dataset.campusLabels=String(!overlay.hidden);\n", 552, "4f41db63594bb9d27358b69d2e00ce8a7b5bb3943515d1d0c53c0d8c6d8dfdfa"],
  ],
  "dist/play.js":[
    ["  const campuses=createCampusGuide(scene,focusPlace);\n", "  const campuses=createCampusGuide(scene);\n"],
    ["    ...CUHKGuide.places,\n", ""],
  ],
  "dist/harbour-orbit.js":[
    ["      if(east>600&&east<780&&south>2340&&south<2695&&CUHKEast.replaces(base,height/.022)){\n        pos+=indexCount*2;continue;\n      }\n", ""],
    ["      // Keep the original roof triangulation. R", "      const wall=varied[style]?varied[style][0]:campus==='cuhk'?'#bba9a8':campus==='science'?'#aac5bc':campus==='cityu'?'#c2a79c':campus==='hkbu'?'#6f8caf':campus==='polyu'?'#b85c68':campus==='lingnan'?'#5f8f62':campus==='eduhk'?'#c19645':walls[style];\n", 1194, "869d799c9af994ce75f1215d63e82ae60adb1cff7d5ca17744e6c5d90d63b069"],
    ["      const roof=shawScience?'#b5b8b4':libraryWi", "      const roof=varied[style]?varied[style][1]:campus==='cuhk'?'#cdc0d0':campus==='science'?'#b0cfc9':campus==='cityu'?'#d8c4b8':campus==='hkbu'?'#c5d3e4':campus==='polyu'?'#e7b7be':campus==='lingnan'?'#c3dcb4':campus==='eduhk'?'#f0d7a2':roofs[style];\n", 297, "bcebe93f3e56c45208521b441e686cb397bcfb69d4a735f60330e138c5abbade"],
    ["          if(shawScience){\n            if(j>=15&", "", 238, "11f7b1bdcc503a1d41f397757b88de3d7cbbbb6a27556a9a64db0392003f0e8c"],
    ["      }\n      // The eastern wing is one specifi", "", 526, "47dc3a0fa5eab5c2e4d847d9974b9e154d8e5bd6ca3e34f35631763eb35935d4"],
    ["  for(const {id,anchor:[x,z]} of CUHKEast.sites)", "", 797, "0e394dfe217e09dbdce64f98e69b563c8ee21a65bca4753b88ad9244d1ba0f37"],
  ],
  "dist/recreation-sites.js":[
    ["  const lakeside=typeof module==='undefined'?HarbourCuhkLakeside:require('./cuhk-lakeside.js');\n", ""],
    ["  const data={...lakeside.data,...tungEast.data,", "  const data={...tungEast.data,...filmArchive.data,...riviera.data,...luiSengChun.data,...greenHub.data,...taiFuTai.data,...laiChiWo.data,...grounds,...venues,...kowloon.data,...lantau.data,...airportPlaces.data,...southern.data,\n", 247, "d0e1ea7dd601f98bf348a4d5cdb296bb6f87ac5e07a948a4d30e38f412250a54"],
    ["    ...lakeside.sites,\n", ""],
    ["    if(Object.hasOwn(lakeside.data,key))return true; // Drawn over the Tolo shore paths.\n", ""],
    ["    if(Object.hasOwn(lakeside.data,key))return lakeside.fixtures(key,put);\n", ""],
  ],
  "dist/outdoors.js":[
    ["      if(typeof HarbourCuhkLakeside!=='undefined')HarbourCuhkLakeside.chart(element,shoreLayer);\n", ""],
    ["    if(HarbourOutdoorData.shores){\n      const shores=HarbourOutdoor", "    if(HarbourOutdoorData.shores)buildPublicSpaces(vertices,data,height,HarbourOutdoorData.shores);\n", 310, "91626d95f8f06d9f0ac6e36bd0775499841c3d07c98a516052f3809fcf4d1aa7"],
  ],
  "dist/ui.css":[
    ["/* The campus controls travel with the map in ex", "", 1872, "14fa30bcb552b5a375f2701fdbbf17f2c1aae35eaa6d52d69ec15d5834ddf9c5"],
  ],
  "dist/zh.js":[
    ["  [\"Arched Bridge\",\"拱橋\",\"拱桥\"],\n  [\"Crooked Bridg", "", 660, "c634d11032f6350becd438b1fd8b16553f80f296bdc1821d3e1d163f73efa83c"],
    ["  [\"New Asia College Water Tower\",\"新亞書院水塔\",\"新亚书院", "", 3989, "c84df0dcaf2d707fb45a63844756dba50cefdfa71451b17aae304b5a255175c8"],
  ],
  "standalone":[
    ["<script>\n/* CUHK lakeside in east/south metres. Source ", "", 6078, "3adc12d6bc8d155b01d8c5e9354ccf4c6c9793a82c137cd188eff3b892ba4609"],
  ],
};
module.exports=(file,content)=>{
  let src=content.toString();
  const edits=file==='standalone'?Object.entries(changes).filter(([key])=>key!=='host').flatMap(([,rows])=>rows):changes[file]||[];
  for(const [marker,previous,size,digest] of edits){
    const i=src.indexOf(marker);
    assert.ok(i>=0&&src.indexOf(marker,i+1)<0,'Expected one campus edit in '+file+' near '+marker.slice(0,55));
    const end=i+(size||marker.length);
    if(digest)assert.equal(createHash('sha256').update(src.slice(i,end)).digest('hex'),digest,file);
    src=src.slice(0,i)+previous+src.slice(end);
  }
  return src;
};
