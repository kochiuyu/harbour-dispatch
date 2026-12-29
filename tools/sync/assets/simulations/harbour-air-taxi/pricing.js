/* The two-city mission shares the existing price model and the flight clock.
   Only recorded decisions are stored. Money, loads and the verdict are always
   recomputed from the original buyer budgets, including after a reload. */
const AirportTwoCities = ((shift, market) => {
  'use strict';
  const routes = ['SZX','MFM'];
  const validRoute = r => routes.includes(r);
  const validFare = f => f === 800 || f === 1000;
  const integer = (v, end) => Number.isInteger(v) && v >= 0 && v < end;
  const permutations = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  function pair(kind, draw, offset) {
    // Each route separately has ten equally likely budgets. Pair them so
    // there is always a profitable itinerary, without rerolling bad sales.
    // Market 0: at least one route fills both seats at 800.
    // Market 1: one of the two routes fills both seats at 1,000.
    // Market 2: both fill at 800. The return flight is empty and still costs money.
    const other = kind === 0 ? (draw + 1 + offset) % 10 :
                  kind === 1 ? (draw < 5 ? 5 : 0) + offset : offset;
    return {kind, SZX:draw, MFM:other};
  }
  function start(previous = null, random = Math.random) {
    const pick = n => Math.floor(random()*n);
    const pool = permutations.filter(p => !previous || p.some((k,i) => previous.days[i].kind !== k));
    const days = pool[pick(pool.length)].map(k => pair(k,pick(10),pick([9,5,10][k])));
    return {days, index:0, selected:'SZX', choices:[], enquiry:null, previous:null};
  }
  function copyChoices(list) {
    return list.map(({route,fare}) => ({route,fare}));
  }
  function retry(run) {
    if (run.choices.length !== 3) return null;
    return {days:run.days.map(d=>({...d})), index:0, selected:run.choices[0].route,
      choices:[], enquiry:null, previous:copyChoices(run.choices)};
  }
  function restore(s) {
    const valid = a => Array.isArray(a) && Array.from(a).every(c => c && validRoute(c.route) && validFare(c.fare));
    if (!s || !Array.isArray(s.days) || s.days.length !== 3 ||
        !Array.from(s.days).every(d => d && integer(d.kind,3) && integer(d.SZX,10) && integer(d.MFM,10)
          && (d.kind !== 0 || d.SZX !== d.MFM) && (d.kind !== 1 || (d.SZX < 5) !== (d.MFM < 5))) ||
        new Set(s.days.map(d=>d.kind)).size !== 3 || !integer(s.index,3) || !validRoute(s.selected) ||
        !valid(s.choices) || ![s.index,s.index+1].includes(s.choices.length) ||
        (s.choices[s.index] && s.choices[s.index].route !== s.selected) ||
        !(s.enquiry === null || (s.enquiry && validRoute(s.enquiry.route) && integer(s.enquiry.index,s.index+1))) ||
        !(s.previous === null || (valid(s.previous) && s.previous.length === 3))) return null;
    return {days:s.days.map(({kind,SZX,MFM})=>({kind,SZX,MFM})), index:s.index, selected:s.selected,
      choices:copyChoices(s.choices), enquiry:s.enquiry && {route:s.enquiry.route,index:s.enquiry.index},
      previous:s.previous && copyChoices(s.previous)};
  }
  function describe(s, r=s.selected, day=s.index) {
    return shift.brief(r,s.days[day].kind);
  }
  function price(s,r,fare,day=s.index) {
    return market.priceFlight(r,fare,s.days[day][r],describe(s,r,day).forecast);
  }
  function select(s,route) {
    if (!validRoute(route) || s.choices.length !== s.index) return false;
    s.selected=route;
    return true;
  }
  function call(s) {
    if (s.enquiry || s.choices.length !== s.index) return false;
    s.enquiry={index:s.index, route:s.selected};
    return true;
  }
  function confirmed(s) {
    return s.enquiry?.index === s.index && s.enquiry.route === s.selected;
  }
  function book(s,fare) {
    if (!validFare(fare) || s.choices.length !== s.index) return false;
    s.choices.push({route:s.selected,fare});
    return true;
  }
  function advance(s) {
    if (s.index >= 2 || s.choices.length !== s.index+1) return false;
    s.index++;
    // Suggest the other city. The operator can still choose either route.
    s.selected=s.selected === 'SZX' ? 'MFM' : 'SZX';
    return true;
  }
  function accounts(s,count=s.choices.length,choices=s.choices) {
    const rows=choices.slice(0,count).map(({route,fare},i)=>{
      const low=price(s,route,800,i), high=price(s,route,1000,i);
      const result=fare===800 ? low : high;
      return {route,fare,sold:result.sold,profit:result.profit,lowProfit:low.profit,highProfit:high.profit};
    });
    const sum = key => rows.reduce((t,r)=>t+r[key],0);
    const total=sum('profit'), missing=routes.filter(r=>!rows.some(c=>c.route===r));
    const complete=rows.length===3;
    return {rows,total,missing,complete,won:complete && total>0 && !missing.length,
      alwaysLow:sum('lowProfit'),alwaysHigh:sum('highProfit')};
  }
  // Before dispatch, use only the forecast and information this player
  // has actually obtained. Do not inspect a hidden budget to build a hint.
  function outlook(s, fare) {
    if (s.choices.length !== s.index || !validFare(fare)) return null;
    const route=s.selected, prior=accounts(s);
    const cost=market.routes[route].legCost*2;
    const chance=confirmed(s) ? (price(s,route,fare).sold===2 ? 10 : 0) : describe(s).forecast[fare];
    const cases=[];
    for (const sold of [1,2]) {
      const times=sold===2 ? chance : 10-chance;
      if (!times) continue;
      const profit=sold*fare-cost;
      cases.push({sold,times,profit,total:prior.total+profit});
    }
    return {cases,average:cases.reduce((sum,c)=>sum+c.total*c.times,0)/10};
  }
  return {pair,start,restore,select,call,confirmed,book,advance,describe,price,accounts,retry,outlook};
})(typeof module === 'undefined' ? AirportFareShift : require('./fare-shift.js'),
   typeof module === 'undefined' ? AirportMarket : require('./market.js'));

/* Last Call · return flights. A different question from outbound pricing.
   The return has already been paid for. No outbound accounts, random rerolls
   or hidden upgrade inventory are imported. Only the five decisions can be saved. */
const AirportLastCall = (() => {
  'use strict';
  const fee=200, target=5, cabinFare=150, subsidy=200;
  const classShifts=Object.freeze(['1836','4812','8026']);
  const offers=[
    // [one guaranteed fare, total pair fare, chance in tenths]
    {days:[[500,1100,6],[400,1300,3],[450,1050,8]],source:0,pair:false,referral:800,goal:2400},
    {days:[[400,1250,5],[500,1000,7],[350,1300,4]],source:0,pair:true,referral:1000,goal:2550},
    {days:[[300,1200,8],[650,1400,4],[500,1000,5]],source:1,pair:false,referral:950,goal:2600}
  ];
  const validCode=code=>typeof code==='string' && /^[1-9]\d{3}$/.test(code);
  const toRecord=s=>({code:s.code,steps:s.steps.slice()});
  function start(code=classShifts[0]) {
    if(!validCode(code)) throw new RangeError('Last Call code');
    const group=Number(code[0])-1, story=Math.floor(group/3), board=offers[story];
    // Always visit the contact before the referred party can book.
    const order=group===8?[1,2,0]:[[0,1,2],[1,0,2],[0,2,1]][group%3];
    const flights=order.map(kind=>{
      const [solo,pair,chance]=board.days[kind];
      return {kind,route:kind===1?'SZX':'MFM',solo,pair,chance};
    });
    return {code,story,flights,goal:board.goal,referral:board.referral,
      contact:board.source,needsPair:board.pair,later:order.indexOf(2),
      steps:[],rows:[],upgrade:null,phase:'choose'};
  }
  // 317 is coprime to 1000. For each board, the 1000 possible triples
  // occur once. Events come ONLY from an earlier digit. Today's arrivals
  // remain independent of all announcements and earlier player decisions.
  function draw(s,index) {
    const n=(Number(s.code)*317+461+(Number(s.code[0])-1)*28)%1000;
    return Math.floor(n/10**index)%10;
  }
  function condition(s,i) {
    if(i===0)return '';
    const previous=draw(s,i-1);
    return (i===1?['fog','extra','rush']:['rush','extra','fog'])[previous%3];
  }
  function desk(s,i=s.rows.length) {
    if(!Number.isInteger(i)||i<0||i>2)throw new RangeError('Last Call flight');
    if(i<s.rows.length)return s.rows[i];
    const f=s.flights[i];
    const news=i===s.rows.length?condition(s,i):'';
    const chance=f.chance+(news==='extra'?1:news==='fog'?-2:0);
    const odds=Math.min(10,chance+(s.upgrade==='fast'?2:0));
    const pair=f.pair+(news==='rush'?150:0);
    const referred=f.kind===2&&s.rows.some(r=>r.earned);
    const base=referred?s.referral:f.solo;
    const ready=base+(s.upgrade==='cabin'?cabinFare*(referred?2:1):0);
    return {...f,i,base,ready,pair,news,chance,odds,referred,seats:referred?2:1,
      van:!s.rows.some(r=>r.action==='van'),upgrade:s.upgrade};
  }
  function allowed(s) {
    switch(s.phase){
      case 'choose':{
        const v=desk(s);
        return v.van&&v.odds<10?['now','wait','van']:['now','wait'];
      }
      case 'upgrade':return ['fast','cabin'];
      case 'receipt':return ['next'];
      default:return [];
    }
  }
  function take(s,action) {
    if(!allowed(s).includes(action))return null;
    const steps=[...s.steps,action];
    if(s.phase!=='choose')return {...s,steps,phase:'choose',upgrade:action==='next'?s.upgrade:action};
    const v=desk(s), late=action!=='now', arrival=draw(s,v.i);
    const onboard=late?(action==='van'||arrival<v.odds?2:0):v.seats;
    const gross=late?(onboard?v.pair:0):v.ready;
    const cost=action==='van'?fee:0;
    // The competitor can only carry the other booking. Our aircraft
    // upgrades do not improve their fares, timing or passenger count.
    const otherLoad=late?v.seats:(arrival<v.chance?2:0);
    const other=(late?v.base:otherLoad?v.pair:0)+subsidy*otherLoad;
    const earned=v.kind===s.contact&&s.needsPair===late&&onboard>0;
    const row={...v,action,onboard,gross,cost,net:gross-cost,other,otherLoad,earned,
      savedByUpgrade:action==='wait'&&arrival>=v.chance&&onboard>0};
    const rows=[...s.rows,row];
    const phase=rows.length===3?'done':onboard&&!s.upgrade?'upgrade':'receipt';
    return {...s,rows,steps,phase};
  }
  function restore(record) {
    if(!record||!validCode(record.code)||!Array.isArray(record.steps)||record.steps.length>5)return null;
    let s=start(record.code);
    for(const action of record.steps){s=take(s,action);if(!s)return null}
    return s;
  }
  function score(s) {
    const sum=key=>s.rows.reduce((n,r)=>n+r[key],0);
    const count=sum('onboard'),money=sum('net'),other=sum('other'),done=s.phase==='done';
    return {count,money,other,done,won:done&&count>=target&&money>=s.goal,
      lead:money-other,full:count===6,missed:Math.max(0,target-count-2*(3-s.rows.length))};
  }
  // In class a team hitting both targets wins first, then compare net
  // takings, then the number served. Otherwise report a real draw.
  function compare(a,b) {
    return Number(a.won)-Number(b.won)||a.money-b.money||a.count-b.count;
  }
  function plans(s,visit) {
    if(s.phase==='done'){visit(s,score(s));return}
    for(const action of allowed(s))plans(take(s,action),visit);
  }
  function best(code) {
    let state=null,result=null;
    plans(start(code),(s,q)=>{
      const diff=result?compare(q,result):1;
      if(diff>0||(diff===0&&q.lead>result.lead)){state=s;result=q}
    });
    return {state,result};
  }
  function nextCode(s,random=Math.random) {
    const group=(s.story+1)%3*3+1+Math.floor(random()*3);
    return String(group*1000+Math.floor(random()*1000));
  }
  function readAttempt(raw) {
    const active=restore(raw?.active);
    if(!active)return null;
    const earlier=restore(raw?.earlier);
    const reference=earlier?.phase==='done'&&earlier.code===active.code?earlier:null;
    return {active,reference,versus:!!reference&&raw.versus===true};
  }
  function readBook(raw) {
    const attempt=readAttempt(raw)||{active:start(),reference:null,versus:false};
    const wins=[0,1,2].map(i=>{
      const s=restore(raw?.wins?.[i]);
      return s?.story===i && score(s).won?s:null;
    });
    const seen=new Set([attempt.active.code]),recent=[];
    if(Array.isArray(raw?.recent)) for(const item of raw.recent.slice(0,8)) {
      const a=readAttempt(item);
      if(a&&!seen.has(a.active.code)){recent.push(a);seen.add(a.active.code)}
    }
    return {...attempt,wins,recent};
  }
  const encodeAttempt=({active,reference,versus})=>({active:toRecord(active),earlier:reference&&toRecord(reference),versus});
  function saveBook(book) {
    return {...encodeAttempt(book),wins:book.wins.map(s=>s&&toRecord(s)),recent:book.recent.map(encodeAttempt)};
  }
  function changeCode(book,code) {
    if(!validCode(code)||book.active.code===code)return book;
    const {active,reference,versus}=book;
    const attempt=book.recent.find(a=>a.active.code===code)||{active:start(code),reference:null,versus:false};
    const recent=book.recent.filter(a=>a.active.code!==code);
    if(active.steps.length||reference)recent.unshift({active,reference,versus});
    return {...book,...attempt,recent:recent.slice(0,8)};
  }
  return {start,take,desk,score,restore,allowed,compare,plans,best,nextCode,validCode,readBook,saveBook,changeCode,
    fee,target,cabinFare,subsidy,classShifts};
})();

/* Return-only cut of our shared flight player. The clock is illustrative.
   Keep parked and boarding rotor time stationary until the door has closed. */
function lastCallFrame(row, elapsed, profile, airports) {
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
  const spin=x=>{const t=clamp(x);return t*t*t*(1-t*.5)};
  const load=row.onboard||0;
  const board=load?(row.upgrade==='fast'?1500:2250):680;
  const flight=row.route==='SZX'?6200:6000,tail=670,duration=board+flight+tail;
  const running=Number.isFinite(elapsed);
  const time=running?clamp(elapsed/duration)*duration:0;
  const t=clamp((time-board)/flight),u=clamp(time/board),v=clamp((time-board-flight)/tail);
  const {phase,along,lift,turn}=profile(t);
  const position=1-along,at=phase==='liftOff'?row.route:'HKG';
  const standing=time<board;
  const door=running&&load?ease(u/.06)*ease((.745-u)/.072):0;
  const walkers=running&&standing?Array.from({length:load},(_,i)=>clamp((u-.068-i*.21)/.365)):[];
  const onboard=standing?walkers.filter(w=>w>=1).length:load;
  const rotorTime=17+board*.24*spin((u-.76)/.24)/405+flight*t/405+tail*(v-spin(v))/405;
  const frame={at,phase:!running?'parked':standing?'boardingNow':t===1?'parked':phase,
    boarding:standing,returning:true,standTime:u,legTime:t,position,lift,heading:Math.PI*turn,
    power:ease((u-.76)/.24)*(1-ease(v)),rotorTime,door,walkers,onboard};
  const home=airports.HKG,dest=airports[row.route];
  const x=dest.x-home.x,y=dest.z-home.z,length=Math.hypot(x,y);
  const dx=x/length,dy=y/length,bearing=Math.atan2(dy,dx)-frame.heading;
  return {frame,pose:{dx,dy,bearing,x:dx*position,y:dy*position},
    minute:17+time/405,progress:time/duration,duration};
}

/* Two independent five-flight pricing games. Budgets, employer cover and
   the rival's recorded run are fixed classroom cases, never live demand. */
const AirportPriceStories = ((market) => {
  'use strict';
  const cities=['MFM','SZX'], fares=[800,1000], rush=1200;
  const length=5, seats=market.seats;
  // The two limits are for the original script and its "What if?" rematch.
  // Only one passenger per Shenzhen script has approval for a rush fare.
  const cases={
    MFM:[
      ['opening','mei',1100,900],
      ['festival','kit',1100,1100],
      ['weekday','wing',900,1100],
      ['conference','lin',1100,900],
      ['concert','mei',1100,1100]
    ],
    SZX:[
      ['shoot','kai',900,1100],
      ['meeting','yan',1300,900],
      ['breakdown','wing',1100,900],
      ['holiday','kit',900,900],
      ['exhibition','kai',900,1300]
    ]
  };
  // Kite's ghost prices the same five groups with no rush upgrade.
  const kiteFares=[[800,800,1000,800,800],[1000,800,800,800,800]];
  const race=s=>s.route==='SZX'&&!s.original;
  function scenario(route,edition,i,original=false) {
    if(!cities.includes(route)||(edition!==0&&edition!==1)||!Number.isInteger(i)||i<0||i>=length)
      throw new RangeError('Unknown pricing story');
    const row=cases[route][i],limit=Math.min(row[2+edition],original?1100:1300);
    const {legCost,flight}=market.routes[route];
    return {route,edition,i,event:row[0],guest:row[1],limit,legCost,flight,cost:2*legCost,original};
  }
  function allocation(event,value) {
    const {route,limit}=event;
    let result;
    if(!race(event)){
      result=market.priceFlight(route,value,0,{800:10,1000:limit>=1000?10:0});
    }else{
      // Corporate seat one accepts a rush fare once per shift. Only the
      // two budgets change. Allocation, ground options and costs are shared.
      const plan=market.initial(false);
      plan.fares.SZX=value;
      result=market.run(plan,market.travellers.map(p=>p.id==='S1'?{...p,limit:rush}:
        p.id==='S2'?{...p,limit}:p));
    }
    const {sold,cost,revenue,profit,legs}=result;
    return {fare:value,sold,cost,revenue,profit,legs};
  }
  const kite=kiteFares.map((list,d)=>list.map((fare,i)=>allocation(scenario('SZX',d,i),fare)));
  function ticket(route,edition,i,fare,available=true,original=false) {
    const event=scenario(route,edition,i,original);
    const canRush=race(event)&&available;
    if(!fares.includes(fare)&&!(canRush&&fare===rush))throw new RangeError('Unknown ticket price');
    const options=(canRush?[...fares,rush]:fares).map(value=>allocation(event,value));
    const chosen=options.find(x=>x.fare===fare);
    const [other,extra]=options.filter(x=>x!==chosen);
    const peak=event.limit>=rush?rush:event.limit>=1000?1000:800;
    const missed=peak*seats-chosen.revenue;
    return {...event,...chosen,other,extra,canRush,peak,missed,
      difference:chosen.profit-other.profit,best:missed===0,booked:chosen.sold===seats,
      rival:race(event)?{...kite[edition][i]}:null};
  }
  function start(route,edition=0) {
    scenario(route,edition,0);
    return {route,edition,fares:[],asked:null,phase:'choose',fixed:null};
  }
  function turn(s) {
    return s.phase==='choose'?s.fares.length:s.fares.length-1;
  }
  function canFix(s) {
    if(s.route!=='MFM'||s.phase!=='receipt'||s.fixed!==null)return false;
    return !ticket(s.route,s.edition,turn(s),s.fares.at(-1)).best;
  }
  function take(s,action) {
    if(s.phase==='choose'&&s.fares.length<length) {
      if(action==='ask'&&(s.asked===null||(s.route==='MFM'&&s.asked!==turn(s))))
        return {...s,asked:turn(s)};
      if(fares.includes(action)||(race(s)&&action===rush&&!s.fares.includes(rush)))
        return {...s,fares:[...s.fares,action],phase:'receipt'};
    }
    if(action==='fix'&&canFix(s)){
      const corrected=fares.find(f=>f!==s.fares.at(-1));
      return {...s,fares:[...s.fares.slice(0,-1),corrected],fixed:turn(s)};
    }
    if(action==='next'&&s.phase==='receipt')
      return {...s,phase:s.fares.length===length?'done':'choose'};
    return null;
  }
  function score(s) {
    const used=s.fares.indexOf(rush);
    const rows=s.fares.map((fare,i)=>ticket(s.route,s.edition,i,fare,used===-1||i<=used,!!s.original));
    const total=prop=>rows.reduce((n,r)=>n+r[prop],0);
    const profit=total('profit'),count=rows.length,full=count===length;
    const hits=rows.filter(r=>r.best).length;
    const target=race(s)?kite[s.edition].reduce((n,r)=>n+r.profit,0):0;
    const rival=race(s)?rows.reduce((n,r)=>n+r.rival.profit,0):0;
    const won=full&&profit>target;
    return {rows,profit,sold:total('sold'),revenue:total('revenue'),cost:total('cost'),
      hits,stars:full?1+Number(won)+Number(hits===length):0,count,full,missed:total('missed'),
      target,rival,lead:profit-rival,won,used};
  }
  // Replay every decision to validate saved games, including the single
  // Macau correction. A saved profit, rival score or star is never trusted.
  function restore(route,raw) {
    if(!raw||raw.route!==route||!cities.includes(route)||
      (raw.edition!==0&&raw.edition!==1)||!Array.isArray(raw.fares)||raw.fares.length>length)return null;
    let s=start(route,raw.edition);
    const fixed=raw.fixed===undefined?null:raw.fixed;
    if(raw.original!==undefined){
      if(route!=='SZX'||raw.original!==true)return null;
      s.original=true;
    }
    for(const [i,fare] of raw.fares.entries()) {
      if(!fares.includes(fare)&&fare!==rush)return null;
      if(i===raw.asked)s=take(s,'ask');
      if(i===fixed){
        if(route!=='MFM')return null;
        s=take(s,fares.find(f=>f!==fare));
        s=take(s,'fix');
        if(!s||s.fares[i]!==fare)return null;
      }else s=take(s,fare);
      if(!s)return null;
      if(s.fares.length<raw.fares.length||raw.phase!=='receipt')s=take(s,'next');
    }
    if(s.phase==='choose'&&s.fares.length===raw.asked)s=take(s,'ask');
    return raw.phase===s.phase&&s.asked===raw.asked&&s.fixed===fixed?s:null;
  }
  function readBook(route,raw) {
    let active=restore(route,raw?.active);
    // Finish a previously started two-fare Shenzhen game under its own
    // rules. Replay, restart and the next script always start the race.
    if(route==='SZX'&&active&&raw.active.fixed===undefined&&!active.fares.includes(rush)&&
      (active.fares.length||active.asked!==null))active={...active,original:true};
    const best=[0,1].map(edition=>{
      const fares=raw?.active?.route===route&&Array.isArray(raw.best)?raw.best[edition]:null;
      return restore(route,{route,edition,fares,asked:null,phase:'done'})?.fares||null;
    });
    return store({best},active||start(route));
  }
  function store(book,s) {
    const best=book.best.slice();
    if(s.fares.length===length){
      const record=best[s.edition];
      if(!record||score(s).profit>score({route:s.route,edition:s.edition,fares:record}).profit)best[s.edition]=s.fares.slice();
    }
    return {active:s,best};
  }
  return {length,seats,fares,cities,rush,race,canFix,scenario,ticket,start,turn,take,score,restore,readBook,store};
})(typeof module === 'undefined' ? AirportMarket : require('./market.js'));

/* Keep the outbound trip on the existing clock, including boarding and the
   walk off the aircraft. The empty return is costed, not flown on screen. */
function pricingFilm(row,player,chart) {
  const clock=player.playback(row.legs),[out,back]=row.legs;
  const end=clock.offsetAt(out.arrival+.83*(back.departure-out.arrival));
  const origin=chart.airports.HKG,airport=chart.airports[out.to];
  const x=airport.x-origin.x,y=airport.z-origin.z,d=Math.hypot(x,y);
  const dx=x/d,dy=y/d;
  const duration=9600;
  function sample(ms) {
    const progress=Math.max(0,Math.min(1,ms/duration));
    const minute=clock.timeAt(end*progress);
    const frame=player.sceneAt(minute,row.legs,chart.flightProfile);
    if(progress===1)frame.phase='parked';
    const pose={dx,dy,bearing:Math.atan2(dy,dx),x:dx*frame.position,y:dy*frame.position};
    return {frame,minute,pose,progress};
  }
  return {duration,sample};
}

