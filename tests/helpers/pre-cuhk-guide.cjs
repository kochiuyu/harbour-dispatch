'use strict';
// Historical release tests only. Validate each CUHK insertion before reconstructing its predecessor.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const changes={
  "host":[
    ["ui.css?v=caf18dad7ff1", "ui.css?v=7b209483c261"],
    ["zh.js?v=73175c4ae4f6", "zh.js?v=c8896418a3ea"],
    ["campuses.js?v=846e038d8a04", "campuses.js?v=98ff933c0f23"],
    ["<script src=\"cuhk-lakeside.js?v=ff08003ed86b\"></script>", ""],
    ["recreation-sites.js?v=a57eea6ecca7", "recreation-sites.js?v=b2372af39eb0"],
    ["outdoors.js?v=8b815c89ffa1", "outdoors.js?v=0ddf2a805db2"],
    ["harbour-orbit.js?v=176b3ff2a21f", "harbour-orbit.js?v=cc23f9b4770e"],
    ["play.js?v=c2a6e9b616f9", "play.js?v=ab75766fff35"],
  ],
  "dist/campuses.js":[
    ["    cuhk:{name:'The Chinese University of Hong K", "    cuhk:{name:'The Chinese University of Hong Kong',short:'CUHK',local:'香港中文大學',detail:'University Mall runs east from the University Library on the hillside above University station.'},\n", 222, "979f5f36275f9c537b3ee7b5535a829d820ea1714ec9d341b1e2926dd39297e2"],
    ["  function footprint(x,z){\n    const detail=CUHK", "  return {places,buildingCampus};\n", 483, "9c31eebb8d8db234472bf3f3c7b64befbef025b142b81a378d298aee85697bff"],
    ["// Tower shafts use the two existing survey foot", "function createCampusGuide(scene){\n", 73502, "e2b7c55b9728333be620db2fc5ffc97aad364c4435d3a4975d2cd8c9cf90b8fc"],
    ["  const tour=CUHKGuide.mount(scene,focus);\n  CUH", "", 281, "172d3a4e2555cec94d4e8983d7d9bd08b80b9c4db448b000627ae60c2e4d9e92"],
    ["    const id=el('place-select').value;\n    tour(", "    panel.hidden=!key;overlay.hidden=!!place&&!key;chart.hidden=!!place&&!key;\n    scene.dataset.campusLabels=String(!overlay.hidden);\n", 585, "d36140685eed92881bdb4b4813d7a03658d202adc3f654f57d238e7dedafcafe"],
  ],
  "dist/play.js":[
    ["  const campuses=createCampusGuide(scene,focusPlace);\n", "  const campuses=createCampusGuide(scene);\n"],
    ["    ...CUHKGuide.places,\n", ""],
  ],
  "dist/harbour-orbit.js":[
    ["      if(east>-250&&east<790&&south>1300&&south<", "", 279, "9a9092f50c1974890a728b1d79eb3c89467223c63f0aa95775c92eb9279847ff"],
    ["      // Keep the original roof triangulation. R", "      const wall=varied[style]?varied[style][0]:campus==='cuhk'?'#bba9a8':campus==='science'?'#aac5bc':campus==='cityu'?'#c2a79c':campus==='hkbu'?'#6f8caf':campus==='polyu'?'#b85c68':campus==='lingnan'?'#5f8f62':campus==='eduhk'?'#c19645':walls[style];\n", 1194, "869d799c9af994ce75f1215d63e82ae60adb1cff7d5ca17744e6c5d90d63b069"],
    ["      const roof=shawScience?'#b5b8b4':libraryWi", "      const roof=varied[style]?varied[style][1]:campus==='cuhk'?'#cdc0d0':campus==='science'?'#b0cfc9':campus==='cityu'?'#d8c4b8':campus==='hkbu'?'#c5d3e4':campus==='polyu'?'#e7b7be':campus==='lingnan'?'#c3dcb4':campus==='eduhk'?'#f0d7a2':roofs[style];\n", 297, "bcebe93f3e56c45208521b441e686cb397bcfb69d4a735f60330e138c5abbade"],
    ["          if(shawScience){\n            if(j>=15&", "", 238, "11f7b1bdcc503a1d41f397757b88de3d7cbbbb6a27556a9a64db0392003f0e8c"],
    ["      }\n      // The eastern wing is one specifi", "", 526, "47dc3a0fa5eab5c2e4d847d9974b9e154d8e5bd6ca3e34f35631763eb35935d4"],
    ["  CUHKArchitecture.hall((points,ink)=>face(point", "", 1161, "3cc5e54258e48d1d5c9b8a233523e21830acb47460d69f128f46a6efd42543b8"],
    ["      // The campus clock and bamboo canopy are ", "      const near=map.onboard||view.spectator||HarbourStudies.performanceFrame ? .025 : Math.max(.8,view.distance*.001);\n", 328, "8b9d8c1712835bf17e75e41f63a4652ce5c38aaa2038b4fca320ce76ef3738dc"],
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
    ["  [\"Chung Chi Tang Student Centre\",\"眾志堂\",\"众志堂\"],", "", 4046, "a7d08e42a091d403a814b84875878dc9918b776fe9267af31eafd847d7dc7c5a"],
    ["  [\"New Asia College Water Tower\",\"新亞書院水塔\",\"新亚书院", "", 3540, "7e447ccf291aabe3945e25c49cf5369fd524128d087b1d971f3a4823da61f04f"],
  ],
  "standalone":[
    ["<script>\n/* CUHK lakeside in east/south metres. Source ", "", 6078, "3adc12d6bc8d155b01d8c5e9354ccf4c6c9793a82c137cd188eff3b892ba4609"],
  ],
};

