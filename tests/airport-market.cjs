const {test} = require('node:test');
const assert = require('node:assert/strict');
const market = require('../dist/simulations/harbour-air-taxi/market.js');

function offer(schedule, fare=800, network=false) {
  return {network, fares:{SZX:fare,MFM:900}, schedule};
}
const early=['SZX','','',''];

test('the ten possible mornings reproduce the displayed booking chances at both prices', () => {
  for (const route of ['SZX','MFM']) {
    const counts = {800:0, 1000:0};
    for (let draw = 0; draw < 10; draw++) {
      const lower = market.priceFlight(route,800,draw);
      const higher = market.priceFlight(route,1000,draw);
      assert.deepEqual(lower.people.map(p => p.limit),higher.people.map(p => p.limit));
      assert.ok(higher.sold <= lower.sold);
      for (const result of [lower,higher]) {
        const fare = result.plan.fares[route];
        assert.ok(result.sold === 1 || result.sold === 2);
        counts[fare] += result.sold - 1;
        assert.equal(result.profit, fare * result.sold - result.cost);
        assert.deepEqual(result.legs.map(leg => leg.load), [result.sold,0]);
      }
    }
    assert.deepEqual(counts,market.bookingForecast[route]);
    assert.deepEqual(counts,{800:9,1000:route === 'SZX' ? 2 : 8});
    assert.deepEqual(market.priceFlight(route,800,9),market.priceFlight(route,800,9));
    assert.throws(() => market.priceFlight(route,800,10),RangeError);
  }
});

test('the same high and low fares illustrate opposite profit decisions with the same passengers', () => {
  for (const [route, lowProfit, highProfit, switches] of [
    ['SZX', 100, -500, [['S2','coach']]],
    ['MFM', -100, 300, []]
  ]) {
    const low = market.priceFlight(route,800);
    const high = market.priceFlight(route,1000);
    assert.deepEqual([low.profit,high.profit], [lowProfit,highProfit]);
    assert.deepEqual(low.plan.schedule,high.plan.schedule);
    assert.equal(low.cost,high.cost);
    const buyers = low.flights[0].booked;
    assert.equal(buyers.length,2);
    assert.deepEqual(high.people.filter(p=>buyers.includes(p.id) && p.chosen.mode!=='air')
      .map(p=>[p.id,p.chosen.mode]),switches);
    assert.deepEqual([low.legs[0].load,high.legs[0].load],[2,2-switches.length]);
  }
});

test('the fare challenge keeps one two-seat departure and its empty return for every price', () => {
  for (const [route, cost, bestFare, bestProfit] of [['SZX',1500,850,200], ['MFM',1700,1050,400]]) {
    const outcomes = [];
    for (let fare=0; fare<=2000; fare+=50) {
      const run = market.priceFlight(route, fare);
      assert.deepEqual(run.plan.schedule, [route,'','','']);
      assert.deepEqual([run.offered, run.legs[0].departure, run.legs[1].load, run.cost], [2,15,0,cost]);
      assert.equal(run.profit, fare*run.sold-cost);
      outcomes.push([fare, run.profit]);
    }
    assert.deepEqual(outcomes.sort((a,b)=>b[1]-a[1])[0], [bestFare,bestProfit]);
  }
});

test('changing only price reproduces the three classroom break-even examples',()=>{
  for (const [fare,sold,profit] of [[600,2,-300],[800,2,100],[1000,1,-500]]) {
    const r=market.run(offer(early,fare));
    assert.deepEqual([r.sold,r.profit,r.cost,r.offered],[sold,profit,1500,2]);
    const [one,two]=r.people;
    assert.deepEqual([one.ceiling,two.ceiling],[1050,850]);
    assert.equal(two.chosen.mode,fare>850?'coach':'air');
    assert.equal(two.made,fare<=850);
    assert.deepEqual(r.legs.map(l=>l.load),[sold,0]);
  }
});

