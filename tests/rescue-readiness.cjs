const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=name=>require('../dist/simulations/mountain-rescue/'+name);
const D=load('days-model'),Y=load('year-model'),M=load('missions');
const regions=Y.geography(load('regions'),require('../dist/study-data'));
const mission=M.list.find(m=>m.id==='local');
const start=()=>M.begin(mission,regions);
const finish=s=>{D.advance(s,D.end,true);return D.report(s);};
const row=r=>[r.calls[2].elapsed,r.onTime,r.longest,r.unmet,r.paid];
const simple=()=>{
  const base=D.draw(1,'winter');
  const calls=[0,1,2,3,4,5].map((at,i)=>({id:'C'+i,region:0,at,air:true}));
  return D.create({ground:[0],scout:[0],heli:1,evtol:0,command:0},regions,{...base,calls});
};
test('the local team reaches the exact deadline despite a longer queue',()=>{
  const a=start(),b=start();
  assert.equal(a.now,28);
  assert.deepEqual(D.choices(a,2).map(o=>o.unit),[2,3]);
  assert.deepEqual(D.upcoming(a,2).map(o=>[o.unit,o.ready,o.finish]),[[0,31,54],[1,66,111]]);
  D.assign(a,2,2);D.reserve(b,2,0);
  assert.equal(D.reserved(b,0).id,'1C');
  assert.equal(D.choices(b,2).length,0);
  assert.equal(D.upcoming(b,2).length,0);
  assert.throws(()=>D.assign(b,2,3));
  assert.throws(()=>D.reserve(b,2,1));
  D.advance(b,30,true);
  assert.equal(D.queue(b.calls[2],b.now),2);
  assert.equal(b.calls[2].recovery,undefined);
  D.advance(b,31);
  assert.equal(b.calls[2].recovery.reservedAt,28);
  assert.equal(b.calls[2].recovery.start,31);
  assert.equal(D.current(b.units[0],31).id,'1C');
  assert.throws(()=>D.cancel(b,2));
  assert.equal(b.manual,1);
  assert.equal(b.units[0].breaks[0].start,54);
  const x=finish(a),y=finish(b);
  assert.deepEqual(row(x),[64,5,0,0,100]);
  assert.deepEqual(row(y),[45,6,3,0,100]);
  assert.equal(M.cleared(mission,x),false);
  assert.equal(M.cleared(mission,y),true);
  assert.deepEqual(x.scenario,y.scenario);
});
test('cancelling and rebooking at the same minute preserve replay order without phantom work',()=>{
  const s=start();
  D.reserve(s,2,1);D.cancel(s,2);D.reserve(s,2,0);
  const r=finish(s),marks=M.markers(r,28);
  const [a,b,c]=marks.slice(1,4).map(p=>M.rewind(r,regions,p));
  assert.equal(a.calls[2].reservation,undefined);
  assert.equal(b.calls[2].reservation.unit,1);
  assert.equal(c.calls[2].reservation,undefined);
  assert.equal(r.manual,1);
  assert.equal(r.automatic,23);
  assert.equal(r.orders.filter(o=>o.type==='reserve').length,2);
  D.reserve(c,2,0);
  assert.deepEqual(finish(c),r);
  const after=M.rewind(r,regions,marks.find(p=>p.time===45));
  assert.equal(D.current(after.units[0],45).id,'1C');
  assert.deepEqual(finish(after),r);
});
test('future scout work respects recharge and cannot be promised twice',()=>{
  const s=simple();
  D.assign(s,0,1);
  D.advance(s,2);
  D.reserve(s,1,1);
  assert.throws(()=>D.reserve(s,2,1));
  assert.throws(()=>D.reserve(s,2,0));
  assert.throws(()=>D.reserve(s,5,1));
  D.advance(s,8);
  assert.equal(s.calls[1].search.start,8);
  assert.equal(s.calls[1].search.end,16);
  assert.deepEqual(D.upcoming(s,2).map(x=>[x.ready,x.finish]),[[24,32]]);
  D.reserve(s,2,1);
  D.advance(s,16);
  assert.ok(D.resting(s.units[1],16));
  assert.equal(D.canService(s,1),false);
  assert.equal(D.upcoming(s,3).length,0);
  D.advance(s,24,true);
  assert.equal(s.calls[2].search.start,24);
  assert.equal(s.calls[2].search.reservedAt,8);
  assert.equal(s.calls[2].search.number,1);
  assert.equal(s.units[1].uses,1);
});
test('reservation times include mandatory ground rest and exclude aircraft and idle units',()=>{
  const s=simple();
  D.assign(s,0,1);D.advance(s,8);D.assign(s,0,0);D.assign(s,1,1);
  D.advance(s,16);D.reserve(s,1,0);
  D.advance(s,24);D.assign(s,2,1);
  D.advance(s,32);
  assert.equal(s.calls[1].recovery.start,31);
  assert.deepEqual(D.upcoming(s,2).map(x=>x.ready),[66]);
  assert.throws(()=>D.reserve(s,2,2));
  D.reserve(s,2,0);
  D.advance(s,54,true);
  assert.ok(D.resting(s.units[0],54));
  D.advance(s,66,true);
  assert.equal(s.calls[2].recovery.start,66);
  assert.equal(s.calls[2].recovery.kind,'ground');
  assert.equal(D.reserved(s,0),undefined);
});
test('no promise can start at or beyond the end, and unfinished reserved jobs are clipped',()=>{
  const a=simple();D.advance(a,262);D.assign(a,0,1);
  assert.deepEqual(D.upcoming(a,1),[]);
  assert.throws(()=>D.reserve(a,1,1));
  const b=simple();D.advance(b,261);D.assign(b,0,1);
  D.reserve(b,1,1);D.advance(b,D.end);
  const r=D.report(b);
  assert.equal(r.calls[1].locate,null);
  assert.equal(r.units[1].busy,9);
  assert.equal(r.units[1].down,0);
  assert.equal(r.calls[1].wait,268);
  assert.equal(r.unmet,6);
});
test('option comparisons run the exact same earlier orders and automatic remainder',()=>{
  const s=start();D.reserve(s,2,0);
  const r=finish(s),original=JSON.stringify(r),markers=M.markers(r,28);
  const options=M.alternatives(r,regions,markers[1]);
  assert.deepEqual(options.map(o=>[o.unit,o.start,o.elapsed,o.onTime,o.longest,o.unmet]),[
    [2,28,64,5,0,0],[3,28,64,4,0,0],[0,31,45,6,3,0],[1,66,102,4,38,1]
  ]);
  assert.deepEqual(M.alternatives(r,regions,markers.find(p=>p.kind==='handover')),[]);
  assert.equal(JSON.stringify(r),original);
});
test('no future calls or weather leak into readiness projections',()=>{
  const s=start(),changed=start();
  changed.calls=changed.calls.filter(c=>c.at<=changed.now);
  changed.scenario={...changed.scenario,windows:[{at:0,level:D.level(s)},{at:s.now+1,level:0}]};
  assert.deepEqual(D.upcoming(s,2),D.upcoming(changed,2));
  assert.deepEqual(D.choices(s,2),D.choices(changed,2));
  assert.deepEqual(D.upcoming(s,3),[]);
  assert.deepEqual(D.upcoming(s,0),[]);
});
test('mixed booking and dispatch over four seasons cannot double-book units or charge twice',()=>{
  let promises=0;
  for(const season of D.seasons)for(const roster of ['rotor','electric','network','reserve'])for(let n=1;n<=4;n++){
    const s=D.create(Y.preset(roster),regions,D.draw(n,season));
    while(s.now<D.end){
      for(const [i] of s.calls.entries()){
        const q=D.upcoming(s,i)[0];
        if(q&&((i+n)%2===0||!D.choices(s,i).length)){D.reserve(s,i,q.unit);promises++;}
      }
      D.fill(s);D.advance(s,D.next(s));
    }
    const r=D.report(s);
    assert.equal(r.manual,r.orders.filter(o=>o.type==='reserve').length);
    assert.equal(r.manual+r.automatic,r.units.reduce((sum,u)=>sum+u.jobs.length,0));
    assert.ok(Math.abs(r.spent+r.standby+r.down+r.blocked+r.support-r.paid)<1e-7);
    for(const u of r.units){
      const items=[...u.jobs,...u.breaks].sort((a,b)=>a.start-b.start);
      for(let i=1;i<items.length;i++)assert.ok(items[i].start>=items[i-1].end);
    }
    assert.ok(r.calls.every(c=>!c.reservation&&(!c.recovery||c.search.end<=c.recovery.start)));
    const last=M.markers(r).at(-1);
    const b=M.rewind(r,regions,last);
    assert.deepEqual(b.orders,r.orders.slice(0,last.count));
  }
  assert.ok(promises>50);
});

