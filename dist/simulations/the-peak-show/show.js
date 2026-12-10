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
  const GAP = 0.17;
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
  function snowflakeGroups() {
    const groups = [[], [], [], []];
    const arm = (angle, inner, outer) => along([rotate([0, -inner], angle), rotate([0, -outer], angle)]);
    const twig = (angle, at, spread, length) => along([
      rotate([0, -at], angle),
      rotate([spread, -(at + length)], angle)
    ]);
    groups[0].push(mark(ring(0.72, 0, 0), 'hub', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6;
      groups[0].push(mark(arm(angle, 0.72, 3.05), 'arm' + i, 'wave'));
      for (const at of [1.35, 2.05, 2.7]) {
        const reach = at < 2.4 ? 0.78 : 0.48;
        groups[0].push(mark(twig(angle, at, -reach, 0.55), 'branch', 'flower'));
        groups[0].push(mark(twig(angle, at, reach, 0.55), 'branch', 'flower'));
      }
    }
    groups[1].push(mark(ring(1.45, 0, 0), 'mark', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6;
      for (const at of [1.05, 1.7, 2.35]) {
        groups[1].push(mark(twig(angle, at, -1.15, 0.72), 'branch', 'wave'));
        groups[1].push(mark(twig(angle, at, 1.15, 0.72), 'branch', 'wave'));
      }
      groups[1].push(mark(twig(angle + 0.42, 1.85, 0.55, 0.6), 'branch', 'pad'));
      groups[1].push(mark(twig(angle - 0.42, 1.85, -0.55, 0.6), 'branch', 'pad'));
      groups[1].push(mark(nudge(arm(angle, 0.9, 2.85), 0.34), 'arm' + i, 'wave'));
    }
    const dx = 4.25, dy = 0.15;
    groups[2].push(mark(ring(0.48, dx, dy), 'companion', 'star'));
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6;
      groups[2].push(mark(moved(arm(angle, 0.48, 1.25), dx, dy), 'companion', 'flower'));
      groups[2].push(mark(moved(twig(angle, 0.85, -0.42, 0.4), dx, dy), 'companion', 'wave'));
      groups[2].push(mark(moved(twig(angle, 0.85, 0.42, 0.4), dx, dy), 'companion', 'wave'));
    }
    groups[3].push(mark(ring(2.35, 0, 0), 'mark', 'star'));
    for (const line of ruled((x, y) => {
      const radius = Math.hypot(x, y);
      return radius > 0.95 && radius < 2.85;
    }, 0.42, 'h')) groups[3].push(mark(line, 'mark', 'wave'));
    groups[3].push(mark(hexDots((x, y) => Math.hypot(x, y) > 1.05 && Math.hypot(x, y) < 3.55), 'mark', 'flower'));
    return groups;
  }
  function clockGroups() {
    const groups = [[], [], [], []];
    groups[0].push(mark(ring(3.05, 0, 0), 'rim', 'star'));
    groups[0].push(mark(line([0, 2.55], [0, 0.2]), 'hand', 'flower'));
    groups[0].push(mark(line([0, 0], [-1.7, -0.85]), 'hand', 'flower'));
    groups[0].push(mark(ring(0.28, 0, 0), 'hub', 'pad'));
    for (let i = 0; i < 12; i++) {
      const long = i % 3 === 0;
      const inner = rotate([0, -(long ? 2.35 : 2.6)], i * tau / 12);
      const outer = rotate([0, -2.92], i * tau / 12);
      groups[0].push(mark(line(inner, outer), 'tick', 'wave'));
    }
    groups[1].push(mark(ring(2.45, 0, 0), 'ring', 'star'));
    groups[1].push(mark(ring(1.85, 0, 0), 'ring', 'wave'));
    groups[1].push(mark(line([0.2, 0.25], [0.2, 1.7]), 'hand', 'pad'));
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      const spot = rotate([0, -2.78], i * tau / 60);
      groups[1].push(mark([spot], 'tick', 'wave'));
    }
    groups[2].push(mark(ring(0.72, 4.15, 1.15), 'companion', 'star'));
    groups[2].push(mark(line([4.15, 1.7], [4.15, 1.15]), 'companion', 'flower'));
    groups[2].push(mark(line([4.15, 1.15], [3.7, 0.85]), 'companion', 'flower'));
    for (let i = 0; i < 4; i++) {
      const a = rotate([0, -0.58], i * tau / 4);
      const b = rotate([0, -0.72], i * tau / 4);
      groups[2].push(mark(line([4.15 + a[0], 1.15 + a[1]], [4.15 + b[0], 1.15 + b[1]]), 'companion', 'wave'));
    }
    groups[2].push(mark(ring(1.2, 0, 0), 'ring', 'star'));
    groups[2].push(mark(ring(0.7, 0, 0), 'ring', 'wave'));
    for (const radius of [0.95, 1.5, 2.15, 2.75]) {
      groups[3].push(mark(ring(radius, 0, 0), 'ring', radius % 0.5 < 0.2 ? 'wave' : 'star'));
    }
    for (let i = 0; i < 24; i++) {
      const turn = i * tau / 24;
      groups[3].push(mark(line(rotate([0, -0.8], turn), rotate([0, -1.08], turn)), 'tick', 'flower'));
      groups[3].push(mark(line(rotate([0, -1.35], turn), rotate([0, -1.68], turn)), 'tick', 'pad'));
      groups[3].push(mark(line(rotate([0, -2.05], turn), rotate([0, -2.35], turn)), 'tick', 'star'));
    }
    const cx = 4.35, cy = -1.55;
    groups[3].push(mark(ring(1.15, cx, cy), 'companion', 'star'));
    groups[3].push(mark(ring(0.62, cx, cy), 'companion', 'wave'));
    groups[3].push(mark(line([cx, cy + 0.9], [cx, cy]), 'companion', 'flower'));
    groups[3].push(mark(line([cx, cy], [cx - 0.7, cy - 0.35]), 'companion', 'flower'));
    for (let i = 0; i < 12; i++) {
      const inner = rotate([0, -0.95], i * tau / 12);
      const outer = rotate([0, -1.12], i * tau / 12);
      groups[3].push(mark(line([cx + inner[0], cy + inner[1]], [cx + outer[0], cy + outer[1]]), 'companion', 'wave'));
    }
    groups[3].push(mark(ring(3.28, 0, 0), 'ring', 'star'));
    groups[3].push(mark(ring(3.52, 0, 0), 'ring', 'wave'));
    groups[3].push(mark(ring(1.67, 0, 0), 'ring', 'flower'));
    groups[3].push(mark(ring(2.0, 0, 0), 'ring', 'star'));
    groups[3].push(mark(hexDots((x, y) => {
      const radius = Math.hypot(x, y);
      return radius > 0.4 && radius < 2.7;
    }), 'mark', 'pad'));
    return groups;
  }
  function junkGroups() {
    const hull = [[-3.15, 0.85], [2.7, 0.62], [1.85, 1.55], [-2.15, 1.65]];
    const sail = [[-0.55, 0.7], [-0.55, -2.55], [0.15, -2.05], [0.85, -0.85], [1.05, 0.45]];
    const foresail = [[1.25, 0.55], [1.25, -1.55], [1.9, -1.15], [2.35, 0.15]];
    const groups = [[], [], [], []];
    groups[0].push(mark(along(hull, true), 'hull', 'star'));
    groups[0].push(mark(along(sail, true), 'sail', 'wave'));
    groups[0].push(mark(along(foresail, true), 'sail', 'flower'));
    groups[0].push(mark(line([-0.55, 0.7], [-0.55, -2.9]), 'mast', 'pad'));
    groups[0].push(mark(line([-0.55, -2.9], [-1.45, -2.45]), 'pennant', 'flower'));
    for (const y of [-2.05, -1.45, -0.85, -0.25, 0.35]) {
      groups[1].push(mark(line([-0.42, y], [0.72, y + 0.12]), 'batten', 'star'));
    }
    for (const y of [-1.15, -0.45, 0.15]) groups[1].push(mark(line([1.35, y], [2.05, y + 0.08]), 'batten', 'flower'));
    groups[1].push(mark(nudge(along(sail, true), 0.28), 'sail', 'wave'));
    groups[1].push(mark(nudge(along(hull, true), -0.26), 'hull', 'star'));
    groups[1].push(mark(line([-2.4, 1.15], [-0.55, -2.2]), 'rigging', 'pad'));
    groups[1].push(mark(line([2.2, 1.05], [-0.55, -2.2]), 'rigging', 'pad'));
    const smallHull = moved(along(hull, true), 4.35, 0.15, 0.42);
    const smallSail = moved(along(sail, true), 3.55, 0.55, 0.38);
    groups[2].push(mark(smallHull, 'companion', 'star'));
    groups[2].push(mark(smallSail, 'companion', 'wave'));
    for (let i = 0; i < 17; i++) {
      const y = 1.7 + i * 0.32;
      const crest = along(Array.from({length: 34}, (_, k) => {
        const u = k / 33;
        return [-4.2 + u * 8.2, y + Math.sin(tau * u * 2 + i * 0.7) * 0.08];
      }));
      groups[i < 5 ? 2 : 3].push(mark(crest, 'wake', i % 2 ? 'pad' : 'star'));
    }
    for (const y of [-2.3, -1.7, -1.1, -0.5, 0.1]) {
      groups[3].push(mark(line([-0.35, y], [0.85, y + 0.1]), 'batten', 'wave'));
    }
    groups[3].push(mark(hexDots((x, y) => x > -0.4 && x < 0.9 && y < 0.45 && y > -2.2), 'mark', 'wave'));
    groups[3].push(mark(hexDots((x, y) => x > -2.4 && x < 1.7 && y > 0.95 && y < 1.5), 'mark', 'star'));
    return groups;
  }
  function cometGroups() {
    const tail = (y0, bend) => along([
      [2.4, y0], [-0.6, y0 + bend], [-2.6, y0 + bend * 1.4], [-4.4, y0 + bend * 1.8]
    ]);
    const groups = [[], [], [], []];
    groups[0].push(mark(ring(0.85, 2.15, -0.15), 'head', 'star'));
    groups[0].push(mark(tail(-0.7, -0.35), 'tail', 'wave'));
    groups[0].push(mark(tail(0.15, 0.15), 'tail', 'flower'));
    groups[0].push(mark(tail(0.95, 0.4), 'tail', 'pad'));
    groups[1].push(mark(ring(0.42, 2.15, -0.15), 'head', 'pad'));
    groups[1].push(mark(tail(-1.55, -0.55), 'tail', 'star'));
    groups[1].push(mark(tail(1.7, 0.5), 'tail', 'wave'));
    groups[1].push(mark(ring(0.32, -3.7, 2.15), 'companion', 'star'));
    const tones = ['wave', 'flower', 'star', 'pad'];
    for (let i = 0; i < 12; i++) {
      const y0 = -2.6 + i * 0.48;
      groups[i < 4 ? 2 : 3].push(mark(tail(y0, y0 * 0.12), 'tail', tones[i % 4]));
    }
    groups[3].push(mark(ring(1.15, 2.15, -0.15), 'head', 'star'));
    groups[3].push(mark(ring(1.7, 2.15, -0.15), 'head', 'flower'));
    for (const y0 of [-2.95, 2.85]) groups[3].push(mark(tail(y0, y0 * 0.05), 'tail', 'star'));
    groups[3].push(mark(hexDots((x, y) => Math.hypot(x - 2.15, y + 0.15) < 1.45 || (x < 1.8 && x > -4.4 && Math.abs(y) < 0.7 + (1.8 - x) * 0.42)), 'mark', 'wave'));
    return groups;
  }
  function treeGroups() {
    const groups = [[], [], [], []];
    const chevron = (base, half, rise) => along([[-half, base], [0, base - rise], [half, base]]);
    groups[0].push(mark(chevron(-0.55, 1.25, 1.15), 'tier', 'flower'));
    groups[0].push(mark(chevron(0.65, 2.35, 1.25), 'tier', 'wave'));
    groups[0].push(mark(chevron(1.95, 3.55, 1.35), 'tier', 'wave'));
    groups[0].push(mark(along([[-0.2, 1.95], [0.2, 1.95], [0.2, 2.75], [-0.2, 2.75]], true), 'trunk', 'star'));
    groups[0].push(mark(along([[0, -1.85], [-0.32, -1.45], [0, -2.2], [0.32, -1.45]], true), 'star', 'star'));
    const tones = ['flower', 'star', 'wave', 'pad'];
    let row = 0;
    for (let y = -1.15; y <= 1.75; y += 0.38) {
      const half = 0.35 + (y + 1.15) * 0.95;
      const band = row < 4 ? 1 : row < 8 ? 2 : 3;
      groups[band].push(mark(line([-half, y], [half, y]), 'branch', tones[row % 4]));
      row++;
    }
    for (const [x, y] of [[0, -0.9], [-0.55, -0.15], [0.6, 0.25], [-1.05, 0.7], [1.15, 1.05], [0, 0.55]]) {
      groups[2].push(mark(ring(0.13, x, y), 'ornament', 'star'));
    }
    const inTree = (x, y) => y > -3.05 && y < 2.65 && Math.abs(x) < Math.min(5.45, (y + 3.05) * 1.2);
    const lights = hexDots(inTree).sort((a, b) => a[1] - b[1]);
    const lightTones = ['wave', 'flower', 'star', 'pad'];
    const chunk = Math.max(1, Math.ceil(lights.length / 6));
    for (let i = 0; i < lights.length; i += chunk) {
      const band = i < chunk * 2 ? 1 : i < chunk * 4 ? 2 : 3;
      groups[band].push(mark(lights.slice(i, i + chunk), 'mark', lightTones[(i / chunk) % 4]));
    }
    groups[3].push(mark(moved(chevron(0.2, 1.15, 0.85), 4.2, -0.4), 'companion', 'wave'));
    groups[3].push(mark(along([[3.95, 1.15], [4.55, 1.15], [4.55, 1.75], [3.95, 1.75]], true), 'companion', 'pad'));
    return groups;
  }
  function lanternGroups() {
    const body = [[-2.5, -2.85], [2.5, -2.85], [2.5, -2.3], [3.35, -1.35], [3.5, 0.55], [2.6, 1.7], [1.15, 2.25], [-1.15, 2.25], [-2.6, 1.7], [-3.5, 0.55], [-3.35, -1.35], [-2.5, -2.3]];
    const groups = [[], [], [], []];
    groups[0].push(mark(along(body, true), 'body', 'flower'));
    groups[0].push(mark(along([[-0.55, 1.8], [0.55, 1.8], [0.55, 2.25], [-0.55, 2.25]], true), 'cap', 'star'));
    groups[0].push(mark(line([0, 2.25], [0, 2.85]), 'tassel', 'pad'));
    groups[0].push(mark(along([[-0.28, -2.7], [0.28, -2.7], [0, -3.25]], true), 'tassel', 'star'));
    for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) groups[1].push(mark(line([x, -2.3], [x * 0.7, 1.6]), 'rib', 'wave'));
    for (const y of [-2.0, -1.0, 0.05, 1.05]) groups[1].push(mark(line([-2.5, y], [2.5, y]), 'band', 'star'));
    groups[2].push(mark(moved(along(body, true), 0, 0, 0.62), 'companion', 'pad'));
    for (const x of [-1.7, -0.85, 0.85, 1.7]) groups[2].push(mark(line([x, -2.0], [x * 0.75, 1.4]), 'rib', 'flower'));
    for (const y of [-1.55, -0.45, 0.55, 1.45]) groups[3].push(mark(line([-2.15, y], [2.15, y]), 'band', 'pad'));
    for (const line of ruled((x, y) => Math.abs(x) < 2.15 && y > -2.15 && y < 1.45, 0.38, 'v')) {
      groups[3].push(mark(line, 'rib', 'wave'));
    }
    const panels = hexDots((x, y) => Math.abs(x) < 3.45 && y > -3.05 && y < 2.35).sort((a, b) => a[1] - b[1]);
    const panelTones = ['wave', 'pad', 'flower', 'star'];
    const panelChunk = Math.max(1, Math.ceil(panels.length / 6));
    for (let i = 0; i < panels.length; i += panelChunk) {
      groups[3].push(mark(panels.slice(i, i + panelChunk), 'mark', panelTones[(i / panelChunk) % 4]));
    }
    groups[3].push(mark(moved(along(body, true), 4.35, 0.35, 0.38), 'companion', 'flower'));
    groups[3].push(mark(line([4.35, 1.15], [4.35, 1.55]), 'companion', 'star'));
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
      credit: 'Map © OpenStreetMap contributors and Hong Kong Lands Department. Aerial Photograph from Lands Department.',
      feeLine: (row) => `Client fee is HK$1,600 × ${row.formations} formations + HK$5 × ${row.drones} drones.`,
      costLine: (row) => `Operating cost is HK$100 to open the site, HK$3 × ${row.drones} drones, HK$100 × ${row.formations} formations, and HK$1 × ${row.drones} × ${row.formations} to place every drone in every picture.`,
      lamps: (facts) => `At this fleet the snowflake hub has ${facts.hub} lamps and each arm ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax}. Side branches, inner marks and a smaller flake use ${facts.extra} lamps. The clock rim has ${facts.rim} lamps; the hands, ticks, inner rings and a smaller clock use ${facts.clockExtra}. Fewer drones leave those inner marks out, so the pictures stay simpler. The wave, junk and lantern stay easier to read.`,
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
      credit: '地圖 © OpenStreetMap 貢獻者及香港地政總署。地政總署提供航攝照片。',
      feeLine: (row) => `演出費為每個圖案 HK$1,600，另加每架無人機 HK$5。這次是 ${row.formations} 個圖案、${row.drones} 架。`,
      costLine: (row) => `營運成本包括場地 HK$100、每架無人機 HK$3、每個圖案彩排 HK$100，以及每架無人機在每個圖案的定位 HK$1。`,
      lamps: (facts) => `以這個機隊，雪花中心有 ${facts.hub} 盞燈，每條主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盞。側枝、內裡的點和旁邊的小雪花共用 ${facts.extra} 盞。時鐘外圈有 ${facts.rim} 盞；指針、刻度、內圈和旁邊的小時鐘共用 ${facts.clockExtra} 盞。無人機較少就省去這些內裡的點，圖案便較簡單。波浪、帆船和燈籠仍然較易辨認。`,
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
      credit: '地图 © OpenStreetMap 贡献者及香港地政总署。地政总署提供航摄照片。',
      feeLine: (row) => `演出费为每个图案 HK$1,600，另加每架无人机 HK$5。这次是 ${row.formations} 个图案、${row.drones} 架。`,
      costLine: (row) => `营运成本包括场地 HK$100、每架无人机 HK$3、每个图案排练 HK$100，以及每架无人机在每个图案的定位 HK$1。`,
      lamps: (facts) => `以这个机队，雪花中心有 ${facts.hub} 盏灯，每条主臂 ${facts.stemMin === facts.stemMax ? facts.stemMin : facts.stemMin + '–' + facts.stemMax} 盏。侧枝、内部的点和旁边的小雪花共用 ${facts.extra} 盏。时钟外圈有 ${facts.rim} 盏；指针、刻度、内圈和旁边的小时钟共用 ${facts.clockExtra} 盏。无人机较少就省去这些内部的点，图案便较简单。波浪、帆船和灯笼仍然较易辨认。`,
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
      `<button type="button" data-fleet="${count}" aria-pressed="false"><strong>${count.toLocaleString('en-HK')}</strong><span></span></button>`).join('');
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
