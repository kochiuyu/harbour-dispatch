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
// Cosmetic illustration only. One moving marker represents each selected class in turn.
function harbour(site, counts, moving = false) {
  const x = site ? 132 : 83, y = site ? 76 : 93;
  const lanes = [`M${x} ${y} Q${x + 56} 8 254 49`, `M${x} ${y} C177 151 240 71 345 109`];
  const colour = ['#075c55', '#943f21'];
  const labels = [t('pier'), t('island')];
  const legend = orderTypes.map(i => `${label(i)} · ${labels[i]} × ${counts[i]}`);
  const map = `<svg viewBox="0 0 420 158" aria-hidden="true" class="harbour-art">
 <defs>
 <pattern id="ripples" width="46" height="22" patternUnits="userSpaceOnUse"><path d="M5 5q4 2 9 0m13 12q4 2 10 0" stroke="#fff" stroke-opacity=".52" stroke-width="1.5" fill="none"/></pattern>
 <pattern id="homes" width="38" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)"><rect x="2" y="3" width="18" height="10" fill="#cfad82"/><rect x="4" y="17" width="14" height="8" fill="#fcf1d6"/><rect x="24" y="4" width="11" height="21" fill="#b8c5a7"/></pattern>
 <g id="tree"><ellipse cx="3" cy="4" rx="6" ry="4" fill="#688979"/><circle r="6" fill="#378365"/><circle cx="-2" cy="-2" r="4" fill="#6caa73"/></g>
 <path id="quay" d="M-5 -5H93L79 22 108 36 104 57 144 66 138 91 103 82 96 107 67 101 45 124 57 164H-5Z"/>
 </defs>
 <rect width="420" height="158" fill="#86cecd"/><rect width="420" height="158" fill="url(#ripples)"/>
 <path d="M134 161Q190 117 252 151L271 161M281 -4Q292 42 333 43T425 78V-4" fill="#b6d4a0" stroke="#f8ebc8" stroke-width="6"/>
 <use href="#quay" fill="#f4e7c5" stroke="#fff7e1" stroke-width="6"/>
 <use href="#quay" fill="url(#homes)"/>
 <path d="M-3 91L49 78 69 2M49 78L108 65" fill="none" stroke="#fff8dd" stroke-width="5"/>
 <path d="M288 17L297 38 257 54 251 42Z" fill="#be905d" stroke="#fff4da" stroke-width="3"/>
 <path d="M316 121Q322 97 349 93T388 99Q409 113 399 134T334 145Q310 141 316 121" fill="#accf91" stroke="#fff0c8" stroke-width="5"/>
 <g>${[[18, 47], [38, 39], [27, 32], [47, 122], [20, 110], [381, 110], [391, 118], [371, 116], [320, 20], [336, 28], [357, 32], [399, 46], [216, 148], [204, 149]].map(([a, b]) => `<use href="#tree" x="${a}" y="${b}"/>`).join('')}</g>
 <path d="M170 55l16 6m-19-1 15 5M251 120l13 4m-13 1 10 3" stroke="white" stroke-width="2" opacity=".8"/>
 <g transform="translate(191 66) rotate(20)"><path d="M-10-4H4L11 0 4 4H-10Z" fill="#fffaf0" stroke="#497789"/><path d="M-6-2h8v4h-8z" fill="#cf6543"/></g>
 ${lanes.map((d, i) => `<g data-lane="${i}" data-on="${counts[i] > 0}" opacity="${counts[i] ? 1 : .46}">
 <path d="${d}" fill="none" stroke="#fff" stroke-width="7"/>
 <path id="track${i}" d="${d}" fill="none" stroke="${colour[i]}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${!counts[i] ? '2 9' : i ? '10 6' : 'none'}"/>
 <circle cx="${i ? 345 : 254}" cy="${i ? 109 : 49}" r="7" fill="${colour[i]}" stroke="white" stroke-width="3"/></g>`).join('')}
 <g transform="translate(${x} ${y})"><circle r="15" fill="#123c38" stroke="#fff" stroke-width="3"/><path d="M-8 6V-1L0-8 8-1V6Z" fill="#ffcd72"/><path d="M-4 6V0H4V6" fill="#123c38"/></g>
 ${moving ? '<g id="courier" visibility="hidden"><circle r="15" fill="#fff" stroke="#143e3b" stroke-width="2"/><path d="M-10 -5L0 1 10-5M-13-6H-6M6-6H13" fill="none" stroke="#143e3b" stroke-width="3" stroke-linecap="round"/><rect x="-5" y="1" width="10" height="8" fill="#ffcb61" stroke="#143e3b" stroke-width="2"/></g>' : ''}
 </svg>`;
  return `<div class="mapBox" role="img" aria-label="${t('sketch')} · ${t(site)} · ${legend.join(', ')}">${map}<b class="origin">${t(site)}</b>${legend.map((s, i) => `<strong class="dest dest${i}">${s}</strong>`).join('')}</div>`;
}
