let cosmetic = null;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function discard() {
  const c = cosmetic; if (!c) return;
  cosmetic = null; cancelAnimationFrame(c.frame); clearTimeout(c.until);
  c.preview.remove(); c.receipt.hidden = false;
}
function finishVisual() {
  if (!cosmetic) return;
  discard(); guard = performance.now() + 400;
  if (!modal.open) document.querySelector('.ticket h1')?.focus({preventScroll: true});
}
function showDelivery(r) {
  const d = r.rows.at(-1);
  if (!d.served || motion.matches || document.hidden) return;
  const list = orderTypes.filter(i => d.q[i]);
  const receipt = document.querySelector('.ticket'), preview = document.createElement('section');
  preview.className = 'card flow delivery';
  preview.innerHTML = `<span class="kicker">${day(r.days)} · ${t('sketch')}</span><h1 tabindex="-1">${t('completed')} <span id="tally">0 / ${d.served}</span></h1>${harbour(r.site, d.q, true)}<div class="pair">${orderTypes.map(i => `<b>${label(i)} <span id="count${i}">0</span> / ${d.q[i]}</b>`).join('')}</div>${btn('skip', t('skip'), 'primary')}`;
  receipt.before(preview); receipt.hidden = true;
  const c = cosmetic = {receipt, preview};
  // The day is already saved. A stalled frame, background tab or interruption cannot change it.
  c.until = setTimeout(finishVisual, 1900);
  preview.querySelector('h1').focus({preventScroll: true});
  const drone = $('courier'), duration = list.length === 1 ? 950 : 685;
  const tracks = list.map(i => $('track' + i)), lengths = tracks.map(p => p.getTotalLength());
  const start = performance.now();
  function frame(now) {
    if (cosmetic !== c) return;
    const elapsed = Math.max(0, now - start), j = Math.floor(elapsed / duration);
    let done = 0;
    list.forEach((i, n) => { const completed = elapsed >= (n + .88) * duration ? d.q[i] : 0; done += completed; $('count' + i).textContent = completed; });
    $('tally').textContent = done + ' / ' + d.served;
    if (j < list.length) {
      const u = Math.min(1, (elapsed / duration - j) / .88), q = tracks[j].getPointAtLength(lengths[j] * u * u * (3 - 2 * u));
      drone.setAttribute('visibility', 'visible'); drone.setAttribute('transform', 'translate(' + q.x + ' ' + q.y + ')');
    }
    if (elapsed >= list.length * duration + 240) finishVisual();
    else c.frame = requestAnimationFrame(frame);
  }
  c.frame = requestAnimationFrame(frame);
}
motion.addEventListener?.('change', e => { if (e.matches) finishVisual(); });
window.addEventListener('pagehide', finishVisual);
window.addEventListener('popstate', finishVisual);
document.addEventListener('visibilitychange', () => { if (document.hidden) finishVisual(); });

