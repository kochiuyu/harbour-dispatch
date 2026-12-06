/* Lecturer overlays on the live map. Boxes, corridors and pads are what-if
   illustrations. They are not official, approved or planned sites.
   Over water uses the existing illustrative Science Park–Ma On Shan crossing.
   The inland slope uses the published Mid-Levels centreline and window.
   The south-coast flight lab sits on mapped points already in this desk:
   the Ocean Park waterfront station, and the Stanley pier nearest that town. */
const HarbourWhatIf = (() => {
  'use strict';
  const routes = typeof module !== 'undefined' && module.exports ? require('./model.js') : Harbour;
  const flight = typeof module !== 'undefined' && module.exports ? require('./flight-view.js') : FlightView;
  const storageKey = 'harbour.whatif.overlays';
  // Published Mid-Levels strip. Centreline from the slope bake; the window is
  // the lazy box already on the map. z is south-positive, metres from
  // (114.2045, 22.4352).
  const slopeWindow = [-5546, 17150, -5030, 17610];
  const slopeCenterline = [[-5060, 16974], [-5254, 17258], [-5447, 17543]];
  const waterMargin = 100;
  const southMargin = 220;
  // Mapped Waterfront Cable Car Station, and the Stanley pier centroid nearest
  // the Stanley place already on the chart.
  const oceanPoint = [-2897, 20891];
  const stanleyPoint = [1017, 24718];

  function chartOf(east, south) {
    return [50 + east / 87, 50 + south / 58];
  }
  function metresOf(point) {
    return [(point[0] - 50) * 87, (point[1] - 50) * 58];
  }
  function clipSegment(a, b, box) {
    const [minX, minZ, maxX, maxZ] = box;
    let t0 = 0, t1 = 1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    function hit(p, q) {
      if (Math.abs(p) < 1e-12) return q >= 0;
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
      return true;
    }
    if (!hit(-dx, a[0] - minX) || !hit(dx, maxX - a[0]) || !hit(-dz, a[1] - minZ) || !hit(dz, maxZ - a[1])) return null;
    return [[a[0] + t0 * dx, a[1] + t0 * dz], [a[0] + t1 * dx, a[1] + t1 * dz]];
  }
  function clipPolyline(line, box) {
    const out = [];
    function push(p) {
      const q = [Math.round(p[0]), Math.round(p[1])];
      const last = out[out.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
    }
    for (let i = 0; i < line.length - 1; i++) {
      const span = clipSegment(line[i], line[i + 1], box);
      if (!span) continue;
      push(span[0]);
      push(span[1]);
    }
    return out;
  }
  function roundPoint(point) {
    return [Math.round(point[0]), Math.round(point[1])];
  }
  function boundsOf(line, margin) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of line) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    return [minX - margin, minZ - margin, maxX + margin, maxZ + margin].map(value => Math.round(value));
  }
  function ringOf(box) {
    const [x0, z0, x1, z1] = box;
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  }
  function centreOf(box) {
    return [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  }
  const waterLine = [];
  for (let i = 2; i <= 22; i++) waterLine.push(roundPoint(metresOf(flight.groundPoint('ma', routes.routes.ma.point, i / 24))));
  const waterBox = boundsOf(waterLine, waterMargin);
  const slopeLine = clipPolyline(slopeCenterline, slopeWindow);
  const southBox = boundsOf([oceanPoint, stanleyPoint], southMargin);

  const boxes = [
    {
      id: 'over-water', kind: 'box', place: 'what-if-over-water',
      bounds: waterBox, ring: ringOf(waterBox), labelAt: centreOf(waterBox),
      label: 'What-if box · Water',
      detail: 'This what-if box frames the illustrative crossing from Science Park towards Ma On Shan Promenade. It is not an approved corridor.',
      view: {zoom: 2.6, detailZoom: 3.6, bearing: 150, tilt: 52}
    },
    {
      id: 'inland-slope', kind: 'box', place: 'what-if-inland-slope',
      bounds: slopeWindow.slice(), ring: ringOf(slopeWindow), labelAt: [-4900, 17380],
      label: 'What-if box · Mid-Levels',
      detail: 'This what-if box frames the mapped Mid-Levels paths above the harbour. It is not a planned corridor.',
      view: {zoom: 8, detailZoom: 8, bearing: 185, tilt: 48}
    },
    {
      id: 'south-coast', kind: 'box', place: 'what-if-south-coast',
      bounds: southBox, ring: ringOf(southBox), labelAt: centreOf(southBox),
      label: 'What-if box · South coast',
      detail: 'This what-if box is a flight-lab frame on the south coast, where the terrain mesh is already drawn. It is not an approved site.',
      view: {zoom: 1.5, detailZoom: 2.2, bearing: 175, tilt: 48}
    }
  ];
  const corridors = [
    {
      id: 'over-water', kind: 'corridor', line: waterLine, labelAt: waterLine[Math.floor(waterLine.length / 2)],
      label: 'What-if corridor · Water',
      detail: 'This what-if corridor follows the illustrative crossing from Science Park towards Ma On Shan Promenade. It is not an approved route.'
    },
    {
      id: 'inland-slope', kind: 'corridor', line: slopeLine, labelAt: [-5680, 17380],
      label: 'What-if corridor · Mid-Levels',
      detail: 'This what-if corridor follows the mapped Mid-Levels paths. It is not a planned route.'
    }
  ];
  const pads = [
    {
      id: 'slope-harbour', kind: 'pad', point: slopeLine[0].slice(), labelAt: [slopeLine[0][0], slopeLine[0][1] - 80],
      label: 'What-if pad · Mid-Levels shore',
      detail: 'This what-if pad marks the harbour side of the mapped Mid-Levels paths. It is not a landing site.'
    },
    {
      id: 'slope-inland', kind: 'pad', point: slopeLine[slopeLine.length - 1].slice(), labelAt: [slopeLine[slopeLine.length - 1][0], slopeLine[slopeLine.length - 1][1] + 90],
      label: 'What-if pad · Mid-Levels inland',
      detail: 'This what-if pad marks the inland side of the mapped Mid-Levels paths. It is not a landing site.'
    },
    {
      id: 'ocean-park', kind: 'pad', point: oceanPoint.slice(), labelAt: oceanPoint,
      label: 'What-if pad · Ocean Park',
      detail: 'This what-if pad marks the mapped Waterfront Cable Car Station. It is not a landing site.'
    },
    {
      id: 'stanley', kind: 'pad', point: stanleyPoint.slice(), labelAt: stanleyPoint,
      label: 'What-if pad · Stanley',
      detail: 'This what-if pad marks a mapped pier at Stanley. It is not a landing site.'
    }
  ];
  const items = [...boxes, ...corridors, ...pads];
  let on = false;
  let remember = true;
  let notify = () => {};

  function inside(box, point) {
    return point[0] >= box[0] && point[0] <= box[2] && point[1] >= box[1] && point[1] <= box[3];
  }
  function setEnabled(value, redraw) {
    on = !!value;
    HarbourStudies.setEnabled(on);
    const scene = document.getElementById('scene');
    const button = document.getElementById('what-if-toggle');
    const note = document.getElementById('what-if-note');
    const key = document.getElementById('what-if-key');
    if (scene) scene.dataset.whatIf = String(on);
    if (button) button.setAttribute('aria-pressed', String(on));
    if (note) note.hidden = !on;
    if (key) key.hidden = !on;
    if (remember) try { localStorage.setItem(storageKey, on ? '1' : '0'); } catch {}
    if (!on) for (const item of items) if (item.node) item.node.hidden = true;
    if (redraw) notify();
  }
  function drawChart(parent) {
    const ns = 'http://www.w3.org/2000/svg';
    function element(name, attributes, host) {
      const node = document.createElementNS(ns, name);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      (host || parent).appendChild(node);
      return node;
    }
    const layer = element('g', {id: 'what-if-layer'});
    for (const box of boxes) {
      element('path', {
        class: 'what-if-box',
        d: 'M' + box.ring.map(point => point.join(',')).join('L') + 'Z',
        fill: '#6d4e92', 'fill-opacity': '0.16', stroke: '#5b3c86',
        'stroke-width': '22', 'stroke-dasharray': '40 24', 'stroke-linejoin': 'round'
      }, layer);
    }
    for (const corridor of corridors) {
      element('path', {
        class: 'what-if-corridor',
        d: 'M' + corridor.line.map(point => point.join(',')).join('L'),
        fill: 'none', stroke: '#c4526a', 'stroke-width': '48',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }, layer);
    }
    for (const pad of pads) {
      const mark = element('g', {transform: 'translate(' + pad.point[0] + ' ' + pad.point[1] + ')'}, layer);
      element('circle', {r: '4', fill: '#9a3d55', stroke: '#f4e4bc', 'stroke-width': '1.5', class: 'north-symbol what-if-symbol'}, mark);
    }
    for (const item of items) {
      const pin = element('g', {transform: 'translate(' + item.labelAt[0] + ' ' + item.labelAt[1] + ')'}, layer);
      const symbol = element('g', {class: 'north-symbol what-if-symbol'}, pin);
      const text = element('text', {x: '8', y: '-6'}, symbol);
      text.textContent = item.label;
    }
  }
  function ensureLabels(scene) {
    for (const item of items) {
      if (item.node) continue;
      const node = document.createElement('span');
      node.className = 'what-if-label';
      node.hidden = true;
      node.textContent = item.label;
      scene.appendChild(node);
      item.node = node;
    }
  }
  function drawRelief(ribbon, terrainHeight, disk) {
    if (!on) return;
    const lift = .5;
    function at(point) {
      const x = point[0] * .022, z = point[1] * .022;
      return [x, terrainHeight(x, z) + lift, z];
    }
    function drape(line, width, color, close) {
      const path = close ? [...line, line[0]] : line;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1];
        const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 90));
        let prev = at(a);
        for (let step = 1; step <= steps; step++) {
          const t = step / steps;
          const next = at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          ribbon(prev, next, width, color);
          prev = next;
        }
      }
    }
    for (const box of boxes) drape(box.ring, .5, '#6d4e92', true);
    for (const corridor of corridors) drape(corridor.line, 1.05, '#c4526a', false);
    for (const pad of pads) {
      const [x, y, z] = at(pad.point);
      const place = (u, v, h) => [x + u, y + h, z + v];
      disk(place, 0, 0, 0, .42, '#f4e4bc');
      disk(place, 0, 0, .04, .18, '#9a3d55');
    }
  }
  function layoutLabels(project) {
    if (!on || !project) {
      for (const item of items) if (item.node) item.node.hidden = true;
      return;
    }
    const occupied = [];
    for (const item of [...pads, ...corridors, ...boxes]) {
      const node = item.node;
      if (!node) continue;
      node.hidden = true;
      const hit = project(item.labelAt[0], item.labelAt[1]);
      if (!hit) continue;
      const {x, y, depth, limit, width, height} = hit;
      if (!(depth > .8 && depth < limit) || x < 12 || y < 18 || x > width - 12 || y > height - 10) continue;
      const half = item.label.length * 3.1 + 10;
      if (occupied.some(spot => Math.abs(spot.x - x) < spot.half + half && Math.abs(spot.y - y) < 16)) continue;
      node.style.left = (100 * x / width) + '%';
      node.style.top = (100 * y / height) + '%';
      node.hidden = false;
      occupied.push({x, y, half});
    }
  }
  function init(options) {
    const {scene, select, places, onChange} = options;
    remember = options.remember !== false;
    notify = onChange || notify;
    drawChart(document.getElementById('northern-map'));
    ensureLabels(scene);
    const group = document.createElement('optgroup');
    group.label = 'Teaching overlays';
    for (const box of boxes) {
      const [east, south] = box.labelAt;
      const [x, y] = chartOf(east, south);
      places[box.place] = {
        name: box.label, x, y, zoom: box.view.zoom, detailZoom: box.view.detailZoom,
        bearing: box.view.bearing, tilt: box.view.tilt, detail: box.detail, whatIf: true
      };
      group.appendChild(new Option(box.label, box.place));
    }
    select.appendChild(group);
    document.getElementById('what-if-toggle').onclick = () => setEnabled(!on, true);
    let saved = false;
    try { saved = localStorage.getItem(storageKey) === '1'; } catch {}
    setEnabled(saved, false);
  }
  return {
    boxes, corridors, pads, items, slopeWindow, oceanPoint, stanleyPoint,
    inside, chartOf, enabled: () => on, setEnabled, init, drawRelief, layoutLabels
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HarbourWhatIf;
