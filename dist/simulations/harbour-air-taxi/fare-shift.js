/* Three simulated transfer markets, with one booking enquiry per route challenge. */
const AirportFareShift = (() => {
  'use strict';
  const market = typeof module === 'undefined' ? AirportMarket : require('./market.js');
  const days = 3;
  const low = 800, high = 1000;
  const mixed = {800:9,1000:5};
  const scarceGroundSeats = {800:10,1000:8};
  const extraGroundSeats = {800:10,1000:2};
  function brief(route, index) {
    if (index === 0) return {key:route === 'SZX' ? 'groundAvailable' : 'tightGates', forecast:market.bookingForecast[route]};
    if (index === 1) return {key:'mixedGates', forecast:mixed};
    return route === 'SZX' ? {key:'groundScarce', forecast:scarceGroundSeats} : {key:'groundExtra', forecast:extraGroundSeats};
  }
  function start(previousDraws) {
    const draws = previousDraws ? previousDraws.slice() : Array.from({length:days}, () => Math.floor(Math.random() * 10));
    return {draws, fares:[], index:0, called:null};
  }
  function restore(saved) {
    if (!saved || !Array.isArray(saved.draws) || saved.draws.length !== days ||
        !saved.draws.every(d => Number.isInteger(d) && d >= 0 && d < 10) ||
        !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= days ||
        !Array.isArray(saved.fares) || ![saved.index, saved.index + 1].includes(saved.fares.length) ||
        !saved.fares.every(f => f === low || f === high) ||
        !(saved.called === null || (Number.isInteger(saved.called) && saved.called >= 0 && saved.called <= saved.index))) return start();
    return {draws:saved.draws.slice(), fares:saved.fares.slice(), index:saved.index, called:saved.called};
  }
  function call(shift) {
    if (shift.called !== null || shift.fares.length !== shift.index) return false;
    shift.called = shift.index;
    return true;
  }
  function book(shift, fare) {
    if ((fare !== low && fare !== high) || shift.fares.length !== shift.index) return false;
    shift.fares.push(fare);
    return true;
  }
  function advance(shift) {
    if (shift.index + 1 >= days || shift.fares.length !== shift.index + 1) return false;
    shift.index++;
    return true;
  }
  function flight(route, shift, index, fare) {
    return market.priceFlight(route, fare, shift.draws[index], brief(route,index).forecast);
  }
  function accounts(route, shift, count = shift.fares.length) {
    const rows = shift.fares.slice(0,count).map((fare,i) => {
      const lower = flight(route,shift,i,low), higher = flight(route,shift,i,high);
      const result = fare === low ? lower : higher;
      return {fare, sold:result.sold, profit:result.profit, lowProfit:lower.profit, highProfit:higher.profit};
    });
    const sum = field => rows.reduce((n,row) => n + row[field],0);
    return {rows, total:sum('profit'), alwaysLow:sum('lowProfit'), alwaysHigh:sum('highProfit')};
  }
  return {days,brief,start,restore,call,book,advance,flight,accounts};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = AirportFareShift;
