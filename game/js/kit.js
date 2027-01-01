// Drawing tools for the landmarks: flat faces, outlines, arches, turned shapes, tubes along a path, signs, fountains.
// Everything is written in the metres of a local frame: u to the right, y up, v towards you; at(x, y, z, turn) sets the frame down in the city.
import * as T from '../lib/three.module.min.js';
import { Geo, lin, rnd, mats, world, propGeo, pbox, outlineN } from './world.js';
import { signMat, jetMat, lowDetail } from './mats.js';

export const TAU = 6.283185307, BS = { p: 3, n: 3, c: 3, aB: 4, aH: 1 };
export const C = lin, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// wall and roof patterns, see mats.js
export const BRICK = 11, ORNATE = 12, GLASS = 13, ATRIUM = 13.25, STONE = 14, VAULT = 15, FLATS = 16, PANELS = 17, SEATS = 18, TILED = 19, LIT = 20, SHOPS = 2, DISPLAY = 2.25, WATER = 21, FALLS = 22, LAWN = 23, ROCK = { k: 29, H: -1 }, SHEETS = { k: 26, H: -1 }, FLOOD = { k: 20, s: 0, H: 400 };
export const GLOW = -2, CHASE = -3, BLOOM = { k: 37, H: -1 };
export const PAL = { brick: C('#c9a06c'), brickD: C('#a87f50'), pale: C('#dccaa4'), stone: C('#d8ccb2'), white: C('#eeeae0'), dark: C('#2a2623'), gold: C('#d0a03a'), turq: C('#2b8d96'), steel: C('#a9afb3'), roof: C('#8d7f6c'), warm: [1, .62, .25], red: C('#c1272d'), green: C('#4c7a3a'), water: C('#4aa7bf'), bronze: C('#5a4630'), path: C('#c9b592') };

// what a plain flat top is made of when nobody says: grass, paving near the ground, slabs or sheets on a roof; 20 leaves it plain
function topKind(c, y, area) { if (area < 14) return 20; const hi = Math.max(...c), lo = Math.min(...c), sat = (hi - lo) / (hi || 1); if (hi > .95 && lo > .95) return 20; if (c[1] > c[0] * 1.04 && c[1] > c[2] * 1.5) return y < 1.2 ? 27 : 20; if (sat > (y < 1.2 ? .595 : .665) || hi < .17) return 20; return y < 1.2 ? 24 : sat > .2 ? 25 : 26; }

// plants are known by their colour: 31 a crown with a ragged rim, 32 a clipped hedge
const LEAFY = { k: 31, H: -1 }, HEDGE = { k: 32, H: -1 }, plain = o => o === undefined || o === -1 || o === 0, plant = c => c[1] > c[0] * 1.15 && c[1] > c[2] * 1.7 && c[0] > c[1] * .22 && c[1] < .5;

