/* Shared annual roster and map, with a continuous clock for this lesson only. */
function createDaysDesk(ui) {
  'use strict';
  const D=RescueDays, Y=RescueYear, M=RescueMissions, view=createMissionView(ui);
  const cleared=new Set(),slots=new Map();
  let stopAt=null,reached=false;
  let mission=null,brief=false,autoWatch=false,branch=null,points=[],point=0,focus=null;
  const limit=()=>mission?.limit??Y.budget;
  const preset=k=>mission?.id==='budget'?M.preset(k):Y.preset(k);
  const presetKey=k=>mission?.id==='budget'?({network:'supportPlan',electric:'evtol',reserve:'scoutPlan'})[k]??k:k;
  const {$,t,regions,short,region,btn,pressed,availability,label,min,money,options,fixed,
    render,stop,isPlaying,summary,forget,totals,description,regionalTable,compare,utilisation}=ui;
  const params=new URL(location.href).searchParams;
  const first=params.get('season');
  const groups='ABCDEFGH'.split('');
  let team='A',scenario=D.draw(ui.number,D.seasons.includes(first)?first:'winter');
  let s,selected=0,record,board=[],extraKind='ground',extraHome=7,estimate,expanded=false;
  const selectedAttr=(v,choice)=>v===choice?' selected':'';
  const group=letter=>t('group')+' '+letter;
  const dayLabel=n=>t('day')+(document.documentElement.lang==='en'?' ':'')+n+t('dayEnd');
  const key=()=>t(scenario.season)+' #'+scenario.number+' · '+group(team);
  const status=c=>Y.status(c,s.now);
  const rest=u=>t(u.kind==='ground'?'rest':u.kind==='scout'?'chargeScout':'check');
  const deadline=c=>c.at+Y.target;
  const badge=(name,value)=>`<span>${t(name)}<strong>${value}</strong></span>`;
  const choice=(value,text,current)=>`<option value="${value}"${selectedAttr(value,current)}>${text}</option>`;
  const seasonChoice=()=>D.seasons.map(season=>choice(season,t(season),scenario.season)).join('');
  function setup(){
    if(mission)return view.banner(mission,null,'plan');
    return `<div class="challenge panel inner">
      <div><h2>${t('custom')} · ${t('challenge')}</h2><small>${t('contest')}</small></div>
      <div class="settings">
        <label>${t('season')}<select id="season">${seasonChoice()}</select></label>
        <label>${t('number')}<input type="number" id="case-number" min="1" max="9999" step="1" required value="${scenario.number}"></label>
        <label>${t('group')}<select id="team">${groups.map(g=>choice(g,g,team)).join('')}</select></label>
      </div>
      <details><summary>${t('activity')}</summary><p>${t('lesson')}</p></details></div>`;
  }
  function forecast(){
    return scenario.forecast.map((d,i)=>`<div class="outlook">
      <strong>${dayLabel(i+1)}</strong><span>${short(d.focus)} · ${t('calls')} ${d.base}</span>
      <small>${d.levels.map(availability).join(' → ')}</small></div>`).join('');
  }
  function configure(){
    if(!$('case-number').checkValidity()){
      $('case-number').reportValidity();return false;
    }
    const n=$('case-number').valueAsNumber,season=$('season').value;
    team=$('team').value;
    if(n!==scenario.number||season!==scenario.season){
      board=[];record=null;forget();
      scenario=D.draw(n,season);
      $('day-outlook').innerHTML=forecast();
      $('day-message').textContent=t('demand');
    }
    document.querySelector('.year-number').textContent=key();
    return true;
  }
  function start(plan){
    if(!mission&&!configure())return false;
    reset(D.create(plan,regions,scenario,limit()));
    return true;
  }
  function reset(state,from=null){
    s=state;scenario=s.scenario;
    record=null;selected=0;expanded=false;autoWatch=false;
    focus=null;branch=from;stopAt=null;reached=false;
    brief=!!mission?.start&&s.now===mission.start&&from==null;
    updateSelection();
    if(brief)selected=mission.call??(mission.id==='handover'?1:0);
  }
  // Each mission has its own plan and comparison. Free play survives a trip through the menu.
  function launch(index){
    stop();
    const next=M.list[index]||null;
    slots.set(mission,{plan:ui.plan(),scenario,team,board,prior:record||ui.previous()});
    const saved=slots.get(next);
    mission=next;
    board=saved?.board||[];team=saved?.team||team;
    if(!mission){
      scenario=saved?.scenario||D.draw(ui.number,'winter');record=null;
      return ui.load(saved?.plan||Y.preset('rotor'),saved?.prior||null,false);
    }
    const valid=saved&&Y.valid(saved.plan,regions,mission.limit);
    const state=M.begin(mission,regions,valid?saved.plan:undefined);
    reset(state);
    ui.load(state.plan,saved?.prior||null,brief);
    if(mission.id==='local'&&brief){
      const panel=$('year-desk').querySelector('.local-case');
      panel?.querySelector('h3')?.focus({preventScroll:true});
      panel?.scrollIntoView({block:'center',inline:'nearest'});
    }
  }
  function launchURL(){
    const i=M.list.findIndex(m=>m.id===params.get('mission'));
    if(i<0)return false;
    launch(i);return true;
  }
  function retry(){
    const prior=record;
    if(!mission)return ui.replay();
    reset(M.begin(mission,regions,record.plan));
    ui.load(s.plan,prior,brief);
  }
  function rewind(unit){
    const p=points[point],prior=record;
    reset(M.rewind(prior,regions,p),p.time);
    if(p.call!=null)selected=p.call;
    if(unit!=null){
      if(D.upcoming(s,selected).some(o=>o.unit===unit))D.reserve(s,selected,unit);
      else D.assign(s,selected,unit);
    }
    ui.load(s.plan,prior,true);
    if(unit!=null)watch();
  }
  // Use the same advance for the map's interpolation and the next clock update.
  // Watch the two dispatch dilemmas minute by minute, then move faster between calls.
  function watchMinutes(){
    const c=s.calls[selected];
    const job=status(c)?.job;
    const closeUp=stopAt!=null||(mission?.id==='reserve'&&selected===0);
    const stride=closeUp?1:job?2:4;
    const boundary=job?.end??c.reservation?.ready??D.next(s);
    return Math.min(stride,boundary-s.now,(stopAt??D.end)-s.now,D.end-s.now);
  }
  function progress(){
    const c=s.calls[selected];
    return {index:c.region,...status(c),call:c,label:c.id,time:s.now,limit:D.end,
      stepMs:autoWatch?ui.watchMs:undefined,minutes:autoWatch?watchMinutes():1};
  }
  function handoverLine(h){
    return `<div class="handoff"><b>${t('shiftStart')} · ${h.t}</b> <span>${t('carry')} ${h.carried}</span>
      <span>${t('running')} ${h.working}</span><span>${t('down')} ${h.down}</span></div>`;
  }
  function callButton(c,i){
    const st=status(c);
    if(!st)return '';
    const complete=st.phase==='complete', expired=s.now===D.end&&!complete;
    const text=complete?t(c.recovery.end<=deadline(c)?'onTime':'late'):expired?t('unmet'):t(st.phase);
    const elapsed=(complete?c.recovery.end:s.now)-c.at;
    const detail=c.reservation?t('booking')+' · '+label(s.units[c.reservation.unit])+' → '+c.reservation.ready:st.job?label(st.job)+' · '+Math.round(st.progress*100)+'%':
      complete?t('complete')+' '+c.recovery.end:t('wait')+' '+min(st.wait);
    return btn('choose-'+i,`<span class="between"><b><span class="call-key">${c.id}</span>${short(c.region)}</b>
      <strong class="${expired||elapsed>Y.target?'late':''}">${text}</strong></span>
      <small>${c.surge?'<b class="surge">'+t('surge')+'</b> · ':''}${t('arrived')} ${c.at} · ${t('due')} ${deadline(c)} · ${t(c.air?'any':'foot')}</small>
      <span class="between"><span>${detail}</span><b>${min(elapsed)}</b></span>
      ${st.job?'<progress value="'+st.progress+'" max="1"></progress>':''}`,'annual-call',pressed(selected===i));
  }
  function choices(){
    const c=s.calls[selected],st=status(c),list=D.choices(s,selected);
    const title=st.phase==='searchWait'?t('search'):st.phase==='queued'?t('recover'):t(st.phase);
    const next=D.decision(s);
    return `<div class="assign">
      <div class="between"><h3>${c.id} · ${short(c.region)}</h3><b>${t('due')} ${deadline(c)}</b></div>
      <small>${title} · ${t(c.air?'any':'foot')}</small>
      ${list.map(o=>{
        const u=s.units[o.unit],home=u.home==null?'':' · '+short(u.home);
        return btn('send-'+o.unit,`<span><b>${t('assign')} · ${label(u)}</b>${home}${o.breakAfter?'<small>'+t('after')+' · '+rest(u)+' '+min(D.downtime[u.kind])+'</small>':''}</span>
          <span><strong>${min(o.length)} → ${o.finish}</strong>${view.timing(o,c)}</span>`,'offer');
      }).join('')}
      ${view.nextUnits(s,selected)}
      ${list.length||c.reservation?'':next>=0?btn('choose-'+next,t('nextDecision')+' · '+s.calls[next].id+' →','link'):
        st.wait!=null?'<p>'+t('later')+'</p>':st.job?'<p>'+label(st.job)+' → '+st.job.end+'</p>':''}
      </div>`;
  }
  function servicePreview(u,now){
    const duration=D.downtime[u.kind],finish=now+duration;
    const timing=finish>=D.end?t('servicePastEnd'):t('serviceEnds')+' '+finish;
    return t('oneJobLeft')+' · '+t('early')+' · '+rest(u)+' '+min(duration)+' · '+timing;
  }
  function units(){
    return s.units.map((u,i)=>{
      const job=D.current(u,s.now),pause=D.resting(u,s.now);
      const info=job?t('busy')+' · '+job.id+' → '+job.end:pause?rest(u)+' → '+pause.end:
        t(Y.ready(u.kind,D.level(s))?'free':'blocked');
      const reserved=D.reserved(s,i);
      const autoBreak=job&&u.breaks.find(b=>b.start===job.end);
      return `<div class="duty">
        <div class="between"><span><i class="dot ${u.kind}"></i>${label(u)}${u.home==null?'':' · '+short(u.home)}</span><b>${info}</b></div>
        ${autoBreak?'<small>'+rest(u)+' · '+autoBreak.start+' → '+autoBreak.end+'</small>':''}
        ${reserved?'<small class="book-note">'+t('booking')+' · '+reserved.id+' · '+reserved.reservation.ready+' → '+reserved.reservation.finish+'</small>':''}
        ${D.canService(s,i)?btn('service-'+i,servicePreview(u,s.now),'link'):''}
        </div>`;
    }).join('');
  }
  function downtimeSummary(state){
    if(state.now>=D.end)return '';
    const rows=state.units.map(u=>{
      const pause=D.resting(u,state.now);
      if(!pause)return '';
      const timing=pause.end>=D.end?t('servicePastEnd'):
        t('timeLeft')+' '+min(pause.end-state.now)+' · '+t('serviceEnds')+' '+pause.end;
      return '<div><b>'+label(u)+' · '+rest(u)+'</b> · '+timing+'</div>';
    }).join('');
    return rows?'<div class="inner">'+rows+'</div>':'';
  }
  function operations() {
    const now=s.now,finished=now===D.end,step=Math.min(5,Math.floor(now/D.shift));
    const received=s.calls.filter(c=>c.at<=now);
    const live=received.filter(c=>D.open(s,c));
    const closed=received.filter(c=>!D.open(s,c));
    const list=calls=>calls.map(c=>callButton(c,s.calls.indexOf(c))).join('');
    const waiting=live.filter(c=>status(c).wait!=null);
    const pending=D.decision(s)>=0;
    const playing=isPlaying(),watching=playing&&autoWatch;
    const figures=finished?'':view.live(mission,s,branch);
    if(brief)return `<section class="panel shift-panel">${figures}${view.dilemma(mission,s)}
      ${!finished&&now%D.shift===0?handoverLine(D.handover(s,now)):''}
      ${list(live)}<div class="units"><b>${t('units')}</b>${units()}</div></section>`;
    return `<div class="between shift-nav"><div class="days-strip">
      ${[0,1,2].map(n=>`<span class="${n===Math.floor(step/2)?'active':''}">${dayLabel(n+1)}<i class="${2*n<=step?'past':''}"></i><i class="${2*n+1<=step?'past':''}"></i></span>`).join('')}</div>
      <div class="actions">${finished?btn('returnReport',t('results')+' →','primary'):
        btn('jump',t('jump'))+btn('finish',t('finish')+' →','primary')}</div></div>
      <section class="panel shift-panel">
        ${figures}${reached?view.pausePanel(s.calls[selected]):''}<div class="clock">
          <div class="between"><strong>${t('now')} ${now} <small>/ 270</small></strong><b>${finished?t('end'):t('shift')+' '+(step+1)+' / 6'}</b></div>
          <div class="flight-line"><b>${t('windows')} · ${availability(D.level(s))}</b><span>${step*D.shift} → ${(step+1)*D.shift}</span></div>
          ${finished?'':watching?`<div class="actions">${btn('manual','Ⅱ '+t('takeOver'),'primary')}</div>
            <small>${t('watchNote')}</small>`:`<div class="actions">
            ${pending?btn('fill',t('fill'),'primary'):btn('play',playing?'Ⅱ '+t('pause'):'▶ '+t('play'),'primary')}
            ${btn('event',pending?t('waitEvent'):t('next'))}${btn('watchRun','▶ '+t('watchRun'))}
          </div><small>${t('pauseHelp')}</small>`}
          ${btn('map',t('map')+' ↓','phone')}
        </div>
        <div class="shift-body">${!finished&&now&&now%D.shift===0?handoverLine(D.handover(s,now)):''}
        <div class="queue"><b>${t('openCases')} ${live.length}</b><span>${t('queue')} ${waiting.length} · ${t('complete')} ${closed.length}</span></div>
        ${!watching&&!finished&&live.length?choices():''}
        ${live.length?list(live):'<div class="inner">'+t('noQueue')+'</div>'}
        ${downtimeSummary(s)}
        <div class="units"><b>${t('units')} · ${money(Y.cost(s.plan))}</b>${units()}</div>
        ${closed.length?`<details id="closed-list" ${expanded||finished?'open':''}><summary>${t('closedCalls')} · ${closed.length}</summary>${list(closed)}</details>`:''}
        </div><details id="rules" ${ui.rules()?'open':''}><summary>${t('rules')}</summary><p>${t('dispatch')}</p><p>${t('upkeep')}</p><p>${t('model')}</p><p>${t('timeRule')}</p></details>
      </section>`;
  }
  function updateSelection(preferArrival=false){
    const next=D.decision(s);
    const arrivals=s.calls.findLastIndex(c=>c.at===s.now);
    if(next>=0)selected=next;
    else if(status(s.calls[selected])?.job||s.calls[selected].reservation)return;
    else if(autoWatch&&s.calls.some(c=>status(c)?.job))selected=s.calls.findIndex(c=>status(c)?.job);
    else if(preferArrival&&arrivals>=0)selected=arrivals;
    else if(!D.open(s,s.calls[selected])){
      const i=s.calls.findIndex(c=>D.open(s,c));
      if(i>=0)selected=i;
    }
  }
  function complete(){
    stop();
    if(!record){
      record=D.report(s);
      record.team=team;
      if(mission&&M.cleared(mission,record))cleared.add(M.list.indexOf(mission));
      points=M.markers(record,mission?.start);
      if(mission?.call!=null)points[0].call=mission.call;
      else if(!mission?.start||mission.id==='reserve')points[0].call=0;
      point=Math.max(0,points.findIndex(p=>p.kind==='reserve'&&
        [record.calls[p.call].search,record.calls[p.call].recovery].some(j=>j?.reservedAt===p.time&&
          j.kind===record.units[p.unit].kind&&j.number===record.units[p.unit].number)));
      board=board.filter(r=>r.team!==team).concat(record);
      estimate=D.compare(record,regions,extraKind,extraHome);
    }
    summary(record);
  }
  function step(until,auto=false){
    D.advance(s,until,auto);
    if(s.now===D.end){complete();return;}
    updateSelection(true);
    if(D.decision(s)>=0||s.now%D.shift===0)stop();
    if(isPlaying())refresh();else render();
  }
  function tick(){
    if(D.decision(s)>=0){stop();render();return;}
    step(s.now+1);
  }
  function manual(){
    stop();brief=false;autoWatch=false;reached=false;stopAt=null;
  }
  function watch(){
    autoWatch=true;
    D.fill(s);
    if(stopAt==null)updateSelection();
    ui.watch();
    if(stopAt!=null)document.querySelector('.shift-panel').scrollIntoView({block:'start'});
  }
  // Do not replace the controls between pointer-down and click during playback.
  function refresh(){
    const desk=$('year-desk'),markup=document.createElement('template');
    api.remember();
    markup.innerHTML=operations();
    for(const selector of ['.days-strip','.live-figures','.clock>.between','.flight-line','.shift-body']){
      const node=desk.querySelector(selector);
      const active=node.contains(document.activeElement)?document.activeElement.dataset.do:null;
      node.replaceChildren(...markup.content.querySelector(selector).childNodes);
      if(active)node.querySelector('[data-do="'+active+'"]')?.focus({preventScroll:true});
    }
    ui.paintMap(true);
  }
  function showLocalResult(){
    const desk=$('year-desk'),active=document.activeElement;
    const follow=!active||active===document.body||desk.contains(active)||$('year-follow').contains(active);
    render(false);
    const panel=desk.querySelector('.decision-stop');
    if(!panel)return;
    panel.setAttribute('role','group');
    panel.setAttribute('tabindex','-1');
    panel.setAttribute('aria-label',panel.querySelector('.between').innerText+' '+panel.querySelector('p').innerText);
    if(!follow)return;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'center',inline:'nearest'});
  }
  function watchTick(){
    const current=s.calls[selected];
    const moving=status(current)?.job;
    D.advance(s,s.now+watchMinutes(),true);
    if(s.now===D.end){complete();return;}
    if(s.now===stopAt){
      manual();reached=true;selected=mission.call;
      showLocalResult();return;
    }
    D.fill(s);
    // Keep a completed recovery on screen for one frame before following the next unit.
    if(stopAt==null&&!(moving&&current.recovery?.end===s.now))updateSelection();
    refresh();
  }
  function focusLocalChoice(action){
    const button=$('year-desk').querySelector('[data-do^="'+action+'-"]');
    if(!button)return;
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'center',inline:'nearest'});
  }
  function handles(name){
    return ['choose','send','service','fill','event','jump','finish','returnReport','review','record','another','print',
      'book','cancelNext','branch','localBook','localSend','restartLocal',
      'mission','exit','advance','rewind','watchRun','impact','manual','hold','charge','respond','retryMission'].includes(name);
  }
  function action(name,n) {
    // Continuing a paused booking should still stop when the chosen team returns.
    if(name==='watchRun'&&autoWatch&&stopAt!=null)return watch();
    manual();
    switch(name){
      case 'book':D.reserve(s,selected,n);break;
      case 'cancelNext':D.cancel(s,n);break;
      case 'branch':return rewind(n);
      case 'localBook':case 'localSend':{
        if(name==='localBook')D.reserve(s,selected,n);
        else D.assign(s,selected,n);
        const c=s.calls[selected];
        stopAt=c.reservation?.finish??c.recovery.end;
        return watch();
      }
      case 'restartLocal':{
        const alternative=s.calls[mission.call].recovery.reservedAt!=null?'localSend':'localBook';
        reset(M.begin(mission,regions));
        ui.load(s.plan,ui.previous(),true);
        focusLocalChoice(alternative);
        return;
      }
      case 'mission':return launch(n);
      case 'exit':return launch(-1);
      case 'advance':return launch(M.list.indexOf(mission)+1);
      case 'retryMission':return retry();
      case 'rewind':return rewind();
      case 'impact':focus=n;break;
      case 'charge':D.service(s,3);return watch();
      case 'respond':selected=0;D.assign(s,selected,n);return watch();
      case 'hold':case 'watchRun':return watch();
      case 'choose':selected=n;break;
      case 'send':D.assign(s,selected,n);updateSelection();break;
      case 'service':D.service(s,n);updateSelection();break;
      case 'fill':D.fill(s);updateSelection();break;
      case 'event':return step(D.next(s));
      case 'jump':return step((Math.floor(s.now/D.shift)+1)*D.shift,true);
      case 'finish':return step(D.end,true);
      case 'returnReport':return complete();
      case 'review':selected=s.calls.findIndex(c=>c.region===n);return ui.follow();
      case 'record':selected=n;return ui.follow();
      case 'another':team=groups[(groups.indexOf(team)+1)%groups.length];return retry();
      case 'print':window.print();return;
    }
    render();
    if(name==='choose'){
      const target=document.querySelector('.assign')||$('year-map');
      if(target.getBoundingClientRect().top<0||target.getBoundingClientRect().top>innerHeight)target.scrollIntoView({block:'start'});
    }
  }
  function investment(){
    const extra=estimate[0].extra.paid;
    const arrow=(row,k)=>row.base[k]+' → '+row.extra[k];
    return `<div class="invest-data" aria-live="polite">
      <b>${t('paid')} · ${record.paid} → ${money(extra)}</b>
      <table><thead><tr><th>${t('season')}</th><th>${t('onTime')}</th><th>${t('unmet')}</th><th>${t('longest')} (${t('min')})</th></tr></thead>
      <tbody>${estimate.map(r=>`<tr class="${r.season===scenario.season?'highlight':''}"><th>${t(r.season)}<small>${r.base.total} ${t('calls')}</small></th>
        <td>${arrow(r,'onTime')}</td><td>${arrow(r,'unmet')}</td><td>${arrow(r,'longest')}</td></tr>`).join('')}</tbody></table>
    </div>`;
  }
  function change(id){
    if(id==='checkpoint'){
      point=Number($('checkpoint').value);
      $('alternatives').innerHTML=view.choicesTable(record,points[point]);
      return;
    }
    if(['season','case-number','team'].includes(id)){configure();return;}
    if(!['investment','extra-place'].includes(id))return;
    extraKind=$('investment').value;
    extraHome=Number($('extra-place').value);
    $('extra-place').parentElement.hidden=!Array.isArray(record.plan[extraKind]);
    estimate=D.compare(record,regions,extraKind,extraHome);
    $('investment-report').innerHTML=investment();
  }
  function teamRow(r){
    return `<div class="team-row"><b>${group(r.team)}</b>
      <span>${t('onTime')} <strong>${r.onTime}/${r.total} (${Math.round(100*r.onTime/r.total)}%)</strong></span>
      <span>${t('unmet')} <strong>${r.unmet}</strong></span>
      <span>${t('longest')} <strong>${min(r.longest)}</strong></span>
      <span>${t('paid')} <strong>${r.paid}</strong></span>
      <small>${description(r.plan)} · ${t('manual')} ${r.manual} · ${t('earlyCount')} ${r.early} · ${t('coverage')} ${r.coverage}/8</small></div>`;
  }
  function results(){
    const r=record,base=estimate.find(a=>a.season===scenario.season).base;
    const gaps=regions.map((_,i)=>r.byRegion[i].onTime?'':short(i)).filter(Boolean);
    const details=r.calls.map((c,i)=>`<div class="log-row">
      ${btn('record-'+i,c.id+' · '+short(c.region)+' ↗','link')}
      <b>${t(c.elapsed==null?'unmet':c.onTime?'onTime':'late')}</b>
      <small>${t('arrived')} ${c.at} · ${t('locate')} ${min(c.locate)} · ${t('totalTime')} ${min(c.elapsed)} · ${t('wait')} ${min(c.wait)}</small>
      <small>${[c.search,c.recovery].filter(Boolean).map(j=>label(j)+' ('+t(j.reservedAt!=null?'booking':j.auto?'auto':'manual')+')').join(' → ')}</small>
      </div>`).join('');
    const prior=ui.previous();
    return `<div class="annual-results days-results">
      ${mission?view.banner(mission,r,'done'):''}
      <section class="score pad"><h2>${key()} · ${t('sample')}</h2>${totals(r)}
        <div class="annual-stats secondary">${badge('coverage',r.coverage+'/8')}${badge('perCase',fixed(r.perCase))}
          ${badge('locate',min(fixed(r.locate)))}${badge('totalTime',min(fixed(r.elapsed)))}</div>
        <p>${description(r.plan)}</p><small>${t('waiting')} ${t('rateHelp')}</small></section>
      <div class="actions">${mission?btn('retryMission',t('tryMission'),'primary'):btn('replay',t('replay'),'primary')}
        ${mission&&mission!==M.list.at(-1)?btn('advance',t('nextMission')+' →'):''}
        ${btn('another',t('another'))}${btn('print',t('print'))}</div>
      ${view.controls(r,points,point)}
      ${view.impact(r,prior||base,!!prior,focus)}
      ${compare()}
      <section class="panel inner policy"><h2>${t('policy')}</h2>
        <p>${t('manual')} ${r.manual} · ${t('auto')} ${r.automatic} · ${t('earlyCount')} ${r.early}</p>
        ${r.orders.some(o=>o.type==='reserve')?`<p>${t('bookDetails')} ${r.orders.filter(o=>o.type==='reserve').length} · ${t('withdrawn')} ${r.orders.filter(o=>o.type==='cancel').length}</p>`:''}
        <b>${t('baseline')}</b>${totals(base)}
        <p>${t('noTimely')} · ${gaps.length?gaps.join(', '):t('allCovered')}</p><b>${t('focus')}</b></section>
      <section class="panel inner daily"><h2>${t('daily')}</h2>
        ${r.byDay.map((d,i)=>`<div class="cohort"><b>${dayLabel(i+1)}</b><span>${t('onTime')} ${d.onTime}/${d.total}</span><span>${t('unmet')} ${d.unmet}</span></div>`).join('')}
        <details><summary>${t('handovers')}</summary>${r.handovers.map(handoverLine).join('')}</details>
        <details><summary>${t('serviceLog')}</summary>${details}</details></section>
      <section class="panel inner team-board"><h2>${t('board')}</h2><p>${t('boardHelp')}</p>${board.map(teamRow).join('')}</section>
      ${regionalTable()}
      <section class="panel inner invest"><h2>${t('backup')}</h2><p>${t('extra')}</p>
        <label>${t('add')}<select id="investment">${Y.types.map(k=>choice(k,t(k)+' +'+money(Y.prices[k]),extraKind)).join('')}</select></label>
        <label ${Array.isArray(r.plan[extraKind])?'':'hidden'}>${t('station')}<select id="extra-place">${options(extraHome)}</select></label>
        <div id="investment-report">${investment()}</div></section>
      ${utilisation()}
    </div>`;
  }
  function save(C,stage){
    const log=stage==='plan'?{kind:'days',season:scenario.season,number:scenario.number,
      plan:ui.plan(),mission:mission?.id??null}:C.daysLog(s,mission);
    const row=r=>({log:C.daysLog(r,mission),team:r.team});
    return {log,stage,selected,team,brief,reached,stopAt,autoWatch,branch,cleared:[...cleared],
      board:board.map(row),prior:ui.previous()?row(ui.previous()):null};
  }
  function restore(C,v){
    const planning=v.stage==='plan',data=C.replay(v.log,planning);
    C.check(v.log.kind==='days'&&groups.includes(v.team)&&Array.isArray(v.cleared)&&
      v.cleared.every(i=>C.whole(i,0,M.list.length-1))&&Array.isArray(v.board)&&v.board.length<=groups.length);
    function row(o){
      C.check(C.key(o.log)===C.key(v.log)&&groups.includes(o.team));
      const r=C.replay(o.log).r;
      C.check(r);
      return {...r,team:o.team};
    }
    const prior=v.prior?row(v.prior):null,restored=v.board.map(row);
    if(!planning){
      C.check(C.whole(v.selected,0,data.s.calls.length-1)&&data.s.calls[v.selected].at<=data.s.now);
      C.check(v.stage!=='results'||data.r);
      if(v.brief)C.check(data.mission?.start&&data.s.now===data.mission.start&&
        C.equal(data.s.orders,M.begin(data.mission,regions).orders));
      if(v.stopAt!=null)C.check(data.mission?.id==='local'&&C.whole(v.stopAt,data.s.now+1,D.end));
      if(v.reached)C.check(data.mission?.id==='local'&&data.s.calls[data.mission.call].recovery?.end===data.s.now);
    }
    stop();slots.clear();cleared.clear();v.cleared.forEach(i=>cleared.add(i));
    mission=data.mission||null;team=v.team;board=restored;scenario=data.scenario;record=null;
    extraKind='ground';extraHome=7;
    if(!planning){
      reset(data.s,C.whole(v.branch,0,D.end)?v.branch:null);
      selected=v.selected;brief=!!v.brief;reached=!!v.reached;stopAt=v.stopAt;autoWatch=!!v.autoWatch;
    }
    return {plan:data.plan,prior,finished:!!data.r};
  }
  const api={save,restore,complete,team:()=>team,log:C=>C.daysLog(s,mission),
    menu:()=>mission?'':view.menu(cleared),key,setup,forecast,progress,operations,action,change,tick,start,results,limit,preset,presetKey,launchURL,watchTick,manual,handles,
    watching:()=>autoWatch,foci:()=>scenario.forecast,canPlay:()=>!brief&&s.now<D.end&&(isPlaying()||D.decision(s)<0),
    remember:()=>{if($('closed-list'))expanded=$('closed-list').open;}};
  return api;
}
