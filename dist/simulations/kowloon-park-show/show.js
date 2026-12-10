/* Fleet and formation exercise at Kowloon Park.
   Pictures use the harbour light show's shapes. Lamp counts follow the fleet. */
const KowloonParkShow = (() => {
  'use strict';
  const quote = typeof module === 'undefined' ? KowloonParkEconomics.quote : require('./economics.js').quote;
  const fleets = [40, 80, 120];
  const programmes = {
    short: ['wave', 'junk', 'lantern'],
    standard: ['wave', 'junk', 'snowflake', 'comet', 'tree'],
    long: ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern']
  };
  const programmeOrder = ['short', 'standard', 'long'];
  const tau = 2 * Math.PI;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function rotate([x, y], angle) {
    return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  }
  function arc(radius, start, sweep, steps) {
    return Array.from({length: steps + 1}, (_, i) => {
      const angle = start + sweep * i / steps;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
  }
  // Same stage mapping as the harbour light show, so a picture keeps its proportions.
  function stroke(vertices, lamps) {
    if (lamps <= 0) return [];
    const lengths = vertices.slice(0, -1).map(([x, y], i) => {
      const next = vertices[i + 1];
      return Math.hypot(next[0] - x, next[1] - y);
    });
    const total = lengths.reduce((sum, n) => sum + n, 0);
    return Array.from({length: lamps}, (_, i) => {
      let offset = total * (i + .5) / lamps, edge = 0;
      while (edge < lengths.length - 1 && offset >= lengths[edge]) offset -= lengths[edge++];
      const a = vertices[edge], b = vertices[edge + 1], t = lengths[edge] ? offset / lengths[edge] : 0;
      return [(a[0] + (b[0] - a[0]) * t) * .205, -.45 + (a[1] + (b[1] - a[1]) * t) * .205];
    });
  }
  function outline(vertices, lamps) {
    return stroke([...vertices, vertices[0]], lamps);
  }
  function allocate(weights, count) {
    const total = weights.reduce((sum, n) => sum + n, 0);
    const exact = weights.map(weight => count * weight / total);
    const counts = exact.map(n => Math.floor(n));
    let left = count - counts.reduce((sum, n) => sum + n, 0);
    const order = exact.map((n, i) => [n - Math.floor(n), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; k < left; k++) counts[order[k][1]]++;
    return counts;
  }
  function snowflakeParts() {
    const parts = [{vertices: arc(.18, 0, tau, 12), weight: 14}];
    for (let arm = 0; arm < 6; arm++) {
      const turn = points => points.map(point => rotate(point, arm * tau / 6));
      parts.push(
        {vertices: turn([[0, -.18], [0, -1.06]]), weight: 7},
        {vertices: turn([[-.25, -.78], [0, -.54]]), weight: 2},
        {vertices: turn([[.25, -.78], [0, -.54]]), weight: 2}
      );
    }
    return parts;
  }
  function clockParts() {
    const parts = [
      {vertices: arc(.98, 0, tau, 64), weight: 52},
      {vertices: [[-.02, -.77], [0, 0]], weight: 12},
      {vertices: [[0, 0], [-.51, -.26]], weight: 8}
    ];
    for (let i = 0; i < 4; i++) {
      parts.push({vertices: [[0, -.91], [0, -.79]].map(point => rotate(point, i * tau / 4)), weight: 2});
    }
    return parts;
  }
  function junkParts() {
    return [
      {vertices: [[-1.2, .44], [1.17, .31], [.83, .78], [-.82, .82], [-1.2, .44]], weight: 27},
      {vertices: [[-.27, .31], [-.27, -1.04], [.05, -.85], [.26, -.43], [.37, .15], [-.27, .31]], weight: 25},
      {vertices: [[.46, .24], [.46, -.69], [.73, -.51], [.94, .06], [.46, .24]], weight: 16},
      {vertices: [[-.87, .35], [-.41, -.55], [-.41, .22], [-.87, .35]], weight: 12}
    ];
  }
  function cometParts() {
    return [
      {vertices: arc(.34, 0, tau, 32).map(([x, y]) => [.61 + x, y - .28]), weight: 26},
      {vertices: [[.46, -.54], [-.22, -.57], [-.88, -.36], [-1.32, -.04]], weight: 18},
      {vertices: [[.28, -.27], [-.24, -.20], [-.81, .08], [-1.32, .56]], weight: 19},
      {vertices: [[.56, .02], [-.02, .16], [-.57, .46], [-.99, .83]], weight: 17}
    ];
  }
  const treeVertices = [[0, -1.14], [.53, -.40], [.30, -.40], [.79, .18], [.49, .18], [1, .77], [.15, .77], [.15, 1], [-.15, 1], [-.15, .77], [-1, .77], [-.49, .18], [-.79, .18], [-.30, -.40], [-.53, -.40]];
  const lanternVertices = [[-.38, -1], [.38, -1], [.38, -.85], [.68, -.68], [.86, -.35], [.90, .06], [.80, .39], [.56, .61], [.31, .69], [.31, .84], [.10, .84], [.09, 1.11], [-.09, 1.11], [-.10, .84], [-.31, .84], [-.31, .69], [-.56, .61], [-.80, .39], [-.90, .06], [-.86, -.35], [-.68, -.68], [-.38, -.85]];
  function partsFor(shape) {
    if (shape === 'snowflake') return snowflakeParts();
    if (shape === 'clock') return clockParts();
    if (shape === 'junk') return junkParts();
    if (shape === 'comet') return cometParts();
    return null;
  }
  function allocation(shape, count) {
    const parts = partsFor(shape);
    if (!parts) return [count];
    return allocate(parts.map(part => part.weight), count);
  }
  function field(count, kind) {
    return Array.from({length: count}, (_, i) => {
      if (kind === 'pad') {
        const cols = Math.min(20, count);
        return [((i % cols) / (cols - 1) - .5) * .36, Math.floor(i / cols) * .006];
      }
      const half = Math.ceil(count / 2);
      const row = i < half ? 0 : 1;
      const index = row === 0 ? i : i - half;
      const span = row === 0 ? half : count - half;
      const u = span === 1 ? .5 : index / (span - 1);
      return [(u - .5) * .68, -.41 + .071 * Math.sin(tau * u) + (row === 0 ? -.025 : .025)];
    });
  }
  const pictures = new Map();
  function points(shape, count) {
    const key = shape + '/' + count;
    if (pictures.has(key)) return pictures.get(key);
    let drawn;
    if (shape === 'pad' || shape === 'wave') drawn = field(count, shape);
    else if (shape === 'tree') drawn = outline(treeVertices, count);
    else if (shape === 'lantern') drawn = outline(lanternVertices, count);
    else {
      const parts = partsFor(shape);
      const counts = allocate(parts.map(part => part.weight), count);
      drawn = parts.flatMap((part, i) => stroke(part.vertices, counts[i]));
    }
    pictures.set(key, drawn);
    return drawn;
  }
  function timeline(forms) {
    const cues = [[0, 'pad']];
    forms.forEach((form, i) => {
      const arrive = 3 + i * 5;
      cues.push([arrive, form], [arrive + 2, form]);
    });
    const end = 6 + 5 * forms.length;
    cues.push([end, 'pad']);
    return {cues, end};
  }
  function cueAt(cues, seconds) {
    let key = 1;
    while (key < cues.length - 1 && seconds > cues[key][0]) key++;
    const [fromTime, from] = cues[key - 1], [toTime, to] = cues[key];
    const mix = smooth((seconds - fromTime) / (toTime - fromTime));
    return {from, to, mix, form: mix < .5 ? from : to};
  }
  function pointAt(shape, index, seconds, count) {
    const point = points(shape, count)[index];
    if (shape === 'comet') return [point[0] + .045 * Math.sin(seconds * .58), point[1] - .018 * Math.sin(seconds * .58)];
    if (shape === 'junk') {
      const [x, y] = rotate([point[0], point[1] + .45], .060 * Math.sin(seconds * 1.3));
      return [x, y - .45 + .007 * Math.cos(seconds * 1.3)];
    }
    return point;
  }
  function frame(count, cues, seconds) {
    if (seconds == null) return {form: 'pad', lights: points('pad', count), phase: 'ready'};
    const end = cues[cues.length - 1][0];
    const cue = cueAt(cues, Math.min(seconds, end));
    const lights = Array.from({length: count}, (_, i) => {
      const [ax, ay] = pointAt(cue.from, i, seconds, count);
      const [bx, by] = pointAt(cue.to, i, seconds, count);
      return [(1 - cue.mix) * ax + cue.mix * bx, (1 - cue.mix) * ay + cue.mix * by];
    });
    let phase = cue.form;
    if (seconds <= 0) phase = 'ready';
    else if (seconds >= end) phase = 'completed';
    else if (cue.to === 'pad') phase = 'landing';
    else if (cue.from === 'pad' && cue.mix < .5) phase = 'lifting';
    return {form: cue.form, lights, phase, cue};
  }
  function holdOf(cues, shape) {
    const index = cues.findIndex(([, form], i) => form === shape && cues[i - 1] && cues[i - 1][1] === shape);
    return index >= 0 ? cues[index][0] + .2 : 0;
  }
  function programmeFor(shape, preferred) {
    if (programmes[preferred] && programmes[preferred].includes(shape)) return preferred;
    return programmeOrder.find(name => programmes[name].includes(shape)) || preferred;
  }
  function lampFacts(count) {
    const snow = allocation('snowflake', count);
    const clock = allocation('clock', count);
    const stems = [1, 4, 7, 10, 13, 16].map(i => snow[i]);
    return {
      hub: snow[0],
      stemMin: Math.min(...stems),
      stemMax: Math.max(...stems),
      branch: snow[2],
      rim: clock[0],
      tick: clock[4]
    };
  }
  function designRows() {
    return programmeOrder.flatMap(programme => fleets.map(fleet => ({
      programme, fleet, ...quote(programmes[programme].length, fleet)
    })));
  }
  const copy = {
    en: {
      title: 'Design the show',
      programme: 'Programme',
      fleet: 'Fleet',
      short: 'Short', standard: 'Standard', long: 'Long',
      formations: n => n + (n === 1 ? ' formation' : ' formations'),
      drones: 'drones',
      shapes: {
        wave: 'Wave', junk: 'Junk', comet: 'Comet', snowflake: 'Snowflake',
        clock: 'Clock', tree: 'Tree', lantern: 'Lantern'
      },
      ready: 'Fleet on standby', lifting: 'Lift-off', landing: 'Landing', completed: 'Show complete',
      venue: 'Illustrative classroom show at Kowloon Park, not a real drone-show venue.',
      amount: 'Illustrative classroom Hong Kong dollars, not an official price.',
      fee: 'Client fee', cost: 'Operating cost', net: 'Net',
      watch: 'Watch the show', again: 'Watch again', pause: 'Pause', resume: 'Resume',
      skip: 'Skip to result', seek: 'Show time',
      mapTitle: 'Kowloon Park on the classroom map',
      openMap: 'Open Kowloon Park on the full map',
      credit: 'Map © OpenStreetMap contributors and Hong Kong Lands Department.',
      feeLine: (row) => `Client fee is HK$1,600 × ${row.formations} formations + HK$50 × ${row.drones} drones.`,
      costLine: (row) => `Operating cost is HK$100 to open the site, HK$30 × ${row.drones} drones, HK$100 × ${row.formations} formations, and HK$10 × ${row.drones} × ${row.formations} to place every drone in every picture.`,
      lamps: (facts) => `At this fleet the snowflake hub has ${facts.hub} lamps, each arm ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax}, and each side branch ${facts.branch}. The clock rim has ${facts.rim} lamps and each tick has ${facts.tick}. Fewer lamps make those pictures coarser. The wave, junk and lantern stay easier to read.`,
      verdict: (best, largest, standard) => `On this card the highest net is the ${best.name} programme with ${best.fleet} drones (${best.net}). The largest show nets ${largest}, below the standard programme with 80 drones (${standard}).`,
      detail: 'Detail level'
    },
    'zh-HK': {
      title: '設計演出',
      programme: '節目',
      fleet: '機隊',
      short: '短節目', standard: '標準節目', long: '長節目',
      formations: n => n + ' 個圖案',
      drones: '架無人機',
      shapes: {
        wave: '波浪', junk: '中式帆船', comet: '彗星', snowflake: '雪花',
        clock: '時鐘', tree: '聖誕樹', lantern: '燈籠'
      },
      ready: '機隊候命', lifting: '起飛', landing: '降落', completed: '演出完成',
      venue: '九龍公園的課堂示意演出，並非真實的無人機表演場地。',
      amount: '課堂示意港元，並非官方價格。',
      fee: '演出費', cost: '營運成本', net: '淨收益',
      watch: '觀看演出', again: '再看一次', pause: '暫停', resume: '繼續',
      skip: '跳到結果', seek: '演出時間',
      mapTitle: '課堂地圖上的九龍公園',
      openMap: '在完整地圖開啟九龍公園',
      credit: '地圖 © OpenStreetMap 貢獻者及香港地政總署。',
      feeLine: (row) => `演出費為每個圖案 HK$1,600，另加每架無人機 HK$50。這次是 ${row.formations} 個圖案、${row.drones} 架。`,
      costLine: (row) => `營運成本包括場地 HK$100、每架無人機 HK$30、每個圖案彩排 HK$100，以及每架無人機在每個圖案的定位 HK$10。`,
      lamps: (facts) => `以這個機隊，雪花中心有 ${facts.hub} 盞燈，每條主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盞，每條側枝 ${facts.branch} 盞。時鐘外圈有 ${facts.rim} 盞，每個刻度 ${facts.tick} 盞。燈數愈少，這些圖案愈粗。波浪、帆船和燈籠仍然較易辨認。`,
      verdict: (best, largest, standard) => `在這張課堂價目上，淨收益最高的是${best.name}、${best.fleet} 架（${best.net}）。最長節目配 120 架的淨收益是 ${largest}，低於標準節目配 80 架（${standard}）。`,
      detail: '詳細程度'
    },
    'zh-CN': {
      title: '设计演出',
      programme: '节目',
      fleet: '机队',
      short: '短节目', standard: '标准节目', long: '长节目',
      formations: n => n + ' 个图案',
      drones: '架无人机',
      shapes: {
        wave: '波浪', junk: '中式帆船', comet: '彗星', snowflake: '雪花',
        clock: '时钟', tree: '圣诞树', lantern: '灯笼'
      },
      ready: '机队待命', lifting: '起飞', landing: '降落', completed: '演出完成',
      venue: '九龙公园的课堂示意演出，并非真实的无人机表演场地。',
      amount: '课堂示意港元，并非官方价格。',
      fee: '演出费', cost: '营运成本', net: '净收益',
      watch: '观看演出', again: '再看一次', pause: '暂停', resume: '继续',
      skip: '跳到结果', seek: '演出时间',
      mapTitle: '课堂地图上的九龙公园',
      openMap: '在完整地图打开九龙公园',
      credit: '地图 © OpenStreetMap 贡献者及香港地政总署。',
      feeLine: (row) => `演出费为每个图案 HK$1,600，另加每架无人机 HK$50。这次是 ${row.formations} 个图案、${row.drones} 架。`,
      costLine: (row) => `营运成本包括场地 HK$100、每架无人机 HK$30、每个图案排练 HK$100，以及每架无人机在每个图案的定位 HK$10。`,
      lamps: (facts) => `以这个机队，雪花中心有 ${facts.hub} 盏灯，每条主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盏，每条侧枝 ${facts.branch} 盏。时钟外圈有 ${facts.rim} 盏，每个刻度 ${facts.tick} 盏。灯数越少，这些图案越粗。波浪、帆船和灯笼仍然较易辨认。`,
      verdict: (best, largest, standard) => `在这张课堂价目上，净收益最高的是${best.name}、${best.fleet} 架（${best.net}）。最长节目配 120 架的净收益是 ${largest}，低于标准节目配 80 架（${standard}）。`,
      detail: '详细程度'
    }
  };
  const ink = {
    pad: '#fbd8a0', wave: '#58e4fa', junk: '#ffe697', comet: '#9ad7ff',
    snowflake: '#f4fbff', clock: '#ffe7a3', tree: '#b6e7a2', lantern: '#ffb169'
  };
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');

  function mount(host, language) {
    const params = new URL(location.href).searchParams;
    const askedFleet = Number(params.get('fleet'));
    let fleet = fleets.includes(askedFleet) ? askedFleet : 80;
    let programme = programmes[params.get('programme')] ? params.get('programme') : 'standard';
    const askedShape = params.get('shape');
    if (askedShape && programmeOrder.some(name => programmes[name].includes(askedShape))) {
      programme = programmeFor(askedShape, programme);
    }
    let cues = timeline(programmes[programme]).cues;
    let end = timeline(programmes[programme]).end;
    let seconds = null;
    let playing = false;
    let revealed = false;
    let frameId = 0;
    let lastTick = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = selector => host.querySelector(selector);
    const words = () => copy[language.value] || copy.en;
    host.innerHTML = `<div class="park-grid"><section class="choice-panel" aria-labelledby="park-show-title">
      <h2 id="park-show-title" tabindex="-1"></h2>
      <fieldset class="choice-set"><legend></legend><div class="choice-row" id="programme-row"></div></fieldset>
      <fieldset class="choice-set"><legend></legend><div class="choice-row" id="fleet-row"></div></fieldset>
      <p class="shape-line"></p>
      <p class="venue-note"></p>
      <div class="accounts" tabindex="-1" aria-live="polite"></div>
      <p class="amount-note"></p>
      <button type="button" class="watch" data-action="watch"></button>
      <div class="expert-detail"></div>
      </section><section class="stage-card" aria-labelledby="park-show-title">
      <div class="stage-frame"><div class="park-viewport"><iframe class="park-map" title=""></iframe></div>
      <span class="stage-phase" role="status"></span></div>
      <div class="playback"></div>
      <p class="stage-credit"></p></section></div>`;
    const map = $('.park-map');
    const programmeRow = $('#programme-row');
    const fleetRow = $('#fleet-row');
    programmeRow.innerHTML = programmeOrder.map(name =>
      `<button type="button" data-programme="${name}" aria-pressed="false"><strong></strong><span></span></button>`).join('');
    fleetRow.innerHTML = fleets.map(count =>
      `<button type="button" data-fleet="${count}" aria-pressed="false"><strong>${count}</strong><span></span></button>`).join('');
    function remember() {
      const url = new URL(location.href);
      url.searchParams.set('programme', programme);
      url.searchParams.set('fleet', String(fleet));
      try { history.replaceState(history.state, '', url); } catch {}
    }
    function retarget() {
      const plan = timeline(programmes[programme]);
      cues = plan.cues;
      end = plan.end;
      seconds = null;
      revealed = false;
      stop();
    }
    function mapAddress() {
      const url = new URL(host.dataset.mapSrc, location.href);
      url.searchParams.set('lang', language.value || 'en');
      return url.href;
    }
    const metresPerUnit = 640;
    let chartRequested = false;
    function parkOrigin() {
      const point = map.contentWindow && map.contentWindow.HarbourUrbanParks && map.contentWindow.HarbourUrbanParks.parks.kowloon.point;
      return point || [-3517, 14956];
    }
    function centred(lights) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of lights) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      return {x: (minX + maxX) / 2, y: (minY + maxY) / 2};
    }
    function prepareMap() {
      const doc = map.contentDocument;
      const scene = doc && doc.getElementById('scene');
      if (!scene) return false;
      if (!doc.getElementById('park-show-fit')) {
        const style = doc.createElement('style');
        style.id = 'park-show-fit';
        style.textContent = 'html,body{height:100%;overflow:hidden;background:#d7e2dc}'
          + 'main > :not(#flight-console){display:none!important}'
          + 'main{height:100%;max-width:none;width:100%;padding:0;margin:0}'
          + '#flight-console,#flight-console .monitor,#map-stage{height:100%;margin:0;padding:0}'
          + '#map-stage{display:flex;flex-direction:column}'
          + '#map-stage > :not(#scene){display:none!important}'
          + '#map-stage .scene{flex:1 1 auto;height:100%!important;max-height:none!important;min-height:0!important;aspect-ratio:auto!important}';
        doc.head.appendChild(style);
        map.contentWindow.dispatchEvent(new Event('resize'));
      }
      scene.scrollIntoView({block: 'start', inline: 'nearest'});
      // The formation uses the park chart, in the same survey coordinates as the lawns.
      if (!chartRequested && scene.dataset.orbit !== 'false') {
        doc.getElementById('view-2d')?.click();
        chartRequested = true;
      }
      return true;
    }
    function loadMap() {
      const next = mapAddress();
      if (map.src !== next) {
        chartRequested = false;
        map.src = next;
      } else prepareMap();
    }
    map.addEventListener('load', () => {
      let tries = 0;
      const timer = setInterval(() => {
        prepareMap();
        draw();
        if (++tries > 24) clearInterval(timer);
      }, 250);
    });
    function drawChart(doc, lights, colour, radius) {
      const world = doc.getElementById('flight-world');
      if (!world) return;
      let layer = doc.getElementById('park-show-lamps');
      if (!layer) {
        layer = doc.createElement('div');
        layer.id = 'park-show-lamps';
        layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3';
        world.appendChild(layer);
      }
      layer.style.display = '';
      const pxPerMetre = (world.clientWidth || 870) / 8700;
      const [east0, south0] = parkOrigin();
      const centre = centred(lights);
      const diameter = Math.max(1.5, radius * 2 * pxPerMetre);
      while (layer.childNodes.length < lights.length) {
        const dot = doc.createElement('div');
        dot.style.cssText = 'position:absolute;border-radius:50%;box-sizing:border-box';
        layer.appendChild(dot);
      }
      while (layer.childNodes.length > lights.length) layer.lastChild.remove();
      lights.forEach(([x, y], i) => {
        const east = east0 + (x - centre.x) * metresPerUnit;
        const south = south0 + (y - centre.y) * metresPerUnit;
        const dot = layer.childNodes[i];
        dot.style.left = (50 + east / 87) + '%';
        dot.style.top = (50 + south / 58) + '%';
        dot.style.width = diameter + 'px';
        dot.style.height = diameter + 'px';
        dot.style.marginLeft = (-diameter / 2) + 'px';
        dot.style.marginTop = (-diameter / 2) + 'px';
        dot.style.background = colour;
        dot.style.boxShadow = '0 0 0 1px #10241f';
      });
    }
    function drawScreen(doc, scene, lights, colour, radius) {
      let canvas = doc.getElementById('park-show-screen');
      if (!canvas) {
        canvas = doc.createElement('canvas');
        canvas.id = 'park-show-screen';
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
        scene.appendChild(canvas);
      }
      const marker = doc.getElementById('place-marker');
      const width = scene.clientWidth, height = scene.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const left = parseFloat(String(marker && marker.style.left).match(/-?\d+(?:\.\d+)?/)?.[0]);
      const top = parseFloat(String(marker && marker.style.top).match(/-?\d+(?:\.\d+)?/)?.[0]);
      if (!Number.isFinite(left) || !Number.isFinite(top)) return;
      const zoom = parseFloat(doc.getElementById('map-zoom')?.textContent) / 100 || 7;
      const tilt = (parseFloat(doc.getElementById('tilt-angle')?.textContent) || 0) * Math.PI / 180;
      const heading = (parseFloat(doc.getElementById('map-angle')?.textContent) || 0) * Math.PI / 180;
      const ppm = width * zoom * 0.000112;
      const centre = centred(lights);
      const originX = width * left / 100, originY = height * top / 100;
      const cos = Math.cos(heading), sin = Math.sin(heading), flat = Math.cos(tilt);
      for (const [x, y] of lights) {
        const east = (x - centre.x) * metresPerUnit;
        const north = -(y - centre.y) * metresPerUnit;
        const px = originX + (east * cos - north * sin) * ppm;
        const py = originY + (east * sin + north * cos) * ppm * flat;
        ctx.fillStyle = colour;
        ctx.globalAlpha = .35;
        ctx.beginPath(); ctx.arc(px, py, radius * ppm * 2.4, 0, tau); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(px, py, radius * ppm, 0, tau); ctx.fill();
      }
    }
    function draw() {
      const view = frame(fleet, cues, seconds);
      const doc = map.contentDocument;
      const scene = doc && doc.getElementById('scene');
      const colour = ink[view.form] || ink.pad;
      const radius = fleet <= 40 ? 5.5 : fleet >= 120 ? 3.2 : 4;
      if (scene && scene.dataset.orbit === 'true') {
        const chart = doc.getElementById('park-show-lamps');
        if (chart) chart.style.display = 'none';
        drawScreen(doc, scene, view.lights, colour, radius);
      } else if (doc) {
        const screen = doc.getElementById('park-show-screen');
        if (screen) screen.getContext('2d').clearRect(0, 0, screen.width, screen.height);
        drawChart(doc, view.lights, colour, radius);
      }
      const w = words();
      const label = w[view.phase] || w.shapes[view.phase] || w.ready;
      if ($('.stage-phase').textContent !== label) $('.stage-phase').textContent = label;
      const seek = $('[data-scrub]');
      if (seek && document.activeElement !== seek) seek.value = seconds || 0;
    }
    function stop() {
      playing = false;
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastTick = null;
    }
    function tick(now) {
      if (!playing) return;
      if (lastTick != null) seconds += (now - lastTick) / 1000;
      lastTick = now;
      if (seconds >= end) { finish(); return; }
      draw();
      frameId = requestAnimationFrame(tick);
    }
    function finish() {
      stop();
      seconds = end;
      revealed = true;
      render();
      draw();
      $('.accounts')?.focus?.();
    }
    function start() {
      if (seconds == null || seconds >= end) seconds = 0;
      if (reduced) {
        const finale = programmes[programme].at(-1);
        seconds = holdOf(cues, finale);
        revealed = true;
        render();
        draw();
        return;
      }
      revealed = true;
      playing = true;
      render();
      lastTick = null;
      frameId = requestAnimationFrame(tick);
    }
    function render() {
      const w = words();
      const row = quote(programmes[programme].length, fleet);
      const facts = lampFacts(fleet);
      const rows = designRows();
      const best = rows.reduce((winner, item) => item.net > winner.net ? item : winner, rows[0]);
      $('#park-show-title').textContent = w.title;
      programmeRow.previousElementSibling.textContent = w.programme;
      fleetRow.previousElementSibling.textContent = w.fleet;
      for (const button of programmeRow.children) {
        const name = button.dataset.programme;
        button.querySelector('strong').textContent = w[name];
        button.querySelector('span').textContent = w.formations(programmes[name].length);
        button.setAttribute('aria-pressed', String(name === programme));
      }
      for (const button of fleetRow.children) {
        button.querySelector('span').textContent = w.drones;
        button.setAttribute('aria-pressed', String(Number(button.dataset.fleet) === fleet));
      }
      $('.shape-line').textContent = programmes[programme].map(shape => w.shapes[shape]).join(' · ');
      $('.venue-note').textContent = w.venue;
      $('.accounts').innerHTML = [['fee', row.fee], ['cost', row.cost], ['net', row.net]].map(([key, value]) =>
        `<div class="${key}"><span>${w[key]}</span><strong>${money(value)}</strong></div>`).join('');
      $('.amount-note').textContent = w.amount;
      const watch = $('[data-action="watch"]');
      watch.textContent = revealed && !playing ? w.again : w.watch;
      const told = {name: w[best.programme], fleet: best.fleet, net: money(best.net)};
      $('.expert-detail').innerHTML = `<p>${w.feeLine(row)}</p><p>${w.costLine(row)}</p><p>${w.lamps(facts)}</p><p>${w.verdict(told, money(quote(7, 120).net), money(quote(5, 80).net))}</p><p><a href="../../explore.html?place=outdoor-kowloon-park&lang=${language.value || 'en'}">${w.openMap}</a></p>`;
      map.title = w.mapTitle;
      $('.stage-credit').textContent = w.credit;
      $('.playback').innerHTML = revealed ? `<button type="button" data-action="toggle">${playing ? w.pause : w.resume}</button>
        <input type="range" data-scrub min="0" max="${end}" step="0.1" value="${seconds || 0}" aria-label="${w.seek}">
        ${playing ? `<button type="button" data-action="skip">${w.skip}</button>` : ''}` : '';
      const detail = document.getElementById('detail-switch');
      if (detail) detail.setAttribute('aria-label', w.detail);
      if (!playing) draw();
    }
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.programme && button.dataset.programme !== programme) {
        programme = button.dataset.programme;
        retarget();
        remember();
        render();
      } else if (button.dataset.fleet) {
        const next = Number(button.dataset.fleet);
        if (next !== fleet) {
          fleet = next;
          retarget();
          remember();
          render();
        }
      } else if (button.dataset.action === 'watch') {
        seconds = 0;
        start();
      } else if (button.dataset.action === 'toggle') {
        if (playing) { stop(); render(); }
        else start();
      } else if (button.dataset.action === 'skip') finish();
    });
    host.addEventListener('input', event => {
      if (!event.target.hasAttribute('data-scrub')) return;
      stop();
      seconds = Number(event.target.value);
      revealed = true;
      if (seconds >= end) finish();
      else { render(); draw(); }
    });
    const detailKey = 'harbour.kowloon-park-show.detail';
    const simpleBtn = document.getElementById('detail-simple');
    const expertBtn = document.getElementById('detail-expert');
    function applyDetail(next, store) {
      const chosen = next === 'expert' ? 'expert' : 'simple';
      document.documentElement.dataset.detail = chosen;
      if (simpleBtn) simpleBtn.setAttribute('aria-pressed', String(chosen === 'simple'));
      if (expertBtn) expertBtn.setAttribute('aria-pressed', String(chosen === 'expert'));
      if (store) { try { localStorage.setItem(detailKey, chosen); } catch {} }
    }
    let savedDetail = params.get('detail') === 'expert' ? 'expert' : 'simple';
    if (params.get('detail') !== 'simple' && params.get('detail') !== 'expert') {
      try {
        const stored = localStorage.getItem(detailKey);
        if (stored === 'simple' || stored === 'expert') savedDetail = stored;
      } catch {}
    }
    applyDetail(savedDetail, false);
    simpleBtn?.addEventListener('click', () => applyDetail('simple', true));
    expertBtn?.addEventListener('click', () => applyDetail('expert', true));
    language.addEventListener('change', () => { render(); loadMap(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { stop(); render(); } });
    new ResizeObserver(() => draw()).observe($('.stage-frame'));
    if (askedShape && programmes[programme].includes(askedShape)) {
      seconds = holdOf(cues, askedShape);
      revealed = true;
    } else if (params.get('at') != null && params.get('at') !== '') {
      seconds = clamp(Number(params.get('at')) || 0, 0, end);
      revealed = true;
    }
    render();
    loadMap();
    remember();
  }
  return {
    fleets, programmes, programmeOrder, quote, allocation, points, timeline, frame, lampFacts, designRows, copy, mount
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = KowloonParkShow;
else KowloonParkShow.mount(document.getElementById('park-show'), document.getElementById('language'));
