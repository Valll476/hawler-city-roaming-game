// Car shapes, the player's driving model, tyre marks and dust, and the city's traffic.
import * as T from '../lib/three.module.min.js';
import { city, surface, nearest, near, at, degree, ground, SPEED } from './city.js';
import { world, propGeo, pbox, lin, cyl, poolGeo, buildingsNear, parkedNear, CARCOL } from './world.js';
import { propMat, poolMat, U } from './mats.js';
import { wild, roomFor, inWild } from './wild.js';
import { weather } from './weather.js';
import { flag } from './marks.js';

// ---------------------------------------------------------------- shapes (nose points to +z)
const DARK = [.02, .022, .026], GLASS = [.035, .05, .062], RUB = [.016, .016, .018], RIM = [.42, .43, .45], CHR = [.55, .56, .58], W = [1, 1, 1];
function loft(G, st, c, P, cap = true) { // st: [z, halfWidth, yBottom, yTop, shoulder]
  const ring = s => { const [z, w, a, b, k = .12] = s, m = a + (b - a) * .55; return [[-w * .9, a], [-w, a + .1], [-w, m], [-w * .97, b - k * .6], [-w + k * 1.5, b], [0, b + k * .18], [w - k * 1.5, b], [w * .97, b - k * .6], [w, m], [w, a + .1], [w * .9, a]].map(p => [p[0], p[1], z]); };
  const R = st.map(ring), n = R[0].length, v0 = G.n, nr = (i, j) => { const A = R[Math.max(0, i - 1)][j], B = R[Math.min(R.length - 1, i + 1)][j], C = R[i][Math.max(0, j - 1)], D = R[i][Math.min(n - 1, j + 1)]; const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - C[0], D[1] - C[1], D[2] - C[2]]; const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  R.forEach((r, i) => r.forEach((p, j) => G.v({ p, n: nr(i, j), aC: c, aP: [P] })));
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = v0 + i * n + j; G.quad(a, a + n, a + n + 1, a + 1); }
  if (cap) for (const [r, s] of [[R[0], -1], [R[R.length - 1], 1]]) { const v = G.n; r.forEach(p => G.v({ p, n: [0, 0, s], aC: c, aP: [P] })); for (let j = 1; j < n - 1; j++) s > 0 ? G.tri(v, v + j + 1, v + j) : G.tri(v, v + j, v + j + 1); }
}
// cabin: glass between a wide base and a narrower roof, with painted roof and pillars
function cabin(G, b0, b1, t0, t1, y0, y1, wb, wt, P = 1) {
  const B = [[-wb, y0, b0], [wb, y0, b0], [wb, y0, b1], [-wb, y0, b1]], Q = [[-wt, y1, t0], [wt, y1, t0], [wt, y1, t1], [-wt, y1, t1]];
  const face = (a, b, c, d, col, p) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n), k = G.n; for (const q of [a, b, c, d]) G.v({ p: q, n: n.map(e => e / l), aC: col, aP: [p] }); G.quad(k, k + 1, k + 2, k + 3); };
  face(B[3], B[2], Q[2], Q[3], GLASS, 0); face(B[1], B[0], Q[0], Q[1], GLASS, 0); face(B[2], B[1], Q[1], Q[2], GLASS, 0); face(B[0], B[3], Q[3], Q[0], GLASS, 0);
  const mix = (a, b, t, o = 0) => [a[0] + (b[0] - a[0]) * t + Math.sign(a[0]) * o, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (const s of [0, 1]) { const f = s ? [2, 3] : [1, 0]; for (const i of f) { const o = .012, d = .07, zf = i > 1 ? -1 : 1, a = mix(B[i], Q[i], 0, o), b = mix(B[i], Q[i], 1, o); const a2 = [a[0], a[1], a[2] + zf * d], b2 = [b[0], b[1], b[2] + zf * d]; const right = a[0] > 0; (right === (zf > 0)) ? face(a2, a, b, b2, W, P) : face(a, a2, b2, b, W, P); } }
  { const m = (b0 + b1) / 2 - .05, mt = (t0 + t1) / 2 - .05; for (const x of [-1, 1]) { const a = [x * (wb + .012), y0, m], b = [x * (wt + .012), y1, mt], a2 = [a[0], y0, m + .08], b2 = [b[0], y1, mt + .08]; x > 0 ? face(a2, a, b, b2, W, P) : face(a, a2, b2, b, W, P); } }
  loft(G, [[t0 - .03, wt * .96, y1 - .03, y1 + .02, .05], [t0 + .15, wt + .01, y1 - .03, y1 + .06, .06], [t1 - .15, wt + .01, y1 - .03, y1 + .06, .06], [t1 + .03, wt * .96, y1 - .03, y1 + .02, .05]], W, P);
}
function wheels(G, w, zs, r, t = .13) { for (const z of zs) for (const s of [-1, 1]) wheel(G, s * w, r, z, r, t); }
function wheel(G, x, y, z, r, t) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, P = (q, xx, rr) => [x + xx, y + Math.sin(q) * rr, z + Math.cos(q) * rr]; let v = G.n; for (const [q, xx] of [[a, -t], [a, t], [b, t], [b, -t]]) G.v({ p: P(q, xx, r), n: [0, Math.sin(q), Math.cos(q)], aC: RUB, aP: [0] }); G.quad(v, v + 1, v + 2, v + 3); for (const s of [-1, 1]) for (const [r0, r1, c] of [[0, r * .62, i % 2 ? RIM : [.2, .2, .21]], [r * .62, r, RUB]]) { v = G.n; for (const [q, rr] of [[a, r0], [a, r1], [b, r1], [b, r0]]) G.v({ p: P(q, s * t, rr), n: [s, 0, 0], aC: c, aP: [0] }); s < 0 ? G.quad(v, v + 1, v + 2, v + 3) : G.quad(v + 3, v + 2, v + 1, v); } } }
function lights(G, w, zf, zr, yf, yr) { for (const s of [-1, 1]) { pbox(G, s * w, yf, zf - .1, .17, .13, .12, [1, .96, .84], 2); pbox(G, s * w, yr, zr + .06, .17, .14, .1, [.85, .03, .02], 3); } pbox(G, 0, yr - .22, zr + .02, .26, .12, .03, [.9, .9, .88]); pbox(G, 0, yf - .12, zf - .02, .42, .16, .05, DARK); }
const mirrors = (G, x, y, z) => { for (const s of [-1, 1]) pbox(G, s * x, y, z, .1, .13, .07, W, 1); };

