/* Deterministic classroom model. All times are minutes after 09:00 HKT; money is HKD. */
const AirportMarket = (() => {
  'use strict';
  const slots = [15, 45, 75, 105];
  const seats = 2;
  const turnaround = 8;
  const recharge = 10;
  const routes = {
    SZX: {flight:20, legCost:750, gate:20},
    MFM: {flight:22, legCost:850, gate:18}
  };
  // Scheduled and handling times below are teaching assumptions for the whole transfer.
  const rivals = {
    SZX: [
      {mode:'coach', fare:180, first:0, every:30, check:10, bagCheck:5, ride:78, onward:22},
      {mode:'ferry', fare:300, first:30, every:60, check:30, bagCheck:30, ride:47, onward:28}
    ],
    MFM: [
      {mode:'bridge', fare:320, first:15, every:45, check:15, bagCheck:10, ride:45, onward:45}
    ]
  };
  // id, destination, ready at transfer desk, gate closes, checked bag, ferry eligibility,
  // time value per minute, maximum air spend, value of making the onward connection.
  const travellers = [
    ['S1','SZX',0,83,false,true,8,1050,950],
    ['M1','MFM',0,87,false,false,8,1200,1150],
    ['S2','SZX',2,86,false,false,7,850,850],
    ['M2','MFM',6,105,false,false,6,1050,880],
    ['S3','SZX',18,190,true,true,2,550,400],
    ['S4','SZX',29,119,true,true,7,1100,900],
    ['M3','MFM',42,160,true,false,3,720,520],
    ['S5','SZX',59,138,false,true,10,1150,1100],
    ['M4','MFM',61,145,false,false,9,1300,1300],
    ['S6','SZX',64,210,false,true,3,540,350],
    ['M5','MFM',82,204,false,false,4,850,640],
    ['S7','SZX',90,158,false,false,8,1000,950],
    ['S8','SZX',95,170,false,true,7,850,800]
  ].map(([id,route,ready,deadline,bag,ferry,value,limit,miss]) =>
    ({id,route,ready,deadline,bag,ferry,value,limit,miss}));
  function initial(network = false) {
    return {network, fares:{SZX:800,MFM:900}, schedule:['SZX','','','']};
  }
  function readyAgain(route, departure) {
    return departure + 2 * routes[route].flight + turnaround + recharge;
  }
  function conflict(schedule) {
    let ready = 0;
    for (const [i, route] of schedule.entries()) {
      if (!route) continue;
      if (slots[i] < ready) return {slot:slots[i],ready};
      ready = readyAgain(route, slots[i]);
    }
    return null;
  }
  function groundOptions(p) {
    return rivals[p.route].filter(c => c.mode !== 'ferry' || p.ferry).map(c => {
      const earliest = p.ready + c.check + (p.bag ? c.bagCheck : 0);
      const departure = c.first + c.every * Math.max(0, Math.ceil((earliest - c.first) / c.every));
      const gate = departure + c.ride + c.onward + (p.bag ? 6 : 0);
      return {mode:c.mode, departure, gate, fare:c.fare};
    });
  }
  function burden(p, option) {
    return option.fare + (option.gate - p.ready) * p.value + (option.gate > p.deadline ? p.miss : 0);
  }
  function run(plan, passengers = travellers) {
    if (!plan || typeof plan.network !== 'boolean' || !Array.isArray(plan.schedule) ||
        plan.schedule.length !== slots.length || !plan.fares ||
        !['SZX','MFM'].every(k => Number.isInteger(plan.fares[k]) && plan.fares[k] >= 0 && plan.fares[k] <= 2000) ||
        !Array.from(plan.schedule).every(k => k === '' || k === 'SZX' || (plan.network && k === 'MFM'))) {
      throw new RangeError('Invalid airport market plan');
    }
    if (conflict(plan.schedule)) throw new RangeError('Aircraft unavailable for selected departure');
    const flights = [];
    for (const [i, route] of plan.schedule.entries()) {
      if (route) flights.push({route, departure:slots[i], arrival:slots[i] + routes[route].flight, booked:[]});
    }
    const people = passengers.filter(p => plan.network || p.route === 'SZX').map(p => {
      const ground = groundOptions(p).sort((a,b) => burden(p,a) - burden(p,b) || a.gate - b.gate)[0];
      const offered = flights.filter(f => f.route === p.route);
      const possible = offered.filter(f => f.departure >= p.ready + 8 + (p.bag ? 7 : 0)).map(f => {
        const gate = f.arrival + routes[p.route].gate + (p.bag ? 6 : 0);
        const air = {mode:'air', departure:f.departure, fare:plan.fares[p.route], gate};
        const ceiling = Math.min(p.limit, burden(p,ground) - burden(p,{...air,fare:0}));
        return {air,flight:f,ceiling};
      });
      // Earlier departures always arrive earlier. Travellers book in ready-time order.
      const preferred = possible.filter(op => op.air.fare <= op.ceiling);
      const seat = preferred.find(op => op.flight.booked.length < seats);
      const comparison = seat || possible.find(op => op.flight.booked.length < seats) || possible[0];
      let chosen = ground;
      let reason;
      if (seat) {
        seat.flight.booked.push(p.id);
        chosen = seat.air;
        reason = ground.gate > p.deadline && chosen.gate <= p.deadline ? 'protect' : 'timeValue';
      } else if (preferred.length) reason = 'soldOut';
      else if (!offered.length) reason = 'noService';
      else if (!possible.length) reason = 'tooEarly';
      else reason = 'price';
      return {...p, chosen, ground, reason, ceiling:comparison?.ceiling ?? null,
        airGate:comparison?.air.gate ?? null, made:chosen.gate <= p.deadline};
    });
    const legs = [];
    let cost = 0;
    for (const f of flights) {
      const r = routes[f.route];
      legs.push({from:'HKG',to:f.route,departure:f.departure,arrival:f.arrival,load:f.booked.length});
      const back = f.arrival + turnaround;
      legs.push({from:f.route,to:'HKG',departure:back,arrival:back+r.flight,load:0});
      cost += 2 * r.legCost;
    }
    const sold = people.filter(p => p.chosen.mode === 'air');
    const revenue = sold.reduce((sum,p) => sum+p.chosen.fare,0);
    return {plan:{network:plan.network,fares:{...plan.fares},schedule:[...plan.schedule]},
      people, flights, legs, offered:flights.length * seats, sold:sold.length, revenue, cost,
      profit:revenue-cost, connections:people.filter(p=>p.made).length};
  }
  // Chances out of ten that the second traveller buys at each fare.
  // One draw per morning keeps the two offers comparable.
  const bookingForecast = {SZX:{800:9,1000:2}, MFM:{800:9,1000:8}};
  function priceFlight(route, fare, draw) {
    if (!Object.hasOwn(routes, route)) throw new RangeError('Unknown airport');
    const plan = initial(route === 'MFM');
    plan.schedule[0] = route;
    plan.fares[route] = fare;
    if (draw === undefined) return run(plan);
    if (!Number.isInteger(draw) || draw < 0 || draw >= 10) throw new RangeError('Invalid demand draw');
    const forecast = bookingForecast[route];
    const limit = draw < forecast[1000] ? 1100 : draw < forecast[800] ? 900 : 700;
    const shopper = route === 'SZX' ? 'S2' : 'M2';
    return run(plan, travellers.map(p => p.id === shopper ? {...p, limit} : p));
  }
  return {slots,seats,routes,rivals,turnaround,recharge,travellers,initial,readyAgain,conflict,groundOptions,run,priceFlight,bookingForecast};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = AirportMarket;
