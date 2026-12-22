const drawing = (s, w = 240, h = 170) => '<svg class="art" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + s + '</svg>';
const hero = drawing(`<circle cx="150" cy="80" r="77" fill="#b7e4d6"/><circle cx="185" cy="42" r="25" fill="#f3d593"/>
<path fill="#f4fff8" d="M18 50q0-10 13-10a17 17 0 0 1 33-4q16 0 16 14M159 90q0-10 11-10a13 13 0 0 1 25 1q16 0 16 9"/>
<path d="M0 150C12 103 82 170 107 100" fill="none" stroke-width="2" stroke="#1d6b5c" stroke-dasharray="5 5"/>
<g transform="rotate(-8 113 85)" stroke="#173c39" stroke-linejoin="round" stroke-width="3">
<path fill="#f0b45a" d="M87 85h57v43l-56-1z"/><path fill="#d9893d" d="M127 85l18 2v41h-18z"/><path stroke="none" fill="#ffe8ad" d="M102 88h10v16h-10z"/>
<path fill="#fff" d="M93 112h18v8H93z"/>
<path fill="none" stroke-width="7" d="M105 76L69 58V45M136 75l40-16V45M109 82L48 78V66M138 81l61-3V66"/>
<g fill="#3eae90"><ellipse cx="69" cy="43" rx="29" ry="5"/><ellipse cx="176" cy="43" rx="29" ry="5"/><ellipse cx="48" cy="64" rx="33" ry="6"/><ellipse cx="199" cy="64" rx="33" ry="6"/></g>
<rect x="77" y="64" width="78" height="28" rx="14" fill="#fcfcf0"/><rect x="86" y="73" width="34" height="12" rx="6" fill="#173c39"/>
<circle cx="96" cy="79" r="3" fill="#83f6c7" stroke="none"/><circle cx="110" cy="79" r="3" fill="#83f6c7" stroke="none"/>
<path fill="none" d="M130 76h14m-14 6h10M74 91l-5 29H59m97-29 5 29h10"/></g>`);
const icons = [
  drawing('<path fill="#c5eadc" d="M0 43h62v5H0z"/><path fill="#f0c36a" stroke="#173c39" stroke-width="2" d="M5 43V21L30 5l25 16v22z"/><path fill="#fdf8eb" stroke="#173c39" stroke-width="2" d="M15 43V24h30v19zM15 30h30M15 36h30"/>', 62, 48),
  drawing('<path fill="#c5dede" stroke="#173c39" stroke-width="2" d="M6 43V14h25V4h20v39z"/><path fill="#3eae90" stroke="#173c39" stroke-width="2" d="M22 44V24h32v20zM19 23h38v7H19z"/><path stroke="#173c39" stroke-width="3" d="M12 21h5m-5 7h5m-5 7h5m19-23h10m-10 6h10m-18 20h19M2 45h58"/>', 62, 48)
];
// Cosmetic illustration only. Routes, rings and markers never change Engine rules.
function atmosphereOf(day, mood) {
  const n = Math.max(1, Math.min(5, Number(day) || 1));
  const code = mood === 'Q' || mood === 'B' ? mood : 'M';
  const palettes = {
    Q: {
      sky0: ['#f3f8f6', '#eef5f3', '#e9f2f0', '#e4efed', '#dfecea'],
      sky1: ['#d7ece8', '#d1e7e4', '#cbe2df', '#c5ddda', '#bfd8d5'],
      sea0: ['#c5e6e3', '#bddfdd', '#b5d8d7', '#add1d1', '#a5cacb'],
      sea1: ['#97cfcc', '#90c8c6', '#89c1c0', '#82baba', '#7bb3b4'],
      mist: [0.7, 0.64, 0.58, 0.52, 0.46],
      sun: '#f4efe0',
      glow: 0.18,
      band: ['#e7f3f0', '#e2efec', '#dcebe8', '#d6e7e4', '#d0e3e0'],
      haze: ['#f4fbf8', '#eef7f4', '#e8f3f0', '#e2efec', '#dcebe8']
    },
    M: {
      sky0: ['#d9f0f5', '#d3ecf3', '#cde8f1', '#c7e4ef', '#c1e0ed'],
      sky1: ['#9fd2de', '#98cddb', '#91c8d8', '#8ac3d5', '#83bed2'],
      sea0: ['#86d0cc', '#7fcbc8', '#78c6c4', '#71c1c0', '#6abcbc'],
      sea1: ['#5aadae', '#54a8a9', '#4ea3a4', '#489e9f', '#42999a'],
      mist: [0.34, 0.3, 0.26, 0.22, 0.18],
      sun: '#f7e7b0',
      glow: 0.28,
      band: ['#c5e4ea', '#bddfe6', '#b5dae2', '#add5de', '#a5d0da'],
      haze: ['#e8f6f8', '#e2f2f5', '#dceef2', '#d6eaef', '#d0e6ec']
    },
    B: {
      sky0: ['#f7e4c8', '#f5dcba', '#f3d4ac', '#f1cc9e', '#efc490'],
      sky1: ['#efc48c', '#ecbb80', '#e9b274', '#e6a968', '#e3a05c'],
      sea0: ['#8fc6b8', '#8abfb0', '#85b8a8', '#80b1a0', '#7baa98'],
      sea1: ['#6aa392', '#679c8c', '#649586', '#618e80', '#5e877a'],
      mist: [0.22, 0.2, 0.18, 0.16, 0.14],
      sun: '#f0b45a',
      glow: 0.42,
      band: ['#f0d2a4', '#ebc898', '#e6be8c', '#e1b480', '#dcaa74'],
      haze: ['#f8e6c8', '#f5dfbc', '#f2d8b0', '#efd1a4', '#ecca98']
    }
  };
  const p = palettes[code], i = n - 1;
  return {
    day: n,
    mood: code,
    sky0: p.sky0[i],
    sky1: p.sky1[i],
    sea0: p.sea0[i],
    sea1: p.sea1[i],
    mist: p.mist[i],
    sun: p.sun,
    glow: p.glow,
    band: p.band[i],
    haze: p.haze[i],
    sunX: 318 + i * 8,
    sunY: code === 'Q' ? 28 : code === 'B' ? 36 : 22,
    bandY: 16 + i * 2.4
  };
}
function quadPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}
function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
  ];
}
function sortieDots(site, lane, count, colour) {
  const n = Math.min(6, Math.max(0, Number(count) || 0));
  if (!n) return '';
  const x = site ? 138 : 86, y = site ? 78 : 96;
  const dots = [];
  for (let k = 1; k <= n; k++) {
    const u = k / (n + 1);
    const p = lane
      ? cubicPoint([x, y], [186, 158], [248, 78], [348, 112], u)
      : quadPoint([x, y], [x + 62, 10], [258, 46], u);
    dots.push(`<circle class="sortieDot" data-lane="${lane}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.1" fill="#fff8c8" stroke="${colour}" stroke-width="1.5"/>`);
  }
  return `<g class="sortieDots" data-lane="${lane}" data-count="${n}">${dots.join('')}</g>`;
}
function harbour(site, counts, moving = false, replay = false, day = 1, mood = 'M') {
  const x = site ? 138 : 86, y = site ? 78 : 96;
  const air = atmosphereOf(day, mood);
  const lanes = [`M${x} ${y} Q${x + 62} 10 258 46`, `M${x} ${y} C186 158 248 78 348 112`];
  const colour = ['#0b6b60', '#b4532a'];
  const live = ['#14b89a', '#ef7a3a'];
  const dest = [[258, 46], [348, 112]];
  const labels = [t('pier'), t('island')];
  const legend = orderTypes.map(i => `${label(i)} · ${labels[i]} × ${counts[i]}`);
  const glow = site ? '#f0c36a' : '#7ee0c4';
  const marker = site
    ? `<rect x="-11" y="-8" width="22" height="16" rx="3" fill="#1d4f4a" stroke="#fff" stroke-width="2"/><path d="M-13-8h26l-3 6h-20z" fill="#e8b15a" stroke="#173c39"/><rect x="-4" y="-2" width="8" height="8" fill="#f7f1d8"/>`
    : `<path d="M-12 8V-2L0-12 12-2V8Z" fill="#f0c36a" stroke="#fff" stroke-width="2"/><path d="M-5 8V1H5V8" fill="#123c38"/>`;
  const bufferR = site ? 56 : 36;
  const bufferStroke = site ? '#c46a3a' : '#5f8f82';
  const rings = replay ? `<g class="acousticRing" data-buffer="${site ? 'hub' : 'yard'}">
    <circle cx="${x}" cy="${y}" r="${bufferR}" fill="${bufferStroke}" fill-opacity="${site ? 0.14 : 0.08}" stroke="${bufferStroke}" stroke-opacity="${site ? 0.78 : 0.52}" stroke-width="${site ? 3.2 : 2.1}" stroke-dasharray="4 5"/>
    <circle cx="${x}" cy="${y}" r="${bufferR + 9}" fill="none" stroke="${bufferStroke}" stroke-opacity="${site ? 0.42 : 0.28}" stroke-width="1.4" stroke-dasharray="2 7"/>
  </g>` : '';
  const map = `<svg viewBox="0 0 420 176" aria-hidden="true" class="harbour-art" data-day="${air.day}" data-mood="${air.mood}" data-round="${replay ? 2 : 1}" data-local="${counts[0]}" data-long="${counts[1]}">
 <defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${air.sky0}"/><stop offset="1" stop-color="${air.sky1}"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${air.sea0}"/><stop offset="1" stop-color="${air.sea1}"/></linearGradient>
  <linearGradient id="shore" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6ebc8"/><stop offset="1" stop-color="#e4d3a4"/></linearGradient>
  <linearGradient id="skyGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${air.sun}" stop-opacity="${0.42 + air.glow}"/><stop offset="1" stop-color="${air.sky1}" stop-opacity="0"/></linearGradient>
  <filter id="laneGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <pattern id="ripples" width="46" height="22" patternUnits="userSpaceOnUse"><path d="M5 5q4 2 9 0m13 12q4 2 10 0" stroke="#fff" stroke-opacity=".32" stroke-width="1.4" fill="none"/></pattern>
  <g id="tree"><ellipse cx="3" cy="4" rx="6" ry="4" fill="#688979"/><circle r="6" fill="#378365"/><circle cx="-2" cy="-2" r="4" fill="#6caa73"/></g>
  <path id="quay" d="M-6 -6H96Q90 10 86 22 108 34 116 42 110 56 106 66 132 74 146 78 142 92 136 104 112 98 102 94 98 112 92 120 70 114 62 112 48 128 42 138 54 168 58 184H-6Z"/>
 </defs>
 <rect width="420" height="176" fill="url(#sea)"/><rect width="420" height="176" fill="url(#ripples)"/>
 <g class="waterShimmer" data-layer="shimmer">
  <path class="shimmer" d="M28 74c16 4 32-4 48 0s32 4 48 0 32-4 48 0"/>
  <path class="shimmer delay" d="M86 102c18 5 36-5 54 0s36 5 54 0 36-5 54 0"/>
  <path class="shimmer slow" d="M148 138c20 4 40-4 60 0s40 4 60 0 36-4 52 0"/>
  <path class="shimmer delay" d="M210 88c14 3 28-3 42 0s28 3 42 0"/>
 </g>
 <rect width="420" height="58" fill="url(#sky)"/>
 <g class="skyGlowBands" data-layer="glow" data-day="${air.day}" data-mood="${air.mood}">
  <ellipse cx="${air.sunX}" cy="${air.sunY + 10}" rx="78" ry="30" fill="url(#skyGlow)"/>
  <path d="M0 ${air.bandY}C78 ${air.bandY - 8} 140 ${air.bandY + 10} 210 ${air.bandY}S330 ${air.bandY - 12} 420 ${air.bandY + 4}V0H0Z" fill="${air.band}" opacity="${0.28 + air.glow * 0.35}"/>
  <path d="M0 46C90 36 160 58 230 46S350 28 420 50" fill="none" stroke="${air.haze}" stroke-opacity="${0.42 + air.mist * 0.3}" stroke-width="12"/>
 </g>
 <circle cx="${air.sunX}" cy="${air.sunY}" r="${air.mood === 'B' ? 16 : 12}" fill="${air.sun}" opacity="${0.55 + air.glow}"/>
 <ellipse cx="210" cy="52" rx="210" ry="16" fill="#fff" opacity="${air.mist}"/>
 <g class="harbourSilhouette" data-layer="silhouette" fill="#2a5850" fill-opacity=".26">
  <path d="M168 56L186 40 206 50 228 36 252 50 274 42 292 54V60H168Z"/>
  <rect x="300" y="28" width="9" height="26" rx="1"/>
  <rect x="312" y="22" width="7" height="32"/>
  <rect x="322" y="30" width="11" height="24"/>
  <path d="M338 54V34h8l6 8v12z"/>
  <rect x="356" y="26" width="8" height="28"/>
 </g>
 <path d="M148 182Q196 128 258 160L288 182M290 -8Q306 44 350 48T428 88V-8" fill="#b7d4a2" stroke="#f8ebc8" stroke-width="5.5"/>
 <use href="#quay" fill="url(#shore)" stroke="#fff7e1" stroke-width="5.5"/>
 <g fill="#d7b48a" stroke="#8d6a45" stroke-width="1">
  <rect x="10" y="28" width="16" height="22" rx="1"/><rect x="28" y="22" width="12" height="28"/><rect x="42" y="30" width="18" height="20"/>
  <rect x="14" y="58" width="20" height="16"/><rect x="36" y="54" width="14" height="20"/><rect x="52" y="60" width="16" height="14"/>
  <rect x="18" y="86" width="14" height="18"/><rect x="34" y="82" width="18" height="22"/><rect x="54" y="90" width="12" height="14"/>
 </g>
 <g fill="#c9a36e"><rect x="12" y="32" width="4" height="4"/><rect x="20" y="32" width="4" height="4"/><rect x="31" y="28" width="3" height="3"/><rect x="46" y="34" width="4" height="4"/></g>
 <path d="M-2 100Q28 92 54 84 64 44 74 6M54 84Q84 76 114 70" fill="none" stroke="#fff8dd" stroke-width="4.6" stroke-linecap="round"/>
 <g class="pierPosts" fill="#c9a36e" stroke="#8d6a45" stroke-width=".8">
  <rect x="50" y="82" width="3.2" height="10" rx=".6"/><rect x="68" y="78" width="3.2" height="11" rx=".6"/><rect x="86" y="74" width="3.2" height="10" rx=".6"/>
 </g>
 <path d="M290 18Q298 28 304 40 278 52 258 58 252 50 256 42 274 30 290 18Z" fill="#be905d" stroke="#fff4da" stroke-width="2.6"/>
 <path d="M316 130Q328 100 356 96T396 106Q416 122 400 146T334 156Q310 150 316 130" fill="#accf91" stroke="#fff0c8" stroke-width="4.6"/>
 <g>${[[18, 50], [40, 42], [28, 34], [48, 132], [20, 120], [384, 118], [394, 126], [372, 124], [322, 22], [338, 30], [360, 34], [400, 50], [220, 160], [206, 162]].map(([a, b]) => `<use href="#tree" x="${a}" y="${b}"/>`).join('')}</g>
 <path d="M176 58l16 6m-19-1 15 5M256 128l13 4m-13 1 10 3" stroke="white" stroke-width="2" opacity=".8"/>
 <g transform="translate(196 70) rotate(20)"><path d="M-10-4H4L11 0 4 4H-10Z" fill="#fffaf0" stroke="#497789"/><path d="M-6-2h8v4h-8z" fill="#cf6543"/></g>
 ${rings}
 ${lanes.map((d, i) => {
   const on = counts[i] > 0, w = on ? 5 + Math.min(6, counts[i]) : 2.4;
   const ink = on && !moving ? live[i] : colour[i];
   const dash = !on ? '2 9' : moving ? (i ? '10 6' : 'none') : '9 7';
   return `<g class="lane${on ? ' live' : ' idle'}" data-lane="${i}" data-on="${on}" data-count="${counts[i]}" opacity="${on ? 1 : .38}">
 <path d="${d}" fill="none" stroke="#fff" stroke-width="${w + 5}" stroke-linecap="round"/>
 <path id="track${i}" class="${on && !moving ? 'laneFlow' : ''}" d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" filter="${on ? 'url(#laneGlow)' : 'none'}" stroke-dasharray="${dash}"/>
 ${!moving && on ? sortieDots(site, i, counts[i], ink) : ''}
 <circle cx="${dest[i][0]}" cy="${dest[i][1]}" r="${on ? 9 : 7}" fill="${ink}" stroke="white" stroke-width="3"/>
 <g class="routeBadge" data-lane="${i}" data-count="${counts[i]}" transform="translate(${dest[i][0] + (i ? -18 : 16)} ${dest[i][1] - 16})">
  <circle r="11" fill="${ink}" stroke="#fff" stroke-width="2"/><text text-anchor="middle" y="4" fill="#fff" font-size="11" font-weight="800">${counts[i]}</text>
 </g></g>`;
 }).join('')}
 <g transform="translate(${x} ${y})"><circle r="18" fill="${glow}" opacity=".35"/><circle r="15" fill="#123c38" stroke="#fff" stroke-width="3"/>${marker}</g>
 ${moving ? '<path id="trail" d="" fill="none" stroke="#fff8c8" stroke-width="3" stroke-linecap="round" opacity=".85"/><g id="courier" visibility="hidden"><circle r="15" fill="#fff" stroke="#143e3b" stroke-width="2"/><path d="M-10 -5L0 1 10-5M-13-6H-6M6-6H13" fill="none" stroke="#143e3b" stroke-width="3" stroke-linecap="round"/><rect x="-5" y="1" width="10" height="8" fill="#ffcb61" stroke="#143e3b" stroke-width="2"/></g><g id="farepop" visibility="hidden"><rect x="-28" y="-22" width="56" height="20" rx="10" fill="#123c38"/><text id="faretext" text-anchor="middle" y="-8" fill="#f3d593" font-size="11" font-weight="800">+HK$32</text></g>' : ''}
 </svg>`;
  const quiet = replay ? ' · ' + t('quietZone') : '';
  const bufferTag = replay ? `<em class="bufferTag" data-buffer="${site ? 'hub' : 'yard'}">${t('quietZone')}</em>` : '';
  return `<div class="mapBox" role="img" aria-label="${t('sketch')} · ${t(site)}${quiet} · ${legend.join(', ')}" data-day="${air.day}" data-mood="${air.mood}" data-round="${replay ? 2 : 1}" data-site="${site}" data-local="${counts[0]}" data-long="${counts[1]}">${map}<b class="origin">${t(site)}</b>${legend.map((s, i) => `<strong class="dest dest${i}" data-count="${counts[i]}">${s}</strong>`).join('')}${bufferTag}</div>`;
}