// what makes it a car and not a toy: door gaps, handles, wipers, a glass roof panel
function trim(G, w, y0, y1, zs, yr, zr, zw, yw) { for (const s of [-1, 1]) { for (const z of zs) pbox(G, s * (w + .004), y0, z, .005, y1 - y0, .012, DARK); for (const z of zs.slice(1)) pbox(G, s * (w + .014), y1 - .1, z + .16, .012, .035, .09, CHR); pbox(G, s * (w + .01), y0 - .02, 0, .012, .05, 1.25, DARK); pbox(G, s * .3 - .1, yw, zw, .26, .015, .018, DARK); } if (yr) pbox(G, 0, yr, zr, .34, .014, .36, GLASS); pbox(G, .32, (yr || 1.45), zr - .5, .02, .1, .09, DARK); }
export const SHAPES = [
  { name: 'Sedan', L: 4.6, w: .92, wz: [-1.38, 1.42], r: .33, wb: 2.8, f(G, wh) { loft(G, [[-2.3, .74, .42, .82, .1], [-2.18, .86, .3, .94, .12], [-1.5, .92, .24, .98, .12], [0, .93, .22, .95, .12], [1.0, .92, .22, .92, .12], [1.8, .89, .25, .82, .12], [2.18, .8, .3, .72, .1], [2.3, .66, .38, .62, .06]], W, 1); cabin(G, -1.72, .95, -1.0, .12, .93, 1.42, .80, .62); lights(G, .62, 2.27, -2.3, .55, .68); mirrors(G, .95, .93, .62); trim(G, .93, .36, .86, [.72, -.18, -1.02], 1.475, -.42, 1.02, .95); if (wh) wheels(G, .82, this.wz, this.r); } },
  { name: 'SUV', L: 4.9, w: 1.0, wz: [-1.45, 1.48], r: .42, wb: 2.93, f(G, wh) { loft(G, [[-2.4, .86, .5, 1.08, .1], [-2.32, .96, .42, 1.16, .12], [-1, 1.0, .38, 1.18, .12], [.9, 1.0, .38, 1.16, .12], [1.9, .97, .4, 1.1, .12], [2.3, .92, .45, 1.0, .1], [2.42, .8, .52, .9, .06]], W, 1); cabin(G, -2.3, 1.0, -2.05, .35, 1.14, 1.82, .88, .76); lights(G, .72, 2.38, -2.42, .78, .85); mirrors(G, 1.05, 1.16, .75); trim(G, 1.0, .5, 1.08, [.78, -.2, -1.1], 1.875, -.4, 1.08, 1.17); for (const s of [-1, 1]) pbox(G, s * .62, 1.88, -.85, .035, .06, 1.0, DARK); wheel(G, 0, .98, -2.52, .36, .1); if (wh) wheels(G, .88, this.wz, this.r, .16); } },
  { name: 'Taxi', L: 4.6, w: .92, wz: [-1.38, 1.42], r: .33, wb: 2.8, f(G, wh) { SHAPES[0].f(G, wh); pbox(G, 0, 1.47, -.4, .3, .16, .12, [1, .85, .3], 2); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) pbox(G, s * .925, .66, -1.0 + i * .22, .012, .12, .055, i % 2 ? [.95, .95, .92] : [.03, .03, .03]); } },
  { name: 'Pickup', L: 5.2, w: .95, wz: [-1.6, 1.62], r: .4, wb: 3.22, f(G, wh) { loft(G, [[-.35, .95, .4, 1.06, .1], [.9, .95, .4, 1.06, .1], [1.9, .93, .42, .98, .12], [2.45, .87, .46, .9, .1], [2.6, .74, .52, .8, .06]], W, 1); cabin(G, -.62, 1.15, -.45, .5, 1.04, 1.66, .84, .7); pbox(G, 0, .42, -1.5, .93, .24, 1.12, W, 1); pbox(G, 0, .66, -1.5, .84, .03, 1.05, [.09, .09, .095]); for (const s of [-1, 1]) pbox(G, s * .89, .62, -1.5, .05, .44, 1.12, W, 1); pbox(G, 0, .62, -2.58, .93, .44, .05, W, 1); pbox(G, 0, .66, -.42, .9, .4, .08, W, 1); lights(G, .7, 2.56, -2.64, .68, .74); mirrors(G, 1.0, 1.08, .85); trim(G, .952, .5, .98, [.95, .22, -.32], 0, .35, 1.22, 1.07); if (wh) wheels(G, .84, this.wz, this.r, .15); } },
  { name: 'Hatchback', L: 3.9, w: .86, wz: [-1.18, 1.22], r: .31, wb: 2.4, f(G, wh) { loft(G, [[-1.92, .74, .4, .9, .1], [-1.82, .84, .28, .98, .12], [-.8, .87, .22, .98, .12], [.7, .87, .22, .94, .12], [1.5, .83, .25, .84, .12], [1.86, .74, .3, .72, .1], [1.95, .6, .38, .62, .06]], W, 1); cabin(G, -1.8, .92, -1.42, .1, .95, 1.46, .76, .62); lights(G, .58, 1.92, -1.93, .56, .74); mirrors(G, .9, .95, .6); trim(G, .87, .36, .88, [.66, -.24, -1.0], 1.52, -.5, .98, .955); if (wh) wheels(G, .77, this.wz, this.r); } },
  { name: 'Minibus', L: 5.4, w: .98, wz: [-1.7, 1.7], r: .36, wb: 3.4, f(G) { loft(G, [[-2.7, .92, .35, 1.1, .1], [-2.6, .98, .3, 1.15, .1], [1.8, .98, .3, 1.12, .1], [2.5, .92, .34, .98, .1], [2.68, .8, .42, .8, .06]], W, 1); cabin(G, -2.62, 2.3, -2.5, 1.55, 1.1, 2.0, .92, .84); lights(G, .72, 2.65, -2.72, .62, .75); mirrors(G, 1.05, 1.2, 1.9); wheels(G, .87, this.wz, this.r); } },
  { name: 'Bus', L: 11, w: 1.25, wz: [-3.2, 3.6], r: .5, wb: 6.8, f(G) { pbox(G, 0, .35, 0, 1.25, 1.05, 5.5, W, 1); pbox(G, 0, 1.4, 0, 1.24, 1.05, 5.48, GLASS); pbox(G, 0, 2.45, 0, 1.25, .5, 5.5, W, 1); for (const z of [-3, 0, 3]) pbox(G, 0, 2.95, z, .8, .2, .9, [.7, .7, .7]); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) pbox(G, s * 1.24, 1.4, -4.6 + i * 1.8, .02, 1.05, .07, W, 1); lights(G, .95, 5.55, -5.55, .7, .8); wheels(G, 1.12, this.wz, this.r, .17); } },
  { name: 'Truck', L: 8, w: 1.2, wz: [-2.4, -1.3, 2.8], r: .5, wb: 4.6, f(G) { pbox(G, 0, .5, 0, .5, .4, 3.9, DARK); pbox(G, 0, .55, 3, 1.15, 1.0, .95, W, 1); cabin(G, 2.1, 3.9, 2.2, 3.55, 1.55, 2.4, 1.12, 1.0); pbox(G, 0, .95, -1.1, 1.22, .25, 2.9, [.35, .2, .12]); for (const s of [-1, 1]) pbox(G, s * 1.2, 1.2, -1.1, .05, .9, 2.9, [.42, .24, .14]); pbox(G, 0, 1.2, -3.98, 1.2, .9, .05, [.42, .24, .14]); pbox(G, 0, 1.2, 1.75, 1.2, 1.1, .05, [.42, .24, .14]); pbox(G, 0, 1.2, -1.1, 1.12, .55, 2.7, [.62, .5, .36]); lights(G, .9, 4, -4.02, .8, .75); wheels(G, 1.08, this.wz, this.r, .2); } },
  { name: 'Motorbike', L: 2.1, w: .4, wz: [-.68, .7], r: .3, wb: 1.38, f(G) { for (const z of this.wz) wheel(G, 0, .3, z, .3, .06); pbox(G, 0, .42, .02, .11, .3, .5, W, 1); pbox(G, 0, .7, -.3, .13, .09, .36, DARK); pbox(G, 0, .5, .62, .05, .5, .05, CHR); pbox(G, 0, .98, .52, .34, .04, .03, DARK); pbox(G, 0, .82, .68, .1, .13, .07, [1, .96, .84], 2); pbox(G, 0, .7, -.72, .1, .08, .05, [.85, .03, .02], 3); pbox(G, 0, .8, -.72, .24, .4, .22, [.9, .32, .06]); pbox(G, 0, .78, -.12, .19, .55, .13, [.16, .2, .28]); for (const s of [-1, 1]) { pbox(G, s * .17, .45, .06, .07, .36, .24, [.09, .1, .13]); pbox(G, s * .25, 1.06, .2, .055, .1, .28, [.16, .2, .28]); } loft(G, [[-.28, .1, 1.36, 1.6, .05], [-.2, .15, 1.31, 1.68, .06], [0, .16, 1.31, 1.69, .06], [.1, .1, 1.36, 1.6, .05]], W, 1); } }
];