export class Kit extends Geo {
  constructor(lit = 0) { super(BS); this.lit = lit; this.at(0, 0, 0); this.S = new Geo({ p: 3, n: 3, uv: 2 }); }
  at(x, y, z, r = 0) { this.x = x; this.y = y; this.z = z; this.co = Math.cos(r); this.si = Math.sin(r); this.r = r; return this; }
  W(u, y, v) { return [this.x + u * this.co - v * this.si, this.y + y, this.z + u * this.si + v * this.co]; }
  put(x, y, z, nx, ny, nz, c, u, h, k, s, H) {
    this.need(1); const i = this.n++, A = this.a, j = i * 3, q = i * 4; A.p[j] = x; A.p[j + 1] = y; A.p[j + 2] = z; A.n[j] = nx; A.n[j + 1] = ny; A.n[j + 2] = nz; A.c[j] = c[0]; A.c[j + 1] = c[1]; A.c[j + 2] = c[2];
    A.aB[q] = u; A.aB[q + 1] = h; if (!H) H = -1; A.aB[q + 2] = k; A.aB[q + 3] = H === -1 ? this.lit : Math.round(s * 251) / 251; A.aH[i] = H; return i; // whole steps, so that rounding in the shader cannot flicker
  }
  // one flat face, three or more corners, counter-clockwise from outside.  o: nothing = plain, a number = glow flag, or {k pattern, s seed, H height, y offset, uv}
  face(P, c, o) {
    const n = P.length, W = P.map(p => this.W(p[0], p[1], p[2])), O = W[0]; let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < n; i++) { const a = W[i], b = W[(i + 1) % n], ax = a[0] - O[0], ay = a[1] - O[1], az = a[2] - O[2], bx = b[0] - O[0], by = b[1] - O[1], bz = b[2] - O[2]; nx += (ay - by) * (az + bz); ny += (az - bz) * (ax + bx); nz += (ax - bx) * (ay + by); }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny > .985 && l > 28 && (o === undefined || o === -1)) { const t = topKind(c, P[0][1], l / 2); if (t > 20) { const a = P[0], b = P[1], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, e = (b[0] - a[0]) / d, f = (b[2] - a[2]) / d; o = { k: t, H: -1, uv: P.map(p => [(p[0] - a[0]) * e + (p[2] - a[2]) * f, (p[2] - a[2]) * e - (p[0] - a[0]) * f]) }; } }
    if (plain(o) && plant(c)) o = HEDGE;
    if (ny > .12 && ny < .97 && l > 16 && (o === undefined || o === -1) && c[0] > c[1] * 2.2 && c[1] > c[2] * 1.1 && c[0] < .8) return this.tiles(P, c); // a red slope is a tiled roof
    const pane = (o === GLOW || o === -2.05) && Math.abs(ny) < .3 && c[0] > .6 && c[1] < c[0] && c[2] < c[0] * .7 ? 33 : 20; // a warm lit window: dark glass by day
    const K = o && o.k !== undefined, v = this.n, q = Math.hypot(nx, nz) || 1, tx = nz / q, tz = -nx / q;
    for (let i = 0; i < n; i++) { const w = W[i]; if (K) this.put(w[0], w[1], w[2], nx, ny, nz, c, o.uv ? o.uv[i][0] : (w[0] - this.x) * tx + (w[2] - this.z) * tz + (o.u || 0), o.uv ? o.uv[i][1] : P[i][1] + (o.y || 0), o.k, o.s || 0, o.H); else this.put(w[0], w[1], w[2], nx, ny, nz, c, 0, 0, pane, 0, typeof o === 'number' ? o : -1); }
    for (let i = 2; i < n; i++) this.ix.push(v, v + i - 1, v + i); return this;
  }
  // one slope of a tiled roof: rows of clay tiles down from the highest corner
  tiles(P, c) { const [a, b, d] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], h = Math.hypot(n[0], n[2]), si = h / (Math.hypot(...n) || 1); if (si < .05) return this.face(P, c, FLOOD); const tx = n[2] / h, tz = -n[0] / h, top = Math.max(...P.map(p => p[1])); return this.face(P, c, { k: 28, H: -1, uv: P.map(p => [p[0] * tx + p[2] * tz, (top - p[1]) / si]) }); }
  // a skin of triangles [A, B, D, colour, colour at B, at D] over shared points; soft 0 leaves every facet, 1 rounds them all
  skin(L, soft = 1, o = ROCK) {
    const N = new Map(), F = L.map(([A, B, D]) => { const a = this.W(...A), b = this.W(...B), d = this.W(...D), x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], p = d[0] - a[0], q = d[1] - a[1], r = d[2] - a[2], n = [y * r - z * q, z * p - x * r, x * q - y * p]; for (const P of [A, B, D]) { const m = N.get(P); if (m) for (let i = 0; i < 3; i++) m[i] += n[i]; else N.set(P, [...n]); } const l = Math.hypot(...n) || 1; return [[a, b, d], n.map(v => v / l)]; });
    for (const m of N.values()) { const l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l; } L.forEach((t, i) => { const v = this.n, [W, n] = F[i]; for (let j = 0; j < 3; j++) { const m = N.get(t[j]), x = n[0] + (m[0] - n[0]) * soft, y = n[1] + (m[1] - n[1]) * soft, z = n[2] + (m[2] - n[2]) * soft, l = Math.hypot(x, y, z) || 1; this.put(...W[j], x / l, y / l, z / l, t[3 + j] || t[3], 0, 0, o.k, o.s || 0, o.H); } this.ix.push(v, v + 1, v + 2); }); return this;
  }
  // a box: centre u, v, foot y, half sizes a, b, height h, own turn r.  o as for face; the lid is plain unless o.top says otherwise
  box(u, y, v, a, b, h, c, r = 0, o, under) {
    const ca = Math.cos(r), sa = Math.sin(r), P = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => [u + p * ca - q * sa, v + p * sa + q * ca]), t = y + h, L = o && o.k !== undefined ? (o.top ?? -1) : o;
    this.face([3, 2, 1, 0].map(i => [P[i][0], t, P[i][1]]), o && o.tc || c, L); if (under) this.face(P.map(p => [p[0], y, p[1]]), mul(c, .7), L);
    for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; this.face([[p[0], t, p[1]], [q[0], t, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]], c, o); } return this;
  }
  // a flat top over any outline
  lid(R, y, c, o) {
    let A = 0, m = 0, e = 1, f = 0, X = 0, Z = 0; if (o === undefined || o === -1) { for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); A += p[0] * q[1] - q[0] * p[1]; if (d > m) { m = d; e = (q[0] - p[0]) / d; f = (q[1] - p[1]) / d; [X, Z] = p; } } const t = topKind(c, y, Math.abs(A) / 2); if (t > 20) o = { k: t, H: -1 }; else { X = Z = f = 0; e = 1; } } // laid along the longest side
    const K = o && o.k !== undefined, v = this.n, S = []; for (const p of R) { const w = this.W(p[0], y, p[1]); this.put(w[0], w[1], w[2], 0, 1, 0, c, K ? (p[0] - X) * e + (p[1] - Z) * f : 0, K ? (p[1] - Z) * e - (p[0] - X) * f : 0, K ? o.k : 20, K ? o.s || 0 : 0, K ? o.H : typeof o === 'number' ? o : -1); S.push(new T.Vector2(p[0], -p[1])); }
    for (const t of T.ShapeUtils.triangulateShape(S, [])) this.ix.push(v + t[0], v + t[1], v + t[2]); return this;
  }
  // walls along an outline, with a whole number of bays on every side
  ring(R, y0, y1, c, o = {}) {
    let u = 0; const n = R.length, b = o.bay || 0; for (let i = 0; i < n; i++) {
      const p = R[i], q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .05 || o.skip && o.skip(p, q, l)) continue; const m = b ? Math.max(1, Math.round(l / b)) * b : l, a = y0 + (o.y || 0), e = y1 + (o.y || 0);
      this.face([[p[0], y1, p[1]], [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]]], c, o.k === undefined ? o.f : { k: o.k, s: o.s, H: o.H ?? e, uv: [[u, e], [u, a], [u + m, a], [u + m, e]] }); u += m;
    } return this;
  }
  prism(R, y0, y1, c, o = {}) { return this.ring(R, y0, y1, c, o).lid(R, y1 - (o.lip || 0), o.tc || c, o.f); }
  // thin floors standing out all round: every step metres from y0 to y1
  slabs(R, y0, y1, step, out, t, c, o) { const G = grow(R, out), n = R.length; for (let y = y0; y <= y1; y += step) for (let i = 0; i < n; i++) { const e = (i + 1) % n; if (Math.hypot(G[e][0] - G[i][0], G[e][1] - G[i][1]) < .05) continue; this.face([[G[i][0], y + t, G[i][1]], [G[i][0], y, G[i][1]], [G[e][0], y, G[e][1]], [G[e][0], y + t, G[e][1]]], c, o); this.face([[R[i][0], y + t, R[i][1]], [G[i][0], y + t, G[i][1]], [G[e][0], y + t, G[e][1]], [R[e][0], y + t, R[e][1]]], c, o); } return this; }
  ribs(R, gap, y0, y1, a, b, c, o) { const n = R.length; for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < gap * .6) continue; const m = Math.max(1, Math.round(l / gap)), t = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(t) * b * .5, nz = Math.cos(t) * b * .5; for (let j = 0; j <= m; j++) this.box(p[0] + (q[0] - p[0]) * j / m + nx, y0, p[1] + (q[1] - p[1]) * j / m + nz, a, b, y1 - y0, c, t, o); } return this; }
  // turned on a lathe about an upright axis: prof = [radius, height, colour?] from bottom to top.  o.per: how many metres of pattern go round
  turn(u, y, v, prof, c, seg = 14, o, a0 = 0, a1 = TAU) {
    if (plain(o) && plant(c)) o = LEAFY; const K = o && o.k !== undefined, F = K ? o.H : typeof o === 'number' ? o : -1, O = this.W(u, y, v); a0 += this.r; a1 += this.r; const Q = outlineN(prof);
    for (let j = 0; j < prof.length - 1; j++) {
      const r0 = prof[j][0], r1 = prof[j + 1][0], cc = prof[j][2] || c, b = this.n, per = K ? o.per || TAU * Math.max(r0, r1) : 0;
      for (let i = 0; i <= seg; i++) { const t = i / seg, a = a0 + (a1 - a0) * t, cs = Math.cos(a), sn = Math.sin(a); for (let e = 0; e < 2; e++) { const [r, h] = prof[j + e], [N, ny] = Q[j][e]; this.put(O[0] + cs * r, O[1] + h, O[2] + sn * r, cs * N, ny, sn * N, cc, t * per, K ? (o.v ? o.v(h) : h + (o.y || 0)) : 0, K ? o.k : 20, K ? o.s || 0 : 0, F); } if (i) { const k = b + i * 2; this.quad(k - 2, k - 1, k + 1, k); } }
    } return this;
  }
  // a dome with smooth light, pointed a little if tip > 0;  pattern TILED runs 0 at the rim to 1 at the crown
  dome(u, y, v, r, h, c, o, seg = 24, tip = 0, a0 = 0, a1 = TAU) {
    const n = 9, O = this.W(u, y, v), b = this.n, K = o && o.k !== undefined; a0 += this.r; a1 += this.r;
    for (let j = 0; j <= n; j++) { const t = j / n, e = t * Math.PI / 2, rr = Math.max(.01, Math.cos(e) * r * (1 + tip * Math.sin(2 * e) * .22)), hh = Math.sin(e) * h * (1 - tip * .1) + tip * h * .1 * t * t * t, ny = Math.sin(e) * r / h, nr = Math.cos(e); const l = Math.hypot(ny, nr);
      for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, cs = Math.cos(a), sn = Math.sin(a); this.put(O[0] + cs * rr, O[1] + hh, O[2] + sn * rr, cs * nr / l, ny / l, sn * nr / l, c, i / seg * (a1 - a0) / TAU, t, K ? o.k : 20, K ? o.s || 0 : 0, K ? 1 : typeof o === 'number' ? o : -1); if (i && j) { const k = b + j * (seg + 1) + i, d = k - seg - 1; this.quad(d - 1, k - 1, k, d); } } }
    return this;
  }
  // an arch seen from the front. p, q: [u, v] of the two ends, outside on the right-hand side walking p to q as in ring(); w half opening, sp spring height, ri rise, top wall height, d depth
  arch(p, q, w, y0, sp, ri, top, d, c, o, c2 = mul(c, .72), n = 6) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, ix = tz, iz = -tx, m = L / 2, A = [], at = (s, y, e) => [p[0] + tx * s + ix * e, y, p[1] + tz * s + iz * e], cc = Math.max(0, (ri * ri - w * w) / (2 * w)), R = w + cc;
    for (let i = 0; i <= n; i++) { const x = -w + w * i / n * (2 - i / n); A.push([m + x, sp + (ri >= w ? Math.sqrt(Math.max(0, R * R - (x - cc) * (x - cc))) : ri * Math.sqrt(Math.max(0, 1 - x * x / w / w)))]); } for (let i = n - 1; i >= 0; i--) A.push([2 * m - A[i][0], A[i][1]]);
    const F = (a, b, c1, d1) => this.face([a, b, c1, d1].map(s => at(s[0], s[1], 0)), c, o && o.k !== undefined ? { ...o, uv: [a, b, c1, d1].map(s => [s[0] + (o.u || 0), s[1] + (o.y || 0)]) } : o);
    if (m - w > .01) { F([0, top], [0, y0], [m - w, y0], [m - w, top]); F([m + w, top], [m + w, y0], [L, y0], [L, top]); }
    for (let i = 1; i < A.length; i++) { const a = A[i - 1], b = A[i]; F([a[0], top], a, b, [b[0], top]); if (d) this.face([at(a[0], a[1], 0), at(a[0], a[1], d), at(b[0], b[1], d), at(b[0], b[1], 0)], c2); }
    if (d) for (const [s, e] of [[m - w, 0], [m + w, 1]]) this.face([at(s, y0, e ? d : 0), at(s, y0, e ? 0 : d), at(s, sp, e ? 0 : d), at(s, sp, e ? d : 0)], c2); return this;
  }
  // square steps one on another: prof = [half width, height, colour?];  b = depth to width
  frus(u, y, v, prof, c, o, b = 1, r = 0) {
    const ca = Math.cos(r), sa = Math.sin(r), P = (a, h) => [[-a, -a * b], [a, -a * b], [a, a * b], [-a, a * b]].map(([p, q]) => [u + p * ca - q * sa, y + h, v + p * sa + q * ca]);
    for (let j = 0; j < prof.length - 1; j++) { const A = P(prof[j][0], prof[j][1]), B = P(prof[j + 1][0], prof[j + 1][1]), cc = prof[j][2] || c; for (let i = 0; i < 4; i++) { const e = (i + 1) % 4; this.face([B[i], B[e], A[e], A[i]], cc, o); } }
    const l = prof[prof.length - 1]; if (l[0] > .05) this.face(P(l[0], l[1]).reverse(), l[2] || c, o && o.k !== undefined ? -1 : o); return this;
  }
  bar(a, b, t, c, o) { return this.tube([a, b], t, c, 4, { f: o }); }
  // a low wall round an outline, w thick, open in the middle: rims of pools, beds, terraces
  rim(R, y, h, w, c, o) { const G = grow(R, w), n = R.length; this.ring(G, y, y + h, c, o || {}); for (let i = 0; i < n; i++) { const e = (i + 1) % n; this.face([[R[i][0], y + h, R[i][1]], [G[i][0], y + h, G[i][1]], [G[e][0], y + h, G[e][1]], [R[e][0], y + h, R[e][1]]], mul(c, 1.08)); this.face([[R[e][0], y + h, R[e][1]], [R[e][0], y, R[e][1]], [R[i][0], y, R[i][1]], [R[i][0], y + h, R[i][1]]], mul(c, .85)); } return this; }
  // the filled shape of an arch opening, set back by d: a dark doorway, a lit window, a patterned panel
  fill(p, q, w, y0, sp, ri, d, c, o, n = 6) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, m = L / 2, cc = Math.max(0, (ri * ri - w * w) / (2 * w)), R = w + cc, P = [[m - w, y0], [m + w, y0]], A = [];
    for (let i = 0; i <= n; i++) { const x = -w + w * i / n * (2 - i / n); A.push([x, sp + (ri >= w ? Math.sqrt(Math.max(0, R * R - (x - cc) * (x - cc))) : ri * Math.sqrt(Math.max(0, 1 - x * x / w / w)))]); }
    for (let i = 0; i <= n; i++) P.push([m - A[i][0], A[i][1]]); for (let i = n - 1; i >= 0; i--) P.push([m + A[i][0], A[i][1]]);
    return this.face(P.map(s => [p[0] + tx * s[0] + tz * d, s[1], p[1] + tz * s[0] - tx * d]), c, o && o.k !== undefined ? { ...o, uv: P.map(s => [s[0] + (o.u || 0), s[1] + (o.y || 0)]) } : o);
  }
  // a tube along a path of [u, y, v]; r and c may be functions of the place along it (0 to 1).  o: closed, a0 / a1 for an open channel, f flag
  tube(P, r, c, seg = 6, o = {}) {
    const n = P.length, a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, b = this.n, S = [1, 0, 0], rf = typeof r === 'function', cf = typeof c === 'function', F = o.f?.H ?? o.f ?? -1, rows = o.closed ? n + 1 : n;
    for (let i = 0; i < rows; i++) {
      const p = P[i % n], q = P[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)], e = P[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let tx = e[0] - q[0], ty = e[1] - q[1], tz = e[2] - q[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (o.S) { S[0] = o.S[i % n][0]; S[1] = o.S[i % n][1]; S[2] = o.S[i % n][2]; } else if (Math.hypot(tx, tz) > .06) { const h = Math.hypot(tx, tz); S[0] = tz / h; S[1] = 0; S[2] = -tx / h; } const ux = ty * S[2] - tz * S[1], uy = tz * S[0] - tx * S[2], uz = tx * S[1] - ty * S[0]; // side and up of the path
      const R = rf ? r(i / (rows - 1)) : r, cc = cf ? c(i / (rows - 1)) : c, W0 = this.W(p[0], p[1], p[2]);
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, cs = Math.cos(a), sn = Math.sin(a), dx = S[0] * cs + ux * sn, dy = S[1] * cs + uy * sn, dz = S[2] * cs + uz * sn, wx = dx * this.co - dz * this.si, wz = dx * this.si + dz * this.co; this.put(W0[0] + wx * R, W0[1] + dy * R, W0[2] + wz * R, wx, dy, wz, cc, 0, 0, 20, 0, F); if (i && k) { const w = b + i * (seg + 1) + k, d = w - seg - 1; this.quad(d - 1, d, w, w - 1); } }
    } return this;
  }
  // a carved body: S = cross-sections [u, y, v, half width, half depth, squareness?] from end to end, joined smoothly;  o.fold(t, a) moves the skin in or out, for cloth
  loft(S, c, seg = 20, n = 16, o = {}) {
    const m = S.length - 1, b = this.n, cf = typeof c === 'function', F = o.f ?? -1, at = t => { const x = Math.min(m - 1e-6, Math.max(0, t * m)), i = Math.floor(x), f = x - i, p1 = S[i], p2 = S[i + 1], p0 = S[Math.max(0, i - 1)], p3 = S[Math.min(m, i + 2)], r = []; for (let j = 0; j < 6; j++) { const a = p0[j] ?? 1, d = p1[j] ?? 1, e = p2[j] ?? 1, g = p3[j] ?? 1; r[j] = d + .5 * f * (e - a + f * (2 * a - 5 * d + 4 * e - g + f * (3 * (d - e) + g - a))); } return r; };
    const up = o.up, P = (t, a) => { const q = at(t), cs = Math.cos(a), sn = Math.sin(a), e = q[5], w = o.fold ? 1 + o.fold(t, a) : 1, x = Math.sign(cs) * Math.abs(cs) ** e * Math.max(0, q[3]) * w, z = Math.sign(sn) * Math.abs(sn) ** e * Math.max(0, q[4]) * w; return up ? [q[0] + x, q[1] + z, q[2]] : [q[0] + x, q[1], q[2] + z]; };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= seg; j++) {
      const t = i / n, a = j / seg * TAU, p = P(t, a), e = .004, s0 = P(Math.max(0, t - e), a), s1 = P(Math.min(1, t + e), a), a0 = P(t, a - .02), a1 = P(t, a + .02), q = at(t); let ax = s1[0] - s0[0], ay = s1[1] - s0[1], az = s1[2] - s0[2], bx = a1[0] - a0[0], by = a1[1] - a0[1], bz = a1[2] - a0[2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) { nx = ax; ny = ay; nz = az; l = Math.hypot(nx, ny, nz) || 1; if (i === 0) l = -l; } else if (nx * (p[0] - q[0]) + ny * (p[1] - q[1]) + nz * (p[2] - q[2]) < 0) l = -l; nx /= l; ny /= l; nz /= l;
      const w = this.W(p[0], p[1], p[2]); this.put(w[0], w[1], w[2], nx * this.co - nz * this.si, ny, nx * this.si + nz * this.co, cf ? c(t, a) : c, 0, 0, 20, 0, F); if (i && j) { const x = b + i * (seg + 1) + j, d = x - seg - 1; if (up) this.quad(d - 1, d, x, x - 1); else this.quad(d - 1, x - 1, x, d); }
    } return this;
  }
  // rounded lump, for rocks, bodies, bushes
  ball(u, y, v, a, h, b, c, o, seg = 10) { const G = plain(o) && plant(c), n = 6, k0 = this.n, O = this.W(u, y, v); for (let j = 0; j <= n; j++) { const e = -Math.PI / 2 + Math.PI * j / n; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, x = Math.cos(e) * Math.cos(t), yy = Math.sin(e), z = Math.cos(e) * Math.sin(t), nx = x / a, ny = yy / h, nz = z / b, l = Math.hypot(nx, ny, nz) || 1; this.put(O[0] + (x * a) * this.co - (z * b) * this.si, O[1] + yy * h, O[2] + (x * a) * this.si + (z * b) * this.co, (nx * this.co - nz * this.si) / l, ny / l, (nx * this.si + nz * this.co) / l, c, 0, 0, o && o.k ? o.k : G ? 31 : 20, 0, typeof o === 'number' ? o : -1); if (i && j) { const w = k0 + j * (seg + 1) + i, d = w - seg - 1; this.quad(d - 1, w - 1, w, d); } } } return this; }
  // bend, lean or stretch everything written since vertex i0: f(p) changes [x, y, z] in place
  warp(i0, f) { const A = this.a.p, p = [0, 0, 0]; for (let i = i0; i < this.n; i++) { p[0] = A[i * 3]; p[1] = A[i * 3 + 1]; p[2] = A[i * 3 + 2]; f(p); A[i * 3] = p[0]; A[i * 3 + 1] = p[1]; A[i * 3 + 2] = p[2]; } return this; }
  // A sign centred at u, y, v. Tilt leans it back; radius bends the lettering round a curved wall.
  sign(name, u, y, v, w, a = 0, tilt = 0, radius = 0) {
    const r = CELL[name]; if (!r) return this; const h = w * r[3] / r[2], S = this.S, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt), n = radius ? Math.ceil(w / 1.1) : 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, b = S.n, d = (t - .5) * w, f = radius ? d / radius : 0, p = radius ? Math.sin(f) * radius : d, z = (Math.cos(f) - 1) * radius, N = [Math.sin(f - a - this.r) * ct, st, Math.cos(f - a - this.r) * ct];
      for (const j of [0, 1]) { const q = (j - .5) * h, l = z - q * st; S.v({ p: this.W(u + p * ca - l * sa, y + q * ct, v + p * sa + l * ca), n: N, uv: [(r[0] + t * r[2]) / SHEET[0], 1 - (r[1] + (1 - j) * r[3]) / SHEET[1]] }); }
      if (i) S.quad(b - 2, b, b + 1, b - 1);
    } return this;
  }
}

