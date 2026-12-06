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
    <div class="market-work pricing-desk">
      <section class="market-offer pricing-offer" aria-labelledby="pricing-flight">
        <h2 id="pricing-flight"></h2><p id="pricing-cost"></p>
        <div class="pricing-forecast"><h3 id="pricing-clues"></h3><p id="pricing-demand"></p></div>
        <fieldset><legend id="pricing-question"></legend>
          <div class="fare-options">
            <button id="pricing-low" type="button"><strong></strong><small></small></button>
            <button id="pricing-high" type="button"><strong></strong><small></small></button>
          </div>
        </fieldset>
      </section>
      <section class="market-map-card" aria-labelledby="pricing-map-title">
        <div class="market-map-title"><h2 id="pricing-map-title"></h2></div>
        <div class="market-playback" id="pricing-controls" hidden><div>
          <button id="pricing-play" type="button"></button><button id="pricing-skip" type="button"></button>
        </div></div>
        <p id="pricing-radio" role="status"></p><div id="airport-map"></div>
      </section>
      <section class="market-offer pricing-offer pricing-report" aria-labelledby="pricing-result-label" id="pricing-score" hidden>
        <h3 id="pricing-result-label"></h3><strong id="pricing-profit"></strong>
        <p id="pricing-math"></p><p id="pricing-passengers"></p><button id="pricing-next" type="button" hidden></button>
        <div id="pricing-comparison" hidden>
          <h3 id="pricing-compare-title"></h3><p id="pricing-first"></p>
          <table><thead><tr><th scope="col" id="pricing-price-head"></th><th scope="col" id="pricing-seats-head"></th><th scope="col" id="pricing-profit-head"></th></tr></thead><tbody></tbody></table>
          <p id="pricing-reason"></p>
          <details id="pricing-outlook"><summary id="pricing-outlook-title"></summary><p id="pricing-average"></p></details>
        </div>
        <button id="pricing-reset" type="button"></button>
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
  const map = AirportMarketMap.mount(get('airport-map'));
  // Announce the flight milestones instead of reading every animation tick aloud.
  get('airport-map').querySelector('.amm-status').setAttribute('aria-live','off');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const validFare = n => n === low || n === high;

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
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  const rounds = {SZX:restore(saved?.rounds?.SZX), MFM:restore(saved?.rounds?.MFM)};
  let route = saved?.route === 'MFM' ? 'MFM' : 'SZX';
  let outcomes;
  let minute;
  let timer = 0;

  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify({route, rounds})); } catch {}
  }
  function loadMorning() {
    const round = rounds[route];
    get('pricing-outlook').open = false;
    outcomes = {
      [low]:AirportMarket.priceFlight(route,low,round.draw),
      [high]:AirportMarket.priceFlight(route,high,round.draw)
    };
    minute = round.last ? outcomes[round.last].legs.at(-1).arrival : 0;
  }
  function pause() {
    window.clearInterval(timer);
    timer = 0;
  }
  function renderPlayback() {
    const round = rounds[route];
    const result = outcomes[round.last];
    map.update({minute, lang:document.documentElement.lang, legs:result?.legs ?? []});
    get('pricing-controls').hidden = !result;
    let message = '';
    if (result) {
      const ended = minute >= result.legs.at(-1).arrival;
      get('pricing-play').textContent = text(timer ? 'pause' : ended ? 'replayFlight' : 'resumeFlight');
      get('pricing-skip').hidden = ended;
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
  function renderReport() {
    const round = rounds[route];
    const result = outcomes[round.last];
    const landed = result && minute >= result.flights[0].arrival;
    get('pricing-score').hidden = !landed;
    if (!landed) return;
    get('pricing-result-label').textContent = text('profitAt', {fare:money(round.last)});
    get('pricing-profit').textContent = money(result.profit);
    get('pricing-profit').dataset.loss = String(result.profit < 0);
    get('pricing-math').textContent = text('fareMath', {fare:money(round.last), sold:result.sold,
      seats:result.offered, cost:money(result.cost), profit:money(result.profit)});
    const other = result.people.find(p => p.route === route && p.reason === 'price');
    get('pricing-passengers').textContent = other
      ? text('tookRival', {mode:text(other.ground.mode), fare:money(other.ground.fare)}) : text('bothFlew');
    get('pricing-next').hidden = round.both;
    get('pricing-next').textContent = text('otherFare', {fare:money(round.last === low ? high : low)});
    comparison();
    get('pricing-reset').textContent = text('startOver');
  }
  function render() {
    const round = rounds[route];
    root.dataset.route = route;
    for (const button of caseButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.caseRoute === route));
    }
    const result = outcomes[low];
    const second = result.people.filter(p => p.route === route && p.ceiling !== null)[1];
    get('pricing-flight').textContent = text('fixedFlight', {route:text(route), day:round.day});
    get('pricing-cost').textContent = text('fixedCost', {cost:money(result.cost)});
    get('pricing-clues').textContent = text('forecast');
    get('pricing-demand').textContent = text('demandClue', {mode:text(second.ground.mode), fare:money(second.ground.fare)});
    get('pricing-question').textContent = text('predictFare');
    for (const [name, fare] of [['low',low],['high',high]]) {
      const button = get('pricing-' + name);
      button.querySelector('strong').textContent = text(name + 'Fare', {fare:money(fare)});
      button.querySelector('small').textContent = text('secondSeat', {n:AirportMarket.bookingForecast[route][fare]});
      button.setAttribute('aria-pressed', String(round.last === fare));
    }
    get('pricing-map-title').textContent = text('routeMap');
    get('pricing-note').textContent = text('pricingAssumptions');
    get('pricing-skip').textContent = text('skipFlight');
    renderReport();
    renderPlayback();
  }
  function finish() {
    pause();
    const result = outcomes[rounds[route].last];
    if (result) minute = result.legs.at(-1).arrival;
    renderReport();
    renderPlayback();
  }
  function play() {
    const result = outcomes[rounds[route].last];
    if (!result) return;
    if (minute >= result.legs.at(-1).arrival) minute = result.flights[0].departure;
    timer = window.setInterval(() => {
      minute++;
      if (minute >= result.legs.at(-1).arrival) pause();
      if (minute === result.flights[0].arrival) renderReport();
      renderPlayback();
    }, 120);
    renderReport();
    renderPlayback();
  }
  function choose(fare) {
    pause();
    const round = rounds[route];
    if (round.first === null) round.first = fare;
    round.both ||= round.first !== fare;
    round.last = fare;
    minute = outcomes[fare].flights[0].departure;
    save();
    render();
    if (motion.matches) finish();
    else play();
    const panel = root.querySelector('.market-map-card');
    const bounds = panel.getBoundingClientRect();
    if (window.matchMedia('(max-width:820px)').matches && (bounds.top > window.innerHeight * 0.65 || bounds.bottom < 120)) {
      panel.scrollIntoView({block:'start', behavior:'instant'});
    }
  }
  get('pricing-low').addEventListener('click', () => choose(low));
  get('pricing-high').addEventListener('click', () => choose(high));
  get('pricing-next').addEventListener('click', () => {
    const other = rounds[route].last === low ? high : low;
    get(other === low ? 'pricing-low' : 'pricing-high').focus({preventScroll:true});
    choose(other);
  });
  for (const button of caseButtons) {
    button.addEventListener('click', () => {
      if (button.dataset.caseRoute === route) return;
      pause();
      route = button.dataset.caseRoute;
      loadMorning();
      save();
      render();
    });
  }
  get('pricing-reset').addEventListener('click', () => {
    pause();
    rounds[route] = newMorning(rounds[route].day + 1);
    loadMorning();
    save();
    render();
    get('pricing-low').focus();
  });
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
