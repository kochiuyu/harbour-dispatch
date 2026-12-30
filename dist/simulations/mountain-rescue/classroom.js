/* A local classroom. A saved shift is private until a student exports a report. */
window.RescueClass=(()=>{
  'use strict';
  const C=RescueClassModel;
  const $=id=>document.getElementById(id);
  const lang=()=>document.documentElement.lang;
  const words={...LionCopy,...RescueYearCopy,...RescueDaysCopy,...RescueMissionCopy,...RescueClassCopy};
  const t=(key,table=words)=>table[key][['en','zh-HK','zh-CN'].indexOf(lang())];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const btn=(id,key=id,style='')=>`<button type="button" class="${style}" data-class="${id}">${t(key)}</button>`;
  const source=(key,many=false)=>`<label class="import">${t(key)}<input id="class-${key}" type="file" accept=".json,application/json" ${many?'multiple':''}></label>`;
  const path=n=>C.regions[n].names[lang()].split(/ \(|（/)[0];
  const time=n=>n==null?'—':n+' '+t('min');
  const option=(v,name,current)=>`<option value="${esc(v)}" ${current===v?'selected':''}>${esc(name)}</option>`;
  const heading=(index,k)=>`<h3><i>${index}</i> ${t(k)}</h3>`;
  const values=(m,k)=>k==='onTime'?m.onTime+' / '+m.total:k==='longest'?time(m.longest):
    k==='coverage'?m.coverage+'/8':k==='paid'?m.paid+' '+t('credits'):m[k];
  const stat=(k,val)=>`<div><small>${t(k)}</small><strong>${val}</strong></div>`;
  const fields=m=>['onTime','unmet','longest','paid',...(m.coverage==null?[]:['coverage'])];
  const figures=m=>`<div class="class-stats">${fields(m).map(k=>stat(k,values(m,k))).join('')}</div>`;
  function description(plan){
    return Object.entries(plan).filter(([,v])=>Array.isArray(v)?v.length:v)
      .map(([k,v])=>Array.isArray(v)?t(k)+' × '+v.length+' ('+v.map(path).join(', ')+')':t(k)+' × '+v).join(' · ');
  }
  function scenario(data){
    const {log,cap,mission}=data,v=log.scenario;
    const title=log.kind==='lion'?[t('lion'),t(v.mode,LionCopy),t(v.forecast,LionCopy),
      ...(v.sky===v.forecast?[]:[t(v.sky,LionCopy)]),v.calls+' '+t('calls')]:
      log.kind==='annual'?[t('year')+' '+log.number]:
      [mission?t(mission.id+'Title'):t('custom'),t(log.season)+' #'+log.number];
    return title.concat(cap+' '+t('credits')).join(' · ');
  }
  function comparison(data){
    const {plan,alt,a,b}=data;
    return `<section class="class-block">${heading('01','bench')}<p>${t('policyHint')}</p>
      ${[[plan,a,'original'],[alt,b,'alternative']].map(([p,m,k])=>`<div class="class-roster"><b>${t(k)}</b>
        <p>${description(p)}</p>${figures(m)}</div>`).join('')}</section>`;
  }
  function outcome(data){
    return `<div class="class-result"><b>${scenario(data)}</b>
      <p>${t('your')} · ${t('under')} ≤ ${time(data.target)}${data.mission?' · '+t(data.passed?'doneGoal':'missedGoal'):''}</p>
      ${figures(data.m)}<p>${description(data.plan)}</p></div>`;
  }
  function cases(data){
    const {calls,log}=data;
    const rows=log.kind==='annual'?RescueYear.run(data.plan,C.regions,RescueYear.draw(log.number)).shifts
      .flatMap(s=>s.calls.map(c=>[c,t(s.season)+' '+c.id])):calls.map(c=>[c,c.id]);
    return `<div class="class-cases">${rows.map(([c,id])=>{
      const via=log.kind==='lion'?[c.via]:[c.search?.kind,c.recovery?.kind];
      return `<div><b>${id} · ${c.region==null?t('lion'):path(c.region)} · ${t(c.elapsed==null?'unmet':c.onTime?'onTime':'late')}</b>
        <small>${t('arrived')} ${c.at} · ${t('locate')} ${time(c.locate)} · ${t('wait')} ${time(c.wait)} · ${t('totalTime')} ${time(c.elapsed)}</small>
        <small>${via.filter(Boolean).map(k=>t(k)).join(' → ')}</small></div>`;
    }).join('')}</div>`;
  }
  function choices(data){
    return [Array.from({length:data.m.total+1},(_,i)=>String(i)),['original','tie','alternative'].map(k=>t(k)),['half','full','none'].map(k=>t(k))];
  }
  function questionReview(group,i){
    const missed=group.filter(row=>!row.correct[i]);
    const count=group.length,n=count-missed.length;
    const hint=missed.length
      ? `<details><summary>${t('review')} · ${missed.length}</summary>
          <p>${missed.map(row=>esc(row.team)).join(' · ')}</p><small>${t('why'+(i+1))}</small></details>`
      : '';
    return `<div class="class-progress"><label>${t('q'+(i+1))}<progress max="${count}" value="${n}"></progress></label><b>${n} / ${count}</b></div>${hint}`;
  }
  function feedback(data,answers){
    const result=C.score(data,answers),opts=choices(data);
    const reasons=[`${data.m.total} − ${data.m.onTime} = ${data.answer[0]} · ${t('late')} ${data.answer[0]-data.m.unmet} + ${t('unmet')} ${data.m.unmet}`,
      `${data.a.onTime} / ${data.a.total} → ${data.b.onTime} / ${data.b.total}`,''];
    return `<div class="class-mark">${t('firstMark')} <b>${result.mark} / 3</b></div>`+
      result.correct.map((ok,i)=>`<div class="feedback ${ok?'yes':'no'}">
      <strong>${i+1} · ${t('q'+(i+1))}</strong>
      <div>${ok?'✓ '+t('correct'):t('review')} · ${t('response')} · ${opts[i][answers[i]]}
      ${ok?'':' · '+t('right')+' · '+opts[i][data.answer[i]]}</div>
      <small>${t('why'+(i+1))} ${reasons[i]}</small></div>`).join('');
  }
  function readable(row){
    const {team,data,report}=row;
    return `<!doctype html><html lang="${lang()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Harbour Dispatch · ${team}</title><style>
      body{max-width:48rem;padding:18px;margin:auto;color:#153e38;font:16px/1.45 system-ui;overflow-wrap:anywhere}
      h1,h2,h3{line-height:1.2}h1{font:700 1.9rem Georgia,serif}p{margin:6px 0 13px}
      .class-stats{display:flex;gap:18px;flex-wrap:wrap;padding:10px 0;border-block:1px solid #b0cabe}
      small{display:block;color:#375b53}.class-roster,.feedback,.class-cases>div,.note{break-inside:avoid;margin:12px 0}
      .note{white-space:pre-wrap;border-left:3px solid #b55131;padding:12px}
      .class-mark{font-size:1.25rem}h2,h3{break-after:avoid}@media print{body{font-size:10pt}h1{font-size:17pt}}</style>
      <body><b>Harbour Dispatch · ${t('teamCode')} ${team}</b><h1>${t('assess')}</h1>
      ${outcome(data)}${comparison(data)}${heading('02','quiz')}${feedback(data,report.answers)}
      ${heading('03','note')}<p>${t('prompt')}</p><p class="note">${esc(report.note)}</p>
      <h2>${t('story')}</h2>${cases(data)}<p>${t('simulation')}</p></body></html>`;
  }
  function download(name,content){
    const html=name.endsWith('.html');
    const href=URL.createObjectURL(new Blob([html?content:JSON.stringify(content,null,2)],{type:html?'text/html;charset=utf-8':'application/json'}));
    const link=document.createElement('a');
    link.download=name;link.href=href;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  async function read(file){
    C.check(file&&file.size<=4*1024*1024);
    return JSON.parse(await file.text());
  }
  function mount({kind,root,save,restore,pause,afterRestore}){
    const bar=document.createElement('section'),box=document.createElement('dialog');
    bar.className='class-bar';box.className='class-dialog';box.setAttribute('aria-labelledby','class-heading');
    root.before(bar);document.body.append(box);
    const storeKey='harbour.rescue.class.1.'+kind;
    let guide,attempt=null,log=null,code='',defaultTeam='',intro=false,draft=blank(),data;
    const drafts=new WeakMap();
    // A retry can keep an earlier assessment, always paired with its own replay log.
    let original=null;
    function hasWork(){return !!attempt&&(draft.marked||draft.answers.some(a=>a!==null)||!!draft.note.trim())}
    let page='',rows=[],cohort='',expected=0,metric='onTime',confirmClear=false;
    function blank(){return {answers:[null,null,null],marked:false,note:''}}
    function update(){
      bar.innerHTML=`<div class="class-tools">
        ${attempt?btn('assess',original?'firstCheck':'assess','primary'):intro&&guide&&kind!=='lion'?btn('guide','guide','class-gold'):''}
        ${btn('learn','learn','link')+btn('save')+btn('teacher','teacher','link')}</div>
        ${intro&&kind!=='lion'?'<p>'+t(kind+'Goal')+'</p>':''}`;
    }
    function sync(ref,getLog,team,initial,keep=null){
      const changed=original!==keep;
      original=keep;
      if(team&&team!==defaultTeam){code=team;defaultTeam=team}
      if(ref&&ref!==attempt){
        log=getLog();draft=drafts.get(ref)||blank();drafts.set(ref,draft);data=null;
      }
      if(!ref)log=null;
      if(changed||attempt!==ref||intro!==initial||bar.lang!==lang()){
        attempt=ref;intro=initial;bar.lang=lang();update();
      }
    }
    let restoreRequest=0;
    function panel(k,body){
      restoreRequest++;
      const previous=page;page=k;
      box.innerHTML=`<div class="class-header"><h2 id="class-heading" tabindex="-1">${t(k)}</h2>${btn('close')}</div>
        <div class="class-body">${body}<p role="status" id="class-status"></p><small>${t('simulation')}</small></div>`;
      if(!box.open)box.showModal();
      if(previous!==page){box.scrollTop=0;$('class-heading').focus({preventScroll:true})}
    }
    const status=msg=>{$('class-status').textContent=msg};
    let displayedSlot;
    function saveMenu(){
      let slot=null,enabled=true;
      try{slot=localStorage.getItem(storeKey)}catch{enabled=false}
      displayedSlot=slot;
      let stamp='';
      try{
        const at=JSON.parse(slot)?.savedAt;
        if(Number.isFinite(at)&&Number.isFinite(new Date(at).getTime()))
          stamp='<p>'+t('saveDate')+' · '+esc(new Date(at).toLocaleString(lang()))+'</p>';
      }catch{} // Older and unreadable saves can still be replaced.
      panel('save',`<p>${t('saveHint')}</p><div class="class-tools">${btn('download','download','primary')+source('restore')}</div>
        <div class="class-block"><small>${t('limit')}</small>${stamp}
        ${enabled?'<div class="class-tools">'+(slot?btn('resume'):'')+btn('slot',slot?'overwrite':'slot')+'</div>':t('disabled')}</div>`);
    }
    function checkpoint(){
      const record={format:C.format,type:'save',kind,savedAt:Date.now(),state:save(C),code,draft:attempt&&!original?draft:null};
      if(original)record.firstDraft=drafts.get(original);
      return record;
    }
    function load(raw){
      C.check(raw.format===C.format&&raw.kind===kind&&raw.type==='save');
      C.check(typeof raw.code==='string'&&raw.code.length<=12);
      const keep=raw.firstDraft!=null;
      if(keep)C.check(kind==='lion'&&raw.draft==null&&raw.state.prior?.kind==='lion'&&typeof raw.firstDraft==='object');
      const d=keep?raw.firstDraft:raw.draft;
      if(d){
        const model=C.analyse(keep?raw.state.prior:raw.state.log);
        C.check(typeof d.note==='string'&&d.note.length<=800&&typeof d.marked==='boolean'&&
          Array.isArray(d.answers)&&d.answers.length===3&&d.answers.every((v,i)=>v===null||C.whole(v,0,i===0?model.m.total:2)));
        if(d.marked)C.score(model,d.answers);
      }
      restore(C,raw.state,keep);code=raw.code;
      const owner=original||attempt;
      draft=owner&&d?d:blank();
      if(owner)drafts.set(owner,draft);
      data=null;
      box.close();
      // The desk was inert until the save dialog closed.
      afterRestore?.();
    }
    function assessment(){
      data??=C.analyse(log);
      const questions=choices(data).map((opts,i)=>`<label class="question">${i+1} · ${t('q'+(i+1))}
        <select id="answer-${i}"><option value="">—</option>${opts.map((label,j)=>option(j,label,draft.answers[i])).join('')}</select></label>`).join('');
      panel('assess',`${original?'<p class="class-tip">'+t('keptCheck')+'</p>':''}${outcome(data)}
        <details><summary>${t('story')} · ${data.m.total}</summary>${cases(data)}</details>
        ${comparison(data)}
        <section id="class-quiz" class="class-block" tabindex="-1">${heading('02','quiz')}<p>${t('markHint')}</p>
        ${draft.marked?feedback(data,draft.answers):questions+btn('mark','mark','primary')}</section>
        <section class="class-block">${heading('03','note')}
        <label>${t('prompt')}<textarea id="class-note" maxlength="800" rows="4">${esc(draft.note)}</textarea></label>
        <label>${t('teamCode')}<input id="class-code" value="${esc(code)}" maxlength="12" autocomplete="off" placeholder="A1"></label>
        <small>${t('enter')}</small>
        ${draft.marked?`<p>${t('local')}</p><div class="class-tools">${btn('handIn','handIn','primary')+btn('readReport')+btn('add')}</div>`:''}
        </section>`);
    }
    function submission(){
      if(!C.alias(code)||!draft.note.trim()){
        status(t('completeNote'));$(!C.alias(code)?'class-code':'class-note').focus();return;
      }
      const answers=draft.answers,mark=C.score(data,answers).mark;
      const report={format:C.format,type:'report',team:code,log,outcome:data.m,answers,mark,note:draft.note.trim()};
      return C.verify(report);
    }
    function merge(incoming){
      let replaced=0;
      const next=new Map(rows.map(r=>[r.key+'/'+r.team,r]));
      for(const r of incoming){
        const id=r.key+'/'+r.team;
        if(next.has(id))replaced++;
        next.set(id,r);
      }
      C.check(next.size<=200);
      rows=[...next.values()];
      cohort=incoming[0]?.key??cohort;
      return replaced;
    }
    function table(group){
      const keys=fields(group[0].data.m);
      const label=k=>k==='rank'?'#':(k==='firstMark'?t('firstMark'):t(k));
      const cols=['rank','teamCode',...keys,'firstMark'];
      return `<div class="class-table"><table><thead><tr>${cols.map(k=>`<th scope="col">${label(k)}</th>`).join('')}</tr></thead>
        <tbody>${group.map(r=>`<tr>${[r.rank,esc(r.team),...keys.map(k=>values(r.data.m,k)),r.mark+'/3'].map((v,i)=>
          `<td data-label="${label(cols[i])}" class="${cols[i]===metric?'sort-key':''}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    function board(){
      const group=C.ranking(rows,cohort,metric);
      if(!group.length)return `<p>${t('empty')}</p>`;
      const count=group.length;
      const cohorts=new Map(rows.map(r=>[r.key,scenario(r.data)]));
      const avg=(group.reduce((n,r)=>n+r.mark,0)/count).toFixed(1);
      return `<section class="class-block">
        <label>${t('cohort')}<select id="class-cohort">${[...cohorts].map(([key,name])=>option(key,name,cohort)).join('')}</select></label>
        <div class="class-stats">${stat('received',count)+stat('missing',expected?Math.max(0,expected-count):'—')+stat('average',avg+' / 3')}
          ${group[0].data.mission?stat('success',group.filter(r=>r.data.passed).length+' / '+count):''}</div>
        <h3>${t('boardTitle')}</h3>
        <label>${t('rankBy')}<select id="class-metric">${['onTime','longest','unmet','paid'].map(k=>option(k,t(k),metric)).join('')}</select></label>
        <small>${t('rankNote')}</small>${table(group)}
        <h3>${t('focusQ')}</h3>
        ${[0,1,2].map(i=>questionReview(group,i)).join('')}
        <h3>${t('rubric')}</h3><p>${t('criteria')}</p>
        ${group.map(r=>`<details><summary>${esc(r.team)} · ${t('note')}</summary>
          <blockquote>${esc(r.report.note)}</blockquote>${outcome(r.data)}${comparison(r.data)}
          ${feedback(r.data,r.report.answers)}${cases(r.data)}</details>`).join('')}
      </section>`;
    }
    function teacher(){
      confirmClear=false;
      panel('teacher',`<p>${t('teacherHint')}</p><small>${t('duplicate')}</small>
        <div class="class-tools">${source('import',true)}${rows.length?btn('register','register','primary'):''}</div>
        <label>${t('expected')}<input type="number" id="class-expected" min="1" max="200" value="${expected||''}"></label>
        <p id="class-import-status" role="status"></p><div id="class-board">${board()}</div>
        ${rows.length?btn('reset','reset','link'):''}`);
    }
    async function importFiles(files){
      let count=0,invalid=0,replaced=0;
      for(const file of files){
        try{
          const raw=await read(file);
          const isSet=raw.type==='class'&&raw.format===C.format;
          const list=isSet?raw.reports:[raw];
          C.check(Array.isArray(list)&&list.length&&list.length<=200);
          const incoming=list.map(C.verify);
          replaced+=merge(incoming);
          if(isSet&&C.whole(raw.expected,0,200))expected=raw.expected;
          count+=incoming.length;
        }catch{invalid++}
      }
      if(!box.open||page!=='teacher')return;
      teacher();
      $('class-import-status').textContent=t('loaded')+' '+count+' · '+t('replaced')+' '+replaced+' · '+t('invalid')+' '+invalid;
    }
    function action(e){
      const target=e.target.closest('[data-class]');
      if(!target)return;
      const id=target.dataset.class;
      if(!box.open&&id!=='guide')pause();
      switch(id){
        case 'close':box.close();return;
        case 'guide':box.close();guide();return;
        case 'learn':return panel('learn',`<p><b>${t(kind+'Goal')}</b></p><ol>${[1,2,3].map(i=>'<li>'+t('objective'+i)+'</li>').join('')}</ol>
          ${intro&&guide?btn('guide','guide','primary'):''}`);
        case 'save':return saveMenu();
        case 'slot':
          if(displayedSlot){
            panel('replacePrompt',`<p>${t('replaceHint')}</p><div class="class-tools">${btn('save','keepSave','primary')+btn('replace','overwrite')}</div>`);
            return;
          }
          // A new slot can be saved immediately.
        case 'replace':
          try{
            if(localStorage.getItem(storeKey)!==displayedSlot){
              saveMenu();status(t('changedSave'));return;
            }
            const v=checkpoint();C.replay(v.state.log,v.state.stage==='plan'||v.state.scene==='management');
            localStorage.setItem(storeKey,JSON.stringify(v));saveMenu();status(t('saved'));
          }catch{status(t('disabled'))}
          return;
        case 'resume':
          try{
            const current=localStorage.getItem(storeKey);
            if(current!==displayedSlot){
              saveMenu();status(t('changedResume'));return;
            }
            load(JSON.parse(current));
          }catch{status(t('bad'))}
          return;
        case 'download':return download('Rescue-'+kind+'-save.json',checkpoint());
        case 'assess':return assessment();
        case 'mark':
          if(draft.answers.includes(null)){
            $('answer-'+draft.answers.indexOf(null)).focus();
            status(t('required'));return;
          }
          draft.marked=true;assessment();
          $('class-quiz').focus();$('class-quiz').scrollIntoView({block:'start'});return;
        case 'handIn':case 'readReport':case 'add':{
          const row=submission();if(!row)return;
          const name='Rescue-'+kind+'-'+row.team;
          if(id==='handIn')return download(name+'.json',row.report);
          if(id==='readReport')return download(name+'.html',readable(row));
          let changed;
          try{changed=merge([row])}catch{status(t('invalid'));return}
          teacher();$('class-import-status').textContent=t(changed?'replaced':'loaded')+' · '+row.team;
          return;
        }
        case 'teacher':return teacher();
        case 'register':return download('Rescue-class.json',{format:C.format,type:'class',expected,reports:rows.map(r=>r.report)});
        case 'reset':
          if(!confirmClear){target.textContent=t('confirm');status(t('temporary'));confirmClear=true;return}
          rows=[];cohort='';expected=0;teacher();return;
      }
    }
    bar.addEventListener('click',action);
    box.addEventListener('click',action);
    // A native close event can arrive after the next panel has already opened.
    box.addEventListener('close',()=>{if(!box.open){page='';confirmClear=false}});
    box.addEventListener('input',e=>{
      const {id,value}=e.target;
      if(id==='class-note')draft.note=value;
      if(id==='class-code'){code=value.toUpperCase();e.target.value=code}
      if(id==='class-expected'&&(!value||e.target.validity.valid)){
        expected=Number(value);
        const missing=$('class-board').querySelector('.class-stats > div:nth-child(2) strong');
        if(missing)missing.textContent=expected?Math.max(0,expected-rows.filter(r=>r.key===cohort).length):'—';
      }
      if(id.startsWith('answer-'))draft.answers[Number(id.slice(7))]=value===''?null:Number(value);
    });
    box.addEventListener('change',async e=>{
      const {id,value,files}=e.target;
      if(id==='class-restore'){
        // Ignore late reads after closing, refreshing or selecting a newer file.
        const request=++restoreRequest;
        const current=()=>box.open&&request===restoreRequest;
        try{
          const file=await read(files[0]);
          if(!current())return;
          if(file.format===C.format&&file.type==='report')status(t('reportAsSave'));
          else if(file.format===C.format&&file.type==='save'&&file.kind!==kind){
            const hint=new Map([['lion','openLionSave'],['annual','openAnnualSave'],['days','openDaysSave']]);
            status(t(hint.get(file.kind)||'bad'));
          }else load(file);
        }catch{if(current())status(t('bad'))}
        finally{if(request===restoreRequest)e.target.value=''}
      }
      if(id==='class-import')await importFiles([...files]);
      if(['class-cohort','class-metric'].includes(id)){
        if(id==='class-cohort')cohort=value;
        if(id==='class-metric')metric=value;
        $('class-board').innerHTML=board();
        $(id)?.focus({preventScroll:true});
      }
    });
    return {sync,hasWork,guide:fn=>{guide=fn},tip:k=>`<p class="class-tip">${t(k)}</p>`};
  }
  return {mount};
})();
