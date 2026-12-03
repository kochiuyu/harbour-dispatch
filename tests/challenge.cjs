const assert=require('node:assert/strict');
const test=require('node:test');
const H=require('../dist/model.js');

test('a challenge book repeats exactly and varies between deals',()=>{
  const books=new Set();
  for(let seed=11560;seed<11660;seed++){
    const initial=H.fresh('challenge',seed),orders=H.ordersFor(initial);
    assert.deepEqual(H.fresh('challenge',seed),initial);
    assert.ok(orders.length>=8 && orders.length<=10);
    assert.equal(new Set(orders.map(o=>o.id)).size,orders.length);
    for(const o of orders){
      assert.ok(o.packed+H.routes[o.route].leg<=o.due);
      assert.ok(o.fare>0);
      if(o.route==='tai')assert.ok(H.slotTimes.includes(o.due));
    }
    assert.ok(orders.some(o=>o.packed===0));
    books.add(JSON.stringify(orders));
    const next=H.step(initial,'ma');
    assert.deepEqual(H.restore('challenge',['ma'],seed).state,next);
    assert.equal(H.step(next,'close').finished,true);
  }
  assert.equal(books.size,100);
  assert.deepEqual(H.progression,['practice','park','split']);
  const story=H.fresh('split');
  assert.equal(H.step(story,'close'),story);
});

// Independent reference: take the actual player controls one minute at a time.
// Keep a winning sequence and replay it through the same entry point as a save.
function audit(seed){
  const start=H.fresh('challenge',seed),cache=new Map();
  function solve(s){
    if(s.finished)return {profit:0,actions:[]};
    const delivered=s.flights.flatMap(f=>f.receipts.map(o=>o.id)).sort();
    const call=s.rush&&!delivered.includes(s.rush.id)?s.rush:Boolean(s.rush);
    const key=JSON.stringify([s.now,delivered,call]);
    if(cache.has(key))return cache.get(key);
    let best={profit:0,actions:['close']};
    const moves=['ma','tai',s.now+1,...H.rushOptions(s).map(o=>'rush:'+o.id)];
    for(const move of moves){
      const next=H.step(s,move);
      if(next===s)continue;
      const later=solve(next);
      const gain=H.totals(next).profit-H.totals(s).profit+later.profit;
      if(gain>best.profit)best={profit:gain,actions:[move,...later.actions]};
    }
    cache.set(key,best);
    return best;
  }
  const result=solve(start);
  assert.equal(H.maximumProfit(start),result.profit);
  const replay=H.restore('challenge',result.actions,seed);
  assert.deepEqual(replay.actions,result.actions);
  assert.ok(replay.state.finished);
  assert.equal(H.totals(replay.state).profit,result.profit);
}
for(const seed of [1,40508,87599,0xffffff]){
  test('the maximum is achievable with legal minute-by-minute play for book '+seed,()=>audit(seed));
}
