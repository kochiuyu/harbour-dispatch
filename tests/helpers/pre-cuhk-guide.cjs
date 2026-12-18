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
// Restore the reviewed 36-view release before replaying the original mobile-label checks.
const campus68={
  "dist/zh.js":[
    ["  [\"Tall north windows light the main gallery above the recessed glass", "  [\"The Art Museum stands just south of University Mall, beside the Institute of Chinese Studies.\",\"文物館位於林蔭大道南面，毗鄰中國文化研究所。\",\"文物馆位于林荫大道南面，毗邻中国文化研究所。\"],\n  [\"The auditorium stands on Central Avenue, north of University Mall.\",\"邵逸夫堂位於林蔭大道以北的中央大道。\",\"邵逸夫堂位于林荫大道以北的中央大道。\"],\n  [\"This long, narrow building at New Asia College lies west of Ch’ien Mu Library.\",\"新亞書院這座狹長的樓宇位於錢穆圖書館西面。\",\"新亚书院这座狭长的楼宇位于钱穆图书馆西面。\"],\n  [\"New Asia College’s library houses collections on Chinese art and literature.\",\"新亞書院的圖書館收藏中國藝術及文學書籍。\",\"新亚书院的图书馆收藏中国艺术及文学书籍。\"],\n  [\"The tall teaching block stands between the lake and University Station.\",\"這座高層教學大樓位於未圓湖與大學站之間。\",\"这座高层教学大楼位于未圆湖与大学站之间。\"],\n", 949, "71b9d3a7d30e0db7f1a0a43fff779d53276b6994fecf154394143063469a9d23"],
    ["  [\"Ho Sin Hang Engineering Building\",\"何善衡工程學大樓\",\"何善衡工程学大楼\"],\n  [\"The ", "  [\"Look along the ridge of the roof. Repeated concrete A-frames carry the dining hall beside the lake.\",\"沿着屋脊望去，一列混凝土人字架承托着湖畔的膳堂。\",\"沿着屋脊望去，一列混凝土人字架承托着湖畔的膳堂。\"],\n", 744, "61a8673ab58ac832c98be8ade01dd4f3fd73f69f277661e43b3e80508f918815"],
    ["  [\"Ying Lin Tang\",\"應林堂\",\"应林堂\"],\n  [\"The rose-coloured east wing steps", "  [\"Chung Chi Tang Student Centre\",\"眾志堂\",\"众志堂\"],\n", 5356, "7cf12bfe0d83d11bc8d38bac489e7ba5d542c7fae5318254926a1bd02c1fa4dc"]
  ],
  "dist/outdoors.js":[
    ["      buildPublicSpaces(vertices,data,height,{areas:shores.areas,\n    ", "      buildPublicSpaces(vertices,data,height,{areas:shores.areas,paths});\n", 164, "8de338f6118bbd32e56c083f242816e6faab66f9f7958d7bcf48cddde18fdfd3"],
    ["      const {areas,paths}=HarbourOutdoorData.shores;\n      paintSpaces", "      paintSpaces(shoreLayer,[...HarbourOutdoorData.shores.areas,...HarbourOutdoorData.shores.paths]);\n", 181, "8afb5cdaccdc3d4f234e88c7560432df4ecba7ee0d33ee4d8fa4017afbab39fc"]
  ],
  "dist/harbour-orbit.js":[
    ["    // Shift the close-up toward the chosen entrance without changing ", "    if(!subject&&!train&&!selected?.sight&&!selected?.waterfront&&!selected?.urbanPark&&!selected?.recreationSite&&!selected?.museumExterior&&!selected?.stadium&&selected?.bearing!==undefined&&map.tilt>0)target[1]+=Math.max(1.4,(selected.railBuilding?.height||0)*.012);\n", 518, "adb7cd9d9cdc46f7dc61c79d1407a25c22d4eacf5ce7b3a55594e35dbdb8dbb4"],
    ["    const [x,z]=site.datum||site.anchor,floor=terrainHeight(x*.022,z*.", "    const [x,z]=site.anchor,floor=terrainHeight(x*.022,z*.022);\n", 76, "e7034d3839571a706cbfc1c1a4bc034fa8f40cbbb7b639f47d519986af65b72c"],
    ["  // The pool deck uses its own ground sample, downhill from the centr", "  for(const site of CUHKArchitecture.sites){\n", 745, "1634a11afc7c0af49c623c9bc98d79904209ca84e5c31e5826f2e475d9e467d7"],
    ["      if(east>-340&&east<990&&south>1300&&south<2480&&CUHKArchitecture", "      if(east>-250&&east<790&&south>1300&&south<2480&&CUHKArchitecture.replaces(base,height/.022)){\n", 100, "5a28cd27773f0ede03c75b6132db85d46902a35301408b6dc035e2ebbb37e333"]
  ],
  "dist/campuses.js":[
    ["    // University pool, east of Fulton. Water and lane spacing are sch", "    shape('path','#d7c5a9',{d:'M67 1729H107V1732L304 1733V1744L107 1743V1766H67Z'});\n", 376, "6470c423ba63ffd8a5cdd9b2e69839776634f293b12d9c60bec8c8151dfd0369"],
    ["      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crook", "      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crooked-bridge','outdoor-lingnan-stadium','cuhk-yasumoto','cuhk-chung-chi-tang','cuhk-architecture','cuhk-innoport']],\n    ['Eastern Campus',['cuhk-cheng-yu-tung','cuhk-hyatt-sha-tin','cuhk-medical-centre']]\n", 521, "9d863fbe9d21256aedb5c54b4dbbc10c20476228f54806c1bc682bd660769018"],
    ["    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-ar", "    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-art-museum','cuhk-shaw-hall','cuhk-shaw-science','cuhk-lo-kwee-seong','cuhk-chinese-studies','cuhk-science-centre']],\n    ['Hilltop colleges',['cuhk-wu-chung','cuhk-united-water-tower','cuhk-new-asia-water-tower','cuhk-cheng-ming','cuhk-chien-mu','cuhk-new-asia-clock','cuhk-harmony','cuhk-amphitheatre','cuhk-wu-yee-sun','cuhk-lee-woo-sing','cuhk-morningside']],\n", 783, "bcef9fa50ee839237af7b59d25efbdfcb702d88774407ce5d6cf75b2cf6c30f8"],
    ["  for(const t of CUHKArchitecture.sites){places[t.id].campusExterior=t", "  for(const t of CUHKArchitecture.sites)places[t.id].campusExterior=true;\n", 114, "eadf49c896817e31574fa3029ec37668280311f487a178d529c0b02f1ba5391c"],
    ["    ['yasumoto','Yasumoto International Academic Park',679.5,2092,38,2", "    ['yasumoto','Yasumoto International Academic Park',679.5,2092,22,22,24,48,25,\n      'The tall teaching block stands between the lake and University Station.'],\n", 198, "8b400edd1af1d270de1f82f1709b1d09533b775900e8b710b7e939312f6d466b"],
    ["    ['cheng-ming','Cheng Ming Building',361.5,1540,43,57,23,65,2,\n    ", "    ['cheng-ming','Cheng Ming Building',361.5,1540,32,38,340,43,4,\n      'This long, narrow building at New Asia College lies west of Ch’ien Mu Library.'],\n    ['chien-mu','Ch’ien Mu Library',417,1522,32,38,332,42,6,\n      'New Asia College’s library houses collections on Chinese art and literature.'],\n", 379, "0ea9135902fcdace3b01adb31c9a9bfd314b5766593348f69fcd0cc7cc840653"],
    ["    ['art-museum','Art Museum',173,1772,53,64,180,63,3,\n      'Tall no", "    ['art-museum','Art Museum',173,1772,35,42,170,48,6,\n      'The Art Museum stands just south of University Mall, beside the Institute of Chinese Studies.'],\n    ['shaw-hall','Sir Run Run Shaw Hall',273,1667,32,34,342,47,7,\n      'The auditorium stands on Central Avenue, north of University Mall.'],\n", 370, "1b1fa5465317d21ad36b7d025789358d33f80b5506155e702222cd931b0305ea"],
    ["    [\"ying-lin\",\"Ying Lin Tang\",642.02,2057.71,43,82,25,51,1,\"The rose", "    ['chung-chi-tang',\"Chung Chi Tang Student Centre\",542.5,2053.5,48,67,269,74,8,\n", 5177, "a9ac64c27e2a33156f12eed19cb60c49bf5b28c7b5f213d9c2f0cdb7624c45c5"],
    ["  return {sites,place,replaces,draw,chart,hall,trees,outdoorPaths};\n", "  return {sites,place,replaces,draw,chart,hall,trees};\n", 68, "74d4b4330fc8bdff1990903ccda7aac6b7b00756bed95e2c72668d91ca3c84fe"],
    ["    [315,1880],[322,1878],[329,1879],[316,1889],[324,1891],[329,1893],", "    [423,2085],[447,2080],[470,2074],[505,2464],[501,2444],[530,2420]].map(([x,z],i)=>\n", 371, "5965978b7b566a27d73c609b1754bfd4817b806d00b7cfc3ce8813bb6947ce83"],
    ["        case 'shaw':\n          rect(-25,7,49,13,'#b6afa3');rect(-26,18", "        case 'inno':\n", 1981, "db1119a2e1121e59a83225181ca1f52539a5c3aa12da9c3a6848ef545c98833b"],
    ["      if(t.survey){exterior(t,null,patch);continue}\n      patch(t.roof", "      patch(t.roof,'#ded5c1',.68);\n", 87, "02056ee118fd3ee69f2e8882d5383eb60509cb45ce05831646a6879859afd779"],
    ["  function rooftop({plan,slab},x,z,h,rows){\n    // Panel banks stop sh", "  const models={harmony,inno,sun,clock,sing,amphi,moore,tang,pavilion,courtyard,chapel,wu,architecture,science,morning};\n  function draw(t,emit){models[t.model](frame(t,emit))}\n", 29553, "8850114e6059ebcdc1cc99e727377c40a9f962c45f510733c0fcfb8eab49d221"],
    ["  // The engineering wings share one elevation reference. Their two en", "  const byKey=new Map(packets.map(([h,r])=>[r[0].join('/')+'/'+r.length,[h,r]]));\n", 33671, "5b7df9dd198fe8a9c49a4e440298254842dce887f17be79343b0fafc03ee9be5"]
  ],
  "host":[
    ["outdoors.js?v=d7b7e1fdd16b", "outdoors.js?v=8b815c89ffa1", 26, "06d00a128b4cc3de9daecc069b8b54973d40a5a1189575dbeb65b6491303a1fa"],
    ["zh.js?v=380b7942662c", "zh.js?v=73175c4ae4f6", 20, "7e7313d6277ed7a08b2ad56ec419d3d4af4574623dbc6e9df10850a5f636adab"],
    ["campuses.js?v=a5316931fa65", "campuses.js?v=3dfeed4bff57", 26, "68478332f73f6f36dfedcaabb3f1026a24442725638c17702f2bd8c85a80cda6"],
    ["harbour-orbit.js?v=c74a9d7ceb75", "harbour-orbit.js?v=176b3ff2a21f", 31, "c85e25a44e1fc0da6bcf6711c411f0828b8b6dce86af8e7fe7311d1b25502d7a"]
  ]
};
const expansionKeys={"dist/zh.js": "  [\"Tall north windows light the main gallery above the recessed glass", "dist/outdoors.js": "      buildPublicSpaces(vertices,data,height,{areas:shores.areas,\n    ", "dist/harbour-orbit.js": "    // Shift the close-up toward the chosen entrance without changing ", "dist/campuses.js": "    // University pool, east of Fulton. Water and lane spacing are sch", "host": "outdoors.js?v=d7b7e1fdd16b", "standalone": "cuhk-tin-ka-ping"};
function beforeExpansion(file,src){
  const rows=file==='standalone'?Object.entries(campus68).filter(([k])=>k!=='host').flatMap(([,v])=>v):campus68[file]||[];
  if(!rows.length||!src.includes(expansionKeys[file]))return src;
  for(const [marker,previous,size,digest] of rows){
    const i=src.indexOf(marker);
    assert.ok(i>=0&&src.indexOf(marker,i+1)<0,'Unique campus change in '+file+' near '+marker.slice(0,45));
    assert.equal(createHash('sha256').update(src.slice(i,i+size)).digest('hex'),digest,file);
    src=src.slice(0,i)+previous+src.slice(i+size);
  }
  return src;
}
// Restore the reviewed 68-view release before replaying the original mobile-label checks.
const campus156={
  "dist/zh.js":[
    ["  [\"Fung King Hey Building\",\"馮景禧樓\",\"冯景禧楼\"],\n  [\"The long teaching wing", "  [\"Ying Lin Tang\",\"應林堂\",\"应林堂\"],\n", 18255, "3737a6601102bc5bb32f9bf74de96a7cc1c6ff6eeb4570fe73f534154886ae2c"]
  ],
  "dist/harbour-orbit.js":[
    ["      if(east>-550&&east<1100&&south>760&&south<2480&&CUHKArchitecture", "      if(east>-340&&east<990&&south>1300&&south<2480&&CUHKArchitecture.replaces(base,height/.022)){\n", 100, "e6bebee9963efe5e371b785073f2edf67a7a273c242227b45e9bfd29d5b7c33c"]
  ],
  "dist/campuses.js":[
    ["      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crook", "      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crooked-bridge','outdoor-lingnan-stadium','cuhk-yasumoto','cuhk-chung-chi-tang','cuhk-architecture','cuhk-innoport',\"cuhk-ying-lin\",\"cuhk-sports-centre\",\"cuhk-hua-lien\",\"cuhk-staff-quarters-a\",\"cuhk-esther-lee\",\"cuhk-kwok-sports\",\"cuhk-staff-club\",\"cuhk-madam-ho\",\"cuhk-ming-hua\",\"cuhk-wong-foo-yuan\",\"cuhk-hui-yeung-shing\",\"cuhk-lee-shu-pui\"]],\n    ['Eastern Campus',['cuhk-cheng-yu-tung','cuhk-hyatt-sha-tin','cuhk-medical-centre',\"cuhk-biotechnology\"]]\n", 1528, "7b4845316c2f988cd99a2582d96b4398308fab5b28295af02c854e5e7694a8d7"],
    ["    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-ar", "    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-art-museum','cuhk-shaw-hall','cuhk-shaw-science','cuhk-lo-kwee-seong','cuhk-chinese-studies','cuhk-science-centre','cuhk-ho-sin-hang','cuhk-mong-engineering',\"cuhk-chiang\",\"cuhk-john-fulton\",\"cuhk-sui-loong-pao\",\"cuhk-pi-chiu\",\"cuhk-yc-liang\",\"cuhk-health-centre\",\"cuhk-tin-ka-ping\",\"cuhk-mong-man-wai\"]],\n    ['Hilltop colleges',['cuhk-wu-chung','cuhk-united-water-tower','cuhk-new-asia-water-tower','cuhk-cheng-ming','cuhk-chien-mu','cuhk-new-asia-clock','cuhk-harmony','cuhk-amphitheatre','cuhk-wu-yee-sun','cuhk-lee-woo-sing','cuhk-morningside',\"cuhk-leung-hung-kee\",\"cuhk-xuesi\",\"cuhk-hang-seng\",\"cuhk-tsang-shiu-tim\",\"cuhk-shaw-lecture\",\"cuhk-grace-tien\",\"cuhk-na-humanities\",\"cuhk-tc-cheng\",\"cuhk-ya-qun\"]],\n", 2629, "8bc58c86a9e285d3463a033c36a08366bec2bcc61096674fa0689ee0a1ff9080"],
    ["      'Li Dak Sum Yip Yio Chin Building is the Library Extension. Its ", "      'The main entrance faces the piazza at the west end of University Mall. The library also extends beneath the square.'],\n", 132, "1afa4f62c5f0d88edf9bbec62eff9cd6944c751bc1b9549f8ff9f155682b5cd7"],
    ["      \"The existing east and west wings flank the courtyard. The new h", "      \"The hostel wings face the central courtyard. The sky garden on the fifth floor opens between the balconies.\"],\n", 126, "92571511524c6ed81de531e0a0075a8ba21ccbc96a948d602986e56c99828bf4"],
    ["      \"R.C. Lee Lecture Hall links the north and south blocks of the S", "      \"The lecture theatres project from the centre between long rows of recessed windows. The coloured glass of Run Run Shaw Science Building is farther south.\"],\n", 123, "f1c10ea38c0ba4fa2dbbfade2624e624efb6aeeb3216ff11c43993b92b1d2b94"],
    ["    [\"fung-king-hey-building\",\"Fung King Hey Building\",-117.25,1738.13", "    [\"ying-lin\",\"Ying Lin Tang\",642.02,2057.71,43,82,25,51,1,\"The rose-coloured east wing steps along the hill above a short covered entrance.\"],\n", 16569, "562faca9b74e2a2829af3d252746ac1a758c54602d78b3682b0d5bede00821dc"],
    ["case 'H27':\n        ribs(.5,L-.5,0,h,12,ice,.84);\n        stairs(.38*L", "      case 'ying':\n", 8928, "7fd63525b73d1b8eaa425d0c819dfc8eb0776345e70168104ee308ec4b8b9da4"],
    ["    for(const [shape,tri,y] of t.wings||[])shell(shape,tri,y,'#b6b8af'", "    shell(r,t.cap,h,top);\n", 487, "6fdb548a2a16dcd61a9dd1477ab232e624af1935f1c6f1e57782b27e2debb4a7"],
    ["    const pair=byKey.get(Math.round(x/.022)+'/'+Math.round(z/.022)+'/'", "    const pair=byKey.get(Math.round(x/.022)+'/'+Math.round(z/.022)+'/'+base.length);\n", 149, "20b93788379afc806d073abc2887ca9e3f51a5ea1f3b5f8a082973e3cb002c28"],
    ["  sites.push(\n    {\"id\":\"cuhk-fung-king-hey-building\",\"model\":\"H27\",\"a", "  const byKey=new Map(packets.map(([h,r])=>[r[0].join('/')+'/'+r.length,[h,r]]));\n", 75047, "d371e73ed987d51fadfc0f0aee73b1533fd14bb432eef871aeefbcd2d955ca88"]
  ],
  "host":[
    ["harbour-orbit.js?v=ef088f8385f1", "harbour-orbit.js?v=c74a9d7ceb75", 31, "79f5110c9698b72ca6ce27fa2145d89787ee00ca48e88f328a8f8c79c39ff572"],
    ["campuses.js?v=794e70922794", "campuses.js?v=a5316931fa65", 26, "3cd6de2142800473bde26550094184b9b019a7ccb64e12445046afa21ee3dc47"],
    ["zh.js?v=c95230fae91e", "zh.js?v=380b7942662c", 20, "c34b42219e29e85668939443aa0469409d8fe0a716e0efef37192d9c4b2ff1c3"]
  ]
};
const studyKeys={"dist/zh.js": "  [\"Fung King Hey Building\",\"馮景禧樓\",\"冯景禧楼\"],\n  [\"The long teaching wing", "dist/harbour-orbit.js": "      if(east>-550&&east<1100&&south>760&&south<2480&&CUHKArchitecture", "dist/campuses.js": "      'Li Dak Sum Yip Yio Chin Building is the Library Extension. Its ", "host": "harbour-orbit.js?v=ef088f8385f1", "standalone": "cuhk-mona-shaw-hall"};
function beforeStudy(file,src){
  const rows=file==='standalone'?Object.entries(campus156).filter(([k])=>k!=='host').flatMap(([,v])=>v):campus156[file]||[];
  if(!rows.length||!src.includes(studyKeys[file]))return src;
  for(const [marker,previous,size,digest] of rows){
    const i=src.indexOf(marker);
    assert.ok(i>=0&&src.indexOf(marker,i+1)<0,'Unique campus change in '+file+' near '+marker.slice(0,45));
    assert.equal(createHash('sha256').update(src.slice(i,i+size)).digest('hex'),digest,file);
    src=src.slice(0,i)+previous+src.slice(i+size);
  }
  return src;
}
// Restore the reviewed 156-view release before replaying the original mobile-label checks.
const city53={
  "dist/zh.js":[
    ["const HarbourMessages = [[\"Yeung Kin Man Academic Building\",\"楊建文學術樓\",\"", "const HarbourMessages = [\n", 7868, "0cb2e3acb9c9e462504b738064fd34462f9049cb649a35f40f41eda2a9d0090c"]
  ],
  "dist/ui.css":[
    ["  #cuhk-stop:focus-visible + #cuhk-selected-name{outline:3px solid #bd7928;outline-offset:1px}\n}\n#ci", "  #cuhk-stop:focus-visible + #cuhk-selected-name{outline:3px solid #bd7928;outline-offset:1px}\n}\n", 2868, "995a3638bc6e7833b9322518d1a55f36dbabe7c1e77938d30423b3ed8849b585"]
  ],
  "dist/harbour-orbit.js":[
    ["  CityTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>fac", "  CUHKArchitecture.hall((points,ink)=>face(points.map(([a,h,b])=>\n", 187, "65b91e8d07fa48605e1a7775c00a86ae77bbd58b02bc4cfc48b6d64986baed21"],
    ["      if(east < -2950 && south>10300 && south<11400 && CityTour.replac", "      if(east>-550&&east<1100&&south>760&&south<2480&&CUHKArchitecture.replaces(base,height/.022)){\n", 221, "2ee6910fca5c441fa2858ee8075fd3e55a6fdf8264598a8081fbc5ffec5a369f"]
  ],
  "dist/play.js":[
    ["    ...CUHKGuide.places,...CityTour.places,\n", "    ...CUHKGuide.places,\n", 44, "b01aca7e58a4cbec0fa713604bef899af97c4e8179be9c89a29bc131b0ecb4bb"]
  ],
  "dist/campuses.js":[
    ["    tour(id);cityNav(id);CityTour.select(id);\n", "    tour(id);\n", 46, "91bf17473292943d497512c95c743841f404747b1c4cddaba9d85259499fc72a"],
    ["  const cityNav=CityTour.mount(scene,focus);const tour=CUHKGuide.mount", "  const tour=CUHKGuide.mount(scene,focus);\n", 85, "1999963ed06b9d57ea77ac5c2dfea584473372e31d2e431652980d603df36a50"],
    ["const CityTour=(()=>{const places={\"cityu-yeung\":{\"name\":\"Yeung Kin Ma", "/* Campus positions use the same east/south metre grid as the roads and trains. */\n", 82222, "384ac1f776cfbeaf579ddd909a1723f484c7aa00bb815ea1b420e769ae8567ae"]
  ],
  "host":[
    ["harbour-orbit.js?v=40097e7b60e8", "harbour-orbit.js?v=ef088f8385f1", 31, "4fc99f24cf1d792a38e1a26055cd9ddb795038a0071bdacf818ba1c0adad5951"],
    ["play.js?v=fb276086a42c", "play.js?v=c2a6e9b616f9", 22, "8ba5ca0a4053eb20182b134b223447b556c1fc2776232f156d8353e8f7b1818c"],
    ["campuses.js?v=d3341f2e7d63", "campuses.js?v=794e70922794", 26, "c91d0d2014576d8820c7a58fa4cd5a2db34b5b56df7befe0f74b216cd4228192"],
    ["ui.css?v=322af4c6db98", "ui.css?v=68087abf1ac6", 21, "96cb2f604628480ca4dac85e4d5cb4d41ea87cf86b89ba6cc088c16cc76a9518"],
    ["zh.js?v=f2df0b3f5ef4", "zh.js?v=c95230fae91e", 20, "812fcc1c70c7a60f3b770e17bda1e53829239cdbbc6cd9250d89372c8478bb1e"]
  ]
};
const cityKeys={"dist/zh.js": "const HarbourMessages = [[\"Yeung Kin Man Academic Building\",\"楊建文學術樓\",\"", "dist/ui.css": "  #cuhk-stop:focus-visible + #cuhk-selected-name{outline:3px solid #bd7928;outline-offset:1px}\n}\n#ci", "dist/harbour-orbit.js": "  CityTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>fac", "dist/play.js": "    ...CUHKGuide.places,...CityTour.places,\n", "dist/campuses.js": "    tour(id);cityNav(id);CityTour.select(id);\n", "host": "harbour-orbit.js?v=40097e7b60e8", "standalone": "cityu-tcy-13"};
function beforeCity(file,src){
  const rows=file==='standalone'?Object.entries(city53).filter(([k])=>k!=='host').flatMap(([,v])=>v):city53[file]||[];
  if(!rows.length||!src.includes(cityKeys[file]))return src;
  for(const [marker,previous,size,digest] of rows){
    const i=src.indexOf(marker);
    assert.ok(i>=0&&src.indexOf(marker,i+1)<0,'Unique campus change in '+file+' near '+marker.slice(0,45));
    assert.equal(createHash('sha256').update(src.slice(i,i+size)).digest('hex'),digest,file);
    src=src.slice(0,i)+previous+src.slice(i+size);
  }
  return src;
}
function beforeLabels(file,content){
  let src=beforeExpansion(file,beforeStudy(file,beforeCity(file,require('./pre-polyu-guide.cjs').restore(file,content))));
  if(!(file==='host'?src.includes(labels.host[0][1]):src.includes('cuhk-selected-name')))return src;
  const entries=file==='standalone'?[...labels['dist/campuses.js'],...labels['dist/ui.css']]:labels[file];
  for(const [prev,current] of entries){
    assert.equal(src.split(current).length,2,'Exact mobile label change in '+file);
    src=src.replace(current,()=>prev);
  }
  return src;
}
module.exports=(file,content)=>{
  let src=beforeLabels(file,require('./pre-lantau-hills.cjs').strip(file,content));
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
