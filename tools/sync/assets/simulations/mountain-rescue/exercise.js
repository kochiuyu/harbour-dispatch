(() => {
  'use strict';
  if(window.RescueBoot?.failed)return;
  const L = LionService;
  const $ = id => document.getElementById(id);
  const desk = $('desk'), frame = $('lesson-map'), terrain = $('terrain');
  const narrow=window.matchMedia?.('(max-width:720px)');
  let mapRequested=false;
  const text = key => LionCopy[key][['en','zh-HK','zh-CN'].indexOf(document.documentElement.lang)];
  const minutes = n => n == null ? '—' : n + ' ' + text('min');
  const time = (n,inline=false) => document.documentElement.lang==='en'
    ? (inline?'minute ':'Minute ')+n : '第 '+minutes(n);
  const button = (action,label,style='',attr='') =>
    `<button type="button" data-act="${action}" class="${style}" ${attr}>${label}</button>`;
  const pressed = yes => 'aria-pressed="' + yes + '"';
  const select = (name, keys, value) => `<label>${text(name)}<select id="${name}">
    ${keys.map(k => `<option value="${k}" ${value===k?'selected':''}>${text(k)}</option>`).join('')}</select></label>`;
  const icons = {
    ground:'<circle cx="13" cy="6" r="3"/><path d="M12 12l5 1 3 8 5-4m-5-1-4 7 5 4v4m-5-8-6 8m15-17 2 17M9 11l-4 10 5 2 3-11Z"/>',
    scout:'<path d="M5 8v5l8 3m16-8v5l-8 3M2 8h7m16 0h7m-20 6h10l-1 6h-8ZM10 26l3-6m11 6-3-6"/><circle cx="17" cy="23" r="2"/>',
    air:'<path d="m3 12 3 8 9 2c1 3 4 4 8 4h5c6 0 2-8-4-10H13L5 13m14 3v-5m-9 0h18M17 29h13m-9-3v3m3-13v5h6M3 9v8"/>'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 34 34">${icons[key]}</svg>`;
  let mode = 'guided', forecast = 'clear', cap = 10, plan = {...L.presets.mixed};
  let scene = 'management', locked = null, previous = null, run, result;
  let timer = null, follow = 0, study = false, logOpen = false;
  const stepMs = 650;
  const stop = () => {
    if (timer===null) return;
    clearInterval(timer); timer=null;
    if (scene==='operations') sendMap();
  };
  const count = n => String(n).padStart(2,'0');
  const name = u => text(u.kind) + ' ' + u.number;
  const planName = p => Object.keys(L.prices).filter(k => p[k]).map(k => p[k] + ' × ' + text(k)).join(' · ');
  function banner() {
    return `<div class="steps">${['management','operations','debrief'].map((k,i) =>
      `<span ${scene===k?'aria-current="step"':''}><b>0${i+1}</b> ${text(k)}</span>`).join('')}</div>`;
  }
  // Keep this practice run separate so backing out always restores the student's plan.
  let practice = null;
  let coach=false,lastAttempt=null,assessed=null;
  const school=window.RescueClass?.mount({kind:'lion',root:$('rescue'),pause(){stop();render()},save,restore,afterRestore(){
    if(scene==='operations'&&focusTurn())return;
    const heading=desk.querySelector('.try-shift h3,h2');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
  }});
  const tip=k=>school&&coach?school.tip(k):'';
  function save(C){
    const planning=scene==='management';
    const log=planning?{kind:'lion',cap,plan,scenario:locked||L.draw(mode,forecast,()=>0)}:C.lionLog(run);
    return {scene,log,locked:!!locked,coach,follow,prior:previous?lastAttempt:null,
      practice:!practice?null:practice.run?C.lionLog(practice.run):true};
  }
  function restore(C,v,keep=false){
    const planning=v.scene==='management';
    C.check(['management','operations','debrief'].includes(v.scene)&&v.log.kind==='lion');
    const data=C.replay(v.log,planning),r=data.r;
    C.check(planning||C.whole(v.follow,0,data.s.calls.length-1));
    C.check(v.scene!=='debrief'||r);
    const prev=v.prior?C.replay(v.prior):null;
    if(prev)C.check(v.prior.kind==='lion'&&prev.r&&C.equal(prev.scenario,data.scenario));
    if(keep)C.check(prev&&v.locked&&!planning&&prev.cap===data.cap&&C.equal(prev.plan,data.plan));
    let warmup=null;
    if(v.practice){
      C.check(planning&&!v.locked);
      warmup={};
      if(v.practice!==true){
        C.check(v.practice.kind==='lion'&&v.practice.scenario.mode==='guided');
        warmup.run=C.replay(v.practice).s;
        C.check(L.pending(warmup.run)||L.ended(warmup.run));
      }
    }
    stop();
    ({plan,cap}=data);
    ({mode,forecast}=data.scenario);
    scene=v.scene;practice=warmup;coach=!!v.coach;study=logOpen=false;
    locked=v.locked?data.scenario:null;previous=prev?.r;lastAttempt=prev?.log;
    run=data.s;result=r;follow=planning?0:v.follow;
    assessed=keep?prev.s:null;
    render(true);
  }
  function firstShift() {
    const s = practice.run;
    const c = s?.calls[0];
    const step = !s ? 1 : L.ended(s) ? 3 : 2;
    const tile = (action, kind, title, sub) =>
      `<button type="button" class="try-option" data-act="${action}">${icon(kind)}
        <span><b>${title}</b><small>${sub}</small></span></button>`;
    let heading, body;
    if (!s) {
      heading = text('spend');
      body = `<p>${text('spendTip')}</p>
        <div class="try-choices">
          ${tile('pick-ground','ground',text('addTeam'),text('teamWhy'))}
          ${tile('pick-mixed','air',text('addAir'),text('airWhy'))}
        </div>`;
    } else if (step===2) {
      heading = text('located')+' · '+time(s.now);
      body = `<p>${text('foundTip')}</p>
        <strong>${text('left')} · ${minutes(c.at+L.target-s.now)}</strong>
        <div class="try-choices">${L.choices(s,c).map(k=>{
          const total=s.now-c.at+c[k], delta=total-L.target;
          const margin=delta===0?text('onTime'):minutes(Math.abs(delta))+' '+text(delta>0?'over':'early');
          return tile('recover-'+k,k,text(k),text('recoveryTime')+' · '+minutes(c[k])+
            '<br>'+text('elapsed')+' · '+minutes(total)+'<br>'+margin);
        }).join('')}</div>`;
    } else {
      const r = L.report(s), a = r.calls[0], delta = a.elapsed-L.target;
      heading = text(a.onTime?'onTime':'late')+' · '+minutes(Math.abs(delta))+' '+text(delta>0?'over':'early');
      body = `<p class="try-sum">${text('locate')} <b>${minutes(a.locate)}</b> +
        ${text(a.via)} <b>${minutes(a.elapsed-a.locate)}</b> = <b>${minutes(a.elapsed)}</b></p>
        <div class="try-meter" aria-hidden="true"><i style="width:${100*a.locate/L.duration}%"></i>
          <i style="width:${100*(a.elapsed-a.locate)/L.duration}%"></i>
          <span style="left:${100*L.target/L.duration}%">${L.target}</span></div>
        <p>${text('restTip')}</p>
        <p><strong>${text('nextShift')} · ${text('pair')} · ${text('chance')}</strong><br>
          ${text(s.plan.air?'practiceAir':'practiceGround')}</p>
        <div class="actions">${button('carry',text('carry')+' →','primary')}
          ${s.plan.air && s.plan.ground ? button('pick-mixed',text('retryDispatch')) : ''}
          ${button('practice',text('tryAgain'))}</div>`;
    }
    return `<section class="panel try-shift">
      <div class="ridge"><span>${text('first')}</span><h2>${text('lion')}</h2></div>
      <div class="pad"><div class="between"><b>${step} / 3 · ${text(['management','operations','debrief'][step-1])}</b>
        ${button('leave',text('exitPractice'),'link')}</div>
        <h3 tabindex="-1">${heading}</h3>
        ${s?`<small>${planName(s.plan)} · ${L.cost(s.plan)} / ${s.cap} ${text('credit')}</small>`:''}
        ${body}
      </div></section>`;
  }
  function practiceAction(key, value) {
    if (key==='practice') practice={};
    if (key==='pick') {
      practice.run = L.create(L.presets[value],10,L.draw('guided','clear'));
      L.advance(practice.run);
    }
    if (key==='recover') {
      L.dispatch(practice.run,value);
      L.advance(practice.run);
    }
    if (key==='carry') {
      plan={...practice.run.plan};
      practice=null;
      return toPlan('pair');
    }
    if (key==='leave') practice=null;
    render();
    const focus=desk.querySelector('.try-shift h3') || desk.querySelector('[data-act="practice"]');
    focus.focus({preventScroll:true});
    desk.scrollIntoView({block:'start'});
  }
  function rosterHint(plan,left,forecast) {
    const scout=!plan.scout, recovery=!plan.ground&&!plan.air;
    const needed=(scout?L.prices.scout:0)+(recovery?Math.min(L.prices.ground,L.prices.air):0);
    const advice=[needed>left&&text('freeBudget').replace('{n}',needed-left),
      scout&&text('needScout'),recovery&&text('needRecovery')];
    if(!plan.ground && plan.air && forecast==='closed')
      advice.push(text(left>=L.prices.ground?'addGroundNow':'swapGroundNow'));
    else if(!needed)advice.push(text(plan.ground?'terms':'warning'));
    if(forecast==='closed'&&plan.air)
      advice.push(text('groundedSpend').replace('{n}',plan.air*L.prices.air));
    return advice.filter(Boolean).join(' ');
  }
  function planning() {
    const paid = L.cost(plan), left = cap-paid;
    const valid = L.valid(plan,cap);
    const demand = {guided:'demand1',pair:'demand2',blind:'demand3'}[mode];
    const roster = Object.keys(L.prices).map(k => {
      const price = L.prices[k];
      const adjust = (key,symbol,disable) => button(key+'-'+k,symbol,'step',
        `aria-label="${text(key)} ${text(k)}" ${disable?'disabled':''}`);
      return `<div class="resource">
        ${icon(k)}<div><b>${text(k)}</b><small>${price} ${text('each')} · ${text(k+'Role')}</small></div>
        <div class="stepper">${adjust('minus','−',!plan[k])}<strong>${plan[k]}</strong>${adjust('plus','+',left<price)}</div>
      </div>`;
    }).join('');
    const intro=locked?'':coach||mode!=='guided'?
      `<div class="back-first">${button('single','← '+text('backFirst'),'link')}</div>`:
      `<aside class="try-invite"><div><strong>${text('first')}</strong><small>${text('firstTip')}</small></div>
        ${button('practice',text('practise')+' →','primary')}
        ${button('challenge',text('challenge')+'<small>'+text('challengeNote')+'</small>','challenge','data-class="guide"')}</aside>`;
    return `${intro}${tip(locked?'retryTip':'planTip')}
      <div class="planning">
      <div class="panel forecast">
        <div class="ridge"><span>${text('lion')} · ${minutes(L.duration)}</span><h2>${text('forecast')}</h2></div>
        <div class="pad">${locked ? `<strong class="repeat">${text('locked')}</strong><p>${text(mode)} · ${text(locked.sky)}</p>${button('new',text('new'))}` :
          select('exercise',['guided','pair','blind'],mode) + '<p>'+text(demand)+'</p>' + select('outlook',['clear','closed','chance','lifting'],forecast)}
          ${!locked&&forecast==='chance'?'<small>'+text('forecastNote')+'</small>':''}
          ${button('study',text('mapStudy') + ' ↗','link',pressed(study))}
        </div>
      </div>
      <div class="panel pad staff">
        <div class="between"><h2>${text('roster')}</h2><strong class="budget">${paid} / ${cap} ${text('credit')}</strong></div>
        <div class="allocation" aria-hidden="true">${Object.keys(L.prices).map(k=>
          `<i class="${k}" style="width:${100*L.prices[k]*plan[k]/cap}%"></i>`).join('')}</div>
        <div class="between"><small>${text('cost')} · ${paid}</small><small>${text('balance')} · ${left}</small></div>
        <div class="presets">${Object.entries(L.presets).filter(([,p])=>L.cost(p)<=cap).map(([k,p])=>
          button('plan-'+k,text(k+'Plan'),'',pressed(Object.keys(p).every(j=>p[j]===plan[j])))).join('')}</div>
        ${roster}<p class="${valid&&plan.ground?'':'alert'}" role="status">${rosterHint(plan,left,locked?.sky ?? forecast)}</p>
        ${button('start',text('lock')+' →','primary wide',valid?'':'disabled')}
      </div>
    </div>`;
  }
  function start(retry=false) {
    stop();
    run = L.create(plan,cap,locked || L.draw(mode,forecast));
    follow = 0; study = logOpen = false;
    scene = 'operations';
    if(retry){L.advance(run);focusEvent(0)}
    render(true);
  }
  function play() {
    timer = setInterval(() => {
      const old = run.events.length;
      L.step(run);
      if (L.ended(run) || L.pending(run)) stop();
      focusEvent(old);
      render(false,timer===null?'tick':'');
    }, stepMs);
  }
  function focusEvent(old) {
    const pending=L.pending(run);
    if (pending) { follow=run.calls.indexOf(pending); return; }
    if (timer!==null) {
      // Another arrival must not pull the map away from a moving crew.
      const active=c=>c && ['searching','recovering'].includes(L.phase(c));
      if (active(run.calls[follow]) || run.calls[follow]?.done===run.now) return;
      const moving=run.calls.findIndex(active);
      if (moving>=0) { follow=moving; return; }
    }
    const id = run.events.slice(old).reverse().find(e=>e.id)?.id;
    if (id) follow = id === 'B' ? 1 : 0;
  }
  function controls() {
    const decision = L.pending(run);
    const end = L.ended(run);
    const auto = !run.manual;
    const first = !auto && decision && L.choices(run,decision)[0];
    const prompt = run.calls[0].found == null ? 'guidedSearch' : 'guidedEnd';
    if(decision)return `<div class="decision-tools">
      <div class="between">
        ${button('map',text('map')+' ↓','phone')}
        <label class="toggle"><input type="checkbox" id="auto" aria-describedby="auto-preview">${text('auto')}</label>
      </div>
      <small id="auto-preview">${text('autoNow')} · ${text('call')} ${decision.id} · ${text(first)} · ${finishHint(decision,run.now,first)}</small>
    </div>`;
    return `<div class="clock">
      <div class="between"><strong>${time(run.now)} <small>/ ${L.duration}</small></strong>
      <span>${end ? text('complete') : timer ? text('running') : text('paused')}</span></div>
      <progress value="${run.now}" max="${L.duration}"></progress>
      <div class="actions">${end ? button('report',text('debrief')+' →','primary wide') :
        button('play',timer?'Ⅱ '+text('pause'):'▶ '+text('play'),'primary') +
        button('next',text('next')) +
        (auto ? button('finish',text('finish')) : '')}
        ${button('map',text('map')+' ↓','phone')}</div>
      ${end ? '' : `<label class="toggle"><input type="checkbox" id="auto" ${auto?'checked':''}>${text('auto')}</label>
      <small>${text(auto?'policy':mode==='guided'?prompt:'manual')}</small>`}
    </div>`;
  }
  function finishHint(c,at,kind,label='queueFinish') {
      const end=at+c[kind], delta=end-c.at-L.target;
      if(end>L.duration)return text('beyondShift');
      const margin=delta===0?text('onTime'):minutes(Math.abs(delta))+' '+text(delta>0?'over':'early');
      return text(label)+' '+time(end,true)+' · '+margin;
  }
  function queueHint(run,c) {
    if(run.now>=L.duration)return text('shiftClosed');
    const forecast=(at,kind)=>' · '+finishHint(c,at,kind);
    if(c.holdUntil>run.now)return text('hold')+' · '+time(c.holdUntil)+' (+'+minutes(c.holdUntil-run.now)+')'+forecast(c.holdUntil,'air');
    if(!c.air&&!run.plan.ground)return text('noGround');
    const opening=run.open?run.now:L.nextOpening(run);
    if(!run.plan.ground&&opening==null)return text('noFlight');
    const next=run.units.filter(u=>c[u.kind]&&(u.kind!=='air'||opening!=null))
      .map(u=>({kind:u.kind,at:Math.max(u.jobs.at(-1)?.end??0,u.kind==='air'?opening:0,c.holdUntil,run.now)}))
      .filter(u=>u.at<L.duration).sort((a,b)=>a.at-b.at)[0];
    if(!next||next.at===run.now)return text('queueWhy');
    return text('nextUnit')+' · '+text(next.kind)+' · '+time(next.at)+' (+'+minutes(next.at-run.now)+')'+forecast(next.at,next.kind);
  }
  // The current choice comes first in both reading order and keyboard order.
  function recoveryPrompt(c,hold,elapsed) {
    const remaining=L.target-elapsed;
    const message=text(remaining<0?'pastDue':'leftNow').replace('{n}',Math.abs(remaining));
    const option=k=>{
      const late=run.now+c[k]>c.at+L.target;
      return button('send-'+k,`<span class="dispatch-title"><b>${text(k)}</b><b>${minutes(c[k])}</b></span>
        <span class="dispatch-estimate">${finishHint(c,run.now,k,'finishAt')}</span>`,
        'dispatch-option'+(late?' misses':''));
    };
    return `<article class="incident ask" aria-labelledby="decision-call decision-heading">
      <div class="turn-kicker between"><b id="decision-call">${text('lion')} · ${text('call')} ${c.id}</b>
        <span>${text('paused')}</span></div>
      <h3 id="decision-heading" tabindex="-1" aria-describedby="decision-call decision-clock decision-left">${text('bringBack')}</h3>
      <small id="decision-clock">${time(run.now)} / ${L.duration} · ${text('arrival')} ${c.at} · ${text('due')} ${c.at+L.target}</small>
      <progress aria-hidden="true" value="${Math.min(elapsed,L.target)}" max="${L.target}"></progress>
      <div class="between turn-time" id="decision-left"><b class="${remaining<0?'late':'ok'}">${message}</b>
        <span>${text(!c.air?'groundOnly':!run.plan.air?'noAircraft':run.open?'canFly':'cannotFly')}</span></div>
      <div class="dispatch-options">${L.choices(run,c).map(option).join('')}
        ${hold ? button('send-hold',text('hold')+' · '+time(hold)+'<br>'+finishHint(c,hold,'air'),'dispatch-option hold-option'):''}
      </div>
    </article>`;
  }
  function callCard(c, decision) {
    const phase = L.phase(c), chosen = c === decision;
    const duration = c.done == null ? run.now - c.at : c.done - c.at;
    const hold = c.air && run.plan.air && L.nextOpening(run);
    if(chosen)return recoveryPrompt(c,hold,duration);
    const status = c.done != null ? text(duration <= L.target?'onTime':'late') :
      c.holdUntil > run.now ? text('held') : text(phase);
    return `<article class="incident">
      <div class="between"><b>${text('call')} ${c.id} · ${status}${phase==="searching"?" · "+text("scout"):phase==="recovering"?" · "+text(c.via):""}</b><strong class="${duration>L.target?'late':''}">${minutes(duration)}</strong></div>
      <small>${text('arrival')} ${c.at} · ${text('due')} ${c.at+L.target} · ${text(c.air?'any':'groundOnly')}</small>
      ${phase==='searching'||phase==='recovering'?`<progress value="${L.progress(run,c)}" max="1"></progress>`:''}
      ${phase==='queued'?'<small class="late">'+queueHint(run,c)+'</small>':''}
    </article>`;
  }
  function log() {
    return `<details id="log" ${logOpen?'open':''}><summary>${text('log')} (${run.events.length})</summary>
      <ol>${run.events.slice().reverse().map(e=>`<li><b>${count(e.at)}</b> ${e.id || ''} ${text(e.action)} ${e.kind?' · '+name(e):''}</li>`).join('')}</ol></details>`;
  }
  const expertTitle = () => ({en:'Expert', 'zh-HK':'專家模式', 'zh-CN':'专家模式'})[document.documentElement.lang];
  const expertPanel = () => `<details id="rescue-expert" ${desk.querySelector('#rescue-expert')?.open?'open':''}><summary id="expert-heading">${expertTitle()} · ${text('team')}</summary>`;
  function recoveryStatus(s) {
    if(L.ended(s))return '';
    return ['ground','air'].filter(k=>s.plan[k]).map(k=>{
      const label=text(k)+' · ';
      if(k==='air'&&!s.open)return label+text('unavailable');
      const jobs=s.units.filter(u=>u.kind===k&&L.active(s,u)).map(u=>u.jobs.at(-1));
      const free=s.plan[k]-jobs.length;
      const next=Math.min(...jobs.map(j=>j.end));
      const release=next<L.duration?' · '+text('until')+' '+next+' (+'+minutes(next-s.now)+')':'';
      return label+text('standby')+' '+free+'/'+s.plan[k]+release;
    }).join('<br>');
  }
  function operations() {
    const decision = L.pending(run);
    const stats = L.metrics(run);
    const units = run.units.map(u => {
      const job = u.jobs.at(-1);
      const desc = L.active(run,u) ? `${job.id} · ${text('until')} ${job.end}` :
        text(u.kind==='air'&&!run.open?'unavailable':'standby');
      return `<div class="unit">${icon(u.kind)}<span>${name(u)}</span><b>${desc}</b></div>`;
    }).join('');
    return `<div class="ops-head between"><h2>${text('operations')}</h2><div class="actions">${button('replan',text('newPlan'),'link')}${button('restart',text('reset'),'link')}</div></div>
      <div class="panel live">${decision?callCard(decision,decision):''}
      ${tip(L.ended(run)?'endTip':decision?'sendTip':run.now<10?'searchTip':'queueTip')}${controls()}
      <div class="queue"><b>${text(run.open?'canFly':'cannotFly')}${L.nextOpening(run)?' · '+text('lifting'):''}</b>
        <span>${text('queue')} ${stats.queue} · ${text('help')} ${stats.awaiting}</span></div>
      ${L.ended(run)?'':'<div class="recovery-status">'+recoveryStatus(run)+'</div>'}
      ${run.calls.filter(c=>c!==decision).map(c=>callCard(c,decision)).join('')}
      ${expertPanel()}<div class="units"><b>${text('team')} · ${L.cost(run.plan)} ${text('credit')}</b>${units}</div>
      ${log()}</details></div>`;
  }

  function costs() {
    const lines = result.units.map(u => {
      const bar = u.jobs.map(j=>`<i class="busy" style="left:${100*j.start/L.duration}%;width:${100*(j.end-j.start)/L.duration}%">${j.id}</i>`).join('');
      return `<div class="use-row"><b>${name(u)}</b><span>${Math.round(100*u.utilisation)}%</span>
        <div class="timeline"><i class="blocked" style="width:${100*u.blocked/L.duration}%"></i>${bar}</div>
        <small>${text('busy')} ${u.busy} · ${text('standby')} ${u.idle}${u.blocked?' · '+text('unavailable')+' '+u.blocked:''} ${text('min')}</small></div>`;
    }).join('');
    return `<h2>${text('use')}</h2>
      <div class="scale"><span>0</span><span>15</span><span>30</span><span>45</span><span>60</span></div>${lines}
      <div class="breakdown">${[['busy',result.busyCost],['standby',result.standbyCost],['unavailable',result.blockedCost]].map(([k,n])=>
        `<span>${text(k)}<b>${n.toFixed(2)}</b></span>`).join('')}</div>
      <b>${text('cost')} · ${result.paid} / ${result.cap} ${text('credit')}</b><small>${text('costNote')}</small>`;
  }
  function comparison() {
    const rows = L.comparison().map(r=>`<tr><th>${text(r.name+'Plan')} · ${r.paid}</th>
      <td>${r.counts[0]}</td><td>${r.counts[1]}</td><td>${r.mean}</td></tr>`).join('');
    return `<div class="panel pad compare"><h2>${text('insight')}</h2>
      <p>${text('comparison')}</p>
      <table><thead><tr>${['fleet','available','unavailable','expected'].map(k=>'<th>'+text(k)+'</th>').join('')}</tr></thead>
      <tbody>${rows}</tbody></table><p>${text('lesson')}</p></div>`;
  }
  function retryDispatch(){
    stop();
    // Once students start the assessment, keep that exact run and its recorded orders.
    if(!assessed){
      previous=result;
      if(school)lastAttempt=RescueClassModel.lionLog(run);
      if(school?.hasWork())assessed=run;
    }
    locked=result.scenario;
    cap=result.cap;
    plan={...result.plan};
    start(true);
  }
  function dispatchComparison(){
    const runs=[previous,result];
    const row=(label,read,style='')=>`<tr class="${style}"><th scope="row">${label}</th>${runs.map(r=>'<td>'+read(r)+'</td>').join('')}</tr>`;
    const rows=result.calls.map((c,i)=>{
      const key=c.id+' · ';
      return row(key+text('send'),r=>r.calls[i].via?text(r.calls[i].via):'—')+
        row(key+text('callTime'),r=>r.calls[i].elapsed==null?text('help'):minutes(r.calls[i].elapsed))+
        row(key+text('wait'),r=>minutes(r.calls[i].wait),'wait-diff');
    }).join('');
    return `<section class="panel pad dispatch-diff" aria-labelledby="comparison-title">
      <h2 id="comparison-title">${text('sameDispatch')}</h2>
      <small>${planName(result.plan)} · ${result.paid} / ${result.cap} ${text('credit')} · ${text(result.scenario.sky)}</small>
      <table aria-labelledby="comparison-title"><thead><tr><th scope="col">${text('compareMeasure')}</th>
        <th scope="col">${text(assessed?'dispatchBasis':'last')}</th><th scope="col">${text('thisRun')}</th></tr></thead>
        <tbody>${row(text('onTime'),r=>r.onTime+' / '+r.calls.length,'timely-diff')}${rows}</tbody></table>
      <p>${text(result.calls.length===2?'compareQuestion':'compareOne')}</p>
      ${assessed?school.tip('keptCheck'):''}
    </section>`;
  }
  function lastRun() {
    if (!previous) return '';
    if(previous.cap===result.cap&&Object.keys(result.plan).every(k=>previous.plan[k]===result.plan[k]))return dispatchComparison();
    return `<div class="panel pad versus"><h2>${text('changed')}</h2>
      ${[previous,result].map((r,i)=>`<section><b>${text(i?'thisRun':'last')} · ${r.paid} ${text('credit')}</b>
        <small>${planName(r.plan)}</small><strong>${text('onTime')} ${r.onTime}/${r.calls.length}</strong>
        <span>${r.calls.map(c=>c.id+' · '+text(c.elapsed==null?'help':c.onTime?'onTime':'late')+
          (c.elapsed==null?'':' · '+minutes(c.elapsed))+' · '+text('wait')+' '+minutes(c.wait)).join('<br>')}</span>
        <small>${text('longest')} ${minutes(r.longest)} · ${text('help')} ${r.awaiting}</small></section>`).join('')}</div>`;
  }
  function debrief() {
    const r = result;
    const insight = r.awaiting ? 'missed' : r.calls[1]?.wait ? 'groundDelay' :
      r.calls[0].via==='ground' ? 'groundLate' : r.calls.length===1 ? 'guidedLesson':'saved';
    return `<div class="results">
      <section class="score pad"><div class="between"><h2>${text('result')}</h2><b>${text(r.scenario.sky)}</b></div>
        <div class="scores">${[['onTime',r.onTime+' / '+r.calls.length],['longest',minutes(r.longest)],['help',r.awaiting]].map(([k,v])=>
        `<div>${text(k)}<strong>${v}</strong></div>`).join('')}</div>
        <p>${text(insight)}</p></section>
      ${lastRun()}
      <div class="replay">
        ${r.calls.some(c=>c.via)?`<div class="retry-dispatch">
          ${button('retry',text('retryDispatch')+' →','primary','aria-describedby="retry-note"')}
          <small id="retry-note">${text('replaySetup')}</small></div>`:''}
        <div class="actions">${button('replay',text('replay'),r.calls.some(c=>c.via)?'':'primary')}${cap===10?button('extra',text('extra')):''}
          ${mode==='guided'?button('pair',text('optional')):''}${button('new',text('new'),'link')}</div>
      </div>
      <section class="panel pad"><h2>${text('debrief')} · ${minutes(L.target)}</h2>
        ${r.calls.map(c=>`<article class="outcome"><div class="between"><b>${text('call')} ${c.id} · ${c.via?text(c.via)+' '+c.number:'—'}</b>
        <strong class="${c.onTime?'ok':'late'}">${text(c.done==null?'help':c.onTime?'onTime':'late')}</strong></div>
        <div class="times">${[['locate',c.locate],['wait',c.wait],['elapsed',c.elapsed]].map(([k,n])=>
          `<div><small>${text(k)}</small><b>${minutes(n)}</b></div>`).join('')}</div>
        <small>${text('arrival')} ${c.at} · ${text('located')} ${c.found??'—'} · ${text('send')} ${c.start??'—'} · ${text('complete')} ${c.done??'—'}</small>
        </article>`).join('')}<small>${text('timing')}</small>${log()}</section>
      <section class="panel pad">${costs()}</section>
      ${comparison()}</div>`;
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
  function sendMap() {
    if (terrain.hidden) return;
    const c = scene === 'operations' ? run.calls[follow] : null;
    const phase=c?L.phase(c):null;
    const playing=timer!==null;
    const kind=phase==='searching'?'scout':phase==='recovering'?(c.via==='air'?'helicopter':'ground'):null;
    syncCamera(!!c, playing && kind);
    const duration=kind==='scout'?L.search:kind?c[c.via]:0;
    const stepProgress=playing&&duration?1/duration:0;
    frame.contentWindow.postMessage({type:'lion-progress',trail:follow,study,phase,
      progress:c?L.progress(run,c):0,air:c?.via==='air',playing,kind,stepMs,stepProgress},location.protocol==='file:'?'*':location.origin);
  }
  function paintMap() {
    const live = scene === 'operations';
    if (!live) syncCamera(false);
    // The phone layout puts the large map below the desk. Keep it lazy until requested.
    terrain.hidden = !!practice || (!live && !study) || !!(live&&narrow?.matches&&!mapRequested);
    if (terrain.hidden) return;
    if(frame.loading!=='eager')frame.loading='eager';
    const c = live ? run.calls[follow] : null;
    const phase = c && L.phase(c);
    const status = c && (c.holdUntil > run.now ? text('held') : text(phase));
    const responder = live && run.units.find(u => L.active(run,u) && u.jobs.at(-1).id === c?.id);
    const moving = phase==='searching'||phase==='recovering';
    const trails = live ? run.calls.map(c=>c.id) : ['A','B'];
    $('follow').innerHTML = `<div class="between"><b>${text('lion')} · ${text('section')} ${trails[follow]}</b>
      <div class="actions">${trails.map((id,i)=>button('follow-'+i,text(live?'watch':'section')+' '+id,'',pressed(i===follow))).join('')}</div></div>
      ${c ? `<div class="between"><span>${responder?name(responder)+" · ":""}${status}${moving?' · '+Math.round(L.progress(run,c)*100)+'%':''}</span>
        ${button('profiles',text('profiles') + (study?' −':' +'),'link',pressed(study))}</div>`:''}
      ${live?`<div class="phone actions"><b>${time(run.now)}</b>
        ${L.ended(run)?button('mapreport',text('debrief'),'primary'):L.pending(run)?button('calls',text('decision'),'primary'):
          button('mapplay',timer?'Ⅱ '+text('pause'):'▶ '+text('play'),'primary')+button('calls',text('toCalls'))}</div>`:''}
      <small>${text('mapCaption')}</small>`;
    const url = new URL($('full-map').href);
    url.searchParams.set('place','study-trail-'+follow);
    $('full-map').href = url.href;
    sendMap();
  }
  // Advance, playback and dispatch can all remove the focused button.
  // Move to the question, never straight to an action that Enter could send.
  function focusTurn(sent=false) {
    const pending=L.pending(run);
    const action=L.ended(run)?'report':sent?'next':'';
    if(!pending&&!action)return false;
    const target=pending?$('decision-heading'):desk.querySelector('[data-act="'+action+'"]');
    if(!target)return false;
    target.focus({preventScroll:true});
    const block=desk.querySelector(pending?'.ask':'.clock')||target;
    const bounds=block.getBoundingClientRect();
    if(bounds.top<12||bounds.bottom>window.innerHeight-12)
      block.scrollIntoView({block:'center',inline:'nearest'});
    return true;
  }
  function render(top=false,move='') {
    const active = document.activeElement;
    const action = active?.dataset.act, id = active?.id;
    const owned = desk.contains(active) || $('follow').contains(active);
    document.body.dataset.scene = scene;
    desk.innerHTML = practice ? firstShift() : banner() + (scene==='management'?planning():scene==='operations'?operations():debrief());
    school?.sync(scene==='debrief'?assessed||run:null,()=>RescueClassModel.lionLog(assessed||run),
      null,scene==='management'&&!practice&&!locked,assessed);
    if(scene==='debrief'&&coach)desk.querySelector('.replay').insertAdjacentHTML('afterend',tip(previous?'compareTip':'resultTip'));
    paintMap();
    if ($('log')) $('log').ontoggle = e => { logOpen = e.target.open; };
    const advancing=move==='next'||move==='sent'||(move==='tick'&&owned);
    if(scene==='operations'&&(advancing||top)&&focusTurn(move==='sent'))return;
    if (top) {
      const heading = desk.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      if(scene==='operations')desk.querySelector('.ops-head').scrollIntoView({block:'start'});
      else if(scene==='debrief')(document.querySelector('.class-bar')||desk).scrollIntoView({block:'start'});
      else window.scrollTo(0,0);
    } else if (owned) {
      const target = id ? $(id) : [...document.querySelectorAll('[data-act]')].find(b=>b.dataset.act===action);
      target?.focus({preventScroll:true});
    }
  }
  function toPlan(action) {
    stop();assessed=null;
    if (action==='replay'||action==='extra') {
      if(school)lastAttempt=RescueClassModel.lionLog(run);
      locked=result.scenario;
      previous=result;
      cap=action==='extra'?14:result.cap;
      if (action==='extra') plan={...L.presets.backup};
    } else {
      coach=action==='pair';
      locked=previous=null;
      cap=10;
      if (action==='pair') { mode='pair'; forecast='chance'; }
      if (L.cost(plan)>cap) plan={...L.presets.mixed};
    }
    scene='management'; study=false; follow=0;
    render(true);
  }
  $('rescue').addEventListener('click', event => {
    const el=event.target.closest('[data-act]');
    if (!el) return;
    const [key,value]=el.dataset.act.split('-');
    if (key==='practice' || practice) return practiceAction(key,value);
    switch(key) {
      case 'plus': if (L.cost(plan)+L.prices[value]<=cap) plan[value]++; break;
      case 'minus': plan[value]=Math.max(0,plan[value]-1); break;
      case 'plan': plan={...L.presets[value]}; break;
      case 'study': case 'profiles':
        stop(); study=!study; render();
        if (study && key==='study') terrain.scrollIntoView({block:'start'});
        return;
      case 'challenge': return startChallenge();
      case 'single':
        mode='guided';forecast='clear';coach=false;render();
        desk.querySelector('[data-act="practice"]').focus();
        return;
      case 'start': return start();
      case 'restart': locked=run.scenario; return start();
      case 'replan':
        stop(); assessed=null; locked=run.scenario; scene='management'; study=false; follow=0; render(true); return;
      case 'map': {
        mapRequested=true;paintMap();
        const returnButton=$('follow').querySelector('[data-act="calls"],[data-act="mapreport"]');
        returnButton?.focus({preventScroll:true});
        terrain.scrollIntoView({block:'start'});
        return;
      }
      case 'calls':
        if(!focusTurn(true))document.querySelector('.live').scrollIntoView({block:'start'});
        return;
      case 'follow': follow=Number(value); break;
      case 'mapplay': case 'play': if (timer) stop(); else play(); break;
      case 'next': case 'finish': {
        stop();
        const n=run.events.length;
        L.advance(run,key==='next');
        focusEvent(n);
        if (key==='finish' && L.ended(run)) return showReport();
        return render(false,'next');
      }
      case 'send': {
        stop(); const n=run.events.length;
        L.dispatch(run,value); focusEvent(n); return render(false,'sent');
      }
      case 'mapreport': case 'report': return showReport();
      case 'retry': return retryDispatch();
      case 'replay': case 'extra': case 'pair': case 'new': return toPlan(key);
    }
    render();
  });
  function showReport() {
    stop(); result=L.report(run); scene='debrief'; study=false;
    render(true);
  }
  $('rescue').addEventListener('change',e=>{
    const {id,value,checked}=e.target;
    if (id==='exercise') {
      mode=value;coach=false;
      forecast=mode==='guided'?'clear':'chance';
    } else if (id==='outlook') forecast=value;
    else if (id==='auto') {
      stop(); run.manual=!checked;
      if (checked) L.dispatchReady(run);
    } else return;
    render();
  });
  narrow?.addEventListener?.('change',()=>paintMap());
  $('language').addEventListener('change',()=>{stop();render();});
  window.addEventListener('message',e=>{
    if (e.source===frame.contentWindow && e.data?.type==='lion-map-ready' &&
        (location.protocol==='file:'?['null','file://'].includes(e.origin):e.origin===location.origin)) { cameraStarted=false; sendMap(); }
  });
  document.addEventListener('visibilitychange',()=>{if (document.hidden && timer) {stop();render();}});
  $('rescue').insertAdjacentHTML('afterend','<p id="note"></p>');
  const setNote = () => {
    $('note').textContent = text('note');
    $('language').setAttribute('aria-label',document.querySelector('.bar label [data-copy="'+document.documentElement.lang+'"]').textContent);
  };
  $('language').addEventListener('change',setNote);
  function startChallenge(){
    stop();assessed=null;coach=true;practice=null;mode='pair';forecast='closed';cap=10;
    plan={...L.presets.mixed};scene='management';study=false;follow=0;locked=previous=null;
    render(true);
    const goal=desk.querySelector('.class-tip')||$('exercise');
    if(goal){
      if(goal!==$('exercise'))goal.tabIndex=-1;
      goal.focus({preventScroll:true});
      goal.scrollIntoView({block:'center'});
    }
  }
  school?.guide(startChallenge);
  setNote();
  render();
  if(window.RescueBoot)window.RescueBoot.ready=true;
})();
