/* Moonlit Bay. Each flight is indexed by its position on the launch disk.
   The seven pictures share a 200 by 100 drawing plane, with depth in metres.
   Time alone determines the scene, including the details visible after a seek. */
const MoonlitBay = (() => {
  'use strict';
  const {PI, cos, sin, hypot, abs, floor} = Math;
  const circle = 2 * PI;
  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const pulse = phase => (.5 + .5 * cos(circle * phase)) ** 5;
  const frac = x => x - floor(x);
  const holds = [6, 7, 7, 6, 7, 7, 11];
  const shapes = ['wave', 'junk', 'comet', 'snowflake', 'clock', 'tree', 'lantern'];
  const cues = [[0, 'pad']];
  let start = 4;
  shapes.forEach((shape, i) => {
    cues.push([start, shape], [start + holds[i], shape]);
    start += holds[i] + 3;
  });
  const end = start + 2;
  cues.push([end, 'pad']);

  // Bounded gradients keep the map's material cache small during repeated runs.
  const colours = {
    sea: [0x1247c9, 0x1cdeff], foam: [0x28cfd7, 0xeeffff],
    ice: [0x5898ff, 0xeaffff], violet: [0x7540ec, 0xf7caff],
    gold: [0xff9227, 0xfff7a9], pearl: [0xffdf9e, 0xfffeef],
    rose: [0xe93087, 0xffc4dd], silk: [0xe52331, 0xff9852],
    pine: [0x058a78, 0x59ffbb], mint: [0x29d5ae, 0xdffffb],
    twilight: [0x172c60, 0x8fc8ff]
  };
  const channels = value => [value >> 16, value >> 8 & 255, value & 255];
  const ramps = {};
  for (const [name, [low, high]] of Object.entries(colours)) {
    const a = channels(low), b = channels(high);
    ramps[name] = Array.from({length: 25}, (_, j) => {
      const t = j / 24;
      return a.map((c, k) => mix(c, b[k], clamp((t - .4) / .6)) * Math.min(1, t * 2.5));
    });
  }
  const ink = (name, value = .7) => ramps[name][Math.round(clamp(value) * 24)];
  const hex = Array.from({length: 16}, (_, i) => i.toString(16).repeat(2));
  // Reuse the 12-bit palette across frames, including blended transition lights.
  const palette = new Array(4096);
  function colour(a, b = a, t = 0) {
    const r = Math.round(mix(a[0], b[0], t) / 17);
    const g = Math.round(mix(a[1], b[1], t) / 17);
    const blue = Math.round(mix(a[2], b[2], t) / 17);
    const key = (r << 8) | (g << 4) | blue;
    return palette[key] || (palette[key] = '#' + hex[r] + hex[g] + hex[blue]);
  }

  // Sample a stroke by distance, so corners and long edges have comparable density.
  function path(vertices) {
    const spans = vertices.slice(1).map(([x, y], i) => hypot(x - vertices[i][0], y - vertices[i][1]));
    const length = spans.reduce((a, b) => a + b, 0);
    return u => {
      let distance = u * length, i = 0;
      while (i < spans.length - 1 && distance > spans[i]) distance -= spans[i++];
      const t = spans[i] ? distance / spans[i] : 0;
      return [mix(vertices[i][0], vertices[i + 1][0], t), mix(vertices[i][1], vertices[i + 1][1], t)];
    };
  }
  function star(x, y, size, points = 5, turn = 0) {
    return path(Array.from({length: 2 * points + 1}, (_, i) => {
      const r = i % 2 ? size * .42 : size, a = turn + i * PI / points;
      return [x + r * sin(a), y - r * cos(a)];
    }));
  }
  function pen(count, seconds) {
    const tier = count / 400;
    const strokes = [];
    // Weights never depend on time. A drone stays on the same stroke as it moves.
    const trace = (weight, at, paint, depth = 0) => strokes.push({weight, at, paint, depth});
    const gleam = (tone, offset = 0, rate = .38) => u =>
      ink(tone, .49 + .51 * pulse(u - seconds * rate + offset));
    function draw() {
      const points = [];
      const stars = 12 * tier;
      // These four dim stars also stabilise the automatic Look up camera.
      for (const x of [-100, 100]) for (const y of [-50, 50]) {
        points.push([x, y, y < 0 ? -12 : 12, ink('twilight', .55 + .15 * sin(seconds + x + y))]);
      }
      for (let i = 4; i < stars; i++) {
        const x = (i % 2 ? 1 : -1) * (38 + 60 * frac(i * .618034));
        const y = -47 + 89 * frac(i * .38173 + .23 * sin(i * 2));
        points.push([x, y, 7, ink('twilight', .46 + .5 * pulse(.36 * seconds + i * .63))]);
      }
      const total = strokes.reduce((sum, s) => sum + s.weight, 0);
      const slots = count - stars - strokes.length;
      let sum = 0, assigned = 0;
      for (const {weight, at, paint, depth} of strokes) {
        sum += weight;
        const next = Math.round(slots * sum / total);
        const n = next - assigned + 1;
        assigned = next;
        for (let i = 0; i < n; i++) {
          const u = (i + .5) / n, [x, y, z = depth] = at(u, i);
          points.push([x, y, z, typeof paint === 'function' ? paint(u, i) : paint]);
        }
      }
      return points;
    }
    return {tier, trace, gleam, draw};
  }

  // The moon rises behind the tide. Its reflection breaks up with each swell.
  function wave({tier, trace, gleam}, p, t) {
    const moon = -6 - 17 * p, cx = 17 - 12 * p;
    const r = 19, cut = Math.acos(.24);
    trace(110, u => {
      const a = cut + (circle - 2 * cut) * u;
      return [cx + r * cos(a), moon + r * sin(a), 10];
    }, gleam('pearl'));
    trace(62, u => {
      const a = PI + cut - 2 * cut * u;
      return [cx + .48 * r + r * cos(a), moon + r * sin(a), 10];
    }, gleam('gold', .25));
    if (tier > 1) for (let j = 0; j < 2; j++) {
      trace(60, u => {
        const a = 1.5 + 3.35 * u;
        return [cx + (23 + j * 4) * cos(a), moon + (23 + j * 4) * sin(a), 11];
      }, u => ink(j ? 'violet' : 'ice', .12 + .5 * pulse(u - p + j * .2)));
    }
    for (let j = 0; j < 3 + tier; j++) {
      // A narrowing path of moonlight follows the rising crescent across the swells.
      const centre = cx + 4 * sin(t * 1.7 - j * .85);
      const width = 22 - 2 * j;
      const glint = .58 + .38 * pulse(t * .42 - j * .15);
      trace(174, u => {
        const x = 192 * u - 96;
        const y = 12 + j * 30 / (2 + tier) + (4 + j * .25) * sin(12 * u - t * 1.95 + j * .58)
          + 1.9 * sin(19 * u + t * 1.3 - j * .65);
        return [x, y, -j * 2];
      }, u => {
        const water = ink(j % 3 === 0 ? 'foam' : 'sea', .39 + .61 * pulse(u * 2 - t * .29 + j * .07));
        const distance = abs(192 * u - 96 - centre);
        if (distance >= width) return water;
        const light = glint * smooth(1 - distance / width);
        const pearl = ink('pearl', .82);
        return [mix(water[0], pearl[0], light), mix(water[1], pearl[1], light), mix(water[2], pearl[2], light)];
      });
    }
    for (let j = 0; j < 3 + tier; j++) {
      trace(19 - j * 1.5, u => [cx + (u - .5) * (25 - 3 * j) + 2 * sin(t * 3 + j),
        14 + 5 * j + sin(u * 7 + t * 2 + j), -10], gleam('gold', j * .31));
    }
    for (let j = 0; j < tier + 2; j++) {
      const x = -76 + 28 * p + (j % 3) * 14, y = -21 + j * 6 - 14 * p;
      trace(22, u => {
        const w = abs(2 * u - 1);
        return [x + 17 * (u - .5), y - 3 * sin(w * PI) + w * 3.7 * sin(4 * t + j), -3];
      }, gleam('ice', j * .16));
    }
  }

  function junk({tier, trace, gleam}, p, t) {
    const angle = .047 * sin(t * 2), x0 = -17 + p * 34, y0 = 2 * sin(t * 2.3);
    function hull([x, y], z = 0) {
      return [x0 + x * cos(angle) - y * sin(angle), y0 + x * sin(angle) + y * cos(angle), z];
    }
    const stroke = (weight, vertices, tone, z = 0) => {
      const line = path(vertices);
      trace(weight, u => hull(line(u), z), gleam(tone));
    };
    stroke(226, [[-53, 10], [-31, 16], [29, 16], [55, 8], [38, 26], [19, 29],
      [-32, 29], [-45, 24], [-53, 10]], 'gold');
    stroke(84, [[-44, 18], [-27, 22], [26, 22], [48, 15]], 'silk', -2);
    if (tier > 1) stroke(66, [[-34, 25], [29, 25]], 'pearl', -3);
    // Battens rotate out from each mast as the wind fills the red sails.
    for (const [mast, top, width] of [[-32, -18, 19], [-9, -41, 30], [24, -24, 20]]) {
      const spread = .42 + .58 * smooth(p * 2.4 + mast * .003);
      stroke(19 - top, [[mast, top - 3], [mast, 15]], 'pearl');
      const sail = (v, u) => {
        const billow = sin(PI * v), flutter = sin(4 * t + v * 3 + mast);
        const w = width * (.76 + .24 * billow) * spread;
        // A gust crosses the three sails in sequence. Keep the mast and transition poses fixed.
        const gust = sin(PI * p) ** 2 * sin(3.4 * t - mast * .065 - 3 * u - 2 * v);
        const belly = spread * sin(PI * u);
        return hull([mast + w * u + 1.8 * billow * u * flutter + 1.6 * u * billow * gust,
          mix(top, 11, v) + u * (6 - 9 * v) + 1.4 * belly * gust],
          -4 * sin(PI * u) - 2 * billow - 3 * belly * gust);
      };
      trace(13 - top, u => sail(u, 1), gleam('rose'));
      const ribs = 3 + tier + (mast === -9 ? 2 : 0);
      for (let j = 0; j <= ribs; j++) {
        trace(width * .92, u => sail(j / ribs, u), u => ink('silk', .45 + .5 * pulse(u * .78 - p * 2 + j * .09)));
      }
      if (mast === -9) {
        trace(25, u => hull([mast - 16 * u, top - 3 + 2 * sin(6 * u - t * 5) * u + 2 * u]), gleam('gold'));
      }
    }
    for (let j = 0; j < tier + 1; j++) {
      trace(145, u => [-94 + u * (157 + x0), 34 + 4.8 * j + 2 * sin(17 * u - 3 * t + j), -7],
        u => ink(j ? 'sea' : 'foam', .27 + .68 * pulse(3 * u + t * .55 + .23 * j)));
    }
    if (tier > 1) {
      const arc = path([[0, 0], [0, -2], [1, 0], [0, 1], [-1, 0], [0, -2]]);
      for (let j = 0; j < 3; j++) trace(8, u => {
        const [x, y] = arc(u);
        return [60 + j * 11 + x * 2, -32 + j * 7 + y * 2 - 7 * p];
      }, gleam('gold', .25 * j));
    }
  }

  function comet({tier, trace, gleam}, p, t) {
    const headX = -40 + 103 * p, headY = 14 - 41 * sin(PI * p * .76);
    const r = 12 + 1.1 * sin(3 * t);
    for (let j = 0; j < tier + 1; j++) {
      const size = r * (1 - .23 * j);
      trace(60 * (1 - .23 * j), u => {
        const a = circle * u + t * .55;
        return [headX + size * cos(a), headY + size * sin(a), -5 + j];
      }, gleam(j === 0 ? 'gold' : 'pearl', j * .22));
    }
    trace(30, star(headX, headY, 5, 4, t * .5), ink('pearl', 1), -9);
    // Individual streamers braid in front of and behind one another.
    const strands = 3 + tier * 2;
    for (let j = 0; j < strands; j++) {
      const angle = circle * j / strands;
      trace(123, u => {
        const a = angle + 7 * u - t * 2.1;
        const y = mix(headY, 17 + 6 * sin(3 * p), u) + (5 + u * 15) * sin(a)
          + 6 * sin(7 * u + t) * sin(PI * u);
        return [headX - r * .85 - (headX + 84) * u, y, 13 * cos(a)];
      }, u => ink(['rose', 'violet', 'ice', 'foam', 'gold'][j % 5],
        .27 + .32 * (1 - u) + .42 * pulse(u * 1.3 - t * .75 + j * .05)));
    }
    for (let j = 0; j < 4 + 2 * tier; j++) {
      const x = 9 + (j * 31) % 83, y = (j % 2 ? 32 : -37) + 5 * sin(j);
      trace(17, star(x - 15 * p, y, 2 + 3 * pulse(p * 2 + j * .32), 4), gleam('ice', j * .42));
    }
  }

  function snowflake({tier, trace, gleam}, p, t) {
    function crystal(x, y, r, spin, main) {
      const polar = (a, along, side = 0) => [x + r * (along * sin(a) + side * cos(a)),
        y - r * (along * cos(a) - side * sin(a)), main ? -3 : 6];
      for (let j = 0; j < 6; j++) {
        const a = spin + j * circle / 6;
        const shine = u => ink('ice', .46 + .54 * pulse(u - p * 3 + j / 6));
        trace(r * .88, u => polar(a, .13 + .87 * u), shine);
        const branches = main ? tier + 1 : 1;
        for (let k = 0; k < branches; k++) for (const side of [-1, 1]) {
          const root = .76 - .54 * k / branches;
          const size = .17 + .09 * k / branches;
          trace(size * r * 1.4, u => polar(a, root + u * size, u * size * side),
            gleam(k % 2 ? 'violet' : 'foam', j * .16 - k * .14));
        }
        if (main) {
          const facet = path([polar(a, .24), polar(a + PI / 6, .5), polar(a + PI / 3, .24)]);
          trace(r * .68, facet, gleam('violet', j * .16));
          if (tier > 1) trace(20, path([polar(a, .83), polar(a, .93, .09),
            polar(a, 1.04), polar(a, .93, -.09), polar(a, .83)]), gleam('pearl', .3 * j));
        }
      }
      trace(r, star(x, y, r * .19, 6, spin), gleam('pearl'));
    }
    crystal(0, 0, 44, 1.32 * p, true);
    for (const side of [-1, 1]) {
      crystal(side * (70 + 4 * cos(t)), 14 * side * sin(t * .81), 16, -p * 2.8, false);
      if (tier === 3) crystal(side * 48, -33 * side, 8, p * 3.1, false);
    }
  }

  function clock({tier, trace, gleam}, p, t) {
    const polar = (a, r, z = 0) => [r * sin(a), -r * cos(a), z];
    const countdown = smooth(p / .78), midnight = smooth((p - .72) / .25);
    const minute = -circle * (1 - countdown);
    for (let i = 0; i < tier; i++) {
      const radius = [40, 43, 30][i];
      trace(216 - i * 28, u => polar(circle * u, radius), u =>
        ink(i === 2 ? 'sea' : 'gold', .43 + .54 * pulse(u - minute / circle + .045 * i)));
    }
    for (let j = 0; j < 12; j++) {
      const major = j % 3 === 0;
      const a = circle * j / 12;
      trace(major ? 18 : 7, u => polar(a, mix(major ? 29 : 33, 38, u), -3),
        ink(major ? 'pearl' : 'foam', .5 + .47 * pulse(j / 12 - minute / circle)));
    }
    const hand = (angle, length, tone, z) => {
      trace(length * 2, path([polar(angle, -5), polar(angle - .11, length * .69),
        polar(angle, length), polar(angle + .11, length * .69), polar(angle, -5)]), gleam(tone), z);
    };
    hand(-PI / 6 * (1 - countdown), 20, 'rose', -5);
    hand(minute, 28, 'pearl', -8);
    trace(20, u => polar(u * circle, 3.1, -11), ink('gold', .95));
    // The two pendulums open into radiant fans at midnight.
    for (const side of [-1, 1]) {
      for (let j = -tier; j <= tier; j++) {
        trace(65, u => {
          const theta = (u - .5) * 1.9 + .16 * sin(t * 2 + j * .36);
          const radius = 53 + (j + tier) * 4;
          return [side * mix(radius * cos(theta) + 12, 43 + 51 * u, midnight),
            mix(radius * .68 * sin(theta), j * 10 * (.3 + u), midnight), j * 3];
        }, u => ink(j % 2 ? 'ice' : 'gold', .22 + .78 * pulse(u - .5 - .4 * sin(t * 2) + j * .07)));
      }
      const swing = .75 * sin(2 * t) * (1 - midnight);
      trace(44, star(side * (55 * cos(swing) + 13), 38 * sin(swing), 6 + midnight * 5, 4, t * .45),
        gleam('pearl'), -6);
    }
  }

  function tree({tier, trace, gleam}, p, t) {
    const crown = -34, foot = 34;
    // A rotating conical garland passes behind the boughs and glows on the near side.
    for (let j = 0; j < 4; j++) {
      const half = 15 + 9 * j, top = crown + 13 * j, bottom = top + 22 + j * 2;
      for (const side of [-1, 1]) {
        const tip = side * half;
        trace(half * 2.15, path([[0, top], [tip * .61, bottom - 6], [tip, bottom],
          [tip * .65, bottom + 1], [tip * .34, bottom - 3], [0, bottom]]),
          u => ink(j % 2 ? 'pine' : 'mint', .41 + .59 * pulse(u + j * .17 - p * 2)), 1);
        if (tier > 1) trace(half, u => [tip * u, bottom - 5 - 5 * (1 - u) ** 2, 1], gleam('pine', .2 * j));
      }
    }
    trace(28, path([[-5, foot], [-5, 44], [5, 44], [5, foot]]), gleam('gold'));
    trace(62, star(0, crown - 5, 9, 5, .12 * sin(t * 2)), gleam('pearl'), -7);
    for (let j = 0; j < (tier === 3 ? 2 : 1); j++) {
      const angle = u => circle * (3.2 * u - 1.45 * p + j * .5);
      trace(252, u => {
        const a = angle(u);
        return [(5 + 35 * u) * cos(a), -28 + 62 * u, -14 * sin(a)];
      }, u => ink(j ? 'rose' : 'gold', .14 + .82 * clamp(.6 + sin(angle(u)))));
    }
    for (let j = 0; j < 6 + tier * 2; j++) {
      const y = -16 + 47 * frac(j * .618);
      const x = (j % 2 ? 1 : -1) * (.35 + frac(.317 * j) * .58) * (11 + .44 * (y + 16));
      trace(12, u => [x + 2.3 * sin(u * circle), y + 2.3 * cos(u * circle), -8],
        ink(j % 2 ? 'silk' : 'rose', .45 + .55 * pulse(j * .34 + p * 2)));
    }
    for (const side of [-1, 1]) for (let j = 0; j < tier + 3; j++) {
      const y = -41 + 82 * frac(j * .673 + .2 * side) + (p - .5) * 28;
      const x = side * (52 + 38 * frac(j * .42)) + 3 * sin(t + j);
      trace(19, star(x, y * .78, 3 + 3 * frac(j * .7), 4, j + t * .31), gleam('ice', j * .17), -4);
    }
  }

  function lantern({tier, trace, gleam}, p, t) {
    function silk(x, y, scale, phase, main) {
      const turn = .11 * sin(t * 1.34 + phase);
      const place = (u, v, z = 0) => [x + scale * (u * cos(turn) - v * sin(turn)),
        y + scale * (u * sin(turn) + v * cos(turn)), z * scale];
      const line = (weight, points, tone, z = 0) => {
        const stroke = path(points);
        trace(scale * weight, u => place(...stroke(u), z), gleam(tone, phase));
      };
      const ribs = main ? 4 + 2 * tier : 4;
      for (let j = 0; j <= ribs; j++) {
        const a = PI * (j / ribs - .5);
        trace(57 * scale, u => {
          const theta = 2.38 * (u - .5);
          return place(31 * sin(a) * cos(theta), 26 * sin(theta), -10 * cos(a) * cos(theta));
        }, u => ink(j === 0 || j === ribs ? 'gold' : 'silk',
          .48 + .51 * pulse(u * .84 - 2.7 * p + j * .05)));
      }
      for (const side of [-1, 1]) {
        line(61, [[-11, side * 24], [-11, side * 28], [11, side * 28], [11, side * 24],
          [-11, side * 24]], 'gold', -3);
        line(60, [[-29, side * 9], [-16, side * 12], [0, side * 13], [16, side * 12], [29, side * 9]], 'rose', -6);
      }
      line(30, [[-6, -28], [-6, -33], [0, -37], [6, -33], [6, -28]], 'pearl');
      const tassels = main ? 2 : 1;
      for (let j = -tassels; j <= tassels; j++) {
        trace(scale * 16, u => place(j * (1 + u * 2) + u ** 2 * 6 * sin(t * 2.2 - u),
          28 + u * (17 - abs(j) * 1.7)), gleam(j % 2 ? 'silk' : 'gold', phase));
      }
      if (main) {
        trace(94, u => {
          const a = u * circle + .36 * t, r = 7 + 3.6 * cos(5 * (a - .36 * t));
          return place(r * sin(a), -r * cos(a), -17);
        }, gleam('pearl'));
        trace(15, u => place(2.4 * sin(u * circle), 2.4 * cos(u * circle), -18), ink('gold', 1));
      }
    }
    silk(0, 5 - 9 * p, 1, 0, true);
    for (const side of [-1, 1]) {
      if (tier > 1) silk(side * (49 + 5 * p), 31 - p * 13, .36, side, false);
      if (tier > 2) silk(side * (83 - 2 * p), 24 - p * 28, .26, side + 1, false);
      // Alternating blooms finish together. Each spark describes an expanding arc
      // and then falls as its light fades, before the next bloom.
      const delay = side < 0 ? 0 : .14;
      const cycle = p < .68 ? Math.max(0, (p - delay) / (.68 - delay)) * 2 : 2 + (p - .68) / .38;
      const burst = frac(cycle), round = floor(cycle);
      // Let the rays separate before lighting them. Close in depth as well
      // as on the drawing plane before the next bloom changes direction.
      const close = 1 - smooth((burst - .82) / .18);
      const radius = 25 * (1 - (1 - burst) ** 3) * close;
      const spread = smooth(burst / .2) * (round === 2 ? 1 : close);
      const glow = smooth((burst - .035) / .28) * (1 - smooth((burst - .7) / .28));
      const rays = 10 + 4 * tier;
      for (let j = 0; j < rays; j++) {
        const a = j * circle / rays + .34 * round;
        trace(19, u => {
          const r = radius * (.24 + .76 * u) * (j % 2 ? 1 : .82);
          return [side * 65 + r * sin(a), -24 + 11 * burst * burst * close + r * cos(a), 5 * sin(a) * u * spread];
        }, u => {
          const tone = round === 2 ? (j % 2 ? 'gold' : 'pearl')
            : ['rose', 'violet', 'foam', 'gold'][(j + round + side + 1) % 4];
          return ink(tone, (.46 + .54 * u) * glow);
        });
      }
    }
  }

  const scenes = [wave, junk, comet, snowflake, clock, tree, lantern];
  function picture(index, count, progress) {
    const p = smooth(progress);
    const brush = pen(count, p * holds[index]);
    scenes[index](brush, p, p * holds[index]);
    return brush.draw();
  }

  // Match equal-sized neighbourhoods recursively. This gives each light one
  // destination without duplicating bright points or doing a search on every frame.
  function match(a, b) {
    const to = new Uint16Array(a.length);
    function pair(left, right, axis) {
      if (left.length === 1) { to[left[0]] = right[0]; return; }
      left.sort((i, j) => a[i][axis] - a[j][axis] || i - j);
      right.sort((i, j) => b[i][axis] - b[j][axis] || i - j);
      const mid = left.length >> 1;
      pair(left.slice(0, mid), right.slice(0, mid), 1 - axis);
      pair(left.slice(mid), right.slice(mid), 1 - axis);
    }
    // Keep the four framing stars in place.
    for (let i = 0; i < 4; i++) to[i] = i;
    const rest = Array.from({length: a.length - 4}, (_, i) => i + 4);
    pair(rest, rest.slice(), 0);
    return to;
  }
  const plans = new Map();
  function plan(count) {
    if (plans.has(count)) return plans.get(count);
    const first = scenes.map((_, i) => picture(i, count, 0));
    const last = scenes.map((_, i) => picture(i, count, 1));
    const order = [first[0].map((_, i) => i).sort((i, j) => first[0][i][0] - first[0][j][0])];
    for (let i = 1; i < scenes.length; i++) {
      const next = match(last[i - 1], first[i]);
      order.push(order[i - 1].map(j => next[j]));
    }
    const result = {first, last, order};
    plans.set(count, result);
    return result;
  }

  function crossing(a, b, index, rank, progress) {
    // A travelling front, a double helix, then radial sweeps around the clock.
    const radial = index === 2 || index === 3;
    const delay = .21 * (radial ? clamp(hypot(a[0], a[1]) / 98) : index % 2 ? 1 - rank : rank);
    const u = smooth((progress - delay) / .79);
    const bow = 4 * u * (1 - u), dx = b[0] - a[0], dy = b[1] - a[1];
    let x = mix(a[0], b[0], u), y = mix(a[1], b[1], u), z = mix(a[2], b[2], u);
    if (abs(a[0]) < 100) {
      const side = (a[1] < 0 ? -1 : 1);
      if (radial) {
        const twist = bow * (index === 2 ? .59 : -.45) * (1 - abs(x) / 108);
        const rotated = x * sin(twist) + y * cos(twist);
        x = x * cos(twist) - y * sin(twist);
        y = mix(y, rotated, 1 - (y / 53) ** 2);
      } else if (index === 1 || index === 4) {
        const angle = 1.3 * circle * (rank - u * .65);
        y = mix(y, side * 29 * sin(angle), bow * .77);
        z = mix(z, side * 24 * cos(angle), bow);
        x += dy * bow * .15;
      } else {
        x += dy * bow * .26;
        y -= (dx * .27 + 9 * sin(PI * rank)) * bow * (1 - (y / 51) ** 2);
        z += side * 11 * bow;
      }
    }
    // A broader highlight keeps the travelling sweep without a sharp white peak.
    const glow = .39 * bow ** 7;
    const blend = a[3].map((c, j) => mix(mix(c, b[3][j], u), j === 2 ? 221 : 255, glow));
    return [x, y, z, blend];
  }

  function frame(count, seconds) {
    const time = Math.max(0, Math.min(end, seconds || 0));
    let key = 1;
    while (key < cues.length - 1 && time > cues[key][0]) key++;
    const [start, from] = cues[key - 1], [finish, to] = cues[key];
    const progress = (time - start) / (finish - start);
    const launch = from === 'pad', land = to === 'pad', hold = from === to;
    const form = progress < .5 ? from : to;
    const phase = !time ? 'ready' : time === end ? 'completed' : launch && progress < 1 ? 'lifting'
      : land ? 'landing' : form;
    const {first, last, order} = plan(count);
    const index = launch ? 0 : shapes.indexOf(from);
    const pictureNow = hold ? picture(index, count, progress) : launch ? first[0] : last[index];
    const lights = [], colours = [], depths = [], lifts = [];
    const height = land ? 1 - progress : progress;
    for (let i = 0; i < count; i++) {
      const rank = i / (count - 1);
      let point = pictureNow[order[index][i]];
      if (!hold && !launch && !land) {
        const target = first[index + 1][order[index + 1][i]];
        point = crossing(point, target, index, rank, progress);
      }
      const [x, y, z, lamp] = point;
      lights.push([Math.max(-1.16, Math.min(1.16, x * .0106)),
        Math.max(-1.18, Math.min(1.18, -.28 + y * .0171))]);
      depths.push(z);
      if (launch || land) {
        const lift = smooth((height - .31 * rank) / .69);
        lifts.push(lift);
        colours.push(colour(ink('gold', .43 + .46 * pulse(rank - time * .6)), lamp, lift));
      } else colours.push(colour(lamp));
    }
    return {lights, colours, depths, phase, form, lift: launch || land ? smooth(height) : 1,
      lifts: lifts.length ? lifts : undefined, cue: {from, to, form, progress, mix: smooth(progress)}};
  }
  return {shapes, cues, end, frame};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MoonlitBay;
