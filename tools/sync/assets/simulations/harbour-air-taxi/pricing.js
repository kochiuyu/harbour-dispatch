/* The two-city mission shares the existing price model and the flight clock.
   Only recorded decisions are stored. Money, loads and the verdict are always
   recomputed from the original buyer budgets, including after a reload. */
const AirportTwoCities = ((shift, market) => {
  'use strict';
  const routes = ['SZX','MFM'];
  const validRoute = r => routes.includes(r);
  const validFare = f => f === 800 || f === 1000;
  const integer = (v, end) => Number.isInteger(v) && v >= 0 && v < end;
  const permutations = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  function pair(kind, draw, offset) {
    // Each route separately has ten equally likely budgets. Pair them so
    // there is always a profitable itinerary, without rerolling bad sales.
    // Market 0: at least one route fills both seats at 800.
    // Market 1: one of the two routes fills both seats at 1,000.
    // Market 2: both fill at 800. The return flight is empty and still costs money.
    const other = kind === 0 ? (draw + 1 + offset) % 10 :
                  kind === 1 ? (draw < 5 ? 5 : 0) + offset : offset;
    return {kind, SZX:draw, MFM:other};
  }
  function start(previous = null, random = Math.random) {
    const pick = n => Math.floor(random()*n);
    const pool = permutations.filter(p => !previous || p.some((k,i) => previous.days[i].kind !== k));
    const days = pool[pick(pool.length)].map(k => pair(k,pick(10),pick([9,5,10][k])));
    return {days, index:0, selected:'SZX', choices:[], enquiry:null, previous:null};
  }
  function copyChoices(list) {
    return list.map(({route,fare}) => ({route,fare}));
  }
  function retry(run) {
    if (run.choices.length !== 3) return null;
    return {days:run.days.map(d=>({...d})), index:0, selected:run.choices[0].route,
      choices:[], enquiry:null, previous:copyChoices(run.choices)};
  }
  function restore(s) {
    const valid = a => Array.isArray(a) && Array.from(a).every(c => c && validRoute(c.route) && validFare(c.fare));
    if (!s || !Array.isArray(s.days) || s.days.length !== 3 ||
        !Array.from(s.days).every(d => d && integer(d.kind,3) && integer(d.SZX,10) && integer(d.MFM,10)
          && (d.kind !== 0 || d.SZX !== d.MFM) && (d.kind !== 1 || (d.SZX < 5) !== (d.MFM < 5))) ||
        new Set(s.days.map(d=>d.kind)).size !== 3 || !integer(s.index,3) || !validRoute(s.selected) ||
        !valid(s.choices) || ![s.index,s.index+1].includes(s.choices.length) ||
        (s.choices[s.index] && s.choices[s.index].route !== s.selected) ||
        !(s.enquiry === null || (s.enquiry && validRoute(s.enquiry.route) && integer(s.enquiry.index,s.index+1))) ||
        !(s.previous === null || (valid(s.previous) && s.previous.length === 3))) return null;
    return {days:s.days.map(({kind,SZX,MFM})=>({kind,SZX,MFM})), index:s.index, selected:s.selected,
      choices:copyChoices(s.choices), enquiry:s.enquiry && {route:s.enquiry.route,index:s.enquiry.index},
      previous:s.previous && copyChoices(s.previous)};
  }
  function describe(s, r=s.selected, day=s.index) {
    return shift.brief(r,s.days[day].kind);
  }
  function price(s,r,fare,day=s.index) {
    return market.priceFlight(r,fare,s.days[day][r],describe(s,r,day).forecast);
  }
  function select(s,route) {
    if (!validRoute(route) || s.choices.length !== s.index) return false;
    s.selected=route;
    return true;
  }
  function call(s) {
    if (s.enquiry || s.choices.length !== s.index) return false;
    s.enquiry={index:s.index, route:s.selected};
    return true;
  }
  function confirmed(s) {
    return s.enquiry?.index === s.index && s.enquiry.route === s.selected;
  }
  function book(s,fare) {
    if (!validFare(fare) || s.choices.length !== s.index) return false;
    s.choices.push({route:s.selected,fare});
    return true;
  }
  function advance(s) {
    if (s.index >= 2 || s.choices.length !== s.index+1) return false;
    s.index++;
    // Suggest the other city. The operator can still choose either route.
    s.selected=s.selected === 'SZX' ? 'MFM' : 'SZX';
    return true;
  }
  function accounts(s,count=s.choices.length,choices=s.choices) {
    const rows=choices.slice(0,count).map(({route,fare},i)=>{
      const low=price(s,route,800,i), high=price(s,route,1000,i);
      const result=fare===800 ? low : high;
      return {route,fare,sold:result.sold,profit:result.profit,lowProfit:low.profit,highProfit:high.profit};
    });
    const sum = key => rows.reduce((t,r)=>t+r[key],0);
    const total=sum('profit'), missing=routes.filter(r=>!rows.some(c=>c.route===r));
    const complete=rows.length===3;
    return {rows,total,missing,complete,won:complete && total>0 && !missing.length,
      alwaysLow:sum('lowProfit'),alwaysHigh:sum('highProfit')};
  }
  // Before dispatch, use only the forecast and information this player
  // has actually obtained. Do not inspect a hidden budget to build a hint.
  function outlook(s, fare) {
    if (s.choices.length !== s.index || !validFare(fare)) return null;
    const route=s.selected, prior=accounts(s);
    const cost=market.routes[route].legCost*2;
    const chance=confirmed(s) ? (price(s,route,fare).sold===2 ? 10 : 0) : describe(s).forecast[fare];
    const cases=[];
    for (const sold of [1,2]) {
      const times=sold===2 ? chance : 10-chance;
      if (!times) continue;
      const profit=sold*fare-cost;
      cases.push({sold,times,profit,total:prior.total+profit});
    }
    return {cases,average:cases.reduce((sum,c)=>sum+c.total*c.times,0)/10};
  }
  return {pair,start,restore,select,call,confirmed,book,advance,describe,price,accounts,retry,outlook};
})(typeof module === 'undefined' ? AirportFareShift : require('./fare-shift.js'),
   typeof module === 'undefined' ? AirportMarket : require('./market.js'));

