// Shopping centres on their mapped walls. Each front faces its own street.
import O from './shapes.js';
import { C, mul, TAU, BRICK, GLASS, ATRIUM, VAULT, DISPLAY, FLOOD, GLOW, grow, bounds } from './kit.js';
import { edge, tallOf } from './lm-towers.js';
import { pane } from './lm-seen.js';

const B = O.b, ST = C('#e0d5c1'), AL = C('#d2d4d1'), INK = C('#2d333a'), GL = C('#18517b'), LAMP = [1, .87, .62], glass = s => ({ k: ATRIUM, s, H: 400 });
const along = (k, e) => k.at(e.x, 0, e.z, e.a);

// A single bay of wares from the shop shader, with the lintel above.
function display(k, a, b, y, t, v, goods) {
  pane(k, a, b, y, t, v, ST, { k: DISPLAY, s: goods / 32, H: 3.4, uv: [[0, 3.4], [0, 0], [5.2, 0], [5.2, 3.4]] });
}

// The same vents and fan blades as the smaller roofs in world.js. Only the rims
// need depth here, where several dozen fans can be in view at once.
function cooler(k, x, y, z, a, b, h) {
  const n = Math.max(1, Math.round(a / Math.min(b, 1.3))), w = 2 * a / n, d = b / w;
  k.box(x, y, z, a * .94, b * .94, .18, INK);
  k.box(x, y + .18, z, a, b, h, AL, 0, { k: 35, H: -1, y: -y, top: { k: 36, H: -1, uv: [[-.5, d], [n - .5, d], [n - .5, -d], [-.5, -d]] } });
  for (let i = 0; i < n; i++) k.turn(x - a + (i + .5) * w, y + .18 + h, z, [[w * .345, 0], [w * .345, .13], [w * .29, .13], [w * .29, 0]], INK, 10);
}

// A low barrel of glass over a shopping street, with a sill, closed ends and steel bows.
function rooflight(k, x, y, v, w, l, h, c = GL) {
  const n = c === GL ? 10 : 6, m = Math.round(l / 1.7), pt = (i, z, d = 0) => { const f = i * 2 / n - 1; return [x + f * w, y + .64 + (1 - f * f) * h + d, v + z]; };
  k.box(x, y, v, w + .26, l + .26, .64, ST);
  for (let i = 0; i < n; i++) {
    const a = i * 1.65, b = a + 1.65, r = m * 3.4;
    k.face([pt(i, l), pt(i + 1, l), pt(i + 1, -l), pt(i, -l)], c, { ...glass(.25), uv: [[a, 0], [b, 0], [b, r], [a, r]] });
    if (i % 2 === 0) k.bar(pt(i, l, .04), pt(i, -l, .04), .08, AL);
  }
  k.bar(pt(n, l, .04), pt(n, -l, .04), .08, AL);
  for (let i = 0; i <= m; i++) k.tube(Array.from({ length: n + 1 }, (_, j) => pt(j, l - 2 * l * i / m, .06)), .09, AL, 3);
  for (const d of [-l, l]) k.face(Array.from({ length: n + 1 }, (_, i) => pt(d > 0 ? n - i : i, d)), c, glass(.25));
}

// A broad flight with the narrow pale front edges picked out, and a rail at either side.
function steps(k, x, v, w, n, c) {
  const h = .17, d = .34;
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * h, z = v + d * (n - i), a = x - w, b = x + w;
    pane(k, a, b, y - h, y - .038, z, mul(c, .68), -1);
    pane(k, a, b, y - .038, y, z, AL, -1);
    k.face([[a, y, z], [b, y, z], [b, y, z - d], [a, y, z - d]], c);
    for (const u of [a, b]) {
      const P = [[u, 0, z], [u, 0, z - d], [u, y, z - d], [u, y, z]];
      k.face(u === a ? P.reverse() : P, c);
    }
  }
  for (const u of [x - w + .2, x + w - .2]) {
    for (const t of [.08, .5, .92]) k.bar([u, n * h * t, v + (1 - t) * n * d], [u, n * h * t + 1, v + (1 - t) * n * d], .055, AL);
    k.bar([u, 1, v + n * d], [u, n * h + 1, v], .067, AL);
  }
}

function revolving(k, x, y, z, r, s = .87) {
  k.turn(x, y, z, [[r, 0], [r, 2.8]], INK, 16, { ...glass(s), per: 8 * (1.5 + s * .6), v: h => h * 1.2 }, 0, Math.PI);
  k.turn(x, y + 2.8, z, [[r + .15, 0], [r + .15, .64], [.01, .64]], AL, 16, FLOOD, 0, Math.PI);
  for (let i = 0; i <= 8; i++) k.box(x + (r + .01) * Math.cos(i * Math.PI / 8), y, z + (r + .01) * Math.sin(i * Math.PI / 8), .055, .055, 2.8, AL);
}

