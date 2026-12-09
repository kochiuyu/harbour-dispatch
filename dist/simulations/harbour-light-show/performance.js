/* Weather and choreography for the classroom light show on the shared map. */
const HarbourPerformance = (() => {
  'use strict';
  const { ledger, terms } = typeof module === 'undefined' ? HarbourShowEconomics : require('./economics.js');
  const festival = typeof module === 'undefined' ? HarbourFestival : require('./festival.js');
  const rules = { windHold: 30, minimumVisibility: 2 };
  const nights = [
    { run: { wind: 12, visibility: 8 }, delay: { wind: 18, visibility: 5 } },
    { run: { wind: 12, visibility: 0.8 }, delay: { wind: 12, visibility: 6 } },
    { run: { wind: 38, visibility: 7 }, delay: { wind: 34, visibility: 8 } }
  ];
  const duration = 31;
  const actions = ['run', 'delay', 'cancel'];
  function decide(action, forecast) {
    if (!actions.includes(action)) throw new RangeError('Unknown show decision');
    const slot = action === 'cancel' ? null : { ...forecast[action] };
    let status = 'cancelled';
    if (slot) {
      if (slot.wind >= rules.windHold) status = 'grounded';
      else if (slot.visibility < rules.minimumVisibility) status = 'recalled';
      else status = 'completed';
    }
    const end = status === 'completed' ? duration : status === 'recalled' ? 9 : 0;
    return { action, slot, status, end, ...ledger(action, status === 'completed' ? terms.fee : 0) };
  }
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Each lamp keeps its identity through the same sequence of target shapes.
  // Positions are in stage-height units so the formations retain their proportions.
  const count = 80;
  const tau = 2 * Math.PI;
  // Each stroke spends its share of the 80 lamps evenly along its length.
  function stroke(vertices, lamps) {
    const lengths=vertices.slice(0,-1).map(([x,y],i)=>{
      const next=vertices[i+1];
      return Math.hypot(next[0]-x,next[1]-y);
    });
    const total=lengths.reduce((sum,n)=>sum+n,0);
    return Array.from({length:lamps},(_,i)=>{
      let offset=total*(i+.5)/lamps, edge=0;
      while(edge<lengths.length-1 && offset>=lengths[edge])offset-=lengths[edge++];
      const a=vertices[edge],b=vertices[edge+1],t=offset/lengths[edge];
      return [(a[0]+(b[0]-a[0])*t)*.205,-.45+(a[1]+(b[1]-a[1])*t)*.205];
    });
  }
  function outline(vertices) {
    return stroke([...vertices, vertices[0]], count);
  }
  function arc(radius, start, sweep, steps) {
    return Array.from({length:steps+1}, (_,i)=>{
      const angle=start+sweep*i/steps;
      return [radius*Math.cos(angle),radius*Math.sin(angle)];
    });
  }
  function rotate([x,y], angle) {
    return [x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
  }
  const shapes={
    junk:[
      ...stroke([[-1.2,.44],[1.17,.31],[.83,.78],[-.82,.82],[-1.2,.44]],27),
      ...stroke([[-.27,.31],[-.27,-1.04],[.05,-.85],[.26,-.43],[.37,.15],[-.27,.31]],25),
      ...stroke([[.46,.24],[.46,-.69],[.73,-.51],[.94,.06],[.46,.24]],16),
      ...stroke([[-.87,.35],[-.41,-.55],[-.41,.22],[-.87,.35]],12)
    ],
    comet:[
      ...stroke(arc(.34,0,tau,32).map(([x,y])=>[.61+x,y-.28]),26),
      ...stroke([[.46,-.54],[-.22,-.57],[-.88,-.36],[-1.32,-.04]],18),
      ...stroke([[.28,-.27],[-.24,-.20],[-.81,.08],[-1.32,.56]],19),
      ...stroke([[.56,.02],[-.02,.16],[-.57,.46],[-.99,.83]],17)
    ],
    pinwheel:Array.from({length:4},(_,arm)=>
      stroke([[.10,0],[.40,-.20],[.74,-.14],[1,.13],[.73,.25],[.41,.25],[.10,0]]
        .map(point=>rotate(point,arm*tau/4)),20)).flat(),
    snowflake:[
      ...stroke(arc(.18,0,tau,12),14),
      ...Array.from({length:6},(_,arm)=>{
        const turn=points=>points.map(point=>rotate(point,arm*tau/6));
        return [...stroke(turn([[0,-.18],[0,-1.06]]),7),
          ...stroke(turn([[-.25,-.78],[0,-.54]]),2),...stroke(turn([[.25,-.78],[0,-.54]]),2)];
      }).flat()
    ],
    clock:[
      ...stroke(arc(.98,0,tau,64),52),...stroke([[-.02,-.77],[0,0]],12),
      ...stroke([[0,0],[-.51,-.26]],8),
      ...Array.from({length:4},(_,i)=>stroke([[0,-.91],[0,-.79]].map(p=>rotate(p,i*tau/4)),2)).flat()
    ],
    fan:[
      ...stroke(arc(1.30,-Math.PI*.87,Math.PI*.74,36).map(([x,y])=>[x,.56+y]),33),
      ...Array.from({length:7},(_,i)=>{
        const angle=-Math.PI*.87+i*Math.PI*.74/6;
        return stroke([[.12*Math.cos(angle),.56+.12*Math.sin(angle)],
          [1.24*Math.cos(angle),.56+1.24*Math.sin(angle)]],6);
      }).flat(),...stroke([[0,.59],[.04,.83],[.14,.98]],5)
    ],
    tree:outline([[0,-1.14],[.53,-.40],[.30,-.40],[.79,.18],[.49,.18],[1,.77],[.15,.77],[.15,1],[-.15,1],[-.15,.77],[-1,.77],[-.49,.18],[-.79,.18],[-.30,-.40],[-.53,-.40]]),
    burst:outline(Array.from({length:24},(_,i)=>{
      const a=i*tau/24-Math.PI/2,r=i%2?.40:i%4?.85:1.12;
      return [r*Math.cos(a),r*Math.sin(a)];
    })),
    lantern:outline([[-.38,-1],[.38,-1],[.38,-.85],[.68,-.68],[.86,-.35],[.90,.06],[.80,.39],[.56,.61],[.31,.69],[.31,.84],[.10,.84],[.09,1.11],[-.09,1.11],[-.10,.84],[-.31,.84],[-.31,.69],[-.56,.61],[-.80,.39],[-.90,.06],[-.86,-.35],[-.68,-.68],[-.38,-.85]])
  };
  const targets = Array.from({ length: count }, (_, i) => {
    const a = i * tau / count - Math.PI / 2;
    const petal = .13 + .067 * Math.cos(5 * (a + Math.PI / 2));
    const corner = Math.floor(i / 8);
    function vertex(k) {
      const r = k % 2 ? .089 : .208;
      const angle = k * tau / 10 - Math.PI / 2;
      return [r * Math.cos(angle), -.44 + r * Math.sin(angle)];
    }
    const [x0, y0] = vertex(corner), [x1, y1] = vertex(corner + 1);
    const f = i % 8 / 8;
    const u = (i % 40) / 39;
    return {
      pad: [((i % 20) / 19 - .5) * .36, Math.floor(i / 20) * .006],
      wave: [(u - .5) * .68, -.41 + .071 * Math.sin(tau * u) + (i < 40 ? -.025 : .025)],
      flower: [petal * Math.cos(a), -.44 + petal * Math.sin(a)],
      star: [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]
    };
  });
  const featurePairs = [['junk','comet'], ['comet','pinwheel'], ['pinwheel','junk']];
  const themes = {practice:['flower','star'], christmasday:['snowflake','tree'],
    newyear:['clock','burst'], lunar_new_year_1st:['fan','lantern']};
  const scores = Object.fromEntries(Object.entries(themes).map(([name,[accent,finale]])=>[
    name,featurePairs.map(([first,second])=>[
      [0,'pad'],[3.5,'wave'],[5.5,'wave'],[8,first],[10.5,first],[13,accent],[16,accent],
      [18.5,second],[21,second],[24,finale],[28,finale],[duration,'pad']
    ])
  ]));
  const recallCues = [[0,'pad'], [3.5,'wave'], [5,'wave'], [9,'pad']];
  const tones = {pad:'pad',wave:'wave',junk:'star',comet:'wave',pinwheel:'flower',flower:'flower',
    snowflake:'wave',clock:'star',fan:'flower',tree:'star',burst:'star',lantern:'star',star:'star'};
  function cueAt(result, seconds) {
    const programs = scores[result?.festival] || scores.practice;
    const cues = result?.status === 'recalled' ? recallCues : programs[result?.program ?? 0];
    let key = 1;
    while (key < cues.length - 1 && seconds > cues[key][0]) key++;
    const [fromTime, from] = cues[key - 1], [toTime, to] = cues[key];
    const mix = smooth((seconds - fromTime) / (toTime - fromTime));
    const form = (from === 'pad' || (mix >= .5 && to !== 'pad')) ? to : from;
    return {from,to,mix,form};
  }
  function phase(result, seconds) {
    if (!result) return 'ready';
    if (!result.end || seconds >= result.end) return result.status;
    const cue = cueAt(result,seconds);
    if (cue.from === 'pad' && cue.mix < 1) return 'lifting';
    if (cue.to === 'pad' || (result.status === 'recalled' && seconds >= 5)) {
      return result.status === 'recalled' ? 'returnFog' : 'landing';
    }
    return cue.form;
  }
  function pointAt(form,index,seconds) {
    const point = shapes[form]?.[index] || targets[index][form];
    if (form === 'pinwheel') {
      const [x,y] = rotate([point[0],point[1]+.45],seconds*.29);
      return [x,y-.45];
    }
    if (form === 'comet') return [point[0]+.045*Math.sin(seconds*.58),point[1]-.018*Math.sin(seconds*.58)];
    if (form === 'junk') {
      const [x,y] = rotate([point[0],point[1]+.45],.060*Math.sin(seconds*1.3));
      return [x,y-.45+.007*Math.cos(seconds*1.3)];
    }
    return point;
  }
  function pose(index, seconds, result, cue = cueAt(result,seconds)) {
    const {from,to,mix} = cue;
    const [ax,ay] = pointAt(from,index,seconds);
    const [bx,by] = pointAt(to,index,seconds);
    const y = (1 - mix) * ay + mix * by;
    const wind = result?.slot?.wind || 0;
    const drift = wind / rules.windHold * .012 * Math.sin(seconds * 1.7 + index * .035) * clamp(-y * 4, 0, 1);
    return [(1 - mix) * ax + mix * bx + drift, y];
  }

  const copy = {
    en: {
      yacht:'Yacht deck', drone:'Observer drone', rooftop:'Rooftop', roofLocation:'Victoria Dockside rooftop',
      miniMap:'Mini-map', showArea:'Show area', kowloon:'Kowloon', island:'Hong Kong Island',
      free:'Free view', orbit:'Orbit', pan:'Pan', reset:'Recenter show', zoomIn:'Zoom in', zoomOut:'Zoom out',
      moveHint:'Drag the map to orbit or pan. Scroll or pinch to zoom. Arrow keys pan, Shift + arrows orbit, and Home returns to the show.',
      titles:['Clear opening','Fog lifting','Persistent wind','Your own forecast'],
      scenario:'Choose a forecast', avenue:'Avenue of Stars', central:'Central promenade', camera:'Viewpoint', loading:'Loading 3D harbour…', fallback:'3D unavailable · formation diagram', hkt:'HKT', wind:'Wind', vis:'Visibility',
      now:'Booked · 20:00', later:'Backup · 20:15', run:'Run now', delay:'Delay 15 minutes', cancel:'Cancel',
      prompt:'Which slot would you choose?', terms:'Classroom rules and costs',
      rule:(wind,vis)=>`In this exercise, wind of ${wind} km/h or more keeps the fleet grounded. Below ${vis} km visibility, it returns after the first formation.`,
      prices:'Committing a slot costs HK$7,000, even on a wind hold. Waiting adds HK$1,200. A complete show earns HK$12,000. Cancelling before dispatch costs HK$2,000.',
      junk:'Harbour junk', comet:'Passing comet', pinwheel:'Spinning pinwheel', snowflake:'Snowflake', clock:'New Year clock', fan:'Folding fan',
      ready:'Fleet on standby', lifting:'Lift-off', wave:'Harbour wave', flower:'Five-petal flower', star:'Five-point star', landing:'Landing',
      returnFog:'Visibility lost · returning', completed:'Show complete', recalled:'Show cut short', grounded:'Wind hold · no launch', cancelled:'Cancelled · no launch',
      why:{ completed:'The audience saw all five formations and the client paid the full fee.',
        recalled:'The audience lost sight of the wave in the fog. The fleet returned early and the client paid no fee.',
        grounded:'The wind reached the classroom hold threshold. The crew was already booked, and the drones stayed on the ground.',
        cancelled:'You stood the crew down before dispatch. Only the cancellation charge applies.' },
      net:'Net earnings', fee:'Client fee', cost:'Crew', wait:'Wait', cancelCost:'Cancellation',
      skip:'Skip to result', pause:'Pause show', resume:'Resume show', watch:'Watch again', seek:'Show time',
      history:'Compare decisions on this forecast', choice:'Decision', result:'Outcome',
      note:'Map view © OpenStreetMap contributors and Hong Kong Lands Department.', amount:'Illustrative HK dollars',
      changing:'Try another decision with the same forecast.', customHint:'Change one reading to see which decision it affects.'
    },
    'zh-HK': {
      yacht:'遊艇甲板', drone:'空中無人機', rooftop:'大廈天台', roofLocation:'Victoria Dockside 天台',
      miniMap:'小地圖', showArea:'演出區', kowloon:'九龍', island:'香港島',
      free:'自由視角', orbit:'環繞', pan:'平移', reset:'返回演出視角', zoomIn:'放大', zoomOut:'縮小',
      moveHint:'拖曳地圖以環繞或平移，滾動或雙指開合可縮放。方向鍵可平移，Shift 加方向鍵可環繞，Home 鍵可返回演出視角。',
      titles:['天朗氣清','薄霧消散','強風持續','自訂天氣預報'], scenario:'選擇預報', avenue:'星光大道',central:'中環海濱',camera:'觀賞位置',loading:'正在載入維港立體地圖…',fallback:'無法顯示立體地圖 · 編隊示意圖', hkt:'香港時間', wind:'風速',vis:'能見度',
      now:'原定 · 20:00',later:'後備 · 20:15',run:'立即演出',delay:'延遲 15 分鐘',cancel:'取消',
      prompt:'你會選擇哪個時段？',terms:'課堂規則與成本',rule:(wind,vis)=>`本練習設定風速達每小時 ${wind} 公里便要停飛。能見度低於 ${vis} 公里，機隊會在第一個圖案後折返。`,
      prices:'一經調動，機組費用為 HK$7,000，即使因風停飛亦須支付。延遲另付 HK$1,200。完成演出可收 HK$12,000；調動前取消則須付 HK$2,000。',
      junk:'中式帆船',comet:'掠過的彗星',pinwheel:'轉動的風車',snowflake:'雪花',clock:'新年時鐘',fan:'摺扇',
      ready:'機隊候命',lifting:'起飛',wave:'維港波浪',flower:'五瓣花',star:'五角星',landing:'降落',returnFog:'霧中難以看清 · 返航',
      completed:'演出完成',recalled:'演出提早結束',grounded:'風速過高 · 停飛',cancelled:'已取消 · 未有起飛',
      why:{completed:'觀眾能清楚看見全部五個圖案，客戶支付全額演出費。',recalled:'觀眾在霧中看不清波浪圖案。機隊提早返航，客戶毋須支付演出費。',grounded:'風速已達課堂設定的停飛門檻。機組已獲調動，無人機留在地面。',cancelled:'你在調動機組前取消演出，只須支付取消費。'},
      net:'淨收益',fee:'演出收入',cost:'機組費',wait:'等候費',cancelCost:'取消費',skip:'直接查看結果',pause:'暫停演出',resume:'繼續演出',watch:'重看演出',seek:'演出時間',
      history:'比較同一預報下的決定',choice:'決定',result:'結果',note:'地圖影像 © OpenStreetMap 貢獻者及香港地政總署。',amount:'假設金額，以港元計',
      changing:'可用同一天氣預報嘗試其他決定。',customHint:'改動一項讀數，看看哪個決定會受影響。'
    },
    'zh-CN': {
      yacht:'游艇甲板', drone:'空中无人机', rooftop:'楼顶', roofLocation:'Victoria Dockside 楼顶',
      miniMap:'小地图', showArea:'演出区', kowloon:'九龙', island:'香港岛',
      free:'自由视角', orbit:'环绕', pan:'平移', reset:'返回演出视角', zoomIn:'放大', zoomOut:'缩小',
      moveHint:'拖动地图以环绕或平移，滚动或双指开合可缩放。方向键可平移，Shift 加方向键可环绕，Home 键可返回演出视角。',
      titles:['天气晴朗','薄雾消散','强风持续','自定义天气预报'],scenario:'选择预报',avenue:'星光大道',central:'中环海滨',camera:'观看位置',loading:'正在加载维港立体地图…',fallback:'无法显示立体地图 · 编队示意图',hkt:'香港时间',wind:'风速',vis:'能见度',
      now:'原定 · 20:00',later:'备用 · 20:15',run:'立即演出',delay:'延迟 15 分钟',cancel:'取消',
      prompt:'你会选择哪个时段？',terms:'课堂规则与成本',rule:(wind,vis)=>`本练习设定风速达到每小时 ${wind} 公里就要停飞。能见度低于 ${vis} 公里，机队会在第一个图案后返航。`,
      prices:'一经调动，机组费用为 HK$7,000，即使因风停飞也须支付。延迟另付 HK$1,200。完成演出可收 HK$12,000；调动前取消须付 HK$2,000。',
      junk:'中式帆船',comet:'掠过的彗星',pinwheel:'转动的风车',snowflake:'雪花',clock:'新年时钟',fan:'折扇',
      ready:'机队待命',lifting:'起飞',wave:'维港波浪',flower:'五瓣花',star:'五角星',landing:'降落',returnFog:'雾中难以看清 · 返航',
      completed:'演出完成',recalled:'演出提前结束',grounded:'风速过高 · 停飞',cancelled:'已取消 · 没有起飞',
      why:{completed:'观众能清楚看见全部五个图案，客户支付全额演出费。',recalled:'观众在雾中看不清波浪图案。机队提前返航，客户无需支付演出费。',grounded:'风速已达到课堂设定的停飞门槛。机组已调动，无人机留在地面。',cancelled:'你在调动机组前取消演出，只须支付取消费。'},
      net:'净收益',fee:'演出收入',cost:'机组费',wait:'等候费',cancelCost:'取消费',skip:'直接查看结果',pause:'暂停演出',resume:'继续演出',watch:'重看演出',seek:'演出时间',
      history:'比较同一预报下的决定',choice:'决定',result:'结果',note:'地图影像 © OpenStreetMap 贡献者及香港地政总署。',amount:'假设金额，以港元计',
      changing:'可以用同一天气预报尝试其他决定。',customHint:'改动一项读数，看看哪个决定会受影响。'
    }
  };
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');

  function mapFrame(result, seconds, forecast, shore, festivalCode = null) {
    const weather = result?.slot || forecast.run;
    const lost = result?.status === 'recalled' ? smooth((seconds - 3.5) / 2) : 0;
    const fog = clamp((7 - weather.visibility) / 8, 0, .8) * .75 + lost * .35;
    const airborne = result && seconds > 0 && seconds < result.end;
    const cue = airborne ? cueAt(result,seconds) : null;
    const tone = cue ? tones[cue.form] : 'pad';
    const lights = result?.status === 'cancelled' ? [] : targets.map((target,i)=>airborne ? pose(i,seconds,result,cue) : target.pad);
    return { type:'harbour-show-frame', shore, fog, tone, lights, festival:festivalCode };
  }
  function drawDiagram(canvas, frame) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(114,137,159,${frame.fog * .65})`;
    ctx.fillRect(0, 0, w, h);
    const airborne = frame.tone !== 'pad';
    const alpha = airborne ? 1 - frame.fog * .7 : .52;
    const colours = {wave:'#58e4fa',flower:'#f8a6d0',star:'#ffe697',pad:'#fbd8a0'};
    const r = airborne ? h * .0045 : h * .0029;
    for (const point of frame.lights) {
      const x = w * .53 + point[0] * h, y = h * (.842 + point[1]);
      ctx.fillStyle = colours[frame.tone];
      ctx.globalAlpha = alpha * .18;
      ctx.beginPath(); ctx.arc(x, y, r * 2.7, 0, tau); ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function mount(host, language) {
    let night = -1;
    let practiceNight = 0;
    const festivalSessions = new Map();
    let booking=festival.create('christmasday',3);
    function freshRound(){
      return {result:null,seconds:0,revealed:false,attempts:[],outlook:festival.outlook(booking),reason:''};
    }
    let round=freshRound();
    const custom = { run: { wind: 12, visibility: 0.8 }, delay: { wind: 12, visibility: 6 } };
    const sessions = new Map();
    let session;
    let playing = false, frame = 0, lastTick = null;
    const $ = selector => host.querySelector(selector);
    const words = () => copy[language.value] || copy.en;
    const forecast = () => night===-1 ? round.record?.weather || nights[0] : nights[night] || custom;
    const festivalWords=()=>festival.labels[language.value]||festival.labels.en;
    let viewpoint = 'avenue', display = 'loading', lastSent = -Infinity, dragMode = 'orbit', freeView = false;
    const extraViews = ['yacht','drone','rooftop'];
    let supportedViews = [];
    const shoreIndex = () => viewpoint === 'central' ? 1 : 2;
    const casePicker = document.createElement('fieldset');
    casePicker.className = 'show-cases';
    casePicker.innerHTML = `<legend></legend><div class="show-case-buttons">${[...festival.codes,'practice'].map(code=>
      `<button type="button" data-show-case="${code}" aria-controls="performance"></button>`).join('')}</div>`;
    const scenarioFold = document.createElement('details');
    scenarioFold.className = 'scenario-fold';
    scenarioFold.id = 'show-scenario';
    const scenarioSummary = document.createElement('summary');
    scenarioSummary.innerHTML = '<span class="scenario-name"></span>';
    const showPhone = window.matchMedia('(max-width: 700px)');
    scenarioFold.open = !showPhone.matches;
    scenarioFold.append(scenarioSummary, casePicker);
    host.before(scenarioFold);
    showPhone.addEventListener('change', () => { scenarioFold.open = !showPhone.matches; syncPhoneDetail(); });
    scenarioFold.addEventListener('toggle', () => {
      if (!showPhone.matches && !scenarioFold.open) scenarioFold.open = true;
    });
    const caseButtons = casePicker.querySelectorAll('[data-show-case]');
    // Keep the map attached while the decision panel and translations update.
    host.innerHTML = `<div class="performance-grid"><section class="weather-panel" aria-labelledby="performance-title">
      <div class="performance-heading"><h2 id="performance-title" tabindex="-1"></h2>
      <div class="festival-controls"></div></div><div class="weather-desk"></div><div class="result-slot"></div></section><div class="map-card">
      <div class="viewpoint-switch" role="group" aria-labelledby="show-viewpoint-label" hidden>
      <span id="show-viewpoint-label"></span><div class="viewpoint-buttons">
      ${[...extraViews,'avenue','central'].map(key=>`<button type="button" data-show-view="${key}" aria-pressed="false"></button>`).join('')}
      </div><select class="viewpoint-select" aria-labelledby="show-viewpoint-label"></select></div>
      <div class="performance-stage"><iframe class="performance-map" aria-describedby="show-navigation-hint"></iframe>
      <canvas width="960" height="516" aria-hidden="true"></canvas>
      <div class="stage-hud"><span class="stage-view"></span><time class="stage-clock"></time></div>
      <span class="stage-phase" role="status"></span>
      <details class="show-locator"><summary></summary><figure><figcaption></figcaption></figure></details></div>
      <div class="playback"></div><details class="view-settings" hidden><summary></summary><div class="view-controls"></div></details>
      <small class="stage-credit"></small></div></div>`;
    const map = $('.performance-map');
    const locator = $('.show-locator');
    const chart = document.getElementById('show-locator').content.firstElementChild.cloneNode(true);
    locator.querySelector('figure').prepend(chart);
    const viewButtons = host.querySelectorAll('[data-show-view]');
    const viewSelect = $('.viewpoint-select');
    const origin = location.origin === 'null' ? '*' : location.origin;
    function cameraCommand(command) {
      const message = {type:'harbour-show-camera',command,shore:shoreIndex()};
      if (command === 'preset' && extraViews.includes(viewpoint)) message.viewpoint = viewpoint;
      map.contentWindow.postMessage(message,origin);
    }
    function describeView() {
      const w = words();
      const fixedName = viewpoint === 'rooftop' ? w.roofLocation : w[viewpoint];
      const name = freeView ? w.free : fixedName;
      $('.stage-view').textContent = display === '3d' ? name : display === 'loading' ? w.loading : w.fallback;
      map.title = w.camera + ' · ' + name;
      const showSeat = display === '3d' && !freeView;
      const bearing = chart.querySelector('.locator-bearing');
      for (const pin of chart.querySelectorAll('[data-seat]')) {
        const selected = showSeat && pin.dataset.seat === viewpoint;
        pin.setAttribute('visibility',selected ? 'visible' : 'hidden');
        if (selected) {
          bearing.setAttribute('x1',pin.getAttribute('cx'));
          bearing.setAttribute('y1',pin.getAttribute('cy'));
        }
      }
      bearing.setAttribute('visibility',showSeat ? 'visible' : 'hidden');
      chart.setAttribute('aria-label',showSeat ? w.showArea + ' · ' + fixedName : w.showArea);
      const caption = locator.querySelector('figcaption');
      caption.textContent = fixedName;
      caption.hidden = !showSeat;
      viewButtons.forEach(button=>{
        button.setAttribute('aria-pressed',String(!freeView && button.dataset.showView === viewpoint));
      });
      viewSelect.value = freeView ? '' : viewpoint;
    }
    function selectView(key) {
      viewpoint = key;
      freeView = false;
      cameraCommand('preset');
      describeView();
      paint(true);
    }
    function setDisplay(mode) {
      display = mode;
      map.style.visibility = mode === '3d' ? 'visible' : 'hidden';
      $('canvas').hidden = mode !== 'diagram';
      renderView(words(),festivalWords());
      paint(true);
    }
    const timeout = setTimeout(() => { if (display === 'loading') setDisplay('diagram'); }, 25000);
    window.addEventListener('message', event => {
      if (event.source !== map.contentWindow || (origin !== '*' && event.origin !== origin)) return;
      if (event.data?.type === 'harbour-show-navigation' && typeof event.data.free === 'boolean') {
        freeView = event.data.free;
        describeView();
        return;
      }
      if (event.data?.type !== 'harbour-show-display' || typeof event.data.available !== 'boolean') return;
      clearTimeout(timeout);
      supportedViews = extraViews.filter(key=>Array.isArray(event.data.viewpoints) && event.data.viewpoints.includes(key));
      if (extraViews.includes(viewpoint) && !supportedViews.includes(viewpoint)) {
        viewpoint = 'avenue';
        freeView = false;
      }
      setDisplay(event.data.available ? '3d' : 'diagram');
      if (event.data.available) {
        cameraCommand('preset');
        cameraCommand(dragMode);
      }
    });
    function selectNight() {
      if(night===-1){session=round;return;}
      const key = night + '/' + JSON.stringify(forecast());
      if (!sessions.has(key)) sessions.set(key, { result:null, seconds:0, revealed:false, attempts:[] });
      session = sessions.get(key);
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      playing = false;
      lastTick = null;
    }
    function reveal() {
      const focusResult = host.contains(document.activeElement) && document.activeElement !== map;
      stop();
      session.seconds = session.result.end;
      if (!session.revealed) {
        session.attempts.push(session.result);
        session.revealed = true;
      }
      render(focusResult ? '.performance-result h3' : null);
    }
    function tick(now) {
      if (!playing) return;
      if (lastTick !== null) session.seconds += (now - lastTick) / 1000;
      lastTick = now;
      if (session.seconds >= session.result.end) { reveal(); return; }
      paint();
      frame = requestAnimationFrame(tick);
    }
    function start() {
      stop();
      playing = true;
      render('[data-control="toggle"]');
      frame = requestAnimationFrame(tick);
    }
    function paint(force = false) {
      const w = words(), { result, seconds } = session;
      const phaseName=phase(result, seconds);
      const label=w[phaseName] || festivalWords()[phaseName];
      if ($('.stage-phase').textContent !== label) $('.stage-phase').textContent = label;
      $('.stage-clock').textContent = (result?.action === 'delay' ? '20:15:' : '20:00:') +
        String(Math.floor(seconds)).padStart(2,'0') + ' ' + w.hkt;
      const seek = $('[data-scrub]');
      if (seek) seek.value = seconds;
      const now = performance.now();
      if (!force && playing && now - lastSent < 1000/30) return;
      lastSent = now;
      const state = mapFrame(result, seconds, forecast(), shoreIndex(), night === -1 ? booking.code : null);
      if (display === '3d') map.contentWindow.postMessage(state,origin);
      else drawDiagram($('canvas'),state);
    }
    function weatherCell(slot, reading) {
      const value = forecast()[slot][reading];
      const unit = reading === 'wind' ? 'km/h' : 'km';
      if (night < nights.length) return `${value} <small>${unit}</small>`;
      const options = reading === 'wind' ? [0,12,18,29,30,34,38] : [0.5,0.8,1.9,2,5,6,8];
      const label = (slot === 'run' ? words().now : words().later) + ' · ' + (reading === 'wind' ? words().wind : words().vis);
      return `<select aria-label="${label} (${unit})" data-slot="${slot}" data-reading="${reading}">${options.map(n=>
        `<option value="${n}"${value === n ? ' selected' : ''}>${n} ${unit}</option>`).join('')}</select>`;
    }
    function resultPanel(w) {
      if (!session.revealed) return '';
      if(night===-1)return festival.report(booking,round.record,festivalWords(),w,money);
      const r = session.result;
      const rows = [[w.fee,r.fee],[w.cost,-r.operating],[w.wait,-r.waiting],[w.cancelCost,-r.cancellation]];
      const history = session.attempts.length > 1 ? `<table class="show-history"><caption>${w.history}</caption>
        <thead><tr><th>${w.choice}</th><th>${w.result}</th><th>${w.net}</th></tr></thead>
        <tbody>${session.attempts.map(a=>`<tr><th scope="row">${w[a.action]}</th><td>${w[a.status]}</td><td>${money(a.net)}</td></tr>`).join('')}</tbody></table>` : '';
      return `<section class="performance-result"><div class="net-line"><h3 tabindex="-1">${w[r.status]}</h3><strong>${w.net} · ${money(r.net)}</strong></div>
        <p>${w.why[r.status]}</p><dl class="settlement">${rows.filter(([,n],i)=>n || i===0).map(([label,n])=>
        `<div><dt>${label}</dt><dd>${money(n)}</dd></div>`).join('')}</dl>${history}<p class="retry-hint">${w.changing}</p></section>`;
    }
    function renderView(w,t) {
      locator.querySelector('summary').textContent = w.miniMap;
      for (const label of chart.querySelectorAll('[data-locator-label]')) {
        label.textContent = w[label.dataset.locatorLabel];
      }
      $('.viewpoint-switch').hidden = display !== '3d';
      $('#show-viewpoint-label').textContent = w.camera;
      viewButtons.forEach(button=>{
        const key = button.dataset.showView;
        button.textContent = w[key];
        button.hidden = extraViews.includes(key) && !supportedViews.includes(key);
      });
      viewSelect.replaceChildren(new Option(w.free,''));
      viewSelect.options[0].disabled = true;
      for (const button of viewButtons) {
        if (!button.hidden) viewSelect.add(new Option(button.textContent,button.dataset.showView));
      }
      describeView();
      $('.stage-credit').textContent = w.note;
      $('.view-settings').hidden = display !== '3d';
      $('.view-settings summary').textContent = t.cameraTools;
      $('.view-controls').innerHTML = display === '3d' ? `<div class="camera-tools">
        ${['orbit','pan'].map(mode=>`<button type="button" data-camera="${mode}" aria-pressed="${mode===dragMode}">${w[mode]}</button>`).join('')}
        <button type="button" data-camera="zoomOut" aria-label="${w.zoomOut}">−</button><button type="button" data-camera="zoomIn" aria-label="${w.zoomIn}">+</button>
        <button type="button" data-camera="reset">${w.reset}</button></div>
        <p id="show-navigation-hint">${w.moveHint}</p>` : '';
      syncPhoneDetail();
    }
    function render(focus) {
      const w = words(), t = festivalWords(), r = session.result;
      const active = r && !session.revealed, festive = night === -1;
      const opened = Array.from($('.weather-desk').querySelectorAll('details[open]'), d=>d.className);
      const rule = w.rule(rules.windHold,rules.minimumVisibility);
      const activeCase = festive ? booking.code : 'practice';
      casePicker.querySelector('legend').textContent = t.chooseCase;
      caseButtons.forEach((button,i)=>{
        button.textContent = button.dataset.showCase === 'practice' ? t.practice : t.events[i];
        button.setAttribute('aria-pressed', String(button.dataset.showCase === activeCase));
      });
      scenarioSummary.querySelector('.scenario-name').textContent =
        [...caseButtons].find(button => button.getAttribute('aria-pressed') === 'true')?.textContent || '';
      $('#performance-title').textContent = festive ? festival.heading(booking,round.outlook,t) : t.practice;
      $('.festival-controls').innerHTML = festive ? festival.controls(booking,t) :
        `<label>${w.scenario} <select data-night>${w.titles.map((title,i)=>`<option value="${i}"${i===night?' selected':''}>${title}</option>`).join('')}</select></label>`;
      renderView(w,t);
      $('.playback').innerHTML = r?.end ? `<button type="button" data-control="toggle">${playing ? w.pause : session.seconds >= r.end ? w.watch : w.resume}</button>
        <input type="range" aria-label="${w.seek}" min="0" max="${r.end}" step=".1" data-scrub>
        ${active ? `<button type="button" data-control="skip">${w.skip}</button>` : ''}` : '';
      if (festive) {
        if (session.revealed) $('.weather-desk').innerHTML = resultPanel(w);
        else if (active) $('.weather-desk').innerHTML = `<h3>${w[r.action]}</h3><p>${t.brief[round.outlook.brief]}</p>`;
        else $('.weather-desk').innerHTML = festival.desk(booking,round,t,w,money,rule);
        $('.result-slot').replaceChildren();
      } else {
        $('.weather-desk').innerHTML = `<h3>${w.prompt}</h3><table class="slot-forecast"><thead><tr><th></th><th>${w.wind}</th><th>${w.vis}</th></tr></thead><tbody>
        ${['run','delay'].map(slot=>`<tr><th scope="row">${slot==='run' ? w.now : w.later}</th><td>${weatherCell(slot,'wind')}</td><td>${weatherCell(slot,'visibility')}</td></tr>`).join('')}</tbody></table>
        <p class="weather-rule">${rule}</p>
        ${night===nights.length ? `<p>${w.customHint}</p>` : ''}
        ${festival.decisionButtons(t,money,active)}
        <details class="weather-rules"><summary>${w.terms}</summary><p>${w.prices}</p></details>`;
        $('.result-slot').innerHTML = resultPanel(w);
      }
      $('.weather-desk').querySelectorAll('details').forEach(d=>{ d.open = opened.includes(d.className); });
      syncPhoneDetail();
      paint(true);
      if (focus) $(focus)?.focus();
    }
    casePicker.addEventListener('click', event => {
      const button = event.target.closest('[data-show-case]');
      if (!button || button.getAttribute('aria-pressed') === 'true') return;
      stop();
      if (night === -1) festivalSessions.set(booking.code, {booking,round});
      else practiceNight = night;
      const code = button.dataset.showCase;
      if (code === 'practice') night = practiceNight;
      else {
        night = -1;
        const saved = festivalSessions.get(code);
        if (saved) {
          booking = saved.booking;
          round = saved.round;
        } else {
          booking = festival.create(code,3);
          round = freshRound();
        }
      }
      selectNight();
      render();
      if (window.matchMedia('(max-width: 700px)').matches) scenarioFold.open = false;
    });
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-show-view')) {
        selectView(button.dataset.showView);
        return;
      }
      const command = button.dataset.camera;
      if (command) {
        if (command === 'pan' || command === 'orbit') {
          dragMode = command;
          host.querySelectorAll('[data-camera][aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===command)));
        }
        cameraCommand(command);
        return;
      }
      const action = button.dataset.decision;
      if(button.dataset.festivalStep && night===-1 && round.revealed){
        stop();
        if(booking.records.length===booking.length)booking=festival.create(booking.code,booking.length);
        round=freshRound();selectNight();render('#performance-title');
      } else if (actions.includes(action)) {
        stop();
        if(night===-1){
          if(round.record)return;
          round.record=festival.book(booking,round.outlook,action,round.reason.trim(),decide);
          session.result=round.record.result;
        }else session.result = decide(action, forecast());
        session.revealed = false;
        session.seconds = 0;
        if (!session.result.end || window.matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
        else {
          start();
          if (window.matchMedia('(max-width:820px)').matches && !showPhone.matches) $('.map-card').scrollIntoView({block:'nearest'});
        }
      } else if (button.dataset.control === 'skip') {
        reveal();
      } else if (button.dataset.control === 'toggle') {
        if (playing) { stop(); render('[data-control="toggle"]'); }
        else {
          if (session.seconds >= session.result.end) session.seconds = 0;
          start();
        }
      }
    });
    host.addEventListener('input', event => {
      if(event.target.hasAttribute('data-reason')){round.reason=event.target.value;return;}
      if (!event.target.hasAttribute('data-scrub')) return;
      stop();
      session.seconds = Number(event.target.value);
      if (session.seconds >= session.result.end && !session.revealed) {
        reveal();
        $('[data-scrub]').focus({preventScroll:true});
      } else {
        paint();
        $('[data-control="toggle"]').textContent = session.seconds >= session.result.end ? words().watch : words().resume;
      }
    });
    host.addEventListener('change', event => {
      const field = event.target;
      if (field === viewSelect) {
        selectView(field.value);
      } else if (field.hasAttribute('data-length') && night===-1 && !booking.records.length) {
        booking.length=Number(field.value);
        render('[data-length]');
      } else if (field.hasAttribute('data-night')) {
        stop(); night = Number(field.value); selectNight(); render('[data-night]');
      } else if (field.dataset.reading) {
        stop();
        custom[field.dataset.slot][field.dataset.reading] = Number(field.value);
        selectNight();
        render(`[data-slot="${field.dataset.slot}"][data-reading="${field.dataset.reading}"]`);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) { stop(); render(); }
    });
    language.addEventListener('change', () => render());
    const detailKey = 'harbour.light-show.detail';
    const simpleBtn = document.getElementById('detail-simple');
    const expertBtn = document.getElementById('detail-expert');
    function syncPhoneDetail() {
      const labels = {en:'Detail level','zh-HK':'詳細程度','zh-CN':'详细程度'};
      const group = document.getElementById('detail-switch');
      if (group) group.setAttribute('aria-label', labels[language.value] || labels.en);
      if (!(showPhone.matches && document.documentElement.dataset.detail === 'expert')) return;
      for (const node of host.querySelectorAll('.forecast-details, .outcome-details, .weather-rules')) node.open = true;
      const cameras = $('.view-settings');
      if (cameras && !cameras.hidden) cameras.open = true;
    }
    function applyDetail(next, store) {
      const chosen = next === 'expert' ? 'expert' : 'simple';
      document.documentElement.dataset.detail = chosen;
      if (simpleBtn) simpleBtn.setAttribute('aria-pressed', String(chosen === 'simple'));
      if (expertBtn) expertBtn.setAttribute('aria-pressed', String(chosen === 'expert'));
      syncPhoneDetail();
      if (store) { try { localStorage.setItem(detailKey, chosen); } catch {} }
    }
    let savedDetail = 'simple';
    try {
      const stored = localStorage.getItem(detailKey);
      if (stored === 'simple' || stored === 'expert') savedDetail = stored;
    } catch {}
    applyDetail(savedDetail, false);
    simpleBtn?.addEventListener('click', () => applyDetail('simple', true));
    expertBtn?.addEventListener('click', () => applyDetail('expert', true));
    selectNight();
    render();
    const embedded = document.getElementById('offline-show-map');
    if (embedded) map.srcdoc = JSON.parse(embedded.textContent);
    else map.src = host.dataset.stageSrc;
  }
  return { decide, nights, rules, duration, count, phase, pose, mapFrame, mount };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HarbourPerformance;
else HarbourPerformance.mount(document.getElementById('performance'), document.getElementById('language'));