// ---------------------------------------------------------------- outlines
export function grow(R, d) { // push an outline outwards by d (inwards if negative)
  const n = R.length, o = []; for (let i = 0; i < n; i++) { const p = R[(i + n - 1) % n], q = R[i], e = R[(i + 1) % n]; let ax = q[0] - p[0], az = q[1] - p[1], bx = e[0] - q[0], bz = e[1] - q[1]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; let nx = -(az + bz), nz = ax + bx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const f = d / Math.max(.45, nx * -az + nz * ax); o.push([q[0] + nx * f, q[1] + nz * f]); } return o;
}
export const centre = R => { let x = 0, z = 0; for (const p of R) { x += p[0]; z += p[1]; } return [x / R.length, z / R.length]; };
export const bounds = R => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of R) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2]; };
export function longest(R) { let b = 0, k = 0; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > b) { b = l; k = i; } } const p = R[k], q = R[(k + 1) % R.length]; return { i: k, l: b, a: Math.atan2(q[1] - p[1], q[0] - p[0]), p, q }; }
export const oval = (u, v, a, b, n = 24, r = 0) => Array.from({ length: n }, (_, i) => { const t = -i / n * TAU, x = Math.cos(t) * a, z = Math.sin(t) * b; return [u + x * Math.cos(r) - z * Math.sin(r), v + x * Math.sin(r) + z * Math.cos(r)]; });
export function inside(R, x, z) { let s = false; for (let a = 0, b = R.length - 1; a < R.length; b = a++) if ((R[a][1] > z) !== (R[b][1] > z) && x < (R[b][0] - R[a][0]) * (z - R[a][1]) / (R[b][1] - R[a][1]) + R[a][0]) s = !s; return s; }
export function curve(P, n, closed) { const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[1], p[2])), !!closed, 'centripetal'); return c.getSpacedPoints(n).slice(0, closed ? n : n + 1).map(p => [p.x, p.y, p.z]); }

