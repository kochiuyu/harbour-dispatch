/* Historic daily rain at HKO Headquarters, with illustrative harbour weather for each show slot. */
const HarbourFestival = (() => {
  'use strict';
  const { ledger, terms } = typeof module === 'undefined' ? HarbourShowEconomics : require('./economics.js');
  // Table 5 of HKO's festival daily extracts, D through D+2, 1991–2020.
  // At least 0.1 mm in a calendar day; dash and trace are below the threshold.
  const wetYears = {
    christmasday:[[1994,2014,2015],[1991,1992,1994,2002,2010,2014],[1991,1992,2000,2002,2009,2014,2015]],
    newyear:[[1992],[1992,2010,2016],[1995,1997,2003,2007,2010,2016,2019]],
    lunar_new_year_1st:[[1991,1993,1994,1995,1996,1997,2006,2008,2010,2012,2017,2020],
      [1991,1994,1996,1997,2001,2004,2010,2012,2017,2020],[1991,1994,1996,2001,2007,2010,2012,2015,2016,2017,2020]]
  };
  const years=Array.from({length:30},(_,i)=>1991+i);
  // Each joint case covers both slots. Each briefing has two distributions on
  // these same cases, conditional on the source day being dry or wet.
  const pairs=[['clear','clear'],['clear','wind'],['mist','clear'],['mist','mist'],['wind','wind'],['wind','clear']];
  const briefings=[
    {dry:[64,18,5,4,6,3],wet:[33,12,12,25,13,5]},
    {dry:[29,2,43,12,10,4],wet:[12,2,48,22,12,4]},
    {dry:[14,14,3,5,60,4],wet:[9,8,5,18,57,3]}
  ];
  const readings={clear:{wind:16,visibility:7},mist:{wind:13,visibility:1.2},wind:{wind:36,visibility:5}};
  function shuffleThree(random) {
    const order=[0,1,2];
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order;
  }
  function create(code,length,random=Math.random) {
    if(!Object.hasOwn(wetYears,code)||![1,2,3].includes(length)) throw new RangeError('Unknown festival or booking length');
    const order=shuffleThree(random);
    const year=years[Math.floor(random()*years.length)];
    return {code,length,year,order,programs:shuffleThree(random),records:[]};
  }
  function outlook(series) {
    const day=series.records.length;
    if(day>=series.length)throw new RangeError('Booking complete');
    const dates=wetYears[series.code];
    const comparable=years.filter(y=>series.records.every((r,i)=>dates[i].includes(y)===r.wet));
    const rainy=comparable.filter(y=>dates[day].includes(y)).length;
    const rate=rainy/comparable.length;
    const brief=series.order[day], {dry,wet}=briefings[brief];
    const weights=dry.map((d,i)=>d*(1-rate)+wet[i]*rate);
    const slots={};
    for(const [column,slot] of ['run','delay'].entries()){
      const odds={clear:0,mist:0,wind:0};
      pairs.forEach((states,i)=>{odds[states[column]]+=weights[i];});
      slots[slot]=odds;
    }
    return {day,brief,rainy,sample:comparable.length,slots};
  }
  function book(series,forecast,action,reason,decide,random=Math.random){
    if(forecast.day!==series.records.length || forecast.day>=series.length)throw new Error('Decision already settled');
    const wet=wetYears[series.code][forecast.day].includes(series.year);
    const weights=briefings[forecast.brief][wet?'wet':'dry'];
    let draw=random()*100, i=0;
    while(i<weights.length-1 && draw>=weights[i])draw-=weights[i++];
    const weather={run:{...readings[pairs[i][0]]},delay:{...readings[pairs[i][1]]}};
    const result=decide(action,weather);
    result.festival=series.code;
    result.program=series.programs?.[forecast.day] ?? forecast.day;
    const expected={cancel:ledger('cancel',0).net};
    for(const slot of ['run','delay'])expected[slot]=Math.round(ledger(slot,0).net+terms.fee*forecast.slots[slot].clear/100);
    const possible={run:decide('run',weather).status,delay:decide('delay',weather).status};
    const record={forecast,action,reason,wet,weather,result,expected,possible};
    series.records.push(record);
    return record;
  }
  // Largest-remainder rounding keeps each displayed three-way forecast at 100%.
  function percentages(odds){
    const keys=['clear','mist','wind'];
    const values=keys.map(k=>Math.floor(odds[k]+1e-9));
    const byRemainder=[0,1,2].sort((a,b)=>(odds[keys[b]]-values[b])-(odds[keys[a]]-values[a]));
    const remaining=100-values.reduce((sum,x)=>sum+x,0);
    for(let i=0;i<remaining;i++)values[byRemainder[i]]++;
    return values;
  }
  const labels={
    en:{
      chooseCase:'Choose a case',practice:'Weather practice',question:'Tonight’s forecast',chance:'chance of a full show',
      forecastDetails:'Rules, sources and notes',cameraTools:'Camera controls',outcomeDetails:'Compare the two slots',
      decision:'Your decision',actions:{run:'Run now',delay:'Delay',cancel:'Cancel'},slot:'Show time',
      cancelNote:'No launch',fixedCost:'fixed cost',feeNote:n=>`A completed show earns ${n}.`,costNote:n=>`${n} cost`,
      length:'Nights', events:['Christmas','New Year','Lunar New Year'],
      dates:[['25 Dec','26 Dec','27 Dec'],['1 Jan','2 Jan','3 Jan'],['Lunar day 1','Lunar day 2','Lunar day 3']],
      round:(i,n)=>`Night ${i} of ${n}`, best:'Highest expected net before the decision',
      brief:['A breeze is expected to strengthen later. The first slot may be clearer.','Mist is drifting across the harbour. A short wait could improve the view.','A monsoon surge is approaching. Strong wind could persist through both slots.'],
      history:(wet,n)=>`In 1991–2020, the Observatory recorded at least 0.1 mm of rain on ${wet} of ${n} comparable festival dates.`,
      source:'Hong Kong Observatory · festival rainfall, 1991–2020', method:'Where the odds come from',
      explain:'One historical year supplies all the daily rain records for your booking. After each night, the next estimate uses years matching the wet or dry days already revealed. The evening briefing and its wind and visibility probabilities are classroom simulations. A wet day can still have a clear evening.',
      odds:'Simulated chance by show slot', clear:'Full show',mist:'Low visibility',wind:'Wind hold',
      reason:'What tipped your decision? (optional)',actual:'Weather revealed',wet:'Measurable rain that day',dry:'Below 0.1 mm that day',
      observed:'Simulated harbour readings',advance:'Next night',reset:'Start a new booking',total:'Booking total',review:'Booking debrief',
      date:'Night',prior:'Full-show odds at decision time',expected:'Expected net',actualNet:'Actual net',yourReason:'Your reasoning',
      ask:'Which decision was worth taking, even if the weather went against you?',
      average:'Expected net uses the unrounded forecast probabilities. Actual net comes from this draw.',
      year:y=>`Daily rainfall record drawn from ${y}.`, cancelledChance:'—', tree:'Christmas tree', burst:'New Year firework', lantern:'Festival lantern'
    },
    'zh-HK':{
      chooseCase:'選擇個案',practice:'天氣練習',question:'今晚的天氣預報',chance:'完整演出機率',
      forecastDetails:'規則、資料來源及筆記',cameraTools:'鏡頭控制',outcomeDetails:'比較兩個時段',
      decision:'你的決定',actions:{run:'如期演出',delay:'延遲',cancel:'取消'},slot:'演出時間',
      cancelNote:'機隊不用出勤',fixedCost:'固定取消費',feeNote:n=>`完成演出可收取 ${n}。`,costNote:n=>`成本 ${n}`,
      length:'晚數',events:['聖誕節','元旦','農曆新年'],
      dates:[['12月25日','12月26日','12月27日'],['1月1日','1月2日','1月3日'],['正月初一','正月初二','正月初三']],
      round:(i,n)=>`第 ${i} 晚，共 ${n} 晚`,best:'決策前預期淨收益最高的選項',
      brief:['海風吹勢預料稍後增強，首個時段可能較適合演出。','薄霧正飄過維港，稍候片刻或可看得更清楚。','季候風正逼近，兩個時段都可能持續吹強風。'],
      history:(wet,n)=>`1991 至 2020 年間，在 ${n} 個可比較的節慶日期中，天文台有 ${wet} 天錄得最少 0.1 毫米雨量。`,
      source:'香港天文台 · 1991 至 2020 年節慶雨量',method:'機率從何而來？',
      explain:'每次預約抽出一個歷史年份，用該年的每日雨量。每晚揭曉後，下一晚只比較之前各晚雨量分類相同的年份。晚間簡報、風速與能見度機率均為課堂模擬；日內有雨，晚上仍可放晴。',
      odds:'各演出時段的模擬機率',clear:'完成演出',mist:'能見度低',wind:'強風停飛',reason:'哪項資料影響了你的決定？（選填）',
      actual:'天氣揭曉',wet:'當天錄得可量度雨量',dry:'當天雨量少於 0.1 毫米',observed:'維港模擬讀數',advance:'下一晚',reset:'開始新一輪預約',
      total:'累計淨收益',review:'節慶演出回顧',date:'場次',prior:'決策時的演出完成機率',expected:'預期淨收益',actualNet:'實際淨收益',yourReason:'你的理據',
      ask:'即使天氣不似預期，哪次決定仍值得做？',average:'預期淨收益按未經四捨五入的預報機率計算，實際淨收益取決於該次抽樣。',year:y=>`本輪採用 ${y} 年每日雨量紀錄。`,cancelledChance:'—',tree:'聖誕樹',burst:'新年煙花',lantern:'賀年燈籠'
    },
    'zh-CN':{
      chooseCase:'选择案例',practice:'天气练习',question:'今晚的天气预报',chance:'完整演出概率',
      forecastDetails:'规则、数据来源及笔记',cameraTools:'镜头控制',outcomeDetails:'比较两个时段',
      decision:'你的决定',actions:{run:'如期演出',delay:'延迟',cancel:'取消'},slot:'演出时间',
      cancelNote:'机队不用出勤',fixedCost:'固定取消费',feeNote:n=>`完成演出可收取 ${n}。`,costNote:n=>`成本 ${n}`,
      length:'晚数',events:['圣诞节','元旦','农历新年'],
      dates:[['12月25日','12月26日','12月27日'],['1月1日','1月2日','1月3日'],['正月初一','正月初二','正月初三']],
      round:(i,n)=>`第 ${i} 晚，共 ${n} 晚`,best:'决策前预期净收益最高的选项',
      brief:['海风预计稍后增强，首个时段可能较适合演出。','薄雾正飘过维港，稍等片刻或可看得更清楚。','季候风正在逼近，两个时段都可能持续吹强风。'],
      history:(wet,n)=>`1991 至 2020 年间，在 ${n} 个可比较的节庆日期中，天文台有 ${wet} 天录得至少 0.1 毫米雨量。`,
      source:'香港天文台 · 1991 至 2020 年节庆雨量',method:'概率从何而来？',
      explain:'每次预订抽出一个历史年份，使用该年的每日雨量。每晚揭晓后，下一晚只比较之前各晚雨量分类相同的年份。晚间简报、风速与能见度概率均为课堂模拟；日内有雨，晚上仍可放晴。',
      odds:'各演出时段的模拟概率',clear:'完成演出',mist:'能见度低',wind:'强风停飞',reason:'哪项信息影响了你的决定？（选填）',
      actual:'天气揭晓',wet:'当天录得可测量雨量',dry:'当天雨量少于 0.1 毫米',observed:'维港模拟读数',advance:'下一晚',reset:'开始新一轮预订',
      total:'累计净收益',review:'节庆演出回顾',date:'场次',prior:'决策时的演出完成概率',expected:'预期净收益',actualNet:'实际净收益',yourReason:'你的依据',
      ask:'即使天气不如预期，哪次决定依然值得做？',average:'预期净收益按未经四舍五入的预报概率计算，实际净收益取决于该次抽样。',year:y=>`本轮采用 ${y} 年每日雨量记录。`,cancelledChance:'—',tree:'圣诞树',burst:'新年烟花',lantern:'贺年灯笼'
    }
  };
  const codes=Object.keys(wetYears);
  const clean=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function heading(series,forecast,t){
    const i=codes.indexOf(series.code);
    return `${t.dates[i][forecast.day]} · ${t.round(forecast.day+1,series.length)}`;
  }
  function controls(series,t){
    if(series.records.length)return '';
    return `<label>${t.length} <select data-length>${[1,2,3].map(n=>`<option${n===series.length?' selected':''}>${n}</option>`).join('')}</select></label>`;
  }
  const times={run:'20:00',delay:'20:15'};
  function decisionButtons(t,money,disabled=false){
    const buttons=['run','delay','cancel'].map(action=>{
      const cost=money(-ledger(action,0).net);
      return `<button type="button" data-decision="${action}"${disabled?' disabled':''}><strong>${t.actions[action]}</strong>
        <span>${times[action]||t.cancelNote}</span><small>${t.costNote(cost)}</small></button>`;
    }).join('');
    return `<div class="decision-list" role="group" aria-label="${t.decision}">${buttons}</div>`;
  }
  function desk(series,session,t,w,money,rule){
    const f=session.outlook;
    const locale=t===labels.en?'en':t===labels['zh-HK']?'tc':'sc';
    const link=`https://www.hko.gov.hk/${locale}/cis/statistic/ext_festival.htm?code=${series.code}`;
    const risks=['clear','mist','wind'];
    const forecastRows=Object.entries(times).map(([action,time])=>{
      const odds=percentages(f.slots[action]);
      const cells=odds.map((p,i)=>`<td><strong>${p}%</strong><span aria-hidden="true" class="risk-track ${risks[i]}"><i style="width:${p}%"></i></span></td>`).join('');
      return `<tr><th scope="row">${time}</th>${cells}</tr>`;
    }).join('');
    return `<h3>${t.question}</h3><p class="festival-brief">${t.brief[f.brief]}</p>
      <table class="forecast-compare" aria-label="${t.odds}"><thead><tr><th scope="col">${t.slot}</th>${risks.map(key=>`<th scope="col">${t[key]}</th>`).join('')}</tr></thead><tbody>${forecastRows}</tbody></table>
      <h4 class="decision-title">${t.decision}</h4>
      <p class="choice-fee">${t.feeNote(money(terms.fee))}</p>
      ${decisionButtons(t,money)}
      <details class="forecast-details"><summary>${t.forecastDetails}</summary>
      <p>${rule}</p><p>${w.prices}</p>
      <p>${t.history(f.rainy,f.sample)}</p>
      <p class="forecast-source"><a href="${link}" target="_blank" rel="noopener">${t.source}</a></p>
      <label class="festival-reason">${t.reason}<input type="text" maxlength="180" data-reason value="${clean(session.reason)}"></label>
      <details class="festival-method"><summary>${t.method}</summary><p>${t.explain}</p></details></details>`;
  }
  function report(series,record,t,w,money){
    const r=record.result, last=series.records.length===series.length;
    const index=codes.indexOf(series.code);
    const total=series.records.reduce((sum,row)=>sum+row.result.net,0);
    const bestNet=Math.max(...Object.values(record.expected));
    const bestActions=Object.keys(record.expected).filter(a=>record.expected[a]===bestNet).map(a=>w[a]).join(' / ');
    const slot=record.weather[record.action];
    const observed=slot?`<dl class="slot-readings"><div><dt>${w.wind}</dt><dd>${slot.wind} km/h</dd></div>
      <div><dt>${w.vis}</dt><dd>${slot.visibility} km</dd></div></dl>`:'';
    const rows=series.records.map(row=>{
      const slot=row.action==='cancel'?'run':row.action;
      const chance=percentages(row.forecast.slots[slot])[0];
      return `<tr><th scope="row">${t.dates[index][row.forecast.day]}<small>${w[row.action]}${row.action==='cancel'?'':` · ${chance}% ${t.chance}`}</small></th><td>${money(row.expected[row.action])}</td><td>${money(row.result.net)}<small>${w[row.result.status]}</small></td></tr>
        ${row.reason?`<tr class="festival-evidence"><td colspan="3">${t.yourReason} · ${clean(row.reason)}</td></tr>`:''}`;
    }).join('');
    return `<section class="performance-result"><p class="result-choice">${w[r.action]}${slot?' · '+times[r.action]:''}</p>
      <h3 tabindex="-1">${w[r.status]}</h3>${observed}
      <p>${w.why[r.status]}</p>
      <dl class="night-account"><div><dt>${w.net}</dt><dd>${money(r.net)}</dd></div><div><dt>${t.total}</dt><dd>${money(total)}</dd></div></dl>
      <details class="outcome-details"><summary>${t.outcomeDetails}</summary>
      <p>${t.actual} · ${record.wet?t.wet:t.dry}</p>
      <div class="festival-readings"><b>${t.observed}</b>${['run','delay'].map(s=>`<p>${s==='run'?'20:00':'20:15'} · ${w.wind} ${record.weather[s].wind} km/h · ${w.vis} ${record.weather[s].visibility} km · ${w[record.possible[s]]}</p>`).join('')}</div>
      <p>${t.best} · ${bestActions} (${money(bestNet)})</p></details>
      ${last?`<h4>${t.review}</h4>
      <div class="festival-ledger"><table class="show-history"><thead><tr><th>${t.date}</th><th>${t.expected}</th><th>${t.actualNet}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="account-note">${t.average} ${t.year(series.year)}</p><p>${t.ask}</p>`:''}
      <button type="button" data-festival-step="${last?'new':'next'}">${last?t.reset:t.advance}</button></section>`;
  }
  return {codes,create,outlook,book,percentages,labels,heading,controls,decisionButtons,desk,report};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HarbourFestival;
