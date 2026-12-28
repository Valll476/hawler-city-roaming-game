// The heart of the city: the square and its clock, the arcades, the covered bazaar, the old minaret, the cable car.
import * as T from '../lib/three.module.min.js';
import O from './shapes.js';
import { ground } from './city.js';
import { poolMat } from './mats.js';
import { solid, inst, propGeo, pbox, cyl, blob, mats, poolGeo, world } from './world.js';
import { Kit, C, PAL, mul, mix, TAU, BRICK, ORNATE, GLASS, STONE, VAULT, WATER, PANELS, SHOPS, GLOW, FLOOD, grow, longest, bounds, centre, oval, jets, rnd } from './kit.js';

const pools = (s, l) => { const p = inst(poolGeo, poolMat, l.map(([x, z, r]) => [x, ground(x, z) + .2, z, 0, r])); p.renderOrder = 3; p.userData.keep = true; return s.add(p); };
const _m = new T.Matrix4(), _r = new T.Matrix4(), _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();

// ---------------------------------------------------------------- the clock tower: Big Ben in Erbil brick
function* clock(k, s) {
  const cx = 178.3, cz = 314.6, r = Math.atan2(3, 1.3) - Math.PI / 2, B = PAL.brick, P = PAL.pale, D = PAL.brickD, f = i => k.at(cx, 0, cz, r + i * Math.PI / 2);
  f(0); k.frus(0, 0, 0, [[4.5, 0], [4.5, .3], [4.1, .3], [4.1, .7], [3.5, .7], [3.5, 1.2], [3.3, 1.3]], PAL.stone);
  for (let i = 0; i < 4; i++) {
    f(i); const a = 2.8, p = [-a, a], q = [a, a], door = i === 1;
    k.arch(p, q, 1.5, 1.2, 9.6, 2.1, 13.4, .45, B, { k: BRICK, s: .3, H: 40 }, D); k.fill(p, q, 1.5, 1.2, 9.6, 2.1, .45, mix(B, D, .35), { k: ORNATE, s: .2 + i * .1, H: 40 });
    for (const [y, h] of door ? [[5.2, 1.5], [8.2, 1.5]] : [[2.6, 1.4], [5.3, 1.5], [8.2, 1.5]]) { k.fill([-a, a - .4], [a, a - .4], .34, y, y + h * .7, .55, 0, PAL.warm, -2.05); } if (door) { k.fill([-a, a - .38], [a, a - .38], .8, 1.2, 3.0, 1.1, 0, C('#4a2f1a')); }
    for (const e of [-1, 1]) k.box(e * 2.75, 1.2, 2.75, .42, .42, 12.4, mul(B, 1.06), 0, { k: BRICK, s: .5, H: 40 });
    k.box(0, 13.3, 2.95, 3.05, .25, .3, P, 0, FLOOD).box(0, 13.6, 3.08, 3.2, .3, .3, P, 0, FLOOD); for (let j = -4; j <= 4; j++) k.box(j * .7, 12.95, 3.0, .16, .22, .4, P, 0, FLOOD);
    // the clock stage
    const b = 3.0; k.face([[-b, 18.4, b], [-b, 13.8, b], [b, 13.8, b], [b, 18.4, b]], B, { k: BRICK, s: .7, H: 40 }); k.box(0, 14.05, b + .03, 2.3, .06, 4.1, P); k.box(0, 14.25, b + .08, 2.08, .05, 3.7, C('#1f5a68'));
    k.sign('dial', 0, 16.1, b + .17, 3.7); for (const e of [-1, 1]) k.box(e * 2.7, 13.8, b, .36, .3, 4.6, mul(B, 1.08), 0, { k: BRICK, s: .5, H: 40 });
    k.box(0, 18.3, 3.1, 3.3, .3, .3, P, 0, FLOOD).box(0, 18.6, 3.2, 3.5, .35, .28, P, 0, FLOOD); for (let j = -5; j <= 5; j++) k.box(j * .6, 17.95, 3.15, .14, .24, .4, P, 0, FLOOD);
    // the belfry, open on every side
    const e = 2.55; k.arch([-e, e], [0, e], .72, 18.9, 21, 1.05, 22.7, .42, mul(B, 1.05), { k: BRICK, s: .2, H: 40 }, D); k.arch([0, e], [e, e], .72, 18.9, 21, 1.05, 22.7, .42, mul(B, 1.05), { k: BRICK, s: .2, H: 40 }, D);
    k.box(0, 22.6, 2.75, 2.95, .28, .3, P, 0, FLOOD).box(0, 22.9, 2.85, 3.1, .3, .25, P, 0, FLOOD); k.box(0, 18.9, e - .1, e, .08, .7, P, 0, FLOOD);
    k.frus(2.75, 23.1, 2.75, [[.38, 0], [.34, 1.1], [.5, 1.15], [.04, 2.5]], P, FLOOD); k.ball(2.75, 25.7, 2.75, .13, .13, .13, PAL.gold, -1, 6); // corner spires
    k.face([[-2.7, 23.1, 2.7], [2.7, 23.1, 2.7], [1.75, 26.2, 1.75], [-1.75, 26.2, 1.75]], C('#7a5238')); k.face([[-1.75, 26.2, 1.75], [1.75, 26.2, 1.75], [.62, 28.8, .62], [-.62, 28.8, .62]], C('#6b452e')); k.bar([-2.7, 23.1, 2.7], [-1.75, 26.2, 1.75], .11, PAL.gold); k.bar([-1.75, 26.2, 1.75], [-.62, 28.8, .62], .10, PAL.gold);
    k.frus(0, 23.4, 2.45, [[.55, 0], [.55, 1.2], [.04, 2.2]], P, undefined, .55); k.fill([-.6, 2.78], [.6, 2.78], .26, 23.7, 24.3, .35, 0, PAL.warm, GLOW);
  } yield;
  f(0); k.box(0, 18.6, 0, 2.6, 2.6, .3, D); k.turn(0, 19.7, 0, [[.95, 0], [.8, .25], [.55, .9], [.42, 1.25], [.1, 1.45]], PAL.bronze, 14); k.box(0, 21.4, 0, .1, 2.4, .2, D); k.box(0, 22.2, 0, 1.4, 1.4, .1, PAL.warm, 0, GLOW, 1);
  k.frus(0, 28.8, 0, [[.75, 0], [.75, .3], [.5, .3], [.5, 1.3], [.68, 1.35], [.08, 2.9]], P); k.turn(0, 31.6, 0, [[.05, 0], [.28, .3], [.05, .6], [.04, 1.8], [.01, 1.9]], PAL.gold, 8);
  // the hands keep Hawler's time
  const h = propGeo(G => { pbox(G, 0, -.35, 0, .075, 2.0, .03, [.03, .03, .05]); }), m = new T.InstancedMesh(h, mats.prop, 8); m.frustumCulled = false; s.add(m); let last = -1;
  s.tick = () => { const n = Math.floor(Date.now() / 5000); if (n === last) return; last = n; const t = (Date.now() / 1000 + 3 * 3600) % 43200, A = [t / 43200 * TAU, (t % 3600) / 3600 * TAU]; for (let i = 0; i < 4; i++) { const w = r + i * Math.PI / 2, c = Math.cos(w), n2 = Math.sin(w); for (let j = 0; j < 2; j++) { const v = 3.0 + .24 + j * .05; _m.makeBasis(_a.set(c, 0, n2), _b.set(0, 1, 0), _c.set(-n2, 0, c)).setPosition(cx - n2 * v, 16.1, cz + c * v).multiply(_r.makeRotationZ(-A[j])).multiply(_r.makeScale(j ? .8 : 1.35, j ? .86 : .56, 1)); m.setMatrixAt(i * 2 + j, _m); } } m.instanceMatrix.needsUpdate = true; };
  pools(s, [[cx, cz, 13]]);
}

