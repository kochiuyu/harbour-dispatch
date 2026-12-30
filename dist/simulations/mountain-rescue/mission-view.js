function createMissionView(ui) {
  'use strict';
  const M=RescueMissions,D=RescueDays,Y=RescueYear;
  const {btn,t,label,short,min,money}=ui;
  const marks=[
    '<path d="M7 12h23v16H7zM33 17v6M21 8l-7 13h8l-4 11"/>',
    '<path d="M7 8h26M19 8v7M6 12l2 6 9-3h8q7 0 10 9H16L8 18M25 16l3 8M15 30h17l3-2M20 24v6m9-6v6M4 18h5"/>',
    '<path d="M5 30l9-15 5 8 6-11 11 18zM9 30h23M18 31l6-8-2-3 5-4M5 10h9M10 6v8"/>',
    '<path d="M20 7a13 13 0 1 1-12 8M4 7h10v10M20 12v9l7 4"/>'
  ];
  const emblem=(i,ok=false)=>`<span aria-hidden="true" class="patch"><svg viewBox="0 0 40 40">${ok?'<path d="M8 20l8 8 16-17"/>':marks[i]}</svg></span>`;
  const title=m=>t(m.id+'Title');
  const heading=m=>t('mission')+' 0'+(M.list.indexOf(m)+1)+' · '+title(m);
  const home=()=>btn('exit',t('menu')+' ↗','link');
  function menu(cleared){
    return `<section class="missions">
      <div class="between"><h2>${t('missions')}</h2><small>${t('progress')} · ${cleared.size} / ${M.list.length}</small></div>
      <div class="course">${M.list.map((m,i)=>btn('mission-'+i,
        emblem(i,cleared.has(i))+`<span class="mission-line"><small>0${i+1} · ${cleared.has(i)?t('doneGoal'):t(m.season)}</small>
          <strong>${title(m)}</strong><span>${t(m.id+'Intro')}</span></span><b aria-hidden="true">→</b>`,'trail trail-'+i)).join('')}</div>
    </section>`;
  }
  const metric=k=>t(k==='coverage'?'regionsMet':k);
  function goals(m,values,done=false){
    const keys=m?Object.keys(m.goals):['onTime','coverage','longest'];
    return `<div class="goal-set">${keys.map(k=>{
      const goal=m?.goals[k],cap=k==='longest'||k==='unmet';
      const current=values?.[k],met=done&&M.pass(k,current,goal);
      const target=goal==null?'':(cap?goal===0?'0':'≤ '+goal:'≥ '+goal);
      const text=v=>v+(k==='longest'?' '+t('min'):'');
      return `<span class="${done?met?'met':'miss':''}">${done?met?'✓ ':'× ':''}${metric(k)} <b>${values?text(current)+(m?' · '+t('goal')+' '+text(target):''):text(target)}</b></span>`;
    }).join('')}</div>`;
  }
  function banner(m,values,stage){
    const done=stage==='done',ok=done&&M.cleared(m,values);
    return `<section class="mandate ${done?ok?'success':'try':''}">
      <div class="between"><h2>${done?(ok?'✓ '+t('doneGoal'):t('missedGoal'))+' · ':''}${heading(m)}</h2>${home()}</div>
      ${stage==='plan'?'<p>'+t(m.id+'Task')+'</p>':''}
      ${goals(m,values,done)}
      ${done?'<p>'+t(m.id+'Reflect')+'</p>':stage==='plan'?'<small>'+t('rule')+'</small>':''}
    </section>`;
  }
  function live(m,s,from){
    return `<div class="mission-live">
      ${m?'<div class="between"><strong>'+heading(m)+'</strong>'+home()+'</div>':''}
      ${from!=null?'<b class="branch-time">↶ '+t('replaying')+' '+from+'</b>':''}
      <div class="live-figures"><small>${t('soFar')}</small>${goals(m,M.score(s))}</div>
      </div>`;
  }
  function timing(o,c){
    if(o.finish>D.end)return '<small class="late">'+t('afterLimit')+'</small>';
    const delta=c.at+Y.target-o.finish;
    return `<small class="${delta<0?'late':'ok'}">${c.search?t(delta<0?'late':'onTime'):t('reserveTime')} · ${min(c.search?o.finish-c.at:delta)}</small>`;
  }
  function nextUnits(s,i){
    const c=s.calls[i],q=c.reservation;
    const after=o=>{
      if(!o.breakAfter||o.finish>=D.end)return '';
      const kind=s.units[o.unit].kind;
      return '<small>'+t('after')+' · '+t(kind==='scout'?'chargeScout':'rest')+' '+min(D.downtime[kind])+' → '+(o.finish+D.downtime[kind])+'</small>';
    };
    if(q)return `<div class="booked">
      <strong>${t('booking')} · ${label(s.units[q.unit])}</strong>
      <span>${t('startsAt')} ${q.ready} → ${q.finish} · ${t('untilReady')} ${min(q.ready-s.now)}</span>
      ${timing(q,c)}${after(q)}
      ${btn('cancelNext-'+i,t('cancelNext'),'link')}</div>`;
    const later=D.upcoming(s,i);
    if(!later.length)return '';
    const first=D.choices(s,i)[0];
    return `<div class="coming"><strong>${t('upcoming')}</strong>
      ${later.map(o=>{
        const u=s.units[o.unit],busy=D.current(u,s.now);
        const block=busy?t('onCall')+' '+busy.id:u.kind==='scout'?t('chargeScout'):t('rest');
        return btn('book-'+o.unit,`<span><b>${t('bookNext')} · ${label(u)}</b>
          <small>${short(u.home)} · ${block} · ${t('untilReady')} ${min(o.ready-s.now)}</small>${after(o)}</span>
          <span><strong>${o.ready} → ${o.finish}</strong>${timing(o,c)}</span>`,'offer'+(o.finish<first?.finish?' saves':''));
      }).join('')}
      <small>${t('reserveHint')}</small></div>`;
  }
  function deadlineLabel(elapsed){
    return elapsed===Y.target?t('rightOnTime'):t(elapsed>Y.target?'overBy':'beforeDue')+' · '+min(Math.abs(elapsed-Y.target));
  }
  function localChoice(m,s){
    const i=m.call,c=s.calls[i],now=s.now,age=now-c.at;
    const options=[D.choices(s,i)[0],D.upcoming(s,i)[0]];
    const scale=Math.max(Y.target,...options.map(o=>o.finish-c.at));
    const pct=v=>100*v/scale+'%';
    const cards=options.map(o=>{
      const u=s.units[o.unit],wait=(o.ready??now)-now;
      const bar=`<span class="bar-path" aria-hidden="true">
        <i class="elapsed" style="width:${pct(age)}"></i>
        <i class="part-2" style="width:${pct(wait)}"></i>
        <i class="part-3" style="width:${pct(o.length)}"></i>
        <b style="left:${pct(Y.target)}"></b></span>`;
      return btn((wait?'localBook-':'localSend-')+o.unit,`<span class="between"><b>${t(wait?'bookNext':'launchNow')} · ${short(u.home)}</b><b>${min(o.finish-c.at)}</b></span>
        ${bar}<span class="phase-key">${['timeUsed','untilReady','recovering'].map((k,j)=>`<span>
          <i class="${['elapsed','part-2','part-3'][j]}"></i>${t(k)} <b>${[age,wait,o.length][j]}</b></span>`).join('')}</span>
        <small>${label(u)} · ${t('startsAt')} ${o.ready??now} → ${o.finish}</small>
        <small><b>${deadlineLabel(o.finish-c.at)}</b></small>`,'local-pick');
    }).join('');
    return `<section class="dilemma local-case">
      <div class="between" id="local-deadline"><b>${t('now')} ${now} · ${c.id} · ${t('due')} ${c.at+Y.target}</b>
        <span>${t('missionFacts')} · ${money(Y.cost(s.plan))}</span></div>
      <h3 id="local-question" tabindex="-1" aria-describedby="local-deadline local-key">${t('localTask')}</h3><small id="local-key">${t('forecastKey')}</small>${cards}
      <small>${t('pauseAtEnd')}</small><div class="between">${btn('manual',t('manualInstead'),'link')}${btn('map',t('map')+' ↓','phone')}</div>
      </section>`;
  }
  function pausePanel(c){
    const elapsed=c.recovery.end-c.at;
    const text=deadlineLabel(elapsed);
    return `<section class="decision-stop"><div class="between" id="local-outcome"><b>${t('callOutcome')} · ${c.id} · ${short(c.region)}</b>
      <strong class="${elapsed>Y.target?'late':'ok'}">${text}</strong></div>
      <p id="local-timing">${t('totalTime')} <b>${min(elapsed)}</b> · ${t('wait')} ${min(D.queue(c,c.recovery.end))} · ${label(c.recovery)}</p>
      <div class="actions">${btn('restartLocal','<span aria-hidden="true">↶</span> '+t('againHere'),'','aria-describedby="local-outcome local-timing"')}${btn('watchRun',t('continueWatch')+' →','primary')}</div></section>`;
  }
  function dilemma(m,s){
    if(m.id==='local')return localChoice(m,s);
    const options=m.id==='handover'?
      btn('hold',t('keepReady'))+btn('charge',t('rechargeNow')+' · '+min(D.downtime.scout)):
      D.choices(s,0).map(o=>btn('respond-'+o.unit,`<span>${label(s.units[o.unit])}${s.units[o.unit].home==null?'':' · '+short(s.units[o.unit].home)} → ${o.finish}</span>${timing(o,s.calls[0])}`)).join('');
    return `<section class="dilemma">
      <div class="between"><b>${t('now')} ${s.now} · ${t('windows')} · ${ui.availability(D.level(s))}</b>
        <span>${t('missionFacts')} · ${money(Y.cost(s.plan))}</span></div>
      <h3>${t(m.id+'Task')}</h3>
      <small>${t(m.id==='handover'?'shortQueue':'goalTime')}</small>
      <div class="forks">${options}</div>
      <small>${t('briefing')}</small>
      <div class="between">${btn('manual',t('manualInstead'),'link')}${btn('map',t('map')+' ↓','phone')}</div>
    </section>`;
  }
  function pointLabel(r,p){
    const c=r.calls[p.call];
    const prefix=p.time+' · ';
    const action={start:'startPoint',handover:'shiftStart',break:'early',arrival:'arrived',located:'locatedPoint',
      search:'searching',recover:'recovering',reserve:'bookNext',cancel:'cancelNext'}[p.kind];
    return prefix+(p.unit==null?'':t('orderPoint')+' · ')+(c?c.id+' · '+short(c.region)+' · ':'')+
      t(action)+(p.unit==null?'':' · '+label(r.units[p.unit]));
  }
  function choicesTable(r,p){
    const rows=M.alternatives(r,ui.regions,p);
    if(!rows.length)return '';
    const call=r.calls[p.call];
    return `<h3>${t('compareOrders')}</h3>
      <p>${t('compareHint')}</p>
      <div class="branch-key"><b>${call.id} · ${short(call.region)} · ${t('now')} ${p.time}</b> <span>${t('due')} ${call.at+Y.target}</span></div>
      <div class="alternative-list">${rows.map(o=>{
        const u=r.units[o.unit];
        return `<div class="alternative">
          <div><strong>${label(u)}${u.home==null?'':' · '+short(u.home)}</strong>
            <small>${o.start>p.time?t('bookNext'):t('launchNow')} · ${t('startsAt')} ${o.start}
            ${o.unit===p.unit?' · <b>'+t('orderUsed')+'</b>':''}</small></div>
          <span>${call.id} · ${t('totalTime')}<b class="${o.elapsed!=null&&o.elapsed<=Y.target?'ok':'late'}">${o.elapsed==null?t('unmet'):min(o.elapsed)}</b></span>
          <span>${t('onTime')}<b>${o.onTime} / ${r.total}</b></span>
          <span>${t('unmet')}<b>${o.unmet}</b></span>
          <span>${t('longest')}<b>${min(o.longest)}</b></span>
          ${btn('branch-'+o.unit,t('testPick')+' →','','aria-label="'+t('testPick')+' · '+label(u)+'"')}</div>`;
      }).join('')}</div>`;
  }
  function controls(r,points,at){
    return `<section class="panel retry-box">
      <div><h2>${t('reviewChoice')}</h2><p>${t('rewindHelp')}</p></div>
      <div class="checkpoint">
      <select id="checkpoint" aria-label="${t('reviewChoice')}">${points.map((p,i)=>`<option value="${i}" ${i===at?'selected':''}>${pointLabel(r,p)}</option>`).join('')}</select>
      ${btn('rewind','↶ '+t('rewind'),'primary')}</div>
      <div id="alternatives" aria-live="polite">${choicesTable(r,points[at])}</div>
    </section>`;
  }
  const parts=['waitScout','searching','waitCrew','recovering'];
  function bars(before,c,baseKey){
    const durations=[before,c].map(M.timeline);
    const scale=Math.max(60,...durations.map(v=>v.reduce((a,b)=>a+b,0)));
    const percent=v=>100*v/scale+'%';
    return [before,c].map((row,i)=>{
      const text=t(row.elapsed==null?'unmet':row.onTime?'onTime':'late');
      return `<div class="compare-line"><div class="between">
        <b>${t(i?'thisRun':baseKey)}</b><strong class="${row.onTime?'ok':'late'}">${text}${row.elapsed==null?'':' · '+min(row.elapsed)}</strong></div>
        <div class="bar-path" aria-hidden="true">${durations[i].map((v,k)=>`<i class="part-${k}" style="width:${percent(v)}"></i>`).join('')}<b style="left:${percent(Y.target)}"></b></div>
        <div class="phase-key">${durations[i].map((v,k)=>v?`<span><i class="part-${k}"></i>${t(parts[k])} <b>${v}</b></span>`:'').join('')}</div>
        <small>${[row.search,row.recovery].filter(Boolean).map(j=>label(j)+' · '+j.start+' → '+Math.min(j.end,D.end)+(j.end>D.end?' ('+t('closing')+')':'')).join(' / ')}</small></div>`;
    }).join('');
  }
  function timeChange(a,c){
    const delta=(n,less,more,same)=>n===0?t(same):t(n<0?less:more)+' '+min(Math.abs(n));
    const finish=a.elapsed==null?t(c.elapsed==null?'bothUnfinished':'newlyFinished'):
      c.elapsed==null?t('nowUnfinished'):delta(c.elapsed-a.elapsed,'quickerRescue','slowerRescue','sameFinish');
    return finish+' · '+delta(c.wait-a.wait,'lessQueue','moreQueue','equalQueue');
  }
  function impact(r,base,previous,selected){
    const changes=M.differences(base,r);
    const priority=c=>(c.elapsed==null?1000:0)+c.wait;
    const focus=selected??changes[0]?.i??r.calls.map((c,i)=>({i,n:priority(c)})).sort((a,b)=>b.n-a.n)[0].i;
    const c=r.calls[focus];
    const change=i=>changes.find(v=>v.i===i);
    return `<section class="panel inner impact">
      <div class="between"><h2>${t('impact')}</h2><b>${t('changedCalls')} · ${changes.length}/${r.total}</b></div>
      <p>${t(previous?'previousNote':'baselineNote')} ${changes.length?'':t('sameCalls')}</p>
      <div class="call-pickers">${r.calls.map((row,i)=>{
        const diff=change(i),dir=diff?.change;
        return btn('impact-'+i,row.id+(dir>0?' ↑':dir<0?' ↓':diff?' •':''),dir>0?'better':dir<0?'worse':diff?'moved':'',ui.pressed(focus===i));
      }).join('')}</div>
      <div class="between"><strong>${c.id} · ${short(c.region)}</strong>${btn('record-'+focus,t('map')+' ↗','link')}</div>
      <div aria-live="polite" aria-atomic="true">
        <p><b>${c.id} · ${t('thisRun')}</b> · ${timeChange(base.calls[focus],c)}</p>
        <div class="pair">${bars(base.calls[focus],c,previous?'lastRef':'automaticRef')}</div>
      </div>
      <small>${t('timelineHelp')} ${t('symbolHelp')}</small>
    </section>`;
  }
  return {menu,banner,live,timing,dilemma,nextUnits,pausePanel,choicesTable,controls,impact};
}
