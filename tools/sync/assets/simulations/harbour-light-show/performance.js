/* Weather and choreography for the classroom light show on the shared map. */
const HarbourPerformance = (() => {
  'use strict';
  const { ledger, terms } = typeof module === 'undefined' ? HarbourShowEconomics : require('./economics.js');
  const festival = typeof module === 'undefined' ? HarbourFestival : require('./festival.js');
  const rules = { windHold: 30, minimumVisibility: 2 };
  const nights = [
    { run: { wind: 12, visibility: 8 }, delay: { wind: 18, visibility: 5 } },
    { run: { wind: 12, visibility: 0.8 }, delay: { wind: 12, visibility: 6 } },
    { run: { wind: 38, visibility: 7 }, delay: { wind: 34, visibility: 8 } }
  ];
  const duration = 31;
  const actions = ['run', 'delay', 'cancel'];
  function decide(action, forecast) {
    if (!actions.includes(action)) throw new RangeError('Unknown show decision');
    const slot = action === 'cancel' ? null : { ...forecast[action] };
    let status = 'cancelled';
    if (slot) {
      if (slot.wind >= rules.windHold) status = 'grounded';
      else if (slot.visibility < rules.minimumVisibility) status = 'recalled';
      else status = 'completed';
    }
    const end = status === 'completed' ? duration : status === 'recalled' ? 9 : 0;
    return { action, slot, status, end, ...ledger(action, status === 'completed' ? terms.fee : 0) };
  }
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Each lamp keeps its identity through the same sequence of target shapes.
  // Positions are in stage-height units so the formations retain their proportions.
  const count = 80;
  const tau = 2 * Math.PI;
  // Each stroke spends its share of the 80 lamps evenly along its length.
  function stroke(vertices, lamps) {
    const lengths=vertices.slice(0,-1).map(([x,y],i)=>{
      const next=vertices[i+1];
      return Math.hypot(next[0]-x,next[1]-y);
    });
    const total=lengths.reduce((sum,n)=>sum+n,0);
    return Array.from({length:lamps},(_,i)=>{
      let offset=total*(i+.5)/lamps, edge=0;
      while(edge<lengths.length-1 && offset>=lengths[edge])offset-=lengths[edge++];
      const a=vertices[edge],b=vertices[edge+1],t=offset/lengths[edge];
      return [(a[0]+(b[0]-a[0])*t)*.205,-.45+(a[1]+(b[1]-a[1])*t)*.205];
    });
  }
  function arc(radius, start, sweep, steps) {
    return Array.from({length:steps+1}, (_,i)=>{
      const angle=start+sweep*i/steps;
      return [radius*Math.cos(angle),radius*Math.sin(angle)];
    });
  }
  function rotate([x,y], angle) {
    return [x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
  }
  const shapes={
    junk:[
      ...stroke([[-1.2,.44],[1.17,.31],[.83,.78],[-.82,.82],[-1.2,.44]],27),
      ...stroke([[-.27,.31],[-.27,-1.04],[.05,-.85],[.26,-.43],[.37,.15],[-.27,.31]],25),
      ...stroke([[.46,.24],[.46,-.69],[.73,-.51],[.94,.06],[.46,.24]],16),
      ...stroke([[-.87,.35],[-.41,-.55],[-.41,.22],[-.87,.35]],12)
    ],
    comet:[
      ...stroke(arc(.34,0,tau,32).map(([x,y])=>[.61+x,y-.28]),26),
      ...stroke([[.46,-.54],[-.22,-.57],[-.88,-.36],[-1.32,-.04]],18),
      ...stroke([[.28,-.27],[-.24,-.20],[-.81,.08],[-1.32,.56]],19),
      ...stroke([[.56,.02],[-.02,.16],[-.57,.46],[-.99,.83]],17)
    ],
    pinwheel:Array.from({length:4},(_,arm)=>
      stroke([[.10,0],[.40,-.20],[.74,-.14],[1,.13],[.73,.25],[.41,.25],[.10,0]]
        .map(point=>rotate(point,arm*tau/4)),20)).flat(),
    snowflake:[
      ...stroke(arc(.18,0,tau,12),14),
      ...Array.from({length:6},(_,arm)=>{
        const turn=points=>points.map(point=>rotate(point,arm*tau/6));
        return [...stroke(turn([[0,-.18],[0,-1.06]]),7),
          ...stroke(turn([[-.25,-.78],[0,-.54]]),2),...stroke(turn([[.25,-.78],[0,-.54]]),2)];
      }).flat()
    ],
    clock:[
      ...stroke(arc(.98,0,tau,64),52), ...stroke([[0,0],[0,-.75]],12),
      ...stroke([[0,-.03125],[0,-.53125]],8),
      ...Array.from({length:4},(_,i)=>stroke([[0,-.91],[0,-.79]].map(p=>rotate(p,i*tau/4)),2)).flat()
    ],
    fan:[
      ...stroke(arc(1.30,-Math.PI*.87,Math.PI*.74,36).map(([x,y])=>[x,.56+y]),33),
      ...Array.from({length:7},(_,i)=>{
        const angle=-Math.PI*.87+i*Math.PI*.74/6;
        return stroke([[.12*Math.cos(angle),.56+.12*Math.sin(angle)],
          [1.24*Math.cos(angle),.56+1.24*Math.sin(angle)]],6);
      }).flat(),...stroke([[0,.59],[.04,.83],[.14,.98]],5)
    ],
    tree:[
      ...stroke([[0,-.89],[.5,-.27],[.29,-.27],[.76,.22],[.49,.22],[1,.77],[.15,.77],[.15,1],
        [-.15,1],[-.15,.77],[-1,.77],[-.49,.22],[-.76,.22],[-.29,-.27],[-.5,-.27],[0,-.89]],52),
      ...stroke([[-.41,-.06],[0,.07],[.41,-.06]],8), ...stroke([[-.64,.41],[0,.57],[.64,.41]],10),
      ...Array.from({length:10}, (_,i) => {
        const [x,y] = rotate([0,i%2 ? -.017 : -.039],i*tau/10);
        return [x,y-.642];
      })
    ],
    lantern:[
      ...stroke([[-.38,-1],[.38,-1],[.38,-.85],[.68,-.68],[.86,-.35],[.90,.06],[.80,.39],[.56,.61],
        [.31,.69],[.31,.84],[-.31,.84],[-.31,.69],[-.56,.61],[-.80,.39],[-.90,.06],[-.86,-.35],
        [-.68,-.68],[-.38,-.85],[-.38,-1]],46),
      ...[-1,1].flatMap(side => stroke([[.19,-.8],[.37,-.53],[.45,-.09],[.39,.32],[.18,.65]]
        .map(([x,y]) => [x*side,y]),11)),
      ...stroke([[-.32,-.84],[.32,-.84]],5), ...stroke([[-.28,.69],[.28,.69]],4),
      ...stroke([[0,.84],[0,1.18]],3)
    ]
  };
  const targets = Array.from({ length: count }, (_, i) => {
    const a = i * tau / count - Math.PI / 2;
    const corner = Math.floor(i / 8);
    function vertex(k) {
      const r = k % 2 ? .089 : .208;
      const angle = k * tau / 10 - Math.PI / 2;
      return [r * Math.cos(angle), -.44 + r * Math.sin(angle)];
    }
    const [x0, y0] = vertex(corner), [x1, y1] = vertex(corner + 1);
    const f = i % 8 / 8;
    const u = (i % 40) / 39;
    return {
      pad: [((i % 20) / 19 - .5) * .36, Math.floor(i / 20) * .006],
      wave: [(u - .5) * .68, -.41 + (i < 40 ? -.025 : .025)],
      flower: [Math.cos(a), Math.sin(a)],
      star: [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]
    };
  });
  const featurePairs = [['junk','comet'], ['comet','pinwheel'], ['pinwheel','junk']];
  const themes = {practice:['flower','star'], christmasday:['snowflake','tree'],
    newyear:['clock','burst'], lunar_new_year_1st:['fan','lantern']};
  const tones = {pad:'pad',wave:'wave',junk:'star',comet:'wave',pinwheel:'flower',flower:'flower',
    snowflake:'wave',clock:'star',fan:'flower',tree:'star',burst:'star',lantern:'star',star:'star'};
  const gold = '#ffbf48', white = '#fff9dc', ice = '#69eeff', coral = '#ff495c';
  // Quantise the fades to keep the renderer's shared pigment cache bounded across replays.
  function fade(a, b, amount) {
    const t = Math.round(clamp(amount,0,1)*24)/24;
    if (t === 0 || a === b) return a;
    if (t === 1) return b;
    let colour = '#';
    for (const i of [1,3,5]) {
      const x = parseInt(a.slice(i,i+2),16), y = parseInt(b.slice(i,i+2),16);
      colour += Math.round(x+(y-x)*t).toString(16).padStart(2,'0');
    }
    return colour;
  }
  function glint(base, turns) {
    return fade(base, white, (.5+.5*Math.cos(turns*tau))**6);
  }

  // Progress runs from zero to one within a formation. Both motion and light
  // cues are functions of show time, including when the viewer scrubs backwards.
  function formation(form, i, t) {
    if (form === 'pad') return {point:targets[i].pad, colour:'#ffe2a6'};
    if (form === 'burst') {
      // Two rings of five-lamp trails. The outer sparks peel away first, then fall.
      const ray = Math.floor(i/5), tip = (i%5)/4;
      const spread = smooth((t-.14*(1-tip)-.12*(ray%2))/.56);
      const radius = .026+.046*tip + spread*(.048+.111*tip)*(ray%2 ? .76 : 1);
      const [x,y] = rotate([0,-radius],ray*tau/16 + .22*spread*(1-tip));
      const fall = .088*smooth((t-.58)/.42);
      const colour = fade(white, ray%2 ? coral : gold, spread*(1-.65*tip));
      return {point:[x,y-.445+fall],colour};
    }
    const [x,y] = shapes[form]?.[i] || targets[i][form];
    switch (form) {
      case 'wave': {
        const crest = (i%40)/39 - .78*t;
        const point = [x,y + .071*Math.sin(tau*crest)];
        return {point,colour:glint(i<40 ? ice : '#488dff',crest+.25)};
      }
      case 'junk': {
        const [u,v] = rotate([x,y+.45],.083*Math.sin(t*tau));
        const point = [u+.073*(t-.5),v-.45+.012*Math.cos(t*tau)];
        return {point,colour:i<27 ? gold : glint(coral,x-t)};
      }
      case 'comet': {
        const tail = i >= 26;
        const ripple = tail ? .015*Math.sin(tau*(2*x-t)) : 0;
        const point = [x+.175*(t-.45),y+.042-.084*t+ripple];
        return {point,colour:tail ? glint(ice,3*x+t) : white};
      }
      case 'pinwheel': {
        const [u,v] = rotate([x,y+.45],t*tau*.34);
        const colour = [ice,'#ff79ba',gold,'#98ffca'][Math.floor(i/20)];
        return {point:[u,v-.45],colour:glint(colour,i/20-t)};
      }
      case 'snowflake': {
        const [u,v] = rotate([x,y+.45],t*tau/7);
        return {point:[u,v-.477+.068*t],colour:glint(ice,Math.hypot(u,v)*4-t)};
      }
      case 'clock': {
        if (i<52) return {point:[x,y],colour:glint(gold,i/52+.5-.25*t)};
        if (i>=72) return {point:[x,y],colour:white};
        const minute = i<64;
        const remaining = 1-smooth(t/.90);
        const [u,v] = rotate([x,y+.45],-remaining*Math.PI*(minute ? .5 : 1/24));
        return {point:[u,v-.45],colour:minute ? ice : coral};
      }
      case 'fan': {
        const hinge = -.45+.56*.205;
        if (i>=75) return {point:[x,y],colour:gold};
        const angle = Math.atan2(x,hinge-y)*(.36+.64*smooth(t/.83));
        const [u,v] = rotate([0,-Math.hypot(x,hinge-y)],angle);
        return {point:[u,hinge+v],colour:i<33 ? glint(gold,i/33-t) : coral};
      }
      case 'tree': {
        if (i>=70) {
          const [u,v] = rotate([x,y+.642],t*tau/5);
          return {point:[u,v-.642],colour:glint(gold,t)};
        }
        const growth = .76+.24*smooth(t/.46);
        const colour = i<52 ? '#45f6a4' : i%2 ? coral : gold;
        return {point:[x*growth,y+.026],colour:glint(colour,(y+.65)*2+t*1.5)};
      }
      case 'lantern': {
        const swing = .14*Math.sin(t*tau);
        const tassel = i>=77 ? .028*Math.sin(t*tau-.8) : 0;
        const [u,v] = rotate([x+tassel,y+.65],swing);
        const trim = i>=68 || y<-.617 || y>-.31;
        return {point:[u,v-.592-.075*t],colour:trim ? gold : glint(coral,x*2-t)};
      }
      case 'flower': {
        const petal = .5+.5*Math.cos(5*i*tau/count);
        const radius = .068+petal*(.035+.108*smooth(t/.72));
        const [u,v] = rotate([x*radius,y*radius],.52*t);
        return {point:[u,v-.44],colour:fade('#ff65a8',white,petal*.8)};
      }
      case 'star': {
        const scale = .81+.27*smooth(t/.46)+.038*Math.sin(2*tau*t);
        const [u,v] = rotate([x*scale,(y+.44)*scale],-.44*(1-smooth(t/.64)));
        return {point:[u,v-.44],colour:glint(gold,i/16-1.5*t)};
      }
    }
  }

  // Assign once per score. Swapping two destinations shortens their combined
  // squared journey whenever the source and destination vectors point apart.
  // This keeps neighbouring lamps together instead of crossing through a knot.
  function matchPoints(previous, next) {
    const order = targets.map((_,i) => i);
    let changed;
    do {
      changed = false;
      for (let i=0; i<count; i++) {
        const [x,y] = previous[i].point;
        for (let j=0; j<i; j++) {
          const [u,v] = previous[j].point;
          const a = next[order[i]].point, b = next[order[j]].point;
          if ((x-u)*(a[0]-b[0]) + (y-v)*(a[1]-b[1]) < -1e-9) {
            [order[i],order[j]] = [order[j],order[i]];
            changed = true;
          }
        }
      }
    } while (changed);
    return order;
  }
  const scores = new Map();
  function scoreFor(result) {
    const recall = result?.status === 'recalled';
    const theme = Object.hasOwn(themes,result?.festival) ? result.festival : 'practice';
    const program = result?.program ?? 0;
    const key = recall ? 'recall' : theme + '/' + program;
    if (scores.has(key)) return scores.get(key);
    const [first,second] = featurePairs[program];
    const [accent,finale] = themes[theme];
    const steps = [['pad',0,0],['wave',3.5,5.5]];
    if (recall) steps.push(['pad',9,9]);
    else steps.push([first,8,10.5],[accent,13,16],[second,18.5,21],[finale,24,28],['pad',duration,duration]);
    const score = [];
    for (const [form,start,end] of steps) {
      const entry = targets.map((_,i) => formation(form,i,0));
      const order = form === 'pad' ? targets.map((_,i) => i) : matchPoints(score.at(-1).exit,entry);
      score.push({form,start,end,order,entry:order.map(i => entry[i]),exit:order.map(i => formation(form,i,1))});
    }
    scores.set(key,score);
    return score;
  }
  function departure(result, cue) {
    return result?.status === 'recalled' && cue.form === 'wave' ? 5 : cue.end;
  }
  function formationStops(result) {
    if (!result?.end) return [];
    // Let moving shapes open up before freezing, clear of the next transition.
    return scoreFor(result).filter(cue => cue.form !== 'pad').map(cue => ({
      form: cue.form,
      seconds: Math.round(10 * (cue.start + (departure(result,cue) - cue.start) * .65)) / 10
    }));
  }
  function cueAt(result, seconds) {
    const score = scoreFor(result);
    const time = clamp(seconds,0,result?.end ?? 0);
    let next = 1;
    while (next < score.length-1 && time >= score[next].start) next++;
    const from = score[next-1], to = score[next];
    const depart = departure(result,from);
    const progress = from.end > from.start ? smooth((time-from.start)/(from.end-from.start)) : 1;
    const travel = clamp((time-depart)/(to.start-depart),0,1);
    const form = from.form === 'pad' || (travel >= .5 && to.form !== 'pad') ? to.form : from.form;
    // A shared interpolation keeps neighbouring lights in step. Open out
    // around the stage centre, then settle exactly on the next shape.
    // The wave already spans the stage, so leave its width unchanged.
    const mix = smooth(travel);
    const sweep = from.form === 'wave' ? 0 : 4*mix*(1-mix);
    const scale = 1 + .12*sweep;
    const cos = scale*Math.cos(.08*sweep), sin = scale*Math.sin(.08*sweep);
    return {from,to,progress,travel,form,mix,cos,sin};
  }
  function phase(result, seconds) {
    if (!result) return 'ready';
    if (!result.end || seconds >= result.end) return result.status;
    const {from,to,form,travel} = cueAt(result,seconds);
    if (from.form === 'pad') return 'lifting';
    if (result.status === 'recalled' && seconds >= 5) return 'returnFog';
    if (to.form === 'pad' && travel>0) return 'landing';
    return form;
  }
  function lampAt(index,seconds,result,cue) {
    const {from,to,progress,travel} = cue;
    const start = progress===1 ? from.exit[index] : formation(from.form,from.order[index],progress);
    let {point:[x,y],colour} = start;
    if (travel>0) {
      const finish = to.entry[index];
      const [u,v] = finish.point;
      const launch = from.form==='pad';
      let mix = cue.mix;
      if (launch || to.form==='pad') {
        // Keep the launch ripple and staggered return to the pad.
        const delay = launch ? (index%20)/19 : clamp(.5+x,0,1);
        mix = smooth((travel-delay*.22)/.78);
        x += (u-x)*mix;
        y += (v-y)*mix;
      } else {
        const a = x+(u-x)*mix, b = y+(v-y)*mix+.44;
        x = a*cue.cos-b*cue.sin;
        y = a*cue.sin+b*cue.cos-.44;
      }
      colour = fade(colour,finish.colour,mix);
    }
    const wind = result?.slot?.wind || 0;
    const drift = wind/rules.windHold*.012*Math.sin(seconds*1.7+x*4)*clamp(-y*4,0,1);
    return {point:[x+drift,y],colour};
  }
  function pose(index, seconds, result) {
    if (!result?.end || seconds<=0 || seconds>=result.end) return targets[index].pad;
    return lampAt(index,seconds,result,cueAt(result,seconds)).point;
  }

  const copy = {
    en: {
      yacht:'Yacht deck', drone:'Observer drone', rooftop:'Rooftop', roofLocation:'Victoria Dockside rooftop',
      slow:'3D is still loading…', retry:'Retry 3D', lite:'Lightweight 2D', restore:'Load 3D harbour',
      useLite:'Use 2D now',
      miniMap:'Mini-map', showArea:'Show area', kowloon:'Kowloon', island:'Hong Kong Island',
      spectator:'Waterfront spectator', follow:'Follow the show', free:'Free view', orbit:'Orbit', pan:'Pan', reset:'Recenter show', zoomIn:'Zoom in', zoomOut:'Zoom out',
      moveHint:'Drag the map to orbit or pan. Scroll or pinch to zoom. Arrow keys pan, Shift + arrows orbit, and Home returns to the show.',
      titles:['Clear opening','Fog lifting','Persistent wind','Your own forecast'],
      scenario:'Choose a forecast', avenue:'Avenue of Stars', central:'Central promenade', camera:'Viewpoint', loading:'Loading 3D harbour…', fallback:'3D unavailable · formation diagram', hkt:'HKT', wind:'Wind', vis:'Visibility',
      now:'Booked · 20:00', later:'Backup · 20:15', run:'Run now', delay:'Delay 15 minutes', cancel:'Cancel',
      prompt:'Which slot would you choose?', terms:'Classroom rules and costs',
      rule:(wind,vis)=>`In this exercise, wind of ${wind} km/h or more keeps the fleet grounded. Below ${vis} km visibility, it returns after the first formation.`,
      prices:'Committing a slot costs HK$7,000, even on a wind hold. Waiting adds HK$1,200. A complete show earns HK$12,000. Cancelling before dispatch costs HK$2,000.',
      junk:'Harbour junk', comet:'Passing comet', pinwheel:'Spinning pinwheel', snowflake:'Snowflake', clock:'New Year clock', fan:'Folding fan',
      ready:'Fleet on standby', lifting:'Lift-off', wave:'Harbour wave', flower:'Five-petal flower', star:'Five-point star', landing:'Landing',
      returnFog:'Visibility lost · returning', completed:'Show complete', recalled:'Show cut short', grounded:'Wind hold · no launch', cancelled:'Cancelled · no launch',
      why:{ completed:'The audience saw all five formations and the client paid the full fee.',
        recalled:'The audience lost sight of the wave in the fog. The fleet returned early and the client paid no fee.',
        grounded:'The wind reached the classroom hold threshold. The crew was already booked, and the drones stayed on the ground.',
        cancelled:'You stood the crew down before dispatch. Only the cancellation charge applies.' },
      net:'Net earnings', fee:'Client fee', cost:'Crew', wait:'Wait', cancelCost:'Cancellation',
      skip:'Skip to result', pause:'Pause show', resume:'Resume show', watch:'Watch again', seek:'Show time',
      history:'Compare decisions on this forecast', choice:'Decision', result:'Outcome',
      note:'Map view © OpenStreetMap contributors and Hong Kong Lands Department.', amount:'Illustrative HK dollars',
      changing:'Try another decision with the same forecast.', customHint:'Change one reading to see which decision it affects.'
    },
    'zh-HK': {
      yacht:'遊艇甲板', drone:'空中無人機', rooftop:'大廈天台', roofLocation:'Victoria Dockside 天台',
      slow:'仍在載入立體地圖…', retry:'重試立體地圖', lite:'輕量二維模式', restore:'載入立體維港',
      useLite:'立即使用二維模式',
      miniMap:'小地圖', showArea:'演出區', kowloon:'九龍', island:'香港島',
      spectator:'海濱觀眾視角', follow:'追蹤演出', free:'自由視角', orbit:'環繞', pan:'平移', reset:'返回演出視角', zoomIn:'放大', zoomOut:'縮小',
      moveHint:'拖曳地圖以環繞或平移，滾動或雙指開合可縮放。方向鍵可平移，Shift 加方向鍵可環繞，Home 鍵可返回演出視角。',
      titles:['天朗氣清','薄霧消散','強風持續','自訂天氣預報'], scenario:'選擇預報', avenue:'星光大道',central:'中環海濱',camera:'觀賞位置',loading:'正在載入維港立體地圖…',fallback:'無法顯示立體地圖 · 編隊示意圖', hkt:'香港時間', wind:'風速',vis:'能見度',
      now:'原定 · 20:00',later:'後備 · 20:15',run:'立即演出',delay:'延遲 15 分鐘',cancel:'取消',
      prompt:'你會選擇哪個時段？',terms:'課堂規則與成本',rule:(wind,vis)=>`本練習設定風速達每小時 ${wind} 公里便要停飛。能見度低於 ${vis} 公里，機隊會在第一個圖案後折返。`,
      prices:'一經調動，機組費用為 HK$7,000，即使因風停飛亦須支付。延遲另付 HK$1,200。完成演出可收 HK$12,000；調動前取消則須付 HK$2,000。',
      junk:'中式帆船',comet:'掠過的彗星',pinwheel:'轉動的風車',snowflake:'雪花',clock:'新年時鐘',fan:'摺扇',
      ready:'機隊候命',lifting:'起飛',wave:'維港波浪',flower:'五瓣花',star:'五角星',landing:'降落',returnFog:'霧中難以看清 · 返航',
      completed:'演出完成',recalled:'演出提早結束',grounded:'風速過高 · 停飛',cancelled:'已取消 · 未有起飛',
      why:{completed:'觀眾能清楚看見全部五個圖案，客戶支付全額演出費。',recalled:'觀眾在霧中看不清波浪圖案。機隊提早返航，客戶毋須支付演出費。',grounded:'風速已達課堂設定的停飛門檻。機組已獲調動，無人機留在地面。',cancelled:'你在調動機組前取消演出，只須支付取消費。'},
      net:'淨收益',fee:'演出收入',cost:'機組費',wait:'等候費',cancelCost:'取消費',skip:'直接查看結果',pause:'暫停演出',resume:'繼續演出',watch:'重看演出',seek:'演出時間',
      history:'比較同一預報下的決定',choice:'決定',result:'結果',note:'地圖影像 © OpenStreetMap 貢獻者及香港地政總署。',amount:'假設金額，以港元計',
      changing:'可用同一天氣預報嘗試其他決定。',customHint:'改動一項讀數，看看哪個決定會受影響。'
    },
    'zh-CN': {
      yacht:'游艇甲板', drone:'空中无人机', rooftop:'楼顶', roofLocation:'Victoria Dockside 楼顶',
      slow:'仍在加载立体地图…', retry:'重试立体地图', lite:'轻量二维模式', restore:'加载立体维港',
      useLite:'立即使用二维模式',
      miniMap:'小地图', showArea:'演出区', kowloon:'九龙', island:'香港岛',
      spectator:'海滨观众视角', follow:'跟随演出', free:'自由视角', orbit:'环绕', pan:'平移', reset:'返回演出视角', zoomIn:'放大', zoomOut:'缩小',
      moveHint:'拖动地图以环绕或平移，滚动或双指开合可缩放。方向键可平移，Shift 加方向键可环绕，Home 键可返回演出视角。',
      titles:['天气晴朗','薄雾消散','强风持续','自定义天气预报'],scenario:'选择预报',avenue:'星光大道',central:'中环海滨',camera:'观看位置',loading:'正在加载维港立体地图…',fallback:'无法显示立体地图 · 编队示意图',hkt:'香港时间',wind:'风速',vis:'能见度',
      now:'原定 · 20:00',later:'备用 · 20:15',run:'立即演出',delay:'延迟 15 分钟',cancel:'取消',
      prompt:'你会选择哪个时段？',terms:'课堂规则与成本',rule:(wind,vis)=>`本练习设定风速达到每小时 ${wind} 公里就要停飞。能见度低于 ${vis} 公里，机队会在第一个图案后返航。`,
      prices:'一经调动，机组费用为 HK$7,000，即使因风停飞也须支付。延迟另付 HK$1,200。完成演出可收 HK$12,000；调动前取消须付 HK$2,000。',
      junk:'中式帆船',comet:'掠过的彗星',pinwheel:'转动的风车',snowflake:'雪花',clock:'新年时钟',fan:'折扇',
      ready:'机队待命',lifting:'起飞',wave:'维港波浪',flower:'五瓣花',star:'五角星',landing:'降落',returnFog:'雾中难以看清 · 返航',
      completed:'演出完成',recalled:'演出提前结束',grounded:'风速过高 · 停飞',cancelled:'已取消 · 没有起飞',
      why:{completed:'观众能清楚看见全部五个图案，客户支付全额演出费。',recalled:'观众在雾中看不清波浪图案。机队提前返航，客户无需支付演出费。',grounded:'风速已达到课堂设定的停飞门槛。机组已调动，无人机留在地面。',cancelled:'你在调动机组前取消演出，只须支付取消费。'},
      net:'净收益',fee:'演出收入',cost:'机组费',wait:'等候费',cancelCost:'取消费',skip:'直接查看结果',pause:'暂停演出',resume:'继续演出',watch:'重看演出',seek:'演出时间',
      history:'比较同一预报下的决定',choice:'决定',result:'结果',note:'地图影像 © OpenStreetMap 贡献者及香港地政总署。',amount:'假设金额，以港元计',
      changing:'可以用同一天气预报尝试其他决定。',customHint:'改动一项读数，看看哪个决定会受影响。'
    }
  };
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');
  const reviewCopy = {
    en: {
      compare:'Compare all three decisions', chosen:'Your choice', best:'Highest', outcome:'Net in tonight’s weather',
      hindsight:(name,extra)=>extra ? `With tonight’s weather, “${name}” would have left you with ${money(extra)} more.` : 'Your choice earned the highest net in tonight’s weather.',
      explain:'Expected net is the average over many nights with this forecast. Only your chosen result counts towards the booking.',
      total:'Total', difference:d=>d===0?'Your net matched the sum of the nightly forecasts.':`Your net was ${money(Math.abs(d))} ${d>0?'above':'below'} the sum of the nightly forecasts.`,
      formula:'Expected net uses the full probability before rounding.',
      fixed:'Cancellation locks in the same cost whatever the weather.',
      gap:(p,d)=>`The forecast gave a ${p}% chance of a full show. Tonight’s net was ${d===0?'as expected':money(Math.abs(d))+(d>0?' above':' below')+' the forecast average'}.`,
      wait:(cost,points)=>`Waiting costs ${cost}. To beat running now on expected net, the chance of a full show must rise by more than ${points} percentage points.`
    },
    'zh-HK': {
      compare:'比較三個決定', chosen:'你的選擇', best:'最高', outcome:'今晚天氣下的淨收益',
      hindsight:(name,extra)=>extra ? `按今晚的天氣，「${name}」的淨收益會比你的選擇高 ${money(extra)}。` : '按今晚的天氣，你的選擇帶來最高的淨收益。',
      explain:'預期淨收益是相同預報下多晚的平均淨收益。只有你選擇的結果才計入總額。',
      total:'合計', difference:d=>d===0?'實際淨收益與各晚的預期淨收益總和相同。':`實際淨收益比各晚的預期淨收益總和${d>0?'高':'低'} ${money(Math.abs(d))}。`,
      formula:'預期淨收益按未經四捨五入的機率計算。',
      fixed:'無論天氣如何，取消費都一樣。',
      gap:(p,d)=>`預報顯示，完整演出的機率為 ${p}%。今晚的淨收益${d===0?'與預期相同':'比預期'+(d>0?'高':'低')+' '+money(Math.abs(d))}。`,
      wait:(cost,points)=>`等候費為 ${cost}。完整演出的機率要增加超過 ${points} 個百分點，延遲演出的預期淨收益才會高於立即演出。`
    },
    'zh-CN': {
      compare:'比较三个决定', chosen:'你的选择', best:'最高', outcome:'今晚天气下的净收益',
      hindsight:(name,extra)=>extra ? `按今晚的天气，「${name}」的净收益会比你的选择高 ${money(extra)}。` : '按今晚的天气，你的选择带来最高的净收益。',
      explain:'预期净收益是相同预报下多晚的平均净收益。只有你选择的结果才计入总额。',
      total:'合计', difference:d=>d===0?'实际净收益与各晚的预期净收益总和相同。':`实际净收益比各晚的预期净收益总和${d>0?'高':'低'} ${money(Math.abs(d))}。`,
      formula:'预期净收益按未经四舍五入的概率计算。',
      fixed:'无论天气如何，取消费都一样。',
      gap:(p,d)=>`预报显示，完整演出的概率为 ${p}%。今晚的净收益${d===0?'与预期相同':'比预期'+(d>0?'高':'低')+' '+money(Math.abs(d))}。`,
      wait:(cost,points)=>`等候费为 ${cost}。完整演出的概率要增加超过 ${points} 个百分点，延迟演出的预期净收益才会高于立即演出。`
    }
  };
  // Add the figures recorded before each reveal, including their original rounding.
  function bookingReview(records,lang) {
    const labels = reviewCopy[lang] || reviewCopy.en;
    const expected = records.reduce((sum,row)=>sum+row.expected[row.action],0);
    const actual = records.reduce((sum,row)=>sum+row.result.net,0);
    return {expected,actual,total:labels.total,difference:labels.difference(actual-expected)};
  }
  function nightReview(record,lang) {
    const {action,forecast,expected,result,weather} = record;
    const labels = reviewCopy[lang] || reviewCopy.en;
    const t = festival.labels[lang] || festival.labels.en;
    const chance = key => festival.percentages(forecast.slots[key])[0];
    const gap = result.net - expected[action];
    const cost = result.operating + result.waiting;
    const calculation = action==='cancel' ? '' :
      `<p>${labels.formula}<br>${money(terms.fee)} × ${Number(forecast.slots[action].clear.toFixed(4))}% − ${money(cost)} ≈ <strong>${money(expected[action])}</strong></p>`;
    // Replay only the ledger against the two readings already drawn.
    const rows = actions.map(key => ({
      key, odds:key==='cancel' ? null : chance(key),
      expected:expected[key], net:decide(key,weather).net
    }));
    const bestForecast = Math.max(...rows.map(row=>row.expected));
    const bestOutcome = rows.reduce((a,b)=>a.net >= b.net ? a : b);
    const high = `<small>${labels.best}</small>`;
    return {
      rows, summary:action==='cancel' ? labels.fixed : labels.gap(chance(action),gap),
      compare:labels.compare,
      table:`<p>${labels.explain}</p><table class="choice-review" aria-label="${labels.compare}">
        <thead><tr><th scope="col">${copy[lang]?.choice || copy.en.choice}</th><th scope="col">${t.expected}</th><th scope="col">${labels.outcome}</th></tr></thead>
        <tbody>${rows.map(row=>`<tr${row.key===action?' class="chosen"':''}><th scope="row">${t.actions[row.key]}
          ${row.key===action?`<small>${labels.chosen}</small>`:''}
          ${row.odds===null?'':`<small>${t.clear} ${row.odds}%</small>`}</th>
          <td>${money(row.expected)}${row.expected===bestForecast?high:''}</td>
          <td>${money(row.net)}${row.net===bestOutcome.net?high:''}</td></tr>`).join('')}</tbody></table>
        <p>${labels.hindsight(t.actions[bestOutcome.key],bestOutcome.net-result.net)}</p>
        ${calculation}<p>${labels.wait(money(terms.waiting),100*terms.waiting/terms.fee)}</p>`
    };
  }

  function mapFrame(result, seconds, forecast, shore, festivalCode = null) {
    const weather = result?.slot || forecast.run;
    const lost = result?.status === 'recalled' ? smooth((seconds - 3.5) / 2) : 0;
    const fog = clamp((7 - weather.visibility) / 8, 0, .8) * .75 + lost * .35;
    const airborne = result && seconds > 0 && seconds < result.end;
    const cue = airborne ? cueAt(result,seconds) : null;
    const tone = cue ? tones[cue.form] : 'pad';
    const frame = {type:'harbour-show-frame',shore,fog,tone,lights:[],festival:festivalCode};
    if (airborne) {
      frame.colours = [];
      for (let i=0; i<count; i++) {
        const {point,colour} = lampAt(i,seconds,result,cue);
        frame.lights.push(point);
        frame.colours.push(colour);
      }
    } else if (result?.status !== 'cancelled') frame.lights = targets.map(target=>target.pad);
    return frame;
  }
  const diagramSkies = new WeakMap();
  function drawDiagram(canvas, frame, visibleFraction = 1) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    // Keep the launch grid and the highest lamp inside the unobstructed sky.
    const visible = h * visibleFraction;
    const scale = Math.min(h,visible*1.04,w*1.2);
    const baseline = Math.min((h-scale)/2 + scale*.842,visible-scale*.10);
    // Blend fog into the four stops once instead of repainting the entire sky twice.
    let sky = diagramSkies.get(ctx);
    if (!sky || sky.height !== h || sky.baseline !== baseline || sky.fog !== frame.fog) {
      const gradient = ctx.createLinearGradient(0,0,0,h);
      const mist = frame.fog * .65;
      function stopAt(offset,r,g,b) {
        const mix = (channel,fog) => Math.round(channel + (fog-channel)*mist);
        gradient.addColorStop(offset,`rgb(${mix(r,114)},${mix(g,137)},${mix(b,159)})`);
      }
      stopAt(0,5,12,32);
      stopAt(baseline/h-.002,14,35,60);
      stopAt(baseline/h+.003,9,25,44);
      stopAt(1,7,20,39);
      sky = {height:h,baseline,fog:frame.fog,gradient};
      diagramSkies.set(ctx,sky);
    }
    ctx.fillStyle = sky.gradient;
    ctx.fillRect(0,0,w,h);
    const airborne = frame.tone !== 'pad';
    const alpha = airborne ? 1 - frame.fog * .7 : .52;
    const colours = {wave:'#58e4fa',flower:'#f8a6d0',star:'#ffe697',pad:'#fbd8a0'};
    const r = airborne ? Math.max(1.5,scale*.005) : scale*.0029;
    // Reuse soft halos, but keep the bright centre at its exact subpixel position.
    function halo(target,x,y) {
      target.globalAlpha = alpha * .055;
      target.beginPath(); target.arc(x,y,r*4.5,0,tau); target.fill();
      target.globalAlpha = alpha * .18;
      target.beginPath(); target.arc(x,y,r*2.7,0,tau); target.fill();
    }
    const size = 2 * Math.ceil(r * 4.5 + 1);
    // Prepare all colours before the first image copy so the sheet stays
    // immutable while drawing. Skip caching during changing fog or resizing.
    let tiles;
    const palette = new Set(frame.colours);
    if (airborne && sky.radius === r && canvas.ownerDocument && size <= 64 && palette.size <= 40) {
      if (!sky.sheet) {
        sky.sheet = canvas.ownerDocument.createElement('canvas');
        sky.sheet.width = 10 * size;
        sky.sheet.height = 8 * size;
        sky.tiles = new Map();
      }
      const atlas = sky.sheet.getContext('2d');
      if (atlas) {
        tiles = sky.tiles;
        if (tiles.size + palette.size > count) {
          atlas.clearRect(0,0,sky.sheet.width,sky.sheet.height);
          tiles.clear();
        }
        for (const colour of palette) {
          if (tiles.has(colour)) continue;
          const n = tiles.size;
          const x = (n%10)*size, y = Math.floor(n/10)*size;
          tiles.set(colour,[x,y]);
          atlas.fillStyle = colour;
          halo(atlas,x+size/2,y+size/2);
        }
      }
    } else if (sky.radius !== r) {
      sky.radius = r;
      sky.sheet = null;
    }
    for (const [i,point] of frame.lights.entries()) {
      const x = w*.5 + point[0]*scale, y = baseline + point[1]*scale;
      const colour = frame.colours?.[i] || colours[frame.tone];
      ctx.fillStyle = colour;
      const tile = tiles?.get(colour);
      if (tile) {
        ctx.globalAlpha = 1;
        ctx.drawImage(sky.sheet,tile[0],tile[1],size,size,x-size/2,y-size/2,size,size);
      } else halo(ctx,x,y);
      ctx.globalAlpha = airborne ? 1 - frame.fog * .55 : alpha;
      ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const playerLabels = {
    en: {jump:'Pause at formation', time:(s,end)=>`${s} of ${end} seconds`, expert:'Expert', fullscreen:'Full screen', exit:'Exit full screen', player:'Harbour show player'},
    'zh-HK': {jump:'在指定圖案暫停', time:(s,end)=>`第 ${s} 秒，共 ${end} 秒`, expert:'專家模式', fullscreen:'全螢幕', exit:'離開全螢幕', player:'維港演出播放器'},
    'zh-CN': {jump:'在指定图案暂停', time:(s,end)=>`第 ${s} 秒，共 ${end} 秒`, expert:'专家模式', fullscreen:'全屏', exit:'退出全屏', player:'维港演出播放器'}
  };

  // Sample the show clock so a late display refresh never shifts all later frames.
  function frameIndex(seconds) {
    return Math.floor((seconds + 0.0001) * 30);
  }

  // Keep normal refresh jitter on the real clock. A blocked renderer should
  // never jump over an entire pose or straight to settlement on its next frame.
  function elapsedShowTime(previous, now) {
    return previous === null ? 0 : Math.min(.5, Math.max(0, now - previous) / 1000);
  }

  function bindDetail(doc) {
    const simple = doc.getElementById('detail-simple');
    const expert = doc.getElementById('detail-expert');
    // The classroom header has no detail switch.
    if (!simple || !expert) return;
    function select(mode) {
      doc.documentElement.dataset.detail = mode;
      if (mode === 'expert') {
        const comparison = doc.querySelector('.outcome-details');
        if (comparison) comparison.open = true;
      }
      simple.setAttribute('aria-pressed', String(mode === 'simple'));
      expert.setAttribute('aria-pressed', String(mode === 'expert'));
    }
    simple.addEventListener('click', () => select('simple'));
    expert.addEventListener('click', () => select('expert'));
    select('simple');
  }

  const cashLabels = {
    en: ['Paid', 'Earned'], 'zh-HK': ['已支付', '收入'], 'zh-CN': ['已支付', '收入']
  };
  // Only show the booked transaction. Replays and alternative forecasts never post cash.
  function cashFlow(result, records = []) {
    const paid = -(result.operating + result.waiting + result.cancellation);
    const before = records.slice(0,-1).reduce((sum,row)=>sum + row.result.net,0);
    return {paid, earned:result.fee, before, after:before + result.net};
  }
  const signed = n => (n > 0 ? '+' : '') + money(n);
  function mount(host, language) {
    bindDetail(document);
    let night = -1;
    let practiceNight = 0;
    const festivalSessions = new Map();
    let booking=festival.create('christmasday',3);
    function freshRound(){
      return {result:null,seconds:0,revealed:false,attempts:[],outlook:festival.outlook(booking),reason:''};
    }
    let round=freshRound();
    const custom = { run: { wind: 12, visibility: 0.8 }, delay: { wind: 12, visibility: 6 } };
    const sessions = new Map();
    let session;
    let playing = false, frame = 0, lastTick = null;
    const $ = selector => host.querySelector(selector);
    const words = () => copy[language.value] || copy.en;
    const forecast = () => night===-1 ? round.record?.weather || nights[0] : nights[night] || custom;
    const festivalWords=()=>festival.labels[language.value]||festival.labels.en;
    let viewpoint = 'avenue', display = host.hasAttribute('data-start-lite') ? 'lite' : 'loading';
    let lastFrameIndex = -1, dragMode = 'orbit', freeView = false;
    const extraViews = ['yacht','drone','rooftop'];
    let supportedViews = [];
    let cinemaMode = 'map', pendingSpectator = false;
    const shoreIndex = () => viewpoint === 'central' ? 1 : 2;
    const casePicker = document.createElement('fieldset');
    casePicker.className = 'show-cases';
    casePicker.innerHTML = `<legend></legend><div class="show-case-buttons">${[...festival.codes,'practice'].map(code=>
      `<button type="button" data-show-case="${code}" aria-controls="performance"></button>`).join('')}</div>`;
    const scenarioFold = document.createElement('details');
    scenarioFold.className = 'scenario-fold';
    scenarioFold.id = 'show-scenario';
    const scenarioSummary = document.createElement('summary');
    scenarioSummary.innerHTML = '<span class="scenario-name"></span>';
    const showPhone = window.matchMedia('(max-width: 700px)');
    scenarioFold.open = !showPhone.matches;
    scenarioFold.append(scenarioSummary, casePicker);
    host.before(scenarioFold);
    showPhone.addEventListener('change', () => { scenarioFold.open = !showPhone.matches; });
    scenarioFold.addEventListener('toggle', () => {
      if (!showPhone.matches && !scenarioFold.open) scenarioFold.open = true;
    });
    const caseButtons = casePicker.querySelectorAll('[data-show-case]');
    // Keep the map attached while the decision panel and translations update.
    host.innerHTML = `<div class="performance-grid"><section class="weather-panel" aria-labelledby="performance-title">
      <div class="performance-heading"><h2 id="performance-title" tabindex="-1"></h2>
      <div class="festival-controls"></div></div><div class="weather-desk"></div><div class="result-slot"></div></section>
      <div class="show-screen"><dialog open class="map-card" role="region">
      <div class="performance-stage"><iframe class="performance-map" aria-describedby="show-navigation-hint"></iframe>
      <canvas width="960" height="516" aria-hidden="true"></canvas>
      <div class="stage-hud"><span class="stage-view" role="status"></span><time class="stage-clock"></time></div>
      <span class="stage-phase" role="status"></span>
      <details class="show-locator"><summary></summary><figure><figcaption></figcaption></figure></details></div>
      <div class="player-controls">
        <div class="show-tools">
          <label class="viewpoint-switch" hidden><span id="show-viewpoint-label"></span><select class="viewpoint-select"></select></label>
          <button type="button" class="show-expert" aria-pressed="false"></button>
          <button type="button" class="show-fullscreen" aria-pressed="false"></button>
          <select class="formation-jump" hidden></select>
          <button type="button" class="show-lite"></button>
          <button type="button" class="retry-stage" hidden></button>
        </div>
        <div class="playback"></div>
        <details class="view-settings" hidden><summary></summary><div class="view-controls"></div></details>
      </div>
      <small class="stage-credit"></small></dialog></div></div>`;
    const player = $('.map-card');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const receipt = document.createElement('div');
    receipt.className = 'cash-paid';
    receipt.hidden = true;
    $('.performance-stage').append(receipt);
    let paymentTimer;
    function showPayment() {
      if (reduced.matches) return;
      receipt.textContent = (cashLabels[language.value] || cashLabels.en)[0] + '  ' + signed(cashFlow(session.result).paid);
      receipt.hidden = false;
      receipt.animate?.([{opacity:0,transform:'translateY(8px)'},{opacity:1,offset:.15},{opacity:1,offset:.78},{opacity:0,transform:'translateY(-8px)'}],1350);
      paymentTimer = setTimeout(()=>receipt.hidden=true,1350);
    }
    function renderCash(r, festive, animate) {
      const {paid,earned,before,after} = cashFlow(r, festive ? booking.records : []);
      const [costLabel,feeLabel] = cashLabels[language.value] || cashLabels.en;
      const account = $('.night-account');
      const anchor = account || $('.performance-result .net-line');
      if (!anchor) return;
      if (festive) anchor.insertAdjacentHTML('beforebegin',
        `<div class="cash-flow"><span>${costLabel} <b>${signed(paid)}</b></span><span>${feeLabel} <b>${signed(earned)}</b></span></div>`);
      const net = festive ? account.children[1].querySelector('dd') : anchor.querySelector('strong');
      const balance = festive && account.lastElementChild.querySelector('dd');
      const revenue = festive ? $('.cash-flow span:last-child b') : $('.settlement dd');
      const prefix = festive ? '' : words().net + ' · ';
      const counters = [[revenue,0,earned,0,''],[net,0,r.net,earned ? 480 : 0,prefix]];
      if (balance) counters.push([balance,before,after,earned ? 800 : 280,'']);
      const start = performance.now();
      for (const [el,from,to,delay,label] of counters) {
        el.classList.add('cash-value');
        el.dataset.sign = Math.sign(to);
        el.textContent = label + signed(to);
        if (!animate || reduced.matches || from === to) continue;
        // Keep the final amount accessible throughout the visual count.
        el.innerHTML = '<span class="cash-final"></span><span aria-hidden="true"></span>';
        el.firstChild.textContent = label + signed(to);
        const tickCash = now => {
          if (!el.isConnected) return;
          const t = reduced.matches ? 1 : clamp((now-start-delay)/800,0,1);
          const value = Math.round(from+(to-from)*(1-(1-t)**3));
          el.dataset.sign = Math.sign(value);
          el.lastChild.textContent = label + signed(value || 0);
          if (t < 1) requestAnimationFrame(tickCash);
          else el.textContent = label + signed(to);
        };
        tickCash(start);
      }
    }
    const screen = $('.show-screen');
    const expertButton = $('.show-expert');
    const screenButton = $('.show-fullscreen');
    const jump = $('.formation-jump');
    let expert = false, idle = false, idleTimer, enlarged = false;
    const style = document.createElement('style');
    style.textContent = `
      #performance dialog.map-card {position:relative;inset:auto;width:100%;max-width:none;max-height:none;
        margin:0;padding:0;color:inherit;box-sizing:border-box}
      #performance .show-screen {min-width:0}
      #performance .cash-paid {position:absolute;z-index:5;top:16%;left:50%;translate:-50% 0;
        padding:7px 14px;border-radius:20px;pointer-events:none;white-space:nowrap;
        color:#ffb8ac;background:#191f2af5;font:700 15px/1.4 system-ui;box-shadow:0 2px 12px #0004}
      #performance .cash-flow {display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;
        margin-top:10px;padding:9px 12px;border-radius:8px;background:#edf3ef;color:#354a42;font-size:.86rem}
      #performance .cash-flow span {white-space:nowrap}
      #performance .cash-flow b:first-child {font-variant-numeric:tabular-nums}
      #performance .cash-flow span:first-child b,#performance .cash-value[data-sign="-1"] {color:#a03225}
      #performance .cash-value[data-sign="1"] {color:#08654b}
      #performance .cash-value {font-variant-numeric:tabular-nums;white-space:nowrap}
      #performance .cash-value:has(.cash-final) {display:inline-grid}
      #performance .cash-value > span {grid-area:1/1}
      #performance .cash-final {opacity:0}
      #performance .night-account {flex-wrap:wrap;gap:8px 16px;justify-content:space-between}
      #performance .festival-ledger tfoot {background:#dceee7;font-weight:700}
      #performance .festival-evidence td,#performance .decision-note {white-space:normal;overflow-wrap:anywhere}
      #performance .choice-review {width:100%;border-collapse:collapse;font-size:.85rem;font-variant-numeric:tabular-nums}
      #performance .choice-review :is(th,td) {padding:7px 3px;border-bottom:1px solid var(--rule);text-align:right}
      #performance .choice-review th:first-child {text-align:left}
      #performance .choice-review td {white-space:nowrap}
      #performance .choice-review small {display:block;font-weight:400}
      #performance .choice-review .chosen {background:#dceee7;font-weight:700}
      #performance .show-tools {display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:6px 8px}
      #performance .show-tools button,#performance .viewpoint-select {min-height:44px;border-radius:5px}
      #performance .show-tools .viewpoint-switch {margin:0 auto 0 0;padding:0;background:none;border:0;min-width:0}
      #performance .show-tools .viewpoint-select {display:block;max-width:min(100%,18em);min-width:0}
      #performance .show-tools .viewpoint-switch[hidden],#performance [hidden] {display:none!important}
      #performance .map-card:not(.expert) .formation-jump,
      #performance .map-card:not(.expert):not(.stage-status) .show-lite {display:none}
      #performance .formation-jump {min-height:44px;max-width:100%;border-radius:5px}
      #performance .show-expert[aria-pressed=true] {background:#174a43;color:white}
      #performance .player-controls {background:#fffef8}
      #performance .view-settings {padding:0 0 6px}
      #performance .map-card:not(.expert) :is(.show-locator,.stage-phase,.stage-clock,.view-settings),
      #performance .map-card:not(.expert):not(.stage-status) .stage-hud {display:none}
      #performance .performance-grid.watching {grid-template-columns:minmax(0,1fr)}
      #performance .watching .weather-panel,#show-scenario[hidden] {display:none}
      #performance .watching .performance-stage {max-height:78vh;max-height:78svh}
      #performance .watching .stage-credit {display:none}
      #performance .watching .map-card,#performance .map-card.expanded {background:#0c1527;border-color:#314451}
      #performance :is(.watching .map-card,.expanded) .player-controls {
        position:absolute;bottom:0;inset-inline:0;z-index:2;color:white;background:rgba(12,28,40,.94);
        max-height:70%;overflow:auto;padding-bottom:env(safe-area-inset-bottom);transition:opacity .16s}
      #performance :is(.watching .map-card,.expanded) :is(.viewpoint-switch>span,.view-settings summary,.view-controls) {color:white}
      #performance .map-card.quiet :is(.player-controls,.stage-hud,.stage-phase,.show-locator) {opacity:0;pointer-events:none}
      #performance .map-card.quiet :is(.show-locator summary,.retry-stage) {pointer-events:none}
      #performance .map-card.expanded {position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;
        border:0;border-radius:0;z-index:10000}
      #performance .expanded .performance-stage {width:100%;height:100%;max-height:none;aspect-ratio:auto}
      #performance .expanded .stage-credit {display:none}
      #performance :is(.watching .map-card,.expanded) .show-locator {top:3.2rem;bottom:auto}
      #performance :is(.watching .map-card,.expanded) .show-locator figure {top:100%;bottom:auto}
      #performance :is(.watching .map-card,.expanded) .stage-phase {top:3.2rem;bottom:auto}
      #performance dialog::backdrop {background:#0c1527}
      @media(max-width:820px),(max-height:600px){
        /* Reserve a stable strip below the waterline even while controls fade. */
        #performance .watching .map-card:not(.expanded) .player-controls {
          position:relative;max-height:none}
        /* This strip sits outside the picture. Keep it usable on the first tap. */
        #performance .watching .map-card.quiet:not(.expanded) :is(.player-controls,.retry-stage) {
          opacity:1;pointer-events:auto}
        #performance .playback input[data-scrub] {touch-action:pan-y pinch-zoom}
      }
      @media(max-width:640px){
        #performance .show-tools .viewpoint-switch {flex:1 1 12rem}
        #performance .show-tools .viewpoint-select {max-width:100%;width:100%}
        #performance .show-tools .viewpoint-switch>span {position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
        #performance .show-tools button {flex:auto;padding-inline:7px}
        #performance .watching .performance-stage {aspect-ratio:4/3;min-height:235px}
        #performance .watching .expanded .performance-stage {aspect-ratio:auto}
      }
      #performance .player-controls :focus-visible {outline:3px solid #f0ab42;outline-offset:2px}
      @media(max-width:820px),(max-height:600px){
        #performance .map-card.expanded.expert {
          display:grid;grid-template-rows:minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr)}
        #performance .map-card.expanded.expert .performance-stage {min-height:0;min-width:0}
        #performance .map-card.expanded.expert .player-controls {
          position:relative;max-height:54vh;max-height:54dvh;overscroll-behavior:contain}
        #performance .map-card.expert:not(.stage-status) .stage-hud {
          top:auto;bottom:9px;flex-wrap:wrap}
        #performance .map-card.expert:not(.stage-status) .show-locator {top:auto;bottom:2.1rem}
        #performance .map-card.expert:not(.stage-status) .show-locator figure {top:auto;bottom:100%}
        #performance .map-card.expert:not(.stage-status) .stage-phase {top:3.2rem;bottom:auto}
        #performance .playback input {min-height:40px;margin-block:0}
      }
      @media(orientation:landscape) and (max-height:600px) and (min-width:540px){
        /* Leave room for both rows of playback controls after exiting fullscreen. */
        #performance .watching .map-card:not(.expanded) .performance-stage {
          min-height:0;max-height:calc(100svh - 120px)}
        /* Keep the paused formation clear of controls on short screens. */
        #performance .map-card.expanded.expert {
          grid-template-columns:minmax(0,1fr) 15rem;grid-template-rows:minmax(0,1fr)}
        #performance .map-card.expanded.expert .player-controls {
          max-height:none;padding:4px 0;align-self:center;max-block-size:100%;box-sizing:border-box}
        #performance .expanded.expert .show-tools .viewpoint-switch,
        #performance .expanded.expert .show-tools :is(.formation-jump,.show-lite,.retry-stage) {
          flex:1 1 100%;width:100%}
        #performance .expanded.expert .show-tools .viewpoint-switch>span {
          position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
        #performance .expanded.expert .viewpoint-select {width:100%}
        #performance .expanded.expert .show-tools button {flex:auto;padding-inline:6px}
        #performance .expanded.expert .playback {flex-wrap:wrap;margin:2px 8px;gap:2px}
        #performance .expanded.expert .playback input {order:3;flex-basis:100%}
        #performance .expanded.expert .playback button {flex:auto;padding-inline:4px}
      }
      @media(prefers-reduced-motion:reduce){#performance .map-card .player-controls {transition:none}}
    `;
    document.head.append(style);
    let map = $('.performance-map'), visibleFraction = 1;
    const retry = $('.retry-stage'), lite = $('.show-lite');
    const locator = $('.show-locator');
    const chart = document.getElementById('show-locator').content.firstElementChild.cloneNode(true);
    locator.querySelector('figure').prepend(chart);
    const viewSelect = $('.viewpoint-select');
    // A local HTML file and its srcdoc can report different serializations
    // of the same file origin. Never relax the source-window check.
    const localFile = location.protocol === 'file:';
    const origin = localFile || location.origin === 'null' ? '*' : location.origin;
    function sendClean() {
      map.contentWindow?.postMessage({type:'harbour-clean', idle, expert}, origin);
    }
    function setIdle(next) {
      if (idle === next) return;
      idle = next;
      player.classList.toggle('quiet', idle);
      sendClean();
    }
    let keyboardNavigation = false;
    function wake() {
      clearTimeout(idleTimer);
      setIdle(false);
      if (playing) idleTimer = setTimeout(() => {
        if (keyboardNavigation && player.contains(document.activeElement)) return;
        setIdle(true);
      }, 3000);
    }
    document.addEventListener('pointerdown', () => { keyboardNavigation = false; }, true);
    player.addEventListener('focusout', wake);
    for (const event of ['pointermove','pointerdown','focusin']) player.addEventListener(event, wake);
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab' || player.contains(event.target)) keyboardNavigation = true;
      if (playing || enlarged) wake();
      if (event.key === 'Escape' && enlarged && !document.fullscreenElement) leaveScreen();
    }, true);
    expertButton.onclick = () => {
      expert = !expert;
      player.classList.toggle('expert', expert);
      expertButton.setAttribute('aria-pressed', String(expert));
      if (!expert) {
        locator.open = false;
        $('.view-settings').open = false;
      }
      sendClean();
      wake();
    };
    function screenState(on) {
      enlarged = on;
      player.classList.toggle('expanded', on);
      const labels = playerLabels[language.value] || playerLabels.en;
      screenButton.textContent = on ? labels.exit : labels.fullscreen;
      screenButton.setAttribute('aria-pressed', String(on));
      wake();
    }
    function closeModal() {
      if (player.getAttribute('aria-modal') !== 'true') return;
      player.close();
      player.show();
      player.removeAttribute('aria-modal');
      player.setAttribute('role','region');
    }
    function restorePlayerFocus() {
      screenButton.focus({preventScroll:true});
      const controls = $('.player-controls');
      const bounds = controls.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
        controls.scrollIntoView({block:bounds.height > window.innerHeight ? 'start' : 'nearest'});
        screenButton.scrollIntoView({block:'nearest'});
      }
    }
    let afterFullscreenExit;
    function leaveScreen(onExit) {
      if (document.fullscreenElement === screen) {
        // Wait for the restored layout before focusing the results or timeline.
        afterFullscreenExit = onExit;
        document.exitFullscreen().catch(() => { afterFullscreenExit = undefined; });
      } else if (enlarged) {
        closeModal();
        screenState(false);
        // Settlement renders and focuses its own heading or slider immediately.
        if (!onExit) restorePlayerFocus();
      }
    }
    screenButton.onclick = () => {
      if (enlarged) { leaveScreen(); return; }
      // Some embedded browsers leave the native request pending. Provide the
      // window-sized player immediately and keep its close control reachable.
      screenState(true);
      if (player.showModal) {
        player.close();
        player.setAttribute('role','dialog');
        player.setAttribute('aria-modal','true');
        player.showModal();
      }
      screenButton.focus();
      if (document.fullscreenEnabled) screen.requestFullscreen?.().catch(() => {});
    };
    document.addEventListener('fullscreenchange', () => {
      closeModal();
      if (document.fullscreenElement === screen && !enlarged) {
        document.exitFullscreen().catch(() => {});
      } else {
        const exiting = enlarged && !document.fullscreenElement;
        screenState(document.fullscreenElement === screen);
        if (exiting) {
          const focus = afterFullscreenExit || restorePlayerFocus;
          afterFullscreenExit = undefined;
          focus();
        }
      }
    });
    player.addEventListener('cancel', event => { event.preventDefault(); leaveScreen(); });
    function fromMap(event) {
      if (event.source !== map.contentWindow) return false;
      if (localFile) return event.origin === 'null' || event.origin === 'file://';
      return event.origin === location.origin;
    }
    function cameraCommand(command) {
      const message = {type:'harbour-show-camera',command,shore:shoreIndex()};
      if (command === 'preset' && extraViews.includes(viewpoint)) message.viewpoint = viewpoint;
      map.contentWindow.postMessage(message,origin);
    }
    function setCinema(mode) {
      pendingSpectator = mode === 'spectator' && (display === 'loading' || display === 'slow');
      if (display !== '3d') return;
      try {
        const studio = map.contentWindow.HarbourCinema;
        if (studio) {
          studio.setMode(mode);
          cinemaMode = studio.getMode();
        }
      } catch (error) {
        // File tabs can isolate the two documents. The stage validates the
        // parent, applies the mode and reports the actual view back.
        if (localFile && error.name === 'SecurityError') {
          map.contentWindow.postMessage({type:'harbour-cinema-select',mode}, origin);
        }
      }
      describeView();
    }
    function describeView() {
      const w = words();
      const fixedName = viewpoint === 'rooftop' ? w.roofLocation : w[viewpoint];
      const cinematic = cinemaMode === 'spectator' || cinemaMode === 'follow';
      const name = cinematic ? w[cinemaMode] : freeView ? w.free : fixedName;
      $('.stage-view').textContent = display === '3d' ? name : display === 'loading' ? w.loading :
        display === 'slow' ? w.slow : display === 'lite' ? w.lite : w.fallback;
      lite.textContent = display === 'loading' || display === 'slow' ? w.useLite : w.lite;
      lite.hidden = display === 'lite' || display === 'diagram';
      retry.textContent = display === 'lite' ? w.restore : w.retry;
      retry.hidden = !['slow','diagram','lite'].includes(display);
      map.title = w.camera + ' · ' + name;
      const showSeat = display === '3d' && !freeView && !cinematic;
      const bearing = chart.querySelector('.locator-bearing');
      for (const pin of chart.querySelectorAll('[data-seat]')) {
        const selected = showSeat && pin.dataset.seat === viewpoint;
        pin.setAttribute('visibility',selected ? 'visible' : 'hidden');
        if (selected) {
          bearing.setAttribute('x1',pin.getAttribute('cx'));
          bearing.setAttribute('y1',pin.getAttribute('cy'));
        }
      }
      bearing.setAttribute('visibility',showSeat ? 'visible' : 'hidden');
      chart.setAttribute('aria-label',showSeat ? w.showArea + ' · ' + fixedName : w.showArea);
      const caption = locator.querySelector('figcaption');
      caption.textContent = fixedName;
      caption.hidden = !showSeat;
      viewSelect.value = cinematic ? cinemaMode : showSeat ? viewpoint : '';
    }
    function selectView(key) {
      if (key === 'spectator' || key === 'follow') {
        setCinema(key);
        return;
      }
      setCinema('map');
      viewpoint = key;
      freeView = false;
      cameraCommand('preset');
      describeView();
      paint(true);
    }
    function setDisplay(mode) {
      const focused = document.activeElement;
      // A failed map can hide the view selector or remove camera buttons.
      // Record ownership before renderView replaces their DOM.
      const hadFocus = player.contains(focused);
      if (display === '3d' && mode !== '3d') setCinema('map');
      display = mode;
      player.classList.toggle('stage-status', mode !== '3d');
      if (mode !== '3d') cinemaMode = 'map';
      map.style.visibility = mode === '3d' ? 'visible' : 'hidden';
      $('canvas').hidden = mode === '3d';
      renderView(words(),festivalWords());
      paint(true);
      if (hadFocus && ((focused === map && mode !== '3d') || !focused.getClientRects().length)) {
        (mode === '3d' ? viewSelect : retry.hidden ? expertButton : retry).focus({preventScroll:true});
      }
    }
    // Keep showing the formation diagram while the map warms up. A late
    // ready message can still take over at the current second of this round.
    let timeout;
    function loadMap() {
      clearTimeout(timeout);
      map.addEventListener('load', sendClean, {once:true});
      const embedded = document.getElementById('offline-show-map');
      if (embedded) map.srcdoc = JSON.parse(embedded.textContent);
      else {
        const url = new URL(host.dataset.stageSrc, document.baseURI);
        url.searchParams.set('lang', language.value);
        map.src = url.href;
      }
      timeout = setTimeout(() => {
        if (display === 'loading') setDisplay('slow');
      }, 25000);
    }
    function replaceMap() {
      clearTimeout(timeout);
      // A fresh frame also releases a lost WebGL context. Old messages
      // cannot overwrite the new display or change the booking.
      const previous = map;
      map = document.createElement('iframe');
      map.className = previous.className;
      map.setAttribute('aria-describedby','show-navigation-hint');
      previous.replaceWith(map);
      freeView = false;
    }
    lite.addEventListener('click', () => {
      if (lite.hidden) return;
      setDisplay('lite');
      replaceMap();
      map.style.visibility = 'hidden';
      retry.focus({preventScroll:true});
    });
    retry.addEventListener('click', () => {
      if (retry.hidden) return;
      // Reloading the waterfront can block the browser for several seconds.
      // Hold this frame until the viewer resumes, including on load failure.
      if (playing) { stop(); render(); }
      replaceMap();
      pendingSpectator = $('.performance-grid').classList.contains('watching');
      setDisplay('loading');
      expertButton.focus({preventScroll:true});
      loadMap();
    });
    window.addEventListener('message', event => {
      if (display === 'lite' || !fromMap(event)) return;
      if (event.data?.type === 'harbour-wake') { wake(); return; }
      if (event.data?.type === 'harbour-cinema-mode' && ['map','spectator','follow'].includes(event.data.mode)) {
        cinemaMode = event.data.mode;
        describeView();
        return;
      }
      if (event.data?.type === 'harbour-show-navigation' && typeof event.data.free === 'boolean') {
        freeView = event.data.free;
        describeView();
        return;
      }
      if (event.data?.type !== 'harbour-show-display' || typeof event.data.available !== 'boolean') return;
      clearTimeout(timeout);
      supportedViews = extraViews.filter(key=>Array.isArray(event.data.viewpoints) && event.data.viewpoints.includes(key));
      if (extraViews.includes(viewpoint) && !supportedViews.includes(viewpoint)) {
        viewpoint = 'avenue';
        freeView = false;
      }
      setDisplay(event.data.available ? '3d' : 'diagram');
      sendClean();
      if (event.data.available) {
        cameraCommand('preset');
        cameraCommand(dragMode);
        if (pendingSpectator) setCinema('spectator');
      }
    });
    function selectNight() {
      setCinema('map');
      if(night===-1){session=round;return;}
      const key = night + '/' + JSON.stringify(forecast());
      if (!sessions.has(key)) sessions.set(key, { result:null, seconds:0, revealed:false, attempts:[] });
      session = sessions.get(key);
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      playing = false;
      lastTick = null;
      wake();
    }
    function reveal(keepSeek = false) {
      const focusResult = !keepSeek && (enlarged || player.contains(document.activeElement) || host.contains(document.activeElement));
      const focusTarget = keepSeek ? '[data-scrub]' : '.performance-result h3';
      function focusSettlement() {
        const target = $(focusTarget);
        target?.focus({preventScroll:true});
        // A focused range stays focused when its layout changes. Calling
        // focus alone leaves it below the phone viewport after End.
        const bounds = target?.getBoundingClientRect();
        if (bounds && (bounds.top < 8 || bounds.bottom > window.innerHeight - (keepSeek ? 8 : 120))) {
          target.scrollIntoView({block:keepSeek ? 'center' : 'start'});
        }
      }
      if (enlarged) leaveScreen(focusSettlement);
      stop();
      session.seconds = session.result.end;
      setCinema('map');
      const firstSettlement = !session.revealed;
      if (firstSettlement) {
        session.attempts.push(session.result);
        session.revealed = true;
      }
      render(undefined,firstSettlement);
      if (!enlarged && (focusResult || keepSeek)) focusSettlement();
    }
    function tick(now) {
      if (!playing) return;
      session.seconds += elapsedShowTime(lastTick, now);
      lastTick = now;
      if (session.seconds >= session.result.end) { reveal(); return; }
      paint();
      frame = requestAnimationFrame(tick);
    }
    function start(openSpectator) {
      stop();
      playing = true;
      wake();
      if (openSpectator) setCinema('spectator');
      render('[data-control="toggle"]');
      frame = requestAnimationFrame(tick);
    }
    function paint(force = false) {
      const w = words(), { result, seconds } = session;
      const index = frameIndex(seconds);
      if (!force && playing && index === lastFrameIndex) return;
      lastFrameIndex = index;
      const phaseName=phase(result, seconds);
      const label=w[phaseName] || festivalWords()[phaseName];
      if ($('.stage-phase').textContent !== label) $('.stage-phase').textContent = label;
      // The lamps move at 30 Hz. The clock and scrubber only need seconds
      // and tenths respectively, even when Expert view is open.
      const clock = $('.stage-clock');
      const timeText = (result?.action === 'delay' ? '20:15:' : '20:00:') +
        String(Math.floor(seconds)).padStart(2,'0') + ' ' + w.hkt;
      if (clock.textContent !== timeText) clock.textContent = timeText;
      const seek = $('[data-scrub]');
      if (seek) {
        const tenth = Math.round(seconds * 10) / 10;
        if (seek.valueAsNumber !== tenth) seek.value = tenth;
        if (playing) {
          if (jump.selectedIndex !== 0) jump.selectedIndex = 0;
        } else {
          jump.value = seek.value;
          if (jump.selectedIndex < 0) jump.selectedIndex = 0;
        }
        const labels = playerLabels[language.value] || playerLabels.en;
        const value = labels.time(seek.value,result.end) + ' · ' + label;
        if (seek.getAttribute('aria-valuetext') !== value) seek.setAttribute('aria-valuetext',value);
      }
      const state = mapFrame(result, seconds, forecast(), shoreIndex(), night === -1 ? booking.code : null);
      if (display === '3d') map.contentWindow.postMessage(state,origin);
      else drawDiagram($('canvas'),state,visibleFraction);
    }
    function weatherCell(slot, reading) {
      const value = forecast()[slot][reading];
      const unit = reading === 'wind' ? 'km/h' : 'km';
      if (night < nights.length) return `${value} <small>${unit}</small>`;
      const options = reading === 'wind' ? [0,12,18,29,30,34,38] : [0.5,0.8,1.9,2,5,6,8];
      const label = (slot === 'run' ? words().now : words().later) + ' · ' + (reading === 'wind' ? words().wind : words().vis);
      return `<select aria-label="${label} (${unit})" data-slot="${slot}" data-reading="${reading}">${options.map(n=>
        `<option value="${n}"${value === n ? ' selected' : ''}>${n} ${unit}</option>`).join('')}</select>`;
    }
    function resultPanel(w) {
      if (!session.revealed) return '';
      if(night===-1)return festival.report(booking,round.record,festivalWords(),w,money);
      const r = session.result;
      const rows = [[w.fee,r.fee],[w.cost,-r.operating],[w.wait,-r.waiting],[w.cancelCost,-r.cancellation]];
      const history = session.attempts.length > 1 ? `<table class="show-history"><caption>${w.history}</caption>
        <thead><tr><th>${w.choice}</th><th>${w.result}</th><th>${w.net}</th></tr></thead>
        <tbody>${session.attempts.map(a=>`<tr><th scope="row">${w[a.action]}</th><td>${w[a.status]}</td><td>${money(a.net)}</td></tr>`).join('')}</tbody></table>` : '';
      return `<section class="performance-result"><div class="net-line"><h3 tabindex="-1">${w[r.status]}</h3><strong>${w.net} · ${money(r.net)}</strong></div>
        <p>${w.why[r.status]}</p><dl class="settlement">${rows.filter(([,n],i)=>n || i===0).map(([label,n])=>
        `<div><dt>${label}</dt><dd>${money(n)}</dd></div>`).join('')}</dl>${history}<p class="retry-hint">${w.changing}</p></section>`;
    }
    function renderView(w,t) {
      const labels = playerLabels[language.value] || playerLabels.en;
      player.setAttribute('aria-label', labels.player);
      expertButton.textContent = labels.expert;
      screenButton.textContent = enlarged ? labels.exit : labels.fullscreen;
      player.classList.toggle('stage-status', display !== '3d');
      locator.querySelector('summary').textContent = w.miniMap;
      for (const label of chart.querySelectorAll('[data-locator-label]')) {
        label.textContent = w[label.dataset.locatorLabel];
      }
      $('.viewpoint-switch').hidden = display !== '3d';
      $('#show-viewpoint-label').textContent = w.camera;
      viewSelect.replaceChildren(new Option(w.free,''));
      viewSelect.options[0].disabled = true;
      for (const key of ['spectator','follow',...supportedViews,'avenue','central']) viewSelect.add(new Option(w[key],key));
      describeView();
      $('.stage-credit').textContent = w.note;
      $('.view-settings').hidden = display !== '3d';
      $('.view-settings summary').textContent = t.cameraTools;
      $('.view-controls').innerHTML = display === '3d' ? `<div class="camera-tools">
        ${['orbit','pan'].map(mode=>`<button type="button" data-camera="${mode}" aria-pressed="${mode===dragMode}">${w[mode]}</button>`).join('')}
        <button type="button" data-camera="zoomOut" aria-label="${w.zoomOut}">−</button><button type="button" data-camera="zoomIn" aria-label="${w.zoomIn}">+</button>
        <button type="button" data-camera="reset">${w.reset}</button></div>
        <p id="show-navigation-hint">${w.moveHint}</p>` : '';
    }
    function render(focus, animateCash = false) {
      clearTimeout(paymentTimer);
      receipt.hidden = true;
      const w = words(), t = festivalWords(), r = session.result;
      const active = r && !session.revealed, festive = night === -1;
      const watching = Boolean(r?.end && (active || playing || session.seconds < r.end));
      $('.performance-grid').classList.toggle('watching', watching);
      scenarioFold.hidden = watching;
      const opened = Array.from($('.weather-desk').querySelectorAll('details[open]'), d=>d.className);
      const rule = w.rule(rules.windHold,rules.minimumVisibility);
      const activeCase = festive ? booking.code : 'practice';
      casePicker.querySelector('legend').textContent = t.chooseCase;
      caseButtons.forEach((button,i)=>{
        button.textContent = button.dataset.showCase === 'practice' ? t.practice : t.events[i];
        button.setAttribute('aria-pressed', String(button.dataset.showCase === activeCase));
      });
      scenarioSummary.querySelector('.scenario-name').textContent =
        [...caseButtons].find(button => button.getAttribute('aria-pressed') === 'true')?.textContent || '';
      $('#performance-title').textContent = festive ? festival.heading(booking,round.outlook,t) : t.practice;
      $('.festival-controls').innerHTML = festive ? festival.controls(booking,t) :
        `<label>${w.scenario} <select data-night>${w.titles.map((title,i)=>`<option value="${i}"${i===night?' selected':''}>${title}</option>`).join('')}</select></label>`;
      renderView(w,t);
      const prompt = (playerLabels[language.value] || playerLabels.en).jump;
      jump.hidden = !r?.end;
      jump.setAttribute('aria-label',prompt);
      jump.replaceChildren(new Option(prompt,''));
      jump.options[0].disabled = true;
      for (const {form,seconds} of formationStops(r)) {
        jump.add(new Option(`${w[form] || t[form]} · ${seconds.toFixed(1)} s`,String(seconds)));
      }
      // Keep the range and its focus intact across the result boundary.
      const controls = $('.playback');
      if (!r?.end) controls.replaceChildren();
      else {
        if (!$('[data-scrub]')) controls.innerHTML = `<button type="button" data-control="toggle"></button>
          <input type="range" min="0" step=".1" data-scrub>
          <button type="button" data-control="skip"></button>`;
        const seek = $('[data-scrub]'), skip = $('[data-control="skip"]');
        seek.max = r.end;
        seek.setAttribute('aria-label', w.seek);
        skip.hidden = !watching;
        skip.textContent = w.skip;
        $('[data-control="toggle"]').textContent = playing ? w.pause : watching ? w.resume : w.watch;
      }
      if (festive) {
        if (session.revealed) {
          $('.weather-desk').innerHTML = resultPanel(w);
          const review = nightReview(round.record,language.value);
          const account = $('.night-account');
          account.querySelector('dt').textContent = t.actualNet;
          account.insertAdjacentHTML('afterbegin',`<div><dt>${t.expected}</dt><dd>${money(round.record.expected[r.action])}</dd></div>`);
          account.insertAdjacentHTML('afterend',`<p class="account-note">${review.summary}</p>`);
          const summary = $('.outcome-details summary');
          summary.textContent = review.compare;
          summary.insertAdjacentHTML('afterend',review.table);
          const ledger = $('.festival-ledger table');
          if (!ledger && round.record.reason) {
            const note = document.createElement('p');
            note.className = 'decision-note';
            note.textContent = t.yourReason + ' · ' + round.record.reason;
            summary.after(note);
          }
          if (ledger && booking.records.length > 1) {
            const totals = bookingReview(booking.records,language.value);
            ledger.createTFoot().innerHTML = `<tr><th scope="row">${totals.total}</th><td>${money(totals.expected)}</td><td>${money(totals.actual)}</td></tr>`;
            ledger.parentElement.insertAdjacentHTML('afterend',`<p>${totals.difference}</p>`);
          }
        }
        else if (active) $('.weather-desk').innerHTML = `<h3>${w[r.action]}</h3><p>${t.brief[round.outlook.brief]}</p>`;
        else $('.weather-desk').innerHTML = festival.desk(booking,round,t,w,money,rule);
        $('.result-slot').replaceChildren();
      } else {
        $('.weather-desk').innerHTML = `<h3>${w.prompt}</h3><table class="slot-forecast"><thead><tr><th></th><th>${w.wind}</th><th>${w.vis}</th></tr></thead><tbody>
        ${['run','delay'].map(slot=>`<tr><th scope="row">${slot==='run' ? w.now : w.later}</th><td>${weatherCell(slot,'wind')}</td><td>${weatherCell(slot,'visibility')}</td></tr>`).join('')}</tbody></table>
        <p class="weather-rule">${rule}</p>
        ${night===nights.length ? `<p>${w.customHint}</p>` : ''}
        ${festival.decisionButtons(t,money,active)}
        <details class="weather-rules"><summary>${w.terms}</summary><p>${w.prices}</p></details>`;
        $('.result-slot').innerHTML = resultPanel(w);
      }
      $('.weather-desk').querySelectorAll('details').forEach(d=>{ d.open = opened.includes(d.className) ||
        (d.classList.contains('outcome-details') && document.documentElement.dataset.detail === 'expert'); });
      if (session.revealed && r) renderCash(r,festive,animateCash);
      paint(true);
      if (focus) $(focus)?.focus();
    }
    casePicker.addEventListener('click', event => {
      const button = event.target.closest('[data-show-case]');
      if (!button || button.getAttribute('aria-pressed') === 'true') return;
      stop();
      if (night === -1) festivalSessions.set(booking.code, {booking,round});
      else practiceNight = night;
      const code = button.dataset.showCase;
      if (code === 'practice') night = practiceNight;
      else {
        night = -1;
        const saved = festivalSessions.get(code);
        if (saved) {
          booking = saved.booking;
          round = saved.round;
        } else {
          booking = festival.create(code,3);
          round = freshRound();
        }
      }
      selectNight();
      render();
      if (window.matchMedia('(max-width: 700px)').matches) scenarioFold.open = false;
    });
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const command = button.dataset.camera;
      if (command) {
        setCinema('map');
        if (command === 'pan' || command === 'orbit') {
          dragMode = command;
          host.querySelectorAll('[data-camera][aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===command)));
        }
        cameraCommand(command);
        return;
      }
      const action = button.dataset.decision;
      if(button.dataset.festivalStep && night===-1 && round.revealed){
        stop();
        if(booking.records.length===booking.length)booking=festival.create(booking.code,booking.length);
        round=freshRound();selectNight();render('#performance-title');
      } else if (actions.includes(action)) {
        stop();
        if(night===-1){
          if(round.record)return;
          round.record=festival.book(booking,round.outlook,action,round.reason.trim(),decide);
          session.result=round.record.result;
        }else session.result = decide(action, forecast());
        session.revealed = false;
        session.seconds = 0;
        if (!session.result.end || window.matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
        else {
          start(true);
          showPayment();
          if (window.matchMedia('(max-width:820px)').matches) $('.map-card').scrollIntoView({block:'nearest'});
        }
      } else if (button.dataset.control === 'skip') {
        reveal();
      } else if (button.dataset.control === 'toggle') {
        if (playing) { stop(); render('[data-control="toggle"]'); }
        else {
          const replay = session.seconds >= session.result.end;
          if (replay) session.seconds = 0;
          start(replay);
        }
      }
    });
    // Keep both the button width and the timeline fixed during a drag. A
    // cancelled gesture or a return to the starting point may omit "change".
    let dragSeek = null;
    host.addEventListener('pointerdown', event => {
      if (event.target.hasAttribute('data-scrub') && event.isPrimary && event.button === 0) {
        dragSeek = {id:event.pointerId, field:event.target, owner:session, changed:false};
      }
    });
    function releaseSeek(event) {
      const drag = dragSeek;
      if (!drag || (event && event.type !== 'blur' && event.pointerId !== drag.id)) return;
      dragSeek = null;
      if (drag.changed && drag.owner === session && drag.field.isConnected && !playing) finishSeek();
    }
    for (const type of ['pointerup','pointercancel','blur']) window.addEventListener(type,releaseSeek);
    function finishSeek() {
      if (!session.result?.end || playing) return;
      $('[data-control="toggle"]').textContent = session.seconds >= session.result.end ? words().watch : words().resume;
      const watching = $('.performance-grid').classList.contains('watching');
      if (session.seconds >= session.result.end) {
        if (watching) reveal(true);
      } else if (!watching) {
        setCinema('spectator');
        render();
        $('[data-scrub]').scrollIntoView({block:'nearest'});
      }
    }
    host.addEventListener('input', event => {
      if(event.target.hasAttribute('data-reason')){round.reason=event.target.value;return;}
      if (!event.target.hasAttribute('data-scrub')) return;
      stop();
      session.seconds = Number(event.target.value);
      paint();
      if (dragSeek?.field === event.target) dragSeek.changed = true;
      else finishSeek();
    });
    host.addEventListener('change', event => {
      const field = event.target;
      if (field === jump && jump.value) {
        stop();
        session.seconds = Number(jump.value);
        if (!$('.performance-grid').classList.contains('watching')) setCinema('spectator');
        render();
        jump.focus();
      } else if (field.hasAttribute('data-scrub')) {
        dragSeek = null;
        finishSeek();
      } else if (field === viewSelect) {
        selectView(field.value);
      } else if (field.hasAttribute('data-length') && night===-1 && !booking.records.length) {
        booking.length=Number(field.value);
        render('[data-length]');
      } else if (field.hasAttribute('data-night')) {
        stop(); night = Number(field.value); selectNight(); render('[data-night]');
      } else if (field.dataset.reading) {
        stop();
        custom[field.dataset.slot][field.dataset.reading] = Number(field.value);
        selectNight();
        render(`[data-slot="${field.dataset.slot}"][data-reading="${field.dataset.reading}"]`);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      // Mobile app switches can interrupt a drag without pointerup or blur.
      releaseSeek();
      if (playing) { stop(); render(); }
    });
    language.addEventListener('change', () => render());
    selectNight();
    render();
    // Keep circular formations round in portrait and in wide classroom windows.
    const diagram = $('canvas');
    if (typeof ResizeObserver !== 'undefined') {
      const stage = $('.performance-stage'), controls = $('.player-controls');
      const observer = new ResizeObserver(() => {
        const {width,height,top,right} = stage.getBoundingClientRect();
        if (!width || !height) return;
        const bar = controls.getBoundingClientRect();
        // Opacity changes leave the same room reserved, so fading the controls
        // can never move a formation. A side rail does not cover the stage.
        visibleFraction = bar.left >= right - 1 ? 1 : clamp((bar.top-top)/height,.25,1);
        const ratio = Math.min(2,1440/Math.max(width,height));
        diagram.width = Math.round(width*ratio);
        diagram.height = Math.round(height*ratio);
        if (display !== '3d') paint(true);
      });
      observer.observe(stage);
      observer.observe(controls);
    }
    // The lightweight classroom entry must not even request the map until asked.
    if (display !== 'lite') loadMap();
  }
  return { cashFlow, decide, nights, rules, duration, count, phase, pose, mapFrame, drawDiagram, frameIndex, elapsedShowTime, formationStops, nightReview, bookingReview, bindDetail, mount };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HarbourPerformance;
else HarbourPerformance.mount(document.getElementById('performance'), document.getElementById('language'));
