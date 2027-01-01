// The heart of the city: the square and its clock, the arcades, the covered bazaar, the old minaret, the cable car.
import * as T from '../lib/three.module.min.js';
import O from './shapes.js';
import { ground } from './city.js';
import { poolMat } from './mats.js';
import { solid, clear, inst, propGeo, pbox, cyl, blob, mats, poolGeo, world } from './world.js';
import { Kit, C, PAL, mul, mix, TAU, BRICK, ORNATE, GLASS, STONE, VAULT, WATER, PANELS, SHOPS, GLOW, FLOOD, grow, longest, bounds, centre, oval, jets, rnd } from './kit.js';
import { folk } from './lm-forms.js';

const pools = (s, l) => { const p = inst(poolGeo, poolMat, l.map(([x, z, r]) => [x, ground(x, z) + .2, z, 0, r])); p.renderOrder = 3; p.userData.keep = true; return s.add(p); };
const _m = new T.Matrix4(), _r = new T.Matrix4(), _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();

// ---------------------------------------------------------------- the brick of the square: small, pale yellow, with pierced lattices, square holes and black lanterns
const BUFF = C('#cfb78f'), BUFD = C('#a98f66'), HOLE = C('#3a2f22'), FINE = { k: 11.25, s: .4, H: 400 }, PIERCED = { k: 11.4, s: .4, H: 400 }, BLACK = C('#17181a');
// a diamond of pierced brick on a wall: (u, y) its centre, s its half size, v the wall
export const lozenge = (k, u, y, v, s, c = BUFF) => k.face([[u, y + s, v], [u - s, y, v], [u, y - s, v], [u + s, y, v]], c, PIERCED);
// a wall seen from the front between two ends, with its own frame: u along it, v out of it
const wallAt = (k, p, q, f) => { const { x, y, z, r } = k, a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = k.W((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2); k.at(w[0], y, w[2], r + a); f(Math.hypot(q[0] - p[0], q[1] - p[1])); k.at(x, y, z, r); };
// a lantern on an iron arm
export const lantern = (k, u, y, v) => { k.box(u, y, v + .28, .035, .30, .05, BLACK); k.box(u, y - .52, v + .5, .15, .15, .40, PAL.warm, 0, GLOW); k.box(u, y - .12, v + .5, .19, .19, .07, BLACK); k.box(u, y - .56, v + .5, .12, .12, .05, BLACK); };
// a half-round window or door in a wooden frame, its fan and its panes in coloured glass
const TINT = ['#e07a1c', '#e9b820', '#2f8f4a', '#2b62b8', '#c8332b', '#e9b820', '#2f8f4a'].map(h => C(h));
export function stained(k, u, y0, sp, w, v, door = 1, i = 0, wood = C('#b06d2a')) {
  const p = [u - w, v], q = [u + w, v]; k.fill(p, q, w - .01, y0, sp, w, 0, wood, FLOOD, 6); const n = 7, r0 = w * .24, r1 = w * .9, z = v + .025;
  for (let j = 0; j < n; j++) { const a = Math.PI * (j + .07) / n, b = Math.PI * (j + .93) / n, P = (r, t) => [u + Math.cos(t) * r, sp + .04 + Math.sin(t) * r, z]; k.face([P(r0, a), P(r1, a), P(r1, (a + b) / 2), P(r1, b), P(r0, b)], TINT[(j + i) % 7], GLOW); }
  const m = w > .8 ? 4 : 2, g = w * 2 / m, y1 = y0 + (door ? (sp - y0) * .30 : .12); for (let j = 0; j < m; j++) { const a = u - w + g * j + .07, b = a + g - .14; k.face([[a, sp - .08, z], [a, y1, z], [b, y1, z], [b, sp - .08, z]], j === 0 || j === m - 1 ? TINT[(i * 3 + j + 2) % 7] : C('#d8c9a0'), GLOW); } if (door) k.box(u, y0, v, .03, .05, sp - y0, mul(wood, .6));
}

// ---------------------------------------------------------------- the clock tower at the end of the arches: a plain square shaft of yellow brick under a steep stepped spire
function* clock(k, s) {
  const cx = 178.3, cz = 314.6, r = Math.atan2(3, 1.3) - Math.PI / 2, B = BUFF, L = mul(BUFF, 1.10), D = BUFD, CEM = C('#b9a88e'), f = i => k.at(cx, 0, cz, r + i * Math.PI / 2), BR = o => ({ ...FINE, ...o });
  f(0); k.frus(0, 0, 0, [[4.7, 0], [4.7, .15], [4.4, .15], [4.4, .3]], PAL.stone);
  for (let i = 0; i < 4; i++) {
    f(i); const b = 3.85, a = 2.85, c = 3.12;
    k.arch([-b, b], [b, b], 1.35, .3, 3.0, 2.0, 7.2, .7, B, BR(), D); k.fill([-b, b], [b, b], 1.35, .3, 3.0, 2.0, .7, i % 2 ? C('#4a3018') : mul(B, .7), i % 2 ? FLOOD : BR()); k.box(0, 7.0, b, b + .08, .1, .3, L, 0, FLOOD); for (const e of [-1, 1]) { lozenge(k, e * 2.55, 4.9, b + .02, .62); lozenge(k, e * 2.55, 2.5, b + .02, .45); } lozenge(k, 0, 6.15, b + .02, .55); // the foot, as high as the arches beside it
    k.face([[-a - .1, 8.5, a + .1], [-b, 7.3, b], [b, 7.3, b], [a + .1, 8.5, a + .1]], mul(CEM, .95)); for (let j = 0; j < 3; j++) for (const e of [-1, 1]) k.box(e * (3.62 - j * .3), 7.3 + j * .38, 3.62 - j * .3, .2, .2, .42, L, 0, FLOOD);
    k.face([[-a, 17.0, a], [-a, 8.3, a], [a, 8.3, a], [a, 17.0, a]], B, BR()); for (const e of [-1, 1]) k.box(e * (a - .22), 8.3, a - .1, .34, .24, 8.7, L, 0, BR());
    for (const e of [-1, 1]) { const u = e * .98; k.box(u, 8.75, a - .02, .56, .1, .16, L, 0, FLOOD); for (const g of [-1, 1]) k.box(u + g * .52, 8.9, a, .09, .1, 3.1, L, 0, BR()); k.fill([u - .43, a + .02], [u + .43, a + .02], .42, 8.9, 12, .42, 0, C('#5e2219'), FLOOD); for (let j = 0; j < 9; j++) k.box(u, 9.1 + j * .35, a + .03, .42, .02, .06, C('#a8593a')); for (const g of [-.21, 0, .21]) k.box(u + g, 8.9, a + .03, .02, .025, 3.3, C('#a8593a')); k.arch([u - .62, a + .1], [u + .62, a + .1], .43, 11.9, 12, .43, 12.65, .1, L, BR(), D); }
    k.face([[-1.95, 14.2, a + .02], [-1.95, 13.25, a + .02], [1.95, 13.25, a + .02], [1.95, 14.2, a + .02]], B, PIERCED); for (const y of [13.13, 14.2]) k.box(0, y, a, 2.4, .07, .1, L, 0, FLOOD);
    k.face([[-1.7, 16.1, a + .01], [-1.7, 14.9, a + .01], [1.7, 14.9, a + .01], [1.7, 16.1, a + .01]], C('#8a5a3c')); for (let j = 0; j < 15; j++) k.box(-1.61 + j * .23, 14.9, a + .02, .05, .05, 1.2, B, 0, FLOOD); for (const [u, y, w, h] of [[0, 16.1, 1.9, .16], [0, 14.74, 1.9, .16]]) k.box(u, y, a, w, .09, h, L, 0, FLOOD);
    k.box(0, 16.75, a + .12, a + .22, .14, .2, L, 0, FLOOD).box(0, 16.95, a + .2, c + .02, .2, .22, L, 0, FLOOD);
    // the clock stage: a frame that steps back twice round the dial
    k.face([[-c, 22.7, c], [-c, 17.1, c], [c, 17.1, c], [c, 22.7, c]], B, BR()); for (const e of [-1, 1]) { k.box(e * (c - .2), 17.1, c - .05, .3, .2, 5.6, L, 0, BR()); k.box(e * 2.42, 17.55, c, .09, .1, 4.75, L, 0, FLOOD); k.box(0, e < 0 ? 17.5 : 22.2, c, 2.5, .1, .16, L, 0, FLOOD); }
    k.tube(Array.from({ length: 28 }, (_, j) => { const t = j / 28 * TAU; return [Math.cos(t) * 2.16, 19.93 + Math.sin(t) * 2.16, c + .04]; }), .17, L, 5, { closed: true }); k.sign('dial', 0, 19.93, c + .1, 4.2);
    k.box(0, 22.62, c + .06, c + .14, .16, .2, L, 0, FLOOD).box(0, 22.82, c + .16, c + .32, .24, .2, L, 0, FLOOD).box(0, 23.02, c + .02, c + .26, .5, .14, B, 0, FLOOD);
    // the low storey under the spire, its little arches, and a turret on each corner
    const t = 2.45; k.face([[-t, 24.9, t], [-t, 23.1, t], [t, 23.1, t], [t, 24.9, t]], B, BR()); for (let j = -2; j <= 2; j++) { k.fill([j * .88 - .3, t + .02], [j * .88 + .3, t + .02], .22, 23.45, 23.9, .36, 0, HOLE, FLOOD, 4); } k.box(0, 24.8, t + .02, t + .12, .12, .16, L, 0, FLOOD); for (let j = -5; j <= 5; j++) k.box(j * .43, 24.55, t + .04, .1, .08, .26, L, 0, FLOOD);
    k.box(2.92, 23.1, 2.92, .36, .36, 1.9, B, 0, BR()); k.frus(2.92, 25, 2.92, [[.46, 0], [.46, .12], [.33, .12], [.33, .38], [.24, .38], [.24, .62], [.14, .62], [.14, .86], [.06, .86], [.03, 1.15]], L, FLOOD);
    // the spire: rough cement between two stepped edges, a pair of pointed windows on each side
    k.face([[-2.4, 24.95, 2.4], [2.4, 24.95, 2.4], [.10, 30.6, .10], [-.10, 30.6, .10]], CEM, { k: 29, H: -1 }); for (let j = 0; j < 12; j++) { const g = j / 12, w = 2.42 - 2.3 * g; k.box(w, 24.95 + 5.6 * g, w, .2 - .08 * g, .2 - .08 * g, .5, L, 0, FLOOD); }
    k.arch([-.78, 2.42], [.78, 2.42], .56, 24.95, 25.55, 1.0, 26.95, .5, B, BR(), D); k.fill([-.78, 2.42], [.78, 2.42], .56, 24.95, 25.55, 1.0, .25, C('#4a2419'), FLOOD); k.box(0, 24.95, 2.22, .05, .05, 1.5, L); k.face([[-.86, 26.9, 2.44], [.86, 26.9, 2.44], [0, 27.35, 2.44]], L); for (const e of [-1, 1]) k.face(e < 0 ? [[-.78, 24.95, 2.42], [-.78, 26.95, 2.42], [-.78, 26.95, 1.5], [-.78, 24.95, 2.2]] : [[.78, 24.95, 2.2], [.78, 26.95, 1.5], [.78, 26.95, 2.42], [.78, 24.95, 2.42]], D); k.face([[-.86, 26.95, 2.42], [.86, 26.95, 2.42], [.7, 27.2, 1.4], [-.7, 27.2, 1.4]], L);
  } yield;
  f(0); k.lid([[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]], 23.12, D); k.turn(0, 30.5, 0, [[.16, 0], [.12, .35], [.03, .5], [.02, 1.1]], CEM, 6); const J = rnd(31); for (let i = 0; i < 22; i++) { const e = J() * 7.2 - 3.6, q = (J() * 4) | 0, u = q & 1 ? e : (q > 1 ? 3.42 : -3.42), v = q & 1 ? (q > 1 ? 3.42 : -3.42) : e; k.ball(u, 23.28, v, .09, .08, .14, C(['#5a5f66', '#7c828a', '#2e3136'][i % 3]), FLOOD, 5); } // the pigeons that always sit on it
  // the hands keep Hawler's time
  const h = propGeo(G => { pbox(G, 0, -.35, 0, .075, 2.0, .03, [.03, .03, .05]); }), m = new T.InstancedMesh(h, mats.prop, 8); m.frustumCulled = false; s.add(m); let last = -1;
  s.tick = () => { const n = Math.floor(Date.now() / 5000); if (n === last) return; last = n; const t = (Date.now() / 1000 + 3 * 3600) % 43200, A = [t / 43200 * TAU, (t % 3600) / 3600 * TAU]; for (let i = 0; i < 4; i++) { const w = r + i * Math.PI / 2, c = Math.cos(w), n2 = Math.sin(w); for (let j = 0; j < 2; j++) { const v = 3.12 + .15 + j * .05; _m.makeBasis(_a.set(c, 0, n2), _b.set(0, 1, 0), _c.set(-n2, 0, c)).setPosition(cx - n2 * v, 19.93, cz + c * v).multiply(_r.makeRotationZ(-A[j])).multiply(_r.makeScale(j ? .85 : 1.35, j ? .95 : .62, 1)); m.setMatrixAt(i * 2 + j, _m); } } m.instanceMatrix.needsUpdate = true; };
  pools(s, [[cx, cz, 13]]);
}

// ---------------------------------------------------------------- the long brick arches: runs of pointed arches, and every few bays a taller block that stands forward
const shift = (L, d) => L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], N = (q, e) => { const l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; return [-(e[1] - q[1]) / l, (e[0] - q[0]) / l]; }, n0 = i ? N(a, p) : N(p, b), n1 = i < L.length - 1 ? N(p, b) : n0; let x = n0[0] + n1[0], z = n0[1] + n1[1]; const l = Math.hypot(x, z); x /= l; z /= l; const f = d / Math.max(.5, x * n0[0] + z * n0[1]); return [p[0] + x * f, p[1] + z * f]; });
function* arcade(k, A, deep, gate) {
  const R = A.r[0], F = A.f, B = BUFF, L = mul(BUFF, 1.10), H = 6.9; k.at(0, 0, 0); const near = (x, z) => { for (let i = 1; i < F.length; i++) { const [ax, az] = F[i - 1], [bx, bz] = F[i], ex = bx - ax, ez = bz - az; let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1); t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < .7) return true; } return false; };
  k.ring(R, 0, H, mul(B, .95), { ...FINE, skip: (p, q) => near((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) }); k.lid(R, H - .55, mul(PAL.roof, 1.18)); k.lid(R, .1, PAL.path);
  const I = shift(F, -deep); for (let i = 1; i < I.length; i++) { const l = Math.hypot(I[i][0] - I[i - 1][0], I[i][1] - I[i - 1][1]), n = Math.max(1, Math.round(l / 5.2)); k.face([[I[i - 1][0], H - .6, I[i - 1][1]], [I[i - 1][0], 0, I[i - 1][1]], [I[i][0], 0, I[i][1]], [I[i][0], H - .6, I[i][1]]], PAL.pale, { k: SHOPS, s: .1 + (i * .137) % .8, H: H - .6, uv: [[0, H - .6], [0, 0], [n * 5.2, 0], [n * 5.2, H - .6]] }); }
  let c = 0, g = 0; for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 4.2)), w = len / n, at = s => [a[0] + (b[0] - a[0]) * s / len, a[1] + (b[1] - a[1]) * s / len];
    for (let j = 0; j < n; j++) {
      const p = at(j * w), q = at((j + 1) * w), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (gate && Math.hypot(mx - gate[0], mz - gate[1]) < 6) continue; const e = g++ % 9, up = n > 2 && (e < 3), mid = e === 1;
      wallAt(k, p, q, () => {
        const h = w / 2, v = up ? .55 : 0, T0 = up ? H + 1.75 : H, o = Math.min(h - .42, up ? mid ? 1.62 : 1.45 : 1.5); k.arch([-h, v], [h, v], o, 0, up ? mid ? 3.5 : 2.9 : 2.6, o * 1.28, T0 - .5, 1.3 + v, B, FINE, mul(BUFD, 1.05));
        if (T0 - .5 > 0) { k.face([[-h, T0 - .5, v], [h, T0 - .5, v], [h, T0, v], [-h, T0, v]].reverse(), B, up ? FINE : PIERCED); k.box(0, T0, v - .22, h + (up ? .06 : 0), .34, .16, L, 0, FLOOD); k.face([[h, T0, v - .45], [h, H - .55, v - .45], [-h, H - .55, v - .45], [-h, T0, v - .45]], mul(B, .9), FINE); } // the parapet, solid or pierced
        k.arch([-h, v + .03], [h, v + .03], o, 2.2, up ? mid ? 3.5 : 2.9 : 2.6, o * 1.28, up ? mid ? 5.75 : 4.95 : 4.72, 0, L, FINE, L, 5); // a course of paler brick round the arch
        if (up) { for (const x of [-1.15, 0, 1.15]) lozenge(k, x, 7.25, v + .03, .52, mul(B, .94)); if (e !== 1) { const s = e ? 1 : -1; k.face(s < 0 ? [[-h, T0, -.45], [-h, 0, -.45], [-h, 0, v], [-h, T0, v]] : [[h, T0, v], [h, 0, v], [h, 0, -.45], [h, T0, -.45]], mul(B, .93), FINE); } }
        else { for (const s of [-1, 1]) { k.box(s * h * .46, 5.35, .01, .27, .02, .52, HOLE, 0, FLOOD); k.box(s * h * .46, 5.22, .03, .36, .05, .1, L, 0, FLOOD); } if (e !== 8) lozenge(k, h, 4.75, .03, .5); }
        if (e % 2 === 0) lantern(k, -h + .02, up ? 4.5 : 4.15, v);
      });
      if (++c % 8 === 0) yield;
    }
  }
}
const pieces = (A, d) => { const I = shift(A.f, -d); for (let i = 1; i < I.length; i++) solid([A.f[i - 1], I[i - 1], I[i], A.f[i]].map(p => p.slice()), 8); };
// the main gate of the covered bazaar: a tall plain block, one great pointed vault between two small arches
function* bigGate(k, x, z, r) {
  k.at(x, 0, z, r); const B = BUFF, L = mul(BUFF, 1.10), v = 1.5, W = 6.9, H = 10.6;
  k.arch([-3.35, v], [3.35, v], 2.5, 0, 4.1, 3.7, H - .3, 5.6, B, FINE, mul(BUFD, 1.1), 9); for (const e of [-1, 1]) { const a = e < 0 ? -W : 3.35, b = e < 0 ? -3.35 : W; k.arch([a, v], [b, v], 1.12, 0, 2.7, 1.55, H - .3, 5.6, B, FINE, BUFD, 5); k.box((a + b) / 2, 5.75, v, 1.35, .04, .07, L, 0, FLOOD); for (const u of [-.75, .75]) { lozenge(k, (a + b) / 2 + u, 6.6, v + .03, .62, mul(B, .94)); lozenge(k, (a + b) / 2 + u, 8.9, v + .03, .62, mul(B, .94)); } lantern(k, e * 2.95, 4.9, v); }
  for (const u of [-2.4, -1.2, 0, 1.2, 2.4]) lozenge(k, u, 8.95, v + .03, .52, mul(B, .94)); k.arch([-3.3, v + .1], [3.3, v + .1], 2.5, 0, 4.1, 3.7, 8.25, .1, L, FINE, L, 9);
  k.box(0, H - .3, v - .3, W + .14, .5, .32, L, 0, FLOOD); k.box(0, 10.1, v, W, .05, .08, L, 0, FLOOD); for (const e of [-1, 1]) k.face(e < 0 ? [[-W, H, -4.2], [-W, 0, -4.2], [-W, 0, v], [-W, H, v]] : [[W, H, v], [W, 0, v], [W, 0, -4.2], [W, H, -4.2]], mul(B, .95), FINE); k.face([[W, H, -4.2], [W, 6, -4.2], [-W, 6, -4.2], [-W, H, -4.2]], mul(B, .9), FINE); k.box(0, H - .6, -1.4, W - .1, 2.7, .2, mul(PAL.roof, 1.1));
  for (let i = 0; i < 4; i++) { const w = v - .9 - i * 1.3; k.arch([-2.9, w], [2.9, w], 2.3, 0, 4.1, 3.45, 7.9, .24, L, FINE, B, 7); } // ribs under the vault
  for (const [u, y, r2] of [[-1.05, 5.3, .42], [0, 4.7, .5], [1.05, 5.4, .42]]) { k.ball(u, y, .9, r2, r2, r2, C('#c98f4a'), FLOOD, 9); k.ball(u, y, .9, r2 * .55, r2 * .55, r2 * .55, PAL.warm, GLOW, 6); k.box(u, y + r2, .9, .015, .015, 7.2 - y, BLACK); } yield;
}