const labels={
  "host": [
    [
      "campuses.js?v=846e038d8a04",
      "campuses.js?v=3dfeed4bff57"
    ],
    [
      "ui.css?v=caf18dad7ff1",
      "ui.css?v=68087abf1ac6"
    ]
  ],
  "dist/campuses.js": [
    [
      "    nav.append(picker,count);",
      "    const selected=document.createElement('span');\n    selected.id='cuhk-selected-name';selected.setAttribute('aria-hidden','true');selected.translate=false;\n    nav.append(picker,selected,count);\n    function syncName(){\n      const label=picker.selectedOptions[0]?.label||'';\n      if(selected.textContent!==label)selected.textContent=label;\n    }\n    // Translations may update option text after the first selection.\n    new MutationObserver(syncName).observe(picker,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['label']});"
    ],
    [
      "      picker.value=key;",
      "      picker.value=key;\n      syncName();"
    ]
  ],
  "dist/ui.css": [
    [
      "#place-select:focus-visible + #finder-name{outline:2px solid #f1c86a;outline-offset:2px}\n}\n",
      "#place-select:focus-visible + #finder-name{outline:2px solid #f1c86a;outline-offset:2px}\n}\n\n#cuhk-selected-name{display:none}\n@container (max-width:495px){\n  #cuhk-stop:has(+ #cuhk-selected-name:not(:empty)){height:auto;min-height:40px;align-self:stretch}\n  #cuhk-selected-name:not(:empty){grid-area:1/1/2/-1;align-self:stretch;display:flex;position:relative;align-items:center;pointer-events:none;min-width:0;overflow-wrap:anywhere;background:#fffef8;color:#213d36;border:1px solid #b5bfad;border-radius:5px;font:650 1rem/1.3 system-ui;padding:7px 28px 7px 9px}\n  #cuhk-selected-name::after{content:\"\";position:absolute;right:10px;width:6px;height:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-2px)}\n  #cuhk-stop:focus-visible + #cuhk-selected-name{outline:3px solid #bd7928;outline-offset:1px}\n}\n"
    ]
  ]
};
function beforeLabels(file,content){
  let src=content.toString();
  if(!(file==='host'?src.includes(labels.host[0][1]):src.includes('cuhk-selected-name')))return src;
  const entries=file==='standalone'?[...labels['dist/campuses.js'],...labels['dist/ui.css']]:labels[file];
  for(const [prev,current] of entries){
    assert.equal(src.split(current).length,2,'Exact mobile label change in '+file);
    src=src.replace(current,()=>prev);
  }
  return src;
}
module.exports=(file,content)=>{
  let src=beforeLabels(file,content);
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
module.exports.beforeLabels=beforeLabels;
