(() => {
  'use strict';
  if(window.RescueBoot?.failed)return;
  if(document.documentElement.dataset?.rescuePage==='days'&&
    (typeof createDaysDesk!=='function'||typeof createMissionView!=='function'))return;
  const Y=RescueYear, regions=Y.geography(globalThis.RescueRegions,HarbourStudyData);
  const $=id=>document.getElementById(id), frame=$('lesson-map'), desk=$('year-desk');
  const lang=()=>document.documentElement.lang;
  const continuous=typeof createDaysDesk==='function';
  const copy=continuous?{...RescueYearCopy,...RescueDaysCopy,...RescueMissionCopy}:RescueYearCopy;
  const t=key=>copy[key][['en','zh-HK','zh-CN'].indexOf(lang())];
  const region=i=>regions[i].names[lang()];
  const short=i=>region(i).split(/ \(|（/)[0];
  const min=v=>v==null?'—':v+' '+t('min');
  const fixed=v=>v==null?'—':Number(v.toFixed(1)).toString();
  const signed=v=>(v>0?'+':'')+v;
  const availability=level=>t(['closed','limited','open'][level]);
  const label=u=>t(u.kind)+' '+u.number;
  const btn=(action,words,style='',attrs='')=>`<button type="button" data-do="${action}" class="${style}" ${attrs}>${words}</button>`;
  const pressed=on=>'aria-pressed="'+on+'"';
  const names=['network','rotor','electric','reserve'];
  const kinds=Object.keys(Y.prices);
  const id=Number(new URL(location.href).searchParams.get('year'));
  let year=Y.draw(Number.isInteger(id)&&id>=1&&id<=9999?id:1);
  let plan=Y.preset('rotor'), stage='plan', result=null, previous=null;
  const narrow=window.matchMedia?.('(max-width:760px)');
  let mapReady=false, skipLoading=false, mapRequested=false;
  let shiftIndex=0, clock=0, selected=0, mapIndex=null, extra=7, timer=null, rulesOpen=false;
  const shift=()=>result.shifts[shiftIndex];
  const annualMs=500, manualMs=310, watchMs=320;
  const stop=()=>{
    if(timer===null)return;
    clearInterval(timer); timer=null;
    // A pointer-down on the slider or leaving the desk may not cause another paint.
    if(mapReady)send();
  };
  function startWatch(){
    stop();
    // Give a cold, lazy map a chance to open. A failed map must never block the lesson.
    if(narrow?.matches&&!mapRequested)skipLoading=true;
    else frame.loading='eager';
    const deadline=performance.now()+60000;
    timer=setInterval(()=>{
      if(!mapReady&&!skipLoading&&performance.now()>=deadline){skipLoading=true;paintMap();}
      if(mapReady||skipLoading)days.watchTick();
    },watchMs);
  }
  const options=value=>regions.map((r,i)=>`<option value="${i}" ${i===value?'selected':''}>${region(i)}</option>`).join('');
  const money=v=>v+' '+t('credits');
  const progress=(key,n)=>`<span>${t(key)}<strong>${n}</strong></span>`;
  const days=continuous?createDaysDesk({
    $,t,regions,short,region,btn,pressed,availability,label,min,money,options,fixed,
    render,stop,paintMap,watchMs,totals,description,regionalTable,compare,utilisation,number:year.number,
    plan:()=>plan,previous:()=>previous,
    load:(roster,prior,live)=>{
      plan=roster;previous=prior;result=null;
      if(live)begin(0);else edit();
    },
    watch:()=>{startWatch();render();},
    isPlaying:()=>!!timer,rules:()=>rulesOpen,forget:()=>{previous=null;},
    summary:r=>{result=r;stage='results';render(true);},
    replay:()=>{previous=result;edit();},follow:()=>{stage='shifts';render(true);}
  }):null;
  // The link carries only the five validated roster fields, with no browser storage dependency.
  if(days){
    const fields=new URL(location.href).searchParams.get('roster');
    if(fields&&/^[0-7]{1,5}-[0-7]{1,9}-[0-2]-[0-3]-[01]$/.test(fields)){
      const [a,b,c,d,e]=fields.split('-');
      const candidate={ground:[...a].map(Number),scout:[...b].map(Number),heli:+c,evtol:+d,command:+e};
      if(Y.valid(candidate,regions))plan=candidate;
    }
  }
  const limit=()=>days?.limit()??Y.budget;
  const school=window.RescueClass?.mount({kind:days?'days':'annual',root:$('year'),pause(){stop();render()},save,restore});
  function save(C){
    if(days)return days.save(C,stage);
    return {stage,log:C.annualLog(plan,year.number),prior:previous?C.annualLog(previous.plan,year.number):null,
      shiftIndex,clock,selected};
  }
  function restore(C,v){
    C.check(['plan','shifts','results'].includes(v.stage));
    if(days){
      const data=days.restore(C,v);
      plan=data.plan;previous=data.prior;result=null;stage=v.stage;mapIndex=null;
      if(data.finished){
        days.complete();
        if(v.stage==='results')return;
        stage='shifts';
      }
      return render(true);
    }
    C.check(v.log.kind==='annual'&&(!v.prior||C.key(v.prior)===C.key(v.log)));
    const data=C.replay(v.log,v.stage==='plan'),prior=v.prior?C.replay(v.prior).r:null;
    if(v.stage!=='plan'){
      C.check(C.whole(v.shiftIndex,0,3)&&C.whole(v.clock,0,Y.horizon));
      C.check(C.whole(v.selected,0,data.r.shifts[v.shiftIndex].calls.length-1)&&
        data.r.shifts[v.shiftIndex].calls[v.selected].at<=v.clock);
    }
    stop();mapIndex=null;year=data.year;plan=data.plan;result=data.r;previous=prior;stage=v.stage;
    if(stage==='shifts')return begin(v.shiftIndex,v.clock,v.selected);
    shiftIndex=clock=selected=0;render(true);
  }
  const preset=k=>days?.preset(k)??Y.preset(k);
  const presetKey=k=>days?.presetKey(k)??k;
  function linkRoster(){
    if(days)return;
    const url=new URL('days.html',location.href);
    url.searchParams.set('lang',lang());
    url.searchParams.set('year',year.number);
    if(Y.valid(plan,regions))url.searchParams.set('roster',[plan.ground.join(''),plan.scout.join(''),plan.heli,plan.evtol,plan.command].join('-'));
    for(const a of document.querySelectorAll('.rescue-nav a[href*="days.html"],.carry-roster'))a.href=url.href;
  }
  function header() {
    return `<div class="year-top">
      <div class="steps">${['plan','shifts','results'].map((s,i)=>`<span ${stage===s?'aria-current="step"':''}><b>0${i+1}</b>${t(s)}</span>`).join('')}</div>
      <strong class="year-number">${days?days.key():t('year')+' '+year.number}</strong></div>`;
  }
  function controls(kind) {
    const price=Y.prices[kind],n=Y.count(plan,kind);
    const shortfall=Y.cost(plan)+price-limit();
    const reason=kind==='command'&&n>=1?t('commandLimit'):
      shortfall>0?t('releaseFunds')+' · '+money(shortfall):'';
    const adjust=(action,symbol,disabled)=>btn(action+'-'+kind,symbol,'step',
      `aria-label="${t(action)} ${t(kind)}" ${action==='add'&&reason?'aria-describedby="limit-'+kind+'"':''} ${disabled?'disabled':''}`);
    const homes=Array.isArray(plan[kind]) ? plan[kind].map((home,i)=>
      `<label class="station"><span>${i+1}</span><select id="home-${kind}-${i}" aria-label="${t('station')} · ${t(kind)} ${i+1}">${options(home)}</select></label>`).join(''):'';
    return `<div class="contract">
      <div class="purchase"><div><b><i class="dot ${kind}"></i>${t(kind)}</b><span>${price} ${t('each')}</span>
        <small>${t(kind+'Hint')}</small>
        ${reason?'<small id="limit-'+kind+'"><strong>'+reason+'</strong></small>':''}</div>
        <div class="stepper">${adjust('remove','−',!n)}<strong>${n}</strong>${adjust('add','+',!!reason)}</div></div>
        ${homes?'<div class="homes">'+homes+'</div><small role="status" data-change="'+kind+'"></small>':''}
      </div>`;
  }
  function prediction(i,totals) {
    const [a,b]=stationTimes(i);
    totals.push(a+b);
    return `<button type="button" data-do="area-${i}" class="estimate" ${pressed(mapIndex===i)}>
      <span>${short(i)} <span aria-hidden="true">↗</span></span>
      <span class="${a+b<=Y.target?'ok':'late'}">${isFinite(a)?a:'—'} + ${isFinite(b)?b:'—'} <b>${isFinite(a+b)?a+b:'—'}</b></span></button>`;
  }
  function stationTimes(i,roster=plan){
    return ['scout','ground'].map(k=>Math.min(...roster[k].map(home=>Y.minutes(k,Y.travel(regions,home,i),roster.command))));
  }
  function stationTotals(roster=plan){
    return regions.map((_,i)=>stationTimes(i,roster).reduce((a,b)=>a+b));
  }
  // The forecast concerns a free scout and a ground team, before any calls queue.
  function groundCounts(totals){
    if(!totals.every(Number.isFinite))return null;
    const inTime=n=>n<=Y.target;
    return {
      coveredRegions:totals.filter(inTime).length+' / '+totals.length,
      coveredHotspots:year.shifts.filter(s=>inTime(totals[s.focus])).length+' / '+year.shifts.length
    };
  }
  function groundFigures(roster){
    const counts=groundCounts(stationTotals(roster));
    if(!counts)return '<span class="need-team">'+t('required')+'</span>';
    return Object.entries(counts).map(([key,value])=>
      `<span class="coverage-figure"><span>${t(key)}</span> <b>${value}</b></span>`).join('');
  }
  function rosterChoices(){
    if(days)return `<div class="presets">${names.map(k=>btn('preset-'+k,t(presetKey(k)),'',pressed(selectedPreset(k)))).join('')}</div>`;
    return `<p class="coverage-basis" id="ground-basis">${t('groundPreview').replace('{time}',min(Y.target))}<small>${t('groundBasis')}</small></p>
      <div class="presets coverage-plans" role="group" aria-labelledby="ground-basis">
        ${names.map(k=>btn('preset-'+k,'<strong>'+t(k)+'</strong>'+groundFigures(preset(k)),'coverage-choice',pressed(selectedPreset(k)))).join('')}
      </div>
      <div class="coverage-current" role="status" aria-atomic="true"><strong>${t('livePlan')}</strong>
        <div id="ground-totals">${groundFigures(plan)}</div>
      </div>`;
  }
  function stationChange(before){
    if(!before.every(Number.isFinite))return t('required');
    const after=stationTotals();
    const changes=after.map((n,i)=>n===before[i]?'':short(i)+' '+before[i]+' → '+min(n))
      .filter(Boolean);
    const detail=t('groundChange')+' · '+(changes.join(' · ')||t('noTimeChange'));
    if(days)return detail;
    const from=groundCounts(before),to=groundCounts(after);
    if(!to)return t('required');
    const counts=Object.keys(to).map(k=>t(k)+' '+from[k]+(from[k]===to[k]?'':' → '+to[k]));
    return counts.join(' · ')+' · '+detail;
  }
  function coveragePreview(){
    const totals=[];
    const rows=regions.map((_,i)=>prediction(i,totals)).join('');
    const longest=Math.max(...totals);
    const summary=Number.isFinite(longest)
      ? t('withinGround').replace('{time}',min(Y.target))+' · '+totals.filter(n=>n<=Y.target).length+' / '+totals.length+
        '<br>'+t('longestGround')+' · '+min(longest)
      : t('required');
    let hotspots='';
    if(!days && Number.isFinite(longest)){
      const missed=year.shifts.filter(s=>totals[s.focus]>Y.target);
      hotspots='<br>'+t('hotspotCoverage')+' · '+(year.shifts.length-missed.length)+' / '+year.shifts.length;
      if(missed.length)hotspots+='<br>'+t('late')+' · '+missed.map(s=>t(s.season)+' +'+min(totals[s.focus]-Y.target)).join(' · ');
    }
    return '<p role="status"><strong>'+summary+'</strong>'+hotspots+'</p>'+rows;
  }
  const selectedPreset=k=>JSON.stringify(plan)===JSON.stringify(preset(k));
  function budgetFeedback(plan,cap) {
    const local=['ground','scout'];
    const stationed=local.reduce((sum,k)=>sum+Y.count(plan,k)*Y.prices[k],0);
    const shared=Y.cost(plan)-stationed;
    const missing=local.filter(k=>!Y.count(plan,k));
    const need=missing.reduce((sum,k)=>sum+Y.prices[k],0);
    const gap=Math.max(0,need+stationed+shared-cap);
    const split=t('stationedCost')+' · '+money(stationed)+' / '+t('sharedCost')+' · '+money(shared);
    const advice=missing.length?t('addMinimum')+' · '+missing.map(k=>t(k)+' × 1').join(' + ')+' ('+money(need)+')':'';
    return {split,advice:[gap&&t('releaseFunds')+' · '+money(gap),advice].filter(Boolean).join(' / ')};
  }
  function planning() {
    const feedback=budgetFeedback(plan,limit());
    const committed=Y.cost(plan),valid=Y.valid(plan,regions,limit());
    const forecasts=days?days.forecast():year.shifts.map((s,i)=>`<div class="outlook">
      <strong>${t(s.season)}</strong><span>${short(s.focus)}</span><small>${t(['mild','variable','poor','fair'][i])}</small>
    </div>`).join('');
    return `${days?days.setup():'<p class="year-pitch">'+t('pitch')+'</p>'}<div class="year-grid">
      <div class="rail">
        <section class="panel">
          <div class="ridge"><span>${days?t('run'):'4 × '+min(Y.horizon)+' · '+t('year')+' '+year.number}</span><h2>${t('forecast')}</h2></div>
          <div class="inner"><p id="day-message">${previous?t('same'):t('demand')}</p><div id="day-outlook">${forecasts}</div>
          <details id="rules" ${rulesOpen?'open':''}><summary>${t('rules')}</summary><p>${t('model')}</p><p>${t('dispatch')}</p>${days?'<p>'+t('upkeep')+'</p>':''}</details>
          </div>
        </section>
        <section class="panel inner"><h2>${t('preview')}</h2><p>${t('timing')}</p><div id="estimates">${coveragePreview()}</div></section>
      </div>
      <section class="panel budget-panel">
        <div class="account">
          <div class="between"><h2>${t('budget')}</h2><strong>${committed} / ${money(limit())}</strong></div>
          <div class="allocation">${kinds.filter(k=>Y.count(plan,k)).map(k=>`<i class="${k}" style="width:${100*Y.prices[k]*Y.count(plan,k)/limit()}%"></i>`).join('')}</div>
          <div class="between"><b role="status">${t('left')} · ${money(limit()-committed)}</b><span>${t('paid')} · ${committed}</span></div>
          <small>${feedback.split}</small><small>${t('charge')}</small>
        </div>
        <div class="inner">
          <h2>${t('roster')}</h2>
          ${rosterChoices()}
          <small>${t('deskHint')}</small>
          ${kinds.map(controls).join('')}
          <div class="between balance"><b>${t('left')} · ${money(limit()-committed)}</b><span>${t('paid')} · ${committed}</span></div>
          ${!valid?'<p class="late" role="status">'+(feedback.advice||t('required'))+'</p>':''}
          ${btn('commit',t('commit')+' →','primary wide',valid?'':'disabled')}
          ${!days&&valid?'<a class="carry-roster" href="days.html">'+t('loadPlan')+'</a>':''}
        </div>
      </section>
    </div>`;
  }
  function stateAt(c) {return Y.status(c,clock);}
  function callCard(c,i) {
    const state=stateAt(c);
    if(!state)return '';
    const {phase,job,wait}=state;
    const done=phase==='complete';
    const text=done?t(c.onTime?'onTime':'late'):clock===Y.horizon?t('unmet'):t(phase);
    const detail=job?label(job)+' · '+Math.round(state.progress*100)+'%':wait!=null?t('wait')+' '+min(wait):t('complete')+' '+c.recovery.end;
    return `<button type="button" data-do="call-${i}" class="annual-call" ${pressed(i===selected)}>
      <span class="between"><b><span class="call-key">${c.id}</span> ${short(c.region)}</b>
        <strong class="${!done&&clock===Y.horizon||clock>c.at+Y.target&&!c.onTime?'late':''}">${text}</strong></span>
      <small>${t('arrived')} ${c.at} · ${t('due')} ${c.at+Y.target} · ${t(c.air?'any':'foot')}</small>
      <span class="between"><span>${detail}</span><b>${min(done?c.elapsed:clock-c.at)}</b></span>
      ${job?`<progress value="${state.progress}" max="1"></progress>`:''}</button>`;
  }
  function liveRoster() {
    const s=shift(), level=Y.levelAt(s,clock);
    return s.units.map(u=>{
      const job=u.jobs.find(j=>Y.active(j,clock));
      const name=label(u)+(u.home==null?'':' · '+short(u.home));
      const desc=clock>=Y.horizon?t('shiftEnded')+(job?' · '+job.id+' · '+t('unmet'):''):
        !job?t(Y.ready(u.kind,level)?'free':'blocked'):
        job.end>=Y.horizon?t('throughShift')+' · '+job.id+' → '+(job.end>Y.horizon?'&gt;':'')+Y.horizon:
        t('busy')+' · '+job.id+' → '+job.end+' · '+t('left')+' '+min(job.end-clock);
      return `<div class="unit"><span><i class="dot ${u.kind}"></i>${name}</span><b>${desc}</b></div>`;
    }).join('');
  }
  const expertTitle = () => ({en:'Expert', 'zh-HK':'專家模式', 'zh-CN':'专家模式'})[document.documentElement.lang];
  const expertPanel = () => `<details id="rescue-expert" ${desk.querySelector('#rescue-expert')?.open?'open':''}><summary id="expert-heading">${expertTitle()} · ${t('units')}</summary>`;
  function operations() {
    if(days){
      const markup=days.operations();
      // Mission introductions can contain nested sections.
      const end=markup.lastIndexOf('</section>');
      return markup.slice(0,end)+expertPanel()+'<div id="expert-roster"></div></details>'+markup.slice(end);
    }
    const s=shift(), states=s.calls.map(stateAt).filter(Boolean);
    const waiting=states.filter(a=>a.phase==='queued'||a.phase==='searchWait').length;
    const done=states.filter(a=>a.phase==='complete').length;
    const last=clock===Y.horizon;
    return `<div class="between shift-nav">
      <div class="actions">${result.shifts.map((row,i)=>btn('shift-'+i,t(row.season),'',pressed(i===shiftIndex))).join('')}</div>
      <div class="actions">${btn('change',t('back'),'link')}${btn('report',t('summary')+' →','primary')}</div>
    </div>
    <section class="panel shift-panel">
      <div class="clock">
        <div class="between"><strong>${t('now')} ${clock} <small>/ ${Y.horizon}</small></strong>
          <b>${t('windows')} · ${availability(Y.levelAt(s,clock))}</b></div>
        <input type="range" id="minute" aria-label="${t('now')}" min="0" max="${Y.horizon}" value="${clock}">
        <div class="actions">${last?btn(shiftIndex===3?'report':'forward',t(shiftIndex===3?'results':'nextShift')+' →','primary'):
          btn('play',timer?'Ⅱ '+t('pause'):'▶ '+t('play'),'primary')+btn('event',t('next'))}${btn('map',t('map')+' ↓','phone')}</div>
        <small>${s.windows.filter(w=>w.at<=clock).map(w=>w.at+' · '+availability(w.level)).join(' &nbsp; / &nbsp; ')}</small>
      </div>
      <div class="queue"><b>${t('openCases')} ${states.length-done}</b><span>${t('queue')} ${waiting} · ${t('complete')} ${done}</span></div>
      ${s.calls.map(callCard).join('')}
      ${expertPanel()}<div class="units"><b>${t('units')} · ${money(result.paid)}</b>${liveRoster()}</div>
      <details id="rules" ${rulesOpen?'open':''}><summary>${t('rules')}</summary><p>${t('dispatch')}</p><p>${t('model')}</p></details></details>
    </section>`;
  }
  function totals(r) {
    return `<div class="annual-stats">${progress('onTime',r.onTime+' / '+r.total)}${progress('unmet',r.unmet)}${progress('longest',min(r.longest))}${progress('paid',money(r.paid))}</div>`;
  }
  function description(p) {
    return kinds.filter(k=>Y.count(p,k)>0).map(k=>Array.isArray(p[k])?
      t(k)+' ('+p[k].map(short).join(', ')+')':Y.count(p,k)+' × '+t(k)).join(' · ');
  }
  function targetChanges(before,after) {
    if(!after.shifts||!before.shifts||before.year.number!==after.year.number)return '';
    const gained=[],lost=[];
    for(const [i,shift] of after.shifts.entries()){
      for(const call of shift.calls){
        const prior=before.shifts[i].calls.find(c=>c.id===call.id);
        if(!prior||prior.onTime===call.onTime)continue;
        (call.onTime?gained:lost).push(t(shift.season)+' '+call.id+' · '+short(call.region));
      }
    }
    if(!gained.length&&!lost.length)return '<p>'+t('sameTargetCalls')+'</p>';
    return [gained,lost].map((rows,i)=>'<p><b>'+t(i?'lostTarget':'newlyOnTime')+' ('+rows.length+')</b>'+
      (rows.length?'<br>'+rows.join(' / '):'')+'</p>').join('');
  }
  function compare() {
    if(!previous)return '';
    return `<section class="panel inner contrast"><h2>${t('compare')}</h2><p>${t('same')} · ${t('difference')} <b>${signed(result.onTime-previous.onTime)}</b></p>
      ${targetChanges(previous,result)}
      ${[previous,result].map((r,i)=>`<div><b>${t(i?'current':'previous')}</b><small>${description(r.plan)}</small>${totals(r)}</div>`).join('')}</section>`;
  }
  function regionalTable() {
    const heads=['area','calls','onTime','unmet','locate','totalTime','work'];
    return `<section class="panel inner regional"><h2>${t('regions')}</h2>
      <p>${t('regionalHint')}</p>
      <table><thead><tr>${heads.map(k=>'<th>'+t(k)+'</th>').join('')}</tr></thead><tbody>
      ${result.byRegion.map((r,i)=>{
        const values=[r.total,r.onTime,r.unmet,fixed(r.locate),fixed(r.elapsed),r.activity.toFixed(2)];
        return `<tr><th scope="row">${btn('review-'+i,region(i)+' ↗','link')}</th>${values.map((v,j)=>
          `<td class="${j===2&&v?'late':''}"><small>${t(heads[j+1])}</small>${v}${j===1&&previous?' <em>('+signed(v-previous.byRegion[i].onTime)+')</em>':''}</td>`).join('')}</tr>`;
      }).join('')}</tbody></table>
      ${previous?'<small>(±) '+t('difference')+'</small>':''}</section>`;
  }
  function backupFigures() {
    const b=Y.backup(result,regions,extra);
    const change=(field,format)=>`<div class="between"><span>${t(field)}</span><b>${format(result[field])} → ${format(b[field])}</b></div>`;
    return `<strong>${t('marginal')} · ${money(b.paid)}</strong>
      ${change('onTime',String)}${change('unmet',String)}${change('longest',min)}`;
  }
  function backup() {
    return `<section class="panel inner marginal">
      <h2>${t('backup')}</h2><p>${t('extra')}</p>
      <label>${t('station')}<select id="extra">${options(extra)}</select></label>
      <div class="what" aria-live="polite">${backupFigures()}</div>
      <p>${t('choice')}</p></section>`;
  }
  function utilisation() {
    const r=result;
    return `<section class="panel inner usage"><h2>${t('utilisation')}</h2>
      ${r.units.map(u=>`<div class="use-row"><b>${label(u)}${u.home==null?'':' · '+short(u.home)}</b>
        <span>${Math.round(100*u.busy/r.sampled)}%</span>
        <div class="timeline"><i style="width:${100*u.busy/r.sampled}%"></i>${u.down?`<i class="downtime" style="right:${100*u.blocked/r.sampled}%;width:${100*u.down/r.sampled}%"></i>`:''}<i class="blocked" style="right:0;width:${100*u.blocked/r.sampled}%"></i></div>
        <small>${t('busy')} ${u.busy} · ${t('idle')} ${u.idle}${u.down?' · '+t('down')+' '+u.down:''}${u.blocked?' · '+t('blocked')+' '+u.blocked:''} ${t('min')}</small></div>`).join('')}
      <b>${t('costs')} · ${money(r.paid)}</b>
      <div class="breakdown">${[['busy',r.spent],['idle',r.standby],['blocked',r.blocked],...(days?[['down',r.down]]:[]),['command',r.support]].map(([k,v])=>`<span>${t(k)}<b>${v.toFixed(2)}</b></span>`).join('')}</div>
      <small>${t('split')}</small></section>`;
  }
  function results() {
    if(days)return days.results();
    return `<div class="annual-results"><section class="score pad"><h2>${t('sample')}</h2>${totals(result)}
        <p>${description(result.plan)}</p><small>${t('waiting')}</small></section>
      <div class="actions">${btn('replay',t('replay'),'primary')}${btn('watch',t('review'))}${btn('fresh',t('fresh'),'link')}<a class="carry-roster" href="days.html">${t('loadPlan')}</a></div>
      ${compare()}${regionalTable()}${backup()}${utilisation()}</div>`;
  }


  function mapState() {
    if(stage==='plan' && mapIndex!==null) return {index:mapIndex,phase:'planning',progress:0,label:'+'};
    if(stage!=='shifts')return null;
    if(days)return days.progress();
    const c=shift().calls[selected];
    return {index:c.region,...stateAt(c),label:c.id,call:c};
  }
  // Transfer camera control once per run. Respect Map or Pilot through pauses and dispatches.
  let cameraStarted = false;
  function syncCamera(active, moving) {
    if (active ? (!moving || cameraStarted) : !cameraStarted) return;
    try {
      const cinema = frame.contentWindow.HarbourCinema;
      if (!cinema?.setMode) return;
      if (!active || (cinema.getMode?.() ?? 'map') === 'map')
        cinema.setMode(active ? 'follow' : 'map');
      cameraStarted = active;
    } catch (error) {
      // Local frames may have opaque origins. Send only the camera choice.
      if (location.protocol === 'file:' && error?.name === 'SecurityError') {
        try {
          frame.contentWindow.postMessage({
            type:'harbour-cinema-select', mode:active ? 'follow' : 'map'
          }, '*');
        } catch { /* Camera availability must never interrupt dispatch. */ }
      }
      cameraStarted = active;
    }
  }
  function send() {
    const state=mapState();
    if(!state)return;
    const {line,point}=regions[state.index];
    const vertex=line.findIndex(p=>p[0]===point[0]&&p[1]===point[1]);
    const playing=timer!==null;
    const {job}=state;
    const kind=job?.kind==='heli'?'helicopter':job?.kind??null;
    syncCamera(stage === 'shifts', playing && kind);
    const stepMs=state.stepMs??(days?manualMs:annualMs);
    const minutes=Math.min(state.minutes??1,(state.limit??Y.horizon)-(state.time??clock));
    const stepProgress=playing&&job?Math.min(minutes,job.end-(state.time??clock))/(job.end-job.start):0;
    frame.contentWindow.postMessage({type:'rescue-year',line,vertex,phase:state.phase,progress:state.progress,label:state.label,
      playing,kind,stepMs,stepProgress},
      location.protocol==='file:'?'*':location.origin);
  }
  // The continuous clock replaces the shift body independently. Keep the
  // disclosure outside it so keyboard focus and its open state survive ticks.
  function groupDutyRows(){
    const slot=desk.querySelector('#expert-roster');
    const roster=desk.querySelector('.shift-panel > .units, .shift-body > .units');
    if(!slot?.parentElement || !roster || roster.classList.contains('duty-actions')) return;
    const actions=document.createElement('div');
    actions.className='units duty-actions';
    for(const row of roster.querySelectorAll('.duty')){
      if(row.querySelector('button') || row.querySelector('.book-note')) actions.append(row);
    }
    if(actions.childElementCount) roster.before(actions);
    slot.replaceChildren(roster);
    const rules=desk.querySelector('.shift-panel > #rules');
    if(rules) slot.after(rules);
  }
  function syncWatchPrompt(){
    if(!days||!timer||!days.watching())return;
    const note=desk.querySelector('.clock > .actions + small');
    if(!note)return;
    if(!mapReady&&!skipLoading){
      if(!note.dataset.waiting){
        note.dataset.waiting='1';
        note.dataset.guidance=note.textContent;
        note.innerHTML='<span role="status">'+t('loading')+'</span> '+btn('skipLoading',t('skipLoading'),'primary');
      }
    }else if(note.dataset.waiting){
      const focused=note.contains(document.activeElement);
      delete note.dataset.waiting;
      note.textContent=note.dataset.guidance;
      delete note.dataset.guidance;
      if(focused)desk.querySelector('.clock [data-do="manual"]')?.focus({preventScroll:true});
    }
  }
  function paintMap(tick=false) {
    syncWatchPrompt();
    if(days && stage==='shifts') groupDutyRows();
    const state=mapState();
    if (stage !== 'shifts') syncCamera(false);
    const display=!!state&&(stage!=='shifts'||!narrow?.matches||mapRequested);
    $('year-map').hidden=!display;
    if(!display)return;
    if(frame.loading!=='eager')frame.loading='eager';
    const {index,phase,progress,call}=state;
    const busy=phase==='searching'||phase==='recovering';
    const first=phase==='planning';
    const follow=$('year-follow');
    const selected=follow.contains(document.activeElement)?document.activeElement.dataset.do:null;
    const detail=`<div class="between"><h2 id="mapped-region">${region(index)}</h2>
      ${first?btn('close',t('close'),'link','aria-describedby="mapped-region"'):'<span class="call-key">'+call.id+'</span>'}</div>
      ${!call?'':`<div class="between"><span>${state.job?label(state.job)+" · ":""}${t(phase)}${busy?' · '+Math.round(progress*100)+'%':''}</span>
       <span>${t('now')} ${state.time??clock} · ${t('due')} ${call.at+Y.target}</span></div>
       <div class="phone actions">${(days?days.canPlay():clock<Y.horizon)?btn('mapplay',timer?'Ⅱ '+t('pause'):'▶ '+t('play'),'primary'):''}${btn('return',t('return'))}</div>`}
      <small>${t(first?'planned':'mapNote')}</small>
      ${mapReady?'':'<div class="between loading"><span>'+t('loading')+'</span>'+btn('retry',t('retry'))+(days&&timer&&!skipLoading?btn('skipLoading',t('skipLoading'),'link'):'')+'</div>'}`;
    if(tick&&follow.querySelector('[data-do=mapplay]')){
      const preview=document.createElement('template');
      preview.innerHTML=detail;
      const rows=follow.querySelectorAll('.between');
      preview.content.querySelectorAll('.between').forEach((node,i)=>rows[i]?.replaceChildren(...node.childNodes));
    }else follow.innerHTML=detail;
    // A map may finish loading after the student has already reached Close or Back.
    if(selected&&!follow.contains(document.activeElement)){
      const back=follow.querySelector('[data-do="'+selected+'"]')||
        (first?follow.querySelector('[data-do="close"]'):narrow?.matches&&follow.querySelector('[data-do="return"]'));
      if(back)back.focus({preventScroll:true});
    }
    $('year-credit').textContent=t('credit');
    if(mapReady)send();
  }
  function render(top=false) {
    const active=document.activeElement, key=active?.dataset.do, id=active?.id;
    const own=desk.contains(active)||$('year-follow').contains(active);
    document.body.dataset.year=stage;
    if(days&&stage==='shifts')days.remember();
    desk.innerHTML=(days&&stage==='plan'?days.menu():'')+header()+(stage==='plan'?planning():stage==='shifts'?operations():results());
    school?.sync(stage==='results'?result:null,()=>days?days.log(RescueClassModel):RescueClassModel.annualLog(plan,year.number),days?.team(),stage==='plan');
    if($('rules')) $('rules').ontoggle=e=>{if(e.target.isConnected)rulesOpen=e.target.open;};
    $('language').setAttribute('aria-label',document.querySelector('.bar label [data-copy="'+lang()+'"]').textContent);
    $('year-note').textContent=t('facts');
    linkRoster();
    paintMap();
    if(top) {
      window.scrollTo(0,0);
      $('year-desk').setAttribute('tabindex','-1');
      $('year-desk').focus({preventScroll:true});
    } else if(own) {
      const replacement=id?$(id):[...document.querySelectorAll('[data-do]')].find(b=>b.dataset.do===key);
      replacement?.focus({preventScroll:true});
    }
  }
  function moveTo(time) {
    const calls=shift().calls;
    const arriving=calls.findIndex(c=>c.at===time);
    if(calls[selected].at>time)selected=0;
    if(timer!==null){
      // Follow the same job across arrivals. Show its last frame before changing region.
      if(!stateAt(calls[selected])?.job&&!Y.status(calls[selected],time)?.job){
        const moving=calls.findIndex(c=>Y.status(c,time)?.job);
        if(moving>=0)selected=moving;
        else if(arriving!==-1)selected=arriving;
      }
    }else if(arriving!==-1)selected=arriving;
    clock=time;
    if(clock>=Y.horizon)stop();
  }
  function begin(index,minute=0,incident=0) {
    stop(); shiftIndex=index; clock=minute; selected=incident; stage='shifts'; mapIndex=null;
    render(true);
  }
  function edit() {
    stop(); stage='plan'; mapIndex=null; render(true);
  }
  $('year').addEventListener('change',e=>{
    const [key,kind,n]=e.target.id.split('-');
    // Keep native menus mounted during keyboard selection and update only their dependent figures.
    if(key==='home'){
      const before=stationTotals();
      plan[kind][Number(n)]=Number(e.target.value);
      for(const note of desk.querySelectorAll('[data-change]'))
        note.textContent=note.dataset.change===kind?stationChange(before):'';
      linkRoster();
      $('estimates').innerHTML=coveragePreview();
      if(!days)$('ground-totals').innerHTML=groundFigures(plan);
      for(const k of names)desk.querySelector('[data-do="preset-'+k+'"]').setAttribute('aria-pressed',String(selectedPreset(k)));
    }else if(days){days.change(e.target.id);
    }else if(key==='extra'){
      extra=Number(e.target.value);
      desk.querySelector('.what').innerHTML=backupFigures();
    }else if(key==='minute'){
      stop();moveTo(Number(e.target.value));render();
    }
  });
  $('year').addEventListener('pointerdown',e=>{if(e.target.id==='minute'&&timer){
    stop();
    for(const b of document.querySelectorAll('[data-do=play],[data-do=mapplay]')) b.textContent='▶ '+t('play');
  }});
  $('year').addEventListener('click',e=>{
    const control=e.target.closest('[data-do]');
    if(!control)return;
    const [action,value]=control.dataset.do.split('-'),n=Number(value);
    if(days&&days.handles(action)){
      return days.action(action,n);
    }
    switch(action) {
      case 'add': {
        if(Y.cost(plan)+Y.prices[value]>limit()) return;
        if(Array.isArray(plan[value])) {
          const place=(days?days.foci():year.shifts).find(s=>!plan[value].includes(s.focus))?.focus??0;
          plan[value].push(place);
        } else if(value!=='command'||!plan.command)plan[value]++;
        break;
      }
      case 'remove':
        if(Array.isArray(plan[value]))plan[value].pop();
        else plan[value]=Math.max(0,plan[value]-1);
        break;
      case 'preset':plan=preset(value); break;
      case 'commit':
        if(days){
          if(!days.start(plan))return;
          return begin(0);
        }
        result=Y.run(plan,regions,year);
        return begin(0);
      case 'play':case 'mapplay':
        if(timer) stop();
        else if(days){
          if(days.canPlay()){
            if(days.watching())startWatch();
            else {days.manual();timer=setInterval(days.tick,manualMs);}
          }
        }else timer=setInterval(()=>{moveTo(clock+1);render();},annualMs);
        break;
      case 'event':stop();moveTo(shift().events.find(m=>m>clock)??Y.horizon);break;
      case 'shift':return begin(n);
      case 'forward':return begin(shiftIndex+1);
      case 'call':selected=n;break;
      case 'skipLoading':skipLoading=true;paintMap();return;
      case 'retry':mapReady=false;skipLoading=false;frame.src=frame.src;return;
      case 'area':
        mapIndex=n;render();
        $('year-follow').querySelector('[data-do="close"]')?.focus({preventScroll:true});
        $('year-map').scrollIntoView({block:'start'});return;
      case 'close':{
        const index=mapIndex;
        mapIndex=null;render();
        const area=desk.querySelector('[data-do="area-'+index+'"]');
        area?.focus({preventScroll:true});
        area?.scrollIntoView({block:'center',inline:'nearest'});return;
      }
      case 'map':
        mapRequested=true;paintMap();
        $('year-follow').querySelector('[data-do="return"]')?.focus({preventScroll:true});
        $('year-map').scrollIntoView({block:'start'});return;
      case 'return':
        desk.querySelector('[data-do="map"]')?.focus({preventScroll:true});
        document.querySelector('.shift-panel').scrollIntoView({block:'start'});return;
      case 'report':stop();stage='results';return render(true);
      case 'review':{
        const i=result.shifts.findIndex(s=>s.calls.some(c=>c.region===n));
        const j=result.shifts[i].calls.findIndex(c=>c.region===n);
        return begin(i,Y.horizon,j);
      }
      case 'watch':return begin(0);
      case 'replay':previous=result;return edit();
      case 'change':return edit();
      case 'fresh':{
        year=Y.draw(year.number%9999+1);
        const url=new URL(location.href);
        url.searchParams.set('year',year.number);
        // The page language switch stores its own URL. Keep the year in that URL by reloading the fresh draw.
        location.href=url.href;
        return;
      }
    }
    render();
  });
  window.addEventListener('message',e=>{
    if(e.source!==frame.contentWindow||e.data?.type!=='rescue-year-ready')return;
    if(location.protocol==='file:'?['file://','null'].includes(e.origin):e.origin===location.origin){cameraStarted=false;mapReady=true;skipLoading=false;paintMap();}
  });
  narrow?.addEventListener?.('change',()=>paintMap());
  $('language').addEventListener('change',()=>{mapReady=false;stop();render();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer){stop();render();}});
  if(!days?.launchURL())render();
  if(window.RescueBoot)window.RescueBoot.ready=true;
})();