// Mega Mall, Pirmam Street. Front from the OpenSooq and visitor photos; the back,
// length of the skylight and position of the roof plant are estimates.
function* mega(k) {
  const R = B.meg, e = edge(R, 1), H = 22, L = e.l / 2, BR = C('#aa6347'), CU = C('#b08157'), SAND = C('#c89b71'), SL = C('#575759');
  k.lit = .12;
  // Quieter returns on the side streets. Follow each wall separately, including the slight taper.
  k.ring(R, 0, H - .7, C('#bd9776'), { k: VAULT, s: .96, H, skip: p => p === e.p }).lid(R, H - .7, C('#aca49a'));
  k.rim(R, H - .71, .68, .16, ST);
  k.slabs(R, H - .35, H - .35, 1, .24, .48, ST).slabs(R, 5.75, 5.75, 1, .3, .24, CU, FLOOD);
  for (const i of [0, 2, 3]) {
    const wall = edge(R, i), w = wall.l / 2, n = 6, b = wall.l / n;
    along(k, wall);
    pane(k, -w, w, 0, 5.78, .04, SL, -1);
    pane(k, -w, w, 16.45, 21.62, .04, SAND, -1);
    for (let j = 0; j < 6; j++) k.box(0, 16.4 + .83 * j, .12, w, .17, .17, CU);
    for (let j = 0; j <= n; j++) {
      const u = -w + j * b;
      k.box(u, .02, .08, .31, .24, 21.6, SAND);
      if (j === n) break;
      const a = u + .52, q = u + b - .52;
      if (i !== 3 && (j === 0 || j === n - 1)) {
        pane(k, a, q, 6.1, 16.38, .08, BR, -1);
        for (const y of [7, 9.8, 12.6]) k.box(u + b / 2, y, .2, b / 2 - .5, .08, .24, ST);
      }
      if (i === 3 && (j === 1 || j === n - 2)) {
        pane(k, a + 2, q - 2, 0, 4.35, .1, C('#817567'), -1);
        for (let l = 1; l < 11; l++) k.box(u + b / 2, l * .38, .12, b / 2 - 2.52, .04, .04, SL);
      } else pane(k, a, q, .68, 4.72, .11, GL, glass(.37));
      k.box(u + b / 2, 4.85, .14, b / 2 - .45, .38, .22, CU, 0, FLOOD, true);
    } yield;
  }
  along(k, e); pane(k, -L, L, 0, H - .01, 0, BR, -1);
  // Copper-coloured wings with cream returns, light boxes at the ends and a louvred attic.
  for (const d of [-1, 1]) {
    const x = d * (L + 14) / 2, w = (L - 14) / 2;
    k.box(x, 6, .08, w, .18, 10.45, BR, 0, FLOOD);
    for (let i = 1; i < 9; i++) k.box(x, 6 + i * 1.16, .275, w, .02, .032, mul(BR, .54));
    for (const y of [7, 9.8, 12.6]) {
      k.box(22 * d, y, .34, 8.5, .1, .27, ST, 0, FLOOD); k.box(30.25 * d, y, .34, .22, .1, .95, ST, 0, FLOOD);
      k.box(22 * d, y + .94, .34, 8.5, .1, .18, ST, 0, FLOOD);
    }
    k.box(37 * d, 6.5, .35, 3.8, .32, 6.2, ST, 0, FLOOD); pane(k, 37 * d - 3.5, 37 * d + 3.5, 6.76, 12.44, .71, GL, glass(.38));
    for (const u of [-2.1, -.7, .7, 2.1]) k.box(37 * d + u, 6.74, .78, .052, .06, 5.73, AL, 0, FLOOD);
    for (const y of [8.14, 9.6, 11.06]) k.box(37 * d, y, .78, 3.5, .06, .065, AL, 0, FLOOD);
    k.box(x, 16.45, .25, w, .46, 5.1, SAND);
    for (let i = 0; i < 8; i++) k.box(x, 16.42 + i * .63, .74, w, .18, .145, i === 0 ? ST : CU, 0, FLOOD);
    k.box(x, 21.56, .57, w, .94, .32, ST, 0, FLOOD, true);
    for (let i = 0; i < 8; i++) k.box((16 + i * 3.42) * d, 16.26, .7, .18, .16, .14, LAMP, 0, GLOW);
    const a = d < 0 ? -L + .38 : 14, b = d < 0 ? -14 : L - .38;
    const goods = d < 0 ? [2, 2, 11, 8, 10] : [7, 31, 12, 15, 15];
    for (let i = 0; i < 5; i++) display(k, a + i * (b - a) / 5, a + (i + 1) * (b - a) / 5, 1.36, 5.38, .15, goods[i]);
    for (let i = 0; i <= 5; i++) k.box(a + i * (b - a) / 5, 1.35, .33, .14, .32, 4.3, AL, 0, FLOOD);
    k.box(x, 5.24, .26, w, .29, .67, CU, 0, FLOOD);
    k.box(36 * d, 4.81, .64, 5.47, .57, 1.18, d < 0 ? C('#883733') : INK, 0, -1, true);
    k.sign(d < 0 ? 'cafe' : 'home', 36 * d, 5.4, 1.26, 6.76);
    k.box(x, .02, 1.03, w, 1.07, 1.34, SL); steps(k, 34 * d, 2.1, 5.6, 8, SL);
  } yield;

  // The bowed glass front between the twin piers. Keep the name in plain letters.
  const r = 15.6, z = -12.35, f = .63, lo = Math.PI / 2 - f, hi = Math.PI / 2 + f;
  k.turn(0, 1.36, z, [[r, 0], [r, 4.89]], GL, 22, { ...glass(.96), per: 11 * 2.076, v: y => y * .69 }, lo, hi);
  k.turn(0, 6.25, z, [[r, 0], [r, 16.01]], GL, 22, { ...glass(.46), per: 11 * 1.776, v: y => y * .81 }, lo, hi);
  for (let i = -5; i <= 5; i++) {
    const t = i * f / 5.5; k.box(r * Math.sin(t), 1.36, z + r * Math.cos(t), .046, .085, 20.9, AL, -t, FLOOD);
  }
  for (const y of [6.15, 14.9, 21.64]) k.turn(0, y, z, [[r, 0], [r + .16, 0], [r + .16, .79], [r - .02, .79]], SAND, 22, FLOOD, lo, hi);
  k.sign('mega', 0, 10.63, 3.47, 16.65, 0, 0, 15.82);
  k.lid([...Array.from({ length: 23 }, (_, i) => { const a = hi - 2 * f * i / 22; return [r * Math.cos(a), z + r * Math.sin(a)]; }), [9.3, -1.1], [-9.3, -1.1]], 22.36, CU);
  for (const d of [-1, 1]) {
    k.box(d * 11.75, 0, -.65, 2.83, 2.15, 24.23, SAND, 0, FLOOD);
    k.box(d * 13.98, 0, .25, .54, 1.55, 24.41, CU, 0, FLOOD);
    for (let i = 1; i < 13; i++) k.box(d * 11.65, i * 1.8, 1.53, 2.64, .04, .045, ST);
    k.turn(d * 12, 1.36, 2.6, [[.67, 0], [.67, .45], [.47, .63], [.47, 10.4, CU], [.48, 17.8], [.49, 22.3], [.7, 22.45], [.7, 23.1]], AL, 10, FLOOD);
    for (const y of [3.9, 4.23, 4.56, 11.65, 11.98, 12.31, 19.26]) k.turn(d * 12, y, 2.6, [[.58, 0], [.58, .14], [.45, .18]], ST, 10);
  } yield;
  // The bronze brow is open to the sky. A second, shallower fan shelters the door.
  for (const top of [true, false]) {
    const y = top ? 24 : 6.3, w = top ? 14.6 : 20, n = top ? 16 : 20, t = top ? .72 : .33;
    const point = (i, h, back = 0) => { const a = i * 2 / n - 1; return [a * w, y + h, (top ? 7.9 : 6.9) - a * a * (top ? 6.7 : 4.7) - back]; };
    for (let i = 0; i < n; i++) {
      const a = point(i, 0), b = point(i + 1, 0), c = point(i + 1, t), d = point(i, t);
      k.face([a, b, c, d], CU, FLOOD).face([d, c, point(i + 1, t, 1), point(i, t, 1)], ST).face([point(i, 0, 1), point(i + 1, 0, 1), b, a], CU);
      k.face([point(i + 1, t, 1), point(i + 1, 0, 1), point(i, 0, 1), point(i, t, 1)], SAND);
      const q = [a[0], y + .12, -.08], p = [b[0], y + .12, -.08];
      if (!top || i < 4 || i >= n - 4) {
        const P = [point(i, .12), point(i + 1, .12), p, q];
        k.face(P, C('#77a4b5'), { ...glass(.25), uv: P.map(([x, , v]) => [x * .825, v * 1.4]) });
        k.bar(a, q, top ? .18 : .095, AL);
        if (i === n - 1 || top && i === 3) k.bar(b, p, top ? .18 : .095, AL);
      }
      if (i % 2 === 0) k.box(a[0], y - .12, a[2] - .21, .14, .14, .13, top ? LAMP : [.84, .93, 1], 0, GLOW, true);
    }
    for (const i of [0, n]) k.face([point(i, 0), point(i, t), point(i, t, 1), point(i, 0, 1)], CU);
  }
  for (const x of [-7, -4.2, -1.4, 1.4, 4.2, 7]) k.bar([x, 14.98, z + Math.sqrt(r * r - x * x)], [x * 1.12, 24, 7.6 - .0394 * x * x], .068, AL);
  yield;
  // Round revolving door, raised landing, curved beds and broad dark steps.
  k.box(0, .02, 2.8, 14.1, 2.81, 1.34, SL); steps(k, 0, 5.61, 8.65, 8, SL);
  revolving(k, 0, 1.36, 3.04, 2.25, .96);
  k.turn(0, 4.16, 3.04, [[2.43, 0], [2.43, .11]], [.84, .93, 1], 16, GLOW, 0, Math.PI);
  // Side doors follow the curve. The pale lobby shows through below the canopy.
  for (const d of [-1, 1]) {
    const t = .354 * d, [x, , v] = k.W(r * Math.sin(t), 0, z + r * Math.cos(t));
    k.at(x, 0, v, e.a - t);
    pane(k, -2.15, 2.15, 1.36, 5.69, .14, GL, { ...glass(.96), uv: [[0, 3.36], [0, 0], [4.152, 0], [4.152, 3.36]] });
    for (const u of [-2.13, 0, 2.13]) k.box(u, 1.36, .22, .068, .085, 4.33, AL, 0, FLOOD);
    for (const u of [-.2, .2]) k.box(u, 2.16, .34, .04, .09, 1.22, INK);
    for (const y of [4.34, 5.69]) k.box(0, y, .24, 2.21, .09, .13, AL);
    along(k, e);
  }
  for (const d of [-1, 1]) {
    for (const x of [8.7, 16.6]) k.turn(x * d, 0, x > 10 ? 3.23 : 5.05, [[.2, 0], [.2, 6.35]], AL, 8, FLOOD);
    const P = [[9, 3], [9, 5.2], [9.8, 6.75], [12, 7.35], [19, 7.35], [21.5, 6.7], [22.5, 5.3], [22.5, 3]].map(([u, v]) => [u * d, v]);
    if (d < 0) P.reverse();
    k.prism(P, .03, 1.51, SL, { tc: C('#566b34') }).slabs(P, 1.42, 1.42, 1, .14, .16, ST, FLOOD);
    for (const x of [10.75, 13.3, 16, 18.6, 21]) k.turn(d * x, 1.49, 5.6, [[1.14, 0], [1.27, .3], [.9, .78], [.04, .92]], C('#66803d'), 7);
    for (const u of [12.26, 18.98]) {
      k.turn(d * u, 1.52, 6.88, [[.1, 0], [.065, .81]], INK, 6);
      k.turn(d * u, 2.32, 6.88, [[.14, 0], [.17, .3], [.01, .34]], LAMP, 6, GLOW);
    }
    k.turn(d * 15.6, 1.55, 4.2, [[1.06, 0], [.92, 1.6], [.18, 3.3], [.04, 3.4]], C('#456131'), 8);
  } yield;
  rooflight(k, 0, H - .7, -38.5, 8.25, 23.8, 2.45);
  for (const d of [-1, 1]) {
    k.box(d * 25, H - .7, -62, 7, 4.7, 2.37, C('#b2aa9c'), 0, { k: VAULT, s: .98, H: 400 });
    for (const side of [-1, 1]) {
      k.box(d * 25, H - .52, -62 + 4.75 * side, 5.8, .09, 1.84, SL);
      for (let j = 0; j < 7; j++) k.box(d * 25, H - .4 + j * .25, -62 + 4.86 * side, 5.76, .06, .1, AL);
    }
    k.box(25 * d, H + 1.67, -62, 7.15, 4.85, .19, ST);
    k.box(d * 25.6, H - .7, -40, .33, 19, .33, AL);
    for (const v of [-21, -42]) {
      k.box(28 * d, H - .7, v, 4.2, 2, .28, SL);
      for (let i = -1; i <= 1; i++) cooler(k, 28 * d + i * 2.5, H - .42, v, 1.08, 1.75, 1.27);
    } yield;
  }
}

