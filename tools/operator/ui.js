let cosmetic = null;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function discard() {
  const c = cosmetic; if (!c) return;
  cosmetic = null;
  if (c.frame) cancelAnimationFrame(c.frame);
  if (c.until) clearTimeout(c.until);
  c.frame = 0; c.until = 0;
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
  const sorties = [];
  orderTypes.forEach(i => { for (let n = 0; n < d.q[i]; n++) sorties.push(i); });
  const receipt = document.querySelector('.ticket'), preview = document.createElement('section');
  preview.className = 'card flow delivery';
  preview.innerHTML = `<span class="kicker">${day(r.days)} · ${t('sketch')}</span><h1 tabindex="-1">${t('completed')} <span id="tally">0 / ${d.served}</span></h1>${harbour(r.site, d.q, true, r.k, r.days, moodOf(d.offers))}<p class="flightStatusBanner" id="flightStatusBanner" role="status" aria-live="polite">${flightBanner(d)}</p><div class="flightHud"><b>${t('deliveries')} <span id="servedNow">0</span> / ${d.served}</b><b>${t('cashNow')} <span id="cashlive">${money(d.left)}</span></b></div><div class="pair">${orderTypes.map(i => `<b>${label(i)} <span id="count${i}">0</span> / ${d.q[i]}</b>`).join('')}</div><button type="button" id="skipAnimBtn" data-act="skip" class="primary" aria-label="${esc(t('skipAnimAria'))}">${t('skipAnim')}</button>`;
  receipt.before(preview); receipt.hidden = true;
  const c = cosmetic = {receipt, preview};
  // The day is already saved. A stalled frame, background tab or interruption cannot change it.
  c.until = setTimeout(finishVisual, 2200);
  preview.querySelector('h1').focus({preventScroll: true});
  const drone = $('courier'), trail = $('trail'), pop = $('farepop'), faretext = $('faretext');
  const total = 2100, settle = 220, each = (total - settle) / sorties.length;
  const tracks = orderTypes.map(i => $('track' + i)), lengths = tracks.map(p => p.getTotalLength());
  const start = performance.now();
  const done = [0, 0];
  let cash = d.left, heard = false;
  function frame(now) {
    if (cosmetic !== c) return;
    const elapsed = Math.max(0, now - start);
    const j = Math.min(sorties.length - 1, Math.floor(elapsed / each));
    const lane = sorties[j];
    const u = Math.min(1, (elapsed - j * each) / (each * .86));
    const eased = u * u * (3 - 2 * u);
    const q = tracks[lane].getPointAtLength(lengths[lane] * eased);
    drone.setAttribute('visibility', 'visible');
    drone.setAttribute('transform', 'translate(' + q.x + ' ' + q.y + ')');
    const tail = tracks[lane].getPointAtLength(Math.max(0, lengths[lane] * eased - 28));
    trail.setAttribute('d', 'M' + tail.x + ' ' + tail.y + 'L' + q.x + ' ' + q.y);
    const arrived = Math.min(sorties.length, Math.floor((elapsed + each * .14) / each));
    if (arrived > done[0] + done[1]) {
      const finished = sorties[arrived - 1];
      done[finished] += 1;
      cash += E.fare[finished];
      $('count' + finished).textContent = done[finished];
      $('tally').textContent = (done[0] + done[1]) + ' / ' + d.served;
      $('servedNow').textContent = done[0] + done[1];
      $('cashlive').textContent = money(Math.min(d.closing, cash));
      const end = tracks[finished].getPointAtLength(lengths[finished]);
      pop.setAttribute('visibility', 'visible');
      pop.setAttribute('transform', 'translate(' + end.x + ' ' + end.y + ')');
      faretext.textContent = '+' + money(E.fare[finished]);
      if (!heard) { chime(d.profit >= 0 ? 'profit' : 'loss'); heard = true; }
    }
    if (elapsed >= Math.min(total, sorties.length * each + settle)) finishVisual();
    else c.frame = requestAnimationFrame(frame);
  }
  c.frame = requestAnimationFrame(frame);
}
motion.addEventListener?.('change', e => { if (e.matches) { finishVisual(); snapHeroCash($('heroCash')); cancelAnimationFrame(cashAnim); } });
window.addEventListener('pagehide', finishVisual);
window.addEventListener('popstate', finishVisual);
document.addEventListener('visibilitychange', () => { if (document.hidden) finishVisual(); });

