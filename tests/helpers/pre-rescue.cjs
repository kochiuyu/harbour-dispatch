'use strict';
// Undo just the reviewed rescue edits before checking the existing historical digests.
// The long overlay insertion has a fixed start, line count and SHA-256.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const edits = {
  "dist/play.js": [
    [
      "  const yearMap=!explorer&&window.parent!==window&&targetPlace==='rescue-year'&&query.get('lessonMap')==='1';\n  const lessonMap=showStage||yearMap||!explorer&&query.get('lessonMap')==='1' && HarbourStudies.modes.some(mode=>\n",
      "  const lessonMap=showStage||!explorer&&query.get('lessonMap')==='1' && HarbourStudies.modes.some(mode=>\n"
    ],
    [
      "  const liveRescue=lessonMap&&targetPlace==='study-trail-0'&&query.get('rescue')==='1'&&window.parent!==window;\n  const lessonOverlay=livePier?HarbourStudies.createAirTaxiMap(scene,redrawLesson,reducedMotion):\n    liveRescue?HarbourStudies.createRescueMap(scene,redrawLesson):\n    yearMap?HarbourStudies.createRescueMap(scene,redrawLesson,view=>{\n      Object.assign(places[targetPlace],view);\n      focusPlace(targetPlace);\n    }):null;\n",
      "  const airTaxi=livePier?HarbourStudies.createAirTaxiMap(scene,redrawAirTaxis,reducedMotion):null;\n"
    ],
    [
      "  if(yearMap){\n    const {x,y,zoom,detailZoom,bearing,tilt}=HarbourStudies.chartPlace('trail',0);\n    places[targetPlace]={x,y,zoom,detailZoom,bearing,tilt,name:'',detail:''};\n  }\n",
      ""
    ],
    [
      "      orbit=window.createHarbourOrbit(canvas,gl,data,{surface,streetInk,photos,canopy,shade,sky,northern,estuary:!lessonMap&&HarbourEstuary},lostContext,scenery,campuses,mtr,highways,transit,airportView,marineView,sightGuide,showPlaceHeight,lessonOverlay);\n",
      "      orbit=window.createHarbourOrbit(canvas,gl,data,{surface,streetInk,photos,canopy,shade,sky,northern,estuary:!lessonMap&&HarbourEstuary},lostContext,scenery,campuses,mtr,highways,transit,airportView,marineView,sightGuide,showPlaceHeight,airTaxi);\n"
    ],
    [
      "  function redrawLesson(){\n",
      "  function redrawAirTaxis(){\n"
    ],
    [
      "    else lessonOverlay.chart(frameView);\n",
      "    else airTaxi.chart(frameView);\n"
    ],
    [
      "    lessonOverlay?.chart(frameView);\n",
      "    if(airTaxi)airTaxi.chart(frameView);\n"
    ],
    [
      "    if((livePier||yearMap)&&key!==targetPlace)return;\n",
      "    if(livePier&&key!==targetPlace)return;\n"
    ],
    [
      "    marker.hidden=!!(yearMap||selectedPlace.trainMode||selectedPlace.tunnelGuide||selectedPlace.campus||selectedPlace.overview||selectedPlace.sight||selectedPlace.marine||selectedPlace.waterfront||selectedPlace.airportEvent||selectedPlace.whatIf);\n",
      "    marker.hidden=!!(selectedPlace.trainMode||selectedPlace.tunnelGuide||selectedPlace.campus||selectedPlace.overview||selectedPlace.sight||selectedPlace.marine||selectedPlace.waterfront||selectedPlace.airportEvent||selectedPlace.whatIf);\n"
    ],
    [
      "  lessonOverlay?.connect();\n",
      "  airTaxi?.connect();\n"
    ]
  ],
  "dist/ui.css": [
    [
      "html.rescue-map { overflow:hidden }\n#rescue-overlay,#rescue-units { position:absolute; inset:0; width:100%; height:100%; z-index:3; pointer-events:none; overflow:hidden }\n#rescue-overlay g[data-incident] { filter:drop-shadow(0 2px 2px #102b2dcc) }\n#rescue-overlay text { font:800 13px system-ui,sans-serif }\n#rescue-units { z-index:4 }\n#rescue-caption { position:absolute; z-index:5; top:11px; left:11px; pointer-events:none; border:1px solid #d4ede875;\n  border-radius:5px; padding:6px 10px; font:700 13px/1.25 system-ui,sans-serif; letter-spacing:.01em;\n  color:#fff; background:#092f31eb; box-shadow:0 1px 5px #07181555 }\n#rescue-caption::before { content:\"\"; display:inline-block; width:8px; height:8px; margin-right:7px; border-radius:50%; background:#96ffbe }\n#rescue-caption[data-tone=\"search\"]::before { background:#82f7ff }\n#rescue-caption[data-tone=\"wait\"]::before { background:#ffcb69 }\n@media(max-width:410px) {\n  #rescue-caption { top:7px; left:7px; font-size:11px; padding:5px 7px }\n}\n.rescue-map:not(.rescue-study) #study-panel,.rescue-map .study-pickers,.rescue-map #what-if-note,\n.rescue-map .scenery-tools,.rescue-map .chart-key,.rescue-map #map-pan-hint { display:none!important }\n.rescue-map #map-stage .scene { width:100%; min-height:230px; aspect-ratio:1.8 }\n",
      ""
    ]
  ],
  "dist/teaching-studies.js": [
    [
      "  // The badge represents progress, not a proposed flight track or a landing location.",
      "9d8c6f8ef1b4b940acf2fc4fa5fdb7bceaf743dca8da6296f796f20e730c233b",
      421
    ],
    [
      "    annualFrame,createRescueMap,rescuePoint,rescueLeg,rescueSample,rescueUnit,createAirTaxiMap,setPerformanceFrame,lampPosition,showStations,showCameraFrame,showCameraPreset,get performanceFrame(){return performanceFrame},\n",
      "    createAirTaxiMap,setPerformanceFrame,lampPosition,showStations,showCameraFrame,showCameraPreset,get performanceFrame(){return performanceFrame},\n"
    ]
  ]
};
const versions = [
  [
    "play.js?v=5debe70fe5cd",
    "play.js?v=5de5fb42f719"
  ],
  [
    "ui.css?v=684f7092d0ec",
    "ui.css?v=15ae0737ff8f"
  ],
  [
    "teaching-studies.js?v=e71a2f10ddbf",
    "teaching-studies.js?v=60430b2697b5"
  ]
];
function restore(file, content) {
  let s=require('./pre-moonlit.cjs').restore(file,content);
  const changes=file==='host' ? versions : file==='standalone' ? Object.values(edits).flat() : edits[file] || [];
  for (const [added,previous,count] of changes) {
    const start=s.indexOf(added);
    assert.ok(start>=0 && s.indexOf(added,start+added.length)<0,'One exact rescue edit in '+file+' '+added.slice(0,60));
    if(count){
      let end=start;
      for(let i=0;i<count;i++) {
        end=s.indexOf('\n',end)+1;
        assert.ok(end>start);
      }
      assert.equal(crypto.createHash('sha256').update(s.slice(start,end)).digest('hex'),previous);
      s=s.slice(0,start)+s.slice(end);
    } else s=s.replace(added,previous);
  }
  return s;
}
module.exports={restore};
