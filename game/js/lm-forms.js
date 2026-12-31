// Shared forms for the second round of landmarks: dressed walls, porches, gates, glass vaults, vehicles at rest, trees and people.
import * as T from '../lib/three.module.min.js';
import O from './shapes.js';
import { flagAt, inst, propGeo, pbox, mats } from './world.js';
import { C, PAL, mul, mix, TAU, BRICK, ORNATE, GLASS, STONE, LAWN, WATER, GLOW, CHASE, FLOOD, grow, curve, bounds, inside, rnd, BLOOM } from './kit.js';
import { local, sides, teeth, plate, archLine, CROWN, sheet } from './lm-grand.js';
import { machines } from './lm-towers.js';

export const B = O.b, WHITE = C('#f1ece0'), DARK = C('#1c2329'), GRASS = C('#6f8f4a'), PAVE = C('#d3c8b2'), WOOD = C('#7a5534'), IRON = C('#2b3136');
export const facing = r => [-Math.sin(r), Math.cos(r)];
// something in a frame of its own inside the present one
export function sub(k, u, y, v, r, f) { const { x, y: y0, z, r: r0 } = k, w = k.W(u, y, v); k.at(w[0], w[1], w[2], r0 + r); f(k); return k.at(x, y0, z, r0); }
export const put = (k, u, v) => { const w = k.W(u, 0, v); return [w[0], w[2]]; };

