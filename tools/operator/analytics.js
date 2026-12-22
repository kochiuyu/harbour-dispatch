'use strict';
const Analytics = (() => {
  const START = 260;
  const DAYS = 5;
  const CAP = 60;

  const assert = (ok, message) => {
    if (!ok) throw Error(message || 'Invalid analytics request');
  };

  const pair = value => [Number(value[0]), Number(value[1])];
  const cloneSchedule = schedule => schedule.map(pair);

  function demandTier(offers) {
    const local = offers[0], longer = offers[1];
    if (local >= 7 || longer >= 4) return 'B';
    if (local >= 4 || longer >= 3) return 'M';
    return 'Q';
  }

  function noiseOf(Engine, site, q) {
    const points = Engine.sites[site].points;
    return q[0] * points[0] + q[1] * points[1];
  }

  function chargeOf(Engine, site, replay, index) {
    const base = Engine.sites[site];
    return base.cost[index] + (replay ? base.points[index] : 0);
  }

  function enumerateDay(Engine, site, replay, cash, offers) {
    const rent = Engine.sites[site].rent;
    if (cash < rent) return [];
    const time = Engine.sites[site].time;
    const found = [];
    for (let local = 0; local <= offers[0]; local++) {
      if (local * time[0] > CAP) break;
      for (let longer = 0; longer <= offers[1]; longer++) {
        if (local * time[0] + longer * time[1] > CAP) break;
        const quote = Engine.quote(site, replay, cash, offers, [local, longer]);
        if (quote.valid) found.push({
          q: pair(quote.q),
          profit: quote.profit,
          closing: quote.closing,
          served: quote.served,
          missed: quote.missed,
          points: quote.points,
          time: quote.time,
          left: quote.left,
          opening: quote.opening,
          balance: quote.balance
        });
      }
    }
    return found;
  }

  function betterPath(candidate, incumbent) {
    if (!incumbent) return true;
    if (candidate.profit !== incumbent.profit) return candidate.profit > incumbent.profit;
    if (candidate.days !== incumbent.days) return candidate.days > incumbent.days;
    if (candidate.served !== incumbent.served) return candidate.served > incumbent.served;
    const a = JSON.stringify(candidate.schedule), b = JSON.stringify(incumbent.schedule);
    return a < b;
  }

  function solveOptimal(Engine, code, site, replay) {
    assert(Engine && typeof Engine.cards === 'function' && typeof Engine.quote === 'function', 'Engine is required');
    assert(site === 0 || site === 1, 'site must be 0 or 1');
    assert(replay === 0 || replay === 1, 'replay must be 0 or 1');
    const deck = Array.from(Engine.cards(code), pair);
    const rent = Engine.sites[site].rent;
    const memo = new Map();

    function key(day, cash) {
      return day * 100000 + cash;
    }

    function search(day, cash, served, missed, points, schedule) {
      const cached = memo.get(key(day, cash));
      if (cached) {
        return {
          profit: cached.profit,
          closing: cached.closing,
          served: served + cached.served,
          missed: missed + cached.missed,
          points: points + cached.points,
          schedule: schedule.concat(cloneSchedule(cached.schedule)),
          days: day + cached.days,
          stop: cached.stop,
          survived: cached.survived
        };
      }

      if (day === DAYS || cash < rent) {
        const terminal = {
          profit: cash - START,
          closing: cash,
          served: 0,
          missed: 0,
          points: 0,
          schedule: [],
          days: 0,
          stop: day < DAYS && cash < rent,
          survived: day === DAYS
        };
        memo.set(key(day, cash), terminal);
        return {
          profit: terminal.profit,
          closing: terminal.closing,
          served, missed, points,
          schedule: schedule.slice(),
          days: day,
          stop: terminal.stop,
          survived: terminal.survived
        };
      }

      let winner = null;
      const offers = deck[day];
      for (const quote of enumerateDay(Engine, site, replay, cash, offers)) {
        const next = search(
          day + 1,
          quote.closing,
          served + quote.served,
          missed + quote.missed,
          points + quote.points,
          schedule.concat([quote.q.slice()])
        );
        if (betterPath(next, winner)) winner = next;
      }
      assert(winner, 'No feasible dispatch on an open day');

      memo.set(key(day, cash), {
        profit: winner.profit,
        closing: winner.closing,
        served: winner.served - served,
        missed: winner.missed - missed,
        points: winner.points - points,
        schedule: winner.schedule.slice(schedule.length),
        days: winner.days - day,
        stop: winner.stop,
        survived: winner.survived
      });
      return winner;
    }

    const best = search(0, START, 0, 0, 0, []);
    return {
      code,
      site,
      replay,
      profit: best.profit,
      closing: best.closing,
      schedule: cloneSchedule(best.schedule),
      served: best.served,
      missed: best.missed,
      points: best.points,
      days: best.days,
      stop: best.stop,
      survived: best.survived
    };
  }

  function greedyDay(Engine, site, replay, cash, offers) {
    let winner = null;
    for (const quote of enumerateDay(Engine, site, replay, cash, offers)) {
      if (!winner || quote.profit > winner.profit
        || (quote.profit === winner.profit && quote.served > winner.served)
        || (quote.profit === winner.profit && quote.served === winner.served
          && (quote.q[0] < winner.q[0] || (quote.q[0] === winner.q[0] && quote.q[1] < winner.q[1])))) {
        winner = quote;
      }
    }
    return winner;
  }

  function bottleneckOf(Engine, site, replay, row, stoppedAfter) {
    if (stoppedAfter) return 'stopped';
    const offers = row.offers, q = row.q;
    const leftover = [0, 1].filter(i => q[i] < offers[i]);
    if (!leftover.length) {
      const timeLeft = CAP - row.time;
      const minTime = Math.min(Engine.sites[site].time[0], Engine.sites[site].time[1]);
      const minCharge = Math.min(chargeOf(Engine, site, replay, 0), chargeOf(Engine, site, replay, 1));
      return (timeLeft < minTime && row.left < minCharge) ? 'full' : 'demand';
    }
    let timeBlock = false, cashBlock = false, otherBlock = false;
    for (const i of leftover) {
      const next = q.slice();
      next[i] += 1;
      const trial = Engine.quote(site, replay, row.opening, offers, next);
      if (trial.valid) {
        otherBlock = true;
        continue;
      }
      if (row.time + Engine.sites[site].time[i] > CAP) timeBlock = true;
      if (chargeOf(Engine, site, replay, i) > row.left) cashBlock = true;
    }
    if (otherBlock && !timeBlock && !cashBlock) {
      const timeLeft = CAP - row.time;
      const cashShare = row.left / Math.max(1, row.balance);
      const timeShare = timeLeft / CAP;
      if (cashShare + 1e-9 < timeShare) return 'cash';
      if (timeShare + 1e-9 < cashShare) return 'time';
      return 'full';
    }
    if (timeBlock && cashBlock) return 'full';
    if (timeBlock) return 'time';
    if (cashBlock) return 'cash';
    return 'demand';
  }

  function rateRun(playerProfit, optimalProfit) {
    const gap = optimalProfit - playerProfit;
    let percent;
    if (playerProfit === optimalProfit) percent = 100;
    else if (optimalProfit > 0) percent = 100 * playerProfit / optimalProfit;
    else percent = 100 * (1 - gap / Math.max(1, Math.abs(optimalProfit)));
    if (!Number.isFinite(percent)) percent = 0;
    percent = Math.max(0, Math.min(100, percent));
    const stars = playerProfit === optimalProfit || percent >= 95 ? 3 : percent >= 75 ? 2 : 1;
    return {
      playerProfit,
      optimalProfit,
      gap,
      percent,
      stars,
      label: stars === 3 ? '★★★' : stars === 2 ? '★★☆' : '★☆☆'
    };
  }

  function analyzeRun(Engine, code, run) {
    assert(Engine && typeof Engine.cards === 'function', 'Engine is required');
    assert(run && (run.site === 0 || run.site === 1), 'run.site must be 0 or 1');
    const replay = run.k === 1 ? 1 : 0;
    const deck = Array.from(Engine.cards(code), pair);
    const optimal = solveOptimal(Engine, code, run.site, replay);
    const rows = Array.from(run.rows || [], row => ({
      offers: pair(row.offers),
      q: pair(row.q),
      opening: row.opening,
      profit: row.profit,
      time: row.time,
      left: row.left,
      balance: row.balance
    }));
    const playerProfit = Number.isFinite(run.profit) ? run.profit : (Number.isFinite(run.cash) ? run.cash - START : 0);
    const dayInsights = rows.map((row, day) => {
      const greedy = greedyDay(Engine, run.site, replay, row.opening, row.offers);
      const stoppedAfter = Boolean(run.stop) && day === rows.length - 1 && rows.length < DAYS;
      const optimalQ = optimal.schedule[day] || null;
      return {
        day: day + 1,
        offers: pair(row.offers),
        demand: demandTier(row.offers),
        bottleneck: bottleneckOf(Engine, run.site, replay, row, stoppedAfter),
        q: pair(row.q),
        profit: row.profit,
        greedyQ: greedy ? pair(greedy.q) : [0, 0],
        greedyProfit: greedy ? greedy.profit : 0,
        matchedGreedy: Boolean(greedy) && row.profit === greedy.profit,
        optimalQ: optimalQ ? optimalQ.slice() : null,
        matchedOptimal: Boolean(optimalQ) && row.q[0] === optimalQ[0] && row.q[1] === optimalQ[1],
        noisePoints: noiseOf(Engine, run.site, row.q)
      };
    });
    const hypotheticalNoisePoints = rows.reduce((sum, row) => sum + noiseOf(Engine, run.site, row.q), 0);
    return {
      code,
      site: run.site,
      replay,
      stage: run.stage,
      days: rows.length,
      stop: Boolean(run.stop),
      profit: playerProfit,
      cash: Number.isFinite(run.cash) ? run.cash : START + playerProfit,
      optimal,
      efficiency: rateRun(playerProfit, optimal.profit),
      dayInsights,
      hypotheticalNoisePoints,
      hypotheticalNoiseFee: hypotheticalNoisePoints,
      deck
    };
  }

  function roundOf(run) {
    if (run && (run.round === 2 || run.round === '2')) return 2;
    if (run && (run.k === 1 || run.replay === 1)) return 2;
    return 1;
  }

  function rowsOf(run) {
    return Array.isArray(run && run.rows) ? run.rows : [];
  }

  function servedOf(run, rows) {
    if (Number.isFinite(run && run.totals && run.totals.served)) return Number(run.totals.served);
    return rows.reduce((sum, row) => {
      if (Number.isFinite(row && row.served)) return sum + Number(row.served);
      const q = row && row.q ? row.q : [0, 0];
      return sum + (Number(q[0]) || 0) + (Number(q[1]) || 0);
    }, 0);
  }

  function noiseOfRun(run, rows) {
    const site = run && run.site === 1 ? 1 : 0;
    const points = site === 1 ? [2, 4] : [1, 2];
    return rows.reduce((sum, row) => {
      if (Number.isFinite(row && row.noisePoints)) return sum + Number(row.noisePoints);
      const q = row && row.q ? row.q : [0, 0];
      return sum + (Number(q[0]) || 0) * points[0] + (Number(q[1]) || 0) * points[1];
    }, 0);
  }

  function cashBeforeOf(row) {
    if (!row) return Infinity;
    if (Number.isFinite(row.cashBeforeFares)) return Number(row.cashBeforeFares);
    if (Number.isFinite(row.left)) return Number(row.left);
    return Infinity;
  }

  function playstyleBadge(run, optimal) {
    const rows = rowsOf(run);
    const days = Number.isFinite(run && run.days) ? Number(run.days) : rows.length;
    const cash = Number(run && run.cash);
    const site = run && run.site === 1 ? 1 : 0;
    const round = roundOf(run);
    const finished = days >= DAYS && !(run && run.stop);
    const served = servedOf(run, rows);
    const timeUsed = rows.reduce((sum, row) => sum + (Number(row && row.time) || 0), 0);
    const utilization = rows.length ? timeUsed / (rows.length * CAP) : 0;
    const noise = noiseOfRun(run, rows);
    const avgNoise = served > 0 ? noise / served : 0;
    const tightCash = rows.some(row => cashBeforeOf(row) <= 40);
    const optimalCash = Number.isFinite(optimal && optimal.cash) ? Number(optimal.cash)
      : Number.isFinite(optimal && optimal.closing) ? Number(optimal.closing)
      : NaN;
    const stats = {
      days,
      cash: Number.isFinite(cash) ? cash : null,
      site,
      round,
      served,
      utilization,
      avgNoise,
      tightCash,
      finished,
      optimalCash: Number.isFinite(optimalCash) ? optimalCash : null
    };
    if (Number.isFinite(cash) && Number.isFinite(optimalCash) && cash >= optimalCash) {
      return {id: 'optimal', stats};
    }
    if (finished && utilization + 1e-12 >= 0.85) {
      return {id: 'clock', stats};
    }
    if (finished && (round === 2 || site === 0) && served > 0 && avgNoise <= 1.6 + 1e-12) {
      return {id: 'quiet', stats};
    }
    if (finished && tightCash) {
      return {id: 'cash', stats};
    }
    if (finished && served >= 14) {
      return {id: 'volume', stats};
    }
    return {id: 'steady', stats};
  }

  function compareBases(Engine, code, replay) {
    assert(replay === 0 || replay === 1, 'replay must be 0 or 1');
    const yard = solveOptimal(Engine, code, 0, replay);
    const hub = solveOptimal(Engine, code, 1, replay);
    const winner = yard.profit === hub.profit ? 'tie' : yard.profit > hub.profit ? 0 : 1;
    const advantage = Math.abs(yard.profit - hub.profit);
    let flipped = false;
    let baseline = null;
    if (replay === 1) {
      baseline = compareBases(Engine, code, 0);
      flipped = baseline.winner !== winner;
    }
    return {
      code,
      replay,
      yard,
      hub,
      winner,
      advantage,
      flipped,
      baselineWinner: baseline ? baseline.winner : winner
    };
  }

  return {solveOptimal, analyzeRun, compareBases, demandTier, playstyleBadge};
})();
if (typeof module !== 'undefined') module.exports = Analytics;
if (typeof globalThis !== 'undefined') globalThis.Analytics = Analytics;