// Dark framing, with a narrow inset line of warm light around selected windows.
function frame(k, a, b, y, t, v, c, s, lit = true) {
  pane(k, a, b, y, t, v, INK, -1);
  pane(k, a + .14, b - .14, y + .14, t - .14, v + .05, c, glass(s));
  if (lit) {
    for (const h of [y, t]) pane(k, a, b, h - .05, h + .05, v + .1, LAMP, GLOW);
    for (const x of [a, b]) pane(k, x - .05, x + .05, y, t, v + .1, LAMP, GLOW);
  }
}

// Sliding doors in a metal surround, with handles, a transom and a shallow hood.
function doors(k, x, y, v, w, d, c) {
  frame(k, x - w, x + w, y, y + 3.75, v, INK, .35, false);
  for (let i = -2; i <= 2; i++) k.box(x + w * i / 2, y, v + .1, .065, .06, 3.7, AL);
  for (const u of [x - .15, x + .15]) k.box(u, y + .78, v + .16, .04, .07, 1.04, ST);
  k.box(x, y + 2.65, v + .12, w, .11, .13, AL);
  k.box(x, y + 3.8, v + d / 2, w + .58, d / 2, .21, c, 0, FLOOD, true);
  k.box(x, y + 3.76, v + d, w + .53, .035, .07, LAMP, 0, GLOW);
  for (const u of [x - w, x + w]) k.bar([u, y + 3.98, v + d - .25], [u, y + 5.3, v - .05], .064, AL);
}

// Tablo Mall. The long Kirkuk Street elevation in the old mall photos, and the lit
// corner by the stadium in more recent views. Roof and service walls estimated.
function* tablo(k) {
  const R = B.tab, e = edge(R, 0), H = 18.6, L = e.l / 2, IV = C('#f0dfb9'), GR = C('#97999d'), CU = C('#b06b39'), BL = C('#143858'), DK = C('#635949');
  k.lit = .18;
  // The south kerb comes right up to the wall. Keep the coping and parapet inside it.
  k.ring(R, 0, H - .72, GR, { k: VAULT, s: .95, H }).lid(R, H - .72, C('#bdb6a6'));
  k.rim(grow(R, -.32), H - .73, .84, .32, ST);
  for (const i of [2, 3, 4, 5]) {
    const a = edge(R, i), n = Math.round(a.l / 3.8);
    along(k, a);
    for (let j = 1; j < n; j++) {
      const u = a.l * (j / n - .5);
      for (const y of [8, 13.45]) frame(k, u - .8, u + .8, y, y + 1.86, .04, BL, .63, false);
    }
    pane(k, -a.l / 2, a.l / 2, 0, 1.18, .035, DK, -1);
    for (const y of [6.4, 11.9, 17.4]) pane(k, -a.l / 2, a.l / 2, y, y + .24, .064, ST, -1);
  } yield;
  // Cream panel joints, high bands of windows and glazed balcony openings below.
  const wing = (a, b, y, t, v, c) => {
    k.box((a + b) / 2, y, v * .5, (b - a) / 2, v * .5, t - y, c, 0, FLOOD, true);
    const m = Math.round((b - a) / 1.8), line = mul(c, .67);
    for (let i = 1; i < m; i++) { const u = a + i / m * (b - a); pane(k, u - .014, u + .014, y, t, v + .016, line, FLOOD); }
    for (let h = y + 1.65; h < t; h += 1.65) pane(k, a, b, h, h + .03, v + .016, line, FLOOD);
  };
  const windows = (a, b, n, v) => {
    frame(k, a, b, 12.36, 16.34, v, BL, .25);
    const cols = Math.round((b - a) / 1.65), dx = (b - a) / cols;
    for (let j = 0; j < cols; j++) {
      const u = a + j * dx;
      pane(k, u + .13, u + dx - .13, 15.62, 16.12, v + .09, [.54, .39, .19], GLOW);
      k.box(u + dx, 12.35, v + .12, .046, .068, 4, INK);
    }
    for (let j = 0; j < n; j++) {
      const m = (b - a) / n, x = a + (j + .5) * m, w = m * .36;
      k.box(x, 7.54, v, w + .17, .13, 3.45, ST, 0, FLOOD);
      display(k, x - w, x + w, 7.7, 10.81, v + .17, [10, 12, 8, 31][j]);
      pane(k, x - w, x + w, 7.68, 8.49, v + .22, BL, glass(.18));
      k.box(x, 8.46, v + .25, w, .076, .087, AL);
    }
  };
  // The upper windows bow out on both sides of the bronze corner pier.
  const bow = (x, w) => {
    const f = .5, r = w / Math.sin(f), z = 1.11 - r * Math.cos(f), a = Math.PI / 2;
    const turn = (y, p, c, o) => k.turn(x, y, z, p, c, 14, o, a - f, a + f);
    turn(12.32, [[r, 0], [r, 4.02]], BL, { ...glass(.28), per: 9 * 1.668 });
    for (let j = 0; j < 9; j++) {
      const b = a - f + j * 2 * f / 9;
      k.turn(x, 15.62, z, [[r + .046, 0], [r + .046, .5]], [.54, .39, .19], 2, GLOW, b + .01, b + 2 * f / 9 - .01);
    }
    for (const y of [12.18, 16.37]) {
      turn(y - .27, [[r - 2.3, 0], [r + .29, 0], [r + .29, .37], [r - 2.3, .37]], ST, FLOOD);
      turn(y + .05, [[r + .32, 0], [r + .32, .11]], LAMP, GLOW);
    }
  };
  along(k, e);
  wing(-L + .28, L, 16.46, H, .92, GR);
  wing(-L + .2, -38, 5.3, 16.46, .76, GR);
  for (let x = -55; x < -38; x += 3.5) for (const y of [7.3, 13.16]) frame(k, x - .72, x + .72, y, y + 1.68, .8, BL, .64, false);
  for (const [a, b, n] of [[-38, -6, 3], [6, L - 4.1, 4]]) {
    wing(a, b, 0, 6.12, .28, IV); wing(a, b, 6.12, 16.48, 1.02, IV);
    windows(a + .72, b - (a < 0 ? .68 : 13.8), n, 1.07);
    k.box((a + b) / 2, .05, .33, (b - a) / 2, .07, .62, DK);
    k.box((a + b) / 2, 6, .86, (b - a) / 2, .35, .18, ST, 0, FLOOD, true);
  }
  bow(L - 10.8, 6.55);
  frame(k, -6, 6, 1.38, 16.47, .14, BL, .44, false);
  for (const d of [-1, 1]) {
    k.box(d * 5.93, .01, .81, .45, .86, 16.54, CU, 0, FLOOD);
    k.box(d * 4.58, 0, 2.1, .36, 2.11, 1.54, ST);
  }
  k.box(0, 0, 1.84, 5.48, 1.85, 1.53, DK); steps(k, 0, 3.69, 4.22, 9, DK);
  doors(k, 0, 1.53, .26, 4.55, 3.53, AL);
  k.sign('tablo', 0, 11, .4, 10.8);
  const corner = [[L - 4.38, -4.32], [L - 4.38, 1.74], [L - .21, 1.74], [L + 1.6, -.22], [L + 1.6, -4.32]];
  k.prism(corner, 0, H + .12, CU, { f: FLOOD, tc: GR });
  k.slabs(corner, H, H, 1, .09, .19, ST);
  for (const h of [3.4, 6.13, 11.91, 16.47]) k.slabs(corner, h, h, 1, .055, .075, mul(CU, .72));
  k.sign('tablo', L - 2.28, 14.13, 1.85, 5.48);
  for (const y of [.43, 6.14]) frame(k, L - 11, L - 5.02, y, y + 4.8, 1.14, BL, .52, false);
  yield;
  // Stadium side. A taller glass bay, a small second entrance and the rounded end.
  const north = edge(R, 1), W = north.l / 2;
  along(k, north);
  wing(-W, W, 0, H, .5, IV);
  k.sign('tablo', -W + 2.25, 14.13, 1.74, 5.48);
  wing(-W + 4.23, -4, 11.58, H, .8, IV); wing(9.5, W, 11.58, H, .8, IV);
  bow(-W + 10, 5.75); windows(-W + 16.16, -4.4, 1, .91); windows(10.18, W - .6, 2, .91);
  frame(k, -W + 6, -W + 14.2, 7.9, 10.68, .58, BL, .6, false);
  k.box(-W + 7.95, .01, 2.12, 3.73, 1.65, .32, DK);
  steps(k, -W + 7.95, 3.77, 3.73, 2, DK);
  doors(k, -W + 7.95, .34, .57, 3.08, 3.45, DK);
  k.box(2.85, 0, .66, 6.85, .91, H + 1.13, GR, 0, FLOOD);
  frame(k, -2.52, 8.22, .58, 16.24, 1.62, BL, .49); k.sign('tablo', 2.85, 17.89, 1.81, 12.7);
  for (const u of [-3.81, 9.51]) k.box(u, 0, 1.67, .21, .25, H + 1.49, ST, 0, FLOOD);
  for (const u of [-18.9, -9, 16, 26]) {
    k.box(u, .04, 1.68, 3.32, .91, .66, GR);
    for (const j of [-2, 0, 2]) k.turn(u + j, .69, 1.68, [[.86, 0], [.98, .44], [.71, .91], [.04, 1.08]], C('#62763c'), 7);
    for (const j of [-2.8, 2.8]) k.box(u + j, .63, 2.55, .13, .11, .16, [.34, 1, .69], 0, GLOW);
  } yield;
  // The hall runs lengthwise. Keep the lights low and in line along it.
  const [x, , z] = along(k, e).W(0, 0, -30), Y = H - .72;
  k.at(x, 0, z, e.a + Math.PI / 2);
  for (const v of [-22, 22]) {
    rooflight(k, 0, Y, v, 4.64, 16.72, 1.17);
    for (const u of [-17, 17]) {
      k.box(u, Y, v, 2.8, 7.54, .28, DK);
      for (const j of [-5.42, -1.8, 1.8, 5.42]) cooler(k, u, Y + .28, v + j, 2.23, 1.46, 1.37);
    } yield;
  }
  for (const d of [-1, 1]) {
    k.box(14.72 * d, Y, -6.65 * d, .31, 35.24, .33, GR);
    k.box(17 * d, Y, -47 * d, 4.3, 6, 2.18, GR, 0, { k: VAULT, s: .96, H: 400 });
    k.box(17 * d, Y + 2.18, -47 * d, 4.4, 6.1, .2, ST);
  }
}

