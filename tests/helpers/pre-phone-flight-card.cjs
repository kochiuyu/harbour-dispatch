'use strict';
const assert=require('node:assert/strict');
// Reverse only the already-published phone flight-card diff for older byte guards.
const changes={
  "play.js": [
    [
      "  }\n  let phoneCoastLock=true, phoneCoastSize='';\n  let phoneFlightLock=true, phoneFlightSize='';\n  const gimbal={yaw:0,pitch:4,zoom:1};\n  const scene=$('scene'),world=$('flight-world');\n",
      "  }\n  let phoneCoastLock=true, phoneCoastSize='';\n  const gimbal={yaw:0,pitch:4,zoom:1};\n  const scene=$('scene'),world=$('flight-world');\n"
    ],
    [
      "  }\n  function adjustMap(zoomStep){\n    phoneCoastLock=false;phoneFlightLock=false;\n    if(map.onboard){zoomLens(gimbal.zoom+.25*zoomStep);return}\n    map.zoom=FlightView.nextZoom(map.zoom,zoomStep,in3D,showStage||selectedPlace?.sight||selectedPlace?.waterfront||closeMapDetail(),closeMapDetail());\n",
      "  }\n  function adjustMap(zoomStep){\n    phoneCoastLock=false;\n    if(map.onboard){zoomLens(gimbal.zoom+.25*zoomStep);return}\n    map.zoom=FlightView.nextZoom(map.zoom,zoomStep,in3D,showStage||selectedPlace?.sight||selectedPlace?.waterfront||closeMapDetail(),closeMapDetail());\n"
    ],
    [
      "  }\n  function zoomBy(ratio,point){\n    phoneCoastLock=false;phoneFlightLock=false;\n    if(map.onboard){zoomLens(gimbal.zoom*ratio);return}\n    exploreHere();\n",
      "  }\n  function zoomBy(ratio,point){\n    phoneCoastLock=false;\n    if(map.onboard){zoomLens(gimbal.zoom*ratio);return}\n    exploreHere();\n"
    ],
    [
      "    map.zoom=zoom;updateMap();\n  }\n  function phoneRouteFrame(points){\n    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;\n    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);\n    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);\n    // Same fit as Show full route, with room for the shore labels. Looser than Show full route: labels hang past their pads.\n    const span=Math.max((x1-x0)*87,(y1-y0)*58*width/height);\n    const frameMetres=8700*width/Math.min(width,height*1.5);\n    return {x:(x0+x1)/2,y:(y0+y1)/2,width,height,zoom:limitZoom(.58*frameMetres/span)};\n  }\n  function framePhoneCoast(){\n    if(!phoneCoastLock||!phoneSimpleDesk()||flying||map.onboard)return;\n",
      "    map.zoom=zoom;updateMap();\n  }\n  function framePhoneCoast(){\n    if(!phoneCoastLock||!phoneSimpleDesk()||flying||map.onboard)return;\n"
    ],
    [
      "    phoneCoastSize=size;\n    const points=[FlightView.base,...H.levels[mode].routes.flatMap(key=>[FlightView.bends[key],H.routes[key].point])];\n    const frame=phoneRouteFrame(points);\n    terrainHeading=0;mapFollow=0;\n    Object.assign(map,{x:frame.x,y:frame.y,angle:0,tilt:overviewTilt,zoom:frame.zoom});\n    updateMap();\n  }\n  function framePhoneFlight(){\n    // The taller in-flight chart would otherwise keep the short-band zoom and crop toward the drone.\n    if(!phoneFlightLock||!phoneSimpleDesk()||!flying||!activeFlight||map.onboard)return;\n    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;\n    if(height<80){requestAnimationFrame(framePhoneFlight);return}\n    const size=width+'x'+height;\n    if(size===phoneFlightSize)return;\n    phoneFlightSize=size;\n    const key=activeFlight.key;\n    const frame=phoneRouteFrame([FlightView.base,FlightView.bends[key],H.routes[key].point]);\n    terrainHeading=0;mapFollow=0;\n    Object.assign(map,{x:frame.x,y:frame.y,angle:0,tilt:overviewTilt,zoom:frame.zoom});\n    updateMap();\n  }\n",
      "    phoneCoastSize=size;\n    const points=[FlightView.base,...H.levels[mode].routes.flatMap(key=>[FlightView.bends[key],H.routes[key].point])];\n    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);\n    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);\n    // Same fit as Show full route, with room for the Tai Po and Ma On Shan labels in the short phone chart.\n    const span=Math.max((x1-x0)*87,(y1-y0)*58*width/height);\n    const frameMetres=8700*width/Math.min(width,height*1.5);\n    // Looser than Show full route: the phone band is short, and the shore labels hang past their pads.\n    terrainHeading=0;mapFollow=0;\n    Object.assign(map,{x:(x0+x1)/2,y:(y0+y1)/2,angle:0,tilt:overviewTilt,zoom:limitZoom(.58*frameMetres/span)});\n    updateMap();\n  }\n"
    ],
    [
      "    clearPlace();\n    terrainHeading=0;\n    if(phoneSimpleDesk()){\n      phoneCoastLock=true;phoneCoastSize='';\n      phoneFlightLock=true;phoneFlightSize='';\n      if(flying)framePhoneFlight();else framePhoneCoast();\n      mapFollow=0;setCamera('wide');return;\n    }\n    Object.assign(map,homeView,{angle:0,tilt:overviewTilt});\n    mapFollow=0;setCamera('wide');updateMap();\n",
      "    clearPlace();\n    terrainHeading=0;\n    if(phoneSimpleDesk()){phoneCoastLock=true;phoneCoastSize='';framePhoneCoast();mapFollow=0;setCamera('wide');return}\n    Object.assign(map,homeView,{angle:0,tilt:overviewTilt});\n    mapFollow=0;setCamera('wide');updateMap();\n"
    ],
    [
      "  function panMap(dx,dy,reveal=true){\n    if(!dx&&!dy)return;\n    phoneCoastLock=false;phoneFlightLock=false;\n    if(selectedPlace?.trainSubject)delete selectedPlace.trainSubject;\n    exploreHere();\n",
      "  function panMap(dx,dy,reveal=true){\n    if(!dx&&!dy)return;\n    phoneCoastLock=false;\n    if(selectedPlace?.trainSubject)delete selectedPlace.trainSubject;\n    exploreHere();\n"
    ],
    [
      "  scene.addEventListener('keydown',mapKey);\n  document.querySelector('.map-controls').addEventListener('keydown',mapKey);\n  if('ResizeObserver' in window)new ResizeObserver(()=>{framePhoneCoast();framePhoneFlight();paintMap()}).observe(scene);\n  $('language').addEventListener('change',()=>requestAnimationFrame(paintMap));\n  function load(){\n",
      "  scene.addEventListener('keydown',mapKey);\n  document.querySelector('.map-controls').addEventListener('keydown',mapKey);\n  if('ResizeObserver' in window)new ResizeObserver(()=>{framePhoneCoast();paintMap()}).observe(scene);\n  $('language').addEventListener('change',()=>requestAnimationFrame(paintMap));\n  function load(){\n"
    ],
    [
      "    }\n    save();\n  }\n  const flightControlHome=$('flight-controls').parentElement;\n  function placeFlightControls(){\n    const controls=$('flight-controls');\n    const dock=phoneSimpleDesk()&&flying?$('flight-tracker'):flightControlHome;\n    if(controls.parentElement!==dock)dock.append(controls);\n  }\n  function radio(s){\n",
      "    }\n    save();\n  }\n  function radio(s){\n"
    ],
    [
      "      ' <small>'+H.routes[key].leg+' min outbound</small></span>').join('');\n    $('undo').disabled=flying||!actions.length;$('restart').disabled=flying||!actions.length;\n    placeFlightControls();\n    $('flight-controls').hidden=$('skip').hidden=!flying;\n    $('drone-status').textContent=state.finished?'Shift closed':'Drone at Science Park';\n",
      "      ' <small>'+H.routes[key].leg+' min outbound</small></span>').join('');\n    $('undo').disabled=flying||!actions.length;$('restart').disabled=flying||!actions.length;\n    $('flight-controls').hidden=$('skip').hidden=!flying;\n    $('drone-status').textContent=state.finished?'Shift closed':'Drone at Science Park';\n"
    ],
    [
      "    const returnToDesk=!cameraDialog.open && (!flying || playbackFocused || document.activeElement===document.body);\n    if(animation) cancelAnimationFrame(animation);\n    animation=0;flying=false;activeFlight=null;phoneFlightSize='';phoneCoastSize='';$('scene').dataset.flying='';\n    delete scene.dataset.flightPaused;\n    $('pause-flight').onclick=null;\n",
      "    const returnToDesk=!cameraDialog.open && (!flying || playbackFocused || document.activeElement===document.body);\n    if(animation) cancelAnimationFrame(animation);\n    animation=0;flying=false;activeFlight=null;$('scene').dataset.flying='';\n    delete scene.dataset.flightPaused;\n    $('pause-flight').onclick=null;\n"
    ],
    [
      "    if(reducedMotion.matches){stopFlight();return}\n    flying=true;activeFlight=f;\n    phoneFlightLock=true;phoneFlightSize='';\n    $('scene').dataset.flying=f.key;\n    $('flight-console').dataset.airborne='true';\n",
      "    if(reducedMotion.matches){stopFlight();return}\n    flying=true;activeFlight=f;\n    $('scene').dataset.flying=f.key;\n    $('flight-console').dataset.airborne='true';\n"
    ],
    [
      "    // Keep the dispatch board on the preflight state until the animation lands.\n    const committed=state;state=H.restore(mode,actions.slice(0,-1),book.challenge?.seed).state;render();state=committed;\n    requestAnimationFrame(framePhoneFlight);\n    $('pause-flight').focus();\n    const advanceOnboard=FlightView.onboardPlayback(plan);\n    let previous,elapsed=0,phase='',paused=false;\n    mapFollow=phoneSimpleDesk()?0:Number(book.camera==='follow');\n    $('pause-flight').onclick=()=>{\n      paused=!paused;\n",
      "    // Keep the dispatch board on the preflight state until the animation lands.\n    const committed=state;state=H.restore(mode,actions.slice(0,-1),book.challenge?.seed).state;render();state=committed;\n    $('pause-flight').focus();\n    const advanceOnboard=FlightView.onboardPlayback(plan);\n    let previous,elapsed=0,phase='',paused=false;\n    mapFollow=Number(book.camera==='follow');\n    $('pause-flight').onclick=()=>{\n      paused=!paused;\n"
    ],
    [
      "      if(elapsed>=plan.end){stopFlight();return}\n      const pose=FlightView.sample(plan,elapsed);\n      const wantFollow=phoneSimpleDesk()?0:Number(book.camera==='follow');\n      const follow=mapFollow+(wantFollow-mapFollow)*(1-Math.exp(-frameMs/130));\n      paintFlight(pose,follow);\n      if(phase!==pose.phase){\n",
      "      if(elapsed>=plan.end){stopFlight();return}\n      const pose=FlightView.sample(plan,elapsed);\n      const follow=mapFollow+(Number(book.camera==='follow')-mapFollow)*(1-Math.exp(-frameMs/130));\n      paintFlight(pose,follow);\n      if(phase!==pose.phase){\n"
    ],
    [
      "  }\n  syncDeskFolds();\n  phoneDesk.addEventListener('change',()=>{\n    syncDeskFolds();\n    placeFlightControls();\n    if(flying){phoneFlightSize='';framePhoneFlight();}\n  });\n  new MutationObserver(()=>{\n    placeFlightControls();\n    if(flying){phoneFlightSize='';framePhoneFlight();}\n  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-detail']});\n  for(const fold of document.querySelectorAll('.scenario-fold,.brief-fold,.phone-more')){\n    fold.addEventListener('toggle',()=>{if(!phoneDesk.matches&&!fold.open)fold.open=true});\n",
      "  }\n  syncDeskFolds();\n  phoneDesk.addEventListener('change',syncDeskFolds);\n  for(const fold of document.querySelectorAll('.scenario-fold,.brief-fold,.phone-more')){\n    fold.addEventListener('toggle',()=>{if(!phoneDesk.matches&&!fold.open)fold.open=true});\n"
    ]
  ],
  "ui.css": [
    [
      "    top: auto; bottom: 8px; left: 8px; max-width: calc(100% - 16px);\n  }\n  /* In flight only: give the chart the flight card's spare height, and keep Pause / Skip off the route. */\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .desk {\n    align-self: stretch; width: auto;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .desk .panel-title {\n    padding: 2px 8px 1px; gap: 6px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .desk .panel-title h2 {\n    font-size: 1rem; line-height: 1.15;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #capacity {\n    max-width: 46%; font-size: .72rem; line-height: 1.15;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .flight-tracker {\n    padding: 1px 8px 4px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .flight-head {\n    min-height: 0; gap: 4px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .flight-head strong {\n    font-size: .9rem; line-height: 1.25;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #flight-progress {\n    height: 8px; margin: 3px 0;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #flight-itinerary {\n    margin: 0; font-size: .8rem; line-height: 1.25;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .replay {\n    padding: 0 6px 2px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] .replay button {\n    min-height: 32px; padding: 2px 4px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #flight-controls {\n    position: static; inset: auto; z-index: auto; display: flex; gap: 6px; width: auto; margin: 6px 0 2px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #flight-controls button {\n    flex: 1 1 0; min-height: 40px; padding: 6px 8px; text-align: center;\n    background: #183f37; color: #fffde8; border: 1px solid #668376; border-radius: 6px;\n  }\n  html[data-detail=\"simple\"]:not([data-page=\"explorer\"]):not(.lesson-map) .console[data-airborne=true] #flight-controls button:hover:enabled {\n    background: #315b50;\n  }\n}\n",
      "    top: auto; bottom: 8px; left: 8px; max-width: calc(100% - 16px);\n  }\n}\n"
    ]
  ]
};
module.exports=(name,source)=>{
  let text=source.toString();
  for(const [current,previous] of changes[name]){
    assert.equal(text.split(current).length,2,'Expected one exact historical hunk for '+name);
    text=text.replace(current,previous);
  }
  return text;
};
