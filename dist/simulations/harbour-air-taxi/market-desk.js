(() => {
  'use strict';
  const root = document.getElementById('airport-market');
  if (!root) return;
  const model = AirportMarket;
  const find = selector => root.querySelector(selector);
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const time = n => String(9+Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const money = n => (n<0?'−':'')+'HK$'+Math.abs(n).toLocaleString('en-HK');
  const text = (key, fields={}) => {
    const column = {'en':0,'zh-HK':1,'zh-CN':2}[document.documentElement.lang] ?? 0;
    return MarketWords[key][column].replace(/\{(\w+)\}/g,(_,name)=>fields[name]);
  };
  root.innerHTML = `
  <div class="market-tabs" role="group" aria-label="Market">
    <button type="button" data-market="solo" data-t="solo"></button>
    <button type="button" data-market="network" data-t="network"></button>
  </div>
  <div class="market-work">
    <section class="market-offer">
      <h2 data-t="offer"></h2><p data-t="offerHelp"></p>
      <fieldset><legend data-t="fare"></legend><div id="airport-fares"></div></fieldset>
      <fieldset><legend data-t="quantity"></legend><div class="airport-slots" id="airport-slots"></div></fieldset>
      <p id="airport-capacity" aria-live="polite"></p>
      <button class="market-submit" id="airport-run" type="button" data-t="run"></button>
      <p id="airport-feedback" role="status"></p>
    </section>
    <section class="market-map-card">
      <div class="market-map-title"><h2 data-t="routeMap"></h2><span><span data-t="clock"></span> <output id="airport-clock">09:00</output></span></div>
      <div id="airport-map"></div>
      <div class="market-playback">
        <label class="airport-seek"><span data-t="clock"></span><input id="airport-minute" type="range" min="0" max="180" step="1" value="0"></label>
        <div><button id="airport-play" type="button"></button><button id="airport-next" type="button" data-t="next"></button><output id="airport-position"></output></div>
        <p id="airport-timeline"></p>
      </div>
    </section>
  </div>
  <details class="market-conditions"><summary><span data-t="conditions"></span><span id="airport-competitor-brief"></span></summary>
    <h3 data-t="against"></h3><div id="airport-rivals"></div>
    <h3 data-t="manifest"></h3><div id="airport-manifest"></div>
    <details><summary data-t="sources"></summary><p data-t="dataNote"></p><p data-t="transferNote"></p>
      <p><a href="https://www.hongkongairport.com/en/transport/mainland-connection/hk-sz-airports-link.page" data-t="szLink"></a> · <a href="https://www.hongkongairport.com/en/transport/mainland-connection/transfer-coach-service.page" data-t="moLink"></a></p>
      <p data-t="rules"></p><p data-t="ops"></p><p id="airport-route-rules"></p></details>
  </details>
  <section class="market-report">
    <div class="market-report-head"><h2 data-t="outcome"></h2><output id="airport-run-number" aria-live="polite"></output></div>
    <dl class="market-kpis">${['sold','profit','made','rivalCount'].map(k=>'<div><dt data-t="'+k+'"></dt><dd id="airport-'+k+'"></dd></div>').join('')}</dl>
    <p id="airport-accounts"></p>
    <h3 data-t="compare"></h3><div id="airport-compare"></div>
    <h3 data-t="choices"></h3><div id="airport-choices"></div>
  </section>`;
  root.insertBefore(find('.market-conditions'),find('.market-work'));
  const map = AirportMarketMap.mount(find('#airport-map'), {phoneCreditsHost:find('.market-conditions > details')});
  const storageKey = 'harbour.air-taxi.airports.v1';
  let memory = {};
  try { memory=JSON.parse(sessionStorage.getItem(storageKey)) || {}; } catch {}
  function session(name) {
    const network=name==='network';
    const defaultPlan=model.initial(network);
    if (network) defaultPlan.schedule[2]='MFM';
    let last=model.run(defaultPlan), previous=null, count=0;
    try {
      const entry=memory[name];
      if (entry && entry.last?.network === network && Number.isSafeInteger(entry.count) && entry.count>=0) {
        const restored=model.run(entry.last);
        if (entry.previous?.network===network) previous=model.run(entry.previous);
        last=restored;count=entry.count;
      }
    } catch { /* Ignore obsolete or damaged classroom sessions. */ }
    return {last,previous,count,draft:copyPlan(last.plan),minute:0};
  }
  function copyPlan(p) { return {network:p.network,fares:{...p.fares},schedule:[...p.schedule]}; }
  const sessions={solo:session('solo'),network:session('network')};
  let scenario=memory.active==='network'?'network':'solo';
  let ticker=0;
  function state() { return sessions[scenario]; }
  function save() {
    const record={active:scenario};
    for (const [name,s] of Object.entries(sessions)) record[name]={last:s.last.plan,previous:s.previous?.plan,count:s.count};
    try { sessionStorage.setItem(storageKey,JSON.stringify(record)); } catch {}
  }
  function routes() { return scenario==='solo'?['SZX']:['SZX','MFM']; }
  function table(host, headers, rows) {
    const wrap=el('div'); wrap.className='market-table-wrap';
    const grid=el('table'); const head=grid.createTHead().insertRow();
    for (const label of headers) { const th=el('th',label);th.scope='col';head.append(th); }
    const body=grid.createTBody();
    for (const row of rows) {
      const tr=body.insertRow();
      for (const cell of row) { const td=tr.insertCell(); if (typeof cell==='string') td.textContent=cell; else td.append(cell); }
    }
    wrap.append(grid);host.replaceChildren(wrap);
  }
  function controls() {
    const draft=state().draft;
    const fares=find('#airport-fares');fares.replaceChildren();
    for (const route of routes()) {
      const label=el('label');label.className='market-fare';
      const line=el('span');line.append(el('span',text(route)));
      const amount=el('output',money(draft.fares[route])); amount.id='fare-display-'+route;line.append(amount);
      const input=el('input');input.type='range';input.min='0';input.max='2000';input.step='50';
      input.value=draft.fares[route];input.dataset.fare=route;input.setAttribute('aria-label',text(route)+' · '+text('fare'));
      label.append(line,input);fares.append(label);
    }
    const box=find('#airport-slots');box.replaceChildren();
    for (const [i,slot] of model.slots.entries()) {
      const label=el('label');label.append(el('span',time(slot)));
      const select=el('select');select.dataset.slot=i;
      for (const key of ['',...routes()]) select.add(new Option(text(key||'skip'),key));
      select.value=draft.schedule[i];label.append(select);box.append(label);
    }
    draftStatus();
  }
  function conflictHelp(schedule, clash) {
    const index = model.slots.indexOf(clash.slot);
    const trial = schedule.slice();
    trial[index] = '';
    // Offer a later slot only if the entire revised timetable works.
    const next = model.slots.find((slot,i) => {
      if (slot < clash.ready || trial[i]) return false;
      const moved = trial.slice();
      moved[i] = schedule[index];
      return !model.conflict(moved);
    });
    const slot = time(clash.slot), ready = time(clash.ready);
    const skip = text('skip'), to = next === undefined ? '' : time(next);
    const lang = document.documentElement.lang;
    if (lang === 'zh-HK') return '飛機最快於'+ready+'才可再起飛。請將'+slot+'設為「'+skip+'」'+(to ? '，再把該班次改到'+to : '')+'。';
    if (lang === 'zh-CN') return '飞机最早于'+ready+'才能再次起飞。请将'+slot+'设为“'+skip+'”'+(to ? '，再把该班次改到'+to : '')+'。';
    return 'Aircraft ready at '+ready+'. Set '+slot+' to “'+skip+'”'+(to ? ' and move that flight to '+to : '')+'.';
  }
  function draftStatus() {
    const s=state(), draft=s.draft, clash=model.conflict(draft.schedule);
    let n=0,cost=0;
    for(const route of draft.schedule) if (route) { n+=model.seats;cost+=2*model.routes[route].legCost; }
    for(const inp of root.querySelectorAll('[data-fare]')){
      const fare=money(draft.fares[inp.dataset.fare]);inp.setAttribute('aria-valuetext',fare);
      find('#fare-display-'+inp.dataset.fare).textContent=fare;
    }
    find('#airport-capacity').textContent=text('capacity',{n,cost:money(cost)});
    find('#airport-run').disabled=Boolean(clash);
    for (const field of root.querySelectorAll('[data-slot]')) {
      if (clash && model.slots[Number(field.dataset.slot)] === clash.slot) {
        field.setAttribute('aria-invalid','true');
        field.setAttribute('aria-describedby','airport-feedback');
      } else {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      }
    }
    find('#airport-feedback').textContent=clash?conflictHelp(draft.schedule,clash):
      JSON.stringify(draft)!==JSON.stringify(s.last.plan)?text('pending'):'';
  }
  function marketInfo() {
    const people=state().last.people;
    find('#airport-competitor-brief').textContent=routes().flatMap(route=>model.rivals[route].map(c=>text(c.mode)+' '+money(c.fare))).join(' · ');
    const details=[];
    for(const route of routes()) for (const c of model.rivals[route]) {
      const check=el('span',text('min',{n:c.check})+' · '+text('extraBag',{n:c.bagCheck}));
      details.push([route+' · '+text(c.mode), money(c.fare),text('every',{n:c.every})+' · '+text('first',{time:time(c.first)}),check,
        text('min',{n:c.ride})+' + '+text('min',{n:c.onward})]);
    }
    table(find('#airport-rivals'),['mode','price','freq','access','journey'].map(k=>text(k)),details);
    table(find('#airport-manifest'),['who','route','ready','deadline','bag','ferry'].map(k=>text(k)),people.map(p=>
      [p.id,text(p.route),time(p.ready),time(p.deadline),text(p.bag?'yes':'no'),text(p.ferry?'yes':'no')]));
    find('#airport-route-rules').textContent=routes().map(route=>{
      const r=model.routes[route];return text('legRule',{route:text(route),fly:r.flight,gate:r.gate,cost:money(r.legCost)});
    }).join(' ');
  }
  function scheduleSummary(plan) {
    return plan.schedule.flatMap((r,i)=>r?[time(model.slots[i])+' '+r]:[]).join(' · ')||text('noFlights');
  }
  function compare() {
    const s=state(),host=find('#airport-compare');
    if (!s.previous) { host.replaceChildren(el('p',text('comparisonHelp')));return; }
    const pair=[s.previous,s.last];
    const row=(label,fmt)=>[label,...pair.map(fmt)];
    const rows=routes().map(r=>row(text(r)+' · '+text('fare'),a=>money(a.plan.fares[r])));
    rows.push(row(text('departures'),a=>scheduleSummary(a.plan)),row(text('sold'),a=>a.sold+' / '+a.offered),
      row(text('made'),a=>a.connections+' / '+a.people.length),row(text('profit'),a=>money(a.profit)));
    table(host,['measure','previous','current'].map(k=>text(k)),rows);
    const earlier=new Map(s.previous.people.map(p=>[p.id,p]));
    const switches=s.last.people.filter(p=>earlier.get(p.id).chosen.mode!==p.chosen.mode).map(p=>
      p.id+' · '+text(earlier.get(p.id).chosen.mode)+' → '+text(p.chosen.mode));
    host.append(el('p',text('switches')+' · '+(switches.join(' / ')||text('none'))));
  }
  function results() {
    const s=state(), r=s.last;
    find('#airport-run-number').textContent=s.count?text('completed',{n:s.count}):text('opening');
    find('#airport-sold').textContent=r.sold+' / '+r.offered;
    find('#airport-profit').textContent=money(r.profit);
    find('#airport-profit').dataset.loss=String(r.profit<0);
    find('#airport-made').textContent=r.connections+' / '+r.people.length;
    find('#airport-rivalCount').textContent=r.people.length-r.sold;
    find('#airport-accounts').textContent=text('accounts',{rev:money(r.revenue),cost:money(r.cost)});
    compare();
    const rows=r.people.map(p=>{
      const audit=el('details');audit.className='journey-detail';
      audit.append(el('summary',text(p.reason==='price'?'fareReason':p.reason)),
        el('p',text('rivalDetail',{mode:text(p.ground.mode),fare:money(p.ground.fare),gate:time(p.ground.gate)})));
      if(p.ceiling!==null) audit.append(el('p',time(p.airGate)+' · '+(p.ceiling<0?text('slower'):text('threshold',{max:money(p.ceiling)}))));
      return [p.id+' · '+p.route,text(p.chosen.mode)+' · '+money(p.chosen.fare),
        time(p.chosen.gate)+' / '+time(p.deadline)+' · '+text(p.made?'onTime':'missed'),audit];
    });
    table(find('#airport-choices'),['who','chosen','gate','reason'].map(k=>text(k)),rows);
  }
  function stop() { if (ticker) window.clearInterval(ticker);ticker=0; }
  function events(r) {
    const times=new Set([0,...r.people.map(p=>p.made?p.chosen.gate:p.deadline)]);
    for(const leg of r.legs) { times.add(leg.departure);times.add(leg.arrival);
      if(leg.to==='HKG') times.add(leg.arrival+model.recharge); }
    return [...times].sort((a,b)=>a-b);
  }
  function clock() {
    const {minute,last}=state(), legs=last.legs;
    const active=legs.find(leg=>leg.departure<=minute && minute<leg.arrival);
    const arrived=legs.filter(leg=>leg.arrival<=minute).at(-1);
    let description=text('readyAt',{place:text('HKG')});
    if (active) description=text('inFlight',{from:active.from,to:active.to,n:active.load});
    else if (arrived?.to==='HKG' && minute<arrived.arrival+model.recharge) description=text('charging',{time:time(arrived.arrival+model.recharge)});
    else if (arrived && arrived.to!=='HKG') description=text('turningAt',{place:text(arrived.to)});
    find('#airport-clock').textContent=time(minute);
    const end=events(last).at(-1);
    find('#airport-minute').max=end;
    find('#airport-minute').value=minute;
    find('#airport-minute').setAttribute('aria-valuetext',time(minute));
    find('#airport-position').textContent=description;
    find('#airport-timeline').textContent=text('timeline',{time:time(minute),
      made:last.people.filter(p=>p.made && p.chosen.gate<=minute).length,
      missed:last.people.filter(p=>!p.made && p.deadline<=minute).length});
    find('#airport-play').textContent=text(ticker?'pause':'play');
    find('#airport-next').disabled=minute>=end;
    map.update({minute,lang:document.documentElement.lang,legs});
  }
  function render() {
    for (const node of root.querySelectorAll('[data-t]')) node.textContent=text(node.dataset.t);
    find('.market-tabs').setAttribute('aria-label',text('scenario'));
    for (const b of root.querySelectorAll('[data-market]')) b.setAttribute('aria-pressed',String(b.dataset.market===scenario));
    controls();marketInfo();results();clock();
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.market && b.dataset.market!==scenario) {stop();scenario=b.dataset.market;save();render();}
    else if (b.id==='airport-run') {
      const s=state();stop();s.previous=s.last;s.last=model.run(s.draft);s.count++;s.minute=0;save();
      draftStatus();results();clock();
    } else if (b.id==='airport-next') {
      stop();const s=state();s.minute=events(s.last).find(v=>v>s.minute)??s.minute;clock();
    } else if (b.id==='airport-play') {
      if (ticker) stop();
      else {
        const s=state(),end=events(s.last).at(-1);if(s.minute>=end)s.minute=0;
        ticker=window.setInterval(()=>{s.minute++;if(s.minute>=end)stop();clock();},180);
      }
      clock();
    }
  });
  root.addEventListener('input',event=>{
    const input=event.target;
    if (input.dataset.fare) {state().draft.fares[input.dataset.fare]=Number(input.value);draftStatus();}
    if (input.id==='airport-minute') {stop();state().minute=Number(input.value);clock();}
  });
  root.addEventListener('change',event=>{
    if(event.target.dataset.slot!==undefined) {state().draft.schedule[Number(event.target.dataset.slot)]=event.target.value;draftStatus();}
  });
  document.getElementById('language').addEventListener('change',render);
  window.addEventListener('pagehide',stop);
  render();
})();