// A run of glass shops and the steel rack over their windows.
function arcade(k, a, b, n, d, c, signs = {}) {
  const w = (b - a) / n;
  const goods = [10, 9, 31, 14, 11, 7, 12, 16, 8, 10, 11, 2, 31];
  k.box((a + b) / 2, 4.32, d * .5, (b - a) / 2, d * .5, .34, c, 0, -1, true);
  for (let i = 0; i <= n; i++) {
    const u = a + i * w;
    k.box(u, .04, .31, .2, .23, 4.5, c);
    k.box(u, 4.24, d * .51, .14, d * .54, .62, c, 0, -1, true);
    if (d > 2) k.box(u, 0, d - .2, .13, .14, 4.5, c);
    if (i === n) break;
    const x = u + w / 2, sign = signs[i];
    display(k, u, u + w, .08, 4.7, .18, sign === 'cafe' ? 2 : sign === 'home' ? 15 : goods[i % goods.length]);
    k.box(x, 4.23, d - .44, .52, .09, .1, LAMP, 0, GLOW, true);
    if (sign) {
      k.box(x, 4.46, .83, 3.5, .2, 1.91, c);
      k.sign(sign, x, 5.43, 1.09, 6.8);
    }
  }
  k.box((a + b) / 2, 4.19, d, (b - a) / 2, .12, .77, c);
}

