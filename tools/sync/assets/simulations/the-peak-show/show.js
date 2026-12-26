/* Fleet and formation exercise on Repulse Bay beach.
   Pictures use the harbour light show's shapes. Lamp counts follow the fleet. */
const PeakShow = (() => {
  'use strict';
  const quote = typeof module === 'undefined' ? KowloonParkEconomics.quote : require('./economics.js').quote;
  const feature = typeof module === 'undefined' ? MoonlitBay : require('./long-show.js');
  const fleets = [400, 800, 1200];
  const programmes = {
    short: ['wave', 'junk', 'lantern'],
    standard: ['wave', 'junk', 'snowflake', 'comet', 'tree'],
    long: feature.shapes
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
    // Fan each new pair of streamers out from the illuminated edge of the head.
    const groups = [[], [], []];
    groups[0].push(mark(ring(.78, 2.05, -.1), 'head', 'star'));
    groups[1].push(mark(ring(.4, 2.05, -.1), 'head', 'pad'));
    function streamer(layer, offset, tone) {
      const start = offset * .23;
      const x = 2.05 - Math.sqrt(.78 ** 2 - start ** 2);
      const path = [[x, start - .1], [-.4, offset * .42 - .1], [-2.4, offset * .73], [-4.2, offset]];
      groups[layer].push(mark(along(path), 'tail', tone));
    }
    streamer(0, 0, 'flower');
    for (const side of [-1, 1]) {
      streamer(0, side * 1.25, 'wave');
      streamer(1, side * 2.45, 'star');
      streamer(2, side * .62, 'pad');
      streamer(2, side * 1.85, 'flower');
      streamer(2, side * 2.98, 'wave');
    }
    return groups;
  }
  function treeGroups() {
    const groups = [[], [], []];
    const chevron = (base, half, rise) => along([[-half, base], [0, base - rise], [half, base]]);
    groups[0].push(mark(chevron(-0.7, 1.15, 1.05), 'tier', 'flower'));
    groups[0].push(mark(chevron(0.45, 2.15, 1.15), 'tier', 'wave'));
    groups[0].push(mark(chevron(1.7, 3.15, 1.25), 'tier', 'wave'));
    groups[0].push(mark(along([[-0.18, 1.7], [0.18, 1.7], [0.18, 2.55], [-0.18, 2.55]], true), 'trunk', 'star'));
    groups[0].push(mark(along([[0, -2.15], [-0.3, -1.75], [0, -2.5], [0.3, -1.75]], true), 'star', 'star'));
    for (const [base, width, rise] of [[-.4, 1.04, .87], [.77, 2.05, 1.04], [2.02, 3.05, 1.15]]) {
      groups[1].push(mark(chevron(base, width, rise), 'branch', 'pad'));
    }
    for (const [x, y] of [[0, -.85], [-.55, -.1], [.6, .25], [-1, .7], [1.05, 1.05], [-1.8, 1.45], [1.8, 1.45], [0, 1.55], [-2.4, 1.85], [2.4, 1.85]]) {
      groups[2].push(mark(ring(.15, x, y), 'ornament', 'star'));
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
    if (forms.length === feature.shapes.length && forms.every((form, i) => form === feature.shapes[i])) {
      return {cues: feature.cues, end: feature.end};
    }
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
    const progress = clamp((seconds - fromTime) / (toTime - fromTime), 0, 1);
    const mix = smooth(progress);
    return {from, to, mix, progress, form: mix < .5 ? from : to};
  }
  // Index the expanding pictures once. Routes connect nearby lamps first. Where
  // outlines have different lamp counts, neighbours part or meet at the same point.
  const routes = new Map();
  function routeBetween(from, to) {
    const key = from + '>' + to;
    if (routes.has(key)) return routes.get(key);
    const a = pictures.get(from), b = pictures.get(to);
    const forward = a.length <= b.length;
    const small = forward ? a : b, large = forward ? b : a;
    const owner = new Int16Array(large.length).fill(-1);
    function nearest(point, candidates, unusedOnly) {
      let best = -1, distance = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        if (unusedOnly && owner[i] !== -1) continue;
        const dx = point[0] - candidates[i][0], dy = point[1] - candidates[i][1];
        const d = dx * dx + dy * dy;
        if (d < distance) { best = i; distance = d; }
      }
      return best;
    }
    small.forEach((point, i) => { owner[nearest(point, large, true)] = i; });
    const pairs = large.map((point, i) => {
      const j = owner[i] === -1 ? nearest(point, small, false) : owner[i];
      return forward ? [j, i] : [i, j];
    });
    routes.set(key, pairs);
    return pairs;
  }
  const swatches = {wave: [28, 158, 231], flower: [244, 99, 145], star: [251, 171, 55], pad: [82, 212, 178]};
  const highlights = {wave: [165, 254, 244], flower: [255, 217, 167], star: [255, 245, 204], pad: [211, 255, 238]};
  function blendInk(a, b, t) {
    // A finite palette also bounds the renderer's cached lamp materials on replay.
    return '#' + a.map((v, i) => Math.round((v + (b[i] - v) * t) / 17).toString(16).repeat(2)).join('');
  }
  const inks = Object.fromEntries(Object.keys(swatches).map(tone => [tone,
    Array.from({length: 17}, (_, i) => blendInk(swatches[tone], highlights[tone], i / 16))]));
  function pictureAt(shape, layers, beat, seconds, count) {
    const key = shape + '/' + layers, base = posed(shape, layers);
    const roles = roleCache.get(key), tones = colourCache.get(key), colours = [];
    const wind = Math.sin(seconds * 2);
    const lights = base.map(([x, y], i) => {
      const role = roles[i], h = y + .45;
      let u = x, v = y, band = x * .85;
      switch (shape) {
        case 'wave': {
          const phase = tau * x - seconds * 2.8;
          v += .041 * Math.sin(phase);
          // A travelling crest brightens as it rises, fading before the morph.
          if (beat > 0 && beat < 1) {
            const swell = Math.sin(Math.PI * beat) ** 2;
            u += .018 * swell * Math.cos(phase);
            band += swell * (.15 * x + .25 + seconds * (.45 - 2.8 / tau));
          }
          break;
        }
        case 'junk': {
          const rocking = .045 * wind;
          [u, v] = rotate([x, h], rocking);
          v -= .45;
          // Let the wind cross both sails during the hold. Ease back to the
          // original outline before the next formation starts.
          if ((role === 'sail' || role === 'batten') && beat > 0 && beat < 1) {
            const gust = Math.sin(Math.PI * beat) ** 2;
            const height = clamp(-h / (x > .28 ? .34 : .5), 0, 1);
            const belly = Math.sin(Math.PI * height) * smooth(Math.abs(x + .55 * .205) / .14);
            const ripple = Math.sin(seconds * 5 - x * 8 + height * 3);
            u += gust * belly * (.021 + .012 * ripple);
            band += gust * (.42 * height + .12 * ripple);
          }
          if (role === 'pennant') v += .022 * Math.sin(seconds * 4 - x * 10);
          break;
        }
        case 'comet':
          u += .04 * Math.sin(seconds * 1.1);
          // The head climbs first. The streamers follow in a delayed arc.
          if (beat > 0 && beat < 1) {
            const trail = role === 'tail' ? clamp((.26 - x) / 1.12, 0, 1) : 0;
            const arcBeat = beat - .55 * trail * beat * (1 - beat);
            const rise = Math.sin(Math.PI * arcBeat) ** 2;
            u += .032 * rise;
            v -= .058 * rise;
          }
          if (role === 'tail') {
            v += .052 * Math.max(0, .3 - x) * Math.sin(seconds * 3 + x * 7);
            band = -x * 1.3;
          }
          break;
        case 'snowflake': {
          const companion = role === 'mark' || role === 'detail';
          const cx = companion ? 2.62 * .205 : 0, cy = companion ? -.2 * .205 : 0;
          [u, v] = rotate([x - cx, h - cy], companion ? .42 * wind : .065 * wind);
          u += cx; v += cy - .45;
          band = Math.hypot(x - cx, h - cy) * 1.7;
          break;
        }
        case 'clock':
          if (role === 'hand') {
            // Rotate in face coordinates before applying the screen's aspect correction.
            const angle = beat * (count === 1200 ? tau / 6 : count === 800 ? tau / 12 : tau / 24);
            [u, v] = rotate([x, h / 1.86], angle);
            v = v * 1.86 - .45;
          }
          band = Math.atan2(x, -h / 1.86) / tau;
          break;
        case 'tree':
          if (role === 'star' || role === 'ornament') u += .015 * wind;
          band = h * 1.4;
          break;
        case 'lantern':
          if (role === 'tassel' && h > 0) u += .07 * wind * Math.max(0, h - .45) / .14;
          // Swing around the hanging loop, keeping the ribs and cap together.
          if (beat > 0 && beat < 1) {
            const sway = .055 * Math.sin(tau * beat) * Math.sin(Math.PI * beat);
            [u, v] = rotate([u, v + 1.07525], sway);
            v -= 1.07525;
          }
          band = x * .8 + h * .25;
          break;
      }
      const crest = (.5 + .5 * Math.cos(tau * (band - seconds * .45))) ** 3;
      colours.push(inks[tones[i]][Math.round(crest * 16)]);
      return [clamp(u, -1.19, 1.19), clamp(v, -1.19, 1.19)];
    });
    return {key, lights, colours};
  }
  function rgb(hex) {
    return [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
  }
  function morph(a, b, mix) {
    const lights = [], colours = [];
    for (const [i, j] of routeBetween(a.key, b.key)) {
      const [x, y] = a.lights[i], [tx, ty] = b.lights[j];
      const dx = tx - x, dy = ty - y;
      const delay = .16 * clamp(.5 + x * .4, 0, 1);
      const t = smooth((mix - delay) / .84);
      const bend = .32 * Math.sin(Math.PI * t);
      lights.push([clamp(x + dx * t + dy * bend, -1.19, 1.19),
        clamp(y + dy * t - dx * bend - .07 * Math.sin(Math.PI * t) * Math.min(1, Math.hypot(dx, dy)), -1.19, 1.19)]);
      const start = a.colours[i], finish = b.colours[j];
      if (t === 0 || t === 1) colours.push(t === 0 ? start : finish);
      else {
        colours.push(blendInk(rgb(start), rgb(finish), t));
      }
    }
    return {lights, colours};
  }
  const padOrders = new Map();
  function padPicture(picture, progress) {
    // Keep the same partner on the beach for an entire cue, even as the picture moves.
    if (!padOrders.has(picture.key)) {
      const base = pictures.get(picture.key);
      const order = base.map((_, i) => i).sort((i, j) => base[i][0] - base[j][0] || base[i][1] - base[j][1]);
      padOrders.set(picture.key, order);
    }
    const order = padOrders.get(picture.key);
    const lights = order.map(i => picture.lights[i]);
    const lifts = order.map((_, i) => smooth((progress - .32 * i / (order.length - 1)) / .68));
    const colours = order.map((i, rank) => blendInk([255, 198, 119], rgb(picture.colours[i]), lifts[rank]));
    return {lights, lifts, colours};
  }
  function frame(count, cues, seconds) {
    if (cues.at(-1)[0] === feature.end) return feature.frame(count, seconds);
    const end = cues.at(-1)[0], time = clamp(seconds || 0, 0, end);
    const cue = cueAt(cues, time), layers = layersFor(count);
    if (cue.from === 'pad' || cue.to === 'pad') {
      const launch = cue.from === 'pad', form = launch ? cue.to : cue.from;
      const lift = launch ? cue.mix : 1 - cue.mix;
      const picture = pictureAt(form, launch ? 1 : layers, launch ? 0 : 1, time, count);
      let phase = launch ? 'lifting' : 'landing';
      if (time === 0) phase = 'ready';
      else if (time === end) phase = 'completed';
      else if (lift === 1) phase = form;
      const progress = launch ? cue.progress : 1 - cue.progress;
      return {...padPicture(picture, progress), form: cue.form, phase, cue, lift};
    }
    let picture;
    if (cue.from !== cue.to) {
      const a = pictureAt(cue.from, layers, 1, time, count);
      const b = pictureAt(cue.to, 1, 0, time, count);
      picture = morph(a, b, cue.progress);
    } else {
      const layer = 1 + Math.min(layers - 1, Math.floor(cue.mix * layers));
      picture = pictureAt(cue.form, layer, cue.mix, time, count);
      if (layer > 1) {
        // New details unfold from the preceding outline without moving its anchors.
        const enter = smooth((cue.mix * layers - (layer - 1)) / .38);
        if (enter < 1) {
          const previous = pictureAt(cue.form, layer - 1, cue.mix, time, count);
          picture = morph(previous, picture, enter);
        }
      }
    }
    return {...picture, form: cue.form, phase: cue.form, cue, lift: 1};
  }
  function holdOf(cues, shape) {
    const index = cues.findIndex(([, form], i) => form === shape && cues[i - 1] && cues[i - 1][1] === shape);
    return index >= 0 ? (cues[index - 1][0] + cues[index][0]) / 2 : 0;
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
      feature: 'Moonlit Bay', preview: 'Preview', jump: 'Jump to a scene',
      scenes: ['Moonrise', 'Red sails', 'Comet trails', 'Ice crystals', 'Midnight', 'Winter lights', 'Lantern festival'],
      featureNote: 'Each drone has its own light. Larger fleets add sail battens, comet trails and floating lanterns. Previewing or replaying the show leaves your budget unchanged.',
      formations: n => n + (n === 1 ? ' formation' : ' formations'),
      drones: 'drones',
      shapes: {
        wave: 'Wave', junk: 'Junk', comet: 'Comet', snowflake: 'Snowflake',
        clock: 'Clock', tree: 'Tree', lantern: 'Lantern'
      },
      ready: 'Fleet on standby', lifting: 'Lift-off', landing: 'Landing', completed: 'Show complete',
      loading: 'Loading the 3D view of Repulse Bay…', retry: 'Reload 3D view',
      amount: 'These rates are classroom assumptions, not real prices.',
      watch: 'Watch the show', again: 'Watch again', pause: 'Pause', resume: 'Resume',
      skip: 'Skip to result', endPreview: 'End preview', seek: 'Show time',
      mapTitle: 'Repulse Bay beach on the classroom map',
      openMap: 'Open Repulse Bay on the full map',
      camera: 'Viewpoint',
      cinema: ['Map', 'Follow', 'Beach spectator'],
      free: 'Free view',
      orbit: 'Orbit', pan: 'Pan', reset: 'Recenter show', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
      moveHint: 'Drag to orbit. Scroll or pinch to zoom.',
      views: {
        lookup: 'Look up',
        show: 'Show view',
        beach: 'Repulse Bay',
        bay: 'The bay'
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
      goal: 'Finish every round with at least HK$0.', ratingQuestion: 'Compare fleets for this round',
      fleetHeadings: ['Drones', 'Cover cost', 'Keep HK$0+'],
      ratingHint: (rating, chance) => `This fleet needs ${rating} stars to cover costs (${chance}% chance). The last column shows the chance of ending this round with at least HK$0, including your current budget.`,
      reviewAmounts: ['Payment', 'Cost', 'Profit', 'Loss'],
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
      feature: '月映淺水灣', preview: '預覽', jump: '跳至場景',
      scenes: ['海上月升', '紅帆出海', '彗星劃空', '冰晶飛舞', '午夜鐘聲', '冬夜燈樹', '花燈盛會'],
      featureNote: '每架無人機各有一盞燈。機隊越大，帆骨、彗星光尾和花燈就越多。預覽或重播不會改變預算。',
      formations: n => n + ' 個圖案',
      drones: '架無人機',
      shapes: {
        wave: '波浪', junk: '中式帆船', comet: '彗星', snowflake: '雪花',
        clock: '時鐘', tree: '聖誕樹', lantern: '燈籠'
      },
      ready: '機隊候命', lifting: '起飛', landing: '降落', completed: '演出完成',
      loading: '正在載入淺水灣 3D 景觀…', retry: '重新載入 3D 景觀',
      amount: '以下收費規則是課堂假設，不是實際收費。',
      watch: '觀看演出', again: '再看一次', pause: '暫停', resume: '繼續',
      skip: '跳到結果', endPreview: '結束預覽', seek: '演出時間',
      mapTitle: '課堂地圖上的淺水灣沙灘',
      openMap: '在完整地圖開啟淺水灣',
      camera: '觀賞位置',
      cinema: ['地圖', '跟隨', '沙灘觀眾視角'],
      free: '自由視角',
      orbit: '環繞', pan: '平移', reset: '返回演出視角', zoomIn: '放大', zoomOut: '縮小',
      moveHint: '拖曳可環繞，滾動或雙指開合可縮放。',
      views: {
        lookup: '向上望',
        show: '演出視角',
        beach: '淺水灣',
        bay: '淺水灣海面'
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
      goal: '每輪結束時，預算都要保持在零或以上。', ratingQuestion: '比較本輪各機隊的回本機會',
      fleetHeadings: ['架數', '回本機會', '預算不低於零'],
      ratingHint: (rating, chance) => `這支機隊至少要獲得 ${rating} 星才可回本，機會為 ${chance}%。最右欄顯示計入現有預算後，本輪結束時餘額不低於零的機會。`,
      reviewAmounts: ['實收', '成本', '盈利', '虧損'],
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
      feature: '月映浅水湾', preview: '预览', jump: '跳至场景',
      scenes: ['海上月升', '红帆出海', '彗星划空', '冰晶飞舞', '午夜钟声', '冬夜灯树', '花灯盛会'],
      featureNote: '每架无人机各有一盏灯。机队越大，帆骨、彗星光尾和花灯就越多。预览或重播不会改变预算。',
      formations: n => n + ' 个图案',
      drones: '架无人机',
      shapes: {
        wave: '波浪', junk: '中式帆船', comet: '彗星', snowflake: '雪花',
        clock: '时钟', tree: '圣诞树', lantern: '灯笼'
      },
      ready: '机队待命', lifting: '起飞', landing: '降落', completed: '演出完成',
      loading: '正在加载浅水湾 3D 景观…', retry: '重新加载 3D 景观',
      amount: '以下收费规则是课堂假设，不是实际收费。',
      watch: '观看演出', again: '再看一次', pause: '暂停', resume: '继续',
      skip: '跳到结果', endPreview: '结束预览', seek: '演出时间',
      mapTitle: '课堂地图上的浅水湾沙滩',
      openMap: '在完整地图打开浅水湾',
      camera: '观看位置',
      cinema: ['地图', '跟随', '沙滩观众视角'],
      free: '自由视角',
      orbit: '环绕', pan: '平移', reset: '返回演出视角', zoomIn: '放大', zoomOut: '缩小',
      moveHint: '拖动可环绕，滚动或双指开合可缩放。',
      views: {
        lookup: '向上望',
        show: '演出视角',
        beach: '浅水湾',
        bay: '浅水湾海面'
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
      goal: '每轮结束时，预算都要保持在零或以上。', ratingQuestion: '比较本轮各机队的回本概率',
      fleetHeadings: ['架数', '回本概率', '预算不低于零'],
      ratingHint: (rating, chance) => `这支机队至少要获得 ${rating} 星才能回本，概率为 ${chance}%。最右栏显示计入现有预算后，本轮结束时余额不低于零的概率。`,
      reviewAmounts: ['实收', '成本', '盈利', '亏损'],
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
  function fleetOutlook(budget, formations, drones) {
    const {cost, fee} = quote(formations, drones);
    let rating = 0, cover = 0, survive = 0;
    reviewTenths[drones].forEach((tickets, i) => {
      const net = scaledPayment(fee, i + 1) - cost;
      if (net >= 0) {
        if (!rating) rating = i + 1;
        cover += tickets * 10;
      }
      if (budget + net >= 0) survive += tickets * 10;
    });
    return {rating, cover, survive};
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
    const askedFleet = Number(params.get('fleet') || host.dataset.fleet);
    let fleet = fleets.includes(askedFleet) ? askedFleet : 800;
    const requestedProgramme = params.get('programme') || host.dataset.programme;
    let programme = programmeOrder.includes(requestedProgramme) ? requestedProgramme : 'standard';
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
      <details class="budget-note rating-help" hidden><summary></summary><p></p><table style="width:100%;text-align:center;font-variant-numeric:tabular-nums"></table></details>
      <button type="button" class="watch" data-action="watch"></button>
      <p class="amount-note"></p>
      <div class="rate-rules"><p class="fee-rule"></p><p class="cost-rule"></p><p class="payment-rule"></p></div>
      <div class="run-actions" hidden><button type="button" data-action="next" hidden></button><button type="button" data-action="restart" hidden></button></div>
      <div class="review" hidden><p class="review-title"></p><p class="review-line"><span class="review-stars" aria-hidden="true"></span><span class="review-score"></span></p><p class="review-note round-result"></p><p class="review-note review-disclaimer"></p></div>
      <div class="expert-detail"></div>
      </section><section class="stage-card" aria-labelledby="park-show-title">
      <div class="show-tools"><div class="camera-tools cinema" hidden></div>
      <button type="button" class="expand-show" aria-pressed="false"></button></div>
      <div class="viewpoint-switch" role="group" aria-labelledby="peak-viewpoint-label">
      <span id="peak-viewpoint-label"></span><div class="viewpoint-buttons"></div>
      <select class="viewpoint-select" aria-labelledby="peak-viewpoint-label"></select>
      <div class="camera-tools"></div><p class="move-hint"></p></div>
      <div class="stage-frame"><div class="park-viewport"><iframe class="park-map" title=""></iframe></div>
      <div class="stage-loading" role="status"><span></span><button type="button" data-action="reload" hidden></button></div>
      <span class="stage-phase" role="status"></span><span class="stage-view"></span></div>
      <div class="show-footer"><div class="feature-bar" hidden><strong></strong><select class="chapter"></select>
      <span class="elapsed"></span><button type="button" data-action="preview"></button></div>
      <div class="playback"></div>
      <p class="stage-credit"></p></div></section></div>`;
    const map = $('.park-map');
    const featureBar = $('.feature-bar'), chapter = $('.chapter'), elapsed = $('.elapsed');
    const preview = $('[data-action="preview"]');
    const stamp = value => Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0');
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
    const viewOrder = ['lookup', 'show', 'beach', 'bay'];
    let viewpoint = 'lookup', freeView = false, dragMode = 'orbit';
    const frameOrigin = location.protocol === 'file:' || location.origin === 'null' ? '*' : location.origin;
    const stage = $('.stage-card'), expand = $('.expand-show');
    const panel = $('.choice-panel');
    const fullLabels = {
      en: ['Full screen', 'Exit full screen'],
      'zh-HK': ['全螢幕', '退出全螢幕'],
      'zh-CN': ['全屏', '退出全屏']
    };
    let idleTimer, fallback = false, wantsFull = false;
    function sendClean() {
      map.contentWindow?.postMessage({type: 'harbour-clean', idle: stage.classList.contains('idle'),
        expert: document.documentElement.dataset.detail === 'expert'}, frameOrigin);
    }
    function wake() {
      clearTimeout(idleTimer);
      if (stage.classList.contains('idle')) {
        stage.classList.remove('idle');
        sendClean();
      }
      if (playing && stageReady) idleTimer = setTimeout(() => {
        if (!playing) return;
        stage.classList.add('idle');
        sendClean();
      }, 3000);
    }
    function updateFull() {
      const full = fallback || document.fullscreenElement === stage;
      const label = (fullLabels[language.value] || fullLabels.en)[Number(full)];
      expand.title = label;
      expand.setAttribute('aria-label', label);
      expand.setAttribute('aria-pressed', String(full));
      expand.textContent = full ? '⤢' : '⛶';
      stage.classList.toggle('expanded', full);
      document.body.classList.toggle('peak-expanded', fallback);
      panel.inert = fallback;
      const header = document.querySelector('header');
      if (header) header.inert = fallback;
    }
    function leaveFull() {
      wantsFull = false;
      if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
      fallback = false;
      updateFull();
      wake();
    }
    expand.addEventListener('click', () => {
      if (fallback || document.fullscreenElement === stage) return leaveFull();
      // Some embedded browsers leave the native request pending indefinitely.
      wantsFull = fallback = true;
      try { stage.requestFullscreen?.().catch(() => {}); } catch { /* keep the in-page view */ }
      updateFull();
      wake();
      expand.focus({preventScroll: true});
    });
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === stage && !wantsFull) return leaveFull();
      fallback = false;
      wantsFull = document.fullscreenElement === stage;
      updateFull();
      wake();
    });
    document.addEventListener('keydown', e => {
      wake();
      if (fallback && e.key === 'Escape') leaveFull();
      if (e.key === ' ' && playing && e.target === document.body) {
        e.preventDefault();
        $('[data-action="toggle"]').click();
      }
    });
    for (const name of ['pointermove', 'pointerdown', 'focusin'])
      document.addEventListener(name, wake, {passive: true});

    map.addEventListener('load', sendClean);
    const embeddedMap = document.getElementById('repulse-stage');
    const viewRow = $('.viewpoint-buttons');
    const viewSelect = $('.viewpoint-select');
    viewRow.innerHTML = viewOrder.map(key =>
      `<button type="button" data-peak-view="${key}" aria-pressed="false"></button>`).join('');
    const modes = ['map', 'follow', 'spectator'];
    const cinemaRow = $('.cinema');
    cinemaRow.innerHTML = modes.map(key =>
      `<button type="button" data-cinema="${key}"></button>`).join('');
    let cinema = null, cinemaView = 'map';
    // A file opened directly can have an opaque origin, even for sibling files.
    const fileCinema = {
      setMode(mode) {
        map.contentWindow.postMessage({type: 'harbour-cinema-select', mode}, '*');
      },
      getMode() { return cinemaView; }
    };
    function applyCinema(key) {
      cinemaView = key;
      if (!cinema) return;
      try {
        cinema.setMode(key);
        if (key === 'map') cinemaView = cinema.getMode();
      } catch {
        cinema = null;
      }
    }
    function cameraCommand(command) {
      const message = {type: 'peak-show-camera', command};
      if (command === 'preset' || command === 'reset') message.viewpoint = command === 'reset' ? 'show' : viewpoint;
      if (map.contentWindow) map.contentWindow.postMessage(message, frameOrigin);
    }
    function describeView() {
      const w = words();
      cinemaRow.hidden = !cinema;
      modes.forEach((key, i) => {
        const button = cinemaRow.children[i];
        button.textContent = w.cinema[i];
        button.setAttribute('aria-pressed', String(key === cinemaView));
      });
      const cinematic = cinema && cinemaView !== 'map';
      $('.viewpoint-switch').hidden = !!cinematic;
      const name = cinematic ? w.cinema[modes.indexOf(cinemaView)] : freeView ? w.free : w.views[viewpoint];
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
      $('.viewpoint-switch .camera-tools').innerHTML = ['orbit', 'pan'].map(mode =>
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
      applyCinema('map');
      if (cinema) selectView('bay');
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
      leaveFull();
      render();
      draw();
      if (charged) {
        const result = $('.review');
        result.tabIndex = -1;
        result.focus({preventScroll: true});
        result.scrollIntoView({block: 'nearest'});
      }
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
          + "if(event.source!==window.parent)return;var data=event.data;if(!data||data.type!=='peak-show'||!Array.isArray(data.lights))return;"
          + "if(HarbourStudies.setPerformanceFrame({place:'peak',tone:data.tone,fog:0,lights:data.lights,colours:data.colours,origin:[-900,22052],bearing:175,flat:true,lift:data.lift,lifts:data.lifts,depths:data.depths})){"
          + "var scene=document.getElementById('scene');if(scene)scene.dispatchEvent(new Event('scenerychange'));"
          + "}});";
        doc.documentElement.appendChild(bridge);
      }
      return scene.dataset.orbit === 'true';
    }
    let posted = '', stageReady = false, pollTimer, retryTimer;
    const loading = $('.stage-loading'), retry = $('[data-action="reload"]');
    // Scenery images can finish long after the 3D stage is usable.
    let attachedDocument = null, earlyTimer, loadGeneration = 0;
    async function loadMap() {
      const generation = ++loadGeneration;
      const previous = map.contentDocument;
      clearInterval(earlyTimer);
      lastTick = null;
      earlyTimer = setInterval(() => {
        const doc = map.contentDocument;
        if (!doc || doc === previous || doc.readyState === 'loading') return;
        if (doc.getElementById('scene')?.dataset.orbit === 'true' &&
            map.contentWindow.HarbourCinema) attachMap();
      }, 200);
      clearInterval(pollTimer);
      clearTimeout(retryTimer);
      stageReady = false;
      cinema = null;
      loading.hidden = false;
      retry.hidden = true;
      retryTimer = setTimeout(() => { clearInterval(earlyTimer); retry.hidden = false; }, 20000);
      if (!embeddedMap) {
        map.src = mapAddress();
        return;
      }
      // Decode after the controls are usable. Only the map lives inside the compressed block.
      try {
        const encoded = embeddedMap.textContent;
        const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(encoded)
          : Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        const html = await new Response(stream).text();
        if (generation === loadGeneration) map.srcdoc = html;
      } catch {
        if (generation !== loadGeneration) return;
        clearInterval(earlyTimer);
        retry.hidden = false;
      }
    }
    map.addEventListener('load', attachMap);
    function attachMap() {
      clearInterval(earlyTimer);
      if (location.protocol === 'file:' && !embeddedMap && !map.contentDocument) {
        return;
      }
      if (!map.contentDocument?.getElementById('scene') || attachedDocument === map.contentDocument) return;
      attachedDocument = map.contentDocument;
      clearInterval(pollTimer);
      posted = '';
      stageReady = false;
      let asked3d = 0;
      pollTimer = setInterval(() => {
        const ready = prepareMap();
        if (ready) {
          clearInterval(pollTimer);
          clearTimeout(retryTimer);
          loading.hidden = true;
          stageReady = true;
          sendClean();
          wake();
          cinema = map.contentWindow.HarbourCinema;
          applyCinema(cinemaView);
          if (cinema && seconds == null && cinemaView === 'map') viewpoint = 'bay';
          if (cinemaView === 'map' || !cinema) cameraCommand('preset');
          describeView();
          lastTick = null;
        }
        const scene = map.contentDocument && map.contentDocument.getElementById('scene');
        if (scene && scene.dataset.orbit !== 'true' && asked3d < 3) {
          asked3d++;
          map.contentDocument.getElementById('view-3d')?.click();
        }
        draw();
      }, 250);
    }
    function draw() {
      const poster = programme === 'long' && seconds == null;
      const view = frame(fleet, cues, poster ? holdOf(cues, 'junk') : seconds);
      const signature = fleet + ':' + programme + ':' + seconds;
      if (signature !== posted && map.contentWindow &&
          (cinema === fileCinema ? stageReady : map.contentDocument?.getElementById('peak-show-bridge'))) {
        posted = signature;
        map.contentWindow.postMessage({
          type: 'peak-show',
          tone: tones[view.form] || 'star',
          lights: view.lights,
          colours: view.colours,
            depths: view.depths,
          lift: view.lift,
          lifts: view.lifts
        }, frameOrigin);
      }
      const w = words();
      let label = w[view.phase] || w.shapes[view.phase] || w.ready;
      {
        const index = programmes[programme].indexOf(view.phase);
        if (programme === 'long' && index >= 0) label = w.scenes[index];
        if (poster) label = w.feature;
        const stampText = stamp(seconds || 0) + ' / ' + stamp(end);
        if (elapsed.textContent !== stampText) elapsed.textContent = stampText;
        const current = poster ? '' : index < 0 ? '' : view.phase;
        if (chapter.value !== current) chapter.value = current;
      }
      if ($('.stage-phase').textContent !== label) $('.stage-phase').textContent = label;
      const seek = $('[data-scrub]');
      if (seek && (playing || document.activeElement !== seek)) seek.value = seconds || 0;
    }
    function stop() {
      playing = false;
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastTick = null;
    }
    function tick(now) {
      if (!playing) return;
      if (!stageReady) { frameId = requestAnimationFrame(tick); return; }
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
    function start(fresh = false) {
      if (!charged && !revealed) return;
      stop();
      if (seconds == null || seconds >= end) { seconds = 0; fresh = true; }
      if (!reduced && fresh && !params.has('basic')) applyCinema('spectator');
      if (reduced) {
        const finale = programmes[programme].at(-1);
        seconds = holdOf(cues, finale);
        revealReview();
        return;
      }
      revealed = true;
      playing = true;
      render();
      $('[data-action="toggle"]').focus({preventScroll: true});
      stage.scrollIntoView({block: 'nearest'});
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
    function render(keepTimeline = false) {
      host.classList.toggle('running', playing);
      updateFull();
      wake();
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
      $('.budget-note').textContent = mode && !finishedRun ? w.goal : w.budgetNote;
      const outcome = $('.outcome');
      outcome.hidden = !finishedRun;
      outcome.textContent = finishedRun ? (budget < 0 ? w.failed : w.survived) : '';
      const isLong = programme === 'long';
      $('.shape-line').textContent = isLong ? w.scenes.join(' · ')
        : programmes[programme].map(shape => w.shapes[shape]).join(' · ');
      featureBar.hidden = false;
      {
        featureBar.querySelector('strong').textContent = isLong ? w.feature : w[programme];
        chapter.setAttribute('aria-label', w.jump);
        const menuKey = language.value + '/' + programme;
        if (chapter.dataset.menu !== menuKey) {
          chapter.dataset.menu = menuKey;
          chapter.replaceChildren(new Option(w.jump, ''));
          chapter.options[0].disabled = true;
          programmes[programme].forEach((shape, i) => {
            const title = isLong ? w.scenes[i] : w.shapes[shape];
            chapter.add(new Option((i + 1) + ' · ' + title, shape));
          });
        }
        preview.hidden = charged || playing || seconds === end;
        preview.textContent = '▶ ' + w.preview;
      }
      $('.amount-note').textContent = w.amount;
      $('.fee-rule').textContent = w.feeLine(row);
      $('.cost-rule').textContent = w.costLine(row);
      $('.payment-rule').textContent = w.payment;
      const hint = $('.rating-help');
      hint.hidden = !mode || charged;
      if (hint.hidden) hint.open = false;
      else {
        const comparisons = fleets.map(n => fleetOutlook(budget, programmes[programme].length, n));
        const selected = comparisons[fleets.indexOf(fleet)];
        hint.querySelector('summary').textContent = w.ratingQuestion;
        hint.querySelector('p').textContent = w.ratingHint(selected.rating, selected.cover);
        hint.querySelector('table').innerHTML =
          '<thead><tr>' + w.fleetHeadings.map(title => `<th scope="col">${title}</th>`).join('') + '</tr></thead><tbody>' +
          comparisons.map(({rating, cover, survive}, i) => {
            const active = fleets[i] === fleet;
            return `<tr${active ? ' aria-current="true" style="background:#d7ede6;font-weight:700"' : ''}>
              <th scope="row">${fleets[i].toLocaleString('en-HK')}</th>
              <td>${rating}★ · ${cover}%</td><td>${survive}%</td></tr>`;
          }).join('') + '</tbody>';
      }
      const showReview = settled && !playing && stars != null;
      const review = $('.review');
      review.hidden = !showReview;
      if (showReview) {
        $('.review-title').textContent = w.reviewTitle;
        $('.review-stars').innerHTML = Array.from({length: 5}, (_, index) =>
          `<span class="${index < stars ? 'on' : 'off'}">${index < stars ? '★' : '☆'}</span>`).join('');
        $('.review-score').textContent = w.reviewScore(stars);
        const payment = scaledPayment(roundFee, stars);
        const change = payment - roundCost;
        const [income, cost, profit, loss] = w.reviewAmounts;
        $('.round-result').textContent =
          income + ' ' + budgetText(payment) + ' · ' + cost + ' ' + budgetText(roundCost) +
          ' · ' + (change < 0 ? loss : profit) + ' ' + budgetText(Math.abs(change)) +
          ' · ' + w.budgetLabel + ' ' + budgetText(budget - change) + ' → ' + budgetText(budget);
        $('.review-disclaimer').textContent = w.reviewNote;
      } else {
        $('.review-title').textContent = '';
        $('.review-stars').innerHTML = '';
        $('.review-score').textContent = '';
        $('.round-result').textContent = '';
        $('.review-disclaimer').textContent = '';
      }
      const watch = $('[data-action="watch"]');
      loading.querySelector('span').textContent = w.loading;
      retry.textContent = w.retry;
      watch.hidden = !mode;
      watch.textContent = charged && revealed && !playing ? w.again : w.watch;
      const next = $('[data-action="next"]');
      const restart = $('[data-action="restart"]');
      const showNext = Boolean(mode && settled && !finishedRun && !playing);
      const showRestart = mode != null;
      next.hidden = !showNext;
      restart.hidden = !showRestart;
      next.textContent = w.nextRound;
      restart.textContent = w.newRun;
      $('.run-actions').hidden = !showNext && !showRestart;
      $('.expert-detail').innerHTML = `<p>${isLong ? w.featureNote : w.lamps(facts)}</p><p><a href="../../explore.html?place=outdoor-repulse-bay&lang=${language.value || 'en'}">${w.openMap}</a></p>`;
      if (embeddedMap) $('.expert-detail a')?.parentElement.remove();
      map.title = w.mapTitle;
      $('.stage-credit').textContent = w.credit;
      // Replacing the range during input loses pointer capture and keyboard focus.
      if (keepTimeline) {
        $('[data-action="skip"]')?.remove();
        $('[data-action="toggle"]').textContent = w.resume;
      } else $('.playback').innerHTML = revealed ? `<button type="button" data-action="toggle">${playing ? w.pause : seconds >= end ? w.again : w.resume}</button>
        <input type="range" aria-keyshortcuts="PageUp PageDown Space" data-scrub min="0" max="${end}" step="0.1" value="${seconds || 0}" aria-label="${w.seek}">
        ${playing ? `<button type="button" data-action="skip">${charged ? w.skip : w.endPreview}</button>` : ''}` : '';
      const detail = document.getElementById('detail-switch');
      if (detail) detail.setAttribute('aria-label', w.detail);
      describeView();
      if (!playing) draw();
    }
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.cinema) {
        applyCinema(button.dataset.cinema);
        if (cinemaView === 'map') selectView('bay');
        else describeView();
        return;
      }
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
      } else if (button.dataset.action === 'reload') {
        loadMap();
      } else if (button.dataset.action === 'preview' && !charged && !playing) {
        seconds = 0;
        revealed = true;
        start(true);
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
        start(true);
        if (matchMedia('(min-width: 701px)').matches) $('.stage-card').scrollIntoView({block: 'nearest'});
      } else if (button.dataset.action === 'next') {
        nextRound();
      } else if (button.dataset.action === 'restart') {
        newRun();
      } else if (button.dataset.action === 'toggle') {
        if (playing) { stop(); render(); $('[data-action="toggle"]').focus({preventScroll: true}); }
        else start();
      } else if (button.dataset.action === 'skip') finish();
    });
    host.addEventListener('change', event => {
      if (event.target === viewSelect) selectView(event.target.value);
      if (event.target === chapter && programmes[programme].includes(chapter.value)) {
        seconds = holdOf(cues, chapter.value);
        revealed = true;
        lastTick = null;
        if (playing) draw();
        else render();
      }
    });
    window.addEventListener('message', event => {
      if (event.source !== map.contentWindow || (frameOrigin !== '*' && event.origin !== frameOrigin)) return;
      if (event.data?.type === 'harbour-wake') { wake(); return; }
      if (event.data?.type === 'harbour-cinema-ready' && location.protocol === 'file:' &&
          !embeddedMap && event.origin === 'null' && !map.contentDocument && !stageReady) {
        clearInterval(earlyTimer);
        cinema = fileCinema;
        clearTimeout(retryTimer);
        loading.hidden = true;
        stageReady = true;
        sendClean();
        wake();
        lastTick = null;
        posted = '';
        applyCinema(cinemaView);
        if (cinemaView === 'map' && seconds == null) selectView('bay');
        describeView();
        draw();
        return;
      }
      if (event.data?.type === 'harbour-cinema-mode' && cinema) {
        const remote = cinema === fileCinema;
        if (remote && event.origin !== 'null') return;
        const current = remote ? event.data.mode : cinema.getMode();
        if (modes.includes(current) && cinemaView !== current) {
          cinemaView = current;
          describeView();
        }
        return;
      }
      if (event.data?.type !== 'peak-show-navigation' || typeof event.data.free !== 'boolean') return;
      freeView = event.data.free;
      if (!freeView && viewOrder.includes(event.data.viewpoint)) viewpoint = event.data.viewpoint;
      describeView();
    });
    host.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !event.target.closest('.playback')) return;
      if (event.key === ' ' && event.target.hasAttribute('data-scrub')) {
        event.preventDefault();
        if (!event.repeat) {
          $('[data-action="toggle"]').click();
          $('[data-scrub]')?.focus({preventScroll: true});
        }
        return;
      }
      const next = event.key === 'PageDown';
      if (!next && event.key !== 'PageUp') return;
      event.preventDefault();
      const times = programmes[programme].map(shape => holdOf(cues, shape));
      const target = next ? times.find(t => t > seconds + .05)
        : times.reverse().find(t => t < seconds - .05);
      if (target == null) return;
      seconds = target;
      lastTick = null;
      const seek = $('[data-scrub]');
      seek.value = target;
      if (!playing) render(true);
      else draw();
    });
    host.addEventListener('input', event => {
      if (!event.target.hasAttribute('data-scrub')) return;
      const updateControls = playing || seconds >= end;
      stop();
      seconds = Number(event.target.value);
      revealed = true;
      if (seconds >= end) finish();
      else if (updateControls) render(true);
      else draw();
    });
    const detailKey = 'harbour.the-peak-show.detail';
    const simpleBtn = document.getElementById('detail-simple');
    const expertBtn = document.getElementById('detail-expert');
    function applyDetail(next, store) {
      const chosen = next === 'expert' ? 'expert' : 'simple';
      document.documentElement.dataset.detail = chosen;
      wake();
      sendClean();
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
    language.addEventListener('change', () => {
      render();
      if (!embeddedMap) loadMap();
      remember();
    });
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
    if (embeddedMap && document.readyState !== 'complete') {
      window.addEventListener('load', () => requestAnimationFrame(loadMap), {once: true});
    } else loadMap();
    remember();
  }
  return {
    fleets, programmes, programmeOrder, quote, allocation, points, timeline, frame, lampFacts, designRows, reviewTenths, reviewStars, runModes, paymentShares, scaledPayment, settleShow, fleetOutlook, budgetText, copy, mount
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PeakShow;
else PeakShow.mount(document.getElementById('park-show'), document.getElementById('language'));