// ---------------------------------------------------------------- the player's car
export const player = {
  x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, steer: 0, vf: 0, vr: 0, pitch: 0, roll: 0, slip: 0, edge: -1, s: 0, road: true, hit: 0, shape: 0, paint: '#c22231', gas: 0, rev: 0, gear: 1, brake: false, extra: 0, bumped: 0, g: new T.Group()
};
const pm = {}; let headL, fx;
export function initCars() {
  world.carGeo = SHAPES.map(s => propGeo(G => s.f(G, true)));
  pm.mat = propMat({ std: true, snow: .10, roughness: .34, metalness: .15, envMapIntensity: 1.0 }); pm.wheel = propMat({});
  pm.bodies = [0, 1, 2, 3, 4].map(i => { const m = new T.InstancedMesh(braked(propGeo(G => SHAPES[i].f(G, false)), 1), pm.mat, 1); m.setMatrixAt(0, new T.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; return m; });
  pm.wheels = [0, 1, 2, 3].map(() => { const o = new T.Group(), m = new T.Mesh(world.carGeo[0], pm.wheel); m.castShadow = true; o.add(m); o.rotation.order = 'YXZ'; return o; });
  pm.body = new T.Group(); pm.body.add(...pm.bodies); player.g.add(pm.body, ...pm.wheels); player.g.rotation.order = 'YXZ'; world.scene.add(player.g);
  // seen through whatever hides it (underpasses)
  pm.ghost = new T.Mesh(world.carGeo[0], new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthFunc: T.GreaterDepth, depthWrite: false })); pm.ghost.renderOrder = 20; pm.ghost.scale.setScalar(.98); player.g.add(pm.ghost);
  headL = new T.SpotLight(0xffe9c4, 0, 75, .5, .65, 1.1); headL.position.set(0, 1.6, 1.6); headL.target.position.set(0, -1.2, 22); player.g.add(headL, headL.target);
  setCar(player.shape, player.paint); fx = initFx(); initTraffic();
}
export function setCar(i, paint) {
  player.shape = i; player.paint = paint; gloss(); const s = SHAPES[i]; pm.bodies.forEach((b, k) => { b.visible = k === i; b.setColorAt(0, new T.Color(paint)); b.instanceColor.needsUpdate = true; }); pm.ghost.material.color.set(paint).lerp(new T.Color(1, 1, 1), .25); pm.ghost.geometry = world.carGeo[i];
  const wx = [.82, .88, .82, .84, .77][i], g = pm.wheelGeo?.[i] || propGeo(G => wheel(G, 0, 0, 0, s.r, i === 1 || i === 3 ? .16 : .13)); (pm.wheelGeo ||= {})[i] = g;
  pm.wheels.forEach((o, k) => { o.position.set(k & 1 ? wx : -wx, s.r, s.wz[k >> 1]); o.children[0].geometry = g; });
}
export function placePlayer(x, z, h, y) { Object.assign(player, { x, z, h, vx: 0, vz: 0, steer: 0, y: y ?? ground(x, z), pitch: 0, roll: 0 }); sync(0); }
export function toRoad(x, z, major) { // put the car on the nearest street, on the right-hand side, facing along it
  const ok = e => city.street[e] && !(major && city.cls[e] > 6 && city.cls[e] !== 11), n = nearest(x, z, 90, ok), m = n.e >= 0 ? n : nearest(x, z, 1500, ok); if (m.e < 0) return placePlayer(x, z, player.h);
  let h = Math.atan2(m.dx, m.dz); const o = city.one[m.e] ? 0 : Math.min(2, city.w[m.e] * .45); const rx = -m.dz * o, rz = m.dx * o; placePlayer(m.x + rx, m.z + rz, h, m.h);
}