// Grand Majidi Mall. Pirmam Street faces the long stepped edge, with the entry
// on its 40 m projection. The roof layout follows the project perspective.
function* grandMajidi(k) {
  const R = B.gmj, H = 16.54, Y = H - .65, front = edge(R, 5), door = edge(R, 7);
  const IV = C('#f6f4ee'), BE = C('#d8d1c6'), GR = C('#92928d'), IR = C('#28333a'), BLUE = C('#205661');
  k.lit = .24;
  k.ring(R, 0, Y, BE).lid(R, Y, C('#cfcabf'));
  k.rim(grow(R, -.3), Y - .05, .7, .3, BE).slabs(R, H - .03, H - .03, 1, .17, .24, IR);
  // Rectangular limestone courses and an unbroken strip of light at the parapet.
  for (let i = 0; i < R.length; i++) {
    const side = edge(R, i), w = side.l / 2;
    along(k, side);
    for (let y = 1; y < H; y += 1.21) pane(k, -w, w, y, y + .034, .038, mul(BE, .56), -1);
    for (let j = 1; j < Math.round(w / 1.52); j++) {
      const u = w * (2 * j / Math.round(w / 1.52) - 1);
      pane(k, u - .016, u + .016, .02, H, .042, mul(BE, .65), -1);
    }
    if (i !== 2) pane(k, -w, w, H - .23, H - .09, .24, LAMP, GLOW);
    if (i === 2 || i === 3 || i === 4) {
      const n = Math.floor(side.l / 14), b = side.l / n;
      k.box(0, 0, .1, w, .13, .86, GR);
      for (let j = 0; j < n; j++) {
        const u = (j + .5) * b - w;
        k.box(u - b / 2 + .24, 0, .18, .24, .28, H - .24, IV);
        if (j % 4 === 1) {
          k.box(u, 0, .16, 3.67, .19, 4.5, IR);
          pane(k, u - 3.36, u + 3.36, 0, 4.27, .41, GR, { k: 35, H: -1 });
          k.box(u, 4.43, .68, 4, .66, .28, IR, 0, -1, true);
        } else frame(k, u - 2.86, u + 2.86, 8.5, 11.25, .16, BLUE, .53, false);
        if (i !== 2) for (const h of [6, 6.29, 6.58]) k.box(u, h, .31, b / 2 - .34, .19, .095, IR);
      }
    } yield;
  }
  // Upper terrace. Long sun shades above the dark rail and the patterned screens.
  const terrace = (a, n) => {
    const b = a + 8.8 * n;
    pane(k, a, b, 4.75, 15.33, .16, IR, -1);
    pane(k, a, b, 10.1, 15.05, .23, BLUE, glass(.67));
    for (let i = 0; i < n; i++) {
      const u = a + i * 8.8;
      for (const x of [u + 2.2, u + 6.6]) k.sign('screen', x, 7.44, .58, 4.4);
      k.box(u + 4.4, 9.68, .45, 4.4, .17, 1.21, IR);
      k.box(u + 4.4, 10.91, .43, 4.45, .3, .11, GR);
      for (let j = 0; j < 20; j++) {
        const x = u + (j + .5) * .44;
        pane(k, x - .047, x + .047, 9.71, 10.89, .66, GR, -1);
        k.box(x, 14.97, 1.49, .078, 1.46, .21, IR, 0, -1, true);
      }
      for (const z of [.56, 2.94]) k.box(u + 4.4, 14.77, z, 4.26, .14, .51, IR, 0, -1, true);
    }
    for (let i = 0; i <= n; i++) k.box(a + i * 8.8, 4.62, .46, .22, .37, 10.62, IV);
  };
  along(k, front); arcade(k, -62.47, 62.31, 24, 3.21, IR, { 1: 'home', 20: 'cafe' });
  terrace(4.12, 6); yield;
  // Narrow vertical reveals between the glazed end bay and the terrace.
  terrace(-61.65, 2);
  for (let i = 0; i < 8; i++) {
    const u = -40.91 + 5.65 * i;
    k.box(u, 5.94, .14, .47, .14, 8.42, IV);
    pane(k, u - .32, u + .32, 6, 14.3, .32, BLUE, glass(.46));
    k.box(u, 5.86, .36, .42, .21, .18, IR);
  }
  along(k, edge(R, 0)); arcade(k, -15.16, 15.16, 6, 2.48, IR);
  for (const h of [7.31, 12.07]) frame(k, -11.87, 12.46, h, h + 2.94, .12, BLUE, .34, false);
  for (const j of [-1, 1]) k.box(j * 4.24, 5, .28, .24, .27, 10.12, IV);
  for (const i of [6, 8]) {
    const e = edge(R, i); along(k, e);
    frame(k, -1.83, 1.83, .11, 14.43, .18, BLUE, .49, false);
    k.box(0, 0, .17, e.l / 2, .18, .91, IR);
  } yield;
  // A double white frame round two storeys of glass. Twin revolving doors behind
  // the deep suspended canopy, with cut metalwork on the underside.
  k.at(0, 0, 0); k.lit = .55;
  const P = [R[6], R[7], R[8], R[0]], T = 20.58, w = door.l / 2;
  k.prism(P, Y, T, IV, { tc: BE }).slabs(P, T - .12, T - .12, 1, .21, .17, LAMP, GLOW);
  along(k, door);
  k.box(0, 0, .23, w, .31, T, IV);
  k.box(0, .03, .63, w - .56, .19, 19.86, IR);
  k.box(0, .06, .83, w - .9, .22, 19.47, BE);
  for (const d of [-1, 1]) {
    k.box(d * (w - 1.01), 0, 1.06, .056, .07, 19.57, LAMP, 0, GLOW);
    for (const u of [16.84, 16.03]) k.box(d * u, 0, 1.21, .43, .54, 16.87, u > 16.5 ? IR : IV);
    k.box(d * 17.96, .02, 1.09, 2.02, .75, 6.27, IR);
  }
  k.box(0, 19.43, 1.05, w - 1.05, .08, .12, LAMP, 0, GLOW);
  k.box(0, 16.91, 1.12, 17.27, .62, .32, IR);
  k.box(0, 16.48, 1.42, 16.48, .6, .47, IV);
  k.box(0, 11.44, 1.08, 15.7, .12, 5.04, IV, 0, FLOOD);
  for (let i = -36; i <= 36; i++) k.box(i * .426, 11.44, 1.33, .064, .13, 5, IV);
  k.sign('gmajidi', 0, 13.97, 1.59, 21.53);
  frame(k, -15.69, 15.69, .09, 11.45, 1.16, BLUE, .93, false);
  for (let i = -8; i <= 8; i++) k.box(i * 1.94, 0, 1.28, .075, .13, 11.64, IR);
  for (const h of [3.53, 6.36, 11.24]) k.box(0, h, 1.5, 15.65, .37, .26, IR);
  k.box(0, 6.21, 3.51, 16.7, 2.42, .64, IR, 0, -1, true);
  for (let i = -3; i <= 3; i++) {
    const x = i * 4.71;
    k.sign('screen', x, 6.15, 3.52, 4.69, 0, -Math.PI / 2);
    k.bar([x, 6.83, 5.69], [x, 11.47, 1.57], .075, IR);
  }
  for (let i = -3; i < 3; i++) k.bar([i * 5.47, i % 2 ? 6.76 : 11.39, i % 2 ? 5.77 : 1.57], [(i + 1) * 5.47, i % 2 ? 11.39 : 6.76, i % 2 ? 1.57 : 5.77], .113, AL);
  k.box(0, 6.27, 5.95, 16.69, .036, .086, LAMP, 0, GLOW);
  for (const d of [-1, 1]) {
    revolving(k, d * 2.84, .07, 1.26, 1.94);
    k.box(d * 18.04, .03, 4.22, 1.71, 2.36, .58, ST);
    for (const z of [2.97, 4.84]) for (const x of [17.2, 18.76]) {
      k.turn(x * d, .58, z, [[.58, 0], [.72, .67], [.43, 2.44], [.09, 3.18]], C('#476433'), 7);
    }
  } yield;

  // On the short end, the glazed barrel comes through above the covered walk.
  const end = edge(R, 1), A = end.l / 2, r = 8.26, mid = -A + 74.55;
  k.lit = .22; along(k, end);
  for (const [a, b] of [[-A + .24, mid - 11.41], [mid + 11.41, A - .24]]) {
    const n = Math.round((b - a) / 7);
    arcade(k, a, b, n, 2.37, IR);
    for (let j = 0; j < n; j++) {
      const u = a + j * (b - a) / n;
      k.box(u, 4.88, .32, .27, .44, 10.5, IV);
      frame(k, u + .58, u + (b - a) / n - .57, 9.36, 13.56, .23, BLUE, .24, false);
    }
  }
  frame(k, mid - r, mid + r, .06, Y + .64, .49, BLUE, .85, false);
  for (const d of [-1, 1]) {
    k.box(mid + d * (r + 1.36), 0, .22, 1.36, .44, H, IV);
    doors(k, mid + d * 3.74, .07, .6, 3.2, 1.44, IR);
  }
  k.box(mid, 5.27, 2.24, 8.83, 2.16, .43, IR, 0, -1, true);
  for (let i = -4; i <= 4; i++) k.bar([mid + 2 * i, 5.63, 4.22], [mid + 2 * i, 9.15, .42], .085, IR);
  k.sign('gmajidi', mid, 11.54, .91, 14.7);
  yield;
  // Long central vault with a shorter parallel light and two shallow hip roofs.
  k.lit = .08;
  rooflight(k, mid, Y, -76, r, 76.55, 4.83);
  along(k, front);
  const [x, , z] = k.W(28, Y, -31.6);
  k.at(x, 0, z, front.a + Math.PI / 2); rooflight(k, 0, Y, 0, 8.67, 26.62, 3.8);
  along(k, front);
  for (const u of [-28, 84]) {
    k.box(u, Y, -31.6, 15.41, 13.43, .54, BE);
    const corn = (x, z) => [[u - x, -31.6 - z], [u - x, -31.6 + z], [u + x, -31.6 + z], [u + x, -31.6 - z]];
    const p = corn(15.16, 13.22), q = corn(5.8, 4.17);
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4, h = Y + .54, l = h + 4.26;
      const a = [p[j][0], h, p[j][1]], b = [p[n][0], h, p[n][1]], c = [q[n][0], l, q[n][1]], d = [q[j][0], l, q[j][1]];
      k.face([a, b, c, d], BLUE, { ...glass(.44), uv: [[-14.2, 0], [14.2, 0], [5.3, 13.6], [-5.3, 13.6]] });
      for (let i = 0; i < 8; i++) k.bar(a.map((v, t) => v + (b[t] - v) * i / 8), d.map((v, t) => v + (c[t] - v) * i / 8), .12, AL);
    }
    k.lid(q, Y + 4.8, BLUE, glass(.44)); k.slabs(q, Y + 4.74, Y + 4.74, 1, .16, .16, AL);
  } yield;
  // Group the plant around the solid parts of the roof.
  for (const u of [-39, 7, 52, 97]) {
    k.box(u, Y, -107, 11.6, 6.7, .32, GR);
    for (let j = -2; j <= 2; j++) for (const v of [-104, -110]) cooler(k, u + j * 4.38, Y + .32, v, 1.92, 1.79, 1.69);
    k.box(u, Y, -123.36, .46, 10.24, .48, AL);
    k.box(u, Y, -132.6, 8.9, 3.13, 2.02, GR, 0, { k: VAULT, s: .97, H: 400 });
    k.box(u, Y + 2.02, -132.6, 9.24, 3.38, .18, ST); yield;
  }
  k.box(115, Y, -25, 11, 15.42, 5.22, BE, 0, { k: VAULT, s: .96, H: 400 });
  k.box(115, Y + 5.22, -25, 11.24, 15.68, .38, ST);
}