// ---------------------------------------------------------------- the sheet of signs
// name: Kurdish, English, lettering colour, board (or none)
const SIGNS = {
  family: ['', 'Family Mall', '#2b2f8f'], majidi: ['', 'Majidi Mall', '#a3262b'], gmajidi: ['گراند ماجیدی مۆڵ', 'GRAND MAJIDI MALL', '#c83532'], royal: ['ڕۆیاڵ مۆڵ', 'ROYAL MALL', '#ffffff'],
  mega: ['مێگا مۆڵ', 'MEGA MALL', '#ffda69'], tablo: ['تابلۆ مۆڵ', 'TABLO MALL', '#ffe4a2'], ankawa: ['مۆڵی عەنکاوە', 'ANKAWA MALL', '#cae7ff'], gulan: ['گوڵان مۆڵ', 'GULAN MALL', '#ffedc9'],
  e1: ['', 'E1 TOWER', '#ffffff'], empire: ['ئیمپایەر', 'EMPIRE WORLD', '#f0c870'], marriott: ['', 'MARRIOTT', '#ffffff'], hotel: ['هەولێر', 'ERBIL INTERNATIONAL HOTEL', '#e2382c'],
  parl: ['پەرلەمانی کوردستان - عێراق', '', '#ffffff'], stadium: ['یاریگای فرانسۆ هەریری', 'FRANSO HARIRI STADIUM', '#ffffff', '#1f6b3f'], majland: ['ماجدی لاند', 'MAJIDI LAND', '#ffd23d', '#c2185b'], fun: ['فاملی فەن', 'FAMILY FUN', '#ffffff', '#e2542b'],
  aqua: ['ئەکوا پارک', 'AQUA PARK', '#ffffff', '#0e87b8'], tarin: ['ئەکوا تارین', 'AQUA TARIN', '#ffffff', '#0a9a8f'], qaysari: ['بازاڕی قەیسەری', 'QAYSARI BAZAAR', '#ffe2ad', '#4a2f18'], cable: ['تەلەفریکی هەولێر', 'ERBIL TELEFERIC', '#ffffff', '#b8231f'],
  sami: ['پارکی سامی عەبدولڕەحمان', 'SAMI ABDULRAHMAN PARK', '#ffffff', '#1b2445'], dino: ['پارکی دایناسۆر', 'DINOSAUR PARK', '#fff3c0', '#4c6b22'], shanadar: ['ئەشکەوتی شانەدەر', 'SHANADAR CAVE', '#ffe2ad', '#4a3626'], quattro: ['', 'QUATTRO', '#e9e6df'], babel: ['باخچە هەڵواسراوەکانی بابل', 'HANGING GARDENS OF BABYLON', '#ffe9b8', '#2c5a35'], airport: ['فڕۆکەخانەی نێودەوڵەتی هەولێر', 'ERBIL INTERNATIONAL AIRPORT', '#1c4f96'], divan: ['', 'DIVAN', '#ffffff'], rotana: ['', 'ERBIL ROTANA', '#2f4a57']
};
// the second round: churches, museums, campuses, hospitals, stations, gates
const MORE = {
  gov: ['پارێزگای هەولێر', 'ERBIL GOVERNORATE', '#ffffff'], nish: ['بازاڕی نیشتیمان', 'NISHTIMAN BAZAAR', '#ffe9b8', '#1d4f6e'], down: ['داونتاون هەولێر', 'DOWNTOWN ERBIL', '#ffffff', '#23343f'], textile: ['مۆزەخانەی ڕستن و چنین', 'KURDISH TEXTILE MUSEUM', '#ffe2ad', '#6d2a1f'],
  syriac: ['مۆزەخانەی کەلەپووری سریانی', 'SYRIAC HERITAGE MUSEUM', '#6a4a1c'], media: ['هۆڵی میدیا', 'MEDIA HALL', '#e2542b'], illus: ['', 'ILLUSION MUSEUM', '#ffffff', '#111111'], cue: ['زانکۆی کاسۆلیکی لە هەولێر', 'CATHOLIC UNIVERSITY IN ERBIL', '#7a1f2b'],
  hmu: ['زانکۆی هەولێری پزیشکی', 'HAWLER MEDICAL UNIVERSITY', '#ffffff', '#0d6b6e'], ukh: ['زانکۆی کوردستان - هەولێر', 'UNIVERSITY OF KURDISTAN HEWLÊR', '#1f3f8f', '#f1f1ec'], sal: ['زانکۆی سەلاحەدین - هەولێر', 'SALAHADDIN UNIVERSITY - ERBIL', '#ffe9b8', '#1b3f77'], know: ['زانکۆی نۆڵج', 'KNOWLEDGE UNIVERSITY', '#ffffff', '#1a6f8f'],
  poly: ['زانکۆی پۆلیتەکنیکیی هەولێر', 'ERBIL POLYTECHNIC UNIVERSITY', '#ffffff', '#c25a1a'], tishk: ['', 'TISHK UNIVERSITY', '#b8302c'], cihan: ['زانکۆی جیهان', 'CIHAN UNIVERSITY', '#2b2118', '#c9ae84'], lfu: ['زانکۆی لوبنانیی فەڕەنسیی', 'LEBANESE FRENCH UNIVERSITY', '#ffffff', '#b3202c'],
  riz: ['نەخۆشخانەی ڕزگاری', 'RIZGARY HOSPITAL', '#ffffff', '#12715b'], rap: ['نەخۆشخانەی ڕاپەڕین بۆ منداڵان', "RAPARIN CHILDREN'S HOSPITAL", '#ffffff', '#d6417f'], nan: ['نەخۆشخانەی نانەکەلی', 'NANAKALI HOSPITAL', '#ffffff', '#1f7fb5'], term: ['تێرمینالی نێودەوڵەتی هەولێر', 'ERBIL INTERNATIONAL TERMINAL', '#ffffff', '#1c4f96'],
  bag: ['گەراجی بەغدا', 'BAGHDAD GARAGE', '#17202a', '#f2b51d'], kir: ['گەراجی کەرکووک', 'KIRKUK GARAGE', '#17202a', '#f2b51d'], riding: ['یانەی ئەسپسواری هەولێر', 'ERBIL EQUESTRIAN CLUB', '#ffe9b8', '#4a2f18'], fair: ['پێشانگای نێودەوڵەتی هەولێر', 'ERBIL INTERNATIONAL FAIR', '#ffffff', '#c1272d'],
  langa: ['بازاڕی نوێی لەنگە', 'LANGA BAZAAR', '#ffffff', '#2f7d4a'], avenue: ['', 'ERBIL AVENUE', '#ffffff', '#1b1f24'], dream: ['شاری خەونەکان', 'DREAM CITY', '#fff1cf'], naz: ['ناز ستی', 'NAZ CITY', '#ffffff'],
  ital: ['گوندی ئیتاڵی', 'ITALIAN VILLAGE', '#a3392c'], engl: ['گوندی ئینگلیزی', 'ENGLISH VILLAGE', '#1f3f77'], leb: ['گوندی لوبنانی', 'LEBANESE VILLAGE', '#1e6b3c'], zanko: ['گوندی زانکۆ', 'ZANKO VILLAGE', '#fff1cf'],
  sky: ['سکای تاوەرز', 'SKY TOWERS', '#ffffff', '#17395c'], voyage: ['', 'VOYAGE MALL', '#ffffff', '#17395c'], zagros: ['تەلارەکانی زاگرۆس', 'ZAGROS TOWERS', '#ffe2ad'], lalav: ['شاری لالاڤ', 'LALAV CITY', '#fff1cf'], diam: ['ئیمپایەر دایمەندز', 'EMPIRE DIAMOND', '#7d5a1e'], station: ['وێستگەی هەولێر', 'ERBIL', '#ffffff', '#1b3f77'],
  hardi: ['شوشتنگەی هەردی', 'HARDI CAR WASH', '#ffffff', '#0d56a6'], safin: ['لووتکەی چیای سەفین', 'MOUNT SAFIN  1,959 m', '#ffffff', '#1c5a35'], tohawler: ['هەولێر', 'HAWLER  36 km', '#fff1cf', '#4a2f18'], toshaq: ['شەقڵاوە', 'SHAQLAWA  6 km', '#fff1cf', '#4a2f18'],
  shaqlawa: ['بەخێربێن بۆ شەقڵاوە', 'WELCOME TO SHAQLAWA', '#ffffff', '#1e6b3c'], palace: ['سەرۆکایەتیی هەرێمی کوردستان', 'KURDISTAN REGION PRESIDENCY', '#7d5a1e'],
  london: ['', 'LONDON TOWERS', '#3b4650'], paky: ['', 'PAKY HOSPITAL', '#1f6fae'], qazi: ['مزگەوتی قازی محەمەد', '', '#0e8a4c'], club: ['', 'ERBIL SPORT CLUB', '#1d1d1b', '#efece2'], ukhw: ['زانکۆی کوردستان - هەولێر', 'University of Kurdistan Hewlêr', '#ffffff'], hawler: ['هەولێر', '', '#1c1a18'], qazig: ['مزگەوتی قازی محەمەد', '', '#8a6420'], parl2: ['برلمان كوردستان - العراق', 'Kurdistan Parliament - Iraq', '#ffffff'], familyk: ['فاملی مۆڵ', '', '#2b2f8f'], family2: ['فاملی مۆڵ', 'Family Mall', '#ffffff'],
  cafe: ['', 'CAFÉ', '#fff1d9'], home: ['', 'HOME', '#ffe7be'],
};
const SHEET = [2048, 1024 + 128 * Math.ceil(Object.keys(MORE).length / 4)], CELL = {}; let sheet, signM, letterM; export let jetM;
Object.keys(SIGNS).forEach((k, i) => CELL[k] = [(i % 4) * 512, (i >> 2) * 128, 512, 128]); Object.keys(MORE).forEach((k, i) => CELL[k] = [(i % 4) * 512, 1024 + (i >> 2) * 128, 512, 128]); CELL.dial = [0, 768, 256, 256]; CELL.sun = [256, 768, 256, 256]; CELL.kur = [512, 768, 384, 256]; CELL.screen = [896, 768, 128, 128]; CELL.shirts = [896, 896, 84, 42]; CELL.coffee = [896, 938, 84, 42]; CELL.bags = [896, 980, 84, 42]; CELL.score = [1024, 768, 512, 160]; CELL.babel = [1536, 768, 512, 128]; CELL.airport = [1536, 896, 512, 128]; CELL.divan = [1024, 928, 256, 96]; CELL.rotana = [1280, 928, 256, 96];
// On Ankawa Mall the two lines go on separate fascias.
CELL.ankKu = [CELL.ankawa[0], CELL.ankawa[1], 512, 78]; CELL.ankEn = [CELL.ankawa[0], CELL.ankawa[1] + 78, 512, 50];
function paint(cv) {
  const g = cv.getContext('2d'), k = cv.width / SHEET[0]; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, ...SHEET); g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t, f, px, w) => { g.font = f(px); const m = g.measureText(t).width; if (m > w) g.font = f(px * w / m); };
  for (const [n, [ku, en, fg, bg]] of Object.entries({ ...SIGNS, ...MORE })) {
    const [x, y, w, h] = CELL[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); g.strokeStyle = fg; g.globalAlpha = .7; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, w - 16, h - 16); g.globalAlpha = 1; } g.fillStyle = fg;
    if (ku) { g.direction = 'rtl'; fit(ku, p => `800 ${p}px "Noto Kufi Arabic", "Geeza Pro", Tahoma, sans-serif`, 58, w - 48); g.fillText(ku, x + w / 2, y + h * .36); } g.direction = 'ltr'; fit(en, p => `700 ${p}px "Readex Pro", system-ui, sans-serif`, ku ? 34 : 74, w - 48); g.fillText(en, x + w / 2, y + h * (ku ? .80 : .54)); g.restore();
  }
  { // Grand Majidi's pierced panels. Tile the little eight-pointed rosette in the spare square.
    const [x, y, w] = CELL.screen; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, w); g.clip();
    g.fillStyle = '#d8d9d4'; g.fillRect(0, 0, w, w); g.strokeStyle = '#47505a'; g.lineWidth = 2.35;
    for (const [u, v] of [[64, 64], [0, 0], [0, w], [w, w], [w, 0]]) {
      g.save(); g.translate(u, v);
      for (let i = 0; i < 8; i++) {
        g.beginPath(); g.moveTo(0, 6); g.lineTo(9, 26); g.lineTo(0, 54); g.lineTo(-9, 26); g.closePath(); g.stroke();
        g.beginPath(); g.moveTo(0, 17); g.lineTo(0, 36); g.stroke(); g.rotate(TAU / 8);
      }
      g.restore();
    } g.restore();
  }
  { // Printed shop panels in the little strip under the rosette.
    const [x, y] = CELL.shirts; g.save(); g.translate(x, y);
    const oval = (x, y, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
    const shade = (a, b, c, d) => { const f = g.createLinearGradient(a, 0, b, 0); f.addColorStop(0, c); f.addColorStop(1, d); return f; };
    g.fillStyle = shade(0, 84, '#133947', '#548580'); g.fillRect(0, 0, 84, 42);
    for (const [u, c, d] of [[20, '#e79658', '#9e3826'], [42, '#fff6dd', '#b7a68c'], [64, '#91d2c8', '#276b70']]) {
      g.save(); g.translate(u, 20); g.rotate(-.17);
      g.beginPath(); g.moveTo(-10, -13); g.lineTo(0, -15); g.lineTo(10, -13); g.lineTo(15, -5); g.lineTo(9, -2);
      g.lineTo(9, 14); g.lineTo(-9, 14); g.lineTo(-9, -2); g.lineTo(-15, -5); g.closePath(); g.fillStyle = shade(-9, 9, c, d); g.fill();
      g.fillStyle = '#263740'; g.beginPath(); g.arc(0, -14, 4, 0, Math.PI); g.fill(); g.fillRect(-9, -1, 18, 2); g.fillRect(2, -7, 4, 3); g.restore();
    }
    g.translate(0, 42); g.fillStyle = shade(0, 84, '#281c21', '#b16042'); g.fillRect(0, 0, 84, 42);
    for (const [u, v, r] of [[16, 9, .68], [34, 16, -1], [19, 24, -.54], [28, 34, 1.1], [8, 33, .17]]) {
      oval(u, v, 6, 3.8, r, '#ac6038'); oval(u, v, 6, .92, r, '#482a26');
    }
    g.fillStyle = '#fff3cf'; g.fillRect(35, 18, 16, 6);
    for (const [r, c] of [[20, '#c9936b'], [18, '#ffeac6'], [14, '#ad7450'], [12, '#f9debb'], [10, '#733721']]) oval(58, 21, r, r, 0, c);
    for (let j = 0; j < 4; j++) for (const d of [-1, 1]) oval(58 + d * (3 - .5 * j), 16 + j * 3, 3.8 - .45 * j, 1.45, -d * .55, '#ffeecc');
    g.translate(0, 42); g.fillStyle = shade(0, 84, '#c68b6d', '#fde6bd'); g.fillRect(0, 0, 84, 42);
    for (const [u, v, c, d] of [[27, 13, '#6a4137', '#222532'], [48, 19, '#d7764b', '#7a3726']]) {
      g.strokeStyle = d; g.lineWidth = 1.9; g.beginPath(); g.arc(u, v + 2, 9, Math.PI, TAU); g.stroke();
      oval(u, v + 21, 20, 1.5, 0, '#b06d4a'); g.fillStyle = shade(u - 15, u + 15, c, d); g.fillRect(u - 15, v, 30, 21);
      g.fillStyle = c; g.fillRect(u - 14, v + 1, 28, 8); g.fillStyle = '#ffda8d'; g.fillRect(u - 2, v + 8, 4, 3);
    } g.restore();
  }
  { // the clock's dial: white glass, a flower of twelve petals in the middle, heavy Roman figures
    const [x, y, w] = CELL.dial, m = w / 2; g.save(); g.translate(x + m, y + m); g.fillStyle = '#6d6a62'; g.beginPath(); g.arc(0, 0, m - 2, 0, 7); g.fill(); g.fillStyle = '#eef1ee'; g.beginPath(); g.arc(0, 0, m - 7, 0, 7); g.fill(); g.strokeStyle = '#8e938f'; g.lineWidth = 3.5; for (const r of [m - 46, 14]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, R = m - 46; g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(R * .30, -R * .52, 0, -R); g.quadraticCurveTo(-R * .30, -R * .52, 0, -10); g.lineWidth = i % 2 ? 2 : 3; g.stroke(); g.restore(); }
    g.fillStyle = '#15171a'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate(i / 12 * TAU); g.translate(0, -(m - 27)); g.scale(t.length > 3 ? .62 : t.length > 2 ? .78 : 1, 1); g.font = '700 38px Georgia, "Times New Roman", serif'; g.fillText(t, 0, 1); g.restore(); }); g.restore();
  }
  { const [x, y, w] = CELL.sun, m = w / 2; g.save(); g.translate(x + m, y + m); g.fillStyle = '#e9b01e'; g.beginPath(); for (let i = 0; i < 42; i++) { const a = i / 42 * TAU - Math.PI / 2, r = i % 2 ? m * .5 : m * .96; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); }
  { const [x, y] = CELL.kur; g.fillStyle = '#ed2024'; g.fillRect(x, y, 384, 86); g.fillStyle = '#fff'; g.fillRect(x, y + 85, 384, 86); g.fillStyle = '#278e43'; g.fillRect(x, y + 170, 384, 86); g.save(); g.translate(x + 192, y + 128); g.fillStyle = '#febd11'; g.beginPath(); for (let i = 0; i < 42; i++) { const a = i / 42 * TAU - Math.PI / 2, r = i % 2 ? 34 : 64; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); }
  { const [x, y, w, h] = CELL.score; g.fillStyle = '#10161b'; g.fillRect(x, y, w, h); g.fillStyle = '#ffcf3a'; g.direction = 'rtl'; fit('هەولێر', p => `800 ${p}px "Noto Kufi Arabic", Tahoma, sans-serif`, 54, 150); g.fillText('هەولێر', x + w - 90, y + h * .42); g.fillStyle = '#8fc4ff'; g.fillText('میوان', x + 90, y + h * .42); g.direction = 'ltr'; g.fillStyle = '#ff5a3c'; g.font = '700 92px "Readex Pro", system-ui, sans-serif'; g.fillText('2 : 1', x + w / 2, y + h * .52); }
  sheet.needsUpdate = true;
}
export function initKit() {
  const cv = document.createElement('canvas'); cv.width = lowDetail.on ? 1024 : 2048; cv.height = cv.width * SHEET[1] / SHEET[0]; sheet = new T.CanvasTexture(cv); sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = lowDetail.on ? 2 : 6; letterM = signMat(sheet, true); jetM = jetMat(); paint(cv);
  Promise.all([document.fonts?.load('800 58px "Noto Kufi Arabic"', 'هەولێر'), document.fonts?.load('700 34px "Readex Pro"', 'E1')]).then(() => paint(cv)).catch(() => { });
}
// turn what a kit holds into meshes
export function finish(k, g, shade = true) {
  if (k.ix.length) { const m = new T.Mesh(k.build(), mats.bld); m.castShadow = shade; m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); }
  if (k.S.ix.length) { const m = new T.Mesh(k.S.build(), letterM); m.matrixAutoUpdate = false; g.add(m); }
}