// ---------------------------------------------------------------- the Khanaqa mosque behind the arches: a dome turned in white and olive stripes, one tall plain minaret
function* khanaqa(k, s) {
  const R = [[160, 254.4], [167.4, 271.8], [173.5, 269.8], [178.9, 268.2], [182.3, 265], [186.3, 261.9], [186.1, 255.4], [179.8, 252], [178.6, 247.7]].reverse(), B = mul(BUFF, .97), L = mul(BUFF, 1.12); k.at(0, 0, 0); let ar = 0; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) R.reverse();
  k.ring(R, 0, 7.6, B, { k: STONE, s: .4, H: 7.6, bay: 3.2 }); k.lid(R, 7, mul(PAL.roof, 1.15)); k.slabs(R, 7.3, 7.3, 1, .22, .3, L, FLOOD); yield;
  k.at(174.6, 0, 260.6, .2); const oct = r => Array.from({ length: 16 }, (_, i) => { const a = (i + .5) / 16 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }); k.prism(oct(5.75), 7, 9.3, B, { ...FINE }); for (let i = 0; i < 16; i++) { const a = (i + 1) / 16 * TAU, u = Math.cos(a) * 5.66, v = Math.sin(a) * 5.66; k.box(u, 7.75, v, .34, .06, .95, C('#24333a'), a + Math.PI / 2, FLOOD); } k.slabs(oct(5.7), 9.1, 9.1, 1, .2, .25, L, FLOOD);
  { const n = 14, m = 64, h = 6.6, r = 5.45, tw = 1.5, O = k.W(0, 9.35, 0), W = C('#eae5d6'), G = C('#7d7657'), pt = t => { const e = t * Math.PI / 2; return [Math.cos(e) ** .92 * r * (1 + .06 * Math.sin(2 * e)), Math.sin(e) * h * .93 + h * .1 * t ** 4]; }; // eighty courses, each a little further round than the last
    for (let j = 0; j < n; j++) { const [r0, y0] = pt(j / n), [r1, y1] = pt((j + 1) / n), dy = y1 - y0, dr = r0 - r1, l = Math.hypot(dy, dr) || 1, nr = dy / l, ny = dr / l; for (let i = 0; i < m; i++) { const st = i % 4, hi = st < 2, a = (i / m) * TAU, b = ((i + 1) / m) * TAU, t0 = tw * j / n, t1 = tw * (j + 1) / n, v = k.n, c = hi ? W : G, P = (rr, yy, an, d) => k.put(O[0] + Math.cos(an) * (rr + d), O[1] + yy, O[2] + Math.sin(an) * (rr + d), Math.cos(an + (st === 0 || st === 2 ? -.12 : .12) * (hi ? 1 : -1)) * nr, ny, Math.sin(an + (st === 0 || st === 2 ? -.12 : .12) * (hi ? 1 : -1)) * nr, c, 0, 0, 20, 0, -1), d = hi ? .05 : 0; P(r1, y1, a + t1, d); P(r1, y1, b + t1, d); P(r0, y0, b + t0, d); P(r0, y0, a + t0, d); k.ix.push(v, v + 1, v + 2, v, v + 2, v + 3); } } }
  k.turn(0, 16.1, 0, [[.34, 0], [.12, .3], [.26, .6], [.1, .9], [.16, 1.15], [.03, 1.4], [.02, 2.3]], BLACK, 8); yield;
  k.at(164.6, 0, 257.4, 0); const M = { ...FINE, H: 400 }; k.prism(Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [Math.cos(a) * 2.15, Math.sin(a) * 2.15]; }), 0, 9.2, B, M); k.turn(0, 9.2, 0, [[1.95, 0], [1.72, .5], [1.6, 9.6]], B, 20, { ...M, y: 9 });
  const gal = (y, r, w) => { k.turn(0, y - 1.1, 0, [[r, 0], [r + .14, .2], [r + .14, .38], [r + .34, .5], [r + .34, .7], [w, .95], [w, 1.1]], L, 20); k.turn(0, y, 0, [[w, 0], [w, 1.05], [w - .16, 1.05], [w - .16, .1]], B, 20, { ...PIERCED }); k.turn(0, y, 0, [[w, .05], [.4, .06]], L, 20); k.fill([-.35, r + .02], [.35, r + .02], .3, y + .05, y + 1.5, .4, 0, HOLE, FLOOD, 4); };
  gal(19.6, 1.6, 2.35); k.turn(0, 19.6, 0, [[1.5, 0], [1.42, 5]], B, 18, M); gal(24.6, 1.42, 2.05); k.turn(0, 24.6, 0, [[1.12, 0], [1.08, 2.4], [1.34, 2.55], [1.34, 2.8]], B, 14, M); k.turn(0, 27.4, 0, [[1.12, 0], [1.28, .5], [1.18, 1.05], [.75, 1.6], [.28, 1.95], [.12, 2.2]], mul(BUFD, 1.1), 14); k.turn(0, 29.5, 0, [[.12, 0], [.22, .22], [.08, .45], [.03, 1.3]], BLACK, 6); for (const y of [13.4, 16.6]) k.turn(0, y, 0, [[1.72, 0], [1.72, .8]], B, 20, PIERCED);
  pools(s, [[164, 257, 9], [175, 261, 11]]);
}