// Ankawa Mall. The opening photos show the entrance between unequal wings. The
// southeast corner, rear elevations and arrangement of plant are estimates.
function* ankawa(k) {
  const R = B.ank, H = 14.7, Y = H - .61, ST = C('#d6d4cd'), PE = C('#eeeade'), SL = C('#545864'), DV = C('#202b38'), GO = C('#b69060'), DK = C('#514744');
  k.lit = .15;
  k.ring(R, 0, Y, ST, { k: VAULT, s: .96, H }).lid(R, Y, C('#bdb9ad'));
  k.rim(grow(R, -.3), Y - .02, .66, .3, AL).slabs(R, H - .08, H - .08, 1, .24, .25, ST);
  // Plain rear and end with slim high windows and shuttered service doors.
  for (const i of [1, 2]) {
    const e = edge(R, i), m = Math.round(e.l / 9), b = e.l / m;
    along(k, e);
    for (const y of [4.35, 9.17]) k.box(0, y, .11, e.l / 2, .16, .18, SL);
    for (let j = 0; j < m; j++) {
      const u = (j + .5) * b - e.l / 2;
      k.box(u - b / 2 + .22, 0, .09, .2, .21, H - .1, AL);
      frame(k, u - 2.6, u + 2.6, 10.5, 12.46, .14, DV, .44, false);
      if (j % 3 === 0) {
        pane(k, u - 2.12, u + 2.12, 0, 3.8, .13, SL, { k: 35, H: -1 });
        k.box(u, 3.88, .59, 2.45, .68, .2, AL, 0, -1, true);
      }
    }
  } yield;
  // Long shopping front with a band of blue glass. Short return with folded panels.
  for (const i of [3, 4, 0]) {
    const e = edge(R, i), w = e.l / 2, a = i === 0 ? -w + 11 : -w, b = i === 4 ? w - 11 : w, x = (a + b) / 2, d = (b - a) / 2, m = Math.round(d / 2.68);
    along(k, e);
    k.box(x, 0, .06, d, .08, .61, DK);
    k.box(x, 4.65, .31, d, .44, .32, PE, 0, FLOOD, true);
    pane(k, a, b, 5, 11.94, .12, ST, FLOOD);
    pane(k, a, b, 12.04, 14.27, .12, DV, glass(.28));
    for (let j = 0; j < m; j++) {
      const u = a + j * 2 * d / m, r = u + 2 * d / m;
      display(k, u, r, .67, 4.68, .18, [9, 31, 11, 8, 10, 12, 14, 27, 16, 25][(j + i) % 10]);
      k.box(u, .09, .29, .125, .23, 4.68, AL);
      if (i !== 0 || j >= 2) frame(k, u + .08, r - .08, 5.21, i === 0 ? 8.6 : 9.47, .18, DV, .57, false);
      k.box(u, 11.95, .14, .09, .23, 2.5, ST);
      k.box(u + d / m, 11.86, .43, .34, .16, .1, LAMP, 0, GLOW);
    }
    for (const y of [11.76, 14.28]) k.box(x, y, .28, d, .33, .22, ST, 0, -1, true);
    pane(k, a, b, 14.38, 14.49, .67, LAMP, GLOW);
    if (i === 0) for (let j = 0; j < 4; j++) {
      const u = a + 2.32 * j;
      k.box(u, 4.89, .24, 1.27, .25, 9.69, PE, -.37);
      k.box(u + 1.14, 4.89, .96, .046, .047, 9.81, LAMP, 0, GLOW);
    }
    yield;
  }
  // The dark central curtain wall curves inward; the two horizontal fascias bow out.
  const r = (edge(R, 0).a + edge(R, 4).a) / 2;
  k.at(R[0][0], 0, R[0][1], r);
  k.box(0, 0, -5.06, 10.16, 5.28, 19.78, SL);
  k.box(0, 19.72, -4.92, 10.25, 5.43, .32, PE);
  k.turn(0, 1.19, 16.81, [[16, 0], [16, 17.65]], DV, 18, { ...glass(.36), per: 6 * 1.716 }, -Math.PI / 2 - .34, -Math.PI / 2 + .34);
  for (const d of [-1, 1]) {
    // Return the bronze cladding down each side of the tower to meet the shops.
    k.box(d * 10.18, 4.86, -4.8, .16, 5.16, 14.8, GO, 0, FLOOD);
    for (let j = 1; j <= 5; j++) k.box(d * 10.36, 4.99, -j * 1.7, .04, .055, 14.65, DK);
    k.box(d * 10.25, 1.21, -4.82, .12, 4.8, 3.48, DV, 0, glass(.25));
    k.box(d * 8.71, 4.84, .7, 1.58, 1.23, 15.18, GO, 0, FLOOD, true);
    k.box(d * 6.04, .05, .93, 1.21, 1.62, 19.9, ST);
    k.box(d * 9.99, 5.05, 1.99, .075, .09, 15.14, LAMP, 0, GLOW);
    for (let i = 0; i < 7; i++) pane(k, d * 8.58 + i * .37 - 1.15, d * 8.58 + i * .37 - 1.11, 5.05, 19, 1.98, ST, FLOOD);
    for (let j = 1; j < 11; j++) k.box(d * 6.09, 1.81 * j, 2.56, 1.13, .022, .048, SL);
  }
  k.box(0, 17.21, .87, 5.22, 1.76, .72, PE, 0, FLOOD, true);
  for (let i = -3; i <= 3; i++) k.box(1.43 * i, 17.13, 2.54, .1, .1, .1, LAMP, 0, GLOW, true);
  for (const top of [false, true]) {
    const y = top ? 19.14 : 5.09, z = top ? 3.48 : 5.13, w = top ? 10.6 : 9.29, f = Math.asin(w / 38), h = top ? 1.83 : 1.65;
    const band = (p, c, o) => k.turn(0, y, z - 38, p, c, 18, o, Math.PI / 2 - f, Math.PI / 2 + f);
    band([[32.37, 0], [38, 0], [38, h], [32.37, h]], DV, -1);
    for (const v of [0, h - .125]) band([[38.08, v], [38.08, v + .125]], LAMP, GLOW);
    for (const d of [-1, 1]) {
      const u = d * w, v = z - 38 + 38 * Math.cos(f);
      const x = u * 32.37 / 38, t = v - 5.63 * Math.cos(f);
      k.face([[u, y, v], [u, y + h, v], [x, y + h, t], [x, y, t]], DV);
      k.box(u, y, v + .04, .062, .07, h, LAMP, 0, GLOW);
    }
    for (let j = -9; j <= 9; j++) {
      const u = j * (w - .42) / 9;
      k.box(u, y - .101, z - .26 - u * u / 76, .09, .11, .123, LAMP, 0, GLOW, true);
    }
    k.sign(top ? 'ankKu' : 'ankEn', 0, y + h / 2, z + .18, top ? 10.52 : 15.4, 0, 0, 38.18);
  } yield;
  // Raised forecourt. A flight of dark treads between low, railed side ramps.
  k.box(0, 0, 2.25, 9.53, 2.45, 1.19, DK);
  steps(k, 0, 4.7, 8.18, 7, DK);
  for (const d of [-1, 1]) {
    doors(k, d * 2.29, 1.19, 1.76, 2.27, 2.7, AL);
    const u = d * 8.85, v = 4.7;
    k.face([[u - .69, 1.19, v], [u - .69, .02, 9.66], [u + .69, .02, 9.66], [u + .69, 1.19, v]], ST);
    for (const x of [u - .67, u + .67]) {
      k.face([[x, 0, v], [x, 1.19, v], [x, .02, 9.66]], DK);
      k.bar([x, 2.11, v], [x, .94, 9.66], .064, AL);
      for (let i = 0; i <= 3; i++) k.box(x, 1.16 - .39 * i, v + 1.65 * i, .041, .041, .96, AL);
    }
  }
  along(k, edge(R, 1));
  for (const u of [-26, 6, 38]) {
    k.box(u, Y, -7.2, 6.33, 2.18, .22, SL);
    for (const i of [-4.52, -1.51, 1.51, 4.52]) cooler(k, u + i, Y + .22, -7.2, 1.23, 1.55, 1.47);
    k.box(u, Y, -14.5, .39, 5.17, .34, AL);
    k.box(u + .74, Y, -14.5, .17, 5.17, .23, SL);
    k.box(u, Y, -22.2, 4.96, 2.96, 1.57, ST, 0, { k: VAULT, s: .94, H: 400 });
    k.box(u, Y + 1.57, -22.2, 5.07, 3.07, .19, AL);
    for (const d of [-1, 1]) k.box(u, Y + .18, -22.2 + d * 2.97, 3.84, .056, 1.18, SL, 0, { k: 35, H: -1 });
  }
}