if (typeof module !== 'undefined' && module.exports) module.exports = AirportTwoCities;
else (() => {
  'use strict';
  const address = new URL(location.href);
  if (['dispatch', 'study-flight-0', 'study-parcel-2'].includes(address.searchParams.get('map'))) {
    location.replace(new URL('tutorial.html' + address.search + address.hash, address));
    return;
  }

  const low = 800;
  const high = 1000;
  const storageKey = 'harbour.air-taxi.booking-mornings.v1';
  const root = document.getElementById('airport-market');
  const game = AirportTwoCities;
  const cities = ['SZX','MFM'];
  const twoKey = 'harbour.air-taxi.two-cities.v1';
  const main = root.closest('main');
  const board = document.createElement('section');
  const topBar = document.querySelector('header .bar');
  const entry = document.querySelector('.fare-page-heading');
  const heading = entry.querySelector('h1');
  const guideLinks = main.querySelector('.pricing-links');
  const locale = document.documentElement;
  const get = id => document.getElementById(id);
  const translated = list => list[locale.lang==='zh-HK' ? 1 : locale.lang==='zh-CN' ? 2 : 0];
  const words = (en, hk, cn) => translated([en,hk,cn]);
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');
  const amount = n => (n > 0 ? '+' : '') + money(n);
  function text(key, fields = {}) {
    return translated(MarketWords[key]).replace(/\{(\w+)\}/g, (_,name) => fields[name]);
  }
  const set = (id,t) => {const node=get(id); if(node.textContent!==t) node.textContent=t};
  const icons = {
    craft:'<path d="M4 5.5 9 9m6 0 5-3.5M4 18.5 9 15m6 0 5 3.5M9 12H2m13 0h7" /><rect x="9" y="5.5" width="6" height="13" rx="3"/><path d="M10 9h4"/><circle cx="4" cy="4" r="2.2"/><circle cx="20" cy="4" r="2.2"/><circle cx="4" cy="20" r="2.2"/><circle cx="20" cy="20" r="2.2"/>',
    network:'<circle cx="4.5" cy="12" r="2.8"/><circle cx="18.5" cy="5" r="2.8"/><circle cx="18.5" cy="19" r="2.8"/><path d="m7 10.6 9-4.3M7 13.4l9 4.3"/>',
    shift:'<circle cx="12" cy="12" r="9.6"/><path d="M12 6v6l4 2.4"/>',
    practice:'<path d="M6.5 4.3Q6 3 7.7 3.8l12 7.2q1.6 1 0 2l-12 7.2Q6 21 6.5 19.7Z" fill="currentColor" stroke="none"/>',
    resume:'<path d="M4 11A8.3 8.3 0 1 1 6 18M4 5v6h6"/><path d="M11 8.5v7l5-3.5z" fill="currentColor"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3.6"/>',
    back:'<path d="M20 12H4l7-7m-7 7 7 7"/>',
    globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.8" ry="9.5"/><path d="M2.5 12h19"/>',
    map:'<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13m6-10v13"/>',
    board:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4M8 14h1m5 0h2M8 17h1"/>',
    check:'<path d="m4.5 12.3 4.7 4.5L20 6" stroke-width="2.6"/>',
    call:'<path d="M3 14v-3a9 9 0 0 1 18 0v6c0 2.4-2 4-5 4h-4"/><rect x="2" y="11" width="5.5" height="7.5" rx="2"/><rect x="16.5" y="11" width="5.5" height="7.5" rx="2"/>',
    ticket:'<path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2"/>',
    pin:'<path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.5"/>',
    star:'<path d="M7 3h10v6c0 7-10 7-10 0zM7 5H3c0 5 2.5 6 5 6m9-6h4c0 5-2.5 6-5 6m-4 3v5m-5 2h10"/>',
    land:'<path d="M2 20h20M3 7l2 .4 3 3 4 1-3-7 2 .5 6.4 8 3.2 1.1q3 2.3-.4 2.7L5 12.3Z"/>'
  };
  const glyph = name => `<svg class="at-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  const titles={
    network:['Two cities','雙城任務','双城任务'],
    shift:['Three mornings','三個早上','三个早晨'],
    practice:['Practice flight','試飛練習','试飞练习'],
    explore:['Airport explorer','探索機場','探索机场']
  };
  const descriptions={
    network:['Serve both cities and earn a profit.','飛遍兩個城市，賺取利潤。','飞遍两个城市，赚取利润。'],
    shift:['Manage one route over three days.','經營一條航線，挑戰三天。','经营一条航线，挑战三天。'],
    practice:['Try both fares with the same buyers.','同一批乘客，試試兩種票價。','同一批乘客，试试两种票价。']
  };
  const modes=['network','shift','practice'];
  const airportCodes=['HKG','MFM','SZX'];
  const hashes={home:'',network:'#two-cities',shift:'#three-mornings',practice:'#practice',explore:'#airports'};
  const pageForHash = () => Object.keys(hashes).find(k => hashes[k]===location.hash) || 'home';
  const labelFlight = r => 'HKG → '+r;
  let screen='home', selectedAirfield='HKG', previousFocus;
  document.body.classList.add('at-app');
  document.body.dataset.screen='home';
  locale.classList.add('at-sky');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content','#081f30');
  board.id='at-hangar';
  board.setAttribute('aria-labelledby','at-title');
  board.innerHTML=`
    <div id="at-view" aria-hidden="true"></div>
    <div class="at-sky-shade"></div>
    <div id="at-airfield">
      <span class="at-spot" aria-hidden="true"></span>
      <div class="at-field-name"><strong id="at-airport"></strong><span id="at-airport-code" dir="ltr"></span></div>
      <button id="at-pause" type="button">${glyph('pause')}</button>
      <button id="at-next" type="button">${glyph('next')}</button>
    </div>
    <div class="at-launch">
      <div class="at-base">${glyph('craft')}<span id="at-base-city"></span><i></i> HKG</div>
      <div id="at-brand"></div>
      <p id="at-select"></p>
      <nav id="at-missions">${modes.map(k=>`
        <button class="at-mission" data-game="${k}" type="button">
          ${glyph(k)}<span><b></b><small></small></span>${glyph('next')}
        </button>`).join('')}
      </nav>
      <div class="at-secondary">
        <button type="button" data-game="explore">${glyph('map')}<span></span></button>
        <a id="at-planner" data-nav>${glyph('board')}<span></span></a>
      </div>
      <div class="at-annotation" id="at-disclaimer"></div>
    </div>`;
  main.before(board);
  heading.id='at-title';
  board.querySelector('#at-brand').append(heading);
  for (const span of heading.querySelectorAll('[data-copy]')) {
    const [one,two] = {en:['Harbour ','Air Taxi'],'zh-HK':['海港','空中的士'],'zh-CN':['海港','空中出租车']}[span.dataset.copy];
    const bright=document.createElement('em');bright.textContent=two;
    span.replaceChildren(one,bright);
  }
  entry.remove();
  main.querySelector('.lead')?.remove();
  get('at-planner').href=guideLinks.querySelector('a').href;
  const languageControl = get('language').closest('label');
  const teaching = topBar.querySelector('a[href*="index.html"]:not(.brand)') || topBar.querySelector('a');
  const density = get('detail-switch') || document.createElement('div');
  if (!density.id) {
    density.id='detail-switch';density.className='detail-switch';
    density.setAttribute('role','group');
    density.innerHTML='<button type="button" id="detail-simple"></button><button type="button" id="detail-expert"></button>';
  }
  const homeButton = document.createElement('button');
  homeButton.id='at-back';homeButton.type='button';
  homeButton.innerHTML=glyph('back')+'<span></span>';
  const logo = document.createElement('span');
  logo.className='at-mini';logo.innerHTML=glyph('craft')+'<strong id="at-wordmark"></strong>';
  teaching.className='at-teaching';
  teaching.replaceChildren();teaching.innerHTML=glyph('back')+'<span></span>';
  languageControl.className='at-lang';languageControl.insertAdjacentHTML('afterbegin',glyph('globe'));
  topBar.replaceChildren(teaching,homeButton,logo,density,languageControl);

  const routeCard = r=>`<button type="button" data-case-route="${r}" aria-controls="airport-market" aria-pressed="false">
    <span class="at-route-name"><b></b><span class="at-visited">${glyph('check')}</span><small>${r}</small></span>
    <span class="at-route-descriptor"></span>
    <span class="at-route-odds"><span></span><span></span></span>
  </button>`;
  root.innerHTML=`
    <div id="at-summary">
      <div class="at-situation"><div class="at-heading"><h1 id="at-mode-title" tabindex="-1"></h1>
        <div class="shift-progress"><span id="shift-day"></span><span class="morning-track" aria-hidden="true"><i></i><i></i><i></i></span></div>
      </div><p id="shift-goal"></p></div>
      <div id="shift-standing">
        <div class="at-service" id="at-service">${cities.map(r=>`<span data-need="${r}">${glyph('check')}<span></span></span>`).join('')}</div>
        <div class="shift-balance"><span id="shift-total-label"></span><strong id="shift-total" dir="ltr"></strong></div>
      </div>
    </div>
    <div id="at-map-tabs" role="group" aria-labelledby="at-mode-title" hidden>${airportCodes.map(r=>`<button type="button" data-visit="${r}"><span></span> <b>${r}</b></button>`).join('')}</div>
    <div class="pricing-desk">
      <div id="at-desk">
        <section id="at-select-route">
          <div class="at-cap"><b id="at-route-label"></b><span id="at-clock" dir="ltr">09:15 · HKG</span></div>
          <div class="at-routes" role="group" aria-labelledby="at-route-label">${cities.map(routeCard).join('')}</div>
          <p id="at-reminder" role="status" hidden></p>
        </section>
        <section class="pricing-decision" aria-labelledby="pricing-flight">
          <div class="at-sector">
            <div class="at-airline" dir="ltr"><strong>HKG</strong><span class="at-arc">${glyph('craft')}</span><strong id="at-iata"></strong></div>
            <h3 id="pricing-flight"></h3>
            <span id="at-cost"></span>
          </div>
          <p id="pricing-clues"></p><p id="pricing-demand"></p>
          <fieldset><legend id="pricing-question"></legend>
            <p id="fare-odds"></p>
            <div class="fare-options">
              ${['low','high'].map(k=>`<button id="pricing-${k}" type="button"><span class="fare-label"></span><strong></strong><span class="fare-meter" aria-hidden="true"></span><small></small></button>`).join('')}
            </div>
          </fieldset>
          <div id="shift-call-panel"><button id="shift-call" type="button">${glyph('call')}<span></span><small></small></button><span id="at-call-rule" hidden></span><p id="shift-answer" role="status"></p></div>
          <details id="fare-risk"><summary></summary><p id="fare-risk-cost"></p><div id="fare-risk-cases"></div><p id="at-risk-note" hidden></p></details>
          <details id="shift-brief"><summary id="shift-brief-label"></summary><p id="at-forecast-note"></p><ul></ul></details>
        </section>
        <section id="pricing-score" class="pricing-report" aria-labelledby="pricing-result-label" hidden>
          <div class="at-stamp">${glyph('land')}<span id="at-landed"></span><span id="at-sector-result" dir="ltr"></span></div>
          <h3 tabindex="-1" id="pricing-result-label"></h3>
          <dl class="flight-figures"><div><dt id="flight-profit-label"></dt><dd id="pricing-profit"></dd></div>
            <div><dt id="flight-seats-label"></dt><dd id="flight-seats"></dd></div></dl>
          <p id="at-insight"></p>
          <div id="result-actions"><button id="pricing-next" type="button" hidden></button><button type="button" id="shift-replay" hidden></button><button id="pricing-reset" type="button"></button></div>
          <div id="at-calculation"><p id="pricing-math"></p><p id="pricing-passengers"></p></div>
          <details id="shift-alternative" hidden><summary></summary><p></p></details>
          <div id="pricing-comparison" hidden>
            <h3 id="pricing-compare-title"></h3><p id="pricing-first"></p>
            <table><thead><tr><th scope="col" id="pricing-price-head"></th><th scope="col" id="pricing-seats-head"></th><th scope="col" id="pricing-profit-head"></th></tr></thead><tbody></tbody></table>
            <p id="pricing-reason"></p>
            <details id="pricing-outlook"><summary id="pricing-outlook-title"></summary><p id="pricing-average"></p></details>
          </div>
          <div id="shift-settlement" hidden>
            <h3 id="shift-verdict"></h3>
            <p id="at-last-run" hidden></p>
            <table><caption id="shift-record-title"></caption><thead><tr></tr></thead><tbody></tbody></table>
            <h3 id="policy-caption"></h3><dl id="shift-policy"></dl><p id="policy-gap"></p><p id="replay-comparison" hidden></p>
            <details id="replay-days" hidden><summary></summary><ol></ol></details>
          </div>
        </section>
      </div>
      <details id="at-trial" hidden>
        <summary><span id="trial-title"></span></summary>
        <p id="trial-note"></p>
        <div id="trial-rows">${[0,1,2].map(i=>`
          <div class="trial-row" data-trial-day="${i}">
            <div class="trial-day"><span></span><strong></strong></div>
            <div class="trial-fares" role="group">
              ${[low,high].map(f=>`<button type="button" data-test-fare="${f}">${money(f)}</button>`).join('')}
            </div>
            <div class="trial-yield"><strong dir="ltr"></strong><small></small></div>
          </div>`).join('')}
        </div>
        <output id="trial-live" aria-live="polite" aria-atomic="true">
          <span><small id="trial-sum-label"></small><strong id="trial-sum" dir="ltr"></strong></span>
          <span><small id="trial-change-label"></small><strong id="trial-change" dir="ltr"></strong></span>
        </output>
        <div class="trial-foot"><span id="trial-verdict"></span><button type="button" id="trial-reset"></button></div>
      </details>
      <section class="market-map-card" aria-labelledby="pricing-map-title">
        <div class="market-map-title"><h2 id="pricing-map-title"></h2><span id="map-route" dir="ltr"></span></div>
        <div id="at-manifest" hidden>
          <strong id="at-flight-route" dir="ltr"></strong>
          <span id="at-flight-load"></span><span id="at-flight-profit" dir="ltr"></span>
        </div>
        <div id="airport-map"></div>
        <div class="market-playback" id="pricing-controls" hidden><div><button id="pricing-play" type="button"></button><button id="pricing-skip" type="button"></button></div></div>
        <p id="pricing-radio" role="status"></p>
      </section>
    </div>
    <div id="at-footer"><span id="pricing-note"></span></div>`;
  get('at-footer').append(guideLinks);
  // Credits stay within reach on phones, including in the explorer.
  const fareScenario = get('at-footer');
  const caseButtons = root.querySelectorAll('[data-case-route]');
  let pose;
  const map = AirportMarketMap.mount(get('airport-map'), {phoneCreditsHost:fareScenario, foldPhoneLegend:true,
    onDistrict(code){ if(screen==='explore')selectAirfield(code) },
    canInspect:()=>canExplore(),
    onMapFallback(code){useRegionalMap(code)},
    onChooseCity(code){
      if(screen!=='network'||!windowPanel.hidden||run.choices.length!==run.index)return;
      const card=root.querySelector('[data-case-route="'+code+'"]');
      if(!card)return;
      card.click();
      const bounds=card.getBoundingClientRect();
      if(bounds.top<0||bounds.bottom>innerHeight)toDeskFocus(card);
    },
    onPose(next) {
      pose=next;
      if (screen===mode && !windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
    }
  });
  const windowPanel = document.createElement('div');
  windowPanel.className = 'flight-window';
  windowPanel.hidden = true;
  windowPanel.innerHTML = '<canvas aria-hidden="true"></canvas><div class="flight-caption"><strong></strong><span></span></div>';
  get('airport-map').querySelector('.amm-stage').after(windowPanel);
  const drawWindow = AirportFlightWindow.mount(windowPanel.querySelector('canvas'));
  const phaseLabel = windowPanel.querySelector('strong');
  const seatLabel = windowPanel.querySelector('span');
  // Keep the route caption and its view controls on the same line.
  const mapToolbar = get('airport-map').querySelector('.amm-tools');
  mapToolbar.prepend(root.querySelector('.market-map-title'));
  const meters = root.querySelectorAll('.fare-meter');
  for (const meter of meters) {
    for (let i = 0; i < 10; i++) meter.append(document.createElement('i'));
  }
  // Announce the flight milestones instead of reading every animation tick aloud.
  get('airport-map').querySelector('.amm-status').setAttribute('aria-live','off');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const validFare = n => n === low || n === high;
  const shiftKey = 'harbour.air-taxi.three-mornings.v1';

  function newMorning(day) {
    return {day, draw:Math.floor(Math.random() * 10), first:null, last:null, both:false};
  }
  function restore(entry) {
    if (!entry || !Number.isSafeInteger(entry.day) || entry.day < 1 ||
        !Number.isInteger(entry.draw) || entry.draw < 0 || entry.draw >= 10) return newMorning(1);
    const chosen = validFare(entry.first) && validFare(entry.last);
    return {day:entry.day, draw:entry.draw, first:chosen ? entry.first : null,
      last:chosen ? entry.last : null, both:chosen && (entry.both === true || entry.first !== entry.last)};
  }
  // The original, independent single-route saves keep their keys and shape.
  // The network save has its own slot, shared by the two destinations.
  function readSaved(key) {
    for (const area of ['sessionStorage','localStorage']) {
      try { const value=JSON.parse(window[area].getItem(key)); if(value)return value; } catch {}
    }
    return null;
  }
  function remember(key,data) {
    let written=false;
    for (const area of ['sessionStorage','localStorage']) {
      try { window[area].setItem(key,JSON.stringify(data)); written=true; } catch {}
    }
    return written;
  }
  const saved=readSaved(storageKey), savedShift=readSaved(shiftKey);
  const rounds = {SZX:restore(saved?.rounds?.SZX), MFM:restore(saved?.rounds?.MFM)};
  const shifts = {SZX:AirportFareShift.restore(savedShift?.shifts?.SZX), MFM:AirportFareShift.restore(savedShift?.shifts?.MFM)};
  for (const key of cities) {
    const previous=savedShift?.shifts?.[key]?.previousFares;
    if (Array.isArray(previous) && previous.length === AirportFareShift.days && previous.every(validFare)) {
      shifts[key].previousFares = previous;
    }
  }
  let run = game.restore(readSaved(twoKey)) || game.start();
  let lastShift = savedShift?.route === 'MFM' ? 'MFM' : 'SZX';
  let lastPractice = saved?.route === 'MFM' ? 'MFM' : 'SZX';
  let mode = 'network', route=run.selected, outcomes, minute=0, settled=false, timer=0;
  let unsaved=false;
  let densityMode = readSaved('harbour.air-taxi.details')==='expert' ? 'expert' : 'simple';
  const network = () => mode === 'network';
  const isPractice = () => mode === 'practice';
  const currentIndex = () => network() ? run.index : shifts[route].index;
  const hasCall = () => network() ? game.confirmed(run) : !isPractice() && shifts[route].called === currentIndex();
  
  function save() {
    if (screen==='home'||screen==='explore')return;
    if(network()) unsaved=!remember(twoKey,run);
    else if(isPractice()) {
      lastPractice=route;
      unsaved=!remember(storageKey,{route,rounds});
    } else {
      lastShift=route;
      unsaved=!remember(shiftKey,{route,mode,shifts});
    }
  }
  function currentRound() {
    if(isPractice())return rounds[route];
    const index=currentIndex();
    const last=network()?run.choices[index]?.fare??null:shifts[route].fares[index]??null;
    return {day:index+1,last,first:last,both:false};
  }
  function brief(r=route,day=currentIndex()) {
    return network()?game.describe(run,r,day):AirportFareShift.brief(r,day);
  }
  function forecast() {
    return isPractice()?AirportMarket.bookingForecast[route]:brief().forecast;
  }
  function loadMorning() {
    const round=currentRound();
    for(const id of ['pricing-outlook','shift-brief','fare-risk','shift-alternative','replay-days']) get(id).open=false;
    const price = fare => network() ? game.price(run,route,fare) :
      isPractice() ? AirportMarket.priceFlight(route,fare,round.draw) : AirportFareShift.flight(route,shifts[route],currentIndex(),fare);
    outcomes={[low]:price(low),[high]:price(high)};
    minute=round.last?outcomes[round.last].legs.at(-1).arrival:0;
    settled=round.last!==null;
    if(densityMode==='expert')get(settled?'shift-alternative':'fare-risk').open=true;
    reel=undefined;
  }
  // The expanded view uses the same canvas, flight clock and decision.
  let playbackSpeed=1,previewTime=0,reel;
  const theatre=document.createElement('dialog');
  theatre.className='taxi-theatre';
  theatre.innerHTML='<footer><strong dir="ltr"></strong><div class="flight-track"><input type="range" min="0" step="0.05" value="0"><span dir="ltr"></span></div><button type="button"></button><button type="button"></button></footer>';
  const [widePlay,wideSkip]=theatre.querySelectorAll('button');
  const wideRoute=theatre.querySelector('strong');
  const scrub=theatre.querySelector('input'),timecode=theatre.querySelector('span');
  const tools=document.createElement('div');
  tools.className='flight-tools';
  tools.innerHTML='<select><option value="0.5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select><button type="button"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 8V2H8 M12 2H18V8 M18 12V18H12 M8 18H2V12"/></svg></button>';
  const speed=tools.querySelector('select'),expand=tools.querySelector('button');
  const icon=expand.querySelector('path');
  const grow=icon.getAttribute('d'),shrink='M8 2V8H2 M18 8H12V2 M12 18V12H18 M2 12H8V18';
  const screenStyle=document.createElement('style');
  screenStyle.textContent=`
    .taxi-theatre {box-sizing:border-box;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;color:#eef7ef;background:#102e37;overflow:hidden}
    .taxi-theatre::backdrop{background:#102e37}
    .taxi-theatre[open]{display:flex;flex-direction:column}
    .taxi-theatre[open]>.flight-window{flex:1 1 auto;min-height:0;height:auto;border:0}
    .taxi-theatre footer{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;flex:none;padding:9px 8px max(9px,env(safe-area-inset-bottom))}
    .taxi-theatre footer strong{font:600 15px system-ui;letter-spacing:.08em;margin:0 18px 0 0}
    .taxi-theatre footer button{font:600 14px system-ui;min-height:40px;padding:6px 14px;color:#e9fff9;border:1px solid #86aaa9;border-radius:8px;background:#163e46;cursor:pointer}
    .taxi-theatre .flight-track{display:flex;gap:12px;align-items:center;min-width:106px;max-width:760px;flex:1 1 110px;margin:0 12px 0 0;direction:ltr}
    .taxi-theatre .flight-track input{flex:1;min-width:48px;margin:0;height:32px;accent-color:#aaf2cf;cursor:pointer}
    .taxi-theatre .flight-track span{white-space:nowrap;font:600 13px monospace;color:#d4eceb;font-variant-numeric:tabular-nums}
    .taxi-theatre .flight-track input:focus-visible{outline:2px solid #ffcd63;outline-offset:2px}
    .taxi-theatre footer button:first-of-type{color:#0d3b36;background:#c1f2db}
    html:has(.taxi-theatre[open]){scrollbar-gutter:auto;overflow:hidden}
    body:has(.taxi-theatre[open]){overflow:hidden}
    .flight-window .flight-tools{position:absolute;right:7px;top:7px;display:flex;gap:5px;z-index:2}
    .flight-window .flight-tools :is(button,select){box-sizing:border-box;display:grid;place-items:center;min-height:36px;min-width:36px;border:1px solid #bad3cd70;background:#0c303aee;color:white;border-radius:8px;font:600 13px system-ui;padding:3px 5px;cursor:pointer}
    .flight-window .flight-tools select{appearance:auto;max-width:63px}
    .flight-window .flight-caption{pointer-events:none;max-width:calc(100% - 132px);z-index:1}
    .flight-window :is(button,select):focus-visible,.taxi-theatre button:focus-visible{outline:3px solid #ffcd63;outline-offset:1px}
    .flight-window .flight-tools button[hidden]{display:none}
    @media(max-width:760px){
      .taxi-theatre footer strong{display:none}
      .taxi-theatre .flight-track{margin:0;gap:7px}
    }
    @media(max-width:545px){
      .taxi-theatre footer{padding-top:2px;gap:4px 10px}
      .taxi-theatre .flight-track{flex-basis:100%;margin:0 6px}
    }
    @media(max-width:460px){
      .flight-window .flight-tools{right:4px;top:4px;gap:3px}
      .flight-window .flight-caption{max-width:calc(100% - 112px)}
      .flight-window .flight-tools :is(button,select){padding:2px 4px;font-size:12px}
    }
  `;
  document.head.append(screenStyle);
  document.body.append(theatre);
  windowPanel.append(tools);
  expand.hidden=typeof theatre.showModal!=='function';
  speed.onchange=()=>{playbackSpeed=Number(speed.value)||1};
  function nameControl(control,name) {
    if(control.title===name)return;
    control.title=name;control.setAttribute('aria-label',name);
  }
  function clockLabel(s){
    const t=Math.floor(s+.001);
    return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  }
  function updateTrack(){
    if(!theatre.open||!reel)return;
    const tick=Math.min(reel.duration,Math.round(previewTime*20)/20);
    if(scrub.valueAsNumber!==tick)scrub.valueAsNumber=tick;
    const times=clockLabel(tick)+' / '+clockLabel(reel.duration);
    if(timecode.textContent!==times){
      timecode.textContent=times;scrub.setAttribute('aria-valuetext',times);
    }
  }
  function stopForSeek(){
    if(timer){pause();renderPlayback()}
  }
  scrub.addEventListener('pointerdown',stopForSeek);
  scrub.oninput=()=>{
    if(!reel)return;
    pause();
    previewTime=scrub.valueAsNumber;
    // Keep the final still visible until Finish or Resume. Looking back at
    // an earlier scene never changes a sale or reopens a fare decision.
    minute=reel.timeAt(Math.min(reel.duration-.0001,previewTime));
    const result=outcomes[currentRound().last];
    if(!settled&&minute>=result.flights[0].arrival)renderReport();
    renderPlayback();
  };
  scrub.onkeydown=event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const direction=event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:1;
    scrub.valueAsNumber+=direction*(event.shiftKey?.05:.5);
    scrub.oninput();
  };
  function syncTheatre(){
    nameControl(speed,translated(['Playback speed','播放速度','播放速度']));
    nameControl(expand,translated(theatre.open?['Exit large view','退出大畫面','退出大画面']:['Enlarge flight','放大飛行畫面','放大飞行画面']));
    const next=theatre.open?shrink:grow;
    if(icon.getAttribute('d')!==next)icon.setAttribute('d',next);
    if(!theatre.open)return;
    nameControl(scrub,translated(['Seek and pause flight','調整飛行進度並暫停','调整飞行进度并暂停']));
    scrub.max=String(reel.duration);
    updateTrack();
    const result=outcomes[currentRound().last];
    const routeName=minute>=result.legs[1].departure?route+' → HKG':'HKG → '+route;
    if(wideRoute.textContent!==routeName)wideRoute.textContent=routeName;
    const label=translated(['Flight view','飛行畫面','飞行画面']);
    if(theatre.getAttribute('aria-label')!==label)theatre.setAttribute('aria-label',label);
    for(const [b,id] of [[widePlay,'pricing-play'],[wideSkip,'pricing-skip']]){
      const value=get(id).textContent;
      if(b.textContent!==value)b.textContent=value;
    }
  }
  // Fit the flight and playback controls after the fare UI changes height.
  // Only move the viewport on a user action. Never chase the aircraft while
  // a student scrolls to the report or opens the advanced settings.
  function revealFlight(){
    if(theatre.open||windowPanel.hidden)return;
    const box=root.querySelector('.market-map-card').getBoundingClientRect();
    const flight=windowPanel.getBoundingClientRect();
    const end=get('pricing-play').getBoundingClientRect().bottom;
    const h=window.innerHeight;
    const y=end-box.top<=h?box.top:flight.top;
    const bottom=box.bottom-y<=h?box.bottom:end-y<=h?end:flight.bottom;
    if(y<0||bottom>h){
      const space=Math.max(0,h-(bottom-y));
      const top=y<0?y-Math.min(8,space):bottom-h+Math.min(8,space);
      window.scrollBy({top,behavior:'instant'});
    }
  }
  function closeTheatre(returnToFlight=true) {
    theatre.close();
    get('airport-map').querySelector('.amm-stage').after(windowPanel);
    syncTheatre();map.seek(minute);expand.focus({preventScroll:true});
    if(returnToFlight)revealFlight();
  }
  expand.onclick=()=>{
    if(theatre.open){closeTheatre();return}
    if(!reel)return;
    theatre.prepend(windowPanel);
    theatre.showModal();syncTheatre();map.seek(minute);widePlay.focus({preventScroll:true});
  };
  theatre.oncancel=event=>{event.preventDefault();closeTheatre()};
  widePlay.onclick=()=>get('pricing-play').click();
  wideSkip.onclick=()=>get('pricing-skip').click();
  // Never let a backgrounded tab consume the entire trip in one frame.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&timer){pause();renderPlayback()}
  });

  function pause() {
    window.cancelAnimationFrame(timer);
    timer = 0;
  }
  function paintWindow(result) {
    if (windowPanel.hidden || screen==='home' || !result) return;
    const frame = AirportFlightWindow.sceneAt(minute,result.legs,AirportMarketMap.flightProfile);
    const phase = text(frame.phase,{at:text(frame.at)});
    const load = text('cabinLoad',{n:frame.onboard});
    if (phaseLabel.textContent !== phase) phaseLabel.textContent = phase;
    if (seatLabel.textContent !== load) seatLabel.textContent = load;
    drawWindow(frame,minute,result.legs[0].to,text(frame.position < .5 ? 'HKG' : result.legs[0].to),pose);
  }
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if(screen==='home')drawHangar();
      else if (!windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
    }).observe(windowPanel);
  }
  // The same Replay button moves between the ticket and the player.
  function placeReplay() {
    const button = get('pricing-play');
    const skip = get('pricing-skip');
    const byResult = root.dataset.landed === 'true' && windowPanel.hidden;
    const host = byResult ? get('result-actions') : skip.parentElement;
    if (button.parentElement === host) return;
    const focused = document.activeElement === button;
    host.insertBefore(button, byResult ? null : skip);
    if (focused) button.focus({preventScroll:!windowPanel.hidden});
  }
  function renderPlayback() {
    const round = currentRound();
    const result = outcomes[round.last];
    const ended = result ? minute >= result.legs.at(-1).arrival : true;
    const airborne = String(!!result && !ended);
    if (root.dataset.airborne !== airborne) root.dataset.airborne = airborne;
    if(ended && theatre.open)closeTheatre(false);
    if (windowPanel.hidden !== ended) windowPanel.hidden = ended;
    placeReplay();
    const paused=String(!timer);
    if(windowPanel.dataset.paused!==paused)windowPanel.dataset.paused=paused;
    map.update({minute, lang:locale.lang, legs:result?.legs??[], previewRoute:route, inFlight:!ended,
      framePair:!!result&&ended, served:network()&&!result?run.choices.map(c=>c.route):null});
    const controls = get('pricing-controls');
    if (controls.hidden !== !result) controls.hidden = !result;
    let message = '';
    get('at-manifest').hidden=ended;
    if (result) {
      const returning=minute>=result.legs[1].departure;
      set('at-flight-route',returning ? route+' → HKG' : labelFlight(route));
      set('at-flight-load',text('seatsTaken')+'  '+result.sold+' / 2');
      set('at-flight-profit',words('Profit ','利潤 ','利润 ')+amount(result.profit));
      get('at-flight-profit').dataset.loss=String(result.profit<0);
      const playButton = get('pricing-play');
      const label = text(timer ? 'pause' : ended ? 'replayFlight' : 'resumeFlight');
      if (playButton.textContent !== label) playButton.textContent = label;
      const skipButton = get('pricing-skip');
      if (skipButton.hidden !== ended) skipButton.hidden = ended;
      if (ended || minute >= reel?.touchdown) message = text('back');
      else if (minute >= result.legs[1].departure) message = text('returning', {route:text(route)});
      else if (minute >= result.flights[0].arrival) message = text('arrived', {route:text(route)});
      else message = text('boarding', {sold:result.sold, fare:money(round.last), route:text(route)});

    }
    syncTheatre();
    if (get('pricing-radio').textContent !== message) get('pricing-radio').textContent = message;
  }
  function comparison() {
    const round = rounds[route];
    get('pricing-comparison').hidden = !round.both;
    if (!round.both) return;
    get('pricing-compare-title').textContent = text('compareFares');
    get('pricing-first').textContent = text('firstPick', {fare:money(round.first)});
    get('pricing-price-head').textContent = text('price');
    get('pricing-seats-head').textContent = text('seatsTaken');
    get('pricing-profit-head').textContent = text('profit');
    const body = get('pricing-comparison').querySelector('tbody');
    body.replaceChildren();
    const lower = outcomes[low], higher = outcomes[high];
    for (const result of [lower, higher]) {
      const row = body.insertRow();
      row.dataset.winner = String(result.profit === Math.max(lower.profit,higher.profit));
      row.insertCell().textContent = money(result.plan.fares[route]);
      row.insertCell().textContent = result.sold + ' / ' + result.offered;
      row.insertCell().textContent = money(result.profit);
    }
    const rival = higher.people.find(p => p.route === route && p.reason === 'price');
    get('pricing-reason').textContent = text(lower.sold > higher.sold ? 'lostBuyer' : 'keptBuyers',
      {mode:rival && text(rival.ground.mode), sold:higher.sold, extra:money(high-low),
        lost:money(low), change:money(Math.abs(higher.profit-lower.profit))});
    const chances = AirportMarket.bookingForecast[route];
    const lowTickets = 10 + chances[low], highTickets = 10 + chances[high];
    get('pricing-outlook-title').textContent = text('outlookTitle');
    get('pricing-average').textContent = text('expectedProfit', {low:money(low), high:money(high), lowTickets, highTickets,
      lowProfit:money(low * lowTickets / 10 - lower.cost), highProfit:money(high * highTickets / 10 - higher.cost)});
  }
  function settlement(accounts) {
    get('shift-verdict').textContent = text(accounts.total > 0 ? 'shiftWon' : 'shiftLoss', {total:money(accounts.total)});
    get('shift-record-title').textContent = text('bookRecord');
    const head = get('shift-settlement').querySelector('thead tr');
    head.replaceChildren();
    for (const key of ['dayHead','price','seatsTaken','profit']) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = text(key);
      head.append(th);
    }
    const body = get('shift-settlement').querySelector('tbody');
    body.replaceChildren();
    accounts.rows.forEach((result,i) => {
      const row = body.insertRow();
      for (const value of [i+1, money(result.fare), result.sold + ' / 2', money(result.profit)]) row.insertCell().textContent = value;
    });
    get('policy-caption').textContent = text('policyCaption');
    const policies = get('shift-policy');
    policies.replaceChildren();
    for (const [label,total] of [[text('yourFares'),accounts.total],
      [text('alwaysFare',{fare:money(low)}),accounts.alwaysLow],[text('alwaysFare',{fare:money(high)}),accounts.alwaysHigh]]) {
      const item = document.createElement('div');
      const term = document.createElement('dt'), value = document.createElement('dd');
      term.textContent = label;
      value.textContent = money(total);
      item.append(term,value);
      policies.append(item);
    }
    const bestFixed = Math.max(accounts.alwaysLow, accounts.alwaysHigh);
    const gap = accounts.total - bestFixed;
    const amount = money(Math.abs(gap));
    const lang = document.documentElement.lang;
    const fixed = money(accounts.alwaysLow > accounts.alwaysHigh ? low : high);
    const tied = accounts.alwaysLow === accounts.alwaysHigh;
    const benchmark = lang === 'zh-HK' ? (tied ? '兩種固定票價' : '最佳固定票價（' + fixed + '）')
      : lang === 'zh-CN' ? (tied ? '两种固定票价' : '最佳固定票价（' + fixed + '）')
      : (tied ? 'either fixed fare' : 'the best fixed fare (' + fixed + ')');
    get('policy-gap').textContent = lang === 'zh-HK'
      ? `你的總利潤${gap === 0 ? '與' + benchmark + '相同' : '比' + benchmark + (gap > 0 ? '高 ' : '低 ') + amount}。`
      : lang === 'zh-CN'
      ? `你的总利润${gap === 0 ? '与' + benchmark + '相同' : '比' + benchmark + (gap > 0 ? '高 ' : '低 ') + amount}。`
      : `Your total profit was ${gap === 0 ? 'the same as' : amount + (gap > 0 ? ' higher than' : ' lower than')} with ${benchmark}.`;
    const comparison = get('replay-comparison');
    const shift = network()?{}:shifts[route];
    const days = get('replay-days');
    const list = days.querySelector('ol');
    list.replaceChildren();
    days.hidden = comparison.hidden = !shift.previousFares;
    comparison.textContent = '';
    if (shift.previousFares) {
      const prior = AirportFareShift.accounts(route, {...shift, fares:shift.previousFares});
      const change = accounts.total - prior.total;
      const amount = money(Math.abs(change));
      days.querySelector('summary').textContent = lang === 'zh-HK' ? '逐日比較票價和利潤（上次 → 今次）'
        : lang === 'zh-CN' ? '逐日比较票价和利润（上次 → 这次）'
        : 'Daily fares and profits (previous → replay)';
      accounts.rows.forEach((current, i) => {
        const previous = prior.rows[i];
        const difference = current.profit - previous.profit;
        const item = document.createElement('li');
        item.style.marginBlock = '.5rem';
        const label = document.createElement('strong');
        label.textContent = text('price') + ' ' + money(previous.fare) + ' → ' + money(current.fare);
        item.append(label, document.createElement('br'),
          text('profit') + ' ' + money(previous.profit) + ' → ' + money(current.profit) +
          ' (' + (difference > 0 ? '+' : '') + money(difference) + ')');
        list.append(item);
      });
      const before = money(prior.total);
      const fares = shift.previousFares.map(money).join(' / ');
      comparison.textContent = lang === 'zh-HK'
        ? `上次票價（按日）${fares}。上次利潤 ${before}。同一批乘客，今次利潤${change === 0 ? '不變' : (change > 0 ? '增加 ' : '減少 ') + amount}。`
        : lang === 'zh-CN'
        ? `上次票价（按日）${fares}。上次利润 ${before}。同一批乘客，这次利润${change === 0 ? '不变' : (change > 0 ? '增加 ' : '减少 ') + amount}。`
        : `Your previous fares were ${fares}, in order. Previous profit was ${before}. With the same passengers, profit ${change === 0 ? 'stayed the same' : (change > 0 ? 'rose by ' : 'fell by ') + amount}.`;
    }
    get('shift-replay').textContent = text('sameShift');
  }
  function renderFareOptions(round, confirmed) {
    const lang = document.documentElement.lang;
    get('fare-odds').hidden = false;
    get('fare-odds').textContent = lang === 'zh-HK' ? '一位乘客必定購票。以下是售出第二席的機會。'
      : lang === 'zh-CN' ? '一位乘客一定会购票。以下是售出第二个座位的概率。'
      : 'One seat is guaranteed. Will the second sell?';
    if(confirmed)set('fare-odds',words('The call confirmed today’s bookings.','已查詢今早的訂位情況。','已查询今早的订票情况。'));
    else if(network()&&run.enquiry?.index===run.index)
      set('fare-odds',words('Original forecast for the second seat.','第二席的原有銷售預測。','第二席原有的销售预测。'));
    for (const [name, fare] of [['low',low],['high',high]]) {
      const button = get('pricing-' + name);
      const chance = forecast()[fare];
      button.querySelector('.fare-label').textContent = text(name + 'Label');
      button.querySelector('strong').textContent = money(fare);
      const seats = confirmed ? outcomes[fare].sold : null;
      const booking = lang === 'zh-HK' ? `今早會售出 ${seats} 席`
        : lang === 'zh-CN' ? `今早会售出 ${seats} 席`
        : seats === 1 ? '1 seat today' : '2 seats today';
      button.querySelector('small').textContent = confirmed ? booking : words(chance+' in 10','每 10 次有 '+chance+' 次','每 10 次有 '+chance+' 次');
      button.querySelector('.fare-meter').hidden = confirmed;
      button.querySelectorAll('.fare-meter i').forEach((segment,i) => {segment.classList.toggle('filled',i < chance);});
      button.setAttribute('aria-label',text(name+'Fare',{fare:money(fare)})+' · '+
        (confirmed ? booking : text('secondSeat',{n:chance}))+' · '+words('Dispatch flight','立即起飛','立即起飞'));
      button.disabled = !isPractice() && round.last !== null;

    }
  }
  function renderFareRisk() {
    const confirmed=hasCall();
    renderFareOptions(currentRound(),confirmed);
    const last=network()&&run.index===2;
    const title=last ? words('How could we finish?','三天結算會如何？','三天结算会如何？')
      : confirmed ? words('Compare profits after the call','按查詢結果比較利潤','按查询结果比较利润')
      : words('Profit with one or two seats sold','售出一席或兩席的利潤','售出一席或两席的利润');
    get('fare-risk').querySelector('summary').textContent=title;
    const cost=outcomes[low].cost;
    const prior=network()?game.accounts(run,run.index):null;
    const totals=!!prior&&run.index>0;
    const noRoute=last && prior.missing.length>0 && prior.missing[0]!==route;
    let context=totals
      ?words('Starting profit '+money(prior.total)+'. Each total includes this flight.',
        '目前利潤 '+money(prior.total)+'。以下總額包括今早一班。',
        '目前利润 '+money(prior.total)+'。以下总额包括今早一班。')
      :text('costLine',{cost:money(cost)});
    if(network()&&!confirmed&&run.enquiry?.index===run.index) {
      context+=' '+words('These estimates use the original forecast, before your call.',
        '以下估算按查詢前的預測計算。','以下估算按查询前的预测计算。');
    }
    set('fare-risk-cost',context);
    const cases=get('fare-risk-cases');
    cases.replaceChildren();
    // A sold ticket hides this panel. Keep the calculation tied to the
    // pre-flight state when switching languages or replaying a trip.
    if(currentRound().last!==null)return;
    for(const fare of [low,high]){
      const card=document.createElement('div'),label=document.createElement('strong');
      label.textContent=money(fare);
      card.append(label);
      const odds=forecast()[fare];
      const projection=network()?game.outlook(run,fare):null;
      const projections=projection?projection.cases:
        [1,2].filter(n=>confirmed?n===outcomes[fare].sold:n===2||odds<10)
        .map(sold=>({sold,times:confirmed?10:sold===2?odds:10-odds,total:sold*fare-cost}));
      for(const {sold,times,total} of projections){
        const row=document.createElement('p');
        const count=sold===1?words('1 seat','售出一席','售出一席'):words('2 seats','售出兩席','售出两席');
        const amountNode=document.createElement('b');
        amountNode.textContent=amount(total);
        amountNode.dataset.loss=String(total<0);
        const freq=confirmed?'':' · '+times+'/10';
        row.append(count+freq,amountNode);
        card.append(row);
      }
      if(last&&!confirmed&&projections.length>1) {
        const avg=document.createElement('small');
        avg.textContent=words('Average ','平均 ','平均 ')+amount(projection.average);
        card.append(avg);
      }
      cases.append(card);
    }
    const hint=get('at-risk-note');
    hint.hidden=!last;
    if(!last)return;
    hint.textContent=noRoute?
      words('Even a profit will leave '+text(prior.missing[0])+' unserved.',
        '即使錄得利潤，仍未有航班前往'+text(prior.missing[0])+'。',
        '即使盈利，仍没有航班前往'+text(prior.missing[0])+'。'):
      words('A positive total wins. Which fare would you choose?',
        '總額高於 HK$0 便能過關。你會選哪個票價？','总额高于 HK$0 就能过关。你会选哪个票价？');
  }
  const dayName = n => words('Morning '+n,'第 '+n+' 天','第 '+n+' 天');
  function paintHeader() {
    const atHome=screen==='home', exploring=screen==='explore';
    homeButton.hidden=atHome;
    teaching.hidden=!atHome;
    logo.hidden=atHome;
    teaching.querySelector('span').textContent=words('Teaching simulations','教學模擬','教学模拟');
    homeButton.querySelector('span').textContent=words('Missions','任務選單','任务菜单');
    set('at-wordmark',heading.querySelector('[data-copy="'+locale.lang+'"]').textContent);
    nameControl(get('language'),words('Language','語言','语言'));
    document.title=get('at-wordmark').textContent+' · '+(atHome?'Harbour Dispatch':translated(titles[screen]));
    density.hidden=atHome||exploring;
    density.setAttribute('aria-label',words('Detail level','資料詳略','信息详略'));
    locale.dataset.detail=densityMode;
    for(const d of ['simple','expert']) {
      const b=get('detail-'+d);
      b.setAttribute('aria-pressed',String(densityMode===d));
      if(!b.querySelector('[data-copy]')) b.textContent=d==='simple'?words('Simple','簡易','简易'):words('Expert','專家','专家');
    }
  }
  function paintMenu() {
    set('at-base-city',text('HKG').toUpperCase());
    set('at-select',words('Choose a mission','選擇任務','选择任务'));
    get('at-missions').setAttribute('aria-label',get('at-select').textContent);
    for(const button of board.querySelectorAll('.at-mission')) {
      const k=button.dataset.game;
      const info=k==='network'?run:k==='shift'?shifts[lastShift]:rounds[lastPractice];
      const count=k==='network'?info.choices.length:k==='shift'?info.fares.length:Number(!!info.last);
      const resume=count>0 || (k==='network' ? !!info.enquiry || !!info.previous : k==='shift' ? info.called!==null || !!info.previousFares : false);
      if(button.dataset.resume!==String(resume)){
        button.firstElementChild.outerHTML=glyph(resume?'resume':k);
        button.dataset.resume=String(resume);
      }
      button.querySelector('b').textContent=translated(titles[k]);
      let sub=translated(descriptions[k]);
      if(resume) {
        const done=k==='practice'?info.both:count===3;
        const action=done?words('View results','查看結果','查看结果'):words('Continue','繼續','继续');
        const detail=k==='practice'?text(lastPractice)+' · '+money(info.last)
          : (k==='shift'?text(lastShift)+' · ':'')+dayName(info.index+1);
        sub=action+' · '+detail;
      }
      button.querySelector('small').textContent=sub;
    }
    board.querySelector('[data-game="explore"] span').textContent=canExplore()
      ? words('Explore in 3D','立體探索','立体探索') : words('Airport map','機場地圖','机场地图');
    get('at-planner').querySelector('span').textContent=words('Timetable','班次規劃','班次规划');
    set('at-disclaimer',words('Simulated routes and fares for classroom use.','航線和票價均為教學模擬。','航线和票价均为教学模拟。'));
    paintAirfield();
  }
  function paintGoal(accounts) {
    const index=currentIndex();
    set('at-mode-title',translated(titles[mode]));
    set('shift-day',isPractice()?dayName(rounds[route].day):text('progress',{n:index+1}));
    get('shift-standing').hidden=isPractice();
    get('at-service').hidden=!network();
    root.querySelector('.morning-track').hidden=isPractice();
    let goal=network()?words('Fly once each morning. Serve both cities and finish above HK$0.',
      '每天早上飛一個來回。三天內飛遍兩地，總利潤須為正數。','每天早上飞一个往返。三天内飞遍两地，总利润须为正数。')
      : isPractice()?words('Try both fares with the same passengers. Which earns more?',
        '乘客不變，試試哪種票價賺得更多。','乘客不变，试试哪种票价赚得更多。'):text('shiftGoal');
    if(!isPractice()) {
      set('shift-total-label',network()?words('Total profit','總利潤','总利润'):text('routeTotal'));
      set('shift-total',money(accounts.total));
      get('shift-total').dataset.loss=String(accounts.total<0);
      root.querySelectorAll('.morning-track i').forEach((step,i)=>{
        step.dataset.state=i<accounts.rows.length?'done':i===index?'current':'future';
      });
    }
    const note=get('at-reminder');
    note.hidden=true;
    if(network()){
      for(const el of root.querySelectorAll('[data-need]')) {
        const r=el.dataset.need;
        const visited=!accounts.missing.includes(r);
        el.dataset.served=String(visited);
        el.querySelector('span').textContent=text(r);
        el.setAttribute('aria-label',text(r)+' · '+(visited?words('Served','已到達','已到达'):words('Still needed','尚未到達','尚未到达')));
      }
      if(accounts.rows.length===2 && !settled) {
        if(accounts.missing.length) {
          const city=text(accounts.missing[0]);
          note.hidden=false;
          note.dataset.warn=String(route!==accounts.missing[0]);
          note.textContent=words('Last chance to serve '+city+'. You need both cities to win.',
            '最後機會飛往'+city+'。飛遍兩地才能過關。','最后机会飞往'+city+'。飞遍两地才能过关。');
        } else {
          goal=words('Both cities served. Choose your last flight and finish above HK$0.',
            '已飛遍兩地。選擇最後一程，讓總利潤高於 HK$0。','已飞遍两地。选择最后一程，让总利润高于 HK$0。');
        }
      }
      if (accounts.complete) {
        goal=accounts.missing.length?words('You still needed to serve '+text(accounts.missing[0])+'.',
          '尚欠一班前往'+text(accounts.missing[0])+'的航班。','尚缺一班前往'+text(accounts.missing[0])+'的航班。'):
          words('Both cities served in three mornings.','三天內已飛遍兩地。','三天内已飞遍两地。');
      }
    }
    set('shift-goal',goal);
    set('pricing-note',unsaved?words('Storage is unavailable. Keep this page open to finish.','無法儲存進度，請保持此頁開啟。','无法保存进度，请保持此页打开。'):
      words('Simulated routes, vertiports and demand. The empty return is included in the cost.',
        '航線、起降場及需求均為模擬。成本包括空機回程。','航线、起降场及需求均为模拟。成本包括空机返程。'));
  }
  function paintRoutes() {
    get('at-select-route').hidden=network() && currentRound().last!==null;
    set('at-route-label',network()?words('Choose today’s route','選擇今日航線','选择今日航线'):words('Choose a route','選擇航線','选择航线'));
    for (const button of caseButtons) {
      const r=button.dataset.caseRoute;
      button.setAttribute('aria-pressed',String(route===r));
      button.querySelector('b').textContent=text(r);
      const visited=network() && run.choices.some(c=>c.route===r);
      button.querySelector('.at-visited').hidden=!visited;
      const details=button.querySelector('.at-route-descriptor');
      const odds=button.querySelector('.at-route-odds');
      details.hidden=odds.hidden=!network();
      const cityCost=money(AirportMarket.routes[r].legCost*2);
      let label=text(r)+' · '+r;
      if(network()) {
        const b=brief(r);
        details.textContent=words('Cost ','成本 ','成本 ')+cityCost;
        label+=' · '+details.textContent;
        const checked=run.enquiry?.index===run.index && run.enquiry.route===r;
        odds.children[1].hidden=checked;
        if(checked){
          const reply=game.price(run,r,high).sold===2
            ? words('2 seats at either fare','兩種票價均售 2 席','两种票价均售 2 席')
            : game.price(run,r,low).sold===2
            ? words('2 seats only at $800','只在收 $800 時售 2 席','仅收 $800 时售 2 席')
            : words('1 seat at either fare','兩種票價均售 1 席','两种票价均售 1 席');
          odds.children[0].textContent=reply;
          label+=' · '+words('Confirmed','已確認','已确认')+' · '+reply;
        }else{
          [low,high].forEach((fare,i)=>{
            const chance=b.forecast[fare];
            odds.children[i].textContent=money(fare).slice(2)+' · '+chance+'/10';
            label+=' · '+money(fare)+' '+text('secondSeat',{n:chance});
          });
        }
        if(visited)label+=' · '+words('Served','已到達','已到达');
      }
      button.setAttribute('aria-label',label);
    }
  }
  function paintBooking() {
    get('shift-brief').hidden=get('shift-call-panel').hidden=isPractice();
    if(isPractice())return;
    const booking=network()?run.enquiry:shifts[route].called===null?null:{route,index:shifts[route].called};
    const call=get('shift-call');
    call.disabled=!!booking || currentRound().last!==null;
    const availability=words('1 call in 3 days','三天限 1 次','三天限 1 次');
    call.querySelector('span').textContent=booking
      ?text('callUsed',{n:booking.index+1})+(network()?' · '+text(booking.route):'')
      :words('Check buyer’s budget','查詢乘客預算','查询乘客预算');
    const quota=call.querySelector('small');
    quota.hidden=!!booking;
    quota.textContent=availability;
    set('at-call-rule',network()
      ?words('Call once across both routes and all three mornings. This checks the second passenger for '+text(route)+' today.',
        '兩地三天合共可查詢一次，確認今早往'+text(route)+'的第二位乘客願付的票價。',
        '两地三天总共可查询一次，确认今早去'+text(route)+'的第二位乘客愿付的票价。')
      :words('One call for all three mornings on this route.','此航線三天合共可查詢一次。','此航线三天总共可查询一次。'));
    let reply='';
    if(booking?.index===currentIndex()) {
      const sold=f=>network()?game.price(run,booking.route,f).sold:outcomes[f].sold;
      reply=(network()?text(booking.route)+' · ':'')+text(sold(high)===2?'deskHigh':sold(low)===2?'deskLow':'deskNeither');
    }
    set('shift-answer',reply);
    call.setAttribute('aria-describedby',booking?'shift-answer':'at-call-rule');
    call.title=booking?'':get('at-call-rule').textContent;
    set('shift-brief-label',network()?words('Compare all three mornings','比較三天的預測','比较三天的预测'):text('briefTitle'));
    const note=get('at-forecast-note');
    note.hidden=!network();
    if(network())note.textContent=words(
      'Original chances of selling the second seat out of 10 similar mornings. The simulation pairs buyers across cities so every mission has a winning strategy.',
      '原有預測列出十個相似早上中能售出第二席的次數。模擬安排兩地乘客的預算，確保每局都有可行的過關策略。',
      '原有预测列出十个相似早上中能售出第二席的次数。模拟安排两地乘客的预算，确保每局都有可行的过关策略。');
    const list=get('shift-brief').querySelector('ul');
    list.replaceChildren();
    for(let day=0;day<3;day++) {
      const li=document.createElement('li');
      if(network()){
        const lead=document.createElement('b');
        const flown=run.choices[day];
        lead.textContent=dayName(day+1)+(flown?' · '+flown.route+' · '+amount(game.price(run,flown.route,flown.fare,day).profit):'');
        li.dataset.current=String(day===run.index);
        li.append(lead);
        for(const r of cities) {
          const b=brief(r,day);
          const row=document.createElement('div');
          const label=document.createElement('span');
          label.textContent=text(r)+' · '+text(b.key);
          row.append(label);
          for(const fare of [low,high]){
            const chance=document.createElement('span');
            chance.textContent=money(fare)+' · '+b.forecast[fare]+'/10';
            row.append(chance);
          }
          li.append(row);
        }
      } else {
        const b=brief(route,day);
        li.textContent=text('upcoming',{n:day+1,event:text(b.key),low:b.forecast[low],high:b.forecast[high]});
      }
      list.append(li);
    }
  }
  function renderDesk() {
    const round=currentRound();
    root.dataset.route=route;
    root.dataset.mode=mode;
    paintRoutes();
    const second=outcomes[low].people.filter(p=>p.route===route && p.ceiling!==null)[1];
    set('at-iata',route);
    set('pricing-flight',text('sector',{route:text(route)}));
    set('at-cost',text('costLine',{cost:money(outcomes[low].cost)}));
    set('pricing-clues',isPractice()?text('forecast'):text(brief().key));
    set('pricing-demand',text('demandClue',{mode:text(second.ground.mode),fare:money(second.ground.fare)}));
    set('pricing-question',words('Pick a fare to take off','選擇票價，即時起飛','选择票价，立即起飞'));
    set('pricing-map-title',text('mapTitle'));
    set('map-route',labelFlight(route));
    set('pricing-skip',text('skipFlight'));
    renderFareRisk();
    paintBooking();
  }
  // A fare experiment borrows only the three recorded flights. It never
  // changes a booking, spends the call, saves a score or starts a flight.
  const trial=get('at-trial');
  const phoneTrial=matchMedia('(max-width:869px), (max-height:550px) and (orientation:landscape)');
  let trialRun=null, trialFares=[];
  function placeTrial() {
    const after=get(phoneTrial.matches?'result-actions':'at-desk');
    if(after.nextElementSibling===trial)return;
    const focused=trial.contains(document.activeElement)?document.activeElement:null;
    after.after(trial);
    focused?.focus({preventScroll:true});
    if(focused)focused.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  phoneTrial.addEventListener('change',placeTrial);
  function paintTrial() {
    if(trial.hidden||screen!=='network'||run.choices.length!==3)return;
    placeTrial();
    if(trialRun!==run){
      trialRun=run;
      trialFares=run.choices.map(c=>c.fare);
      trial.open=!phoneTrial.matches;
    }
    const actual=game.accounts(run);
    const options=run.choices.map(({route},i)=>({route,fare:trialFares[i]}));
    const test=game.accounts(run,3,options);
    const change=test.total-actual.total;
    set('trial-title',words('Try different fares','試算不同票價','试算不同票价'));
    set('trial-note',words('Change a fare for the same passengers. Your score stays at '+money(actual.total)+'.',
      '同一批乘客，試試不同票價。你的原有成績 '+money(actual.total)+' 維持不變。',
      '同一批乘客，试试不同票价。你的原有成绩 '+money(actual.total)+' 保持不变。'));
    trial.querySelectorAll('.trial-row').forEach((row,i)=>{
      const flight=test.rows[i], city=text(flight.route);
      const name=dayName(i+1)+' · '+city;
      row.querySelector('.trial-day span').textContent=dayName(i+1);
      row.querySelector('.trial-day strong').textContent=city;
      row.querySelector('.trial-fares').setAttribute('aria-label',name);
      for(const b of row.querySelectorAll('button')){
        const fare=Number(b.dataset.testFare);
        b.setAttribute('aria-pressed',String(flight.fare===fare));
        b.setAttribute('aria-label',name+' · '+money(fare));
      }
      const value=row.querySelector('.trial-yield strong');
      value.textContent=amount(flight.profit);
      value.dataset.loss=String(flight.profit<0);
      row.querySelector('.trial-yield small').textContent=words(flight.sold+' / 2 seats',flight.sold+' / 2 席',flight.sold+' / 2 座');
    });
    set('trial-sum-label',words('Test profit','試算總利潤','试算总利润'));
    set('trial-change-label',words('Change','相差','相差'));
    set('trial-sum',amount(test.total));
    set('trial-change',amount(change));
    get('trial-sum').dataset.loss=String(test.total<0);
    get('trial-change').dataset.loss=String(change<0);
    // Coverage is fixed. A positive test result cannot repair a missed city.
    const outcome=test.missing.length
      ? words(text(test.missing[0])+' still needs a flight.', '仍需飛往'+text(test.missing[0])+'。','仍需飞往'+text(test.missing[0])+'。')
      : test.won?words('These fares would win.','這組票價能過關。','这组票价能过关。')
      : words('You would need a profit above HK$0.','總利潤須高於 HK$0。','总利润须高于 HK$0。');
    set('trial-verdict',outcome);
    get('trial-verdict').dataset.win=String(test.won);
    set('trial-reset',words('Restore my fares','還原票價','还原票价'));
  }
  trial.addEventListener('click',event=>{
    if(trial.hidden||screen!=='network'||trialRun!==run)return;
    const button=event.target.closest('button');
    if(!button)return;
    if(button.id==='trial-reset')trialFares=run.choices.map(c=>c.fare);
    else {
      const index=Number(button.closest('[data-trial-day]').dataset.trialDay);
      const fare=Number(button.dataset.testFare);
      if(!validFare(fare)||!Number.isInteger(index)||!run.choices[index])return;
      trialFares[index]=fare;
    }
    paintTrial();
  });
  function verdict(a) {
    if (a.missing.length) return words('Route missed','未飛遍兩地','未飞遍两地');
    return a.won ? words('Mission complete','任務成功','任务成功') : words('Profit target missed','未達利潤目標','未达利润目标');
  }
  function paintNetworkResult(a) {
    const feedback = a.won ? words('Both cities served. You finished '+money(a.total)+' ahead.',
      '已飛遍兩地，合共賺取 '+money(a.total)+'。','已飞遍两地，共赚取 '+money(a.total)+'。')
      : a.missing.length ? words('Try serving '+text(a.missing[0])+' on one morning. Both routes are required.',
        '重試時選一天飛往'+text(a.missing[0])+'，便能飛遍兩地。','重试时选一天飞往'+text(a.missing[0])+'，就能飞遍两地。')
      : words('Both routes covered. You need a total profit above HK$0.',
        '已飛遍兩地。總利潤須高於 HK$0。','已飞遍两地。总利润须高于 HK$0。');
    set('shift-verdict',feedback);
    set('shift-record-title',words('Flight log','航班紀錄','航班记录'));
    set('policy-caption',words('Same flights, different fares','相同航班，不同票價','相同航班，不同票价'));
    get('shift-settlement').querySelectorAll('tbody tr').forEach((row,i)=>{
      row.cells[0].textContent=(i+1)+' · '+a.rows[i].route;
    });
    const previous=get('at-last-run');
    previous.hidden=!run.previous;
    get('replay-days').hidden=!run.previous;
    get('replay-comparison').hidden=true;
    if (!run.previous)return;
    const before=game.accounts(run,3,run.previous);
    const change=amount(a.total-before.total);
    const summary=money(before.total)+' · '+verdict(before);
    previous.textContent=words('Last attempt · '+summary+'. Change '+change+'.',
      '上次結果 · '+summary+'。利潤變動 '+change+'。','上次结果 · '+summary+'。利润变动 '+change+'。');
    const days=get('replay-days');
    days.querySelector('summary').textContent=words('Compare both attempts','比較兩次決定','比较两次决定');
    const list=days.querySelector('ol');
    for(const [i,b] of before.rows.entries()) {
      const item=document.createElement('li');
      const line=r=>text(r.route)+' · '+money(r.fare)+' · '+amount(r.profit);
      const day=document.createElement('b');
      day.textContent=dayName(i+1);
      item.append(day,document.createElement('br'),line(b),document.createElement('br'),'→ '+line(a.rows[i]));
      list.append(item);
    }
  }
  function renderReport() {
    const round=currentRound();
    const result=outcomes[round.last];
    if (result && minute>=result.flights[0].arrival)settled=true;
    const count=currentIndex()+Number(settled);
    const accounts=isPractice()?null:network()?game.accounts(run,count):AirportFareShift.accounts(route,shifts[route],count);
    const complete=accounts?.rows.length===3;
    root.dataset.landed=String(settled);
    root.querySelector('.pricing-decision').hidden=settled;
    get('pricing-score').hidden=!settled;
    paintGoal(accounts);
    trial.hidden=!(network()&&complete&&settled);
    if(!trial.hidden)paintTrial();
    if(!settled)return;
    const otherFare=round.last===low?high:low;
    const alt=outcomes[otherFare], difference=alt.profit-result.profit;
    const second=result.people.find(p=>p.route===route && p.reason==='price');
    const won=complete && (network()?accounts.won:accounts.total>0);
    get('pricing-score').dataset.verdict=!complete?'day':won?'win':'miss';
    const badge=get('pricing-score').querySelector('.at-stamp');
    const symbol=won?'star':'land';
    if(badge.dataset.symbol!==symbol){
      badge.dataset.symbol=symbol;
      badge.firstElementChild.outerHTML=glyph(symbol);
    }
    const headline=network() && complete ? verdict(accounts)+' · '+money(accounts.total)
      :complete ? text(won?'shiftWon':'shiftLoss',{total:money(accounts.total)})
      :text('fareResult',{fare:money(round.last)});
    set('at-landed',dayName(round.day)+' · '+text(route)+(complete?' · '+money(round.last):''));
    set('at-sector-result',labelFlight(route));
    set('pricing-result-label',headline);
    set('flight-profit-label',text('flightProfit'));
    set('flight-seats-label',text('seatsTaken'));
    set('flight-seats',result.sold+' / '+result.offered);
    set('pricing-profit',amount(result.profit));
    get('pricing-profit').dataset.loss=String(result.profit<0);
    const math=(o,fare)=>text('fareMath',{fare:money(fare),sold:o.sold,seats:o.offered,cost:money(o.cost),profit:money(o.profit)});
    set('pricing-math',math(result,round.last));
    set('pricing-passengers',second?text('tookRival',{mode:text(second.ground.mode),fare:money(second.ground.fare)}):text('bothFlew'));
    const gap=money(Math.abs(difference));
    let lesson;
    if(outcomes[low].sold>outcomes[high].sold) {
      const net=money(Math.abs(outcomes[low].profit));
      const lost=money(Math.abs(outcomes[high].profit));
      lesson=outcomes[low].profit<0
        ? words('Two HK$800 tickets cut the loss by '+gap+' but still fall '+net+' short of the trip cost.',
          '售出兩張 HK$800 機票可少虧 '+gap+'，但票款仍比來回成本少 '+net+'。',
          '售出两张 HK$800 机票可少亏 '+gap+'，但票款仍比往返成本少 '+net+'。')
        : words('Only HK$800 fills both seats. That turns a '+lost+' loss into a '+net+' profit.',
          '只有收 HK$800 才能售出兩席，從虧損 '+lost+' 變成賺取 '+net+'。',
          '只有收 HK$800 才能售出两席，从亏损 '+lost+' 变成盈利 '+net+'。');
    }else if(outcomes[high].sold===2) {
      lesson=words('Both travellers will pay HK$1,000. At HK$200 more per seat, you earn '+gap+' more.',
        '兩位乘客都願付 HK$1,000。每席多收 HK$200，合共多賺 '+gap+'。',
        '两位乘客都愿付 HK$1,000。每席多收 HK$200，合计多赚 '+gap+'。');
    }else{
      lesson=words('The second traveller declined both fares. HK$1,000 cuts the loss by '+gap+'.',
        '第二位乘客在兩種票價下都不乘搭，收 HK$1,000 可少虧 '+gap+'。',
        '第二位乘客在两种票价下都不乘坐，收 HK$1,000 可少亏 '+gap+'。');
    }
    set('at-insight',isPractice()&&!round.both
      ?words('Change just the fare. The same travellers will decide again.',
        '只改票價，看看同一批乘客如何選擇。','只改票价，看看同一批乘客如何选择。'):lesson);
    const alternate=get('shift-alternative');
    alternate.hidden=isPractice();
    if(!isPractice()){
      const offer=money(otherFare);
      alternate.querySelector('summary').textContent=words('At '+offer+' · '+amount(alt.profit)+' on this flight',
        '改收 '+offer+' · 本班利潤 '+amount(alt.profit),'改收 '+offer+' · 本班利润 '+amount(alt.profit));
      const detail=alternate.querySelector('p');
      detail.textContent=math(alt,otherFare);
      if(complete){
        const newTotal=money(accounts.total+difference);
        detail.append(document.createElement('br'),words('That would take your three-day total to '+newTotal+'.',
          '三天的總利潤便會是 '+newTotal+'。','三天的总利润就会是 '+newTotal+'。'));
      }
      const f=forecast();
      const average=price=>money((10+f[price])*price/10-result.cost);
      const less=average(low), more=average(high);
      detail.append(document.createElement('br'),words(
        'Before any call, the average flight profit at these odds was '+less+' at HK$800 and '+more+' at HK$1,000.',
        '查詢前按預測計算，收 HK$800 的平均航班利潤為 '+less+'，收 HK$1,000 則為 '+more+'。',
        '查询前按预测计算，收 HK$800 的平均航班利润为 '+less+'，收 HK$1,000 则为 '+more+'。'));
    }
    get('pricing-comparison').hidden=true;
    get('pricing-next').hidden=!isPractice()||round.both;
    get('pricing-next').textContent=words('Try '+money(otherFare),'試收 '+money(otherFare),'试收 '+money(otherFare));
    get('result-actions').dataset.final=String(complete);
    get('result-actions').dataset.compare=String(isPractice()&&!round.both);
    get('shift-settlement').hidden=get('shift-replay').hidden=!complete;
    get('at-last-run').hidden=true;
    if(complete){
      settlement(accounts);
      if(network())paintNetworkResult(accounts);
      set('shift-replay',words('Retry with the same buyers','同一批乘客再試','同一批乘客再试'));
    }
    if(isPractice())comparison();
    set('pricing-reset',isPractice()?text('startOver'):complete?words('New mission','新任務','新任务'):text('nextMorning',{n:currentIndex()+2}));
  }
  function render() {
    paintHeader();
    if(screen==='home')return paintMenu();
    if(screen==='explore')return paintExplorer(false);
    renderDesk();
    renderReport();
    renderPlayback();
  }
  function play() {
    const result = outcomes[currentRound().last];
    if (!result) return;
    const end = result.legs.at(-1).arrival;
    if (minute >= end) minute = result.flights[0].departure - AirportFlightWindow.boardingMinutes;
    const started = performance.now();
    const startMinute = minute;
    const timeline=reel=AirportFlightWindow.playback(result.legs);
    let seconds=timeline.offsetAt(startMinute), previousTime=started, due=0;
    previewTime=seconds;
    let lag=0;
    function advance(now) {
      if(now<due-1){timer=window.requestAnimationFrame(advance);return}
      const interval=FlightQuality.interval;
      due=(now-due<interval?due:now)+interval;
      const last=minute;
      // Bound travel per frame. Catch up gradually after an occasional
      // dropped frame without leaping ahead after a long stall.
      const dt=Math.max(0,now-previousTime)*.001;
      previousTime=Math.max(previousTime,now);
      const available=dt+lag;
      const step=Math.min(available,dt+.005,.085,.125/playbackSpeed);
      lag=Math.min(.105,available-step);
      seconds+=step*playbackSpeed;
      previewTime=seconds;
      updateTrack();
      minute=timeline.timeAt(seconds);
      if (minute >= end) { finish(); return; }
      timer = window.requestAnimationFrame(advance);
      if (last < result.flights[0].arrival && minute >= result.flights[0].arrival) renderReport();
      if (Math.floor(last) !== Math.floor(minute) ||
          (last < timeline.touchdown && minute >= timeline.touchdown)) renderPlayback();
      else if(theatre.open&&windowPanel.classList.contains('cinematic'))paintWindow(result);
      else map.seek(minute);
    }
    timer = window.requestAnimationFrame(advance);
    renderReport();
    renderPlayback();
    if(!theatre.open){
      get('pricing-play').focus({preventScroll:true});
      revealFlight();
    }
    // Initial shader compilation is not flight time.
    previousTime=performance.now();
  }
  function choose(fare) {
    if(screen!==mode||!validFare(fare)||!windowPanel.hidden)return;
    if (network()&&!game.book(run,fare))return;
    if (mode==='shift'&&!AirportFareShift.book(shifts[route],fare))return;
    if (isPractice()){
      const round=rounds[route];
      if(round.last!==null&&(round.last===fare||round.both))return;
      if(round.first===null)round.first=fare;
      round.both ||= round.first!==fare;
      round.last=fare;
    }
    pause();
    settled=false;
    minute=outcomes[fare].flights[0].departure-AirportFlightWindow.boardingMinutes;
    save();
    renderDesk();
    get('shift-alternative').open=densityMode==='expert';
    if(!motion.matches)play();
    else finish();
  }
  function finish() {
    if(theatre.open)closeTheatre(false);
    pause();
    const result=outcomes[currentRound().last];
    if(!result)return;
    minute=result.legs.at(-1).arrival;
    renderReport();
    renderPlayback();
    toDeskFocus(get('pricing-result-label'));
    // A short landscape display may fit the result but not its actions.
    const box=get('result-actions').getBoundingClientRect();
    if (box.bottom>innerHeight && box.bottom-get('pricing-result-label').getBoundingClientRect().top<innerHeight) {
      get('result-actions').scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  get('pricing-low').onclick=()=>choose(low);
  get('pricing-high').onclick=()=>choose(high);
  get('pricing-next').onclick=()=>{
    if(isPractice())choose(rounds[route].last===low?high:low);
  };
  get('shift-call').onclick=()=>{
    if (isPractice()||!(network()?game.call(run):AirportFareShift.call(shifts[route])))return;
    save();
    renderFareRisk();
    paintBooking();
    get('pricing-low').focus({preventScroll:true});
    const panel=get('shift-call-panel');
    if(panel.getBoundingClientRect().bottom>innerHeight)panel.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  for(const button of caseButtons){
    button.addEventListener('click',()=>{
      const next=button.dataset.caseRoute;
      if (screen!==mode||!windowPanel.hidden||next===route||!cities.includes(next))return;
      if (network()&&!game.select(run,next))return;
      pause();map.leaveAirport();
      route=next; loadMorning(); save(); render();
    });
  }
  function beginMorning(replay) {
    if(!windowPanel.hidden||!settled)return;
    pause();
    if (network()){
      if(run.choices.length===3)run=replay?game.retry(run):game.start(run);
      else if(!game.advance(run))return;
      route=run.selected;
    } else if(isPractice())rounds[route]=newMorning(rounds[route].day+1);
    else {
      const shift=shifts[route];
      if(shift.fares.length===AirportFareShift.days){
        shifts[route]=AirportFareShift.start(replay?shift.draws:undefined);
        if(replay)shifts[route].previousFares=shift.fares.slice();
      } else if(!AirportFareShift.advance(shift))return;
    }
    map.leaveAirport();
    loadMorning();save();render();
    toDeskFocus(network()?root.querySelector('[data-case-route][aria-pressed="true"]'):get('pricing-low'));
  }
  get('pricing-reset').onclick=()=>beginMorning(false);
  get('shift-replay').onclick=()=>beginMorning(true);
  get('pricing-play').onclick=()=>{
    if(screen!==mode||!currentRound().last)return;
    if(timer){pause();renderPlayback()}
    else play();
  };
  get('pricing-skip').onclick=finish;
  // The hangar borrows the flight canvas. Only one aircraft renderer is
  // resident and the preview never advances the simulation or the accounts.
  let airportIndex=0, hangarClock=0, hangarTask=0, hangarPaused=false, lastPreviewTime=0;
  const lightRequested=address.searchParams.get('graphics')==='light'||navigator.connection?.saveData||navigator.deviceMemory<3;
  let regionalOnly=false;
  const canExplore=()=>!!(window.TaxiDistricts && window.AirTaxiTerrain && window.THREE &&
                          !motion.matches && !lightRequested && !regionalOnly);
  function useRegionalMap(code) {
    if(regionalOnly||lightRequested||motion.matches)return;
    regionalOnly=true;
    if(screen==='home')paintMenu();
    if(screen==='explore'){
      selectedAirfield=code||selectedAirfield||airportCodes[airportIndex];
      map.leaveAirport();
      paintExplorer(false);
    }
  }
  windowPanel.addEventListener('taxi-light-view',()=>useRegionalMap());
  const still=()=>motion.matches || hangarPaused || document.hidden;
  const airportName=code=>translated({
    HKG:['Hong Kong International','香港國際機場','香港国际机场'],
    SZX:['Shenzhen Bao’an','深圳寶安國際機場','深圳宝安国际机场'],
    MFM:['Macau International','澳門國際機場','澳门国际机场']
  }[code]);
  function paintAirfield(){
    const code=airportCodes[airportIndex];
    set('at-airport',canExplore()?airportName(code):text(code));
    set('at-airport-code',code+'   '+(airportIndex+1)+' / 3');
    const pauseButton=get('at-pause');
    pauseButton.hidden=motion.matches;
    pauseButton.innerHTML=glyph(hangarPaused?'practice':'pause');
    nameControl(pauseButton,hangarPaused?words('Play airport preview','播放機場預覽','播放机场预览'):words('Pause airport preview','暫停機場預覽','暂停机场预览'));
    nameControl(get('at-next'),words('Next airport','下一個機場','下一个机场')+' · '+airportName(airportCodes[(airportIndex+1)%3]));
  }
  function drawHangar(){
    if(screen!=='home'||board.hidden||windowPanel.hidden)return;
    const code=airportCodes[airportIndex];
    const origin=code==='HKG';
    const t=hangarClock;
    const frame={showcase:true,position:origin?0:1,heading:0,at:code,legTime:origin?0:1,phase:'hangar',
      lift:.095+.011*Math.sin(t*.97),power:.87,rotorTime:15+t,door:0,walkers:[],onboard:0};
    drawWindow(frame,15+t,origin?'SZX':code,text(code));
  }
  function stopHangar(){
    cancelAnimationFrame(hangarTask);hangarTask=lastPreviewTime=0;
  }
  function startHangar(){
    stopHangar();
    if(screen!=='home')return;
    windowPanel.dataset.paused=String(still());
    drawHangar();
    if(still())return;
    const tick=now=>{
      hangarTask=0;
      if(still() || screen!=='home')return;
      if(!lastPreviewTime||now-lastPreviewTime>=Math.max(39,FlightQuality.interval-1)) {
        if(lastPreviewTime)hangarClock+=Math.min(.1,(now-lastPreviewTime)/1000);
        lastPreviewTime=now;
        drawHangar();
      }
      hangarTask=requestAnimationFrame(tick);
    };
    hangarTask=requestAnimationFrame(tick);
  }
  get('at-pause').onclick=()=>{hangarPaused=!hangarPaused;paintAirfield();startHangar()};
  get('at-next').onclick=()=>{
    airportIndex=(airportIndex+1)%airportCodes.length;
    hangarClock=0;
    paintAirfield();
    drawHangar();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopHangar();
    else if (screen==='home')startHangar();
  });
  function selectAirfield(code) {
    selectedAirfield=code;
    if(code)root.dataset.route=code;
    else delete root.dataset.route;
    for(const btn of root.querySelectorAll('[data-visit]')){
      btn.setAttribute('aria-pressed',String(btn.dataset.visit===code));
      btn.querySelector('span').textContent=text(btn.dataset.visit);
    }
    set('map-route',code?airportName(code):text('mapTitle'));
    get('at-map-tabs').setAttribute('aria-label',translated(titles.explore));
  }
  function paintExplorer(chooseAirport) {
    set('at-mode-title',translated(titles.explore));
    set('shift-goal',canExplore()?words('Choose an airport, then drag the scene or try a different view.',
      '選擇機場，拖曳環視或切換視角。','选择机场，拖动环视或切换视角。'):
      words('Choose an airport to see its route on the regional map.','選擇機場以查看航線。','选择机场以查看航线。'));
    set('pricing-map-title',text('mapTitle'));
    set('pricing-note',words('These are simulated airport transfers. The landing pads are illustrative.',
      '這是模擬機場接駁服務，起降場只供示意。','这是模拟机场接驳服务，起降场仅供示意。'));
    get('shift-standing').hidden=true;
    get('pricing-controls').hidden=true;
    get('at-manifest').hidden=true;
    set('pricing-radio','');
    const r=selectedAirfield==='HKG'||!selectedAirfield?(canExplore()?'SZX':null):selectedAirfield;
    const selected=selectedAirfield;
    map.update({minute:0,lang:locale.lang,legs:[],previewRoute:r,framePair:!canExplore()&&selected!=='HKG'});
    selectAirfield(selected);
    if(chooseAirport && selected && canExplore())map.explore(selected);
  }
  for(const button of root.querySelectorAll('[data-visit]')) button.addEventListener('click',()=>{
    selectedAirfield=button.dataset.visit;
    paintExplorer(true);
  });
  function toDeskFocus(target) {
    window.scrollTo({left:0,top:0,behavior:'instant'});
    target.focus({preventScroll:true});
    const bounds=target.getBoundingClientRect();
    if(bounds.bottom>window.innerHeight||bounds.top<0)target.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function changeScreen(next, focus=true) {
    const home=next==='home', exploring=next==='explore';
    if(!home)previousFocus=board.querySelector('[data-game="'+next+'"]');
    stopHangar();
    pause();
    if(theatre.open)closeTheatre(false);
    if(screen!=='home')map.leaveAirport();
    windowPanel.hidden=true;
    root.dataset.airborne='false';
    root.dataset.landed='false';
    screen=next;
    trial.hidden=true;
    document.body.dataset.screen=screen;
    board.hidden=!home;
    main.hidden=home;
    get('at-map-tabs').hidden=!exploring;
    if(home) {
      get('at-view').append(windowPanel);
      windowPanel.hidden=false;
      paintHeader();paintMenu();
      if(focus)toDeskFocus(previousFocus||board.querySelector('[data-game="network"]'));
      startHangar();
      return;
    }
    get('airport-map').querySelector('.amm-stage').after(windowPanel);
    if(exploring) {
      root.dataset.mode='explore';
      selectedAirfield=airportCodes[airportIndex];
      paintHeader();paintExplorer(true);
    } else {
      mode=screen;
      route=network()?run.selected:isPractice()?lastPractice:lastShift;
      loadMorning();
      save();
      render();
    }
    if(focus)toDeskFocus(get('at-mode-title'));
  }
  function navigate(next) {
    const page=new URL(location.href);page.hash=hashes[next];
    try {
      // Reuse this menu entry. Repeated visits to different missions
      // should not fill the browser's Back stack with identical menus.
      const state={airTaxiMenu:true};
      if(next==='home'||screen!=='home'||history.state?.airTaxiMenu)history.replaceState(state,'',page.href);
      else history.pushState(state,'',page.href);
    } catch { /* Offline files can disallow history writes. Navigation stays local. */ }
    changeScreen(next);
  }
  for(const button of board.querySelectorAll('[data-game]'))button.onclick=()=>navigate(button.dataset.game);
  homeButton.onclick=()=>navigate('home');
  window.addEventListener('popstate',()=>{
    if(pageForHash()!==screen)changeScreen(pageForHash());
    if(new URL(location.href).searchParams.get('lang')!==locale.lang){
      try{const p=new URL(location.href);p.searchParams.set('lang',locale.lang);history.replaceState(history.state,'',p.href)}catch{}
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.repeat||event.defaultPrevented||screen==='home'||theatre.open||
      !windowPanel.hidden||event.target.closest?.('input,select,dialog,[contenteditable]'))return;
    event.preventDefault();navigate('home');
  });
  for(const d of ['simple','expert'])get('detail-'+d).onclick=()=>{
    densityMode=d;remember('harbour.air-taxi.details',d);paintHeader();
    if(!get('pricing-score').hidden)get('shift-alternative').open=d==='expert';
    if(!root.querySelector('.pricing-decision').hidden)get('fare-risk').open=d==='expert';
  };
  get('language').addEventListener('change',()=>{
    // Shared Pages updates the language using the URL captured on entry.
    // Retain the current mission when changing language midway.
    try {const p=new URL(location.href);p.hash=hashes[screen];history.replaceState(screen==='home'?history.state:{airTaxiMenu:true},'',p.href)}catch{}
    render();
    if(screen==='home')drawHangar();
  });
  window.addEventListener('pagehide',()=>{stopHangar();pause()});
  window.addEventListener('pageshow',event=>{
    if(event.persisted && screen==='home')startHangar();
    else if(screen!=='home'&&screen!=='explore')renderPlayback();
  });
  window.matchMedia('(orientation: landscape)').addEventListener('change',()=>{
    if(screen==='home'||screen==='explore')return;
    const focus=document.activeElement;
    requestAnimationFrame(()=>{
      if(theatre.open||!root.contains(focus)||focus!==document.activeElement)return;
      if(!windowPanel.hidden)revealFlight();
      else if(get('result-actions').contains(focus))focus.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  });
  motion.addEventListener('change',()=>{
    if(screen==='home'){paintMenu();startHangar()}
    else if(screen==='explore'){map.leaveAirport();paintExplorer(true)}
    else if(motion.matches && !windowPanel.hidden)finish();
    else if(windowPanel.hidden)map.leaveAirport();
  });
  changeScreen(pageForHash(),false);
})();
