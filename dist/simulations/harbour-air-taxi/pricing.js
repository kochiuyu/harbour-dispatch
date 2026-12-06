(() => {
  'use strict';
  const address = new URL(location.href);
  if (['dispatch', 'study-flight-0', 'study-parcel-2'].includes(address.searchParams.get('map'))) {
    location.replace(new URL('tutorial.html' + address.search + address.hash, address));
    return;
  }
  const root = document.getElementById('airport-market');
  root.innerHTML = `
    <div class="market-work">
      <section class="market-offer pricing-offer" aria-labelledby="pricing-flight">
        <h2 id="pricing-flight"></h2>
        <p id="pricing-cost"></p>
        <label class="market-fare"><span><span id="pricing-label"></span><output id="pricing-amount" for="pricing-fare"></output></span>
          <input id="pricing-fare" type="range" min="0" max="2000" step="50" aria-labelledby="pricing-label">
        </label>
        <button class="market-submit" id="pricing-run" type="button"></button>
        <div class="pricing-score" aria-live="polite" aria-atomic="true">
          <h3 id="pricing-result-label"></h3><strong id="pricing-profit"></strong>
          <p id="pricing-math"></p><p id="pricing-switch"></p><p id="pricing-best"></p><p id="pricing-win"></p>
        </div>
        <p id="pricing-rivals"></p><button id="pricing-route" type="button"></button>
      </section>
      <section class="market-map-card">
        <div class="market-map-title"><h2 id="pricing-map-title"></h2></div>
        <div id="airport-map"></div><div class="market-playback"><button id="pricing-play" type="button"></button></div>
      </section>
    </div><p id="pricing-note"></p>`;

  const get = id => document.getElementById(id);
  const fareInput = get('pricing-fare');
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');
  function text(key, fields = {}) {
    const lang = document.documentElement.lang;
    const index = lang === 'zh-HK' ? 1 : lang === 'zh-CN' ? 2 : 0;
    return MarketWords[key][index].replace(/\{(\w+)\}/g, (_, name) => fields[name]);
  }
  const map = AirportMarketMap.mount(get('airport-map'));
  const storageKey = 'harbour.air-taxi.fare-trials.v1';
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  const trials = {};
  const optimum = {};
  const valid = fare => Number.isInteger(fare) && fare >= 0 && fare <= 2000 && fare % 50 === 0;
  for (const route of ['SZX', 'MFM']) {
    const entry = saved?.[route];
    const opening = AirportMarket.initial().fares[route];
    const last = valid(entry?.last) ? entry.last : opening;
    const best = valid(entry?.best) ? entry.best : last;
    const result = AirportMarket.priceFlight(route, last);
    const bestProfit = AirportMarket.priceFlight(route, best).profit;
    trials[route] = {last, best:bestProfit >= result.profit ? best : last};
    let max = -Infinity;
    for (let fare = 0; fare <= 2000; fare += 50) {
      max = Math.max(max, AirportMarket.priceFlight(route, fare).profit);
    }
    optimum[route] = max;
  }
  let route = 'SZX';
  let result = AirportMarket.priceFlight(route, trials[route].last);
  let minute = result.flights[0].departure;
  let timer = 0;
  fareInput.value = trials[route].last;

  function renderMap() {
    map.update({minute, lang:document.documentElement.lang, legs:result.legs});
    get('pricing-play').textContent = text(timer ? 'pause' : 'play');
  }
  function pause() {
    window.clearInterval(timer);
    timer = 0;
  }
  function renderFare() {
    const fare = money(Number(fareInput.value));
    get('pricing-amount').textContent = fare;
    fareInput.setAttribute('aria-valuetext', fare);
    get('pricing-run').textContent = text('testFare', {fare});
  }
  function render() {
    const {last, best} = trials[route];
    const bestProfit = AirportMarket.priceFlight(route, best).profit;
    const alternatives = AirportMarket.rivals[route].map(r => text(r.mode) + ' (' + money(r.fare) + ')');
    get('pricing-flight').textContent = text('fixedFlight', {route:text(route)});
    get('pricing-cost').textContent = text('fixedCost', {cost:money(result.cost)});
    get('pricing-rivals').textContent = text('competing', {modes:alternatives.join(' · ')});
    get('pricing-label').textContent = text('fare');
    get('pricing-result-label').textContent = text('profitAt', {fare:money(last)});
    get('pricing-profit').textContent = money(result.profit);
    get('pricing-profit').dataset.loss = String(result.profit < 0);
    get('pricing-math').textContent = text('fareMath', {fare:money(last), sold:result.sold, seats:result.offered,
      profit:money(result.profit), cost:money(result.cost)});
    const otherModes = new Set(result.people.filter(p => p.reason === 'price').map(p => text(p.chosen.mode)));
    get('pricing-switch').textContent = otherModes.size ? text('lostSales', {modes:[...otherModes].join(' · ')}) : '';
    get('pricing-best').textContent = text('bestFare', {profit:money(bestProfit), fare:money(best)});
    get('pricing-win').textContent = result.profit === optimum[route] ? text('highest') : '';
    get('pricing-route').textContent = text('secondRoute', {route:text(route === 'SZX' ? 'MFM' : 'SZX')});
    get('pricing-map-title').textContent = text('routeMap');
    get('pricing-note').textContent = text('pricingAssumptions');
    renderFare();
    renderMap();
  }
  fareInput.addEventListener('input', renderFare);
  get('pricing-run').addEventListener('click', () => {
    pause();
    const fare = Number(fareInput.value);
    const trial = trials[route];
    result = AirportMarket.priceFlight(route, fare);
    if (result.profit > AirportMarket.priceFlight(route, trial.best).profit) trial.best = fare;
    trial.last = fare;
    try { sessionStorage.setItem(storageKey, JSON.stringify(trials)); } catch {}
    minute = result.flights[0].departure;
    render();
  });
  get('pricing-route').addEventListener('click', () => {
    pause();
    route = route === 'SZX' ? 'MFM' : 'SZX';
    fareInput.value = trials[route].last;
    result = AirportMarket.priceFlight(route, trials[route].last);
    minute = result.flights[0].departure;
    render();
  });
  get('pricing-play').addEventListener('click', () => {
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