test('no departures produces zero operating cost while rivals still carry passengers',()=>{
  const r=market.run(offer(['','','','']));
  assert.deepEqual([r.legs.length,r.profit,r.cost,r.offered,r.sold],[0,0,0,0,0]);
  assert.ok(r.people.some(p=>p.made));
  assert.ok(r.people.every(p=>p.reason==='noService' && p.chosen===p.ground));
  assert.ok(r.people.some(p=>p.chosen.mode==='ferry'));
});

test('adding a second departure at the same fare saves a connection but can reduce profit',()=>{
  const a=market.run(offer(early)),b=market.run(offer(['SZX','','SZX','']));
  assert.equal(b.sold,a.sold+1);
  assert.equal(b.connections,a.connections+1);
  assert.equal(b.profit,a.profit-700);
  assert.equal(a.people.find(p=>p.id==='S5').chosen.mode,'ferry');
  assert.equal(b.people.find(p=>p.id==='S5').chosen.mode,'air');
  const later=market.run(offer(['SZX','','','SZX']));
  assert.equal(later.sold,a.sold+2);
  assert.equal(later.profit,a.profit+100);
});

test('empty published trips incur costs for both directions',()=>{
  const r=market.run(offer(early,2000));
  assert.equal(r.profit,-1500);assert.equal(r.sold,0);
  assert.deepEqual(r.legs.map(l=>[l.from,l.to,l.load]),[['HKG','SZX',0],['SZX','HKG',0]]);
});

test('one aircraft, availability and recharge apply across destinations',()=>{
  const plan=offer(['SZX','','MFM',''],800,true);
  const r=market.run(plan);
  assert.equal(r.cost,3200);assert.ok(r.people.some(p=>p.route==='MFM'&&p.chosen.mode==='air'));
  assert.deepEqual(r.legs.map(l=>[l.departure,l.arrival]),[[15,35],[43,63],[75,97],[105,127]]);
  assert.throws(()=>market.run(offer(['MFM','','SZX',''],800,true)),RangeError);
  assert.deepEqual(market.conflict(['MFM','','SZX','']),{slot:75,ready:77});
  assert.doesNotThrow(()=>market.run(offer(['MFM','','','SZX'],800,true)));
  assert.throws(()=>market.run(offer(['MFM','','',''])),RangeError);
  assert.throws(()=>market.run(offer(['SZX','SZX','',''])),RangeError);
});

test('baggage, deadlines and ferry eligibility affect the available journeys',()=>{
  const p=market.travellers.find(p=>p.id==='S3');
  const withBag=market.groundOptions(p);
  const without=market.groundOptions({...p,bag:false});
  const ferry=options=>options.find(c=>c.mode==='ferry');
  assert.equal(ferry(withBag).gate,ferry(without).gate+6);
  assert.ok(withBag.find(c=>c.mode==='coach').gate>without.find(c=>c.mode==='coach').gate);
  assert.ok(!market.groundOptions({...p,ferry:false}).some(op=>op.mode==='ferry'));
  for(const person of market.run(offer(early)).people) assert.equal(person.made,person.chosen.gate<=person.deadline);
});

test('sold-out passengers get a later affordable seat or their best eligible alternative',()=>{
  const r=market.run(offer(['','SZX','','SZX'],0));
  assert.deepEqual(r.flights[0].booked,['S1','S2']);
  assert.equal(r.people.find(p=>p.id==='S3').chosen.departure,105);
  for(const f of r.flights) assert.ok(f.booked.length<=2);
  const single=market.run(offer(['','SZX','',''],0));
  const overflow=single.people.find(p=>p.id==='S3');
  assert.equal(overflow.reason,'soldOut');assert.equal(overflow.chosen.mode,overflow.ground.mode);
});

test('replaying an identical morning is deterministic and independent of prior runs and plan mutations',()=>{
  const plan=offer([...early]),a=market.run(plan);
  const b=market.run(offer(['SZX','','MFM',''],0,true));
  plan.fares.SZX=1000;plan.schedule[0]='';
  assert.equal(a.plan.fares.SZX,800);assert.equal(a.plan.schedule[0],'SZX');
  assert.deepEqual(a,market.run(offer(early)));assert.ok(b.people.length>a.people.length);
  for(const fare of [-1,NaN,2001]) assert.throws(()=>market.run(offer(early,fare)),RangeError);
});
