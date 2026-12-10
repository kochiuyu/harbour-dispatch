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
    const groups = [[], [], [], []];
    const outer = 3.15;
    // Turn the flake by half a sector so no arm points straight down the slope.
    const spin = tau / 12;
    const arm = (angle, inner, end) => along([rotate([0, -inner], angle), rotate([0, -end], angle)]);
    const twig = (angle, at, side, reach) => along([
      rotate([0, -at], angle),
      rotate([side * reach, -(at + reach * 0.62)], angle)
    ]);
    // Hub and the six arms first, then the side branches, so every fleet keeps the same arms.
    groups[0].push(mark(ring(0.46, 0, 0), 'hub', 'star'));
    for (let i = 0; i < 6; i++) groups[0].push(mark(arm(i * tau / 6 + spin, 0.46, outer), 'arm' + i, 'wave'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      for (const t of [0.34, 0.5, 0.66, 0.82]) {
        const at = 0.55 + t * (outer - 0.8);
        const reach = 0.26 + (1 - t) * 0.62;
        groups[0].push(mark(twig(angle, at, -1, reach), 'branch', 'flower'));
        groups[0].push(mark(twig(angle, at, 1, reach), 'branch', 'flower'));
      }
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      const spine = arm(angle, 0.75, outer - 0.12);
      groups[1].push(mark(nudge(spine, 0.2), 'detail', 'wave'));
      groups[1].push(mark(nudge(spine, -0.2), 'detail', 'wave'));
      for (const t of [0.42, 0.58, 0.74]) {
        const at = 0.55 + t * (outer - 0.8);
        groups[1].push(mark(twig(angle, at, -1, 0.34), 'branch', 'pad'));
        groups[1].push(mark(twig(angle, at, 1, 0.34), 'branch', 'pad'));
      }
    }
    groups[2].push(mark(ring(1.15, 0, 0), 'mark', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      const spine = arm(angle, 0.9, outer - 0.2);
      groups[2].push(mark(nudge(spine, 0.4), 'detail', 'pad'));
      groups[2].push(mark(nudge(spine, -0.4), 'detail', 'pad'));
      for (const t of [0.34, 0.5, 0.66, 0.82]) {
        const at = 0.6 + t * (outer - 0.9);
        groups[2].push(mark(twig(angle, at + 0.12, -1, 0.24), 'branch', 'flower'));
        groups[2].push(mark(twig(angle, at + 0.12, 1, 0.24), 'branch', 'flower'));
      }
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6 + spin;
      const spine = arm(angle, 1.05, outer - 0.28);
      groups[3].push(mark(nudge(spine, 0.58), 'detail', 'wave'));
      groups[3].push(mark(nudge(spine, -0.58), 'detail', 'wave'));
      for (let k = 0; k < 8; k++) {
        const at = 0.8 + k * 0.28;
        groups[3].push(mark(along([
          rotate([-0.24, -at], angle),
          rotate([0.24, -at], angle)
        ]), 'mark', 'star'));
        groups[3].push(mark(twig(angle, at, -1, 0.22), 'branch', 'flower'));
        groups[3].push(mark(twig(angle, at, 1, 0.22), 'branch', 'flower'));
      }
    }
    return groups;
  }
  function clockGroups() {
    const groups = [[], [], [], []];
    const radius = 3.05;
    // A bar of separate dots, wide enough to read as a hand beside the rim.
    const bar = (angle, length, width) => {
      const step = 0.16;
      const cols = Math.max(4, Math.round(width / step));
      const rows = Math.max(6, Math.round(length / step));
      const dots = [];
      for (let i = 1; i <= rows; i++) {
        for (let j = 0; j < cols; j++) {
          const across = (j - (cols - 1) / 2) * step;
          dots.push(rotate([across, -(i / rows) * length], angle));
        }
      }
      return dots;
    };
    // Hands first, so a full fleet still keeps every hand dot.
    groups[0].push(mark(bar(0, 2.35, 0.96), 'hand', 'flower'));
    groups[0].push(mark(bar(tau / 3, 1.5, 1.04), 'hand', 'flower'));
    groups[0].push(mark(ring(0.26, 0, 0), 'hub', 'pad'));
    for (let i = 0; i < 12; i++) {
      const long = i % 3 === 0;
      groups[0].push(mark(line(
        rotate([0, -(long ? radius - 0.62 : radius - 0.36)], i * tau / 12),
        rotate([0, -(radius - 0.08)], i * tau / 12)
      ), 'tick', 'wave'));
    }
    groups[0].push(mark(ring(radius, 0, 0), 'rim', 'star'));
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      groups[1].push(mark([rotate([0, -(radius - 0.18)], i * tau / 60)], 'tick', 'star'));
    }
    groups[1].push(mark(ring(1.85, 0, 0), 'ring', 'wave'));
    for (let i = 0; i < 12; i++) {
      groups[1].push(mark(line(
        rotate([0, -0.5], i * tau / 12),
        rotate([0, -1.05], i * tau / 12)
      ), 'tick', 'pad'));
    }
    groups[2].push(mark(ring(1.15, 0, 0), 'ring', 'star'));
    groups[2].push(mark(ring(radius - 0.28, 0, 0), 'ring', 'pad'));
    for (let i = 0; i < 12; i++) {
      groups[2].push(mark(line(
        rotate([0, -1.25], i * tau / 12),
        rotate([0, -1.7], i * tau / 12)
      ), 'tick', 'wave'));
    }
    groups[3].push(mark(ring(0.62, 0, 0), 'ring', 'star'));
    for (let i = 0; i < 12; i++) {
      const turn = i * tau / 12 + tau / 24;
      groups[3].push(mark(line(rotate([0, -0.45], turn), rotate([0, -0.95], turn)), 'tick', 'flower'));
      groups[3].push(mark(line(rotate([0, -1.35], turn), rotate([0, -1.75], turn)), 'tick', 'pad'));
    }
    // A second dotted stroke on the two hands, still the hands.
    groups[3].push(mark(bar(0, 1.85, 0.4), 'hand', 'flower'));
    groups[3].push(mark(bar(tau / 3, 1.05, 0.4), 'hand', 'flower'));
    return groups;
  }
  function junkGroups() {
    const hull = [[-4.3, 0.7], [3.7, 0.45], [2.7, 1.65], [-3.3, 1.8]];
    const sail = [[-3.3, 0.55], [-3.7, -3.15], [0.25, -2.55], [3.15, -0.15], [2.7, 0.45]];
    const foresail = [[2.9, 0.35], [3.05, -2.25], [4.15, -1.45], [4.45, 0.15]];
    const groups = [[], [], [], []];
    groups[0].push(mark(along(hull, true), 'hull', 'star'));
    groups[0].push(mark(along(sail, true), 'sail', 'wave'));
    groups[0].push(mark(along(foresail, true), 'sail', 'flower'));
    groups[0].push(mark(line([-0.85, 0.6], [-0.85, -3.35]), 'mast', 'pad'));
    groups[0].push(mark(line([-0.85, -3.35], [-1.7, -2.85]), 'pennant', 'flower'));
    // Battens and panels stay inside the sails. The hull stays an outline.
    const sailBands = polyBands(sail, 0.28, 'h');
    sailBands.forEach((stroke, i) => groups[i < 3 ? 1 : 2].push(mark(stroke, 'batten', i % 2 ? 'star' : 'pad')));
    polyBands(foresail, 0.32, 'h').forEach(stroke => groups[1].push(mark(stroke, 'batten', 'flower')));
    groups[2].push(mark(nudge(along(sail, true), 0.2), 'sail', 'wave'));
    polyBands(sail, 0.34, 'v').forEach(stroke => groups[2].push(mark(stroke, 'batten', 'flower')));
    polyBands(sail, 0.14, 'h').forEach(stroke => groups[3].push(mark(stroke, 'batten', 'star')));
    polyBands(foresail, 0.14, 'h').forEach(stroke => groups[3].push(mark(stroke, 'batten', 'wave')));
    polyBands(sail, 0.15, 'v').forEach(stroke => groups[3].push(mark(stroke, 'batten', 'pad')));
    polyBands(foresail, 0.15, 'v').forEach(stroke => groups[3].push(mark(stroke, 'batten', 'flower')));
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
      const band = i < 4 ? 0 : i < 10 ? 1 : i < 16 ? 2 : 3;
      groups[band].push(mark(crest(-3.2 + i * 0.32, 0.2, i * 0.55), 'crest', tones[i % 4]));
    }
    return groups;
  }
  function padGroups() {
    const band = (halfW, halfH) => hexDots((x, y) => Math.abs(x) < halfW && Math.abs(y) < halfH);
    return [
      [mark(band(2.4, 0.85), 'pad', 'pad')],
      [mark(band(3.8, 1.45), 'pad', 'pad')],
      [mark(band(5.1, 2.05), 'pad', 'pad')],
      [mark(band(5.4, 2.7), 'pad', 'pad')]
    ];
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
  function picture(shape, count) {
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
      if (kept.length >= count || !free(x, y)) return;
      kept.push({x, y, role, tone});
    }
    for (const group of groupsFor(shape)) {
      for (const item of group) {
        for (const [x, y] of item.points) push(x, y, item.role, item.tone);
        if (kept.length >= count) break;
      }
      if (kept.length >= count) break;
    }
    // Extra drones sit in a thin skin around the strokes already drawn.
    // Distance is measured from those strokes, so the skin cannot wander into empty sky.
    if (shape !== 'pad' && shape !== 'wave' && kept.length < count) {
      const seeds = kept.slice();
      const step = 0.16;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const seed of seeds) {
        minX = Math.min(minX, seed.x); maxX = Math.max(maxX, seed.x);
        minY = Math.min(minY, seed.y); maxY = Math.max(maxY, seed.y);
      }
      function stamp(band) {
        const candidates = [];
        const band2 = band * band;
        for (let y = minY - band, row = 0; y <= maxY + band; y += step * 0.866, row++) {
          const shift = row & 1 ? step * 0.5 : 0;
          for (let x = minX - band + shift; x <= maxX + band; x += step) {
            let best = band2, tone = 'star';
            for (let i = 0; i < seeds.length; i++) {
              const dx = seeds[i].x - x, dy = seeds[i].y - y, d2 = dx * dx + dy * dy;
              if (d2 < best) { best = d2; tone = seeds[i].tone; }
            }
            if (best < band2) candidates.push({x, y, d: best, tone});
          }
        }
        candidates.sort((a, b) => a.d - b.d);
        for (const spot of candidates) {
          push(spot.x, spot.y, 'detail', spot.tone);
          if (kept.length >= count) return;
        }
      }
      stamp(0.24);
      if (kept.length < count) stamp(0.4);
      if (kept.length < count) stamp(0.56);
    }
    return kept;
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
  function points(shape, count) {
    const key = shape + '/' + count;
    if (pictures.has(key)) return pictures.get(key);
    const kept = picture(shape, count);
    const drawn = kept.map(spot => [spot.x * .205, -.45 + spot.y * .205]);
    pictures.set(key, drawn);
    colourCache.set(key, kept.map(spot => spot.tone));
    roleCache.set(key, kept.map(spot => spot.role));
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
  // Harbour lamp colours only: wave, flower, star, pad. A drone keeps the colour of
  // the picture it is leaving until halfway, then takes its part in the next picture.
  function tonesFor(shape, count) {
    points(shape, count);
    return colourCache.get(shape + '/' + count);
  }
  function frame(count, cues, seconds) {
    if (seconds == null) return {form: 'pad', lights: points('pad', count), colours: tonesFor('pad', count), phase: 'ready'};
    const end = cues[cues.length - 1][0];
    const cue = cueAt(cues, Math.min(seconds, end));
    const lights = Array.from({length: count}, (_, i) => {
      const [ax, ay] = pointAt(cue.from, i, seconds, count);
      const [bx, by] = pointAt(cue.to, i, seconds, count);
      return [(1 - cue.mix) * ax + cue.mix * bx, (1 - cue.mix) * ay + cue.mix * by];
    });
    const colourForm = cue.mix < .5 ? cue.from : cue.to;
    let phase = cue.form;
    if (seconds <= 0) phase = 'ready';
    else if (seconds >= end) phase = 'completed';
    else if (cue.to === 'pad') phase = 'landing';
    else if (cue.from === 'pad' && cue.mix < .5) phase = 'lifting';
    return {form: cue.form, lights, colours: tonesFor(colourForm, count), phase, cue};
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
    points('snowflake', count);
    points('clock', count);
    const snow = roleCache.get('snowflake/' + count);
    const clock = roleCache.get('clock/' + count);
    const stems = [0, 1, 2, 3, 4, 5].map(arm => snow.filter(role => role === 'arm' + arm).length);
    const hub = snow.filter(role => role === 'hub').length;
    const rim = clock.filter(role => role === 'rim').length;
    return {
      hub,
      stemMin: Math.min(...stems),
      stemMax: Math.max(...stems),
      extra: count - hub - stems.reduce((sum, n) => sum + n, 0),
      rim,
      clockExtra: count - rim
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
      venue: 'Illustrative classroom show at The Peak, not a real drone-show venue.',
      amount: 'Illustrative classroom Hong Kong dollars, not an official price.',
      fee: 'Client fee', cost: 'Operating cost', net: 'Net',
      watch: 'Watch the show', again: 'Watch again', pause: 'Pause', resume: 'Resume',
      skip: 'Skip to result', seek: 'Show time',
      mapTitle: 'The Peak on the classroom map',
      openMap: 'Open The Peak on the full map',
      camera: 'Viewpoint',
      free: 'Free view',
      orbit: 'Orbit', pan: 'Pan', reset: 'Recenter show', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
      moveHint: 'Drag to orbit. Scroll or pinch to zoom.',
      views: {
        show: 'Show view',
        peak: 'The Peak',
        harbour: 'Victoria Harbour from The Peak'
      },
      credit: 'Map © OpenStreetMap contributors and Hong Kong Lands Department. Aerial Photograph from Lands Department.',
      feeLine: (row) => `Client fee is HK$1,600 × ${row.formations} formations + HK$5 × ${row.drones} drones.`,
      costLine: (row) => `Operating cost is HK$100 to open the site, HK$3 × ${row.drones} drones, HK$100 × ${row.formations} formations, and HK$1 × ${row.drones} × ${row.formations} to place every drone in every picture.`,
      lamps: (facts) => `At this fleet the snowflake hub has ${facts.hub} lamps and each arm ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax}. Side branches and inner marks use ${facts.extra} lamps. The clock rim has ${facts.rim} lamps; the hands, ticks and inner rings use ${facts.clockExtra}. Fewer drones leave those inner marks out, so the pictures stay simpler. The wave, junk and lantern stay easier to read.`,
      verdict: (best, largest, standard) => `On this card the highest net is the ${best.name} programme with ${best.fleet} drones (${best.net}). The largest show nets ${largest}, below the standard programme with 800 drones (${standard}).`,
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
      venue: '太平山頂的課堂示意演出，並非真實的無人機表演場地。',
      amount: '課堂示意港元，並非官方價格。',
      fee: '演出費', cost: '營運成本', net: '淨收益',
      watch: '觀看演出', again: '再看一次', pause: '暫停', resume: '繼續',
      skip: '跳到結果', seek: '演出時間',
      mapTitle: '課堂地圖上的太平山頂',
      openMap: '在完整地圖開啟太平山頂',
      camera: '觀賞位置',
      free: '自由視角',
      orbit: '環繞', pan: '平移', reset: '返回演出視角', zoomIn: '放大', zoomOut: '縮小',
      moveHint: '拖曳可環繞，滾動或雙指開合可縮放。',
      views: {
        show: '演出視角',
        peak: '太平山頂',
        harbour: '山頂維港夜景'
      },
      credit: '地圖 © OpenStreetMap 貢獻者及香港地政總署。地政總署提供航攝照片。',
      feeLine: (row) => `演出費為每個圖案 HK$1,600，另加每架無人機 HK$5。這次是 ${row.formations} 個圖案、${row.drones} 架。`,
      costLine: (row) => `營運成本包括場地 HK$100、每架無人機 HK$3、每個圖案彩排 HK$100，以及每架無人機在每個圖案的定位 HK$1。`,
      lamps: (facts) => `以這個機隊，雪花中心有 ${facts.hub} 盞燈，每條主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盞。側枝和內裡的點共用 ${facts.extra} 盞。時鐘外圈有 ${facts.rim} 盞；指針、刻度和內圈共用 ${facts.clockExtra} 盞。無人機較少就省去這些內裡的點，圖案便較簡單。波浪、帆船和燈籠仍然較易辨認。`,
      verdict: (best, largest, standard) => `在這張課堂價目上，淨收益最高的是${best.name}、${best.fleet} 架（${best.net}）。最長節目配 1,200 架的淨收益是 ${largest}，低於標準節目配 800 架（${standard}）。`,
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
      venue: '太平山顶的课堂示意演出，并非真实的无人机表演场地。',
      amount: '课堂示意港元，并非官方价格。',
      fee: '演出费', cost: '营运成本', net: '净收益',
      watch: '观看演出', again: '再看一次', pause: '暂停', resume: '继续',
      skip: '跳到结果', seek: '演出时间',
      mapTitle: '课堂地图上的太平山顶',
      openMap: '在完整地图打开太平山顶',
      camera: '观看位置',
      free: '自由视角',
      orbit: '环绕', pan: '平移', reset: '返回演出视角', zoomIn: '放大', zoomOut: '缩小',
      moveHint: '拖动可环绕，滚动或双指开合可缩放。',
      views: {
        show: '演出视角',
        peak: '太平山顶',
        harbour: '山顶维港夜景'
      },
      credit: '地图 © OpenStreetMap 贡献者及香港地政总署。地政总署提供航摄照片。',
      feeLine: (row) => `演出费为每个图案 HK$1,600，另加每架无人机 HK$5。这次是 ${row.formations} 个图案、${row.drones} 架。`,
      costLine: (row) => `营运成本包括场地 HK$100、每架无人机 HK$3、每个图案排练 HK$100，以及每架无人机在每个图案的定位 HK$1。`,
      lamps: (facts) => `以这个机队，雪花中心有 ${facts.hub} 盏灯，每条主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盏。侧枝和内部的点共用 ${facts.extra} 盏。时钟外圈有 ${facts.rim} 盏；指针、刻度和内圈共用 ${facts.clockExtra} 盏。无人机较少就省去这些内部的点，图案便较简单。波浪、帆船和灯笼仍然较易辨认。`,
      verdict: (best, largest, standard) => `在这张课堂价目上，净收益最高的是${best.name}、${best.fleet} 架（${best.net}）。最长节目配 1,200 架的净收益是 ${largest}，低于标准节目配 800 架（${standard}）。`,
      detail: '详细程度'
    }
  };
  // Same lamp colours as the harbour show stage: wave, flower, star, pad.
  const tones = {
    pad: 'pad', wave: 'wave', junk: 'star', comet: 'wave', snowflake: 'wave',
    clock: 'star', tree: 'star', lantern: 'star'
  };
  const money = n => (n < 0 ? '−' : '') + 'HK$' + Math.abs(n).toLocaleString('en-HK');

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
    const viewOrder = ['show', 'peak', 'harbour'];
    let viewpoint = 'show', freeView = false, dragMode = 'orbit';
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
          + "if(HarbourStudies.setPerformanceFrame({place:'peak',tone:data.tone,fog:0,lights:data.lights,colours:data.colours,origin:peak.point,bearing:peak.bearing})){"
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
      const signature = fleet + ':' + view.form + ':' + (travelling || shimmer ? (seconds || 0).toFixed(2) : 'hold');
      if (signature !== posted && map.contentWindow && map.contentDocument && map.contentDocument.getElementById('peak-show-bridge')) {
        posted = signature;
        map.contentWindow.postMessage({
          type: 'peak-show',
          tone: tones[view.form] || 'star',
          lights: view.lights,
          colours: view.colours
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
      $('.expert-detail').innerHTML = `<p>${w.feeLine(row)}</p><p>${w.costLine(row)}</p><p>${w.lamps(facts)}</p><p>${w.verdict(told, money(quote(7, 1200).net), money(quote(5, 800).net))}</p><p><a href="../../explore.html?place=the-peak&lang=${language.value || 'en'}">${w.openMap}</a></p>`;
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
          viewpoint = 'show';
          freeView = false;
          cameraCommand('reset');
        } else cameraCommand(command);
        describeView();
        return;
      }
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
if (typeof module !== 'undefined' && module.exports) module.exports = PeakShow;
else PeakShow.mount(document.getElementById('park-show'), document.getElementById('language'));