const near_ = [], pk_ = [], CAR_R = .98;
function pushOut(nx, nz, d, px, pz, res) { // resolve a contact: normal pushes the car, depth d, contact offset px,pz from centre
  const p = player; p.x += nx * d; p.z += nz * d; const vn = p.vx * nx + p.vz * nz; if (vn < 0) { const j = -vn * (1 + res); p.vx += nx * j; p.vz += nz * j; p.vx *= .992; p.vz *= .992; const tq = pz * nx - px * nz; p.h += Math.max(-.06, Math.min(.06, tq * j * .006)); if (-vn > 2.2) { p.hit = Math.max(p.hit, -vn); fx.sparks(p.x + px, p.y + .5, p.z + pz, -vn); } }
}
function collide() {
  const p = player, L = SHAPES[p.shape].L / 2 - .9; buildingsNear(p.x, p.z, 5, near_); parkedNear(p.x, p.z, 8, pk_);
  for (const o of [L, 0, -L]) {
    for (const b of near_) {
      if (Math.abs(b.y - p.y) > 3 && p.y > b.y + 2) continue; const cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o; if (cx < b.x0 - 1 || cx > b.x1 + 1 || cz < b.z0 - 1 || cz > b.z1 + 1) continue;
      let bd = 1e9, bx = 0, bz = 0, ins = false; const { X, Z, n } = b; for (let a = 0, q = n - 1; a < n; q = a++) { const ex = X[q] - X[a], ez = Z[q] - Z[a]; let t = ((cx - X[a]) * ex + (cz - Z[a]) * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = X[a] + ex * t, qz = Z[a] + ez * t, d = Math.hypot(cx - qx, cz - qz); if (d < bd) { bd = d; bx = qx; bz = qz; } if ((Z[a] > cz) !== (Z[q] > cz) && cx < ex * (cz - Z[a]) / ez + X[a]) ins = !ins; }
      if (!ins && bd >= CAR_R) continue; let nx = cx - bx, nz = cz - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (ins) { nx = -nx; nz = -nz; } pushOut(nx, nz, ins ? Math.min(1.2, bd + CAR_R) : CAR_R - bd, bx - p.x, bz - p.z, .22);
    }
    for (const c of pk_) for (const q of [1.25, -1.25]) { const cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o, dx = cx - c.x - Math.sin(c.r) * q, dz = cz - c.z - Math.cos(c.r) * q, d = Math.hypot(dx, dz); if (d < 1.85 && Math.abs(c.y - p.y) < 2) pushOut(dx / (d || 1), dz / (d || 1), 1.85 - d, cx - p.x, cz - p.z, .15); }
  }
}
const TOP = [47, 43, 45, 44, 43];
export function stepPlayer(dt, inp) {
  const p = player, S = surface(p.x, p.z, p.y), sh = SHAPES[p.shape]; p.edge = S.road ? S.e : -1; p.s = S.s; p.road = S.road && !S.dirt;
  const fx_ = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx_; let vf = p.vx * fx_ + p.vz * fz, vr = p.vx * rx + p.vz * rz; const top = TOP[p.shape] * (p.road ? 1 : .5);
  let a = 0; p.brake = false; const gas = inp.gas, br = inp.brake;
  if (gas > 0) a += vf < -.5 ? 15 * gas : 10.5 * gas * Math.max(0, 1 - Math.pow(Math.max(0, vf) / top, 1.7));
  if (br > 0) { if (vf > .6) { a -= 17 * br * (.35 + .65 * weather.grip); p.brake = true; } else a -= 6.5 * br * Math.max(0, 1 + vf / 9); }
  if (inp.hand) { a -= Math.sign(vf) * Math.min(7, Math.abs(vf) / dt * .5); p.brake = true; }
  const hill = wild.on && p.tilt ? -Math.sin(p.tilt) : 0; if (hill) { if (!p.road && hill > .3 && a > 0) a *= Math.max(0, 1 - (hill - .3) * 2.6); if (gas || br || Math.abs(vf) > .4 || !p.road) a -= 9.8 * hill * (p.road ? .34 : 1); } // up is work, down is not
  a -= vf * Math.abs(vf) * .0012 + Math.sign(vf) * Math.min(Math.abs(vf) / dt * .2, p.road ? .55 : 2.1) * (gas ? .4 : 1.6); if (!p.road && Math.abs(vf) > top) a -= Math.sign(vf) * 9;
  vf += a * dt;
  const av = Math.abs(vf), max = .60 / (1 + Math.pow(av / 15, 1.55)); const tgt = inp.steer * max, rate = (Math.abs(tgt) < Math.abs(p.steer) ? 5.5 : 3.2) * dt; p.steer += Math.max(-rate, Math.min(rate, tgt - p.steer));
  let yaw = -vf / sh.wb * Math.tan(p.steer) * (inp.hand && av > 5 ? 1.75 : 1.12); p.h += yaw * dt;
  const grip = (inp.hand ? 5.5 : p.road ? 19 : 10) * weather.grip; const dv = Math.max(-grip * dt, Math.min(grip * dt, vr * (1 - Math.exp(-13 * dt)))); vr -= dv; if (wild.on && !p.road) { const l = (ground(p.x + rx * 1.3, p.z + rz * 1.3) - ground(p.x - rx * 1.3, p.z - rz * 1.3)) / 2.6; if (Math.abs(l) > .32) vr -= 9.8 * dt * l / Math.hypot(1, l); } p.slip = Math.abs(vr);
  const f2 = Math.sin(p.h), z2 = Math.cos(p.h); p.vx = f2 * vf - fz * vr; p.vz = z2 * vf + fx_ * vr; p.vf = vf; p.vr = vr; p.gas = gas;
  const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; collide();
  // edges of bridges, trenches and embankments
  const F = sh.wb * .5; let blocked = false; for (const o of [F, -F]) { const q = surface(p.x + f2 * o, p.z + z2 * o, p.y); if (q.blocked) { blocked = true; break; } }
  if (blocked) {
    const N = nearest(ox, oz, 16, e => city.hot[e] || ground(ox, oz) > 2); const c = surface(ox + f2 * F, oz + z2 * F, p.y).blocked && surface(ox - f2 * F, oz - z2 * F, p.y).blocked;
    if (!c) { p.x = ox; p.z = oz; } const spd = Math.hypot(p.vx, p.vz);
    if (N.e >= 0) { const t = p.vx * N.dx + p.vz * N.dz, lx = p.vx - N.dx * t, lz = p.vz - N.dz * t, ln = Math.hypot(lx, lz); p.vx = N.dx * t * .985; p.vz = N.dz * t * .985; const want = Math.atan2(N.dx * Math.sign(t || 1), N.dz * Math.sign(t || 1)) + (vf < 0 ? Math.PI : 0); let d = want - p.h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.1) p.h += d * Math.min(1, dt * 6); const inn = Math.hypot(N.x - ox, N.z - oz) || 1, on = Math.abs(N.h - p.y) < 1.6 ? 1 : -1; p.x += (N.x - ox) / inn * on * .05; p.z += (N.z - oz) / inn * on * .05; if (ln > 2.5) { p.hit = Math.max(p.hit, ln * .7); fx.sparks(p.x, p.y + .6, p.z, ln); } }
    else { p.vx *= -.2; p.vz *= -.2; } if (spd < .4 && c) { p.y += (ground(p.x, p.z) - p.y) * .2; }
  }
  const B = city.box, mx = B[0] + 40, Mx = B[2] - 40, mz = -B[3] + 40, Mz = -B[1] - 40, may = (x, z) => x >= mx && x <= Mx && z >= mz && z <= Mz || roomFor(x, z);
  if (!may(p.x, p.z)) { p.edgeOfMap = !wild.ready && inWild(p.x, p.z) ? 2 : 1; if (may(ox, oz)) { p.x = ox; p.z = oz; } else { p.x = Math.max(mx, Math.min(Mx, p.x)); p.z = Math.max(mz, Math.min(Mz, p.z)); } p.vx *= -.3; p.vz *= -.3; }
  const yf = surface(p.x + f2 * F, p.z + z2 * F, p.y).y, yr = surface(p.x - f2 * F, p.z - z2 * F, p.y).y, ty = (yf + yr) / 2; p.y += (ty - p.y) * Math.min(1, dt * 14); const bump = p.road ? 0 : Math.min(1, av / 14) * .012 * Math.sin(p.x * 1.7 + p.z * 1.1);
  p.tilt = (p.tilt || 0) + (-Math.atan2(yf - yr, F * 2) - (p.tilt || 0)) * Math.min(1, dt * 12); p.pitch += (-a * .0035 + bump - p.pitch) * Math.min(1, dt * 9); p.roll += (yaw * vf * .0048 + bump - p.roll) * Math.min(1, dt * 8);
  // gearbox for sound and dial
  const G = [0, 9, 16, 24, 33, 60]; while (p.gear < 5 && vf > G[p.gear]) p.gear++; while (p.gear > 1 && vf < G[p.gear - 1] - 1.8) p.gear--; const lo = G[p.gear - 1], r = vf < 0 ? -vf / 9 : (vf - lo * .55) / (Math.min(48, G[p.gear]) - lo * .55); p.rev += (Math.min(1.05, .16 + .84 * Math.max(0, r) + (gas && av < 2 ? .25 * gas : 0)) - p.rev) * Math.min(1, dt * 9);
  if ((p.slip > 3.4 || (inp.hand && av > 4) || (p.brake && av > 16 && br > .9)) && p.road) fx.skid(p); else if (world.white > .35 && av > .5) fx.skid(p, 1); else fx.lift(); if (world.wet > .35 && p.road && av > 7) fx.spray(p, dt * (av - 5) * world.wet * 1.3); if (!p.road && av > 5) fx.dust(p, dt * av * .5); else if (p.slip > 5) fx.smoke(p, dt * 22);
}
let spin = 0;
export function sync(dt) {
  const p = player; p.g.position.set(p.x, p.y + .07, p.z); p.g.rotation.set(p.tilt || 0, p.h, 0); pm.body.rotation.set(p.pitch, 0, p.roll); spin += p.vf * dt / SHAPES[p.shape].r; pm.wheels.forEach((o, k) => { o.rotation.set(spin, k > 1 ? -p.steer : 0, 0); }); { const b = pm.bodies[p.shape].geometry.attributes.iB, on = p.brake ? 1 : 0; if (b.array[0] !== on) { b.array[0] = on; b.needsUpdate = true; } } { const k = Math.max(world.night, world.shade * .55); headL.intensity = k > .25 ? (k - .25) * 210 : 0; } p.under = false; for (const b of [0, 3.4]) { const X = p.x - (p.cx || 0) * b, Z = p.z - (p.cz || 0) * b; near(X, Z, 8, (e, k) => { if (p.under || !city.hot[e] && ground(p.x, p.z) - p.y < 1.2) return; const ex = city.X[k + 1] - city.X[k], ez = city.Z[k + 1] - city.Z[k]; let t = ((X - city.X[k]) * ex + (Z - city.Z[k]) * ez) / (ex * ex + ez * ez || 1e-6); t = t < 0 ? 0 : t > 1 ? 1 : t; if (city.H[k] + (city.H[k + 1] - city.H[k]) * t - p.y > 2.4 && Math.hypot(X - city.X[k] - ex * t, Z - city.Z[k] - ez * t) < city.w[e]) p.under = true; }); } pm.ghost.visible = p.under;
  U.uCar.value.set(p.x, p.y + .8, p.z);
}