// ---------------------------------------------------------------- Machko: the tea house against the foot of the mound, two floors of coloured arches and a terrace of tables
function* machko(k, s) {
  const x = 30, z = 192.6, r = .18, B = C('#bfa67c'), L = mul(B, 1.14), SL = C('#d9d2c2'), D = 11, H = 4.35, X = 22; k.at(x, 0, z, r); const rail = (a, b, y, v) => { const n = Math.max(1, Math.round((b - a) / 2.7)); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; k.box(u, y, v, .24, .22, 1.05, B, 0, FINE); if (i % 2 === 0) { k.box(u, y + 1.05, v, .03, .03, .3, BLACK); k.box(u, y + 1.35, v, .11, .11, .28, PAL.warm, 0, GLOW); k.box(u, y + 1.63, v, .14, .14, .06, BLACK); } if (i < n) { const w = (b - a) / n; for (const h of [.18, .92]) k.box(u + w / 2, y + h, v, w / 2 - .24, .025, .05, BLACK); for (let j = 1; j < 9; j++) k.box(u + .24 + (w - .48) * j / 9, y + .2, v, .015, .015, .74, BLACK); } } };
  const bays = []; let u = X; for (const w of [3.3, 2.5, 3.4, 3.4, 3.4, 3.0, 2.1]) { bays.push([u - w, u, w > 2.4 ? Math.min(1.28, w / 2 - .38) : .62]); u -= w; } const n = 9, w9 = (u + X) / n; for (let i = 0; i < n; i++) { bays.push([u - w9, u, .76]); u -= w9; }
  let i = 0; for (const [a, b, w] of bays) { // the ground floor: doors with fans of coloured glass, round holes and pierced brick above
    const m = (a + b) / 2, sp = 3.0 - w * .75; k.arch([a, 0], [b, 0], w, 0, sp, w, H, .32, B, FINE, BUFD, 5); stained(k, m, .05, sp, w, -.3, 1, i++); k.face([[a + .12, 3.98, .03], [a + .12, 3.42, .03], [m - .34, 3.42, .03], [m - .34, 3.98, .03]], B, PIERCED); k.face([[m + .34, 3.98, .03], [m + .34, 3.42, .03], [b - .12, 3.42, .03], [b - .12, 3.98, .03]], B, PIERCED); { const P = []; for (let j = 0; j < 10; j++) { const t = j / 10 * TAU; P.push([m + Math.cos(t) * .2, 3.72 + Math.sin(t) * .2, .04]); } k.face(P, HOLE, FLOOD); }
    if (w > 1.1 && i > 2 && i < 6) k.box(a, .1, .18, .22, .16, 3.5, C('#6a3a20'), 0, FLOOD); }
  k.face([[-X, H, -D], [-X, 0, -D], [-X, 0, 0], [-X, H, 0]], B, FINE); k.face([[X, 8.9, 0], [X, 0, 0], [X, 0, -D], [X, 8.9, -D]], B, FINE); k.box(0, .02, 1.6, X, 1.7, .14, PAL.stone); yield;
  k.box(0, H, -D / 2 + .5, X + .5, D / 2 + .5, .32, SL, 0, FLOOD, true); k.box(0, H - .3, .85, X + .45, .08, .32, SL, 0, FLOOD); rail(-X + .3, X - 7.6, H + .32, .7);
  const y1 = H + .32, v1 = -3.1; let q = X - 7.4; const up = [2.7, 2.7, 3.1, 2.6, 2.6, 2.7, 2.7, 2.8]; for (const w of up) { const a = q - w, m = q - w / 2, o = Math.min(1.12, w / 2 - .25); k.arch([a, v1], [q, v1], o, y1, y1 + 1.65, o, y1 + 3.4, .28, B, FINE, BUFD, 5); stained(k, m, y1 + .03, y1 + 1.65, o, v1 - .26, 1, i++); lozenge(k, q, y1 + 2.75, v1 + .03, .38, B); q = a; }
  k.box((q + X) / 2 - 3.4, y1 + 3.4, v1 - 3.2, (X - 7.4 - q) / 2 + .6, 4.6, .28, SL, 0, FLOOD, true); rail(q, X - 7.6, y1 + 3.68, v1 + 1.1); k.face([[q, y1 + 3.4, -D], [q, y1, -D], [q, y1, v1], [q, y1 + 3.4, v1]], B, FINE); // the room above, and a second terrace on its roof
  k.arch([X - 7.4, 0.02], [X - 4.6, .02], .95, y1, y1 + 1.35, .95, y1 + 4.3, 2.6, B, FINE, BUFD, 5); k.arch([X - 4.6, .02], [X - 1.9, .02], .95, y1, y1 + 1.35, .95, y1 + 4.3, 2.6, B, FINE, BUFD, 5); k.face([[X - 1.9, y1 + 4.3, .02], [X - 1.9, y1, .02], [X, y1, .02], [X, y1 + 4.3, .02]], B, FINE); k.face([[X - 7.4, y1 + 4.3, -D], [X - 7.4, y1, -D], [X - 7.4, y1, .02], [X - 7.4, y1 + 4.3, .02]], mul(B, .95), FINE); k.face([[X - 7.4, y1 + 3, -2.7], [X - 7.4, y1, -2.7], [X, y1, -2.7], [X, y1 + 3, -2.7]], mul(B, .5)); k.box(X - 3.7, y1 + 4.3, -D / 2, 3.9, D / 2 + .2, .2, L, 0, FLOOD); for (const t of [-6.2, -4.6, -3]) lozenge(k, X + t, y1 + 3.35, .05, .42, B); k.face([[X - 7.3, y1 + 4.15, .04], [X - 7.3, y1 + 3.85, .04], [X - .1, y1 + 3.85, .04], [X - .1, y1 + 4.15, .04]], B, PIERCED);
  k.box(X - .98, y1 + 1.9, .1, .78, .06, 1.0, C('#efeade'), 0, FLOOD); k.box(X - .98, y1 + 2.9, .1, .5, .06, .35, C('#efeade'), 0, FLOOD); k.box(X - .98, y1 + 2.45, .17, .55, .02, .10, C('#2b4a7a')); k.box(X - .98, y1 + 2.15, .17, .6, .02, .10, C('#a3392c')); yield;
  { const a = -X, b = q, y = y1, v = v1; for (let j = 0; j < 4; j++) { const w = (b - a) / 4, m = a + w * (j + .5); k.arch([a + w * j, v], [a + w * (j + 1), v], .5, y + .9, y + 1.9, .5, y + 3.1, .2, L, FINE, SL, 5); k.fill([a + w * j, v], [a + w * (j + 1), v], .5, y + .9, y + 1.9, .5, .16, C('#33525c'), GLOW, 5); k.face([[a + w * j, y + .9, v], [a + w * j, y, v], [a + w * (j + 1), y, v], [a + w * (j + 1), y + .9, v]], L, FINE); } k.face([[a, y + 3.1, -D], [a, y, -D], [a, y, v], [a, y + 3.1, v]], L, FINE); k.box((a + b) / 2, y + 3.1, (v - D) / 2, (b - a) / 2 + .1, (D + v) / 2 + .2, .2, SL, 0, FLOOD); }
  // tables and wooden benches on both floors, a string of bulbs from pier to pier
  const wood = C('#8a5a2e'), J = rnd(8), tab = (u, y, v, a) => { k.box(u, y, v, .5, .32, .62, wood, a, FLOOD); for (const e of [-1, 1]) { const du = -Math.sin(a) * e * .72, dv = Math.cos(a) * e * .72; k.box(u + du, y, v + dv, .6, .17, .4, mul(wood, .8), a, FLOOD); k.box(u + du * 1.22, y + .4, v + dv * 1.22, .6, .04, .42, mul(wood, .9), a, FLOOD); } k.box(u, y + .62, v, .07, .07, .12, C('#c6452c')); k.box(u + .2, y + .62, v + .1, .05, .05, .1, C('#e8d9a8')); };
  for (let j = 0; j < 8; j++) tab(-19 + j * 4.2, y1, -1.2, J() < .5 ? 0 : 1.57); for (let j = 0; j < 7; j++) if (j !== 3) tab(-18.6 + j * 6, .16, 2.1, 0);
  for (let j = 0; j < 7; j++) { const a = -X + 1 + j * 5.2, P = []; for (let i = 0; i <= 8; i++) P.push([a + 5.2 * i / 8, y1 + 2.7 - Math.sin(i / 8 * Math.PI) * .5, .6]); s.thin().at(x, 0, z, r).tube(P, .015, BLACK, 3); for (let i = 0; i < 8; i++) k.box(P[i][0], P[i][1] - .12, .6, .045, .045, .1, PAL.warm, 0, GLOW); }
  for (let j = 0; j < 8; j++) k.box(-X + 1 + j * 5.2, y1, .6, .03, .03, 2.7, BLACK); yield;
  // to the right the foot of the mound is walled with blind arches, and paved above them
  k.at(0, 0, 0); const W = [[51.6, 196.4], [58, 193.4], [66, 189.6], [74, 186], [82, 182.4], [90, 178.8], [98, 175.2], [105, 171.8]], BL = C('#cbb48c'); for (let j = 1; j < W.length; j++) wallAt(k, W[j - 1], W[j], l => { const n = 4, g = l / n; for (let i = 0; i < n; i++) { const a = -l / 2 + g * i; k.arch([a, 0], [a + g, 0], g * .38, .4, 1.5, g * .38, 2.75, .14, BL, FINE, BUFD, 5); k.fill([a, 0], [a + g, 0], g * .38, .4, 1.5, g * .38, .14, mul(BL, .93), FINE, 5); k.face([[a, .4, 0], [a, -.4, 0], [a + g, -.4, 0], [a + g, .4, 0]], BL, FINE); } k.face([[-l / 2, 3.25, 0], [-l / 2, 2.75, 0], [l / 2, 2.75, 0], [l / 2, 3.25, 0]], BL, PIERCED); k.box(0, 3.25, -.25, l / 2 + .05, .42, .14, mul(BL, 1.1), 0, FLOOD); if (j % 2) lantern(k, 0, 3.0, 0); });
  const N = 12, M = 14, G = Array.from({ length: N + 1 }, (_, a) => Array.from({ length: M + 1 }, (_, b) => { const f = a / N * (W.length - 1), i = Math.min(W.length - 2, Math.floor(f)), t = f - i, X0 = W[i][0] + (W[i + 1][0] - W[i][0]) * t, Z0 = W[i][1] + (W[i + 1][1] - W[i][1]) * t, X1 = X0 - 6 - 5 * a / N, Z1 = Z0 - (32 - 7 * a / N), e = b / M, px = X0 + (X1 - X0) * e, pz = Z0 - .3 + (Z1 - Z0) * e, y = ground(px, pz); return [px, b === 0 ? 3.2 : Math.max(b < 3 ? 3.25 : 0, y + .38), pz]; })), T1 = [], PV = C('#c2b7a4'); for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const p = G[a][b], q1 = G[a + 1][b], r1 = G[a + 1][b + 1], t1 = G[a][b + 1]; T1.push([p, q1, r1, PV], [p, r1, t1, PV]); } k.skin(T1, 1);
  const at = (u, v) => [x + u * Math.cos(r) - v * Math.sin(r), z + u * Math.sin(r) + v * Math.cos(r)]; folk(s, [[-15, 2.4], [-8, 1.6], [-3, 2.8], [2.5, 1.5], [8, 2.6], [12, 1.7], [17, 2.5], [-19, 3]].map(([u, v], i) => [...at(u, v), i * 1.9])); pools(s, [[...at(-13, 4), 8], [...at(0, 4), 8], [...at(13, 4), 8], [72, 190, 7], [92, 181, 7]]);
}