if (typeof module !== 'undefined' && module.exports) module.exports = {...AirportTwoCities,lastCall:AirportLastCall,lastCallFrame,stories:AirportPriceStories,pricingFilm};
else (() => {
  'use strict';
  const address = new URL(location.href);
  if (['dispatch', 'study-flight-0', 'study-parcel-2'].includes(address.searchParams.get('map'))) {
    location.replace(new URL('tutorial.html' + address.search + address.hash, address));
    return;
  }

  const low = 800;
  const high = 1000;
  const storageKey = 'harbour.air-taxi.booking-mornings.v1';
  const root = document.getElementById('airport-market');
  const game = AirportTwoCities;
  const cities = ['SZX','MFM'];
  const twoKey = 'harbour.air-taxi.two-cities.v1';
  const main = root.closest('main');
  const board = document.createElement('section');
  const topBar = document.querySelector('header .bar');
  const entry = document.querySelector('.fare-page-heading');
  const heading = entry.querySelector('h1');
  const guideLinks = main.querySelector('.pricing-links');
  const locale = document.documentElement;
  const get = id => document.getElementById(id);
  const translated = list => list[locale.lang==='zh-HK' ? 1 : locale.lang==='zh-CN' ? 2 : 0];
  const words = (en, hk, cn) => translated([en,hk,cn]);
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');
  const amount = n => (n > 0 ? '+' : '') + money(n);
  function text(key, fields = {}) {
    return translated(MarketWords[key]).replace(/\{(\w+)\}/g, (_,name) => fields[name]);
  }
  const set = (id,t) => {const node=get(id); if(node.textContent!==t) node.textContent=t};
  const icons = {
    last:'<path d="M21 4a9.6 9.6 0 0 1-7.9 15.1H5.6M9 15l-4 4 4 4M6.8 2a5.5 5.5 0 1 0 5.5 5.5A5.5 5.5 0 0 0 6.8 2ZM6.8 4.8v3l2 1.1"/>',
    craft:'<path d="M4 5.5 9 9m6 0 5-3.5M4 18.5 9 15m6 0 5 3.5M9 12H2m13 0h7" /><rect x="9" y="5.5" width="6" height="13" rx="3"/><path d="M10 9h4"/><circle cx="4" cy="4" r="2.2"/><circle cx="20" cy="4" r="2.2"/><circle cx="4" cy="20" r="2.2"/><circle cx="20" cy="20" r="2.2"/>',
    network:'<circle cx="4.5" cy="12" r="2.8"/><circle cx="18.5" cy="5" r="2.8"/><circle cx="18.5" cy="19" r="2.8"/><path d="m7 10.6 9-4.3M7 13.4l9 4.3"/>',
    shift:'<circle cx="12" cy="12" r="9.6"/><path d="M12 6v6l4 2.4"/>',
    practice:'<path d="M6.5 4.3Q6 3 7.7 3.8l12 7.2q1.6 1 0 2l-12 7.2Q6 21 6.5 19.7Z" fill="currentColor" stroke="none"/>',
    resume:'<path d="M4 11A8.3 8.3 0 1 1 6 18M4 5v6h6"/><path d="M11 8.5v7l5-3.5z" fill="currentColor"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3.6"/>',
    back:'<path d="M20 12H4l7-7m-7 7 7 7"/>',
    globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.8" ry="9.5"/><path d="M2.5 12h19"/>',
    map:'<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13m6-10v13"/>',
    board:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4M8 14h1m5 0h2M8 17h1"/>',
    check:'<path d="m4.5 12.3 4.7 4.5L20 6" stroke-width="2.6"/>',
    call:'<path d="M3 14v-3a9 9 0 0 1 18 0v6c0 2.4-2 4-5 4h-4"/><rect x="2" y="11" width="5.5" height="7.5" rx="2"/><rect x="16.5" y="11" width="5.5" height="7.5" rx="2"/>',
    ticket:'<path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2"/>',
    pin:'<path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.5"/>',
    star:'<path d="M7 3h10v6c0 7-10 7-10 0zM7 5H3c0 5 2.5 6 5 6m9-6h4c0 5-2.5 6-5 6m-4 3v5m-5 2h10"/>',
    land:'<path d="M2 20h20M3 7l2 .4 3 3 4 1-3-7 2 .5 6.4 8 3.2 1.1q3 2.3-.4 2.7L5 12.3Z"/>'
  };
  const glyph = name => `<svg class="at-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  const gameArt=(()=>{
    const paths={
     arrow:'M5 12H19M13 6L19 12 13 18',
     next:'M9 5L16 12 9 19',
     code:'M10 3L6 21M18 3L14 21M4 8H21M3 16H20',
     help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 13.5 11.6Q12 12.5 12 14M12 17H12.02',
     time:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 15',
     referral:'M14 3H21V10M21 3L11 13M18 14V21H3V6H10',
     check:'M4 12L9 17 20 6',
     van:'M3 17V5H16L21 10V17H19M4 17H5M10 17H14M11 6V12H21M8 15a2.5 2.5 0 1 0 .001 5a2.5 2.5 0 1 0-.001-5M17 15a2.5 2.5 0 1 0 .001 5a2.5 2.5 0 1 0-.001-5',
     replay:'M4 3V10H11M4 10A8.5 8.5 0 1 1 5 17'
    };
    function icon(name,size=18,cls=''){
     return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
    }
    const Portrait=(()=>{
      let serial=0;
      function face(idx,hat=false) {
        const dark=['#252139','#282032','#372031','#442b2a','#19273b'][idx%5];
        const skin=['#f4b478','#c97d4b','#f6c49b','#d88c57','#ffba8b'][idx%5];
        const top=hat?'#edf6ec':['#eb875f','#6da7d2','#7fdcca','#987ad2','#efbb52'][idx%5];
        const style=idx%5;
        const hair=[
         'M-10 1Q-15-12-5-15Q6-20 11-9L10 1Q6-3 3-8Q-1-1-10 0',
         'M-10 1Q-13-6-10-12Q-8-16-2-14L2-17 4-14Q12-15 11-5L10 1L6-6Q-4-5-8-7Z',
         'M-10 4Q-13-4-10-13Q2-20 10-10L11 2L6-6L0-4L2-8Q-2-3-8-2Z',
         'M-11 2V-7A11 10 0 0 1 11-9V2L6-3L3-8L2-4L-5-6L-8-3Z',
         'M-10 5Q-17-14-5-13Q6-19 12-10L10 2L8-4Q3-2-4-8L-6-2L-9-2Z'
        ][style];
        return `<g>${style===0||style===3?`<path fill="${dark}" d="M-12 11V-3A12 12 0 0 1 12-3V11Z"/><circle cy="-14" cx="3" r="6" fill="${dark}"/>`:''}
        <path fill="${top}" d="M-16 24V21Q-15 12-7 10L-2 8H2L9 10Q17 13 16 24Z"/>
        <path fill="${skin}" d="M-3 6V11Q0 16 3 11V6Z"/>
        <g fill="${skin}"><circle cx="-10" r="2.2"/><circle cx="10" r="2.2"/><rect x="-10" y="-13" width="20" height="23" rx="10"/></g>
        <path fill="${dark}" d="${hair}"/>
        <circle fill="#262238" r="1.12" cx="4" cy="0"/><circle fill="#262238" r="1.12" cx="-4" cy="0"/>
        <path d="M-2 4Q0 6 2 4" stroke="#803d39" fill="none" stroke-width="1.25" stroke-linecap="round"/>
        ${style===4?'<path fill="none" stroke="#283246" stroke-width="1.1" d="M-1 .3H1M-8-2H-1V1Q-1 3-4.5 3Q-8 3-8 0ZM8-2H1V1Q1 3 4.5 3Q8 3 8 0Z"/>':''}
        ${hat?'<path d="M-10-8V-13C-17-16-11-24-6-21Q0-28 6-21C12-24 17-15 10-13V-8Z" fill="#fffdf3"/><path d="M-10-12H10V-8H-10Z" fill="#dbe6e0"/><path d="M-6 10L0 13L6 10L4 15L1 16L3 23H0L-2 16Z" fill="#da6140"/>':style===1||style===2?'<path d="M-5 10L0 13L5 10L4 17L0 14L-5 17Z" fill="#192938"/>':''}
        </g>`;
      }
      return function(kind){
        let body='',color='#89d9c2';
        if(kind==='van'){
          color='#f7c16e';
          body=`<g transform="translate(14 20)">
          <path fill="#fff4d6" stroke="#493a32" stroke-width="1" d="M0 20V5Q0 2 4 2H26Q31 2 33 6L37 13V20Z"/>
          <path d="M0 14H37V19H0Z" fill="#df6335"/><path fill="#153849" d="M3 5H10V11H3ZM12 5H20V11H12ZM23 5H28L33 11H23Z"/>
          <circle cx="8" cy="20" r="4.6" fill="#142f43"/><circle cx="29" cy="20" r="4.6" fill="#142f43"/><circle cx="8" cy="20" r="1.7" fill="#a9d7e5"/><circle cx="29" cy="20" r="1.7" fill="#a9d7e5"/>
          <path d="M-1 10H-7M-2 14H-5" stroke="#fff5c0" stroke-linecap="round" stroke-width="2"/></g>`;
        }else if(kind==='empty'){
          color='#536c79';body='<path stroke="#e5f5fb" stroke-width="3" fill="none" d="M18 32H46"/>';
        }else if(kind.startsWith('guest')){
          color='#b6cdf5';
          body=`<g transform="translate(32 34) scale(1.29)">${face(Number(kind.at(-1)))}</g>`;
        }else if(kind==='ready0'||kind==='ready1'||kind==='ready2'){
          const me=kind==='ready0';
          body=`<g transform="translate(32 34) scale(1.29)">${face(me?0:kind==='ready1'?4:3,me)}</g>`;
        }else{
          color=kind==='cooks'?'#85e3c4':'#a5c8ec';
          const hats=kind==='cooks',q=({pair0:1,pair1:2,pair2:4,cooks:3,sound:4,models:0}[kind]??0);
          body=`<g transform="translate(43 31) scale(.97)">${face(q,hats)}</g><g transform="translate(20 39) scale(1.13)">${face(q+1,hats)}</g>`;
        }
        const id='lc-av-'+(++serial);
        return `<span class="picture" aria-hidden="true"><svg viewBox="0 0 64 64" width="52" height="52"><defs><clipPath id="${id}"><circle cx="32" cy="32" r="31"/></clipPath></defs><circle cx="32" cy="32" r="31" fill="${color}"/><g clip-path="url(#${id})">${body}</g></svg></span>`;
      };
    })();
    Object.assign(paths,{
      ticket:'M3 5H21V9A3 3 0 0 0 21 15V19H3V15A3 3 0 0 0 3 9ZM14 5V7M14 11V13M14 17V19',
      stamp:'M3 16H21V19H3ZM6 16V13Q10 12 10 10L9 6A3 3 0 1 1 15 6L14 10Q14 12 18 13V16M5 22H19',
      plane:'M3 15L11 10V4Q12 1 13 4V10L21 15V17L13 14V19L16 21V22L12 21L8 22V21L11 19V14L3 17Z',
      star:'M12 2L15.15 8.38 22.19 9.4 17.1 14.36 18.3 21.38 12 18.07 5.7 21.38 6.9 14.36 1.81 9.4 8.85 8.38Z',
      close:'M6 6L18 18M6 18L18 6',
      info:'M22 12A10 10 0 1 1 2 12A10 10 0 0 1 22 12M12 11V16M12 7V7.1',
      kite:'M4 8L14 2 21 7 13 17ZM4 8L21 7M14 2L13 17Q12 23 6 20',
      fast:'M11 4L19 12 11 20M4 4L12 12 4 20',
      cabin:'M5 3A2 2 0 1 1 5 7A2 2 0 1 1 5 3M4 10L7 16H16L20 20M8 9L10 13H16L20 16M6 21H14',
      rush:'M9 18V5L21 3V16M9 18A3 3 0 1 1 3 18A3 3 0 0 1 9 18M21 16A3 3 0 1 1 15 16A3 3 0 0 1 21 16M10 9L21 7',
      fog:'M4 10Q3 5 8 5Q13 -1 17 6Q21 5 21 10M2 13H18M7 17H22M2 21H17',
      extra:paths.time,
      play:'M6 3L20 12 6 21Z',pause:'M8 5V19M16 5V19',
      copy:'M8 8H21V21H8ZM16 4V3H3V16H4',
      chart:'M3 3V21H22M8 17V10M13 17V5M18 17V12',
      team:'M11 7A4 4 0 1 1 3 7A4 4 0 0 1 11 7M22 8A3 3 0 1 1 16 8A3 3 0 0 1 22 8M1 20Q1 14 7 14Q13 14 13 20M16 14Q22 13 23 20'
    });
    return {icon,Portrait};
  })();
  // Small illustrated route tickets stay legible with 3D turned off.
  function ticketPlane(west){
    const code=west?'MFM':'SZX',a=window.AirTaxiFleet.model(code);
    const upper=west?
      '<path d="M37 28L14 18L10 5Q21 2 29 15L45 19Z" fill="#e1452a"/>'+
      '<path d="M45 13Q79 7 92 27Q97 40 74 43H54Q29 42 28 27Q28 18 45 13Z" fill="'+a.paint+'"/>'+
      '<path d="M35 32Q55 40 92 31Q86 45 55 43Q39 41 35 32Z" fill="#ffcb56" stroke="none"/>'+
      '<path d="M71 16Q84 18 90 28H76Q71 28 71 21Z" fill="#142d47" stroke="none"/>':
      '<path fill="'+a.paint+'" d="M58 22L23 20L9 6H21L42 16H76Q92 16 119 35L115 38L70 41Q57 41 44 31L22 27L3 9H17L32 22L49 25Z"/>'+
      '<path fill="'+a.trim+'" stroke="none" d="M42 28L110 35L67 39Q48 36 42 28Z"/>'+
      '<path fill="#092344" stroke="none" d="M72 19H83Q91 19 110 31L78 28Z"/>'+
      '<path stroke="white" d="M10 12H16L19 17M16 12H21L24 17"/>';
    const props=west?[26,92]:[29,66,103];
    const fans=props.map(x=>west?
      '<g transform="translate('+x+' 11)"><rect x="-18" y="-3" width="36" height="11" rx="5" fill="#e94220"/><ellipse rx="17" ry="4.5" fill="#172f42" stroke="'+a.trim+'" stroke-width="3"/><path d="M-5 0H5" stroke="#fff3d9"/></g>':
      '<g transform="translate('+x+' 8)"><path d="M0 0V9M-15 0H15" stroke="#0a2033" stroke-width="3"/><rect x="-7" y="5" width="14" height="7" rx="3.5" fill="'+a.trim+'"/></g>').join('');
    return `<span class="ps-tail" data-aircraft="${code}"><svg viewBox="${west?'2 0 112 54':'0 0 124 54'}" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="#112c43" stroke-width="2.2">
      <g stroke-width="3"><path d="M42 48L49 38M76 48L81 37M35 49H87L93 45"/></g>
      ${upper}<path d="M27 14L40 20M80 20L94 14" stroke-width="4" stroke="${a.ink}"/>
      <path d="M44 24h4M58 24h5" stroke="#09243c" stroke-width="8"/>
      ${west?'':'<path d="M29 16H103" stroke="#092245" stroke-width="4"/>'}${fans}
      <path d="M42 22H46M56 22H60" stroke="#92def0" stroke-width="2"/><path d="M41 36L49 38" stroke="white"/>
    </svg></span>`;
  }
  function routeTile(city) {
    const west=city==='macau';
    const towers=west?
      '<path d="M-2 59H40V52L44 48L48 52V59H58V47H72V59H79V44L82 40H92L95 44V59H134V52H142V59H158V45H164V59H174L186 36L198 59H225V73H-2Z" opacity=".42"/>'+
      '<path d="M111 65L116 29H120L125 65ZM114 28L111 26V23H125V26L122 28ZM116 22L118 6L120 22Z"/>'+
      '<path d="M-5 70Q43 57 79 68T158 67T229 64M62 67V46M63 48Q80 70 150 62M62 48Q42 65 10 63M156 66V50M156 52Q188 64 226 60" stroke="currentColor" stroke-width="2.5" fill="none"/>':
      '<path d="M12 67V53H29V49L36 46V66H57V41H67V66H70V54H85V33H96V66H118V44H127V63H153V35H167V65H172V27H183V65H196V48H210V63H228V69Z" opacity=".47"/>'+
      '<path d="M25 66V59H49V52H63V65H73V42H83V65H89Q90 39 100 24Q106 37 105 65H113L116 27L123 5L131 28L134 65H138V47L151 42V65H167V39L180 34V65H191V53H216V72H24Z"/>'+
      '<path d="M124 17L125 62M99 39V62M119 33V62M130 40V62M173 44V60" stroke="white" stroke-opacity=".25" stroke-width="1.2"/>';
    return `<button type="button" class="ps-route" data-game="${city}">
      <span class="ps-postcard" aria-hidden="true"><svg viewBox="0 0 220 76" preserveAspectRatio="xMidYMax slice" fill="currentColor">
        <circle cx="147" cy="36" r="23" fill="#fff9d9" opacity=".86"/>
        <path d="M3 25H89M159 24H214M73 30H139" stroke="#fff" opacity=".48" stroke-width="1.4"/>${towers}
        <path d="M0 65H220V76H0Z"/><path d="M0 67H220M73 70H139M85 73H175M23 71H55M186 71H220" stroke="white" opacity=".42"/>
      </svg>${ticketPlane(west)}${gameArt.Portrait(west?'ready0':'ready1')}<span class="ps-code">${west?'MFM':'SZX'}</span></span>
      <span class="ps-name"><b></b>${glyph('next')}</span><small></small>
    </button>`;
  }
  const cityRoute=page=>page==='macau'?'MFM':page==='shenzhen'?'SZX':null;
  const gamePage=code=>code==='MFM'?'macau':'shenzhen';
  function paintStoryTiles() {
    set('at-rounds',words('5 flights each','各飛 5 班','各飞 5 班'));
    set('at-others',words('More missions','更多任務','更多任务'));
    for(const b of board.querySelectorAll('.ps-route')){
      const code=cityRoute(b.dataset.game);
      b.setAttribute('aria-description',window.AirTaxiFleet.label(code,locale.lang));
      const sub=pricingStories.statusText(code);
      const level=code==='MFM'?words('Easy','簡單','简单'):words('Hard','困難','困难');
      b.querySelector('.ps-code').textContent=level;
      b.querySelector('b').textContent=text(code);
      b.querySelector('small').textContent=sub;
      b.setAttribute('aria-label',text(code)+' · '+get('at-select').textContent+' · '+level+' · '+sub);
    }
  }
  const titles={
    macau:['Macau pricing game','澳門定價遊戲','澳门定价游戏'],
    shenzhen:['Shenzhen pricing game','深圳定價遊戲','深圳定价游戏'],
    last:['Last Call','最後召集','最后登机'],
    network:['Two cities','雙城任務','双城任务'],
    shift:['Three mornings','三個早上','三个早晨'],
    practice:['Practice flight','試飛練習','试飞练习'],
    explore:['Airport explorer','探索機場','探索机场']
  };
  const descriptions={
    last:['Fly home. Beat Kite Air.','回港挑戰飛鳶航空。','回港挑战飞鸢航空。'],
    network:['Run both routes.','經營兩條航線。','经营两条航线。'],
    shift:['One route, three days.','一條航線，挑戰三天。','一条航线，挑战三天。'],
    practice:['Test both fares.','比較兩種票價。','比较两种票价。']
  };
  const modes=['network','last','shift','practice'];
  const airportCodes=['HKG','MFM','SZX'];
  const hashes={home:'',macau:'#macau',shenzhen:'#shenzhen',last:'#last-call',network:'#two-cities',shift:'#three-mornings',practice:'#practice',explore:'#airports'};
  const codeInURL=()=>/^#last-call\/([1-9]\d{3})$/.exec(location.hash)?.[1];
  const pageForHash=()=>codeInURL()?'last':Object.keys(hashes).find(k=>hashes[k]===location.hash)||'home';
  const labelFlight = r => 'HKG → '+r;
  let screen='home', selectedAirfield='HKG', previousFocus;
  document.body.classList.add('at-app');
  document.body.dataset.screen='home';
  locale.classList.add('at-sky');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content','#081f30');
  board.id='at-hangar';
  board.setAttribute('aria-labelledby','at-title');
  board.innerHTML=`
    <div id="at-view" aria-hidden="true"></div>
    <div class="at-sky-shade"></div>
    <div id="at-airfield">
      <span class="at-spot" aria-hidden="true"></span>
      <div class="at-field-name"><strong id="at-airport"></strong><span id="at-airport-code" dir="ltr"></span></div>
      <button id="at-pause" type="button">${glyph('pause')}</button>
      <button id="at-next" type="button">${glyph('next')}</button>
    </div>
    <div class="at-launch">
      <div class="at-base">${glyph('craft')}<span id="at-base-city"></span><i></i> HKG</div>
      <div id="at-brand"></div>
      <div class="ps-selector"><p id="at-select"></p><span id="at-rounds"></span></div>
      <nav id="ps-cities" aria-labelledby="at-select">${routeTile('macau')}${routeTile('shenzhen')}</nav>
      <p id="at-others"></p>
      <nav id="at-missions">${modes.map(k=>`
        <button class="at-mission" data-game="${k}" type="button">
          ${glyph(k)}<span><b></b><small></small></span>${glyph('next')}
        </button>`).join('')}
      </nav>
      <div class="at-secondary">
        <button type="button" data-game="explore">${glyph('map')}<span></span></button>
        <a id="at-planner" data-nav>${glyph('board')}<span></span></a>
      </div>
      <div class="at-annotation" id="at-disclaimer"></div>
    </div>`;
  main.before(board);
  heading.id='at-title';
  board.querySelector('#at-brand').append(heading);
  for (const span of heading.querySelectorAll('[data-copy]')) {
    const [one,two] = {en:['Harbour ','Air Taxi'],'zh-HK':['海港','空中的士'],'zh-CN':['海港','空中出租车']}[span.dataset.copy];
    const bright=document.createElement('em');bright.textContent=two;
    span.replaceChildren(one,bright);
  }
  entry.remove();
  main.querySelector('.lead')?.remove();
  get('at-planner').href=guideLinks.querySelector('a').href;
  const languageControl = get('language').closest('label');
  const teaching = topBar.querySelector('a[href*="index.html"]:not(.brand)') || topBar.querySelector('a');
  const density = get('detail-switch') || document.createElement('div');
  if (!density.id) {
    density.id='detail-switch';density.className='detail-switch';
    density.setAttribute('role','group');
    density.innerHTML='<button type="button" id="detail-simple"></button><button type="button" id="detail-expert"></button>';
  }
  const homeButton = document.createElement('button');
  homeButton.id='at-back';homeButton.type='button';
  homeButton.innerHTML=glyph('back')+'<span></span>';
  const logo = document.createElement('span');
  logo.className='at-mini';logo.innerHTML=glyph('craft')+'<strong id="at-wordmark"></strong>';
  teaching.className='at-teaching';
  teaching.replaceChildren();teaching.innerHTML=glyph('back')+'<span></span>';
  languageControl.className='at-lang';languageControl.insertAdjacentHTML('afterbegin',glyph('globe'));
  topBar.replaceChildren(teaching,homeButton,logo,density,languageControl);

  const routeCard = r=>`<button type="button" data-case-route="${r}" aria-controls="airport-market" aria-pressed="false">
    <span class="at-route-name"><b></b><span class="at-visited">${glyph('check')}</span><small>${r}</small></span>
    <span class="at-route-descriptor"></span>
    <span class="at-route-odds"><span></span><span></span></span>
  </button>`;
  root.innerHTML=`
    <div id="at-summary">
      <div class="at-situation"><div class="at-heading"><h1 id="at-mode-title" tabindex="-1"></h1>
        <div class="shift-progress"><span id="shift-day"></span><span class="morning-track" aria-hidden="true"><i></i><i></i><i></i></span></div>
      </div><p id="shift-goal"></p></div>
      <div id="shift-standing">
        <div class="at-service" id="at-service">${cities.map(r=>`<span data-need="${r}">${glyph('check')}<span></span></span>`).join('')}</div>
        <div class="shift-balance"><span id="shift-total-label"></span><strong id="shift-total" dir="ltr"></strong></div>
      </div>
    </div>
    <div id="at-map-tabs" role="group" aria-labelledby="at-mode-title" hidden>${airportCodes.map(r=>`<button type="button" data-visit="${r}"><span></span> <b>${r}</b></button>`).join('')}</div>
    <div class="pricing-desk">
      <div id="at-desk">
        <section id="at-select-route">
          <div class="at-cap"><b id="at-route-label"></b><span id="at-clock" dir="ltr">09:15 · HKG</span></div>
          <div class="at-routes" role="group" aria-labelledby="at-route-label">${cities.map(routeCard).join('')}</div>
          <p id="at-reminder" role="status" hidden></p>
        </section>
        <section class="pricing-decision" aria-labelledby="pricing-flight">
          <div class="at-sector">
            <div class="at-airline" dir="ltr"><strong>HKG</strong><span class="at-arc">${glyph('craft')}</span><strong id="at-iata"></strong></div>
            <h3 id="pricing-flight"></h3>
            <span id="at-cost"></span>
          </div>
          <p id="pricing-clues"></p><p id="pricing-demand"></p>
          <fieldset><legend id="pricing-question"></legend>
            <p id="fare-odds"></p>
            <div class="fare-options">
              ${['low','high'].map(k=>`<button id="pricing-${k}" type="button"><span class="fare-label"></span><strong></strong><span class="fare-meter" aria-hidden="true"></span><small></small></button>`).join('')}
            </div>
          </fieldset>
          <div id="shift-call-panel"><button id="shift-call" type="button">${glyph('call')}<span></span><small></small></button><span id="at-call-rule" hidden></span><p id="shift-answer" role="status"></p></div>
          <details id="fare-risk"><summary></summary><p id="fare-risk-cost"></p><div id="fare-risk-cases"></div><p id="at-risk-note" hidden></p></details>
          <details id="shift-brief"><summary id="shift-brief-label"></summary><p id="at-forecast-note"></p><ul></ul></details>
        </section>
        <section id="pricing-score" class="pricing-report" aria-labelledby="pricing-result-label" hidden>
          <div class="at-stamp">${glyph('land')}<span id="at-landed"></span><span id="at-sector-result" dir="ltr"></span></div>
          <h3 tabindex="-1" id="pricing-result-label"></h3>
          <dl class="flight-figures"><div><dt id="flight-profit-label"></dt><dd id="pricing-profit"></dd></div>
            <div><dt id="flight-seats-label"></dt><dd id="flight-seats"></dd></div></dl>
          <p id="at-insight"></p>
          <div id="result-actions"><button id="pricing-next" type="button" hidden></button><button type="button" id="shift-replay" hidden></button><button id="pricing-reset" type="button"></button></div>
          <div id="at-calculation"><p id="pricing-math"></p><p id="pricing-passengers"></p></div>
          <details id="shift-alternative" hidden><summary></summary><p></p></details>
          <div id="pricing-comparison" hidden>
            <h3 id="pricing-compare-title"></h3><p id="pricing-first"></p>
            <table><thead><tr><th scope="col" id="pricing-price-head"></th><th scope="col" id="pricing-seats-head"></th><th scope="col" id="pricing-profit-head"></th></tr></thead><tbody></tbody></table>
            <p id="pricing-reason"></p>
            <details id="pricing-outlook"><summary id="pricing-outlook-title"></summary><p id="pricing-average"></p></details>
          </div>
          <button id="at-return" type="button" hidden></button>
          <div id="shift-settlement" hidden>
            <h3 id="shift-verdict"></h3>
            <p id="at-last-run" hidden></p>
            <table><caption id="shift-record-title"></caption><thead><tr></tr></thead><tbody></tbody></table>
            <h3 id="policy-caption"></h3><dl id="shift-policy"></dl><p id="policy-gap"></p><p id="replay-comparison" hidden></p>
            <details id="replay-days" hidden><summary></summary><ol></ol></details>
          </div>
        </section>
      </div>
      <details id="at-trial" hidden>
        <summary><span id="trial-title"></span></summary>
        <p id="trial-note"></p>
        <div id="trial-rows">${[0,1,2].map(i=>`
          <div class="trial-row" data-trial-day="${i}">
            <div class="trial-day"><span></span><strong></strong></div>
            <div class="trial-fares" role="group">
              ${[low,high].map(f=>`<button type="button" data-test-fare="${f}">${money(f)}</button>`).join('')}
            </div>
            <div class="trial-yield"><strong dir="ltr"></strong><small></small></div>
          </div>`).join('')}
        </div>
        <output id="trial-live" aria-live="polite" aria-atomic="true">
          <span><small id="trial-sum-label"></small><strong id="trial-sum" dir="ltr"></strong></span>
          <span><small id="trial-change-label"></small><strong id="trial-change" dir="ltr"></strong></span>
        </output>
        <div class="trial-foot"><span id="trial-verdict"></span><button type="button" id="trial-reset"></button></div>
      </details>
      <section class="market-map-card" aria-labelledby="pricing-map-title">
        <div class="market-map-title"><h2 id="pricing-map-title"></h2><span id="map-route" dir="ltr"></span></div>
        <div id="at-manifest" hidden>
          <strong id="at-flight-route" dir="ltr"></strong>
          <span id="at-flight-load"></span><span id="at-flight-profit" dir="ltr"></span>
        </div>
        <div id="airport-map"></div>
        <div class="market-playback" id="pricing-controls" hidden><div><button id="pricing-play" type="button"></button><button id="pricing-skip" type="button"></button></div></div>
        <p id="pricing-radio" role="status"></p>
      </section>
    </div>
    <div id="at-footer"><span id="pricing-note"></span></div>`;
  get('at-footer').append(guideLinks);
  // Credits stay within reach on phones, including in the explorer.
  const fareScenario = get('at-footer');
  const caseButtons = root.querySelectorAll('[data-case-route]');
  let pose;
  const map = AirportMarketMap.mount(get('airport-map'), {phoneCreditsHost:fareScenario, foldPhoneLegend:true,
    onDistrict(code){ if(screen==='explore')selectAirfield(code) },
    canInspect:()=>canExplore(),
    onMapFallback(code){useRegionalMap(code)},
    onChooseCity(code){
      if(screen!=='network'||!windowPanel.hidden||run.choices.length!==run.index)return;
      const card=root.querySelector('[data-case-route="'+code+'"]');
      if(!card)return;
      card.click();
      const bounds=card.getBoundingClientRect();
      if(bounds.top<0||bounds.bottom>innerHeight)toDeskFocus(card);
    },
    onPose(next) {
      pose=next;
      if (screen===mode && !windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
    }
  });
  const windowPanel = document.createElement('div');
  windowPanel.className = 'flight-window';
  windowPanel.hidden = true;
  windowPanel.innerHTML = '<canvas aria-hidden="true"></canvas><div class="flight-caption"><strong></strong><span></span></div>';
  get('airport-map').querySelector('.amm-stage').after(windowPanel);
  const drawWindow = AirportFlightWindow.mount(windowPanel.querySelector('canvas'));
  const phaseLabel = windowPanel.querySelector('strong');
  const seatLabel = windowPanel.querySelector('span');
  // Keep the route caption and its view controls on the same line.
  const mapToolbar = get('airport-map').querySelector('.amm-tools');
  mapToolbar.prepend(root.querySelector('.market-map-title'));
  const meters = root.querySelectorAll('.fare-meter');
  for (const meter of meters) {
    for (let i = 0; i < 10; i++) meter.append(document.createElement('i'));
  }
  // Announce the flight milestones instead of reading every animation tick aloud.
  get('airport-map').querySelector('.amm-status').setAttribute('aria-live','off');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const validFare = n => n === low || n === high;
  const shiftKey = 'harbour.air-taxi.three-mornings.v1';

  function newMorning(day) {
    return {day, draw:Math.floor(Math.random() * 10), first:null, last:null, both:false};
  }
  function restore(entry) {
    if (!entry || !Number.isSafeInteger(entry.day) || entry.day < 1 ||
        !Number.isInteger(entry.draw) || entry.draw < 0 || entry.draw >= 10) return newMorning(1);
    const chosen = validFare(entry.first) && validFare(entry.last);
    return {day:entry.day, draw:entry.draw, first:chosen ? entry.first : null,
      last:chosen ? entry.last : null, both:chosen && (entry.both === true || entry.first !== entry.last)};
  }
  // The original, independent single-route saves keep their keys and shape.
  // The network save has its own slot, shared by the two destinations.
  function readSaved(key) {
    for (const area of ['sessionStorage','localStorage']) {
      try { const value=JSON.parse(window[area].getItem(key)); if(value)return value; } catch {}
    }
    return null;
  }
  function remember(key,data) {
    let written=false;
    for (const area of ['sessionStorage','localStorage']) {
      try { window[area].setItem(key,JSON.stringify(data)); written=true; } catch {}
    }
    return written;
  }
  const saved=readSaved(storageKey), savedShift=readSaved(shiftKey);
  const rounds = {SZX:restore(saved?.rounds?.SZX), MFM:restore(saved?.rounds?.MFM)};
  const shifts = {SZX:AirportFareShift.restore(savedShift?.shifts?.SZX), MFM:AirportFareShift.restore(savedShift?.shifts?.MFM)};
  for (const key of cities) {
    const previous=savedShift?.shifts?.[key]?.previousFares;
    if (Array.isArray(previous) && previous.length === AirportFareShift.days && previous.every(validFare)) {
      shifts[key].previousFares = previous;
    }
  }
  let run = game.restore(readSaved(twoKey)) || game.start();
  let lastShift = savedShift?.route === 'MFM' ? 'MFM' : 'SZX';
  let lastPractice = saved?.route === 'MFM' ? 'MFM' : 'SZX';
  let mode = 'network', route=run.selected, outcomes, minute=0, settled=false, timer=0;
  let unsaved=false;
  let densityMode = readSaved('harbour.air-taxi.details')==='expert' ? 'expert' : 'simple';
  const network = () => mode === 'network';
  const isPractice = () => mode === 'practice';
  const currentIndex = () => network() ? run.index : shifts[route].index;
  const hasCall = () => network() ? game.confirmed(run) : !isPractice() && shifts[route].called === currentIndex();
  
  function save() {
    if (screen==='home'||screen==='explore'||screen==='last'||cityRoute(screen))return;
    if(network()) unsaved=!remember(twoKey,run);
    else if(isPractice()) {
      lastPractice=route;
      unsaved=!remember(storageKey,{route,rounds});
    } else {
      lastShift=route;
      unsaved=!remember(shiftKey,{route,mode,shifts});
    }
  }
  function currentRound() {
    if(isPractice())return rounds[route];
    const index=currentIndex();
    const last=network()?run.choices[index]?.fare??null:shifts[route].fares[index]??null;
    return {day:index+1,last,first:last,both:false};
  }
  function brief(r=route,day=currentIndex()) {
    return network()?game.describe(run,r,day):AirportFareShift.brief(r,day);
  }
  function forecast() {
    return isPractice()?AirportMarket.bookingForecast[route]:brief().forecast;
  }
  function loadMorning() {
    const round=currentRound();
    for(const id of ['pricing-outlook','shift-brief','fare-risk','shift-alternative','replay-days']) get(id).open=false;
    const price = fare => network() ? game.price(run,route,fare) :
      isPractice() ? AirportMarket.priceFlight(route,fare,round.draw) : AirportFareShift.flight(route,shifts[route],currentIndex(),fare);
    outcomes={[low]:price(low),[high]:price(high)};
    minute=round.last?outcomes[round.last].legs.at(-1).arrival:0;
    settled=round.last!==null;
    if(densityMode==='expert')get(settled?'shift-alternative':'fare-risk').open=true;
    reel=undefined;
  }
  // The expanded view uses the same canvas, flight clock and decision.
  let playbackSpeed=1,previewTime=0,reel;
  const theatre=document.createElement('dialog');
  theatre.className='taxi-theatre';
  theatre.innerHTML='<footer><strong dir="ltr"></strong><div class="flight-track"><input type="range" min="0" step="0.05" value="0"><span dir="ltr"></span></div><button type="button"></button><button type="button"></button></footer>';
  const [widePlay,wideSkip]=theatre.querySelectorAll('button');
  const wideRoute=theatre.querySelector('strong');
  const scrub=theatre.querySelector('input'),timecode=theatre.querySelector('span');
  const tools=document.createElement('div');
  tools.className='flight-tools';
  tools.innerHTML='<select><option value="0.5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select><button type="button"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 8V2H8 M12 2H18V8 M18 12V18H12 M8 18H2V12"/></svg></button>';
  const speed=tools.querySelector('select'),expand=tools.querySelector('button');
  const icon=expand.querySelector('path');
  const grow=icon.getAttribute('d'),shrink='M8 2V8H2 M18 8H12V2 M12 18V12H18 M2 12H8V18';
  const screenStyle=document.createElement('style');
  screenStyle.textContent=`
    .taxi-theatre {box-sizing:border-box;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;color:#eef7ef;background:#102e37;overflow:hidden}
    .taxi-theatre::backdrop{background:#102e37}
    .taxi-theatre[open]{display:flex;flex-direction:column}
    .taxi-theatre[open]>.flight-window{flex:1 1 auto;min-height:0;height:auto;border:0}
    .taxi-theatre footer{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;flex:none;padding:9px 8px max(9px,env(safe-area-inset-bottom))}
    .taxi-theatre footer strong{font:600 15px system-ui;letter-spacing:.08em;margin:0 18px 0 0}
    .taxi-theatre footer button{font:600 14px system-ui;min-height:40px;padding:6px 14px;color:#e9fff9;border:1px solid #86aaa9;border-radius:8px;background:#163e46;cursor:pointer}
    .taxi-theatre .flight-track{display:flex;gap:12px;align-items:center;min-width:106px;max-width:760px;flex:1 1 110px;margin:0 12px 0 0;direction:ltr}
    .taxi-theatre .flight-track input{flex:1;min-width:48px;margin:0;height:32px;accent-color:#aaf2cf;cursor:pointer}
    .taxi-theatre .flight-track span{white-space:nowrap;font:600 13px monospace;color:#d4eceb;font-variant-numeric:tabular-nums}
    .taxi-theatre .flight-track input:focus-visible{outline:2px solid #ffcd63;outline-offset:2px}
    .taxi-theatre footer button:first-of-type{color:#0d3b36;background:#c1f2db}
    html:has(.taxi-theatre[open]){scrollbar-gutter:auto;overflow:hidden}
    body:has(.taxi-theatre[open]){overflow:hidden}
    .flight-window .flight-tools{position:absolute;right:7px;top:7px;display:flex;gap:5px;z-index:2}
    .flight-window .flight-tools :is(button,select){box-sizing:border-box;display:grid;place-items:center;min-height:36px;min-width:36px;border:1px solid #bad3cd70;background:#0c303aee;color:white;border-radius:8px;font:600 13px system-ui;padding:3px 5px;cursor:pointer}
    .flight-window .flight-tools select{appearance:auto;max-width:63px}
    .flight-window .flight-caption{pointer-events:none;max-width:calc(100% - 132px);z-index:1}
    .flight-window :is(button,select):focus-visible,.taxi-theatre button:focus-visible{outline:3px solid #ffcd63;outline-offset:1px}
    .flight-window .flight-tools button[hidden]{display:none}
    @media(max-width:760px){
      .taxi-theatre footer strong{display:none}
      .taxi-theatre .flight-track{margin:0;gap:7px}
    }
    @media(max-width:545px){
      .taxi-theatre footer{padding-top:2px;gap:4px 10px}
      .taxi-theatre .flight-track{flex-basis:100%;margin:0 6px}
    }
    @media(max-width:460px){
      .flight-window .flight-tools{right:4px;top:4px;gap:3px}
      .flight-window .flight-caption{max-width:calc(100% - 112px)}
      .flight-window .flight-tools :is(button,select){padding:2px 4px;font-size:12px}
    }
  `;
  document.head.append(screenStyle);
  document.body.append(theatre);
  windowPanel.append(tools);
  expand.hidden=typeof theatre.showModal!=='function';
  speed.onchange=()=>{playbackSpeed=Number(speed.value)||1};
  function nameControl(control,name) {
    if(control.title===name)return;
    control.title=name;control.setAttribute('aria-label',name);
  }
  function clockLabel(s){
    const t=Math.floor(s+.001);
    return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  }
  function updateTrack(){
    if(!theatre.open||!reel)return;
    const tick=Math.min(reel.duration,Math.round(previewTime*20)/20);
    if(scrub.valueAsNumber!==tick)scrub.valueAsNumber=tick;
    const times=clockLabel(tick)+' / '+clockLabel(reel.duration);
    if(timecode.textContent!==times){
      timecode.textContent=times;scrub.setAttribute('aria-valuetext',times);
    }
  }
  function stopForSeek(){
    if(timer){pause();renderPlayback()}
  }
  scrub.addEventListener('pointerdown',stopForSeek);
  scrub.oninput=()=>{
    if(!reel)return;
    pause();
    previewTime=scrub.valueAsNumber;
    // Keep the final still visible until Finish or Resume. Looking back at
    // an earlier scene never changes a sale or reopens a fare decision.
    minute=reel.timeAt(Math.min(reel.duration-.0001,previewTime));
    const result=outcomes[currentRound().last];
    if(!settled&&minute>=result.flights[0].arrival)renderReport();
    renderPlayback();
  };
  scrub.onkeydown=event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const direction=event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:1;
    scrub.valueAsNumber+=direction*(event.shiftKey?.05:.5);
    scrub.oninput();
  };
  function syncTheatre(){
    nameControl(speed,translated(['Playback speed','播放速度','播放速度']));
    nameControl(expand,translated(theatre.open?['Exit large view','退出大畫面','退出大画面']:['Enlarge flight','放大飛行畫面','放大飞行画面']));
    const next=theatre.open?shrink:grow;
    if(icon.getAttribute('d')!==next)icon.setAttribute('d',next);
    if(!theatre.open)return;
    nameControl(scrub,translated(['Seek and pause flight','調整飛行進度並暫停','调整飞行进度并暂停']));
    scrub.max=String(reel.duration);
    updateTrack();
    const result=outcomes[currentRound().last];
    const routeName=minute>=result.legs[1].departure?route+' → HKG':'HKG → '+route;
    if(wideRoute.textContent!==routeName)wideRoute.textContent=routeName;
    const label=translated(['Flight view','飛行畫面','飞行画面']);
    if(theatre.getAttribute('aria-label')!==label)theatre.setAttribute('aria-label',label);
    for(const [b,id] of [[widePlay,'pricing-play'],[wideSkip,'pricing-skip']]){
      const value=get(id).textContent;
      if(b.textContent!==value)b.textContent=value;
    }
  }
  // Fit the flight and playback controls after the fare UI changes height.
  // Only move the viewport on a user action. Never chase the aircraft while
  // a student scrolls to the report or opens the advanced settings.
  function revealFlight(){
    if(theatre.open||windowPanel.hidden)return;
    const box=root.querySelector('.market-map-card').getBoundingClientRect();
    const flight=windowPanel.getBoundingClientRect();
    const end=get('pricing-play').getBoundingClientRect().bottom;
    const h=window.innerHeight;
    const y=end-box.top<=h?box.top:flight.top;
    const bottom=box.bottom-y<=h?box.bottom:end-y<=h?end:flight.bottom;
    if(y<0||bottom>h){
      const space=Math.max(0,h-(bottom-y));
      const top=y<0?y-Math.min(8,space):bottom-h+Math.min(8,space);
      window.scrollBy({top,behavior:'instant'});
    }
  }
  function closeTheatre(returnToFlight=true) {
    theatre.close();
    get('airport-map').querySelector('.amm-stage').after(windowPanel);
    syncTheatre();map.seek(minute);expand.focus({preventScroll:true});
    if(returnToFlight)revealFlight();
  }
  expand.onclick=()=>{
    if(theatre.open){closeTheatre();return}
    if(!reel)return;
    theatre.prepend(windowPanel);
    theatre.showModal();syncTheatre();map.seek(minute);widePlay.focus({preventScroll:true});
  };
  theatre.oncancel=event=>{event.preventDefault();closeTheatre()};
  widePlay.onclick=()=>get('pricing-play').click();
  wideSkip.onclick=()=>get('pricing-skip').click();
  // Never let a backgrounded tab consume the entire trip in one frame.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&timer){pause();renderPlayback()}
  });

  function pause() {
    window.cancelAnimationFrame(timer);
    timer = 0;
  }
  function paintWindow(result) {
    if (windowPanel.hidden || screen==='home' || !result) return;
    const frame = AirportFlightWindow.sceneAt(minute,result.legs,AirportMarketMap.flightProfile);
    const phase = text(frame.phase,{at:text(frame.at)});
    const load = text('cabinLoad',{n:frame.onboard});
    if (phaseLabel.textContent !== phase) phaseLabel.textContent = phase;
    if (seatLabel.textContent !== load) seatLabel.textContent = load;
    drawWindow(frame,minute,result.legs[0].to,text(frame.position < .5 ? 'HKG' : result.legs[0].to),pose);
  }
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if(screen==='home')drawHangar();
      else if(screen==='last')lastCall.resize();
      else if(cityRoute(screen))pricingStories.resize();
      else if (!windowPanel.hidden) paintWindow(outcomes[currentRound().last]);
    }).observe(windowPanel);
  }
  // The same Replay button moves between the ticket and the player.
  function placeReplay() {
    const button = get('pricing-play');
    const skip = get('pricing-skip');
    const byResult = root.dataset.landed === 'true' && windowPanel.hidden;
    const host = byResult ? get('result-actions') : skip.parentElement;
    if (button.parentElement === host) return;
    const focused = document.activeElement === button;
    host.insertBefore(button, byResult ? null : skip);
    if (focused) button.focus({preventScroll:!windowPanel.hidden});
  }
  function renderPlayback() {
    const round = currentRound();
    const result = outcomes[round.last];
    const ended = result ? minute >= result.legs.at(-1).arrival : true;
    const airborne = String(!!result && !ended);
    if (root.dataset.airborne !== airborne) root.dataset.airborne = airborne;
    if(ended && theatre.open)closeTheatre(false);
    if (windowPanel.hidden !== ended) windowPanel.hidden = ended;
    placeReplay();
    const paused=String(!timer);
    if(windowPanel.dataset.paused!==paused)windowPanel.dataset.paused=paused;
    map.update({minute, lang:locale.lang, legs:result?.legs??[], previewRoute:route, inFlight:!ended,
      framePair:!!result&&ended, served:network()&&!result?run.choices.map(c=>c.route):null});
    const controls = get('pricing-controls');
    if (controls.hidden !== !result) controls.hidden = !result;
    let message = '';
    get('at-manifest').hidden=ended;
    if (result) {
      const returning=minute>=result.legs[1].departure;
      set('at-flight-route',returning ? route+' → HKG' : labelFlight(route));
      set('at-flight-load',text('seatsTaken')+'  '+result.sold+' / 2');
      set('at-flight-profit',words('Profit ','利潤 ','利润 ')+amount(result.profit));
      get('at-flight-profit').dataset.loss=String(result.profit<0);
      const playButton = get('pricing-play');
      const label = text(timer ? 'pause' : ended ? 'replayFlight' : 'resumeFlight');
      if (playButton.textContent !== label) playButton.textContent = label;
      const skipButton = get('pricing-skip');
      if (skipButton.hidden !== ended) skipButton.hidden = ended;
      if (ended || minute >= reel?.touchdown) message = text('back');
      else if (minute >= result.legs[1].departure) message = text('returning', {route:text(route)});
      else if (minute >= result.flights[0].arrival) message = text('arrived', {route:text(route)});
      else message = text('boarding', {sold:result.sold, fare:money(round.last), route:text(route)});

    }
    syncTheatre();
    if (get('pricing-radio').textContent !== message) get('pricing-radio').textContent = message;
  }
  function comparison() {
    const round = rounds[route];
    get('pricing-comparison').hidden = !round.both;
    if (!round.both) return;
    get('pricing-compare-title').textContent = text('compareFares');
    get('pricing-first').textContent = text('firstPick', {fare:money(round.first)});
    get('pricing-price-head').textContent = text('price');
    get('pricing-seats-head').textContent = text('seatsTaken');
    get('pricing-profit-head').textContent = text('profit');
    const body = get('pricing-comparison').querySelector('tbody');
    body.replaceChildren();
    const lower = outcomes[low], higher = outcomes[high];
    for (const result of [lower, higher]) {
      const row = body.insertRow();
      row.dataset.winner = String(result.profit === Math.max(lower.profit,higher.profit));
      row.insertCell().textContent = money(result.plan.fares[route]);
      row.insertCell().textContent = result.sold + ' / ' + result.offered;
      row.insertCell().textContent = money(result.profit);
    }
    const rival = higher.people.find(p => p.route === route && p.reason === 'price');
    get('pricing-reason').textContent = text(lower.sold > higher.sold ? 'lostBuyer' : 'keptBuyers',
      {mode:rival && text(rival.ground.mode), sold:higher.sold, extra:money(high-low),
        lost:money(low), change:money(Math.abs(higher.profit-lower.profit))});
    const chances = AirportMarket.bookingForecast[route];
    const lowTickets = 10 + chances[low], highTickets = 10 + chances[high];
    get('pricing-outlook-title').textContent = text('outlookTitle');
    get('pricing-average').textContent = text('expectedProfit', {low:money(low), high:money(high), lowTickets, highTickets,
      lowProfit:money(low * lowTickets / 10 - lower.cost), highProfit:money(high * highTickets / 10 - higher.cost)});
  }
  function settlement(accounts) {
    get('shift-verdict').textContent = text(accounts.total > 0 ? 'shiftWon' : 'shiftLoss', {total:money(accounts.total)});
    get('shift-record-title').textContent = text('bookRecord');
    const head = get('shift-settlement').querySelector('thead tr');
    head.replaceChildren();
    for (const key of ['dayHead','price','seatsTaken','profit']) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = text(key);
      head.append(th);
    }
    const body = get('shift-settlement').querySelector('tbody');
    body.replaceChildren();
    accounts.rows.forEach((result,i) => {
      const row = body.insertRow();
      for (const value of [i+1, money(result.fare), result.sold + ' / 2', money(result.profit)]) row.insertCell().textContent = value;
    });
    get('policy-caption').textContent = text('policyCaption');
    const policies = get('shift-policy');
    policies.replaceChildren();
    for (const [label,total] of [[text('yourFares'),accounts.total],
      [text('alwaysFare',{fare:money(low)}),accounts.alwaysLow],[text('alwaysFare',{fare:money(high)}),accounts.alwaysHigh]]) {
      const item = document.createElement('div');
      const term = document.createElement('dt'), value = document.createElement('dd');
      term.textContent = label;
      value.textContent = money(total);
      item.append(term,value);
      policies.append(item);
    }
    const bestFixed = Math.max(accounts.alwaysLow, accounts.alwaysHigh);
    const gap = accounts.total - bestFixed;
    const amount = money(Math.abs(gap));
    const lang = document.documentElement.lang;
    const fixed = money(accounts.alwaysLow > accounts.alwaysHigh ? low : high);
    const tied = accounts.alwaysLow === accounts.alwaysHigh;
    const benchmark = lang === 'zh-HK' ? (tied ? '兩種固定票價' : '最佳固定票價（' + fixed + '）')
      : lang === 'zh-CN' ? (tied ? '两种固定票价' : '最佳固定票价（' + fixed + '）')
      : (tied ? 'either fixed fare' : 'the best fixed fare (' + fixed + ')');
    get('policy-gap').textContent = lang === 'zh-HK'
      ? `你的總利潤${gap === 0 ? '與' + benchmark + '相同' : '比' + benchmark + (gap > 0 ? '高 ' : '低 ') + amount}。`
      : lang === 'zh-CN'
      ? `你的总利润${gap === 0 ? '与' + benchmark + '相同' : '比' + benchmark + (gap > 0 ? '高 ' : '低 ') + amount}。`
      : `Your total profit was ${gap === 0 ? 'the same as' : amount + (gap > 0 ? ' higher than' : ' lower than')} with ${benchmark}.`;
    const comparison = get('replay-comparison');
    const shift = network()?{}:shifts[route];
    const days = get('replay-days');
    const list = days.querySelector('ol');
    list.replaceChildren();
    days.hidden = comparison.hidden = !shift.previousFares;
    comparison.textContent = '';
    if (shift.previousFares) {
      const prior = AirportFareShift.accounts(route, {...shift, fares:shift.previousFares});
      const change = accounts.total - prior.total;
      const amount = money(Math.abs(change));
      days.querySelector('summary').textContent = lang === 'zh-HK' ? '逐日比較票價和利潤（上次 → 今次）'
        : lang === 'zh-CN' ? '逐日比较票价和利润（上次 → 这次）'
        : 'Daily fares and profits (previous → replay)';
      accounts.rows.forEach((current, i) => {
        const previous = prior.rows[i];
        const difference = current.profit - previous.profit;
        const item = document.createElement('li');
        item.style.marginBlock = '.5rem';
        const label = document.createElement('strong');
        label.textContent = text('price') + ' ' + money(previous.fare) + ' → ' + money(current.fare);
        item.append(label, document.createElement('br'),
          text('profit') + ' ' + money(previous.profit) + ' → ' + money(current.profit) +
          ' (' + (difference > 0 ? '+' : '') + money(difference) + ')');
        list.append(item);
      });
      const before = money(prior.total);
      const fares = shift.previousFares.map(money).join(' / ');
      comparison.textContent = lang === 'zh-HK'
        ? `上次票價（按日）${fares}。上次利潤 ${before}。同一批乘客，今次利潤${change === 0 ? '不變' : (change > 0 ? '增加 ' : '減少 ') + amount}。`
        : lang === 'zh-CN'
        ? `上次票价（按日）${fares}。上次利润 ${before}。同一批乘客，这次利润${change === 0 ? '不变' : (change > 0 ? '增加 ' : '减少 ') + amount}。`
        : `Your previous fares were ${fares}, in order. Previous profit was ${before}. With the same passengers, profit ${change === 0 ? 'stayed the same' : (change > 0 ? 'rose by ' : 'fell by ') + amount}.`;
    }
    get('shift-replay').textContent = text('sameShift');
  }
  function renderFareOptions(round, confirmed) {
    const lang = document.documentElement.lang;
    get('fare-odds').hidden = false;
    get('fare-odds').textContent = lang === 'zh-HK' ? '一位乘客必定購票。以下是售出第二席的機會。'
      : lang === 'zh-CN' ? '一位乘客一定会购票。以下是售出第二个座位的概率。'
      : 'One seat is guaranteed. Will the second sell?';
    if(confirmed)set('fare-odds',words('The call confirmed today’s bookings.','已查詢今早的訂位情況。','已查询今早的订票情况。'));
    else if(network()&&run.enquiry?.index===run.index)
      set('fare-odds',words('Original forecast for the second seat.','第二席的原有銷售預測。','第二席原有的销售预测。'));
    for (const [name, fare] of [['low',low],['high',high]]) {
      const button = get('pricing-' + name);
      const chance = forecast()[fare];
      button.querySelector('.fare-label').textContent = text(name + 'Label');
      button.querySelector('strong').textContent = money(fare);
      const seats = confirmed ? outcomes[fare].sold : null;
      const booking = lang === 'zh-HK' ? `今早會售出 ${seats} 席`
        : lang === 'zh-CN' ? `今早会售出 ${seats} 席`
        : seats === 1 ? '1 seat today' : '2 seats today';
      button.querySelector('small').textContent = confirmed ? booking : words(chance+' in 10','每 10 次有 '+chance+' 次','每 10 次有 '+chance+' 次');
      button.querySelector('.fare-meter').hidden = confirmed;
      button.querySelectorAll('.fare-meter i').forEach((segment,i) => {segment.classList.toggle('filled',i < chance);});
      button.setAttribute('aria-label',text(name+'Fare',{fare:money(fare)})+' · '+
        (confirmed ? booking : text('secondSeat',{n:chance}))+' · '+words('Dispatch flight','立即起飛','立即起飞'));
      button.disabled = !isPractice() && round.last !== null;

    }
  }
  function renderFareRisk() {
    const confirmed=hasCall();
    renderFareOptions(currentRound(),confirmed);
    const last=network()&&run.index===2;
    const title=last ? words('How could we finish?','三天結算會如何？','三天结算会如何？')
      : confirmed ? words('Compare profits after the call','按查詢結果比較利潤','按查询结果比较利润')
      : words('Profit with one or two seats sold','售出一席或兩席的利潤','售出一席或两席的利润');
    get('fare-risk').querySelector('summary').textContent=title;
    const cost=outcomes[low].cost;
    const prior=network()?game.accounts(run,run.index):null;
    const totals=!!prior&&run.index>0;
    const noRoute=last && prior.missing.length>0 && prior.missing[0]!==route;
    let context=totals
      ?words('Starting profit '+money(prior.total)+'. Each total includes this flight.',
        '目前利潤 '+money(prior.total)+'。以下總額包括今早一班。',
        '目前利润 '+money(prior.total)+'。以下总额包括今早一班。')
      :text('costLine',{cost:money(cost)});
    if(network()&&!confirmed&&run.enquiry?.index===run.index) {
      context+=' '+words('These estimates use the original forecast, before your call.',
        '以下估算按查詢前的預測計算。','以下估算按查询前的预测计算。');
    }
    set('fare-risk-cost',context);
    const cases=get('fare-risk-cases');
    cases.replaceChildren();
    // A sold ticket hides this panel. Keep the calculation tied to the
    // pre-flight state when switching languages or replaying a trip.
    if(currentRound().last!==null)return;
    for(const fare of [low,high]){
      const card=document.createElement('div'),label=document.createElement('strong');
      label.textContent=money(fare);
      card.append(label);
      const odds=forecast()[fare];
      const projection=network()?game.outlook(run,fare):null;
      const projections=projection?projection.cases:
        [1,2].filter(n=>confirmed?n===outcomes[fare].sold:n===2||odds<10)
        .map(sold=>({sold,times:confirmed?10:sold===2?odds:10-odds,total:sold*fare-cost}));
      for(const {sold,times,total} of projections){
        const row=document.createElement('p');
        const count=sold===1?words('1 seat','售出一席','售出一席'):words('2 seats','售出兩席','售出两席');
        const amountNode=document.createElement('b');
        amountNode.textContent=amount(total);
        amountNode.dataset.loss=String(total<0);
        const freq=confirmed?'':' · '+times+'/10';
        row.append(count+freq,amountNode);
        card.append(row);
      }
      if(last&&!confirmed&&projections.length>1) {
        const avg=document.createElement('small');
        avg.textContent=words('Average ','平均 ','平均 ')+amount(projection.average);
        card.append(avg);
      }
      cases.append(card);
    }
    const hint=get('at-risk-note');
    hint.hidden=!last;
    if(!last)return;
    hint.textContent=noRoute?
      words('Even a profit will leave '+text(prior.missing[0])+' unserved.',
        '即使錄得利潤，仍未有航班前往'+text(prior.missing[0])+'。',
        '即使盈利，仍没有航班前往'+text(prior.missing[0])+'。'):
      words('A positive total wins. Which fare would you choose?',
        '總額高於 HK$0 便能過關。你會選哪個票價？','总额高于 HK$0 就能过关。你会选哪个票价？');
  }
  const dayName = n => words('Morning '+n,'第 '+n+' 天','第 '+n+' 天');
  function paintHeader() {
    const atHome=screen==='home', exploring=screen==='explore';
    homeButton.hidden=atHome;
    teaching.hidden=!atHome;
    logo.hidden=atHome;
    teaching.querySelector('span').textContent=words('Teaching simulations','教學模擬','教学模拟');
    homeButton.querySelector('span').textContent=words('Missions','任務選單','任务菜单');
    set('at-wordmark',heading.querySelector('[data-copy="'+locale.lang+'"]').textContent);
    nameControl(get('language'),words('Language','語言','语言'));
    document.title=get('at-wordmark').textContent+' · '+(atHome?'Harbour Dispatch':translated(titles[screen]));
    density.hidden=atHome||exploring||screen==='last'||!!cityRoute(screen);
    density.setAttribute('aria-label',words('Detail level','資料詳略','信息详略'));
    locale.dataset.detail=densityMode;
    for(const d of ['simple','expert']) {
      const b=get('detail-'+d);
      b.setAttribute('aria-pressed',String(densityMode===d));
      if(!b.querySelector('[data-copy]')) b.textContent=d==='simple'?words('Simple','簡易','简易'):words('Expert','專家','专家');
    }
  }
  function paintMenu() {
    set('at-base-city',text('HKG').toUpperCase());
    set('at-select',words('Pricing games','定價遊戲','定价游戏'));
    paintStoryTiles();
    get('at-missions').setAttribute('aria-label',get('at-others').textContent);
    for(const button of board.querySelectorAll('.at-mission')) {
      const k=button.dataset.game;
      if(k==='last'){
        button.querySelector('b').textContent=translated(titles.last);
        button.querySelector('small').textContent=lastCall.statusText();
        continue;
      }
      const info=k==='network'?run:k==='shift'?shifts[lastShift]:rounds[lastPractice];
      const count=k==='network'?info.choices.length:k==='shift'?info.fares.length:Number(!!info.last);
      const resume=count>0 || (k==='network' ? !!info.enquiry || !!info.previous : k==='shift' ? info.called!==null || !!info.previousFares : false);
      if(button.dataset.resume!==String(resume)){
        button.firstElementChild.outerHTML=glyph(resume?'resume':k);
        button.dataset.resume=String(resume);
      }
      button.querySelector('b').textContent=translated(titles[k]);
      let sub=translated(descriptions[k]);
      if(resume) {
        const done=k==='practice'?info.both:count===3;
        const action=done?words('View results','查看結果','查看结果'):words('Continue','繼續','继续');
        const detail=k==='practice'?text(lastPractice)+' · '+money(info.last)
          : (k==='shift'?text(lastShift)+' · ':'')+dayName(info.index+1);
        sub=action+' · '+detail;
      }
      button.querySelector('small').textContent=sub;
    }
    board.querySelector('[data-game="explore"] span').textContent=canExplore()
      ? words('Explore in 3D','立體探索','立体探索') : words('Airport map','機場地圖','机场地图');
    get('at-planner').querySelector('span').textContent=words('Airline Manager','航空公司經理','航空公司经理');
    get('at-planner').title=words('Advanced timetable planner','進階班次規劃','进阶班次规划');
    set('at-disclaimer',words('Simulated routes and fares for classroom use.','航線和票價均為教學模擬。','航线和票价均为教学模拟。'));
    paintAirfield();
  }
  function paintGoal(accounts) {
    const index=currentIndex();
    set('at-mode-title',translated(titles[mode]));
    set('shift-day',isPractice()?dayName(rounds[route].day):text('progress',{n:index+1}));
    get('shift-standing').hidden=isPractice();
    get('at-service').hidden=!network();
    root.querySelector('.morning-track').hidden=isPractice();
    let goal=network()?words('Fly once each morning. Serve both cities and finish above HK$0.',
      '每天早上飛一個來回。三天內飛遍兩地，總利潤須為正數。','每天早上飞一个往返。三天内飞遍两地，总利润须为正数。')
      : isPractice()?words('Try both fares with the same passengers. Which earns more?',
        '乘客不變，試試哪種票價賺得更多。','乘客不变，试试哪种票价赚得更多。'):text('shiftGoal');
    if(!isPractice()) {
      set('shift-total-label',network()?words('Total profit','總利潤','总利润'):text('routeTotal'));
      set('shift-total',money(accounts.total));
      get('shift-total').dataset.loss=String(accounts.total<0);
      root.querySelectorAll('.morning-track i').forEach((step,i)=>{
        step.dataset.state=i<accounts.rows.length?'done':i===index?'current':'future';
      });
    }
    const note=get('at-reminder');
    note.hidden=true;
    if(network()){
      for(const el of root.querySelectorAll('[data-need]')) {
        const r=el.dataset.need;
        const visited=!accounts.missing.includes(r);
        el.dataset.served=String(visited);
        el.querySelector('span').textContent=text(r);
        el.setAttribute('aria-label',text(r)+' · '+(visited?words('Served','已到達','已到达'):words('Still needed','尚未到達','尚未到达')));
      }
      if(accounts.rows.length===2 && !settled) {
        if(accounts.missing.length) {
          const city=text(accounts.missing[0]);
          note.hidden=false;
          note.dataset.warn=String(route!==accounts.missing[0]);
          note.textContent=words('Last chance to serve '+city+'. You need both cities to win.',
            '最後機會飛往'+city+'。飛遍兩地才能過關。','最后机会飞往'+city+'。飞遍两地才能过关。');
        } else {
          goal=words('Both cities served. Choose your last flight and finish above HK$0.',
            '已飛遍兩地。選擇最後一程，讓總利潤高於 HK$0。','已飞遍两地。选择最后一程，让总利润高于 HK$0。');
        }
      }
      if (accounts.complete) {
        goal=accounts.missing.length?words('You still needed to serve '+text(accounts.missing[0])+'.',
          '尚欠一班前往'+text(accounts.missing[0])+'的航班。','尚缺一班前往'+text(accounts.missing[0])+'的航班。'):
          words('Both cities served in three mornings.','三天內已飛遍兩地。','三天内已飞遍两地。');
      }
    }
    set('shift-goal',goal);
    set('pricing-note',unsaved?words('Storage is unavailable. Keep this page open to finish.','無法儲存進度，請保持此頁開啟。','无法保存进度，请保持此页打开。'):
      words('Simulated routes, vertiports and demand. The empty return is included in the cost.',
        '航線、起降場及需求均為模擬。成本包括空機回程。','航线、起降场及需求均为模拟。成本包括空机返程。'));
  }
  function paintRoutes() {
    get('at-select-route').hidden=network() && currentRound().last!==null;
    set('at-route-label',network()?words('Choose today’s route','選擇今日航線','选择今日航线'):words('Choose a route','選擇航線','选择航线'));
    for (const button of caseButtons) {
      const r=button.dataset.caseRoute;
      button.setAttribute('aria-pressed',String(route===r));
      button.querySelector('b').textContent=text(r);
      const visited=network() && run.choices.some(c=>c.route===r);
      button.querySelector('.at-visited').hidden=!visited;
      const details=button.querySelector('.at-route-descriptor');
      const odds=button.querySelector('.at-route-odds');
      details.hidden=odds.hidden=!network();
      const cityCost=money(AirportMarket.routes[r].legCost*2);
      let label=text(r)+' · '+r;
      if(network()) {
        const b=brief(r);
        details.textContent=words('Cost ','成本 ','成本 ')+cityCost;
        label+=' · '+details.textContent;
        const checked=run.enquiry?.index===run.index && run.enquiry.route===r;
        odds.children[1].hidden=checked;
        if(checked){
          const reply=game.price(run,r,high).sold===2
            ? words('2 seats at either fare','兩種票價均售 2 席','两种票价均售 2 席')
            : game.price(run,r,low).sold===2
            ? words('2 seats only at $800','只在收 $800 時售 2 席','仅收 $800 时售 2 席')
            : words('1 seat at either fare','兩種票價均售 1 席','两种票价均售 1 席');
          odds.children[0].textContent=reply;
          label+=' · '+words('Confirmed','已確認','已确认')+' · '+reply;
        }else{
          [low,high].forEach((fare,i)=>{
            const chance=b.forecast[fare];
            odds.children[i].textContent=money(fare).slice(2)+' · '+chance+'/10';
            label+=' · '+money(fare)+' '+text('secondSeat',{n:chance});
          });
        }
        if(visited)label+=' · '+words('Served','已到達','已到达');
      }
      button.setAttribute('aria-label',label);
    }
  }
  function paintBooking() {
    get('shift-brief').hidden=get('shift-call-panel').hidden=isPractice();
    if(isPractice())return;
    const booking=network()?run.enquiry:shifts[route].called===null?null:{route,index:shifts[route].called};
    const call=get('shift-call');
    call.disabled=!!booking || currentRound().last!==null;
    const availability=words('1 call in 3 days','三天限 1 次','三天限 1 次');
    call.querySelector('span').textContent=booking
      ?text('callUsed',{n:booking.index+1})+(network()?' · '+text(booking.route):'')
      :words('Check buyer’s budget','查詢乘客預算','查询乘客预算');
    const quota=call.querySelector('small');
    quota.hidden=!!booking;
    quota.textContent=availability;
    set('at-call-rule',network()
      ?words('Call once across both routes and all three mornings. This checks the second passenger for '+text(route)+' today.',
        '兩地三天合共可查詢一次，確認今早往'+text(route)+'的第二位乘客願付的票價。',
        '两地三天总共可查询一次，确认今早去'+text(route)+'的第二位乘客愿付的票价。')
      :words('One call for all three mornings on this route.','此航線三天合共可查詢一次。','此航线三天总共可查询一次。'));
    let reply='';
    if(booking?.index===currentIndex()) {
      const sold=f=>network()?game.price(run,booking.route,f).sold:outcomes[f].sold;
      reply=(network()?text(booking.route)+' · ':'')+text(sold(high)===2?'deskHigh':sold(low)===2?'deskLow':'deskNeither');
    }
    set('shift-answer',reply);
    call.setAttribute('aria-describedby',booking?'shift-answer':'at-call-rule');
    call.title=booking?'':get('at-call-rule').textContent;
    set('shift-brief-label',network()?words('Compare all three mornings','比較三天的預測','比较三天的预测'):text('briefTitle'));
    const note=get('at-forecast-note');
    note.hidden=!network();
    if(network())note.textContent=words(
      'Original chances of selling the second seat out of 10 similar mornings. The simulation pairs buyers across cities so every mission has a winning strategy.',
      '原有預測列出十個相似早上中能售出第二席的次數。模擬安排兩地乘客的預算，確保每局都有可行的過關策略。',
      '原有预测列出十个相似早上中能售出第二席的次数。模拟安排两地乘客的预算，确保每局都有可行的过关策略。');
    const list=get('shift-brief').querySelector('ul');
    list.replaceChildren();
    for(let day=0;day<3;day++) {
      const li=document.createElement('li');
      if(network()){
        const lead=document.createElement('b');
        const flown=run.choices[day];
        lead.textContent=dayName(day+1)+(flown?' · '+flown.route+' · '+amount(game.price(run,flown.route,flown.fare,day).profit):'');
        li.dataset.current=String(day===run.index);
        li.append(lead);
        for(const r of cities) {
          const b=brief(r,day);
          const row=document.createElement('div');
          const label=document.createElement('span');
          label.textContent=text(r)+' · '+text(b.key);
          row.append(label);
          for(const fare of [low,high]){
            const chance=document.createElement('span');
            chance.textContent=money(fare)+' · '+b.forecast[fare]+'/10';
            row.append(chance);
          }
          li.append(row);
        }
      } else {
        const b=brief(route,day);
        li.textContent=text('upcoming',{n:day+1,event:text(b.key),low:b.forecast[low],high:b.forecast[high]});
      }
      list.append(li);
    }
  }
  function renderDesk() {
    const round=currentRound();
    root.dataset.route=route;
    root.dataset.mode=mode;
    paintRoutes();
    const second=outcomes[low].people.filter(p=>p.route===route && p.ceiling!==null)[1];
    set('at-iata',route);
    set('pricing-flight',text('sector',{route:text(route)}));
    set('at-cost',text('costLine',{cost:money(outcomes[low].cost)}));
    set('pricing-clues',isPractice()?text('forecast'):text(brief().key));
    set('pricing-demand',text('demandClue',{mode:text(second.ground.mode),fare:money(second.ground.fare)}));
    set('pricing-question',words('Pick a fare to take off','選擇票價，即時起飛','选择票价，立即起飞'));
    set('pricing-map-title',text('mapTitle'));
    set('map-route',labelFlight(route));
    set('pricing-skip',text('skipFlight'));
    renderFareRisk();
    paintBooking();
  }
  // A fare experiment borrows only the three recorded flights. It never
  // changes a booking, spends the call, saves a score or starts a flight.
  const trial=get('at-trial');
  const phoneTrial=matchMedia('(max-width:869px), (max-height:550px) and (orientation:landscape)');
  let trialRun=null, trialFares=[];
  function placeTrial() {
    const after=get(phoneTrial.matches?'result-actions':'at-desk');
    if(after.nextElementSibling===trial)return;
    const focused=trial.contains(document.activeElement)?document.activeElement:null;
    after.after(trial);
    focused?.focus({preventScroll:true});
    if(focused)focused.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  phoneTrial.addEventListener('change',placeTrial);
  function paintTrial() {
    if(trial.hidden||screen!=='network'||run.choices.length!==3)return;
    placeTrial();
    if(trialRun!==run){
      trialRun=run;
      trialFares=run.choices.map(c=>c.fare);
      trial.open=!phoneTrial.matches;
    }
    const actual=game.accounts(run);
    const options=run.choices.map(({route},i)=>({route,fare:trialFares[i]}));
    const test=game.accounts(run,3,options);
    const change=test.total-actual.total;
    set('trial-title',words('Try different fares','試算不同票價','试算不同票价'));
    set('trial-note',words('Change a fare for the same passengers. Your score stays at '+money(actual.total)+'.',
      '同一批乘客，試試不同票價。你的原有成績 '+money(actual.total)+' 維持不變。',
      '同一批乘客，试试不同票价。你的原有成绩 '+money(actual.total)+' 保持不变。'));
    trial.querySelectorAll('.trial-row').forEach((row,i)=>{
      const flight=test.rows[i], city=text(flight.route);
      const name=dayName(i+1)+' · '+city;
      row.querySelector('.trial-day span').textContent=dayName(i+1);
      row.querySelector('.trial-day strong').textContent=city;
      row.querySelector('.trial-fares').setAttribute('aria-label',name);
      for(const b of row.querySelectorAll('button')){
        const fare=Number(b.dataset.testFare);
        b.setAttribute('aria-pressed',String(flight.fare===fare));
        b.setAttribute('aria-label',name+' · '+money(fare));
      }
      const value=row.querySelector('.trial-yield strong');
      value.textContent=amount(flight.profit);
      value.dataset.loss=String(flight.profit<0);
      row.querySelector('.trial-yield small').textContent=words(flight.sold+' / 2 seats',flight.sold+' / 2 席',flight.sold+' / 2 座');
    });
    set('trial-sum-label',words('Test profit','試算總利潤','试算总利润'));
    set('trial-change-label',words('Change','相差','相差'));
    set('trial-sum',amount(test.total));
    set('trial-change',amount(change));
    get('trial-sum').dataset.loss=String(test.total<0);
    get('trial-change').dataset.loss=String(change<0);
    // Coverage is fixed. A positive test result cannot repair a missed city.
    const outcome=test.missing.length
      ? words(text(test.missing[0])+' still needs a flight.', '仍需飛往'+text(test.missing[0])+'。','仍需飞往'+text(test.missing[0])+'。')
      : test.won?words('These fares would win.','這組票價能過關。','这组票价能过关。')
      : words('You would need a profit above HK$0.','總利潤須高於 HK$0。','总利润须高于 HK$0。');
    set('trial-verdict',outcome);
    get('trial-verdict').dataset.win=String(test.won);
    set('trial-reset',words('Restore my fares','還原票價','还原票价'));
  }
  trial.addEventListener('click',event=>{
    if(trial.hidden||screen!=='network'||trialRun!==run)return;
    const button=event.target.closest('button');
    if(!button)return;
    if(button.id==='trial-reset')trialFares=run.choices.map(c=>c.fare);
    else {
      const index=Number(button.closest('[data-trial-day]').dataset.trialDay);
      const fare=Number(button.dataset.testFare);
      if(!validFare(fare)||!Number.isInteger(index)||!run.choices[index])return;
      trialFares[index]=fare;
    }
    paintTrial();
  });
  function verdict(a) {
    if (a.missing.length) return words('Route missed','未飛遍兩地','未飞遍两地');
    return a.won ? words('Mission complete','任務成功','任务成功') : words('Profit target missed','未達利潤目標','未达利润目标');
  }
  function paintNetworkResult(a) {
    const feedback = a.won ? words('Both cities served. You finished '+money(a.total)+' ahead.',
      '已飛遍兩地，合共賺取 '+money(a.total)+'。','已飞遍两地，共赚取 '+money(a.total)+'。')
      : a.missing.length ? words('Try serving '+text(a.missing[0])+' on one morning. Both routes are required.',
        '重試時選一天飛往'+text(a.missing[0])+'，便能飛遍兩地。','重试时选一天飞往'+text(a.missing[0])+'，就能飞遍两地。')
      : words('Both routes covered. You need a total profit above HK$0.',
        '已飛遍兩地。總利潤須高於 HK$0。','已飞遍两地。总利润须高于 HK$0。');
    set('shift-verdict',feedback);
    set('shift-record-title',words('Flight log','航班紀錄','航班记录'));
    set('policy-caption',words('Same flights, different fares','相同航班，不同票價','相同航班，不同票价'));
    get('shift-settlement').querySelectorAll('tbody tr').forEach((row,i)=>{
      row.cells[0].textContent=(i+1)+' · '+a.rows[i].route;
    });
    const previous=get('at-last-run');
    previous.hidden=!run.previous;
    get('replay-days').hidden=!run.previous;
    get('replay-comparison').hidden=true;
    if (!run.previous)return;
    const before=game.accounts(run,3,run.previous);
    const change=amount(a.total-before.total);
    const summary=money(before.total)+' · '+verdict(before);
    previous.textContent=words('Last attempt · '+summary+'. Change '+change+'.',
      '上次結果 · '+summary+'。利潤變動 '+change+'。','上次结果 · '+summary+'。利润变动 '+change+'。');
    const days=get('replay-days');
    days.querySelector('summary').textContent=words('Compare both attempts','比較兩次決定','比较两次决定');
    const list=days.querySelector('ol');
    for(const [i,b] of before.rows.entries()) {
      const item=document.createElement('li');
      const line=r=>text(r.route)+' · '+money(r.fare)+' · '+amount(r.profit);
      const day=document.createElement('b');
      day.textContent=dayName(i+1);
      item.append(day,document.createElement('br'),line(b),document.createElement('br'),'→ '+line(a.rows[i]));
      list.append(item);
    }
  }
  function renderReport() {
    const round=currentRound();
    const result=outcomes[round.last];
    if (result && minute>=result.flights[0].arrival)settled=true;
    const count=currentIndex()+Number(settled);
    const accounts=isPractice()?null:network()?game.accounts(run,count):AirportFareShift.accounts(route,shifts[route],count);
    const complete=accounts?.rows.length===3;
    root.dataset.landed=String(settled);
    root.querySelector('.pricing-decision').hidden=settled;
    get('pricing-score').hidden=!settled;
    paintGoal(accounts);
    trial.hidden=!(network()&&complete&&settled);
    get('at-return').hidden=trial.hidden;
    if(!trial.hidden)set('at-return',words('Play Last Call · Fly them home','挑戰「最後召集」· 接載乘客回港','挑战“最后登机” · 接载乘客回港'));
    if(!trial.hidden)paintTrial();
    if(!settled)return;
    const otherFare=round.last===low?high:low;
    const alt=outcomes[otherFare], difference=alt.profit-result.profit;
    const second=result.people.find(p=>p.route===route && p.reason==='price');
    const won=complete && (network()?accounts.won:accounts.total>0);
    get('pricing-score').dataset.verdict=!complete?'day':won?'win':'miss';
    const badge=get('pricing-score').querySelector('.at-stamp');
    const symbol=won?'star':'land';
    if(badge.dataset.symbol!==symbol){
      badge.dataset.symbol=symbol;
      badge.firstElementChild.outerHTML=glyph(symbol);
    }
    const headline=network() && complete ? verdict(accounts)+' · '+money(accounts.total)
      :complete ? text(won?'shiftWon':'shiftLoss',{total:money(accounts.total)})
      :text('fareResult',{fare:money(round.last)});
    set('at-landed',dayName(round.day)+' · '+text(route)+(complete?' · '+money(round.last):''));
    set('at-sector-result',labelFlight(route));
    set('pricing-result-label',headline);
    set('flight-profit-label',text('flightProfit'));
    set('flight-seats-label',text('seatsTaken'));
    set('flight-seats',result.sold+' / '+result.offered);
    set('pricing-profit',amount(result.profit));
    get('pricing-profit').dataset.loss=String(result.profit<0);
    const math=(o,fare)=>text('fareMath',{fare:money(fare),sold:o.sold,seats:o.offered,cost:money(o.cost),profit:money(o.profit)});
    set('pricing-math',math(result,round.last));
    set('pricing-passengers',second?text('tookRival',{mode:text(second.ground.mode),fare:money(second.ground.fare)}):text('bothFlew'));
    const gap=money(Math.abs(difference));
    let lesson;
    if(outcomes[low].sold>outcomes[high].sold) {
      const net=money(Math.abs(outcomes[low].profit));
      const lost=money(Math.abs(outcomes[high].profit));
      lesson=outcomes[low].profit<0
        ? words('Two HK$800 tickets cut the loss by '+gap+' but still fall '+net+' short of the trip cost.',
          '售出兩張 HK$800 機票可少虧 '+gap+'，但票款仍比來回成本少 '+net+'。',
          '售出两张 HK$800 机票可少亏 '+gap+'，但票款仍比往返成本少 '+net+'。')
        : words('Only HK$800 fills both seats. That turns a '+lost+' loss into a '+net+' profit.',
          '只有收 HK$800 才能售出兩席，從虧損 '+lost+' 變成賺取 '+net+'。',
          '只有收 HK$800 才能售出两席，从亏损 '+lost+' 变成盈利 '+net+'。');
    }else if(outcomes[high].sold===2) {
      lesson=words('Both travellers will pay HK$1,000. At HK$200 more per seat, you earn '+gap+' more.',
        '兩位乘客都願付 HK$1,000。每席多收 HK$200，合共多賺 '+gap+'。',
        '两位乘客都愿付 HK$1,000。每席多收 HK$200，合计多赚 '+gap+'。');
    }else{
      lesson=words('The second traveller declined both fares. HK$1,000 cuts the loss by '+gap+'.',
        '第二位乘客在兩種票價下都不乘搭，收 HK$1,000 可少虧 '+gap+'。',
        '第二位乘客在两种票价下都不乘坐，收 HK$1,000 可少亏 '+gap+'。');
    }
    set('at-insight',isPractice()&&!round.both
      ?words('Change just the fare. The same travellers will decide again.',
        '只改票價，看看同一批乘客如何選擇。','只改票价，看看同一批乘客如何选择。'):lesson);
    const alternate=get('shift-alternative');
    alternate.hidden=isPractice();
    if(!isPractice()){
      const offer=money(otherFare);
      alternate.querySelector('summary').textContent=words('At '+offer+' · '+amount(alt.profit)+' on this flight',
        '改收 '+offer+' · 本班利潤 '+amount(alt.profit),'改收 '+offer+' · 本班利润 '+amount(alt.profit));
      const detail=alternate.querySelector('p');
      detail.textContent=math(alt,otherFare);
      if(complete){
        const newTotal=money(accounts.total+difference);
        detail.append(document.createElement('br'),words('That would take your three-day total to '+newTotal+'.',
          '三天的總利潤便會是 '+newTotal+'。','三天的总利润就会是 '+newTotal+'。'));
      }
      const f=forecast();
      const average=price=>money((10+f[price])*price/10-result.cost);
      const less=average(low), more=average(high);
      detail.append(document.createElement('br'),words(
        'Before any call, the average flight profit at these odds was '+less+' at HK$800 and '+more+' at HK$1,000.',
        '查詢前按預測計算，收 HK$800 的平均航班利潤為 '+less+'，收 HK$1,000 則為 '+more+'。',
        '查询前按预测计算，收 HK$800 的平均航班利润为 '+less+'，收 HK$1,000 则为 '+more+'。'));
    }
    get('pricing-comparison').hidden=true;
    get('pricing-next').hidden=!isPractice()||round.both;
    get('pricing-next').textContent=words('Try '+money(otherFare),'試收 '+money(otherFare),'试收 '+money(otherFare));
    get('result-actions').dataset.final=String(complete);
    get('result-actions').dataset.compare=String(isPractice()&&!round.both);
    get('shift-settlement').hidden=get('shift-replay').hidden=!complete;
    get('at-last-run').hidden=true;
    if(complete){
      settlement(accounts);
      if(network())paintNetworkResult(accounts);
      set('shift-replay',words('Retry with the same buyers','同一批乘客再試','同一批乘客再试'));
    }
    if(isPractice())comparison();
    set('pricing-reset',isPractice()?text('startOver'):complete?words('New mission','新任務','新任务'):text('nextMorning',{n:currentIndex()+2}));
  }
  function render() {
    paintHeader();
    if(screen==='home')return paintMenu();
    if(screen==='explore')return paintExplorer(false);
    if(screen==='last')return lastCall.reword();
    if(cityRoute(screen))return pricingStories.reword();
    renderDesk();
    renderReport();
    renderPlayback();
  }
  function play() {
    const result = outcomes[currentRound().last];
    if (!result) return;
    const end = result.legs.at(-1).arrival;
    if (minute >= end) minute = result.flights[0].departure - AirportFlightWindow.boardingMinutes;
    const started = performance.now();
    const startMinute = minute;
    const timeline=reel=AirportFlightWindow.playback(result.legs);
    let seconds=timeline.offsetAt(startMinute), previousTime=started, due=0;
    previewTime=seconds;
    let lag=0;
    function advance(now) {
      if(now<due-1){timer=window.requestAnimationFrame(advance);return}
      const interval=FlightQuality.interval;
      due=(now-due<interval?due:now)+interval;
      const last=minute;
      // Bound travel per frame. Catch up gradually after an occasional
      // dropped frame without leaping ahead after a long stall.
      const dt=Math.max(0,now-previousTime)*.001;
      previousTime=Math.max(previousTime,now);
      const available=dt+lag;
      const step=Math.min(available,dt+.005,.085,.125/playbackSpeed);
      lag=Math.min(.105,available-step);
      seconds+=step*playbackSpeed;
      previewTime=seconds;
      updateTrack();
      minute=timeline.timeAt(seconds);
      if (minute >= end) { finish(); return; }
      timer = window.requestAnimationFrame(advance);
      if (last < result.flights[0].arrival && minute >= result.flights[0].arrival) renderReport();
      if (Math.floor(last) !== Math.floor(minute) ||
          (last < timeline.touchdown && minute >= timeline.touchdown)) renderPlayback();
      else if(theatre.open&&windowPanel.classList.contains('cinematic'))paintWindow(result);
      else map.seek(minute);
    }
    timer = window.requestAnimationFrame(advance);
    renderReport();
    renderPlayback();
    if(!theatre.open){
      get('pricing-play').focus({preventScroll:true});
      revealFlight();
    }
    // Initial shader compilation is not flight time.
    previousTime=performance.now();
  }
  function choose(fare) {
    if(screen!==mode||!validFare(fare)||!windowPanel.hidden)return;
    if (network()&&!game.book(run,fare))return;
    if (mode==='shift'&&!AirportFareShift.book(shifts[route],fare))return;
    if (isPractice()){
      const round=rounds[route];
      if(round.last!==null&&(round.last===fare||round.both))return;
      if(round.first===null)round.first=fare;
      round.both ||= round.first!==fare;
      round.last=fare;
    }
    pause();
    settled=false;
    minute=outcomes[fare].flights[0].departure-AirportFlightWindow.boardingMinutes;
    save();
    renderDesk();
    get('shift-alternative').open=densityMode==='expert';
    if(!motion.matches)play();
    else finish();
  }
  function finish() {
    if(theatre.open)closeTheatre(false);
    pause();
    const result=outcomes[currentRound().last];
    if(!result)return;
    minute=result.legs.at(-1).arrival;
    renderReport();
    renderPlayback();
    toDeskFocus(get('pricing-result-label'));
    // A short landscape display may fit the result but not its actions.
    const box=get('result-actions').getBoundingClientRect();
    if (box.bottom>innerHeight && box.bottom-get('pricing-result-label').getBoundingClientRect().top<innerHeight) {
      get('result-actions').scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  get('pricing-low').onclick=()=>choose(low);
  get('pricing-high').onclick=()=>choose(high);
  get('pricing-next').onclick=()=>{
    if(isPractice())choose(rounds[route].last===low?high:low);
  };
  get('shift-call').onclick=()=>{
    if (isPractice()||!(network()?game.call(run):AirportFareShift.call(shifts[route])))return;
    save();
    renderFareRisk();
    paintBooking();
    get('pricing-low').focus({preventScroll:true});
    const panel=get('shift-call-panel');
    if(panel.getBoundingClientRect().bottom>innerHeight)panel.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  for(const button of caseButtons){
    button.addEventListener('click',()=>{
      const next=button.dataset.caseRoute;
      if (screen!==mode||!windowPanel.hidden||next===route||!cities.includes(next))return;
      if (network()&&!game.select(run,next))return;
      pause();map.leaveAirport();
      route=next; loadMorning(); save(); render();
    });
  }
  function beginMorning(replay) {
    if(!windowPanel.hidden||!settled)return;
    pause();
    if (network()){
      if(run.choices.length===3)run=replay?game.retry(run):game.start(run);
      else if(!game.advance(run))return;
      route=run.selected;
    } else if(isPractice())rounds[route]=newMorning(rounds[route].day+1);
    else {
      const shift=shifts[route];
      if(shift.fares.length===AirportFareShift.days){
        shifts[route]=AirportFareShift.start(replay?shift.draws:undefined);
        if(replay)shifts[route].previousFares=shift.fares.slice();
      } else if(!AirportFareShift.advance(shift))return;
    }
    map.leaveAirport();
    loadMorning();save();render();
    toDeskFocus(network()?root.querySelector('[data-case-route][aria-pressed="true"]'):get('pricing-low'));
  }
  get('pricing-reset').onclick=()=>beginMorning(false);
  get('shift-replay').onclick=()=>beginMorning(true);
  get('pricing-play').onclick=()=>{
    if(screen!==mode||!currentRound().last)return;
    if(timer){pause();renderPlayback()}
    else play();
  };
  get('pricing-skip').onclick=finish;
  // The hangar borrows the flight canvas. Only one aircraft renderer is
  // resident and the preview never advances the simulation or the accounts.
  let airportIndex=0, hangarClock=0, hangarTask=0, hangarPaused=false, lastPreviewTime=0;
  const lightRequested=address.searchParams.get('graphics')==='light'||navigator.connection?.saveData||navigator.deviceMemory<3;
  let regionalOnly=false;
  const canExplore=()=>!!(window.TaxiDistricts && window.AirTaxiTerrain && window.THREE &&
                          !motion.matches && !lightRequested && !regionalOnly);
  function useRegionalMap(code) {
    if(regionalOnly||lightRequested||motion.matches)return;
    regionalOnly=true;
    if(screen==='home')paintMenu();
    if(screen==='explore'){
      selectedAirfield=code||selectedAirfield||airportCodes[airportIndex];
      map.leaveAirport();
      paintExplorer(false);
    }
  }
  windowPanel.addEventListener('taxi-light-view',()=>useRegionalMap());
  const still=()=>motion.matches || hangarPaused || document.hidden;
  const airportName=code=>translated({
    HKG:['Hong Kong International','香港國際機場','香港国际机场'],
    SZX:['Shenzhen Bao’an','深圳寶安國際機場','深圳宝安国际机场'],
    MFM:['Macau International','澳門國際機場','澳门国际机场']
  }[code]);
  function paintAirfield(){
    const code=airportCodes[airportIndex];
    set('at-airport',canExplore()?airportName(code):text(code));
    set('at-airport-code',code+'   '+(airportIndex+1)+' / 3');
    const pauseButton=get('at-pause');
    pauseButton.hidden=motion.matches;
    pauseButton.innerHTML=glyph(hangarPaused?'practice':'pause');
    nameControl(pauseButton,hangarPaused?words('Play airport preview','播放機場預覽','播放机场预览'):words('Pause airport preview','暫停機場預覽','暂停机场预览'));
    nameControl(get('at-next'),words('Next airport','下一個機場','下一个机场')+' · '+airportName(airportCodes[(airportIndex+1)%3]));
  }
  // At the shared Hong Kong pad, preview the route in focus. Airport
  // selection, saved games, the pause state and the camera stay untouched.
  let homeTaxi='MFM';
  for(const ticket of board.querySelectorAll('.ps-route')){
    function previewTaxi(e){
      if(screen!=='home'||e.pointerType==='touch')return;
      const code=cityRoute(ticket.dataset.game);
      if(homeTaxi===code)return;
      homeTaxi=code;
      if(!airportIndex)drawHangar();
    }
    ticket.addEventListener('focus',previewTaxi);
    ticket.addEventListener('pointerenter',previewTaxi);
  }
  function drawHangar(){
    if(screen!=='home'||board.hidden||windowPanel.hidden)return;
    const code=airportCodes[airportIndex];
    const origin=code==='HKG';
    const t=hangarClock;
    const frame={showcase:true,modelRoute:origin?homeTaxi:code,position:origin?0:1,heading:0,at:code,legTime:origin?0:1,phase:'hangar',
      lift:.095+.011*Math.sin(t*.97),power:.87,rotorTime:15+t,door:0,walkers:[],onboard:0};
    drawWindow(frame,15+t,origin?'SZX':code,text(code));
  }
  function stopHangar(){
    cancelAnimationFrame(hangarTask);hangarTask=lastPreviewTime=0;
  }
  function startHangar(){
    stopHangar();
    if(screen!=='home')return;
    windowPanel.dataset.paused=String(still());
    drawHangar();
    if(still())return;
    const tick=now=>{
      hangarTask=0;
      if(still() || screen!=='home')return;
      if(!lastPreviewTime||now-lastPreviewTime>=Math.max(39,FlightQuality.interval-1)) {
        if(lastPreviewTime)hangarClock+=Math.min(.1,(now-lastPreviewTime)/1000);
        lastPreviewTime=now;
        drawHangar();
      }
      hangarTask=requestAnimationFrame(tick);
    };
    hangarTask=requestAnimationFrame(tick);
  }
  get('at-pause').onclick=()=>{hangarPaused=!hangarPaused;paintAirfield();startHangar()};
  get('at-next').onclick=()=>{
    airportIndex=(airportIndex+1)%airportCodes.length;
    hangarClock=0;
    paintAirfield();
    drawHangar();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopHangar();
    else if (screen==='home')startHangar();
  });
  function selectAirfield(code) {
    selectedAirfield=code;
    if(code)root.dataset.route=code;
    else delete root.dataset.route;
    for(const btn of root.querySelectorAll('[data-visit]')){
      btn.setAttribute('aria-pressed',String(btn.dataset.visit===code));
      btn.querySelector('span').textContent=text(btn.dataset.visit);
    }
    set('map-route',code?airportName(code):text('mapTitle'));
    get('at-map-tabs').setAttribute('aria-label',translated(titles.explore));
  }
  function paintExplorer(chooseAirport) {
    set('at-mode-title',translated(titles.explore));
    set('shift-goal',canExplore()?words('Choose an airport, then drag the scene or try a different view.',
      '選擇機場，拖曳環視或切換視角。','选择机场，拖动环视或切换视角。'):
      words('Choose an airport to see its route on the regional map.','選擇機場以查看航線。','选择机场以查看航线。'));
    set('pricing-map-title',text('mapTitle'));
    set('pricing-note',words('These are simulated airport transfers. The landing pads are illustrative.',
      '這是模擬機場接駁服務，起降場只供示意。','这是模拟机场接驳服务，起降场仅供示意。'));
    get('shift-standing').hidden=true;
    get('pricing-controls').hidden=true;
    get('at-manifest').hidden=true;
    set('pricing-radio','');
    const r=selectedAirfield==='HKG'||!selectedAirfield?(canExplore()?'SZX':null):selectedAirfield;
    const selected=selectedAirfield;
    map.update({minute:0,lang:locale.lang,legs:[],previewRoute:r,framePair:!canExplore()&&selected!=='HKG'});
    selectAirfield(selected);
    if(chooseAirport && selected && canExplore())map.explore(selected);
  }
  for(const button of root.querySelectorAll('[data-visit]')) button.addEventListener('click',()=>{
    selectedAirfield=button.dataset.visit;
    paintExplorer(true);
  });
  function toDeskFocus(target) {
    window.scrollTo({left:0,top:0,behavior:'instant'});
    target.focus({preventScroll:true});
    const bounds=target.getBoundingClientRect();
    if(bounds.bottom>window.innerHeight||bounds.top<0)target.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  // The mission owns its play state. It borrows just the existing flight
  // window, so changing missions never allocates another WebGL renderer.
  function mountLastCall() {
    const g=AirportLastCall;
    const key='harbour.air-taxi.last-call.v1';
    const book=g.readBook(readSaved(key));
    let s=book.active, stored=true, current=false, modal='', modalIndex=0;
    let elapsed=null, running=false, playback=0, lastTime=0, shown=null;
    let pending=0, guard=0, wantsPlay=false;
    const t=(en,hk,cn=hk)=>words(en,hk,cn);
    const el=document.createElement('section');
    el.id='last-call';el.hidden=true;
    el.setAttribute('aria-labelledby','lc-title');
    root.before(el);
    el.innerHTML=`
      <div class="lc-mast">
        <div class="lc-name"><h2 id="lc-title" tabindex="-1"></h2><p id="lc-goal"></p></div>
        <div class="lc-tools">
          <button id="lc-code" data-do="code" type="button"></button>
          <button id="lc-help" data-do="help" type="button"></button>
        </div>
      </div>
      <div class="lc-grid">
        <div class="lc-port">
          <div id="lc-scene">
            <div id="lc-flight" role="group"></div>
            <button type="button" data-do="play" id="lc-play"></button>
            <i id="lc-progress" aria-hidden="true"></i>
          </div>
          <div id="lc-goals"></div>
          <button id="lc-rival" data-do="rival" type="button"></button>
          <div class="lc-plan" id="lc-plan" role="group"></div>
        </div>
        <div id="lc-board" aria-labelledby="lc-head" role="region"></div>
      </div>
      <p id="lc-warning" role="status" hidden></p>
      <div class="lc-foot">
        <button type="button" id="lc-stamps" data-do="stamps"></button>
        <span id="lc-fiction"></span>
        <button type="button" id="lc-source" data-do="source"></button>
      </div>
      <div class="lc-reader" id="lc-live" role="status" aria-atomic="true"></div>
      <dialog id="lc-popup" aria-labelledby="lc-pop-title"></dialog>`;
    const $=id=>get('lc-'+id);
    const popup=$('popup'), table=$('board');
    const head=n=>t(n===1?'1 passenger':n+' passengers',n+' 人');
    const flight=n=>t('Flight '+n,'第 '+n+' 班');
    const airport=o=>o.route==='MFM'?t('Macau','澳門','澳门'):t('Shenzhen','深圳');
    const from=o=>airport(o)+' → '+t('Hong Kong','香港');
    const competitor=()=>t('Kite Air','飛鳶航空','飞鸢航空');
    const label=i=>t('Flight '+(i+1)+' of 3','第 '+(i+1)+' 班，共 3 班');
    const shift=()=>t('Shift','更次','班次');
    const upgrade=x=>x==='fast'?t('Quick boarding','快速登機','快速登机'):t('Comfort cabin','舒適客艙','舒适客舱');
    const stories=()=>[t('Chef Mei','美姐的廚房','美姐的厨房'),t('The violinists','小提琴手'),t('Kai’s photo shoot','阿啟的拍攝','阿启的拍摄')];
    const picture=v=>!v.onboard?'empty':v.action==='now'?faceKey(v):'pair'+v.kind;
    const currentIndex=()=>s.phase==='choose'?s.rows.length:s.rows.length-1;
    const pct=n=>(n*10)+'%';
    const labelChoice=(v,action)=>action==='now'?t('Take '+short(v),'接載'+short(v),'接载'+short(v)):
      action==='wait'?t('Wait for '+['violinists','dancers','actors'][v.kind],'等候'+party(v)):t('Send the shuttle','派接駁車','派接驳车');
    const tag=(n,word,cls='')=>`<span class="lc-tag ${cls}">${icon(n,15)}${word}</span>`;
    const btn=(action,line,cls='',extra='')=>`<button type="button" class="lc-btn ${cls}" data-do="${action}" ${extra}>${line}</button>`;
    const caret=()=>icon('next',17,'lc-next');
    const live=message=>{$('live').textContent=message};
    const valueLine=(left,right)=>`<div class="lc-tally"><span>${left}</span><b>${right}</b></div>`;
    const accuracy=()=>t('Fictional flights and fares for classroom play.','航班和票價均屬虛構，供課堂使用。','航班和票价均属虚构，供课堂使用。');
    const how=()=>t('How to play','玩法','玩法');
    const backName=()=>t('Back to the game','返回遊戲','返回游戏');
    const nextShift=()=>t('New shift','新一更','新班次');
    const replayLabel=()=>t('Replay flight','重播航班');
    const retry=()=>t('Try again','再試一次','再试一次');
    // A team that hands over its device should not give away even the
    // earlier team's score through the stamp collection or a recent shift.
    const pairPlaying=()=>book.versus&&s.phase!=='done';
    const visibleWin=i=>{
      const win=book.wins[i];
      return win&&!book.recent.some(a=>a.versus&&a.active.phase!=='done'&&a.active.code===win.code)?win:null;
    };
    const stampCount=()=>book.wins.filter((_,i)=>visibleWin(i)).length;
    const payment=()=>t('After fees','扣費後收入','扣费后收入');
    const you=()=>book.versus?t('Team B','乙隊','乙队'):t('You','你');
    function statusText() {
      if(!s.steps.length&&!book.versus)return translated(descriptions.last);
      return (s.phase==='done'?t('Results','成績','成绩'):t('Continue','繼續','继续')+' · '+flight(currentIndex()+1))+' · #'+s.code;
    }
    function news(v) {
      if(v.news==='fog')return t('Road fog','路面有霧','路面有雾');
      if(v.news==='extra')return t('Departure delayed 5 min','延遲 5 分鐘起飛','延迟 5 分钟起飞');
      return t('Concert rush','演唱會散場','演唱会散场');
    }
    function bulletin(v) {
      let note='';
      if(v.news) {
        const timing=pct(s.flights[v.i].chance)+' → '+pct(v.chance);
        const change=v.news==='rush'?t('Pair pays '+money(150)+' more','兩人加付 '+money(150),'两人加付 '+money(150)):
          t('Arrival chance','趕上機會','赶上机会')+' '+timing;
        const improved=v.upgrade==='fast'?
          `<span class="lc-improved">${ruleLine(v)}</span>`:'';
        note=`<div class="lc-alert">${icon(v.news,19)}<span><b>${news(v)}</b> · ${change}${improved}</span></div>`;
      }
      return note;
    }
    function ruleLine(v) {
      if(v.upgrade==='fast')return t('Quick boarding','快速登機','快速登机')+' · '+pct(v.chance)+' → '+pct(v.odds);
      if(v.upgrade==='cabin')return t('Comfort cabin · +'+money(v.ready-v.base)+' at the gate','舒適客艙 · 現場票價 +'+money(v.ready-v.base),'舒适客舱 · 现场票价 +'+money(v.ready-v.base));
      return '';
    }
    function mast() {
      $('title').textContent=translated(titles.last);
      $('goal').textContent=t('Bring 5 home and earn '+money(s.goal)+' after fees.','接載 5 人回港，扣費後賺取 '+money(s.goal)+'。','接载 5 人回港，扣费后赚取 '+money(s.goal)+'。');
      $('code').innerHTML='<span class="lc-class-label">'+classTitle()+'</span>'+icon('code',17)+'<span>'+s.code+'</span>';
      $('code').setAttribute('aria-label',classTitle()+' · '+shift()+' '+s.code);
      $('help').innerHTML=icon('help',18)+`<span>${how()}</span>`;
      $('help').setAttribute('aria-label',how());
      $('fiction').textContent=accuracy();
      $('source').textContent=t('Map credits','地圖鳴謝','地图鸣谢');
      $('stamps').hidden=pairPlaying();
      $('stamps').innerHTML=pairPlaying()?'':icon('stamp',16)+t('Story stamps','故事印章')+' · '+stampCount()+'/3';
      $('warning').hidden=stored;
      $('warning').textContent=stored?'':t('Saving is unavailable. Keep this tab open to finish.','未能儲存進度。請保留此分頁直至完成。','无法保存进度。请保持此标签页打开直到完成。');
    }
    function scoreboard(q) {
      const n=q.count;
      const meter=(title,goal,total,on,inner)=>`<div class="lc-metric${on?' lc-hit':''}"><div>${title}<small>${on?icon('check',14):''}${goal}</small></div><strong>${total}</strong>${inner}</div>`;
      $('goals').innerHTML=meter(t('Passengers','回港乘客'),'/ '+g.target,n,n>=g.target,
        `<div class="lc-seats" aria-hidden="true">${Array.from({length:6},(_,i)=>'<i class="'+(i<n?'lc-on':'')+'"></i>').join('')}</div>`)+
        meter(payment(),'/ '+money(s.goal),money(q.money),q.money>=s.goal,
          `<div class="lc-track" aria-hidden="true"><i style="width:${Math.min(100,100*q.money/s.goal)}%"></i></div>`);
      const diff=q.money-q.other;
      const lead=diff>0?t('You lead by ','領先 ','领先 ')+money(diff):diff<0?t('You trail by ','落後 ','落后 ')+money(-diff):
        t('Level','平手');
      $('rival').innerHTML=icon('kite',21)+`<strong>${competitor()}</strong><span>${money(q.other)}</span><small>${n||q.other?lead:t('Your rival','競爭對手','竞争对手')}</small>`+icon('info',16);
      $('plan').setAttribute('aria-label',t('Flights and forecasts','班次及預測','班次及预测'));
      $('plan').innerHTML=s.flights.map((f,i)=>{
        const isNow=i===currentIndex(), r=s.rows[i];
        const caption=r?head(r.onboard)+' · '+money(r.net):isNow?t('At the gate','正在登機','正在登机'):t('See forecast','查看預測','查看预测');
        return `<button type="button" data-do="ticket" data-index="${i}" class="lc-stop ${isNow?'lc-here':''} ${r?'lc-past':''}" ${isNow?'aria-current="step"':''}>
          <b><i>${r&&r.onboard?icon('check',13):i+1}</i>${airport(f)}${caret()}</b><small>${caption}</small></button>`;
      }).join('');
    }
    function boardTitle(v,title,extra='') {
      return `<div class="lc-kicker"><span>${book.versus?you()+' · ':''}${label(v.i)}</span>${extra}</div><h3 id="lc-head" tabindex="-1">${title}</h3>`;
    }
    function choice(v,kind,title,fare,line,avatar,bonus=false) {
      return btn(kind,Portrait(avatar)+`<span class="lc-fare">
        <span class="lc-line"><b>${title}</b><strong>${money(fare)}</strong></span>
        <span class="lc-desc">${line}</span>
        ${bonus?'<span class="lc-extra">'+icon('referral',14)+'<span>'+promiseText()+'</span></span>':''}
        </span>`+caret(),'lc-choice lc-'+kind);
    }
    function choose(v,q) {
      const tagText=v.van?t('1 shuttle','接駁車 1 次','接驳车 1 次'):t('Shuttle used','已派車','已派车');
      const header=boardTitle(v,t('Who flies home?','誰可以回港？','谁可以回港？'),tag('van',tagText,v.van?'lc-gold':'lc-faint'));
      const groupDescription=t(['Two violinists','Two dancers','Two actors'][v.kind]+' are running late. They need both seats.',party(v)+'尚未到達，需要兩個座位。',party(v)+'还没到达，需要两个座位。');
      const ready=v.referred?t('Both here · Referred by '+actor(),'兩人已到場，由'+actor()+'介紹','两人已到场，由'+actor()+'介绍'):
        t(['Chef','Photographer','Reporter'][v.kind]+' at the gate · 1 guaranteed',['廚師','攝影師','記者'][v.kind]+'已到場 · 1 人保證登機',['厨师','摄影师','记者'][v.kind]+'已到场 · 确保 1 人登机');
      const wait=v.odds===10?t('100% · Both arrive in time. No fee.','100% · 兩人趕得及，毋須付費。','100% · 两人赶得上，无需付费。'):
        t(pct(v.odds)+' chance both arrive. Otherwise fly empty.',pct(v.odds)+' 機會接載兩人，否則空機回港。',pct(v.odds)+' 的机会接到两人，否则空机回港。');
      const guarantee=t('Both guaranteed · '+money(g.fee)+' already deducted','保證兩人登機 · 已扣除 '+money(g.fee)+' 車費','确保两人登机 · 已扣除 '+money(g.fee)+' 车费');
      const contact=v.kind===s.contact;
      const fore=contact&&s.needsPair?t('A shuttle also earns the referral.','派車也可獲轉介。','派车也可获转介。'):
        t('Prices cover the whole group.','金額為全組總收入。','金额为全组总收入。');
      const finalNeed=q.missed?t('Passenger goal missed. Play for earnings.','載客目標落空，試試爭取最高收入。','载客目标落空，试试争取最高收入。'):
        v.i===2?t('Still needed','尚欠','还差')+' · '+head(g.target-q.count)+(q.money<s.goal?' · '+money(s.goal-q.money):''):'';
      return header+`<p class="lc-lineup">${groupDescription}</p>`+bulletin(v)+
        `<div class="lc-stack">`+
        choice(v,'now',labelChoice(v,'now'),v.ready,ready,faceKey(v),contact&&!s.needsPair)+
        choice(v,'wait',labelChoice(v,'wait'),v.pair,wait,'pair'+v.kind,contact&&s.needsPair)+
        (v.van&&v.odds<10?choice(v,'van',labelChoice(v,'van'),v.pair-g.fee,guarantee,'van'):
          `<div class="lc-spent">${icon('van',19)}${v.van?t('No shuttle needed. Both will make it.','兩人一定趕上，毋須派車。','两人一定赶上，无需派车。'):
          t('Shuttle used on flight ','已使用接駁車 · 第 ','已使用接驳车 · 第 ')+(s.rows.find(r=>r.action==='van').i+1)+t('',' 班')}</div>`)+
        '</div>'+`<div class="lc-fine">${v.upgrade==='cabin'?tag(v.upgrade,ruleLine(v)):(!finalNeed||contact&&s.needsPair)?'<span>'+fore+'</span>':''}${finalNeed?'<b>'+finalNeed+'</b>':''}</div>`;
    }
    function promiseText(){
      const f=flight(s.later+1);
      const value=s.referral+(s.upgrade==='cabin'?2*g.cabinFare:0);
      const r=money(value);
      const fare=!s.upgrade?t('at least '+r,r+' 起'):r;
      return [
        t('Take Mei and her two cooks will book '+f.toLowerCase()+' for '+fare+'.','接載美姐，她的兩位廚師就會預訂'+f+'，合共 '+fare+'。','接载美姐，她的两位厨师就会预订'+f+'，共 '+fare+'。'),
        t('Fly the violinists and their sound crew will book both seats on '+f.toLowerCase()+' for '+fare+'.','接載兩位小提琴手，兩位音響師就會預訂'+f+'，合共 '+fare+'。','接载两位小提琴手，两位音响师就会预订'+f+'，共 '+fare+'。'),
        t('Take Kai and two models will book '+f.toLowerCase()+' for '+fare+'.','接載阿啟，兩位模特兒就會預訂'+f+'，合共 '+fare+'。','接载阿启，两位模特就会预订'+f+'，共 '+fare+'。')
      ][s.story];
    }
    const {icon,Portrait}=gameArt;
    const names=()=>[
     [t('Chef Mei','美姐','美姐'),t('two violinists','兩位小提琴手','两位小提琴手')],
     [t('Kai, a photographer','攝影師阿啟','摄影师阿启'),t('two dancers','兩位舞者','两位舞者')],
     [t('Wing, a reporter','記者阿詠','记者阿咏'),t('two actors','兩位演員','两位演员')]
    ];
    const crew=()=>[t('Mei’s cooks','美姐的廚師','美姐的厨师'),t('the sound crew','音響師','音响师'),t('Kai’s models','阿啟的模特兒','阿启的模特')][s.story];
    const actor=()=>[t('Mei','美姐'),t('the violinists','小提琴手'),t('Kai','阿啟','阿启')][s.story];
    const solo=v=>v.referred?crew():names()[v.kind][0];
    const party=v=>names()[v.kind][1];
    const short=v=>v.referred?crew():[t('Mei','美姐'),t('Kai','阿啟','阿启'),t('Wing','阿詠','阿咏')][v.kind];
    const faceKey=v=>v.referred?['cooks','sound','models'][s.story]:'ready'+v.kind;
    function ending(v) {
      if(v.earned) {
        const when=t('flight '+(s.later+1),flight(s.later+1));
        return [
          t('Mei · “We’ll open on time! My cooks have reserved both seats on '+when+'.”','美姐「可以準時開張了！我的兩位廚師已預訂'+when+'。」','美姐“可以准时开张了！我的两位厨师已预订'+when+'。”'),
          t('Violinists · “We made the rehearsal! Our sound crew booked '+when+'.”','小提琴手「我們趕上了綵排！兩位音響師已預訂'+when+'。」','小提琴手“我们赶上了彩排！两位音响师已预订'+when+'。”'),
          t('Kai · “You saved our shoot! The models have booked '+when+'.”','阿啟「拍攝趕得及了！兩位模特兒已預訂'+when+'。」','阿启“赶上拍摄了！两位模特已预订'+when+'。”')
        ][s.story];
      }
      if(v.referred&&v.action==='now')return [
        t('Mei sends a photo of the full dining room. Both cooks made it to opening night.','美姐傳來餐廳滿座的照片。兩位廚師趕上了開幕夜。','美姐发来餐厅满座的照片。两位厨师赶上了开业之夜。'),
        t('The first note rings out. The sound crew got there in time for the show.','第一個音符響起，兩位音響師都趕上了演出。','第一个音符响起，两位音响师都赶上了演出。'),
        t('Kai sends the group photo. Both models made it before the light faded.','阿啟傳來合照，兩位模特兒趕在日落前到達。','阿启发来合照，两位模特都在日落前到达。')
      ][s.story];
      if(v.savedByUpgrade)return t('Quick boarding saved both seats. They would have missed the flight without it.','快速登機幫了大忙。沒有升級，兩人就趕不上了。','快速登机帮了大忙。没有升级，两人就赶不上了。');
      if(!v.onboard)return t('The pair missed the flight. Kite Air had already taken the gate booking.','兩人趕不上。原本在場的乘客已改乘飛鳶航空。','两人没赶上。原本在场的乘客已改乘飞鸢航空。');
      if(v.action==='now'&&v.upgrade==='cabin')return t('The cabin upgrade earned an extra '+money(v.ready-v.base)+' on this booking.','舒適客艙令這張訂單多賺 '+money(v.ready-v.base)+'。','舒适客舱让这笔订单多赚 '+money(v.ready-v.base)+'。');
      if(v.action==='van')return t('The shuttle got both to the gate. You paid '+money(g.fee)+' out of the '+money(v.gross)+' fare.','接駁車送來了兩位乘客，已從票價 '+money(v.gross)+' 扣除 '+money(g.fee)+'。','接驳车送来了两位乘客，已从票价 '+money(v.gross)+' 扣除 '+money(g.fee)+'。');
      if(v.action==='wait')return t('They made it with a minute to spare. You earned the full group fare.','兩人提早一分鐘到達，你收足全額票價。','两人提前一分钟到达，你收足全额票价。');
      return [
        t('Mei reaches the restaurant before the first guests arrive.','美姐比首批客人更早到達餐廳。','美姐比第一批客人更早到达餐厅。'),
        t('Kai catches the last light over the harbour.','阿啟拍下了維港最後一抹晚霞。','阿启拍下了维港最后一抹晚霞。'),
        t('Wing makes the evening broadcast. Tonight’s lead story is the air taxi.','阿詠趕上晚間新聞。今晚的頭條是空中的士。','阿咏赶上晚间新闻。今晚的头条是空中出租车。')
      ][v.kind];
    }
    function titleOf(v) {
      if(v.earned)return t('Two more seats booked!','又收到兩個訂座！','又有两人订座了！');
      if(v.referred&&v.action==='now')return t('They kept their word','說到做到','说到做到');
      if(v.action==='van')return t('Shuttle to the rescue!','接駁車趕上了！','接驳车赶上了！');
      if(v.action==='wait')return v.onboard?t('Just in time!','剛好趕上！','刚好赶上！'):t('An empty flight home','空機回港','空机回港');
      return t('One seat filled','接載了一位乘客','接载了一位乘客');
    }
    function theirs(v) {
      const vName=v.action==='now'?party(v):short(v);
      return v.otherLoad?t('Kite Air took '+vName+' · +','飛鳶航空接載'+vName+' · +','飞鸢航空接载'+vName+' · +')+money(v.other):
        t('Kite Air waited and flew empty.','飛鳶航空等不到乘客，空機回港。','飞鸢航空没等到乘客，空机回港。');
    }
    function boardingPass(v) {
      return `<div class="lc-pass ${v.onboard?'':'lc-loss'}">
        <div>${Portrait(picture(v))}<strong>${head(v.onboard)}</strong><em>+${money(v.net)}</em></div>
        <p>${ending(v)}</p>
        <span>${icon('kite',17)}${theirs(v)}</span>
      </div>`;
    }
    function perk(kind,preview) {
      const changed=g.desk(g.take(s,kind));
      const example=kind==='fast'?pct(preview.odds)+' → '+pct(changed.odds):money(preview.ready)+' → '+money(changed.ready);
      const desc=kind==='fast'?t('Add 20 percentage points to the pair’s chance, up to 100%.','兩人趕上的機會增加 20 個百分點，最高 100%。','两人赶上的机会增加 20 个百分点，最高 100%。'):
        t('Earn '+money(g.cabinFare)+' extra per passenger already at the gate.','每接載一位已到場的乘客，多賺 '+money(g.cabinFare)+'。','每接载一位已到场的乘客，多赚 '+money(g.cabinFare)+'。');
      return btn(kind,icon(kind,26)+`<span><span class="lc-perk-row"><b>${upgrade(kind)}</b><small>${example}</small></span><span class="lc-desc">${desc}</span></span>`+caret(),'lc-perk');
    }
    function receipt(v,q) {
      const badge=v.onboard?tag('check',t('Booked','已結算','已结算')):tag('plane',t('Empty','空機','空机'),'lc-gold');
      let message=boardTitle(v,titleOf(v),badge)+boardingPass(v);
      if(q.missed)message+=`<div class="lc-short"><span>${t('Five is out of reach. Keep playing for earnings or try again.','已無法接載五人。可繼續挑戰最高收入，或重新開始。','已无法接载五人。可继续挑战最高收入，或重新开始。')}</span>${btn('confirm',retry())}</div>`;
      if(s.phase==='upgrade') {
        const preview=g.desk(s);
        message+=`<h4>${t('Choose a free upgrade','選一項免費升級','选一项免费升级')}</h4>
          <p class="lc-note">${t('Next flight','下一班')} · ${airport(preview)} · ${news(preview)}</p>
          <div class="lc-stack">${perk('fast',preview)}${perk('cabin',preview)}</div>
          ${preview.i===1?'<p class="lc-duration">'+t('Your upgrade lasts for both remaining flights.','升級適用於餘下兩班。','升级适用于余下两班。')+'</p>':''}`;
      } else {
        const f=s.flights[v.i+1];
        message+=`<div class="lc-onward"><p>${t('Up next','下一班')} · ${from(f)}</p>
          ${btn('next',flight(v.i+2)+icon('arrow',19),'lc-primary')}</div>`;
      }
      return message+btn('why',icon('info',16)+t('How the fares add up','查看票價明細','查看票价明细'),'lc-subtle');
    }
    function gate(v) {
      const msg=v.action==='wait'?t('Will they make it?','趕得上嗎？','赶得上吗？'):v.action==='now'?t('Checking tickets','正在驗票','正在验票'):t('Shuttle on the way','接駁車出發了','接驳车出发了');
      return boardTitle(v,msg)+`<div class="lc-boarding">${Portrait(v.action==='van'?'van':v.action==='now'?faceKey(v):'pair'+v.kind)}
        <p>${from(v)}</p><div class="lc-runway"><i></i></div>
        ${btn('reveal',t('Show result','查看結果','查看结果')+icon('next',15),'lc-subtle')}</div>`;
    }
    function comparison(q) {
      const prior=book.reference;
      if(!prior)return '';
      const previous=g.score(prior),cmp=g.compare(q,previous);
      const announcement=cmp===0?t('Draw','平手'):book.versus?(cmp>0?t('Team B wins','乙隊勝出','乙队胜出'):t('Team A wins','甲隊勝出','甲队胜出')):
        cmp>0?t('You improved!','進步了！','进步了！'):t('Last try scored higher','上次成績較高','上次成绩较高');
      const line=(label,z)=>valueLine(label,(z.won?'✓ ':'')+head(z.count)+' · '+money(z.money));
      return `<div class="lc-duel"><strong>${announcement}</strong>
        ${line(book.versus?t('Team A','甲隊','甲队'):t('Last try','上次'),previous)}
        ${line(book.versus?you():t('This try','今次','这次'),q)}</div>`;
    }
    function badges(q) {
      const best=g.best(s.code).result, gold=q.lead>0&&g.compare(q,best)===0;
      const all=[
        [q.won,t('Both goals','達標','达标')],
        [q.lead>0,t('Beat Kite','勝過飛鳶','胜过飞鸢')],
        [gold,t('Best plan','最佳方案')]
      ];
      return `<div class="lc-medals">${all.map(([met,name])=>`<span class="${met?'lc-earned':''}"><i>${icon('star',22)}</i><span class="lc-reader">${met?t('Earned','已獲得','已获得'):t('Missed','未獲得','未获得')} </span>${name}</span>`).join('')}</div>`;
    }
    function report(v,q) {
      const goalsLeft=[];
      if(q.count<5)goalsLeft.push(head(5-q.count));
      if(q.money<s.goal)goalsLeft.push(money(s.goal-q.money));
      const result=q.won?q.full?t('Six seats, six stories','六個座位，六個故事','六个座位，六个故事'):t('Mission complete!','任務達成！','任务达成！'):
        t('Short by ','還差 ','还差 ')+goalsLeft.join(' · ');
      const note=q.won?(q.lead>0?t('You finished ahead of Kite Air by ','你領先飛鳶航空 ','你领先飞鸢航空 ')+money(q.lead):
        q.lead<0?t('You hit both goals. Kite Air earned '+money(-q.lead)+' more.','你達成兩個目標，飛鳶航空多賺了 '+money(-q.lead)+'。','你达成两个目标，飞鸢航空多赚了 '+money(-q.lead)+'。'):t('Both goals met. A tie with Kite Air.','兩項達標，與飛鳶航空打成平手。','两项目标达成，与飞鸢航空打成平手。')):
        t('Same shift, same arrivals. Try a different plan.','重試同一更，乘客到達時間不變。試試另一方案。','重试同一班次，乘客到达时间不变。试试另一个方案。');
      return boardTitle(v,result,tag('stamp',stories()[s.story],'lc-gold'))+
        `<p class="lc-lineup">${note}</p>${badges(q)}${comparison(q)}
        <button type="button" class="lc-final" data-do="why">${Portrait(picture(v))}<span><b>${flight(3)} · ${head(v.onboard)} · +${money(v.net)}</b>${ending(v)}</span>${caret()}</button>
        <div class="lc-finish">
          ${btn('retry',icon('replay',17)+retry(),q.won?'':'lc-primary')}
          ${btn('new',nextShift()+icon('arrow',17),q.won?'lc-primary':'')}
          ${btn('review',icon('chart',18)+t('Compare plans','比較方案','比较方案'))}
          ${btn('pass',icon('team',19)+t('Pass to a friend','交給同學','交给同学'))}
        </div>`;
    }
    // Keep the fast path to a choice short. Full accounts, the odds and
    // a comparison with the same arrivals are one tap away.
    const smallTitle=txt=>'<h4>'+txt+'</h4>';
    const para=txt=>'<p>'+txt+'</p>';
    const goals=()=>t('Serve at least 5 passengers and collect at least '+money(s.goal)+' in three returns. The outbound trip already covered flying costs. Only the shuttle fee comes out of your takings.',
      '三班回程共接載至少 5 人，扣費後賺取至少 '+money(s.goal)+'。去程已支付飛行成本，回程只需扣除接駁車費。',
      '三班回程共接载至少 5 人，扣费后赚取至少 '+money(s.goal)+'。去程已支付飞行成本，回程只需扣除接驳车费。');
    const ranking=()=>t('Teams that hit both goals rank first. Then compare earnings after fees, then passengers. Matching scores tie.',
      '達成兩個目標的隊伍優先。再比較扣費後收入，然後比較載客量。兩者相同則平手。',
      '达成两个目标的队伍优先。再比较扣费后收入，然后比较载客量。两者相同则平局。');
    const otherRule=()=>t('Kite Air takes the group you pass up, if they arrive. A hotel pays Kite Air an extra '+money(g.subsidy)+' per passenger. Your upgrades only help your own aircraft.',
      '飛鳶航空接載你放棄而又準時到達的乘客。酒店為飛鳶每位乘客另付 '+money(g.subsidy)+'。升級只對你的飛機生效。',
      '飞鸢航空接载你放弃但按时到达的乘客。酒店为飞鸢每位乘客另付 '+money(g.subsidy)+'。升级只对你的飞机生效。');
    function instructions() {
      const item=(symbol,heading,desc)=>`<div class="lc-rule">${icon(symbol,22)}<div><b>${heading}</b><p>${desc}</p></div></div>`;
      return para(goals())+
        item('ticket',t('Two seats. One booking.','兩個座位，一張訂單','两个座位，一张订单'),
          t('Take the fare at the gate or give up that booking to wait for a pair. If they miss the flight you earn nothing. Prices are totals for each group.',
            '接載已到場的乘客，或放棄這張訂單等候兩人。若兩人趕不上，就沒有收入。所列金額是全組總收入。',
            '接载已到场的乘客，或放弃这笔订单等候两人。若两人没赶上，就没有收入。所列金额是全组总收入。'))+
        item('van',t('One shuttle per shift','每更限派一次車','每轮限派一次车'),
          t('Pay '+money(g.fee)+' once to guarantee the pair. A referral can bring two confirmed passengers later. Tap a flight below the aircraft to plan ahead.',
            '付 '+money(g.fee)+' 確保兩人趕上。乘客轉介可為稍後的航班帶來兩人。按飛機下方的班次預先計劃。',
            '付 '+money(g.fee)+' 确保两人赶上。乘客推荐可为后续的航班带来两人。点飞机下方的班次提前计划。'))+
        item('fast',t('Upgrade your aircraft','升級飛機','升级飞机'),
          t('Your first paying flight unlocks one free upgrade for the remaining flights. Road fog, delays and concerts can change the next offer. No countdown. Take your time.',
            '首次接載乘客後，可為餘下班次選一項免費升級。路面有霧、航班延誤和演唱會都會影響下一班的選擇。遊戲不限時。',
            '首次接载乘客后，可为剩余航班选择一项免费升级。路面有雾、航班延误和演唱会都会影响下一班的选择。游戏不限时。'))+
        item('kite',t('Beat Kite Air','擊敗飛鳶航空','击败飞鸢航空'),otherRule())+
        item('star',t('Earn three stars','爭取三星','争取三星'),
          t('One for both targets, one for beating Kite Air and one for the best winning score while beating Kite Air. Use the same four digits to challenge friends.',
            '達成兩項目標、勝過飛鳶、達標並勝過飛鳶且取得最佳成績，各得一星。用同一組四位數字挑戰朋友。',
            '达成两项目标、胜过飞鸢、达标并胜过飞鸢且取得最佳成绩，各得一星。用同一组四位数字挑战朋友。'))+
        btn('code',icon('code',17)+classTitle(),'lc-wide');
    }
    function rivalPanel() {
      const q=g.score(s);
      const details=s.rows.map(r=>`<div class="lc-slab">${valueLine(flight(r.i+1)+' · '+airport(r),money(r.other))}
        <p>${theirs(r)}</p>
        ${r.otherLoad?valueLine(t('Fare + hotel payment','票價 + 酒店補貼','票价 + 酒店补贴'),money(r.other-g.subsidy*r.otherLoad)+' + '+money(g.subsidy*r.otherLoad)):''}
      </div>`).join('');
      return para(otherRule())+valueLine(you(),money(q.money))+valueLine(competitor(),money(q.other))+details;
    }
    function detailPanel(i) {
      const v=g.desk(s,i),past=!!s.rows[i],future=i>s.rows.length;
      const split=t('Pair','兩人','两人');
      let html=smallTitle(from(v))+bulletin(v);
      if(future)html+=para(t('Base forecast. The next event or a new booking may change it.','基本預測。突發事件或新訂單可能帶來變化。','基本预测。突发事件或新订单可能带来变化。'));
      html+=`<div class="lc-slab">${valueLine(solo(v)+' · '+head(v.seats),money(v.ready))}
        ${valueLine(party(v)+' · '+pct(v.odds),money(v.pair))}
        ${v.van&&v.odds<10?valueLine(t('Shuttle, after fee','派車，已扣費','派车，已扣费'),money(v.pair-g.fee)):''}
        ${v.upgrade&&(!v.news||v.upgrade==='cabin')?para(ruleLine(v)):''}</div>`;
      if(v.kind===s.contact)html+=para(promiseText());
      if(!past)return html+para(t('The late pair either both arrive or both miss this flight.','遲來的兩人會一起趕上或一起錯過航班。','迟来的两人会一起赶上或一起错过航班。'));
      const expected=v.odds*v.pair/10;
      return html+smallTitle(labelChoice(v,v.action))+
        valueLine(t('Passengers','乘客'),v.onboard+' / 2')+
        valueLine(t('Fares','票價','票价'),money(v.gross))+
        valueLine(t('Shuttle','接駁車','接驳车'),money(-v.cost))+
        valueLine(payment(),money(v.net))+
        para(ending(v))+para(theirs(v))+
        smallTitle(t('Was waiting worth it?','等候值得嗎？','等待值得吗？'))+
        valueLine(split+' · '+pct(v.odds)+' × '+money(v.pair),money(expected))+
        (v.odds===10?para(t('With a 100% chance, both passengers make this flight for the full fare. No shuttle is needed.',
          '趕上機會為 100%，兩位乘客一定趕上，可賺取全額票價，毋須派車。','赶上机会为 100%，两位乘客一定赶上，可收取全额票价，无需派车。')):
        para(t('That is the average for waiting over many similar flights. This one flight pays either '+money(v.pair)+' or HK$0. A later referral is separate.',
          '這是多次遇到同樣情況下等候的平均收入。這一班只會收到 '+money(v.pair)+' 或 HK$0，不計其後轉介。',
          '这是多次遇到同样情况下等待的平均收入。这一班只能收到 '+money(v.pair)+' 或 HK$0，不计后续推荐。')))+
        btn('watch',icon('replay',17)+replayLabel(),'lc-wide','data-index="'+i+'"');
    }
    function reviewPanel() {
      const q=g.score(s),best=g.best(s.code),change=best.result.money-q.money;
      const match=g.compare(q,best.result)===0&&q.lead>0;
      const badge=t('Best winning plan','最佳達標方案','最佳达标方案');
      const planLine=(x,r)=>`<div class="lc-compare">${x}<b>${labelChoice(r,r.action)}</b><span>${r.onboard} / 2 · ${money(r.net)}</span></div>`;
      const quote=match?t('You found a top plan. Could you make the same decision before knowing who arrives?',
        '你找到了最佳方案。若事前不知道誰會趕上，你會作相同選擇嗎？','你找到了最佳方案。如果事先不知道谁会赶上，你还会做同样的选择吗？'):
        t('A winning plan with the same arrivals. You could not see those arrivals before choosing.',
          '以下方案在相同到達時間下可達標。選擇前無法預知誰會趕上。','以下方案在相同到达时间下可达标。选择前无法预知谁会赶上。');
      const alt=match?s:best.state;
      return para(quote)+valueLine(you(),head(q.count)+' · '+money(q.money))+
        valueLine(badge,head(best.result.count)+' · '+money(best.result.money))+
        (change>0?valueLine(t('Extra earnings','多賺','多赚'),'+'+money(change)):'')+
        s.rows.map((r,i)=>{
          const a=alt.rows[i];
          const perk=(state,who)=>state.steps[i*2+1]&&state.steps[i*2+1]!=='next'?para(who+' · '+upgrade(state.steps[i*2+1])):'';
          return `<div class="lc-slab"><strong>${flight(i+1)} · ${airport(r)}</strong>
          ${planLine(you(),r)}${perk(s,you())}
          ${match?'':planLine(t('Best','最佳'),a)+perk(alt,t('Best','最佳'))}</div>`;
        }).join('')+
        para(ranking())+para(t('Which transfer would you pay for if you could only see the odds?','若只知道機會率，你會為哪一班派車？','如果只知道概率，你会为哪一班派车？'));
    }
    const classTitle=()=>t('Class challenge','課堂挑戰','课堂挑战');
    function codePanel() {
      const recent=book.recent.filter(a=>!g.classShifts.includes(a.active.code)).map(({active:a})=>btn('switch','#'+a.code+' · '+(a.phase==='done'?t('Results','成績','成绩'):flight(Math.min(a.rows.length+(a.phase==='choose'?1:0),3))),'','data-code="'+a.code+'"')).join('');
      const challenges=g.classShifts.map((code,i)=>{
        const current=code===s.code;
        const a=current?s:book.recent.find(r=>r.active.code===code)?.active;
        const state=current?t('Current','本更','当前'):a?.phase==='done'?t('Results','成績','成绩'):
          a?.steps.length?t('Continue','繼續','继续'):t('Play','開始','开始');
        return btn('switch',Portrait(['ready0','pair0','ready1'][i])+`<span><b>#${code}</b> ${stories()[i]}</span><small>${state}</small>`,
          'lc-preset','data-code="'+code+'"'+(current?' aria-current="true"':''));
      }).join('');
      return `<div class="lc-share"><span>${shift()} <b>#${s.code}</b></span>
        ${btn('copy',icon('copy',17)+(location.protocol==='file:'?t('Copy code','複製編號','复制编号'):t('Copy link','複製連結','复制链接')))}</div>
        <div id="lc-share-note" role="status"></div>`+
        para(t('Play on separate devices with the same code for identical passengers, events and arrival times. Compare results in class. No sign-in or online scoreboard.',
          '在不同裝置輸入相同編號，乘客、事件及到達時間便會相同。在課堂上比較成績，毋須登入，沒有網上排行榜。',
          '在不同设备输入相同编号，乘客、事件及到达时间就会相同。在课堂上比较成绩，无需登录，没有网上排行榜。'))+
        `<form id="lc-join" novalidate>
          <label for="lc-input">${t('Enter a shift code','輸入更次編號','输入班次编号')} · 1000–9999</label>
          <div><input id="lc-input" name="code" placeholder="1836" inputmode="numeric" pattern="[1-9][0-9]{3}" required autocomplete="off" aria-describedby="lc-error">
          <button type="submit" class="lc-btn lc-primary">${t('Open shift','開始','开始')+icon('arrow',16)}</button></div>
          <div id="lc-error" role="alert"></div>
        </form>`+
        (s.steps.length&&s.phase!=='done'?btn('confirm',icon('replay',16)+t('Restart this shift','重新開始這一更','重新开始本轮'),'lc-wide'):'')+
        smallTitle(t('Three class challenges','三個課堂挑戰','三个课堂挑战'))+
        `<div class="lc-presets">${challenges}</div>`+para(ranking())+
        (recent?smallTitle(t('Recent shifts on this device','此裝置的最近更次','此设备的最近班次'))+`<div class="lc-recents">${recent}</div>`:'');
    }
    function stampPanel() {
      return (stampCount()===3?smallTitle(t('All three stamps collected!','集齊三枚印章！','集齐三枚印章！'))+
        para(t('Choose a story for a fresh shift. Can you earn three stars with this cast?','選一個故事開始新一更。這次能拿到三星嗎？','选一个故事开始新一轮。这次能拿到三星吗？')):
        para(t('Complete both goals to earn a stamp. Choose a story for a new shift. Fares and arrival times may change.',
        '達成兩項目標可得印章。選擇故事，開始新一更。票價和乘客到達時間可能改變。','达成两项指标可得印章。选择故事，开始新一轮。票价和乘客到达时间可能改变。'))) +
        stories().map((n,i)=>{
          const record=visibleWin(i);
          return btn('story',Portrait(['ready0','pair0','ready1'][i])+`<span>${n}<small>${record?'✓ #'+record.code+' · '+money(g.score(record).money):
            t('Play this story','挑戰此故事','挑战此故事')}</small></span>`+caret(),'lc-choice','data-index="'+i+'"');
        }).join('');
    }
    function panel(kind,i) {
      switch(kind) {
        case 'help':return [how(),instructions()];
        case 'rival':return [competitor(),rivalPanel()];
        case 'ticket':return [label(i),detailPanel(i)];
        case 'review':return [t('Compare plans','比較方案','比较方案'),reviewPanel()];
        case 'code':return [classTitle(),codePanel()];
        case 'stamps':return [t('Story stamps','故事印章'),pairPlaying()?para(ranking()):stampPanel()];
        case 'source':return [t('Map credits','地圖鳴謝','地图鸣谢'),'<div id="lc-credits"></div>'+para(accuracy())];
        case 'confirm':return [t('Restart #','重新開始 #','重新开始 #')+s.code+'?',
          para(t('This replaces your choices for this shift. The same passengers will arrive at the same times.','本更的選擇將會重設。乘客和到達時間不變。','本轮的选择将会重置。乘客和到达时间不变。'))+
          btn('retry',retry(),'lc-wide lc-primary')+btn('close',backName(),'lc-wide')];
        case 'pass':return [t('Hand over to Team B','交給乙隊','交给乙队'),
          para(t('Team A’s result stays hidden while Team B plays the same shift on this device. Both scores appear at the end.','乙隊在這部裝置挑戰同一更。甲隊成績暫時隱藏，完成後才顯示兩隊分數。','乙队在这台设备挑战同一轮。甲队成绩暂时隐藏，完成后才显示两队分数。'))+
          para(ranking())+btn('handover',t('Start Team B','乙隊開始','乙队开始')+icon('arrow',17),'lc-primary lc-wide')];
        default:return [how(),instructions()];
      }
    }
    const temporary=()=>shown?.action&&shown!==s.rows[currentIndex()];
    function phaseText(frame) {
      if(!shown.action)return t('Ready at the gate','候機中','候机中');
      if(frame.phase==='parked')return t('Landed','已降落');
      if(frame.phase==='boardingNow'&&!shown.onboard)return t('Returning empty','空機回港','空机回港');
      return text(frame.phase,{at:text(frame.at)});
    }
    function shortPhase(frame) {
      if(!shown.action)return t('Ready','候機','候机');
      if(frame.phase==='boardingNow')return shown.onboard?t('Boarding','登機中','登机中'):t('Empty','空機','空机');
      if(frame.phase==='liftOff')return t('Takeoff','起飛','起飞');
      if(frame.phase==='cruise')return t('In flight','飛行中','飞行中');
      if(frame.phase==='landing')return t('Landing','降落中');
      return t('Landed','已降落');
    }
    function paintFlight() {
      if(!current||!shown||windowPanel.hidden)return;
      const view=lastCallFrame(shown,elapsed,AirportMarketMap.flightProfile,AirportMarketMap.airports);
      const {frame,pose,minute,progress}=view;
      const playing=!!shown.action;
      windowPanel.dataset.paused=String(!running);
      drawWindow(frame,minute,shown.route,text(frame.position>.5?shown.route:'HKG'),pose);
      $('progress').style.transform='scaleX('+progress+')';
      const info=phaseText(frame);
      const caption=$('flight'),play=$('play');
      const identifier=[shown.route,shown.i,frame.onboard,info,locale.lang,temporary(),playing].join('|');
      if(caption.dataset.line!==identifier){
        caption.dataset.line=identifier;
        const count=playing?' · '+frame.onboard+'/2':'';
        const prefix=temporary()?flight(shown.i+1)+' · ':'';
        caption.innerHTML=`<div>${temporary()?icon('replay',15):icon('plane',18)}<b class="lc-full">${from(shown)}</b><b class="lc-compact" aria-hidden="true">${shown.route} → HKG</b></div>
          <small><span class="lc-full">${prefix}${info}</span><span class="lc-compact" aria-hidden="true">${prefix}${shortPhase(frame)}</span>${count}</small>`;
        caption.setAttribute('aria-label',from(shown)+' · '+prefix+info+count);
      }
      play.hidden=!playing;
      const done=progress>=1;
      const state=running?'pause':done?'replay':'play';
      const name=running?t('Pause flight','暫停航班','暂停航班'):done?replayLabel():t('Resume flight','繼續飛行','继续飞行');
      if(play.getAttribute('aria-label')!==name){
        play.innerHTML=icon(state,18)+`<span>${running?t('Pause','暫停','暂停'):done?t('Replay','重播'):t('Resume','繼續','继续')}</span>`;
        play.setAttribute('aria-label',name);
      }
      if(el.dataset.preview!==String(!!temporary())) {
        el.dataset.preview=String(!!temporary());
        get('lc-close-film')?.remove();
        if(temporary())$('scene').insertAdjacentHTML('beforeend',btn('return',icon('close',16),'','id="lc-close-film" aria-label="'+backName()+'"'));
      }
      if(temporary()&&$('close-film').getAttribute('aria-label')!==backName())$('close-film').setAttribute('aria-label',backName());
    }
    function halt(repaint=false) {
      cancelAnimationFrame(playback);
      playback=0;running=false;lastTime=0;
      if(repaint)paintFlight();
    }
    function tick(now) {
      playback=0;
      if(!current||!running||document.hidden||popup.open){halt();return}
      const wait=typeof FlightQuality!=='undefined'?FlightQuality.interval:33;
      if(!lastTime||now-lastTime>=Math.max(15,wait-1)) {
        if(lastTime)elapsed+=Math.min(110,now-lastTime);
        lastTime=now;
        if(elapsed>=duration()){halt();elapsed=duration()}
        paintFlight();
      }
      if(running)playback=requestAnimationFrame(tick);
    }
    const duration=()=>lastCallFrame(shown,0,AirportMarketMap.flightProfile,AirportMarketMap.airports).duration;
    function roll(restart=false) {
      halt();
      if(restart||elapsed===null||elapsed>=duration())elapsed=0;
      running=!document.hidden&&!popup.open;
      paintFlight();
      if(running)playback=requestAnimationFrame(tick);
    }
    function loadFilm(v,autoplay=false) {
      halt();
      shown=v;
      elapsed=v.action?duration():null;
      if(autoplay&&v.action&&!motion.matches)roll(true);
      else paintFlight();
    }
    function keepVisible(node,top=false) {
      if(!node||!current)return;
      if(top)window.scrollTo({left:0,top:0,behavior:'instant'});
      node.focus({preventScroll:true});
      const bounds=node.getBoundingClientRect();
      const bar=topBar.getBoundingClientRect();
      if(bounds.top<Math.max(0,bar.bottom)||bounds.bottom>innerHeight)
        node.scrollIntoView({block:'center',behavior:'instant'});
    }
    function present(focus=false,film=true,autoplay=false) {
      if(!current)return;
      const idx=currentIndex(),v=g.desk(s,idx),q=g.score(s);
      el.dataset.phase=s.phase;
      mast();
      scoreboard(q);
      table.innerHTML=s.phase==='choose'?choose(v,q):q.done?report(v,q):receipt(v,q);
      if(film)loadFilm(v,autoplay);else paintFlight();
      if(focus){
        const h=$('head');
        keepVisible(h,true);
        live([label(v.i),h.textContent,head(q.count),money(q.money),v.action?ending(v):''].filter(Boolean).join(' · '));
      }
    }
    function closePopup(resume=false) {
      const resumeNow=resume&&wantsPlay;
      wantsPlay=false;modal='';
      if(popup.open)popup.close();
      if(resumeNow&&current&&shown?.action)roll();
    }
    function openPopup(kind,i=0) {
      if(pending)reveal(false);
      if(!popup.open){wantsPlay=running;halt(true)}
      modal=kind;modalIndex=i;
      const [title,body]=panel(kind,i);
      popup.innerHTML=`<div class="lc-pop-mast"><h3 id="lc-pop-title" tabindex="-1">${title}</h3>
        ${btn('close',icon('close',18),'lc-x','aria-label="'+backName()+'"')}</div>
        <div class="lc-content">${body}</div>`;
      if(kind==='source'){
        // The chart and this flight player use exactly the same geography.
        map.update({lang:locale.lang,minute:0,legs:[],previewRoute:s.flights[currentIndex()].route});
        for(const paragraph of root.querySelectorAll('.amm-credits p'))$('credits').append(paragraph.cloneNode(true));
      }
      if(!popup.open)popup.showModal();
      popup.scrollTop=0;
      $('pop-title').focus({preventScroll:true});
    }
    function url() {
      const p=new URL(location.href);p.hash='#last-call/'+s.code;
      return p;
    }
    function point() {
      try{history.replaceState(history.state,'',url().href)}catch{}
    }
    function saveChoices() {
      book.active=s;
      if(g.score(s).won){
        const best=book.wins[s.story];
        if(!best||g.compare(g.score(s),g.score(best))>0)book.wins[s.story]=s;
      }
      stored=remember(key,g.saveBook(book));
    }
    function cancelGate() {clearTimeout(pending);pending=0}
    function reveal(play=true) {
      if(!pending)return;
      cancelGate();
      guard=performance.now()+220;
      present(true,true,play&&!document.hidden);
    }
    function playAction(action) {
      const picking=s.phase==='choose',before=s;
      const updated=g.take(s,action);
      if(!updated||pending)return;
      s=updated;
      saveChoices();
      if(!picking||motion.matches) {
        guard=performance.now()+210;
        present(true,true,picking);
        return;
      }
      const v=s.rows.at(-1);
      loadFilm(g.desk(before));
      const delay=v.action==='wait'?1360:v.action==='van'?980:640;
      el.dataset.phase='boarding';
      table.style.setProperty('--lc-delay',delay+'ms');
      table.innerHTML=gate(v);
      keepVisible($('head'),true);
      live($('head').textContent);
      pending=window.setTimeout(()=>reveal(),delay);
    }
    function restart(team) {
      cancelGate();closePopup();
      guard=performance.now()+210;
      if(s.phase==='done'){book.reference=s;book.versus=!!team}
      s=g.start(s.code);
      saveChoices();point();present(true);
    }
    function switchTo(code) {
      if(!g.validCode(code))return;
      cancelGate();closePopup();
      guard=performance.now()+210;
      Object.assign(book,g.changeCode(book,code));
      s=book.active;saveChoices();point();present(true);
    }
    function fresh(story) {
      const used=new Set([s.code,...book.recent.map(r=>r.active.code)]);
      const seed=g.nextCode({story:(story+2)%3});
      let code=seed;
      for(let i=1;used.has(code);i++)code=seed[0]+String((Number(seed.slice(1))+i)%1000).padStart(3,'0');
      switchTo(code);
    }
    async function copyShift(){
      const link=url();
      link.search='';
      link.searchParams.set('lang',locale.lang);
      const address=location.protocol==='file:'?s.code:link.href, note=$('share-note');
      try{
        await navigator.clipboard.writeText(address);
        note.textContent=t('Copied.','已複製。','已复制。');
      }catch {
        note.textContent=t('Copy this text','請複製以下文字','请复制以下文字');
        const input=document.createElement('input');input.readOnly=true;input.value=address;
        input.setAttribute('aria-label',note.textContent);
        note.append(input);input.focus();input.select();
      }
    }
    el.addEventListener('submit',ev=>{
      if(ev.target!==$('join'))return;
      ev.preventDefault();
      const code=$('input').value.trim();
      if(!g.validCode(code)){
        $('error').textContent=t('Use four digits from 1000 to 9999.','請輸入 1000 至 9999 的四位數字。','请输入 1000 至 9999 的四位数字。');
        $('input').setAttribute('aria-invalid','true');$('input').focus();
        return;
      }
      switchTo(code);
    });
    el.addEventListener('click',ev=>{
      const button=ev.target.closest('button[data-do]');
      if(!current||!button||!el.contains(button)||button.disabled)return;
      const action=button.dataset.do;
      if(action==='close')return closePopup(true);
      if(action==='reveal')return reveal();
      if(ev.detail&&performance.now()<guard&&['now','wait','van','fast','cabin','next','retry','pass','new','handover'].includes(action))return;
      if(pending)reveal(false);
      if(action==='play')return running?halt(true):roll();
      if(action==='return'){loadFilm(g.desk(s,currentIndex()));keepVisible($('head'));return}
      if(action==='watch'){
        const r=s.rows[Number(button.dataset.index)];
        closePopup();shown=r;roll(true);
        $('scene').scrollIntoView({block:'nearest',behavior:'instant'});
        keepVisible($('play'));return;
      }
      if(action==='why')return openPopup('ticket',currentIndex());
      if(action==='ticket')return openPopup('ticket',Number(button.dataset.index));
      if(action==='copy')return copyShift();
      if(action==='switch')return switchTo(button.dataset.code);
      if(action==='story')return fresh(Number(button.dataset.index));
      if(action==='handover'&&s.phase==='done')return restart(true);
      if(action==='retry')return restart(false);
      if(action==='new')return fresh((s.story+1)%3);
      if(['help','code','pass','review','stamps','source','rival','confirm'].includes(action))return openPopup(action);
      playAction(action);
    });
    popup.addEventListener('cancel',e=>{e.preventDefault();closePopup(true)});
    popup.addEventListener('click',e=>{
      if(e.target!==popup)return;
      const rect=popup.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closePopup(true);
    });
    document.addEventListener('visibilitychange',()=>{
      if(!current||!document.hidden)return;
      halt(true);wantsPlay=false;
      if(pending){cancelGate();present(false)}
    });
    function show(code,focus) {
      current=true;
      el.hidden=false;
      $('scene').prepend(windowPanel);
      windowPanel.hidden=false;
      if(g.validCode(code)&&code!==s.code) {
        Object.assign(book,g.changeCode(book,code));s=book.active;
        if(book.recent.length||s.steps.length)saveChoices();
      }
      point();present(false);
      if(focus)keepVisible($('title'),true);
    }
    function leave() {
      current=false;
      closePopup();
      cancelGate();halt();el.hidden=true;
    }
    function reword() {
      if(pending)reveal(false);
      present(false,false);
      if(popup.open)openPopup(modal,modalIndex);
    }
    function rotate() {
      const target=document.activeElement;
      requestAnimationFrame(()=>{
        if(!current)return;
        paintFlight();
        if(!popup.open&&target===document.activeElement&&el.contains(target))keepVisible(target);
      });
    }
    function reduce() {
      if(motion.matches) {
        if(pending)reveal(false);
        wantsPlay=false;halt();
        if(shown?.action)elapsed=duration();
      }
      paintFlight();
    }
    return {show,leave,reword,rotate,reduce,statusText,resize:paintFlight,
      otherGame:code=>s.code!==code&&!!(s.steps.length||book.reference||book.versus),
      paused:()=>{halt(true);wantsPlay=false},hasDialog:()=>popup.open,
      hash:()=>'#last-call/'+s.code};
  }

  /* The two pricing stories each keep their own decisions. No saved fare
     or seat count is carried into the optional return-flight adventure. */
  function mountPriceStories() {
    const g=AirportPriceStories, {icon,Portrait}=gameArt;
    const key=r=>'harbour.air-taxi.price-stories.v1.'+r;
    const books=Object.fromEntries(g.cities.map(r=>[r,g.readBook(r,readSaved(key(r)))]));
    const unsavedStories={};
    const el=document.createElement('section');
    el.id='price-stories';el.hidden=true;
    el.setAttribute('aria-labelledby','ps-title');
    el.innerHTML=`
      <div class="ps-top">
        <div class="ps-topline"><h2 id="ps-title" tabindex="-1"></h2><span id="ps-task"></span><span id="ps-brief"></span></div>
        <button type="button" data-act="help" id="ps-help"></button>
      </div>
      <div class="ps-grid">
        <div class="ps-port">
          <div id="ps-scene">
            <div class="ps-label"><strong id="ps-direction"></strong><strong id="ps-codes"></strong><span id="ps-flight-state"></span></div>
            <button type="button" data-act="play" id="ps-play" hidden></button>
            <i id="ps-bar" aria-hidden="true"></i>
          </div>
          <div id="ps-score"></div>
          <button id="ps-cost" data-act="cost" type="button"></button>
        </div>
        <div id="ps-card" role="region" aria-labelledby="ps-head"></div>
      </div>
      <p role="status" id="ps-warning" hidden></p>
      <div class="ps-foot"><span id="ps-fiction"></span><button type="button" id="ps-source" data-act="source"></button></div>
      <div class="ps-reader" role="status" id="ps-live" aria-atomic="true"></div>
      <dialog id="ps-popup" aria-labelledby="ps-dialog-title"></dialog>`;
    root.before(el);
    const $=id=>get('ps-'+id),popup=$('popup');
    let current=false,s,stored=true,panelKind='',panelRound=0,resumeMovie=false;
    const t=(en,hk,cn=hk)=>words(en,hk,cn);
    const btn=(act,label,cls='',data='')=>`<button type="button" class="ps-btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
    const mainBtn=(act,label)=>btn(act,label+icon('arrow',19),'ps-main');
    const round=i=>t('Round '+(i+1)+' of 5','第 '+(i+1)+' 回合，共 5 回合');
    const storyLabel=edition=>edition?t('What if?','如果情況有變','如果情况有变'):t('Pricing game','定價遊戲','定价游戏');
    const balance=n=>`<strong class="${n<0?'ps-minus':n>0?'ps-plus':''}">${amount(n)}</strong>`;
    const stars=n=>`<span class="ps-stars" role="img" aria-label="${t(n+' of 3 stars','3 星中取得 '+n+' 星')}">${[1,2,3].map(i=>icon('star',24,i<=n?'ps-got':'')).join('')}</span>`;
    const quote=q=>t('“'+q+'”','「'+q+'」','“'+q+'”');
    const costWord=()=>t('Round-trip cost','來回成本','往返成本');
    const totalWord=()=>t('Total profit','總利潤','总利润');
    const peopleWord=()=>t('Passengers','乘客人數','乘客人数');
    const profitWord=()=>t('Profit','利潤','利润');
    const totalCount=g.length*g.seats;
    const replayName=()=>t('Play again','再玩一次');
    const accurate=()=>t('Fictional trips, events and fares for classroom use.','航程、事件及票價均屬虛構，供課堂使用。','行程、事件及票价均属虚构，供课堂使用。');
    const lastName=()=>translated(titles.last);
    const hint=()=>t('Ask about budget','問問預算','问问预算');
    const kiteName=()=>t('Kite Air','飛鳶航空','飞鸢航空');
    const rushName=()=>t('Rush','特急','特急');
    const macau=()=>s.route==='MFM';
    const racing=()=>g.race(s);
    const raceName=()=>t('Race Kite Air','挑戰飛鳶航空','挑战飞鸢航空');
    const gapText=q=>q.lead===0?t('Level','平手'):q.lead>0?t('Ahead','領先','领先'):t('Behind','落後','落后');
    const leadText=q=>q.lead===0?t('Tied','打成平手'):gapText(q)+' '+money(Math.abs(q.lead));
    const records=()=>books[s.route].best[s.edition];
    function statusText(code) {
      const v=books[code].active;
      if(v.original)return v.phase==='done'?t('Start the race','開始挑戰','开始挑战'):t('Finish saved game','完成舊一局','完成旧一局');
      if(v.phase==='done')return '★'.repeat(g.score(v).stars)+' · '+t('Results','成績','成绩');
      if(v.fares.length||v.asked!==null)return t('Continue','繼續','继续')+' · '+(g.turn(v)+1)+'/5';
      if(v.edition)return storyLabel(1);
      return code==='MFM'?t('Learn with Mei','跟美姐學定價','跟美姐学定价'):raceName();
    }
    function mast(q,v) {
      set('ps-title',text(s.route));
      set('ps-codes','HKG → '+s.route);
      set('ps-brief',s.phase==='done'?t('Results','成績','成绩'):s.edition?storyLabel(1)+' · '+(v.i+1)+'/5':round(v.i));
      const task=racing()?t('Hard · Beat Kite Air’s '+money(q.target),'困難 · 賺得比飛鳶航空的 '+money(q.target)+' 多','困难 · 赚得比飞鸢航空的 '+money(q.target)+' 多'):
        macau()?t('Easy · Finish in profit','簡單 · 五班機合計有盈利','简单 · 五班航班合计有盈利'):
        t('Saved game · Finish in profit','舊一局 · 合計有盈利','旧一局 · 合计有盈利');
      set('ps-task',task);
      const help=t('How to play','玩法說明','玩法说明');
      $('help').innerHTML=icon('help',19)+'<span>'+help+'</span>';
      $('help').setAttribute('aria-label',help);
      set('ps-fiction',accurate());
      set('ps-source',t('Map credits','地圖鳴謝','地图鸣谢'));
      const seats=Array.from({length:g.length},(_,i)=>{
        const r=q.rows[i];
        return `<i class="${r?'ps-sold'+r.sold:''}"></i>`;
      }).join('');
      const audit=racing()?`<div class="ps-kite"><span>${kiteName()}</span><b>${money(q.rival)}</b></div>`:'';
      $('score').classList.toggle('ps-race',racing());
      $('score').innerHTML=`<div class="ps-pax"><span>${racing()?t('Seats','已售座位'):peopleWord()}</span><b>${q.sold}<small> / ${totalCount}</small></b>
        <span class="ps-seats" aria-hidden="true">${seats}</span></div>
        <div class="ps-total"><span>${racing()?t('Your profit','你的利潤','你的利润'):totalWord()}</span>${balance(q.profit)}</div>${audit}`;
      $('challenge')?.remove();
      if(racing()){
        const raceState=q.count?leadText(q):t('Beat '+money(q.target),'超越 '+money(q.target),'超过 '+money(q.target));
        const flag=q.used===-1?(q.full?t('Rush unused','未使用特急票'):t('1 rush fare left','特急票餘 1 次','特急票剩 1 次')):
          t('Rush used · Flight '+(q.used+1),'第 '+(q.used+1)+' 班已用特急票','第 '+(q.used+1)+' 班已用特急票');
        $('score').insertAdjacentHTML('beforeend',`<aside id="ps-challenge"><span class="${q.lead<0?'ps-minus':q.lead>0?'ps-plus':''}">${raceState}</span><span>${flag}</span></aside>`);
      }else if(macau()&&!q.full){
        const available=s.fixed===null;
        $('score').insertAdjacentHTML('beforeend',`<aside id="ps-challenge"><span>${t('Goal · Finish above HK$0','目標 · 總利潤高於 HK$0','目标 · 总利润高于 HK$0')}</span><span>${available?t('1 free fix','可免費改價 1 次','可免费改价 1 次'):t('Fix used','已改價','已改价')}</span></aside>`);
      }
      const minutes=t(v.flight+' min each way','單程 '+v.flight+' 分鐘','单程 '+v.flight+' 分钟');
      const caption=t('out + empty return','去程及空機回程','去程和空机返程');
      $('cost').innerHTML=`<span>${icon('info',16)}<span class="ps-cost-long">${costWord()}</span><span class="ps-cost-short">${t('Cost','成本')}</span> <b>${money(v.cost)}</b></span><small>${minutes} · ${caption}</small>`;
      $('cost').setAttribute('aria-label',costWord()+' '+money(v.cost)+' · '+minutes+' · '+caption);
      $('warning').hidden=stored;
      set('ps-warning',stored?'':t('Saving is unavailable. Keep this tab open to finish.','未能儲存進度。請保留此分頁直至完成。','无法保存进度。请保持此标签页打开直到完成。'));
    }
    function progress(q,v) {
      const step=s.edition?storyLabel(1)+' · '+(v.i+1)+'/5':round(v.i);
      return `<div class="ps-progress"><span>${step}</span><span aria-hidden="true">${Array.from({length:g.length},(_,i)=>{
        const r=q.rows[i];
        return `<i class="${r?r.best?'ps-hit':'ps-taken':i===v.i?'ps-now':''}">${r?.best?icon('check',13):i+1}</i>`;
      }).join('')}</span></div>`;
    }
    function speech(v,words,line='') {
      return `<div class="ps-quote">${face(v.guest)}<div><b>${guest(v.guest)}</b>${line}<p>${quote(words)}</p></div></div>`;
    }
    function budget(v) {
      const n=money(v.limit);
      return t('My limit is '+n+' for this flight.','這班機我最多願付 '+n+'。','这趟航班我最多愿付 '+n+'。');
    }
    function askLine(v) {
      if(s.asked===v.i)return `<p class="ps-answer" id="ps-answer" tabindex="-1">${icon('check',16)}${quote(budget(v))}</p>`;
      if(macau())return btn('ask',icon('help',16)+t('Show budget & earnings','查看預算及盈虧','查看预算和盈亏')+'<small>'+t('Every flight','每班可用')+'</small>','ps-ask');
      if(s.asked!==null)return `<p class="ps-used">${icon('check',15)}${t('Budget question used in round '+(s.asked+1),'已於第 '+(s.asked+1)+' 回合查詢預算','已在第 '+(s.asked+1)+' 回合询问预算')}</p>`;
      return btn('ask',icon('help',16)+hint()+'<small>'+t('Once per game','每局一次')+'</small>','ps-ask');
    }
    function choose(q,v,c) {
      const n=firstName(v.guest);
      const preview=macau()&&s.asked===v.i, offer=racing()&&q.used===-1;
      const instruction=preview?t('Compare profits. A smaller loss helps too.','比較盈虧，少虧也是好選擇。','比较盈亏，少亏也是好选择。'):
        offer?t('One seat guaranteed. Who can pay the rush fare?','一人必買。誰付得起特急票價？','一人必买。谁付得起特急票价？'):
        t('One seat is sure to sell. Will '+n+' buy the other?','一人必買。'+n+'會買另一張票嗎？','一人一定买。'+n+'会买另一张票吗？');
      const fares=(offer?[...g.fares,g.rush]:g.fares).map(fare=>{
        const prediction=preview?g.ticket(s.route,s.edition,v.i,fare):null;
        const label=prediction?(prediction.sold+'/2 · '+amount(prediction.profit)):
          t('If full','滿座','满座')+' '+amount(fare*g.seats-v.cost);
        const special=fare===g.rush;
        const flag=special?' data-rush="true"':'';
        return btn('fare',`${special?'<span class="ps-rush-label">'+rushName()+' ×1</span>':''}<strong>${money(fare)}</strong><small>${label}</small>`,
          'ps-fare'+(prediction?.best?' ps-guide':''),'data-fare="'+fare+'"'+flag);
      }).join('');
      const title=offer?t('Fare per person · Rush once','每人票價 · 特急限用一次','每人票价 · 特急限用一次'):
        t('Set the fare per person','訂定每人票價','设定每人票价');
      return progress(q,v)+`<h3 id="ps-head" tabindex="-1">${c.title}</h3>
        <p class="ps-where">${c.where}</p>${speech(v,c.voice)}
        <div class="ps-hint">${askLine(v)}</div>
        <div class="ps-pricing"><h4 id="ps-fare-title">${title}</h4>
        <p id="ps-tip">${instruction}</p>
        <div class="ps-fares${offer?' ps-three':''}${preview?' ps-shown':''}" role="group" aria-labelledby="ps-fare-title" aria-describedby="ps-tip">${fares}</div></div>`;
    }
    function why(v) {
      const reason=clue(v);
      if(g.race(v)){
        if(v.peak===g.rush){
          if(!v.canRush)return reason+t(' Saving Rush for this flight would earn '+money(900)+'.',
            '把特急票留給這一班就能賺 HK$900。','把特急票留给这一班就能赚 HK$900。');
          return reason+t(' With two rush tickets you earn HK$900, HK$400 more than at HK$1,000.',
            '兩張特急票能賺 HK$900，比每張 HK$1,000 多賺 HK$400。','两张特急票能赚 HK$900，比每张 HK$1,000 多赚 HK$400。');
        }
        if(v.fare===g.rush)return reason+t(' Rush sold just one seat. Two at '+money(v.peak)+' would earn '+money(v.peak*2-v.cost)+'.',
          '特急票只賣出一張。改賣兩張 '+money(v.peak)+' 的票可賺 '+money(v.peak*2-v.cost)+'。','特急票只卖出一张。改卖两张 '+money(v.peak)+' 的票可赚 '+money(v.peak*2-v.cost)+'。');
        if(v.peak===1000)return reason+t(' At HK$1,000 both buy and you earn HK$500.',
          '每張 HK$1,000，兩人都買，可賺 HK$500。','每张 HK$1,000，两人都买，可赚 HK$500。');
      }
      if(v.limit<1000) {
        if(v.route==='MFM')return reason+t(' Two HK$800 tickets cut the loss from HK$700 to HK$100.',
          '兩張 HK$800 的票能把虧損由 HK$700 減至 HK$100。','两张 HK$800 的票能把亏损从 HK$700 降到 HK$100。');
        return reason+t(' At HK$800 both fly, turning a HK$500 loss into a HK$100 profit.',
          '票價 HK$800 可以滿座，由虧 HK$500 變成賺 HK$100。','票价 HK$800 可以满座，从亏 HK$500 变成赚 HK$100。');
      }
      return reason+t(' Both will pay HK$1,000. That earns HK$400 more.',
        '兩位都願付 HK$1,000，每位多付 HK$200，合共多賺 HK$400。',
        '两位都愿付 HK$1,000，每位多付 HK$200，一共多赚 HK$400。');
    }
    function comparison(v) {
      const line=(r,you)=>`<tr class="${you?'ps-yours':''}"><th scope="row">${money(r.fare)}${you?'<span>'+t('You','你')+'</span>':''}</th>
        <td>${r.sold}/2</td><td>${money(r.revenue)}</td><td>${balance(r.profit)}</td></tr>`;
      return `<table class="ps-compare"><caption class="ps-reader">${t('Same two buyers at each available fare','同一批乘客在各個可選票價下的結果','同一批乘客在各个可选票价下的结果')}</caption>
        <thead><tr><th scope="col">${t('Fare','票價','票价')}</th><th scope="col">${t('Sold','售出')}</th>
        <th scope="col">${t('Sales','收入')}</th><th scope="col">${profitWord()}</th></tr></thead>
        <tbody>${line(v,true)}${line(v.other,false)}${v.extra?line(v.extra,false):''}</tbody></table>`;
    }
    function verdict(v) {
      const n=firstName(v.guest);
      if(v.fare===g.rush)return v.booked?t('Rush paid off!','特急票滿座！','特急票满座！'):
        t('Rush sold one seat','特急票只賣出一張','特急票只卖出一张');
      if(g.race(v)&&!v.canRush&&v.peak===g.rush&&v.fare===1000)return t('Both seats sold!','兩個座位都賣出了！','两个座位都卖出了！');
      if(!v.booked)return t(n+' takes another ride',n+'改乘其他交通工具',n+'改乘其他交通工具');
      return v.best?t('Both seats sold!','兩個座位都賣出了！','两个座位都卖出了！'):
        t('Sold out at a discount','以低票價滿座','以低票价满座');
    }
    const resultLine=v=>`<p class="ps-why">${icon(v.best?'check':'info',17)}<span>${why(v)}</span></p>`;
    function receipt(q,v,c) {
      const next=q.full?t('See my stars','查看星級成績','查看星级成绩'):t('Next flight','下一班機','下一班航班');
      const fixable=g.canFix(s);
      const action=fixable?`<div class="ps-pair ps-adjust">${btn('fix',icon('replay',16)+t('Fix fare','更改票價','更改票价')+'<small>'+amount(v.missed)+'</small>','ps-fix')}${mainBtn('next',next)}</div>`:mainBtn('next',next);
      const badge=s.fixed===v.i?t('Fare fixed · One change used','已更改票價 · 機會已用','已更改票价 · 机会已用'):
          fixable?t('One free change · Now or later','免費改價一次 · 可留待之後使用','免费改价一次 · 可留到之后使用'):'';
      return progress(q,v)+`<h3 id="ps-head" tabindex="-1">${verdict(v)}</h3>`+
        speech(v,c.reaction,`<small>${t('Limit','預算上限','预算上限')} ${money(v.limit)}</small>`)+comparison(v)+
        resultLine(v)+(badge?`<p class="ps-fix-note">${badge}</p>`:'')+action;
    }
    function challenge() {
      return t('Two HK$800 tickets bring in HK$1,600. After the empty return, that’s a HK$100 profit in Shenzhen and a HK$100 loss in Macau.',
        '兩張 HK$800 的票帶來 HK$1,600 收入。計入空機回程的成本後，飛深圳賺 HK$100，飛澳門卻虧 HK$100。',
        '两张 HK$800 的票带来 HK$1,600 收入。计入空机返程的成本后，飞深圳赚 HK$100，飞澳门却亏 HK$100。');
    }
    function finishCard(q) {
      const best=g.score({route:s.route,edition:s.edition,fares:records()||s.fares}).profit;
      const label=racing()?(q.stars===3?t('Perfect race!','完美勝出！','完美胜出！'):q.won?t('You beat Kite Air!','你贏了飛鳶航空！','你赢了飞鸢航空！'):
        q.lead===0?t('A tie with Kite Air','與飛鳶航空打成平手','与飞鸢航空打成平手'):t('Kite Air wins','飛鳶航空勝出','飞鸢航空胜出')):q.stars===3?t('Perfect pricing!','定價全中！','定价全中！'):q.stars===2?
        t('A profitable run','成功賺取利潤','成功赚取利润'):t('Five flights complete','完成五班機','完成五班航班');
      const list=q.rows.map((r,i)=>btn('ticket',`<i>${i+1}</i><span>${conversation(r).title}</span><small>${money(r.fare)}</small>${balance(r.profit)}${icon('next',14)}`,'ps-ticket','data-round="'+i+'"')).join('');
      const rematch=s.edition?t('Original story','原本故事','原版故事'):storyLabel(1);
      const bridge=t('Fly home in '+lastName(),'在「'+lastName()+'」飛回香港','在“'+lastName()+'”飞回香港');
      const tip=q.stars===1?t('Finish above HK$0 to win. Ask for a preview on every flight.','總利潤高於 HK$0 就能勝出，每一班都可先查看盈虧。','总利润高于 HK$0 就能获胜，每一班都能先查看盈亏。'):
        q.stars===2?t('For three stars, pick the better fare five times.','五次都選對票價就有三星。','五次都选对票价就有三星。'):'';
      const raceTip=()=>{
        const gold=q.rows.find(r=>r.peak===g.rush),n=gold.i+1;
        const result=q.won?t('You beat Kite Air by '+money(q.lead)+'.','你領先飛鳶航空 '+money(q.lead)+'。','你领先飞鸢航空 '+money(q.lead)+'。'):
          t('Beat '+money(q.target)+' to win.','超越 '+money(q.target)+' 才能勝出。','超过 '+money(q.target)+' 才能获胜。');
        if(gold.fare!==g.rush)return result+t(' On flight '+n+', '+firstName(gold.guest)+' had a sponsor. Two rush tickets would earn HK$900.',
          '第 '+n+' 班的'+firstName(gold.guest)+'有人代付，兩張特急票能賺 HK$900。','第 '+n+' 班的'+firstName(gold.guest)+'有人代付，两张特急票能赚 HK$900。');
        if(!q.missed)return result+t(' Every fare was right, including Rush on flight '+n+'.','五班都選對，包括第 '+n+' 班的特急票。','五班都选对了，包括第 '+n+' 班的特急票。');
        const r=q.rows.find(r=>r.missed);
        return result+t(' Review flight '+(r.i+1)+'. A fare of '+money(r.peak)+' earns '+money(r.missed)+' more.',
          '重看第 '+(r.i+1)+' 班，定價 '+money(r.peak)+' 可多賺 '+money(r.missed)+'。','回看第 '+(r.i+1)+' 班，定价 '+money(r.peak)+' 可多赚 '+money(r.missed)+'。');
      };
      const review=s.original?t('Your previous score is safe. Now race Kite Air with a single rush fare.','舊成績已保留。現在試用一次特急票，挑戰飛鳶航空。','旧成绩已保留。现在试用一次特急票，挑战飞鸢航空。'):
        racing()?raceTip():q.missed?tip+t(' Review a flight to find the extra '+money(q.missed)+'.','逐班比較，看看如何多賺 '+money(q.missed)+'。','逐班比较，看看如何多赚 '+money(q.missed)+'。'):
        t('Every fare was the best for its passengers. Open any flight to see why.','每一班都選對票價！選擇航班查看原因。','每一班都选对票价！选择航班查看原因。');
      return `<div class="ps-final"><h3 id="ps-head" tabindex="-1">${label}</h3>${stars(q.stars)}</div>
        <div class="ps-best"><span>${t('Best fares chosen','最佳票價','最佳票价')} <b>${q.hits}/5</b></span><span>${t('Personal best','個人最佳','个人最佳')} <b>${money(best)}</b></span></div>
        <div class="ps-tickets">${list}</div>
        <p class="ps-review">${review}</p>
        <div class="ps-pair">${btn('again',icon('replay',16)+(s.original?raceName():replayName()))}${btn('switch',rematch+icon('arrow',17),'ps-main')}</div>
        <p class="ps-twist">${s.edition?t('Return to the original five stories.','重玩最初的五個故事。','重玩最初的五个故事。'):t('What if? Same people, different plans.','如果情況有變，同一批乘客會如何選擇？','如果情况有变，同一批乘客会如何选择？')}</p>
        ${btn('return',icon('plane',17)+bridge+icon('next',15),'ps-homebound')}`;
    }
    const lastCallCode=i=>AirportLastCall.classShifts[i];
    // One conversation at a time. The two versions deliberately keep the
    // names and locations while changing what saving time is worth today.
    const guest=k=>({
      mei:t('Chef Mei','美姐','美姐'),
      kai:t('Kai, photographer','攝影師阿啟','摄影师阿启'),
      kit:t('Kit, drummer','鼓手阿傑','鼓手阿杰'),
      wing:t('Wing, reporter','記者阿詠','记者阿咏'),
      lin:t('Lin, interpreter','傳譯員阿琳','口译员阿琳'),
      yan:t('Yan, designer','設計師阿恩','设计师阿恩')
    }[k]);
    const firstName=k=>({mei:t('Mei','美姐'),kai:t('Kai','阿啟','阿启'),kit:t('Kit','阿傑','阿杰'),
      wing:t('Wing','阿詠','阿咏'),lin:t('Lin','阿琳'),yan:t('Yan','阿恩')}[k]);
    const face=k=>Portrait(({mei:'ready0',kai:'ready1',wing:'ready2',kit:'guest1',lin:'guest2',yan:'guest0'})[k]);
    function clue(v) {
      const alt=v.edition===1;
      if(g.race(v)){
        if(v.event==='meeting'&&!alt)return t('Yan’s client covers the rush fare.','客戶願意為阿恩支付特急票價。','客户愿意为阿恩支付特急票价。');
        if(v.event==='exhibition'&&alt)return t('The gallery will pay extra for the prints.','畫廊願意加錢讓相片趕及送到。','画廊愿意加钱让照片及时送到。');
        if(v.event==='breakdown'&&!alt)return t('Wing is in a hurry but pays her own way.','阿詠趕時間，但要自付車費。','阿咏赶时间，但要自付车费。');
        if(v.event==='shoot'&&alt)return t('Kai pays for the sunrise shoot himself.','阿啟要自費趕去拍日出。','阿启要自费赶去拍日出。');
      }
      switch(v.event) {
        case 'opening':return alt?
          t('With an extra day, Mei can take the bus.','開張延遲一天，美姐可以坐巴士。','开业推迟一天，美姐可以坐大巴。'):
          t('The traffic jam puts opening night at risk.','大橋塞車，美姐怕趕不及開張。','大桥堵车，美姐怕赶不上开业。');
        case 'festival':return alt?
          t('Even a free coach is no use if Kit misses the parade.','免費專車也趕不及巡遊，阿傑寧願多付。','免费大巴也赶不上巡游，阿杰愿意多付。'):
          t('With the buses full, Kit is paying to get there on time.','巴士已滿座，阿傑願意多付，準時到場。','大巴已满座，阿杰愿意多付，准时到场。');
        case 'weekday':return alt?
          t('The roads are clear, but Wing’s deadline is tighter.','雖然路面暢通，阿詠卻要提前直播。','虽然道路畅通，阿咏却要提前直播。'):
          t('A later interview gives Wing a cheaper option.','訪問推遲了，阿詠可以選較便宜的巴士。','采访推迟了，阿咏可以选更便宜的大巴。');
        case 'conference':return alt?
          t('The delay makes the free bus an option for Lin.','演講延遲，阿琳可以改乘免費專車。','演讲推迟，阿琳可以改乘免费大巴。'):
          t('Lin needs to arrive before the speaker starts.','阿琳要趕及在演講開始前到場。','阿琳需要在演讲开始前到场。');
        case 'concert':return alt?
          t('Mei has more time, but the last bus has gone.','雖然晚餐押後，美姐已錯過尾班車。','虽然晚餐推迟了，美姐已错过末班车。'):
          t('Mei risks losing the order in concert traffic.','演唱會引致塞車，美姐可能因此失去訂單。','演唱会导致堵车，美姐可能因此失去订单。');
        case 'shoot':return alt?
          t('If Kai misses sunrise, he loses the job.','錯過日出，阿啟就收不到報酬。','错过日出，阿启就拿不到报酬。'):
          t('Kai has time for the cheaper coach.','阿啟有時間乘搭較便宜的客車。','阿启有时间坐更便宜的大巴。');
        case 'meeting':return alt?
          t('A video call lets Yan wait for a cheaper ride.','阿恩可先視像開會，再搭便宜的客車。','阿恩可以先开视频会议，再坐便宜的大巴。'):
          t('The demo can’t start without Yan’s prototype.','客戶等着阿恩的樣板做示範。','客户等着阿恩的样品做演示。');
        case 'breakdown':return alt?
          t('The replacement coach takes Wing’s ticket.','阿詠可以用原來的車票上接駁車。','阿咏可以用原来的车票坐替换大巴。'):
          t('Waiting two hours would cost Wing the interview.','等兩小時，阿詠就趕不及做訪問。','等两小时，阿咏就赶不上采访。');
        case 'holiday':return alt?
          t('Kit can ride with the band for free.','阿傑可以免費乘搭樂隊的車。','阿杰可以免费搭乐队的车。'):
          t('Kit can get to rehearsal on a half-price coach.','阿傑坐半價客車也趕得及綵排。','阿杰坐半价大巴也赶得上彩排。');
        case 'exhibition':return alt?
          t('The gallery can’t open without Kai’s prints.','阿啟要在開幕前送到相片。','阿启要在开幕前送到照片。'):
          t('The photos are already up. Kai can arrive later.','相片已掛好，阿啟可以遲一點到。','照片已挂好，阿启可以晚一点到。');
      }
    }
    function conversation(v) {
      const second=v.edition===1;
      const scene=(title,where,voice,yes,no)=>({title,where,voice,reaction:v.booked?yes:no});
      if(g.race(v)){
        if(v.event==='meeting'&&!second)return scene(
          t('The prototype','唯一的樣辦','唯一的样机'),
          t('Yan has the only prototype. The client moved the demo forward.','客戶把示範提前了。唯一的樣辦在阿恩手上。','客户把演示提前了。唯一的样机在阿恩手上。'),
          t('The coach is too slow. My client will even cover a rush ticket.','客車太慢了。就算買特急票，客戶也肯付錢。','大巴太慢了。就算买特急票，客户也愿意付钱。'),
          t('We made it! The client just placed an order.','趕上了！客戶剛下了訂單。','赶上了！客户刚下了订单。'));
        if(v.event==='breakdown'&&!second)return scene(
          t('Coach breakdown','客車故障','大巴故障'),
          t('Wing’s coach broke down. The next one arrives after the live interview.','阿詠的客車壞了。下一班到站時，直播訪問已經結束。','阿咏的大巴坏了。下一班到站时，直播采访已经结束。'),
          t('I’ll pay extra to get there, but the paper won’t cover a rush ticket.','我願意多付一點，但報社不會報銷特急票。','我愿意多付一点，但报社不给报销特急票。'),
          t('I’m on my way. Keep the interview slot open!','我出發了。記得留住訪問時段！','我出发了。记得留好采访时段！'),
          t('That’s over my limit. I’ll have to interview by phone.','超出預算了，只好改用電話訪問。','超出预算了，只好改成电话采访。'));
        if(v.event==='shoot'&&second)return scene(
          t('First light','第一道晨光','第一缕晨光'),
          t('Kai’s shoot moved to sunrise. The first coach arrives too late.','阿啟改在日出拍攝，首班客車也趕不及。','阿启改在日出拍摄，首班大巴也赶不上。'),
          t('I’ll stretch my budget for this shot. A rush ticket would eat my whole fee.','拍到這張相片值得多付一點，但買特急票就白做了。','拍到这张照片值得多付一点，但买特急票就白干了。'),
          t('The sun’s just coming up. I’ve got the shot!','太陽剛升起，拍到了！','太阳刚升起，拍到了！'),
          t('Too much for me. I’ll try for sunset instead.','太貴了，我試試改拍日落吧。','太贵了，我试试改拍日落吧。'));
        if(v.event==='exhibition'&&second)return scene(
          t('Opening bell','攝影展開幕','摄影展开幕'),
          t('The gallery opens in an hour. Kai still has all the prints.','畫廊一小時後就開幕，所有相片仍在阿啟手上。','画廊一小时后就开幕，所有照片还在阿启手上。'),
          t('The gallery is paying. They said to take the rush fare if I need it.','畫廊付錢，叫我有需要就買特急票。','画廊付钱，让我有需要就买特急票。'),
          t('The prints are on the wall. Open the doors!','作品掛好了，開門吧！','作品挂好了，开门吧！'));
      }
      switch(v.event){
        case 'opening': {
          const title=t('The grand opening','餐廳開張','餐厅开张');
          return second?scene(title,
            t('Traffic on the bridge has cleared. Mei’s opening is now tomorrow.','大橋交通回復暢順，餐廳改為明天開張。','大桥交通恢复畅通，餐厅改到明天开张。'),
            t('My cooks have finished the prep. I can take the bus and save on travel.','廚房已經備好材料。我可以乘巴士，省點車費。','厨房已经备好食材了。我可以坐巴士，省点路费。'),
            t('That leaves enough for fresh flowers for every table.','還有錢給每張餐桌添一束鮮花！','还有钱给每张餐桌添一束鲜花！'),
            t('I’ll take the bus. Fresh flowers come first today.','我乘巴士好了，今天要先買鮮花。','我坐巴士吧，今天要先买鲜花。')):
          scene(title,
            t('Mei opens her restaurant in Macau tonight. Traffic on the bridge is at a standstill.','美姐的澳門餐廳今晚開張，大橋卻大塞車。','美姐的澳门餐厅今晚开张，大桥却堵车了。'),
            t('My kitchen team is waiting. If I’m late, we may have to cancel opening night!','廚房一班人都在等我。趕不及的話，今晚可能開不了門！','厨房的人都在等我。来不及的话，今晚可能开不了门！'),
            t('I’ll be there for the first order. Time to put the soup on!','趕得上第一張單了。可以開火煲湯！','赶得上第一单了。可以开火煲汤了！'));
        }
        case 'festival': {
          const title=t('Festival crowds','節慶人潮','节庆人潮');
          return second?scene(title,
            t('A free festival coach leaves in an hour. The parade now starts early.','免費節慶專車一小時後開出，巡遊卻提早開始。','免费节庆专车一小时后发车，巡游却提前开始。'),
            t('The coach costs nothing, but I lead the parade. They can’t march without a beat!','專車雖然免費，但我負責帶隊。少了鼓聲，怎樣起步？','专车虽然免费，但我负责领队。没有鼓声，怎么起步？'),
            t('Just in time for the first drum roll!','剛好趕得上擊鼓開場！','刚好赶得上击鼓开场！')):
          scene(title,
            t('Festival visitors have filled the next two buses to Macau.','前往澳門的旅客擠滿了接下來兩班巴士。','前往澳门的游客挤满了接下来两班巴士。'),
            t('The lion dancers are ready. They need me on the drums before the parade starts.','醒獅隊已準備好，就等我趕到打鼓開場！','舞狮队已准备好，就等我赶到打鼓开场！'),
            t('I can hear the cymbals already. Let’s go!','已聽到鈸聲，出發吧！','已经听到铙钹声了，出发吧！'));
        }
        case 'weekday': {
          const title=t('A quiet weekday','平靜的平日','平静的工作日');
          return second?scene(title,
            t('The roads are clear, but a breaking story has moved Wing’s deadline forward.','路面暢通，突發新聞卻令阿詠要提早交稿。','道路畅通，但突发新闻让阿咏要提前交稿。'),
            t('My editor wants a live report in an hour. Even the next bus won’t get me there in time.','編輯要我一小時後在現場直播。乘下一班巴士也趕不及。','编辑要我一小时后在现场直播。坐下一班巴士也来不及。'),
            t('I’ve got time to set up the camera. We’re going live!','還有時間架好攝影機。準備直播！','还有时间架好摄像机。准备直播！')):
          scene(title,
            t('The bridge is clear. Wing’s interview has moved to late afternoon.','大橋暢通，阿詠的訪問改到黃昏才開始。','大桥畅通，阿咏的采访改到傍晚才开始。'),
            t('There’s a bus leaving soon. I’d fly if it fits the paper’s travel budget.','巴士快開了。報社的交通津貼夠，我才乘搭空中的士。','巴士快开了。报社的差旅费够，我才坐空中出租车。'),
            t('The paper will cover that. I can fit in another interview!','這個價錢可以報銷，還能多做一個訪問！','这个价钱可以报销，还能多做一次采访！'),
            t('That’s over my allowance. I’ll take the bus.','超出津貼了，我乘巴士吧。','超出预算了，我坐巴士吧。'));
        }
        case 'conference': {
          const title=t('International conference','國際會議','国际会议');
          return second?scene(title,
            t('The keynote speaker is delayed. A free conference bus still has seats.','主講嘉賓會遲到，免費大會專車還有空位。','主讲嘉宾会晚到，免费大会专车还有空位。'),
            t('I can prepare on the bus. A quicker trip would be nice if I can afford it.','我可以在專車上準備，價錢合適才飛過去吧。','我可以在专车上准备，价钱合适才飞过去吧。'),
            t('Good, I can test the headsets before the talk.','好，可以在演講前試試耳機。','好，可以在演讲前试试耳机。'),
            t('I’ll use the conference bus and read my notes.','我還是乘大會專車，順道看講稿。','我还是坐大会专车，顺便看看讲稿。')):
          scene(title,
            t('A keynote has moved up the programme. The shuttle will arrive after it starts.','主題演講提前，接駁車到達時演講已經開始。','主题演讲提前，接驳车到达时演讲已经开始。'),
            t('The delegates need my translation from the first word. I can’t miss this flight.','代表們由第一句就需要我傳譯。這一班非搭不可！','代表们从第一句就需要我翻译。这一班非坐不可！'),
            t('I’ll be in the booth before the speaker takes the stage.','講者上台前，我就能到傳譯室了。','讲者上台前，我就能到同传室了。'));
        }
        case 'concert': {
          const title=t('Concert night','演唱會之夜','演唱会之夜');
          return second?scene(title,
            t('The band now wants dinner after the encore, but the last staff bus has left.','樂隊改在安歌後才用膳，但最後一班員工巴士已開走。','乐队改在返场后才用餐，但最后一班员工巴士已开走。'),
            t('I’ve got more time but no ride. If I miss dinner service, I’ll have to refund the whole band.','時間多了，卻沒有車。趕不及晚餐，我要退錢給整隊樂隊。','时间多了，却没有车。赶不上晚餐，我得给整支乐队退款。'),
            t('That saved the booking. The band can have its encore!','保住訂單了！樂隊可以放心安歌。','保住订单了！乐队可以放心返场。')):
          scene(title,
            t('Roads are busy with concert traffic. Mei is catering for the band before the show.','演唱會令交通擠塞，美姐要在開場前為樂隊準備晚餐。','演唱会导致交通拥堵，美姐要在开场前给乐队准备晚餐。'),
            t('The band eats before soundcheck. If I’m late, I lose the order.','樂隊要在試音前吃飯。遲到就會失去這張訂單。','乐队要在试音前吃饭。迟到就会失去这张订单。'),
            t('Dinner is on. The only thing running late will be the encore!','晚餐有着落了，現在只怕安歌太長！','晚餐有着落了，现在只怕返场太长！'));
        }
        case 'shoot': {
          const title=t('The photo shoot','攝影工作','摄影任务');
          return second?scene(title,
            t('The shoot has moved to sunrise. The first coach arrives too late.','拍攝改到日出時分，首班客車也趕不及。','拍摄改到日出时分，首班大巴也赶不上。'),
            t('The light lasts minutes. Without this shot I won’t get paid.','晨光只得幾分鐘。拍不到這張相片就收不到錢。','晨光只有几分钟。拍不到这张照片就收不到钱。'),
            t('There’s the first light. I’ve got the shot!','第一道晨光來了，拍到了！','第一道晨光来了，拍到了！')):
          scene(title,
            t('Kai’s photo shoot in Shenzhen starts this afternoon. A cheaper coach still has seats.','阿啟下午才到深圳拍攝，較便宜的客車還有空位。','阿启下午才到深圳拍摄，更便宜的大巴还有空位。'),
            t('I’ve got hours. I’d love to fly, but I’m saving for a new lens.','時間還早。我也想飛過去，但正在儲錢買新鏡頭。','时间还早。我也想飞过去，但正在攒钱买新镜头。'),
            t('That’s within budget. I’ll have time to scout the location.','沒有超出預算，還可以提早去看場地。','没有超出预算，还可以提前去看场地。'),
            t('I’m taking the coach. One step closer to that lens!','我乘客車吧。離買到新鏡頭又近一步！','我坐大巴吧。离买到新镜头又近一步！'));
        }
        case 'meeting': {
          const title=t('An urgent meeting','緊急會議','紧急会议');
          return second?scene(title,
            t('Yan’s client can join by video. The design team will meet in person later.','客戶可以視像開會，設計團隊稍後才見面。','客户可以视频开会，设计团队晚些时候才见面。'),
            t('I can present online from here. No need to spend extra just to get there early.','我可以先在這裏網上簡報，不必為了早到而多付錢。','我可以先在这里线上汇报，不必为了早到多花钱。'),
            t('That fits the project budget. I’ll go in person.','符合項目預算，我親身去吧。','符合项目预算，我亲自去吧。'),
            t('I’ll present online and catch the next coach.','我先上網做簡報，再乘下一班客車。','我先在线上汇报，再坐下一班大巴。')):
          scene(title,
            t('A client has brought a meeting forward. Yan has the only working prototype.','客戶把會議提前了。唯一能運作的樣辦在阿恩手上。','客户把会议提前了。唯一能运行的样机在阿恩手上。'),
            t('If I miss the demo, my team could lose the contract. The coach won’t make it.','錯過示範，我們就可能失去合約。乘客車趕不及了。','错过演示，我们就可能失去合同。坐大巴赶不及了。'),
            t('The client will get to try it after all!','客戶終於可以親手試用了！','客户终于可以亲手试用了！'));
        }
        case 'breakdown': {
          const title=t('Coach breakdown','客車故障','大巴故障');
          return second?scene(title,
            t('The coach broke down, but a replacement is already pulling in.','客車雖然壞了，後備車卻已經到站。','大巴虽然坏了，备用车却已经到站。'),
            t('They’ll honour my ticket. I might fly, but only if the paper covers it.','原來的車票仍然有效。報社肯報銷，我才考慮飛過去。','原来的车票仍然有效。报社能报销，我才考虑飞过去。'),
            t('Approved! I’ll get a few extra photos for the story.','批了！還有時間多拍幾張新聞相片。','批了！还有时间多拍几张新闻照片。'),
            t('That’s over budget. My replacement coach is here.','超出預算了。我的後備車到了。','超出预算了。我的备用车到了。')):
          scene(title,
            t('Wing’s coach has broken down. The replacement is two hours away.','阿詠的客車壞了，要等兩小時才有後備車。','阿咏的大巴坏了，要等两小时才有备用车。'),
            t('I promised my editor a live interview. Waiting here would cost me the story.','我答應了編輯要做現場訪問。再等就會錯過這宗新聞。','我答应了编辑要做现场采访。再等就会错过这条新闻。'),
            t('I’m on my way. Keep the interview slot open!','我出發了。記得留住訪問時段！','我出发了。记得留好采访时段！'));
        }
        case 'holiday': {
          const title=t('Holiday discounts','假期優惠','假期优惠');
          return second?scene(title,
            t('The coach discount has ended. Kit’s band has a spare seat in its van.','客車優惠結束了，樂隊的客貨車還有一個空位。','大巴优惠结束了，乐队的面包车还有一个空位。'),
            t('I can ride with the band for free. I’d only fly for a good deal.','跟樂隊的車不用付錢。票價划算，我才飛過去。','搭乐队的车不用付钱。票价划算，我才飞过去。'),
            t('A good deal and time for a nap before rehearsal!','價錢划算，綵排前還能睡一會！','价钱划算，彩排前还能睡一会儿！'),
            t('I’ll ride with the others and help load the drums.','我跟大家一起走，還能幫忙搬鼓。','我跟大家一起走，还能帮忙搬鼓。')):
          scene(title,
            t('Coaches are offering half-price seats for the holiday. Rehearsal is hours away.','假期客車車票半價，距離綵排還有幾小時。','假期大巴车票半价，距离彩排还有几小时。'),
            t('My band pays its own way. A cheaper ticket leaves more for new drumsticks.','樂隊要自付旅費。車費省一點就有錢買新鼓棍。','乐队要自付旅费。路费省一点就有钱买新鼓槌。'),
            t('Deal! I can still afford the drumsticks.','成交！還有錢買鼓棍。','成交！还有钱买鼓槌。'),
            t('I’ll take the holiday deal on the coach instead.','我還是用假期優惠乘客車吧。','我还是用假期优惠坐大巴吧。'));
        }
        case 'exhibition': {
          const title=t('Exhibition opening','攝影展開幕','摄影展开幕');
          return second?scene(title,
            t('The gallery needs Kai’s photos before the first guests walk in. The prints are still with him.','畫廊要在賓客入場前掛好相片，作品還在阿啟手上。','画廊要在来宾入场前挂好照片，作品还在阿启手上。'),
            t('No prints, no exhibition. I have to beat the opening bell.','沒有相片就辦不成展覽。我一定要在開幕前到！','没有照片就办不成展览。我一定要在开幕前到！'),
            t('The prints are on the wall. Open the doors!','作品掛好了，開門吧！','作品挂好了，开门吧！')):
          scene(title,
            t('Kai’s photos are already on display. The gallery is staying open late for the launch.','阿啟的作品已經掛好，畫廊開幕當晚延長開放時間。','阿启的作品已经挂好，画廊开幕当晚延长开放时间。'),
            t('The coach gets me there before my talk. I’d rather save my money for more prints.','乘客車也能趕上分享會。我想省下錢多印幾張相片。','坐大巴也能赶上分享会。我想省下钱多印几张照片。'),
            t('I can get there early and still pay for the prints!','可以早點到，又有錢印相片！','可以早点到，又有钱印照片！'),
            t('I’ll take the coach and order another set of prints.','我乘客車，再加印一套相片吧。','我坐大巴，再加印一套照片吧。'));
        }
      }
    }
    // The flight is a replayable illustration. Only an explicit fare can
    // affect the cash register. A replay never advances the next story.
    let movie=null, elapsed=0, running=false, frameId=0, lastFrame=0;
    function flightLabel(phase) {
      switch(phase) {
        case 'boardingNow':return t('Boarding','登機中','登机中');
        case 'liftOff':return t('Takeoff','起飛','起飞');
        case 'cruise':return t('In flight','飛行中','飞行中');
        case 'landing':return t('Landing','降落中');
        case 'disembarking':return t('Arriving','抵達','抵达');
        default:return t('Landed','已降落');
      }
    }
    function paintFilm() {
      if(!current||windowPanel.hidden||!movie)return;
      const ready=s.phase==='choose';
      const {frame,minute,pose,progress}=movie.sample(elapsed);
      if(ready) {
        frame.phase='parked';
        frame.walkers=[];
        frame.boarding=false;
      }
      windowPanel.dataset.paused=String(!running);
      drawWindow(frame,minute,s.route,text(frame.position>.5?s.route:'HKG'),pose);
      $('bar').style.transform='scaleX('+progress+')';
      const state=ready?t('At the gate','候機中','候机中'):flightLabel(frame.phase);
      set('ps-direction',text('HKG')+' → '+text(s.route));
      set('ps-flight-state',state);
      const b=$('play');
      b.hidden=ready;
      if(ready)return;
      const ended=progress===1;
      const label=running?t('Pause flight','暫停航班','暂停航班'):ended?t('Replay flight','重播航班'):t('Resume flight','繼續飛行','继续飞行');
      if(b.getAttribute('aria-label')!==label){
        b.setAttribute('aria-label',label);
        b.innerHTML=icon(running?'pause':ended?'replay':'play',17)+'<span>'+(
          running?t('Pause','暫停','暂停'):ended?t('Replay','重播'):t('Resume','繼續','继续'))+'</span>';
      }
    }
    function stopFilm(paint=false) {
      cancelAnimationFrame(frameId);
      frameId=lastFrame=0;running=false;
      if(paint)paintFilm();
    }
    function tick(now) {
      frameId=0;
      if(!current||!running||document.hidden||popup.open){stopFilm(true);return}
      const dt=typeof FlightQuality==='undefined'?33:FlightQuality.interval;
      if(!lastFrame||now-lastFrame>=Math.max(15,dt-1)){
        if(lastFrame)elapsed+=Math.min(110,now-lastFrame);
        lastFrame=now;
        if(elapsed>=movie.duration){stopFilm();elapsed=movie.duration}
        paintFilm();
      }
      if(running)frameId=requestAnimationFrame(tick);
    }
    function playFilm() {
      stopFilm();
      if(!current||!movie||s.phase==='choose'||document.hidden||popup.open)return;
      if(elapsed>=movie.duration)elapsed=0;
      running=true;paintFilm();
      frameId=requestAnimationFrame(tick);
    }
    function filmFor(q,play) {
      stopFilm();
      const ready=s.phase==='choose';
      const row=ready?g.ticket(s.route,s.edition,g.turn(s),800):q.rows.at(-1);
      movie=pricingFilm(row,AirportFlightWindow,AirportMarketMap);
      elapsed=ready?0:movie.duration;
      if(play&&!motion.matches&&!document.hidden)playFilm();
      else paintFilm();
    }
    function panels(kind,i) {
      const p=copy=>'<p>'+copy+'</p>';
      const h=title=>'<h4>'+title+'</h4>';
      const back=()=>mainBtn('close',t('Got it','知道了'));
      if(kind==='ticket') {
        const row=g.score(s).rows[i],c=conversation(row);
        const rival=row.rival?p(t('Kite Air charged '+money(row.rival.fare)+' and earned '+money(row.rival.profit)+'.',
          '飛鳶航空定價 '+money(row.rival.fare)+'，賺了 '+money(row.rival.profit)+'。','飞鸢航空定价 '+money(row.rival.fare)+'，赚了 '+money(row.rival.profit)+'。')):'';
        return [c.title,p(c.where)+speech(row,c.voice)+p(quote(budget(row)))+comparison(row)+
          p(money(row.revenue)+' − '+money(row.cost)+' = '+balance(row.profit))+rival+resultLine(row)+back()];
      }
      if(kind==='cost') {
        const card=route=>{
          const v=g.scenario(route,0,0);
          return `<div class="ps-math"><h4>${text(route)}<span>${t(v.flight+' min each way','單程 '+v.flight+' 分鐘','单程 '+v.flight+' 分钟')}</span></h4>
            <p>${t('Out and back','來回兩程','往返两程')} <b>${money(v.legCost)} × 2 = ${money(v.cost)}</b></p>
            <p>${t('Two HK$800 tickets','兩張 HK$800 的票','两张 HK$800 的票')} <b>${money(1600)} − ${money(v.cost)} = ${balance(1600-v.cost)}</b></p></div>`;
        };
        return [t('Why do the routes differ?','為甚麼兩條航線不同？','为什么两条航线不同？'),
          p(t('In this game, the longer Macau flight costs more to run. The aircraft returns empty, so the two outbound tickets must pay for both legs.',
            '遊戲設定澳門航程較長，營運成本較高。飛機回程不載客，要靠去程兩張票支付來回兩程的成本。',
            '游戏中澳门航程较长，运营成本较高。飞机空机返回，要靠去程的两张票支付往返两程的成本。'))+card('MFM')+card('SZX')+
          h(t('What makes someone pay more?','甚麼情況下乘客願意多付？','什么情况下乘客愿意多付？'))+
          p(t('A deadline or a full coach can make a few minutes valuable. With time to spare and a cheap alternative, the same traveller might walk away. Look for the clue in each story.',
            '限時抵達或客車滿座時，節省幾分鐘也很重要。時間充裕又有便宜的選擇時，同一位乘客可能不買機票。留意每個故事的線索。',
            '赶时间或大巴满座时，节省几分钟也很重要。时间充裕又有便宜的选择时，同一位乘客可能不买机票。留意每个故事的线索。'))+back()];
      }
      if(kind==='source')return [t('Map credits','地圖鳴謝','地图鸣谢'),'<div id="ps-credits"></div>'+p(accurate())];
      if(kind==='reset')return [t('Restart these five flights?','重新開始這五班機？','重新开始这五班航班？'),
        p(t('This replaces the current '+text(s.route)+' run. Your personal best and all other games stay saved.',
          '這會取代目前的'+text(s.route)+'進度。個人最佳成績和其他遊戲的紀錄會保留。','这会替换当前的'+text(s.route)+'进度。个人最佳成绩和其他游戏的记录会保留。'))+
        btn('close',t('Keep playing','繼續遊戲','继续游戏'),'ps-main')+btn('restart',s.original?raceName():t('Restart','重新開始','重新开始'))];
      if(kind==='homebound')return [lastName(),
        p(t('Your pricing score is saved separately. In Last Call, bring passengers back to Hong Kong and compete with Kite Air.',
          '定價成績會獨立記錄。在「最後召集」中，你要接載乘客回港，挑戰飛鳶航空。','定价成绩会单独记录。在“最后登机”中，你要接载乘客回港，挑战飞鸢航空。'))+
        p(t('You already have a Last Call game. Resume it or open the return story for '+firstName(s.route==='MFM'?'mei':'kai')+'.',
          '你已有一局「最後召集」。可以繼續，或開啟'+firstName(s.route==='MFM'?'mei':'kai')+'的回港故事。',
          '你已有一局“最后登机”。可以继续，或打开'+firstName(s.route==='MFM'?'mei':'kai')+'的回港故事。'))+
        mainBtn('resumeLast',t('Resume my game','繼續原來的一局','继续原来的一局'))+
        btn('startLast',t('Open the return story','開啟回港故事','打开回港故事'))];
      const instructions=macau()?p(t('Mei is opening a restaurant. Help guests reach Macau. Ask about the budget on every flight to preview both profits. A busy day can cover a quiet one.',
        '美姐的餐廳要開張了，幫乘客飛到澳門。每班都可查看預算和兩種票價的盈虧，旺日的利潤能補貼淡日。','美姐的餐厅要开张了，帮乘客飞到澳门。每班都能查看预算和两种票价的盈亏，旺日的利润能补贴淡日。'))+
        p(t('Once per game you can fix a weaker fare before moving on. It replaces that sale. No extra flight or charge.',
          '每局可免費改價一次。在下一班出發前更改較差的票價，只計新結果，不會多飛或多收錢。','每局可免费改价一次。在下一班出发前更改较差的票价，只计新结果，不会多飞或多收费。')):
        racing()?p(t('Kite Air earned HK$900 on these same five flights. Race its recorded results. A tie earns one star. You can ask about one budget and every sale is final.',
          '飛鳶航空在相同五班機賺了 HK$900。挑戰它的逐班紀錄，平手只得一星。每局只能問一次預算，售票後不能更改。','飞鸢航空在相同五班航班赚了 HK$900。挑战它的每班记录，平手只得一星。每局只能问一次预算，售票后不能更改。'))+
        h(t('One rush fare','一次特急票','一次特急票'))+
        p(t('A company guarantees the first seat and allows one HK$1,200 rush fare per game. Look for a second passenger whose client will pay too. Two rush tickets earn HK$900. One loses HK$300.',
          '公司包買第一個座位，每局只接受一次 HK$1,200 的特急票價。留意哪位乘客也有客戶代付。賣兩張賺 HK$900，只賣一張則虧 HK$300。','公司包下第一个座位，每局只接受一次 HK$1,200 的特急票价。留意哪位乘客也有客户代付。卖两张赚 HK$900，只卖一张则亏 HK$300。')):
        p(t('Finish your saved game with the original two fares and one budget question. Replay or restart to race Kite Air.',
          '這局沿用原來的兩種票價，可問一次預算。重玩或重新開始即可挑戰飛鳶航空。','这局沿用原来的两种票价，可问一次预算。重玩或重新开始即可挑战飞鸢航空。'));
      const secondStar=racing()?t('Beat HK$900 in total profit.','總利潤超越 HK$900。','总利润超过 HK$900。'):t('Make a total profit above HK$0.','總利潤高於 HK$0。','总利润高于 HK$0。');
      const thirdStar=racing()?t('Earn HK$1,700 with five perfect prices.','五次定價全中，賺 HK$1,700。','五次定价全中，赚 HK$1,700。'):
        t('Pick the more profitable fare in every round, even when both lose money.','每回合都選較好的票價。兩者都虧本時，選虧得較少的。','每回合都选更好的票价。两者都亏本时，选亏得更少的。');
      return [t('How to play','玩法說明','玩法说明'),
        p(t('You run five flights from Hong Kong. Each has two seats. Set one fare for both. One traveller always buys. The person speaking decides whether to take seat two.',
          '經營五班由香港出發的航班。每班兩個座位，票價相同。一人必買，另一人會否買票？從說話中找線索。',
          '经营五班从香港出发的航班。每班两个座位，票价相同。一人一定买，另一人会不会买票？从对话中找线索。'))+
        instructions+
        h(t('Earn a star for each goal','每達成一個目標可得一星','每完成一个目标可得一星'))+
        `<ul>${[t('Finish all five flights.','完成五班機。','完成五班航班。'),secondStar,thirdStar].map(line=>'<li>'+icon('star',17,'ps-got')+'<span>'+line+'</span></li>').join('')}</ul>`+
        p(t('The same story always has the same buyers. Finish the game to try the “What if?” version with new clues.',
          '重玩相同故事，乘客的預算不變。完成後可試玩「如果情況有變」，找出新線索。','重玩相同故事，乘客的预算不变。完成后可试玩“如果情况有变”，找出新线索。'))+
        mainBtn('cost',t('Compare route costs','比較航線成本','比较航线成本'))+
        (s.fares.length||s.asked!==null?btn('reset',t('Restart this game','重新開始這一局','重新开始这一局')):'')];
    }
    let opener=null;
    function closePopup(resume=true) {
      const shouldResume=resumeMovie&&resume;
      panelKind='';resumeMovie=false;
      if(popup.open)popup.close();
      if(resume&&current&&opener?.isConnected)focusOn(opener);
      opener=null;
      if(shouldResume&&current)playFilm();
    }
    function openPopup(kind,i=0) {
      if(!popup.open){resumeMovie=running;stopFilm(true)}
      panelKind=kind;panelRound=i;
      const [title,body]=panels(kind,i);
      popup.innerHTML=`<div class="ps-pop-top"><h3 id="ps-dialog-title" tabindex="-1">${title}</h3>${btn('close',icon('close',18),'ps-x','aria-label="'+t('Close','關閉','关闭')+'"')}</div>
        <div class="ps-content">${body}</div>`;
      if(kind==='source') {
        map.update({lang:locale.lang,minute:0,legs:[],previewRoute:s.route});
        for(const p of root.querySelectorAll('.amm-credits p'))$('credits').append(p.cloneNode(true));
      }
      if(!popup.open)popup.showModal();
      popup.scrollTop=0;
      $('dialog-title').focus({preventScroll:true});
    }
    function focusOn(target,top=false) {
      if(!target||!current)return;
      target.focus({preventScroll:true});
      if(top)window.scrollTo({left:0,top:0,behavior:'instant'});
      const a=target.getBoundingClientRect();
      if(a.bottom>innerHeight||a.top<0)target.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    // On the smallest phones the masthead, map and both prices can be
    // taller than a screen. Move by one whole row, keeping the clue in view.
    function fitTurn() {
      if(!current||popup.open||s.phase==='done'||innerHeight>960)return;
      const edge=$('card').querySelector('.ps-fares,[data-act="next"]');
      if(!edge||edge.getBoundingClientRect().bottom<=innerHeight-3)return;
      const at=n=>n.getBoundingClientRect().top+scrollY;
      const extra=edge.getBoundingClientRect().bottom+scrollY+5-innerHeight;
      const title=at(el.querySelector('.ps-top'))-5;
      const scene=at($('scene'));
      const progress=el.querySelector('.ps-progress');
      // In landscape the progress label shares the navigation row. In
      // portrait keep the scene controls and a full row of seats in view.
      const limit=progress.offsetHeight?Math.min(scene+Math.max(0,$('scene').clientHeight-88),at(progress)-4):Math.max(0,scene-44);
      if(limit<=scrollY)return;
      const y=extra<=title?title:Math.min(limit,Math.max(scene,extra));
      if(y>scrollY)window.scrollTo({top:Math.floor(y),behavior:'instant'});
    }
    function present(focus=false,resetFilm=true,autoplay=false) {
      const q=g.score(s);
      const v=s.phase==='choose'?g.scenario(s.route,s.edition,g.turn(s),!!s.original):q.rows.at(-1);
      el.dataset.phase=s.phase;el.dataset.route=s.route;
      el.dataset.level=macau()?'easy':racing()?'hard':'saved';
      mast(q,v);
      const c=conversation(v);
      $('card').innerHTML=s.phase==='choose'?choose(q,v,c):s.phase==='receipt'?receipt(q,v,c):finishCard(q);
      if(s.original&&s.phase!=='done')$('card').insertAdjacentHTML('beforeend',btn('reset',raceName()+icon('arrow',16),'ps-upgrade'));
      $('transfer')?.remove();
      if(s.phase==='done'){
        const next=s.route==='MFM'?'SZX':'MFM';
        $('score').insertAdjacentHTML('afterend',`<div id="ps-transfer"><p>${challenge()}</p>${btn('route',text(next)+' · '+statusText(next)+icon('next',15))}</div>`);
      }
      if(resetFilm)filmFor(q,autoplay);else paintFilm();
      if(focus){
        focusOn($('head'),true);
        fitTurn();
        const msg=s.phase==='done'?t(q.stars+' of 3 stars','取得 '+q.stars+' 星'):round(v.i);
        $('live').textContent=[msg,$('head').textContent,s.phase==='choose'?c.where:peopleWord()+' '+q.sold,
          s.phase==='choose'?'':totalWord()+' '+money(q.profit),racing()?kiteName()+' '+money(q.rival)+' · '+leadText(q):''].filter(Boolean).join(' · ');
      }
    }
    function rememberTurn(next) {
      if(!next)return;
      s=next;
      const b=books[s.route]=g.store(books[s.route],s);
      stored=remember(key(s.route),b);
      unsavedStories[s.route]=!stored;
    }
    function restart(edition) {
      closePopup(false);
      rememberTurn(g.start(s.route,edition));
      present(true);
    }
    function homeCode(){return lastCallCode(s.route==='MFM'?0:2)}
    el.addEventListener('click',e=>{
      const b=e.target.closest('button[data-act]');
      if(!current||!b||!el.contains(b)||b.disabled||(popup.open&&!popup.contains(b)))return;
      const act=b.dataset.act;
      // A second click on the freshly replaced button must not dispatch
      // the next flight. Keyboard activation has a zero click count.
      if(e.detail>1&&['next','again','switch','fare','restart','fix'].includes(act))return;
      if(!popup.open&&['ticket','help','cost','source','reset','return'].includes(act))opener=b;
      if(act==='close')return closePopup();
      if(act==='help'||act==='cost'||act==='source'||act==='reset')return openPopup(act);
      if(act==='play')return running?stopFilm(true):playFilm();
      if(act==='restart'&&panelKind==='reset')return restart(s.edition);
      if(s.phase==='done') {
        if(act==='ticket')return openPopup('ticket',Number(b.dataset.round));
        if(act==='again')return restart(s.edition);
        if(act==='switch')return restart(1-s.edition);
        if(act==='route')return navigate(gamePage(s.route==='MFM'?'SZX':'MFM'));
        if(act==='return'&&lastCall.otherGame(homeCode()))return openPopup('homebound');
        if(act==='return'||act==='startLast')return navigate('last',homeCode());
        if(act==='resumeLast')return navigate('last');
        return;
      }
      const next=g.take(s,act==='fare'?Number(b.dataset.fare):act);
      if(!next)return;
      rememberTurn(next);
      if(act==='ask'){
        present(false,false);
        focusOn($('answer'));
        fitTurn();
        return;
      }
      present(true,s.phase!=='done',act==='fare'||act==='fix');
    });
    el.addEventListener('keydown',e=>{
      if(e.repeat&&(e.key==='Enter'||e.key===' ')&&e.target.closest('button[data-act]'))e.preventDefault();
    });
    popup.addEventListener('cancel',e=>{e.preventDefault();closePopup()});
    popup.addEventListener('click',e=>{
      if(e.target!==popup)return;
      const r=popup.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePopup();
    });
    function paused() {resumeMovie=false;stopFilm(true)}
    document.addEventListener('visibilitychange',()=>{if(current&&document.hidden)paused()});
    function show(route,focus) {
      s=books[route].active;
      stored=!unsavedStories[route];
      current=true;el.hidden=false;
      $('scene').prepend(windowPanel);windowPanel.hidden=false;
      present(focus);
      if(!focus&&s.phase==='receipt'&&!scrollY)fitTurn();
    }
    function leave() {
      current=false;
      closePopup(false);stopFilm();
      movie=null;el.hidden=true;
    }
    function reword() {
      present(false,false);
      if(popup.open)openPopup(panelKind,panelRound);
    }
    function rotate() {
      const target=document.activeElement;
      requestAnimationFrame(()=>{
        if(!current)return;
        paintFilm();
        if(!popup.open&&target===document.activeElement&&el.contains(target)){
          focusOn(target);
          if(target===$('head')||target===$('answer'))fitTurn();
        }
      });
    }
    function reduce() {
      if(motion.matches){
        resumeMovie=false;
        stopFilm();
        if(movie&&s.phase!=='choose')elapsed=movie.duration;
      }
      paintFilm();
    }
    return {show,leave,statusText,rotate,paused,reword,reduce,resize:paintFilm,hasDialog:()=>popup.open};
  }

  const lastCall=mountLastCall();
  const pricingStories=mountPriceStories();
  get('at-return').onclick=()=>navigate('last');
  function changeScreen(next, focus=true, storyCode) {
    if(screen==='last')lastCall.leave();
    if(cityRoute(screen))pricingStories.leave();
    const home=next==='home', exploring=next==='explore';
    if(!home)previousFocus=board.querySelector('[data-game="'+next+'"]');
    stopHangar();
    pause();
    if(theatre.open)closeTheatre(false);
    if(screen!=='home')map.leaveAirport();
    windowPanel.hidden=true;
    root.dataset.airborne='false';
    root.dataset.landed='false';
    screen=next;
    root.hidden=screen==='last'||!!cityRoute(screen);
    trial.hidden=true;
    document.body.dataset.screen=screen;
    board.hidden=!home;
    main.hidden=home;
    get('at-map-tabs').hidden=!exploring;
    if(cityRoute(next)){
      paintHeader();pricingStories.show(cityRoute(next),focus);
      return;
    }
    if(next==='last'){
      paintHeader();lastCall.show(storyCode||codeInURL(),focus);
      return;
    }
    if(home) {
      get('at-view').append(windowPanel);
      windowPanel.hidden=false;
      paintHeader();paintMenu();
      if(focus)toDeskFocus(previousFocus||board.querySelector('[data-game="macau"]'));
      startHangar();
      return;
    }
    get('airport-map').querySelector('.amm-stage').after(windowPanel);
    if(exploring) {
      root.dataset.mode='explore';
      selectedAirfield=airportCodes[airportIndex];
      paintHeader();paintExplorer(true);
    } else {
      mode=screen;
      route=network()?run.selected:isPractice()?lastPractice:lastShift;
      loadMorning();
      save();
      render();
    }
    if(focus)toDeskFocus(get('at-mode-title'));
  }
  function navigate(next,storyCode) {
    const page=new URL(location.href);page.hash=storyCode?'#last-call/'+storyCode:hashes[next];
    try {
      // Reuse this menu entry. Repeated visits to different missions
      // should not fill the browser's Back stack with identical menus.
      const state={airTaxiMenu:true};
      if(next==='home'||screen!=='home'||history.state?.airTaxiMenu)history.replaceState(state,'',page.href);
      else history.pushState(state,'',page.href);
    } catch { /* Offline files can disallow history writes. Navigation stays local. */ }
    changeScreen(next,true,storyCode);
  }
  for(const button of board.querySelectorAll('[data-game]'))button.onclick=()=>navigate(button.dataset.game);
  homeButton.onclick=()=>navigate('home');
  window.addEventListener('popstate',()=>{
    if(pageForHash()!==screen||(screen==='last'&&lastCall.hash()!==location.hash))changeScreen(pageForHash());
    if(new URL(location.href).searchParams.get('lang')!==locale.lang){
      try{const p=new URL(location.href);p.searchParams.set('lang',locale.lang);history.replaceState(history.state,'',p.href)}catch{}
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.repeat||event.defaultPrevented||screen==='home'||theatre.open||
      (screen==='last'?lastCall.hasDialog():cityRoute(screen)?pricingStories.hasDialog():!windowPanel.hidden)||event.target.closest?.('input,select,dialog,[contenteditable]'))return;
    event.preventDefault();navigate('home');
  });
  for(const d of ['simple','expert'])get('detail-'+d).onclick=()=>{
    densityMode=d;remember('harbour.air-taxi.details',d);paintHeader();
    if(!get('pricing-score').hidden)get('shift-alternative').open=d==='expert';
    if(!root.querySelector('.pricing-decision').hidden)get('fare-risk').open=d==='expert';
  };
  get('language').addEventListener('change',()=>{
    // Shared Pages updates the language using the URL captured on entry.
    // Retain the current mission when changing language midway.
    try {const p=new URL(location.href);p.hash=screen==='last'?lastCall.hash():hashes[screen];history.replaceState(screen==='home'?history.state:{airTaxiMenu:true},'',p.href)}catch{}
    render();
    if(screen==='home')drawHangar();
  });
  window.addEventListener('pagehide',()=>{stopHangar();pause();if(screen==='last')lastCall.paused();if(cityRoute(screen))pricingStories.paused()});
  window.addEventListener('pageshow',event=>{
    if(screen==='last')lastCall.resize();
    else if(cityRoute(screen))pricingStories.resize();
    else if(event.persisted && screen==='home')startHangar();
    else if(screen!=='home'&&screen!=='explore')renderPlayback();
  });
  window.matchMedia('(orientation: landscape)').addEventListener('change',()=>{
    if(screen==='home'||screen==='explore')return;
    if(screen==='last')return lastCall.rotate();
    if(cityRoute(screen))return pricingStories.rotate();
    const focus=document.activeElement;
    requestAnimationFrame(()=>{
      if(theatre.open||!root.contains(focus)||focus!==document.activeElement)return;
      if(!windowPanel.hidden)revealFlight();
      else if(get('result-actions').contains(focus))focus.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  });
  motion.addEventListener('change',()=>{
    if(screen==='home'){paintMenu();startHangar()}
    else if(screen==='explore'){map.leaveAirport();paintExplorer(true)}
    else if(screen==='last')lastCall.reduce();
    else if(cityRoute(screen))pricingStories.reduce();
    else if(motion.matches && !windowPanel.hidden)finish();
    else if(windowPanel.hidden)map.leaveAirport();
  });
  changeScreen(pageForHash(),false);
})();