// ---------------------------------------------------------------- brick arcades with pointed arches
const shift = (L, d) => L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], N = (q, e) => { const l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; return [-(e[1] - q[1]) / l, (e[0] - q[0]) / l]; }, n0 = i ? N(a, p) : N(p, b), n1 = i < L.length - 1 ? N(p, b) : n0; let x = n0[0] + n1[0], z = n0[1] + n1[1]; const l = Math.hypot(x, z); x /= l; z /= l; const f = d / Math.max(.5, x * n0[0] + z * n0[1]); return [p[0] + x * f, p[1] + z * f]; });
function* arcade(k, A, deep, gate) {
  const R = A.r[0], F = A.f, B = PAL.brick, P = PAL.pale; k.at(0, 0, 0); const near = (x, z) => { for (let i = 1; i < F.length; i++) { const [ax, az] = F[i - 1], [bx, bz] = F[i], ex = bx - ax, ez = bz - az; let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1); t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < .7) return true; } return false; };
  k.ring(R, 0, 7.9, mul(B, .96), { k: BRICK, s: .4, H: 7.9, skip: (p, q) => near((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) }); k.lid(R, 7.25, mul(PAL.roof, 1.18)); k.lid(R, .1, PAL.path);
  const I = shift(F, -deep); for (let i = 1; i < I.length; i++) { const l = Math.hypot(I[i][0] - I[i - 1][0], I[i][1] - I[i - 1][1]), n = Math.max(1, Math.round(l / 5.2)); k.face([[I[i - 1][0], 7.2, I[i - 1][1]], [I[i - 1][0], 0, I[i - 1][1]], [I[i][0], 0, I[i][1]], [I[i][0], 7.2, I[i][1]]], P, { k: SHOPS, s: .1 + (i * .137) % .8, H: 7.2, uv: [[0, 7.2], [0, 0], [n * 5.2, 0], [n * 5.2, 7.2]] }); }
  let c = 0; for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4.3)), w = L / n, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, t = Math.atan2(dz, dx), at = (s, d) => [a[0] + dx * s + dz * d, a[1] + dz * s - dx * d];
    const [mx, mz] = at(L / 2, .02); k.box(mx, 6.55, mz, L / 2, .22, .22, P, t, FLOOD).box(mx, 7.7, mz, L / 2, .24, .2, P, t, FLOOD); const [qx, qz] = at(L / 2, .2); k.box(qx, 7.2, qz, L / 2, .2, .52, B, t, { k: BRICK, s: .6, H: 30 });
    for (let j = 0; j < n; j++) {
      const p = at(j * w, 0), q = at((j + 1) * w, 0), big = gate && Math.hypot((p[0] + q[0]) / 2 - gate[0], (p[1] + q[1]) / 2 - gate[1]) < w * .52; k.arch(p, q, Math.min(w / 2 - .5, 1.75), 0, big ? 3.7 : 3.1, big ? 2.4 : 2.15, 7.3, 1.5, B, { k: BRICK, s: .3, H: 30, u: j * w }, mul(P, .82));
      const [x, z] = at(j * w, .35); k.box(x, 0, z, .62, .55, .7, PAL.stone, t, FLOOD).box(x, 3.0, z, .58, .5, .22, P, t, FLOOD); const [tx, tz] = at(j * w, -.03); k.box(tx, 5.35, tz, .3, .05, .6, C('#1f7f8b'), t + 0); const [lx, lz] = at((j + .5) * w, .8); k.box(lx, 4.05, lz, .13, .13, .34, PAL.warm, t, GLOW); k.box(lx, 4.39, lz, .05, .05, .8, PAL.dark, t); const [cx, cz] = at((j + .5) * w, .2); k.box(cx, 7.9, cz, w * .2, .16, .42, B, t, FLOOD);
      if (++c % 12 === 0) yield;
    }
  }
}
const pieces = (A, d) => { const I = shift(A.f, -d); for (let i = 1; i < I.length; i++) solid([A.f[i - 1], I[i - 1], I[i], A.f[i]].map(p => p.slice()), 8); };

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
  yield* arcade(k, O.arc[1], 3.9, [97.6, 284.2]); k.at(0, 0, 0); const F = O.arc[1].f; let b = 0; for (let i = 1; i < F.length; i++) if (Math.hypot((F[i][0] + F[i - 1][0]) / 2 - 97, (F[i][1] + F[i - 1][1]) / 2 - 284) < Math.hypot((F[b + 1][0] + F[b][0]) / 2 - 97, (F[b + 1][1] + F[b][1]) / 2 - 284)) b = i - 1;
  { const p = F[b], q = F[b + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(a), nz = Math.cos(a); k.box(97.6 + nx * .1, 7.9, 284.2 + nz * .1 - .2, 5.6, .4, 2.7, PAL.brick, a, { k: BRICK, s: .3, H: 40 }); k.box(97.6, 10.6, 284, 5.9, .5, .25, PAL.pale, a); k.sign('qaysari', 97.6 + nx * .56, 9.25, 284.2 + nz * .56 - .2, 9.6, a); }
}