// The Qalat gate. The timber gallery sits back between two higher wings. Its
// vault follows the existing path from (48.3,147.2) to (49.8,153).
function* southGate(k, s) {
  const B = C('#d6bc93'), L = mul(B, 1.13), D = mul(B, .69), W = C('#805335'), iron = C('#393932'), glass = C('#565657');
  const y0 = ground(49.8, 153) - .23, X0 = -7.65, X1 = 19.9, H = 16.2, V = -8.5, jamb = 3.83;
  k.at(49.8, y0, 153, Math.atan2(-1.5, 5.8));
  const panel = (x, y, z, a, h, c, o, f = 1) => k.face([[x - f * a, y + h, z], [x - f * a, y, z], [x + f * a, y, z], [x + f * a, y + h, z]], c, o);
  // A pointed opening and the little projecting bricks that follow the arch.
  const w = 3.07, spring = 6.38, rise = 4.02, top = 11.35;
  k.arch([-jamb, 0], [jamb, 0], w, -3, spring, rise, top, -V, B, FINE, mul(D, .74), 12);
  k.arch([jamb, V], [-jamb, V], w, -3, spring, rise, H, 0, B, FINE, D, 12);
  const off = (rise * rise - w * w) / (2 * w), rad = w + off, span = Math.acos(off / rad);
  for (const e of [-1, 1]) {
    const at = (i, d) => [e * ((rad + d) * Math.cos(i * span / 22) - off), spring + (rad + d) * Math.sin(i * span / 22), .033];
    for (let i = 0; i < 22; i++) {
      const q = [at(i, .046), at(i + .92, .046), at(i + .92, .238), at(i, .238)];
      k.face(e > 0 ? q.reverse() : q, i % 2 ? D : L, FLOOD);
    }
    k.box(e * (w + .14), -1, .031, .082, .047, spring + 1, L, 0, FINE);
    k.box(e * (jamb - .05), -1, .065, .095, .095, top + 1.12, L, 0, FINE);
    k.face([[w * e, spring, -.05], [w * e, -1, -.05], [w * e, -1, V + .05], [w * e, spring, V + .05]].map(([x, y, z]) => [x - e * .012, y, z]), mul(D, .50), FINE);
  }
  k.box(0, 10.83, .095, jamb, .116, .14, L, 0, FINE);
  yield;
  // Sawn timber joists, an open balcony, three posts and a diamond grille.
  panel(0, top, -2.5, jamb, H - top, mul(B, .37), FINE);
  for (const u of [-2.5, 0, 2.5]) {
    panel(u, top, -2.47, .72, 2.96, HOLE, FLOOD);
    k.box(u, top, .136, .094, .094, 4.17, W);
    for (const y of [top + .08, top + 3.7, top + 3.93]) k.box(u, y, .136, .145, .145, .16, mul(W, 1.27));
  }
  for (const y of [top, 15.56]) {
    k.box(0, y, -1.01, jamb + .02, 1.65, .18, y === top ? W : B, 0, y === top ? undefined : FINE, true);
    for (let i = -8; i <= 8; i++) k.box(i * .45, y - .163, -.95, .076, 1.69, .17, W, 0, undefined, true);
  }
  k.box(0, 15.31, .134, jamb, .12, .19, W);
  const rail = (x0, v0, x1, v1, n) => {
    for (const y of [11.64, 12.48, 12.59]) k.bar([x0, y, v0], [x1, y, v1], .035, iron);
    for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
      const p = t => [x0 + (x1 - x0) * t / n, v0 + (v1 - v0) * t / n], a = p(i), b = p(i + 1);
      k.face([[a[0] - .015, 12.06 + e * .425, a[1]], [a[0] + .015, 12.06 + e * .425, a[1]], [b[0] + .015, 12.06 - e * .425, b[1]], [b[0] - .015, 12.06 - e * .425, b[1]]], iron);
    }
  };
  rail(-jamb, .54, jamb, .54, 25);
  yield;
  // The outer wall turns out into a rounded shoulder beside the gallery.
  const left = [[X0, .80], [-jamb, .80], [-jamb, V], [X0, V]], arc = [[jamb, .54], [4.01, 1.03], [4.36, 1.44], [4.89, 1.70], [5.34, 1.76]];
  const right = [[5.34, 1.76], [X1, 1.76], [X1, V], [jamb, V], [jamb, -.98], [5.34, -.98]];
  k.prism([...arc, [X1, 1.76], [X1, V], [jamb, V]], -3.75, 11.54, B, FINE);
  for (let i = 1; i < arc.length; i++) rail(...arc[i - 1], ...arc[i], 2);
  for (const R of [left, right]) {
    k.ring(R, R === left ? -3.75 : 11.54, H, B, FINE); k.lid(R, H - .54, PAL.roof);
    k.rim(grow(R, -.26), H - .54, .58, .26, B, FINE);
  }
  k.box(0, H - .61, (V - 2.55) * .5, jamb, (-V - 2.55) * .5 - .045, .61, PAL.roof);
  k.box(12.25, H - .55, -4.23, 3.49, 2.52, 1.84, mul(B, .94), 0, FINE);
  // Fanlights, striped wood frames and the hoods casting shade above the sills.
  const high = (x, v, f = 1) => {
    const rim = (dz, w) => [[x - f * w, v + f * dz], [x + f * w, v + f * dz]];
    k.arch(...rim(.132, .84), .56, 11.32, 13.15, .64, 14.09, .132, B, FINE, D, 5);
    k.fill(...rim(.017, .84), .56, 11.32, 13.15, .64, 0, glass, FLOOD, 5);
    for (const t of [-.48, 0, .48]) panel(x + t, 11.33, v + f * .072, .031, 1.82, W, FLOOD, f);
    for (const y of [11.42, 11.87, 12.32, 12.77, 13.11]) panel(x, y, v + f * .09, .55, .047, W, FLOOD, f);
    if (f > 0) for (const t of [-1.02, -.5, 0, .5, 1.02]) {
      const u = x + .53 * Math.sin(t), y = 13.15 + .62 * Math.cos(t);
      k.face([[x - .019, 13.14, v + .056], [x + .019, 13.14, v + .056], [u + .015, y, v + .056], [u - .015, y, v + .056]], W);
    }
    k.box(x, 14.01, v + f * .13, .92, .127, .153, L, 0, FINE, true);
    k.box(x, 11.24, v + f * .087, .68, .108, .09, D, 0, FINE);
  };
  const low = (x, v, tiny, f = 1) => {
    const y = tiny ? 4.99 : 7.56, a = tiny ? .214 : .455, h = tiny ? .74 : 1.42;
    panel(x, y, v + f * .021, a, h, tiny ? HOLE : glass, FLOOD, f);
    k.box(x, y + h, v + f * .105, a + .124, .122, .127, L, 0, FINE, true);
    panel(x, y + h + .19, v + f * .027, a * .86, .124, D, FINE, f);
    if (!tiny) {
      for (const d of [-.27, 0, .27]) panel(x + d, y, v + f * .068, .028, h, W, FLOOD, f);
      panel(x, y + .73, v + f * .07, a, .063, W, FLOOD, f);
    }
  };
  high(-5.76, .80); for (const x of [-6.54, -4.99]) low(x, .80);
  k.box(12.61, 10.76, 1.85, 7.36, .17, .12, L, 0, FINE, true);
  for (let i = 0; i < 6; i++) high(6.6 + i * 2.4, 1.76);
  for (let i = 0; i < 5; i++) low(5.92 + i * 3.12, 1.76);
  for (let i = 0; i < 10; i++) low(5.79 + i * 1.45, 1.76, true);
  yield;
  for (let i = 0; i < 10; i++) high(-6.24 + i * 2.75, V, -1);
  for (let i = 0; i < 5; i++) low(5.72 + i * 3.12, V, false, -1);
  for (const e of [-1, 1]) lantern(k, e * 3.56, 5.62, V - 1);
  yield; k.at(0, 0, 0); // the stair, a flight at a time, between two low walls with a white rail
  const A = [68, 160.5], Z = [109, 173.5], n = 64, a = Math.atan2(Z[1] - A[1], Z[0] - A[0]), l = Math.hypot(Z[0] - A[0], Z[1] - A[1]), nx = -Math.sin(a), nz = Math.cos(a), ST = C('#c3b49a'); const Y = []; let y = 1e9; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = A[0] + (Z[0] - A[0]) * t, z = A[1] + (Z[1] - A[1]) * t; Y.push(y = Math.min(y - .04, Math.max(ground(x, z), ground(x + nx * 2, z + nz * 2), ground(x - nx * 2, z - nz * 2)) + .22)); k.box(x, y - 1.6, z, l / n / 2 + .02, 2.1, 1.6, i % 8 > 5 ? mul(ST, 1.08) : ST, a, FLOOD); if (i % 20 === 19) yield; }
  const E = [0, 8, 16, 24, 32, 40, 48, 56, 63].map(i => { let m = Y[i]; for (let j = Math.max(0, i - 7); j < Math.min(n, i + 8); j++) { const e = 1 - Math.abs(j - i) / 8; m = Math.max(m, Y[i] + (Y[j] - Y[i]) * e); } const t = i / (n - 1); return [A[0] + (Z[0] - A[0]) * t, m + .95, A[1] + (Z[1] - A[1]) * t]; }), WH = C('#e4dfd2'); for (let i = 1; i < E.length; i++) for (const e of [-1, 1]) { const at = (p, d, h) => [p[0] + nx * e * d, p[1] + h, p[2] + nz * e * d], p = E[i - 1], q = E[i], side = (d, f, h0, h1, c) => k.face(f > 0 === e > 0 ? [at(p, d, h1), at(p, d, h0), at(q, d, h0), at(q, d, h1)] : [at(q, d, h1), at(q, d, h0), at(p, d, h0), at(p, d, h1)], c, FLOOD); side(2.45, 1, -2.6, 0, BUFF); side(2.15, -1, -2.6, 0, BUFF); side(2.52, 1, 0, .16, WH); side(2.08, -1, 0, .16, WH); k.face(e > 0 ? [at(p, 2.08, .16), at(p, 2.52, .16), at(q, 2.52, .16), at(q, 2.08, .16)] : [at(q, 2.08, .16), at(q, 2.52, .16), at(p, 2.52, .16), at(p, 2.08, .16)], WH, FLOOD); }
  pools(s, [[50, 158, 9], [62, 158, 9]]);
}

