/* Three classroom bookings on the harbour map's simulated ferry clock. */
(() => {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const marine = node ? require('../../marine.js') : HarbourMarine;
  const studies = node ? require('../../teaching-studies.js') : HarbourStudies;
  const bookings = [
    { bookedStart: 0, reserveStart: 50 },
    { bookedStart: 20, reserveStart: 50 },
    { bookedStart: 20, reserveStart: 70 }
  ];
  const duration = 20;
  const forecastEnd = Math.max(...bookings.map(booking => booking.reserveStart)) + duration;
  const terms = { fee: 12000, operating: 7000, waiting: 1200, cancellation: 2000 };
  const completionPercent = { run: 60, delay: 75 };

  // Sample both model ferries on the map's one-second clock. The end of a slot
  // belongs to the next second, so a crossing there cannot interrupt this slot.
  const [nw, , se] = studies.corners;
  const services = ['central-star', 'wan-chai-star'].map(key => marine.services[key]);
  const occupied = Array.from({ length: forecastEnd }, (_, second) => services.some(service => {
    const { x, z } = marine.state(service, second);
    return x >= nw[0] && x <= se[0] && z >= nw[1] && z <= se[1];
  }));

  function ledger(action, feeIfFlying) {
    const cancelled = action === 'cancel';
    const fee = cancelled ? 0 : feeIfFlying;
    const operating = cancelled ? 0 : terms.operating;
    const waiting = action === 'delay' ? terms.waiting : 0;
    const cancellation = cancelled ? terms.cancellation : 0;
    return { fee, operating, waiting, cancellation,
      net: fee - operating - waiting - cancellation };
  }

  function expectedNet(action, chances = completionPercent) {
    const averageFee = action === 'cancel' ? 0 : terms.fee * chances[action] / 100;
    return ledger(action, averageFee).net;
  }

  function drawVisibility(random = Math.random) {
    return { run: random() < completionPercent.run / 100, delay: random() < completionPercent.delay / 100 };
  }

  function decide(action, { bookedStart, reserveStart } = bookings[1], weather = null) {
    const start = action === 'cancel' ? null : action === 'delay' ? reserveStart : bookedStart;
    const offset = start === null ? -1 : occupied.slice(start, start + duration).indexOf(true);
    const conflict = offset === -1 ? null : start + offset;
    const poorVisibility = weather !== null && start !== null && !weather[action];
    const result = { start, conflict, ...ledger(action, conflict === null && !poorVisibility ? terms.fee : 0) };
    if (weather !== null) result.poorVisibility = poorVisibility;
    return result;
  }

  const copy = {
    en: {
      booking: (i, total) => `Booking ${i} of ${total}`, previous: 'Previous booking', next: 'Next booking',
      forecast: 'Ferry forecast', booked: 'Booked slot', reserve: 'Backup slot',
      ferry: 'Ferry inside show area', seconds: 's', timeline: 'Simulated time from the start of the exercise',
      fee: 'Fee for a completed show', operating: 'Cost to start the show', waiting: 'Extra cost to wait', cancellation: 'Cost to cancel before launch',
      rule: 'In this exercise, a ferry entering the show area stops the performance. The client pays only for a completed show. All amounts are illustrative Hong Kong dollars.',
      run: 'Run on time', delay: 'Delay to backup slot', cancel: 'Cancel the show', replay: 'Replay this booking',
      choice: 'Your decision', evidence: 'Your evidence', evidenceHint: 'Cite a crossing time, a clear slot or a cost that supports your decision.',
      reveal: 'See result', history: 'Your attempts for this booking', difference: 'Change in net earnings from your first attempt',
      debrief: 'Compare your first decisions', firstChoice: 'Booking and first decision', bookingNumber: n => `Booking ${n}`,
      reflection: 'When was the HK$1,200 waiting cost worth paying? Which part of the ferry forecast supports your answer?',
      tryWeather: 'Try the optional visibility round', weatherTitle: 'Visibility and the cost of waiting', back: 'Back to your first decisions',
      weatherForecast: 'Simulated chance of completing the show', weatherRule: 'Both slots are clear of ferries. Visibility may interrupt the show after launch, when the operating cost is already committed. Only a completed show earns the fee. Replay uses the same simulated weather for each slot.',
      weatherHint: 'What do you expect to happen? Cite a completion probability or a cost to explain your decision.',
      poor: start => `The formation launched at ${start} s. Poor visibility interrupted the show, so the client paid no fee.`,
      good: (start, end) => `Visibility held for the full slot from ${start} to ${end} s. The client paid for the completed show.`,
      weatherComparison: 'Forecast and actual earnings', expected: 'Expected net', actual: 'Actual net', untried: 'Untried',
      expectedHint: 'Expected net equals the completion probability times the show fee, less the costs of that choice. Actual net uses the fee earned on this attempt.',
      interrupted: 'Show interrupted', complete: 'Show completed', cancelled: 'Booking cancelled',
      stopped: (start, conflict) => `The show started at ${start} s. A model ferry entered the show area at ${conflict} s, so the formation stopped and the client paid no fee.`,
      cleared: (start, end) => `The formation ran from ${start} to ${end} s. Both model ferries stayed outside the show area for the whole slot.`,
      stoodDown: 'You cancelled before launch. The client paid no fee and the operator incurred the cancellation cost.',
      paid: 'Client paid', spent: 'Operating cost', waitPaid: 'Waiting cost', cancelPaid: 'Cancellation cost', net: 'Net result',
      map: 'Check the crossing on the map',
      mapHint: 'Use the exercise clock below to inspect each slot. Switch between Central promenade and the Avenue of Stars to see the formation from both shores.'
    },
    'zh-HK': {
      booking: (i, total) => `第 ${i} 個預訂（共 ${total} 個）`, previous: '上一個預訂', next: '下一個預訂',
      forecast: '模擬渡輪預報', booked: '預訂時段', reserve: '後備時段',
      ferry: '渡輪在表演範圍內', seconds: '秒', timeline: '由練習開始計算的模擬時間',
      fee: '完成演出的收入', operating: '啟動演出的成本', waiting: '延遲的額外成本', cancellation: '起飛前取消的費用',
      rule: '在這項練習中，渡輪一旦進入表演範圍，演出便會中止。客戶只會為完整演出付款。所有金額均為假設數字，以港元計算。',
      run: '準時演出', delay: '延至後備時段', cancel: '取消演出', replay: '重試同一預訂',
      choice: '你的決定', evidence: '你的依據', evidenceHint: '引用渡輪進入表演範圍的時間、沒有渡輪駛入的時段，或一項成本，說明你的決定。',
      reveal: '查看結果', history: '這個預訂的作答紀錄', difference: '與首次作答相比的淨收益變動',
      debrief: '比較三個預訂的首次決定', firstChoice: '預訂與首次決定', bookingNumber: n => `預訂 ${n}`,
      reflection: '哪次值得多付 HK$1,200 等候？渡輪預報中的哪項資料支持你的答案？',
      tryWeather: '選做能見度練習', weatherTitle: '能見度與等候成本', back: '返回首次決定比較',
      weatherForecast: '完成演出的模擬機會率', weatherRule: '兩個時段均沒有渡輪駛入表演範圍。起飛後若能見度不足，演出便會中止，但營運成本已經產生。只有完成演出才有收入。重試時，每個時段都會沿用首次模擬的天氣。',
      weatherHint: '你預計結果會如何？引用完成演出的機會率或一項成本，解釋你的決定。',
      poor: start => `編隊在第 ${start} 秒起飛。其後因能見度不足，演出中止，客戶毋須付款。`,
      good: (start, end) => `由第 ${start} 秒至第 ${end} 秒，能見度一直足以演出。編隊完成表演，客戶按約付款。`,
      weatherComparison: '預期與實際收益', expected: '預期淨收益', actual: '實際淨收益', untried: '尚未嘗試',
      expectedHint: '預期淨收益等於完成演出的機會率乘以演出費，再扣除該選項的成本。實際淨收益按這次演出收到的款項計算。',
      interrupted: '演出中止', complete: '演出完成', cancelled: '預訂已取消',
      stopped: (start, conflict) => `演出於第 ${start} 秒開始。模擬渡輪在第 ${conflict} 秒進入表演範圍，編隊表演隨即中止，客戶毋須付款。`,
      cleared: (start, end) => `編隊於第 ${start} 秒開始演出，第 ${end} 秒結束。兩艘模擬渡輪在整個時段內均在表演範圍外。`,
      stoodDown: '你在起飛前取消了演出。客戶毋須付款，營辦商須支付取消費用。',
      paid: '客戶付款', spent: '營運成本', waitPaid: '等候成本', cancelPaid: '取消費用', net: '淨收益',
      map: '在地圖查看渡輪穿越的時間',
      mapHint: '調整下方的練習時間，查看各時段的船流。切換中環海濱與星光大道的視角，從兩岸觀看編隊。'
    },
    'zh-CN': {
      booking: (i, total) => `第 ${i} 个预订（共 ${total} 个）`, previous: '上一个预订', next: '下一个预订',
      forecast: '模拟渡轮预报', booked: '预订时段', reserve: '备用时段',
      ferry: '渡轮在表演范围内', seconds: '秒', timeline: '从练习开始计算的模拟时间',
      fee: '完成演出的收入', operating: '启动演出的成本', waiting: '延迟的额外成本', cancellation: '起飞前取消的费用',
      rule: '在这项练习中，一旦渡轮进入表演范围，演出就会中止。客户只为完整演出付款。所有金额均为假设数字，以港元计算。',
      run: '准时演出', delay: '延至备用时段', cancel: '取消演出', replay: '重试同一预订',
      choice: '你的决定', evidence: '你的依据', evidenceHint: '引用渡轮进入表演范围的时间、没有渡轮驶入的时段，或一项成本，说明你的决定。',
      reveal: '查看结果', history: '这个预订的作答记录', difference: '与首次作答相比的净收益变化',
      debrief: '比较三个预订的首次决定', firstChoice: '预订与首次决定', bookingNumber: n => `预订 ${n}`,
      reflection: '哪次值得多付 HK$1,200 等候？渡轮预报中的哪项信息支持你的答案？',
      tryWeather: '选做能见度练习', weatherTitle: '能见度与等候成本', back: '返回首次决定比较',
      weatherForecast: '完成演出的模拟概率', weatherRule: '两个时段均没有渡轮进入表演范围。起飞后如果能见度不足，演出就会中止，但运营成本已经产生。只有完成演出才有收入。重试时，每个时段都会沿用首次模拟的天气。',
      weatherHint: '你预计结果会怎样？引用完成演出的概率或一项成本，解释你的决定。',
      poor: start => `编队在第 ${start} 秒起飞。随后因能见度不足，演出中止，客户无需付款。`,
      good: (start, end) => `从第 ${start} 秒至第 ${end} 秒，能见度一直足以演出。编队完成表演，客户按约付款。`,
      weatherComparison: '预期与实际收益', expected: '预期净收益', actual: '实际净收益', untried: '尚未尝试',
      expectedHint: '预期净收益等于完成演出的概率乘以演出费，再扣除该选项的成本。实际净收益按这次演出收到的款项计算。',
      interrupted: '演出中止', complete: '演出完成', cancelled: '预订已取消',
      stopped: (start, conflict) => `演出于第 ${start} 秒开始。模拟渡轮在第 ${conflict} 秒进入表演范围，编队表演随即中止，客户无需付款。`,
      cleared: (start, end) => `编队于第 ${start} 秒开始演出，第 ${end} 秒结束。两艘模拟渡轮在整个时段内均在表演范围外。`,
      stoodDown: '你在起飞前取消了演出。客户无需付款，运营方须支付取消费用。',
      paid: '客户付款', spent: '运营成本', waitPaid: '等候成本', cancelPaid: '取消费用', net: '净收益',
      map: '在地图上查看渡轮穿越的时间',
      mapHint: '调整下方的练习时间，查看各时段的船流。切换中环海滨与星光大道的视角，从两岸观看编队。'
    }
  };

  function forecast(words, { bookedStart, reserveStart }) {
    const end = reserveStart + duration;
    const crossings = [];
    for (let second = 0; second < end; second++) {
      if (!occupied[second]) continue;
      const start = second;
      while (second + 1 < end && occupied[second + 1]) second++;
      crossings.push([start, second + 1]);
    }
    const row = (label, style, ranges, text) => {
      const bars = ranges.map(([start, stop]) =>
        `<i style="left:${100 * start / end}%;width:${100 * (stop - start) / end}%"></i>`).join('');
      return `<div class="timeline-row"><div>${label}<b>${text}</b></div><div class="track ${style}" aria-hidden="true">${bars}</div></div>`;
    };
    const time = (start, end) => `${start}–${end} ${words.seconds}`;
    return `<figure class="show-timeline"><figcaption>${words.forecast}</figcaption>
      ${row(words.booked, 'booked', [[bookedStart, bookedStart + duration]], time(bookedStart, bookedStart + duration))}
      ${row(words.reserve, 'reserve', [[reserveStart, reserveStart + duration]], time(reserveStart, reserveStart + duration))}
      ${row(words.ferry, 'crossing', crossings, crossings.map(([start, end]) => time(start, end - 1)).join(' / '))}
      <div class="time-axis" aria-hidden="true">${[0, end / 2, end].map(t => `<span>${t}</span>`).join('')}</div>
      <small>${words.timeline} (${words.seconds})</small></figure>`;
  }

  const actions = ['run', 'delay', 'cancel'];
  const money = amount => (amount < 0 ? '−' : '') + 'HK$' + Math.abs(amount).toLocaleString('en-HK');
  const item = (label, value) => `<div><dt>${label}</dt><dd>${money(value)}</dd></div>`;

  function decisionForm(words, session, hint) {
    const choices = actions.map(action =>
      `<label><input type="radio" name="decision" value="${action}" required${session.action === action ? ' checked' : ''}> ${words[action]}</label>`
    ).join('');
    return `<form class="show-form"><fieldset><legend>${words.choice}</legend>${choices}</fieldset>
      <label for="show-evidence">${words.evidence}</label>
      <p id="evidence-hint">${hint}</p>
      <textarea id="show-evidence" name="evidence" rows="2" required aria-describedby="evidence-hint"></textarea>
      <button type="submit"${session.action && session.evidence.trim() ? '' : ' disabled'}>${words.reveal}</button></form>`;
  }

  function outcome(words, attempts) {
    const { action, result } = attempts.at(-1);
    let title, message;
    if (action === 'cancel') {
      title = words.cancelled;
      message = words.stoodDown;
    } else if (result.conflict !== null) {
      title = words.interrupted;
      message = words.stopped(result.start, result.conflict);
    } else if (result.poorVisibility) {
      title = words.interrupted;
      message = words.poor(result.start);
    } else {
      title = words.complete;
      const describe = result.poorVisibility === false ? words.good : words.cleared;
      message = describe(result.start, result.start + duration);
    }
    const delta = result.net - attempts[0].result.net;
    const comparison = attempts.length > 1
      ? `<p class="show-difference">${words.difference} <strong>${delta > 0 ? '+' : ''}${money(delta)}</strong></p>` : '';
    return `<div class="show-outcome"><h3 tabindex="-1">${title}</h3><p>${message}</p>
      <dl class="show-ledger">${item(words.paid, result.fee)}${item(words.spent, -result.operating)}
      ${result.waiting ? item(words.waitPaid, -result.waiting) : ''}${result.cancellation ? item(words.cancelPaid, -result.cancellation) : ''}
      ${item(words.net, result.net)}</dl>${comparison}
      <button type="button" data-action="replay">${words.replay}</button></div>`;
  }

  function attemptTable(words, attempts) {
    if (!attempts.length) return '';
    const rows = attempts.map(({ action, result }) =>
      `<tr><td>${words[action]}</td><td data-note></td><td>${money(result.net)}</td></tr>`).join('');
    return `<table class="show-history"><caption>${words.history}</caption><thead><tr>
      <th scope="col">${words.choice}</th><th scope="col">${words.evidence}</th><th scope="col">${words.net}</th>
      </tr></thead><tbody>${rows}</tbody></table>`;
  }

  function debrief(words, sessions) {
    if (sessions.some(session => !session.attempts.length)) return '';
    const rows = sessions.map(({ attempts }, i) => {
      const first = attempts[0];
      return `<tr><th scope="row"><small>${words.bookingNumber(i + 1)}</small>${words[first.action]}</th>
        <td data-first-note></td><td>${money(first.result.net)}</td></tr>`;
    }).join('');
    return `<section class="show-booking" aria-labelledby="debrief-title">
      <h2 id="debrief-title" tabindex="-1">${words.debrief}</h2>
      <table class="show-history" aria-labelledby="debrief-title"><thead><tr><th scope="col">${words.firstChoice}</th>
      <th scope="col">${words.evidence}</th><th scope="col">${words.net}</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="show-reflection">${words.reflection}</p>
      <button type="button" data-action="visibility">${words.tryWeather}</button></section>`;
  }

  function visibilityForecast(words) {
    const { bookedStart, reserveStart } = bookings[0];
    return `<section class="show-timeline"><h3>${words.weatherForecast}</h3><dl class="weather-probabilities">
      <div><dt>${words.booked} · ${bookedStart}–${bookedStart + duration} ${words.seconds}</dt><dd>${completionPercent.run}%</dd></div>
      <div><dt>${words.reserve} · ${reserveStart}–${reserveStart + duration} ${words.seconds}</dt><dd>${completionPercent.delay}%</dd></div>
      </dl></section>`;
  }

  function visibilityComparison(words, attempts) {
    const rows = actions.map(action => {
      const tried = attempts.find(attempt => attempt.action === action);
      return `<tr><th scope="row">${words[action]}</th><td>${money(expectedNet(action))}</td>
        <td>${tried ? money(tried.result.net) : words.untried}</td></tr>`;
    }).join('');
    return `<table class="show-history weather-comparison"><caption>${words.weatherComparison}</caption>
      <thead><tr><th scope="col">${words.choice}</th><th scope="col">${words.expected}</th><th scope="col">${words.actual}</th></tr></thead>
      <tbody>${rows}</tbody></table><p>${words.expectedHint}</p>`;
  }

  function mount(host, language, random = Math.random) {
    const newSession = () => ({ action: '', evidence: '', revealed: false, attempts: [] });
    const sessions = bookings.map(newSession);
    const visibilitySession = newSession();
    let weather = null;
    let showingVisibility = false;
    let index = 0;
    const currentSession = () => showingVisibility ? visibilitySession : sessions[index];

    function render(focus) {
      const words = copy[language.value] || copy.en;
      const session = currentSession();
      const nav = showingVisibility ? `<button type="button" data-action="back">${words.back}</button>`
        : `<button type="button" data-action="previous"${index === 0 ? ' disabled' : ''}>${words.previous}</button>
        <button type="button" data-action="next"${index === bookings.length - 1 ? ' disabled' : ''}>${words.next}</button>`;
      host.innerHTML = `<div class="show-booking"><div class="booking-header">
        <h2 id="booking-title" tabindex="-1">${showingVisibility ? words.weatherTitle : words.booking(index + 1, bookings.length)}</h2>
        <div class="booking-nav">${nav}</div></div>
        ${showingVisibility ? visibilityForecast(words) : forecast(words, bookings[index])}
        <dl class="show-terms">${item(words.fee, terms.fee)}${item(words.operating, terms.operating)}
        ${item(words.waiting, terms.waiting)}${item(words.cancellation, terms.cancellation)}</dl>
        <p class="show-rule">${showingVisibility ? words.weatherRule : words.rule}</p>
        ${session.revealed ? outcome(words, session.attempts) : decisionForm(words, session, showingVisibility ? words.weatherHint : words.evidenceHint)}
        ${showingVisibility && session.revealed ? visibilityComparison(words, session.attempts) : ''}
        ${attemptTable(words, session.attempts)}</div>${showingVisibility ? '' : debrief(words, sessions)}
        <h2 class="show-map-title">${words.map}</h2><p class="show-map-hint">${words.mapHint}</p>`;
      if (!session.revealed) host.querySelector('textarea').value = session.evidence;
      host.querySelectorAll('[data-note]').forEach((cell, i) => { cell.textContent = session.attempts[i].evidence; });
      host.querySelectorAll('[data-first-note]').forEach((cell, i) => { cell.textContent = sessions[i].attempts[0].evidence; });
      if (focus) host.querySelector(focus).focus();
    }

    function readDraft(form) {
      const session = currentSession();
      session.action = form.elements.decision.value;
      session.evidence = form.elements.evidence.value;
      const ready = actions.includes(session.action) && Boolean(session.evidence.trim());
      form.querySelector('[type="submit"]').disabled = !ready;
      return ready;
    }

    host.addEventListener('input', event => readDraft(event.target.form));
    host.addEventListener('submit', event => {
      event.preventDefault();
      const session = currentSession();
      if (session.revealed || !readDraft(event.target)) return;
      const result = showingVisibility ? decide(session.action, bookings[0], weather) : decide(session.action, bookings[index]);
      session.attempts.push({
        action: session.action, evidence: session.evidence.trim(), result
      });
      session.revealed = true;
      render('.show-outcome h3');
    });
    host.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      if (action === 'visibility') {
        weather ??= drawVisibility(random);
        showingVisibility = true;
        render('#booking-title');
      } else if (action === 'back') {
        showingVisibility = false;
        render('#debrief-title');
      } else if (action === 'replay') {
        const session = currentSession();
        session.revealed = false;
        session.action = '';
        session.evidence = '';
        render('input[name="decision"]');
      } else {
        index += action === 'previous' ? -1 : 1;
        render('#booking-title');
      }
    });
    language.addEventListener('change', () => render());
    render();
  }

  if (node) module.exports = { bookings, decide, expectedNet, drawVisibility, mount };
  else mount(document.getElementById('show-exercise'), document.getElementById('language'));
})();