const $ = id => document.getElementById(id), E = Engine, langs = ['en', 'zh-HK', 'zh-CN'], key = 'harbour.operator.v1';
const memory = new Map();
let storage = true, lang = 0, state = null, last = '', pending = null, notice = '', invalid = false;
let soundOn = false, audio = null, lastUsed = 0, lastLocalW = 0, lastLongW = 0, stopHeard = false;
let peerDraft = '', peerView = null, peerOpen = false, peerCopyNote = '';
let rolledCode = '', rollDemand = 'M';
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
soundOn = get(key + '.sound') === '1';
const coachKey = 'harbour.operator.coach.v1';
let coachOn = get(coachKey) !== '0';
const coachParam = params.get('coach');
if (coachParam === '0') coachOn = false;
else if (coachParam === '1') coachOn = true;
put(coachKey, coachOn ? '1' : '0');
const seenTipKey = 'harbour.operator.seenTip.v1';
const projectorKey = 'harbour.operator.projector.v1';
let projectorOn = get(projectorKey) === '1';
const presentParam = params.get('present');
if (presentParam === '1') projectorOn = true;
else if (presentParam === '0') projectorOn = false;
put(projectorKey, projectorOn ? '1' : '0');
function paintProjector() {
  if (projectorOn) document.documentElement.dataset.present = '1';
  else delete document.documentElement.dataset.present;
}
function setProjector(on) {
  projectorOn = !!on;
  put(projectorKey, projectorOn ? '1' : '0');
  paintProjector();
}
paintProjector();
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
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function locale() { return langs[lang]; }
function pageBase() {
  try {
    if (location.protocol === 'file:' || !location.origin || location.origin === 'null') {
      return String(location.href || '').split('#')[0].split('?')[0];
    }
    return location.origin + location.pathname;
  } catch { return ''; }
}
function previewCode() {
  return rolledCode || state?.code || '';
}
function classShareUrl() {
  const code = previewCode() || E.fixture;
  let url = pageBase() + '?code=' + encodeURIComponent(code) + '&lang=' + encodeURIComponent(locale());
  if (!coachOn) url += '&coach=0';
  return url;
}
function randomScenarioCode(demand) {
  const kind = ['Q', 'M', 'B'].includes(demand) ? demand : 'M';
  const seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase();
  const code = 'OP1-' + kind + '-' + seed;
  E.cards(code);
  return code;
}
function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text; area.setAttribute('readonly', '');
  area.style.position = 'fixed'; area.style.left = '-9999px';
  document.body.appendChild(area); area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  return ok;
}
function copyText(text) {
  const value = String(text || '');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(value).then(() => true).catch(() => fallbackCopy(value));
  }
  return Promise.resolve(fallbackCopy(value));
}
function downloadOffline() {
  try {
    const html = '<!doctype html>\n' + document.documentElement.outerHTML;
    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'Operator.html';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
  } catch {}
}
function paintCoach() {
  const node = $('coach'); if (!node) return;
  node.textContent = t(coachOn ? 'coachOn' : 'coachOff');
  node.setAttribute('aria-pressed', coachOn ? 'true' : 'false');
  node.setAttribute('aria-label', t('coachAria') + ' · ' + t(coachOn ? 'coachOn' : 'coachOff'));
  node.title = t(coachOn ? 'coachOn' : 'coachOff');
}
function setCoach(on) {
  coachOn = !!on; put(coachKey, coachOn ? '1' : '0'); paintCoach();
}
function coachCard(r) {
  if (!coachOn || typeof Coach === 'undefined' || !Coach.dayHint) return '';
  const hint = Coach.dayHint(E, r, locale());
  if (!hint) return '';
  return `<aside class="coachHint" data-level="${esc(hint.level)}" aria-live="polite"><span class="kicker">${t('coachHint')}</span><strong>${esc(hint.title)}</strong><p>${esc(hint.body)}</p></aside>`;
}
function coachReflect(r, d) {
  if (!coachOn || typeof Coach === 'undefined' || !Coach.receiptReflection) return '';
  const note = Coach.receiptReflection(E, d, r, locale());
  if (!note || !note.text) return '';
  return `<p class="coachReflect" data-tag="${esc(note.tag)}">${esc(note.text)}</p>`;
}
function baseHelp() {
  if (typeof Coach === 'undefined' || !Coach.baseChecklist) return '';
  const items = Coach.baseChecklist(locale());
  return `<details class="baseHelp"><summary>${t('compareBases')}</summary><ol>${items.map(q => '<li>' + esc(q) + '</li>').join('')}</ol></details>`;
}
const day = n => t('day') + ' ' + n + t('suffix');
const label = i => t(i ? 'long' : 'local'), reason = i => t(['cheap', 'fast', 'cost'][i]);
const time = n => n + ' ' + t('min');
const row = (a, b, cls = '') => `<div class="row ${cls}"><span>${a}</span><b>${b}</b></div>`;
const profit = (k, n) => row(t(k), money(n), 'total' + (n < 0 ? ' loss' : ''));
const btn = (a, b, cls = '', disabled = false, more = '') => `<button type="button" data-act="${a}" class="${cls}" ${disabled ? 'disabled' : ''} ${more}>${b}</button>`;
const choose = (a, i, v, html, cls) => btn(a + i, html, cls, false, `aria-pressed="${v === i}"`);
const metric = (k, v) => `<div><small>${t(k)}</small><strong>${v}</strong></div>`;
const orderTypes = [0, 1], forecast = ['Q', 'normal', 'B'];
const orderRanges = [['1–3', '1–2'], ['3–5', '1–3'], ['7–10', '2–4']];
function chargeOf(site, replay, lane) {
  const s = E.sites[site];
  return s.cost[lane] + (replay ? s.points[lane] : 0);
}
function netOf(site, replay, lane) {
  return E.fare[lane] - chargeOf(site, replay, lane);
}
function perMin(net, minutes) {
  const v = net / minutes, sign = v < 0 ? '−' : '';
  return sign + 'HK$' + Math.abs(v).toFixed(2);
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
function moodOf(offers) {
  const total = offers[0] + offers[1];
  return total <= 4 ? 'Q' : total <= 7 ? 'M' : 'B';
}
function moodLabel(code) {
  return t(code === 'M' ? 'normal' : code);
}
function tightOf(d, site, replay) {
  return d.left < Math.min(chargeOf(site, replay, 0), chargeOf(site, replay, 1));
}
function bottleneckOf(d, site, replay) {
  return E.bottleneck(site, replay, d);
}
function bottleneckLabel(kind) {
  return t({available: 'orderAvailable', full: 'fullTime', time: 'timeLimited', cash: 'cashLimited', demand: 'demandLimited'}[kind]);
}
function maxLane(r, lane) {
  const q = r.q.slice();
  let best = q[lane];
  for (let n = q[lane]; n <= r.today.offers[lane]; n++) {
    const trial = q.slice(); trial[lane] = n;
    if (!E.quote(r.site, r.k, r.cash, r.today.offers, trial).valid) break;
    best = n;
  }
  q[lane] = best;
  return q;
}
function canAddFlight(r, q, lane) {
  const trial = q.slice();
  trial[lane] += 1;
  return E.quote(r.site, r.k, r.cash, r.today.offers, trial).valid;
}
function presetMix(r, kind) {
  const q = [0, 0];
  if (kind === 'clear') return q;
  if (kind === 'local') {
    while (canAddFlight(r, q, 0)) q[0] += 1;
    while (canAddFlight(r, q, 1)) q[1] += 1;
    return q;
  }
  if (kind === 'longer') {
    while (canAddFlight(r, q, 1)) q[1] += 1;
    while (canAddFlight(r, q, 0)) q[0] += 1;
    return q;
  }
  let prefer = 1;
  for (;;) {
    if (canAddFlight(r, q, prefer)) {
      q[prefer] += 1;
      prefer = 1 - prefer;
    } else if (canAddFlight(r, q, 1 - prefer)) {
      q[1 - prefer] += 1;
    } else break;
  }
  return q;
}
function sameMix(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}
function dispatchPresets(r) {
  const chips = [
    ['local', 'presetLocal', 'Local'],
    ['longer', 'presetLonger', 'Longer'],
    ['balanced', 'presetBalanced', 'Balanced'],
    ['clear', 'presetClear', 'Clear']
  ];
  return `<div class="dispatchPresets" id="dispatchPresets" role="group" aria-label="${esc(t('presetAria'))}">
    <span class="presetLabel">${t('presetStrip')} · ${t('localLonger')}</span>
    ${chips.map(([kind, key, act]) => {
      const mix = presetMix(r, kind);
      const pressed = sameMix(r.q, mix);
      const description = `${t(key)} · ${t('local')} ${mix[0]} · ${t('long')} ${mix[1]}`;
      return `<button type="button" class="presetChip" data-preset="${kind}" data-act="preset${act}" aria-label="${esc(description)}" aria-pressed="${pressed}">${t(key)}<br><strong>${mix.join(' / ')}</strong></button>`;
    }).join('')}
  </div>`;
}
function addLimit(r, lane) {
  const d = r.today, s = E.sites[r.site], q = r.q[lane], offer = d.offers[lane];
  if (q >= offer) return {kind: 'filled', text: t('limitFilled')};
  const trial = r.q.slice(); trial[lane] += 1;
  if (E.quote(r.site, r.k, r.cash, d.offers, trial).valid) return null;
  const charge = chargeOf(r.site, r.k, lane);
  const timeNeed = Math.max(0, d.time + s.time[lane] - 60);
  const cashNeed = Math.max(0, charge - d.left);
  if (timeNeed && cashNeed) return {kind: 'both', text: fill('limitBoth', {min: timeNeed, cash: money(cashNeed)})};
  if (timeNeed) return {kind: 'time', text: fill('limitTime', {min: timeNeed})};
  if (cashNeed) return {kind: 'cash', text: fill('limitCash', {cash: money(cashNeed)})};
  return {kind: 'blocked', text: t('limit')};
}
function limitNote(r, lane) {
  const id = lane ? 'longerLimitNote' : 'localLimitNote';
  const limit = addLimit(r, lane);
  if (!limit) return `<p class="limitNote" id="${id}" hidden></p>`;
  return `<p class="limitNote" id="${id}" data-limit="${limit.kind}">${esc(limit.text)}</p>`;
}
function flightBanner(d) {
  if (!d.served) return t('flightRest');
  return fill('flightFlying', {local: d.q[0], long: d.q[1], fares: money(d.revenue)});
}
function tone(kind) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const now = audio.currentTime;
    const beep = (freq, start, dur, type, gain) => {
      const osc = audio.createOscillator(), amp = audio.createGain();
      osc.type = type; osc.frequency.value = freq;
      amp.gain.setValueAtTime(0.0001, now + start);
      amp.gain.exponentialRampToValueAtTime(gain, now + start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(amp); amp.connect(audio.destination);
      osc.start(now + start); osc.stop(now + start + dur + 0.02);
    };
    if (kind === 'click') beep(740, 0, 0.05, 'triangle', 0.04);
    else if (kind === 'profit') { beep(523, 0, 0.12, 'sine', 0.05); beep(659, 0.09, 0.12, 'sine', 0.05); beep(784, 0.18, 0.16, 'sine', 0.045); }
    else beep(196, 0, 0.22, 'sine', 0.05);
  } catch {}
}
function chime(kind) { tone(kind); }
function paintSound() {
  const node = $('sound'); if (!node) return;
  node.textContent = soundOn ? '🔊' : '🔇';
  node.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  node.setAttribute('aria-label', t('soundAria') + ' · ' + t(soundOn ? 'soundOn' : 'soundOff'));
  node.title = t(soundOn ? 'soundOn' : 'soundOff');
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
function challengeApi() {
  return typeof OperatorChallenges !== 'undefined' ? OperatorChallenges : null;
}
function challengeCards() {
  const api = challengeApi();
  return api ? api.getChallenges(locale()) : [];
}
function challengeOf(code = state?.code) {
  const api = challengeApi();
  return api && code ? api.getChallengeByCode(code, locale()) : null;
}
const bestsKey = 'harbour.operator.bests.v1';
let celebratedBest = '', recordedBest = '';
function starGlyph(n) {
  const stars = Math.max(1, Math.min(3, Number(n) || 1));
  return stars === 3 ? '★★★' : stars === 2 ? '★★☆' : '★☆☆';
}
function bestId(code, round) {
  return String(code || '') + ':r' + (round === 2 ? 2 : 1);
}
function readBests() {
  try {
    const raw = get(bestsKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
function writeBests(map) {
  try { put(bestsKey, JSON.stringify(map)); } catch {}
}
function bestOf(code, round) {
  const row = readBests()[bestId(code, round)];
  if (!row || typeof row !== 'object') return null;
  const stars = Math.max(1, Math.min(3, Number(row.stars) || 1));
  const cash = Number(row.cash);
  const pct = Number(row.pct);
  if (!Number.isFinite(cash)) return null;
  return {stars, cash, pct: Number.isFinite(pct) ? pct : 0};
}
function recordBest(code, round, stars, cash, pct) {
  const map = readBests();
  const id = bestId(code, round);
  const prev = bestOf(code, round);
  const next = {stars: Math.max(1, Math.min(3, Number(stars) || 1)), cash: Number(cash) || 0, pct: Math.max(0, Math.round(Number(pct) || 0))};
  const improved = !prev || next.cash > prev.cash || (next.cash === prev.cash && next.stars > prev.stars);
  if (improved) {
    map[id] = next;
    writeBests(map);
  }
  return {prev, improved, first: !prev};
}
function clearBests() {
  memory.delete(bestsKey);
  try { localStorage.removeItem(bestsKey); } catch { storage = false; }
  celebratedBest = '';
  recordedBest = state ? pack(state) : '';
}
function triedChallenges() {
  const cards = challengeCards();
  const map = readBests();
  return cards.filter(card => map[bestId(card.code, 1)] || map[bestId(card.code, 2)]).length;
}
function notePersonalBest(r, report) {
  const token = pack(state);
  if (recordedBest === token) return celebratedBest === token;
  recordedBest = token;
  const stars = report ? report.efficiency.stars : 1;
  const pct = report ? Math.round(report.efficiency.percent) : 0;
  const round = r.k ? 2 : 1;
  const outcome = recordBest(state.code, round, stars, r.cash, pct);
  const curated = !!challengeOf(state.code);
  const beatCash = outcome.prev ? r.cash > outcome.prev.cash : curated;
  if (beatCash) celebratedBest = token;
  return celebratedBest === token;
}
function challengeChips(kind) {
  const cards = challengeCards();
  if (!cards.length) return '';
  const active = challengeOf();
  return cards.map(card => {
    const pressed = !!(active && active.id === card.id);
    let stars = '', aria = `${card.title} · ${card.badge}`;
    if (kind === 'setup') for (const round of [1, 2]) {
      const best = bestOf(card.code, round);
      if (!best) continue;
      const label = t(round === 1 ? 'first' : 'second');
      const glyph = starGlyph(best.stars), cash = money(best.cash);
      stars += `<span class="chipBest" data-stars="${best.stars}"><b aria-hidden="true">${glyph}</b><small>${label} · ${t('bestCash')} ${cash}</small></span>`;
      aria += ` · ${label} · ${fill('bestAria', {stars: glyph, cash})}`;
    }
    return `<button type="button" class="challengeChip" data-act="challenge-${esc(card.id)}" data-challenge="${esc(card.id)}" aria-pressed="${pressed ? 'true' : 'false'}" aria-label="${esc(aria)}"><strong>${esc(card.title)}</strong><span class="challengeBadge">${esc(card.badge)}</span>${stars}</button>`;
  }).join('');
}
function challengeStrip(kind = 'setup') {
  const cards = challengeCards();
  if (!cards.length) return '';
  const active = challengeOf();
  const heading = kind === 'setup' ? 'challengeHeading' : 'teacherChallengeHeading';
  const blurb = kind === 'setup'
    ? (active
      ? `<p class="challengeBlurb" id="challengeBlurb">${esc(active.blurb)}</p>`
      : `<p class="challengeBlurb custom" id="challengeBlurb">${fill('customChallenge', {code: esc(state?.code || '')})}</p>`)
    : '';
  const tried = kind === 'setup' ? triedChallenges() : 0;
  const progress = tried >= 1 ? `<p class="challengeProgress" data-tried="${tried}">${fill('challengesTried', {n: tried, total: cards.length})}</p>` : '';
  return `<section class="challengeStrip${kind === 'teacher' ? ' teacherChallenges' : ''}" aria-labelledby="${heading}">
    <div class="between"><h2 id="${heading}">${t('challengeStrip')}</h2>${kind === 'setup' ? '<span class="tag">' + t('illustrative') + '</span>' : ''}</div>
    ${kind === 'setup' ? '<p class="sub">' + t('challengeHelp') + '</p>' : ''}
    ${progress}
    <div class="challengeChips" role="group" aria-label="${t('challengeAria')}">${challengeChips(kind)}</div>
    ${blurb}
  </section>`;
}
function forecastCard() {
  const rates = E.rates[state.code[4]];
  const mix = rates.map((n, i) => t(forecast[i]) + ' ' + n + '%').join(', ');
  return `<div class="card" id="forecastCard"><div class="between forecastHead"><h2>${t('forecast')} · ${t(state.code[4])}</h2><span class="tag">5 × 60 ${t('min')}</span></div>
  <p>${t('rules')}</p>
  <p class="sub">${t('demandMix')}</p>
  <div class="prob" role="img" aria-label="${t('demandMix')}: ${mix}">
    ${rates.map((n, i) => `<span class="${['q', 'n', 'b'][i]}" style="flex:${n}">${t(forecast[i])} ${n}%</span>`).join('')}
  </div>
  <div class="chips">${rates.map((n, i) => `<span>${t(forecast[i])} · ${n}% <small>${t('local')} ${orderRanges[i][0]} · ${t('long')} ${orderRanges[i][1]}</small></span>`).join('')}</div>
  <p class="sub">${t('rangeHelp')}</p></div>`;
}
function pairText(values, unit) {
  return values[0] + ' / ' + values[1] + (unit ? ' ' + unit : '');
}
function compareBar(value, peak) {
  const width = peak > 0 ? Math.max(8, Math.round(100 * value / peak)) : 0;
  return `<i class="compareBar" style="--w:${width}%"></i>`;
}
function baseCompareStrip(selected) {
  const yard = E.sites[0], hub = E.sites[1];
  const peakRent = Math.max(yard.rent, hub.rent);
  const peakTime = Math.max(...yard.time, ...hub.time);
  const peakCost = Math.max(...yard.cost, ...hub.cost);
  const peakNoise = Math.max(...yard.points, ...hub.points);
  const active = selected === 0 || selected === 1 ? String(selected) : '';
  const metric = (key, hint, yardVal, hubVal, yardBars, hubBars) => `<div class="compareMetric" data-metric="${key}">
    <div class="compareMetricHead"><b>${t(key)}</b><small>${t(hint)}</small></div>
    <div class="comparePair">
      <div class="compareCell" data-base="0"><span>${yardVal}</span><div class="compareBars" aria-hidden="true">${yardBars}</div></div>
      <div class="compareCell" data-base="1"><span>${hubVal}</span><div class="compareBars" aria-hidden="true">${hubBars}</div></div>
    </div>
  </div>`;
  const timeBars = site => site.time.map(v => compareBar(v, peakTime)).join('');
  const costBars = site => site.cost.map(v => compareBar(v, peakCost)).join('');
  const noiseBars = site => site.points.map(v => compareBar(v, peakNoise)).join('');
  return `<section class="baseCompareStrip" id="baseCompareStrip" data-active-base="${active}" aria-label="${esc(t('baseCompareAria'))}">
    <div class="between"><h3>${t('baseCompareTitle')}</h3><span class="tag">${t('illustrative')}</span></div>
    <p class="sub">${t('baseCompareHelp')}</p>
    <div class="compareHeads">
      <button type="button" class="compareHead" data-act="site0" data-base="0" aria-pressed="${selected === 0 ? 'true' : 'false'}">${t(0)}</button>
      <button type="button" class="compareHead" data-act="site1" data-base="1" aria-pressed="${selected === 1 ? 'true' : 'false'}">${t(1)}</button>
    </div>
    ${metric('baseCompareRent', 'baseCompareLighter', money(yard.rent), money(hub.rent), compareBar(yard.rent, peakRent), compareBar(hub.rent, peakRent))}
    ${metric('baseCompareTime', 'baseCompareFaster', pairText(yard.time, t('min')), pairText(hub.time, t('min')), timeBars(yard), timeBars(hub))}
    ${metric('baseCompareCost', 'baseCompareCheaper', money(yard.cost[0]) + ' / ' + yard.cost[1], money(hub.cost[0]) + ' / ' + hub.cost[1], costBars(yard), costBars(hub))}
    ${metric('baseCompareNoise', 'baseCompareQuieter', pairText(yard.points, t('pts')), pairText(hub.points, t('pts')), noiseBars(yard), noiseBars(hub))}
    <p class="sub compareNoiseNote">${t('baseCompareNoiseNote')}</p>
  </section>`;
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
function setupShortcut(r) {
  if (r.site === null) return '';
  const next = t(r.why === null ? 'jumpReason' : 'reviewSetup');
  return btn('jumpReason', t(r.site) + ' · ' + next, 'setupShortcut');
}
function setup(r) {
  return `<div class="flow"><section class="hero"><div><b class="kicker">${t('base')}</b><h1 tabindex="-1">${t(r.k ? 'replayGoal' : 'goal')}</h1></div>${hero}<p class="intro">${t(r.k ? 'replayInfo' : 'intro')}</p></section>
  ${btn('practice', t('practice'), 'practiceLaunch', false, 'aria-haspopup="dialog"')}
  <div class="setupLinks">${btn('jumpForecast', t('forecast'))}${btn('jumpCompare', t('jumpCompare'))}${setupShortcut(r)}</div>
  ${cashflow()}
  ${r.k ? '' : challengeStrip('setup')}
  ${forecastCard()}
  <section class="flow"><h2>${t('pick')}</h2>
  <div class="sub fareNote">${t('fares')} · ${t('local')} ${money(E.fare[0])} · ${t('long')} ${money(E.fare[1])}<br>${t('rate')}${r.k ? ' + ' + t('points') : ''} · ${t('illustrative')}</div>
  <div class="pair">${E.sites.map((_, i) => siteCard(i, r.site, r.k)).join('')}</div>
  ${setupShortcut(r)}
  ${baseCompareStrip(r.site)}
  ${r.site === null ? '' : btn('jumpReason', t(r.why === null ? 'jumpReason' : 'reason'), 'jumpReason')}
  ${baseHelp()}
  <h2 id="prediction">${t('reason')}</h2><div class="reasons">${[0, 1, 2].map(i => choose('why', i, r.why, reason(i), '')).join('')}</div>
  <div class="baseDecision">
    ${r.site === null ? '' : `<strong>${t(r.site)} · ${t('baseCompareRent')} ${money(E.sites[r.site].rent)}</strong>`}
    ${r.site === null ? '' : `<div class="sub firstBudget">${fill('firstBudget', {
      cash: money(r.cash), rent: money(E.sites[r.site].rent), left: money(r.cash - E.sites[r.site].rent)
    })}</div>`}
    ${btn('jumpCompare', t(r.site === null ? 'jumpCompare' : 'changeBase'))}
    ${r.site === null || r.why === null ? '<div class="sub">' + t(r.site === null ? (r.why === null ? 'chooseBoth' : 'needBase') : 'needReason') + '</div>' : ''}
  </div>
  ${btn('open', t('open'), 'primary', r.site === null || r.why === null)}</section></div>`;
}
function bill(d, k) {
  return row(t('jobCost'), money(-d.cost)) + (k ? row(t('points'), d.points) + row(t('paid'), money(-d.transfer)) : '') +
    row(t('remaining'), money(d.left), 'rule') + row(t('fares'), '+' + money(d.revenue));
}
function timelineTickLabel(n) {
  return fill('timelineTick', {n});
}
function timeline(r) {
  const d = r.today, s = E.sites[r.site];
  const localW = d.q[0] * s.time[0] / 60 * 100, longW = d.q[1] * s.time[1] / 60 * 100;
  const used = d.time, free = 60 - used;
  const ticks = [0, 15, 30, 45, 60].map(n => `<span>${esc(timelineTickLabel(n))}</span>`).join('');
  return `<div class="timeline"><div class="meta"><span>${t('timeline')}</span><b>${used} / 60 ${t('usedOf')} · ${free} ${t('freeMin')}</b></div>
  <div class="track" role="img" aria-label="${t('timelineAria')}: ${used} / 60 ${t('min')}, ${free} ${t('freeMin')}">
    <i class="local" style="width:${localW}%"></i><i class="long" style="width:${longW}%"></i><i class="free"></i>
  </div>
  <div class="timelineTicks" id="timelineTicks" aria-hidden="true">${ticks}</div></div>`;
}
function r2PolicyBanner(r) {
  const active = !!(r && r.k);
  return `<p id="r2PolicyBanner" class="r2PolicyBanner" role="status"${active ? '' : ' hidden'}>${active ? esc(t('r2PolicyBanner')) : ''}</p>`;
}
function signedCash(n) {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + 'HK$' + Math.abs(n);
}
function econBadge(r, i) {
  const s = E.sites[r.site], cost = s.cost[i], noise = r.k ? s.points[i] : 0;
  const net = netOf(r.site, r.k, i), mins = s.time[i];
  const chips = [
    `<span class="econChip time" data-econ="time">${time(mins)}</span>`,
    `<span class="econChip cost" data-econ="cost">${t('jobRate')} ${money(cost)}</span>`
  ];
  if (r.k) chips.push(`<span class="econChip noise" data-econ="noise">${fill('econNoise', {fee: money(noise)})}</span>`);
  chips.push(`<span class="econChip net ${net < 0 ? 'loss' : ''}" data-econ="net">${fill('econNet', {net: signedCash(net)})}</span>`);
  chips.push(`<span class="econChip yield" data-econ="yield">${perMin(net, mins)}/${t('perMin')}</span>`);
  return `<div class="econ econStrip ${net < 0 ? 'loss' : ''}" data-round="${r.k ? 2 : 1}" data-lane="${i}" data-cost="${cost}" data-noise="${noise}" data-net="${net}" data-time="${mins}" aria-label="${t('econAria')}">${chips.join('')}</div>`;
}
function waterfall(r) {
  const d = r.today, tight = tightOf(d, r.site, r.k);
  const peak = Math.max(1, d.balance);
  const width = Math.max(0, Math.round(100 * d.left / peak));
  return `<div class="waterfall">
    <div class="step"><span>${t('opening')}</span><b>${money(d.opening)}</b></div>
    <div class="step"><span>− ${t('rent')}</span><b>${money(-d.rent)}</b></div>
    <div class="step"><span>− ${t('jobCost')}</span><b>${money(-d.cost)}</b></div>
    ${r.k ? `<div class="step"><span>− ${t('paid')}</span><b>${money(-d.transfer)}</b></div>` : ''}
    <div class="step buffer ${tight ? 'tight' : ''}"><span>${t('buffer')}</span><b>${money(d.left)}</b>${tight ? '<span class="tightNote">' + t('tightCash') + '</span>' : ''}</div>
    <div class="gauge ${tight ? 'tight' : ''}" role="img" aria-label="${t('liquidity')}: ${money(d.left)}"><i style="--w:${width}%"></i></div>
    <div class="step in"><span>+ ${t('incoming')}</span><b>+${money(d.revenue)}</b></div>
    <div class="step"><span>${t('projected')}</span><b>${money(d.closing)}</b></div>
    <div class="step result ${d.profit < 0 ? 'loss' : 'gain'}"><span>${t('hudNet')}</span><b>${money(d.profit)}</b></div>
  </div>`;
}
function job(r, i) {
  const d = r.today, s = E.sites[r.site], q = r.q[i], offer = d.offers[i], charge = s.cost[i] + (r.k ? s.points[i] : 0);
  const n = Math.min(offer - q, Math.floor((60 - d.time) / s.time[i]), Math.floor(d.left / charge));
  const why = [];
  if (d.time + s.time[i] > 60) why.push(time(d.time + s.time[i] - 60));
  if (charge > d.left) why.push(money(charge - d.left));
  const hint = q === offer ? t('available') : n ? n + ' ' + t('more') : t('limit') + ' ' + why.join(' + ');
  const noteId = i ? 'longerLimitNote' : 'localLimitNote';
  const described = !n ? 'hint' + i + ' ' + noteId : 'hint' + i;
  const step = sign => btn((sign > 0 ? 'plus' : 'minus') + i, sign > 0 ? '+' : '−', '', sign > 0 ? !n : !q, `aria-keyshortcuts="${sign > 0 ? '' : 'Shift+'}${i + 1}" aria-label="${t(sign > 0 ? 'add' : 'remove')} · ${label(i)}" aria-describedby="${sign > 0 ? described : 'hint' + i}"`);
  const maxed = maxLane(r, i)[i] === q;
  return `<section class="job"><div class="jobHead"><div><h2>${label(i)}</h2><small>${offer} ${t('offered')}</small></div>
  <div class="jobTools"><div class="controls">${step(-1)}<output aria-label="${label(i)}">${q}</output>${step(1)}</div>
  <div class="quick">${btn('max' + i, t('max'), '', maxed, `aria-label="${t('maxAria')} · ${label(i)}"`)}${btn('zero' + i, t('clear'), '', !q, `aria-label="${t('clearAria')} · ${label(i)}"`)}</div></div></div>
  ${econBadge(r, i)}
  <p class="sub fareLine">${t('fare')} ${money(E.fare[i])}${r.k ? ' · ' + t('fee') : ''}</p><div class="hint ${!n && q < offer ? 'blocked' : ''}" id="hint${i}" ${!n ? 'hidden' : ''}>${hint}</div>
  ${limitNote(r, i)}</section>`;
}
function planHud(r) {
  const d = r.today;
  return `<div class="planHud" role="status" aria-live="polite">
    <div><small>${t('hudCash')}</small><b>${money(d.left)}</b></div>
    <div><small>${t('hudMin')}</small><b>${60 - d.time}</b></div>
    <div><small>${t('hudNet')}</small><b class="${d.profit < 0 ? 'loss' : ''}">${money(d.profit)}</b></div>
  </div>`;
}
function clearPeer() { peerDraft = ''; peerView = null; peerOpen = false; peerCopyNote = ''; }
function tipSeen() { return get(seenTipKey) === '1'; }
function markTipSeen() { put(seenTipKey, '1'); }
function showStarterTip(r) {
  return !projectorOn && !tipSeen() && r && r.k === 0 && r.stage === 'plan' && r.days === 0;
}
function starterTip(r) {
  if (!showStarterTip(r)) return '';
  return `<aside id="starterTip" class="starterTip" role="note"><p>${esc(t('starterTip'))}</p>
    <button type="button" id="dismissStarterTip" data-act="dismissStarterTip" aria-label="${esc(t('dismissStarterTip'))}">×</button></aside>`;
}
function weekDayText(n, compact) {
  return fill(compact ? 'weekDayCompact' : 'weekDayWide', {n});
}
function weekStepper(r) {
  const played = Array.isArray(r.rows) ? r.rows.length : 0;
  const items = [0, 1, 2, 3, 4].map(i => {
    let stateName = 'upcoming';
    let tone = '';
    let delta = '';
    if (i < played) {
      stateName = 'done';
      const net = r.rows[i].profit;
      delta = cashDelta(net);
      tone = net < 0 ? 'down' : 'up';
    } else if (r.stop) {
      stateName = 'stopped';
    } else if (r.stage === 'plan' && i === r.days) {
      stateName = 'current';
    }
    const wide = weekDayText(i + 1, false), compact = weekDayText(i + 1, true);
    const aria = stateName === 'done' ? fill('weekDoneAria', {day: wide, delta})
      : stateName === 'current' ? fill('weekCurrentAria', {day: wide})
      : stateName === 'stopped' ? fill('weekStoppedAria', {day: wide})
      : fill('weekUpcomingAria', {day: wide});
    const current = stateName === 'current' ? ' aria-current="step"' : '';
    const toneAttr = tone ? ` data-tone="${tone}"` : '';
    const extra = stateName === 'done' ? `<b class="weekDelta">${esc(delta).replace('HK$', '<span class="weekCurrency">HK</span>$')}</b>`
      : stateName === 'stopped' ? `<b class="weekDelta">${esc(t('weekStopped'))}</b>` : '';
    const check = stateName === 'done' ? '<span class="weekCheck" aria-hidden="true">✓</span>' : '';
    return `<li data-state="${stateName}" data-day="${i + 1}"${toneAttr}${current} aria-label="${esc(aria)}">${check}<span class="weekWide">${esc(wide)}</span><span class="weekCompact">${esc(compact)}</span>${extra}</li>`;
  }).join('');
  return `<nav id="weekStepper" class="weekStepper" aria-label="${esc(t('weekStepperAria'))}"><ol>${items}</ol></nav>`;
}
function packRun(run, code) {
  const payload = {
    code,
    round: run.k ? 2 : 1,
    site: run.site,
    days: (run.jobs || []).map(q => [Number(q[0]), Number(q[1])])
  };
  const raw = JSON.stringify(payload);
  return 'OPRUN1.' + btoa(raw) + '.' + hash(raw);
}
function peerFail(key) {
  const err = Error(key);
  err.peerKey = key;
  throw err;
}
function validPeerDays(days) {
  return Array.isArray(days) && days.length >= 1 && days.length <= 5 && days.every(q =>
    Array.isArray(q) && q.length === 2 && q.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 100));
}
function finishPeerDays(state, site, days) {
  state = E.act(state, 'site', site);
  state = E.act(state, 'why', 0);
  state = E.act(state, 'open');
  for (const q of days) {
    const now = E.read(state).at(-1);
    if (now.stage !== 'plan') peerFail('peerBadToken');
    state = E.act(state, 'set', q);
    state = E.act(state, 'commit');
    state = E.act(state, 'next');
  }
  const end = E.read(state).at(-1);
  if (end.stage !== 'end') peerFail('peerIncomplete');
  return {state, run: end};
}
function replayPeer(payload) {
  if (!payload || typeof payload !== 'object') peerFail('peerBadToken');
  const code = payload.code, round = payload.round, site = payload.site, days = payload.days;
  if (typeof code !== 'string' || (round !== 1 && round !== 2) || (site !== 0 && site !== 1) || !validPeerDays(days)) peerFail('peerBadToken');
  let state = E.start(code);
  if (round === 2) {
    if (typeof Analytics === 'undefined' || typeof Analytics.solveOptimal !== 'function') peerFail('peerBadToken');
    const dummy = Analytics.solveOptimal(E, code, 0, 0);
    const opened = finishPeerDays(state, 0, dummy.schedule);
    state = E.act(opened.state, 'replay');
  }
  return {code, run: finishPeerDays(state, site, days).run};
}
function readPeerToken(raw) {
  const token = String(raw || '').trim();
  if (!token) peerFail('peerEmpty');
  if (token.length > 1800) peerFail('peerBadToken');
  if (token.startsWith('SAVE1.')) {
    let saved;
    try { saved = unpack(token); } catch { peerFail('peerBadToken'); }
    const runs = E.read(saved);
    const finished = runs.slice().reverse().find(run => run.stage === 'end');
    if (!finished) peerFail('peerIncomplete');
    return {code: saved.code, run: finished};
  }
  if (!token.startsWith('OPRUN1.')) peerFail('peerBadToken');
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'OPRUN1' || !parts[1] || !parts[2]) peerFail('peerBadToken');
  let rawJson;
  try { rawJson = atob(parts[1]); } catch { peerFail('peerBadToken'); }
  if (parts[2] !== hash(rawJson)) peerFail('peerBadToken');
  let payload;
  try { payload = JSON.parse(rawJson); } catch { peerFail('peerBadToken'); }
  try { return replayPeer(payload); }
  catch (err) { if (err && err.peerKey) throw err; peerFail('peerBadToken'); }
}
function peerSnapshot(run, code) {
  let report = null;
  try { report = Analytics.analyzeRun(E, code, run); } catch {}
  const badge = playstyleOf(run, report);
  const noise = report ? report.hypotheticalNoisePoints : noisePointsOf(run);
  return {
    code,
    round: run.k ? 2 : 1,
    site: run.site,
    cash: run.cash,
    flights: run.totals.served,
    noise,
    fee: run.k ? (run.totals.transfer || 0) : 0,
    stars: report ? report.efficiency.label : '☆☆☆',
    playstyle: badge ? playstyleName(badge.id) : t('playstyleSteady')
  };
}
function peerLead(youCash, peerCash) {
  const diff = youCash - peerCash;
  if (diff > 0) return {kind: 'ahead', text: fill('peerAhead', {cash: money(diff)})};
  if (diff < 0) return {kind: 'behind', text: fill('peerBehind', {cash: money(-diff)})};
  return {kind: 'tied', text: t('peerTied')};
}
function peerCompareResult(you, peer) {
  const lead = peerLead(you.cash, peer.cash);
  const mismatch = you.code !== peer.code || you.round !== peer.round;
  const cell = (label, a, b) => `<div>${esc(label)}</div><div>${a}</div><div>${b}</div>`;
  return `${mismatch ? '<p class="peerNotice" id="peerMismatch" role="status">' + esc(t('peerMismatch')) + '</p>' : ''}
    <div id="peerCompareResult" class="peerCompareResult">
      <div class="peerGrid">
        <b class="peerHead"></b><b class="peerHead">${esc(t('peerYou'))}</b><b class="peerHead">${esc(t('peerClassmate'))}</b>
        ${cell(t('peerBase'), esc(t(you.site)), esc(t(peer.site)))}
        ${cell(t('peerEndingCash'), esc(money(you.cash)), esc(money(peer.cash)))}
        ${cell(t('peerFlights'), String(you.flights), String(peer.flights))}
        ${cell(t('peerNoise'), String(you.noise), String(peer.noise))}
        ${cell(t('peerNoiseFee'), esc(money(you.fee)), esc(money(peer.fee)))}
        ${cell(t('peerStars'), esc(you.stars), esc(peer.stars))}
        ${cell(t('peerPlaystyle'), esc(you.playstyle), esc(peer.playstyle))}
      </div>
      <p class="peerDelta" data-lead="${lead.kind}" data-you="${you.cash}" data-peer="${peer.cash}">${esc(lead.text)}</p>
    </div>`;
}
function peerCompareCard(r) {
  const input = `<label for="peerTokenInput">${esc(t('peerTokenLabel'))}</label>
    <input id="peerTokenInput" type="text" maxlength="1800" autocomplete="off" spellcheck="false" placeholder="${esc(t('peerTokenPlaceholder'))}" value="${esc(peerDraft)}">`;
  let body = '';
  if (peerView?.error) body = `<p class="peerError" id="peerCompareError" role="status">${esc(t(peerView.error))}</p>`;
  else if (peerView?.run) body = peerCompareResult(peerSnapshot(r, state.code), peerSnapshot(peerView.run, peerView.code));
  return `<details id="peerCompare" class="card peerCompare"${peerOpen ? ' open' : ''}>
    <summary>${esc(t('peerCompare'))}</summary>
    <p class="sub peerHelp">${esc(t('peerCompareHelp'))}</p>
    <div class="peerActions">${btn('copyRunToken', t('copyRunToken'), 'wide copyBtn', false, 'id="copyRunTokenBtn"')}</div>
    <p id="peerCopyStatus" class="copyStatus" role="status" aria-live="polite">${esc(peerCopyNote)}</p>
    <div class="peerTokenRow">${input}
      <div class="peerActions">${btn('peerCompare', t('peerCompareBtn'), 'primary', false, 'id="peerCompareBtn"')}${btn('peerClear', t('peerClearBtn'), '', false, 'id="peerClearBtn"')}</div>
    </div>
    ${body}
  </details>`;
}
function rentWarning(r) {
  const d = r.today;
  if (r.days >= 4 || d.closing >= d.rent) return '';
  return `<div class="readyBar short" id="rentWarning" role="status">${fill('planRentGap', {
    open: money(d.closing), gap: money(d.rent - d.closing), rent: money(d.rent)
  })}</div>`;
}
function board(r) {
  const d = r.today, mood = moodOf(d.offers), queued = d.served > 0;
  const warning = rentWarning(r);
  return `<div class="flow">${weekStepper(r)}${r2PolicyBanner(r)}${planHud(r)}<div class="planning"><section class="night"><span class="kicker">${t(r.site)} · ${day(r.days + 1)} / 5</span><h1 tabindex="-1">${t('orders')}</h1>
  <div class="mood" data-mood="${mood}">${t('mood')} · ${moodLabel(mood)}</div>
  <div class="days" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => '<i class="' + (i < r.days ? 'past' : i === r.days ? 'today' : '') + '"></i>').join('')}</div>
  <div class="metrics">${metric('time', time(60 - d.time))}${metric('afterRent', money(d.balance))}</div>
  <small>${t('opening')} ${money(d.opening)} − ${t('rent')} ${money(d.rent)}</small></section>${harbour(r.site, d.q, false, r.k, r.days + 1, mood)}</div>
  ${starterTip(r)}
  ${coachCard(r)}
  <div class="board flow"><div class="card"><div class="between orderHeading"><h2>${t('orders')}</h2>
    ${previousEdit?.after === state ? btn('undoOrders', t('undoOrders'), 'clearDay') : ''}
    ${queued ? btn('clearDay', t('clearDay'), 'clearDay', false, `aria-label="${t('clearDayAria')}"`) : ''}</div>
  ${timeline(r)}${dispatchPresets(r)}${job(r, 0) + job(r, 1)}<p class="sub keysHint">${t('keysHint')}</p></div>
  <div class="card flow"><h2>${t('cashflowLive')}</h2>${r.k ? '<small>' + t('pointsRule') + '</small>' : ''}${waterfall(r)}
  <div class="sub">${t('expire')}</div>${warning}
  ${btn('commit', t(d.served ? 'settle' : 'zero'), 'primary', false, warning ? 'aria-describedby="rentWarning"' : '')}</div></div></div>`;
}
function meter(labelText, value, peak) {
  const width = peak > 0 ? Math.round(100 * value / peak) : 0;
  return `<div class="meter"><div class="meta"><span>${labelText}</span><b>${value} / ${peak}</b></div><div class="barTrack" aria-hidden="true"><i style="--w:${width}%"></i></div></div>`;
}
function lines(d, k) {
  return row(t('local') + ' · ' + t('served'), d.q[0] + ' / ' + d.offers[0]) + row(t('long') + ' · ' + t('served'), d.q[1] + ' / ' + d.offers[1]) + row(t('missed'), d.missed) + row(t('used'), d.time + ' / 60') +
    row(t('opening'), money(d.opening), 'rule') + row(t('rent'), money(-d.rent)) + row(t('afterRent'), money(d.balance)) + bill(d, k) + row(t('closing'), money(d.closing), 'rule') +
    row(t('contribution'), money(d.revenue - d.spend)) + profit('net', d.profit);
}
function cashDelta(n) {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + 'HK$' + Math.abs(n);
}
function tomorrowReady(r, d) {
  if (r.days >= 5) return '';
  const rent = E.sites[r.site].rent;
  const open = d.closing;
  const spare = open - rent;
  const kind = open < rent ? 'short' : spare < 60 ? 'tight' : 'ok';
  const note = kind === 'short' ? fill('tomorrowShort', {open: money(open), rent: money(rent), gap: money(-spare)}) : fill('tomorrowSpare', {open: money(open), rent: money(rent), spare: money(spare)});
  const width = Math.max(0, Math.min(100, Math.round(100 * Math.max(0, spare) / Math.max(rent, 60))));
  return `<div class="readyBar ${kind}" data-kind="${kind}" data-open="${open}" data-rent="${rent}" data-spare="${spare}">
    <div class="meta"><span>${t('tomorrowReady')}</span><b>${kind === 'ok' ? money(spare) : kind === 'tight' ? t('tightCash') : t('stop')}</b></div>
    <p>${note}</p>
    <div class="readyTrack" aria-hidden="true"><i style="--w:${width}%"></i></div>
  </div>`;
}
function slip(r) {
  const d = r.rows.at(-1), kind = bottleneckOf(d, r.site, r.k);
  const delta = d.closing - d.opening;
  return `<div class="ticket flow">${weekStepper(r)}${r2PolicyBanner(r)}<div><span class="kicker">${fill('dayOf', {n: r.days})} · ${t(r.site)}</span><h1 tabindex="-1">${t('slip')}</h1>
  <div class="slipPulse">
    <div class="heroPill ${d.profit < 0 ? 'loss' : ''}">${t('net')} · ${money(d.profit)}</div>
    <div class="cashDelta ${delta < 0 ? 'loss' : ''}" data-delta="${delta}"><small>${t('cashChange')}</small><b>${money(d.opening)} → ${money(d.closing)}</b></div>
  </div>
  ${tomorrowReady(r, d)}
  <div class="bottleneck" data-kind="${kind}">${t('bottleneck')} · ${bottleneckLabel(kind)}</div>
  <div class="meters">${meter(t('timeUsed'), d.time, 60)}${meter(t('ordersServed'), d.served, d.offers[0] + d.offers[1])}</div></div>
  <div>${lines(d, r.k)}${coachReflect(r, d)}</div>${btn('next', t(r.days === 5 || r.stop ? 'finish' : 'next'), 'primary')}</div>`;
}
function historyPanel(r) {
  return `<div class="card"><h2>${t('history')} · ${t(r.k ? 'second' : 'first')}</h2>${r.rows.map((d, i) => `<details><summary>${day(i + 1)} · ${money(d.profit)}</summary>${lines(d, r.k)}</details>`).join('')}</div>`;
}
function fill(key, values) {
  return t(key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
function chartLabels() {
  return {
    trajectory: t('trajectoryTitle'),
    dailyProfit: t('dailyProfitTitle'),
    comparison: t('counterfactual'),
    start: t('chartStart'),
    day: t('day'),
    suffix: t('suffix'),
    baseline: t('chartBaseline'),
    compensation: t('chartCompensation'),
    breakEven: t('chartBreakEven'),
    rentFloor: t('chartRent'),
    realized: t('chartRealized'),
    optimalYours: t('chartOptimal'),
    optimalOther: t('chartOther'),
    unplayed: t('chartUnplayed'),
    inspectDay: t('chartInspectDay')
  };
}
function analyzeSafe(run) {
  try { return Analytics.analyzeRun(E, state.code, run); }
  catch { return null; }
}
function compareSafe(replay) {
  try { return Analytics.compareBases(E, state.code, replay); }
  catch { return null; }
}
function chartSafe(draw) {
  try {
    const svg = draw();
    return typeof svg === 'string' && svg.startsWith('<svg') && !/NaN|Infinity|undefined/.test(svg) ? svg : '<p class="sub">' + t('chartUnavailable') + '</p>';
  } catch { return '<p class="sub">' + t('chartUnavailable') + '</p>'; }
}
function takeawayOf(report) {
  if (!report) return t('takeawayMix');
  if (report.stop) return t('takeawayStop');
  if (report.efficiency.stars === 3) return t('takeawayStrong');
  const kinds = report.dayInsights.map(day => day.bottleneck);
  const cash = kinds.filter(kind => kind === 'cash').length;
  const time = kinds.filter(kind => kind === 'time' || kind === 'full').length;
  const demand = kinds.filter(kind => kind === 'demand').length;
  if (cash && cash >= time && cash >= demand) return t('takeawayCash');
  if (time && time >= demand) return t('takeawayTime');
  if (demand) return t('takeawayDemand');
  return t('takeawayMix');
}
function winnerName(winner) {
  return winner === 'tie' ? t('bothBases') : t(winner);
}
function insightOf(run, comparison) {
  if (!comparison) return t('insightTie');
  const yours = run.site === 0 ? comparison.yard : comparison.hub;
  const other = run.site === 0 ? comparison.hub : comparison.yard;
  if (run.k && comparison.flipped) {
    const from = winnerName(comparison.baselineWinner), to = winnerName(comparison.winner);
    return fill(comparison.baselineWinner === 'tie' || comparison.winner === 'tie' ? 'insightFlipTie' : 'insightFlip', {from, to});
  }
  if (other.profit > yours.profit) return fill('insightOther', {yours: t(run.site), other: t(1 - run.site), gap: money(other.profit - yours.profit)});
  if (other.profit < yours.profit) return fill('insightYours', {yours: t(run.site), other: t(1 - run.site), gap: money(yours.profit - other.profit)});
  return t('insightTie');
}
function playstyleOf(run, report) {
  try {
    if (typeof Analytics === 'undefined' || typeof Analytics.playstyleBadge !== 'function') return null;
    return Analytics.playstyleBadge(run, report ? report.optimal : null);
  } catch { return null; }
}
function playstyleName(id) {
  return t({
    optimal: 'playstyleOptimal',
    clock: 'playstyleClock',
    quiet: 'playstyleQuiet',
    cash: 'playstyleCash',
    volume: 'playstyleVolume',
    steady: 'playstyleSteady'
  }[id] || 'playstyleSteady');
}
function playstyleWhy(id) {
  return t({
    optimal: 'playstyleWhyOptimal',
    clock: 'playstyleWhyClock',
    quiet: 'playstyleWhyQuiet',
    cash: 'playstyleWhyCash',
    volume: 'playstyleWhyVolume',
    steady: 'playstyleWhySteady'
  }[id] || 'playstyleWhySteady');
}
function playstyleCard(badge) {
  if (!badge) return '';
  return `<div class="playstyle" data-playstyle="${esc(badge.id)}"><small>${t('playstyle')}</small>
    <div class="playstylePill">${esc(playstyleName(badge.id))}</div>
    <p>${esc(playstyleWhy(badge.id))}</p></div>`;
}
function classroomSummary(runs) {
  const current = runs.at(-1), first = runs[0], report = analyzeSafe(current);
  const comparison = compareSafe(current.k);
  const other = comparison ? (current.site === 0 ? comparison.hub : comparison.yard) : null;
  const noise = report ? report.hypotheticalNoisePoints : current.totals.points;
  const badge = playstyleOf(current, report);
  const linesOut = [
    t('brand') + ' · ' + t('classSummary'),
    t('summaryScenario') + ': ' + state.code,
    t('yourBase') + ': ' + t(current.site),
    t('summaryRound1') + ': ' + money(first.profit) + ' · ' + t(first.site)
  ];
  if (runs.length > 1) linesOut.push(t('summaryRound2') + ': ' + money(current.profit) + ' · ' + t(current.site));
  if (badge) linesOut.push(t('summaryPlaystyle') + ': ' + playstyleName(badge.id));
  if (report) {
    linesOut.push(t('summaryEfficiency') + ': ' + report.efficiency.label + ' ' + Math.round(report.efficiency.percent) + '% · ' + t('gapOptimal') + ' ' + money(report.efficiency.gap));
  }
  if (other) linesOut.push(t('summaryOther') + ': ' + t(1 - current.site) + ' ' + money(other.profit));
  linesOut.push(t('noisePoints') + ': ' + noise);
  if (current.stop) linesOut.push(t('earlyCashOut') + ': ' + current.days + ' / 5');
  const challenge = challengeOf(state.code);
  if (challenge) linesOut.push(t('classQuestion') + ': ' + challenge.question);
  return linesOut.join('\n');
}
function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}
function csvRoundOf(run) {
  return run && (run.k === 1 || run.round === 2) ? 2 : 1;
}
function csvBottleneck(run, row, index, report) {
  const insight = report?.dayInsights?.[index];
  if (insight) return bottleneckLabel(insight.bottleneck === 'stopped' ? 'cash' : insight.bottleneck);
  return bottleneckLabel(bottleneckOf(row, run.site, csvRoundOf(run) === 2 ? 1 : 0));
}
function csvNoisePoints(run, row) {
  if (Number.isFinite(row?.points) && csvRoundOf(run) === 2) return Number(row.points);
  const pts = E.sites[run.site === 1 ? 1 : 0].points;
  const q = row?.q || [0, 0];
  return (Number(q[0]) || 0) * pts[0] + (Number(q[1]) || 0) * pts[1];
}
function csvSpecFromRun(run, meta = {}) {
  const report = meta.report !== undefined ? meta.report : analyzeSafe(run);
  const badge = meta.playstyle !== undefined ? meta.playstyle : playstyleOf(run, report);
  const stars = meta.stars || (report ? report.efficiency.label : '');
  const optimalEnd = meta.optimalEndCash != null ? meta.optimalEndCash : (report ? report.optimal.closing : '');
  const playstyle = meta.playstyleName || (badge ? playstyleName(badge.id) : '');
  const rows = (run.rows || []).map((row, i) => ({
    round: csvRoundOf(run),
    code: meta.code || state?.code || '',
    base: meta.base || t(run.site),
    day: i + 1,
    localOrders: row.offers[0],
    longerOrders: row.offers[1],
    localFlown: row.q[0],
    longerFlown: row.q[1],
    rent: row.rent,
    opsCost: row.cost,
    noisePoints: csvNoisePoints(run, row),
    noiseFee: row.transfer || 0,
    fares: row.revenue,
    endCash: row.closing,
    bottleneck: csvBottleneck(run, row, i, report),
    optimalEndCash: optimalEnd,
    stars,
    playstyle
  }));
  const sum = key => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
  return {
    rows,
    summary: {
      round: csvRoundOf(run),
      code: meta.code || state?.code || '',
      base: meta.base || t(run.site),
      day: meta.summaryLabel || t('csvSummary'),
      localOrders: sum('localOrders'),
      longerOrders: sum('longerOrders'),
      localFlown: sum('localFlown'),
      longerFlown: sum('longerFlown'),
      rent: sum('rent'),
      opsCost: sum('opsCost'),
      noisePoints: sum('noisePoints'),
      noiseFee: sum('noiseFee'),
      fares: sum('fares'),
      endCash: run.cash,
      bottleneck: run.stop ? t('earlyCashOut') : '',
      optimalEndCash: optimalEnd,
      stars,
      playstyle
    }
  };
}
function buildRunCsv(spec) {
  const header = ['Round', 'ScenarioCode', 'Base', 'Day', 'LocalOrders', 'LongerOrders', 'LocalFlown', 'LongerFlown', 'RentHKD', 'OpsCostHKD', 'NoisePoints', 'NoiseFeeHKD', 'FaresHKD', 'EndCashHKD', 'Bottleneck', 'OptimalEndCashHKD', 'Stars', 'PlaystyleBadge'];
  const line = row => [
    row.round, row.code, row.base, row.day, row.localOrders, row.longerOrders, row.localFlown, row.longerFlown,
    row.rent, row.opsCost, row.noisePoints, row.noiseFee, row.fares, row.endCash, row.bottleneck,
    row.optimalEndCash, row.stars, row.playstyle
  ].map(csvEscape).join(',');
  const days = Array.isArray(spec?.rows) ? spec.rows : [];
  const body = days.map(line);
  if (spec?.summary) body.push(line(spec.summary));
  return '\uFEFF' + [header.map(csvEscape).join(',')].concat(body).join('\r\n') + '\r\n';
}
function csvFileName(code, round) {
  const token = typeof code === 'string' && /^OP1-(?:[QMB]-[0-9A-F]{8}|M-CLASS)$/.test(code) ? code : 'custom';
  return 'operator-' + token + '-r' + (round === 2 ? 2 : 1) + '.csv';
}
function csvDataUrl(csv) {
  return 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
}
function csvExportLink(run) {
  const csv = buildRunCsv(csvSpecFromRun(run));
  const name = csvFileName(state?.code, csvRoundOf(run));
  return `<a id="exportCsvBtn" class="wide copyBtn exportCsvBtn" download="${esc(name)}" href="${esc(csvDataUrl(csv))}">${t('exportCsv')}</a>`;
}
function optimalCashOnDay(run, dayNum) {
  try {
    const best = bestDaysOf(run);
    const row = best.days[dayNum - 1];
    return row && !row.closed ? row.closing : null;
  } catch { return null; }
}
function chartReadoutHtml(run, dayNum) {
  const n = Number(dayNum);
  const row = run?.rows?.[n - 1];
  if (!row) {
    if (n >= 1) return `<p>${fill('chartDayUnplayed', {day: day(n)})}</p>`;
    return `<p>${t('chartReadoutPrompt')}</p>`;
  }
  const report = analyzeSafe(run);
  const limit = csvBottleneck(run, row, n - 1, report);
  const optimal = optimalCashOnDay(run, n);
  const gap = optimal == null ? null : optimal - row.closing;
  return `<p><b>${fill('chartDayCash', {day: day(n), start: money(row.opening), end: money(row.closing)})}</b></p>
    <p>${fill('chartDayFlights', {local: row.q[0], long: row.q[1]})} · ${t('bottleneck')} ${esc(limit)}</p>
    <p>${fill('chartDayMoney', {fares: money(row.revenue), cost: money(row.cost), fee: money(row.transfer || 0)})}</p>
    ${optimal == null ? '' : `<p>${fill('chartDayOptimal', {cash: money(optimal), gap: money(gap)})}</p>`}`;
}
let chartInspectDay = 0;
function defaultChartDay(run) {
  return run?.rows?.length ? run.rows.length : 0;
}
function paintChartInspect(run, dayNum) {
  const n = Number(dayNum) || defaultChartDay(run);
  chartInspectDay = n;
  const readout = $('chartReadout');
  if (readout) readout.innerHTML = chartReadoutHtml(run, n);
  document.querySelectorAll('.chartTrajectory [data-day]').forEach(node => {
    const on = Number(node.getAttribute('data-day')) === n;
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
    node.classList.toggle('is-active', on);
  });
  document.querySelectorAll('.logTable tbody tr[data-day]').forEach(row => {
    const on = Number(row.getAttribute('data-day')) === n;
    if (on) row.setAttribute('data-highlighted', 'true');
    else row.removeAttribute('data-highlighted');
  });
}
function bindChartInspect(run) {
  const card = document.querySelector('.chartTrajectory');
  if (!card || !run) return;
  const pickDay = node => {
    const n = Number(node?.getAttribute('data-day'));
    if (n >= 1) paintChartInspect(run, n);
  };
  card.querySelectorAll('[data-day]').forEach(node => {
    node.addEventListener('mouseenter', () => pickDay(node));
    node.addEventListener('focus', () => pickDay(node));
    node.addEventListener('click', () => pickDay(node));
    node.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        pickDay(node);
      }
    });
  });
  paintChartInspect(run, chartInspectDay || defaultChartDay(run));
}
function dayLog(run, report) {
  const rows = run.rows.map((d, i) => {
    const insight = report?.dayInsights[i];
    const limit = insight ? bottleneckLabel(insight.bottleneck === 'stopped' ? 'cash' : insight.bottleneck) : '—';
    return `<tr data-day="${i + 1}"><th scope="row">${day(i + 1)}</th><td data-label="${t('local')}">${d.q[0]} / ${d.offers[0]}</td><td data-label="${t('long')}">${d.q[1]} / ${d.offers[1]}</td><td data-label="${t('net')}">${money(d.profit)}</td><td data-label="${t('closing')}">${money(d.closing)}</td><td data-label="${t('logLimit')}">${limit}</td></tr>`;
  }).join('');
  const dayHead = t('suffix') ? t('daysDone') : t('day');
  return `<div class="card logCard"><h2>${t('dayLog')} · ${t(run.k ? 'second' : 'first')}</h2>
  <table class="logTable"><thead><tr><th>${dayHead}</th><th>${t('local')}</th><th>${t('long')}</th><th>${t('net')}</th><th>${t('closing')}</th><th>${t('logLimit')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function mixLabel(q) {
  return q[0] + ' / ' + q[1];
}
function bestDaysOf(run) {
  const replay = run.k === 1 ? 1 : 0;
  const optimal = Analytics.solveOptimal(E, state.code, run.site, replay);
  const deck = Array.from(E.cards(state.code), pair => [Number(pair[0]), Number(pair[1])]);
  let cash = 260;
  const days = [];
  for (let i = 0; i < 5; i++) {
    const offers = deck[i];
    if (cash < E.sites[run.site].rent) {
      days.push({day: i + 1, offers, closed: true, q: null, profit: 0, closing: cash});
      continue;
    }
    const q = (optimal.schedule[i] || [0, 0]).slice();
    const quote = E.quote(run.site, replay, cash, offers, q);
    days.push({
      day: i + 1,
      offers,
      closed: !quote.valid,
      q: quote.valid ? q : null,
      profit: quote.valid ? quote.profit : 0,
      closing: quote.valid ? quote.closing : cash
    });
    if (quote.valid) cash = quote.closing;
  }
  return {optimal, days};
}
function replayCompare(run) {
  let best;
  try { best = bestDaysOf(run); }
  catch { return ''; }
  // Closed days add no profit. Pick the first maximum before rendering either layout.
  const gaps = best.days.map((opt, i) => opt.profit - (run.rows[i]?.profit ?? 0));
  const maxGap = Math.max(...gaps);
  const maxDay = gaps.indexOf(maxGap) + 1;
  const matched = !run.stop && gaps.every(gap => gap === 0);
  const cards = [];
  const rows = [];
  for (let i = 0; i < 5; i++) {
    const yours = run.rows[i] || null;
    const opt = best.days[i];
    const yourNet = yours ? yours.profit : null;
    const bestNet = opt.closed ? null : opt.profit;
    const gap = gaps[i];
    const yourMix = yours ? mixLabel(yours.q) : t('notPlayedDay');
    const bestMix = opt.q ? mixLabel(opt.q) : t('notPlayedDay');
    const yourCash = yours ? money(yours.closing) : '—';
    const bestCash = opt.closed ? '—' : money(opt.closing);
    const gapText = yourNet == null && bestNet == null ? '—' : money(gap);
    const highlight = i + 1 === maxDay && maxGap > 0 ? ' gapDay' : '';
    rows.push(`<tr class="${highlight.trim()}"><th scope="row">${day(i + 1)}</th>
      <td data-label="${t('availableOrders')}">${mixLabel(opt.offers)}</td>
      <td data-label="${t('yourDispatch')}">${yourMix}<small>${yourNet == null ? t('notPlayedDay') : money(yourNet) + ' · ' + yourCash}</small></td>
      <td data-label="${t('bestPlay')}">${bestMix}<small>${bestNet == null ? t('notPlayedDay') : money(bestNet) + ' · ' + bestCash}</small></td>
      <td data-label="${t('gap')}">${gapText}${highlight ? '<small class="gapFlag">' + t('largestProfitGap') + '</small>' : ''}</td></tr>`);
    cards.push(`<article class="replayCard${highlight}" data-day="${i + 1}">
      <div class="replayHead"><b>${day(i + 1)}</b><span>${t('availableOrders')} · ${mixLabel(opt.offers)}</span></div>
      <div><small>${t('yourDispatch')}</small><strong>${yourMix}</strong><span>${yourNet == null ? t('notPlayedDay') : money(yourNet) + ' · ' + t('endingCash') + ' ' + yourCash}</span></div>
      <div><small>${t('bestPlay')}</small><strong>${bestMix}</strong><span>${bestNet == null ? t('notPlayedDay') : money(bestNet) + ' · ' + t('endingCash') + ' ' + bestCash}</span></div>
      <div class="gapLine"><small class="${highlight ? 'gapFlag' : ''}">${t(highlight ? 'largestProfitGap' : 'gap')}</small><b>${gapText}</b></div>
    </article>`);
  }
  const insight = matched ? t('matchedBest') : [
    run.stop ? t('cashOutGap') : '',
    maxGap > 0 ? fill('largestGap', {day: day(maxDay), gap: money(maxGap)}) : ''
  ].filter(Boolean).join(' ');
  return `<details class="replayCompare card">
    <summary>${t('comparePlay')}</summary>
    <p class="sub">${t('comparePlayHelp')}</p>
    <p class="replayInsight ${matched ? 'matched' : ''}">${insight}</p>
    <div class="replayDesktop"><table class="replayTable">
      <thead><tr><th>${t('suffix') ? t('daysDone') : t('day')}</th><th>${t('availableOrders')}</th><th>${t('yourDispatch')}</th><th>${t('bestPlay')}</th><th>${t('gap')}</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table></div>
    <div class="replayMobile">${cards.join('')}</div>
  </details>`;
}
function noisePointsOf(run) {
  const report = analyzeSafe(run);
  if (report) return report.hypotheticalNoisePoints;
  const pts = E.sites[run.site].points;
  return (run.rows || []).reduce((sum, row) => sum + row.q[0] * pts[0] + row.q[1] * pts[1], 0);
}
function finishedRounds(runs) {
  return runs.length > 1 && runs[0].stage === 'end' && runs[1].stage === 'end' ? [runs[0], runs[1]] : null;
}
function policyTakeaway(r1, r2) {
  const n1 = noisePointsOf(r1), n2 = noisePointsOf(r2);
  if (r1.site !== r2.site) {
    const key = n2 < n1 ? 'policyTakeawaySwitchCut' : n2 > n1 ? 'policyTakeawaySwitchRise' : 'policyTakeawaySwitch';
    return fill(key, {from: t(r1.site), to: t(r2.site), n1, n2, c1: money(r1.cash), c2: money(r2.cash)});
  }
  return fill('policyTakeawayStay', {
    base: t(r1.site), fee: money(r2.totals.transfer),
    c1: money(r1.cash), c2: money(r2.cash),
    f1: r1.totals.served, f2: r2.totals.served
  });
}
function policyCompareCard(runs) {
  const pair = finishedRounds(runs);
  if (!pair) return '';
  const [r1, r2] = pair;
  const n1 = noisePointsOf(r1);
  return `<section class="card policyCompare" id="policyCompare">
    <div class="between"><h2>${t('policyCompareTitle')}</h2><span class="tag">${t('illustrative')}</span></div>
    <p class="sub">${t('policyCompareHelp')}</p>
    <div class="policyCompareGrid">
      <article class="policyRound" data-round="1" data-site="${r1.site}">
        <h3>${t('round1Baseline')}</h3>
        ${row(t('yourBase'), t(r1.site))}
        ${row(t('closingCash'), money(r1.cash))}
        ${row(t('totalFlights'), String(r1.totals.served))}
        ${row(t('noisePoints'), fill('noisePts', {n: n1}))}
      </article>
      <article class="policyRound" data-round="2" data-site="${r2.site}">
        <h3>${t('round2Compensation')}</h3>
        ${row(t('yourBase'), t(r2.site))}
        ${row(t('closingCash'), money(r2.cash))}
        ${row(t('totalFlights'), String(r2.totals.served))}
        ${row(t('noiseFeesPaid'), money(r2.totals.transfer))}
      </article>
    </div>
    <p class="policyTakeaway" id="policyTakeaway">${policyTakeaway(r1, r2)}</p>
  </section>`;
}
function starIcons(label) {
  return [...String(label || '')].map((ch, i) => ch === '★'
    ? `<span class="starPop" style="--i:${i}">★</span>`
    : `<span>${ch}</span>`).join('');
}
function instructorKeyCard() {
  const code = previewCode();
  if (!code) return '';
  let body = `<p class="sub">${t('instructorUnavailable')}</p>`;
  try {
    const deck = Array.from(E.cards(code), pair => [Number(pair[0]), Number(pair[1])]);
    const r1Yard = Analytics.solveOptimal(E, code, 0, 0);
    const r1Hub = Analytics.solveOptimal(E, code, 1, 0);
    const r2Yard = Analytics.solveOptimal(E, code, 0, 1);
    const r2Hub = Analytics.solveOptimal(E, code, 1, 1);
    const comparison = Analytics.compareBases(E, code, 1);
    const days = deck.map((offers, i) => `<li>${fill('instructorDay', {n: i + 1, local: offers[0], long: offers[1]})}</li>`).join('');
    const badge = comparison.flipped
      ? `<p class="flipBadge" id="baseFlipBadge">${t('instructorFlip')}</p>`
      : `<p class="stayBadge">${comparison.winner === 'tie' ? t('instructorStayTie') : fill('instructorStay', {base: t(comparison.winner)})}</p>`;
    body = `<p class="sub">${t('instructorHelp')}</p>
      <p><b>${t('instructorDeck')}</b> · ${esc(code)}</p>
      <ol class="instructorDeck">${days}</ol>
      <div class="instructorCash">
        <p>${t('instructorR1')}: ${t(0)} ${money(r1Yard.closing)} · ${t(1)} ${money(r1Hub.closing)}</p>
        <p>${t('instructorR2')}: ${t(0)} ${money(r2Yard.closing)} · ${t(1)} ${money(r2Hub.closing)}</p>
      </div>
      ${badge}`;
  } catch {}
  return `<details id="instructorKey" class="instructorKey"><summary>${t('instructorKey')}</summary>${body}</details>`;
}
function rollCodeGroup() {
  const demand = ['Q', 'M', 'B'].includes(rollDemand) ? rollDemand : 'M';
  return `<div id="rollCodeGroup" class="rollCodeGroup">
    <p class="rollTitle">${t('rollScenario')}</p>
    <div class="rollRow">
      <label for="rollDemandSelect">${t('rollDemand')}</label>
      <select id="rollDemandSelect" aria-label="${esc(t('rollDemandAria'))}">
        <option value="Q"${demand === 'Q' ? ' selected' : ''}>${t('Q')} · Q</option>
        <option value="M"${demand === 'M' ? ' selected' : ''}>${t('normal')} · M</option>
        <option value="B"${demand === 'B' ? ' selected' : ''}>${t('B')} · B</option>
      </select>
      ${btn('rollCode', t('rollCode'), '', false, 'id="rollCodeBtn"')}
    </div>
  </div>`;
}
function refreshRolledPreview() {
  if ($('scenario') && rolledCode) $('scenario').value = rolledCode;
  if ($('classLink')) $('classLink').value = classShareUrl();
  const key = $('instructorKey');
  if (!key) return;
  const open = key.open;
  const holder = document.createElement('div');
  holder.innerHTML = instructorKeyCard();
  const next = holder.firstElementChild;
  if (!next) return;
  key.replaceWith(next);
  if (open) next.open = true;
}
function rollFreshCode() {
  rollDemand = $('rollDemandSelect')?.value || rollDemand || 'M';
  rolledCode = randomScenarioCode(rollDemand);
  refreshRolledPreview();
  announce(t('rollCodeReady') + ' · ' + rolledCode);
}
function keysLegend() {
  return `<footer class="keysLegend" id="keysLegend">
    <h3>${t('keysLegend')}</h3>
    <ul>
      <li><kbd>1</kbd> / <kbd>2</kbd> <span>${t('keysAdd')}</span></li>
      <li><kbd>Shift</kbd>+<kbd>1</kbd> / <kbd>Shift</kbd>+<kbd>2</kbd> <span>${t('keysRemove')}</span></li>
      <li><kbd>Esc</kbd> <span>${t('keysClose')}</span></li>
    </ul>
  </footer>`;
}
let cashAnim = 0;
function snapHeroCash(node) {
  if (!node) return;
  const final = Number(node.dataset.finalCash);
  if (Number.isFinite(final)) node.textContent = money(final);
}
function paintResultsMotion() {
  cancelAnimationFrame(cashAnim);
  const node = $('heroCash');
  if (!node) return;
  const final = Number(node.dataset.finalCash);
  snapHeroCash(node);
  const allow = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (!allow || document.hidden || !Number.isFinite(final)) return;
  const start = performance.now(), from = 0, dur = 380;
  const ease = u => 1 - Math.pow(1 - u, 3);
  node.textContent = money(from);
  function frame(now) {
    const u = Math.max(0, Math.min(1, (now - start) / dur));
    node.textContent = money(u >= 1 ? final : Math.round(from + (final - from) * ease(u)));
    if (u < 1) cashAnim = requestAnimationFrame(frame);
    else snapHeroCash(node);
  }
  cashAnim = requestAnimationFrame(frame);
}
function result(r, runs) {
  const a = r.totals, report = analyzeSafe(r), comparison = compareSafe(r.k);
  const labels = chartLabels();
  const overlay = r.k && runs.length > 1 ? [runs[0], runs[1]] : [r];
  const yoursOptimal = report ? report.optimal.profit : r.profit;
  const otherOptimal = comparison ? (r.site === 0 ? comparison.hub.profit : comparison.yard.profit) : r.profit;
  const stars = report ? report.efficiency.label : '☆☆☆';
  const pct = report ? Math.round(report.efficiency.percent) : 0;
  const gap = report ? report.efficiency.gap : 0;
  const noise = report ? report.hypotheticalNoisePoints : a.points;
  const fee = report ? report.hypotheticalNoiseFee : noise;
  const celebrate = Boolean(report && (report.efficiency.stars === 3 || (r.profit > 0 && report.efficiency.percent >= 95)));
  const challenge = challengeOf(state.code);
  const personalBest = notePersonalBest(r, report);
  const badge = playstyleOf(r, report);
  const otherBase = 1 - r.site;
  return `<div class="results flow">${weekStepper(r)}<section class="night heroCard${celebrate ? ' celebrate' : ''}"><span class="kicker">${t(r.site)} · ${state.code}</span><h1 tabindex="-1">${r.stop ? day(r.days + 1) + ' · ' + t('stop') : t('done')}</h1>
  ${personalBest ? '<p class="bestBadge" role="status">' + t('newBest') + '</p>' : ''}
  ${r.stop ? '<p class="cashOut">' + t('earlyCashOut') + ' · ' + t('stopText') + ' ' + money(r.cash) + ' &lt; ' + money(E.sites[r.site].rent) + '</p>' : ''}
  <div class="metrics metrics4">${metric('profit', money(r.profit))}<div><small>${t('cash')}</small><strong id="heroCash" data-final-cash="${r.cash}">${money(r.cash)}</strong></div>${metric('daysDone', r.days + ' / 5')}${metric('efficiency', stars)}</div>
  <div class="efficiency" aria-label="${t('efficiencyAria')}">
    <div class="stars" aria-hidden="true">${starIcons(stars)}</div>
    <p><b>${pct}%</b> ${t('ofOptimal')} · ${t('optimalProfit')} ${money(yoursOptimal)} · ${t('gapOptimal')} ${money(gap)}</p>
  </div>
  ${playstyleCard(badge)}
  <div class="takeaway"><small>${t('takeawayTitle')}</small><p>${takeawayOf(report)}</p></div>
  <small>${t('funding')}</small></section>
  ${policyCompareCard(runs)}
  <div class="card"><div class="trio">${['days', 'served', 'missed'].map((k, i) => metric(k, [r.days + ' / 5', a.served, a.missed][i])).join('')}</div>
  ${row(t('fares'), money(a.revenue), 'rule') + row(t('rent'), money(-a.rent)) + row(t('jobCost'), money(-a.cost)) + (r.k ? row(t('points'), a.points) + row(t('paid'), money(-a.transfer)) : row(t('noisePoints'), noise))}</div>
  <div class="card chartCard chartTrajectory"><h2>${t('trajectoryTitle')}</h2>${chartSafe(() => Charts.trajectoryChart(overlay, labels, money))}<div id="chartReadout" class="chartReadout" role="status" aria-live="polite">${chartReadoutHtml(r, defaultChartDay(r))}</div></div>
  <div class="card chartCard chartBars">${chartSafe(() => Charts.dailyProfitBars(r, labels, money))}</div>
  <div class="card chartCard chartCompare"><h2>${t('counterfactual')}</h2>
  ${chartSafe(() => Charts.baseComparisonChart({realized: r.profit, optimal: yoursOptimal, other: otherOptimal}, r, labels, money))}
  <p class="insight ${r.k && comparison?.flipped ? 'flip' : ''}">${insightOf(r, comparison)}</p>
  ${btn('tryOtherBase', t(otherBase ? 'tryHub' : 'tryYard'), 'wide tryOtherBase', false, 'id="tryOtherBase"')}</div>
  ${!r.k ? `<div class="card policyPreview"><span class="kicker">${t('second')}</span><h2>${t('policyPreview')}</h2><p>${t('policyBody')}</p><p class="policyCost">${fill('policyCost', {points: noise, fee: money(fee)})}</p></div>` : ''}
  ${challenge ? `<div class="card classQuestion"><h2>${t('classQuestion')}</h2><p>${esc(challenge.question)}</p></div>` : ''}
  <div class="card"><h2>${t('ask')}</h2><p>${t('prediction')} · <b>${reason(r.why)}</b></p><p>${t(r.k ? 'impact' : 'question')}</p>
  <details ${r.k ? 'open' : ''}><summary>${t('compare')}</summary>${runs.map(v => row(t(v.k ? 'second' : 'first') + ' · ' + t(v.site), money(v.profit))).join('')}<p>${t('summary')}</p></details>
  <h2>${t('classSummary')}</h2><p class="sub">${t('classSummaryHelp')}</p>
  <textarea id="classSummary" class="summaryBox" readonly>${classroomSummary(runs)}</textarea>
  <div class="copyRow">${btn('copySummary', t('copySummary'), 'wide copyBtn')}${csvExportLink(r)}<span id="copyStatus" class="copyStatus" role="status" aria-live="polite"></span></div></div>
  ${replayCompare(r)}
  ${peerCompareCard(r)}
  ${!r.k ? btn('replay', t('replay'), 'primary') : ''}
  ${runs.slice().reverse().map(v => dayLog(v, analyzeSafe(v))).join('')}
  ${runs.slice().reverse().map(historyPanel).join('')}
  <div class="resultActions">${btn('again', t('tryAgain'), 'wide')}${challenge ? btn('nextChallenge', t('tryNext'), 'primary') : ''}</div></div>`;
}
async function copyClassroomSummary(node) {
  const text = $('classSummary')?.value || classroomSummary(E.read(state));
  let ok = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {}
  if (!ok) {
    try {
      const box = $('classSummary');
      if (box) { box.focus(); box.select(); ok = document.execCommand('copy'); }
    } catch {}
  }
  const status = $('copyStatus');
  if (ok) {
    node.textContent = t('copied');
    node.classList.add('copied');
    if (status) status.textContent = t('copied');
    setTimeout(() => {
      if (!node.isConnected) return;
      node.textContent = t('copySummary');
      node.classList.remove('copied');
      if (status) status.textContent = '';
    }, 1800);
  } else if (status) status.textContent = t('copyFailed');
}
function render(focus = '', go = false, fromComparison = false) {
  discard();
  cancelAnimationFrame(cashAnim);
  if (integrated) {
    $('menu').hidden = false; $('menu').textContent = '← ' + t('menu');
    $('menu').href = '../index.html?lang=' + langs[lang];
    put('harbour.language', langs[lang]);
  }
  paintProjector();
  document.documentElement.lang = langs[lang]; $('language').value = langs[lang]; $('brand').textContent = t('brand');
  document.title = t('brand') + ' · Harbour Dispatch';
  $('foot').textContent = t('fiction') + (storage && state && !invalid ? ' · ' + t('saved') : '');
  $('warning').textContent = [!storage ? t('blocked') : '', notice ? t(notice) : ''].filter(Boolean).join(' ');
  $('settings').textContent = state?.code || t('settings'); $('settings').setAttribute('aria-label', t('settings') + ' ' + (state?.code || ''));
  paintSound(); paintCoach(); paintRules();
  if (invalid || !state) {
    $('game').innerHTML = '<div class="card flow"><h1 tabindex="-1">' + t('bad') + '</h1>' + btn('manage', t('settings'), 'primary') + (state ? btn('resume', t('cancel'), 'wide') : '') + '</div>';
    $('round').textContent = t('code'); return;
  }
  const runs = E.read(state), r = runs.at(-1);
  $('round').textContent = t(r.k ? 'second' : 'first');
  $('game').innerHTML = ({base: setup, plan: board, slip: slip, end: result})[r.stage](r, runs);
  if (r.stage === 'plan') {
    const used = r.today.time, s = E.sites[r.site];
    const localW = r.q[0] * s.time[0] / 60 * 100, longW = r.q[1] * s.time[1] / 60 * 100;
    const local = document.querySelector('.track .local'), longer = document.querySelector('.track .long');
    if (local && (lastLocalW !== localW || lastLongW !== longW)) {
      local.style.width = lastLocalW + '%'; longer.style.width = lastLongW + '%';
      requestAnimationFrame(() => { local.style.width = localW + '%'; longer.style.width = longW + '%'; });
    }
    lastUsed = used; lastLocalW = localW; lastLongW = longW;
  } else { lastUsed = 0; lastLocalW = 0; lastLongW = 0; }
  if (focus) {
    let el = document.querySelector((fromComparison ? '.compareHead' : '') + '[data-act="' + focus + '"]');
    if (el?.disabled && /plus|minus|max|zero/.test(focus)) el = el.closest('.job')?.querySelector('button:enabled') || el;
    el?.focus({preventScroll: true});
  }
  if (go) { window.scrollTo(0, 0); document.querySelector('h1')?.focus({preventScroll: true}); }
  if (r.stage === 'plan') {
    const d = r.today;
    $('live').textContent = label(0) + ' ' + r.q[0] + ', ' + label(1) + ' ' + r.q[1] + ', ' + t('time') + ' ' + time(60 - d.time) + ', ' + t('remaining') + ' ' + money(d.left) + ', ' + t('net') + ' ' + money(d.profit) + ', ' + $('hint0').textContent + ', ' + $('hint1').textContent;
  }
  if (r.stage === 'end' && r.stop && !stopHeard) { chime('loss'); stopHeard = true; }
  if (r.stage !== 'end') stopHeard = false;
  if (r.stage === 'end') {
    paintResultsMotion();
    bindChartInspect(r);
    const peerBox = $('peerCompare');
    if (peerBox) peerBox.addEventListener('toggle', () => { peerOpen = peerBox.open; });
    const peerInput = $('peerTokenInput');
    if (peerInput) peerInput.addEventListener('input', () => { peerDraft = peerInput.value; });
  } else chartInspectDay = 0;
}
const modal = $('modal');
const rulesDialog = $('rulesDialog');
function paintRules() {
  const node = $('rulesBtn'); if (!node) return;
  node.textContent = '?';
  node.setAttribute('aria-label', t('rulesAria') + ' · ' + t('rulesBtn'));
  node.title = t('rulesBtn');
}
function rulesIcon(kind) {
  if (kind === 1) return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="14" width="32" height="22" rx="4" fill="#e7f4ee" stroke="#125d4e" stroke-width="2"/><path d="M8 22h32" stroke="#125d4e" stroke-width="2"/><circle cx="24" cy="29" r="4" fill="#d6ac64"/></svg>';
  if (kind === 2) return '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="14" fill="#fff8ea" stroke="#125d4e" stroke-width="2"/><path d="M24 16v9l6 3" fill="none" stroke="#c46a3a" stroke-width="2.4" stroke-linecap="round"/></svg>';
  return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 30c8-10 24-10 32 0" fill="none" stroke="#125d4e" stroke-width="2.4"/><circle cx="34" cy="16" r="6" fill="#f3d593" stroke="#c9842a"/><rect x="12" y="30" width="24" height="8" rx="2" fill="#d7efe6" stroke="#125d4e"/></svg>';
}
// Practice quotes never enter a run, save, challenge or leaderboard.
function practiceQuote(site, q) {
  return E.quote(site, 0, 260, [8, 2], q);
}
function practiceHint(site, d) {
  if (!d.served) return t('practiceStart');
  if (d.profit < 0) return fill('practiceMore', {count: Math.ceil(-d.profit / (E.fare[0] - E.sites[site].cost[0]))});
  return [0, 1].some(i => practiceQuote(site, d.q.map((n, j) => n + (i === j ? 1 : 0))).valid)
    ? t('practiceReady') : t('practiceFull');
}
let practiceOrigin = null;
function startPractice(origin) {
  practiceOrigin = origin;
  let site = null, q = [0, 0];
  const body = $('rulesBody');
  function show(step) {
    const title = t(['practicePick', 'orders', 'practiceEnd'][step]);
    const d = site === null ? null : practiceQuote(site, q);
    let content;
    if (step === 0) {
      content = `<p>${t('practiceIntro')}</p><b>${t('practiceChoice')}</b>` +
        E.sites.map((base, i) => btn('tryBase' + i,
          `<strong>${reason(i)} · ${t(i)}</strong><br>${t('rent')} ${money(base.rent)} · ${label(0)} ${time(base.time[0])}`, 'tryBase')).join('');
    } else if (step === 1) {
      content = `<p>${fill('practiceBudget', {base: t(site), left: money(d.balance)})}</p>` +
        [0, 1].map(i => `<div class="tryLane"><b>${label(i)}</b><span>${fill('practiceUnit', {
          time: time(E.sites[site].time[i]), cost: money(E.sites[site].cost[i]), fare: money(E.fare[i])
        })}</span><div>${btn('tryMinus' + i, '−', '', false, 'aria-label="' + t('remove') + ' · ' + label(i) + '"')}
        <b id="tryCount${i}"></b>${btn('tryPlus' + i, '+', '', false, 'aria-label="' + t('add') + ' · ' + label(i) + '"')}</div></div>`).join('') +
        `<div class="tryStats" role="status" aria-live="polite"></div>${btn('tryConfirm', t('settle'), 'primary')}`;
    } else {
      content = `<div class="tryStats">${row(t('opening'), money(d.opening))}${row(t('rent'), money(-d.rent))}
        ${row(t('jobCost'), money(-d.cost))}${row(t('fares'), money(d.revenue))}
        ${row(t('net'), money(d.profit), 'rule')}${row(t('closing'), money(d.closing))}</div>
        <p>${t('practiceLesson')}</p><p>${t('practiceReal')}</p>${btn('closeRules', t('practiceExit'), 'primary')}`;
    }
    body.innerHTML = `<div class="practiceDay"><div class="between"><b class="kicker">${step + 1} / 3</b>
      ${btn('closeRules', '×', '', false, 'aria-label="' + t('close') + '"')}</div>
      <h2 tabindex="-1" id="rulesTitle">${title}</h2>${content}
      ${step ? btn('tryAgain', t('practiceAgain')) : ''}<small>${t('practiceSafe')}</small></div>`;
    if (step === 1) update();
    if (!rulesDialog.open) rulesDialog.showModal();
    rulesDialog.scrollTop = 0;
    $('rulesTitle').focus({preventScroll: true});
  }
  function update() {
    const d = practiceQuote(site, q);
    for (const i of [0, 1]) {
      $('tryCount' + i).textContent = q[i] + ' / ' + d.offers[i];
      body.querySelector('[data-act="tryMinus' + i + '"]').disabled = !q[i];
      const next = q.slice(); next[i]++;
      body.querySelector('[data-act="tryPlus' + i + '"]').disabled = !practiceQuote(site, next).valid;
    }
    body.querySelector('[data-act="tryConfirm"]').disabled = !d.served;
    body.querySelector('.tryStats').innerHTML = row(t('timeUsed'), d.time + ' / ' + time(60)) +
      row(t('remaining'), money(d.left)) + row(t('net'), money(d.profit)) + '<p>' + practiceHint(site, d) + '</p>';
  }
  body.onclick = e => {
    const node = e.target.closest('button');
    if (!node || node.disabled) return;
    const a = node.dataset.act;
    if (a === 'tryAgain') { site = null; q = [0, 0]; show(0); }
    else if (a.startsWith('tryBase')) { site = Number(a.at(-1)); show(1); }
    else if (a === 'tryConfirm') show(2);
    else if (/^try(Plus|Minus)/.test(a)) {
      const i = Number(a.at(-1)), adding = a.startsWith('tryPlus');
      q[i] += adding ? 1 : -1;
      update();
      if (node.disabled) body.querySelector('[data-act="try' + (adding ? 'Minus' : 'Plus') + i + '"]').focus();
    }
  };
  show(0);
}
function openRules() {
  if (!rulesDialog) return;
  finishVisual();
  if (modal.open) close();
  const steps = [1, 2, 3].map(n => `<li class="rulesStep"><span class="rulesIcon">${rulesIcon(n)}</span><b>${n}</b><strong>${t('rulesStep' + n)}</strong><p>${t('rulesStep' + n + 'Body')}</p></li>`).join('');
  $('rulesBody').innerHTML = `<div class="flow"><div class="between"><h2 id="rulesTitle">${t('rulesTitle')}</h2>${btn('closeRules', '×', '', false, 'aria-label="' + t('close') + '"')}</div>
    ${btn('practice', t('practice'), 'practiceLaunch')}
    <ol class="rulesList">${steps}</ol>
    <p class="rulesRounds">${t('rulesRounds')}</p>
    <p class="sub">${t('illustrative')}</p>
    ${keysLegend()}
    ${btn('closeRules', t('close'), 'primary')}</div>`;
  if (!rulesDialog.open) rulesDialog.showModal();
  ($('rulesBody').querySelector('[data-act="closeRules"]') || $('rulesBody').querySelector('button'))?.focus();
}
function closeRules() {
  if (rulesDialog?.open) rulesDialog.close();
  $('rulesBody').onclick = null;
  (practiceOrigin?.isConnected ? practiceOrigin : $('rulesBtn'))?.focus({preventScroll: true});
  practiceOrigin = null;
}
function manage(replace = null) {
  finishVisual();
  pending = replace;
  const shareUrl = classShareUrl();
  const form = replace ? `<p>${t('replace')}</p><b>${replace.code}</b>${btn('replace', t('confirm'), 'primary')}${btn('cancel', t('cancel'), 'wide')}` :
    `<section class="shareBox"><h3>${t('shareTitle')}</h3>
    <p class="codeShow"><span>${t('code')}</span><b id="activeCode">${esc(state?.code || '')}</b></p>
    <div class="shareActions">${btn('copyCode', t('copyCode'))}${btn('copyLink', t('copyLink'))}</div>
    ${challengeStrip('teacher')}
    ${instructorKeyCard()}
    <label for="classLink">${t('classLink')}</label><input id="classLink" readonly value="${esc(shareUrl)}">
    <p id="copyStatus" role="status" aria-live="polite"></p></section>
    <section class="classBox"><h3>${t('classControls')}</h3>
    <div class="toggleRow">${btn('coachToggle', t(coachOn ? 'coachOn' : 'coachOff'), '', false, 'aria-pressed="' + (coachOn ? 'true' : 'false') + '"')}${btn('soundToggle', t(soundOn ? 'soundOn' : 'soundOff'), '', false, 'aria-pressed="' + (soundOn ? 'true' : 'false') + '"')}${btn('projectorToggle', t(projectorOn ? 'projectorOn' : 'projectorOff'), '', false, 'id="projectorToggle" aria-pressed="' + (projectorOn ? 'true' : 'false') + '" aria-label="' + t('projector') + '"')}</div>
    <p class="sub projectorHelp">${t('projectorHelp')}</p>
    ${rollCodeGroup()}
    <label for="preset">${t('forecast')}</label><select id="preset">${[['Q', t('Q')], ['M', t('normal')], ['B', t('B')], ['CLASS', t('classroom') + ' · OP1-M-CLASS']].map(([k, label]) => '<option value="' + k + '">' + label + '</option>').join('')}</select>
    ${btn('new', t('loadPreset'), 'wide')}
    <label for="scenario">${t('join')}</label><input id="scenario" autocomplete="off" maxlength="24" spellcheck="false" placeholder="OP1-M-CLASS" value="${esc(rolledCode)}">${btn('join', t('apply'), 'primary')}
    <details><summary>${t('save')}</summary><p>${t('transfer')}</p>
    ${state ? '<label for="copy">' + t('current') + '</label><textarea id="copy" readonly>' + pack(state) + '</textarea>' : ''}
    <label for="paste">${t('import')}</label><textarea id="paste" maxlength="1800" spellcheck="false"></textarea>${btn('load', t('restore'), 'wide')}</details>
    ${btn('download', t('downloadHtml'), 'wide')}${btn('reset', t('resetRun'), 'wide')}${btn('clearBests', t('clearBests'), 'wide')}
    <p class="sub">${t('share')}</p></section>`;
  $('dialogbody').innerHTML = `<div class="flow"><div class="between"><h2 id="title">${t('settings')}</h2>${btn('close', '×', '', false, 'aria-label="' + t('close') + '"')}</div><div id="error" role="alert" class="error"></div>${form}</div>`;
  if (!modal.open) modal.showModal();
  ($('dialogbody').querySelector('[data-act="close"]') || $('dialogbody').querySelector('button'))?.focus();
  if ($('copy')) $('copy').onclick = () => $('copy').select();
  if ($('classLink')) $('classLink').onclick = () => $('classLink').select();
}
function close() {
  pending = null; rolledCode = ''; modal.close();
  if (state && invalid) { invalid = false; persist(); render(); }
  $('settings')?.focus({preventScroll: true});
}
function announce(text) {
  const live = $('live');
  if (live) live.textContent = text;
}
function pickChallenge(id, fromModal = false) {
  const card = challengeCards().find(item => item.id === id);
  if (!card || !state) return;
  if (state.code === card.code) {
    if (fromModal) manage(pending);
    else render('challenge-' + id);
    return;
  }
  const run = E.read(state).at(-1);
  const freshSetup = run && run.stage === 'base' && !run.k;
  if (fromModal && !freshSetup) {
    manage(E.start(card.code));
    return;
  }
  if (!fromModal && !(run && run.stage === 'base' && !run.k)) return;
  state = E.start(card.code);
  notice = '';
  persist();
  render(fromModal ? '' : 'challenge-' + id, !fromModal);
  announce(t('challengePicked') + ' · ' + card.title);
  if (fromModal) manage();
}
function tryOtherBase() {
  if (!state) return;
  const runs = E.read(state), current = runs.at(-1);
  if (!current || current.stage !== 'end' || (current.site !== 0 && current.site !== 1)) return;
  const opposite = 1 - current.site;
  const code = state.code;
  if (current.k) {
    const first = state.runs[0];
    state = {
      code,
      runs: [
        {site: first.site, why: first.why, jobs: first.jobs.slice(), stage: first.stage, q: [0, 0]},
        {site: opposite, why: current.why, jobs: [], stage: 'base', q: [0, 0]}
      ]
    };
  } else {
    state = E.start(code);
    state = E.act(state, 'site', opposite);
    if (current.why !== null) state = E.act(state, 'why', current.why);
  }
  E.read(state);
  notice = '';
  persist();
  render('site' + opposite, true);
  announce(fill('tryOtherReady', {base: t(opposite)}));
}
function goNextChallenge() {
  const cards = challengeCards();
  const current = challengeOf();
  if (!cards.length || !current) return;
  const index = cards.findIndex(card => card.id === current.id);
  const next = cards[(index + 1) % cards.length];
  state = E.start(next.code);
  notice = '';
  persist();
  render('', true);
  announce(t('challengePicked') + ' · ' + next.title);
}
function markCopied(ok) {
  const status = $('copyStatus');
  if (status) status.textContent = ok ? t('copied') : t('copyFailed');
}
modal.oncancel = e => { e.preventDefault(); close(); };
$('settings').onclick = () => manage();
$('rulesBtn').onclick = () => openRules();
if (rulesDialog) {
  rulesDialog.oncancel = e => { e.preventDefault(); closeRules(); };
  rulesDialog.onclick = e => {
    if (e.target === rulesDialog) { closeRules(); return; }
    const a = e.target.closest('button')?.dataset.act;
    if (a === 'practice') startPractice($('rulesBtn'));
    if (a === 'closeRules') closeRules();
  };
}
$('coach').onclick = () => {
  setCoach(!coachOn);
  if (!invalid) render();
  if (modal.open) manage(pending);
};
$('sound').onclick = () => {
  soundOn = !soundOn; put(key + '.sound', soundOn ? '1' : '0'); paintSound();
  if (soundOn) tone('click');
};
$('language').onchange = e => { finishVisual(); lang = langs.indexOf(e.target.value); put(key + '.lang', langs[lang]); if (!invalid) clearQuery(); render(); if (rulesDialog?.open) openRules(); if (modal.open) manage(pending); };
modal.onchange = e => {
  if (e.target?.id === 'rollDemandSelect') rollDemand = e.target.value;
};
modal.onclick = e => {
  const a = e.target.closest('button')?.dataset.act; if (!a) return;
  if (a === 'close' || a === 'cancel') { close(); return; }
  if (a === 'coachToggle') { setCoach(!coachOn); if (!invalid) render(); manage(pending); return; }
  if (a === 'projectorToggle') { setProjector(!projectorOn); if (!invalid) render(); manage(pending); announce(t(projectorOn ? 'projectorOn' : 'projectorOff')); return; }
  if (a === 'soundToggle') {
    soundOn = !soundOn; put(key + '.sound', soundOn ? '1' : '0'); paintSound();
    if (soundOn) tone('click');
    manage(pending); return;
  }
  if (a === 'copyCode') { copyText(previewCode()).then(markCopied); return; }
  if (a === 'copyLink') { copyText(classShareUrl()).then(markCopied); return; }
  if (a === 'rollCode') { rollFreshCode(); return; }
  if (a === 'download') { downloadOffline(); return; }
  if (a === 'clearBests') { clearBests(); announce(t('bestsCleared')); if (!invalid) render(); manage(pending); return; }
  if (a.startsWith('challenge-')) { pickChallenge(a.slice(10), true); return; }
  if (sync()) return;
  try {
    if (a === 'replace' && pending) {
      state = pending; notice = ''; persist(); close(); render('', true); return;
    }
    let request;
    if (a === 'join') request = E.start($('scenario').value.trim().toUpperCase());
    if (a === 'load') request = unpack($('paste').value.trim());
    if (a === 'fixture') request = E.start();
    if (a === 'reset' && state) { manage(E.start(state.code)); return; }
    if (a === 'new') {
      const preset = $('preset').value;
      if (preset === 'CLASS') request = E.start();
      else {
        const seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase();
        request = E.start('OP1-' + preset + '-' + seed);
      }
    }
    if (!request) return;
    if (a !== 'load' && request.code === state?.code) { close(); return; }
    manage(request);
  } catch { $('error').textContent = t('bad'); $('error').scrollIntoView({block: 'nearest'}); }
};
let guard = 0, previousEdit = null;
function editOrders(q) {
  const before = state.runs.at(-1).q;
  if (sameMix(before, q)) return state;
  const after = E.act(state, 'set', q);
  previousEdit = {after, q: before.slice()};
  return after;
}
function applySet(q, focus) {
  const next = editOrders(q);
  state = next; notice = ''; persist(); render(focus, false); tone('click');
}
$('game').onclick = e => {
  const node = e.target.closest('button[data-act]'); if (!node || node.disabled || sync()) return;
  const action = node.dataset.act;
  if (action === 'skip') { finishVisual(); return; }
  if (cosmetic) return;
  if (action === 'undoOrders') {
    if (previousEdit?.after !== state) return;
    const q = previousEdit.q;
    state = E.act(state, 'set', q);
    previousEdit = null;
    notice = ''; persist(); render(q.some(Boolean) ? 'clearDay' : 'presetLocal'); tone('click');
    return;
  }
  if (action === 'practice') { startPractice(node); return; }
  const jump = {jumpForecast: '#forecastCard h2', jumpCompare: '#baseCompareStrip h3', jumpReason: '#prediction'}[action];
  if (jump) {
    const heading = $('game').querySelector(jump);
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'start'});
    return;
  }
  if (action === 'manage') { manage(); return; }
  if (action === 'resume') { invalid = false; persist(); render(); return; }
  if (action === 'again') { clearPeer(); manage(E.start(state.code)); return; }
  if (action === 'nextChallenge') { clearPeer(); goNextChallenge(); return; }
  if (action.startsWith('challenge-')) { pickChallenge(action.slice(10), false); return; }
  if (action === 'copySummary') { copyClassroomSummary(node); return; }
  if (action === 'tryOtherBase') { clearPeer(); tryOtherBase(); return; }
  if (action === 'dismissStarterTip') { markTipSeen(); render(); return; }
  if (action === 'copyRunToken') {
    const run = E.read(state).at(-1);
    if (run.stage !== 'end') return;
    copyText(packRun(run, state.code)).then(ok => {
      peerCopyNote = ok ? t('peerCopied') : t('copyFailed');
      const status = $('peerCopyStatus');
      if (status) status.textContent = peerCopyNote;
      if (ok) node.textContent = t('copied');
    });
    return;
  }
  if (action === 'peerCompare') {
    peerDraft = $('peerTokenInput')?.value || '';
    peerOpen = true;
    try {
      const parsed = readPeerToken(peerDraft);
      peerView = {code: parsed.code, run: parsed.run};
    } catch (err) {
      peerView = {error: err && err.peerKey ? err.peerKey : 'peerBadToken'};
    }
    render();
    return;
  }
  if (action === 'peerClear') {
    peerDraft = ''; peerView = null; peerCopyNote = ''; peerOpen = true;
    render();
    return;
  }
  const preset = action.match(/^preset(Local|Longer|Balanced|Clear)$/);
  const m = action.match(/^(site|why|plus|minus|max|zero)([0-2])$/);
  let event = action, value;
  if (preset) {
    const run = E.read(state).at(-1);
    event = 'set';
    value = presetMix(run, preset[1].toLowerCase());
  } else if (m) {
    event = m[1]; value = +m[2];
    if (event === 'plus' || event === 'minus') {
      const q = state.runs.at(-1).q.slice(); q[value] += event === 'plus' ? 1 : -1; value = q; event = 'set';
    } else if (event === 'max') {
      value = maxLane(E.read(state).at(-1), value); event = 'set';
    } else if (event === 'zero') {
      const q = state.runs.at(-1).q.slice(); q[value] = 0; value = q; event = 'set';
    }
  } else if (action === 'clearDay') {
    event = 'set'; value = [0, 0];
  } else if (performance.now() < guard) return;
  if (event === 'replay') clearPeer();
  if (event === 'set') {
    applySet(value, action === 'clearDay' ? 'undoOrders' : action);
    return;
  }
  const next = E.act(state, event, value);
  if (!m) guard = performance.now() + 380;
  state = next; notice = ''; persist(); render(m ? action : '', !m, node.classList.contains('compareHead'));
  if (action === 'commit') {
    const done = E.read(state).at(-1), dayQuote = done.rows.at(-1);
    if (done.k === 0 && done.days === 1) markTipSeen();
    showDelivery(done);
    if (!cosmetic) chime(dayQuote.profit >= 0 ? 'profit' : 'loss');
  }
};
function typing(el) {
  return el && (el.closest('input,textarea,select,[contenteditable="true"]') || modal.open || rulesDialog?.open);
}
// Re-rendered shortcut targets can land below the viewport or behind the phone summary.
document.addEventListener('focusin', e => {
  const target = e.target;
  if (!target.matches('.planHud ~ * button, .planHud ~ button')) return;
  const hud = document.querySelector('.planHud');
  const {top, bottom} = target.getBoundingClientRect();
  const clearance = (hud?.offsetHeight ? hud.getBoundingClientRect().bottom : 0) + 6;
  if (top < clearance) window.scrollBy(0, Math.floor(top - clearance));
  else if (bottom > window.innerHeight - 6) window.scrollBy(0, Math.ceil(bottom - window.innerHeight + 6));
});
document.addEventListener('keydown', e => {
  if (cosmetic) {
    if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      finishVisual();
    }
    return;
  }
  if (typing(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (!state || invalid) return;
  const run = E.read(state).at(-1);
  if (run.stage !== 'plan') return;
  const digit = e.code === 'Digit1' || e.key === '1' ? 0 : e.code === 'Digit2' || e.key === '2' ? 1 : -1;
  if (digit < 0) return;
  e.preventDefault();
  const q = run.q.slice();
  if (e.shiftKey) { if (!q[digit]) return; q[digit] -= 1; }
  else {
    const trial = q.slice(); trial[digit] += 1;
    if (!E.quote(run.site, run.k, run.cash, run.today.offers, trial).valid) return;
    q[digit] += 1;
  }
  applySet(q, (e.shiftKey ? 'minus' : 'plus') + digit);
});
if (typeof globalThis !== 'undefined') {
  globalThis.buildRunCsv = buildRunCsv;
  globalThis.csvEscape = csvEscape;
  globalThis.csvSpecFromRun = csvSpecFromRun;
  globalThis.csvFileName = csvFileName;
  globalThis.packRun = packRun;
  globalThis.readPeerToken = readPeerToken;
}
if (!invalid && !pending) persist();
render();
if (pending) manage(pending);