// ---------------------------------------------------------------- tyre marks, dust, sparks
function initFx() {
  const N = 900, pos = new Float32Array(N * 12), al = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uNight: U.uNight }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uNight;varying float a;void main(){gl_FragColor=a<0.?vec4(vec3(.30,.33,.38)*(1.-.75*uNight),-a):vec4(.03,.028,.026,a);}' })); m.frustumCulled = false; m.renderOrder = 1; world.scene.add(m);
  let head = 0, last = [null, null]; const PN = 420, P = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), l: new Float32Array(PN), d: new Float32Array(PN), c: new Float32Array(PN * 4), s: new Float32Array(PN) }; let ph = 0, acc = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(P.p, 3)); pg.setAttribute('c', new T.BufferAttribute(P.c, 4)); pg.setAttribute('s', new T.BufferAttribute(P.s, 1));
  const pts = new T.Points(pg, new T.ShaderMaterial({ uniforms: { k: { value: 1 }, uNight: U.uNight }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 c;attribute float s;uniform float k;varying vec4 q;void main(){q=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=s*k/-m.z;}', fragmentShader: 'varying vec4 q;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.;float a=q.a*smoothstep(1.,.2,d);if(a<.01)discard;gl_FragColor=vec4(q.rgb*(q.r>1.5?1.:1.-.62*uNight),a);}' })); pts.frustumCulled = false; pts.renderOrder = 5; world.scene.add(pts);
  const emit = (x, y, z, vx, vy, vz, life, s, r, g_, b, a) => { const i = ph++ % PN; P.p.set([x, y, z], i * 3); P.v.set([vx, vy, vz], i * 3); P.l[i] = P.d[i] = life; P.s[i] = s; P.c.set([r, g_, b, a], i * 4); };
  const wheelPos = (p, s) => { const S = SHAPES[p.shape], o = S.wz[0], w = S.w * .86 * s; return [p.x + Math.sin(p.h) * o - Math.cos(p.h) * w, p.z + Math.cos(p.h) * o + Math.sin(p.h) * w]; };
  return {
    pts, skid(p, snow) { for (const k of [0, 1]) { const [x, z] = wheelPos(p, k ? 1 : -1), q = last[k]; if (q && Math.hypot(x - q[0], z - q[1]) < (snow ? .9 : .35)) continue; if (q && Math.hypot(x - q[0], z - q[1]) < 4) { const i = head++ % N, dx = x - q[0], dz = z - q[1], l = Math.hypot(dx, dz), hw = snow ? .15 : .11, nx = -dz / l * hw, nz = dx / l * hw, y = p.y + .1; pos.set([q[0] - nx, q[2], q[1] - nz, q[0] + nx, q[2], q[1] + nz, x - nx, y, z - nz, x + nx, y, z + nz], i * 12); al.fill(snow ? -.34 : .42, i * 4, i * 4 + 4); g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; } last[k] = [x, z, p.y + .1]; } },
    lift() { last = [null, null]; },
    dust(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .3, z, p.vx * .15 + (Math.random() - .5) * 2, .8 + Math.random(), p.vz * .15 + (Math.random() - .5) * 2, 1.3, 1.6 + Math.random(), .66, .54, .38, .34); } },
    spray(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .25, z, p.vx * .45 + (Math.random() - .5) * 2.4, 1.1 + Math.random() * 1.2, p.vz * .45 + (Math.random() - .5) * 2.4, .55, .7 + Math.random() * .8, .80, .86, .92, .15); } },
    smoke(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .3, z, p.vx * .1, .7, p.vz * .1, 1, 1.2 + Math.random(), .85, .85, .85, .2); } },
    puff(x, y, z) { emit(x + (Math.random() - .5) * .8, y, z + (Math.random() - .5) * .3, .5 + Math.random() * .4, 1.1 + Math.random() * .6, .2, 2.4, .5 + Math.random() * .4, .82, .8, .78, .2); },
    sparks(x, y, z, v) { for (let i = 0; i < Math.min(16, v * 1.6); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * v * .5; emit(x, y, z, Math.cos(a) * s, 2 + Math.random() * 3, Math.sin(a) * s, .35 + Math.random() * .3, .16, 2.4, 1.6, .7, 1); } },
    mist: emit, step(dt, k) { pts.material.uniforms.k.value = k; for (let i = 0; i < PN; i++) { if (P.l[i] <= 0) { P.c[i * 4 + 3] = 0; continue; } P.l[i] -= dt; const f = Math.max(0, P.l[i] / P.d[i]), sp = P.c[i * 4] > 1.5; for (let j = 0; j < 3; j++) P.p[i * 3 + j] += P.v[i * 3 + j] * dt; if (sp) P.v[i * 3 + 1] -= 12 * dt; else P.s[i] += dt * 2.6; P.c[i * 4 + 3] = sp ? f : Math.min(P.c[i * 4 + 3], f * .4); } for (const a of ['position', 'c', 's']) pg.attributes[a].needsUpdate = true; }
  };
}
export const puff = (x, y, z) => fx.puff(x, y, z), mist = (...a) => fx.mist(...a);
export const GILT = '#e2a728'; let washed = false; const gloss = () => { const g = player.paint === GILT; pm.mat.roughness = washed ? .1 : g ? .2 : .34; pm.mat.metalness = g ? .75 : washed ? .3 : .15; pm.mat.envMapIntensity = g ? 1.9 : washed ? 1.5 : 1; };
export function shine(on) { washed = on; gloss(); } // fresh from the car wash
export const stepFx = (dt, k) => fx.step(dt, k);

