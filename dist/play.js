(() => {
  'use strict';
  const H=Harbour, $=id=>document.getElementById(id), cash=n=>(n<0?'−':'')+'HK$'+Math.abs(n);
  const saveKey='harbour.dispatch.network.v1';
  const query=new URLSearchParams(window.location?.search);
  if (document.documentElement.hasAttribute?.('data-repulse-stage')) {
    query.set('peakShow','1');
    query.set('place','outdoor-repulse-bay');
  }
  const explorer=document.documentElement.dataset?.page==='explorer'||query.get('explore')==='1';
  const showStage=!explorer&&window.parent!==window&&(query.get('showStage')==='1'||document.documentElement.hasAttribute?.('data-show-stage'));
  /* peak-show-orbit */const peakShow=!explorer&&query.get('peakShow')==='1'&&window.parent!==window;
  /* /peak-show-orbit */const targetPlace=showStage?'study-show-2':query.get('place');
  const yearMap=!explorer&&window.parent!==window&&targetPlace==='rescue-year'&&query.get('lessonMap')==='1';
  const lessonMap=showStage||yearMap||!explorer&&query.get('lessonMap')==='1' && HarbourStudies.modes.some(mode=>
    mode.options.some((_,i)=>targetPlace==='study-'+mode.key+'-'+i));
  const livePier=lessonMap&&targetPlace==='study-flight-0'&&query.get('airTaxi')==='1'&&window.parent!==window;
  if(lessonMap)document.documentElement.classList.add('lesson-map');
  if(showStage)document.documentElement.classList.add('show-stage-map');
  const parentOrigin=window.origin||window.location?.origin;
  // A local srcdoc stage can see file:// or an opaque origin. Only the
  // actual parent may control it, and network pages require an exact match.
  const localStage=(showStage||peakShow)&&(parentOrigin==='file://'||parentOrigin==='null');
  const stageOrigin=localStage||parentOrigin==='null'?'*':parentOrigin;
  function fromShowParent(event){
    if(event.source!==window.parent)return false;
    if(localStage)return event.origin==='null'||event.origin==='file://';
    return event.origin===parentOrigin;
  }
  function reportStage(available){
    if(showStage)window.parent.postMessage({
      type:'harbour-show-display',available,viewpoints:Object.keys(HarbourStudies.showStations)
    },stageOrigin);
  }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let book={mode:H.progression[0],story:H.progression[0],challenge:null,actions:{},best:{},camera:'follow'};
  try{
    const old=lessonMap||explorer?null:JSON.parse(localStorage.getItem(saveKey));
    if(old && Object.hasOwn(H.levels,old.mode)){
      const seed=old.challenge?.seed;
      const challenge=Number.isInteger(seed)&&seed>=1&&seed<=0xffffff?{seed,best:Number.isFinite(old.challenge.best)?old.challenge.best:null}:null;
      const story=H.progression.includes(old.mode)?old.mode:H.progression.includes(old.story)?old.story:'practice';
      book={mode:old.mode==='challenge'&&!challenge?story:old.mode,story,challenge,actions:{...old.actions},best:{...old.best},camera:old.camera==='wide'?'wide':'follow'};
      if(!challenge)delete book.actions.challenge;
    }
  }catch{}
  let mode=book.mode, state, actions, animation=0, flying=false, activeFlight=null, lastMessage='';
  let ground=null;
  let targetSeed,profitTarget;
  const homeView={x:FlightView.base[0],y:FlightView.base[1],zoom:3};
  const overviewTilt=50;
  const map={...homeView,angle:0,tilt:overviewTilt,onboard:null};
  function phoneSimpleDesk(){
    return document.documentElement.dataset.detail==='simple'&&matchMedia('(max-width:700px)').matches;
  }
  let phoneCoastLock=true, phoneCoastSize='';
  let phoneFlightLock=true, phoneFlightSize='';
  const gimbal={yaw:0,pitch:4,zoom:1};
  const scene=$('scene'),world=$('flight-world');
  const liveRescue=lessonMap&&targetPlace==='study-trail-0'&&query.get('rescue')==='1'&&window.parent!==window;
  const lessonOverlay=livePier?HarbourStudies.createAirTaxiMap(scene,redrawLesson,reducedMotion):
    liveRescue?HarbourStudies.createRescueMap(scene,redrawLesson):
    yearMap?HarbourStudies.createRescueMap(scene,redrawLesson,view=>{
      Object.assign(places[targetPlace],view);
      focusPlace(targetPlace);
    }):null;
  const transit=HarbourTransitGuide.init($('place-select'),focusPlace);
  const airportView=createAirportView(scene);
  const parkGuide=HarbourUrbanParks.makeGuide($('urban-park-guide'),$('park-picker'),$('park-stop'),$('park-visitor'),focusPlace);
  const marineView=createMarineView(scene,$('place-select'),focusPlace);
  const sightGuide=createSightGuide(scene,$('place-select'),focusPlace);
  const mapObjects={draw(seconds){airportView.draw(seconds);marineView.draw(seconds);sightGuide.draw(seconds)}};
  let tickTrainView=()=>{};
  const railView=createRailView($('rail-traffic'),$('rail-status'),seconds=>{transit.tick(seconds);tickTrainView(seconds)});
  const scenery=HarbourTraffic.attach(scene,$('road-traffic'),$('scenery-motion'),reducedMotion,railView,mapObjects,!lessonMap);
  const campuses=createCampusGuide(scene,focusPlace);
  const updateChartSurface=HarbourOutdoors.init($('outdoor-map'),$('place-select'),HarbourSights.labels);
  const mtr=HarbourMtr.init($('place-select'),focusPlace);
  const highways=HarbourHighways.init($('place-select'),focusPlace);
  const tunnelGuide=HarbourTunnelGuide.init($('place-select'),$('tunnel-guide'),$('tunnel-stop'),$('tunnel-source'),focusPlace);
  const westernOverlay=HarbourWesternCrossing.overlay($('western-crossing-overlay'));
  const tunnelOverlay=HarbourTunnelGuide.overlay($('tunnel-overlay'));
  highways.drawCrossing=(guide,...frame)=>{
    westernOverlay(guide===true,...frame);
    tunnelOverlay(typeof guide==='string'?guide:null,...frame);
  };
  const places={
    ...Object.fromEntries(Object.entries(HarbourAirport.events).map(([key,event])=>[
      'airport-'+key,{airport:true,airportEvent:key,name:event.name,x:50+event.point[0]/87,y:50+event.point[1]/58,
        zoom:3.1,detailZoom:8,bearing:347,tilt:60,detail:''}])),
    ...HarbourSights.places,
    ...HarbourMarine.places,
    ...HarbourTransitGuide.places,
    ...HarbourHighways.places,
    ...HarbourTunnelGuide.places,
    ...HarbourMtr.places,
    ...HarbourOutdoors.places,
    ...HarbourCampuses.places,
    ...CUHKGuide.places,...CityTour.places,...BUTour.places,...GreensTour.places,'north-district-park-artificial-lake':{...HarbourOutdoors.places['north-district-park-artificial-lake'],chartOnly:false,detail:GreensTour.all['north-district-park-artificial-lake'].detail},...MuseumTour.places,...BaytechTour.places,...TechTour.places,...HKSYUTour.places,...HSUHKTour.places,...EdUHKTour.places,...HKMUTour.places,...LUTour.places,...HKUTour.places,...USTTour.places,
    ...PolyUGuide.places,
    cityOne:{x:50-113/87,y:50+5385/58,zoom:8,detailZoom:5,name:'City One Shatin',detail:'Look for the rows of cross-shaped residential towers beside the Shing Mun River.'},
    royalAscot:{x:50-187/87,y:50+3779/58,zoom:8,detailZoom:6,name:'Royal Ascot',detail:'The towers rise from a long podium beside the East Rail tracks in Fo Tan.'},
    racecourse:HarbourSights.places['sha-tin-racecourse'],
    'outdoor-happy-valley':HarbourSights.places['happy-valley-racecourse'],
    summit:{x:-44.564,y:97.874,zoom:2,name:'Tai Mo Shan',detail:'Tai Mo Shan rises west of Sha Tin and north of Tsuen Wan.'},
    village:{x:85.607,y:-24.311,zoom:4.2,detailZoom:5.4,bearing:168,tilt:48,name:'Tai Mei Tuk',detail:'Tai Mei Tuk sits on the northeastern shore of Tolo Harbour, with the village, recreation grounds and piers beside Plover Cove.'},
    highway:{x:42.95,y:47.69,zoom:4,name:'Tolo Highway',detail:'Follow the red and blue cars around the bend. The two carriageways carry traffic in opposite directions. Look for the longer gold buses.'},
    egg:{x:57.97,y:66.59,name:'Golden Egg',detail:'The gold-coloured Charles K. Kao Auditorium marks the Science Park campus beside your home pad.'},
    lookout:{x:21.06,y:21.31,zoom:8,detailZoom:8,bearing:150,tilt:55,name:'Spiral Lookout',detail:'The Lookout Tower stands in Tai Po Waterfront Park, beside the picnic handoff.'},
    island:{x:19.63,y:29.57,zoom:8,detailZoom:7.2,bearing:210,tilt:52,name:'Island House',detail:'Island House Conservation Studies Centre stands in Yuen Chau Tsai Park, on the former islet beside the picnic shore.'},
    park:{x:80.89,y:65.84,zoom:6,detailZoom:5.6,bearing:200,tilt:48,name:'Ma On Shan Park',detail:'Paths cross Ma On Shan Park above the promenade. Surveyed roofs fill the town between Heng On and Wu Kai Sha.'},
    picnic:{x:21.81,y:21.65,zoom:7,detailZoom:6.4,bearing:140,tilt:50,name:'Tai Po picnic handoff',detail:'The picnic handoff is on Tai Po Waterfront Park, beside the lookout tower.'},
    promenade:{x:72.01,y:83.31,zoom:7,detailZoom:6.2,bearing:250,tilt:48,name:'Ma On Shan Promenade',detail:'The lunch handoff is on Ma On Shan Promenade, south of the park.'},
    university:{...HarbourMtr.places.university,...HarbourRail.place('east','University','Watch East Rail trains pull into the curve beside the university. Follow the blue tracks north along the harbour.')},
    market:{...HarbourMtr.places.market,...HarbourRail.place('east','Tai Po Market','Watch the nine-car East Rail trains brake for Tai Po Market.')},
    mos:{...HarbourMtr.places.mos,...HarbourRail.place('tuen','Ma On Shan','Follow the viaduct along the eastern shore to watch trains approach Ma On Shan.')},
    wks:{...HarbourMtr.places.wks,...HarbourRail.place('tuen','Wu Kai Sha','This is the end of the Tuen Ma Line. Watch a train stop, change ends and head back towards Tai Wai.')},
    heng:{...HarbourMtr.places.heng,...HarbourRail.place('tuen','Heng On','Watch eight-car Tuen Ma trains stop at Heng On. Follow the tracks northeast towards Ma On Shan and Wu Kai Sha.')}
  };
  if(yearMap){
    const {x,y,zoom,detailZoom,bearing,tilt}=HarbourStudies.chartPlace('trail',0);
    places[targetPlace]={x,y,zoom,detailZoom,bearing,tilt,name:'',detail:''};
  }
  const peakViewId='peak-harbour-panorama';
  if(explorer){
    // Both existing Central models keep their camera presets and deep links.
    const towers=[
      ['bank-of-china-tower','Bank of China Tower',HarbourCentralTowers.sites.boc,7,165,
        'Follow the diagonal braces up the four triangular shafts to the two masts.'],
      ['hsbc-main-building','HSBC Main Building',HarbourCentralTowers.sites.hsbc,8.2,160,
        'Look for the exposed steel masts and suspension trusses above the open ground-floor plaza.']
    ];
    for(const [id,name,site,detailZoom,bearing,detail] of towers){
      const [east,south]=site.centre;
      places[id]={name,x:50+east/87,y:50+south/58,zoom:8,detailZoom,bearing,tilt:56,lookHeight:site.roof,detail};
    }
    const rankedGroup=document.createElement('optgroup');
    rankedGroup.label='Tallest buildings in Hong Kong';
    for(const [key,id,name,zoom,bearing] of HarbourRankedTowers.guide){
      const {centre:[x,z],height}=HarbourRankedTowers.models[key];
      places[id]={name,x:50+x/87,y:50+z/58,zoom:8,detailZoom:zoom,
        bearing,tilt:56,lookHeight:height,detail:''};
      if(id==='ranked-jardine-house')rankedGroup.append(new Option(places['hsbc-main-building'].name,'hsbc-main-building'));
      rankedGroup.append(new Option(name,id));
    }
    // Keep the existing deep link, with one selectable option for the tower.
    rankedGroup.insertBefore(new Option('Bank of China Tower','bank-of-china-tower'),rankedGroup.children[3]);
    $('place-select').prepend(rankedGroup);
    const tower=HarbourSights.places['the-peak-tower'];
    // Stand at the harbour-facing edge of Sky Terrace 428, just beyond the modelled parapet.
    places[peakViewId]={name:'Victoria Harbour from The Peak',x:tower.x+7/87,y:tower.y-17/58,
      zoom:4,detailZoom:4,bearing:40,tilt:70,terrace:true,
      detail:'Sky Terrace 428 · Look northeast across Central and Victoria Harbour to Kowloon.'};
    $('place-select').prepend(new Option(places[peakViewId].name,peakViewId));
  }
  if(!lessonMap){
    map.regionalLimits=HarbourEstuary.limits;
    // Promote the existing overview options without cloning or replacing bookmark IDs.
    const finderForParks=$('place-select');
    const parkLinks=document.createElement('div');
    parkLinks.id='innovation-guides';
    parkLinks.translate=false;
    parkLinks.style.cssText='flex:1 0 100%;grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 16px';
    const parkRows=[
      ['tech','Hong Kong Science Park','香港科學園','香港科学园'],
      ['baytech','Cyberport','數碼港','数码港']
    ].map(([id,...names])=>{
      const option=finderForParks.querySelector('option[value="'+id+'"]');
      const anchor=document.querySelector('#'+id+'-tour a');
      if(!option||!anchor)return null;
      option.translate=false;
      const link=anchor.cloneNode(false);
      link.style.cssText='color:inherit;display:inline-flex;align-items:center;min-height:36px;text-decoration:underline;text-underline-offset:3px;font-weight:600';
      parkLinks.append(link);
      return {option,link,names};
    }).filter(Boolean);
    finderForParks.firstElementChild.after(...parkRows.map(row=>row.option));
    finderForParks.parentNode.append(parkLinks);
    function updateParkLinks(){
      const lang=document.documentElement.lang;
      const i=lang==='zh-HK'?1:lang==='zh-CN'?2:0;
      for(const {option,link,names} of parkRows){
        option.textContent=names[i]+[' · Overview',' · 總覽',' · 总览'][i];
        link.textContent=names[i]+[' visitor guide','遊覽指南','游览指南'][i];
      }
    }
    updateParkLinks();
    new MutationObserver(updateParkLinks).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    HarbourEstuary.addPlaces($('place-select'),places);
  }
  if(!explorer){
    HarbourWhatIf.init({scene, select:$('place-select'), places, remember:!lessonMap, onChange:()=>paintMap()});
    HarbourStudies.init(places,focusPlace,()=>{paintMap();marineView.draw(scenery.time())},()=>chooseDisplay('3d'),livePier);
  }
  let selectedPlace=null,lastTrainPaint=-Infinity;
  tickTrainView=seconds=>{
    if(!selectedPlace?.trainSubject||map.onboard||seconds-lastTrainPaint<(in3D?1:.08))return;
    const subject=selectedPlace.trainSubject(seconds);
    if(!subject)return;
    lastTrainPaint=seconds;
    selectedPlace.x=map.x=50+subject.x/87;selectedPlace.y=map.y=50+subject.z/58;
    paintMap();
  };
  const closeMapDetail=()=>!!(selectedPlace?.urbanPark||selectedPlace?.stadium||selectedPlace?.recreationSite||selectedPlace?.trainMode||selectedPlace?.tramGuide||(selectedPlace?.transit&&selectedPlace?.mode==='tram'));
  let mapPose={x:FlightView.base[0],y:FlightView.base[1],lift:0,zoom:1},mapFollow=0;
  let frameView;
  let in3D=false,orbit=null,requestId=0,pendingTerrain=null;
  let requestedDisplay=null,chartOnlyReturn=null;
  let dragTool=showStage/* peak-show-orbit */||peakShow/* /peak-show-orbit */?'orbit':'pan',terrainHeading=0;
  let showPreset=null,showViewpoint=null,freeView=false;
  /* peak-show-orbit */
  let peakPreset=null,peakFree=false;
  function peakShowPresets(){
    // Mapped water just south of Repulse Bay beach, same point as the lamp origin.
    const east=-900,south=22052,x=50+east/87,y=50+south/58,bearing=175;
    const showTilt=80-.2*160/Math.PI,showZoom=153/20;
    return {
      lookup:{x,y,angle:bearing,tilt:80,zoom:showZoom,lookUp:true},
      show:{x,y,angle:bearing,tilt:showTilt,zoom:showZoom},
      beach:{x,y,angle:bearing,tilt:showTilt,zoom:4.6},
      bay:{x,y,angle:bearing,tilt:70,zoom:showZoom}
    };
  }
  function writePeakPreset(key){
    const preset=peakShowPresets()[key];
    if(!preset)return false;
    Object.assign(map,preset,{peakCamera:key,peakLookUp:!!preset.lookUp,
      peakShore:preset.lookUp?null:{tilt:preset.tilt,zoom:preset.zoom}});
    terrainHeading=preset.angle;
    peakPreset={x:preset.x,y:preset.y,angle:preset.angle,tilt:preset.tilt,zoom:preset.zoom};
    peakFree=false;
    return true;
  }
  /* /peak-show-orbit */const stage=$('map-stage'),cameraDialog=$('camera-dialog');
  const mapKeys=$('map-keys').textContent;
  const preferenceKey='harbour.map.display';
  function syncFinderName(){
    const name=$('finder-name');
    if(name)name.textContent=$('place-select').selectedOptions[0]?.label||'';
  }
  function describeMap(){
    if(explorer){
      syncFinderName();
      const view=map.onboard?'First person':in3D?'3D terrain':'2D map';
      scene.setAttribute('aria-label',view+' · '+(selectedPlace?.name||'Hong Kong'));
      return;
    }
    const stops=H.levels[mode].routes.map(key=>H.routes[key].place).join(' and ');
    const viewName=map.onboard?'First-person drone camera':in3D?'3D terrain':'North-up 2D map';
    scene.setAttribute('aria-label',selectedPlace&&!map.onboard?viewName+' · '+selectedPlace.name:viewName+' from Hong Kong Science Park to '+stops);
  }
  function stockParkOrbit(external){
    if(!external||!selectedPlace||typeof HarbourTerritoryDetail==='undefined')return null;
    const parkName=selectedPlace===places['outdoor-ma-on-shan-country-park']?'Ma On Shan Country Park':
      selectedPlace===places['outdoor-lam-tsuen-country-park']?'Lam Tsuen Country Park':
      selectedPlace===places['outdoor-shek-o-country-park']?'Shek O Country Park':
      selectedPlace===places['outdoor-clear-water-bay-country-park']?'Clear Water Bay Country Park':
      selectedPlace===places['outdoor-sai-kung-west-country-park-(wan-tsai-extension)']?'Sai Kung West Country Park (Wan Tsai Extension)':
      selectedPlace===places['outdoor-tai-mo-shan-country-park']?'Tai Mo Shan Country Park':
      selectedPlace===places['outdoor-aberdeen-country-park']?'Aberdeen Country Park':null;
    if(!parkName)return null;
    const preset=HarbourTerritoryDetail.places.find(p=>p.name===parkName)?.orbitView;
    if(!preset)return null;
    const [east,south]=preset.point;
    return {x:50+east/87,y:50+south/58,zoom:preset.zoom,angle:preset.bearing,tilt:preset.tilt};
  }
  function display3D(on,note,first=false){
    requestedDisplay=null;
    const previousParkFrame=stockParkOrbit(in3D&&!map.onboard);
    const nextParkFrame=stockParkOrbit(on&&!first);
    if(!!previousParkFrame!==!!nextParkFrame){
      // Exchange stock chart/first-person and external viewpoints only at the preset.
      // Preserve a visitor's pan, zoom and rotation, including the saved chart heading.
      const from=previousParkFrame||selectedPlace,to=nextParkFrame||selectedPlace;
      const fromZoom=previousParkFrame?.zoom??(in3D?selectedPlace.detailZoom:selectedPlace.zoom);
      const fromAngle=previousParkFrame?.angle??selectedPlace.bearing;
      const heading=in3D?map.angle:terrainHeading;
      if(map.x===from.x&&map.y===from.y&&map.zoom===fromZoom
          &&map.tilt===from.tilt&&(heading-fromAngle)%360===0){
        const angle=nextParkFrame?.angle??selectedPlace.bearing;
        Object.assign(map,{x:to.x,y:to.y,zoom:nextParkFrame?.zoom??(on?selectedPlace.detailZoom:selectedPlace.zoom),
          angle,tilt:to.tilt});
        terrainHeading=angle;
      }
    }
    if(in3D!==on&&selectedPlace?.bearing!==undefined&&map.x===selectedPlace.x&&map.y===selectedPlace.y
      &&map.zoom===(in3D?selectedPlace.detailZoom:selectedPlace.zoom)){
      map.zoom=on?selectedPlace.detailZoom:selectedPlace.zoom;
    }
    if(in3D&&!on)terrainHeading=map.angle;
    if(!in3D&&on)map.angle=terrainHeading;
    if(on)updateChartSurface(null);
    in3D=on;scene.dataset.orbit=String(on);
    map.onboard=first&&on?gimbal:null;
    scene.dataset.onboard=String(!!map.onboard);
    if(!on){
      map.zoom=Math.min(map.zoom,closeMapDetail()?FlightView.maxParkChartZoom:FlightView.maxChartZoom);map.angle=0;
      if(cameraDialog.open)cameraDialog.close();
    }
    $('view-3d').setAttribute('aria-pressed',String(on&&!first));$('view-2d').setAttribute('aria-pressed',String(!on));
    $('view-first').setAttribute('aria-pressed',String(!!map.onboard));
    for(const id of ['map-north','camera-controls-toggle','drag-tools','orbit-tools'])$(id).hidden=!on||first;
    $('map-expand').hidden=!on;$('pilot-bearing').hidden=!map.onboard;
    $('map-reset').textContent=first?'Look ahead':'Reset view';
    $('map-reset').title=lessonMap?'Return to the selected study view':first?'Centre the lens on the flight direction':'Return to the Science Park home pad';
    $('map-keys').textContent=lessonMap?'Use the arrows to pan, plus and minus to zoom, or Home to return to this study.':first?'Use the arrow keys or drag to look around from the drone. Press plus or minus to zoom the lens, or Home to look ahead. Select 3D terrain to return to the external camera.':mapKeys;
    if(explorer){
      $('map-reset').title=first?'Look ahead':'Show all Hong Kong';
      $('map-keys').textContent=first?'Drag or use the arrow keys to look around. Scroll or pinch to zoom the lens.':'Use the arrow keys to pan, plus and minus to zoom, or Home to see all Hong Kong.';
    }
    scenery.setOrbit(on);showCameraChoice();
    showDragTool();
    $('map-left').disabled=$('map-right').disabled=!on;
    $('map-view-note').textContent=note||(first?'Onboard camera':on?'Orbit the harbour':'North-up · low graphics');
    if(explorer&&first)$('map-view-note').textContent='First person';
    if(on)world.style.transform='none';
    else if(orbit)for(const pin of world.querySelectorAll('.pin, .pad-queue')){
      for(const key of ['left','top','visibility'])pin.style.removeProperty(key);
    }
    if(selectedPlace&&!on)positionPlace();
    describeMap();updateMap();orbit?.activate(on);
    reportStage(on);
  }
  function lostContext(){
    requestId++;display3D(false,'2D map · 3D graphics unavailable');
    $('view-3d').disabled=$('view-first').disabled=true;
  }
  async function chooseDisplay(value,remember=true,automatic=false){
    const id=++requestId;
    requestedDisplay=value;
    if(remember&&selectedPlace?.chartOnly)chartOnlyReturn=null;
    if(remember&&!lessonMap)try{localStorage.setItem(preferenceKey,value)}catch{}
    if(value==='2d'){display3D(false);return}
    if(orbit){display3D(true,null,value==='first');return}
    try{
      const canvas=$('harbour-orbit');
      let gl=canvas.getContext?.('webgl',{alpha:true,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:automatic});
      if(!gl&&showStage)gl=canvas.getContext?.('webgl',{alpha:true,antialias:false});
      if(!gl){
        if(remember)lostContext();
        else display3D(false,selectedPlace?.terrace?'2D map · 3D graphics unavailable':'North-up · low graphics');
        return;
      }
      $('map-view-note').textContent='Loading terrain…';
      if(!pendingTerrain){
        const embedded=$('offline-terrain').textContent.trim();
        pendingTerrain=embedded?Promise.resolve(JSON.parse(embedded)):fetch($('offline-terrain').dataset.src).then(response=>{
          if(!response.ok)throw Error('Terrain unavailable');
          return response.json();
        });
      }
      const data=await pendingTerrain;
      if(id!==requestId)return;
      async function imageFrom(src){
        const image=new Image();image.src=src;await image.decode();return image;
      }
      const [surface,streetInk,photos,canopy,shade,sky]=await Promise.all([
        imageFrom(data.surface),imageFrom(data.roads.ink),
        data.campusPhotos&&imageFrom(data.campusPhotos.image).catch(()=>null),
        data.woodlandTile&&imageFrom(data.woodlandTile).catch(()=>null),
        data.cityShade&&imageFrom(data.cityShade.image).catch(()=>null),
        imageFrom('harbour-sky.webp').catch(()=>null)
      ]);
      if(id!==requestId)return;
      const northern=$('northern-art');
      await northern.decode();
      if(id!==requestId)return;
      orbit=window.createHarbourOrbit(canvas,gl,data,{surface,streetInk,photos,canopy,shade,sky,northern,estuary:!lessonMap&&HarbourEstuary},lostContext,scenery,campuses,mtr,highways,transit,airportView,marineView,sightGuide,showPlaceHeight,lessonOverlay);
      display3D(true,null,value==='first');
    }catch{
      if(id!==requestId)return;
      pendingTerrain=null;display3D(false,'2D map · terrain could not load');
    }
  }
  $('view-2d').onclick=()=>chooseDisplay('2d');
  $('view-3d').onclick=()=>chooseDisplay('3d');
  $('view-first').onclick=()=>chooseDisplay('first');
  function dealBook(){
    let seed;
    do {seed=1+Math.floor(Math.random()*0xffffff)} while(seed===book.challenge?.seed);
    book.challenge={seed,best:null};
    book.actions.challenge=[];
  }
  function save(){if(!lessonMap&&!explorer)try{localStorage.setItem(saveKey,JSON.stringify(book))}catch{}}
  function showCameraChoice(){
    if(explorer)return;
    $('camera-follow').setAttribute('aria-pressed',String(!map.onboard&&book.camera==='follow'));
    $('camera-wide').setAttribute('aria-pressed',String(!map.onboard&&book.camera==='wide'));
  }
  function setCamera(choice){
    if(map.onboard)chooseDisplay('3d');
    if(choice==='follow'&&selectedPlace)clearPlace();
    book.camera=choice;showCameraChoice();save();
    if(!flying)mapFollow=Number(choice==='follow');
    paintMap();
  }
  function loadLocalBuildings(x,y,margin){
    HarbourOutdoors.loadDistrictsNear((x-50)*87,(y-50)*58,margin,paintMap);
    $('district-error').hidden=!(selectedPlace?.bearing!==undefined&&HarbourOutdoors.districtUnavailable);
  }
  function redrawLesson(){
    if(in3D)orbit.invalidate();
    else lessonOverlay.chart(frameView);
  }
  function paintMap(){
    $('district-error').hidden=true;
    const margin=(in3D?7500:9000)/map.zoom;
    const showRegion=map.regionalLimits&&HarbourEstuary.nearEdge((map.x-50)*87,(map.y-50)*58,margin);
    $('estuary-error').hidden=!(showRegion&&HarbourEstuary.unavailable);
    if(showRegion)HarbourEstuary.ensure(world,paintMap);
    scene.dataset.territoryScale=String(!map.onboard&&map.zoom<=.2);
    if(in3D){
      if(showStage&&showPreset){
        const free=Math.abs(((map.angle-showPreset.angle)%360+540)%360-180)>.001 ||
          ['x','y','tilt','zoom'].some(key=>Math.abs(map[key]-showPreset[key])>.00001);
        if(free!==freeView){
          freeView=free;
          window.parent.postMessage({type:'harbour-show-navigation',free},stageOrigin);
        }
      }
      /* peak-show-orbit */if(peakShow&&HarbourStudies.performanceFrame?.place==='peak'){
        if(!map.peakCamera)writePeakPreset('lookup');
        if(peakPreset){
          const away=Math.abs(((map.angle-peakPreset.angle)%360+540)%360-180)>.001||
            ['x','y','tilt','zoom'].some(key=>Math.abs(map[key]-peakPreset[key])>.00001);
          map.peakLookUp=!away&&!!peakShowPresets()[map.peakCamera]?.lookUp;
          map.peakFramed=!away;
          if(away!==peakFree){
            peakFree=away;
            window.parent.postMessage({type:'peak-show-navigation',free:away,viewpoint:away?null:map.peakCamera},stageOrigin);
          }
        }
      }
      /* /peak-show-orbit */if(map.onboard)loadLocalBuildings(explorer?map.x:mapPose.x,explorer?map.y:mapPose.y,1600);
      else if(map.zoom>=.5)
        loadLocalBuildings(map.x,map.y,5000/map.zoom);
      orbit.set(map,mapPose,mapFollow,explorer?[]:H.levels[mode].routes,selectedPlace);
      return;
    }
    const w=Math.max(1,scene.clientWidth),h=Math.max(1,scene.clientHeight);
    frameView=FlightView.mapCamera(mapPose,mapFollow,map,w,h,HarbourOutdoors.extensionFrame);
    const {x,y,scale,worldWidth,worldHeight,project,pixelsPerMetre,halfEast,halfSouth}=frameView;
    updateChartSurface(frameView);
    lessonOverlay?.chart(frameView);
    airportView.setChart(frameView);marineView.setChart(frameView);sightGuide.setChart(frameView);
    sightGuide.layoutCable(w,h,project);
    if(selectedPlace?.sight)sightGuide.layout(w,h,project);
    if(!scenery.playing())sightGuide.draw(scenery.time());
    if(!scenery.playing())marineView.draw(scenery.time());
    if(selectedPlace?.crossingOverview){
      highways.drawCrossing(selectedPlace.crossingOverview,['chart',x,y,scale,map.angle,w,h].join(),w,h,([east,south])=>project(east,south));
    }else highways.drawCrossing(false);
    if(selectedPlace?.transit||selectedPlace?.rail||selectedPlace?.highway){
      const guide=selectedPlace.transit?transit:selectedPlace.rail?mtr:highways;
      guide.draw(['chart',x,y,scale,map.angle,w,h,document.documentElement.lang].join(),w,h,([east,south])=>project(east,south));
      if(selectedPlace.transit)transit.tick(scenery.time());
    }
    world.style.setProperty('--world-width',worldWidth+'px');
    world.style.setProperty('--world-height',worldHeight+'px');
    world.style.transform='translate('+w/2+'px, '+h/2+'px) rotate('+map.angle+'deg) scale('+scale+') translate('+(-x)+'%, '+(-y)+'%)';
    const metresPerPixel=1/pixelsPerMetre;
    scene.style.setProperty('--outdoor-unit',String(metresPerPixel));
    scene.dataset.peakLabels=String(metresPerPixel<13);
    if(!explorer||map.labels)HarbourOutdoors.layoutLabels(frameView,selectedPlace?.sight||scene.dataset.northPlace);
    const showBuildings=metresPerPixel<7||(!mapFollow&&selectedPlace?.bearing!==undefined&&map.zoom>=1.25);
    const showRoads=showBuildings||frameView.scale>=1.2;
    scene.dataset.roadDetail=String(showRoads);
    scenery.setChartZoom(frameView,selectedPlace?.road,showRoads);
    if(showRoads)HarbourHighways.drawChart();
    scene.dataset.buildings=String(showBuildings);
    if(showBuildings){
      loadLocalBuildings(x,y,Math.max(halfEast,halfSouth));
      HarbourOutdoors.drawBuildings($('building-map'));
      HarbourOutdoors.drawDistrictChart();
    }
    const rulerMetres=metresPerPixel<2.8?200:metresPerPixel<6?500:metresPerPixel<40?1000:metresPerPixel<150?5000:10000;
    scene.style.setProperty('--ruler-width',(rulerMetres*pixelsPerMetre)+'px');
    $('ruler-label').textContent=rulerMetres>=1000?(rulerMetres/1000)+' km':rulerMetres+' m';
    campuses.layout((x,y)=>{
      const [px,py]=project((x-50)*87,(y-50)*58);
      return [px*100/w,py*100/h];
    },explorer?[]:H.levels[mode].routes);
    world.style.setProperty?.('--pin-turn',(-map.angle)+'deg');
    world.style.setProperty?.('--pin-scale',String(1/frameView.baseScale));
  }
  function updateMap(){
    paintMap();
    const heading=(Math.round(map.angle)%360+360)%360,tilt=Math.round(map.tilt);
    $('map-horizon').setAttribute('aria-pressed',String(map.tilt===80));
    $('map-overhead').setAttribute('aria-pressed',String(map.tilt===0));
    $('map-tilt').value=tilt;
    $('map-tilt').setAttribute('aria-valuetext',tilt+' degrees from top-down');
    $('tilt-angle').textContent=tilt+'°';
    if(!in3D&&book.camera==='wide'){map.x=frameView.x;map.y=frameView.y}
    const zoom=map.onboard?gimbal.zoom:map.zoom;
    $('map-zoom').textContent=Math.round(zoom*100)+'%';
    $('map-angle').textContent=heading+'°';
    $('map-out').disabled=map.onboard?zoom<=1:zoom<=FlightView.overviewZoom;
    $('map-in').disabled=map.onboard?zoom>=3:zoom===FlightView.nextZoom(zoom,1,in3D,showStage||selectedPlace?.sight||selectedPlace?.waterfront||closeMapDetail(),closeMapDetail());
    $('map-feedback').textContent='Zoom '+Math.round(zoom*100)+' percent.'+(map.onboard?' First person.':in3D?' Heading '+heading+' degrees. Tilt '+tilt+' degrees.':'');
  }
  function adjustMap(zoomStep){
    phoneCoastLock=false;phoneFlightLock=false;
    if(map.onboard){zoomLens(gimbal.zoom+.25*zoomStep);return}
    map.zoom=FlightView.nextZoom(map.zoom,zoomStep,in3D,showStage||selectedPlace?.sight||selectedPlace?.waterfront||closeMapDetail(),closeMapDetail());
    updateMap();
  }
  function limitZoom(value){
    return Math.max(FlightView.overviewZoom,Math.min(in3D?(showStage||selectedPlace?.sight||closeMapDetail()?FlightView.maxLandmarkZoom:FlightView.maxTerrainZoom):(closeMapDetail()?FlightView.maxParkChartZoom:FlightView.maxChartZoom),value));
  }
  function exploreHere(){
    if(map.onboard)chooseDisplay('3d');
    if(book.camera==='wide'&&!mapFollow)return;
    const centre=in3D?orbit.focus():{x:frameView.x,y:frameView.y,zoom:map.zoom+frameView.scale-frameView.baseScale};
    Object.assign(map,centre,{zoom:limitZoom(centre.zoom)});
    mapFollow=0;setCamera('wide');
  }
  function zoomBy(ratio,point){
    phoneCoastLock=false;phoneFlightLock=false;
    if(map.onboard){zoomLens(gimbal.zoom*ratio);return}
    exploreHere();
    const zoom=limitZoom(map.zoom*ratio);
    if(zoom===map.zoom)return;
    if(!in3D){
      // Keep the ground beneath the cursor or the pinch centre stationary.
      const rect=scene.getBoundingClientRect();
      const x=100*((point.x-rect.left)/rect.width-.5),y=100*((point.y-rect.top)/rect.height-.5);
      const anchor=FlightView.panBy(frameView,-x,-y);
      const next=FlightView.mapCamera(mapPose,0,{...map,zoom},frameView.width,frameView.height,HarbourOutdoors.extensionFrame);
      const offset=FlightView.panBy(next,x,y);
      map.x=anchor.x+offset.x-next.x;map.y=anchor.y+offset.y-next.y;
    }
    map.zoom=zoom;updateMap();
  }
  function phoneRouteFrame(points){
    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    // Same fit as Show full route, with room for the shore labels. Looser than Show full route: labels hang past their pads.
    const span=Math.max((x1-x0)*87,(y1-y0)*58*width/height);
    const frameMetres=8700*width/Math.min(width,height*1.5);
    return {x:(x0+x1)/2,y:(y0+y1)/2,width,height,zoom:limitZoom(.58*frameMetres/span)};
  }
  function framePhoneCoast(){
    /* peak-show-orbit */if(peakShow)return;
    /* /peak-show-orbit */if(!phoneCoastLock||!phoneSimpleDesk()||flying||map.onboard)return;
    // Do not replace the selected surveyed temple with the default phone coast frame.
    if(scene.dataset.northPlace==='wan-chai-yuk-hui-temple')return;
    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;
    if(scene.dataset.northPlace==='blue-house-wan-chai')return;
    if(height<80){requestAnimationFrame(framePhoneCoast);return}
    const size=width+'x'+height;
    if(size===phoneCoastSize)return;
    phoneCoastSize=size;
    const points=[FlightView.base,...H.levels[mode].routes.flatMap(key=>[FlightView.bends[key],H.routes[key].point])];
    const frame=phoneRouteFrame(points);
    terrainHeading=0;mapFollow=0;
    Object.assign(map,{x:frame.x,y:frame.y,angle:0,tilt:overviewTilt,zoom:frame.zoom});
    updateMap();
  }
  function framePhoneFlight(){
    // The taller in-flight chart would otherwise keep the short-band zoom and crop toward the drone.
    /* peak-show-orbit */if(peakShow)return;
    /* /peak-show-orbit */if(!phoneFlightLock||!phoneSimpleDesk()||!flying||!activeFlight||map.onboard)return;
    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;
    if(height<80){requestAnimationFrame(framePhoneFlight);return}
    const size=width+'x'+height;
    if(size===phoneFlightSize)return;
    phoneFlightSize=size;
    const key=activeFlight.key;
    const frame=phoneRouteFrame([FlightView.base,FlightView.bends[key],H.routes[key].point]);
    terrainHeading=0;mapFollow=0;
    Object.assign(map,{x:frame.x,y:frame.y,angle:0,tilt:overviewTilt,zoom:frame.zoom});
    updateMap();
  }
  function resetMap(){
    /* peak-show-orbit */if(peakShow){writePeakPreset('lookup');updateMap();return}
    /* /peak-show-orbit */if(lessonMap){focusPlace(scene.dataset.northPlace||targetPlace);return}
    if(map.onboard){Object.assign(gimbal,{yaw:0,pitch:selectedPlace?.terrace?5:4,zoom:1});updateMap();return}
    if(explorer){focusPlace('hong-kong');return}
    clearPlace();
    terrainHeading=0;
    if(phoneSimpleDesk()){
      phoneCoastLock=true;phoneCoastSize='';
      phoneFlightLock=true;phoneFlightSize='';
      if(flying)framePhoneFlight();else framePhoneCoast();
      mapFollow=0;setCamera('wide');return;
    }
    Object.assign(map,homeView,{angle:0,tilt:overviewTilt});
    mapFollow=0;setCamera('wide');updateMap();
  }
  function clearPlace(){
    const previous=selectedPlace;
    HarbourStudies.select(null);
    tunnelGuide(null);parkGuide(null);sightGuide.select(null);airportView.select(null,scenery.time());marineView.select(null,scenery.time());
    HarbourRail.select(null);transit.show(null);
    mtr.show(null);
    highways.show(null);
    delete scene.dataset.northPlace;
    selectedPlace=null;$('place-select').value='';campuses.select(null);scenery.selectStation(null);scene.dataset.station='false';scene.dataset.stationEdge='false';
    $('place-marker').hidden=true;$('place-note').hidden=true;
    applyPlaceDisplay(previous);describeMap();
  }
  function positionPlace(){
    const marker=$('place-marker');
    marker.style.left=selectedPlace.x+'%';marker.style.top=selectedPlace.y+'%';
    marker.style.visibility='';
  }
  function showPlaceHeight(){
    if(!selectedPlace||!Number.isFinite(selectedPlace.groundMetres))return;
    const metres=in3D&&orbit?orbit.markerMetres(selectedPlace):selectedPlace.groundMetres;
    const label=$('place-marker').querySelector('span');
    let elevation=label.querySelector('small');
    if(!elevation){elevation=document.createElement('small');label.appendChild(elevation)}
    elevation.textContent='≈ '+metres+' m';
    $('place-note').textContent=selectedPlace.detail+' The ground at the marker is about '+metres+' m above sea level.';
  }
  function applyPlaceDisplay(previous){
    if(selectedPlace?.chartOnly&&previous!==selectedPlace){
      const from3D=in3D||requestedDisplay==='3d'||requestedDisplay==='first';
      // Carry the saved return mode across adjacent 2D-only bookmarks.
      if(from3D||!previous?.chartOnly)chartOnlyReturn=from3D?'3d':null;
      // Initialize chart CSS on deep links and invalidate any pending 3D load.
      if(from3D||scene.dataset.orbit!=='false')chooseDisplay('2d',false);
    }else if(previous?.chartOnly&&!selectedPlace?.chartOnly){
      const mode=chartOnlyReturn;chartOnlyReturn=null;
      if(mode&&!in3D)chooseDisplay(mode,false);
    }
  }
  function focusLinkedPlace(key){
    const buildings=query.getAll('building'),exits=query.getAll('exit');
    const validSelection=buildings.length+exits.length===1;
    focusPlace(key,validSelection?exits[0]:null,validSelection?buildings[0]:null);
  }
  function focusPlace(key,exitRef,buildingName){
    if((livePier||yearMap)&&key!==targetPlace)return;
    if(lessonMap && places[key]?.study!==places[targetPlace].study)return;
    const previous=selectedPlace;
    if(!places[key]?.chartOnly&&(map.onboard||(selectedPlace?.terrace&&!orbit&&key!==peakViewId)))chooseDisplay('3d',false);
    $('place-select').value=key;selectedPlace=places[key]||null;
    if(!selectedPlace){resetMap();return}
    applyPlaceDisplay(previous);
    if(selectedPlace.trainMode){
      const mode=selectedPlace.trainMode;
      let current;
      const trainSubject=seconds=>(current=HarbourRail.watchTrain(mode,seconds,current?.train));
      const p=trainSubject(scenery.time());
      if(p){
        const bearing=((p.angle*180/Math.PI+270)%180)-90;
        selectedPlace={...selectedPlace,x:50+p.x/87,y:50+p.z/58,bearing,trainSubject};
      }
      lastTrainPaint=scenery.time();
    }
    if(selectedPlace.whatIf)HarbourWhatIf.setEnabled(true,false);
    HarbourStudies.select(selectedPlace);
    if(selectedPlace.study)$('place-select').value='study-'+selectedPlace.study+'-0';
    parkGuide(key);tunnelGuide(key);sightGuide.select(selectedPlace);
    if(selectedPlace.sight)$('place-select').value=selectedPlace.sight;
    airportView.select(selectedPlace,scenery.time());marineView.select(selectedPlace,scenery.time());
    if(selectedPlace.airport){
      const closeup=$('airport-closeup');
      closeup.value=Array.from(closeup.options).some(option=>option.value===key)?key:'outdoor-hong-kong-international-airport';
    }
    if(selectedPlace.marine)$('place-select').value='marine-'+selectedPlace.port;
    if(selectedPlace.airportEvent)$('place-select').value='outdoor-hong-kong-international-airport';
    if(selectedPlace.transit)$('place-select').value=HarbourTransitGuide.id(selectedPlace.mode);
    if(selectedPlace.highway)$('place-select').value=HarbourHighways.routeId(selectedPlace.route);
    const railStop=selectedPlace.railStop;
    // Use the canonical station picker values, never translated labels.
    const building=railStop&&buildingName&&!exitRef
      ?HarbourStationAreas.landmarks[railStop]?.find(b=>b.en===buildingName):null;
    const exits=railStop&&exitRef&&!buildingName
      ?HarbourMtr.stations[railStop]?.exits.filter(e=>e[0]===exitRef)||[]:[];
    if(building){
      const [x,z]=building.point;
      const museumView=typeof HarbourSamTungUk==='undefined'?null:HarbourSamTungUk.viewFor(railStop,building);
      selectedPlace={...selectedPlace,x:50+x/87,y:50+z/58,railBuilding:building,name:building.en,
        zoom:8,detailZoom:8,detail:'',station:null,...museumView};
    }else if(exits.length){
      const x=exits.reduce((sum,e)=>sum+e[1],0)/exits.length,z=exits.reduce((sum,e)=>sum+e[2],0)/exits.length;
      selectedPlace={...selectedPlace,x:50+x/87,y:50+z/58,railExit:exitRef,zoom:8,detailZoom:10,
        name:selectedPlace.name+' · Exit '+exitRef};
    }
    const stationLine=selectedPlace.mode||({EAL:'east',TML:'tuen'})[selectedPlace.railLine];
    const code=selectedPlace.transitStop||selectedPlace.railStop;
    if(!building&&!exits.length&&code&&(stationLine==='east'||stationLine==='tuen'))
      selectedPlace={...selectedPlace,station:HarbourRail.stops[code][0]};
    HarbourRail.select(selectedPlace);transit.show(selectedPlace);
    mtr.show(selectedPlace);
    highways.show(selectedPlace);
    scene.dataset.northPlace=key;
    if(explorer){
      const url=new URL(location.href);
      if(key==='hong-kong')url.searchParams.delete('place');
      else url.searchParams.set('place',key);
      url.searchParams.delete('building');
      url.searchParams.delete('exit');
      if(building)url.searchParams.set('building',building.en);
      else if(exits.length)url.searchParams.set('exit',exitRef);
      try{history.replaceState(history.state,'',url)}catch{}
    }
    campuses.select(selectedPlace);scenery.selectStation(selectedPlace.station||null,stationLine);
    scene.dataset.station=String(!!selectedPlace.station);scene.dataset.stationEdge=String(!!selectedPlace.station&&selectedPlace.x>86);
    const marker=$('place-marker');
    const markerLabel=marker.querySelector('span');
    markerLabel.textContent=selectedPlace.name;
    marker.hidden=!!(yearMap||selectedPlace.trainMode||selectedPlace.tunnelGuide||selectedPlace.campus||selectedPlace.overview||selectedPlace.sight||selectedPlace.marine||selectedPlace.waterfront||selectedPlace.airportEvent||selectedPlace.whatIf);
    $('place-note').textContent=selectedPlace.detail;showPlaceHeight();
    $('place-note').hidden=!!(selectedPlace.campus||selectedPlace.sight)||!$('place-note').textContent;
    const zoom=in3D?(selectedPlace.detailZoom||(selectedPlace.campus?6:selectedPlace.zoom)||3):(selectedPlace.zoom||3);
    Object.assign(map,{x:selectedPlace.x,y:selectedPlace.y,zoom});
    if(selectedPlace.overview){map.angle=0;map.tilt=0;terrainHeading=0}
    if(selectedPlace.bearing!==undefined){
      terrainHeading=selectedPlace.bearing;map.angle=in3D?terrainHeading:0;map.tilt=selectedPlace.tilt??66;
    }
    if(showStage){
      showPreset=HarbourStudies.showCameraPreset(selectedPlace.variant,showViewpoint);
      Object.assign(map,showPreset,{showViewpoint});
      terrainHeading=showPreset.angle;
    }
    /* peak-show-orbit */if(peakShow&&peakPreset){Object.assign(map,peakPreset);terrainHeading=peakPreset.angle}
    /* /peak-show-orbit */const parkFrame=stockParkOrbit(in3D&&!map.onboard);
    if(parkFrame){Object.assign(map,parkFrame);terrainHeading=parkFrame.angle}
    mapFollow=0;positionPlace();setCamera('wide');updateMap();
    if(explorer&&selectedPlace.terrace){
      setExplorerNight(true);
      Object.assign(gimbal,{yaw:0,pitch:5,zoom:1});
      chooseDisplay('first',false);
    }
    describeMap();
  }
  $('place-select').onchange=()=>focusPlace($('place-select').value);
  $('parks-open').onclick=()=>focusPlace('outdoor-victoria-park');
  $('marine-open').onclick=()=>focusPlace('marine-ferry');
  for(const action of ['arrival','departure'])$('marine-'+action).onclick=()=>{
    const p=marineView.active;if(!p)return;
    focusPlace('marine-'+p.port+'-'+p.service);marineView.cue(action,scenery.time());
    if(!scenery.playing())$('scenery-motion').click();
    updateMap();scene.focus({preventScroll:true});scene.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  for(const key of ['takeoff','landing'])$('watch-'+key).onclick=()=>{
    focusPlace('airport-'+key);
    if(!scenery.playing())$('scenery-motion').click();
    scene.focus({preventScroll:true});scene.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  $('airport-closeup').onchange=event=>focusPlace(event.target.value);
  $('estuary-retry').onclick=()=>{HarbourEstuary.retry();paintMap()};
  $('district-retry').onclick=()=>{HarbourOutdoors.retryDistricts();paintMap()};
  for(const key of Object.keys(HarbourCampuses.places)){
    const button=$('label-'+key);
    if(button)button.onclick=()=>focusPlace(key);
  }
  function panMap(dx,dy,reveal=true){
    if(!dx&&!dy)return;
    phoneCoastLock=false;phoneFlightLock=false;
    if(selectedPlace?.trainSubject)delete selectedPlace.trainSubject;
    exploreHere();
    // A fitted chart has no pan range. Give the first drag room to move.
    if(reveal&&map.zoom===FlightView.overviewZoom)adjustMap(1);
    if(in3D){Object.assign(map,orbit.pan(dx,dy));paintMap();return}
    Object.assign(map,FlightView.panBy(frameView,dx,dy));
    paintMap();map.x=frameView.x;map.y=frameView.y;
  }
  $('map-in').onclick=()=>adjustMap(1);
  $('map-out').onclick=()=>adjustMap(-1);
  function orient(heading,tilt){
    if(!in3D)return;
    map.angle=((heading+180)%360+360)%360-180;
    map.tilt=Math.max(0,Math.min(80,tilt));
    updateMap();
  }
  function showDragTool(){
    $('drag-pan').setAttribute('aria-pressed',String(dragTool==='pan'));
    $('drag-orbit').setAttribute('aria-pressed',String(dragTool==='orbit'));
    let hint='Drag to explore. Scroll or pinch to zoom.';
    if(map.onboard)hint='Drag or use the arrow keys to look around. Scroll or pinch to zoom the lens.';
    else if(in3D){
      if(dragTool==='orbit')hint='Drag sideways to rotate and up or down to tilt. Scroll or pinch to zoom.';
      else if(matchMedia('(pointer: coarse)').matches)hint='Drag to pan. Pinch to zoom or twist two fingers to rotate.';
      else hint='Drag to pan. Right-drag or Shift-drag to orbit. Scroll to zoom.';
    }
    $('map-pan-hint').textContent=hint;
  }
  $('drag-pan').onclick=()=>{dragTool='pan';showDragTool()};
  $('camera-controls-toggle').onclick=e=>{
    const toggle=e.currentTarget;
    toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  };
  function zoomLens(value){
    gimbal.zoom=Math.max(1,Math.min(3,value));updateMap();
  }
  function lookAround(turn,pitch){
    gimbal.yaw=((gimbal.yaw+turn+180)%360+360)%360-180;
    gimbal.pitch=Math.max(-65,Math.min(80,gimbal.pitch+pitch));paintMap();
  }
  $('drag-orbit').onclick=()=>{dragTool='orbit';showDragTool()};
  $('map-left').onclick=()=>orient(map.angle-15,map.tilt);
  $('map-right').onclick=()=>orient(map.angle+15,map.tilt);
  $('map-north').onclick=()=>orient(0,map.tilt);
  $('map-tilt').oninput=e=>orient(map.angle,Number(e.target.value));
  $('map-overhead').onclick=()=>orient(map.angle,0);
  $('map-horizon').onclick=()=>orient(map.angle,map.tilt===80?0:80);
  $('map-expand').onclick=()=>{
    if(cameraDialog.open){cameraDialog.close();return}
    cameraDialog.appendChild(stage);cameraDialog.showModal();
    $('map-expand').textContent='Collapse';$('map-expand').setAttribute('aria-label','Exit expanded map');
    scene.focus({preventScroll:true});
  };
  cameraDialog.addEventListener('close',()=>{
    cameraDialog.before(stage);$('map-expand').textContent='Expand';$('map-expand').setAttribute('aria-label','Expand map');
    (in3D?$('map-expand'):$('view-2d')).focus({preventScroll:true});
  });
  $('map-left').disabled=$('map-right').disabled=!in3D;
  $('map-reset').onclick=resetMap;
  const pointers=new Map();
  let suppressClick=false,orbitDrag=false;
  function gesture(){
    const [a,b]=pointers.values();
    if(!b)return a;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(b.x-a.x,b.y-a.y),angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  scene.addEventListener('pointerdown',e=>{
    if(e.target.closest('#map-north')){suppressClick=false;return}
    if(pointers.size>=2)return;
    if(e.button!==0&&!(in3D&&e.button===2))return;
    if(!pointers.size){
      suppressClick=false;
      orbitDrag=in3D&&(dragTool==='orbit'||e.button===2||e.shiftKey);
    }
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const target=e.target.closest('button,[data-rail-jump]')||scene;
    target.setPointerCapture(e.pointerId);
    if(target===scene)scene.focus({preventScroll:true});
  });
  scene.addEventListener('pointermove',e=>{
    const prior=pointers.get(e.pointerId);
    if(!prior)return;
    if(pointers.size===1&&!suppressClick&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<3)return;
    const before=gesture();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const after=gesture();
    suppressClick=true;scene.dataset.dragging='true';
    const dx=(after.x-before.x)/scene.clientWidth,dy=(after.y-before.y)/scene.clientHeight;
    if(map.onboard){
      if(before.span>2&&after.span>2)zoomLens(gimbal.zoom*after.span/before.span);
      lookAround(-dx*140/gimbal.zoom,-dy*95/gimbal.zoom);return;
    }
    if(pointers.size===1&&orbitDrag&&in3D){
      orient(map.angle-dx*200,map.tilt-dy*100);
      return;
    }
    if(before.span>2&&after.span>2){
      zoomBy(after.span/before.span,before);
      if(in3D)orient(map.angle-(after.angle-before.angle)*180/Math.PI,map.tilt);
    }
    panMap(100*dx,100*dy,pointers.size===1);
  });
  function endPointer(e){
    pointers.delete(e.pointerId);
    if(!pointers.size)scene.dataset.dragging='false';
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(event,endPointer);
  scene.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation()}
  },true);
  scene.addEventListener('dragstart',e=>e.preventDefault());
  scene.addEventListener('contextmenu',e=>{if(in3D)e.preventDefault()});
  scene.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();
    const unit=e.deltaMode===1?16:e.deltaMode===2?scene.clientHeight:1;
    const delta=Math.max(-240,Math.min(240,e.deltaY*unit));
    const sensitivity=e.ctrlKey ? .012 : .0025;
    zoomBy(Math.exp(-delta*sensitivity),{x:e.clientX,y:e.clientY});
  },{passive:false});
  function mapKey(e){
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select'))return;
    if(map.onboard){
      const turns={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-5],ArrowDown:[0,5]};
      if(Object.hasOwn(turns,e.key))lookAround(...turns[e.key]);
      else if(e.key==='Home')resetMap();
      else if(e.key==='+'||e.key==='=')adjustMap(1);
      else if(e.key==='-')adjustMap(-1);
      else return;
      e.preventDefault();return;
    }
    if(in3D&&e.shiftKey&&e.key.startsWith('Arrow')){
      const turn=e.key==='ArrowLeft'?-15:e.key==='ArrowRight'?15:0;
      const tilt=e.key==='ArrowUp'?5:e.key==='ArrowDown'?-5:0;
      orient(map.angle+turn,map.tilt+tilt);
      e.preventDefault();return;
    }
    switch(e.key){
      case '+': case '=': adjustMap(1);break;
      case '-': adjustMap(-1);break;
      case '[': orient(map.angle-15,map.tilt);break;
      case ']': orient(map.angle+15,map.tilt);break;
      case 'n': case 'N': if(!in3D)return;orient(0,map.tilt);break;
      case 't': case 'T': if(!in3D)return;orient(map.angle,0);break;
      case 'Home': resetMap();break;
      default:{
        const directions={ArrowLeft:[8,0],ArrowRight:[-8,0],ArrowUp:[0,8],ArrowDown:[0,-8]};
        if(!Object.hasOwn(directions,e.key))return;
        panMap(...directions[e.key]);
      }
    }
    e.preventDefault();
  }
  scene.addEventListener('keydown',mapKey);
  document.querySelector('.map-controls').addEventListener('keydown',mapKey);
  if('ResizeObserver' in window)new ResizeObserver(()=>{framePhoneCoast();framePhoneFlight();paintMap()}).observe(scene);
  $('language').addEventListener('change',()=>requestAnimationFrame(paintMap));
  function load(){
    if(mode==='challenge'&&!book.challenge)dealBook();
    const seed=book.challenge?.seed;
    ({state,actions}=H.restore(mode,book.actions[mode],seed));book.mode=mode;
    if(mode==='challenge'&&targetSeed!==seed){
      profitTarget=H.maximumProfit(H.fresh(mode,seed));targetSeed=seed;
    }
    if(mode!=='challenge')book.story=mode;
    if(state.finished)record();
  }
  function selectLevel(key,focusTitle=false){
    if(flying||!Object.hasOwn(H.levels,key))return;
    clearGround();
    if(key!==mode){$('walkthrough').open=false;$('solution').open=false}
    if(key!=='challenge'&&window.location?.hash==='#challenge-mode')history.replaceState(null,'','#story-mode');
    mode=key;lastMessage='';load();save();render();
    if(focusTitle)$('mission').focus();
    announce(key==='challenge'?'Profit challenge. Target '+cash(profitTarget)+'.':H.levels[key].difficulty+' · '+H.levels[key].name);
  }
  function record(updateBest=true){
    book.actions[mode]=actions;
    if(state.finished && updateBest){
      const a=H.totals(state), best=book.best[mode];
      if(mode==='challenge'){
        if(book.challenge.best==null||a.profit>book.challenge.best)book.challenge.best=a.profit;
      }else if(!best || a.stars>best.stars || a.stars===best.stars && a.profit>best.profit) book.best[mode]={stars:a.stars,profit:a.profit};
    }
    save();
  }
  const flightControlHome=$('flight-controls').parentElement;
  function placeFlightControls(){
    const controls=$('flight-controls');
    const dock=phoneSimpleDesk()&&flying?$('flight-tracker'):flightControlHome;
    if(controls.parentElement!==dock)dock.append(controls);
  }
  function radio(s){
    $('radio').textContent=s;
    if(flying)$('flight-phase').textContent=s;
  }
  function announce(s){$('announce').textContent=s}
  function showDeliverySlip(){
    const f=state.flights.at(-1);
    const visible=!flying&&f&&actions.at(-1)===f.key;
    $('delivery-slip').hidden=!visible;
    if(!visible)return;
    const onTime=f.receipts.filter(o=>!o.late).length;
    const credits=f.receipts.reduce((sum,o)=>sum+o.credit,0);
    const title=onTime===f.receipts.length?'Delivered on time':'Delivery with late credit';
    $('delivery-slip').innerHTML='<strong class="receipt-title">'+title+'</strong>'+
      '<div class="receipt-figures">'+fact('Flight profit',cash(f.net))+fact('On time',onTime+' / '+f.receipts.length)+
      fact('Back at base',H.time(f.back))+'</div>'+
      '<p>'+f.receipts.map(o=>o.name).join(' + ')+' · '+H.routes[f.key].name+' at '+H.time(f.handoff)+'.</p>'+
      '<p>'+cash(f.earned+credits)+' in fares − '+cash(f.cost)+' trip cost'+(credits?' − '+cash(credits)+' in credits':'')+'.</p>';
  }
  function showWalkthrough(){
    if(mode==='challenge')return;
    const level=H.levels[mode],moves=level.winningMoves;
    $('walkthrough-title').textContent=level.difficulty+' hint & walkthrough (spoilers)';
    $('walk-hint').textContent=level.hint;
    if(!$('solution').open)return;
    $('walk-why').textContent=level.explanation;
    // Replay the example on its own state so every time and fare comes from the game.
    let example=H.fresh(mode);
    const played=flying?actions.slice(0,-1):actions;
    const missed=played.findIndex((action,i)=>action!==moves[i]);
    const rows=moves.map((action,i)=>{
      const start=H.time(example.now);
      const wait=action==='wait'?kitchenWait(example):null;
      example=H.step(example,action);
      let label,detail;
      if(action==='wait'){
        label=wait.label;
        detail='At '+H.time(example.now)+' the order is ready. The drone is still at Science Park.';
      }else{
        const f=example.flights[example.flights.length-1];
        label=mode==='split'?'Dispatch to '+H.routes[action].name:'Send now';
        detail=f.receipts.map(o=>o.name).join(' + ')+' · Handoff '+H.time(f.handoff)+' · Back '+H.time(f.back)+' · '+cash(f.net)+' net.';
      }
      const current=missed<0 && i===played.length;
      return '<li'+(current?' aria-current="step"':'')+'><time>'+start+'</time> <strong>'+label+'</strong><span>'+detail+'</span></li>';
    });
    const score=H.totals(example);
    $('walk-steps').innerHTML=rows.join('');
    let position='Your next move is step '+(played.length+1)+'.';
    if(missed>=0)position=state.finished && H.totals(state).stars===3?'Your own plan also earned three stars.':'Your shift took a different path at step '+(missed+1)+'. You can keep playing your plan.';
    else if(played.length===moves.length)position='You completed every step in this walkthrough.';
    $('walk-position').textContent=position;
    $('walk-result').textContent='Walkthrough result · '+score.stars+' stars · '+score.onTime+' of '+score.wanted+' on time · '+cash(score.profit)+' operating profit.';
  }
  function parcelCount(n){
    return n+' '+(n===1?'parcel':'parcels');
  }
  function riskWarnings(snapshot,f){
    const risks=H.queuedRisks(snapshot,f);
    function warning(key,outcome){
      const shores=risks.filter(r=>r[key]>0);
      const count=shores.reduce((sum,r)=>sum+r[key],0);
      if(!count)return '';
      const where=H.levels[mode].routes.length>1?' · '+shores.map(r=>r[key]+' '+H.routes[r.route].name).join(', '):'';
      const subject=count===1?' order':' orders';
      return '<span class="queue-warning">'+count+subject+' left behind will '+outcome+where+'</span>';
    }
    return warning('late','be late')+warning('missed','miss the shift');
  }
  function fact(label,value){
    return '<span class="dispatch-fact"><small>'+label+'</small><b>'+value+'</b></span>';
  }
  function flightFacts(f){
    const onTime=f.receipts.filter(o=>!o.late).length;
    return '<span class="dispatch-figures">'+fact('Flight profit',cash(f.net))+
      fact('On time',onTime+' / '+f.receipts.length)+
      fact(f.key==='tai'?'Host collects':'Delivery time',H.time(f.handoff))+
      fact('Back at base',H.time(f.back))+'</span>';
  }
  function cargoList(f){
    return '<span class="load-list">'+f.receipts.map(o=>
      '<span>'+o.name+' <small>(due '+H.time(o.due)+')</small></span>').join('')+'</span>';
  }
  function routeCard(key){
    const f=H.project(state,key),route=H.routes[key];
    if(f.blocked)return '<div class="move unavailable"><strong>'+route.name+'</strong><span>'+f.blocked+'</span></div>';
    const title=H.levels[mode].routes.length>1?'Send to '+route.name:'Dispatch now';
    return '<button type="button" data-route="'+key+'" class="move flight-move '+key+'">'+
      '<span class="move-head"><strong>'+title+'</strong><span class="move-tag">'+f.receipts.length+'/2 aboard</span></span>'+
      '<span class="decision-timing">Depart at '+H.time(f.start)+'</span>'+flightFacts(f)+cargoList(f)+
      riskWarnings(state,f)+'</button>';
  }
  function kitchenWait(s){
    const next=H.nextPack(s);
    if(!Number.isFinite(next))return null;
    const items=H.remaining(s).filter(o=>o.packed===next);
    const names=items.map(o=>o.name.toLowerCase()).join(' and ');
    const label='Wait '+(next-s.now)+' min for the '+names;
    return {next,label,items};
  }
  function showPackingBoard(wait){
    const board=$('packing-board');
    board.hidden=flying||state.finished;
    if(board.hidden)return;
    const ready=H.remaining(state).filter(o=>o.packed<=state.now);
    const names=items=>items.map(o=>o.name).join(' + ');
    board.innerHTML='<div><strong>Ready now</strong><span>'+(names(ready)||'No orders packed')+'</span></div>'+
      (wait?'<div><strong>Next from the kitchen</strong><span><time>'+H.time(wait.next)+'</time> · '+names(wait.items)+'</span></div>':'');
  }
  function waitCard(wait){
    if(!wait)return '';
    const after=H.step(state,'wait'),routes=H.levels[mode].routes;
    let forecast, load='';
    if(after.finished){
      forecast='<span class="move-note at-risk">Waiting until '+H.time(wait.next)+' ends the shift.</span>';
    }else{
      forecast=routes.map(key=>{
        const f=H.project(after,key);
        const shore=routes.length>1?'<b class="wait-shore">'+H.routes[key].name+'</b>':'';
        if(f.blocked)return '<span class="wait-plan">'+shore+'<span>'+f.blocked+'</span></span>';
        if(routes.length===1)load='<span class="move-tag">'+f.receipts.length+'/2 if sent</span>';
        const full=f.receipts.length===2&&wait.items.some(o=>o.route===key)&&
          f.receipts.every(o=>o.packed<=state.now);
        return '<span class="wait-plan">'+shore+flightFacts(f)+cargoList(f)+riskWarnings(after,f)+
          (full?'<span class="move-note">Both spaces are full. The new order stays in the queue.</span>':'')+'</span>';
      }).join('');
    }
    return '<button type="button" data-route="wait" class="move wait-move">'+
      '<span class="move-head"><strong>Wait '+(wait.next-state.now)+' min</strong>'+load+'</span>'+
      (after.finished?'':'<span class="decision-timing">If you dispatch at '+H.time(wait.next)+'</span>')+
      forecast+'</button>';
  }
  function moveBoard(wait){
    if(flying||state.finished)return '';
    return H.levels[mode].routes.map(routeCard).join('')+waitCard(wait);
  }
  function showParkForecast(wait){
    if(mode!=='park'||state.finished||flying)return;
    const choices=[{title:'Send now',flight:H.project(state,'tai')}];
    if(wait)choices.push({title:'Fly after waiting',flight:H.project(H.step(state,'wait'),'tai')});
    const row=(name,content,highlight=false)=>'<tr'+(highlight?' class="handoff-row"':'')+'><th scope="row">'+name+'</th>'+choices.map(c=>'<td>'+(c.flight.blocked?'—':content(c.flight))+'</td>').join('')+'</tr>';
    const heads=choices.map(c=>'<th scope="col">'+c.title+'</th>').join('');
    const timeline=row('Baskets on board',f=>f.receipts.length+' / 2')
      +row('Leave Science Park',f=>H.time(f.start))
      +row('Land at Tai Po',f=>H.time(f.arrival))
      +row('Host collects',f=>'<strong>'+H.time(f.handoff)+'</strong><small>'+(f.arrival===f.handoff?'On landing':(f.handoff-f.arrival)+' min after landing')+'</small>',true)
      +row('Delivered on time',f=>f.receipts.filter(o=>!o.late).length+' of '+f.receipts.length)
      +row('Ready to fly again',f=>H.time(f.back))
      +row('Profit for this flight',f=>{
        const credits=f.receipts.reduce((sum,o)=>sum+o.credit,0);
        return '<strong>'+cash(f.net)+'</strong><small>'+cash(f.earned+credits)+' fares − '+cash(f.cost)+' cost'+(credits?' − '+cash(credits)+' late credit':'')+'</small>';
      });
    $('park-forecast').innerHTML='<table class="park-compare"><caption class="sr">Tai Po flight forecasts from '+H.time(state.now)+'</caption><thead><tr><th scope="col">Flight plan</th>'+heads+'</tr></thead><tbody>'+timeline+'</tbody></table>';
  }
  function showManifest(snapshot=state){
    const results=new Map(snapshot.flights.flatMap(f=>f.receipts.map(r=>[r.id,{late:r.late,at:f.handoff}])));
    $('orders').innerHTML=[...H.ordersFor(snapshot)].sort((a,b)=>a.packed-b.packed).map(o=>{
      const r=results.get(o.id), status=r?(r.late?'Late ':'On time ')+H.time(r.at):snapshot.finished?'Unserved':snapshot.now>=o.packed?'Ready':'In kitchen';
      return '<tr><td>'+o.name+'</td><td>'+H.routes[o.route].name+'</td><td>'+cash(o.fare)+'</td><td>'+H.time(o.packed)+'</td><td>'+H.time(o.due)+'</td><td class="'+(r?(r.late?'late':'ok'):'')+'">'+status+'</td></tr>';
    }).join('');
  }
  function previewHold(){
    const minute=Number($('hold-time').value);
    const later=H.step(state,minute);
    const label=H.time(minute);
    $('hold-commit').textContent='Wait until '+label;
    if(later.finished){
      $('hold-preview').textContent='Waiting until '+label+' ends the shift. No more deliveries would fit.';
      return;
    }
    const packed=H.remaining(state).filter(o=>o.packed>state.now && o.packed<=minute);
    const kitchen=packed.length?packed.map(o=>o.name).join(' and ')+' ready by '+label+'.':'No new orders by '+label+'.';
    const outlook=H.levels[mode].routes.map(key=>{
      const flight=H.project(later,key);
      if(flight.blocked)return H.routes[key].name+' · '+flight.blocked.toLowerCase();
      const onTime=flight.receipts.filter(o=>!o.late).length;
      return H.routes[key].name+' · '+(key==='tai'?'pickup ':'delivery ')+H.time(flight.handoff)+' · '+onTime+'/'+flight.receipts.length+' on time';
    });
    $('hold-preview').textContent=kitchen+' Flight options at '+label+' — '+outlook.join('. ')+'.';
  }
  function showDispatchTools(){
    $('dispatch-tools').hidden=state.finished||flying;
    if(state.finished||flying)return;
    const first=state.now+1,end=H.levels[mode].end;
    $('hold-time').innerHTML=Array.from({length:end-state.now},(_,i)=>'<option value="'+(first+i)+'">'+H.time(first+i)+'</option>').join('');
    $('hold-time').value=String(first);
    previewHold();
    const candidates=H.rushOptions(state);
    const used=state.rush && H.ordersFor(state).find(o=>o.id===state.rush.id);
    $('rush-note').textContent=used?used.name+' was packed early at '+H.time(state.rush.packed)+'. The '+cash(H.rushFee)+' fee is included in shift profit.':
      'Once per shift, pay '+cash(H.rushFee)+' to pack an order up to '+H.rushWindow+' min early. '+(candidates.length?'You decide when to send it.':'No eligible order right now.');
    $('rush-note').hidden=Boolean(candidates.length);
    $('rush-orders').innerHTML=candidates.map(o=>{
      const gain=o.packed-state.now;
      return '<button type="button" data-rush="'+o.id+'" class="move rush-move"><span class="move-head"><strong>Call the kitchen</strong><span class="move-tag">'+cash(H.rushFee)+' fee</span></span>'+
        '<span class="move-orders">Pack '+o.name.toLowerCase()+' '+gain+' min early. Keep the drone here.</span><span class="move-note">One call per shift</span></button>';
    }).join('');
  }
  function showStoryResults(score){
    const level=H.levels[mode],target=level.minimum;
    const goals=['Serve at least '+target+' orders','Earn at least '+cash(level.target)+' in profit','Deliver all '+score.wanted+' orders on time'];
    $('shift-close').textContent='Base closes '+H.time(level.end);
    $('service-target').textContent=(score.goals[0]?'★':'☆')+' Serve '+target+' orders';
    $('time-target').textContent=(score.goals[2]?'★':'☆')+' All '+score.wanted+' on time';
    $('profit-target').textContent=(score.goals[1]?'★':'☆')+' Earn '+cash(level.target);
    $('goals').innerHTML=goals.map((g,i)=>'<li><span class="star" aria-label="'+(score.goals[i]?'Achieved':'Outstanding')+'">'+(score.goals[i]?'★':'☆')+'</span>'+g+'</li>').join('');
    const won=H.progression.filter(key=>book.best[key]?.stars===3);
    const gameWon=won.length===H.progression.length;
    $('campaign').textContent=gameWon?'Game won · all levels complete':won.length+' of '+H.progression.length+' levels won';
    const best=book.best[mode];$('best').textContent=best?'Best '+best.stars+'/3 · '+cash(best.profit):'';
    $('score').hidden=!state.finished;
    if(state.finished){
      const title=score.stars===3?(gameWon?'Game won':'Shift won'):'Shift complete';
      const gaps=[];
      if(!score.goals[0])gaps.push('serve '+(target-score.served)+' more');
      if(!score.goals[1])gaps.push('earn '+cash(level.target-score.profit)+' more profit');
      if(!score.goals[2])gaps.push('deliver '+(score.wanted-score.onTime)+' more on time');
      const hint=gaps.length?'For three stars, '+gaps.join(' and ')+'.':gameWon?'You have earned three stars on Easy, Medium and Hard.':'You met all three targets for '+level.difficulty+'.';
      const trips=state.flights.length, costs=state.flights.reduce((n,f)=>n+f.cost,0);
      $('score').dataset.won=String(score.stars===3);
      const award=Array.from({length:3},(_,i)=>i<score.stars?'<span class="earned">★</span>':'<span>☆</span>').join('');
      $('score').innerHTML='<div class="award-stars" aria-hidden="true">'+award+'</div><h2>'+score.stars+' / 3 stars · '+title+'</h2>'+
        '<div class="receipt-figures report-figures">'+fact('Shift profit',cash(score.profit))+
        fact('Orders served',score.served+' / '+score.wanted)+fact('On time',score.onTime+' / '+score.wanted)+'</div>'+
        '<p>'+(trips?'You filled '+score.served+' of '+(2*trips)+' cargo spaces across '+trips+(trips===1?' flight':' flights')+'. Trip costs came to '+cash(costs)+'.':'The drone stayed at base for this shift.')+'</p><p>'+hint+'</p>';
      if(state.rush){
        const fee=document.createElement('p');
        fee.textContent='Shift profit includes the '+cash(H.rushFee)+' kitchen fee.';
        $('score').append(fee);
      }
      if(gaps.length){
        const help=document.createElement('button');
        help.className='walk-help';help.dataset.guide='solution';help.textContent='See the three-star walkthrough (spoiler)';
        $('score').append(help);
      }
      const nextKey=gameWon?null:H.progression[H.progression.indexOf(mode)+1];
      if(nextKey){
        const next=H.levels[nextKey],button=document.createElement('button');
        button.className='advance';button.dataset.level=nextKey;
        button.textContent='Continue to '+next.difficulty+' · '+next.name;
        $('score').append(button);
      }
    }
  }
  function showChallengeResults(score){
    const best=book.challenge.best;
    const bestText=best==null?'Set a personal best':'Your best '+cash(best);
    $('service-target').textContent='Two spaces per flight';
    $('time-target').textContent='Late orders earn less';
    $('profit-target').textContent='Book maximum '+cash(profitTarget);
    $('shift-close').textContent='Base closes '+H.time(H.levels.challenge.end);
    $('campaign').textContent=bestText;
    $('best').textContent=best==null?'':bestText;
    const report=$('score');
    report.hidden=!state.finished;
    if(!state.finished)return;
    const receipts=state.flights.flatMap(f=>f.receipts);
    const fares=receipts.reduce((sum,o)=>sum+o.fare,0);
    const credits=receipts.reduce((sum,o)=>sum+o.credit,0);
    const costs=state.flights.reduce((sum,f)=>sum+f.cost,0);
    const gap=profitTarget-score.profit;
    report.dataset.won=String(gap===0);
    report.innerHTML='<h2>'+cash(score.profit)+' shift profit</h2><p><strong>'+
      (gap===0?'You matched the maximum for this book.':cash(gap)+' below the maximum of '+cash(profitTarget)+'.')+
      '</strong></p><dl class="profit-ledger">'+[['Customer fares',fares],['Flight costs',-costs],['Late credits',-credits],['Kitchen call',state.rush?-H.rushFee:0]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+cash(value)+'</dd></div>').join('')+
      '</dl><p>'+score.served+' of '+score.wanted+' orders served. Your best on this book is '+cash(best??score.profit)+'.</p>'+
      '<div class="report-actions"><button type="button" data-rematch="same">Replay this book</button><button type="button" data-rematch="new">Deal new orders</button></div>';
  }
  function showResults(){
    const score=H.totals(state);
    if(mode==='challenge')showChallengeResults(score);
    else showStoryResults(score);
    $('flight-count').textContent='('+state.flights.length+')';
    $('history').innerHTML=state.flights.length?state.flights.map(f=>'<p><b>'+H.time(f.start)+' · '+H.routes[f.key].name+'</b><br>'+f.receipts.map(o=>o.name+' ('+(o.late?cash(o.credit)+' credit':'on time')+')').join(' · ')+'<br>Handoff '+H.time(f.handoff)+' · Ready '+H.time(f.back)+' · Net '+cash(f.net)+'</p>').reverse().join(''):'<p>Your first delivery will appear here.</p>';
    $('served').textContent=score.served+' / '+score.wanted;$('ontime').textContent=score.served?score.onTime+' / '+score.served:'—';$('profit').textContent=cash(score.profit);
  }
  function showPickups(){
    $('pickup-board').hidden=mode!=='park';
    if(mode!=='park')return;
    const next=H.project(state,'tai').handoff;
    $('pickup-list').innerHTML=H.slotTimes.map(slot=>{
      const leave=slot-H.routes.tai.leg;
      const used=state.flights.some(f=>f.handoff===slot);
      const status=used?'Collected':state.finished?'Shift ended':state.now>slot?'Past pickup':state.now>leave?'Too late to leave':slot===next?'Next pickup':'Later';
      return '<li class="'+(status==='Next pickup'?'upcoming':'')+'"><strong>'+H.time(slot)+'</strong><span>Leave by '+H.time(leave)+'</span><small>'+status+'</small></li>';
    }).join('');
  }
  function showScenario(){
    const fold=$('scenario-fold');
    if(!fold)return;
    const challenge=mode==='challenge',level=H.levels[mode];
    $('scenario-name').textContent=challenge?'Profit challenge':level.shore;
    $('scenario-meta').textContent=challenge?'Variable order book':level.difficulty;
    fold.dataset.won=String(!challenge&&book.best[mode]?.stars===3);
  }
  function render(){
    const level=H.levels[mode],challenge=mode==='challenge';
    $('story-mode').setAttribute('aria-pressed',String(!challenge));
    $('challenge-mode').setAttribute('aria-pressed',String(challenge));
    $('story-mode').disabled=$('challenge-mode').disabled=$('new-book').disabled=flying;
    $('book-tools').hidden=!challenge;
    if(challenge)$('book-code').textContent='Book '+book.challenge.seed.toString(16).toUpperCase().padStart(6,'0');
    $('mode-guide').textContent=challenge?'View fares and packing times':'How to win & walkthrough';
    $('mode-guide').setAttribute('href',challenge?'#book-title':'#win-title');
    $('win-title').textContent=challenge?'How to score':'How to win';
    $('win-intro').textContent=challenge?'Earn as much operating profit as you can. Fares add to your score. Flights, late credits and a kitchen call reduce it. Replay the same book to beat your best.':'Earn all three stars on each route to win the game.';
    $('walkthrough').hidden=$('goals').hidden=challenge;
    $('close-challenge').hidden=!challenge||state.finished||flying;
    $('close-challenge').disabled=false;
    $('restart').hidden=challenge&&state.finished;
    $('restart').textContent=challenge?'Replay this book':'Replay shift';
    $('mission').textContent=level.name;
    $('brief').textContent=level.brief;
    showScenario();
    showWalkthrough();
    for(const button of $('level').querySelectorAll('button')){
      button.disabled=flying;button.setAttribute('aria-pressed',String(button.dataset.level===mode));
      const key=button.dataset.level,won=book.best[key]?.stars===3;
      button.dataset.won=String(won);
      button.setAttribute('aria-label',H.levels[key].difficulty+' · '+H.levels[key].shore+(won?' · Level won':''));
    }
    $('clock').textContent=H.time(state.now);$('close-time').textContent='Base closes '+H.time(level.end);
    for(const key of Object.keys(H.routes)){
      const active=level.routes.includes(key);
      $('pin-'+key).hidden=!active;$('line-'+key).style.display=active?'':'none';
    }
    describeMap();
    if(in3D)paintMap();
    const park=mode==='park', wait=kitchenWait(state);
    $('desk-title').textContent=state.finished?'Shift report':flying?'Flight to '+H.routes[activeFlight.key].name:'Choose your move';
    $('capacity').textContent=level.routes.length>1?'One drone · 2 spaces':park?'2 baskets · HK$36 per trip':'2 parcels · HK$24 per trip';
    $('park-update').hidden=flying||state.finished||!lastMessage||(level.routes.includes(actions.at(-1))&&!lastMessage.startsWith('Decision undone'));
    $('park-update').textContent=lastMessage;
    showDeliverySlip();
    $('flight-tracker').hidden=!flying;
    showPickups();
    showDispatchTools();
    showParkForecast(wait);
    $('park-plans').hidden=!park||flying||state.finished;
    $('routes').innerHTML=moveBoard(wait);
    $('routes').dataset.shores=String(level.routes.length);
    $('fit-routes').disabled=flying;
    $('fit-routes').textContent=level.routes.length===1?'Show full route':'Show both routes';
    showPackingBoard(wait);
    const shownRoutes=flying?[activeFlight.key]:level.routes;
    $('dispatch-route-strip').innerHTML='<strong>Science Park</strong>'+shownRoutes.map(key=>
      '<span class="route-leg '+key+'"><i aria-hidden="true">→</i> '+H.routes[key].name+
      ' <small>'+H.routes[key].leg+' min outbound</small></span>').join('');
    $('undo').disabled=flying||!actions.length;$('restart').disabled=flying||!actions.length;
    placeFlightControls();
    $('flight-controls').hidden=$('skip').hidden=!flying;
    $('drone-status').textContent=state.finished?'Shift closed':'Drone at Science Park';
    const routeRules={
      ma:'Ma On Shan takes five minutes each way with immediate handoff. Each round trip costs HK$24. A late lunch earns its customer a HK$15 credit.',
      tai:'Tai Po takes eight minutes each way and costs HK$36 per round trip. The picnic host collects parcels at '+H.slotTimes.map(H.time).join(', ')+'. Arriving exactly at pickup time counts. A late Tai Po order earns a HK$24 credit.'
    };
    $('rules').innerHTML='<p>Each flight takes up to two packed orders for the same shore, oldest first. The drone returns to Science Park before the next dispatch. It must be ready again by '+H.time(level.end)+'. Each trip includes one minute for handoff and one minute at base.</p>'+level.routes.map(key=>'<p>'+routeRules[key]+'</p>').join('');
    showManifest();showResults();
    radio(flying?'Taking off from Science Park.':lastMessage||(state.finished?'Shift closed. Your dispatch report is ready.':actions.length?'At Science Park. The drone is ready for your next move.':level.opening));
  }
  function paintFlight(pose,follow){
    mapPose=pose;mapFollow=flying?follow:Number(book.camera==='follow');paintMap();
    const craft=$('aircraft'),shadow=$('aircraft-shadow');
    craft.style.left=pose.x+'%';craft.style.top=(pose.y-pose.lift)+'%';
    craft.style.transform='translate(-50%, -85%) rotate('+pose.bank+'deg) scale('+pose.depth+')';
    shadow.style.left=(pose.x+.18*pose.lift)+'%';shadow.style.top=(pose.y+.22*pose.lift)+'%';
    shadow.style.transform='translate(-50%,-50%) scale('+pose.depth*(1+.07*pose.lift)+')';
    shadow.style.opacity=String(.35-.037*pose.lift);
    shadow.style.filter='blur('+(1+.55*pose.lift)+'px)';
    $('scene').dataset.motors=String(pose.motors);
    $('scene').dataset.loaded=String(pose.carrying);
    $('landed-parcel').style.opacity=String(pose.groundParcel);
  }
  function focusDispatchResult(){
    const result=state.finished?$('score'):$('desk-title');
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'nearest'});
  }
  function stopFlight(){
    const playbackFocused=$('flight-controls').contains(document.activeElement);
    const returnToDesk=!cameraDialog.open && (!flying || playbackFocused || document.activeElement===document.body);
    if(animation) cancelAnimationFrame(animation);
    animation=0;flying=false;activeFlight=null;phoneFlightSize='';phoneCoastSize='';$('scene').dataset.flying='';
    delete scene.dataset.flightPaused;
    $('pause-flight').onclick=null;
    $('pause-flight').textContent='Pause flight';
    $('flight-console').dataset.airborne='false';
    paintFlight({x:FlightView.base[0],y:FlightView.base[1],heading:mapPose.heading,lift:0,bank:0,depth:1,zoom:1,motors:false,carrying:false,groundParcel:0},0);
    if(state.finished)record();
    render();
    if(returnToDesk)focusDispatchResult();
    else if(cameraDialog.open && playbackFocused)scene.focus({preventScroll:true});
    announce(lastMessage);
  }
  function clearGround(){
    if(!ground)return;
    cancelAnimationFrame(ground.frame);
    ground.slide?.cancel();
    ground=null;
    $('ground-action').hidden=true;
    $('pad-queue').hidden=true;
    $('decision-content').hidden=false;
  }
  function finishGround(){
    clearGround();
    render();announce(lastMessage);
    focusDispatchResult();
  }
  function animateGround(before,packed){
    if(reducedMotion.matches){finishGround();return}
    const start=before.now,end=state.now,call=end===start;
    const readyAtStart=H.remaining(before).filter(o=>o.packed<=start).length;
    const duration=call?1450:Math.min(2050,1120+(end-start)*35);
    const counter=$('ground-action'),parcel=$('counter-parcel');
    const playback={frame:0};
    ground=playback;
    counter.hidden=false;$('decision-content').hidden=true;
    $('pad-queue').hidden=false;
    $('desk-title').textContent=call?'Calling the kitchen':'Waiting at Science Park';
    $('drone-status').textContent='Parked at Science Park';
    counter.dataset.work=String(packed.length>0);
    $('undo').disabled=false;$('restart').disabled=false;
    $('close-challenge').disabled=true;
    const opening=call?'Calling about '+packed[0].name.toLowerCase()+'.':
      'Holding the drone at base until '+H.time(end)+'.';
    radio(opening);announce(opening);
    $('ground-skip').focus({preventScroll:true});
    let first,previousMinute,previousStage,previousCount=-1;
    function draw(progress){
      const travel=Math.max(0,Math.min(1,(progress-.06)/.69));
      const now=start+(end-start)*travel;
      const minute=travel===1?end:Math.floor(now);
      const arrived=call?(progress>=.68?packed:[]):packed.filter(o=>o.packed<=minute);
      const stage=call && progress<.30?'calling':arrived.length?'ready':call?'packing':'waiting';
      if(minute!==previousMinute){
        $('clock').textContent=$('ground-clock').textContent=H.time(minute);
        if(!call)showManifest({...before,now:minute});
        previousMinute=minute;
      }
      $('ground-hour').setAttribute('transform','rotate('+(now*.5)+')');
      $('ground-minute').setAttribute('transform','rotate('+(now*6)+')');
      if(stage===previousStage && arrived.length===previousCount)return;
      counter.dataset.stage=stage;
      $('ground-queue').textContent=parcelCount(readyAtStart+arrived.length)+' ready at base';
      $('pad-queue').textContent=(readyAtStart+arrived.length)+' ready';
      const latest=arrived.at(-1);
      let caption=opening;
      if(latest){
        const names=arrived.filter(o=>o.packed===latest.packed).map(o=>o.name);
        caption=names.join(' and ')+(names.length===1?' is':' are')+' ready'+(call?' early. Kitchen fee '+cash(H.rushFee)+'.':' at '+H.time(latest.packed)+'.');
        // Each kitchen release moves a parcel from the packing bench onto the collection shelf.
        playback.slide?.cancel();
        playback.slide=parcel.animate?.([{transform:'translateX(0px)',opacity:.55},{transform:'translateX(102px)',opacity:1}],{duration:280,easing:'ease-out'});
      }else if(stage==='packing')caption='Packing '+packed[0].name.toLowerCase()+' early.';
      else if(!call && packed.length)caption='Next from the kitchen · '+packed[0].name+' at '+H.time(packed[0].packed)+'.';
      else if(!call)caption='The drone stays parked. No new orders are due during this wait.';
      if(call && latest){
        $('profit').textContent=cash(H.totals(state).profit);
        showManifest(state);
      }
      $('ground-caption').textContent=caption;radio(caption);
      previousStage=stage;previousCount=arrived.length;
    }
    draw(0);
    function frame(ts){
      if(ground!==playback)return;
      if(first==null)first=ts;
      const progress=(ts-first)/duration;
      if(progress>=1){finishGround();return}
      draw(progress);
      playback.frame=requestAnimationFrame(frame);
    }
    playback.frame=requestAnimationFrame(frame);
  }
  function animate(f){
    const r=H.routes[f.key],plan=FlightView.timeline(f,r);
    const idleRoute=H.levels[mode].routes[0];
    plan.initialHeading=mapPose.heading ?? FlightView.routeHeading(idleRoute,H.routes[idleRoute].point,0);
    lastMessage=r.name+' received '+f.receipts.length+' order'+(f.receipts.length===1?'':'s')+' at '+H.time(f.handoff)+'. Base ready '+H.time(f.back)+' · '+cash(f.net)+' net.';
    if(reducedMotion.matches){stopFlight();return}
    flying=true;activeFlight=f;
    phoneFlightLock=true;phoneFlightSize='';
    $('scene').dataset.flying=f.key;
    $('flight-console').dataset.airborne='true';
    $('landed-parcel').style.left=(r.point[0]+1.4)+'%';
    $('landed-parcel').style.top=(r.point[1]-.3)+'%';
    $('flight-progress').value=0;
    $('flight-itinerary').textContent=f.receipts.map(o=>o.name).join(' + ')+' · '+(f.key==='tai'?'Host collects ':'Handoff ')+H.time(f.handoff)+' · Ready at base '+H.time(f.back);
    // Keep the dispatch board on the preflight state until the animation lands.
    const committed=state;state=H.restore(mode,actions.slice(0,-1),book.challenge?.seed).state;render();state=committed;
    requestAnimationFrame(framePhoneFlight);
    $('pause-flight').focus();
    const advanceOnboard=FlightView.onboardPlayback(plan);
    let previous,elapsed=0,phase='',paused=false;
    mapFollow=phoneSimpleDesk()?0:Number(book.camera==='follow');
    $('pause-flight').onclick=()=>{
      paused=!paused;
      scene.dataset.flightPaused=String(paused);
      $('pause-flight').textContent=paused?'Resume flight':'Pause flight';
      $('drone-status').textContent=(paused?'Flight paused · ':'')+(phase||'Taking off');
      announce(paused?'Flight paused.':'Flight resumed.');
      if(paused){
        cancelAnimationFrame(animation);
        animation=0;
        // The terrain renderer may still have the last flight pose queued for paint.
        orbit?.drawNow();
      }else{
        previous=undefined;
        animation=requestAnimationFrame(frame);
      }
    };
    function frame(ts){
      const frameMs=ts-(previous ?? ts);
      previous=ts;
      elapsed=map.onboard?advanceOnboard(elapsed,frameMs):elapsed+frameMs;
      if(elapsed>=plan.end){stopFlight();return}
      const pose=FlightView.sample(plan,elapsed);
      const wantFollow=phoneSimpleDesk()?0:Number(book.camera==='follow');
      const follow=mapFollow+(wantFollow-mapFollow)*(1-Math.exp(-frameMs/130));
      paintFlight(pose,follow);
      if(phase!==pose.phase){
        phase=pose.phase;$('drone-status').textContent=phase;
        const destination=pose.returning?'Science Park':r.name;
        const messages={'Taking off':'Lifting off from '+(pose.returning?r.name:'Science Park')+'.','Outbound':'Crossing the harbour with '+parcelCount(f.receipts.length)+'.','Approaching':'Descending toward '+destination+'.','Waiting for pickup':'Landed at Tai Po. The host collects at '+H.time(f.handoff)+'.','Customer handoff':'Handing over '+parcelCount(f.receipts.length)+' at '+H.time(f.handoff)+'.','Returning':'Parcels delivered. Flying back to Science Park.','At Science Park':'Back on the pad. Preparing for the next dispatch.'};
        radio(messages[phase]);
      }
      $('flight-progress').value=(pose.minute-f.start)/(f.back-f.start);
      $('clock').textContent=H.time(Math.floor(pose.minute));
      animation=requestAnimationFrame(frame);
    }
    animation=requestAnimationFrame(frame);
  }
  function choose(a){
    if(flying||ground) return;
    const before=state,start=before.now,next=H.step(before,a);
    if(next===state) return;
    const isFlight=next.flights.length>state.flights.length;
    const savedAction=typeof a==='number' && a===H.nextPack(state)?'wait':a;
    state=next;actions=[...actions,savedAction];record(!isFlight);
    if(a==='close'){
      lastMessage='Shift closed. Your profit report is ready.';
      render();announce(lastMessage);$('score').focus();return;
    }
    if(isFlight){animate(state.flights.at(-1));return;}
    let packed;
    if(state.now===start){
      const order=H.ordersFor(state).find(o=>o.id===state.rush.id);
      packed=[order];
      lastMessage=order.name+' is ready early. The kitchen charged '+cash(H.rushFee)+'. The drone is still at Science Park.';
    }else{
      packed=H.remaining(state).filter(o=>o.packed>start && o.packed<=state.now).sort((a,b)=>a.packed-b.packed);
      const update=packed.length?packed.map(o=>o.name).join(' and ')+(packed.length===1?' is':' are')+' now packed.':'No new orders were packed.';
      lastMessage='You waited '+(state.now-start)+' min at Science Park. '+update;
      if(mode==='park'&&!state.finished){
        const flight=H.project(state,'tai');
        if(!flight.blocked)lastMessage+=' The next reachable pickup is '+H.time(flight.handoff)+'.';
      }
      if(mode==='practice'&&!state.finished){
        const load=H.project(state,'ma').receipts.length;
        if(load)lastMessage+=' You can now send '+load+(load===1?' parcel.':' parcels together.');
      }
    }
    animateGround(before,packed);
  }
  function setExplorerNight(night){
    map.night=night;
    scene.classList.toggle('explorer-night',night);
    $('map-day').setAttribute('aria-pressed',String(!night));
    $('map-night').setAttribute('aria-pressed',String(night));
    if(in3D)paintMap();
  }
  if(explorer){
    document.documentElement.dataset.page='explorer';
    document.title='Hong Kong Map Explorer · Harbour Dispatch';
    book.camera='wide';
    map.explorer=true;
    $('explorer-lighting').hidden=false;
    $('explorer-views').hidden=false;
    scene.dataset.placeLabels='off';
    $('map-day').onclick=()=>setExplorerNight(false);
    $('map-night').onclick=()=>setExplorerNight(true);
    $('peak-panorama').onclick=()=>focusPlace(peakViewId);
    $('map-labels').onclick=()=>{
      map.labels=!map.labels;
      scene.dataset.placeLabels=map.labels?'on':'off';
      $('map-labels').setAttribute('aria-pressed',String(map.labels));
      paintMap();
    };
    const finder=$('explore-hong-kong');
    finder.open=true;
    stage.prepend(finder.querySelector('.place-finder'));
    finder.querySelector('.explore-note').textContent='Traffic, aircraft and vessel movements are simulated.';
    $('view-first').title='Look around from the centre of the map';
    const select=$('place-select');
    select.querySelector('option[value=""]').remove();
    select.querySelector('option[value="picnic"]').remove();
    focusLinkedPlace(Object.hasOwn(places,targetPlace)?targetPlace:'hong-kong');
    startMap();
    return;
  }
  const phoneDesk=window.matchMedia('(max-width:700px)');
  function syncDeskFolds(){
    for(const fold of document.querySelectorAll('.scenario-fold,.brief-fold,.phone-more')){
      if(phoneDesk.matches){if(!fold.dataset.keepOpen)fold.open=false}
      else fold.open=true;
    }
  }
  syncDeskFolds();
  phoneDesk.addEventListener('change',()=>{
    syncDeskFolds();
    placeFlightControls();
    if(flying){phoneFlightSize='';framePhoneFlight();}
  });
  new MutationObserver(()=>{
    placeFlightControls();
    if(flying){phoneFlightSize='';framePhoneFlight();}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-detail']});
  for(const fold of document.querySelectorAll('.scenario-fold,.brief-fold,.phone-more')){
    fold.addEventListener('toggle',()=>{if(!phoneDesk.matches&&!fold.open)fold.open=true});
  }
  $('routes').addEventListener('click',e=>{const b=e.target.closest('button[data-route]');if(b&&!b.disabled) choose(b.dataset.route)});
  $('skip').onclick=stopFlight;
  $('ground-skip').onclick=()=>{if(ground)finishGround()};
  reducedMotion.addEventListener?.('change',event=>{
    if(!event.matches)return;
    if(flying)stopFlight();
    else if(ground)finishGround();
  });
  $('fit-routes').onclick=()=>{
    if(flying)return;
    setCamera('wide');
    clearPlace();
    const points=[FlightView.base,...H.levels[mode].routes.flatMap(key=>[FlightView.bends[key],H.routes[key].point])];
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const width=Math.max(1,scene.clientWidth),height=Math.max(1,scene.clientHeight);
    // Fit both pads and the curved path's control point with room for pad labels.
    const span=Math.max((x1-x0)*87,(y1-y0)*58*width/height);
    const frameMetres=in3D?153/(.78*.022):8700*width/Math.min(width,height*1.5);
    terrainHeading=0;
    Object.assign(map,{x:(x0+x1)/2,y:(y0+y1)/2,angle:0,tilt:0,zoom:limitZoom(.69*frameMetres/span)});
    updateMap();
  };
  $('camera-follow').onclick=()=>setCamera('follow');
  $('camera-wide').onclick=exploreHere;
  $('hold-time').onchange=previewHold;
  $('hold-commit').onclick=()=>choose(Number($('hold-time').value));
  $('rush-orders').addEventListener('click',e=>{
    const button=e.target.closest('button[data-rush]');
    if(button)choose('rush:'+button.dataset.rush);
  });
  function showReset(){
    record();render();announce(lastMessage);
    if(!reducedMotion.matches)$('clock').animate?.([{transform:'translateX(7px)',opacity:.45},{transform:'translateX(0)',opacity:1}],{duration:300,easing:'ease-out'});
  }
  $('undo').onclick=()=>{if(flying||!actions.length)return;clearGround();({state,actions}=H.restore(mode,actions.slice(0,-1),book.challenge?.seed));lastMessage='Decision undone. The clock is back at '+H.time(state.now)+'.';showReset()};
  function replay(){
    if(flying)return;
    clearGround();actions=[];state=H.fresh(mode,book.challenge?.seed);
    lastMessage='Same orders, same pickup slots. Try another dispatch sequence.';showReset();
  }
  function newBook(){
    if(flying||mode!=='challenge')return;
    if(actions.length&&!state.finished&&!window.confirm(HarbourLanguage.translate('Deal new orders and replace this unfinished challenge?')))return;
    dealBook();selectLevel('challenge',true);
  }
  $('restart').onclick=replay;
  $('story-mode').onclick=()=>{
    if(mode!=='challenge')return;
    if(window.location?.hash==='#challenge-mode')window.location.hash='story-mode';
    selectLevel(book.story);
  };
  $('challenge-mode').onclick=()=>{if(mode!=='challenge')selectLevel('challenge')};
  $('new-book').onclick=newBook;
  $('close-challenge').onclick=()=>choose('close');
  $('level').innerHTML=H.progression.map(key=>{
    const level=H.levels[key];
    return '<button type="button" data-level="'+key+'"><strong>'+level.shore+'</strong><span>'+level.difficulty+'</span></button>';
  }).join('');
  $('level').addEventListener('click',e=>{const b=e.target.closest('button[data-level]');if(b)selectLevel(b.dataset.level)});
  $('scenario-fold').addEventListener('click',event=>{
    if(!event.target.closest('#scenario-fold .shift-picker button'))return;
    if(window.matchMedia('(max-width:700px)').matches)$('scenario-fold').open=false;
  });
  $('mode-guide').addEventListener('click',()=>{
    const target=document.getElementById($('mode-guide').getAttribute('href').slice(1));
    const fold=target?.closest('details.phone-more');
    if(fold)fold.open=true;
  });
  $('walkthrough').ontoggle=()=>{if(!$('walkthrough').open)$('solution').open=false};
  $('solution').ontoggle=()=>{if($('solution').open)showWalkthrough()};
  $('score').addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(button?.dataset.rematch==='same'){replay();$('desk-title').focus()}
    if(button?.dataset.rematch==='new')newBook();
    if(button?.dataset.level)selectLevel(button.dataset.level,true);
    if(button?.dataset.guide){
      $('walkthrough').open=true;$('solution').open=true;
      showWalkthrough();$('solution-title').focus();
    }
  });
  if(window.location?.hash==='#challenge-mode')mode='challenge';
  window.addEventListener?.('hashchange',()=>{
    if(window.location.hash==='#challenge-mode'&&mode!=='challenge')selectLevel('challenge');
  });
  if(phoneSimpleDesk())framePhoneCoast();
  else{mapFollow=Number(book.camera==='follow');updateMap()}
  showCameraChoice();load();save();render();
  const openPlace=targetPlace&&Object.hasOwn(places,targetPlace);
  if(openPlace){$('explore-hong-kong').open=true;focusLinkedPlace(targetPlace)}
  startMap();
  function startMap(){
    let preferred;
    try{preferred=localStorage.getItem(preferenceKey)}catch{}
    const lowMemory=typeof navigator!=='undefined'&&navigator.deviceMemory>0&&navigator.deviceMemory<=4;
    // First person is entered explicitly each visit. Direct place links open in an external view.
    /* peak-show-orbit */if(peakShow)window.addEventListener('message',event=>{
      if(!fromShowParent(event))return;
      const frame=event.data;
      if(frame?.type!=='peak-show-camera')return;
      if((frame.command==='preset'||frame.command==='reset')&&writePeakPreset(frame.command==='reset'?'lookup':frame.viewpoint))updateMap();
      else if(frame.command==='pan'||frame.command==='orbit'){dragTool=frame.command;showDragTool()}
      else if(frame.command==='zoomIn')adjustMap(1);
      else if(frame.command==='zoomOut')adjustMap(-1);
    });
    /* /peak-show-orbit */if(showStage){
      HarbourStudies.setPerformanceFrame({shore:2,lights:[],tone:'pad',fog:0});
      window.addEventListener('message',event=>{
        if(!fromShowParent(event))return;
        const frame=event.data;
        if(frame?.type==='harbour-show-camera'){
          switch(frame.command){
            case 'preset': {
              const viewpoint=frame.viewpoint,validShore=[1,2].includes(frame.shore);
              if(viewpoint===undefined&&!validShore)break;
              if(viewpoint!==undefined&&(typeof viewpoint!=='string'||!Object.hasOwn(HarbourStudies.showStations,viewpoint)))break;
              showViewpoint=viewpoint??null;
              focusPlace('study-show-'+(validShore?frame.shore:selectedPlace?.variant||2));
              break;
            }
            case 'reset': resetMap();break;
            case 'pan': case 'orbit': dragTool=frame.command;showDragTool();break;
            case 'zoomIn': adjustMap(1);break;
            case 'zoomOut': adjustMap(-1);break;
          }
          return;
        }
        if(frame?.type!=='harbour-show-frame'||!HarbourStudies.setPerformanceFrame(frame))return;
        orbit?.invalidate();
      });
      chooseDisplay('3d',false,false);
    }else if(!selectedPlace?.terrace){
      const mode=preferred==='2d'||(!preferred&&lowMemory)?'2d':'3d';
      // Consume a toolbar choice only once, after the bookmark has its camera.
      const pending=explorer&&$('map-view-note').dataset.pendingView;
      if(selectedPlace?.chartOnly)chartOnlyReturn=mode==='3d'?'3d':null;
      else if(['2d','3d','first'].includes(pending)){
        const attempt=requestId+1;
        chooseDisplay(pending,false).then(()=>{
          // Failed or superseded loads must not replace the saved display.
          if(requestId!==attempt||lessonMap||$('view-'+pending).getAttribute('aria-pressed')!=='true')return;
          try{localStorage.setItem(preferenceKey,pending)}catch{}
        });
      }else chooseDisplay(mode,false,!preferred);
    }
    if(explorer)delete $('map-view-note').dataset.pendingView;
    HarbourLanguage.init();
    if(explorer){
      // Keep the native picker and accessible value. Mirror its localized text only for wrapping.
      const select=$('place-select'),name=document.createElement('span');
      name.id='finder-name';name.setAttribute('aria-hidden','true');name.translate=false;
      select.after(name);
      select.addEventListener('input',syncFinderName);
      $('language').addEventListener('change',syncFinderName);
      syncFinderName();
    }
    if(lessonMap){
      $('what-if-note').textContent='This map shows illustrative classroom scenarios. Aircraft paths and sites are hypothetical.';
      if(!showStage&&window.parent!==window){
        const monitor=document.querySelector('.monitor');
        const notifySize=()=>window.parent.postMessage({type:'harbour-study-height',height:Math.ceil(monitor.getBoundingClientRect().height)},location.protocol==='file:'?'*':location.origin);
        new ResizeObserver(notifySize).observe(monitor);
        notifySize();
      }
    }
    paintMap();
  }
  lessonOverlay?.connect();
})();