// ---------------------------------------------------------------- Shar Park: paved walks, water with a path across it, low hedges, steel rails, and black lanterns with five lamps
const FIVE = () => propGeo(G => { const K = [.035, .036, .04], A = [1, .74, .36]; pbox(G, 0, 0, 0, .26, .5, .26, K); pbox(G, 0, .5, 0, .16, .35, .16, K); cyl(G, 0, .8, 0, .09, .065, 3.3, K, 7); pbox(G, 0, 2.2, 0, .13, .1, .13, K); const lamp = (x, y, z) => { pbox(G, x, y, z, .06, .12, .06, K); cyl(G, x, y + .12, z, .10, .17, .5, A, 6, 2); cyl(G, x, y + .62, z, .20, .05, .2, K, 6); pbox(G, x, y + .8, z, .02, .14, .02, K); }; lamp(0, 4.35, 0); pbox(G, 0, 4.05, 0, .05, .35, .05, K); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785, c = Math.cos(a), n = Math.sin(a), P = [[.07, 3.5], [.28, 3.36], [.46, 3.5], [.5, 3.72], [.42, 3.86]]; for (let j = 1; j < P.length; j++) { const [r0, y0] = P[j - 1], [r1, y1] = P[j]; for (let q = 0; q < 3; q++) { const t = q / 3, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t; pbox(G, c * r, y, n * r, .035, .10, .035, K); } } lamp(c * .52, 3.78, n * .52); } });
const DECKS = [[108.2, 214.5, 111.8, 263, 1.5], [98.4, 229.5, 0, 0, 4.4], [118.6, 226.5, 0, 0, 4.4], [103.2, 246, 0, 0, 3.6]]; // the path across the big pool, and the platforms beside it
export const onDeck = (x, z) => DECKS.some(([a, b, c, d, r]) => { if (!c) return Math.hypot(x - a, z - b) < r + .7; const l = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) < r + .6; });
function* sharPark(k, s) {
  const J = O.jet.filter(j => j.c[0] > 80 && j.c[0] < 170 && j.c[1] > 200 && j.c[1] < 340), PV = C('#c9bfa9'), GR = C('#8f8779'), HG = C('#4a6f30'), ST = C('#c3c8ca'), l5 = [], rail = (P, y, closed) => { const n = P.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const p = P[i], q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(l / 2)); if (l < .3) continue; for (let j = 0; j < m; j++) k.box(p[0] + (q[0] - p[0]) * j / m, y, p[1] + (q[1] - p[1]) * j / m, .035, .035, .95, ST, 0, FLOOD); for (const h of [.45, .72, .95]) s.thin().tube([[p[0], y + h, p[1]], [q[0], y + h, q[1]]], .028, ST, 4); } }; k.at(0, 0, 0); s.thin().at(0, 0, 0);
  for (const j of J) { // paving round every pool, a kerb, then a clipped hedge broken by ways through
    const R = j.r, w = j.a > 1000 ? 4.6 : 4, G1 = grow(R, w + .45), G2 = grow(R, w + 1.1); k.rim(grow(R, .4), 0, .13, w, PV); const n = R.length; let run = 0; for (let i = 0; i < n; i++) { const e = (i + 1) % n, p = G2[i], q = G2[e], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1.2) continue; const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (J.some(o => o !== j && Math.hypot(o.c[0] - mx, o.c[1] - mz) < Math.sqrt(o.a / 3.14) + 5) || mz > 286 && mz < 298) continue; if (run++ % 4 === 3) { if (l > 3) l5.push([p[0], 0, p[1], i]); continue; } k.box(mx, 0, mz, l / 2 - .15, .42, .62, HG, Math.atan2(q[1] - p[1], q[0] - p[0])); if (run % 4 === 1) k.box(p[0], 0, p[1], .38, .38, .95, C('#c9b48f'), 0, FINE); } yield;
  }
  { const [a, b, c, d, w] = DECKS[0], r = Math.atan2(d - b, c - a), l = Math.hypot(c - a, d - b), wd = C('#7fa39c'); k.box((a + c) / 2, .1, (b + d) / 2, l / 2 + 1.6, w, .5, PV, r); k.box((a + c) / 2, .6, (b + d) / 2, l / 2 + 1.6, w - .25, .03, wd, r); const nx = -Math.sin(r) * (w - .06), nz = Math.cos(r) * (w - .06); for (const e of [-1, 1]) { rail([[a + nx * e, b + nz * e], [a + nx * e + (c - a) * .14, b + nz * e + (d - b) * .14]], .6); rail([[a + nx * e + (c - a) * .42, b + nz * e + (d - b) * .42], [c + nx * e, d + nz * e]], .6); } }
  for (const [x, z, , , r] of DECKS.slice(1)) { const R = oval(x, z, r, r, 8, .39), side = Math.sign(110 - x); k.ring(R, 0, .6, mul(PV, .8)); k.lid(R, .6, PV); const br = [110.3 - side * 1.4, z]; k.box((x + br[0]) / 2, .1, z, Math.abs(br[0] - x) / 2, 1.1, .5, PV); rail(R.filter(p => Math.sign(110 - x) * (p[0] - x) < r * .75).sort((p, q) => { const f = v => { let t = Math.atan2(v[1] - z, (v[0] - x) * side); return t < 0 ? t + TAU : t; }; return f(p) - f(q); }), .6);
    for (let i = 0; i < 3; i++) { // slats and cast feet in the old bench footprint
      const t = (i - 1) * 1.1 + (side > 0 ? Math.PI : 0), c = Math.cos(t), s = Math.sin(t), d = r * .62;
      const plank = (p, q, y, w, l, h, col) => k.box(x + c * (d + p) - s * q, .6 + y, z + s * (d + p) + c * q, w, l, h, col, t);
      for (const q of [-.64, .64]) { plank(0, q, 0, .19, .044, .39, BLACK); plank(.16, q, .39, .03, .034, .405, BLACK); }
      for (let j = -1; j < 2; j++) plank(j * .161, 0, .39, .074, .9, .058, C(j ? '#95613c' : '#855439'));
      for (const y of [.54, .69]) plank(.21, 0, y, .033, .9, .133, C('#905937'));
    }
  } yield;
  for (const [x, z] of [[128, 246], [133, 250], [122, 293], [128, 292], [150, 292], [155, 296], [117, 305], [119, 312], [122, 322], [150, 336], [142, 338], [133, 336], [94, 210], [101, 207], [118, 207], [126, 211]]) { const h = 1.6 + ((x * 7 + z) % 5) * .22; k.turn(x, .1, z, [[.05, 0], [.62, .15], [.66, .6], [.5, h * .62], [.24, h * .9], [.02, h]], HG, 9); } // small clipped cones
  for (const [x, z] of [[104, 206], [121, 206.5], [84, 222], [82.5, 236], [130, 224], [131, 238], [92, 258], [101, 274], [121, 284], [140, 288], [128, 298], [164, 312], [160, 330], [128, 334], [146, 336.5], [124.5, 306]]) l5.push([x, 0, z, (x + z) % 3]); const m = inst(FIVE(), mats.prop, l5.map(([x, , z, r]) => [x, .1, z, r, 1.12])); m.castShadow = true; s.add(m);
  { const x = 118.5, z = 196; k.turn(x, 0, z, [[.34, 0], [.3, .4], [.2, .45], [.12, 24]], ST, 8); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.box(x + Math.cos(a) * .9, 23.7, z + Math.sin(a) * .9, .32, .22, .4, C('#3a3f44'), a); k.box(x + Math.cos(a) * 1.14, 23.75, z + Math.sin(a) * 1.14, .02, .19, .3, [1, .96, .88], a, GLOW); k.bar([x, 23.9, z], [x + Math.cos(a) * .9, 23.9, z + Math.sin(a) * .9], .05, ST); } }
  pools(s, l5.filter((_, i) => i % 2 === 0).map(([x, , z]) => [x, z, 7]));
}

