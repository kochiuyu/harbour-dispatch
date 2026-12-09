(() => {
  'use strict';

  // All times are minutes after 09:00 in Hong Kong.
  const shift = typeof module !== 'undefined' && module.exports ? require('./shift.js') : HarbourTaxiShift;
  const {endOfShift, waitTarget, seatsPerAircraft, crossingMinutes, turnaroundMinutes, costPerFlight} = shift.rules;

  function runTimetable(earlyFlight, fleetSize = 2, {rush = false, stagingPrice = 0} = {}) {
    if (fleetSize !== 1 && fleetSize !== 2) throw new RangeError('Choose one or two aircraft');
    if (!Number.isSafeInteger(stagingPrice) || stagingPrice < 0) throw new RangeError('Invalid staging price');
    const arrivals = rush ? [1, 6, 11] : [1, 11];
    const timetable = earlyFlight ? [10, 20] : [20];
    const lastLanding = new Map();
    const flights = [];
    const journeys = [];
    for (const [index, scheduled] of timetable.entries()) {
      const aircraft = 1 + index % fleetSize;
      let departure = scheduled;
      if (lastLanding.has(aircraft)) {
        const back = lastLanding.get(aircraft) + turnaroundMinutes;
        const landing = back + crossingMinutes;
        flights.push({aircraft, direction: 'return', scheduled: null, departure: back, landing});
        departure = Math.max(scheduled, landing + turnaroundMinutes);
      }
      const landing = departure + crossingMinutes;
      flights.push({aircraft, direction: 'outbound', scheduled, departure, landing});
      lastLanding.set(aircraft, landing);
      for (let seat = 0; seat < seatsPerAircraft; seat++) {
        const atPier = arrivals[journeys.length];
        if (atPier === undefined || atPier > departure) break;
        journeys.push({atPier, departure, landing, wait: departure - atPier});
      }
    }
    const waiting = arrivals.slice(journeys.length).map(atPier => ({atPier, wait: endOfShift - atPier}));
    const meanWait = journeys.reduce((total, passenger) => total + passenger.wait, 0) / journeys.length;
    const operatingCost = flights.length * costPerFlight;
    const stagingCost = (fleetSize - 1) * stagingPrice;
    const lateDepartures = flights.filter(flight => flight.scheduled !== null && flight.departure > flight.scheduled).length;
    return {journeys, waiting, flights, meanWait, operatingCost, stagingCost, totalCost: operatingCost + stagingCost,
      lateDepartures, meetsTarget: waiting.length === 0 && meanWait <= waitTarget};
  }

  function recommendation(plan) {
    const selected = runTimetable(plan.earlyFlight, plan.fleetSize, plan);
    if (selected.waiting.length) return 'leftBehind';
    if (!selected.meetsTarget) return 'longWait';
    for (const earlyFlight of [false, true]) {
      for (const fleetSize of [1, 2]) {
        const alternative = runTimetable(earlyFlight, fleetSize, plan);
        if (alternative.meetsTarget && alternative.totalCost < selected.totalCost) return 'tryCheaper';
      }
    }
    return 'lowestCost';
  }

  const copy = {
    arrivals: ['Passenger arrivals at Central', '乘客抵達中環時間', '乘客抵达中环时间'],
    usual: ['Usual morning', '一般早上', '普通早晨'],
    rush: ['Morning rush', '早上繁忙時段', '早高峰'],
    quote: ['Price to stage a second aircraft', '第二架飛機的候命費', '第二架飞机的待命费'],
    fleet: ['Aircraft ready at Central', '在中環候命的飛機', '在中环待命的飞机'],
    oneAircraft: ['One aircraft', '一架飛機', '一架飞机'],
    twoAircraft: ['Two aircraft', '兩架飛機', '两架飞机'],
    timetable: ['Scheduled departures from Central pier', '中環碼頭預定出發時間', '中环码头预定出发时间'],
    single: ['One flight', '一班機', '一个航班'],
    extra: ['Two flights', '兩班機', '两个航班'],
    wait: ['Mean wait of boarded passengers', '已登機乘客平均候機時間', '已登机乘客平均候机时间'],
    cost: ['Total cost', '總成本', '总成本'],
    costs: ['{flights} for crossings + {staging} for staging', '航程 {flights} ＋ 候命 {staging}', '航程 {flights} ＋ 待命 {staging}'],
    lateCount: ['Late departures', '延遲起飛班次', '延误起飞班次'],
    target: ['Service target', '服務目標', '服务目标'],
    met: ['Met', '已達標', '已达标'],
    missed: ['Missed', '未達標', '未达标'],
    delivered: ['Passengers delivered', '抵達目的地人數', '抵达目的地人数'],
    minutes: ['min', '分鐘', '分钟'],
    journeys: ['Passenger journeys · Hong Kong time', '乘客行程 · 香港時間', '乘客行程 · 香港时间'],
    atPier: ['At Central pier', '抵達中環碼頭', '抵达中环码头'],
    departure: ['Takes off', '起飛', '起飞'],
    landing: ['Lands at Tsim Sha Tsui', '抵達尖沙咀', '抵达尖沙咀'],
    waiting: ['Wait', '候機時間', '候机时间'],
    stillAtPier: ['Still waiting at 09:30', '09:30 仍在候機', '09:30 仍在候机'],
    fullFlight: ['Both seats are taken. The passenger who arrives at 09:11 is still at Central when the shift ends at 09:30.',
      '兩個座位均已坐滿。09:11 抵達的乘客到 09:30 班次結束時仍在中環候機。',
      '两个座位均已坐满。09:11 抵达的乘客到 09:30 班次结束时仍在中环候机。'],
    compare: ['Compare two plans', '比較兩個方案', '比较两个方案'],
    compareHint: ['Keep a run as Plan A, change your settings, then keep Plan B. Recommend the lowest-cost plan that meets the target.',
      '將一次結果保留為方案 A，調整設定後保留方案 B。選出達標而成本最低的方案。',
      '将一次结果保留为方案 A，调整设置后保留方案 B。选出达标且成本最低的方案。'],
    saveA: ['Keep current run as A', '保留目前結果為 A', '保留当前结果为 A'],
    saveB: ['Keep current run as B', '保留目前結果為 B', '保留当前结果为 B'],
    planA: ['Plan A', '方案 A', '方案 A'],
    planB: ['Plan B', '方案 B', '方案 B'],
    measure: ['Measure', '項目', '项目'],
    choose: ['Your recommendation', '你推薦的方案', '你推荐的方案'],
    mismatch: ['These plans use different arrivals or price quotes. Use the same conditions for a like-for-like recommendation.',
      '兩個方案的乘客到達時間或候命報價不同。請用相同條件比較，再作推薦。',
      '两个方案的乘客到达时间或待命报价不同。请用相同条件比较，再作推荐。'],
    leftBehind: ['This plan leaves a passenger at Central. Try adding a departure.',
      '此方案有一名乘客留在中環候機。試試加開一班機。', '此方案有一名乘客留在中环候机。试试加开一个航班。'],
    longWait: ['Everyone arrives, but the average wait exceeds 10 minutes.', '所有乘客均已抵達，但平均候機時間超過 10 分鐘。', '所有乘客均已抵达，但平均候机时间超过 10 分钟。'],
    tryCheaper: ['This plan meets the target. A different fleet or timetable can meet it at a lower total cost.',
      '此方案達標。調整機隊或班次可用更低成本達標。', '此方案达标。调整机队或班次可以用更低成本达标。'],
    lowestCost: ['This plan meets the target at the lowest total cost for these arrivals and this quote.',
      '按這組乘客到達時間和報價，此方案以最低總成本達標。', '按这组乘客到达时间和报价，此方案以最低总成本达标。'],
    log: ['Aircraft flight log', '飛機航程紀錄', '飞机航程记录'],
    aircraft: ['Aircraft', '飛機', '飞机'],
    leg: ['Crossing', '航程', '航程'],
    takesOff: ['Takeoff', '起飛時間', '起飞时间'],
    lands: ['Landing', '降落時間', '降落时间'],
    outbound: ['Central to Tsim Sha Tsui', '中環往尖沙咀', '中环往尖沙咀'],
    emptyReturn: ['Empty return to Central', '空機返回中環', '空机返回中环'],
    singleDeparture: [
      'Both passengers fit on the 09:20 flight. Only one aircraft needs to fly.',
      '09:20 的航班可載齊兩名乘客，只需一架飛機起飛。',
      '09:20 的航班可载两名乘客，只需一架飞机起飞。'
    ],
    delay: [
      'The {scheduled} flight takes off at {actual}. The aircraft must return empty to Central and prepare for boarding.',
      '原定 {scheduled} 的航班於 {actual} 起飛。飛機須先空機返回中環，再準備讓乘客登機。',
      '原定 {scheduled} 的航班于 {actual} 起飞。飞机须先空机返回中环，再准备让乘客登机。'
    ],
    assumptions: [
      'In this exercise, passengers board in arrival order. Each aircraft has {seats} seats. A crossing takes {duration} minutes and costs {price}, including an empty return. Allow {turn} minutes on the ground between flights. A second aircraft incurs its staging price once, even if it stays at Central.',
      '本練習按乘客到達次序安排登機，每架飛機有 {seats} 個座位。每程需時 {duration} 分鐘，成本為 {price}，空機回程亦同。兩程之間須在地面停留 {turn} 分鐘。如有第二架飛機，即使留在中環也須付一次候命費。',
      '本练习按乘客到达顺序安排登机，每架飞机有 {seats} 个座位。每程需时 {duration} 分钟，成本为 {price}，空机回程也一样。两程之间须在地面停留 {turn} 分钟。如有第二架飞机，即使留在中环也须付一次待命费。'
    ]
  };

  const sessionKey = 'harbour.air-taxi.comparison.v1';
  function readComparison() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(sessionKey));
      const valid = p => p === null || (p && typeof p.earlyFlight === 'boolean' && typeof p.rush === 'boolean'
        && [1, 2].includes(p.fleetSize) && Number.isInteger(p.stagingPrice) && p.stagingPrice >= 0 && p.stagingPrice <= 1200);
      if (saved && valid(saved.A) && valid(saved.B) && [null, 'A', 'B'].includes(saved.choice)) return saved;
    } catch { /* Session storage may be unavailable when opened from a file. */ }
    return {A: null, B: null, choice: null};
  }

  function openExercise(host) {
    host.insertAdjacentHTML('beforeend',
      '<details class="taxi-planner"><summary id="taxi-planner-summary"></summary><div id="taxi-planner"></div></details>');
    shift.mount(host.querySelector('#taxi-live'));
    const root = host.querySelector('#taxi-planner');
    root.innerHTML = `
      <div class="taxi-settings">
        <label><span data-label="arrivals"></span>
          <select id="taxi-demand">
            <option value="usual" data-label="usual" data-times="09:01 · 09:11"></option>
            <option value="rush" data-label="rush" data-times="09:01 · 09:06 · 09:11"></option>
          </select>
        </label>
        <label for="taxi-price"><span data-label="quote"></span> <span id="taxi-price-display"></span>
          <input type="range" id="taxi-price" min="0" max="1200" step="100" value="0">
        </label>
      </div>
      <fieldset class="taxi-timetable">
        <legend data-label="fleet"></legend>
        <div class="taxi-plans">
          <label><input type="radio" name="taxi-fleet" value="1"><span data-label="oneAircraft"></span></label>
          <label><input type="radio" name="taxi-fleet" value="2" checked><span data-label="twoAircraft"></span></label>
        </div>
      </fieldset>
      <fieldset class="taxi-timetable">
        <legend data-label="timetable"></legend>
        <div class="taxi-plans">
          <label><input type="radio" name="taxi-plan" value="single" checked>
            <span><span data-label="single"></span><strong>09:20</strong></span></label>
          <label><input type="radio" name="taxi-plan" value="extra">
            <span><span data-label="extra"></span><strong>09:10 + 09:20</strong></span></label>
        </div>
      </fieldset>
      <div role="status" aria-atomic="true">
        <dl class="taxi-results">
          <div><dt data-label="wait"></dt><dd id="taxi-wait"></dd></div>
          <div><dt data-label="cost"></dt><dd id="taxi-cost"></dd></div>
          <div><dt data-label="delivered"></dt><dd id="taxi-delivered"></dd></div>
          <div><dt data-label="lateCount"></dt><dd id="taxi-late"></dd></div>
          <div><dt data-label="target"></dt><dd id="taxi-target"></dd></div>
        </dl>
        <p id="taxi-cost-detail"></p>
        <p id="taxi-plan-note" hidden></p>
      </div>
      <table class="taxi-journeys">
        <caption data-label="journeys"></caption>
        <thead><tr>
          <th scope="col" data-label="atPier"></th><th scope="col" data-label="departure"></th>
          <th scope="col" data-label="landing"></th><th scope="col" data-label="waiting"></th>
        </tr></thead>
        <tbody></tbody>
      </table>
      <details class="taxi-log"><summary id="taxi-log-title" data-label="log"></summary>
        <table aria-labelledby="taxi-log-title" class="taxi-journeys">
          <thead><tr>
            <th scope="col" data-label="aircraft"></th><th scope="col" data-label="leg"></th>
            <th scope="col" data-label="takesOff"></th><th scope="col" data-label="lands"></th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </details>
      <p class="taxi-assumptions" data-label="assumptions"></p>
      <section class="taxi-comparison" aria-labelledby="taxi-compare-title">
        <h2 id="taxi-compare-title" data-label="compare"></h2>
        <p data-label="compareHint"></p>
        <div class="taxi-actions">
          <button type="button" data-save="A" data-label="saveA"></button>
          <button type="button" data-save="B" data-label="saveB"></button>
        </div>
        <div id="taxi-comparison-results" hidden>
          <table class="taxi-journeys" aria-labelledby="taxi-compare-title">
            <thead><tr><th scope="col" data-label="measure"></th><th scope="col" data-label="planA"></th>
              <th scope="col" data-label="planB"></th></tr></thead><tbody></tbody>
          </table>
          <p id="taxi-different" data-label="mismatch" hidden></p>
          <fieldset id="taxi-recommend" class="taxi-timetable" hidden>
            <legend data-label="choose"></legend><div class="taxi-plans">
              <label><input type="radio" name="taxi-recommend" value="A"><span data-label="planA"></span></label>
              <label><input type="radio" name="taxi-recommend" value="B"><span data-label="planB"></span></label>
            </div>
          </fieldset>
        </div>
        <p id="taxi-feedback" role="status"></p>
      </section>`;

    const saved = readComparison();
    const find = selector => root.querySelector(selector);
    const money = value => 'HK$' + value.toLocaleString('en-HK');
    const time = minute => '09:' + String(minute).padStart(2, '0');
    const currentPlan = () => ({
      fleetSize: Number(find('[name="taxi-fleet"]:checked').value),
      earlyFlight: find('[value="extra"]').checked,
      rush: find('#taxi-demand').value === 'rush',
      stagingPrice: Number(find('#taxi-price').value)
    });
    function keepComparison() {
      try { sessionStorage.setItem(sessionKey, JSON.stringify(saved)); } catch { /* The open page still keeps both runs. */ }
      render();
    }
    for (const button of root.querySelectorAll('[data-save]')) {
      button.onclick = () => {
        saved[button.dataset.save] = currentPlan();
        saved.choice = null;
        keepComparison();
      };
    }

    function renderComparison(label, duration) {
      const section = find('#taxi-comparison-results');
      section.hidden = !saved.A && !saved.B;
      if (section.hidden) return;
      function measures(plan) {
        const result = runTimetable(plan.earlyFlight, plan.fleetSize, plan);
        return {
          arrivals: label(plan.rush ? 'rush' : 'usual'),
          quote: money(plan.stagingPrice),
          fleet: plan.fleetSize,
          timetable: plan.earlyFlight ? '09:10 + 09:20' : '09:20',
          delivered: result.journeys.length + ' / ' + (result.journeys.length + result.waiting.length),
          wait: duration(result.meanWait),
          lateCount: result.lateDepartures,
          cost: money(result.totalCost),
          target: label(result.meetsTarget ? 'met' : 'missed')
        };
      }
      const a = saved.A && measures(saved.A);
      const b = saved.B && measures(saved.B);
      const body = section.querySelector('tbody');
      body.replaceChildren();
      for (const key of Object.keys(a || b)) {
        const row = body.insertRow();
        const heading = document.createElement('th');
        heading.scope = 'row';
        heading.textContent = label(key);
        row.append(heading);
        row.insertCell().textContent = a?.[key] ?? '—';
        row.insertCell().textContent = b?.[key] ?? '—';
      }
      const both = saved.A && saved.B;
      const different = both && (saved.A.rush !== saved.B.rush || saved.A.stagingPrice !== saved.B.stagingPrice);
      find('#taxi-different').hidden = !different;
      find('#taxi-recommend').hidden = !both || different;
      for (const radio of root.querySelectorAll('[name="taxi-recommend"]')) radio.checked = radio.value === saved.choice;
      find('#taxi-feedback').textContent = both && !different && saved.choice ? label(recommendation(saved[saved.choice])) : '';
    }

    function render() {
      const lang = document.documentElement.lang;
      const column = {'en': 0, 'zh-HK': 1, 'zh-CN': 2}[lang] ?? 0;
      host.querySelector('#taxi-planner-summary').textContent =
        ['Timetable planner · compare fixed departures', '班次規劃 · 比較固定班次', '班次规划 · 比较固定班次'][column];
      const label = key => copy[key][column];
      const plan = currentPlan();
      const {earlyFlight, fleetSize} = plan;
      const {journeys, waiting, flights, meanWait, operatingCost, stagingCost, totalCost, lateDepartures, meetsTarget}
        = runTimetable(earlyFlight, fleetSize, plan);
      const late = flights.find(flight => flight.direction === 'outbound' && flight.departure > flight.scheduled);
      for (const element of root.querySelectorAll('[data-label]')) {
        element.textContent = label(element.dataset.label)
          .replace('{seats}', seatsPerAircraft).replace('{duration}', crossingMinutes)
          .replace('{turn}', turnaroundMinutes).replace('{price}', money(costPerFlight));
        if (element.dataset.times) element.textContent += ' · ' + element.dataset.times;
      }
      const duration = value => Number(value.toFixed(1)) + ' ' + label('minutes');
      find('#taxi-price-display').textContent = money(plan.stagingPrice);
      find('#taxi-price').setAttribute('aria-valuetext', money(plan.stagingPrice));
      root.querySelector('#taxi-wait').textContent = duration(meanWait);
      find('#taxi-cost').textContent = money(totalCost);
      find('#taxi-cost-detail').textContent = label('costs').replace('{flights}', money(operatingCost)).replace('{staging}', money(stagingCost));
      root.querySelector('#taxi-delivered').textContent = journeys.length + ' / ' + (journeys.length + waiting.length);
      find('#taxi-late').textContent = lateDepartures;
      find('#taxi-target').textContent = label(meetsTarget ? 'met' : 'missed');
      const note = root.querySelector('#taxi-plan-note');
      note.hidden = earlyFlight && !late;
      if (late) {
        note.textContent = copy.delay[column].replace('{scheduled}', time(late.scheduled)).replace('{actual}', time(late.departure));
      } else {
        note.textContent = earlyFlight ? '' : label(waiting.length ? 'fullFlight' : 'singleDeparture');
      }

      const body = root.querySelector('tbody');
      body.replaceChildren();
      for (const {atPier, departure, landing, wait} of journeys) {
        const row = body.insertRow();
        for (const value of [time(atPier), time(departure), time(landing), duration(wait)]) {
          row.insertCell().textContent = value;
        }
      }
      for (const {atPier, wait} of waiting) {
        const row = body.insertRow();
        row.insertCell().textContent = time(atPier);
        const status = row.insertCell();
        status.colSpan = 2;
        status.textContent = label('stillAtPier');
        row.insertCell().textContent = duration(wait);
      }
      const log = root.querySelector('.taxi-log tbody');
      log.replaceChildren();
      for (const flight of flights) {
        const leg = copy[flight.direction === 'return' ? 'emptyReturn' : 'outbound'][column];
        const row = log.insertRow();
        for (const value of [flight.aircraft, leg, time(flight.departure), time(flight.landing)]) {
          row.insertCell().textContent = value;
        }
      }
      renderComparison(label, duration);
    }

    find('#taxi-price').addEventListener('input', render);
    root.addEventListener('change', event => {
      if (event.target.name === 'taxi-recommend') {
        saved.choice = event.target.value;
        keepComparison();
      } else {
        render();
      }
    });
    document.getElementById('language').addEventListener('change', render);
    const phoneLesson = window.matchMedia('(max-width: 700px)');
    const live = host.querySelector('#taxi-live');
    const desk = live.querySelector('#shift-console');
    const footer = host.nextElementSibling;
    let lessonSheetKey = '';
    function placeLessonSheet() {
      const goal = live.querySelector('[data-word="goal"]');
      const decision = live.querySelector('.shift-decision');
      const record = live.querySelector('#shift-record');
      const planner = host.querySelector('.taxi-planner');
      const board = desk.querySelector('.shift-board');
      if (!goal || !decision || !record || !board) return;
      const key = phoneLesson.matches ? 'phone' : 'desk';
      if (key === lessonSheetKey) return;
      lessonSheetKey = key;
      let sheet = live.querySelector('.taxi-phone-sheet');
      if (phoneLesson.matches) {
        if (!sheet) {
          sheet = document.createElement('div');
          sheet.className = 'taxi-phone-sheet';
          live.append(sheet);
        }
        sheet.append(decision, goal, record);
        if (planner) sheet.append(planner);
        if (footer) sheet.append(footer);
      } else if (sheet) {
        board.after(goal);
        desk.append(decision);
        live.append(record);
        if (planner) host.append(planner);
        if (footer) host.after(footer);
        sheet.remove();
      }
    }
    placeLessonSheet();
    phoneLesson.addEventListener('change', placeLessonSheet);
    render();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {runTimetable, recommendation};
  if (typeof document !== 'undefined') openExercise(document.getElementById('lesson-exercise'));
})();