const $ = id => document.getElementById(id), E = Engine, langs = ['en', 'zh-HK', 'zh-CN'], key = 'harbour.operator.v1';
const memory = new Map();
let storage = true, lang = 0, state = null, last = '', pending = null, notice = '', invalid = false;
function get(k) { try { if (storage) return localStorage.getItem(k); } catch { storage = false; } return memory.get(k) || null; }
function put(k, value) { memory.set(k, value); try { if (storage) localStorage.setItem(k, value); } catch { storage = false; } }
function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return (x >>> 0).toString(16).padStart(8, '0'); }
function pack(s) { const raw = JSON.stringify(s); return 'SAVE1.' + btoa(raw) + '.' + hash(raw); }
function unpack(token) {
  if (!token || token.length > 1800) throw Error();
  const [v, data, h, ...other] = token.split('.'), raw = atob(data);
  if (v !== 'SAVE1' || other.length || h !== hash(raw)) throw Error();
  const parsed = JSON.parse(raw); E.read(parsed);
  const clean = {code: parsed.code, runs: parsed.runs.map(({site, why, jobs, stage, q}) => ({site, why, jobs, stage, q}))};
  if (pack(clean) !== token) throw Error();
  return clean;
}
const integrated = /\/simulations\/operator\/(index\.html)?$/.test(location.pathname);
const params = new URLSearchParams(location.search);
lang = Math.max(0, langs.indexOf([params.get('lang'), integrated && get('harbour.language'), get(key + '.lang'), navigator.language].find(v => langs.includes(v))));
const initCode = params.get('code');
const backup = location.hash.match(/^#op=(en|zh-HK|zh-CN)~(.*)$/);
last = get(key) || '';
if (backup && !last) { last = backup[2]; lang = langs.indexOf(backup[1]); }

try {
  if (last) state = unpack(last);
  if (initCode !== null && initCode !== state?.code) {
    const incoming = E.start(initCode);
    if (state) pending = incoming; else state = incoming;
  }
  if (!state) state = E.start();
} catch { invalid = true; }
function clearQuery() {
  const fallback = !storage && state ? '#op=' + langs[lang] + '~' + pack(state) : '';
  const link = integrated ? '?lang=' + langs[lang] : '';
  if (location.search !== link || fallback || location.hash.startsWith('#op=')) {
    try { history.replaceState(null, '', location.pathname + link + fallback); }
    catch { if (fallback && location.hash !== fallback) try { location.replace(fallback); } catch {} }
  }
}
function persist() {
  last = pack(state); put(key, last); invalid = false; clearQuery();
}
function sync() {
  if (!storage) return false;
  const fresh = get(key);
  if (!fresh || fresh === last) return false;
  try { state = unpack(fresh); last = fresh; pending = null; notice = 'conflict'; invalid = false; }
  catch { invalid = true; }
  $('modal').close(); render(); return true;
}
window.addEventListener('storage', e => { if (e.key === key) sync(); });
window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
const t = k => words[k][lang], money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n);
const day = n => t('day') + ' ' + n + t('suffix');
const label = i => t(i ? 'long' : 'local'), reason = i => t(['cheap', 'fast', 'cost'][i]);
const time = n => n + ' ' + t('min');
const row = (a, b, cls = '') => `<div class="row ${cls}"><span>${a}</span><b>${b}</b></div>`;
const profit = (k, n) => row(t(k), money(n), 'total' + (n < 0 ? ' loss' : ''));
const btn = (a, b, cls = '', disabled = false, more = '') => `<button type="button" data-act="${a}" class="${cls}" ${disabled ? 'disabled' : ''} ${more}>${b}</button>`;
const choose = (a, i, v, html, cls) => btn(a + i, html, cls, false, `aria-pressed="${v === i}"`);
const metric = (k, v) => `<div><small>${t(k)}</small><strong>${v}</strong></div>`;
const orderTypes = [0, 1], forecast = ['Q', 'normal', 'B'];
const orderRanges = ['1–3 / 1–2', '3–5 / 1–3', '7–10 / 2–4'];
function chargeOf(site, replay, lane) {
  const s = E.sites[site];
  return s.cost[lane] + (replay ? s.points[lane] : 0);
}
function netOf(site, replay, lane) {
  return E.fare[lane] - chargeOf(site, replay, lane);
}
function maxOrders(site, replay, lane) {
  const s = E.sites[site], charge = chargeOf(site, replay, lane);
  return Math.min(Math.floor(60 / s.time[lane]), Math.floor((260 - s.rent) / charge));
}
function breakEven(site, replay, lane) {
  const net = netOf(site, replay, lane);
  return net > 0 ? Math.ceil(E.sites[site].rent / net) : '—';
}
function bar(value, peak) {
  const width = peak > 0 ? Math.max(8, Math.round(100 * value / peak)) : 0;
  return `<div class="barTrack" aria-hidden="true"><i style="--w:${width}%"></i></div>`;
}
function cashflow() {
  return `<section class="card flow"><div class="between"><h2>${t('howDay')}</h2><span class="tag">${t('illustrative')}</span></div>
  <ol class="cashflow">
    <li><b>1</b><strong>${t('stepCash')}</strong><span>${money(260)}</span></li>
    <li><b>2</b><strong>${t('stepPay')}</strong><span>${t('rent')} · ${t('jobCost')}</span></li>
    <li><b>3</b><strong>${t('stepFly')}</strong><span>${t('local')} ${money(E.fare[0])} · ${t('long')} ${money(E.fare[1])}</span></li>
  </ol>
  <p class="note sub">${t('cashflowNote')}</p></section>`;
}
function forecastCard() {
  const rates = E.rates[state.code[4]];
  const mix = rates.map((n, i) => t(forecast[i]) + ' ' + n + '%').join(', ');
  return `<div class="card"><div class="between forecastHead"><h2>${t('forecast')} · ${t(state.code[4])}</h2><span class="tag">5 × 60 ${t('min')}</span></div>
  <p>${t('rules')}</p>
  <p class="sub">${t('demandMix')}</p>
  <div class="prob" role="img" aria-label="${t('demandMix')}: ${mix}">
    ${rates.map((n, i) => `<span class="${['q', 'n', 'b'][i]}" style="flex:${n}">${t(forecast[i])} ${n}%</span>`).join('')}
  </div>
  <div class="chips">${rates.map((n, i) => `<span>${t(forecast[i])} · ${n}% <small>${orderRanges[i]} ${t('localLong')}</small></span>`).join('')}</div>
  <p class="sub">${t('rangeHelp')}</p></div>`;
}
function siteCard(site, selected, replay) {
  const s = E.sites[site];
  const peakRent = Math.max(...E.sites.map(v => v.rent));
  const peakNet = Math.max(...E.sites.flatMap((_, i) => orderTypes.map(j => netOf(i, replay, j))));
  const peakMax = Math.max(...E.sites.flatMap((_, i) => orderTypes.map(j => maxOrders(i, replay, j))));
  const lanes = orderTypes.map(j => {
    const net = netOf(site, replay, j), cap = maxOrders(site, replay, j), even = breakEven(site, replay, j);
    const noise = replay ? ' + ' + s.points[j] + ' ' + t('pts') : '';
    return `<div class="lane"><h3>${label(j)}</h3>
      <p>${t('speed')}: <b>${time(s.time[j])}</b></p>
      <p>${t('netOrder')}: <b>${money(net)}</b></p>
      ${bar(net, peakNet)}
      <p>${t('maxOrders')}: <b>${cap}</b></p>
      ${bar(cap, peakMax)}
      <p>${t('breakEven')}: <b>${even}</b></p>
      <p>${t('jobRate')} ${money(s.cost[j])}${noise} · ${t('fare')} ${money(E.fare[j])}</p></div>`;
  }).join('');
  return choose('site', site, selected, icons[site] + '<strong>' + t(site) + '</strong>' +
    (selected === site ? '<span class="picked">' + t('selected') + '</span>' : '') +
    '<span class="price">' + money(s.rent) + ' <small>' + t('rentDay') + '</small></span>' +
    '<div class="stat"><div class="meta"><span>' + t('rent') + '</span><b>' + money(s.rent) + '</b></div>' + bar(s.rent, peakRent) + '</div>' +
    '<div class="split">' + lanes + '</div>', 'site');
}
function setup(r) {
  return `<div class="flow"><section class="hero"><div><b class="kicker">${t('base')}</b><h1 tabindex="-1">${t(r.k ? 'replayGoal' : 'goal')}</h1></div>${hero}<p class="intro">${t(r.k ? 'replayInfo' : 'intro')}</p></section>
  ${cashflow()}
  ${forecastCard()}
  <section class="flow"><h2>${t('pick')}</h2>
  <div class="sub fareNote">${t('fares')} · ${t('local')} ${money(E.fare[0])} · ${t('long')} ${money(E.fare[1])}<br>${t('rate')}${r.k ? ' + ' + t('points') : ''} · ${t('illustrative')}</div>
  <div class="pair">${E.sites.map((_, i) => siteCard(i, r.site, r.k)).join('')}</div>
  <h2>${t('reason')}</h2><div class="reasons">${[0, 1, 2].map(i => choose('why', i, r.why, reason(i), '')).join('')}</div>
  ${r.site === null || r.why === null ? '<div class="sub">' + t('chooseBoth') + '</div>' : ''}
  ${btn('open', t('open'), 'primary', r.site === null || r.why === null)}</section></div>`;
}
function bill(d, k) {
  return row(t('jobCost'), money(-d.cost)) + (k ? row(t('points'), d.points) + row(t('paid'), money(-d.transfer)) : '') +
    row(t('remaining'), money(d.left), 'rule') + row(t('fares'), '+' + money(d.revenue));
}
function job(r, i) {
  const d = r.today, s = E.sites[r.site], q = r.q[i], offer = d.offers[i], charge = s.cost[i] + (r.k ? s.points[i] : 0);
  const n = Math.min(offer - q, Math.floor((60 - d.time) / s.time[i]), Math.floor(d.left / charge));
  const why = [];
  if (d.time + s.time[i] > 60) why.push(time(d.time + s.time[i] - 60));
  if (charge > d.left) why.push(money(charge - d.left));
  const hint = q === offer ? t('available') : n ? n + ' ' + t('more') : t('limit') + ' ' + why.join(' + ');
  const step = sign => btn((sign > 0 ? 'plus' : 'minus') + i, sign > 0 ? '+' : '−', '', sign > 0 ? !n : !q, `aria-label="${t(sign > 0 ? 'add' : 'remove')} · ${label(i)}" aria-describedby="hint${i}"`);
  return `<section class="job"><div class="between"><div><h2>${label(i)}</h2><small>${offer} ${t('offered')}</small></div><div class="controls">${step(-1)}<output aria-label="${label(i)}">${q}</output>${step(1)}</div></div>
  <p class="sub">${time(s.time[i])} · ${t('jobRate')} ${money(s.cost[i])}${r.k ? ' + ' + s.points[i] + ' ' + t('pts') + ' (' + money(s.points[i]) + ')' : ''} · ${t('fare')} ${money(E.fare[i])}</p><div class="hint ${!n && q < offer ? 'blocked' : ''}" id="hint${i}">${hint}</div></section>`;
}
function board(r) {
  const d = r.today;
  return `<div class="flow"><div class="planning"><section class="night"><span class="kicker">${t(r.site)} · ${day(r.days + 1)} / 5</span><h1 tabindex="-1">${t('orders')}</h1><div class="days" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => '<i class="' + (i < r.days ? 'past' : i === r.days ? 'today' : '') + '"></i>').join('')}</div>
  <div class="metrics">${metric('time', time(60 - d.time))}${metric('afterRent', money(d.balance))}</div>
  <small>${t('opening')} ${money(d.opening)} − ${t('rent')} ${money(d.rent)}</small></section>${harbour(r.site, d.q)}</div>
  <div class="board flow"><div class="card">${job(r, 0) + job(r, 1)}</div>
  <div class="card flow"><h2>${t('estimate')}</h2>${r.k ? '<small>' + t('pointsRule') + '</small>' : ''}<div>${bill(d, r.k) + profit('net', d.profit)}</div>
  <div class="sub">${t('expire')}</div>${btn('commit', t(d.served ? 'settle' : 'zero'), 'primary')}</div></div></div>`;
}
function lines(d, k) {
  return row(t('local') + ' · ' + t('served'), d.q[0] + ' / ' + d.offers[0]) + row(t('long') + ' · ' + t('served'), d.q[1] + ' / ' + d.offers[1]) + row(t('missed'), d.missed) + row(t('used'), d.time + ' / 60') +
    row(t('opening'), money(d.opening), 'rule') + row(t('rent'), money(-d.rent)) + row(t('afterRent'), money(d.balance)) + bill(d, k) + row(t('closing'), money(d.closing), 'rule') +
    row(t('contribution'), money(d.revenue - d.spend)) + profit('net', d.profit);
}
function slip(r) {
  return `<div class="ticket flow"><div><span class="kicker">${day(r.days)} / 5 · ${t(r.site)}</span><h1 tabindex="-1">${t('slip')}</h1></div><div>${lines(r.rows.at(-1), r.k)}</div>${btn('next', t(r.days === 5 || r.stop ? 'finish' : 'next'), 'primary')}</div>`;
}
function historyPanel(r) {
  return `<div class="card"><h2>${t('history')} · ${t(r.k ? 'second' : 'first')}</h2>${r.rows.map((d, i) => `<details><summary>${day(i + 1)} · ${money(d.profit)}</summary>${lines(d, r.k)}</details>`).join('')}</div>`;
}
function result(r, runs) {
  const a = r.totals;
  return `<div class="results flow"><section class="night"><span class="kicker">${t(r.site)} · ${state.code}</span><h1 tabindex="-1">${r.stop ? day(r.days + 1) + ' · ' + t('stop') : t('done')}</h1>
  ${r.stop ? '<p>' + t('stopText') + ' ' + money(r.cash) + ' &lt; ' + money(E.sites[r.site].rent) + '</p>' : ''}
  <div class="metrics">${metric('profit', money(r.profit)) + metric('cash', money(r.cash))}</div><small>${t('funding')}</small></section>
  <div class="card"><div class="trio">${['days', 'served', 'missed'].map((k, i) => metric(k, [r.days + ' / 5', a.served, a.missed][i])).join('')}</div>
  ${row(t('fares'), money(a.revenue), 'rule') + row(t('rent'), money(-a.rent)) + row(t('jobCost'), money(-a.cost)) + (r.k ? row(t('points'), a.points) + row(t('paid'), money(-a.transfer)) : '')}</div>
  <div class="card"><h2>${t('ask')}</h2><p>${t('prediction')} · <b>${reason(r.why)}</b></p><p>${t(r.k ? 'impact' : 'question')}</p>
  <details ${r.k ? 'open' : ''}><summary>${t('compare')}</summary>${runs.map(v => row(t(v.k ? 'second' : 'first') + ' · ' + t(v.site), money(v.profit))).join('')}<p>${t('summary')}</p></details></div>
  ${!r.k ? btn('replay', t('replay'), 'primary') : ''}
  ${runs.slice().reverse().map(historyPanel).join('')}${btn('again', t('again'), 'wide')}</div>`;
}
function render(focus = '', go = false) {
  discard();
  if (integrated) {
    $('menu').hidden = false; $('menu').textContent = '← ' + t('menu');
    $('menu').href = '../index.html?lang=' + langs[lang];
    put('harbour.language', langs[lang]);
  }
  document.documentElement.lang = langs[lang]; $('language').value = langs[lang]; $('brand').textContent = t('brand');
  document.title = t('brand') + ' · Harbour Dispatch';
  $('foot').textContent = t('fiction') + (storage && state && !invalid ? ' · ' + t('saved') : '');
  $('warning').textContent = [!storage ? t('blocked') : '', notice ? t(notice) : ''].filter(Boolean).join(' ');
  $('settings').textContent = state?.code || t('settings'); $('settings').setAttribute('aria-label', t('settings') + ' ' + (state?.code || ''));
  if (invalid || !state) {
    $('game').innerHTML = '<div class="card flow"><h1 tabindex="-1">' + t('bad') + '</h1>' + btn('manage', t('settings'), 'primary') + (state ? btn('resume', t('cancel'), 'wide') : '') + '</div>';
    $('round').textContent = t('code'); return;
  }
  const runs = E.read(state), r = runs.at(-1);
  $('round').textContent = t(r.k ? 'second' : 'first');
  $('game').innerHTML = ({base: setup, plan: board, slip: slip, end: result})[r.stage](r, runs);
  if (focus) {
    let el = document.querySelector('[data-act="' + focus + '"]');
    if (el?.disabled && /plus|minus/.test(focus)) el = el.closest('.controls').querySelector('button:enabled');
    el?.focus({preventScroll: true});
  }
  if (go) { window.scrollTo(0, 0); document.querySelector('h1')?.focus({preventScroll: true}); }
  if (r.stage === 'plan') {
    const d = r.today;
    $('live').textContent = label(0) + ' ' + r.q[0] + ', ' + label(1) + ' ' + r.q[1] + ', ' + t('time') + ' ' + time(60 - d.time) + ', ' + t('remaining') + ' ' + money(d.left) + ', ' + t('net') + ' ' + money(d.profit) + ', ' + $('hint0').textContent + ', ' + $('hint1').textContent;
  }
}
const modal = $('modal');
function manage(replace = null) {
  finishVisual();
  pending = replace;
  const form = replace ? `<p>${t('replace')}</p><b>${replace.code}</b>${btn('replace', t('confirm'), 'primary')}${btn('cancel', t('cancel'), 'wide')}` :
    `<label for="scenario">${t('join')}</label><input id="scenario" autocomplete="off" maxlength="24" spellcheck="false" placeholder="OP1-M-CLASS">${btn('join', t('apply'), 'primary')}
    <details><summary>${t('save')}</summary><p>${t('transfer')}</p>
    ${state ? '<label for="copy">' + t('current') + '</label><textarea id="copy" readonly>' + pack(state) + '</textarea>' : ''}
    <label for="paste">${t('import')}</label><textarea id="paste" maxlength="1800" spellcheck="false"></textarea>${btn('load', t('restore'), 'wide')}</details>
    <details><summary>${t('teacher')}</summary><div class="flow"><p>${t('share')}</p><label for="preset">${t('forecast')}</label><select id="preset">${['M', 'Q', 'B'].map(k => '<option value="' + k + '">' + t(k) + '</option>').join('')}</select>
    ${btn('new', t('new'), 'wide')}${btn('fixture', t('fixed'), 'wide')}</div></details>`;
  $('dialogbody').innerHTML = `<div class="flow"><div class="between"><h2 id="title">${t('settings')}</h2>${btn('close', '×', '', false, 'aria-label="' + t('close') + '"')}</div><div id="error" role="alert" class="error"></div>${form}</div>`;
  if (!modal.open) modal.showModal(); else $('dialogbody').querySelector('button').focus();
  if ($('copy')) $('copy').onclick = () => $('copy').select();
}
function close() { pending = null; modal.close(); if (state && invalid) { invalid = false; persist(); render(); } }
modal.oncancel = e => { e.preventDefault(); close(); };
$('settings').onclick = () => manage();
$('language').onchange = e => { finishVisual(); lang = langs.indexOf(e.target.value); put(key + '.lang', langs[lang]); if (!invalid) clearQuery(); render(); };
modal.onclick = e => {
  const a = e.target.closest('button')?.dataset.act; if (!a) return;
  if (a === 'close' || a === 'cancel') { close(); return; }
  if (sync()) return;
  try {
    if (a === 'replace' && pending) {
      state = pending; notice = ''; persist(); close(); render('', true); return;
    }
    let request;
    if (a === 'join') request = E.start($('scenario').value.trim().toUpperCase());
    if (a === 'load') request = unpack($('paste').value.trim());
    if (a === 'fixture') request = E.start();
    if (a === 'new') {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase();
      request = E.start('OP1-' + $('preset').value + '-' + seed);
    }
    if (a !== 'load' && request.code === state?.code) { close(); return; }
    manage(request);
  } catch { $('error').textContent = t('bad'); $('error').scrollIntoView({block: 'nearest'}); }
};
let guard = 0;
$('game').onclick = e => {
  const node = e.target.closest('button[data-act]'); if (!node || node.disabled || sync()) return;
  const action = node.dataset.act;
  if (action === 'skip') { finishVisual(); return; }
  if (cosmetic) return;
  if (action === 'manage') { manage(); return; }
  if (action === 'resume') { invalid = false; persist(); render(); return; }
  if (action === 'again') { manage(E.start(state.code)); return; }
  const m = action.match(/^(site|why|plus|minus)([0-2])$/);
  let event = action, value;
  if (m) {
    event = m[1]; value = +m[2];
    if (event === 'plus' || event === 'minus') {
      const q = state.runs.at(-1).q.slice(); q[value] += event === 'plus' ? 1 : -1; value = q; event = 'set';
    }
  } else if (performance.now() < guard) return;
  const next = E.act(state, event, value);
  if (!m) guard = performance.now() + 380;
  state = next; notice = ''; persist(); render(m ? action : '', !m);
  if (action === 'commit') showDelivery(E.read(state).at(-1));
};
if (!invalid && !pending) persist();
render();
if (pending) manage(pending);