// ---------------------------------------------------------------- walls
// a building on its outline: patterned walls, a plinth, belts, a cornice, a flat roof with its machines
export function dress(k, R, H, o = {}) {
  const c = o.c || C('#ddd3bd'), w = o.w || WHITE, y = o.y || 0; k.ring(R, y, H, c, { k: o.k ?? STONE, s: o.s ?? .3, H: H - y, y: -y, bay: o.bay ?? 3.2, skip: o.skip }); k.lid(R, H - .7, o.rf || C('#b9b0a0'));
  if (o.eave !== 0) k.slabs(R, H - .55, H - .55, 1, o.eave ?? .4, .55, w, FLOOD); else k.slabs(R, H, H, 1, -.35, .02, mul(c, 1.05)); if (o.base !== 0) k.slabs(R, y + .5, y + .5, 1, .16, .3, o.bc || mul(c, .82), FLOOD);
  for (const b of o.belts || []) k.slabs(R, b, b, 1, .24, .34, w, FLOOD); if (o.teeth) teeth(k, R, H, o.gap || 1.7, o.teeth, .22, w, FLOOD); if (o.n) machines(k, R, H - .7, o.n, o.seed || 1); return R;
}
export const column = (k, u, y, v, h, c = WHITE, r = .45) => { k.box(u, y, v, r * 1.5, r * 1.5, .25, c, 0, FLOOD); k.turn(u, y + .25, v, [[r * 1.35, 0], [r * 1.35, .16], [r * 1.05, .3], [r, .45], [r, h * .35], [r * .84, h - .95], [r, h - .85], [r * .9, h - .75], [r * 1.35, h - .5]], c, 12, FLOOD); k.box(u, y + h - .28, v, r * 1.5, r * 1.5, .28, c, 0, FLOOD); };
// a columned porch on steps: w half width, v the wall behind, d how far it stands out, h height of the columns' top, ped the height of a gable
export function portico(k, u, v, w, d, h, n, o = {}) {
  const c = o.c || WHITE, b = o.base ?? .9, N = o.steps ?? 5, q = v + d; for (let i = 0; i < N; i++) { const e = .36 * (N - 1 - i), D = (d + 1.1 + e) / 2; k.box(u, 0, v + D, w + .9 + e, D, b * (i + 1) / N, mul(c, .94), 0, FLOOD); }
  for (let i = 0; i < n; i++) column(k, u - w + .7 + (2 * w - 1.4) * i / (n - 1), b, q, h - b, c, o.r ?? .46); const m = v + d / 2 + .35, D = d / 2 + .4; k.box(u, h, m, w + .3, D + .3, 1.15, c, 0, FLOOD, 1); k.box(u, h + 1.15, m, w + .75, D + .75, .32, c, 0, FLOOD, 1);
  if (o.ped) { const y = h + 1.47, f = m + D + .75, W = w + .75, t = o.ped, i = .8; k.face([[u - W, y, f], [u + W, y, f], [u, y + t, f]], c, FLOOD); k.face([[u - W + 1.7, y + .32, f + .03], [u + W - 1.7, y + .32, f + .03], [u, y + t - .5, f + .03]], mul(c, .84), FLOOD); for (const e of [-1, 1]) { const F = [[u + e * (W + .15), y, f + .3], [u + e * (W + .15), y, v - i], [u, y + t + .12, v - i], [u, y + t + .12, f + .3]]; k.face(e > 0 ? F : F.reverse(), o.rf || mul(c, .8)); k.tube([[u + e * (W + .1), y + .1, f + .1], [u, y + t + .1, f + .1]], .2, c, 5); } }
}
// a modern roof over a door: a thin slab on slim legs, lit from below
export function canopy(k, u, v, w, d, h, c = WHITE, o = {}) { const t = o.t ?? .55; k.box(u, h, v + d / 2, w, d / 2, t, c, 0, FLOOD, 1); if (o.legs !== 0) for (const e of [-1, 1]) k.turn(u + e * (w - .7), 0, v + d - .8, [[.24, 0], [.24, h]], o.lc || C('#8d959a'), 8, FLOOD); for (const e of [-.5, .5]) k.box(u + e * w, h - .06, v + d / 2, w * .3, d * .3, .05, [1, .86, .62], 0, GLOW); if (o.sign) k.sign(o.sign, u, h + t + (o.sw || w) * .13 + .1, v + d - .1, o.sw || w, 0); }
// a tall pointed gateway in a frame, its face at v = 0
export function iwan(k, w, h, d, o = {}) {
  const c = o.c || C('#d9bf93'), W = o.w || WHITE, BL = o.b || C('#2b6f96'), a = o.open ?? w * .29, sp = o.sp ?? h * .40, ri = a * (o.tip ?? 1.3), P = [-w / 2, 0], Q = [w / 2, 0], D = o.deep ?? Math.min(d, 2.6), pat = { k: o.k ?? ORNATE, s: o.s ?? .4, H: 400 };
  k.arch(P, Q, a, 0, sp, ri, h, D, c, pat, mul(BL, 1.05), 9); if (!o.through) k.fill(P, Q, a, 0, sp, ri, D, o.in || mul(c, .9), o.ink || { k: STONE, s: .4, H: sp + ri + 2 }, 9);
  k.face([[w / 2, h, 0], [w / 2, 0, 0], [w / 2, 0, -d], [w / 2, h, -d]], c, pat); k.face([[-w / 2, h, -d], [-w / 2, 0, -d], [-w / 2, 0, 0], [-w / 2, h, 0]], c, pat); k.lid([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, mul(c, .8)); if (!o.through && o.back !== 0) k.face([[w / 2, h, -d], [w / 2, 0, -d], [-w / 2, 0, -d], [-w / 2, h, -d]], c, pat);
  archLine(k, .08, a + .22, .2, sp, (a + .22) * (o.tip ?? 1.3), .13, W); archLine(k, .1, a + .6, .2, sp, (a + .6) * (o.tip ?? 1.3), .07, PAL.gold); k.slabs([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h - .3, h - .3, 1, .3, .5, W, FLOOD); teeth(k, [[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h + .2, 1.5, CROWN, .2, W, FLOOD); if (o.sign) k.sign(o.sign, 0, h - (o.sw || w * .8) * .125 - .55, .16, o.sw || w * .8);
}
// a long vault of glass and white ribs over a path [u, v] with half width w and rise h standing on height y
export function* vault(k, P, w, y, h, o = {}) {
  const f = typeof w === 'function' ? w : () => w, g = typeof h === 'function' ? h : () => h, L0 = P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0), n = Math.max(8, Math.round(L0 / (o.step || 4))), Q = curve(P.map(p => [p[0], 0, p[1]]), n), m = o.m || 9, c = o.c || C('#7fa6b8'), W = o.w || WHITE, b = k.n, L = L0 / n, S = [];
  for (let i = 0; i <= n; i++) { const p = Q[Math.max(0, i - 1)], q = Q[Math.min(n, i + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1; S.push([Q[i][0], Q[i][2], -(q[2] - p[2]) / l, (q[0] - p[0]) / l, f(i / n), g(i / n)]); }
  const at = (i, a, e = 0) => { const s = S[i], x = Math.cos(a) * (s[4] + e), t = Math.sin(a) * (s[5] + e); return [s[0] + s[2] * x, y + t, s[1] + s[3] * x]; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = j / m * Math.PI, s = S[i], q = at(i, a), nx = Math.cos(a) * s[5], ny = Math.sin(a) * s[4], l = Math.hypot(nx, ny) || 1, N = [s[2] * nx / l, ny / l, s[3] * nx / l], w0 = k.W(...q); k.put(w0[0], w0[1], w0[2], N[0] * k.co - N[2] * k.si, N[1], N[0] * k.si + N[2] * k.co, c, i * L, a * (s[4] + s[5]) / 2 + 40, GLASS, o.s ?? .3, 400); if (i && j) { const v = b + i * (m + 1) + j, d = v - m - 1; k.quad(d - 1, d, v, v - 1); } } yield;
  const G = Math.max(1, Math.round((o.gap || 8) / L)); for (let i = 0; i <= n; i += G) k.tube(Array.from({ length: 10 }, (_, j) => at(Math.min(i, n), j / 9 * Math.PI, .12)), o.t || .26, W, 5); for (const a of [.25, .5, .75]) k.tube(S.map((_, i) => at(i, a * Math.PI, .08)), .09, W, 4); for (const a of [0, Math.PI]) k.tube(S.map((_, i) => at(i, a, .1)), .3, W, 5); yield;
  if (o.ends !== 0) for (const i of [0, n]) { const F = Array.from({ length: 11 }, (_, j) => at(i, j / 10 * Math.PI)); k.face(i ? F : F.reverse(), c, { k: GLASS, s: .4, H: 400 }); k.tube(F, (o.t || .26) * 1.5, W, 6); }
  return S;
}

// floors of glass between bands of stone or metal: f floor height, out how far the bands stand out, t how tall they are
export function banded(k, R, H, o = {}) {
  const f = o.f || 3.6, c = o.c || WHITE, y0 = o.y || 0; k.ring(R, y0, H, o.g || C('#7899a8'), { k: GLASS, s: o.s ?? .3, H: 400 }); k.lid(R, H - .5, o.rf || C('#c4c0b6')); for (let y = y0 + (o.y1 ?? f); y < H - 1; y += f) k.slabs(R, y - .55, y - .55, 1, o.out ?? .3, o.t ?? 1.25, c, FLOOD); k.slabs(R, H - .9, H - .9, 1, (o.out ?? .3) + .15, 1.5, o.tc || c, FLOOD); k.slabs(R, H + .6, H + .6, 1, -.3, .02, c); k.slabs(R, y0, y0, 1, .18, .7, o.bc || mul(c, .75), FLOOD);
  if (o.gap) k.ribs(R, o.gap, y0, H + (o.up ?? .6), o.a ?? .22, o.b ?? .5, o.rc || c, FLOOD); if (o.n) machines(k, R, H - .5, o.n, o.seed || 1); return R;
}
// a tiled roof with four slopes over a rectangle, e = how far it hangs over
export function hip(k, l, r, b, f, y, h, c, e = .8) { l -= e; r += e; b -= e; f += e; const w = r - l, d = f - b, m = Math.min(w, d) / 2 * .98, A = w > d ? [l + m, (b + f) / 2] : [(l + r) / 2, b + m], D = w > d ? [r - m, (b + f) / 2] : [(l + r) / 2, f - m], P = p => [p[0], y + h, p[1]], q = [[l, y, f], [r, y, f], [r, y, b], [l, y, b]]; if (w > d) { k.tiles([P(A), q[0], q[1], P(D)], c); k.tiles([P(D), q[1], q[2]], c); k.tiles([P(D), q[2], q[3], P(A)], c); k.tiles([P(A), q[3], q[0]], c); } else { k.tiles([P(D), q[0], q[1]], c); k.tiles([P(D), q[1], q[2], P(A)], c); k.tiles([P(A), q[2], q[3]], c); k.tiles([P(A), q[3], q[0], P(D)], c); } for (const [a, g] of [[A, w > d ? q[0] : q[2]], [A, q[3]], [D, w > d ? q[1] : q[0]], [D, w > d ? q[2] : q[1]], [A, D]]) k.bar(P(a), g.length === 2 ? P(g) : g, .13, mul(c, .72)); k.ring([[l, f], [r, f], [r, b], [l, b]], y - .28, y + .02, WHITE); }
// saw teeth of glass and metal over a workshop: teeth run across u, light from the back
export function sawtooth(k, l, r, b, f, y, n, h = 2.6, c = C('#b9c0c4')) { const d = (f - b) / n; for (let i = 0; i < n; i++) { const v = b + i * d; k.face([[l, y + h, v], [l, y, v + d], [r, y, v + d], [r, y + h, v]], c, { k: 15, s: .95, H: 400, uv: [[0, 0], [0, d], [r - l, d], [r - l, 0]] }); k.face([[r, y + h, v], [r, y, v], [l, y, v], [l, y + h, v]], C('#86a3ae'), { k: GLASS, s: .1, H: 400 }); k.face([[r, y + h, v], [r, y, v + d], [r, y, v]], WHITE); k.face([[l, y + h, v], [l, y, v], [l, y, v + d]], WHITE); } }
// a front garden: left, right, back and front edges, a paved way w to each side of m
export function forecourt(k, l, r, b, f, o = {}) { const m = o.m ?? (l + r) / 2, w = o.w ?? 4, g = o.gap || 6.5; k.lid([[m - w, f], [m + w, f], [m + w, b], [m - w, b]], .07, o.c || PAVE); for (const [p, q] of [[l, m - w], [m + w, r]]) { if (q - p < 3) continue; const L = [[p, f - .6], [q, f - .6], [q, b + .6], [p, b + .6]]; lawn(k, L, .13); hedge(k, [L[0], L[1]], .6, .28); const n = Math.max(1, Math.round((q - p) / g)); for (let i = 0; i < n; i++) (i % 2 ? cypress : tree)(k, p + (q - p) * (i + .5) / n, (b + f) / 2 + (i % 2 ? -1 : 1) * (f - b) * .15, (o.h || 5) + (i % 3) * .5); } for (const e of [-1, 1]) lamp(k, m + e * (w - .4), f - .8, 3.4); }
// go and stand before the long side of an outline, or the longest of the sides f picks; gives its outline and edges as seen from there
export function stand(k, key, f) { const R = B[key], E = sides(R).filter(f || (() => true)).sort((a, b) => b.l - a.l)[0], m = i => { const q = R.map(p => p[i]); return (Math.min(...q) + Math.max(...q)) / 2; }, x = m(0), z = m(1), Q = local(R, x, z, E.a), u = Q.map(p => p[0]), v = Q.map(p => p[1]); k.at(x, 0, z, E.a); return { Q, a: E.a, x, z, l: Math.min(...u), r: Math.max(...u), b: Math.min(...v), f: Math.max(...v) }; }
// an arched roof along u over v from b to f, with its two ends
export function shell(k, l, r, b, f, y, h, c, o = {}) {
  const m = (b + f) / 2, w = (f - b) / 2, n = o.n || 10, P = t => [m + (t * 2 - 1) * w, y + h * Math.max(0, Math.cos((t - .5) * Math.PI)) ** (o.p || .8)], arc = (u, z, C1) => k.tube(Array.from({ length: n + 1 }, (_, i) => { const q = P(i / n); return [u, q[1] + .08, q[0]]; }), z, C1, 5);
  sheet(k, (i, j) => { const q = P(j); return [l + (r - l) * i, q[1], q[0]]; }, o.m || Math.max(4, Math.round((r - l) / 12)), n, c, o.o || { k: 15, s: .95, H: 400 }); for (const e of [-1, 1]) if (o.ends !== 0) sub(k, e > 0 ? r : l, 0, m, -e * Math.PI / 2, q => q.face(Array.from({ length: n + 1 }, (_, i) => [(1 - i / n * 2) * w, P(i / n)[1], .01]), o.e || c, o.eo)); if (o.rim) for (const u of [l, r]) arc(u, o.t || .3, o.rim); if (o.rib) for (let u = l + o.gap; u < r - 1; u += o.gap) arc(u, .16, o.rib); return P;
}
// a striped awning on a wall that faces you
export function awning(k, u, v, w, y, d, c, n = 6) { for (let i = 0; i < n; i++) { const a = u - w + i / n * w * 2, b = a + w * 2 / n, q = i % 2 ? WHITE : c; k.face([[a, y - d * .42, v + d], [b, y - d * .42, v + d], [b, y, v], [a, y, v]], q, FLOOD); k.face([[a, y - d * .42 - .3, v + d], [b, y - d * .42 - .3, v + d], [b, y - d * .42, v + d], [a, y - d * .42, v + d]], q, FLOOD); } }
// a sunshade over a small table
export const parasol = (k, u, y, v, c, r = 1.5) => { k.turn(u, y, v, [[.06, 0], [.06, 2.2]], WHITE, 5); k.turn(u, y + 2.05, v, [[r, 0], [r, .1], [.04, .72]], c, 8, FLOOD); k.turn(u, y, v, [[.5, .68], [.5, .74], [.01, .74]], WHITE, 8); };
// a row of little posts under a rail round a roof
export function balustrade(k, R, y, c = WHITE, h = .95, gap = 1.3, d = -.25) { for (const e of sides(R)) { if (e.l < 1.5) continue; const n = Math.max(1, Math.round(e.l / gap)); for (let i = 0; i <= n; i++) { const [u, v] = e.at(i / n, d); k.box(u, y, v, .13, .13, h - .15, c, e.a, FLOOD); } const [u, v] = e.at(.5, d); k.box(u, y + h - .17, v, e.l / 2, .2, .17, c, e.a, FLOOD); } }
// a frame standing on the side of an outline nearest to a spot, t along it and d in front of it, turned to face outwards
export function onSide(k, R, x, z, d, f, t) { let b = null, m = 1e9; for (const e of sides(R)) { const l = e.l || 1, q = Math.max(0, Math.min(1, ((x - e.p[0]) * (e.q[0] - e.p[0]) + (z - e.p[1]) * (e.q[1] - e.p[1])) / l / l)), [u, v] = e.at(q), g = Math.hypot(u - x, v - z) + (l < 2 ? 5 : 0); if (g < m) { m = g; b = e; b.t = q; } } const [u, v] = b.at(t ?? b.t, d); sub(k, u, 0, v, b.a, q => f(q, b)); return b; }
// a woven kilim: M(p, q, e) puts it in place, p across, q up, e off the wall
export function kilim(k, w, h, seed, M) {
  const r = rnd(seed * 13 + 5), P = ['#9c2b26', '#23365e', '#7a1f2b', '#1f5a52', '#a8452a', '#5b2a4a'].map(C), Q = ['#e9b44a', '#f1e4c4', '#d8622e', '#3f8f9a', '#c8452f'].map(C), g = P[(r() * 6) | 0], a = Q[(r() * 5) | 0], b = Q[(r() * 5) | 0], q = (x0, y0, x1, y1, c, e) => k.face([M(x0, y1, e), M(x0, y0, e), M(x1, y0, e), M(x1, y1, e)], c), W = w / 2, n = Math.max(2, Math.round(h / w * 2)), m = .11 * w, d = (h - 2.6 * m) / n;
  q(-W, 0, W, h, b, .02); q(-W + m * .45, m * .45, W - m * .45, h - m * .45, mul(g, .55), .035); q(-W + m, m, W - m, h - m, g, .05); for (let i = 0; i < n; i++) { const y = 1.3 * m + d * (i + .5); for (const [s, c, e] of [[1, i % 2 ? a : b, .065], [.68, mul(g, .5), .08], [.4, i % 2 ? b : a, .095]]) k.face([M(-W * .62 * s, y, e), M(0, y - d * .47 * s, e), M(W * .62 * s, y, e), M(0, y + d * .47 * s, e)], c); }
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const x = -W + w * (i + .5) / 7, y = e > 0 ? h : 0; k.face(e > 0 ? [M(x - .02, y + m * .7, .02), M(x - .02, y, .02), M(x + .03, y, .02), M(x + .03, y + m * .7, .02)] : [M(x - .02, y, .02), M(x - .02, y - m * .7, .02), M(x + .03, y - m * .7, .02), M(x + .03, y, .02)], C('#efe4c8')); }
}
export const hung = (u, y, v) => (p, q, e) => [u + p, y + q, v + e], laid = (u, y, v) => (p, q, e) => [u + p, y + e, v - q];

// ---------------------------------------------------------------- gardens
export function tree(k, u, v, h = 5, c = C('#5f8440'), y = 0) { k.turn(u, y, v, [[.2, 0], [.14, h * .45]], C('#6b5138'), 5); k.ball(u, y + h * .68, v, h * .27, h * .27, h * .27, c, 0, 7); k.ball(u + h * .15, y + h * .54, v + h * .1, h * .2, h * .18, h * .2, mul(c, .86), 0, 6); k.ball(u - h * .15, y + h * .57, v - h * .09, h * .19, h * .18, h * .19, mul(c, 1.12), 0, 6); }
export const cypress = (k, u, v, h = 7, y = 0) => k.turn(u, y, v, [[.16, 0], [.16, .4], [h * .1, .7], [h * .12, h * .25], [h * .085, h * .62], [h * .03, h * .92], [.02, h]], C('#40653a'), 7);
export function hedge(k, P, h = .8, w = .4, c = C('#4d7436')) { for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; k.box((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2 + w * .8, w, h, c, Math.atan2(q[1] - p[1], q[0] - p[0])); } }
export const lawn = (k, R, y = .12, c = GRASS) => k.lid(R, y, c, { k: LAWN, s: 0, H: 400 });
const PETAL = ['#d8342a', '#f2b51d', '#e88bb0', '#f3f0e6', '#b04aa0'].map(C);
export function bed(k, R, seed = 1, rim = C('#cfc4ab')) { const r = rnd(seed), [cu, cv, a, b] = bounds(R), n = Math.min(60, Math.round(a * b * 1.6)); k.rim(R, 0, .35, .22, rim); k.lid(R, .26, C('#5b7a3a')); for (let i = 0; i < n; i++) { const u = cu + (r() * 2 - 1) * a, v = cv + (r() * 2 - 1) * b; if (inside(R, u, v)) k.ball(u, .38, v, .38, .30, .38, PETAL[(r() * 5) | 0], BLOOM, 7); } }
export const pond = (k, u, v, r, y = .55, c = WHITE, lit = .8) => { k.turn(u, 0, v, [[r + .7, 0], [r + .7, y], [r, y], [r, .2]], c, 28, FLOOD); k.lid(Array.from({ length: 24 }, (_, i) => [u + Math.cos(-i / 24 * TAU) * r, v + Math.sin(-i / 24 * TAU) * r]), y - .16, PAL.water, { k: WATER, s: lit, H: 400 }); };
export const lamp = (k, u, v, h = 4, y = 0) => { k.turn(u, y, v, [[.16, 0], [.09, .4], [.07, h]], IRON, 6); k.ball(u, y + h + .2, v, .28, .3, .28, [1, .86, .6], GLOW, 7); };
export function bench(k, u, v, a = 0) { sub(k, u, 0, v, a, q => { q.box(0, .42, 0, 1, .24, .08, WOOD); q.box(0, .55, -.26, 1, .05, .42, WOOD); for (const e of [-.8, .8]) q.box(e, 0, 0, .05, .24, .42, IRON); }); }
// rails and posts along a path of [u, v]
export function fence(k, P, h = 1.3, c = WHITE, gap = 2.6, n = 2, t = .06, closed = false) { const N = P.length, m = closed ? N : N - 1; for (let i = 0; i < m; i++) { const p = P[i], q = P[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]), g = Math.max(1, Math.round(l / gap)); for (let j = 0; j < g; j++) { const f = j / g; k.box(p[0] + (q[0] - p[0]) * f, 0, p[1] + (q[1] - p[1]) * f, t * 1.3, t * 1.3, h, c); } for (let j = 1; j <= n; j++) k.bar([p[0], h * j / n - .08, p[1]], [q[0], h * j / n - .08, q[1]], t, c); } }
export function flag(k, s, u, v, h, sc = .3, y = 0) { k.turn(u, y, v, [[.13, 0], [.09, h * .6], [.06, h]], C('#d9dcdd'), 7); k.ball(u, y + h + .12, v, .17, .17, .17, PAL.gold, 0, 6); const w = k.W(u, y + h - 7 * sc - .15, v); s.add(flagAt(w[0], w[1], w[2], sc)); }
// a name wall: low stone with letters on it
export function board(k, name, u, v, w, a = 0, c = C('#d9ceb4'), y = .5, back = 0) { const h = w / 4; k.box(u, 0, v, w / 2 + .5, .35, y + h + .25, c, a, FLOOD); k.box(u, y + h + .25, v, w / 2 + .7, .5, .16, mul(c, 1.1), a, FLOOD); const n = [-Math.sin(a), Math.cos(a)]; k.sign(name, u + n[0] * .4, y + h / 2, v + n[1] * .4, w, a); if (back) k.sign(name, u - n[0] * .4, y + h / 2, v - n[1] * .4, w, a + Math.PI); }

// ---------------------------------------------------------------- things cut from their side view: P = [v, y] corners, seen from the side at u
export const flank = (k, u, P, c, o) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a > 0 === u > 0) P = P.slice().reverse(); k.face(P.map(p => [u, p[1], p[0]]), c, o); };
export function hull(k, P, w, c, o) { let a = 0; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } if (a > 0) P = P.slice().reverse(); flank(k, w, P, c, o); flank(k, -w, P, c, o); for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; k.face([[w, p[1], p[0]], [-w, p[1], p[0]], [-w, q[1], q[0]], [w, q[1], q[0]]], c, o); } }
const wheel = (k, u, v, r = .5) => { const e = Math.sign(u), P = Array.from({ length: 9 }, (_, i) => [v + Math.cos(i / 9 * TAU) * r, r + Math.sin(i / 9 * TAU) * r]); k.tube([[u - e * .3, r, v], [u, r, v]], r, DARK, 9); flank(k, u + e * .01, P, C('#23282c')); flank(k, u + e * .02, P.map(([a, b]) => [v + (a - v) * .5, r + (b - r) * .5]), C('#a7adb1')); };
const eyesOf = (k, w, y, h, v0) => { for (const e of [-1, 1]) { k.box(e * (w - .3), y, h, .2, .05, .2, [1, .93, .75], 0, GLOW); k.box(e * (w - .25), y + .1, v0, .16, .05, .24, [.9, .08, .05], 0, GLOW); } };
// nose toward +v
export function coach(k, c = WHITE, c2 = C('#c1272d'), L = 12) {
  const h = L / 2, w = 1.27; hull(k, [[-h, .42], [-h, 3.1], [-h + .3, 3.42], [h - .8, 3.42], [h - .12, 2.2], [h, .9], [h - .05, .42]], w, c); for (const e of [-1, 1]) { flank(k, e * (w + .015), [[-h + .25, 1.6], [-h + .25, 2.95], [h - 1.0, 2.95], [h - .75, 1.6]], [.09, .12, .15]); flank(k, e * (w + .012), [[-h, .75], [-h, 1.05], [h - 2.5, 1.35], [h - .05, 1.35], [h, .9]], c2); for (let i = 1; i < 7; i++) flank(k, e * (w + .025), [[-h + .25 + i * (L - 1.4) / 7, 1.6], [-h + .25 + i * (L - 1.4) / 7, 2.95], [-h + .33 + i * (L - 1.4) / 7, 2.95], [-h + .33 + i * (L - 1.4) / 7, 1.6]], c); for (const v of [-h + 2.6, h - 2.4]) wheel(k, e * (w + .02), v, .52); k.box(e * 1.55, 2.2, h - .1, .1, .06, .5, DARK); }
  k.face([[-w + .1, 3.3, h - .76], [-w + .1, 1.55, h + .02 - .06], [w - .1, 1.55, h + .02 - .06], [w - .1, 3.3, h - .76]], [.09, .12, .15]); k.box(0, 3.42, -h * .3, .85, 1.7, .24, C('#c9cdcf')); eyesOf(k, w, .72, h + .01, -h - .01);
}
export function van(k, c = WHITE, o = {}) {
  const w = .95; hull(k, [[-2.5, .32], [-2.5, 2.05], [-2.3, 2.22], [1.05, 2.22], [1.75, 1.3], [2.5, 1.08], [2.58, .32]], w, c); for (const e of [-1, 1]) { flank(k, e * (w + .012), [[-2.3, 1.3], [-2.3, 1.95], [.95, 1.95], [1.5, 1.3]], [.1, .13, .16]); for (const v of [-1.55, 1.7]) wheel(k, e * (w + .015), v, .34); if (o.stripe) flank(k, e * (w + .01), [[-2.5, .82], [-2.5, 1.12], [2.4, 1.12], [2.55, .82]], o.stripe); }
  k.face([[-w + .08, 2.12, 1.14], [-w + .08, 1.34, 1.74], [w - .08, 1.34, 1.74], [w - .08, 2.12, 1.14]], [.1, .13, .16]); eyesOf(k, w, .66, 2.56, -2.52); if (o.blue) { k.box(0, 2.22, .7, .7, .16, .2, WHITE); k.box(-.4, 2.24, .7, .26, .19, .2, [.12, .3, 1], 0, CHASE); k.box(.4, 2.24, .7, .26, .19, .2, [1, .1, .08], 0, CHASE); } if (o.rack) { k.box(0, 2.24, -.6, .8, 1.5, .08, IRON); k.box(-.2, 2.32, -.8, .5, .7, .4, C('#7a4a2e')); k.box(.35, 2.32, -1.5, .4, .4, .32, C('#2c4a72')); }
}
export function cab(k, c = C('#ead9a6'), sign = 1) {
  const w = .88; hull(k, [[-2.2, .3], [-2.24, .92], [-1.5, 1.0], [1.05, 1.0], [2.15, .8], [2.25, .3]], w, c); hull(k, [[-1.62, 1.0], [-1.0, 1.46], [.35, 1.46], [1.08, 1.0]], w - .1, c); for (const e of [-1, 1]) { flank(k, e * (w - .088), [[-1.4, 1.03], [-.92, 1.4], [.3, 1.4], [.86, 1.03]], [.1, .13, .16]); for (const v of [-1.35, 1.35]) wheel(k, e * (w + .015), v, .32); } k.face([[-w + .16, 1.42, .43], [-w + .16, 1.02, 1.07], [w - .16, 1.02, 1.07], [w - .16, 1.42, .43]], [.1, .13, .16]); k.face([[w - .16, 1.42, -1.08], [w - .16, 1.02, -1.62], [-w + .16, 1.02, -1.62], [-w + .16, 1.42, -1.08]], [.1, .13, .16]); eyesOf(k, w, .6, 2.23, -2.24); if (sign) k.box(0, 1.46, -.3, .34, .1, .2, [1, .8, .2], 0, GLOW);
}
export const crescent = (k, u, y, v, r, c = C('#d3202a')) => { const n = 14, P = [], o = r * .36; for (let i = 0; i <= n; i++) { const a = .62 + i / n * (TAU - 1.24); P.push([u + Math.cos(a) * r, y + Math.sin(a) * r]); } for (let i = n; i >= 0; i--) { const a = .84 + i / n * (TAU - 1.68), q = r * .79; P.push([u + o + Math.cos(a) * q, y + Math.sin(a) * q]); } plate(k, P, v, c, FLOOD); };