const missionView=require('node:vm').runInNewContext(
  require('node:fs').readFileSync(require.resolve('../dist/simulations/mountain-rescue/mission-view'),'utf8')+'\ncreateMissionView',
  {RescueDays:D,RescueYear:Y,RescueMissions:M});
const words={...load('days-copy'),...load('mission-copy')};
for(const [lang,k] of [['en',0],['zh-HK',1],['zh-CN',2]])test('bookings keep deadline and compulsory rest visible '+lang,()=>{
  const s=start(),t=id=>words[id]?.[k]??id;
  const view=missionView({t,btn:(id,body)=>body,label:u=>u.kind,short:String,min:n=>n+'m'});
  const hint=t('after')+' · '+t('rest')+' 12m → 66';
  assert.ok(view.nextUnits(s,2).includes(hint));
  D.reserve(s,2,0);
  const booked=view.nextUnits(s,2);
  assert.ok(booked.includes(hint));
  assert.match(booked,/class="ok">[^<]+45m/);
  D.cancel(s,2);
  D.reserve(s,2,1);
  const late=view.nextUnits(s,2);
  assert.ok(!late.includes(hint));
  assert.match(late,/class="late">[^<]+102m/);
});

for(const [lang,k] of [['en',0],['zh-HK',1],['zh-CN',2]])test('replay separates queue and rescue time changes '+lang,()=>{
  const a=start(),b=start();
  D.assign(a,2,2);D.reserve(b,2,0);
  const x=finish(a),y=finish(b),t=id=>words[id]?.[k]??id;
  const view=missionView({t,btn:(id,body)=>body,pressed:String,label:u=>u.kind,short:String,min:n=>n+'m'});
  const compare=(r,base)=>view.impact(r,base,true,2).split('aria-atomic="true">')[1].split('</p>')[0];
  assert.ok(compare(y,x).includes(t('quickerRescue')+' 19m · '+t('moreQueue')+' 3m'));
  assert.ok(compare(x,y).includes(t('slowerRescue')+' 19m · '+t('lessQueue')+' 3m'));
  assert.ok(compare(x,x).includes(t('sameFinish')+' · '+t('equalQueue')));
  const z={...x,calls:x.calls.map(c=>({...c,elapsed:null,onTime:false,recovery:null}))};
  assert.ok(compare(z,x).includes(t('nowUnfinished')));
  assert.ok(compare(x,z).includes(t('newlyFinished')));
  assert.ok(compare(z,z).includes(t('bothUnfinished')));
});
