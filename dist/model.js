const Harbour = (() => {
  const routes = {
    ma: {name:'Ma On Shan', place:'Ma On Shan Promenade', leg:5, cost:24, credit:15, point:[72.01,83.31]},
    tai: {name:'Tai Po', place:'Tai Po Waterfront Park', leg:8, cost:36, credit:24, point:[21.81,21.65]}
  };
  const slotTimes = [10,25,40,55];
  const order = (id,name,route,packed,due,fare) => ({id,name,route,packed,due,fare});
  const maOrders = [
    order('M1','Char siu rice','ma',0,9,35), order('M2','Egg tart box','ma',2,11,28),
    order('M3','Lemon tea set','ma',23,40,32), order('M4','Fish ball noodles','ma',27,42,36)
  ];
  const taiOrders = [
    order('T1','Picnic for two','tai',0,25,52), order('T2','Kite club snacks','tai',8,25,48),
    order('T3','Team lunch basket','tai',30,55,58), order('T4','Park café buns','tai',38,55,46)
  ];
  const parkPracticeOrders = [
    order('P1','Family picnic basket','tai',0,25,52), order('P2','Kite club snacks','tai',3,25,48),
    order('P3','Lookout lunch set','tai',24,55,58), order('P4','Waterfront bakery box','tai',47,55,46)
  ];
  const levels = {
    practice:{
      name:'Promenade practice', difficulty:'Easy', shore:'Ma On Shan', routes:['ma'], end:48, minimum:4, target:80, orders:maOrders,
      brief:'Deliver four lunches from Science Park to Ma On Shan on time and earn at least HK$80 in profit by 12:48. Each HK$24 flight carries up to two lunches.',
      opening:'One lunch is ready now. Check when the egg tart box will be packed before you dispatch.',
      hint:'A flight costs the same with one parcel or two. How long can the first lunch wait and still arrive by its deadline?',
      explanation:'Two full flights cost HK$48 in total. On the second run, the lemon tea can wait four minutes for the noodles and still arrive on time.',
      winningMoves:['wait','ma','wait','wait','ma']
    },
    park:{
      name:'Tai Po pickup practice', difficulty:'Medium', shore:'Tai Po', routes:['tai'], end:65, minimum:4, target:120, orders:parkPracticeOrders,
      brief:'The flight to Tai Po takes eight minutes. The picnic host collects baskets at set times. Delivery counts when the host collects each basket.',
      opening:'The second basket is ready at 12:03. Is catching the 12:10 pickup worth a half-empty flight?',
      hint:'Check the customers’ deadlines alongside the park timetable. The earliest pickup can be more than you need.',
      explanation:'The first two customers both accept a 12:25 handoff. Waiting for the second basket saves a flight. For the last pickup, the bakery box is packed exactly eight minutes before the host arrives.',
      winningMoves:['wait','tai','wait','tai']
    },
    split:{
      name:'Split Shift', difficulty:'Hard', shore:'Both shores', routes:['ma','tai'], end:65, minimum:6, target:155, orders:[...maOrders,...taiOrders],
      brief:'Fit the Tai Po picnic pickups around the Ma On Shan lunch rush. Both routes share one drone.',
      opening:'Tai Po collects at 12:10, 12:25, 12:40 and 12:55. Ma On Shan accepts on arrival.',
      hint:'Look at the earliest lunch deadline before committing to a park pickup. When will the drone be back for the other shore?',
      explanation:'Serve the first pair of Ma On Shan lunches before the 12:25 park pickup. The next lunch flight then gets the drone back at 12:47, exactly in time to leave for the final Tai Po pickup.',
      winningMoves:['wait','ma','tai','ma','tai']
    }
  };
  const progression = Object.keys(levels);
  levels.challenge={
    name:'Harbour profit challenge', routes:['ma','tai'], end:65,
    brief:'Earn the most profit you can by 13:05. Compare fares on both shores and decide whether to fly now or wait for a second parcel.',
    opening:'Compare the fares and packing times in your order book before the first flight.'
  };
  function challengeOrders(seed){
    // A seeded shuffle makes replaying a book an exact rematch.
    let value=seed>>>0;
    function roll(low,high){
      value=(Math.imul(value,1664525)+1013904223)>>>0;
      return low+Math.floor((value/4294967296)*(high-low+1));
    }
    const menu={
      ma:['Roast duck rice','Egg tart box','Iced lemon tea','Fish ball noodles','Mango pudding'],
      tai:['Picnic for two','Bakery basket','Cycling club lunch','Waterfront tea set','Family snack box']
    };
    const result=[];
    for(const key of ['ma','tai']){
      const names=menu[key],count=roll(4,5);
      const times=key==='ma'?[0,roll(1,8),roll(13,22),roll(26,36),roll(39,50)]:
        [roll(0,2),roll(3,12),roll(15,26),roll(28,38),roll(40,47)];
      for(let i=0;i<count;i++){
        const j=roll(i,names.length-1);
        [names[i],names[j]]=[names[j],names[i]];
        const packed=times[i],earliest=packed+routes[key].leg;
        const firstSlot=slotTimes.findIndex(t=>t>=earliest);
        const due=key==='ma'?Math.min(60,earliest+roll(1,13)):
          slotTimes[Math.min(3,firstSlot+roll(0,1))];
        result.push(order(key+i,names[i],key,packed,due,key==='ma'?roll(25,55):roll(39,73)));
      }
    }
    return result;
  }
  const time = minute => (12 + Math.floor(minute/60))+':'+String(minute%60).padStart(2,'0');
  const rushFee=3, rushWindow=3;
  const fresh = (mode,seed) => {
    const state={mode,now:0,flights:[],rush:null,finished:false};
    if(mode==='challenge')state.orders=challengeOrders(seed);
    return state;
  };
  const delivered = s => new Set(s.flights.flatMap(f=>f.receipts.map(x=>x.id)));
  function ordersFor(s){
    const orders=s.orders||levels[s.mode].orders;
    return s.rush?orders.map(o=>o.id===s.rush.id?{...o,packed:s.rush.packed}:o):orders;
  }
  function remaining(s){
    const done=delivered(s);
    return ordersFor(s).filter(o=>!done.has(o.id));
  }
  function rushOptions(s){
    if(s.finished||s.rush)return [];
    const orders=remaining(s);
    return orders.filter(o=>o.packed>s.now && o.packed<=s.now+rushWindow &&
      orders.filter(p=>p.route===o.route && p.packed<=s.now).length<2 &&
      !project({...s,rush:{id:o.id,packed:s.now}},o.route).blocked);
  }
  function project(s,key){
    const route=routes[key], level=levels[s.mode];
    if(!route || !level.routes.includes(key)) return null;
    const load=remaining(s).filter(o=>o.route===key && o.packed<=s.now).sort((a,b)=>a.packed-b.packed).slice(0,2);
    const arrival=s.now+route.leg;
    const handoff=key==='tai' ? slotTimes.find(t=>t>=arrival) : arrival;
    const back=handoff==null ? null : handoff+1+route.leg+1;
    const receipts=load.map(o=>({...o,late:handoff!=null && handoff>o.due,credit:handoff!=null && handoff>o.due?route.credit:0}));
    const earned=receipts.reduce((n,o)=>n+o.fare-o.credit,0);
    const blocked=s.finished?'Shift closed':!load.length?'No orders packed':handoff==null?'Last pickup has passed':back>level.end?'Returns after close':'';
    return {key,start:s.now,arrival,handoff,back,receipts,earned,cost:route.cost,net:earned-route.cost,blocked};
  }
  function otherShore(s,flight){
    const other=levels[s.mode].routes.find(k=>k!==flight.key);
    if(!other || flight.blocked) return null;
    const first=remaining(s).filter(o=>o.route===other).sort((a,b)=>a.packed-b.packed)[0];
    if(!first) return null;
    const next=project({...s,now:Math.max(flight.back,first.packed)},other);
    return {first,handoff:next.blocked?null:next.handoff};
  }
  function queuedRisks(s,flight){
    if(!flight||flight.blocked)return [];
    const returned={...s,now:flight.back,flights:[...s.flights,flight]};
    const queue=remaining(returned).filter(o=>o.packed<=flight.back);
    const risks=[];
    // These orders are already packed on return. Serving their shore immediately,
    // oldest first, gives each of them its earliest possible next handoff.
    for(const key of levels[s.mode].routes){
      const orders=queue.filter(o=>o.route===key);
      let next={...returned,orders,flights:[]};
      let late=0,missed=0;
      while(remaining(next).length){
        const trip=project(next,key);
        if(trip.blocked){
          missed=remaining(next).length;
          break;
        }
        late+=trip.receipts.filter(o=>o.late).length;
        next={...next,now:trip.back,flights:[...next.flights,trip]};
      }
      if(late||missed)risks.push({route:key,late,missed});
    }
    return risks;
  }
  const nextPack = s => Math.min(...remaining(s).filter(o=>o.packed>s.now).map(o=>o.packed));
  function isOver(s){
    const level=levels[s.mode];
    const decisionTimes=new Set([s.now,...remaining(s).filter(o=>o.packed>s.now).map(o=>o.packed)]);
    for(const now of decisionTimes){
      if(level.routes.some(k=>!project({...s,now},k).blocked)) return false;
    }
    if(!s.rush){
      for(const o of remaining(s).filter(o=>o.packed>s.now)){
        const now=Math.max(s.now,o.packed-rushWindow);
        if(!project({...s,now,rush:{id:o.id,packed:now}},o.route).blocked)return false;
      }
    }
    return true;
  }
  function step(s,action){
    if(s.finished) return s;
    let out;
    if(action==='close' && s.mode==='challenge')return {...s,now:levels.challenge.end,finished:true};
    if(action==='wait' || typeof action==='number'){
      const next=action==='wait'?nextPack(s):action;
      if(!Number.isInteger(next) || next<=s.now || next>levels[s.mode].end) return s;
      out={...s,now:next};
    }else if(typeof action==='string' && action.startsWith('rush:')){
      const o=rushOptions(s).find(item=>item.id===action.slice(5));
      if(!o)return s;
      out={...s,rush:{id:o.id,packed:s.now}};
    }else{
      const flight=project(s,action);
      if(!flight || flight.blocked) return s;
      out={...s,now:flight.back,flights:[...s.flights,flight]};
    }
    return {...out,finished:isOver(out)};
  }
  function totals(s){
    const receipts=s.flights.flatMap(f=>f.receipts), wanted=(s.orders||levels[s.mode].orders).length;
    const onTime=receipts.filter(o=>!o.late).length, profit=s.flights.reduce((n,f)=>n+f.net,0)-(s.rush?rushFee:0);
    const minimum = levels[s.mode].minimum;
    const goals=s.mode==='challenge'?[]:[receipts.length>=minimum,profit>=levels[s.mode].target,onTime===wanted];
    return {served:receipts.length,wanted,onTime,profit,goals,stars:goals.filter(Boolean).length};
  }
  function restore(mode,actions,seed){
    let state=fresh(mode,seed);const valid=[];
    for(const a of Array.isArray(actions)?actions.slice(0,levels[mode].end+1):[]){
      const next=step(state,a);
      if(next===state) break;
      state=next;valid.push(a);
    }
    return {state,actions:valid};
  }
  function maximumProfit(initial){
    const orders=ordersFor(initial),memo=new Map();
    const bit=new Map(orders.map((o,i)=>[o.id,1<<i]));
    // Between releases an earlier departure carries the same load and returns
    // at least as early. Include every minute where an early pack can be bought.
    const times=[...new Set(orders.flatMap(o=>Array.from({length:rushWindow+1},(_,i)=>o.packed-i)))].sort((a,b)=>a-b);
    function search(s,mask){
      const rushed=s.rush;
      const callKey=!rushed?'free':mask&bit.get(rushed.id)?'used':rushed.id+'@'+rushed.packed;
      const key=mask+'/'+s.now+'/'+callKey;
      if(memo.has(key))return memo.get(key);
      let best=0;
      for(const route of levels.challenge.routes){
        const f=project(s,route);
        if(f.blocked)continue;
        const nextMask=f.receipts.reduce((m,o)=>m|bit.get(o.id),mask);
        best=Math.max(best,f.net+search({...s,now:f.back,flights:[...s.flights,f]},nextMask));
      }
      for(const o of rushOptions(s)){
        best=Math.max(best,search({...s,rush:{id:o.id,packed:s.now}},mask)-rushFee);
      }
      const next=times.find(t=>t>s.now);
      if(next!==undefined)best=Math.max(best,search({...s,now:next},mask));
      memo.set(key,best);
      return best;
    }
    return search(initial,0);
  }
  return {routes,levels,progression,slotTimes,time,fresh,ordersFor,remaining,rushOptions,rushFee,rushWindow,project,otherShore,queuedRisks,nextPack,step,totals,restore,maximumProfit};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Harbour;
