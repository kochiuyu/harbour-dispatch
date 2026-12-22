'use strict';
const Charts=(()=>{
 const FONT='system-ui, -apple-system, sans-serif';
 const START=260,TEAL='#0f6d5c',TEAL_SOFT='#6a8f88',AMBER='#c86a1f',TERR='#b5522a';
 const INK='#173c39',MUTED='#4d655f',GRID='#d5ddd4',PAPER='#fffef9',PILL='#f4efe3',PILL_LINE='#e0d4bb';
 const RENT_FILL='#c86a1f24',RENT_LINE='#c46a3a',ZERO='#8aa39b',STOP='#9aa8a3';

 const esc=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
 const finite=n=>Number.isFinite(Number(n));
 const num=(n,d=2)=>{
  const x=Number(n);
  if(!Number.isFinite(x))return '0';
  const f=10**d,r=Math.round(x*f)/f;
  return Object.is(r,-0)?'0':String(r);
 };
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const moneyDefault=n=>{
  const v=Math.round(Number(n)||0);
  return (v<0?'−':'')+'HK$'+Math.abs(v);
 };
 function moneyOf(moneyFn,n){
  if(typeof moneyFn!=='function')return moneyDefault(n);
  try{
   const out=moneyFn(n);
   return out==null?moneyDefault(n):String(out);
  }catch{return moneyDefault(n)}
 }
 function pick(labels,keys,fallback){
  if(!labels)return fallback;
  if(typeof labels==='function'){
   for(const key of keys){
    try{const v=labels(key);if(v!=null&&v!=='')return String(v)}catch{}
   }
   return fallback;
  }
  for(const key of keys){
   const v=labels[key];
   if(typeof v==='string'||typeof v==='number')return String(v);
  }
  return fallback;
 }
 function textWidth(text,size=11){
  let w=0;
  for(const ch of String(text))w+=ch.charCodeAt(0)>255?size*1.02:size*0.58;
  return w;
 }
 function dayText(labels,n){
  if(labels&&Array.isArray(labels.days)&&labels.days[n]!=null&&labels.days[n]!=='')return String(labels.days[n]);
  if(n===0)return pick(labels,['start','day0','startDay'],'Start');
  const day=pick(labels,['day'],'Day'),suffix=pick(labels,['suffix'],'');
  if(day==='第'||suffix)return day+' '+n+suffix;
  return day+' '+n;
 }
 function svgOpen(w,h,title,aria){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="100%" height="auto" role="img" aria-label="'+esc(aria)+'" font-family="'+FONT+'" style="font-variant-numeric:tabular-nums;display:block;max-width:100%;height:auto">'+
   '<title>'+esc(title)+'</title>';
 }
 function textEl(x,y,content,opt={}){
  const size=opt.size||11,anchor=opt.anchor||'start',fill=opt.fill||INK,weight=opt.weight||'600';
  return '<text x="'+num(x)+'" y="'+num(y)+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" font-family="'+FONT+'" text-anchor="'+anchor+'" style="font-variant-numeric:tabular-nums">'+esc(content)+'</text>';
 }
 function asRuns(runs){
  if(!runs)return [];
  if(Array.isArray(runs))return runs.filter(Boolean);
  return [runs];
 }
 function cashPoints(run){
  const points=[{day:0,cash:finite(run?.startCash)?Number(run.startCash):START}];
  const rows=Array.isArray(run?.rows)?run.rows:[];
  if(rows.length){
   rows.forEach((row,i)=>{
    const cash=finite(row?.closing)?Number(row.closing):finite(row?.cash)?Number(row.cash):points[points.length-1].cash;
    points.push({day:i+1,cash});
   });
   return points;
  }
  if(Array.isArray(run?.cashByDay)){
   run.cashByDay.forEach((cash,i)=>points.push({day:i+1,cash:finite(cash)?Number(cash):points[points.length-1].cash}));
   return points;
  }
  if(finite(run?.cash)&&(run.days>0||run.stage==='end'))points.push({day:Math.max(1,Number(run.days)||1),cash:Number(run.cash)});
  return points;
 }
 function rentOf(run){
  if(finite(run?.rent)&&Number(run.rent)>0)return Number(run.rent);
  const rowRent=run?.rows?.[0]?.rent;
  if(finite(rowRent)&&Number(rowRent)>0)return Number(rowRent);
  if(run?.site===0)return 60;
  if(run?.site===1)return 100;
  return null;
 }
 function profitsOf(run){
  const rows=Array.isArray(run?.rows)?run.rows:[];
  const days=Math.max(0,Math.min(5,Number(run?.days)||rows.length||0));
  return [0,1,2,3,4].map(i=>{
   if(i<rows.length){
    const row=rows[i]||{};
    if(finite(row.profit))return {played:true,profit:Number(row.profit)};
    if(finite(row.closing)&&finite(row.opening))return {played:true,profit:Number(row.closing)-Number(row.opening)};
    return {played:true,profit:0};
   }
   if(i<days&&Array.isArray(run?.profits)&&finite(run.profits[i]))return {played:true,profit:Number(run.profits[i])};
   return {played:false,profit:null};
  });
 }
 function niceDomain(values,extra=[]){
  const all=values.concat(extra).filter(finite).map(Number);
  let min=Math.min(...all),max=Math.max(...all);
  if(!Number.isFinite(min)||!Number.isFinite(max)){min=0;max=START}
  if(min===max){min-=20;max+=20}
  const pad=Math.max(12,(max-min)*0.14);
  return [min-pad,max+pad];
 }
 function yScale(min,max,top,bottom){
  const span=max-min||1;
  return v=>bottom-(Number(v)-min)/span*(bottom-top);
 }
 function xScale(day,left,right){
  return left+(day/5)*(right-left);
 }
 function niceStep(span){
  const raw=Math.max(span,1)/4,pow=10**Math.floor(Math.log10(raw)),n=raw/pow;
  return (n<=1?1:n<=2?2:n<=5?5:10)*pow;
 }
 function pill(x,y,color,label,dashed){
  const w=Math.ceil(22+textWidth(label,11)+10);
  const mark=dashed
   ?'<line x1="'+num(x+8)+'" y1="'+num(y+9)+'" x2="'+num(x+20)+'" y2="'+num(y+9)+'" stroke="'+color+'" stroke-width="2.2" stroke-dasharray="3.5 2.5" stroke-linecap="round"/>'
   :'<circle cx="'+num(x+13)+'" cy="'+num(y+9)+'" r="3.4" fill="'+color+'"/>';
  return '<g>'+
   '<rect x="'+num(x)+'" y="'+num(y)+'" width="'+w+'" height="18" rx="9" fill="'+PILL+'" stroke="'+PILL_LINE+'"/>'+
   mark+
   textEl(x+24,y+13,label,{size:11,fill:INK,weight:'700'})+
   '</g>';
 }
 function spreadLabels(items,minY,maxY,gap){
  const placed=items.map(item=>({...item,ly:item.y})).sort((a,b)=>a.ly-b.ly);
  for(let i=1;i<placed.length;i++){
   if(placed[i].ly-placed[i-1].ly<gap)placed[i].ly=placed[i-1].ly+gap;
  }
  const overflow=placed.length?placed[placed.length-1].ly-maxY:0;
  if(overflow>0)for(const item of placed)item.ly-=overflow;
  if(placed.length&&placed[0].ly<minY){
   const shift=minY-placed[0].ly;
   for(const item of placed)item.ly+=shift;
  }
  return placed;
 }

 function trajectoryChart(runs,labels,moneyFn){
  const W=560,H=220,list=asRuns(runs).slice(0,2);
  const title=pick(labels,['trajectory','cashTrajectory','title'],'Cash Trajectory');
  const series=list.map((run,i)=>({
   run,points:cashPoints(run),
   name:i===0?pick(labels,['baseline','first','round1'],'Round 1 Baseline'):pick(labels,['compensation','second','round2'],'Round 2 Resident Compensation'),
   color:list.length===1?TEAL:i===0?TEAL_SOFT:AMBER,
   dashed:list.length>1&&i===0,
   width:list.length>1&&i===1?3:2.4
  }));
  const cashValues=series.flatMap(s=>s.points.map(p=>p.cash));
  const rents=list.map(rentOf).filter(v=>v!=null);
  const minCash=cashValues.length?Math.min(...cashValues):START;
  const rent=rents.length?Math.min(...rents):null;
  const stopped=list.some(run=>run&&(run.stop||(Number(run.days)||cashPoints(run).length-1)<5&&(run.stage==='end'||run.stop)));
  const showRent=rent!=null&&(stopped||minCash<=rent*1.8||cashValues.some(v=>v<=rent));
  const [rawMin,rawMax]=niceDomain(cashValues.length?cashValues:[START],[START].concat(showRent?[rent,0]:[]).concat(minCash<0?[0]:[]));
  const yMin=Math.floor(rawMin),yMax=Math.ceil(rawMax);
  const left=84,right=468,top=40,bottom=186;
  const y=yScale(yMin,yMax,top,bottom),x=day=>xScale(day,left+10,right-8);
  const ariaBits=[title,moneyOf(moneyFn,START)];
  series.forEach(s=>{
   const last=s.points[s.points.length-1];
   ariaBits.push(s.name+' '+moneyOf(moneyFn,last.cash));
  });
  let out=svgOpen(W,H,title,ariaBits.join(' · '));
  out+='<rect x="0" y="0" width="'+W+'" height="'+H+'" fill="'+PAPER+'"/>';
  if(showRent){
   const yRent=y(rent);
   out+='<rect x="'+num(left)+'" y="'+num(Math.min(yRent,bottom))+'" width="'+num(right-left)+'" height="'+num(Math.max(0,bottom-Math.min(yRent,bottom)))+'" fill="'+RENT_FILL+'"/>';
   out+='<line x1="'+num(left)+'" y1="'+num(yRent)+'" x2="'+num(right)+'" y2="'+num(yRent)+'" stroke="'+RENT_LINE+'" stroke-width="1" stroke-dasharray="3 3" opacity=".7"/>';
   const rentLabel=pick(labels,['rentFloor','rent'],'Rent floor')+' '+moneyOf(moneyFn,rent);
   const rentY=clamp(yRent+13,top+12,bottom-4);
   out+=textEl(left+8,rentY,rentLabel,{size:10,fill:RENT_LINE,weight:'700'});
  }
  const be=y(START);
  out+='<line x1="'+num(left)+'" y1="'+num(be)+'" x2="'+num(right)+'" y2="'+num(be)+'" stroke="'+TEAL+'" stroke-width="1.15" stroke-dasharray="4.5 3.5" opacity=".55"/>';
  const beLabel=pick(labels,['breakEven'],moneyOf(moneyFn,START));
  out+=textEl(right+6,clamp(be+3,top+10,bottom-2),beLabel,{size:10,fill:TEAL,weight:'700'});
  if(yMin<0&&yMax>0){
   out+='<line x1="'+num(left)+'" y1="'+num(y(0))+'" x2="'+num(right)+'" y2="'+num(y(0))+'" stroke="'+ZERO+'" stroke-width="1"/>';
  }
  const step=niceStep(yMax-yMin),ticks=[];
  for(let tick=Math.ceil(yMin/step)*step;tick<=yMax;tick+=step)ticks.push(Math.round(tick));
  if(yMin<0&&yMax>0)ticks.push(0);
  const used=[];
  ticks.forEach(tick=>{
   const yy=y(tick);
   if(Math.abs(tick-START)<step*0.45)return;
   if(used.some(v=>Math.abs(v-yy)<13))return;
   used.push(yy);
   out+='<line x1="'+num(left-4)+'" y1="'+num(yy)+'" x2="'+num(left)+'" y2="'+num(yy)+'" stroke="'+GRID+'"/>';
   out+=textEl(left-8,yy+3,moneyOf(moneyFn,Math.round(tick)),{size:10,anchor:'end',fill:MUTED,weight:'600'});
  });
  out+=textEl(left-8,clamp(be+3,top+10,bottom-2),moneyOf(moneyFn,START),{size:10,anchor:'end',fill:TEAL,weight:'700'});
  for(let d=0;d<=5;d++){
   const xx=x(d);
   out+='<line x1="'+num(xx)+'" y1="'+num(bottom)+'" x2="'+num(xx)+'" y2="'+num(bottom+4)+'" stroke="'+GRID+'"/>';
   const played=series.some(s=>s.points.some(p=>p.day===d));
   out+=textEl(xx,H-10,dayText(labels,d),{size:10,anchor:'middle',fill:played?MUTED:STOP,weight:'700'});
  }
  let legendX=12;
  series.forEach(s=>{
   out+=pill(legendX,10,s.color,s.name,s.dashed);
   legendX+=Math.ceil(22+textWidth(s.name,11)+18);
  });
  const ends=[];
  series.forEach(s=>{
   if(!s.points.length)return;
   const d=s.points.map((p,i)=>(i?'L':'M')+num(x(p.day))+' '+num(y(p.cash))).join(' ');
   out+='<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="'+s.width+'" stroke-linecap="round" stroke-linejoin="round"'+(s.dashed?' stroke-dasharray="6 4"':'')+'/>';
   s.points.forEach(p=>{
    out+='<circle cx="'+num(x(p.day))+'" cy="'+num(y(p.cash))+'" r="3.6" fill="'+PAPER+'" stroke="'+s.color+'" stroke-width="2"/>';
   });
   const last=s.points[s.points.length-1];
   ends.push({x:x(last.day),y:y(last.cash),text:moneyOf(moneyFn,last.cash),color:s.color,day:last.day});
  });
  const placed=spreadLabels(ends,top+8,bottom-6,14);
  placed.forEach(item=>{
   const tw=textWidth(item.text,11);
   let tx=item.x+8,anchor='start';
   if(tx+tw>W-8){tx=item.x-8;anchor='end'}
   if(anchor==='end'&&tx-tw<left){tx=clamp(item.x,left+tw,W-8);anchor='end'}
   out+=textEl(tx,item.ly+4,item.text,{size:11,anchor,fill:item.color,weight:'800'});
  });
  const inspect=series.length?series[series.length-1]:null;
  if(inspect){
   inspect.points.forEach(p=>{
    if(!(p.day>=1&&p.day<=5))return;
    const cx=x(p.day),cy=y(p.cash);
    const hitR=12;
    const hx=clamp(cx,hitR+1,W-hitR-1),hy=clamp(cy,hitR+1,H-hitR-1);
    const dayLabel=dayText(labels,p.day);
    const aria=pick(labels,['inspectDay'],'Inspect {day}').replace(/\{day\}/g,dayLabel).replace(/\{n\}/g,String(p.day));
    out+='<g class="chartDayHit" data-day="'+p.day+'" tabindex="0" role="button" aria-label="'+esc(aria)+'">';
    out+='<circle cx="'+num(hx)+'" cy="'+num(hy)+'" r="'+hitR+'" fill="'+PAPER+'" fill-opacity="0.01" stroke="'+inspect.color+'" stroke-opacity="0.01" stroke-width="2"/>';
    out+='<circle class="chartDayMark" cx="'+num(cx)+'" cy="'+num(cy)+'" r="5.2" fill="none" stroke="'+inspect.color+'" stroke-width="1.6" opacity=".0"/>';
    out+='</g>';
   });
  }
  return out+'</svg>';
 }

 function dailyProfitBars(run,labels,moneyFn){
  const W=560,H=170,title=pick(labels,['dailyProfit','dailyNetProfit','net'],'Daily Net Profit');
  const days=profitsOf(run||{});
  const played=days.filter(d=>d.played).map(d=>d.profit);
  const maxP=Math.max(0,...played,0),minP=Math.min(0,...played,0);
  const span=Math.max(maxP-minP,1);
  const left=28,right=532,top=30,bottom=132;
  const y=yScale(minP-span*0.18,maxP+span*0.22,top,bottom);
  const zero=y(0),slot=(right-left)/5,barW=Math.min(42,slot*0.46);
  const aria=title+' · '+days.map((d,i)=>dayText(labels,i+1)+' '+(d.played?moneyOf(moneyFn,d.profit):pick(labels,['unplayed','stop'],'Not played'))).join(', ');
  let out=svgOpen(W,H,title,aria);
  out+='<rect x="0" y="0" width="'+W+'" height="'+H+'" fill="'+PAPER+'"/>';
  out+=textEl(16,18,title,{size:12,fill:INK,weight:'800'});
  out+='<line x1="'+num(left)+'" y1="'+num(zero)+'" x2="'+num(right)+'" y2="'+num(zero)+'" stroke="'+INK+'" stroke-width="1.2" opacity=".55"/>';
  out+=textEl(left,clamp(zero-4,12,H-8),moneyOf(moneyFn,0),{size:9,fill:MUTED,weight:'600'});
  days.forEach((d,i)=>{
   const cx=left+slot*i+slot/2;
   out+=textEl(cx,H-10,dayText(labels,i+1),{size:11,anchor:'middle',fill:d.played?MUTED:STOP,weight:'700'});
   if(!d.played){
    out+='<circle cx="'+num(cx)+'" cy="'+num(zero)+'" r="4.2" fill="'+STOP+'" opacity=".55"/>';
    out+=textEl(cx,zero-10,pick(labels,['unplayed','stop'],'—'),{size:10,anchor:'middle',fill:STOP,weight:'700'});
    return;
   }
   const profit=d.profit,positive=profit>=0;
   const yVal=y(profit);
   const topBar=Math.min(zero,yVal),height=Math.max(2,Math.abs(zero-yVal));
   const fill=profit>0?TEAL:profit<0?TERR:TEAL_SOFT;
   out+='<rect x="'+num(cx-barW/2)+'" y="'+num(topBar)+'" width="'+num(barW)+'" height="'+num(height)+'" rx="6" fill="'+fill+'"/>';
   const label=moneyOf(moneyFn,profit);
   const ly=positive?clamp(topBar-6,12,zero-4):clamp(topBar+height+13,zero+12,H-22);
   out+=textEl(cx,ly,label,{size:10,anchor:'middle',fill:positive?TEAL:TERR,weight:'800'});
  });
  return out+'</svg>';
 }

 function comparisonRows(comparison,playerRun,labels){
  const realizedFallback=finite(playerRun?.profit)?Number(playerRun.profit):finite(playerRun?.cash)?Number(playerRun.cash)-START:0;
  const read=(obj,keys)=>{
   if(obj==null)return null;
   if(typeof obj==='number'&&finite(obj))return Number(obj);
   for(const key of keys)if(finite(obj[key]))return Number(obj[key]);
   return null;
  };
  let realized=realizedFallback,optimal=realizedFallback,other=realizedFallback;
  if(Array.isArray(comparison)){
   if(finite(comparison[0]))realized=Number(comparison[0]);
   if(finite(comparison[1]))optimal=Number(comparison[1]);
   if(finite(comparison[2]))other=Number(comparison[2]);
  }else if(comparison&&typeof comparison==='object'){
   const r=read(comparison,['realized','realizedProfit','playerProfit','yours','profit']);
   const o=read(comparison,['optimal','optimalProfit','optimalYourBase','yourOptimal','dp']);
   const w=read(comparison,['other','otherOptimal','optimalOtherBase','otherBase','whatIf','otherProfit']);
   if(r!=null)realized=r;
   if(o!=null)optimal=o;
   if(w!=null)other=w;
   if(Array.isArray(comparison.rows)&&comparison.rows.length>=3){
    const vals=comparison.rows.map(row=>finite(row?.value)?Number(row.value):finite(row)?Number(row):null);
    if(vals[0]!=null)realized=vals[0];
    if(vals[1]!=null)optimal=vals[1];
    if(vals[2]!=null)other=vals[2];
   }
  }
  return [
   {key:'realized',value:realized,label:pick(labels,['realized','yourProfit','realizedProfit'],'Your realized profit'),color:TEAL},
   {key:'optimal',value:optimal,label:pick(labels,['optimalYours','optimal','optimalYourBase'],'Optimal profit at your base'),color:'#c9842a'},
   {key:'other',value:other,label:pick(labels,['optimalOther','other','whatIf'],'Optimal profit at the other base'),color:'#5d7d86'}
  ];
 }

 function baseComparisonChart(comparison,playerRun,labels,moneyFn){
  const W=560,H=155,title=pick(labels,['comparison','baseComparison','compare'],'Base comparison');
  const rows=comparisonRows(comparison,playerRun,labels);
  const values=rows.map(r=>r.value);
  const minV=Math.min(0,...values),maxV=Math.max(0,...values);
  const span=Math.max(maxV-minV,1);
  const leftPad=minV<0?86:18,rightPad=maxV>0||minV===0?86:18;
  const plotL=leftPad,plotR=W-rightPad;
  const x=v=>plotL+(Number(v)-minV)/span*(plotR-plotL);
  const zero=x(0);
  const aria=title+' · '+rows.map(r=>r.label+' '+moneyOf(moneyFn,r.value)).join(', ');
  let out=svgOpen(W,H,title,aria);
  out+='<rect x="0" y="0" width="'+W+'" height="'+H+'" fill="'+PAPER+'"/>';
  out+='<line x1="'+num(zero)+'" y1="8" x2="'+num(zero)+'" y2="'+(H-8)+'" stroke="'+INK+'" stroke-width="1.15" opacity=".45"/>';
  rows.forEach((row,i)=>{
   const y=10+i*48;
   out+=textEl(12,y+12,row.label,{size:11,fill:INK,weight:'700'});
   const xVal=x(row.value),barX=Math.min(zero,xVal),barW=Math.max(2,Math.abs(xVal-zero));
   out+='<rect x="'+num(barX)+'" y="'+num(y+18)+'" width="'+num(barW)+'" height="16" rx="6" fill="'+row.color+'"/>';
   const value=moneyOf(moneyFn,row.value),tw=textWidth(value,11);
   if(row.value>=0){
    let tx=xVal+6;
    if(tx+tw>W-8)tx=Math.max(zero+4,W-8-tw);
    out+=textEl(tx,y+30,value,{size:11,fill:row.color,weight:'800'});
   }else{
    let tx=xVal-6;
    if(tx-tw<8)tx=Math.min(zero-4,8+tw);
    out+=textEl(tx,y+30,value,{size:11,anchor:'end',fill:row.color,weight:'800'});
   }
  });
  return out+'</svg>';
 }

 return {trajectoryChart,dailyProfitBars,baseComparisonChart,escape:esc};
})();
if(typeof module!=='undefined')module.exports=Charts;
if(typeof globalThis!=='undefined')globalThis.Charts=Charts;