// ---------------------------------------------------------------- the Mudhafaria minaret, eight hundred years old and leaning
function* minaret(k, s) {
  const x = -852.6, z = 410.5, B = C('#d9b482'), D = C('#a07a4e'), oct = r => Array.from({ length: 8 }, (_, i) => { const a = -(i + .5) / 8 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }); k.at(x, 0, z, .12);
  for (const [r, y, h] of [[9.8, 0, .25], [7.9, .25, .3], [6.4, .55, .35]]) k.prism(oct(r), y, y + h, PAL.stone); const i0 = k.n, R = oct(5);
  for (let i = 0; i < 8; i++) {
    const p = R[i], q = R[(i + 1) % 8], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = Math.atan2(q[1] - p[1], q[0] - p[0]), out = (u, d) => [m[0] + Math.cos(a) * u - Math.sin(a) * d, m[1] + Math.sin(a) * u + Math.cos(a) * d];
    for (const [y0, sp, top] of [[.9, 3.7, 5.9], [5.9, 8.9, 11]]) for (const [e, f] of [[p, m], [m, q]]) { k.arch(e, f, .64, y0, sp, 1.05, top, .42, B, { k: BRICK, s: .3, H: 60, u: i * 4 }, D); k.fill(e, f, .64, y0, sp, 1.05, .42, mul(B, .92), { k: ORNATE, s: .1 + (i % 3) * .33, H: 60 }); } // two niches, twice, on every side
    for (const y of [.9, 5.75, 10.85]) { const [u, v] = out(0, .06); k.box(u, y, v, 1.97, .08, .24, mul(B, 1.08), a, FLOOD); } for (const u of [-1.82, 0, 1.82]) { const [e, f] = out(u, .05); k.box(e, .9, f, .1, .07, 9.95, mul(B, 1.05), a, FLOOD); }
    k.face([[p[0], 13.1, p[1]], [p[0], 11, p[1]], [q[0], 11, q[1]], [q[0], 13.1, q[1]]], mul(B, .96), { k: ORNATE, s: .55, H: 60, uv: [[i * 3.9, 3.9 * 3 + 1.6], [i * 3.9, 3.9 * 3 - .5], [i * 3.9 + 3.9, 3.9 * 3 - .5], [i * 3.9 + 3.9, 3.9 * 3 + 1.6]] }); { const [u, v] = out(0, .05); k.box(u, 11.75, v, 1.72, .04, .5, C('#1d5a78'), a); }
  } yield;
  k.prism(oct(5.35), 13.1, 13.45, mul(B, 1.1), FLOOD); const Q = oct(5.2); for (let i = 0; i < 8; i++) { const p = Q[i], q = Q[(i + 1) % 8]; for (let j = 0; j < 3; j++) { const e = [p[0] + (q[0] - p[0]) * j / 3, p[1] + (q[1] - p[1]) * j / 3], f = [p[0] + (q[0] - p[0]) * (j + 1) / 3, p[1] + (q[1] - p[1]) * (j + 1) / 3]; k.arch(e, f, .38, 13.45, 13.85, .5, 14.6, .24, B, { k: BRICK, s: .6, H: 60 }, D); k.fill(e, f, .38, 13.45, 13.85, .5, .24, D); } } k.rim(oct(4.8), 13.45, 1.2, .4, mul(B, 1.05));
  const prof = []; for (let i = 0; i <= 8; i++) prof.push([3.12 - .62 * i / 8, 13.4 + 21.4 * i / 8]); k.turn(0, 0, 0, prof, B, 30, { k: ORNATE, s: .1, H: 60, per: 18.2 }); k.fill([-1, 3.1], [1, 3.1], .5, 13.45, 15, .7, 0, C('#2b2018')); // the shaft, patterned from foot to top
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
    k.at(0, 0, 0); const big = J.a > 600, c = n % 3 ? PAL.stone : C('#c9b08a'), w = J.a > 300 ? .55 : .4; if (J.a < 3000) k.rim(J.r, 0, .5, w, c).lid(J.r, .22, C('#3f9fb8'), { k: WATER, s: .8, H: 400 }); const l = J.p.map((p, i) => [p[0], .1, p[1], big ? 2.6 : 1.9, i * .42 + n, i / J.p.length]), [x, z] = J.c, m = J.a > 900 ? 7 : J.a > 200 ? 4 : 1; if (inRing2(J.r, x, z)) for (let i = 0; i < m; i++) { const a = i / Math.max(1, m - 1) * TAU, r = i ? Math.sqrt(J.a) * .16 : 0, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (inRing2(J.r, X, Z)) l.push([X, .1, Z, i ? (big ? 5.2 : 3.4) : big ? 9 : 5, i * .9 + n, i / m]); } s.add(jets(l));
    if (world.quality > .5) pools(s, [[x, z, Math.min(16, Math.sqrt(J.a) * .7)]]);
  };
}
const inRing2 = (R, x, z) => { let s = false; for (let a = 0, b = R.length - 1; a < R.length; b = a++) if ((R[a][1] > z) !== (R[b][1] > z) && x < (R[b][0] - R[a][0]) * (z - R[a][1]) / (R[b][1] - R[a][1]) + R[a][0]) s = !s; return s; };

export default site => {
  site(178, 315, 8, clock); site(150, 243, 75, function* (k) { yield* arcade(k, O.arc[0], 5.4); }); site(5, 300, 175, bazaar); site(-852, 410, 12, minaret); site(-800, 560, 150, minaretPark); site(-652, 948, 390, cable);
  O.jet.forEach((J, n) => site(J.c[0], J.c[1], Math.sqrt(J.a) * .7, fountain(J, n)));
  solid(oval(178.3, 314.6, 4.6, 4.6, 8), 20); pieces(O.arc[0], 5); pieces(O.arc[1], 4); for (const b of O.baz.b) solid(b, 4.5); solid(oval(-852.6, 410.5, 8, 8, 8), 20); solid(oval(-785, 686, 20.5, 20.5, 20), 3); for (const r of O.sta) solid(r, 8); for (const p of O.pyl) solid(oval(p[0], p[1], 2.3, 2.3, 4), 15); for (const J of O.jet) if (J.a < 3000) solid(J.r, 1);
};
