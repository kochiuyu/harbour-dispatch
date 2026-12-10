/* Illustrative classroom money for the Kowloon Park formation exercise.
   The standard case, five formations and 80 drones, matches the harbour
   light show's completed-show fee and operating cost. None of these
   rates is an official or real-world price. */
const KowloonParkEconomics = (() => {
  'use strict';
  const rates = {
    feeFormation: 1600,
    feeDrone: 50,
    site: 100,
    launch: 30,
    rehearsal: 100,
    placement: 10
  };
  function quote(formations, drones) {
    if (!Number.isInteger(formations) || formations < 1) throw new RangeError('formations');
    if (!Number.isInteger(drones) || drones < 1) throw new RangeError('drones');
    const feeFormations = rates.feeFormation * formations;
    const feeDrones = rates.feeDrone * drones;
    const fee = feeFormations + feeDrones;
    const launch = rates.launch * drones;
    const rehearsal = rates.rehearsal * formations;
    const placement = rates.placement * drones * formations;
    const cost = rates.site + launch + rehearsal + placement;
    return {
      formations, drones, fee, cost, net: fee - cost,
      feeFormations, feeDrones, site: rates.site, launch, rehearsal, placement
    };
  }
  return { rates, quote };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = KowloonParkEconomics;
