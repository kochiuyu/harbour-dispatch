'use strict';
/**
 * Classroom coach for the Operator dispatch lesson.
 *
 * Pure, deterministic helpers: no DOM, network, or storage. Copy teaches the
 * cash-before-fares rule, the 60-minute cap, next-day rent, and Round 2's
 * HK$1 per noise point. Hints never prescribe an exact Local / Longer mix.
 *
 * Live Engine facts this module relies on:
 *   start cash HK$260 · Shared Yard rent 60 · Market Hub rent 100
 *   quote pays rent, then job cost (and Round 2 noise) before fares
 *   a day is valid only when cash-before-fares stays ≥ 0 and time ≤ 60
 *   Round 2 is run.k === 1; Engine.quote(site, replay, cash, offers, q)
 */
const Coach = (() => {
  const LANGS = ['en', 'zh-HK', 'zh-CN'];
  const CAP = 60;
  const DAYS = 5;

  const COPY = {
    rentTag: ['Rent risk', '租金風險', '租金风险'],
    rentTitle: [
      'Closing cash may miss tomorrow’s rent',
      '期末現金可能不夠支付明天租金',
      '期末现金可能不够支付明天租金'
    ],
    rentBody: [
      'This plan would close at {closing}, below the {rent} needed to open tomorrow. Rent and delivery costs leave the till before fares arrive, so a day can still cash out even when later income looks healthy. Keep enough closing cash for the next day’s fixed rent.',
      '這個計劃的期末現金為 {closing}，低於明天開業所需的 {rent}。租金和配送成本要在運費入帳前支付，因此即使之後收入看來不俗，仍可能提早斷現金。請保留足夠期末現金，支付下一天的固定租金。',
      '这个计划的期末现金为 {closing}，低于明天开业所需的 {rent}。租金和配送成本要在运费入账前支付，因此即使之后收入看来不错，仍可能提早断现金。请保留足够期末现金，支付下一天的固定租金。'
    ],
    cashTag: ['Cash first', '先看現金', '先看现金'],
    cashTitle: [
      'Operating cash is today’s limit',
      '今天的限制是營運現金',
      '今天的限制是运营现金'
    ],
    cashBody: [
      'Flight minutes are still open, but fares arrive only after every upfront cost is paid. Cash left before fares cannot fund another offered flight, so liquidity — not the 60-minute clock — is the active constraint today.',
      '飛行時間仍有剩餘，但運費要在所有預付成本支付後才入帳。收運費前的現金不足以再接一單已提供的航班，因此今天真正卡住的是流動資金，而不是 60 分鐘時鐘。',
      '飞行时间仍有剩余，但运费要在所有预付成本支付后才入账。收运费前的现金不足以再接一单已提供的航班，因此今天真正卡住的是流动资金，而不是 60 分钟时钟。'
    ],
    noiseTag: ['Net per minute', '每分鐘淨額', '每分钟净额'],
    noiseTitle: [
      'Compare margin after resident compensation',
      '先比較補償後的每分鐘利潤',
      '先比较补偿后的每分钟利润'
    ],
    noiseBody: [
      'Round 2 charges HK$1 per noise point before fares. Market Hub and Longer flights carry more points, so a higher fare is not automatically the better use of a minute. After the resident payment, Local nets {localNet}/min and Longer nets {longNet}/min — compare those margins, not the sticker fare.',
      '第二輪在收取運費前，每個噪音點須支付 HK$1。市集中心和長程航班的點數較高，因此運費較高並不代表每分鐘更划算。扣除居民補償後，短程每分鐘淨額 {localNet}，長程每分鐘淨額 {longNet}。請比較這些利潤，而不是只看運費。',
      '第二轮在收取运费前，每个噪音点须支付 HK$1。市集中心和长程航班的点数较高，因此运费较高并不代表每分钟更划算。扣除居民补偿后，短程每分钟净额 {localNet}，长程每分钟净额 {longNet}。请比较这些利润，而不是只看运费。'
    ],
    capacityTag: ['Idle capacity', '尚有運力', '尚有运力'],
    capacityTitle: [
      'See whether another flight still fits',
      '看看是否還能再飛一單',
      '看看是否还能再飞一单'
    ],
    capacityBody: [
      'Offers, minutes, and cash-before-fares still leave room for a flight that earns more than it costs, without dropping closing cash below tomorrow’s rent. Ask whether one more trip uses idle capacity or crowds out a better later choice.',
      '訂單、剩餘分鐘和收運費前現金，仍足以再飛一單淨額為正的航班，而且不會令期末現金低於明天租金。請想想：再飛一單是用掉閒置運力，還是擠掉之後更好的選擇。',
      '订单、剩余分钟和收运费前现金，仍足以再飞一单净额为正的航班，而且不会令期末现金低于明天租金。请想想：再飞一单是用掉闲置运力，还是挤掉之后更好的选择。'
    ],
    goodTag: ['Balanced plan', '計劃平衡', '计划平衡'],
    goodTitle: [
      'This plan uses today’s binding constraint',
      '這個計劃用好了今天的限制',
      '这个计划用好了今天的限制'
    ],
    goodBodyTime: [
      'Closing cash still covers the next rent, and the 60-minute clock is nearly full. You balanced flight time against keeping a liquidity buffer for later days.',
      '期末現金仍足以支付下一天租金，而 60 分鐘時間幾乎用盡。你在飛行時間和其後日子的現金緩衝之間取得了平衡。',
      '期末现金仍足以支付下一天租金，而 60 分钟时间几乎用尽。你在飞行时间和其后日子的现金缓冲之间取得了平衡。'
    ],
    goodBodyCash: [
      'Closing cash still covers the next rent, and cash-before-fares is what stops another flight. You used today’s operating cash without giving up the liquidity needed to reopen.',
      '期末現金仍足以支付下一天租金，而收運費前的現金令你無法再接一單。你用好了今天的營運現金，同時保住再開業所需的流動資金。',
      '期末现金仍足以支付下一天租金，而收运费前的现金令你无法再接一单。你用好了今天的运营现金，同时保住再开业所需的流动资金。'
    ],
    goodBodyDemand: [
      'Closing cash still covers the next rent, and every offered order is already on the plan. Demand — not leftover time or cash — is the constraint you used well today.',
      '期末現金仍足以支付下一天租金，而且所有可接訂單都已排入計劃。今天用好的限制是需求，而不是剩餘時間或現金。',
      '期末现金仍足以支付下一天租金，而且所有可接订单都已排入计划。今天用好的限制是需求，而不是剩余时间或现金。'
    ],
    receiptProfit: [
      'The day closed in profit after rent, and {limit} was the tightest limit on how far the plan could go.',
      '扣除租金後當日錄得利潤，而限制計劃走多遠的主要因素是{limit}。',
      '扣除租金后当日录得利润，而限制计划走多远的主要因素是{limit}。'
    ],
    receiptLoss: [
      'Fares did not cover rent and upfront costs, and {limit} shaped what the day could still deliver.',
      '運費未能抵銷租金和預付成本，而{limit}決定了這一天還能完成多少配送。',
      '运费未能抵销租金和预付成本，而{limit}决定了这一天还能完成多少配送。'
    ],
    receiptStop: [
      'Closing cash fell below the next day’s rent, so the run stopped: fares arrived only after today’s upfront payments and could not reopen the till.',
      '期末現金低於下一天租金，營運因而停止：運費要在今天的預付款之後才入帳，未能讓現金恢復到可以再開業。',
      '期末现金低于下一天租金，运营因而停止：运费要在今天的预付款之后才入账，未能让现金恢复到可以再开业。'
    ],
    receiptNoiseProfit: [
      'The day still closed in profit, but Round 2’s HK$1 per noise point reduced each flight’s net margin before fares arrived, so {limit} and the noise fee both shaped the result.',
      '當日仍錄得利潤，但第二輪每個噪音點 HK$1 的補償在運費入帳前已削減每單淨額，因此{limit}和噪音費用都影響了結果。',
      '当日仍录得利润，但第二轮每个噪音点 HK$1 的补偿在运费入账前已削减每单净额，因此{limit}和噪音费用都影响了结果。'
    ],
    receiptNoiseLoss: [
      'The day closed at a loss, and Round 2’s HK$1 per noise point thinned each flight’s margin before fares arrived, while {limit} remained the day’s operating limit.',
      '當日錄得虧損；第二輪每個噪音點 HK$1 的補償在運費入帳前已收窄每單利潤，而{limit}仍是這一天的營運限制。',
      '当日录得亏损；第二轮每个噪音点 HK$1 的补偿在运费入账前已收窄每单利润，而{limit}仍是这一天的运营限制。'
    ],
    limitTime: ['the 60-minute clock', '60 分鐘時鐘', '60 分钟时钟'],
    limitCash: ['cash before fares', '收運費前的現金', '收运费前的现金'],
    limitDemand: ['the day’s order book', '當日訂單量', '当日订单量'],
    limitFull: ['using the full hour', '用盡整個小時', '用尽整个小时'],
    checkRent: [
      'If this base charges a higher daily rent, how many extra profitable flights are needed just to stand still?',
      '如果這個基地每日租金較高，要多飛多少單有利潤的航班，才僅僅打和？',
      '如果这个基地每日租金较高，要多飞多少单有利润的航班，才仅仅打和？'
    ],
    checkSpeed: [
      'Which base turns one scarce hour into more completed flights, and is that speed worth the extra rent?',
      '哪個基地能把稀缺的一小時變成更多完成航班？這樣的速度是否值得多付租金？',
      '哪个基地能把稀缺的一小时变成更多完成航班？这样的速度是否值得多付租金？'
    ],
    checkCashNoise: [
      'After rent and job costs leave the till, will cash-before-fares still fund the day — and in Round 2, how does HK$1 per noise point change that liquidity?',
      '交租和支付每單成本之後，收運費前的現金是否仍夠應付當天？到了第二輪，每個噪音點 HK$1 又會怎樣改變這筆流動資金？',
      '交租和支付每单成本之后，收运费前的现金是否仍够应付当天？到了第二轮，每个噪音点 HK$1 又会怎样改变这笔流动资金？'
    ]
  };

  function langIndex(lang) {
    const index = LANGS.indexOf(lang);
    return index < 0 ? 0 : index;
  }

  function text(key, lang) {
    return COPY[key][langIndex(lang)];
  }

  function fill(template, values) {
    return String(template).replace(/\{(\w+)\}/g, (_, name) => (
      Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : ''
    ));
  }

  function money(n) {
    const value = Math.round(Number(n) || 0);
    return (value < 0 ? '−' : '') + 'HK$' + Math.abs(value);
  }

  function perMin(net, minutes) {
    const value = Number(net) / Number(minutes);
    if (!Number.isFinite(value) || !Number.isFinite(minutes) || minutes === 0) return 'HK$0.00';
    const sign = value < 0 ? '−' : '';
    return sign + 'HK$' + Math.abs(value).toFixed(2);
  }

  function pair(value) {
    return [Number(value && value[0]) || 0, Number(value && value[1]) || 0];
  }

  function replayOf(run) {
    return run && run.k === 1 ? 1 : 0;
  }

  /** Current classroom day, 1–5. Engine.read exposes `days` (completed); UI may pass `day`. */
  function dayNumber(run) {
    if (run && Number.isInteger(run.day) && run.day >= 1) return run.day;
    if (run && run.stage === 'plan') return (Number(run.days) || 0) + 1;
    return Number(run && run.days) || 0;
  }

  function chargeOf(Engine, site, replay, lane) {
    const siteInfo = Engine.sites[site];
    return siteInfo.cost[lane] + (replay ? siteInfo.points[lane] : 0);
  }

  function netOf(Engine, site, replay, lane) {
    return Engine.fare[lane] - chargeOf(Engine, site, replay, lane);
  }

  function quoteOf(Engine, run) {
    const today = run.today || {};
    const offers = pair(today.offers || (run.offers) || [0, 0]);
    const q = pair(run.q || today.q || [0, 0]);
    return Engine.quote(run.site, replayOf(run), run.cash, offers, q);
  }

  function leftoverLanes(quote) {
    return [0, 1].filter(lane => quote.q[lane] < quote.offers[lane]);
  }

  function canFitTime(Engine, site, quote, lane) {
    return quote.time + Engine.sites[site].time[lane] <= CAP;
  }

  function canFund(Engine, site, replay, quote, lane) {
    return quote.left >= chargeOf(Engine, site, replay, lane);
  }

  /**
   * Cash-before-fares bottleneck: a leftover offer still fits in the remaining
   * minutes, but the till cannot pay that flight before fares arrive.
   */
  function cashCapsPlan(Engine, run, quote) {
    const replay = replayOf(run);
    const leftover = leftoverLanes(quote);
    if (!leftover.length) return false;
    const timeOpen = leftover.some(lane => canFitTime(Engine, run.site, quote, lane));
    if (!timeOpen) return false;
    return leftover.some(lane => canFitTime(Engine, run.site, quote, lane) && !canFund(Engine, run.site, replay, quote, lane));
  }

  function rentDanger(Engine, run, quote) {
    const day = dayNumber(run);
    if (day >= DAYS) return false;
    return quote.closing < Engine.sites[run.site].rent;
  }

  function noiseLesson(run, quote) {
    if (replayOf(run) !== 1) return false;
    // Market Hub posts higher points than Shared Yard; Longer flights post more than Local.
    return run.site === 1 || quote.offers[1] > 0 || quote.q[1] > 0;
  }

  function nextClosingAfter(Engine, run, quote, lane) {
    const next = quote.q.slice();
    next[lane] += 1;
    return Engine.quote(run.site, replayOf(run), run.cash, quote.offers, next);
  }

  /**
   * Another offered flight still fits in time and cash-before-fares, earns a
   * positive margin, and does not leave closing cash below tomorrow's rent.
   */
  function unusedProfitableFlight(Engine, run, quote) {
    const replay = replayOf(run);
    const day = dayNumber(run);
    const rent = Engine.sites[run.site].rent;
    for (const lane of leftoverLanes(quote)) {
      if (!canFitTime(Engine, run.site, quote, lane)) continue;
      if (!canFund(Engine, run.site, replay, quote, lane)) continue;
      if (netOf(Engine, run.site, replay, lane) <= 0) continue;
      const trial = nextClosingAfter(Engine, run, quote, lane);
      if (!trial.valid) continue;
      if (day < DAYS && trial.closing < rent) continue;
      return true;
    }
    return false;
  }

  function bindingConstraint(Engine, run, quote) {
    const leftover = leftoverLanes(quote);
    if (!leftover.length) return 'demand';
    if (quote.time >= CAP) return 'time';
    const replay = replayOf(run);
    const timeOpen = leftover.some(lane => canFitTime(Engine, run.site, quote, lane));
    const cashOpen = leftover.some(lane => canFund(Engine, run.site, replay, quote, lane));
    if (!timeOpen && cashOpen) return 'time';
    if (!cashOpen && timeOpen) return 'cash';
    if (!timeOpen && !cashOpen) {
      const timeShare = (CAP - quote.time) / CAP;
      const cashShare = quote.left / Math.max(1, quote.balance);
      return timeShare <= cashShare ? 'time' : 'cash';
    }
    if (CAP - quote.time < Math.min(Engine.sites[run.site].time[0], Engine.sites[run.site].time[1])) return 'time';
    return quote.time >= 48 ? 'time' : 'demand';
  }

  function healthyLiquidity(Engine, run, quote) {
    if (quote.left < 0) return false;
    if (dayNumber(run) < DAYS && quote.closing < Engine.sites[run.site].rent) return false;
    return true;
  }

  function wellBalanced(Engine, run, quote) {
    if (!healthyLiquidity(Engine, run, quote)) return false;
    if (unusedProfitableFlight(Engine, run, quote)) return false;
    const leftover = leftoverLanes(quote);
    if (!leftover.length) return true;
    if (quote.time >= 48) return true;
    const replay = replayOf(run);
    const timeOpen = leftover.some(lane => canFitTime(Engine, run.site, quote, lane));
    if (!timeOpen) return true;
    const cashOpen = leftover.some(lane => canFitTime(Engine, run.site, quote, lane) && canFund(Engine, run.site, replay, quote, lane));
    return !cashOpen;
  }

  function hint(level, tag, title, body) {
    return {level, tag, title, body};
  }

  /**
   * Live planning hint for the current day.
   * @returns {{level: 'warn'|'tip'|'good', tag: string, title: string, body: string}|null}
   */
  function dayHint(Engine, run, lang) {
    if (!Engine || typeof Engine.quote !== 'function' || !run || run.stage !== 'plan') return null;
    if (run.site !== 0 && run.site !== 1) return null;
    let quote;
    try { quote = quoteOf(Engine, run); }
    catch { return null; }
    if (!quote || quote.closed || !quote.valid) return null;

    const locale = LANGS.includes(lang) ? lang : 'en';
    const rent = Engine.sites[run.site].rent;

    if (rentDanger(Engine, run, quote)) {
      return hint(
        'warn',
        'rent',
        text('rentTitle', locale),
        fill(text('rentBody', locale), {closing: money(quote.closing), rent: money(rent)})
      );
    }

    if (cashCapsPlan(Engine, run, quote)) {
      return hint('tip', 'cash', text('cashTitle', locale), text('cashBody', locale));
    }

    if (noiseLesson(run, quote)) {
      const replay = 1;
      return hint(
        'tip',
        'noise',
        text('noiseTitle', locale),
        fill(text('noiseBody', locale), {
          localNet: perMin(netOf(Engine, run.site, replay, 0), Engine.sites[run.site].time[0]),
          longNet: perMin(netOf(Engine, run.site, replay, 1), Engine.sites[run.site].time[1])
        })
      );
    }

    if (unusedProfitableFlight(Engine, run, quote)) {
      return hint('tip', 'capacity', text('capacityTitle', locale), text('capacityBody', locale));
    }

    if (wellBalanced(Engine, run, quote)) {
      const kind = bindingConstraint(Engine, run, quote);
      const bodyKey = kind === 'cash' ? 'goodBodyCash' : kind === 'demand' ? 'goodBodyDemand' : 'goodBodyTime';
      return hint('good', 'balanced', text('goodTitle', locale), text(bodyKey, locale));
    }

    return hint('tip', 'capacity', text('capacityTitle', locale), text('capacityBody', locale));
  }

  function rowBottleneck(Engine, row, run) {
    const site = run.site;
    const replay = replayOf(run);
    const quote = row || {};
    const offers = pair(quote.offers);
    const q = pair(quote.q);
    if (quote.time === CAP) return 'full';
    const leftover = [0, 1].filter(lane => q[lane] < offers[lane]);
    if (!leftover.length) return 'demand';
    const timeLeft = CAP - quote.time;
    const timeOk = leftover.some(lane => timeLeft >= Engine.sites[site].time[lane]);
    const cashOk = leftover.some(lane => quote.left >= chargeOf(Engine, site, replay, lane));
    if (!timeOk && cashOk) return 'time';
    if (!cashOk && timeOk) return 'cash';
    if (!timeOk && !cashOk) {
      return timeLeft / CAP <= quote.left / Math.max(1, quote.balance) ? 'time' : 'cash';
    }
    return timeLeft / CAP <= quote.left / Math.max(1, quote.balance) ? 'time' : 'cash';
  }

  function limitWord(kind, lang) {
    if (kind === 'cash') return text('limitCash', lang);
    if (kind === 'demand') return text('limitDemand', lang);
    if (kind === 'full') return text('limitFull', lang);
    return text('limitTime', lang);
  }

  /**
   * One-sentence economic reflection for a finished daily receipt.
   * @returns {{tag: string, text: string}}
   */
  function receiptReflection(Engine, row, run, lang) {
    const locale = LANGS.includes(lang) ? lang : 'en';
    const safeRow = row || {};
    const safeRun = run || {};
    const profit = Number(safeRow.profit);
    const day = Number(safeRun.days) || 0;
    const rent = Engine && Engine.sites && (safeRun.site === 0 || safeRun.site === 1)
      ? Engine.sites[safeRun.site].rent
      : 0;
    const stopped = Boolean(safeRun.stop) || (day > 0 && day < DAYS && Number(safeRow.closing) < rent);
    if (stopped) {
      return {tag: 'stop', text: text('receiptStop', locale)};
    }

    let kind = 'demand';
    try { kind = rowBottleneck(Engine, safeRow, safeRun); }
    catch { kind = 'demand'; }
    const limit = limitWord(kind, locale);
    const replay = replayOf(safeRun);

    if (replay === 1) {
      const key = profit >= 0 ? 'receiptNoiseProfit' : 'receiptNoiseLoss';
      return {tag: 'noise', text: fill(text(key, locale), {limit})};
    }
    if (profit >= 0) {
      return {tag: 'profit', text: fill(text('receiptProfit', locale), {limit})};
    }
    return {tag: 'loss', text: fill(text('receiptLoss', locale), {limit})};
  }

  /**
   * Three classroom questions for choosing a base. Illustrative prompts only.
   * @returns {string[]}
   */
  function baseChecklist(lang) {
    const locale = LANGS.includes(lang) ? lang : 'en';
    return [text('checkRent', locale), text('checkSpeed', locale), text('checkCashNoise', locale)];
  }

  return {dayHint, receiptReflection, baseChecklist};
})();
if (typeof module !== 'undefined') module.exports = Coach;
if (typeof globalThis !== 'undefined') globalThis.Coach = Coach;