// ---------------------------------------------------------------- people standing about: x, z, which way, colour
let manG; const COAT = ['#23303c', '#6d2a1f', '#8a7a5c', '#f0efe9', '#2c4a72', '#4c6b3a', '#c7b48f', '#8c1d2f', '#3a3c40', '#5b6b78'];
// a rounded piece of a figure: rings [height, half width, half depth] at x, pushed forward by z
function form(G, x, L, c, n, P = 0, z = 0) { const v = G.n; L.forEach(([y, a, b], i) => { const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], sl = (p[1] - q[1]) / (q[0] - p[0]); for (let k = 0; k <= n; k++) { const t = k / n * TAU, u = Math.cos(t) / a, w = Math.sin(t) / b, l = Math.hypot(u, w), m = Math.hypot(1, sl); G.v({ p: [x + Math.cos(t) * a, y, z + Math.sin(t) * b], n: [u / l / m, sl / m, w / l / m], aC: c, aP: [P] }); } }); for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < n; k++) { const a = v + i * (n + 1) + k, b = a + n + 1; G.quad(a, b, b + 1, a + 1); } }
export function folk(s, L, y = 0, sc = 1) {
  manG ||= [0, 1].map(w => propGeo(G => { const P = [.16, .17, .2], K = [.62, .43, .32], H = [.06, .05, .045], W = [1, 1, 1];
    if (w) { form(G, 0, [[.03, .24, .22], [.45, .20, .18], [.92, .175, .135], [1.12, .135, .105], [1.32, .165, .115], [1.45, .13, .085], [1.52, .05, .05]], W, 9, 1); form(G, 0, [[1.40, .135, .12], [1.50, .095, .10], [1.64, .118, .128], [1.74, .098, .108], [1.80, .02, .02]], [.80, .74, .66], 8, 0, -.02); }
    else { for (const e of [-1, 1]) { form(G, e * .095, [[.05, .058, .062], [.45, .066, .07], [.86, .09, .10]], P, 6); form(G, e * .10, [[0, .055, .12], [.06, .055, .11], [.09, .03, .05]], H, 6, 0, .04); } form(G, 0, [[.80, .165, .115], [.98, .158, .11], [1.22, .195, .125], [1.38, .195, .11], [1.47, .11, .075], [1.51, .05, .05]], W, 9, 1); form(G, 0, [[1.56, .102, .112], [1.66, .112, .122], [1.74, .088, .10], [1.785, .02, .02]], H, 8, 0, -.018); }
    form(G, 0, [[1.44, .048, .05], [1.50, .058, .062], [1.58, .084, .098], [1.68, .080, .096], [1.75, .03, .03]], K, 8, 0, .012);
    for (const e of [-1, 1]) { form(G, e * .235, [[.86, .040, .044], [1.12, .046, .05], [1.36, .058, .062], [1.43, .02, .03]], W, 6, 1, .01); form(G, e * .24, [[.74, .018, .03], [.80, .032, .042], [.87, .03, .034]], K, 5, 0, .02); } }));
  const at = [], M = []; for (const w of [0, 1]) { const A = L.map(([x, z, a = 0, c], i) => [x, y, z, a, (.94 + (i * 7 % 5) * .03) * sc * (w ? .95 : 1), c || COAT[(i * 7 + 3) % 10]]).filter((_, i) => { const y = (i * 7 % 5 > 2) === !!w; if (y) at[i] = [M.length, at.filter(q => q && q[0] === M.length).length]; return y; }); if (!A.length) continue; const m = inst(manG[w], mats.propLit, A, 1); m.castShadow = true; m.userData.keep = true; s.add(m); M.push(m); }
  return { M, move(i, mat) { const [k, j] = at[i]; M[k].setMatrixAt(j, mat); M[k].instanceMatrix.needsUpdate = true; } }; // for those who walk
}
export const mingle = (k, n, u0, u1, v0, v1, seed = 1) => { const r = rnd(seed); return Array.from({ length: n }, () => [...put(k, u0 + r() * (u1 - u0), v0 + r() * (v1 - v0)), r() * TAU]); };