// ---------------------------------------------------------------- Qaysari: small shops under long metal vaults
function* bazaar(k, s) {
  const Z = O.baz, R = rnd(77), tan = [C('#c8a878'), C('#b8946a'), C('#d3b88c'), C('#bfa27c'), C('#cdb596')]; k.at(0, 0, 0); k.lid(Z.in, .07, C('#a08f78'));
  const roofs = [C('#b8a68a'), C('#c0ae90'), C('#ad9a7d'), C('#c1b8a6'), C('#b49a7a'), C('#a79a86')]; let e0 = 0;
  for (const b of Z.s) { // each shop has its own roof
    const h = 3.9 + R() * 1.1, c = tan[(R() * 5) | 0], [mx, mz, hx, hz] = bounds(b), e = longest(b), rc = roofs[(R() * 6) | 0]; k.ring(b, 0, h + .3, c, { k: SHOPS, s: R(), H: h + .3, bay: 5.2 }); k.lid(b, h, mul(rc, .92 + R() * .18));
    if (hx > 2 && hz > 2) { const a = e.a, ca = Math.cos(a), sa = Math.sin(a), on = (u, v) => [mx + u * ca - v * sa, mz + u * sa + v * ca], q = R(), H = (u, v, y) => { const [x, z] = on(u, v); return [x, h + y, z]; };
      if (q < .26) { const w = 1.5 + R(), g = C('#a9c0c6'); k.box(mx, h, mz, w, .7, .45, mul(c, .95), a); k.face([H(-w, -.75, .45), H(w, -.75, .45), H(w, 0, 1.1), H(-w, 0, 1.1)].reverse(), g); k.face([H(w, .75, .45), H(-w, .75, .45), H(-w, 0, 1.1), H(w, 0, 1.1)].reverse(), mul(g, 1.1)); } // a skylight
      else if (q < .5) { const [x, z] = on(R() * 2 - 1, R() * 2 - 1); k.box(x, h, z, .55, .4, .75, C('#c9c9c4'), a); if (R() < .5) k.box(...on(1.6, -.6).flatMap((v, i) => i ? [h, v] : [v]), .55, .4, .75, C('#bdbdb8'), a); }
      else if (q < .66) k.turn(...on(.6, .8).flatMap((v, i) => i ? [h, v] : [v]), [[.6, 0], [.6, 1.2], [.02, 1.35]], [C('#c9382e'), C('#2f6fb0'), C('#e9e6df')][(R() * 3) | 0], 8); else if (q < .8) k.box(mx, h, mz, .8 + R() * .8, .6, .25 + R() * .4, C('#7d6a52'), a + R()); }
    if (++e0 % 14 === 0) yield;
  }
  let i = 0; for (const [x0, z0, x1, z1, w] of Z.v) { // the vaults
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), main = w > 2, W = w + .5, y = main ? 4.95 : 4.45, ri = W * (main ? .92 : .78), n = 8, col = main ? C('#c3c8c6') : [C('#b0b4b0'), C('#a9a79c'), C('#b8b3a6')][i % 3], sd = (i++ * .173) % .97; k.at((x0 + x1) / 2, 0, (z0 + z1) / 2, a);
    const pt = q => { const t = Math.PI * q / n; return [Math.cos(t) * W, y + Math.sin(t) * ri]; }; for (let q = 0; q < n; q++) { const [v0, y0] = pt(q), [v1, y1] = pt(q + 1), s0 = q / n * W * 3, s1 = (q + 1) / n * W * 3; k.face([[-L / 2, y0, v0], [L / 2, y0, v0], [L / 2, y1, v1], [-L / 2, y1, v1]], col, { k: VAULT, s: sd, H: 9, uv: [[0, s0], [L, s0], [L, s1], [0, s1]] }); }
    for (const e of [-1, 1]) { const P = []; for (let q = 0; q <= n; q++) { const [v, yy] = pt(e > 0 ? q : n - q); P.push([e * L / 2, yy, v]); } k.face(P, C('#8b9396')); k.box(0, y - .5, e * W, L / 2, .1, .55, mul(col, .7)); } // a gable at each end, a gutter down each side
    if (main) { k.box(0, y + ri - .1, 0, L / 2 - 1, .55, .5, mul(col, .92)); for (let q = -L / 2 + 6; q < L / 2 - 4; q += 11) k.turn(q, y + ri + .3, 0, [[.45, 0], [.45, .5], [.75, .55], [.1, .95]], C('#8d9296'), 9); } yield;
  }
  yield* arcade(k, O.arc[1], 3.9, [97.6, 284.2]); yield* bigGate(k, 97.6, 284.2, Math.atan2(-.90, -.43));
}

