(() => {
  'use strict';
  const address = new URL(location.href);
  if (['dispatch', 'study-flight-0', 'study-parcel-2'].includes(address.searchParams.get('map'))) {
    location.replace(new URL('tutorial.html' + address.search + address.hash, address));
    return;
  }

  const low = 800;
  const high = 1000;
  const storageKey = 'harbour.air-taxi.two-fares.v1';
  const root = document.getElementById('airport-market');
  root.innerHTML = `
    <div class="market-work">
      <section class="market-offer pricing-offer" aria-labelledby="pricing-flight">
        <h2 id="pricing-flight"></h2><p id="pricing-cost"></p>
        <h3 id="pricing-clues"></h3><ul id="pricing-passengers"></ul>
        <fieldset><legend id="pricing-question"></legend>
          <div class="fare-options"><button id="pricing-low" type="button"></button><button id="pricing-high" type="button"></button></div>
        </fieldset>
        <div class="pricing-score" id="pricing-score" aria-live="polite" aria-atomic="true" hidden>
          <h3 id="pricing-result-label"></h3><strong id="pricing-profit"></strong>
          <p id="pricing-math"></p><p id="pricing-next"></p>
        </div>
        <div id="pricing-comparison" hidden>
          <h3 id="pricing-compare-title"></h3><p id="pricing-first"></p>
          <table><thead><tr><th scope="col" id="pricing-price-head"></th><th scope="col" id="pricing-seats-head"></th><th scope="col" id="pricing-profit-head"></th></tr></thead><tbody></tbody></table>
          <details id="pricing-explanation"><summary id="pricing-why"></summary><p id="pricing-reason"></p></details>
        </div>
        <p id="pricing-transfer" hidden></p>
        <button id="pricing-reset" type="button" hidden></button>
      </section>
      <section class="market-map-card"><div class="market-map-title"><h2 id="pricing-map-title"></h2></div>
        <div id="airport-map"></div><div class="market-playback"><button id="pricing-play" type="button"></button></div>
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
  const outcomes = {};
  const rounds = {};
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  const validFare = fare => fare === low || fare === high;
  for (const code of ['SZX','MFM']) {
    outcomes[code] = {[low]:AirportMarket.priceFlight(code, low), [high]:AirportMarket.priceFlight(code, high)};
    const entry = saved?.rounds?.[code];
    rounds[code] = entry && validFare(entry.first) && validFare(entry.last)
      ? {first:entry.first, last:entry.last, both:entry.first !== entry.last || entry.both === true}
      : {first:null, last:null, both:false};
  }
  let route = saved?.route === 'MFM' ? 'MFM' : 'SZX';
  let minute = rounds[route].last ? AirportMarket.slots[0] : 0;
  let timer = 0;

  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify({route, rounds})); } catch {}
  }
  function pause() {
    window.clearInterval(timer);
    timer = 0;
  }
  function renderMap() {
    const result = outcomes[route][rounds[route].last];
    map.update({minute, lang:document.documentElement.lang, legs:result?.legs ?? []});
    get('pricing-play').disabled = !result;
    get('pricing-play').textContent = text(timer ? 'pause' : 'play');
  }
  function passengers(result, chosen) {
    const list = get('pricing-passengers');
    list.replaceChildren();
    for (const person of result.people.filter(p => p.route === route && p.ceiling !== null)) {
      const item = document.createElement('li');
      const clue = document.createElement('span');
      clue.textContent = text('passengerLimit', {id:person.id, max:money(person.ceiling)});
      const response = document.createElement('span');
      const option = chosen ? person.chosen : person.ground;
      const label = chosen ? (option.mode === 'air' ? 'takesAir' : 'takesGround') : 'alternative';
      response.textContent = text(label, {mode:text(option.mode), fare:money(option.fare)});
      item.append(clue, response);
      list.append(item);
    }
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
    const lower = outcomes[route][low], higher = outcomes[route][high];
    for (const result of [lower, higher]) {
      const row = body.insertRow();
      row.dataset.winner = String(result.profit === Math.max(lower.profit,higher.profit));
      row.insertCell().textContent = money(result.plan.fares[route]);
      row.insertCell().textContent = result.sold + ' / ' + result.offered;
      row.insertCell().textContent = money(result.profit);
    }
    const switched = higher.people.find(p => p.reason === 'price' && lower.flights[0].booked.includes(p.id));
    get('pricing-why').textContent = text('whyFares');
    get('pricing-reason').textContent = text(switched ? 'lostBuyer' : 'keptBuyers',
      {id:switched?.id, extra:money(high-low), lost:money(low), change:money(Math.abs(higher.profit-lower.profit))});
  }
  function render() {
    const round = rounds[route];
    const chosen = round.last !== null;
    const result = outcomes[route][round.last ?? low];
    root.dataset.route = route;
    for (const button of caseButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.caseRoute === route));
    }
    get('pricing-flight').textContent = text('fixedFlight', {route:text(route)});
    get('pricing-cost').textContent = text('fixedCost', {cost:money(result.cost)});
    get('pricing-clues').textContent = text('passengerClues');
    passengers(result, chosen);
    get('pricing-question').textContent = text('predictFare');
    for (const [name, fare] of [['low',low],['high',high]]) {
      const button = get('pricing-' + name);
      button.textContent = text(name + 'Fare', {fare:money(fare)});
      button.setAttribute('aria-pressed', String(round.last === fare));
    }
    get('pricing-score').hidden = !chosen;
    if (chosen) {
      get('pricing-result-label').textContent = text('profitAt', {fare:money(round.last)});
      get('pricing-profit').textContent = money(result.profit);
      get('pricing-profit').dataset.loss = String(result.profit < 0);
      get('pricing-math').textContent = text('fareMath', {fare:money(round.last), sold:result.sold,
        seats:result.offered, cost:money(result.cost), profit:money(result.profit)});
      get('pricing-next').textContent = round.both ? '' : text('otherFare', {fare:money(round.last === low ? high : low)});
    }
    comparison();
    get('pricing-transfer').hidden = !(rounds.SZX.both && rounds.MFM.both);
    get('pricing-transfer').textContent = text('transferQuestion');
    get('pricing-reset').hidden = !chosen;
    get('pricing-reset').textContent = text('startOver');
    get('pricing-map-title').textContent = text('routeMap');
    get('pricing-note').textContent = text('pricingAssumptions');
    renderMap();
  }
  function choose(fare) {
    pause();
    const round = rounds[route];
    if (round.first === null) round.first = fare;
    round.both ||= round.first !== fare;
    round.last = fare;
    minute = AirportMarket.slots[0];
    save();
    render();
  }
  get('pricing-low').addEventListener('click', () => choose(low));
  get('pricing-high').addEventListener('click', () => choose(high));
  function selectCase(nextRoute) {
    if (nextRoute === route) return;
    pause();
    route = nextRoute;
    minute = rounds[route].last ? AirportMarket.slots[0] : 0;
    get('pricing-explanation').open = false;
    save();
    render();
  }
  for (const button of caseButtons) {
    button.addEventListener('click', () => selectCase(button.dataset.caseRoute));
  }
  get('pricing-reset').addEventListener('click', () => {
    pause();
    rounds[route] = {first:null, last:null, both:false};
    minute = 0;
    get('pricing-explanation').open = false;
    save();
    render();
    get('pricing-low').focus();
  });
  get('pricing-play').addEventListener('click', () => {
    const result = outcomes[route][rounds[route].last];
    if (!result) return;
    const end = result.legs.at(-1).arrival;
    if (timer) pause();
    else {
      if (minute >= end) minute = result.flights[0].departure;
      timer = window.setInterval(() => {
        minute++;
        if (minute >= end) pause();
        renderMap();
      }, 180);
    }
    renderMap();
  });
  get('language').addEventListener('change', render);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', renderMap);
  render();
})();