// The convex sides face Gulan Street. One has continuous ribbons, the other
// staggered pairs of windows. Both wrap round a high, glazed room at the back.
function* gulanTower(k, hotel) {
  const R = grow(hotel ? B.g2 : B.g1, -.42), top = tallOf(150), cap = top - 5.25;
  const first = hotel ? 10 : 1, last = hotel ? 0 : 9, sky = C('#0c5839'), buff = C('#e8dabb');
  const flat = { k: GLASS, s: hotel ? .48 : .31, H: 400, y: -14.2 };
  k.at(0, 0, 0);
  k.ring(R, 14, cap, sky, flat).slabs(R, 14.2, 72.1, 3.4, .32, 1.11, buff);
  k.ring(R, cap, top - .8, buff).lid(R, top - .8, SLATE);
  k.rim(grow(R, -.33), top - .82, .82, .37, buff);
  k.slabs(R, cap - .25, cap - .25, 1, .38, .37, buff, FLOOD);
  for (let i = first; i !== last; i = (i + 1) % R.length) {
    const e = edge(R, i), n = Math.max(1, Math.round(e.l / 5.25)), w = e.l / n;
    along(k, e);
    for (let j = 0; j < n; j++) {
      const u = -e.l / 2 + (j + .5) * w;
      k.box(u, cap + 1.46, .04, w * .29, .08, 1.76, SLATE, 0, { k: 35, y: -cap, H: -1 });
      k.box(u, cap + 3.24, .08, w * .33, .2, .19, ST);
      if (!hotel) continue;
      for (let m = 0; m < 17; m++) {
        const y = 15.3 + m * 3.4, x = u + Math.sin(m * 1.73 + i * .74 + j) * w * .16;
        pane(k, x - .14 * w, x + .14 * w, y, y + 2.31, .135, buff, -1);
      }
    }
  } yield;
  // Tall stone ends, a dark shaft and projecting glass crescent between them.
  const end = edge([R[last], R[(last + 1) % R.length]], 0), other = edge(R, (first + R.length - 1) % R.length);
  for (const e of [end, other]) {
    along(k, e);
    k.box(0, 14, .2, e.l * .24, .64, top - 14, ST);
    for (const u of [-1, 1]) k.box(u * e.l * .24, 14, .9, .11, .115, top - 14, AL, 0, FLOOD);
    k.box(0, cap, .18, e.l * .53, 1, top - cap, buff);
  }
  const back = edge([end.q, other.p], 0), w = back.l / 2;
  along(k, back);
  const P = Array.from({ length: 15 }, (_, i) => { const f = i / 7 - 1; return [f * w, 4.7 * (1 - f * f)]; });
  P.push([w - 2.2, -10.8], [0, -17.2], [2.2 - w, -10.8]);
  k.box(0, 14, -7, 4.75, 8.4, 64, C('#48535c'), 0, { k: VAULT, s: .98, H: 400 });
  for (const d of [-1, 1]) k.box(d * 4.7, 14, 1.44, .17, .08, 64, SLATE);
  k.box(0, 14, 1.5, 1.14, .32, 64, sky, 0, glass(.27));
  k.prism(P, 76.6, 86.4, sky, { ...glass(.24), tc: SLATE });
  k.face(P.map(([x, z]) => [x, 76.6, z]).reverse(), ST);
  for (const y of [76.6, 85.9]) k.slabs(P, y, y, 1, .49, 1.18, ST, FLOOD);
  k.rim(grow(P, -1.2), 86.38, 1.07, .38, ST);
  for (const d of [-1, 1]) {
    // The screens stand proud of the glass in a narrow bronze frame.
    const x = d * w;
    k.box(x, 14, -.8, 2.88, 2.12, 73.6, buff);
    pane(k, x - 2.47, x + 2.47, 14, 86.6, 1.38, INK, -1);
    for (let i = 0; i < 16; i++) {
      const y = 14.2 + i * 4.5;
      for (const f of [-1, 1]) {
        const a = x - f * 2.44, b = x + f * 2.44;
        k.face([[a, y, 1.48], [b, y + 4.24, 1.48], [b, y + 4.5, 1.48], [a, y + .26, 1.48]], ST, FLOOD);
        k.face([[a, y + 1.98, 1.48], [x, y + 4.24, 1.48], [x, y + 4.5, 1.48], [a, y + 2.24, 1.48]], buff);
      }
    }
    for (const f of [-1, 1]) k.box(x + 2.53 * f, 14, 1.47, .11, .15, 73.5, ST, 0, FLOOD);
    for (let j = 0; j < 3; j++) cooler(k, d * (9 + j * 3.2), 86.4, -4.4, 1.31, 1.86, 1.54);
    k.box(d * 11.5, 86.4, -8, 6.3, .15, 1.81, buff);
  }
  k.box(0, 86.4, -7.7, 5.2, 4.7, 4.84, SLATE, 0, { k: VAULT, s: .96, H: 400 });
  k.box(0, 91.2, -7.7, 5.4, 4.9, .23, ST);
  k.turn(3.2, 91.42, -8, [[.19, 0], [.085, 5.7]], AL, 6);
  k.turn(3.2, 97, -8, [[.24, 0], [.24, .47], [.04, .54]], [1, .1, .06], 6, GLOW);
  yield;
}

