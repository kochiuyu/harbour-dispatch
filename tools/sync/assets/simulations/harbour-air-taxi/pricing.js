(() => {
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
  root.innerHTML = `
    <div class="pricing-shift-bar">
      <label class="exercise-picker"><span id="pricing-mode-label"></span> <select id="pricing-mode"><option value="shift"></option><option value="practice"></option></select></label>
      <div id="shift-standing">
        <div class="shift-progress"><span id="shift-day"></span><span class="morning-track" aria-hidden="true"><i></i><i></i><i></i></span></div>
        <div class="shift-balance"><span id="shift-total-label"></span> <strong id="shift-total"></strong></div>
      </div>
    </div><p id="shift-goal"></p>
    <div class="market-work pricing-desk">
      <section class="market-offer pricing-offer pricing-decision" aria-labelledby="pricing-flight">
        <h2 id="pricing-flight"></h2><p id="pricing-cost"></p>
        <div class="pricing-forecast"><h3 id="pricing-clues"></h3><p id="pricing-demand"></p>
        </div>
        <fieldset><legend id="pricing-question"></legend>
          <p id="fare-odds" style="font-size:.9rem;color:#3e584c;margin:3px 0 6px"></p><div class="fare-options">
            <button id="pricing-low" type="button"><span class="fare-label"></span><strong></strong><span class="fare-meter" aria-hidden="true"></span><small></small></button>
            <button id="pricing-high" type="button"><span class="fare-label"></span><strong></strong><span class="fare-meter" aria-hidden="true"></span><small></small></button>
          </div>
        </fieldset>
        <div id="shift-call-panel"><button id="shift-call" type="button"></button><p id="shift-answer" role="status"></p></div>
        <details id="fare-risk" style="margin-block: .5rem">
          <summary style="cursor:pointer;padding-block:.45rem;font-weight:600"></summary>
          <p id="fare-risk-cost"></p>
          <div id="fare-risk-cases"></div>
        </details>
        <details id="shift-brief"><summary id="shift-brief-label"></summary><ul></ul></details>
      </section>
      <section class="market-map-card" aria-labelledby="pricing-map-title">
        <div class="market-map-title"><h2 id="pricing-map-title"></h2><span id="map-route" dir="ltr"></span></div>
        <div id="airport-map"></div>
        <div class="market-playback" id="pricing-controls" hidden><div>
          <button id="pricing-play" type="button"></button><button id="pricing-skip" type="button"></button>
        </div></div>
        <p id="pricing-radio" role="status"></p>
      </section>
      <section class="market-offer pricing-offer pricing-report" aria-labelledby="pricing-result-label" id="pricing-score" hidden>
        <h2 id="pricing-result-label"></h2>
        <dl class="flight-figures"><div><dt id="flight-profit-label"></dt><dd id="pricing-profit"></dd></div>
          <div><dt id="flight-seats-label"></dt><dd id="flight-seats"></dd></div></dl>
        <div id="result-actions"><button id="pricing-next" type="button" hidden></button><button id="pricing-reset" type="button"></button></div>
        <p id="pricing-math"></p><p id="pricing-passengers"></p>
        <details id="shift-alternative" hidden style="order:6;margin-block:.5rem">
          <summary style="cursor:pointer;padding-block:.45rem;font-weight:600"></summary>
          <p></p>
        </details>
        <div id="pricing-comparison" hidden>
          <h3 id="pricing-compare-title"></h3><p id="pricing-first"></p>
          <table><thead><tr><th scope="col" id="pricing-price-head"></th><th scope="col" id="pricing-seats-head"></th><th scope="col" id="pricing-profit-head"></th></tr></thead><tbody></tbody></table>
          <p id="pricing-reason"></p>
          <details id="pricing-outlook"><summary id="pricing-outlook-title"></summary><p id="pricing-average"></p></details>
        </div>
        <div id="shift-settlement" hidden>
          <h3 id="shift-verdict"></h3><table><caption id="shift-record-title"></caption><thead><tr></tr></thead><tbody></tbody></table>
          <h3 id="policy-caption"></h3><dl id="shift-policy"></dl><p id="policy-gap"></p><p id="replay-comparison" hidden></p><details id="replay-days" hidden>
            <summary style="cursor:pointer;padding-block:.5rem;font-weight:600"></summary>
            <ol style="padding-inline-start:1.5rem"></ol>
          </details>
          <button type="button" id="shift-replay"></button>
        </div>
      </section>
    </div><p id="pricing-note"></p>`;

  const get = id => document.getElementById(id);
  const caseButtons = document.querySelectorAll('[data-case-route]');
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');
  function text(key, fields = {}) {
    const lang = document.documentElement.lang;
    const index = lang === 'zh-HK' ? 1 : lang === 'zh-CN' ? 2 : 0;
    return MarketWords[key][index].replace(/\{(\w+)\}/g, (_, name) => fields[name]);
  }
  const fareScenario = get('fare-scenario');
  let pose;
  const map = AirportMarketMap.mount(get('airport-map'), {phoneCreditsHost:fareScenario, foldPhoneLegend:true,
    onPose(next) {
      pose=next;
      if (!windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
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
  function readSaved(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  }
  const saved = readSaved(storageKey);
  const savedShift = readSaved(shiftKey);
  const rounds = {SZX:restore(saved?.rounds?.SZX), MFM:restore(saved?.rounds?.MFM)};
  const shifts = {SZX:AirportFareShift.restore(savedShift?.shifts?.SZX), MFM:AirportFareShift.restore(savedShift?.shifts?.MFM)};
  for (const key of ['SZX','MFM']) {
    const previous = savedShift?.shifts?.[key]?.previousFares;
    if (Array.isArray(previous) && previous.length === AirportFareShift.days && previous.every(validFare)) {
      shifts[key].previousFares = previous;
    }
  }
  let mode = savedShift?.mode === 'practice' ? 'practice' : 'shift';
  let route = (savedShift?.route ?? saved?.route) === 'MFM' ? 'MFM' : 'SZX';
  let outcomes;
  let minute;
  let settled;
  let timer = 0;

  function save() {
    try {
      sessionStorage.setItem(shiftKey, JSON.stringify({route, mode, shifts}));
      if (mode === 'practice') sessionStorage.setItem(storageKey, JSON.stringify({route, rounds}));
    } catch {}
  }
  function currentRound() {
    if (mode === 'practice') return rounds[route];
    const shift = shifts[route];
    const last = shift.fares[shift.index] ?? null;
    return {day:shift.index + 1, last, first:last, both:false};
  }
  function forecast() {
    return mode === 'shift' ? AirportFareShift.brief(route,shifts[route].index).forecast : AirportMarket.bookingForecast[route];
  }
  function loadMorning() {
    const round = currentRound();
    get('pricing-outlook').open = false;
    get('shift-brief').open = false;
    get('fare-risk').open = false;
    get('shift-alternative').open = false;
    get('replay-days').open = false;
    const shift = shifts[route];
    const price = fare => mode === 'shift' ? AirportFareShift.flight(route,shift,shift.index,fare) : AirportMarket.priceFlight(route,fare,round.draw);
    outcomes = {[low]:price(low), [high]:price(high)};
    minute = round.last ? outcomes[round.last].legs.at(-1).arrival : 0;
    settled = round.last !== null;
  }
  function pause() {
    window.cancelAnimationFrame(timer);
    timer = 0;
  }
  function paintWindow(result) {
    if (windowPanel.hidden) return;
    const frame = AirportFlightWindow.sceneAt(minute,result.legs,AirportMarketMap.flightProfile);
    const phase = text(frame.phase,{at:text(frame.at)});
    const load = text('cabinLoad',{n:frame.onboard});
    if (phaseLabel.textContent !== phase) phaseLabel.textContent = phase;
    if (seatLabel.textContent !== load) seatLabel.textContent = load;
    drawWindow(frame,minute,result.legs[0].to,text(frame.position < .5 ? 'HKG' : result.legs[0].to),pose);
  }
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if (!windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
    }).observe(windowPanel);
  }
  function renderPlayback() {
    const round = currentRound();
    const result = outcomes[round.last];
    const ended = result ? minute >= result.legs.at(-1).arrival : true;
    const airborne = String(!!result && !ended);
    if (root.dataset.airborne !== airborne) root.dataset.airborne = airborne;
    if (windowPanel.hidden !== ended) windowPanel.hidden = ended;
    map.update({minute, lang:document.documentElement.lang, legs:result?.legs ?? [], previewRoute:route});
    const controls = get('pricing-controls');
    if (controls.hidden !== !result) controls.hidden = !result;
    let message = '';
    if (result) {
      const playButton = get('pricing-play');
      const label = text(timer ? 'pause' : ended ? 'replayFlight' : 'resumeFlight');
      if (playButton.textContent !== label) playButton.textContent = label;
      const skipButton = get('pricing-skip');
      if (skipButton.hidden !== ended) skipButton.hidden = ended;
      if (ended) message = text('back');
      else if (minute >= result.legs[1].departure) message = text('returning', {route:text(route)});
      else if (minute >= result.flights[0].arrival) message = text('arrived', {route:text(route)});
      else message = text('boarding', {sold:result.sold, fare:money(round.last), route:text(route)});
      if (minute >= result.flights[0].arrival) {
        message += ' ' + text('profit') + ' ' + money(result.profit) + '.';
      }
    }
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
  function renderShift() {
    const active = mode === 'shift';
    get('pricing-mode').value = mode;
    get('pricing-mode-label').textContent = text('exercise');
    get('pricing-mode').options[0].textContent = text('shiftMode');
    get('pricing-mode').options[1].textContent = text('practiceMode');
    document.querySelector('.lead').hidden = active;
    for (const id of ['shift-standing','shift-goal','shift-brief','shift-call-panel']) get(id).hidden = !active;
    if (!active) return;
    const shift = shifts[route];
    get('shift-goal').textContent = text('shiftGoal');
    get('shift-day').textContent = text('progress', {n:shift.index + 1});
    get('shift-total-label').textContent = text('routeTotal');
    get('shift-brief-label').textContent = text('briefTitle');
    const list = get('shift-brief').querySelector('ul');
    list.replaceChildren();
    for (let i=0; i<AirportFareShift.days; i++) {
      const brief = AirportFareShift.brief(route,i);
      const li = document.createElement('li');
      li.textContent = text('upcoming', {n:i+1, event:text(brief.key), low:brief.forecast[low], high:brief.forecast[high]});
      list.append(li);
    }
    const call = get('shift-call');
    call.disabled = shift.called !== null || shift.fares.length > shift.index;
    call.textContent = shift.called !== null ? text('callUsed',{n:shift.called + 1}) :
      (document.documentElement.lang === 'zh-HK' ? '查詢今早第二位乘客的預算（每條航線三天共一次）'
      : document.documentElement.lang === 'zh-CN' ? '查询今早第二位乘客的预算（每条航线三天共一次）'
      : 'Ask about today’s second traveller · 1 call per route over 3 mornings');
    const answer = get('shift-answer');
    answer.textContent = shift.called !== shift.index ? '' :
      text(outcomes[high].sold === 2 ? 'deskHigh' : outcomes[low].sold === 2 ? 'deskLow' : 'deskNeither');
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
    const shift = shifts[route];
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
  function renderReport() {
    const round = currentRound();
    const result = outcomes[round.last];
    if (result && minute >= result.flights[0].arrival) settled = true;
    const active = mode === 'shift';
    const shift = shifts[route];
    root.dataset.landed = String(settled);
    let accounts;
    if (active) {
      accounts = AirportFareShift.accounts(route,shift,shift.index + Number(settled));
      get('shift-total').textContent = money(accounts.total);
      const steps = get('shift-standing').querySelectorAll('.morning-track i');
      steps.forEach((step,i) => { step.dataset.state = i < accounts.rows.length ? 'done' : i === shift.index ? 'current' : 'future'; });
    }
    get('pricing-score').hidden = !settled;
    if (!settled) return;
    get('pricing-result-label').textContent = text('fareResult', {fare:money(round.last)});
    get('flight-profit-label').textContent = text('flightProfit');
    get('flight-seats-label').textContent = text('seatsTaken');
    get('flight-seats').textContent = result.sold + ' / ' + result.offered;
    get('pricing-profit').textContent = money(result.profit);
    get('pricing-profit').dataset.loss = String(result.profit < 0);
    get('pricing-math').textContent = text('fareMath', {fare:money(round.last), sold:result.sold,
      seats:result.offered, cost:money(result.cost), profit:money(result.profit)});
    const other = result.people.find(p => p.route === route && p.reason === 'price');
    get('pricing-passengers').textContent = other
      ? text('tookRival', {mode:text(other.ground.mode), fare:money(other.ground.fare)}) : text('bothFlew');
    const alternative = get('shift-alternative');
    alternative.hidden = !active;
    if (active) {
      const fare = round.last === low ? high : low;
      const otherResult = outcomes[fare];
      const lang = document.documentElement.lang;
      alternative.querySelector('summary').textContent = lang === 'zh-HK'
        ? `今早改收 ${money(fare)} 會怎樣？`
        : lang === 'zh-CN' ? `今早改收 ${money(fare)} 会怎样？`
        : `What if you had charged ${money(fare)} this morning?`;
      alternative.querySelector('p').textContent = text('fareMath', {
        fare:money(fare), sold:otherResult.sold, seats:otherResult.offered,
        cost:money(otherResult.cost), profit:money(otherResult.profit)
      });
      const betterFare = otherResult.profit > result.profit ? fare : round.last;
      const gap = money(Math.abs(otherResult.profit - result.profit));
      const reason = outcomes[low].sold > outcomes[high].sold
        ? ['Only the lower fare filled both seats.', '只有低票價能售出兩席。', '只有低票价能售出两席。']
        : ['Both fares sold the same number of seats.', '兩種票價售出的座位數相同。', '两种票价售出的座位数相同。'];
      const insight = lang === 'zh-HK' ? `${reason[1]}票價定為 ${money(betterFare)} 時，利潤高出 ${gap}。`
        : lang === 'zh-CN' ? `${reason[2]}票价定为 ${money(betterFare)} 时，利润高出 ${gap}。`
        : `${reason[0]} Profit was ${gap} higher at ${money(betterFare)}.`;
      alternative.querySelector('p').append(document.createElement('br'), insight);
    }
    get('pricing-next').hidden = active || round.both;
    get('pricing-next').textContent = text('otherFare', {fare:money(round.last === low ? high : low)});
    const complete = active && accounts.rows.length === AirportFareShift.days;
    get('shift-settlement').hidden = !complete;
    if (complete) settlement(accounts);
    const actions = get('result-actions');
    const before = (complete || (!active && round.both)) ? null : get('pricing-math');
    if (actions.nextElementSibling !== before) get('pricing-score').insertBefore(actions,before);
    actions.dataset.final = String(complete);
    get('pricing-comparison').hidden = true;
    if (!active) comparison();
    get('pricing-reset').textContent = active
      ? complete ? text('newShift') : text('nextMorning', {n:shift.index + 2})
      : text('startOver');
  }
  function renderFareOptions(round, confirmed) {
    const lang = document.documentElement.lang;
    get('fare-odds').hidden = confirmed;
    get('fare-odds').textContent = lang === 'zh-HK' ? '一位乘客必定購票。以下是售出第二席的機會。'
      : lang === 'zh-CN' ? '一位乘客一定会购票。以下是售出第二个座位的概率。'
      : 'One seat is guaranteed. The odds below are for selling the second seat.';
    for (const [name, fare] of [['low',low],['high',high]]) {
      const button = get('pricing-' + name);
      const chance = forecast()[fare];
      button.querySelector('.fare-label').textContent = text(name + 'Label');
      button.querySelector('strong').textContent = money(fare);
      const seats = confirmed ? outcomes[fare].sold : null;
      const booking = lang === 'zh-HK' ? `今早會售出 ${seats} 席`
        : lang === 'zh-CN' ? `今早会售出 ${seats} 席`
        : seats === 1 ? '1 seat today' : '2 seats today';
      button.querySelector('small').textContent = confirmed ? booking : text('outOfTen', {n:chance});
      button.querySelector('.fare-meter').hidden = confirmed;
      button.querySelectorAll('.fare-meter i').forEach((segment,i) => {segment.classList.toggle('filled',i < chance);});
      button.setAttribute('aria-label', text(name + 'Fare',{fare:money(fare)}) + '. ' + (confirmed ? booking : text('secondSeat',{n:chance})));
      button.disabled = mode === 'shift' && round.last !== null;
      button.setAttribute('aria-pressed', String(round.last === fare));
    }
  }
  function renderFareRisk() {
    const lang = document.documentElement.lang;
    const [title, one, two] = lang === 'zh-HK'
      ? ['賣出一個或兩個座位，利潤是多少？', '售出一席', '售出兩席']
      : lang === 'zh-CN'
      ? ['卖出一个或两个座位，利润是多少？', '售出一席', '售出两席']
      : ['Profit with one or two seats sold', 'One seat', 'Two seats'];
    const confirmed = mode === 'shift' && shifts[route].called === shifts[route].index;
    renderFareOptions(currentRound(), confirmed);
    const confirmedTitle = lang === 'zh-HK' ? '按今早的查詢結果比較兩種票價的利潤'
      : lang === 'zh-CN' ? '按今早的查询结果比较两种票价的利润'
      : 'Compare profits using this morning’s call';
    get('fare-risk').querySelector('summary').textContent = confirmed ? confirmedTitle : title;
    get('fare-risk-cost').textContent = text('costLine', {cost:money(outcomes[low].cost)});
    const cases = get('fare-risk-cases');
    cases.replaceChildren();
    for (const fare of [low, high]) {
      const cost = outcomes[fare].cost;
      const row = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = text(fare === low ? 'lowFare' : 'highFare', {fare:money(fare)});
      row.append(label, document.createElement('br'));
      if (confirmed) {
        const {sold, profit} = outcomes[fare];
        row.append((sold === 1 ? one : two) + ' · ' + money(profit));
      } else {
        if (forecast()[fare] < 10) row.append(one + ' · ' + money(fare - cost), document.createElement('br'));
        row.append(two + ' · ' + money(2 * fare - cost));
      }
      cases.append(row);
    }
  }
  function renderDesk() {
    const round = currentRound();
    root.dataset.route = route;
    root.dataset.mode = mode;
    for (const button of caseButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.caseRoute === route));
    }
    const result = outcomes[low];
    const second = result.people.filter(p => p.route === route && p.ceiling !== null)[1];
    get('pricing-flight').textContent = mode === 'shift' ? text('sector', {route:text(route)}) : text('fixedFlight',{route:text(route),day:round.day});
    get('pricing-cost').textContent = text('costLine', {cost:money(result.cost)});
    get('pricing-clues').textContent = mode === 'shift' ? text(AirportFareShift.brief(route,shifts[route].index).key) : text('forecast');
    get('pricing-demand').textContent = text('demandClue', {mode:text(second.ground.mode), fare:money(second.ground.fare)});
    get('pricing-question').textContent = text('predictFare');
    get('pricing-map-title').textContent = text('mapTitle');
    get('map-route').textContent = 'HKG → ' + route;
    get('pricing-note').textContent = text('pricingAssumptions');
    get('pricing-skip').textContent = text('skipFlight');
    renderFareRisk();
    renderShift();
    syncFareScenario();
  }
  function render() {
    renderDesk();
    renderReport();
    renderPlayback();
  }
  const exercisePicker = document.querySelector('.exercise-picker');
  const shiftBar = document.querySelector('.pricing-shift-bar');
  const narrowDesk = window.matchMedia('(max-width: 700px)');
  function placeExerciseControl() {
    if (!fareScenario || !exercisePicker || !shiftBar) return;
    if (narrowDesk.matches) fareScenario.querySelector('.pricing-cases').after(exercisePicker);
    else shiftBar.prepend(exercisePicker);
  }
  function syncFareScenario() {
    const name = document.getElementById('fare-scenario-name');
    const meta = document.getElementById('fare-scenario-meta');
    if (!name || !meta) return;
    const current = [...caseButtons].find(button => button.getAttribute('aria-pressed') === 'true');
    const lang = document.documentElement.lang || 'en';
    const label = current?.querySelector('[data-copy="' + lang + '"]');
    name.textContent = label ? label.textContent : (current ? current.textContent : name.textContent);
    meta.textContent = get('pricing-mode').selectedOptions[0]?.textContent || meta.textContent;
  }
  function collapseFareScenario() {
    if (!fareScenario || !narrowDesk.matches) return;
    fareScenario.open = false;
    // Keep focus on the updated route and exercise when their controls collapse.
    fareScenario.querySelector('summary').focus();
  }
  function syncFareFold() {
    if (!fareScenario) return;
    fareScenario.open = !narrowDesk.matches;
  }
  placeExerciseControl();
  syncFareFold();
  // CSS may hide the summary before the media query change event fires.
  fareScenario?.querySelector('summary')?.addEventListener('blur', event => {
    if (!event.relatedTarget && !narrowDesk.matches) {
      fareScenario.open = true;
      [...caseButtons].find(button => button.dataset.caseRoute === route)?.focus();
    }
  });
  narrowDesk.addEventListener('change', () => {
    const focused = document.activeElement;
    const movingPicker = exercisePicker?.contains(focused);
    const inScenario = fareScenario?.contains(focused);
    placeExerciseControl();
    syncFareFold();
    if (narrowDesk.matches && (movingPicker || inScenario)) {
      fareScenario.querySelector('summary').focus();
    } else if (focused === fareScenario?.querySelector('summary')) {
      [...caseButtons].find(button => button.dataset.caseRoute === route)?.focus();
    } else if (movingPicker) {
      focused.focus();
    }
  });
  fareScenario?.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.repeat ||
        !narrowDesk.matches || !fareScenario.open) return;
    event.preventDefault();
    const fold = event.target.closest('details[open]');
    if (!fold || fold === fareScenario) return collapseFareScenario();
    // Dismiss map sources first when focus is inside them.
    fold.open = false;
    fold.querySelector('summary').focus();
  });
  fareScenario?.addEventListener('toggle', () => {
    if (!narrowDesk.matches && !fareScenario.open) fareScenario.open = true;
  });
  function finish() {
    const leavingControls = get('pricing-controls').contains(document.activeElement);
    pause();
    const result = outcomes[currentRound().last];
    if (result) minute = result.legs.at(-1).arrival;
    renderReport();
    renderPlayback();
    if (result && (leavingControls || (narrowDesk.matches && document.activeElement === document.body))) {
      const next = get('pricing-next');
      const action = next.hidden ? get('pricing-reset') : next;
      action.focus({preventScroll:true});
      get('result-actions').scrollIntoView({block:'nearest', behavior:'instant'});
    }
  }
  function play() {
    const result = outcomes[currentRound().last];
    if (!result) return;
    const end = result.legs.at(-1).arrival;
    if (minute >= end) minute = result.flights[0].departure - AirportFlightWindow.boardingMinutes;
    const started = performance.now();
    const startMinute = minute;
    // Give the empty departure an extra second of screen time. The same
    // piecewise clock drives both views and resumes from the current minute.
    const back = result.legs.at(-1);
    const pivot = back.departure;
    const duration = (back.arrival-pivot)*.19;
    const extra = 1000;
    const startMs = 230*(startMinute-pivot) + extra*Math.max(0,Math.min(1,(startMinute-pivot)/duration));
    let previousTime = started;
    let allowance = 900;
    let ms = startMs;
    let due=0;
    function advance(now) {
      if(now<due-1){timer=window.requestAnimationFrame(advance);return}
      due=Math.max(now,due)+FlightQuality.interval;
      const last = minute;
      // Slow displays may skip frames, but the flight and the map share one clock.
      // A dropped frame must not skip across the pivot. Outside it the
      // simulation follows elapsed time, even on a slow display.
      const delta = Math.max(0,now-previousTime);
      previousTime = Math.max(now,previousTime);
      const crossing = ms+delta>0 && ms<duration*230+extra;
      // Bound the delay too, so a very slow device still reaches landing.
      const delay = crossing ? Math.min(allowance,Math.max(0,delta+Math.min(ms,0)-60)) : 0;
      allowance -= delay;
      ms += delta-delay;
      const elapsed = ms <= 0 ? ms/230 : ms < duration*230+extra
        ? ms/(230+extra/duration) : (ms-extra)/230;
      minute = Math.min(end,pivot+elapsed);
      if (minute >= end) { finish(); return; }
      timer = window.requestAnimationFrame(advance);
      if (last < result.flights[0].arrival && minute >= result.flights[0].arrival) renderReport();
      if (Math.floor(last) !== Math.floor(minute)) renderPlayback();
      else map.seek(minute);
    }
    timer = window.requestAnimationFrame(advance);
    renderReport();
    renderPlayback();
  }
  function choose(fare, keyboard = false) {
    if (mode === 'shift' && !AirportFareShift.book(shifts[route],fare)) return;
    pause();
    if (mode === 'practice') {
      const round = rounds[route];
      if (round.first === null) round.first = fare;
      round.both ||= round.first !== fare;
      round.last = fare;
    }
    settled = false;
    minute = outcomes[fare].flights[0].departure - AirportFlightWindow.boardingMinutes;
    save();
    // Both paths render the report and map. Reduced motion skips the boarding frame.
    renderDesk();
    if (motion.matches) finish();
    else play();
    // On phones the fare buttons disappear while the map fills the screen.
    if (mode === 'shift' || keyboard || narrowDesk.matches) {
      const next = get('pricing-next');
      const target = !motion.matches ? get('pricing-play') : next.hidden ? get('pricing-reset') : next;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest', behavior:'instant'});
    }
    const panel = motion.matches ? get('pricing-score') : root.querySelector('.market-map-card');
    if (window.matchMedia('(max-width:820px)').matches) {
      panel.scrollIntoView({block:'start', behavior:'instant'});
      // The final comparison can push the focused button below a short screen.
      if (keyboard) {
        document.activeElement.scrollIntoView({block:'nearest', behavior:'instant'});
      } else if (motion.matches && panel.contains(document.activeElement) &&
                 document.activeElement.getBoundingClientRect().bottom > window.innerHeight) {
        // Keep the report in view after a tap. Tab can then reach replay before reset.
        const heading = get('pricing-result-label');
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
      }
    }
  }
  get('pricing-low').addEventListener('click', event => choose(low, event.detail === 0));
  get('pricing-high').addEventListener('click', event => choose(high, event.detail === 0));
  get('shift-call').addEventListener('click', () => {
    if (mode !== 'shift' || !AirportFareShift.call(shifts[route])) return;
    save();
    renderFareRisk();
    renderShift();
    const lowButton = get('pricing-low');
    lowButton.focus({preventScroll:true});
    lowButton.scrollIntoView({block:'nearest', behavior:'instant'});
  });
  get('pricing-mode').addEventListener('change', event => {
    pause();
    mode = event.target.value;
    loadMorning();
    save();
    render();
    collapseFareScenario();
  });
  get('pricing-next').addEventListener('click', event => {
    const other = rounds[route].last === low ? high : low;
    get(other === low ? 'pricing-low' : 'pricing-high').focus({preventScroll:true});
    choose(other, event.detail === 0);
  });
  for (const button of caseButtons) {
    button.addEventListener('click', () => {
      if (button.dataset.caseRoute === route) return collapseFareScenario();
      pause();
      route = button.dataset.caseRoute;
      loadMorning();
      save();
      render();
      collapseFareScenario();
    });
  }
  function beginMorning(replay) {
    pause();
    if (mode === 'practice') rounds[route] = newMorning(rounds[route].day + 1);
    else {
      const shift = shifts[route];
      if (shift.fares.length === AirportFareShift.days) {
        shifts[route] = AirportFareShift.start(replay ? shift.draws : undefined);
        if (replay) shifts[route].previousFares = shift.fares.slice();
      }
      else if (!AirportFareShift.advance(shift)) return;
    }
    loadMorning();
    save();
    render();
    get('pricing-low').focus();
  }
  get('pricing-reset').addEventListener('click', () => beginMorning(false));
  get('shift-replay').addEventListener('click', () => beginMorning(true));
  get('pricing-play').addEventListener('click', () => {
    if (timer) { pause(); renderPlayback(); }
    else play();
  });
  get('pricing-skip').addEventListener('click', finish);
  motion.addEventListener('change', () => { if (motion.matches && timer) finish(); });
  get('language').addEventListener('change', render);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', renderPlayback);
  loadMorning();
  save();
  render();
})();
