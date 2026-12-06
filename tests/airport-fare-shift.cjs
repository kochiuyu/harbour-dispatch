const {test} = require('node:test');
const assert = require('node:assert/strict');
const shift = require('../dist/simulations/harbour-air-taxi/fare-shift.js');

test('each forecast agrees with all ten draws, and the preferred fare changes over the shift', () => {
  for (const code of ['SZX','MFM']) {
    const best = [];
    for (let day=0; day<shift.days; day++) {
      const forecast = shift.brief(code,day).forecast;
      const profit = {};
      for (const fare of [800,1000]) {
        let seconds = 0, earnings = 0;
        for (let draw=0; draw<10; draw++) {
          const trip = shift.flight(code,shift.start([draw,draw,draw]),day,fare);
          seconds += trip.sold - 1;
          earnings += trip.profit;
          assert.equal(trip.legs[0].load,trip.sold);
        }
        assert.equal(seconds,forecast[fare]);
        profit[fare] = earnings;
      }
      best.push(profit[800] > profit[1000] ? 800 : 1000);
    }
    assert.notEqual(best[0],best[2]);
  }
});

test('one enquiry and one scored fare per morning survive resume, with replay on the same demand', () => {
  const s = shift.start([4,9,8]);
  assert.equal(shift.advance(s),false);
  assert.equal(shift.book(s,800),true);
  assert.equal(shift.book(s,1000),false);
  assert.equal(shift.call(s),false);
  assert.equal(shift.advance(s),true);
  assert.equal(shift.call(s),true);
  const resumed = shift.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(resumed,s);
  assert.equal(shift.call(resumed),false);
  assert.equal(shift.book(resumed,1000),true);
  assert.equal(shift.advance(resumed),true);
  assert.equal(shift.call(resumed),false);
  assert.equal(shift.book(resumed,800),true);
  assert.equal(shift.advance(resumed),false);
  const ledger = shift.accounts('SZX',resumed);
  assert.deepEqual(ledger.rows.map(r=>r.profit),[100,-500,100]);
  assert.deepEqual([ledger.total,ledger.alwaysLow,ledger.alwaysHigh],[-300,-500,-1500]);
  assert.deepEqual(shift.accounts('SZX',resumed,2).total,-400);
  const replay = shift.start(resumed.draws);
  assert.deepEqual(replay,{draws:[4,9,8],index:0,fares:[],called:null});
  assert.notEqual(replay.draws,resumed.draws);
  assert.equal(shift.call(replay),true);
  assert.equal(shift.restore({...resumed,fares:[1000]}).fares.length,0);
});
