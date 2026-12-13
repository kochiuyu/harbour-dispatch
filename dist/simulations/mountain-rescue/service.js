/* Classroom assumptions. All times are minutes on the same 60-minute observation clock. */
const LionService = (() => {
  'use strict';
  const duration = 60, target = 35, search = 10;
  const prices = {ground: 4, scout: 2, air: 4};
  const presets = {
    ground: {ground: 2, scout: 1, air: 0},
    mixed: {ground: 1, scout: 1, air: 1},
    backup: {ground: 2, scout: 1, air: 1}
  };
  const requests = [
    {id: 'A', at: 0, ground: 30, air: 10},
    {id: 'B', at: 15, ground: 20}
  ];
  const weather = {
    clear: [{at: 0, open: true}],
    closed: [{at: 0, open: false}],
    lifting: [{at: 0, open: false}, {at: 20, open: true}]
  };
  const kinds = Object.keys(prices);
  const cost = plan => kinds.reduce((sum, k) => sum + plan[k] * prices[k], 0);
  function valid(plan, cap) {
    return [10, 14].includes(cap) && kinds.every(k => Number.isInteger(plan[k]) && plan[k] >= 0) &&
      plan.scout > 0 && plan.ground + plan.air > 0 && cost(plan) <= cap;
  }

  // The draw belongs to the exercise, independent of both roster and policy.
  function draw(mode, forecast, random = Math.random) {
    const calls = mode === 'guided' || (mode === 'blind' && random() < .5) ? 1 : 2;
    const sky = forecast === 'chance' ? (random() < .5 ? 'clear' : 'closed') : forecast;
    if (!Object.hasOwn(weather, sky) || !['guided', 'pair', 'blind'].includes(mode)) throw Error('Unknown exercise');
    return Object.freeze({mode, forecast, sky, calls});
  }
  function create(plan, cap, scenario, manual = true) {
    if (!valid(plan, cap)) throw Error('Invalid roster');
    const units = kinds.flatMap(kind => Array.from({length: plan[kind]}, (_, i) => ({
      kind, number: i + 1, jobs: []
    })));
    const s = {plan: {...plan}, cap, scenario, manual, units, now: 0, calls: [], events: [], open: false};
    settle(s);
    return s;
  }
  const active = (s, unit) => unit.jobs.at(-1)?.end > s.now;
  const free = (s, kind) => (kind !== 'air' || s.open) && s.units.find(u => u.kind === kind && !active(s, u));
  const waiting = c => c.found != null && c.start == null;
  const choices = (s, c) => ['air', 'ground'].filter(k => c[k] && free(s, k)).sort((a,b) => c[a] - c[b]);
  const nextOpening = s => weather[s.scenario.sky].find(w => w.at > s.now && w.open)?.at;
  function pending(s) {
    if (s.now >= duration) return;
    return s.calls.find(c => waiting(c) && c.holdUntil <= s.now && choices(s, c).length);
  }
  function record(s, action, call, unit) {
    s.events.push({at: s.now, action, id: call?.id, kind: unit?.kind, number: unit?.number});
  }
  function assign(s, c, kind) {
    const unit = free(s, kind);
    const minutes = kind === 'scout' ? search : c[kind];
    unit.jobs.push({id: c.id, start: s.now, end: s.now + minutes});
    if (kind === 'scout') c.searchAt = s.now;
    else Object.assign(c, {start: s.now, via: kind, number: unit.number});
    record(s, kind === 'scout' ? 'searching' : 'recovering', c, unit);
  }
  function dispatch(s, kind) {
    const c = pending(s);
    if (!c) throw Error('No dispatch decision due');
    if (kind === 'hold' && c.air && s.plan.air && nextOpening(s)) {
      c.holdUntil = nextOpening(s);
      record(s, 'hold', c);
    } else if (choices(s, c).includes(kind)) assign(s, c, kind);
    else throw Error('Unit unavailable for this call');
    if (!s.manual) dispatchReady(s);
  }
  function dispatchReady(s) {
    for (let c; (c = pending(s));) assign(s, c, choices(s, c)[0]);
  }
  // At a shared timestamp release units first, then admit calls and serve the queue in arrival order.
  function settle(s) {
    const change = weather[s.scenario.sky].find(w => w.at === s.now);
    if (change) {
      s.open = change.open;
      record(s, s.open ? 'clear' : 'closed');
    }
    for (const unit of s.units) {
      const job = unit.jobs.at(-1);
      if (job?.end !== s.now) continue;
      const c = s.calls.find(c => c.id === job.id);
      if (unit.kind === 'scout') c.found = s.now;
      else c.done = s.now;
      record(s, unit.kind === 'scout' ? 'located' : 'complete', c, unit);
    }
    for (const request of requests.slice(0, s.scenario.calls)) {
      if (request.at !== s.now) continue;
      s.calls.push({...request, holdUntil: 0});
      record(s, 'arrival', request);
    }
    if (s.now === duration) return;
    for (const c of s.calls) {
      if (c.searchAt == null && free(s, 'scout')) assign(s, c, 'scout');
      if (waiting(c) && c.found === s.now && !choices(s, c).length) record(s, 'queued', c);
    }
    if (!s.manual) dispatchReady(s);
  }
  function ended(s) {
    return s.now >= duration || (s.calls.length === s.scenario.calls && s.calls.every(c => c.done != null));
  }
  function step(s) {
    if (ended(s) || pending(s)) return false;
    s.now++;
    settle(s);
    return true;
  }
  function advance(s, eventOnly = false) {
    const n = s.events.length;
    while (step(s)) if (eventOnly && s.events.length !== n) break;
    return s;
  }
  function phase(c) {
    if (c.done != null) return 'complete';
    if (c.start != null) return 'recovering';
    if (c.found != null) return 'queued';
    return c.searchAt != null ? 'searching' : 'unsearched';
  }
  function progress(s, c) {
    switch (phase(c)) {
      case 'searching': return (s.now - c.searchAt) / search;
      case 'recovering': return (s.now - c.start) / c[c.via];
      case 'unsearched': return 0;
      default: return 1;
    }
  }
  function metrics(s) {
    const calls = s.calls.map(c => {
      const locate = c.found == null ? null : c.found - c.at;
      const elapsed = c.done == null ? null : c.done - c.at;
      const wait = (c.searchAt ?? s.now) - c.at + (c.found == null ? 0 : (c.start ?? s.now) - c.found);
      return {...c, locate, elapsed, wait, onTime: elapsed != null && elapsed <= target};
    });
    return {calls, onTime: calls.filter(c => c.onTime).length, queue: calls.filter(waiting).length,
      awaiting: calls.filter(c => c.done == null).length, longest: Math.max(0, ...calls.map(c => c.wait))};
  }
  function report(s) {
    if (!ended(s)) throw Error('Exercise still running');
    // Charge the full shift even if the last recovery ends early. Blocked time is disjoint from standby.
    const blockedAir = weather[s.scenario.sky].reduce((sum, change, i, list) =>
      sum + (change.open ? 0 : (list[i+1]?.at ?? duration) - change.at), 0);
    const units = s.units.map(u => {
      const busy = u.jobs.reduce((m, job) => m + Math.min(job.end, duration) - job.start, 0);
      const blocked = u.kind === 'air' ? blockedAir : 0;
      return {...u, busy, blocked, idle: duration - busy - blocked, utilisation: busy / duration};
    });
    const share = field => units.reduce((sum, u) => sum + prices[u.kind] * u[field] / duration, 0);
    return {...metrics(s), units, scenario: s.scenario, plan: s.plan, cap: s.cap, paid: cost(s.plan),
      standbyCost: share('idle'), blockedCost: share('blocked'), busyCost: share('busy')};
  }
  const simulate = (plan, cap, scenario) => report(advance(create(plan, cap, scenario, false)));
  function comparison() {
    return Object.entries(presets).map(([name, plan]) => {
      const counts = ['clear','closed'].map(sky => simulate(plan, cost(plan), draw('pair', sky)).onTime);
      return {name, paid: cost(plan), counts, mean: (counts[0] + counts[1]) / 2, floor: Math.min(...counts)};
    });
  }
  return {prices, duration, target, search, presets, cost, valid, draw, create, pending, choices, nextOpening,
    dispatch, dispatchReady, phase, progress, active, ended, step, advance, metrics, report, simulate, comparison};
})();
if (typeof module !== 'undefined') module.exports = LionService;
