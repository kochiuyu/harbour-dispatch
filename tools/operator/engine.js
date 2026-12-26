'use strict';
const Engine=(()=>{
 const fixture='OP1-M-CLASS',sites=[
  {rent:60,time:[10,16],cost:[16,26],points:[1,2]},
  {rent:100,time:[6,12],cost:[12,24],points:[2,4]}
 ],fare=[32,52],rates={Q:[60,30,10],M:[40,30,30],B:[20,30,50]};
 const pools=[[[1,1],[2,1],[2,2],[3,1]],[[4,1],[3,3],[5,2]],[[8,2],[7,4],[10,3]]];
 const assert=x=>{if(!x)throw Error('Invalid scenario or decision')};
 function cards(code){
  if(code===fixture)return [[2,1],[8,2],[3,3],[3,1],[7,4]];
  assert(typeof code==='string'&&/^OP1-[QMB]-[0-9A-F]{8}$/.test(code));
  // OP1: Mulberry32, independent category and card draws, with replacement.
  let s=parseInt(code.slice(6),16);
  function draw(n){
   let x;
   do{
    s=(s+0x6D2B79F5)>>>0;
    x=Math.imul(s^s>>>15,1|s);
    x^=x+Math.imul(x^x>>>7,61|x);
    x=(x^x>>>14)>>>0;
   }while(x>=4294967296-4294967296%n);
   return x%n;
  }
  return Array.from({length:5},()=>{
   const [q,m]=rates[code[4]],r=draw(100),pool=pools[r<q?0:r<q+m?1:2];
   return pool[draw(pool.length)].slice();
  });
 }
 function quote(site,replay,cash,offers,q){
  const a=sites[site],rent=a.rent;
  if(cash<rent)return {closed:true,opening:cash,closing:cash,rent:0};
  assert(Array.isArray(q)&&q.length===2&&q.every(v=>Number.isSafeInteger(v)&&v>=0&&v<=100));
  const sum=v=>q[0]*v[0]+q[1]*v[1];
  const time=sum(a.time),cost=sum(a.cost),points=replay?sum(a.points):0,transfer=points;
  const balance=cash-rent,spend=cost+transfer,left=balance-spend,revenue=sum(fare),profit=revenue-spend-rent;
  const served=q[0]+q[1],missed=offers[0]+offers[1]-served;
  return {opening:cash,rent,balance,offers,q,time,cost,points,transfer,spend,left,revenue,profit,served,missed,
   valid:left>=0&&time<=60&&q.every((n,i)=>n<=offers[i]),closing:left+revenue};
 }
 const blank=()=>({site:null,why:null,jobs:[],stage:'base',q:[0,0]});
 const start=(code=fixture)=>{cards(code);return {code,runs:[blank()]}};
 // Cash is derived from committed quantities. There is no mutable balance to charge twice.
 function read(state){
  const deck=cards(state.code);
  assert(Array.isArray(state.runs)&&[1,2].includes(state.runs.length));
  return state.runs.map((r,k)=>{
   const {site,why,jobs,stage,q}=r;
   assert([null,0,1].includes(site)&&[null,0,1,2].includes(why));
   assert(Array.isArray(jobs)&&jobs.length<=5&&Array.isArray(q)&&q.length===2);
   const rows=[],totals={rent:0,served:0,missed:0,points:0,transfer:0,cost:0,revenue:0,time:0};
   let cash=260;
   if(stage==='base')assert(!jobs.length);
   else{
    assert(site!==null&&why!==null);
    for(const order of jobs){
     const entry=quote(site,k,cash,deck[rows.length],order);
     assert(entry.valid);rows.push(entry);cash=entry.closing;
     for(const n of Object.keys(totals))totals[n]+=entry[n];
    }
   }
   const days=rows.length,stop=site!==null&&days<5&&cash<sites[site].rent;
   const today=stage==='plan'&&days<5?quote(site,k,cash,deck[days],q):null;
   assert(stage==='base'||(stage==='plan'&&today?.valid)||(stage==='slip'&&days>0)||(stage==='end'&&(stop||days===5)));
   assert(stage==='plan'||q.every(n=>n===0));
   assert(k===state.runs.length-1||stage==='end');
   return {...r,k,rows,cash,days,stop,today,totals,profit:cash-260};
  });
 }
 function act(state,event,value){
  const now=read(state).at(-1),next=JSON.parse(JSON.stringify(state)),r=next.runs.at(-1);
  if(r.stage==='base'&&['site','why'].includes(event))r[event]=value;
  else if(r.stage==='base'&&event==='open')r.stage='plan';
  else if(r.stage==='plan'&&event==='set')r.q=value.slice();
  else if(r.stage==='plan'&&event==='commit'){r.jobs.push(r.q);r.q=[0,0];r.stage='slip'}
  else if(r.stage==='slip'&&event==='next')r.stage=now.stop||now.days===5?'end':'plan';
  else if(r.stage==='end'&&!now.k&&event==='replay')next.runs.push(blank());
  else assert(false);
  read(next);return next;
 }
 // Describe a committed plan without changing the quote or score.
 function bottleneck(site,replay,row){
  if(row.time===60)return 'full';
  const remaining=[0,1].filter(i=>row.q[i]<row.offers[i]);
  if(!remaining.length)return 'demand';
  const fits=remaining.filter(i=>row.time+sites[site].time[i]<=60);
  if(!fits.length)return 'time';
  return fits.some(i=>sites[site].cost[i]+(replay?sites[site].points[i]:0)<=row.left)?'available':'cash';
 }
 return {fixture,sites,fare,rates,cards,quote,bottleneck,start,read,act};
})();
if(typeof module!=='undefined')module.exports=Engine;