// Gulan Mall. Mottled stone, glass shop fronts and the lit boxes along Gulan
// Street, from the street and rear photographs of Gulan Park. Keep all the
// advertising anonymous. The entrance positions and roof equipment are estimates.
const SLATE = C('#868484');
function* gulan(k) {
  const R = B.gm.map(p => [...p]), e = edge(R, 36), TA = C('#ead7bb'), DK = C('#243137'), TE = C('#10463c'), Y = 14.55;
  k.lit = .15;
  // The service lanes touch the mapped outline. Set back just the facing
  // walls and the three corners at the ends of the drives, in wall 36's frame.
  for (const [i, u, v] of [[0, 0, -1], [1, 0, -4.9], [5, 3.65, 0], [6, 1, 0], [15, -2.2, 0], [16, -4.6, 0], [35, 0, -2.4], [36, 0, -3.5], [37, 0, -3.5], [38, 0, -1.5], [39, 0, -1]]) {
    R[i][0] += u * e.nz + v * e.nx; R[i][1] += v * e.nz - u * e.nx;
  }
  const stone = (a, b, y, t, v, c = TA) => pane(k, a, b, y, t, v, c, { k: BRICK, s: .64, H: 400, uv: [[a, t], [a, y], [b, y], [b, t]].map(([x, h]) => [x * .39, 11.18 + h * .31]) });
  k.lid(R, Y, C('#b6afa6')).rim(grow(R, -.27), Y - .05, .71, .27, ST);
  for (let i = 0; i < R.length; i++) {
    const w = edge(R, i); along(k, w);
    stone(-w.l / 2, w.l / 2, 0, Y, 0);
    if (w.l > 6) pane(k, -w.l / 2, w.l / 2, .01, .55, .04, DK, -1);
  }
  // Office and hotel wings at the two open courts behind the towers.
  const X = grow(B.gx, -1.15);
  k.at(0, 0, 0);
  k.prism(X, 0, 6.4, TA, { k: BRICK, H: 400, s: .51 });
  k.prism(X, 6.4, 29.6, TE, { k: GLASS, s: .42, H: 400, tc: SLATE }).slabs(X, 6.4, 28, 3.4, .24, .45, DK);
  k.rim(grow(X, -.21), 29.5, 1, .42, ST);
  along(k, edge(X, 1));
  frame(k, -7.86, 7.86, 0, 5.24, .13, DK, .25, false);
  along(k, edge(X, 2));
  for (const u of [-6, 2, 10]) cooler(k, u, 29.6, -8, 2.26, 1.39, 1.25);
  const D = edge(R, 7);
  along(k, D);
  k.box(.2, 14.54, -9.37, 12.2, 9, 14.85, TE, 0, { k: GLASS, H: 400, s: .48, tc: SLATE });
  k.box(.2, 29.23, -9.37, 12.38, 9.14, .8, ST);
  frame(k, -11, 11, .34, 12.56, .3, TE, .26, false);
  doors(k, 0, 0, .55, 4.2, 4.75, ST);
  yield;
  // Two sizes of illuminated print and a stone lip casting a shadow underneath.
  function poster(x, h, w, v, name) {
    k.box(x, h - w / 4 - .17, v, w / 2 + .17, .105, w / 2 + .34, ST, 0, FLOOD);
    if (name === 'home' || name === 'cafe') {
      pane(k, x - w / 2, x + w / 2, h - w / 4, h + w / 4, v + .13, name === 'home' ? TE : C('#793732'), -1);
      k.sign(name, x, h, v + .18, .9 * w);
    } else k.sign(name, x, h, v + .13, w);
  }
  for (const i of [34, 35, 36, 1]) {
    const wall = edge(R, i), w = wall.l / 2, n = i === 35 ? 1 : 5;
    along(k, wall);
    k.box(0, 5.7, .38, w - .44, .43, 8.94, TA, 0, undefined, true);
    stone(.44 - w, w - .44, 5.7, 14.64, .87);
    const x = 0, prints = ['home', 'shirts', 'coffee', 'bags', 'cafe'];
    for (let j = 0; j < n; j++) {
      const u = (w - .72) * ((2 * j + 1) / n - 1), a = w / n;
      if (Math.abs(u - x) < 12) continue;
      poster(u, 10.22, 11.75, 1.04, prints[(j + i) % 5]);
      if (i === 1 || !j || j === n - 1) {
        for (let m = 0; m < 3; m++) display(k, u - a + .5 + (a * 2 - 1) * m / 3, u - a + .5 + (a * 2 - 1) * (m + 1) / 3, .24, 4.62, .09, [10, 7, 12][m]);
        pane(k, u - a + .4, u + a - .4, 4.62, 5.64, .11, DK, -1);
      }
      k.box(u, 5.63, .59, 1.92, .09, .09, LAMP, 0, GLOW);
    }
    k.box(x, 0, .81, 10.9, .43, 15.77, ST);
    stone(x - 10.9, x + 10.9, 0, 15.77, 1.27, ST);
    frame(k, x - 8.78, x + 8.78, .03, 6.13, 1.34, TE, .38, false);
    if (i === 35 || i === 1) {
      pane(k, x - 8.88, x + 8.88, 7.08, 14.56, 1.41, TE, -1);
      k.sign('gulan', x, 10.82, 1.47, 17.2);
    } else poster(x, 10.83, 15.46, 1.41, prints[(i + 2) % 5]);
    for (const f of [-1, 1]) k.box(x + 4.84 * f, 0, 1.53, .14, .16, 6.3, AL);
    yield;
  }
  // Broad glass entrance on the return. A deep flat bronze canopy on
  // paired columns, with a fine line of lamps along the outer edge.
  const door = edge(R, 0);
  along(k, door);
  k.box(-1.5, 0, .6, 12.9, .69, 17.68, TA);
  stone(-14.4, 11.4, 0, 17.68, 1.34);
  frame(k, -12.4, 9.4, 0, 14.78, 1.42, TE, .23, false);
  k.box(-1.5, 8.86, 4, 12.2, 3.46, .84, DK, 0, FLOOD, true);
  k.box(-1.5, 8.8, 7.45, 12.2, .07, .105, LAMP, 0, GLOW);
  k.sign('gulan', -1.5, 12.18, 1.63, 17.84);
  for (const f of [-1, 1]) {
    const u = -1.5 + f * 9.8;
    for (const t of [-.47, .47]) k.box(u + t, 0, 6.36, .19, .21, 8.9, DK, 0, FLOOD);
    poster(f * 21.3, 10.25, 11.8, .22, f > 0 ? 'bags' : 'shirts');
    revolving(k, -1.5 + f * 3.4, 0, 1.59, 2.15);
    for (const j of [0, 1, 2]) display(k, f * 21.3 - 6 + 4 * j, f * 21.3 - 2 + 4 * j, .2, 4.5, .13, [2, 15, 11][j]);
  }
  // Narrow ribbon of shop windows on the drum and the side streets.
  for (const i of [2, 3, 6, 8, 12, 30, 32]) {
    const w = edge(R, i); along(k, w);
    const b = w.l / 2, n = Math.round(w.l / 5.4);
    for (let j = 0; j < n; j++) display(k, 1 - b + (w.l - 2) * j / n, 1 - b + (w.l - 2) * (j + 1) / n, .3, 4.62, .1, [7, 0, 11, 8, 15][j % 5]);
    k.box(0, 4.6, .27, b - .5, .32, .64, DK, 0, FLOOD);
    frame(k, 1 - b, b - 1, 10.2, 12.88, .12, TE, .23, false);
  }
  for (let i = 21; i < 29; i++) {
    const w = edge(R, i); along(k, w);
    for (const [a, b] of [[.4, 5.22], [6.1, 12.38]]) pane(k, -w.l / 2, w.l / 2, a, b, .13, TE, glass(.45));
    k.box(0, 13.8, .35, w.l / 2 + .14, .47, .33, ST, 0, FLOOD);
  }
  yield;
  // A low T of opal panels between the towers. The large circular light
  // over the end rotunda has a shallow conical skirt and a flat glazed top.
  const milk = C('#bfced0');
  along(k, e);
  rooflight(k, -72, Y, -58, 5.28, 32.6, 1.57, milk);
  const [x, , z] = k.W(-39, 0, -20.2);
  k.at(x, 0, z, e.a + Math.PI / 2);
  rooflight(k, 0, Y, 0, 5.28, 112, 1.57, milk);
  yield;
  along(k, e);
  const u = -193.7, v = -40.6, r = 15.1;
  k.turn(u, Y, v, [[r + .47, 0], [r + .47, .67], [r, .67]], INK, 40);
  k.turn(u, Y, v, [[r, .67], [10, 5.59]], milk, 40, { ...glass(.25), per: 99, v: y => y * 2.36 });
  k.turn(u, Y, v, [[10, 5.5], [10, 6], [9.63, 6]], AL, 40);
  k.lid(Array.from({ length: 40 }, (_, i) => [u + 9.79 * Math.cos(i * TAU / 40), v - 9.79 * Math.sin(i * TAU / 40)]), Y + 5.93, milk, glass(.21));
  for (const [x, z, n] of [[-118, -29.45, 4], [-68, -10, 6], [8, -38, 3], [57, -56, 5], [78, -96, 4], [95, -62, 2]]) {
    k.box(x, Y, z, n * 1.8 + .3, 2.65, .23, SLATE);
    for (let i = 0; i < n; i++) cooler(k, x + (i - (n - 1) / 2) * 3.6, Y + .23, z, 1.56, 2.35, 1.68);
  }
  for (const x of [39, 64, 87]) {
    k.box(x, Y, -78, 8.4, 5.7, 2.35, ST, 0, { k: VAULT, s: .96, H: 400 });
    k.box(x, Y + 2.35, -78, 8.59, 5.94, .32, AL);
    for (const d of [-1, 1]) k.box(x, Y + .22, -78 + d * 5.71, 7.6, .07, 1.86, INK, 0, { k: 35, H: -1, y: -Y });
  } yield;
  yield* gulanTower(k, false);
  yield* gulanTower(k, true);
}

export default site => {
  const add = (n, make, name, h, extra = 0) => { const [x, z, a, b] = bounds(B[n]); site(x, z, Math.hypot(a, b) + extra, make, name, h); };
  add('gm', gulan, 'Gulan Mall', 24);
  add('meg', mega, 'Mega Mall', 25);
  add('ank', ankawa, 'Ankawa Mall', 21, 3); // steps outside the corner
  add('gmj', grandMajidi, 'Grand Majidi Mall', 22);
  add('tab', tablo, 'Tablo Mall', 20);
};
