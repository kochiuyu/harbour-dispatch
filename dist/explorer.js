// Explorer-only navigation. Keep the original controls, handlers and map state.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const scene = $('scene'), select = $('place-select'), language = $('language');
  if (!scene || !$('finder-name') || new URLSearchParams(location.search).get('classic') === '1') return;

  // This page has its own FlightView instance. Use the native close-up
  // stops everywhere, including unspecialized places such as Victoria Harbour.
  // The camera reads the maxima for continuous wheel and pinch gestures.
  const { nextZoom, maxParkChartZoom, maxLandmarkZoom } = FlightView;
  // A narrow street can require a closer preset than the last terrain
  // stop. Keep pinch and button zoom continuous up to that site's framing.
  function setPhotoLimit(){
    const preset=ExplorerFacades.photos.get(select.value)?.wall?.zoom??0;
    FlightView.maxTerrainZoom=FlightView.maxLandmarkZoom=Math.max(maxLandmarkZoom,preset);
  }
  setPhotoLimit();
  select.addEventListener('change',setPhotoLimit,true);
  FlightView.nextZoom=(zoom,step,terrain)=>{
    const limit=FlightView.maxTerrainZoom;
    if(terrain&&limit>maxLandmarkZoom){
      if(step>0&&zoom>=maxLandmarkZoom)return Math.min(limit,zoom*1.25);
      if(step<0&&zoom>maxLandmarkZoom)return Math.max(maxLandmarkZoom,zoom/1.25);
    }
    return nextZoom(zoom,step,terrain,true,true);
  };
  // A direct link may already be at the old limit before this script loads.
  if (scene.dataset.onboard !== 'true') {
    const terrain = scene.dataset.orbit === 'true';
    const percent = parseInt($('map-zoom').textContent, 10);
    $('map-in').disabled = percent >= 100 * (terrain ? FlightView.maxTerrainZoom : maxParkChartZoom);
  }

  const path = {
    rise:'M5 11l7-6 7 6M5 17l7-6 7 6',
    lower:'M5 7l7 6 7-6M5 13l7 6 7-6',
    left:'M10 5l-6 6 6 6M4 11h10a6 6 0 0 1 6 6v2',
    right:'M14 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
    up:'M5 13l7-7 7 7M12 6v13',
    down:'M5 11l7 7 7-7M12 18V5',
    recenter:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    route: 'M3 19L11 4l10 15-10-4zM11 4v11',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    guides: 'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15',
    options: 'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0m6 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0',
    tag: 'M3 3h9l10 10-9 9L3 12zM8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
    pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    save: 'M6 3h12v18l-6-4-6 4z',
    close: 'M6 6l12 12M6 18L18 6',
    focus: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path[name]+'"/></svg>';
  const words = {
    instruments:['Flight data','飛行數據','飞行数据'],
    groundSpeed:['Speed','地速','地速'], relativeAlt:['Altitude','相對高度','相对高度'],
    bearing:['Heading','航向','航向'], homeRange:['Home','起飛點距離','起飞点距离'],
    speed:['Flight speed','飛行速度','飞行速度'],
    cine:['Cine','電影','电影'], normal:['Normal','普通','普通'], sport:['Sport','運動','运动'],
    rudder:['Height & turn','升降及轉向','升降和转向'],
    flight:['Move','移動','移动'],
    drone:['Drone view','航拍視角','航拍视角'],
    walk:['Fly','飛行','飞行'], stop:['Stop','停止','停止'],
    walkHint:['Fly forward · WASD or arrow keys · Hold Shift to fly faster','向前飛行 · WASD 或方向鍵 · Shift 加速','向前飞行 · WASD 或方向键 · Shift 加速'],
    move:['Move · drag or use arrow keys','移動 · 拖動或使用方向鍵','移动 · 拖动或使用方向键'],
    altitude:['Camera height','鏡頭高度','镜头高度'],
    rise:['Raise camera (Page Up)','升高鏡頭 (Page Up)','升高镜头 (Page Up)'],
    lower:['Lower camera (Page Down)','降低鏡頭 (Page Down)','降低镜头 (Page Down)'],
    level:['Reset height offset','重設高度差','重置高度差'],
    pan:['Pan','平移','平移'], orbit:['Orbit','旋轉','旋转'],
    left:['Rotate left','向左旋轉','向左旋转'],right:['Rotate right','向右旋轉','向右旋转'],
    up:['Look up','向上看','向上看'],down:['Look down','向下看','向下看'],
    recenter:['Reset camera','重設鏡頭','重置镜头'],
    places:['Places','地點','地点'], find:['Find a place','尋找地點','查找地点'],
    photos:['Photos','實景照片','实景照片'],
    registered:['Photo crop fitted to a mapped wall · approximate alignment','照片局部按牆面粗略對位','照片局部按墙面粗略对位'],
    reference:['Site photograph · the map model is illustrative','實景參考照片 · 地圖模型為示意圖','实景参考照片 · 地图模型为示意图'],
    original:['Original photo','照片來源','照片来源'],
    saved:['Saved','已儲存','已保存'], guides:['Local guides','地區指南','地区指南'],
    options:['Map settings','地圖設定','地图设置'], focus:['Clear view','全景模式','全景模式'],
    display:['Display','顯示','显示'], camera:['Camera','鏡頭','镜头'], info:['Sources','資料來源','资料来源'],
    close:['Close','關閉','关闭'], save:['Save place','儲存地點','保存地点'],
    aerial:['Aerial imagery at high zoom','放大時顯示航拍影像','放大时显示航拍影像'],
    auto:['Hide panels while moving','移動時隱藏面板','移动时隐藏面板'],
    theme:['Dark panels','深色面板','深色面板'], empty:['No matching places','沒有符合的地點','没有匹配的地点'],
    none:['Bookmark a place to see it here.','儲存地點後會在此顯示。','保存地点后会在此显示。'],
    more:['Show more','顯示更多','显示更多'], light:['Lighting','光線','光线'],
    browse:['Browse all','瀏覽全部','浏览全部'], featured:['Featured places','精選地點','精选地点'],
    labels:['Labels','標籤','标签'], map:['Hong Kong Map Explorer','香港地圖探索','香港地图探索']
  };
  const tr = key => words[key][Math.max(0,['en','zh-HK','zh-CN'].indexOf(language.value))];
  const root = document.createElement('div');
  root.id = 'hd';
  root.innerHTML = `
    <div class="hd-brand hd-bar">${icon('route')}<div>Harbour Dispatch<small data-text="map"></small></div></div>
    <nav class="hd-tools hd-bar">
      <button data-panel="places" data-tip="find">${icon('search')}</button>
      <button data-panel="guides" data-tip="guides">${icon('guides')}</button>
      <button data-panel="options" data-tip="options">${icon('options')}</button>
      <button id="hd-focus" data-tip="focus" aria-pressed="false">${icon('focus')}</button>
    </nav>
    <div id="hd-telemetry" role="group" data-tip="instruments" hidden>
      <div><span data-text="groundSpeed"></span><b>0.0 m/s</b></div>
      <div><span data-text="relativeAlt"></span><b>0.0 m</b></div>
      <div><span data-text="bearing"></span><b>—</b></div>
      <div><span data-text="homeRange"></span><b>0.0 m</b></div>
    </div>
    <div class="hd-inspect"></div>
    <div class="hd-current hd-bar">${icon('pin')}</div>
    <div class="hd-zoom hd-bar"></div>
    <div id="hd-stick" role="group" tabindex="0" data-tip="move" hidden>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M43 15l7-6 7 6M43 85l7 6 7-6M15 43l-6 7 6 7M85 43l6 7-6 7"/>
        <circle cx="50" cy="50" r="29"/>
      </svg>
      <i></i>
    </div>
    <div id="hd-altitude"  class="hd-bar" role="group" hidden>
      <select id="hd-speed" data-tip="speed" hidden>
        <option value="cine" data-text="cine"></option>
        <option value="normal" data-text="normal" selected></option>
        <option value="sport" data-text="sport"></option>
      </select>
      <button data-tip="rise">${icon('rise')}</button>
      <button data-tip="level"><span data-text="altitude"></span><b aria-live="polite"></b></button>
      <button data-tip="lower">${icon('lower')}</button>
    </div>
    <div id="hd-navigation"  class="hd-bar" role="group" hidden>
      <button id="hd-walk" data-tip="walkHint" aria-pressed="false" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="5" r="3.5"/><circle cx="19" cy="5" r="3.5"/><circle cx="5" cy="19" r="3.5"/><circle cx="19" cy="19" r="3.5"/><path d="M5 5l14 14M19 5 5 19"/><rect x="9" y="9" width="6" height="6" rx="2" fill="currentColor"/></svg>
        <span data-text="walk"></span>
      </button>
      <div class="hd-drag">
        <button data-text="pan" data-tip="pan"></button>
        <button data-text="orbit" data-tip="orbit"></button>
      </div>
      ${['left','right','up','down','recenter'].map(key=>`<button data-tip="${key}">${icon(key)}</button>`).join('')}
    </div>
    <svg id="hd-photo-plan" aria-hidden="true" hidden><line/><path/><circle r="5"/></svg>
    <button id="hd-photo" hidden><img alt=""><canvas hidden width="260" height="184" aria-hidden="true"></canvas><span></span></button>
    <dialog id="hd-comparison" translate="no">
      <header><h2></h2><button data-tip="close">${icon('close')}</button></header>
      <img alt=""><p></p><footer><span></span> · <a target="_blank" rel="noopener" data-text="original"></a> · <a target="_blank" rel="noopener"></a></footer>
      <div id="hd-angles"></div>
    </dialog>
    <aside id="hd-panel"  hidden>
      <header><h2></h2><button data-tip="close">${icon('close')}</button></header>
      <div id="hd-places" translate="no">
        <label class="hd-search">${icon('search')}<input type="search" id="hd-query"><kbd>⌘ K</kbd></label>
        <div class="hd-tabs"><button data-text="places"></button><button data-text="photos"></button><button data-text="saved"></button></div>
        <div id="hd-results"></div>
      </div>
      <div id="hd-guides"></div>
      <div id="hd-options">
        <div class="hd-tabs"><button data-text="display"></button><button data-text="camera"></button><button data-text="info"></button></div>
        <div id="hd-display">
          <h3 data-text="light"></h3>
          <label><span data-text="aerial"></span><input type="checkbox" id="hd-aerial"></label>
          <label><span data-text="theme"></span><input type="checkbox" id="hd-theme"></label>
          <label><span data-text="auto"></span><input type="checkbox" id="hd-auto" checked></label>
        </div>
        <div id="hd-camera"></div><div id="hd-info"></div>
      </div>
    </aside>`;
  document.body.append(root);
  const one = s => root.querySelector(s);
  const panel = $('hd-panel'), input = $('hd-query'), results = $('hd-results');
  const modes = document.querySelector('.map-view-row > .camera-switch');
  modes.classList.add('hd-modes','hd-bar');
  root.prepend(modes);
  $('view-first').dataset.text='drone';
  $('view-first').dataset.tip='drone';
  const labels = $('map-labels');
  labels.dataset.tip = 'labels';
  labels.insertAdjacentHTML('afterbegin',icon('tag'));
  one('[data-panel="guides"]').after(labels);
  one('.hd-current').append(select,$('finder-name'));
  const controls = document.querySelector('.map-controls');
  one('.hd-zoom').append(controls.querySelector(':scope > .map-adjust'));
  // Keep the stick pointer separate from the map's look and pinch gestures.
  const stick=$('hd-stick'), thumb=stick.querySelector('i');
  const rudder=stick.cloneNode(true);
  rudder.id='hd-rudder';
  rudder.dataset.tip='rudder';
  rudder.tabIndex=-1;
  rudder.querySelector('path').setAttribute('d','M43 15l7-6 7 6M43 85l7 6 7-6M9 47q7-10 13 0M9 40v7h7M91 47q-7-10-13 0M91 40v7h-7');
  stick.before(rudder);
  for(const pad of [rudder,stick]){
    const label=document.createElement('span');
    label.dataset.text=pad===stick?'flight':'rudder';
    pad.append(label);
  }
  const mobile=matchMedia('(any-pointer:coarse), (max-width:780px)');
  const keys=new Set(), walk=$('hd-walk');
  let walking=false;
  function autoWalk(on){
    walking=on;
    walk.setAttribute('aria-pressed',String(on));
    const label=walk.querySelector('span');
    label.dataset.text=on?'stop':'walk';
    label.textContent=tr(label.dataset.text);
    walk.dataset.tip=on?'stop':'walkHint';
    walk.title=tr(walk.dataset.tip);
    walk.setAttribute('aria-label',walk.title);
  }
  walk.onclick=()=>{
    const start=!walking;
    stopStick();
    if(start){
      autoWalk(true);
      steer(0,-1);
    }
  };
  let pointer=null, frame=0, previous=0, right=0, forward=0;
  // The map owns pinch and drag. Forward only the newest single-finger
  // position per frame, keeping the original pointer ID and capture target.
  // Stick touches are captured outside the scene and never count as a pinch.
  const touches=new Set();
  let pendingLook=null,lookFrame=0;
  function flushLook(){
    cancelAnimationFrame(lookFrame);
    lookFrame=0;
    const sample=pendingLook;
    pendingLook=null;
    if(sample && scene.dataset.onboard==='true' && touches.has(sample.pointerId)){
      scene.dispatchEvent(new PointerEvent('pointermove',sample));
    }
  }
  scene.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    flushLook();
    touches.add(e.pointerId);
  },true);
  scene.addEventListener('pointermove',e=>{
    if(!e.isTrusted || scene.dataset.onboard!=='true' ||
       touches.size!==1 || !touches.has(e.pointerId))return;
    e.stopImmediatePropagation();
    pendingLook=e;
    if(!lookFrame)lookFrame=requestAnimationFrame(flushLook);
  },true);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    scene.addEventListener(type,e=>{
      if(!touches.has(e.pointerId))return;
      if(type==='pointerup')flushLook();
      touches.delete(e.pointerId);
    },true);
  }
  function clearLook(){
    touches.clear();
    flushLook();
  }
  window.addEventListener('blur',clearLook);
  document.addEventListener('visibilitychange',clearLook);
  select.addEventListener('change',clearLook);
  new MutationObserver(clearLook).observe(scene,{attributes:true,attributeFilter:['data-onboard']});

  // Full stick rates in metres/second and degrees/second. Keep the
  // existing Normal response and the same collision sweep in every mode.
  const speedPicker=$('hd-speed');
  const profiles={
    cine:  {speed:3, climb:2, yaw:35, response:.12},
    normal:{speed:7, climb:6, yaw:85, response:.055},
    sport: {speed:15,climb:9, yaw:125,response:.035}
  };
  speedPicker.onchange=()=>speedPicker.blur();
  let velocityX=0,velocityY=0;
  let pilot=null,yaw=0,climb=0,turnRate=0,liftRate=0;
  function scheduleFlight(){
    if(!(right||forward||yaw||climb)){
      cancelAnimationFrame(frame);
      frame=0;
    }else if(!frame){
      previous=performance.now();
      frame=requestAnimationFrame(step);
    }
  }
  function step(now){
    frame=0;
    if(stick.hidden||!panel.hidden||root.classList.contains('hd-clear')||document.hidden||document.querySelector('dialog[open]')){
      stopStick();
      return;
    }
    const dt=Math.min(.1,Math.max(0,(now-previous)/1000));
    previous=now;
    const drone=scene.dataset.onboard==='true';
    const mode=drone ? profiles[speedPicker.value] : profiles.normal;
    // Fly and unmodified keys cruise at the same fraction of full speed.
    const cruise=walking || (drone && keys.size && !keys.has('Shift'));
    const pace=mode.speed/7*(cruise ? 2.6/7 : 1);
    // Apply heading before translating. Ease changes in thumb pressure
    // independently of refresh rate, with no coast on release.
    if(pendingLook)flushLook();
    const blend=pointer!==null && drone ? -Math.expm1(-dt/mode.response) : 1;
    velocityX+=(right-velocityX)*blend;
    velocityY+=(forward-velocityY)*blend;
    const response=-Math.expm1(-dt/(mode.response+.02));
    turnRate=yaw ? turnRate+(yaw-turnRate)*response : 0;
    liftRate=climb ? liftRate+(climb-liftRate)*response : 0;
    if(turnRate)ExplorerMarket.turn(turnRate*mode.yaw*dt);
    if(liftRate && dt)lift.move(Math.sign(liftRate),Math.abs(liftRate)*mode.climb*dt);
    if(dt && (right||forward)){
      const moved=ExplorerMarket.move(velocityX,velocityY,dt*pace);
      if(drone)showSpeed(ExplorerMarket.travelled/dt);
      if(walking && moved===false){stopMotion();return;}
    }
    frame=requestAnimationFrame(step);
  }
  function steer(x,y){
    const radius=Math.hypot(x,y);
    const length=Math.min(1,radius);
    const gain=Math.max(0,(length-.12)/.88)**1.5;
    right=gain*x/(radius||1);
    forward=-gain*y/(radius||1);
    drawPad(stick,thumb,x,y,gain>0);
    if(!gain){velocityX=velocityY=0;showSpeed(0);}
    scheduleFlight();
  }
  function drawPad(pad,knob,x,y,active){
    const scale=30/Math.max(1,Math.hypot(x,y));
    knob.style.transform='translate('+x*scale+'%,'+y*scale+'%)';
    pad.classList.toggle('moving',active);
  }
  const leftKnob=rudder.querySelector('i');
  function adjust(x,y){
    // Independent dead zones prevent a slight diagonal from changing height.
    const axis=v=>Math.sign(v)*(Math.max(0,Math.min(1,Math.abs(v))-.14)/.86)**1.5;
    yaw=axis(x);
    climb=axis(-y);
    if(!yaw)turnRate=0;
    if(!climb)liftRate=0;
    drawPad(rudder,leftKnob,x,y,!!(yaw||climb));
    scheduleFlight();
  }
  function stopMotion(){
    if(walking)autoWalk(false);
    const id=pointer;
    pointer=null;
    keys.clear();
    steer(0,0);
    if(id!==null && stick.hasPointerCapture(id))stick.releasePointerCapture(id);
  }
  function stopRudder(){
    const id=pilot;
    pilot=null;
    adjust(0,0);
    if(id!==null && rudder.hasPointerCapture(id))rudder.releasePointerCapture(id);
  }
  function stopStick(){
    stopMotion();
    stopRudder();
  }
  function bindPad(pad,left){
    let origin;
    const active=()=>left?pilot:pointer;
    function aim(e){
      if(e.pointerId!==active())return;
      const x=(e.clientX-origin.x)/origin.range,y=(e.clientY-origin.y)/origin.range;
      if(left)adjust(x,y);
      else steer(x,y);
    }
    pad.onpointerdown=e=>{
      if(e.button!==0||active()!==null)return;
      e.preventDefault();
      if(left)pilot=e.pointerId;
      else{
        if(walking)autoWalk(false);
        keys.clear();
        pointer=e.pointerId;
      }
      pad.setPointerCapture(e.pointerId);
      const box=pad.getBoundingClientRect();
      origin={x:box.left+box.width/2,y:box.top+box.height/2,range:box.width*.30};
      aim(e);
    };
    pad.onpointermove=aim;
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
      if(active()===e.pointerId)(left?stopRudder:stopMotion)();
    };
  }
  bindPad(stick,false);
  bindPad(rudder,true);
  const directions={w:'ArrowUp',s:'ArrowDown',a:'ArrowLeft',d:'ArrowRight'};
  function walkKey(e){
    // The camera buttons send non-bubbling look events directly to the scene.
    if(!e.bubbles||pointer!==null||stick.hidden)return;
    const first=scene.dataset.onboard==='true';
    if(!first && e.target!==stick)return;
    if(e.key==='Escape'){stopStick();return;}
    const letter=e.key.toLowerCase();
    const arrow=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key);
    if(!arrow && !(first && (Object.hasOwn(directions,letter)||e.key==='Shift')))return;
    if(!panel.hidden||document.querySelector('dialog[open]')||
       e.target.closest('input,select,textarea,[contenteditable]')||e.metaKey||e.altKey||e.ctrlKey){
      if(keys.size)stopStick();
      return;
    }
    const key=arrow||e.key==='Shift' ? e.key : letter;
    if(key!=='Shift'){
      e.preventDefault();
      e.stopPropagation();
      if(walking)autoWalk(false);
    }
    if(e.type==='keydown'){
      if(e.repeat && !keys.has(key))return;
      keys.add(key);
      if(e.shiftKey)keys.add('Shift');
    }else keys.delete(key);
    if(key==='Shift')return;
    const held=k=>Number(keys.has(k)||keys.has(directions[k]));
    steer(held('d')-held('a'),held('s')-held('w'));
  }
  document.addEventListener('keydown',walkKey,true);
  document.addEventListener('keyup',walkKey,true);
  stick.onblur=()=>{if(pointer===null&&!walking)stopMotion();};
  window.addEventListener('blur',stopStick);
  document.addEventListener('visibilitychange',stopStick);
  select.addEventListener('change',stopStick);
  const navigation=$('hd-navigation');
  const altitude=$('hd-altitude'), lift=window.ExplorerAltitude;
  const instruments=$('hd-telemetry');
  const [speedDial,altDial,headingDial,homeDial]=instruments.querySelectorAll('b');
  const bearings=['N','NE','E','SE','S','SW','W','NW'];
  let takeoff=null;
  function display(dial,text){
    if(dial.textContent!==text)dial.textContent=text;
  }
  function showSpeed(value){
    display(speedDial,value.toFixed(1)+' m/s');
  }
  function metres(value){
    if(Math.abs(value)>=1000)return (value/1000).toFixed(2)+' km';
    return (Math.round(value*10)/10).toFixed(1)+' m';
  }
  // Use the rendered eye, including terrain and lift. Home is a horizontal
  // straight-line range, independent of heading and the route flown.
  lift.onFlight=(map,elevation,place)=>{
    if(!takeoff||takeoff.place!==place){
      takeoff={x:map.x,y:map.y,elevation,place};
    }
    const degrees=((map.angle+map.onboard.yaw)%360+360)%360;
    const heading=String(Math.round(degrees)%360).padStart(3,'0');
    display(headingDial,heading+'° '+bearings[Math.round(degrees/45)%8]);
    display(altDial,metres(elevation-takeoff.elevation));
    display(homeDial,metres(Math.hypot((map.x-takeoff.x)*87,(map.y-takeoff.y)*58)));
  };
  select.addEventListener('change',()=>{takeoff=null;});
  const readout=one('#hd-altitude b');
  lift.changed=value=>{
    const rounded=Math.round(value*10)/10;
    const text=(rounded>0?'+':'')+rounded+' m';
    if(readout.textContent!==text)readout.textContent=text;
  };
  lift.changed(lift.metres);
  one('#hd-altitude [data-tip="level"]').onclick=()=>lift.move(0);
  $('map-reset').addEventListener('click',()=>lift.move(0));
  select.addEventListener('change',()=>lift.move(0));
  // Mirror the native drag tools, including changes made in Settings.
  const dragButtons=[...navigation.querySelectorAll('.hd-drag button')];
  const syncCamera=()=>{
    navigation.hidden=scene.dataset.orbit!=='true';
    altitude.hidden=stick.hidden=navigation.hidden;
    walk.hidden=scene.dataset.onboard!=='true';
    instruments.hidden=speedPicker.hidden=walk.hidden;
    if(walk.hidden)takeoff=null;
    else if(!takeoff)lift.refresh();
    rudder.hidden=stick.hidden||walk.hidden||!mobile.matches;
    root.classList.toggle('dual',!rudder.hidden);
    one('.hd-drag').hidden=!walk.hidden;
    if(!walk.hidden)$('map-keys').textContent=tr('walkHint');
    for(const button of dragButtons){
      button.setAttribute('aria-pressed',$('drag-'+button.dataset.text).getAttribute('aria-pressed'));
    }
  };
  mobile.addEventListener('change',()=>{stopStick();syncCamera();});
  window.addEventListener('orientationchange',stopStick);
  const cameraObserver=new MutationObserver(syncCamera);
  new MutationObserver(stopStick).observe(scene,{attributes:true,attributeFilter:['data-orbit','data-onboard']});
  cameraObserver.observe(scene,{attributes:true,attributeFilter:['data-orbit','data-onboard']});
  for(const button of dragButtons){
    const native=$('drag-'+button.dataset.text);
    button.onclick=()=>native.click();
    cameraObserver.observe(native,{attributes:true,attributeFilter:['aria-pressed']});
  }
  syncCamera();
  function repeatButton(button,turn){
    let ticks=0;
    let timer,repeated=false;
    const stop=()=>clearTimeout(timer);
    const repeat=()=>{
      if(navigation.hidden||document.hidden)return;
      repeated=true;
      turn(++ticks);
      timer=setTimeout(repeat,120);
    };
    button.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      stop();
      repeated=false;
      ticks=0;
      button.setPointerCapture(e.pointerId);
      timer=setTimeout(repeat,340);
    };
    button.onpointercancel=button.onlostpointercapture=button.onpointerup=stop;
    window.addEventListener('blur',stop);
    button.onclick=e=>{if(!repeated||e.detail===0)turn(0);};
  }
  // The scene's arrow handler already accounts for first-person pitch,
  // terrain tilt limits, heading wrap and the renderer's redraw cycle.
  for(const direction of ['Left','Right','Up','Down']){
    const button=one('#hd-navigation [data-tip="'+direction.toLowerCase()+'"]');
    repeatButton(button,()=>scene.dispatchEvent(new KeyboardEvent('keydown',{
      key:'Arrow'+direction,shiftKey:scene.dataset.onboard!=='true',cancelable:true
    })));
  }
  for(const [key,direction] of [['rise',1],['lower',-1]]){
    repeatButton(one('#hd-altitude [data-tip="'+key+'"]'),ticks=>{
      lift.move(direction,ticks>18?10:ticks>6?5:1);
    });
  }
  document.addEventListener('keydown',e=>{
    if(altitude.hidden||!panel.hidden||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||
      e.target.closest('input,select,textarea,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    if(e.key!=='PageUp'&&e.key!=='PageDown')return;
    e.preventDefault();
    lift.move(e.key==='PageUp'?1:-1,e.shiftKey?5:1);
  });
  one('#hd-navigation [data-tip="recenter"]').onclick=()=>{
    stopStick();
    if(scene.dataset.onboard==='true'||!select.value)$('map-reset').click();
    else select.dispatchEvent(new Event('change',{bubbles:true}));
  };
  const finder = document.querySelector('.place-finder');
  finder.querySelector('label[for="place-select"]').classList.add('sr');
  $('hd-guides').append(finder,$('explore-hong-kong'),$('study-panel'),$('what-if-note'));
  // Site-specific tour buttons and guide panels are installed by the map.
  for (const node of [...controls.children]) {
    if (node.id.endsWith('-tour') || node.tagName === 'NAV') $('hd-guides').append(node);
  }
  // Building and terrain inspectors must remain directly reachable on deep links.
  one('.hd-inspect').append(...document.querySelectorAll('.monitor > button'));
  for (const node of document.querySelectorAll('.monitor > :is(section,p,#platform-panel,.chart-key)')) {
    if (!node.classList.contains('sr')) $('hd-guides').append(node);
  }
  $('hd-display').querySelector('h3').after($('explorer-lighting'),$('explorer-views'),$('scenery-tools'));
  $('hd-display').append(document.querySelector('.language-picker'),$('simulation-directory'));
  $('hd-camera').append(controls);
  // Keep the native status line visible while terrain loads or WebGL fails.
  const status = $('map-view-note');
  root.append(status);
  function updateStatus() {
    const normal = ['North-up · low graphics','Orbit the harbour','First person','Onboard camera'];
    status.hidden = normal.some(text => HarbourLanguage.translate(text) === status.textContent);
  }
  new MutationObserver(updateStatus).observe(status,{childList:true,subtree:true,characterData:true});
  updateStatus();
  $('hd-info').append(...document.querySelectorAll('main > .map-sources'));
  // Keep attribution on the map, including in clear view.
  const credit = document.querySelector('.landsd-photo-credit').cloneNode(true);
  credit.className = 'hd-lands';
  credit.title = credit.textContent.trim();
  document.body.append(credit);
  $('hd-info').insertAdjacentHTML('afterbegin', `<p class="map-sources">
    Aerial Photograph from Lands Department · © Hong Kong SAR Government.
    <a href="https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI" target="_blank" rel="noopener">Imagery Map</a>
    and <a href="https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158" target="_blank" rel="noopener">Building</a>
    via the CSDI Portal. Rights belong to the Government and relevant rights holders.
    Enable aerial imagery in Display to see photography and surveyed roof shading at close zoom.
    The private preview loads nearby tiles across Hong Kong. Offline coverage includes parts of Tsim Sha Tsui, Central and Wan Chai.
    Photos in Places are dated Wikimedia Commons references. Tap the photograph to see its creator, source and licence.
    Cropped wall images use the original photo licence. Placement is approximate and covers only part of the building.
    Other façades, balconies and rooftop equipment are illustrative. District styles are approximate. Shopfronts and signs are fictional illustrations on surveyed buildings.</p>`);
  const storageKey = 'harbour.explorer.bookmarks';
  let saved = new Set();
  try { saved = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]')); } catch {}
  const featured = ['outdoor-victoria-harbour','outdoor-repulse-bay','tech','the-peak',
    'outdoor-hong-kong-international-airport','outdoor-tsim-sha-tsui-clock-tower'];
  const aliases = new Map();
  for (const row of HarbourMessages) for (const word of row) aliases.set(word,row.join(' '));
  let places, active = '', savedOnly = false, photosOnly=false, limit = 30;
  const {photos,types}=ExplorerFacades;
  const preview=$('hd-photo'), comparison=$('hd-comparison');
  function showReference(){
    setPhotoLimit();
    const photo=photos.get(scene.dataset.northPlace);
    preview.hidden=!photo;
    ExplorerFacades.plan();
    if(!photo)return;
    const {name,year,url,author,license,terms,source}=photo;
    preview.title=name+' · '+author+' · '+license;
    preview.setAttribute('aria-label',preview.title+' · '+year);
    ExplorerFacades.detailCard(preview,photo);
    preview.querySelector('img').src=url;
    preview.querySelector('span').textContent=year+'  +';
    preview.onclick=()=>{
      stopStick();
      comparison.querySelector('h2').textContent=name;
      const img=comparison.querySelector('img');
      img.alt=name+' · '+year;
      img.src=url;
      comparison.querySelector('p').textContent=tr(photo.wall?'registered':'reference');
      comparison.querySelector('footer span').textContent=year+' · '+author+' · Wikimedia Commons';
      const [link,rights]=comparison.querySelectorAll('a');
      link.href=source;
      rights.textContent=license;
      if(terms)rights.href=terms;else rights.removeAttribute('href');
      const angles=$('hd-angles');
      angles.replaceChildren();
      if(photo.wall?.group){
        for(const other of photos.values()){
          if(other===photo||other.wall?.group!==photo.wall.group)continue;
          const button=document.createElement('button');
          button.type='button';
          const thumbnail=new Image();
          thumbnail.alt='';
          thumbnail.src=other.thumb;
          const label=document.createElement('span');
          const [building,view]=other.name.split(' · ');
          label.textContent=view&&name.split(' · ')[0]===building ? view : other.name;
          button.setAttribute('aria-label',other.name);
          button.append(thumbnail,label);
          button.onclick=()=>{
            comparison.close();
            select.value=other.key;
            select.dispatchEvent(new Event('change',{bubbles:true}));
          };
          angles.append(button);
        }
      }
      comparison.showModal();
      comparison.scrollTop=0;
    };
  }
  comparison.querySelector('button').onclick=()=>comparison.close();
  new MutationObserver(showReference).observe(scene,{attributes:true,attributeFilter:['data-north-place']});
  showReference();
  function indexPlaces() {
    places = Array.from(select.options, option => {
      const name = option.label, area = option.parentElement.label || tr('map');
      return {id:option.value,name,area,option,
        text:[aliases.get(name)||name,area,photos.get(option.value)?.aliases||'',option.value==='north-point-market'?'North Point 北角 wet market shopfronts':'',option.value.replaceAll('-',' ')].join(' ').toLowerCase()};
    });
    places.sort((a,b) => featuredRank(a.id)-featuredRank(b.id));
  }
  function featuredRank(id) {
    const i = featured.indexOf(id);
    return i < 0 ? featured.length : i;
  }
  function render() {
    const q = input.value.trim().toLowerCase();
    const matches = places.filter(p => !p.option.disabled && !p.option.hidden && !p.option.parentElement.hidden &&
      (!photosOnly || photos.has(p.id)) && (!savedOnly || saved.has(p.id)) && p.text.includes(q));
    results.replaceChildren();
    if (!matches.length) results.textContent = tr(savedOnly && !q ? 'none':'empty');
    for (const p of matches.slice(0,limit)) {
      const i = featured.indexOf(p.id);
      if (!q && !savedOnly && !photosOnly && (p === matches[0] || matches.indexOf(p) === featured.length)) {
        const heading = document.createElement('h3');
        heading.textContent = tr(i < 0 ? 'browse':'featured');
        results.append(heading);
      }
      const row = document.createElement('div');
      row.className = 'hd-card';
      row.innerHTML = `<button><i>${i < 0 ? icon('pin'):''}</i><span><strong></strong><small></small></span></button><button>${icon('save')}</button>`;
      const [go,save] = row.children;
      if (i >= 0) go.firstChild.style.backgroundPosition = 'center '+(i*20)+'%';
      go.querySelector('strong').textContent = p.name;
      go.querySelector('small').textContent = p.area;
      const photo=photos.get(p.id);
      if(photo){
        const thumb=new Image();
        thumb.loading='lazy';
        thumb.alt='';
        thumb.src=photo.thumb;
        go.firstChild.replaceChildren(thumb);
        go.querySelector('small').textContent=types[photo.kind]+' · '+photo.year;
        go.title=photo.author+' · '+photo.license;
      }
      go.onclick = () => {
        select.value = p.id;
        select.dispatchEvent(new Event('change',{bubbles:true}));
        input.value = '';
        close();
        scene.focus({preventScroll:true});
      };
      save.title = tr('save')+' · '+p.name;
      save.setAttribute('aria-pressed',saved.has(p.id));
      save.onclick = () => {
        if (saved.has(p.id)) saved.delete(p.id); else saved.add(p.id);
        try { localStorage.setItem(storageKey,JSON.stringify([...saved])); } catch {}
        if (savedOnly) render(); else save.setAttribute('aria-pressed',saved.has(p.id));
      };
      results.append(row);
    }
    if (matches.length > limit) {
      const more = document.createElement('button');
      more.textContent = tr('more');
      more.onclick = () => { limit += 30; render(); };
      results.append(more);
    }
  }
  function localize() {
    for (const el of root.querySelectorAll('[data-text]')) el.textContent = tr(el.dataset.text);
    for (const el of root.querySelectorAll('[data-tip]')) {
      el.title = tr(el.dataset.tip);
      el.setAttribute('aria-label',el.title);
    }
    navigation.setAttribute('aria-label',tr('camera'));
    altitude.setAttribute('aria-label',tr('altitude'));
    input.placeholder = tr('find');
    input.setAttribute('aria-label',tr('find'));
    if (active) panel.querySelector('h2').textContent = tr(active);
    indexPlaces();
    render();
  }
  function tabs(id, choose) {
    const buttons = [...$(id).querySelectorAll('.hd-tabs button')];
    for (const b of buttons) b.onclick = () => {
      for (const peer of buttons) peer.setAttribute('aria-pressed',peer === b);
      choose(b.dataset.text);
    };
    buttons[0].click();
  }
  function close() {
    const opener = one('[aria-expanded="true"][data-panel]');
    if (panel.contains(document.activeElement)) opener?.focus({preventScroll:true});
    panel.hidden = true;
    active = '';
    opener?.setAttribute('aria-expanded','false');
  }
  function open(key) {
    stopStick();
    close();
    active = key;
    one('[data-panel="'+key+'"]').setAttribute('aria-expanded','true');
    for (const id of ['places','guides','options']) $('hd-'+id).hidden = id !== key;
    panel.querySelector('h2').textContent = tr(key);
    panel.dataset.for = key;
    panel.hidden = false;
    panel.scrollTop = 0;
    if (key === 'places') {
      indexPlaces();
      one('#hd-places .hd-tabs button').click();
    }
  }
  for (const button of root.querySelectorAll('[data-panel]')) {
    button.setAttribute('aria-controls',panel.id);
    button.setAttribute('aria-expanded','false');
    button.onclick = () => active === button.dataset.panel ? close() : open(button.dataset.panel);
  }
  panel.querySelector('header button').onclick = close;
  language.addEventListener('change',localize);
  input.oninput = () => { limit = 30; render(); };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) results.querySelector('.hd-card button')?.click(); };
  $('hd-aerial').checked = HarbourGroundDetail.aerial.enabled;
  $('hd-aerial').onchange = e => { HarbourGroundDetail.aerial.enabled = e.target.checked; };
  $('hd-theme').onchange = e => root.classList.toggle('hd-dark',e.target.checked);
  $('hd-focus').onclick = e => {stopStick();e.currentTarget.setAttribute('aria-pressed',root.classList.toggle('hd-clear'));};
  document.addEventListener('keydown',e => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (root.classList.contains('hd-clear')) $('hd-focus').click();
      else if (e.target !== select) close();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (root.classList.contains('hd-clear')) $('hd-focus').click();
      open('places');
      input.select();
    }
  });
  let timer;
  function moving() {
    if (!$('hd-auto').checked || panel.hidden) return;
    root.classList.add('hd-moving');
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove('hd-moving'),750);
  }
  scene.addEventListener('pointermove',e => { if (e.buttons) moving(); },{passive:true});
  scene.addEventListener('wheel',moving,{passive:true});
  scene.addEventListener('touchmove',moving,{passive:true});
  scene.addEventListener('keydown',e => { if (/^Arrow|^[-+=]$/.test(e.key)) moving(); });
  one('.hd-zoom').addEventListener('click',moving);
  localize();
  tabs('hd-places',name => { savedOnly = name === 'saved'; photosOnly=name==='photos'; limit = 30; render(); });
  tabs('hd-options',name => {
    for (const id of ['display','camera','info']) $('hd-'+id).hidden = id !== name;
  });
  document.documentElement.classList.add('hd-ready');
  window.dispatchEvent(new Event('resize'));
})();
