const HarbourShowEconomics = (() => {
  const terms = { fee: 12000, operating: 7000, waiting: 1200, cancellation: 2000 };
  function ledger(action, feeIfFlying) {
    const cancelled = action === 'cancel';
    const fee = cancelled ? 0 : feeIfFlying;
    const operating = cancelled ? 0 : terms.operating;
    const waiting = action === 'delay' ? terms.waiting : 0;
    const cancellation = cancelled ? terms.cancellation : 0;
    return { fee, operating, waiting, cancellation,
      net: fee - operating - waiting - cancellation };
  }
  return { terms, ledger };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HarbourShowEconomics;
