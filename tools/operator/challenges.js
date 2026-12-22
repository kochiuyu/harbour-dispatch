'use strict';
/**
 * Curated classroom Operator challenges.
 *
 * Pure, deterministic catalogue: no DOM, network, or storage. Each code is a
 * valid Engine scenario (`OP1-M-CLASS` or `OP1-[QMB]-[0-9A-F]{8}`). Copy stays
 * inside the fictional classroom model and does not prescribe Local / Longer
 * mixes.
 *
 * Live Engine facts this module relies on:
 *   start cash HK$260 · Shared Yard rent 60 · Market Hub rent 100
 *   quote pays rent, then job cost (and Round 2 noise) before fares
 *   a day is valid only when cash-before-fares stays ≥ 0 and time ≤ 60
 */
const OperatorChallenges = (() => {
  const LANGS = ['en', 'zh-HK', 'zh-CN'];
  const CODE_RE = /^OP1-[QMB]-[0-9A-F]{8}$/;
  const CLASSROOM = 'OP1-M-CLASS';

  const CATALOGUE = [
    {
      id: 'classroom',
      code: CLASSROOM,
      level: 'M',
      difficulty: 'intro',
      title: [
        'Classroom baseline',
        '課堂基準情境',
        '课堂基准情境'
      ],
      badge: [
        'Shared start',
        '共同起點',
        '共同起点'
      ],
      blurb: [
        'A mixed five-day order book the whole class can share while comparing rent, turnaround speed, and cash before fares.',
        '這是全班共用的五日混合訂單，方便一起比較租金、周轉速度，以及收運費前的現金。',
        '这是全班共用的五日混合订单，方便一起比较租金、周转速度，以及收运费前的现金。'
      ],
      question: [
        'Before the orders appear, which base would you lock in, and what evidence would change that choice?',
        '訂單出現之前，你會鎖定哪個基地？甚麼證據會令你改變這個選擇？',
        '订单出现之前，你会锁定哪个基地？什么证据会令你改变这个选择？'
      ]
    },
    {
      id: 'policy-flip',
      code: 'OP1-M-00001347',
      level: 'M',
      difficulty: 'tricky',
      title: [
        'When the rule changes',
        '規則一改，排序也改',
        '规则一改，排序也改'
      ],
      badge: [
        'Round 2 twist',
        '第二輪轉折',
        '第二轮转折'
      ],
      blurb: [
        'The same orders return in Round 2 with a fictional HK$1 charge for each noise point, paid before fares arrive.',
        '第二輪沿用同一批訂單，並在收運費前按每個模擬噪音點收取虛構的 HK$1。',
        '第二轮沿用同一批订单，并在收运费前按每个模拟噪音点收取虚构的 HK$1。'
      ],
      question: [
        'If Round 1 cash ranks one base ahead, why might Round 2 reverse that ranking?',
        '如果首輪現金讓某個基地領先，為甚麼第二輪可能把這個排序倒轉？',
        '如果首轮现金让某个基地领先，为什么第二轮可能把这个排序倒转？'
      ]
    },
    {
      id: 'liquidity-squeeze',
      code: 'OP1-M-000020B0',
      level: 'M',
      difficulty: 'tricky',
      title: [
        'Cash before the fares',
        '運費未到，現金先緊',
        '运费未到，现金先紧'
      ],
      badge: [
        'Cash runs thin',
        '現金偏緊',
        '现金偏紧'
      ],
      blurb: [
        'Early Market Hub days can drain cash-before-fares, so a thin till may block the next flight or tomorrow’s rent.',
        '市集中心開局幾天可能把收運費前的現金抽得很緊，錢不夠就接不了下一單，也可能付不出明天租金。',
        '市集中心开局几天可能把收运费前的现金抽得很紧，钱不够就接不了下一单，也可能付不出明天租金。'
      ],
      question: [
        'When fares arrive only after rent and job costs, how do you keep enough cash to reopen tomorrow?',
        '運費要在租金和每單成本之後才入帳，你怎樣保留足夠現金，好讓明天仍能開業？',
        '运费要在租金和每单成本之后才入账，你怎样保留足够现金，好让明天仍能开业？'
      ]
    },
    {
      id: 'quiet-survival',
      code: 'OP1-Q-000008E1',
      level: 'Q',
      difficulty: 'standard',
      title: [
        'Quiet five-day survival',
        '淡靜五日求存',
        '淡静五日求存'
      ],
      badge: [
        'Thin demand',
        '淡靜需求',
        '淡静需求'
      ],
      blurb: [
        'Orders stay thin, so the daily rent bill can matter more than a faster turnaround.',
        '訂單一直偏少，每日租金可能比更快的周轉更關鍵。',
        '订单一直偏少，每日租金可能比更快的周转更关键。'
      ],
      question: [
        'On a quiet book, is extra speed worth the higher fixed rent?',
        '訂單淡靜時，較快的速度是否值得付出較高的固定租金？',
        '订单淡静时，较快的速度是否值得付出较高的固定租金？'
      ]
    },
    {
      id: 'peak-rush',
      code: 'OP1-B-00000636',
      level: 'B',
      difficulty: 'standard',
      title: [
        'Peak-hour rush',
        '繁忙時段搶時間',
        '繁忙时段抢时间'
      ],
      badge: [
        'Hour runs out',
        '時間用盡',
        '时间用尽'
      ],
      blurb: [
        'The order book stays packed, so the 60-minute clock is the scarce resource on every busy day.',
        '訂單一直擠滿，每個繁忙日真正稀缺的都是那 60 分鐘。',
        '订单一直挤满，每个繁忙日真正稀缺的都是那 60 分钟。'
      ],
      question: [
        'When the hour runs out before the orders do, what is a faster turnaround worth?',
        '如果時間先用完、訂單還在，更快的周轉值多少？',
        '如果时间先用完、订单还在，更快的周转值多少？'
      ]
    }
  ];

  function freezeChallenge(entry) {
    return Object.freeze({
      id: entry.id,
      code: entry.code,
      level: entry.level,
      difficulty: entry.difficulty,
      title: Object.freeze(entry.title.slice()),
      badge: Object.freeze(entry.badge.slice()),
      blurb: Object.freeze(entry.blurb.slice()),
      question: Object.freeze(entry.question.slice())
    });
  }

  const CHALLENGES = Object.freeze(CATALOGUE.map(freezeChallenge));

  function langIndex(lang) {
    const index = LANGS.indexOf(lang);
    return index < 0 ? 0 : index;
  }

  function localize(entry, lang) {
    const index = langIndex(lang);
    return Object.freeze({
      id: entry.id,
      code: entry.code,
      level: entry.level,
      difficulty: entry.difficulty,
      title: entry.title[index],
      badge: entry.badge[index],
      blurb: entry.blurb[index],
      question: entry.question[index]
    });
  }

  function isScenarioCode(code) {
    return code === CLASSROOM || (typeof code === 'string' && CODE_RE.test(code));
  }

  /**
   * Localized challenge cards for classroom pickers.
   * Unknown languages fall back to English.
   * @returns {ReadonlyArray<{id: string, code: string, level: 'Q'|'M'|'B', difficulty: string, title: string, badge: string, blurb: string, question: string}>}
   */
  function getChallenges(lang) {
    return Object.freeze(CHALLENGES.map(entry => localize(entry, lang)));
  }

  /**
   * Look up one challenge by Engine scenario code.
   * @returns {object|null}
   */
  function getChallengeByCode(code, lang) {
    if (!isScenarioCode(code)) return null;
    const entry = CHALLENGES.find(item => item.code === code);
    return entry ? localize(entry, lang) : null;
  }

  return {CHALLENGES, getChallenges, getChallengeByCode};
})();
if (typeof module !== 'undefined') module.exports = OperatorChallenges;
if (typeof window !== 'undefined') window.OperatorChallenges = OperatorChallenges;
if (typeof globalThis !== 'undefined') globalThis.OperatorChallenges = OperatorChallenges;
