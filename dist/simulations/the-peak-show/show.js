/* Fleet and formation exercise at The Peak.
   Pictures use the harbour light show's shapes. Lamp counts follow the fleet. */
const PeakShow = (() => {
  'use strict';
  const quote = typeof module === 'undefined' ? KowloonParkEconomics.quote : require('./economics.js').quote;
  const fleets = [400, 800, 1200];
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
  // Vertex-space gap. Stage spacing is this times 0.205, wide enough that the
  // harbour lamp stays a separate dot on the Peak camera, including on a phone.
  const GAP = 0.15;
  function along(vertices, closed) {
    const path = closed ? [...vertices, vertices[0]] : vertices;
    const lengths = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const span = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      lengths.push(span);
      total += span;
    }
    const lamps = Math.max(closed ? 6 : 2, Math.round(total / GAP));
    return Array.from({length: lamps}, (_, i) => {
      let offset = total * (i + .5) / lamps, edge = 0;
      while (edge < lengths.length - 1 && offset >= lengths[edge]) offset -= lengths[edge++];
      const a = path[edge], b = path[edge + 1];
      const t = lengths[edge] ? offset / lengths[edge] : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  }
  function ring(radius, cx, cy) {
    const steps = Math.max(8, Math.round(tau * radius / GAP));
    return Array.from({length: steps}, (_, i) => {
      const angle = tau * i / steps;
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
  }
  function line(a, b) { return along([a, b], false); }
  function nudge(points, dist) {
    return points.map((p, i) => {
      const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - prev[0], dy = next[1] - prev[1];
      const span = Math.hypot(dx, dy) || 1;
      return [p[0] - dy / span * dist, p[1] + dx / span * dist];
    });
  }
  function moved(points, dx, dy, scale) {
    const k = scale == null ? 1 : scale;
    return points.map(([x, y]) => [dx + x * k, dy + y * k]);
  }
  function hexDots(inside) {
    const dots = [];
    const dy = GAP * 0.866;
    for (let row = -42; row <= 42; row++) {
      for (let col = -42; col <= 42; col++) {
        const x = col * GAP + (row & 1 ? GAP * 0.5 : 0);
        const y = row * dy;
        if (inside(x, y)) dots.push([x, y]);
      }
    }
    dots.sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]));
    return dots;
  }
  function mark(points, role, tone) { return {points, role, tone}; }
  function ruled(inside, step, axis) {
    const lines = [];
    for (let a = -5.6; a <= 5.6; a += step) {
      const run = [];
      for (let b = -5.6; b <= 5.6; b += GAP) {
        const x = axis === 'v' ? a : b;
        const y = axis === 'v' ? b : a;
        if (inside(x, y)) run.push([x, y]);
        else if (run.length > 3) { lines.push(run.splice(0)); }
        else run.length = 0;
      }
      if (run.length > 3) lines.push(run);
    }
    return lines;
  }
  function polyBands(poly, step, axis) {
    let yMin = Infinity, yMax = -Infinity, xMin = Infinity, xMax = -Infinity;
    for (const [x, y] of poly) {
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
    }
    function inside(x, y) {
      let crossings = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const yi = poly[i][1], yj = poly[j][1];
        if ((yi > y) !== (yj > y)) {
          const xint = (poly[j][0] - poly[i][0]) * (y - yi) / (yj - yi) + poly[i][0];
          if (x < xint) crossings = !crossings;
        }
      }
      return crossings;
    }
    const lines = [];
    if (axis === 'v') {
      for (let x = xMin + step * 0.5; x < xMax; x += step) {
        const run = [];
        for (let y = yMin; y <= yMax; y += GAP) {
          if (inside(x, y)) run.push([x, y]);
          else if (run.length > 2) lines.push(run.splice(0));
          else run.length = 0;
        }
        if (run.length > 2) lines.push(run);
      }
    } else {
      for (let y = yMin + step * 0.5; y < yMax; y += step) {
        const run = [];
        for (let x = xMin; x <= xMax; x += GAP) {
          if (inside(x, y)) run.push([x, y]);
          else if (run.length > 2) lines.push(run.splice(0));
          else run.length = 0;
        }
        if (run.length > 2) lines.push(run);
      }
    }
    return lines;
  }
  function snowflakeGroups() {
    const groups = [[], [], []];
    const outer = 2.05;
    // Half a sector, so the flake has no arm aimed straight down the slope.
    const spin = tau / 12;
    const arm = (angle, inner, end) => along([rotate([0, -inner], angle), rotate([0, -end], angle)]);
    const twig = (angle, at, side, reach) => along([
      rotate([0, -at], angle),
      rotate([side * reach, -(at + reach * 0.72)], angle)
    ]);
    groups[0].push(mark(ring(0.46, 0, 0), 'hub', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      groups[0].push(mark(arm(angle, 0.46, outer), 'arm' + i, 'wave'));
      for (const [at, side, reach] of [[1.05, -1, 0.46], [1.05, 1, 0.46], [1.55, -1, 0.34], [1.55, 1, 0.34]]) {
        groups[0].push(mark(twig(angle, at, side, reach), 'branch', 'flower'));
      }
    }
    // 800: a smaller flake arrives in the open sky beside the main one.
    const beside = 2.62;
    groups[1].push(mark(moved(ring(0.16, 0, 0), beside, -0.2), 'mark', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      groups[1].push(mark(moved(arm(angle, 0.16, 0.5), beside, -0.2), 'detail', 'wave'));
    }
    // 1,200: more side branches on the six arms, using the same branch shape as the first picture.
    // Nothing new leaves the hub, so the later moment stays a six-armed snowflake.
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      for (const [at, side, reach, tone] of [
        [1.30, -1, 0.32, 'pad'], [1.30, 1, 0.32, 'wave'],
        [1.82, -1, 0.22, 'wave'], [1.82, 1, 0.22, 'pad']
      ]) {
        groups[2].push(mark(twig(angle, at, side, reach), 'branch', tone));
      }
    }
    return groups;
  }
  function clockGroups() {
    const groups = [[], [], []];
    // The Look up camera shows shape-space wider than tall. Stretch the face
    // so the rim reads as a circle, and keep every added ring on that same stretch.
    const radius = 1.78;
    const yScale = 1.86;
    const face = ([x, y]) => [x, y * yScale];
    const onFace = points => points.map(face);
    const hours = Array.from({length: 12}, (_, i) => rotate([0, -radius], i * tau / 12));
    const rim = ring(radius, 0, 0).filter(point => hours.every(hour => Math.hypot(point[0] - hour[0], point[1] - hour[1]) > 0.2));
    const hand = (angle, length) => onFace(line([0, 0], rotate([0, -length], angle)));
    groups[0].push(mark(onFace(rim), 'rim', 'star'));
    groups[0].push(mark(hand(0, 1.15), 'hand', 'flower'));
    groups[0].push(mark(hand(tau / 3, 0.7), 'hand', 'flower'));
    groups[0].push(mark(onFace(ring(0.16, 0, 0)), 'hub', 'pad'));
    groups[0].push(mark(onFace(hours), 'tick', 'wave'));
    // 800: more marks on the same rim, between the hours. Not a second oval.
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      groups[1].push(mark(onFace([rotate([0, -radius], i * tau / 60)]), 'tick', 'wave'));
    }
    // 1,200: one smaller ring, centred on the same face.
    groups[2].push(mark(onFace(ring(radius * 0.62, 0, 0)), 'ring', 'wave'));
    return groups;
  }
  function junkGroups() {
    const hull = [[-2.35, 0.2], [2.15, 0.08], [1.65, 0.72], [-1.85, 0.78]];
    const sail = [[-1.25, 0.15], [-1.5, -2.45], [0.1, -2.05], [1.3, -0.1], [1.15, 0.12]];
    const foresail = [[1.45, 0.08], [1.55, -1.65], [2.25, -1.1], [2.55, 0.02]];
    const groups = [[], [], []];
    groups[0].push(mark(along(hull, true), 'hull', 'star'));
    groups[0].push(mark(along(sail, true), 'sail', 'wave'));
    groups[0].push(mark(along(foresail, true), 'sail', 'flower'));
    groups[0].push(mark(line([-0.55, 0.25], [-0.55, -2.7]), 'mast', 'pad'));
    groups[0].push(mark(line([-0.55, -2.7], [-1.15, -2.25]), 'pennant', 'flower'));
    for (const y of [-1.85, -1.15, -0.45]) {
      groups[1].push(mark(line([-1.15, y], [0.85, y + 0.08]), 'batten', 'star'));
    }
    groups[1].push(mark(line([1.6, -1.15], [2.15, -1.05]), 'batten', 'flower'));
    groups[1].push(mark(line([1.65, -0.55], [2.2, -0.45]), 'batten', 'flower'));
    groups[2].push(mark(nudge(along(sail, true), 0.18), 'sail', 'wave'));
    groups[2].push(mark(line([-1.35, 0.05], [0.15, -1.85]), 'rigging', 'pad'));
    return groups;
  }
  function cometGroups() {
    const tail = (y0, bend) => along([
      [2.15, y0], [-0.4, y0 + bend], [-2.4, y0 + bend * 1.3], [-4.2, y0 + bend * 1.6]
    ]);
    const tones = ['wave', 'flower', 'star', 'pad'];
    const groups = [[], [], [], []];
    groups[0].push(mark(ring(0.78, 2.05, -0.1), 'head', 'star'));
    groups[0].push(mark(tail(-0.55, -0.25), 'tail', 'wave'));
    groups[0].push(mark(tail(0.15, 0.12), 'tail', 'flower'));
    groups[0].push(mark(tail(0.8, 0.28), 'tail', 'pad'));
    groups[1].push(mark(ring(0.4, 2.05, -0.1), 'head', 'pad'));
    groups[1].push(mark(tail(-1.25, -0.4), 'tail', 'star'));
    groups[1].push(mark(tail(1.45, 0.35), 'tail', 'wave'));
    let band = 2;
    for (let i = 0; i < 28; i++) {
      const y0 = -3.15 + i * 0.22;
      if (i === 6) band = 3;
      const stroke = tail(y0, y0 * 0.06);
      groups[band].push(mark(stroke, 'tail', tones[i % 4]));
      groups[3].push(mark(nudge(stroke, 0.28), 'tail', tones[(i + 1) % 4]));
    }
    groups[3].push(mark(ring(1.15, 2.05, -0.1), 'head', 'flower'));
    return groups;
  }
  function treeGroups() {
    const groups = [[], [], [], []];
    const chevron = (base, half, rise) => along([[-half, base], [0, base - rise], [half, base]]);
    const silhouette = [[-4.8, 2.55], [0, -2.55], [4.8, 2.55]];
    groups[0].push(mark(chevron(-0.7, 1.15, 1.05), 'tier', 'flower'));
    groups[0].push(mark(chevron(0.45, 2.15, 1.15), 'tier', 'wave'));
    groups[0].push(mark(chevron(1.7, 3.15, 1.25), 'tier', 'wave'));
    groups[0].push(mark(along([[-0.18, 1.7], [0.18, 1.7], [0.18, 2.55], [-0.18, 2.55]], true), 'trunk', 'star'));
    groups[0].push(mark(along([[0, -2.15], [-0.3, -1.75], [0, -2.5], [0.3, -1.75]], true), 'star', 'star'));
    const tones = ['flower', 'star', 'wave', 'pad'];
    let row = 0;
    for (const line of polyBands(silhouette, 0.2, 'h')) {
      const band = row < 3 ? 1 : row < 7 ? 2 : 3;
      groups[band].push(mark(line, 'branch', tones[row % 4]));
      row++;
    }
    for (const [x, y] of [[0, -0.85], [-0.55, -0.1], [0.6, 0.25], [-1.0, 0.7], [1.05, 1.05]]) {
      groups[2].push(mark(ring(0.12, x, y), 'ornament', 'star'));
    }
    groups[3].push(mark(line([-1.4, 0.35], [1.4, 0.35]), 'branch', 'star'));
    groups[3].push(mark(line([-0.9, -0.25], [0.9, -0.25]), 'branch', 'flower'));
    for (const [x, y] of [[-1.8, 1.45], [1.8, 1.45], [0, 1.55], [-2.4, 1.85], [2.4, 1.85]]) {
      groups[3].push(mark(ring(0.16, x, y), 'ornament', 'star'));
    }
    row = 0;
    for (const line of polyBands(silhouette, 0.14, 'v')) {
      groups[3].push(mark(line, 'branch', tones[row % 4]));
      row++;
    }
    return groups;
  }
  function lanternGroups() {
    const body = [[-2.15, -2.55], [2.15, -2.55], [2.15, -2.05], [2.85, -1.15], [2.95, 0.45], [2.2, 1.45], [0.95, 1.9], [-0.95, 1.9], [-2.2, 1.45], [-2.95, 0.45], [-2.85, -1.15], [-2.15, -2.05]];
    const groups = [[], [], [], []];
    groups[0].push(mark(along(body, true), 'body', 'flower'));
    groups[0].push(mark(along([[-0.5, 1.9], [0.5, 1.9], [0.5, 2.3], [-0.5, 2.3]], true), 'cap', 'star'));
    groups[0].push(mark(line([0, 2.3], [0, 2.85]), 'tassel', 'pad'));
    groups[0].push(mark(along([[-0.22, -2.55], [0.22, -2.55], [0, -3.05]], true), 'tassel', 'star'));
    for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) groups[1].push(mark(line([x, -2.05], [x * 0.72, 1.45]), 'rib', 'wave'));
    for (const y of [-1.7, -0.85, 0.05, 0.9]) groups[1].push(mark(line([-2.2, y], [2.2, y]), 'band', 'star'));
    groups[2].push(mark(moved(along(body, true), 0, 0, 0.62), 'body', 'pad'));
    for (const x of [-1.35, -0.45, 0.45, 1.35]) groups[2].push(mark(line([x, -1.7], [x * 0.7, 1.2]), 'rib', 'flower'));
    let row = 0;
    const tones = ['wave', 'pad', 'flower', 'star'];
    for (const line of polyBands(body, 0.2, 'h')) {
      groups[3].push(mark(line, 'band', tones[row % 4]));
      row++;
    }
    for (const line of polyBands(body, 0.13, 'v')) groups[3].push(mark(line, 'rib', 'wave'));
    for (const line of polyBands(body, 0.13, 'h')) groups[3].push(mark(line, 'band', 'pad'));
    return groups;
  }
  function waveGroups() {
    const crest = (y0, amp, phase) => along(Array.from({length: 36}, (_, i) => {
      const u = i / 35;
      return [(u - 0.5) * 8.6, y0 + Math.sin(tau * u * 1.5 + phase) * amp];
    }));
    const groups = [[], [], [], []];
    const tones = ['wave', 'star', 'flower', 'pad'];
    for (let i = 0; i < 24; i++) {
      const band = i < 3 ? 0 : i < 5 ? 1 : i < 7 ? 2 : 3;
      groups[band].push(mark(crest(-3.2 + i * 0.32, 0.2, i * 0.55), 'crest', tones[i % 4]));
    }
    return groups;
  }
  function padGroups() {
    const band = hexDots((x, y) => Math.abs(x) < 1.35 && Math.abs(y) < 0.48);
    const block = [mark(band, 'pad', 'pad')];
    return [block, block, block, block];
  }
  function groupsFor(shape) {
    if (shape === 'snowflake') return snowflakeGroups();
    if (shape === 'clock') return clockGroups();
    if (shape === 'junk') return junkGroups();
    if (shape === 'comet') return cometGroups();
    if (shape === 'tree') return treeGroups();
    if (shape === 'lantern') return lanternGroups();
    if (shape === 'wave') return waveGroups();
    return padGroups();
  }
  function picture(shape, layers) {
    const kept = [];
    const limit = GAP * 0.78;
    function free(x, y) {
      for (let i = 0; i < kept.length; i++) {
        const spot = kept[i];
        if ((spot.x - x) * (spot.x - x) + (spot.y - y) * (spot.y - y) < limit * limit) return false;
      }
      return true;
    }
    function push(x, y, role, tone) {
      const stageX = x * 0.205;
      const stageY = -0.45 + y * 0.205;
      if (Math.abs(stageX) > 1.18 || Math.abs(stageY) > 1.18) return;
      if (!free(x, y)) return;
      kept.push({x, y, role, tone});
    }
    const groups = groupsFor(shape);
    const last = Math.max(1, Math.min(groups.length, layers));
    for (let layer = 0; layer < last; layer++) {
      for (const item of groups[layer]) {
        for (const [x, y] of item.points) push(x, y, item.role, item.tone);
      }
    }
    return kept;
  }
  function layersFor(count) {
    return count >= 1200 ? 3 : count >= 800 ? 2 : 1;
  }
  function partsFor(shape) {
    return null;
  }
  function allocation(shape, count) {
    const parts = partsFor(shape);
    if (!parts) return [count];
    return allocate(parts.map(part => part.weight), count);
  }
  const pictures = new Map();
  const colourCache = new Map();
  const roleCache = new Map();
  function posed(shape, layers) {
    const key = shape + '/' + layers;
    if (pictures.has(key)) return pictures.get(key);
    const kept = picture(shape, layers);
    const drawn = kept.map(spot => [spot.x * .205, -.45 + spot.y * .205]);
    pictures.set(key, drawn);
    colourCache.set(key, kept.map(spot => spot.tone));
    roleCache.set(key, kept.map(spot => spot.role));
    return drawn;
  }
  function points(shape, count) {
    return posed(shape, layersFor(count));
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
  function wobble(shape, point, seconds) {
    if (shape === 'comet') return [point[0] + .045 * Math.sin(seconds * .58), point[1] - .018 * Math.sin(seconds * .58)];
    if (shape === 'junk') {
      const [x, y] = rotate([point[0], point[1] + .45], .060 * Math.sin(seconds * 1.3));
      return [x, y - .45 + .007 * Math.cos(seconds * 1.3)];
    }
    return point;
  }
  // A larger fleet adds steps while the picture is on screen. It does not put every drone up at once.
  function layersNow(cue, count, role) {
    const layers = layersFor(count);
    if (layers === 1) return 1;
    if (cue.from === cue.to) return 1 + Math.min(layers - 1, Math.floor(cue.mix * layers));
    if (role === 'from' && cue.mix < .5) return layers;
    return 1;
  }
  // 800 sweeps the hands one hour while they are on screen. 1,200 sweeps them two.
  function handSweep(count, cue) {
    if (count < 800) return 0;
    const sweep = count >= 1200 ? tau / 6 : tau / 12;
    if (cue.from === 'clock' && cue.to === 'clock') return cue.mix * sweep;
    if (cue.from === 'clock' && cue.mix < .5) return sweep;
    return 0;
  }
  function turnHands(shape, layers, points, angle) {
    if (!angle || shape !== 'clock') return points;
    const roles = roleCache.get('clock/' + layers);
    const c = Math.cos(angle), s = Math.sin(angle);
    return points.map((point, index) => {
      if (!roles || roles[index] !== 'hand') return point;
      const x = point[0], y = point[1] + .45;
      return [x * c - y * s, x * s + y * c - .45];
    });
  }
  // 0 rests on the ground pad. 1 is up in the sky picture. Pad cues ease between them.
  function liftOf(cue, seconds, end) {
    if (seconds == null || seconds <= 0) return 0;
    if (seconds >= end) return cue && cue.to === 'pad' ? 0 : 1;
    if (cue.from === 'pad' && cue.to === 'pad') return 0;
    if (cue.from === 'pad') return cue.mix;
    if (cue.to === 'pad') return 1 - cue.mix;
    return 1;
  }
  function frame(count, cues, seconds) {
    const standby = posed('pad', 1);
    if (seconds == null) return {form: 'pad', lights: standby, colours: colourCache.get('pad/1'), phase: 'ready', lift: 0};
    const end = cues[cues.length - 1][0];
    const cue = cueAt(cues, Math.min(seconds, end));
    const fromLayers = layersNow(cue, count, 'from');
    const toLayers = layersNow(cue, count, 'to');
    const sweep = handSweep(count, cue);
    const fromPoints = turnHands(cue.from, fromLayers, posed(cue.from, fromLayers), sweep);
    const toPoints = turnHands(cue.to, toLayers, posed(cue.to, toLayers), cue.from === cue.to ? sweep : 0);
    const fromColours = colourCache.get(cue.from + '/' + fromLayers);
    const toColours = colourCache.get(cue.to + '/' + toLayers);
    const showing = cue.mix < .5 ? fromPoints : toPoints;
    const colours = cue.mix < .5 ? fromColours : toColours;
    const other = cue.mix < .5 ? toPoints : fromPoints;
    const held = cue.from === cue.to;
    const lights = showing.map((point, i) => {
      const next = other[Math.min(i, other.length - 1)];
      const mixed = held ? point : [
        (1 - cue.mix) * (cue.mix < .5 ? point[0] : next[0]) + cue.mix * (cue.mix < .5 ? next[0] : point[0]),
        (1 - cue.mix) * (cue.mix < .5 ? point[1] : next[1]) + cue.mix * (cue.mix < .5 ? next[1] : point[1])
      ];
      return wobble(cue.mix < .5 ? cue.from : cue.to, mixed, seconds || 0);
    });
    let phase = cue.form;
    if (seconds <= 0) phase = 'ready';
    else if (seconds >= end) phase = 'completed';
    else if (cue.to === 'pad') phase = 'landing';
    else if (cue.from === 'pad' && cue.mix < .5) phase = 'lifting';
    return {form: cue.form, lights, colours, phase, cue, lift: liftOf(cue, seconds, end)};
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
    const layers = layersFor(count);
    points('snowflake', count);
    points('clock', count);
    const snow = roleCache.get('snowflake/' + layers);
    const clock = roleCache.get('clock/' + layers);
    const stems = [0, 1, 2, 3, 4, 5].map(arm => snow.filter(role => role === 'arm' + arm).length);
    const hub = snow.filter(role => role === 'hub').length;
    const rim = clock.filter(role => role === 'rim').length;
    return {
      hub,
      stemMin: Math.min(...stems),
      stemMax: Math.max(...stems),
      extra: snow.length - hub - stems.reduce((sum, n) => sum + n, 0),
      rim,
      clockExtra: clock.length - rim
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
      amount: 'These rates are classroom assumptions, not real prices.',
      watch: 'Watch the show', again: 'Watch again', pause: 'Pause', resume: 'Resume',
      skip: 'Skip to result', seek: 'Show time',
      mapTitle: 'The Peak on the classroom map',
      openMap: 'Open The Peak on the full map',
      camera: 'Viewpoint',
      free: 'Free view',
      orbit: 'Orbit', pan: 'Pan', reset: 'Recenter show', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
      moveHint: 'Drag to orbit. Scroll or pinch to zoom.',
      views: {
        lookup: 'Look up',
        show: 'Show view',
        peak: 'The Peak',
        harbour: 'Victoria Harbour from The Peak'
      },
      credit: 'Map © OpenStreetMap contributors and Hong Kong Lands Department. Aerial Photograph from Lands Department.',
      feeLine: (row) => `Client fee is HK$1,600 × ${row.formations} formations + HK$5 × ${row.drones} drones.`,
      costLine: (row) => `Operating cost is HK$100 to open the site, HK$3 × ${row.drones} drones, HK$100 × ${row.formations} formations, and HK$1 × ${row.drones} × ${row.formations} to place every drone in every picture.`,
      lamps: (facts) => `The snowflake on screen has a hub of ${facts.hub} lamps and ${facts.stemMin} on each arm. Extra lamps in a larger fleet (${facts.extra} on the fullest snowflake, ${facts.clockExtra} besides the clock rim of ${facts.rim}) come in during the picture, not all at once. 400 drones hold one picture. 800 changes it once. 1,200 changes it twice.`,
      payment: 'Payment follows the audience review: 5 stars pays the full client fee, 4 stars pays four fifths, 3 stars pays three fifths, 2 stars pays one fifth, and 1 star pays nothing.',
      reviewTitle: 'Audience review',
      reviewNote: 'Classroom audience review, not a real survey.',
      reviewScore: n => n + ' out of 5',
      chooseMode: 'Choose a difficulty',
      easy: 'Easy', medium: 'Medium', hard: 'Hard',
      rounds: n => n + (n === 1 ? ' round' : ' rounds'),
      runLine: (modeName, n, total) => modeName + ' · Round ' + n + ' of ' + total,
      budgetLabel: 'Budget',
      budgetNote: 'These starting budgets and round counts are classroom assumptions, not real prices.',
      nextRound: 'Next round',
      newRun: 'New run',
      survived: 'The run survived. The budget is zero or above.',
      failed: 'The run failed. The budget is below zero.',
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
      amount: '以下收費規則是課堂假設，不是實際收費。',
      watch: '觀看演出', again: '再看一次', pause: '暫停', resume: '繼續',
      skip: '跳到結果', seek: '演出時間',
      mapTitle: '課堂地圖上的太平山頂',
      openMap: '在完整地圖開啟太平山頂',
      camera: '觀賞位置',
      free: '自由視角',
      orbit: '環繞', pan: '平移', reset: '返回演出視角', zoomIn: '放大', zoomOut: '縮小',
      moveHint: '拖曳可環繞，滾動或雙指開合可縮放。',
      views: {
        lookup: '向上望',
        show: '演出視角',
        peak: '太平山頂',
        harbour: '山頂維港夜景'
      },
      credit: '地圖 © OpenStreetMap 貢獻者及香港地政總署。地政總署提供航攝照片。',
      feeLine: (row) => `演出費為每個圖案 HK$1,600，另加每架無人機 HK$5。這次是 ${row.formations} 個圖案、${row.drones} 架。`,
      costLine: (row) => `營運成本包括場地 HK$100、每架無人機 HK$3、每個圖案彩排 HK$100，以及每架無人機在每個圖案的定位 HK$1。`,
      lamps: (facts) => `畫面上的雪花，中心有 ${facts.hub} 盞燈，每條主臂 ${facts.stemMin} 盞。較大機隊的額外燈（最完整的雪花多 ${facts.extra} 盞，時鐘外圈 ${facts.rim} 盞以外多 ${facts.clockExtra} 盞）會在圖案停留期間逐段出現，不會一次全部亮起。400 架維持一個圖案，800 架改變一次，1,200 架改變兩次。`,
      payment: '付款跟隨觀眾評價：五星支付全數演出費，四星支付五分之四，三星支付五分之三，二星支付五分之一，一星不付款。',
      reviewTitle: '觀眾評價',
      reviewNote: '課堂觀眾評價，並非真實調查。',
      reviewScore: n => '5 星中有 ' + n + ' 星',
      chooseMode: '選擇難度',
      easy: '簡單', medium: '中等', hard: '困難',
      rounds: n => n + ' 輪',
      runLine: (modeName, n, total) => modeName + ' · 第 ' + n + ' 輪，共 ' + total + ' 輪',
      budgetLabel: '預算',
      budgetNote: '這些起始預算和輪數是課堂假設，不是實際收費。',
      nextRound: '下一輪',
      newRun: '新的一局',
      survived: '這次經營維持下來。預算仍在零或以上。',
      failed: '這次經營未能維持。預算少於零。',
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
      amount: '以下收费规则是课堂假设，不是实际收费。',
      watch: '观看演出', again: '再看一次', pause: '暂停', resume: '继续',
      skip: '跳到结果', seek: '演出时间',
      mapTitle: '课堂地图上的太平山顶',
      openMap: '在完整地图打开太平山顶',
      camera: '观看位置',
      free: '自由视角',
      orbit: '环绕', pan: '平移', reset: '返回演出视角', zoomIn: '放大', zoomOut: '缩小',
      moveHint: '拖动可环绕，滚动或双指开合可缩放。',
      views: {
        lookup: '向上望',
        show: '演出视角',
        peak: '太平山顶',
        harbour: '山顶维港夜景'
      },
      credit: '地图 © OpenStreetMap 贡献者及香港地政总署。地政总署提供航摄照片。',
      feeLine: (row) => `演出费为每个图案 HK$1,600，另加每架无人机 HK$5。这次是 ${row.formations} 个图案、${row.drones} 架。`,
      costLine: (row) => `营运成本包括场地 HK$100、每架无人机 HK$3、每个图案排练 HK$100，以及每架无人机在每个图案的定位 HK$1。`,
      lamps: (facts) => `画面上的雪花，中心有 ${facts.hub} 盏灯，每条主臂 ${facts.stemMin} 盏。较大机队的额外灯（最完整的雪花多 ${facts.extra} 盏，时钟外圈 ${facts.rim} 盏以外多 ${facts.clockExtra} 盏）会在图案停留期间逐段出现，不会一次全部亮起。400 架维持一个图案，800 架改变一次，1,200 架改变两次。`,
      payment: '付款跟随观众评价：五星支付全额演出费，四星支付五分之四，三星支付五分之三，二星支付五分之一，一星不付款。',
      reviewTitle: '观众评价',
      reviewNote: '课堂观众评价，并非真实调查。',
      reviewScore: n => '5 星中有 ' + n + ' 星',
      chooseMode: '选择难度',
      easy: '简单', medium: '中等', hard: '困难',
      rounds: n => n + ' 轮',
      runLine: (modeName, n, total) => modeName + ' · 第 ' + n + ' 轮，共 ' + total + ' 轮',
      budgetLabel: '预算',
      budgetNote: '这些起始预算和轮数是课堂假设，不是实际收费。',
      nextRound: '下一轮',
      newRun: '新的一局',
      survived: '这次经营维持下来。预算仍在零或以上。',
      failed: '这次经营未能维持。预算少于零。',
      detail: '详细程度'
    }
  };
  // Ten equally likely tickets. Fleet only: 400 leans to 2–3 stars, 800 is even,
  // 1,200 leans to 4–5. Programme length is not an input.
  const reviewTenths = {
    400: [1, 4, 3, 1, 1],
    800: [2, 2, 2, 2, 2],
    1200: [1, 1, 1, 3, 4]
  };
  function reviewStars(fleet, random = Math.random) {
    const tenths = reviewTenths[fleet];
    if (!tenths || tenths.reduce((sum, n) => sum + n, 0) !== 10) throw new RangeError('fleet');
    const draw = random();
    if (!(draw >= 0 && draw < 1)) throw new RangeError('random');
    let ticket = Math.floor(draw * 10);
    let seen = 0;
    for (let stars = 1; stars <= 5; stars++) {
      seen += tenths[stars - 1];
      if (ticket < seen) return stars;
    }
    return 5;
  }
  const runModes = {
    easy: {rounds: 3, budget: 4000},
    medium: {rounds: 5, budget: 3000},
    hard: {rounds: 8, budget: 2500}
  };
  // 1 star pays nothing and 2 stars pays one fifth. 3, 4 and 5 stay on fifths of the fee.
  const paymentShares = {1: 0, 2: 1, 3: 3, 4: 4, 5: 5};
  function scaledPayment(fee, stars) {
    if (!Number.isInteger(stars) || paymentShares[stars] == null) throw new RangeError('stars');
    if (!Number.isInteger(fee) || fee < 0 || fee % 5 !== 0) throw new RangeError('fee');
    return fee / 5 * paymentShares[stars];
  }
  function settleShow(budget, formations, drones, stars) {
    const row = quote(formations, drones);
    const payment = scaledPayment(row.fee, stars);
    return {budget: budget - row.cost + payment, fee: row.fee, cost: row.cost, payment};
  }
  function budgetText(amount) {
    const sign = amount < 0 ? '−' : '';
    return sign + 'HK$' + Math.abs(amount).toLocaleString('en-HK');
  }
  // Same lamp colours as the harbour show stage: wave, flower, star, pad.
  const tones = {
    pad: 'pad', wave: 'wave', junk: 'star', comet: 'wave', snowflake: 'wave',
    clock: 'star', tree: 'star', lantern: 'star'
  };
  function mount(host, language) {
    const params = new URL(location.href).searchParams;
    const askedFleet = Number(params.get('fleet'));
    let fleet = fleets.includes(askedFleet) ? askedFleet : 800;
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
    let stars = null;
    let mode = null;
    let round = 1;
    let budget = 0;
    let charged = false;
    let settled = false;
    let runStarted = false;
    let finishedRun = false;
    let roundFee = 0;
    let roundCost = 0;
    let frameId = 0;
    let lastTick = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = selector => host.querySelector(selector);
    const words = () => copy[language.value] || copy.en;
    host.innerHTML = `<div class="park-grid"><section class="choice-panel" aria-labelledby="park-show-title">
      <h2 id="park-show-title" tabindex="-1"></h2>
      <div class="run-box">
      <p class="mode-legend"></p>
      <div class="choice-row mode-row" role="group"></div>
      <p class="run-line" hidden></p>
      <p class="budget-line" hidden></p>
      <p class="budget-note"></p>
      <p class="outcome" hidden></p>
      </div>
      <fieldset class="choice-set"><legend></legend><div class="choice-row" id="programme-row"></div></fieldset>
      <fieldset class="choice-set"><legend></legend><div class="choice-row" id="fleet-row"></div></fieldset>
      <p class="shape-line"></p>
      <p class="amount-note"></p>
      <div class="rate-rules"><p class="fee-rule"></p><p class="cost-rule"></p><p class="payment-rule"></p></div>
      <button type="button" class="watch" data-action="watch"></button>
      <div class="run-actions" hidden><button type="button" data-action="next" hidden></button><button type="button" data-action="restart" hidden></button></div>
      <div class="review" hidden><p class="review-title"></p><p class="review-line"><span class="review-stars" aria-hidden="true"></span><span class="review-score"></span></p><p class="review-note"></p></div>
      <div class="expert-detail"></div>
      </section><section class="stage-card" aria-labelledby="park-show-title">
      <div class="viewpoint-switch" role="group" aria-labelledby="peak-viewpoint-label">
      <span id="peak-viewpoint-label"></span><div class="viewpoint-buttons"></div>
      <select class="viewpoint-select" aria-labelledby="peak-viewpoint-label"></select>
      <div class="camera-tools"></div><p class="move-hint"></p></div>
      <div class="stage-frame"><div class="park-viewport"><iframe class="park-map" title=""></iframe></div>
      <span class="stage-phase" role="status"></span><span class="stage-view"></span></div>
      <div class="playback"></div>
      <p class="stage-credit"></p></section></div>`;
    const map = $('.park-map');
    const programmeRow = $('#programme-row');
    const fleetRow = $('#fleet-row');
    programmeRow.innerHTML = programmeOrder.map(name =>
      `<button type="button" data-programme="${name}" aria-pressed="false"><strong></strong><span></span></button>`).join('');
    fleetRow.innerHTML = fleets.map(count =>
      `<button type="button" data-fleet="${count}" aria-pressed="false"><strong>${count.toLocaleString('en-HK')}</strong><span></span></button>`).join('');
    const modeOrder = ['easy', 'medium', 'hard'];
    const modeRow = $('.mode-row');
    modeRow.innerHTML = modeOrder.map(name =>
      `<button type="button" data-mode="${name}" aria-pressed="false"><strong></strong><span class="mode-rounds"></span><span class="mode-budget"></span></button>`).join('');
    const viewOrder = ['lookup', 'show', 'peak', 'harbour'];
    let viewpoint = 'lookup', freeView = false, dragMode = 'orbit';
    const frameOrigin = location.origin === 'null' ? '*' : location.origin;
    const viewRow = $('.viewpoint-buttons');
    const viewSelect = $('.viewpoint-select');
    viewRow.innerHTML = viewOrder.map(key =>
      `<button type="button" data-peak-view="${key}" aria-pressed="false"></button>`).join('');
    function cameraCommand(command) {
      const message = {type: 'peak-show-camera', command};
      if (command === 'preset' || command === 'reset') message.viewpoint = command === 'reset' ? 'show' : viewpoint;
      if (map.contentWindow) map.contentWindow.postMessage(message, frameOrigin);
    }
    function describeView() {
      const w = words();
      const name = freeView ? w.free : w.views[viewpoint];
      $('#peak-viewpoint-label').textContent = w.camera;
      for (const button of viewRow.children) {
        button.textContent = w.views[button.dataset.peakView];
        button.setAttribute('aria-pressed', String(!freeView && button.dataset.peakView === viewpoint));
      }
      viewSelect.replaceChildren(new Option(w.free, ''));
      viewSelect.options[0].disabled = true;
      for (const key of viewOrder) viewSelect.add(new Option(w.views[key], key));
      viewSelect.value = freeView ? '' : viewpoint;
      $('.stage-view').textContent = name;
      map.title = w.mapTitle + ' · ' + name;
      $('.camera-tools').innerHTML = ['orbit', 'pan'].map(mode =>
        `<button type="button" data-camera="${mode}" aria-pressed="${mode === dragMode}">${w[mode]}</button>`).join('')
        + `<button type="button" data-camera="zoomOut" aria-label="${w.zoomOut}">−</button>`
        + `<button type="button" data-camera="zoomIn" aria-label="${w.zoomIn}">+</button>`
        + `<button type="button" data-camera="reset">${w.reset}</button>`;
      $('.move-hint').textContent = w.moveHint;
    }
    function selectView(key) {
      if (!viewOrder.includes(key)) return;
      viewpoint = key;
      freeView = false;
      cameraCommand('preset');
      describeView();
    }
    function remember() {
      const url = new URL(location.href);
      url.searchParams.set('programme', programme);
      url.searchParams.set('fleet', String(fleet));
      try { history.replaceState(history.state, '', url); } catch {}
    }
    function resetPlayback() {
      const plan = timeline(programmes[programme]);
      cues = plan.cues;
      end = plan.end;
      seconds = null;
      revealed = false;
      stars = null;
      stop();
    }
    function retarget() {
      if (charged) return;
      resetPlayback();
    }
    function revealReview() {
      stop();
      revealed = true;
      if (charged && stars == null) stars = reviewStars(fleet);
      if (charged && !settled && stars != null) {
        budget = budget - roundCost + scaledPayment(roundFee, stars);
        settled = true;
        if (budget < 0 || round >= runModes[mode].rounds) finishedRun = true;
      }
      render();
      draw();
    }
    function mapAddress() {
      const url = new URL(host.dataset.mapSrc, location.href);
      url.searchParams.set('lang', language.value || 'en');
      return url.href;
    }
    function prepareMap() {
      const doc = map.contentDocument;
      const scene = doc && doc.getElementById('scene');
      if (!scene) return false;
      doc.documentElement.classList.add('show-stage-map');
      if (!doc.getElementById('peak-show-bridge')) {
        const bridge = doc.createElement('script');
        bridge.id = 'peak-show-bridge';
        // The map keeps HarbourStudies in the page, not on window. A script there can reach it.
        bridge.textContent = "window.addEventListener('message',function(event){"
          + "var data=event.data;if(!data||data.type!=='peak-show'||!Array.isArray(data.lights))return;"
          + "var peak=HarbourSights.places['the-peak'];"
          + "if(HarbourStudies.setPerformanceFrame({place:'peak',tone:data.tone,fog:0,lights:data.lights,colours:data.colours,origin:peak.point,bearing:peak.bearing,flat:!!data.flat,lift:data.lift})){"
          + "var scene=document.getElementById('scene');if(scene)scene.dispatchEvent(new Event('scenerychange'));"
          + "}});";
        doc.documentElement.appendChild(bridge);
      }
      return scene.dataset.orbit === 'true';
    }
    function loadMap() {
      const next = mapAddress();
      if (map.src !== next) map.src = next;
      else prepareMap();
    }
    map.addEventListener('load', () => {
      let tries = 0;
      let asked3d = 0;
      const timer = setInterval(() => {
        const ready = prepareMap();
        const scene = map.contentDocument && map.contentDocument.getElementById('scene');
        if (scene && scene.dataset.orbit !== 'true' && asked3d < 3) {
          asked3d++;
          map.contentDocument.getElementById('view-3d')?.click();
        }
        draw();
        if ((ready && scene && scene.dataset.orbit === 'true') || ++tries > 40) clearInterval(timer);
      }, 250);
    });
    let posted = '';
    function draw() {
      const view = frame(fleet, cues, seconds);
      const travelling = view.cue && view.cue.from !== view.cue.to;
      const shimmer = view.form === 'comet' || view.form === 'junk';
      const stepping = fleet >= 800 && view.cue && view.cue.from === view.cue.to;
      const signature = fleet + ':' + view.form + ':' + view.lights.length + ':' + (travelling || shimmer || stepping ? (seconds || 0).toFixed(2) : 'hold');
      if (signature !== posted && map.contentWindow && map.contentDocument && map.contentDocument.getElementById('peak-show-bridge')) {
        posted = signature;
        map.contentWindow.postMessage({
          type: 'peak-show',
          tone: tones[view.form] || 'star',
          lights: view.lights,
          colours: view.colours,
          lift: view.lift,
          // Clock and snowflake rings share one depth, so a later ring is not shifted off the first.
          flat: view.form === 'clock' || view.form === 'snowflake'
        }, location.origin);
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
      seconds = end;
      revealReview();
    }
    function start() {
      if (!charged) return;
      stop();
      if (seconds == null || seconds >= end) seconds = 0;
      if (reduced) {
        const finale = programmes[programme].at(-1);
        seconds = holdOf(cues, finale);
        revealReview();
        return;
      }
      revealed = true;
      playing = true;
      render();
      lastTick = null;
      frameId = requestAnimationFrame(tick);
    }
    function chooseMode(next) {
      if (runStarted || !runModes[next] || next === mode) return;
      mode = next;
      round = 1;
      budget = runModes[next].budget;
      render();
    }
    function nextRound() {
      if (!settled || finishedRun || !mode || round >= runModes[mode].rounds) return;
      round += 1;
      charged = false;
      settled = false;
      roundFee = 0;
      roundCost = 0;
      resetPlayback();
      render();
    }
    function newRun() {
      mode = null;
      round = 1;
      budget = 0;
      charged = false;
      settled = false;
      runStarted = false;
      finishedRun = false;
      roundFee = 0;
      roundCost = 0;
      resetPlayback();
      render();
    }
    function render() {
      const w = words();
      const row = quote(programmes[programme].length, fleet);
      const facts = lampFacts(fleet);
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
        button.disabled = charged;
        button.setAttribute('aria-pressed', String(Number(button.dataset.fleet) === fleet));
      }
      for (const button of programmeRow.children) button.disabled = charged;
      $('.mode-legend').textContent = w.chooseMode;
      for (const button of modeRow.children) {
        const name = button.dataset.mode;
        const offer = runModes[name];
        button.querySelector('strong').textContent = w[name];
        button.querySelector('.mode-rounds').textContent = w.rounds(offer.rounds);
        button.querySelector('.mode-budget').textContent = budgetText(offer.budget);
        button.disabled = runStarted;
        button.setAttribute('aria-pressed', String(name === mode));
      }
      const runLine = $('.run-line');
      const budgetLine = $('.budget-line');
      if (mode) {
        runLine.hidden = false;
        budgetLine.hidden = false;
        runLine.textContent = w.runLine(w[mode], round, runModes[mode].rounds);
        budgetLine.textContent = w.budgetLabel + ' ' + budgetText(budget);
      } else {
        runLine.hidden = true;
        budgetLine.hidden = true;
        runLine.textContent = '';
        budgetLine.textContent = '';
      }
      $('.budget-note').textContent = w.budgetNote;
      const outcome = $('.outcome');
      outcome.hidden = !finishedRun;
      outcome.textContent = finishedRun ? (budget < 0 ? w.failed : w.survived) : '';
      $('.shape-line').textContent = programmes[programme].map(shape => w.shapes[shape]).join(' · ');
      $('.amount-note').textContent = w.amount;
      $('.fee-rule').textContent = w.feeLine(row);
      $('.cost-rule').textContent = w.costLine(row);
      $('.payment-rule').textContent = w.payment;
      const showReview = settled && !playing && stars != null;
      const review = $('.review');
      review.hidden = !showReview;
      if (showReview) {
        $('.review-title').textContent = w.reviewTitle;
        $('.review-stars').innerHTML = Array.from({length: 5}, (_, index) =>
          `<span class="${index < stars ? 'on' : 'off'}">${index < stars ? '★' : '☆'}</span>`).join('');
        $('.review-score').textContent = w.reviewScore(stars);
        $('.review-note').textContent = w.reviewNote;
      } else {
        $('.review-title').textContent = '';
        $('.review-stars').innerHTML = '';
        $('.review-score').textContent = '';
        $('.review-note').textContent = '';
      }
      const watch = $('[data-action="watch"]');
      watch.hidden = !mode;
      watch.textContent = revealed && !playing ? w.again : w.watch;
      const next = $('[data-action="next"]');
      const restart = $('[data-action="restart"]');
      const showNext = Boolean(mode && settled && !finishedRun && !playing);
      const showRestart = mode != null;
      next.hidden = !showNext;
      restart.hidden = !showRestart;
      next.textContent = w.nextRound;
      restart.textContent = w.newRun;
      $('.run-actions').hidden = !showNext && !showRestart;
      $('.expert-detail').innerHTML = `<p>${w.lamps(facts)}</p><p><a href="../../explore.html?place=the-peak&lang=${language.value || 'en'}">${w.openMap}</a></p>`;
      map.title = w.mapTitle;
      $('.stage-credit').textContent = w.credit;
      $('.playback').innerHTML = revealed ? `<button type="button" data-action="toggle">${playing ? w.pause : w.resume}</button>
        <input type="range" data-scrub min="0" max="${end}" step="0.1" value="${seconds || 0}" aria-label="${w.seek}">
        ${playing ? `<button type="button" data-action="skip">${w.skip}</button>` : ''}` : '';
      const detail = document.getElementById('detail-switch');
      if (detail) detail.setAttribute('aria-label', w.detail);
      describeView();
      if (!playing) draw();
    }
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.peakView) {
        selectView(button.dataset.peakView);
        return;
      }
      if (button.dataset.camera) {
        const command = button.dataset.camera;
        if (command === 'orbit' || command === 'pan') dragMode = command;
        if (command === 'reset') {
          viewpoint = 'lookup';
          freeView = false;
          cameraCommand('reset');
        } else cameraCommand(command);
        describeView();
        return;
      }
      if (button.dataset.mode) {
        chooseMode(button.dataset.mode);
        return;
      }
      if (button.dataset.programme && button.dataset.programme !== programme) {
        if (charged) return;
        programme = button.dataset.programme;
        retarget();
        remember();
        render();
      } else if (button.dataset.fleet) {
        const nextFleet = Number(button.dataset.fleet);
        if (charged || nextFleet === fleet) return;
        fleet = nextFleet;
        retarget();
        remember();
        render();
      } else if (button.dataset.action === 'watch') {
        if (!mode) return;
        if (!charged) {
          const row = quote(programmes[programme].length, fleet);
          roundFee = row.fee;
          roundCost = row.cost;
          charged = true;
          runStarted = true;
        }
        seconds = 0;
        start();
      } else if (button.dataset.action === 'next') {
        nextRound();
      } else if (button.dataset.action === 'restart') {
        newRun();
      } else if (button.dataset.action === 'toggle') {
        if (playing) { stop(); render(); }
        else start();
      } else if (button.dataset.action === 'skip') finish();
    });
    host.addEventListener('change', event => {
      if (event.target === viewSelect) selectView(event.target.value);
    });
    window.addEventListener('message', event => {
      if (event.source !== map.contentWindow || (frameOrigin !== '*' && event.origin !== frameOrigin)) return;
      if (event.data?.type !== 'peak-show-navigation' || typeof event.data.free !== 'boolean') return;
      freeView = event.data.free;
      if (!freeView && viewOrder.includes(event.data.viewpoint)) viewpoint = event.data.viewpoint;
      describeView();
    });
    host.addEventListener('input', event => {
      if (!event.target.hasAttribute('data-scrub')) return;
      stop();
      seconds = Number(event.target.value);
      revealed = true;
      if (seconds >= end) finish();
      else { render(); draw(); }
    });
    const detailKey = 'harbour.the-peak-show.detail';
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
    if (params.get('at') != null && params.get('at') !== '') {
      seconds = clamp(Number(params.get('at')) || 0, 0, end);
      revealed = true;
    } else if (askedShape && programmes[programme].includes(askedShape)) {
      seconds = holdOf(cues, askedShape);
      revealed = true;
    }
    render();
    loadMap();
    remember();
  }
  return {
    fleets, programmes, programmeOrder, quote, allocation, points, timeline, frame, lampFacts, designRows, reviewTenths, reviewStars, runModes, paymentShares, scaledPayment, settleShow, budgetText, copy, mount
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PeakShow;
else PeakShow.mount(document.getElementById('park-show'), document.getElementById('language'));