// ---------------------------------------------------------------- the Mudhafaria minaret, eight hundred years old and leaning
function* minaret(k, s) {
  const x = -852.6, z = 410.5, B = C('#c99a74'), D = C('#8a6146'), oct = r => Array.from({ length: 8 }, (_, i) => { const a = -(i + .5) / 8 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }); k.at(x, 0, z, .12);
  for (const [r, y, h] of [[9.8, 0, .25], [7.9, .25, .3], [6.4, .55, .35]]) k.prism(oct(r), y, y + h, PAL.stone); const i0 = k.n, R = oct(5);
  for (let i = 0; i < 8; i++) {
    const p = R[i], q = R[(i + 1) % 8], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = Math.atan2(q[1] - p[1], q[0] - p[0]), out = (u, d) => [m[0] + Math.cos(a) * u - Math.sin(a) * d, m[1] + Math.sin(a) * u + Math.cos(a) * d];
    for (const [y0, sp, top] of [[.9, 3.7, 5.9], [5.9, 8.9, 11]]) for (const [e, f] of [[p, m], [m, q]]) { k.arch(e, f, .64, y0, sp, 1.05, top, .42, B, { k: BRICK, s: .3, H: 60, u: i * 4 }, D); k.fill(e, f, .64, y0, sp, 1.05, .42, mul(B, .92), { k: 12.3, s: .1 + (i % 3) * .33, H: 60 }); } // two niches, twice, on every side
    for (const y of [.9, 5.75, 10.85]) { const [u, v] = out(0, .06); k.box(u, y, v, 1.97, .08, .24, mul(B, 1.08), a, FLOOD); } for (const u of [-1.82, 0, 1.82]) { const [e, f] = out(u, .05); k.box(e, .9, f, .1, .07, 9.95, mul(B, 1.05), a, FLOOD); }
    k.face([[p[0], 13.1, p[1]], [p[0], 11, p[1]], [q[0], 11, q[1]], [q[0], 13.1, q[1]]], mul(B, .96), { k: 12.3, s: .55, H: 60, uv: [[i * 3.9, 3.9 * 3 + 1.6], [i * 3.9, 3.9 * 3 - .5], [i * 3.9 + 3.9, 3.9 * 3 - .5], [i * 3.9 + 3.9, 3.9 * 3 + 1.6]] }); 
  } yield;
  k.prism(oct(5.35), 13.1, 13.45, mul(B, 1.1), FLOOD); const Q = oct(5.2); for (let i = 0; i < 8; i++) { const p = Q[i], q = Q[(i + 1) % 8]; for (let j = 0; j < 3; j++) { const e = [p[0] + (q[0] - p[0]) * j / 3, p[1] + (q[1] - p[1]) * j / 3], f = [p[0] + (q[0] - p[0]) * (j + 1) / 3, p[1] + (q[1] - p[1]) * (j + 1) / 3]; k.arch(e, f, .38, 13.45, 13.85, .5, 14.6, .24, B, { k: BRICK, s: .6, H: 60 }, D); k.fill(e, f, .38, 13.45, 13.85, .5, .24, D); } } k.rim(oct(4.8), 13.45, 1.2, .4, mul(B, 1.05));
  const prof = []; for (let i = 0; i <= 8; i++) prof.push([3.12 - .62 * i / 8, 13.4 + 21.4 * i / 8]); k.turn(0, 0, 0, prof, B, 30, { k: 12.3, s: .1, H: 60, per: 18.2 }); k.fill([-1, 3.1], [1, 3.1], .5, 13.45, 15, .7, 0, C('#2b2018')); // the shaft, patterned from foot to top
  for (const y of [13.5, 34.3]) k.turn(0, y, 0, [[3.26 - (y - 13.5) * .03, 0], [3.26 - (y - 13.5) * .03, .45], [3 - (y - 13.5) * .03, .5]], mul(B, 1.12), 30); const J = rnd(5); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, h = .3 + Math.pow(J(), 1.6) * 2.1 * (.35 + .65 * (.5 + .5 * Math.cos(a - 1))); k.box(Math.cos(a) * 2.2, 34.7, Math.sin(a) * 2.2, .27, .35, h, mul(B, .85 + J() * .3), a, { k: BRICK, s: .4, H: 60 }); } k.turn(0, 34.6, 0, [[2, 0], [.05, -.4]], C('#3a2c1e'), 14); // the top broke off long ago
  k.warp(i0, p => { p[0] += (p[1] - .9) * .65 / 35; p[2] += (p[1] - .9) * .3 / 35; });
  pools(s, Array.from({ length: 8 }, (_, i) => [x + Math.cos(i / 8 * TAU) * 9, z + Math.sin(i / 8 * TAU) * 9, 7]));
}
// the park around it: poets and rulers in bronze, a small Citadel to walk around
function* minaretPark(k, s) {
  const bust = (i) => propGeo(G => { const b = C('#5b4a36'), st = C('#d6cab0'); pbox(G, 0, 0, 0, .62, .25, .62, st); pbox(G, 0, .25, 0, .42, 1.35, .42, C('#e2d8c2')); pbox(G, 0, 1.6, 0, .52, .14, .52, st); blob(G, 0, 1.98, 0, .5, .62, b, 3 + i); pbox(G, 0, 2.15, 0, .13, .3, .13, b); blob(G, 0, 2.62, .03, .26, 1.15, mul(b, 1.25), 7 + i); if (i !== 1) blob(G, 0, 2.86, -.03, .32, .5, i ? C('#8a7a5e') : C('#4a3a28'), 9 + i); pbox(G, 0, .7, .43, .26, .4, .02, PAL.gold); });
  for (let j = 0; j < 3; j++) { const l = O.bust.filter((_, i) => i % 3 === j).map(p => [p[0], 0, p[1], p[0] < -813.5 + (p[1] - 487) * .12 ? Math.PI / 2 : -Math.PI / 2, 1.15]); const m = inst(bust(j), mats.prop, l); m.castShadow = true; s.add(m); } yield;
  const R = rnd(21), x = -785, z = 686, E = C('#b0885a'), W = [C('#d2b07c'), C('#c49f6c'), C('#ddc191'), C('#b98f5e')]; k.at(x, 0, z); k.turn(0, 0, 0, [[20.5, 0, PAL.stone], [20.5, .5, PAL.stone], [19.6, .5, C('#7f8a4c')], [18.6, .55], [15.4, 3.7], [.1, 3.75, C('#c7aa7c')]], E, 36);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, g = Math.abs(((a - Math.PI / 2 + Math.PI) % TAU) - Math.PI); if (g < .12) continue; const h = 1.5 + R() * .9; k.box(Math.cos(a) * 14.6, 3.4, Math.sin(a) * 14.6, .75, 1.16, h, W[(R() * 4) | 0], a, { k: 7, s: R(), H: h }); }
  for (let i = 0; i < 70; i++) { const a = R() * TAU, r = 3.2 + R() * 9.6, u = Math.cos(a) * r, v = Math.sin(a) * r; if (Math.abs(u) < .8 || v > 0 && Math.abs(u) < 1.3) continue; k.box(u, 3.6, v, .5 + R() * .6, .45 + R() * .55, .7 + R() * .8, W[(R() * 4) | 0], R() < .5 ? 0 : .3); }
  for (const e of [-1, 1]) k.turn(e * 1.3, 2.9, 14.9, [[.55, 0], [.5, 2.6], [.62, 2.7], [.62, 3]], W[1], 10); k.box(0, 4.9, 14.9, 1.1, .4, .8, W[2]); k.face([[-.9, 3.6, 14.9], [-.9, .55, 21], [.9, .55, 21], [.9, 3.6, 14.9]], C('#cbb48c')); k.turn(0, 3.7, -1, [[.05, 0], [.04, 4.4], [.01, 4.5]], PAL.white, 5); k.sign('kur', .85, 7.4, -1, 1.6); yield;
  k.at(-745, 0, 668); k.turn(0, 0, 0, [[3, 0], [3, .4], [.05, .45]], PAL.stone, 16); k.turn(0, .4, 0, [[1.15, 0], [1.1, 2.4], [1.25, 2.45], [1.25, 2.8], [.2, 2.85]], W[1], 8, { k: ORNATE, s: .3, H: 60, per: 5.2 }); k.turn(0, 3.1, 0, [[.68, 0], [.55, 4.6], [.4, 4.9], [.02, 4.7]], W[0], 14, { k: ORNATE, s: .1, H: 60, per: 3.9 });
}

