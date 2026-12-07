const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../dist/rail.js');
const guide=require('../dist/transit-guide.js');
const {phrase}=require('../dist/language.js');
const {lines}=require('../dist/mtr-data.js');

for(const [mode,code] of [['tung','TCL'],['express','AEL']]){
  test(mode+' runs both full mapped directions with its own stop sequence',()=>{
    const services=R.services.filter(s=>s.mode===mode);
    assert.equal(services.length,2);
    const train=R.trains.find(t=>t.plan.key===mode);
    assert.equal(train.plan.legs.length,2);
    const roster=lines[code].branches[0];
    if(mode==='express'){
      const airport=train.plan.phases.find(p=>p.id==='AIR'&&p.dwell);
      assert.ok(Math.abs(airport.at/60-24)<1);
      for(let i=0;i<8;i++)assert.equal(R.car(train,{d:airport.end,phase:airport},i),null);
    }
    for(const leg of train.plan.legs){
      const stops=leg.stops.map(([id])=>id);
      assert.deepEqual(stops,leg.origin==='Hong Kong'?roster:[...roster].reverse());
      assert.ok(leg.track.length>30000&&leg.track.length<36000);
      const arrivals=train.plan.phases.filter(p=>p.service===leg&&p.dwell);
      assert.deepEqual(arrivals.map(p=>p.id),stops.slice(1));
      // At a surface point on each leg, the Hong Kong end alone has a baggage cab.
      const [start,end]=leg.track.open.find(([a,b])=>b-a>300);
      const run={phase:{track:leg.track,service:leg},d:(start+end)/2};
      const cars=Array.from({length:8},(_,i)=>R.car(train,run,i));
      const bags=cars.map((c,i)=>c.baggage?i:-1).filter(i=>i>=0);
      assert.deepEqual(bags,mode==='express'?[leg.dest==='Hong Kong'?0:7]:[]);
      assert.ok(Math.abs(cars[0].length-24.2)<.01);
      assert.ok(Math.abs(cars[3].length-22.1)<.01);
    }
  });
  test(mode+' Finder chooses a complete moving consist above ground throughout a cycle',()=>{
    const key=guide.trainIds[mode],place=guide.places[key];
    assert.equal(place.trainMode,mode);
    for(const locale of ['zh-CN','zh-HK']){
      for(const label of [place.name,place.detail])assert.notEqual(phrase(label,locale),label);
    }
    let previous=null,moved=false;
    const period=R.trains.find(t=>t.plan.key===mode).plan.period;
    for(let time=0;time<period/3;time+=2){
      const p=R.watchTrain(mode,time,previous?.train);
      assert.ok(p&&p.kind!==2);
      const run=R.state(p.train,time);
      for(let i=0;i<8;i++)assert.ok(R.car(p.train,run,i).length>22);
      if(p.train===previous?.train&&Math.hypot(p.x-previous.x,p.z-previous.z)>1)moved=true;
      assert.deepEqual(R.watchTrain(mode,time,p.train),p);
      previous=p;
    }
    assert.ok(moved);
  });
}
test('CAF bodies have finite raked cab geometry and different door bays and shutters',()=>{
  function body(stock,cab,bag){
    const colours=[];
    R.cafCoach(stock,cab,bag,(face,ink)=>{
      for(const [x,h,z] of face){
        assert.ok(Math.abs(x)<=.5&&h>=0&&h<=1&&Math.abs(z)<.51);
      }
      colours.push(ink);
    });
    return colours;
  }
  const commuter=body('tung',1,false),passenger=body('express',0,false),luggage=body('express',-1,true);
  assert.equal(commuter.filter(c=>c==='#82949e').length,10);
  assert.equal(passenger.filter(c=>c==='#82949e').length,4);
  assert.equal(luggage.filter(c=>c==='#2976aa').length,10);
  assert.ok(!luggage.includes('#487185'));
  assert.ok(commuter.includes('#fff0b4')&&luggage.includes('#e56458'));
});