// ---------------------------------------------------------------- jets of water
let jetG, jetPool; const _o = new T.Object3D();
function jetShape(pool) { // up in a column, over, and down as a skirt
  const seg = 9, prof = [[.05, 0], [.07, .45], [.10, .82], [.17, .97], [.30, 1], [.46, .93], [.62, .74], [.76, .42], [.84, .006]], p = [], uv = [], ix = []; prof.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; p.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / seg, j / (prof.length - 1)); if (i && j) { const k = j * (seg + 1) + i, d = k - seg - 1; ix.push(d - 1, d, k, d - 1, k, k - 1); } } });
  if (pool) { // the little disturbance at the foot of the jet, on the same mesh
    const v = p.length / 3;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, 0, z); uv.push(x + 3, z); }
    ix.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
export function jets(list, pool) { // list: x, y, z, height, phase, hue
  const shape = pool ? (jetPool ||= jetShape(true)) : (jetG ||= jetShape(false)), g = new T.BufferGeometry(); g.index = shape.index; g.attributes = { ...shape.attributes };
  const m = new T.InstancedMesh(g, jetM, list.length), J = new Float32Array(list.length * 4);
  list.forEach(([x, y, z, h, phase, hue], i) => {
    _o.position.set(x, y, z); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix);
    let r = 1.35;
    if (pool) for (let a = 0, b = pool.length - 1; a < pool.length; b = a++) { // stop short of the rim
      const dx = pool[a][0] - pool[b][0], dz = pool[a][1] - pool[b][1], u = x - pool[b][0], v = z - pool[b][1];
      const t = Math.min(1, Math.max(0, (u * dx + v * dz) / (dx * dx + dz * dz || 1))); r = Math.min(r, Math.hypot(u - t * dx, v - t * dz));
    }
    J.set([phase, h, hue, r], i * 4);
  });
  g.setAttribute('aJ', new T.InstancedBufferAttribute(J, 4)); m.renderOrder = 4; m.frustumCulled = false; return m;
}
// small repeated things and moving parts share the street furniture's material
export { rnd, propGeo, pbox, mats, world };