// ---------------------------------------------------------------- the cable car over Shanadar Park
function* cable(k, s) {
  const A = centre(O.sta.find(r => centre(r)[0] < -700)), B = centre(O.sta.find(r => centre(r)[0] > -700)), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), a = Math.atan2(dz, dx), S = O.pyl.map(p => ((p[0] - A[0]) * dx + (p[1] - A[1]) * dz) / L).sort((p, q) => p - q);
  const at = [[6, 7.4], ...S.map((q, i) => [q, i === 0 || i === S.length - 1 ? 15 : 18.5]), [L - 5, 7.4]], H = q => { if (q <= at[0][0]) return at[0][1]; for (let i = 1; i < at.length; i++) if (q <= at[i][0]) { const [p, h] = at[i - 1], [e, g] = at[i], t = (q - p) / (e - p), w = e - p; return h + (g - h) * t - t * (1 - t) * w * .045; } return at[at.length - 1][1]; };
  k.at(A[0], 0, A[1], a); const W = C('#e6e4dc'), RED = C('#b8231f'), g = C('#8f979b');
  for (const q of S) { const h = H(q) + .9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar([q + u * 1.7, 0, v * 1.7], [q + u * .45, h, v * .45], .13, W); for (let y = 0, i = 0; y < h - 2; i++) { const w0 = 1.7 - 1.25 * y / h, y1 = y + 1.4 + w0 * 1.1, w1 = 1.7 - 1.25 * y1 / h; for (const [p, e] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) k.bar([q + p[0] * w0, y, p[1] * w0], [q + e[0] * w1, y1, e[1] * w1], .06, g); y = y1; } for (const v of [-.45, .45]) k.box(q + v, h - .1, 0, .12, 3.1, .3, RED); for (const v of [-2.5, 2.5]) k.box(q, h - .5, v, 1.4, .13, .4, C('#3a3f44')); k.box(q, 0, 0, 2.2, 2.2, .35, PAL.stone); k.box(q, h + .2, 0, .14, .14, .22, [1, .1, .06], 0, GLOW); yield; }
  for (const v of [-2.5, 2.5]) { const P = []; for (let i = 0; i <= 90; i++) { const q = 6 + (L - 11) * i / 90; P.push([q, H(q), v]); } s.thin().at(A[0], 0, A[1], a).tube(P, .07, C('#24272a'), 3); }
  for (const [c, big, dir] of [[A, 1, 1], [B, .68, -1]]) { // a glass hall under a wide wing of a roof, open towards the line
    k.at(c[0], 0, c[1], a + (dir > 0 ? 0 : Math.PI)); const w = 12.5 * big, d = 11 * big; k.box(-w * .15, 0, 0, w * 1.12, d * 1.1, .4, PAL.stone); k.box(-w * .3, .4, 0, w * .68, d * .92, 5.4, C('#9cc0c8'), 0, { k: GLASS, s: .4, H: 30, top: -1 }); for (const u of [-w * .95, w * .36, w * .8]) for (const v of [-1, 1]) k.box(u, .4, v * d * .95, .28, .28, 8.4 + (u > 0 ? 1 : 0), W);
    k.face([[-w * 1.1, 7.4, d * 1.12], [w * .3, 8.4, d * 1.12], [w * .3, 8.4, -d * 1.12], [-w * 1.1, 7.4, -d * 1.12]], W); k.face([[w * .3, 8.4, d * 1.12], [w * 1.02, 10.6, d * 1.12], [w * 1.02, 10.6, -d * 1.12], [w * .3, 8.4, -d * 1.12]], mul(W, 1.05)); for (const v of [-1, 1]) { k.face([[-w * 1.1, 6.9, v * d * 1.12], [w * .3, 7.8, v * d * 1.12], [w * .3, 8.4, v * d * 1.12], [-w * 1.1, 7.4, v * d * 1.12]], RED); k.face([[w * .3, 7.8, v * d * 1.12], [w * 1.02, 10, v * d * 1.12], [w * 1.02, 10.6, v * d * 1.12], [w * .3, 8.4, v * d * 1.12]], RED); } k.face([[w * 1.02, 10, -d * 1.12], [w * 1.02, 10.6, -d * 1.12], [w * 1.02, 10.6, d * 1.12], [w * 1.02, 10, d * 1.12]], RED);
    k.turn(5, 6.9, 0, [[2.7, 0], [2.7, .3], [2.3, .32], [.4, .3], [.4, .7], [.05, .72]], C('#c99a2a'), 18); k.sign('cable', -w * .35, 4.1, d * .92 + .12, 8.8 * big); k.sign('cable', -w * .35, 4.1, -d * .92 - .12, 8.8 * big, Math.PI); yield;
  }
  const N = 14, car = propGeo(G => { pbox(G, 0, 0, 0, 1.15, .75, .95, [1, 1, 1], 1); pbox(G, 0, .75, 0, 1.1, .85, .9, [.14, .22, .28]); for (const x of [-1.08, 1.08]) for (const z of [-.88, .88]) pbox(G, x, .75, z, .08, .85, .08, [1, 1, 1], 1); pbox(G, 0, 1.6, 0, 1.2, .18, 1, [1, 1, 1], 1); pbox(G, 0, 1.78, 0, .07, 1.7, .07, [.2, .2, .22]); pbox(G, 0, 3.4, 0, .5, .16, .14, [.2, .2, .22]); pbox(G, 0, .3, 0, 1.17, .1, .97, [1, .9, .6], 2); }), m = new T.InstancedMesh(car, mats.prop, N), col = ['#d8342a', '#f2b51d', '#2d7fc4', '#2f9a57', '#f0efe9', '#d6417f', '#e2702b']; for (let i = 0; i < N; i++) m.setColorAt(i, new T.Color(col[i % 7])); m.castShadow = true; m.frustumCulled = false; s.add(m);
  s.tick = t => { const c = Math.cos(a), n = Math.sin(a), E = L - 11; for (let i = 0; i < N; i++) { let f = (i / N * 2 + t * 2.6 / E) % 2; const v = f < 1 ? 2.5 : -2.5; if (f > 1) f = 2 - f; const q = 6 + E * f, sw = Math.sin(t * .9 + i * 2) * .035; _m.makeBasis(_a.set(c, 0, n), _b.set(-n * sw, 1, c * sw), _c.set(-n, 0, c)).setPosition(A[0] + c * q - n * v, H(q) - 3.5, A[1] + n * q + c * v); m.setMatrixAt(i, _m); } m.instanceMatrix.needsUpdate = true; };
}

// ---------------------------------------------------------------- dancing fountains, in every pool the map knows
function fountain(J, n) {
  return function* (k, s) {
    k.at(0, 0, 0); const big = J.a > 600, c = n % 3 ? PAL.stone : C('#c9b08a'), w = J.a > 300 ? .55 : .4; if (J.a < 3000) k.rim(J.r, 0, .5, w, c).lid(J.r, .22, C('#3f9fb8'), { k: WATER, s: .8, H: 400 }); const l = J.p.map((p, i) => [p[0], .1, p[1], big ? 2.6 : 1.9, i * .42 + n, i / J.p.length]), [x, z] = J.c, m = J.a > 900 ? 7 : J.a > 200 ? 4 : 1; if (inRing2(J.r, x, z)) for (let i = 0; i < m; i++) { const a = i / Math.max(1, m - 1) * TAU, r = i ? Math.sqrt(J.a) * .16 : 0, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (inRing2(J.r, X, Z)) l.push([X, .1, Z, i ? (big ? 5.2 : 3.4) : big ? 9 : 5, i * .9 + n, i / m]); } s.add(jets(l.filter(p => !onDeck(p[0], p[2])), J.a < 3000 ? J.r : null));
    if (world.quality > .5) pools(s, [[x, z, Math.min(16, Math.sqrt(J.a) * .7)]]);
  };
}
const inRing2 = (R, x, z) => { let s = false; for (let a = 0, b = R.length - 1; a < R.length; b = a++) if ((R[a][1] > z) !== (R[b][1] > z) && x < (R[b][0] - R[a][0]) * (z - R[a][1]) / (R[b][1] - R[a][1]) + R[a][0]) s = !s; return s; };

export default site => {
  site(178, 315, 8, clock); site(173, 260, 16, khanaqa, 'Khanaqa Mosque', 32); site(60, 155, 40, southGate, 'Grand Gate of the Citadel', 44); site(120, 270, 75, sharPark); clear([[4, 196], [56, 206], [58, 192], [52, 184], [8, 178]]); for (const j of O.jet) if (j.c[0] > 80 && j.c[0] < 170 && j.c[1] > 200 && j.c[1] < 340) clear(grow(j.r, 6.5)); clear([[104, 205], [115, 205], [115, 214], [104, 214]]); site(45, 190, 50, machko, 'Machko Teahouse', 14); site(150, 243, 75, function* (k) { yield* arcade(k, O.arc[0], 5.4); }); site(5, 300, 175, bazaar); site(-852, 410, 12, minaret); site(-800, 560, 150, minaretPark); site(-652, 948, 390, cable);
  O.jet.forEach((J, n) => site(J.c[0], J.c[1], Math.sqrt(J.a) * .7, fountain(J, n)));
  solid(oval(178.3, 314.6, 4.6, 4.6, 8), 20); solid([[160, 254.4], [167.4, 271.8], [178.9, 268.2], [186.3, 261.9], [186.1, 255.4], [178.6, 247.7]], 7); solid([[8.4, 188.6], [51.7, 196.4], [53.6, 185.6], [10.3, 177.8]], 7); for (let i = 1, W = [[51.6, 196.4], [66, 189.6], [82, 182.4], [105, 171.8]]; i < 4; i++) solid([W[i - 1], W[i], [W[i][0] - 1, W[i][1] - 2], [W[i - 1][0] - 1, W[i - 1][1] - 2]], 3); pieces(O.arc[0], 5); pieces(O.arc[1], 4); for (const b of O.baz.b) solid(b, 4.5); solid(oval(-852.6, 410.5, 8, 8, 8), 20); solid(oval(-785, 686, 20.5, 20.5, 20), 3); for (const r of O.sta) solid(r, 8); for (const p of O.pyl) solid(oval(p[0], p[1], 2.3, 2.3, 4), 15); for (const J of O.jet) if (J.a < 3000) solid(J.r, 1);
};