// ---------------------------------------------------------------- traffic
export const guests = []; // friends' cars, kept up to date by friends.js
export const traffic = { cars: [], target: 0, honk: null, bump: null };
const braked = (g, n) => { const o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(n), 1)); return o; };
const POOLS = 300, TM = [], MAXI = 60; let glow, sigM; const TYPES = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 8], TW = [1.42, 2.6, 0, 0];
function initTraffic() {
  const mat = propMat({ snow: .55 }); world.carGeo.forEach((g, i) => { const m = new T.InstancedMesh(braked(g, MAXI), mat, MAXI); m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; world.scene.add(m); TM.push(m); });
  const g = poolGeo.clone(); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(12).fill(1), 3)); glow = new T.InstancedMesh(g, poolMat, POOLS); glow.setColorAt(0, new T.Color(1, 1, 1)); glow.count = 0; glow.frustumCulled = false; glow.renderOrder = 3; world.scene.add(glow);
  sigM = new T.InstancedMesh(propGeo(G => { cyl(G, 0, 0, 0, .1, .08, 5.2, [.16, .17, .18], 6); pbox(G, 0, 5.1, 1.3, .06, .1, 1.4, [.16, .17, .18]); pbox(G, 0, 4.3, 2.6, .24, 1.15, .2, [.05, .05, .055]); pbox(G, 0, 5.46, 2.6, .30, .06, .3, W, 1); pbox(G, 0, 4.42, 2.6, .27, .9, .1, W, 1); }), propMat({}), 64); sigM.setColorAt(0, new T.Color(1, 1, 1)); sigM.count = 0; sigM.frustumCulled = false; sigM.castShadow = true; world.scene.add(sigM);
}
const A = {}, B2 = {}, C2 = {};
const laneOff = (e, dir, lane) => { const w = city.w[e]; if (!city.one[e]) { const n = Math.max(1, Math.floor((w - .3) / 3.2)); return (w - .4) / n * (n - 1 - Math.min(lane, n - 1) + .5) + .1; } const n = Math.max(1, Math.floor((2 * w - .6) / 3.2)), lw = (2 * w - .7) / n; return n === 1 ? 0 : (Math.min(lane, n - 1) - (n - 1) / 2) * -lw; };
function pose(e, dir, lane, s, o) { at(e, dir > 0 ? s : city.len[e] - s, o); if (dir < 0) { o.dx = -o.dx; o.dz = -o.dz; } const l = laneOff(e, dir, lane); o.x += -o.dz * l; o.z += o.dx * l; return o; }
const endN = (e, d) => d > 0 ? city.b[e] : city.a[e];
function choose(e, d) { // next edge at the end of this one: mostly straight on
  const n = endN(e, d), c = city; at(e, d > 0 ? c.len[e] : 0, A); const hx = A.dx * d, hz = A.dz * d; let tot = 0; const op = [];
  for (let k = c.ns[n]; k < c.ns[n + 1]; k++) { const f = c.ne[k]; if (f === e || !c.street[f] || c.cls[f] === 8) continue; const fd = c.a[f] === n ? 1 : -1; if (c.one[f] && fd < 0) continue; at(f, fd > 0 ? 0 : c.len[f], B2); const dot = hx * B2.dx * fd + hz * B2.dz * fd; if (dot < -.75) continue; const w = Math.pow(Math.max(.02, dot + .8), 2) * (c.cls[f] <= c.cls[e] ? 2 : c.cls[f] === 11 ? .8 : c.cls[e] <= 3 && c.cls[f] >= 6 ? .15 : .6) * (c.name[f] === c.name[e] ? 2.2 : 1); tot += w; op.push([f, fd, dot, w]); }
  if (!op.length) return null; let r = Math.random() * tot; for (const o of op) { r -= o[3]; if (r <= 0) return o; } return op[0];
}
function spawn(px, pz, r0, r1, vis) {
  for (let tr = 0; tr < 12; tr++) {
    const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, want = Math.random(); const n = nearest(x, z, 70, e => city.street[e] && city.cls[e] !== 8 && city.w[e] > 2.7 && (want < .72 ? city.cls[e] <= 4 : true)); if (n.e < 0) continue;
    if (Math.hypot(n.x - px, n.z - pz) < 22 || (vis && vis(n.x, n.z))) continue; const e = n.e, d = city.one[e] || Math.random() < .5 ? 1 : -1, s = d > 0 ? n.s : city.len[e] - n.s, lane = (Math.random() * 3) | 0; pose(e, d, lane, s, C2); if (traffic.cars.some(c => Math.hypot(c.x - C2.x, c.z - C2.z) < 11)) continue;
    let t = TYPES[(Math.random() * TYPES.length) | 0]; if (t > 5 && t < 8 && city.cls[e] > 4) t = 0; const S = SHAPES[t];
    const col = t === 2 ? '#e8d6a4' : t === 6 ? ['#f0efe9', '#3f7fb0', '#d9d9d4'][(Math.random() * 3) | 0] : t === 7 ? ['#d8772c', '#3a6fa8', '#c9c9c4', '#b8322c'][(Math.random() * 4) | 0] : CARCOL[(Math.random() * CARCOL.length) | 0];
    traffic.cars.push({ e, d, s, lane, prev: null, nx: choose(e, d), v: SPEED[city.cls[e]] * .6, k: .82 + Math.random() * .32, t, S, c: new T.Color(col), x: C2.x, z: C2.z, y: C2.h, h: Math.atan2(C2.dx, C2.dz), rx: C2.x - C2.dx * S.wb, rz: C2.z - C2.dz * S.wb, ox: 0, oz: 0, oh: 0, bx: 0, bz: 0, bh: 0, bt: 0, wait: 0, id: Math.random(), hold: -1 }); return true;
  } return false;
}
const holds = new Map(); let clock = 0;
const phase = (hx, hz) => { const g = Math.abs(hz) > Math.abs(hx) ? 0 : 1, t = clock % 22; return g ? (t >= 11 && t < 20 ? 2 : t >= 20 ? 1 : 0) : (t < 9 ? 2 : t < 11 ? 1 : 0); };
export function resetTraffic() { traffic.cars.length = 0; holds.clear(); traffic.fresh = true; }
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
export function stepTraffic(dt, R, vis) {
  const L = traffic.cars, p = player, o = traffic.at || p; clock += dt;
  if (traffic.fresh) { for (let i = 0; i < traffic.target; i++) spawn(o.x, o.z, 25, R, null); traffic.fresh = false; }
  for (let i = L.length - 1; i >= 0; i--) { const c = L[i], d = Math.hypot(c.x - o.x, c.z - o.z); if (d > R + 90 || c.dead || (c.wait > 9 && !vis(c.x, c.z)) || (L.length > traffic.target && (d > R * .7 || traffic.target === 0))) { if (c.hold >= 0) free(c); L.splice(i, 1); } }
  for (let k = 0; k < 2 && L.length < traffic.target; k++) spawn(o.x, o.z, R * .45, R, vis);
  const spd = Math.hypot(p.vx, p.vz);
  for (const c of L) {
    const len = city.len[c.e], cl = city.cls[c.e]; let want = SPEED[cl] * c.k; const rest = len - c.s, nd = endN(c.e, c.d), fx_ = Math.sin(c.h), fz = Math.cos(c.h);
    if (!c.nx && rest < 14) want = Math.min(want, Math.max(0, rest - 5) * .6); if (c.nx) { const turn = c.nx[2]; const vt = turn > .93 ? 99 : turn > .6 ? 9 : turn > .1 ? 6 : 4.4; if (rest < 26 && vt < want) want = Math.min(want, Math.sqrt(vt * vt + 2 * 3.2 * Math.max(0, rest - 5))); }
    const major = cl <= 1 && city.one[c.e] && c.nx && c.nx[2] > .8;
    if (c.nx && degree(nd) > 2 && !major) { // junctions: lights, or first come first served
      const stop = rest - 7.5, sig = city.sig[nd];
      if (sig && stop > -1) { const ph = phase(fx_, fz); if (ph < 2 && !(ph === 1 && stop < c.v * .9)) want = Math.min(want, Math.max(0, stop) * .75); }
      else if (rest < 10 + c.v * 1.3 && c.hold !== nd) { const H = holds.get(nd); if (!H || !H.length || H.every(o => o.e === c.e && o.d === c.d) || c.wait > 5) { if (c.hold >= 0) free(c); c.hold = nd; if (H) H.push(c); else holds.set(nd, [c]); c.hs = 0; } else want = Math.min(want, Math.max(0, stop) * .7); }
    }
    if (c.hold >= 0) { c.hs += dt; if (c.hs > 7 || (c.hold !== nd && c.s > 6)) free(c); }
    let gap = 99, who = null; const look = 7 + c.v * 1.9; // keep distance from whatever is ahead
    for (const Q of guests.length ? [L, guests] : [L]) for (const o of Q) { if (o === c) continue; const dx = o.x + o.ox - c.x, dz = o.z + o.oz - c.z; if (Math.abs(dx) > 45 || Math.abs(dz) > 45 || Math.abs(o.y - c.y) > 3) continue; const f = dx * fx_ + dz * fz, r = Math.abs(dx * -fz + dz * fx_), al = Math.cos(o.h - c.h); if (f > 0 && f < look + 6 && r < 1.55 + f * (al > .5 ? .02 : .0) && (al > -.4 || f < 6)) { const g = f - (c.S.L + o.S.L) / 2; if (g < gap) { gap = g; who = o; } } }
    if (Math.abs(p.y - c.y) < 3) { const dx = p.x - c.x, dz = p.z - c.z, f = dx * fx_ + dz * fz, r = Math.abs(dx * -fz + dz * fx_), pv = Math.max(0, p.vx * fx_ + p.vz * fz); if (f > 0 && f < look + 6 && r < 1.9 + Math.min(1.2, spd * .05)) { const g = f - (c.S.L + 4.6) / 2 + pv * .8; if (g < gap) { gap = g; who = p; } } }
    if (gap < 60) want = Math.min(want, Math.max(0, gap - 2.2) * .8 + (who === p ? 0 : Math.max(0, who.v * Math.cos(who.h - c.h)) * .55)); if (gap < 1.6 && who !== p && !who.guest && who.id < c.id === false && c.wait > 3) want = 1.5;
    if (c.bt > 0) { c.bt -= dt; want = 0; c.v *= Math.exp(-dt * 6); }
    c.brk = want < c.v - .9 || c.v < .3 ? 1 : 0; c.v += Math.max(-9 * dt, Math.min(2.8 * dt, want - c.v)); if (c.v < .02) c.v = 0; c.wait = c.v < .4 ? c.wait + dt : 0;
    if (who === p && c.wait > 2.2 && !c.hk) { c.hk = 1; traffic.honk?.(c); } if (c.v > 3) c.hk = 0;
    c.s += c.v * dt;
    if (c.s >= len) { if (!c.nx) { c.dead = true; continue; } const o = c.s - len; c.prev = [c.e, c.d, c.nx[2]]; c.e = c.nx[0]; c.d = c.nx[1]; c.s = o; c.nx = choose(c.e, c.d); }
    // front axle follows the lane, rounding corners; the rear trails behind
    const L2 = city.len[c.e], rr = Math.min(9, L2 * .45); let t = -1;
    if (c.nx && c.s > L2 - rr) { const r2 = Math.min(rr, city.len[c.nx[0]] * .45); pose(c.e, c.d, c.lane, L2 - rr, A); pose(c.nx[0], c.nx[1], c.lane, r2, B2); t = (c.s - L2 + rr) / (2 * rr); }
    else if (c.prev && c.s < rr) { const r0 = Math.min(9, city.len[c.prev[0]] * .45); const rq = Math.min(r0, rr); if (c.s < rq) { pose(c.prev[0], c.prev[1], c.lane, city.len[c.prev[0]] - rq, A); pose(c.e, c.d, c.lane, rq, B2); t = .5 + c.s / (2 * rq); } }
    if (t >= 0) { const dx = B2.x - A.x, dz = B2.z - A.z, dd = Math.hypot(dx, dz), cr = A.dx * B2.dz - A.dz * B2.dx; let mx = (A.x + B2.x) / 2, mz = (A.z + B2.z) / 2; if (Math.abs(cr) > .12) { const u = (dx * B2.dz - dz * B2.dx) / cr; if (u > 0 && u < dd * 1.5) { mx = A.x + A.dx * u; mz = A.z + A.dz * u; } } const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), q = t * t; C2.x = a * A.x + b * mx + q * B2.x; C2.z = a * A.z + b * mz + q * B2.z; C2.h = A.h + (B2.h - A.h) * t; } else pose(c.e, c.d, c.lane, c.s, C2);
    const wb = c.S.wb; let dx = C2.x - c.rx, dz = C2.z - c.rz, l = Math.hypot(dx, dz) || 1; if (l > wb * 3) { c.rx = C2.x - Math.sin(c.h) * wb; c.rz = C2.z - Math.cos(c.h) * wb; dx = C2.x - c.rx; dz = C2.z - c.rz; l = wb; } dx /= l; dz /= l; if (c.v > .05) { c.rx = C2.x - dx * wb; c.rz = C2.z - dz * wb; c.h = Math.atan2(dx, dz); }
    c.x = c.rx + dx * wb * .5; c.z = c.rz + dz * wb * .5; c.sl = -Math.atan2(C2.h - c.y, wb) * .0; const ny = C2.h; c.py = (c.py ?? 0) * .85 + (c.v > .3 ? (ny - c.y) / Math.max(.02, c.v * dt) : 0) * .15; c.y = ny;
    // knocked by the player
    if (c.bt > 0 || c.ox || c.oz) { c.ox += c.bx * dt; c.oz += c.bz * dt; c.oh += c.bh * dt; const f = Math.exp(-dt * 2.4); c.bx *= f; c.bz *= f; c.bh *= f; if (c.bt <= 0) { const m = Math.hypot(c.ox, c.oz), k = Math.max(0, 1 - 2.4 * dt / (m || 1)); c.ox *= k; c.oz *= k; c.oh *= k; if (m < .03) c.ox = c.oz = c.oh = 0; } }
    hitPlayer(c); for (const o of guests) shove(o, c);
  }
  for (const o of guests) if (o.solid) hitPlayer(o);
  draw(vis);
}
function free(c) { const H = holds.get(c.hold); if (H) { const i = H.indexOf(c); if (i >= 0) H.splice(i, 1); if (!H.length) holds.delete(c.hold); } c.hold = -1; }
function shove(o, c) { // a friend's car knocks traffic aside just as yours does
  const X = c.x + c.ox, Z = c.z + c.oz; if (Math.abs(o.x - X) > 8 || Math.abs(o.z - Z) > 8 || Math.abs(o.y - c.y) > 2 || Math.hypot(o.vx, o.vz) < 1) return; const L = o.S.L / 2 - .9, q = c.S.L / 2 - c.S.w, n = Math.max(1, Math.ceil(q / 1.4)), h = c.h + c.oh, heavy = c.t > 5 && c.t < 8 ? .3 : 1;
  for (const u of [L, 0, -L]) for (let i = -n; i <= n; i++) { let dx = X + Math.sin(h) * q * i / n - o.x - Math.sin(o.h) * u, dz = Z + Math.cos(h) * q * i / n - o.z - Math.cos(o.h) * u; const d = Math.hypot(dx, dz) || 1, m = .92 + c.S.w; if (d >= m) continue; dx /= d; dz /= d; c.ox += dx * (m - d); c.oz += dz * (m - d); const vn = (o.vx - Math.sin(c.h) * c.v - c.bx) * dx + (o.vz - Math.cos(c.h) * c.v - c.bz) * dz; if (vn > 0) { c.bx += dx * vn * .7 * heavy; c.bz += dz * vn * .7 * heavy; c.bt = Math.max(c.bt, 1.4); if (vn > 1.6) fx.sparks((o.x + X) / 2, o.y + .6, (o.z + Z) / 2, vn); } return; }
}
function hitPlayer(c) {
  const p = player; const X = c.x + c.ox, Z = c.z + c.oz; if (Math.abs(p.x - X) > 9 || Math.abs(p.z - Z) > 9 || Math.abs(p.y - c.y) > 2) return; const L = SHAPES[p.shape].L / 2 - .9, h = c.h + c.oh, r = c.S.w, q = c.S.L / 2 - r, n = Math.max(1, Math.ceil(q / 1.4)), cv = [Math.sin(c.h) * c.v + c.bx, Math.cos(c.h) * c.v + c.bz];
  for (const o of [L, 0, -L]) for (let i = -n; i <= n; i++) { const u = q * i / n, cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o, tx = X + Math.sin(h) * u, tz = Z + Math.cos(h) * u; let dx = cx - tx, dz = cz - tz; const d = Math.hypot(dx, dz) || 1, m = .92 + r; if (d >= m) continue; dx /= d; dz /= d; const heavy = c.t > 5 && c.t < 8 ? .2 : .5; p.x += dx * (m - d) * .7; p.z += dz * (m - d) * .7; const vn = (p.vx - cv[0]) * dx + (p.vz - cv[1]) * dz; if (vn < 0) { const j = -vn * 1.15; p.vx += dx * j * (1 - heavy); p.vz += dz * j * (1 - heavy); c.bx -= dx * j * heavy; c.bz -= dz * j * heavy; c.bh += Math.max(-1.6, Math.min(1.6, ((tz - Z) * dx - (tx - X) * dz) * j * -.12)); c.bt = Math.max(c.bt, 1.2 + Math.min(1.5, j * .2)); if (-vn > 1.6) { p.hit = Math.max(p.hit, -vn); if (c.guest) c.push?.(-dx * j * .6, -dz * j * .6); else traffic.bump?.(c, -vn); fx.sparks((cx + tx) / 2, p.y + .6, (cz + tz) / 2, -vn); } return; } }
}
const HEAD = new T.Color(.42, .39, .32), TAIL = new T.Color(.34, .02, .01); let pools = 0;
export function pool(x, y, z, h, w, l, c) { if (pools >= POOLS) return; _q.setFromEuler(_e.set(0, h, 0)); glow.setMatrixAt(pools, _m.compose(_p.set(x, y, z), _q, _s.set(w, 1, l))); glow.setColorAt(pools++, c); } // light lying on the road, for this one picture
const _u = new T.Color(), _w = new T.Color(), under = (x, y, z, h, S, c) => { const m = Math.max(c.r, c.g, c.b, .02); _w.copy(c).multiplyScalar(3.4 / m); if (m < .06) _w.setRGB(.5, 1.6, 3.4); pool(x, y + .2, z, h, S.w * 2.1, S.L * .95, _w); }; // light under the car, in its own colour
function draw(vis) {
  const n = TM.map(() => 0), lit = world.night > .05;
  for (const Q of [guests, traffic.cars]) for (const c of Q) { const m = TM[c.t], i = n[c.t]; if (i >= MAXI) continue; n[c.t]++; const h = c.h + c.oh; _q.setFromEuler(_e.set(-Math.atan(Math.max(-.2, Math.min(.2, c.py || 0))), h, 0)); m.setMatrixAt(i, _m.compose(_p.set(c.x + c.ox, c.y + .06, c.z + c.oz), _q, _s.set(1, 1, 1))); m.setColorAt(i, c.c); m.geometry.attributes.iB.array[i] = c.brk; if (lit) { const f = c.S.L / 2 + 5, b = c.S.L / 2 + 1.5, X = c.x + c.ox, Z = c.z + c.oz, sn = Math.sin(h), cs = Math.cos(h); pool(X + sn * f, c.y + .2, Z + cs * f, h, 3, 7, HEAD); pool(X - sn * b, c.y + .2, Z - cs * b, h, 1.8, 2.4 + c.brk, TAIL); if (c.extra & 2) under(X, c.y, Z, h, c.S, c.c); } if (c.extra & 1) flag({ x: c.x + c.ox, y: c.y, z: c.z + c.oz, h }, c.S, Math.abs(c.v)); }
  if (lit && player.g.visible) { const p = player, b = SHAPES[p.shape].L / 2 + 1.5; pool(p.x - Math.sin(p.h) * b, p.y + .2, p.z - Math.cos(p.h) * b, p.h, 1.9, p.brake ? 3.6 : 2.4, TAIL); if (p.extra & 2) under(p.x, p.y, p.z, p.h, SHAPES[p.shape], _u.set(p.paint)); }
  if (player.extra & 1 && player.g.visible) flag(player, SHAPES[player.shape], Math.abs(player.vf));
  TM.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.iB.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); 
  // signal posts near the car
  let k = 0; const me = traffic.at || player, wetL = lit && world.wet > .2, SC = [[1, .06, .04], [1, .62, .05], [.1, .95, .3]], col = new T.Color();
  for (const nd of city.signals) { const x = city.nx[nd], z = city.nz[nd]; if (Math.abs(x - me.x) > 350 || Math.abs(z - me.z) > 350) continue; for (let q = city.ns[nd]; q < city.ns[nd + 1] && k < 64; q++) { const e = city.ne[q]; if (!city.street[e] || city.cls[e] > 6) continue; const d = city.b[e] === nd ? 1 : -1; if (city.one[e] && d < 0) continue; at(e, d > 0 ? Math.max(0, city.len[e] - 8) : Math.min(8, city.len[e]), A); const hx = A.dx * d, hz = A.dz * d, w = city.w[e] + .7; _q.setFromEuler(_e.set(0, Math.atan2(hz, -hx), 0)); sigM.setMatrixAt(k, _m.compose(_p.set(A.x - hz * w, A.h, A.z + hx * w), _q, _s.set(1, 1, 1))); const s = SC[phase(hx, hz)]; sigM.setColorAt(k++, col.setRGB(s[0], s[1], s[2])); if (wetL) pool(A.x - hz * (w - 2.8), A.h + .2, A.z + hx * (w - 2.8), Math.atan2(hx, hz), 2.2, 5, col.multiplyScalar(.42)); } }
  glow.count = pools; glow.visible = pools > 0; if (pools) glow.instanceMatrix.needsUpdate = glow.instanceColor.needsUpdate = true; pools = 0;
  sigM.count = k; sigM.instanceMatrix.needsUpdate = true; if (sigM.instanceColor) sigM.instanceColor.needsUpdate = true;
}
