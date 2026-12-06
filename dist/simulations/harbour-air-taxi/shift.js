const HarbourTaxiShift = (() => {
  'use strict';
  const rules = Object.freeze({
    endOfShift: 30, waitTarget: 10, seatsPerAircraft: 2, crossingMinutes: 5,
    turnaroundMinutes: 2, costPerFlight: 600
  });
  const bookings = [1, 6, 11];
  const connection = 10;
  const reserveFee = 900;
  const initial = () => ({now: bookings[0], reserve: false, flights: []});

  function inspect(state) {
    const {now, flights, reserve} = state;
    const passengers = bookings.map(arrival => {
      const flight = flights.find(f => f.boarded.includes(arrival));
      if (flight) return {arrival, status: flight.landing <= now ? 'delivered' : 'aboard',
        wait: flight.departure - arrival, landing: flight.landing};
      return {arrival, status: arrival <= now ? 'waiting' : 'expected', wait: Math.max(0, now - arrival)};
    });
    const fleet = (reserve ? [1, 2] : [1]).map(id => {
      const last = flights.filter(f => f.aircraft === id).pop();
      if (!last) return {id, shore: 'central', status: 'ready', position: 0};
      const atTst = last.to === 'tst';
      const readyAt = last.landing + rules.turnaroundMinutes;
      const progress = Math.min(1, (now - last.departure) / rules.crossingMinutes);
      const status = now < last.landing ? 'flying' : now < readyAt ? 'turning' : 'ready';
      return {id, shore: last.to, status, position: atTst ? progress : 1 - progress,
        landing: last.landing, readyAt, load: status === 'flying' ? last.boarded.length : 0};
    });
    const queue = passengers.filter(p => p.status === 'waiting');
    const boarded = passengers.filter(p => p.landing !== undefined);
    const delivered = passengers.filter(p => p.status === 'delivered').length;
    const meanWait = boarded.length ? boarded.reduce((sum, p) => sum + p.wait, 0) / boarded.length : null;
    const finished = delivered === bookings.length || now >= rules.endOfShift;
    const canTakeOff = now + rules.crossingMinutes <= rules.endOfShift;
    const outbound = fleet.find(a => a.shore === 'central' && a.status === 'ready');
    const inbound = fleet.find(a => a.shore === 'tst' && a.status === 'ready');
    const pending = boarded.length < bookings.length;
    const events = [rules.endOfShift, rules.endOfShift - rules.crossingMinutes, ...bookings];
    for (const a of fleet) events.push(a.landing, a.readyAt);
    const next = finished ? now : Math.min(...events.filter(t => t > now));
    const allowed = {
      send: !finished && canTakeOff && !!outbound && queue.length > 0,
      back: !finished && pending && !!inbound && now + 2 * rules.crossingMinutes + rules.turnaroundMinutes <= rules.endOfShift,
      reserve: !finished && pending && !reserve && canTakeOff,
      hold: !finished,
      minute: !finished && fleet.some(a => a.status === 'flying') && next > now + 1
    };
    const first = passengers[0];
    const transfer = first.status === 'delivered' && first.landing <= connection ? 'made'
      : (first.landing ?? now + rules.crossingMinutes) > connection ? 'missed' : 'pending';
    return {passengers, fleet, queue, boarded, delivered, meanWait, next, allowed, outbound, inbound, transfer, finished,
      cost: flights.length * rules.costPerFlight + (reserve ? reserveFee : 0),
      meetsTarget: delivered === bookings.length && meanWait <= rules.waitTarget};
  }

  function decide(state, action) {
    const view = inspect(state);
    if (!Object.hasOwn(view.allowed, action) || !view.allowed[action]) return state;
    if (action === 'hold') return {...state, now: view.next};
    if (action === 'minute') return {...state, now: state.now + 1};
    if (action === 'reserve') return {...state, reserve: true};
    const outward = action === 'send';
    const flight = {
      aircraft: outward ? view.outbound.id : view.inbound.id,
      departure: state.now, landing: state.now + rules.crossingMinutes,
      to: outward ? 'tst' : 'central',
      boarded: outward ? view.queue.slice(0, rules.seatsPerAircraft).map(p => p.arrival) : []
    };
    return {...state, flights: [...state.flights, flight]};
  }

  function mapSnapshot(state, animate = false) {
    return {type: 'harbour-air-taxi-state', minute: state.now, animate,
      fleet: inspect(state).fleet.map(a => ({id: a.id, position: a.position, to: a.shore, status: a.status, load: a.load || 0}))};
  }

  const words = {
    desk: ['Dispatch desk', '調度台', '调度台'],
    central: ['Central pier', '中環碼頭', '中环码头'],
    tst: ['Tsim Sha Tsui pier', '尖沙咀碼頭', '尖沙咀码头'],
    clock: ['Hong Kong time', '香港時間', '香港时间'],
    goal: ['Get all three passengers across by 09:30 with an average wait of 10 minutes or less. The first passenger has a 09:10 connection at Tsim Sha Tsui.',
      '在 09:30 前送三名乘客過海，平均候機時間不超過 10 分鐘。首名乘客須於 09:10 在尖沙咀轉乘。',
      '在 09:30 前送三名乘客过海，平均候机时间不超过 10 分钟。首名乘客须于 09:10 在尖沙咀换乘。'],
    firstChoice: ['One passenger is ready. Fly now to make their connection, or wait until 09:06 to fill the second seat.',
      '已有一名乘客候機。現在起飛可趕及轉乘，等到 09:06 則可載上第二名乘客。',
      '已有一名乘客候机。现在起飞可赶上换乘，等到 09:06 则可载上第二名乘客。'],
    turnHelp: ['You control the clock. Advance to the next event when you are ready.', '由你掌控時間。準備好便可前往下一個事件。', '由你掌控时间。准备好即可前往下一个事件。'],
    boardNow: ['{n} waiting at Central. Depart now or hold until {time}.', '中環有 {n} 人候機。可立即起飛，或等候至 {time}。', '中环有 {n} 人候机。可立即起飞，或等候至 {time}。'],
    bringBack: ['Return an aircraft empty now and it can board at Central at {time}.', '現在安排空機回程，便可於 {time} 在中環接客。', '现在安排空机返回，即可于 {time} 在中环接客。'],
    send: ['Board & depart', '登機並起飛', '登机并起飞'],
    back: ['Return empty to Central', '空機返回中環', '空机返回中环'],
    reserve: ['Call in second aircraft', '啟用後備飛機', '启用备用飞机'],
    hold: ['Wait until {time}', '等候至 {time}', '等候至 {time}'],
    advanceMinute: ['Advance 1 minute', '前進 1 分鐘', '前进 1 分钟'],
    watch: ['Advance one minute to follow the flight, or jump to the next event at {time}.',
      '前進一分鐘觀看航程，或直接前往 {time} 的下一個事件。', '前进一分钟观看航程，或直接前往 {time} 的下一个事件。'],
    undo: ['Undo last decision', '撤銷上一步', '撤销上一步'],
    replay: ['Replay shift', '重玩本班次', '重玩本班次'],
    aircraft: ['Aircraft {id}', '{id} 號機', '{id} 号机'],
    ready: ['Ready at {shore}', '在{shore}候命', '在{shore}待命'],
    flying: ['Flying to {shore} · lands {time}', '正飛往{shore} · {time} 降落', '正飞往{shore} · {time} 降落'],
    turning: ['At {shore} · ready {time}', '已抵達{shore} · {time} 可起飛', '已抵达{shore} · {time} 可起飞'],
    passengers: ['Passenger board', '乘客動態', '乘客动态'],
    arrival: ['At Central', '抵達中環', '抵达中环'],
    status: ['Status', '狀態', '状态'],
    wait: ['Wait', '候機時間', '候机时间'],
    waiting: ['Waiting at pier', '碼頭候機', '码头候机'],
    expected: ['Booked', '已預訂', '已预订'],
    aboard: ['Aboard · lands {time}', '已登機 · {time} 降落', '已登机 · {time} 降落'],
    delivered: ['Arrived {time}', '{time} 已抵達', '{time} 已抵达'],
    minute: ['min', '分鐘', '分钟'],
    cost: ['Shift cost', '本班次成本', '本班次成本'],
    served: ['Delivered', '已送達人數', '已送达人数'],
    mean: ['Mean boarding wait', '平均登機前等候時間', '平均登机前等候时间'],
    transfer: ['09:10 connection', '09:10 轉乘', '09:10 换乘'],
    made: ['Made', '已趕及', '已赶上'],
    missed: ['Missed', '未趕及', '未赶上'],
    pending: ['Due', '待轉乘', '待换乘'],
    rules: ['Shift rules', '班次規則', '班次规则'],
    terms: ['Each aircraft seats two in arrival order. A crossing takes 5 minutes and costs HK$600 in either direction. Allow 2 minutes after landing before takeoff. A second aircraft is available immediately at Central for HK$900.',
      '每架飛機按到達次序載客，最多兩人。來回每程均需 5 分鐘，成本為 HK$600。降落後須等候 2 分鐘才可再起飛。支付 HK$900 即可在中環啟用後備飛機。',
      '每架飞机按到达顺序载客，最多两人。往返每程均需 5 分钟，成本为 HK$600。降落后须等候 2 分钟才可再起飞。支付 HK$900 即可在中环启用备用飞机。'],
    log: ['Flight record', '飛行紀錄', '飞行记录'],
    load: ['{n} / 2 seats', '載客 {n} / 2 人', '载客 {n} / 2 人'],
    end: ['Shift debrief', '班次檢討', '班次复盘'],
    success: ['Service target met.', '服務目標已達成。', '服务目标已达成。'],
    failure: ['Service target missed.', '未達到服務目標。', '未达到服务目标。'],
    connected: ['The first passenger landed at {time} and made the connection.', '首名乘客於 {time} 降落，趕及轉乘。', '首名乘客于 {time} 降落，赶上了换乘。'],
    arrivedLate: ['The first passenger landed at {time}, too late for the 09:10 connection.', '首名乘客於 {time} 降落，未趕及 09:10 轉乘。', '首名乘客于 {time} 降落，未赶上 09:10 的换乘。'],
    neverLeft: ['The first passenger was still at Central when the shift ended.', '班次結束時，首名乘客仍在中環。', '班次结束时，首名乘客仍在中环。'],
    summary: ['Delivered {served} of 3 passengers. The aircraft flew empty on {empty} of {crossings} crossings. Reserve fee {fee}.',
      '已送達 {served} / 3 人。共飛行 {crossings} 程，包括 {empty} 程空機回程。後備機費用為 {fee}。',
      '已送达 {served} / 3 人。共飞行 {crossings} 程，包括 {empty} 程空机回程。备用机费用为 {fee}。']
  };

  function mount(root) {
    const key = 'harbour.air-taxi.shift.v1';
    let states = [initial()];
    let actions = [];
    try {
      const recorded = JSON.parse(sessionStorage.getItem(key));
      if (Array.isArray(recorded) && recorded.length < 100) {
        for (const action of recorded) {
          const previous = states[states.length - 1];
          const updated = decide(previous, action);
          if (updated === previous) break;
          actions.push(action);
          states.push(updated);
        }
      }
    } catch { /* A local file can still be played without browser storage. */ }

    root.querySelector('#shift-console').innerHTML = `
      <div class="shift-board">
        <div class="shift-head"><h2 id="shift-title" data-word="desk"></h2>
          <div><span data-word="clock"></span> <strong id="shift-clock"></strong></div></div>
        <ul id="shift-fleet"></ul>
      </div>
      <p data-word="goal"></p>
      <div class="shift-decision">
        <p id="shift-prompt" aria-live="polite"></p>
        <div class="taxi-actions" id="shift-choices">
          <button type="button" data-move="send"></button><button type="button" data-move="hold"></button>
          <button type="button" data-move="minute" data-word="advanceMinute"></button>
          <button type="button" data-move="back"></button><button type="button" data-move="reserve"></button>
        </div>
      </div>`;
    root.querySelector('#shift-record').innerHTML = `
      <dl class="taxi-results">
        <div><dt data-word="served"></dt><dd id="shift-served"></dd></div>
        <div><dt data-word="cost"></dt><dd id="shift-cost"></dd></div>
        <div><dt data-word="mean"></dt><dd id="shift-mean"></dd></div>
        <div><dt data-word="transfer"></dt><dd id="shift-transfer"></dd></div>
      </dl>
      <section id="shift-end" hidden aria-live="polite"><h3 data-word="end"></h3><p></p></section>
      <table class="taxi-journeys"><caption data-word="passengers"></caption>
        <thead><tr><th scope="col" data-word="arrival"></th><th scope="col" data-word="status"></th><th scope="col" data-word="wait"></th></tr></thead>
        <tbody id="shift-passengers"></tbody></table>
      <details class="taxi-log" id="shift-history" hidden><summary data-word="log"></summary><ol></ol></details>
      <details class="taxi-log"><summary data-word="rules"></summary><p data-word="terms"></p></details>
      <div class="shift-replay"><button type="button" data-move="undo" data-word="undo"></button>
        <button type="button" data-move="replay" data-word="replay"></button></div>`;

    const find = selector => root.querySelector(selector);
    const time = value => '09:' + String(value).padStart(2, '0');
    const money = value => 'HK$' + value.toLocaleString('en-HK');
    const frame = find('#lesson-map');
    const local = location.protocol === 'file:';
    function syncMap(animate = false) {
      if (frame.src && new URL(frame.src).searchParams.get('airTaxi') === '1') {
        frame.contentWindow?.postMessage(mapSnapshot(states[states.length - 1], animate), local ? '*' : location.origin);
      }
    }
    window.addEventListener('message', event => {
      const trusted = local ? event.origin === 'null' || event.origin === 'file://' : event.origin === location.origin;
      if (event.source === frame.contentWindow && trusted &&
          event.data?.type === 'harbour-air-taxi-ready') syncMap();
    });
    function render(animate = false) {
      const state = states[states.length - 1];
      const v = inspect(state);
      const col = {'en': 0, 'zh-HK': 1, 'zh-CN': 2}[document.documentElement.lang] ?? 0;
      const t = (name, values = {}) => words[name][col].replace(/\{(\w+)\}/g, (_, k) => values[k]);
      const minutes = n => Number(n.toFixed(1)) + ' ' + t('minute');
      for (const el of root.querySelectorAll('[data-word]')) el.textContent = t(el.dataset.word);
      find('#shift-clock').textContent = time(state.now);
      find('#shift-served').textContent = v.delivered + ' / ' + bookings.length;
      find('#shift-cost').textContent = money(v.cost);
      find('#shift-mean').textContent = v.meanWait === null ? '—' : minutes(v.meanWait);
      find('#shift-transfer').textContent = t(v.transfer);
      let prompt = t('turnHelp');
      if (!actions.length) prompt = t('firstChoice');
      else if (v.allowed.send) prompt = t('boardNow', {n: v.queue.length, time: time(v.next)});
      else if (v.allowed.back) prompt = t('bringBack', {time: time(state.now + rules.crossingMinutes + rules.turnaroundMinutes)});
      else if (v.allowed.minute) prompt = t('watch', {time: time(v.next)});
      find('#shift-prompt').textContent = prompt;
      find('.shift-decision').hidden = v.finished;
      for (const action of Object.keys(v.allowed)) find('[data-move="' + action + '"]').disabled = !v.allowed[action];
      find('[data-move=minute]').hidden = !v.allowed.minute;
      find('[data-move=send]').textContent = t('send') + ' · ' + t('load', {n: Math.min(v.queue.length, rules.seatsPerAircraft)}) + ' · ' + money(rules.costPerFlight);
      find('[data-move=hold]').textContent = t('hold', {time: time(v.next)});
      find('[data-move=back]').textContent = t('back') + ' · ' + money(rules.costPerFlight);
      find('[data-move=reserve]').textContent = t('reserve') + ' · ' + money(reserveFee);
      find('[data-move=undo]').disabled = actions.length === 0;
      find('[data-move=replay]').disabled = actions.length === 0;

      const fleet = find('#shift-fleet');
      fleet.replaceChildren();
      for (const a of v.fleet) {
        const line = document.createElement('li');
        line.textContent = t('aircraft', a) + ' · ' + t(a.status, {shore: t(a.shore), time: time(a.status === 'flying' ? a.landing : a.readyAt)});
        fleet.append(line);
      }
      const body = find('#shift-passengers');
      body.replaceChildren();
      for (const p of v.passengers) {
        const row = body.insertRow();
        row.insertCell().textContent = time(p.arrival);
        row.insertCell().textContent = t(p.status, {time: time(p.landing)});
        row.insertCell().textContent = p.status === 'expected' ? '—' : minutes(p.wait);
      }
      const record = find('#shift-history ol');
      record.replaceChildren();
      find('#shift-history').hidden = !state.flights.length;
      for (const f of state.flights) {
        const line = document.createElement('li');
        line.textContent = time(f.departure) + '–' + time(f.landing) + ' · ' + t('aircraft', {id: f.aircraft}) +
          ' → ' + t(f.to) + ' · ' + t('load', {n: f.boarded.length});
        record.append(line);
      }
      find('#shift-end').hidden = !v.finished;
      if (v.finished) {
        const first = v.passengers[0];
        const connectionNote = first.landing === undefined ? t('neverLeft') :
          t(v.transfer === 'made' ? 'connected' : 'arrivedLate', {time: time(first.landing)});
        find('#shift-end p').textContent = t(v.meetsTarget ? 'success' : 'failure') + ' ' + connectionNote + ' ' + t('summary', {
          served: v.delivered, crossings: state.flights.length, empty: state.flights.filter(f => !f.boarded.length).length,
          fee: money(state.reserve ? reserveFee : 0)
        });
      }
      syncMap(animate);
    }
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-move]');
      if (!button || button.disabled) return;
      const action = button.dataset.move;
      if (action === 'undo') {
        actions.pop();
        states.pop();
      } else if (action === 'replay') {
        actions = [];
        states = [initial()];
      } else {
        const before = states[states.length - 1];
        const after = decide(before, action);
        if (after === before) return;
        actions.push(action);
        states.push(after);
      }
      try { sessionStorage.setItem(key, JSON.stringify(actions)); } catch { /* Keep playing in memory. */ }
      render(action === 'hold' || action === 'minute');
    });
    document.getElementById('language').addEventListener('change', () => render());
    render();
  }
  return {rules, initial, inspect, decide, mapSnapshot, mount};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HarbourTaxiShift;
