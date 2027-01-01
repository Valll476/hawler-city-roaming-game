// Streams the city around the car: road ribbons, buildings, trees, lamps, landmarks, light.
import * as T from '../lib/three.module.min.js';
import { walks, loadWalks, walkGeos, onWalk } from './walks.js';
import { fromTop, city, text, ground, near, edgesNear, nearest, degree, at, outside, MOUND } from './city.js';
import { hi, U, groundMat, moundMat, roadMat, buildMat, propMat, poolMat, signMat, shadeMat, leafShade, lowDetail } from './mats.js';
import { sunAt } from './clock.js';
import SHAPES from './shapes.js';

const CH = 250, TILE = 2000;
export const world = { scene: new T.Scene(), chunks: new Map(), parked: [], quality: 1, shadow: 2048, near: true, detail: null, wild: null, shade: 0, y: 0, flat: [], calm: [] }; // wild: what wild.js adds outside the city; shade: 1 deep in a tunnel; y: how high the light has to look
const { scene } = world;

// ---------------------------------------------------------------- growable geometry
class Geo {
  constructor(spec) { this.spec = spec; this.n = 0; this.cap = 1024; this.ix = []; this.a = {}; for (const [k, s] of Object.entries(spec)) this.a[k] = new Float32Array(this.cap * s); }
  need(n) { if (this.n + n <= this.cap) return; while (this.n + n > this.cap) this.cap *= 2; for (const [k, s] of Object.entries(this.spec)) { const b = new Float32Array(this.cap * s); b.set(this.a[k]); this.a[k] = b; } }
  v(vals) { this.need(1); const i = this.n++; for (const k in this.spec) { const s = this.spec[k], A = this.a[k], q = vals[k]; for (let j = 0; j < s; j++) A[i * s + j] = q[j]; } return i; }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d) { this.ix.push(a, b, c, a, c, d); }
  build() { // floats only where they earn it: normals and colours go out as bytes
    const g = new T.BufferGeometry(), N = this.n, A = this.a, nm = { p: 'position' };
    for (const k in this.spec) {
      if (k === 'aP') continue;
      if (k === 'n' || k === 'aS') { const o = new Int8Array(N * 4), v = A[k]; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.max(-127, Math.min(127, Math.round(v[i * 3 + j] * 127))); g.setAttribute(k === 'n' ? 'normal' : k, new T.BufferAttribute(o, 4, true)); }
      else if (k === 'c' || k === 'aC') { const o = new Uint8Array(N * 4), v = A[k]; for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.max(0, Math.min(255, Math.round(v[i * 3 + j] * 255))); o[i * 4 + 3] = k === 'c' ? 255 : A.aP[i]; } g.setAttribute(k === 'c' ? 'color' : 'aC', new T.BufferAttribute(o, 4, true)); }
      else g.setAttribute(nm[k] || k, new T.BufferAttribute(A[k].slice(0, N * this.spec[k]), this.spec[k]));
    }
    g.setIndex(N > 65535 ? new T.BufferAttribute(new Uint32Array(this.ix), 1) : new T.BufferAttribute(new Uint16Array(this.ix), 1)); return g;
  }
}
const M = {};
const rnd = s => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const UP = [0, 1, 0];

// ---------------------------------------------------------------- lights and sky
const sun = new T.DirectionalLight(0xffffff, 3), hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
const TIMES = {
  day: { sun: [0xffefd9, 3.66, [-.61, .79, .33]], hemi: [0xb6d4f6, 0xcbac88, 1.21], bg: 0xcad8e1, top: 0x326ba9, glow: [.34, .29, .20], night: 0, exp: 1.0 },
  sunset: { sun: [0xffb16a, 4.14, [-.91, .258, .34]], hemi: [0x9fb2db, 0xb58263, 1.19], bg: 0xe3b19a, top: 0x405e98, glow: [1.0, .44, .135], night: .32, exp: .99 },
  night: { sun: [0x9ebaf0, .51, [.57, .72, .34]], hemi: [0x52658b, 0x6b5148, 1.08], bg: 0x252c43, top: 0x050c20, glow: [.05, .06, .09], night: 1, exp: 1.10 }
};
const tone = t => ({ sc: new T.Color(t.sun[0]), si: t.sun[1], d: new T.Vector3(...t.sun[2]).normalize(), hs: new T.Color(t.hemi[0]), hg: new T.Color(t.hemi[1]), hi: t.hemi[2], bg: new T.Color(t.bg), top: new T.Color(t.top), glow: new T.Color().setRGB(...t.glow), n: t.night, e: t.exp });
const TONE = Object.fromEntries(Object.entries(TIMES).map(([k, t]) => [k, tone(t)])), L = tone(TIMES.day), G = tone(TIMES.day), NUM = ['si', 'hi', 'n', 'e'], COL = ['sc', 'hs', 'hg', 'bg', 'top', 'glow'];
const toward = (o, t, k) => { for (const q of NUM) o[q] += (t[q] - o[q]) * k; for (const q of COL) o[q].lerp(t[q], k); o.d.lerp(t.d, k).normalize(); };
let tgt = 'day'; const _c = new T.Color(), _v = new T.Vector3(), lum = c => c.r * .3 + c.g * .59 + c.b * .11;
export const air = { rain: 0, snow: 0, dust: 0, flash: 0 }; // how much of each is in the air right now; weather.js decides
export function setTime(name, snap) { tgt = name; if (snap) { aim(); toward(L, G, 1); } }
function aim() { // what the light should be: the time of day, or where the sun really stands over Hawler, and then the weather in front of it
  if (tgt !== 'now') toward(G, TONE[tgt], 1); else {
    const { alt, az } = sunAt(), up = Math.min(1, Math.max(0, (alt - 5) / 13)), dn = Math.min(1, Math.max(0, (-1 - alt) / 7)), a = Math.max(14.8, alt) * Math.PI / 180, b = az * Math.PI / 180;
    toward(G, TONE.sunset, 1); toward(G, TONE.day, up); if (alt > 5) { const w = Math.max(0, 1 - Math.abs(alt - 24) / 14) * .25; G.si -= w; G.sc.lerp(TONE.sunset.sc, w); } G.d.set(Math.sin(b) * Math.cos(a), Math.sin(a), -Math.cos(b) * Math.cos(a)); toward(G, TONE.night, dn);
  }
  const { rain: r, snow: s, dust: d } = air, c = Math.max(r, s * .85), dayl = 1 - G.n;
  if (c > .001) { G.si *= 1 - .74 * c; const y = lum(G.bg); G.sc.lerp(_c.setRGB(.86, .92, 1), c * .8); G.hs.lerp(_c.setRGB(.62, .70, .80).multiplyScalar(.45 + .55 * dayl), c * .7); G.hi *= 1 + .12 * c * dayl; G.bg.lerp(_c.setRGB(.86, .97, 1.08).multiplyScalar(y * (s > r ? 1.02 : .72)), c * .9); G.top.lerp(_c.setRGB(.80, .95, 1.12).multiplyScalar(y * (s > r ? .78 : .46)), c * .9); G.glow.multiplyScalar(1 - .85 * c); G.n = Math.min(1, G.n + .24 * c * dayl); }
  if (d > .001) { const y = .25 + .75 * dayl; G.si *= 1 - .5 * d; G.sc.lerp(_c.setRGB(1, .70, .40), d * .7); G.hs.lerp(_c.setRGB(.86, .58, .34).multiplyScalar(y), d * .75); G.hg.lerp(_c.setRGB(.55, .38, .24).multiplyScalar(y), d * .5); G.bg.lerp(_c.setRGB(.60, .36, .175).multiplyScalar(.12 + .88 * dayl), d * .92); G.top.lerp(_c.setRGB(.48, .29, .15).multiplyScalar(.10 + .90 * dayl), d * .9); G.glow.multiplyScalar(1 - .5 * d); G.n = Math.min(1, G.n + .14 * d * dayl); }
}
function mixTime(k) { aim(); toward(L, G, k); U.uSkyA.value.copy(L.bg); U.uSkyB.value.copy(L.top); U.uGlow.value.copy(L.glow); if (air.flash > 0) U.uSkyA.value.lerp(_c.setRGB(.75, .82, 1), Math.min(.5, air.flash * .4)); }

// ---------------------------------------------------------------- static scene
let plane;
export function initWorld(renderer) {
  world.r = renderer;
  Object.assign(M, { ground: groundMat(false), area: groundMat(true), mound: moundMat(), road: roadMat(false), walk: roadMat(true), bld: buildMat(), prop: propMat(), propCut: propMat({ cut: true }), leaf: propMat({ cut: true, leaf: 1, side: T.DoubleSide }), palm: propMat({ cut: true, leaf: 2, side: T.DoubleSide }), propLit: propMat({ lit: true }) });
  M.mask = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });
  M.wall = roadMat(false, true); M.wall.side = T.DoubleSide; M.leaf.shadowSide = T.FrontSide; // one side of a leaf is enough for its shadow
  scene.add(sun, sun.target, hemi); sun.castShadow = true; sun.shadow.mapSize.set(world.shadow, world.shadow);
  // in 150 m squares and pushed back a little: as two giant triangles its depth was rounded so badly that whole streets sank into it from some angles
  M.ground.polygonOffset = true; M.ground.polygonOffsetFactor = 1; M.ground.polygonOffsetUnits = 4;
  plane = new T.Mesh(new T.PlaneGeometry(6000, 6000, 40, 40).rotateX(-Math.PI / 2), M.ground); plane.renderOrder = 5; plane.receiveShadow = true; plane.frustumCulled = false; scene.add(plane);
  buildAreas(); buildWalks(); buildMound(); buildSpecials(); initTrees();
}

const AC = ['b59c62', '6f7b3c', 'a89a82', 'b59d78', '7f8a4c', '748748', '8f8a4e', '5d7038', '578a49', 'b0583c', '94845f', 'c2ab87', 'c98f5a', '7c8a4a', '8f8a82', '3d7d92', 'a4936f', 'a7a59d'].map(h => new T.Color('#' + h));
function buildAreas() {
  const G = new Geo({ p: 3, n: 3, c: 3, aK: 1 }), rows = city.areasText.split('\n'); city.areasText = null; world.parks = []; world.lots = []; world.bare = [];
  const read = s => { const q = s.split(' '), o = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) { x += +q[i]; y += +q[i + 1]; o.push(new T.Vector2(x / 10, y / 10)); } return o; };
  for (let r = 1; r < rows.length; r++) {
    const i = rows[r].indexOf(','), rings = rows[r].slice(i + 1).split('|').map(read), base = G.n; let k = +rows[r].slice(0, i); if (k === 8 && Math.abs(T.ShapeUtils.area(rings[0])) > 6e4) k = 5; /* a riding ground, not a pitch */ const c = AC[k];
    if (rings[0].length < 3) continue;
    const h = rnd(r)(), col = [c.r * (.93 + h * .14), c.g * (.95 + h * .1), c.b * (.93 + h * .14)];
    if (k === 9 && SHAPES.race?.some(p => Math.hypot(p[0] - rings[0][0].x, p[1] + rings[0][0].y) < 60)) continue; // the racecourse, drawn by hand
    if (k === 9 && Math.abs(T.ShapeUtils.area(rings[0])) > 22000) { // a running path round a park: only the strip itself is red
      const R = rings[0]; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q.x - p.x, q.y - p.y); if (l < .1) continue; const ux = (q.x - p.x) / l * 2.6, uy = (q.y - p.y) / l * 2.6, v = G.n; for (const [s, a, b] of [[p, -1, 1], [p, -1, -1], [q, 1, -1], [q, 1, 1]]) G.v({ p: [s.x + ux * a * .6 - uy * b, .03, -(s.y + uy * a * .6 + ux * b)], n: UP, c: col, aK: [k] }); G.quad(v, v + 1, v + 2, v + 3); }
      clear(R.map(p => [p.x, -p.y]), 4); continue;
    }
    for (const ring of rings) for (const p of ring) G.v({ p: [p.x, .012, -p.y], n: UP, c: col, aK: [k] });
    const faces = T.ShapeUtils.triangulateShape(rings[0], rings.slice(1)), V = rings.flat();
    for (const [a, b, d] of faces) { const cr = (V[b].x - V[a].x) * (V[d].y - V[a].y) - (V[b].y - V[a].y) * (V[d].x - V[a].x); cr > 0 ? G.tri(base + a, base + b, base + d) : G.tri(base + a, base + d, base + b); }
    if ([1, 4, 5, 7, 10, 14].includes(k) && rings[0].length > 2) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of rings[0]) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      (k === 14 ? world.lots : world.parks).push({ k, ring: rings[0], x0, x1, y0, y1, r });
    }
    if ([8, 9, 14, 15].includes(k)) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of rings[0]) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } world.bare.push({ ring: rings[0], holes: rings.slice(1), x0, x1, y0, y1 }); }
  }
  const m = new T.Mesh(G.build(), M.area); m.renderOrder = 6; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); world.flat.push(m);
}
function buildWalks() { loadWalks(city.pathsText, CH); city.pathsText = null; for (const G of walkGeos(Geo, lin)) if (G.ix.length) { const m = new T.Mesh(G.build(), M.area); m.renderOrder = 6.4; m.receiveShadow = true; scene.add(m); world.flat.push(m); } }
function paving(k) {
  // The street across the foot of the hill is level. Start the climb at its kerb.
  const x = city.X[k], z = city.Z[k], h = city.H[k];
  if (h - ground(x, z) < .1) return h;
  const n = nearest(x, z, 16, e => city.street[e]);
  return n.e < 0 ? h : Math.min(h, n.h + Math.max(0, n.d - city.w[n.e]) * .79);
}
function buildMound() {
  const { MG, MN, MO } = MOUND, g = MOUND.grid(), G = new Geo({ p: 3, n: 3 }), W = MN + 1;
  for (let j = 0; j <= MN; j++) for (let i = 0; i <= MN; i++) {
    const h = (a, b) => g[Math.min(MN, Math.max(0, b)) * W + Math.min(MN, Math.max(0, a))], nx = h(i - 1, j) - h(i + 1, j), nz = h(i, j - 1) - h(i, j + 1), l = Math.hypot(nx, 2 * MG, nz);
    G.v({ p: [MO + i * MG, g[j * W + i] - .05, MO + j * MG], n: [nx / l, 2 * MG / l, nz / l] });
  }
  // The four-metre terrain grid used to pierce the paving on the approaches
  // to the Grand Gate. Give just those strips a finer shelf at the path height.
  // This is the drawing mesh only. The map and driving heights stay unchanged.
  const { X, Z, H, st } = city, apron = new Map(), fine = new Set(), key = (x, z) => x * 1024 + z;
  for (const e of edgesNear(0, 0, -MO)) if (city.cls[e] === 10 && !city.hot[e]) {
    const r = city.w[e] + 3;
    for (let k = st[e]; k < st[e + 1] - 1; k++) {
      if (Math.max(H[k], H[k + 1]) < .1 || Math.min(H[k], H[k + 1]) > city.citadel.h - .05) continue;
      const x = X[k], z = Z[k], a = X[k + 1], b = Z[k + 1], dx = a - x, dz = b - z, l = dx * dx + dz * dz;
      if (l < .001) continue;
      const h0 = paving(k), h1 = paving(k + 1);
      for (let i = Math.ceil(Math.min(x, a) - r); i <= Math.max(x, a) + r; i++) for (let j = Math.ceil(Math.min(z, b) - r); j <= Math.max(z, b) + r; j++) {
        const t = Math.max(0, Math.min(1, ((i - x) * dx + (j - z) * dz) / l)), d = Math.hypot(i - x - t * dx, j - z - t * dz) - city.w[e], id = key(i, j);
        if (d >= 3 || apron.has(id) && apron.get(id).d <= d) continue;
        const g = ground(i, j), h = h0 * (1 - t) + h1 * t, u = Math.max(0, (d - 1) * .5);
        apron.set(id, { d, y: h < 1.25 ? Math.min(g, h) : h + (g - h) * u * u * (3 - 2 * u) });
        for (let p = Math.floor((i - MO - 1) / MG); p <= (i - MO) / MG; p++) for (let q = Math.floor((j - MO - 1) / MG); q <= (j - MO) / MG; q++) fine.add(q * W + p);
      }
    }
  }
  const verts = new Map(), y = (x, z) => apron.get(key(x, z))?.y ?? ground(x, z);
  const point = (x, z) => {
    const id = key(x, z); if (verts.has(id)) return verts.get(id);
    const nx = y(x - 1, z) - y(x + 1, z), nz = y(x, z - 1) - y(x, z + 1), l = Math.hypot(nx, 2, nz);
    const v = G.v({ p: [x, y(x, z) - .05, z], n: [nx / l, 2 / l, nz / l] }); verts.set(id, v); return v;
  };
  for (let j = 0; j < MN; j++) for (let i = 0; i < MN; i++) {
    const a = j * W + i;
    if (fine.has(a)) {
      for (let x = MO + i * MG; x < MO + (i + 1) * MG; x++) for (let z = MO + j * MG; z < MO + (j + 1) * MG; z++) G.quad(point(x, z), point(x, z + 1), point(x + 1, z + 1), point(x + 1, z));
    } else if (g[a] + g[a + 1] + g[a + W] + g[a + W + 1] > .02) G.quad(a, a + W, a + W + 1, a + 1);
  }
  const m = new T.Mesh(G.build(), M.mound); m.receiveShadow = m.castShadow = true; m.renderOrder = -8; scene.add(m);
}

// ---------------------------------------------------------------- roads
const RS = { p: 3, n: 3, aR: 4, aE: 4 }, MAIN = c => c <= 3, SIDE = c => c === 9 ? 0 : c <= 4 ? 2.4 : 1.5;
const rtype = e => { const c = city.cls[e]; return e >= city.nC && c >= 6 ? 1 : c === 9 ? 3 : c === 10 ? 4 : c <= 3 || (c === 11 && city.w[e] > 3) ? (city.one[e] ? 0 : 1) : c === 4 ? (city.one[e] ? 0 : 1) : 2; };
const lift = e => .045 + (11 - (city.cls[e] === 11 ? 3.5 : city.cls[e])) * .008 + (e % 5) * .0014;
const cover = (x, z, h, self) => { // is another carriageway at this height already here?
  const { X, Z, H, w } = city; let hit = false;
  near(x, z, 9, (e, k) => {
    if (hit || e === self) return; const ex = X[k + 1] - X[k], ez = Z[k + 1] - Z[k], l2 = ex * ex + ez * ez || 1e-6; let t = ((x - X[k]) * ex + (z - Z[k]) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (Math.hypot(x - X[k] - ex * t, z - Z[k] - ez * t) < w[e] - .15 && Math.abs(H[k] + (H[k + 1] - H[k]) * t - h) < 1.3) hit = true;
  }); return hit;
};
function roadMeshes(cx, cz) {
  const A = new Geo(RS), W = new Geo(RS), C = new Geo(RS), K = new Geo({ p: 3 }), c = city, nodes = new Map(), x0 = cx * CH, z0 = cz * CH;
  for (const e of edgesNear(x0 + CH / 2, z0 + CH / 2, CH / 2)) {
    const p = c.st[e], q = c.st[e + 1], m = (p + q) >> 1; if (Math.floor(c.X[m] / CH) !== cx || Math.floor(c.Z[m] / CH) !== cz) { continue; }
    const hw = c.w[e], ty = rtype(e), sd = SIDE(c.cls[e]), y = lift(e), len = c.len[e], n = q - p, ja = degree(c.a[e]) > 2 ? 0 : 999, jb = degree(c.b[e]) > 2 ? 0 : 999, sa = c.sig[c.a[e]], sb = c.sig[c.b[e]], hot = c.hot[e];
    for (const nd of [c.a[e], c.b[e]]) { const o = nodes.get(nd); if (!o || c.w[o] < hw) nodes.set(nd, e); }
    const RX = [], RZ = [];
    for (let i = 0; i < n; i++) { // mitred right vectors
      const k = p + i, a = i ? k - 1 : k, b = i < n - 1 ? k + 1 : k; let ax = c.X[k] - c.X[a], az = c.Z[k] - c.Z[a], bx = c.X[b] - c.X[k], bz = c.Z[b] - c.Z[k], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la < 1e-4) { ax = bx; az = bz; la = lb; } if (lb < 1e-4) { bx = ax; bz = az; lb = la; } ax /= la || 1; az /= la || 1; bx /= lb || 1; bz /= lb || 1;
      let rx = -(az + bz), rz = ax + bx; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; const f = Math.min(2, 1 / Math.max(.4, rx * -az + rz * ax)); RX.push(rx * f); RZ.push(rz * f);
    }
    const strip = (G, left, right, y0, y1, t) => {
      for (let i = 0; i < n; i++) {
        const k = p + i, s = c.S[k], E = [s + ja, len - s + jb, sa, sb];
        for (const d of [left, right]) G.v({ p: [c.X[k] + RX[i] * d, (ty === 4 && !hot && c.H[k] > .1 ? paving(k) : c.H[k]) + (d === left ? y0 : y1), c.Z[k] + RZ[i] * d], n: UP, aR: [d, s, hw, t], aE: E });
        if (i && !(e >= c.nC && fromTop(c.X[k], c.Z[k]) < 0 && fromTop(c.X[k - 1], c.Z[k - 1]) < 0)) { const v = G.n; G.quad(v - 4, v - 3, v - 1, v - 2); }
      }
    };
    strip(A, -hw, hw, y, y, ty + (c.cls[e] === 0 ? .25 : 0)); const open = e >= c.nC; // wild.js lays the shoulders outside town
    let flat = true; if (hot) for (let k = p; k < q; k++) if (Math.abs(c.H[k] - ground(c.X[k], c.Z[k])) > .25) flat = false;
    // Fall away gently from each kerb. At a narrow median the nearer kerb wins
    // instead of two coplanar pavements fighting over the same pixels.
    if (sd && flat && !open && ty !== 4) {
      const a = Math.max(.08, hw - .42), b = hw + sd, t = c.cls[e] <= 4 ? 6 : 7, u = .0012 * (e % 5);
      strip(W, -b, -a, .019 + u, .042 + u, t); strip(W, a, b, .042 + u, .019 + u, t);
    }
    if (!flat) for (let i = 0; i < n - 1; i++) {
      const k = p + i, h0 = c.H[k], h1 = c.H[k + 1], g0 = ground(c.X[k], c.Z[k]), g1 = ground(c.X[k + 1], c.Z[k + 1]), hm = (h0 + h1) / 2 - (g0 + g1) / 2;
      if (open && !(c.O[k] && c.O[k + 1])) continue; if (hm < -.12) { const v = K.n, o = hw + .3; for (const j of [0, 1]) for (const d of [-o, o]) K.v({ p: [c.X[k + j] + RX[i + j] * d, .03, c.Z[k + j] + RZ[i + j] * d] }); K.quad(v, v + 1, v + 3, v + 2); }
      if (Math.abs(hm) < .3) continue;
      for (const sg of [-1, 1]) {
        const o = hw + .25, X0 = c.X[k] + RX[i] * o * sg, Z0 = c.Z[k] + RZ[i] * o * sg, X1 = c.X[k + 1] + RX[i + 1] * o * sg, Z1 = c.Z[k + 1] + RZ[i + 1] * o * sg;
        if (cover((X0 + X1) / 2, (Z0 + Z1) / 2, (h0 + h1) / 2, e)) continue;
        const nx = RX[i] * sg, nz = RZ[i] * sg, box = (t0, b0, t1, b1, th) => { // a wall slab with a top face
          const N = [nx, 0, nz], v = C.n, s0 = c.S[k], s1 = c.S[k + 1], tx = nx * th, tz = nz * th;
          for (const [x, yy, z, s] of [[X0, t0, Z0, s0], [X1, t1, Z1, s1], [X1, b1, Z1, s1], [X0, b0, Z0, s0]]) C.v({ p: [x, yy, z], n: [-nx, 0, -nz], aR: [0, s, 1, 8], aE: [99, 99, 0, 0] });
          for (const [x, yy, z, s] of [[X0 + tx, t0, Z0 + tz, s0], [X1 + tx, t1, Z1 + tz, s1], [X1 + tx, b1, Z1 + tz, s1], [X0 + tx, b0, Z0 + tz, s0]]) C.v({ p: [x, yy, z], n: N, aR: [0, s, 1, 8], aE: [99, 99, 0, 0] });
          for (const [x, yy, z, s] of [[X0, t0, Z0, s0], [X1, t1, Z1, s1], [X1 + tx, t1, Z1 + tz, s1], [X0 + tx, t0, Z0 + tz, s0]]) C.v({ p: [x, yy, z], n: UP, aR: [0, s, 1, 8], aE: [99, 99, 0, 0] });
          for (const w of [0, 4, 8]) C.quad(v + w, v + w + 1, v + w + 2, v + w + 3);
        };
        if (hm > 0) { const open = c.O[k] || c.O[k + 1]; box(h0 + .85, open ? h0 - 1.1 : g0 - .1, h1 + .85, open ? h1 - 1.1 : g1 - .1, .35); }
        else if (![0, .5, 1].some(f => cover(X0 + (X1 - X0) * f + nx * .5, Z0 + (Z1 - Z0) * f + nz * .5, 0, e) || cover(X0 + (X1 - X0) * f - nx, Z0 + (Z1 - Z0) * f - nz, 0, e))) box(g0 + .75, h0, g1 + .75, h1, .3); else box(g0, h0, g1, h1, .3);
      }
      if (hm > 3.2 && (c.O[k] !== c.O[k + 1])) { // pier line where the span opens
        const v0 = c.O[k] ? k : k + 1, i0 = v0 - p; for (const d of [-.6, 0, .6]) pier(C, c.X[v0] + RX[i0] * d * hw, c.Z[v0] + RZ[i0] * d * hw, c.H[v0] - 1);
      }
    }
    if (!flat) for (let i = 0; i < n - 1; i++) if (c.O[p + i] && c.H[p + i] > 2) { // underside slab so spans have thickness
      const k = p + i, v = C.n; for (const j of [0, 1]) for (const d of [-hw, hw]) C.v({ p: [c.X[k + j] + RX[i + j] * d, c.H[k + j] - 1, c.Z[k + j] + RZ[i + j] * d], n: [0, -1, 0], aR: [0, 0, 1, 8], aE: [99, 99, 0, 0] }); C.quad(v, v + 2, v + 3, v + 1);
    }
  }
  const D = {};
  for (const [nd, e] of nodes) { // junction discs
    if (degree(nd) < 2) continue; const hw = c.w[e], x = c.nx[nd], z = c.nz[nd], h = c.nh[nd], st = c.a[e] === nd, len = c.len[e], g = ground(x, z);
    at(e, st ? Math.min(6, len) : Math.max(0, len - 6), D); const run = Math.min(6, len) || 1, sl = c.hot[e] || g > .1 ? (D.h - h) / run : 0, ux = (D.x - x) / run, uz = (D.z - z) / run, ty = rtype(e), dt = ty === 3 ? 3 : ty === 4 ? 4 : ty === 2 ? 2 : 5;
    const disc = (G, r, yy, t) => { const v0 = G.v({ p: [x, h + yy, z], n: UP, aR: [0, 0, r, t], aE: [0, 0, 0, 0] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, ox = Math.cos(a) * r, oz = Math.sin(a) * r; G.v({ p: [x + ox, h + yy + sl * (ox * ux + oz * uz), z + oz], n: UP, aR: [0, 0, r + 9, t], aE: [0, 0, 0, 0] }); G.tri(v0, v0 + 1 + (i + 1) % 14, v0 + 1 + i); } };
    disc(A, hw, lift(e) - .003, dt + (c.cls[e] === 0 ? .25 : 0)); if (e >= c.nC) continue; if (SIDE(c.cls[e]) && Math.abs(h - g) < .2 && ty !== 4) disc(W, hw + SIDE(c.cls[e]), .017, c.cls[e] <= 4 ? 6 : 7);
    if (h - g < -.25) { const v0 = K.v({ p: [x, .03, z] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; K.v({ p: [x + Math.cos(a) * hw, .03, z + Math.sin(a) * hw] }); K.tri(v0, v0 + 1 + (i + 1) % 14, v0 + 1 + i); } }
  }
  const out = []; const add = (G, m, ro, cast) => { if (!G.ix.length) return; const o = new T.Mesh(G.build(), m); o.renderOrder = ro; o.receiveShadow = true; o.castShadow = !!cast; out.push(o); };
  add(K, M.mask, -20); add(A, M.road, -7); add(W, M.walk, -6); add(C, M.wall, 0, true); return out;
}
function pier(C, x, z, h) { const r = .7; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, b = (i + 1) / 6 * 6.2832, v = C.n; for (const [t, y] of [[a, h], [b, h], [b, 0], [a, 0]]) C.v({ p: [x + Math.cos(t) * r, y, z + Math.sin(t) * r], n: [Math.cos(t), 0, Math.sin(t)], aR: [0, 0, 1, 8], aE: [99, 99, 0, 0] }); C.quad(v, v + 1, v + 2, v + 3); } }

// ---------------------------------------------------------------- building data
const tiles = new Map();
function tileFor(tx, ty) {
  const k = tx + '_' + ty; let t = tiles.get(k); if (t) { t.used = performance.now(); return t; }
  t = { ready: false, used: performance.now(), cells: new Map() }; tiles.set(k, t);
  const from = [city.tiles.has(k) && 'data/b/', city.safin.tiles.includes(k) && 'data/safin/b/'].filter(Boolean); if (!from.length) { t.ready = true; return t; }
  const get = (d, n) => text(`${d}${k}.csv`).catch(() => n ? new Promise(r => setTimeout(r, 1500)).then(() => get(d, n - 1)) : '');
  Promise.all(from.map(d => get(d, 4))).then(l => { for (const txt of l) parseTile(t, txt, tx * TILE, ty * TILE); t.ready = true; });
  if (tiles.size > (world.quality < .8 ? 14 : 30)) { const old = [...tiles].filter(e => e[1].ready).sort((a, b) => a[1].used - b[1].used)[0]; if (old) tiles.delete(old[0]); }
  return t;
}
const HIDE = new Set(SHAPES.hide.map(p => Math.round(p[0]) + ',' + Math.round(p[1]))), hidden = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (HIDE.has((Math.round(x) + i) + ',' + (Math.round(z) + j))) return true; return false; };
// something solid that is drawn elsewhere: an outline cars cannot enter and nothing is planted in
export function solid(R, h = 6) { const n = R.length, X = Float32Array.from(R, p => p[0]), Z = Float32Array.from(R, p => p[1]), b = { k: 5, h, n, X, Z, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), id: 90000 + (solid.n = (solid.n || 0) + 1), gone: 1 }, k = Math.floor((b.x0 + b.x1) / 2 / CH) + ',' + Math.floor((b.z0 + b.z1) / 2 / CH); let l = solids.get(k); if (!l) solids.set(k, l = []); l.push(b); return b; }
const solids = new Map();
const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
// the housing towns keep to their own colours, some of them to tiled roofs, and their blocks to rows of balconies
const TOWN = { eng: { c: ['#e9dfc8', '#dccba6', '#c98f6a', '#e4d4b4'], t: ['#7b4a3d', '#6e463b', '#855543'] }, ita: { c: ['#e7c88e', '#dfa772', '#efe0bd', '#d98f6c', '#e9d3a2'], t: ['#ab6e4e', '#9f6245', '#b67b58'] }, drm: { c: ['#efe9dc', '#e6dcc6', '#f3efe6', '#dccfb4'], t: ['#5c6268', '#7a4a38', '#6a6f58'], part: .5 }, zan: { c: ['#f1eadb', '#e8dcc2', '#e3e6e4'], t: ['#5f6f7a', '#6b5a50', '#4f6470'], part: .8 }, leb: { c: ['#efd9b8', '#e9c7a0', '#f1e6cf', '#e2b08a'], t: ['#955c49', '#8b5444'], flats: 1 }, naz: { c: ['#f1e7d4', '#e8b988', '#efe0c6'], flats: 1 }, lal: { c: ['#f0ede4', '#cdd9de', '#e9e2d0'], flats: 1 } };
const TOWNS = SHAPES.zone.map(([n, R]) => { const X = R.map(p => p[0]), Z = R.map(p => p[1]), t = TOWN[n]; return { c: t.c.map(h => lin(h)), t: t.t && t.t.map(h => lin(h)), part: t.part || 1, flats: t.flats, R, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
const townAt = (x, z) => TOWNS.find(t => { if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1) return false; let s = false; for (let a = 0, b = t.R.length - 1; a < t.R.length; b = a++) { const p = t.R[a], q = t.R[b]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) s = !s; } return s; });
// the four corners of a house for a tiled roof, first side the longest; nothing when it is far from square
function corners({ X, Z, n }) { let li = 0, ll = 0, ar = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], Z[j] - Z[i]); ar += (X[i] - X[0]) * (Z[j] - Z[0]) - (X[j] - X[0]) * (Z[i] - Z[0]); if (l > ll) { ll = l; li = i; } } const j = (li + 1) % n, dx = (X[j] - X[li]) / ll, dz = (Z[j] - Z[li]) / ll; let a0 = 1e9, a1 = -1e9, d0 = 1e9, d1 = -1e9; for (let i = 0; i < n; i++) { const x = X[i] - X[li], z = Z[i] - Z[li], a = x * dx + z * dz, d = x * dz - z * dx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); } return Math.abs(ar) / 2 > .7 * (a1 - a0) * (d1 - d0) ? { x: X[li], z: Z[li], dx, dz, a0, a1, d0, d1 } : null; }
function tiled(G, q, y, c, brick) {
  const e = .55, a0 = q.a0 - e, a1 = q.a1 + e, d0 = q.d0 - e, d1 = q.d1 + e, L = a1 - a0, W = d1 - d0, w = Math.min(L, W), h = Math.min(4, w * .3), am = (a0 + a1) / 2, dm = (d0 + d1) / 2, P = (a, d, t) => [q.x + q.dx * a + q.dz * d, y + t, q.z + q.dz * a - q.dx * d], Q = [P(a0, d0, 0), P(a1, d0, 0), P(a1, d1, 0), P(a0, d1, 0)], [S0, S1] = L >= W ? [P(a0 + w / 2, dm, h), P(a1 - w / 2, dm, h)] : [P(am, d0 + w / 2, h), P(am, d1 - w / 2, h)], sl = Math.hypot(w / 2, h);
  const face = (V, len) => { const u = V[1].map((v, i) => v - V[0][i]), v = V[2].map((v, i) => v - V[1][i]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1, n = N.map(v => v / l), b = G.n, U = V.length === 4 ? [w / 2, 0, len, len - w / 2] : [len / 2, 0, len], T1 = V.length === 4 ? [0, sl, sl, 0] : [0, sl, sl]; V.forEach((p, i) => G.v({ p, n, c, aB: [U[i], T1[i], 28, 0], aH: [-1] })); V.length === 4 ? G.quad(b, b + 1, b + 2, b + 3) : G.tri(b, b + 1, b + 2); };
  if (L >= W) { face([S0, Q[0], Q[1], S1], L); face([S1, Q[1], Q[2]], W); face([S1, Q[2], Q[3], S0], L); face([S0, Q[3], Q[0]], W); } else { face([S0, Q[0], Q[1]], L); face([S0, Q[1], Q[2], S1], W); face([S1, Q[2], Q[3]], L); face([S1, Q[3], Q[0], S0], W); }
  for (let i = 0; i < 4; i++) { const p = Q[i], r = Q[(i + 1) % 4], l = Math.hypot(r[0] - p[0], r[2] - p[2]) || 1, n = [-(r[2] - p[2]) / l, 0, (r[0] - p[0]) / l], b = G.n; for (const [g, t] of [[p, .02], [p, -.26], [r, -.26], [r, .02]]) G.v({ p: [g[0], g[1] + t, g[2]], n, c: WHITE, aB: [0, 0, 20, 0], aH: [-1] }); G.quad(b, b + 1, b + 2, b + 3); }
  if (brick) { const [x, , z] = P(a0 + L * .28, dm, 0); box(G, x, y, z, .42, .42, h + .9, Math.atan2(q.dz, q.dx), [.36, .16, .1]); }
}
function parseTile(t, txt, ox, oy) {
  const rows = txt.split('\n');
  for (let r = 1; r < rows.length; r++) {
    const i = rows[r].indexOf(','), j = rows[r].indexOf(',', i + 1), q = rows[r].slice(j + 1).split(' '), n = q.length / 2; if (n < 3) continue;
    const X = new Float32Array(n), Z = new Float32Array(n); let x = 0, y = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, mx = 0, mz = 0;
    for (let k = 0; k < n; k++) { x += +q[2 * k]; y += +q[2 * k + 1]; const a = X[k] = ox + x / 10, b = Z[k] = -(oy + y / 10); x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, b); z1 = Math.max(z1, b); mx += a; mz += b; }
    let h = +rows[r].slice(i + 1, j) / 10; if (h > 30) h = 30 + (h - 30) * .5; // keep towers inside the camera's reach
    const lim = (v, a) => Math.min(a + 7, Math.max(a, v)), cx = lim(Math.floor(mx / n / CH), ox / CH), cz = lim(Math.floor(mz / n / CH), -oy / CH - 8), k = cx + ',' + cz; let l = t.cells.get(k); if (!l) t.cells.set(k, l = []);
    const b = { k: +rows[r].slice(0, i), h, n, X, Z, x0, x1, z0, z1, id: r }; if (hidden((x0 + x1) / 2, (z0 + z1) / 2)) { b.gone = 1; if (SHAPES.open.some(p => Math.hypot(p[0] - (x0 + x1) / 2, p[1] - (z0 + z1) / 2) < 1.5)) b.k = 8; } else { const w = townAt((x0 + x1) / 2, (z0 + z1) / 2); if (w) { b.town = w; if (w.flats && h > 12) b.k = 16; if (w.t && (b.k === 0 || b.k === 2 || b.k === 16) && (r * 37 % 100) / 100 < w.part) b.tile = corners(b); } } l.push(b);
  }
}

// ---------------------------------------------------------------- building meshes
const PAL = {
  0: ['c8ad89', 'e2d6bd', 'bd9c72', 'd2b796', 'eddfc7', 'bfae9a', 'e1c7a5', 'a88f6f', 'dcc7a4', 'c79570', 'bcb9b1'], 1: ['d8d2c6', 'b9c0c4', 'e6ddcd', 'a9b4bb', 'c8b79f', 'dfe1df'], 2: ['d9c9ac', 'af9775', 'e5dfcf', 'a89279', 'c4b8a5', '998a7a'],
  3: ['b8bcbc', '9fb0b8', 'c8c0b0', 'a8a49a', 'b59f86'], 4: ['ead9b5', 'e6cf9f', 'dcc496'], 5: ['dfc898', 'd9bf8e', 'e0d3b6'], 6: ['dcc59c', 'e2d2b0'], 7: ['b89a74', 'c4a882', 'ad8f6a', 'bfa27c'], 8: ['a9a296'], 9: ['cfe0d8'], 10: ['e4dccb', 'cfd3d4', 'd9c9ae']
};
const col = {}; for (const k in PAL) col[k] = PAL[k].map(h => { const c = new T.Color('#' + h); return [c.r, c.g, c.b]; });
const BS = { p: 3, n: 3, c: 3, aB: 4, aH: 1 };
const HUT = [lin('#2d5a4a'), lin('#5a3a28'), lin('#7d8a92'), lin('#34506e'), lin('#6b2f2a')], TANK = [lin('#9c3f33'), lin('#2f6fb0'), lin('#e9e6df'), lin('#e9e6df'), lin('#8d9296')], GOLD = lin('#c99a34'), TURQ = lin('#2f9aa0'), DOMEB = lin('#3f6fa8'), WHITE = lin('#efe9dc');
function box(G, cx, y, cz, a, b, h, r, c, flag = -1, K = 20) { // 34 tank, 35 cooler, 38–40 stairwell, door and pane

  const ca = Math.cos(r), sa = Math.sin(r), P = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [cx + u * ca - v * sa, cz + u * sa + v * ca]);
  const t = G.n; for (const p of P) G.v({ p: [p[0], y + h, p[1]], n: UP, c, aB: K === 35 ? [(G.n - t) % 4 === 0 || (G.n - t) % 4 === 3 ? -a : a, (G.n - t) % 4 < 2 ? -b : b, 36, 0] : [0, 0, 20, 0], aH: [flag] }); G.quad(t + 3, t + 2, t + 1, t);
  for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], nx = q[1] - p[1], nz = p[0] - q[0], l = Math.hypot(nx, nz) || 1, N = [nx / l, 0, nz / l], v = G.n; for (const [w, yy] of [[p, y + h], [q, y + h], [q, y], [p, y]]) G.v({ p: [w[0], yy, w[1]], n: N, c, aB: [w === p ? 0 : l, yy - y, K, 0], aH: [flag] }); G.quad(v, v + 1, v + 2, v + 3); }
}
// which way a turned shape faces at both ends of each piece of its outline: one bend where it curves, an edge where it is sharp
export function outlineN(prof) { const N = []; for (let j = 0; j < prof.length - 1; j++) { const a = prof[j + 1][1] - prof[j][1], b = prof[j][0] - prof[j + 1][0], l = Math.hypot(a, b) || 1; N.push([a / l, b / l]); } const mid = (p, q) => { if (!q || p[0] * q[0] + p[1] * q[1] < .84) return p; const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }; return N.map((p, j) => [mid(p, N[j - 1]), mid(p, N[j + 1])]); }
function lathe(G, x, y, z, prof, c, seg = 12, flag = -1, K = 20) { // prof: [r, h] from bottom to top
  const Q = outlineN(prof); for (let j = 0; j < prof.length - 1; j++) {
    const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], [A, B] = Q[j], cc = prof[j][2] || c, v = G.n;
    for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319, cs = Math.cos(a), sn = Math.sin(a); G.v({ p: [x + cs * r0, y + h0, z + sn * r0], n: [cs * A[0], A[1], sn * A[0]], c: cc, aB: [a, h0, K, 0], aH: [flag] }); G.v({ p: [x + cs * r1, y + h1, z + sn * r1], n: [cs * B[0], B[1], sn * B[0]], c: cc, aB: [a, h1, K, 0], aH: [flag] }); if (i) { const k = v + i * 2; G.quad(k - 2, k - 1, k + 1, k); } }
  }
}
const dome = (r, sq = 1, n = 6) => { const o = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; o.push([Math.max(.02, Math.cos(a) * r), Math.sin(a) * r * sq]); } o.push([.12, r * sq], [.02, r * sq + 1.6]); return o; };
function minaret(G, x, y, z, H, c, cap) { const r = 1.25; lathe(G, x, y, z, [[r * 1.3, 0], [r * 1.2, H * .18], [r, H * .2], [r * .85, H * .66], [r * 1.7, H * .7, cap], [r * 1.7, H * .73, WHITE], [r * .7, H * .735], [r * .62, H * .87], [r * .95, H * .88, cap], [.1, H], [.02, H + 1.2, GOLD]], c, 10); }

const SS = { p: 3, aS: 3 }; let shadeG;
function skirt(S, X, Z, n) { // a strip of shade round the foot of a house
  const v = S.n; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; let ax = X[i] - X[a], az = Z[i] - Z[a], bx = X[b] - X[i], bz = Z[b] - Z[i]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; let mx = -az - bz, mz = ax + bx; const q = Math.max(.45, (mx * mx + mz * mz) / 2), y = ground(X[i], Z[i]) + .15; mx *= 1.7 / q; mz *= 1.7 / q; S.v({ p: [X[i], y, Z[i]], aS: [0, 0, 0] }); S.v({ p: [X[i] + mx, y, Z[i] + mz], aS: [1, 0, 0] }); }
  for (let i = 0; i < n; i++) { const a = v + i * 2, b = v + (i + 1) % n * 2; S.quad(a, a + 1, b + 1, b); }
}
// the walls of a house, piece by piece: a long row is several houses side by side, each with its own colour, stone and windows
export function facade(b) {
  const { X, Z, n, k } = b, R = rnd(b.id * 7 + ((b.x0 * 13) | 0)), sd = Math.floor(R() * 251) / 251, pal = b.town ? b.town.c : col[k], br = .9 + R() * .18, tint = (s, q) => { const c = pal[(s * pal.length) | 0]; return [c[0] * q, c[1] * q, c[2] * q]; }, c0 = tint(sd, br), out = []; let u = sd * 9;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = X[j] - X[i], dz = Z[j] - Z[i], L = Math.hypot(dx, dz); if (L < .05) continue; const P = k === 0 && L > 23 && !b.tile ? Math.round(L / 10.5) : 1, l = L / P, tx = dx / L, tz = dz / L;
    for (let p = 0; p < P; p++) {
      const own = p > 0 && p < P - 1, s = own ? (Math.round(sd * 251) + i * 37 + p * 83 + 11) % 251 / 251 : sd, bay = k === 16 ? 4.1 : k === 0 ? 3 + s * .9 : k === 2 || k === 5 ? 2.9 : 0, few = bay && k !== 16 && l < 1.3, nb = bay && !few ? Math.max(1, Math.round(l / bay)) : 0;
      if (k === 16 && !i) u = 0; if (bay && k !== 16) u = Math.ceil(u / bay + .01) * bay - (few ? l / 2 : 0); const m = nb ? nb * bay : l; // whole windows on every wall, none round a corner
      out.push({ i, p, P, x: X[i] + tx * l * p, z: Z[i] + tz * l * p, tx, tz, nx: -tz, nz: tx, l, L, sd: s, SD: Math.round(s * 251), bay, nb, u, m, c: own ? tint(s, br * (.94 + s * .12)) : c0 }); u += m;
    }
  }
  return out;
}
export const floorsOf = (k, H) => { const n = Math.max(1, Math.floor(H / 2.97)); return k === 0 ? Math.min(3.45, H / n) : k === 1 ? 3.4 : 3.45; };
// the window of one bay, as the shader draws it
export function windowOf(w, k, H, c, f) { const q1 = hi(901, 1, w.SD), q2 = hi(902, 2, w.SD), q3 = hi(903, 3, w.SD), r = hi(Math.round(w.u / w.bay) + c, f, w.SD), s1 = 2.52 + .22 * q2; return { has: r >= (k === 0 ? .17 : .05) && f * floorsOf(k, H) + s1 + .34 <= H, w: (.56 + .34 * q1) * (k === 0 ? 1 : 1.12) * (r >= .86 ? .62 : 1) * w.l / w.m, s0: q3 > .84 ? .30 : .98, s1, arc: q3 < .16, r }; }
// Fit the whole base on the roof. Even if its centre is on the building,
// an outside corner or a courtyard can cut right across a unit.
function fits(b, x, z, a, d, tx, tz) {
  if (!insideB(b, x, z, 0)) return false;
  let u, v;
  for (let i = b.n; i >= 0; i--) {
    const j = i % b.n, dx = b.X[j] - x, dz = b.Z[j] - z, p = tx * dx + tz * dz, q = tz * dx - tx * dz;
    if (i !== b.n && Math.min(p, u) < a && Math.max(p, u) > -a && Math.min(q, v) < d && Math.max(q, v) > -d &&
        Math.abs(p * v - q * u) < a * Math.abs(q - v) + d * Math.abs(p - u)) return false;
    u = p; v = q;
  }
  return true;
}
// Keep a little room between boxes, even when one is turned across the other.
export function roofRoom(b, used, x, z, a, d, tx, tz) {
  if (b.cuts) {
    const [u, v] = b.cutT, reach = a * Math.abs(tx * u + tz * v) + d * Math.abs(tx * v - tz * u) + .18;
    for (const p of b.cuts) if (Math.abs((x - p[0]) * u + (z - p[1]) * v) < reach) return false;
  }
  for (const q of used) {
    const dx = q[0] - x, dz = q[1] - z, u = q[4], v = q[5], cs = Math.abs(tx * u + tz * v), sn = Math.abs(tx * v - tz * u);
    if (Math.abs(dx * tx + dz * tz) < a + q[2] * cs + q[3] * sn + .18 && Math.abs(dx * tz - dz * tx) < d + q[3] * cs + q[2] * sn + .18 &&
        Math.abs(dx * u + dz * v) < q[2] + a * cs + d * sn + .18 && Math.abs(dx * v - dz * u) < q[3] + d * cs + a * sn + .18) return false;
  }
  if (!fits(b, x, z, a + .40, d + .40, tx, tz)) return false;
  used.push([x, z, a, d, tx, tz]); return true;
}
function coping(G, S, b, g, roof, c, lip) { // the top of a wall has a thickness
  const { X, Z, n } = b, y = g + b.h + .02 + b.sd * .03, O = [], I = []; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, e = (i + 1) % n; let ax = X[i] - X[a], az = Z[i] - Z[a], bx = X[e] - X[i], bz = Z[e] - Z[i]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; let mx = -az - bz, mz = ax + bx; const q = Math.max(.5, (mx * mx + mz * mz) / 2); mx /= q; mz /= q; O.push([X[i] + mx * .07, Z[i] + mz * .07]); I.push([X[i] - mx * .24, Z[i] - mz * .24]); }
  // Shade at the inside foot of the parapet. Skip insets on notched or narrow roofs.
  if (n === 4 && b.x1 - b.x0 > 5 && b.z1 - b.z0 > 5) {
    const v = S.n, yf = g + roof + .012; let ok = true;
    for (let i = 0; i < n; i++) {
      const x = X[i] + (I[i][0] - X[i]) * 4, z = Z[i] + (I[i][1] - Z[i]) * 4;
      if (!insideB(b, x, z, 0)) ok = false;
      S.v({ p: [I[i][0], yf, I[i][1]], aS: [0, 0, -.5] }); S.v({ p: [x, yf, z], aS: [1, 0, -.5] });
    }
    if (ok) for (let i = 0; i < n; i++) { const a = v + i * 2, d = v + (i + 1) % n * 2; S.quad(a, d, d + 1, a + 1); } else S.n = v;
  }
  const v0 = G.n, B = [0, 0, 20, 0], F = [-1]; for (let i = 0; i < n; i++) for (const p of [O[i], I[i]]) G.v({ p: [p[0], y, p[1]], n: UP, c, aB: B, aH: F });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = v0 + i * 2, d = v0 + j * 2, dx = X[j] - X[i], dz = Z[j] - Z[i], l = Math.hypot(dx, dz); if (l < .05) continue; G.quad(a, d, d + 1, a + 1); const N = [-dz / l, 0, dx / l], M = [dz / l, 0, -dx / l]; let v = G.n; for (const [p, h] of [[I[i], y], [I[j], y], [I[j], g + roof], [I[i], g + roof]]) G.v({ p: [p[0], h, p[1]], n: M, c, aB: B, aH: F }); G.quad(v, v + 1, v + 2, v + 3); if (lip) { v = G.n; for (const [p, h] of [[O[i], y], [O[i], y - .16], [O[j], y - .16], [O[j], y]]) G.v({ p: [p[0], h, p[1]], n: N, c, aB: B, aH: F }); G.quad(v, v + 1, v + 2, v + 3); } }
}
function* bldMesh(list, roofs) {
  const G = new Geo(BS), S = new Geo(SS); let cnt = 0;
  for (const b of list) {
    const { X, Z, n } = b, R = rnd(b.id * 7 + ((b.x0 * 13) | 0)), sd = Math.floor(R() * 251) / 251, k = b.k, pal = b.town ? b.town.c : col[k], c = pal[(sd * pal.length) | 0], H = b.h, hh = k === 16 ? H + 40 : H, br = .9 + R() * .18, wc = [c[0] * br, c[1] * br, c[2] * br];
    let g = 1e9; for (let i = 0; i < n; i++) g = Math.min(g, ground(X[i], Z[i])); b.y = g; if (b.gone) continue; if (k !== 8) skirt(S, X, Z, n); const roof = k === 8 || k === 9 ? H : H - (k === 1 || k === 10 ? 1 : .7); let u = sd * 9;
    if (k === 8) { for (let i = 0; i < n; i++) box(G, X[i], g, Z[i], .15, .15, H, 0, [.6, .6, .6]); }
    else for (const w of facade(b)) {
      const N = [w.nx, 0, w.nz], v = G.n, x = w.x + w.tx * w.l, z = w.z + w.tz * w.l, u = w.u; for (const [a, d, y, q, h] of [[w.x, w.z, H, u, H], [w.x, w.z, -.3, u, 0], [x, z, -.3, u + w.m, 0], [x, z, H, u + w.m, H]]) G.v({ p: [a, g + y, d], n: N, c: w.c, aB: [q, h, k, w.sd], aH: [hh] }); G.quad(v, v + 1, v + 2, v + 3);
    }
    b.sd = sd; if (!b.tile && (k <= 2 || k === 5 || k === 7 || k === 10) && H > 2.4) coping(G, S, b, g, roof, k === 7 ? [wc[0] * 1.08, wc[1] * 1.08, wc[2] * 1.08] : [wc[0] * .55 + .27, wc[1] * .55 + .25, wc[2] * .55 + .21], world.quality >= .8);
    const rc = k === 7 ? [c[0] * .95, c[1] * .95, c[2] * .92] : k === 3 ? wc : [.43 + sd * .15, .39 + sd * .135, .33 + sd * .12], v0 = G.n, P = [];
    let li = 0, ll = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], Z[j] - Z[i]); if (l > ll) { ll = l; li = i; } }
    const j = (li + 1) % n, dx = (X[j] - X[li]) / ll, dz = (Z[j] - Z[li]) / ll, ix = dz, iz = -dx;
    for (let i = 0; i < n; i++) { G.v({ p: [X[i], g + roof, Z[i]], n: UP, c: rc, aB: [(X[i] - X[li]) * dx + (Z[i] - Z[li]) * dz + .11, (X[i] - X[li]) * ix + (Z[i] - Z[li]) * iz + .07, k, sd], aH: [-1] }); P.push(new T.Vector2(X[i], -Z[i])); }
    if (n === 4) G.quad(v0, v0 + 1, v0 + 2, v0 + 3); else for (const t of T.ShapeUtils.triangulateShape(P, [])) G.tri(v0 + t[0], v0 + t[1], v0 + t[2]);
    if (b.tile) { tiled(G, b.tile, g + H - .12, b.town.t[(sd * 7919 | 0) % b.town.t.length], k !== 16 && sd < .5); if (++cnt % 60 === 0) yield; continue; }
    // things on the roof
    if (k === 0 && ll > 23) { b.cuts = []; const P = Math.round(ll / 10.5); for (let q = 1; q < P; q++) { const x = X[li] + dx * ll * q / P, z = Z[li] + dz * ll * q / P; let d = 1e9; for (let i = 0; i < n; i++) { if (i === li) continue; const e = (i + 1) % n, ex = X[e] - X[i], ez = Z[e] - Z[i], D = ix * ez - iz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((X[i] - x) * ez - (Z[i] - z) * ex) / D, s = ((X[i] - x) * iz - (Z[i] - z) * ix) / D; if (t > .3 && s >= 0 && s <= 1) d = Math.min(d, t); } if (d < 4 || d > 60) continue; b.cuts.push([x, z]); box(G, x + ix * d / 2, g + roof, z + iz * d / 2, .11, d / 2, .72, Math.atan2(dz, dx), [wc[0] * .55 + .28, wc[1] * .55 + .26, wc[2] * .55 + .22]); } b.cutT = [dx, dz]; } // a low wall between the roofs of neighbours
    const an = Math.atan2(dz, dx), W = Math.min(b.x1 - b.x0, b.z1 - b.z0);
    const on = (a, d) => [X[li] + dx * a + ix * d, Z[li] + dz * a + iz * d];
    const used = [], place = (u, v, a, d) => {
      const [x, z] = on(u, v);
      if (!roofRoom(b, used, x, z, a, d, dx, dz)) return;
      if (k === 0 || k === 2 || k === 7) roofs.set(b, used);
      const i = S.n;
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const du = (a + .39) * e, dv = (d + .39) * f;
        S.v({ p: [x + dx * du + ix * dv, g + roof + .012, z + dz * du + iz * dv], aS: [e, f, -1] });
      }
      S.quad(i, i + 1, i + 2, i + 3); return [x, z];
    };
    if ((k === 0 || k === 2 || k === 7) && ll > 6 && W > 6 && H > 3) {
      if (k !== 7 && H > 5) { // the stairs come out here
        const p = place(2.4 + sd * .6, 2.1, 1.78, 1.58);
        if (p) {
          const [x, z] = p, dr = HUT[(sd * 53 | 0) % HUT.length];
          box(G, x, g + roof, z, 1.6, 1.4, 2.4, an, wc, -1, 38);
          box(G, x, g + roof + 2.4, z, 1.78, 1.58, .16, an, [.56, .52, .45]);
          box(G, x + dx * 1.6, g + roof, z + dz * 1.6, .05, .46, 1.95, an, dr, -1, 39);
          box(G, x + ix * 1.4, g + roof + 1.25, z + iz * 1.4, .5, .04, .6, an, [.07, .09, .11], -1, 40);
        }
      }
      if (k !== 7) for (let q = 0, nt = 1 + (R() * 2.2 | 0); q < nt; q++) {
        const p = place(ll - 1.5 - q * 1.7, 1.4 + R() * .5, .62, .62), tc = TANK[(R() * TANK.length) | 0], round = R() < .55;
        if (!p) continue;
        const [x, z] = p;
        if (round) lathe(G, x, g + roof + .35, z, [[.62, 0], [.62, 1.12], [.46, 1.28], [.17, 1.33], [.17, 1.41], [.01, 1.42]], tc, 10, -1, 34);
        else { box(G, x, g + roof + .35, z, .62, .55, 1.05, an, tc, -1, 34); box(G, x, g + roof + 1.4, z, .22, .22, .07, an, [tc[0] * .7, tc[1] * .7, tc[2] * .7]); }
        box(G, x, g + roof, z, .5, .5, .35, an, [.16, .15, .14]);
      }
      if (R() < .45 && k !== 7) { const p = place(ll * .55, 1.6, .55, .4); if (p) box(G, p[0], g + roof, p[1], .55, .4, .7, an, [.66, .66, .64], -1, 35); }
    }
    if (k === 1 || k === 10 || k === 5 || k === 16 || (k === 2 && ll > 16)) {
      const m = k === 10 ? 9 : 4;
      for (let q = 0; q < m; q++) {
        const u = ll * (.2 + .6 * R()), v = W * (.2 + .45 * R()), a = 1 + R() * 1.4, d = .8 + R() * .9, h = 1 + R() * .9;
        const p = place(u, v, a, d) || place((q + .5) * ll / m, d + 1.1, a, d);
        if (p) box(G, p[0], g + roof, p[1], a, d, h, an, [.51, .53, .53], -1, 35);
      }
    }
    if (k === 1 && H > 34) { const [x, z] = on(ll * .5, W * .45); lathe(G, x, g + roof, z, [[.35, 0], [.12, 8]], [.7, .2, .18], 5); lathe(G, x, g + roof + 8, z, [[.4, 0], [.02, .6]], [1, .08, .05], 5, -2); }
    if (k === 4) {
      let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += X[i]; mz += Z[i]; } mx /= n; mz /= n; const r = Math.min(8, Math.max(2.2, W * .23)), dc = sd < .4 ? TURQ : sd < .7 ? GOLD : WHITE;
      lathe(G, mx, g + roof, mz, [[r * 1.06, 0], [r * 1.06, r * .35]], wc, 18); const D = dome(r, 1.05, 8).map(p => [p[0], p[1] + r * .35]); lathe(G, mx, g + roof, mz, D, dc, 20);
      const mh = 18 + sd * 8, [ax, az] = on(1.2, 1.2), [bx, bz] = on(ll - 1.2, 1.2); minaret(G, ax, g, az, mh, wc, dc); if (W > 34) minaret(G, bx, g, bz, mh, wc, dc);
      world.mosque ||= [];
    }
    if (k === 6) { const [x, z] = on(ll * .12 + 1, 1.8); box(G, x, g, z, 1.8, 1.8, H + 7, an, wc); box(G, x, g + H + 7, z, .13, .13, 2.6, an, GOLD); box(G, x, g + H + 8.5, z, .75, .13, .25, an, GOLD); }
    if (++cnt % 60 === 0) yield;
  }
  if (!G.ix.length) return null; const m = new T.Mesh(G.build(), M.bld); m.castShadow = m.receiveShadow = true; if (S.ix.length) { const s = new T.Mesh(S.build(), shadeMat); s.renderOrder = 2; s.matrixAutoUpdate = false; m.add(s); } return m;
}

// ---------------------------------------------------------------- props: trees, lamps, parked cars
const PS = { p: 3, n: 3, aC: 3, aP: 1 };
export function propGeo(f) { const G = new Geo(PS); f(G); return G.build(); }
export function pbox(G, x, y, z, a, h, b, c, P = 0) { // centre x,z base y half-sizes a,b
  const F = [[[0, 1, 0], [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]], [[0, 0, 1], [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]]], [[0, 0, -1], [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]]], [[1, 0, 0], [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]]], [[-1, 0, 0], [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]]]];
  for (const [n, q] of F) { const v = G.n; for (const p of q) G.v({ p: [x + p[0], y + p[1], z + p[2]], n, aC: c, aP: [P] }); G.quad(v, v + 1, v + 2, v + 3); }
}
function blob(G, x, y, z, r, sy, c, s) { // shaded core behind the outer branches
  const R = rnd(s), I = new T.IcosahedronGeometry(1.12, 0), p = I.attributes.position, jit = new Map();
  for (let i = 0; i < p.count; i += 3) {
    const q = [0, 1, 2].map(k => {
      const a = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)], key = a.map(v => v.toFixed(2)).join();
      if (jit.has(key)) return jit.get(key); // share identical positions and normals between faces
      const m = (.82 + R() * .34) * r, nx = a[0] * m, ny = a[1] * m + r * .25, nz = a[2] * m, l = Math.hypot(nx, ny, nz), sh = .62 + .5 * Math.max(0, a[1] * m / r);
      const id = G.v({ p: [x + nx, y + a[1] * m * sy, z + nz], n: [nx / l, ny / l, nz / l], aC: [c[0] * sh, c[1] * sh, c[2] * sh], aP: [1] });
      jit.set(key, id); return id;
    });
    G.tri(...q);
  }
  I.dispose();
}
function cyl(G, x, y, z, r0, r1, h, c, seg = 6, P = 0) {
  const v = G.n, inv = 1 / (Math.hypot(r0 - r1, h) || 1), slope = (r0 - r1) * inv;
  for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, u = Math.cos(a), w = -Math.sin(a), n = [u * h * inv, slope, w * h * inv];
    G.v({ p: [x + u * r1, y + h, z + w * r1], n, aC: c, aP: [P] });
    G.v({ p: [x + u * r0, y, z + w * r0], n, aC: c, aP: [P] });
  }
  for (let i = 0; i < seg; i++) { const a = v + i * 2, b = v + (i + 1) % seg * 2; if (r0) G.tri(a, a + 1, b + 1); if (r1) G.tri(a, b + 1, b); }
}
// a trunk or a branch through points [x, y, z, radius]
function limb(G, L, c, P, seg) { const v = G.n; for (let i = 0; i < L.length; i++) { const p = L[i], a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t.forEach((e, k) => t[k] = e / l); const h = Math.hypot(t[1], t[0]) || 1, s = [t[1] / h, -t[0] / h, 0], w = [-s[1] * t[2], s[0] * t[2], s[1] * t[0] - s[0] * t[1]]; for (let k = 0; k <= seg; k++) { const q = k / seg * 6.2832, n = [0, 1, 2].map(e => s[e] * Math.cos(q) + w[e] * Math.sin(q)); G.v({ p: [0, 1, 2].map(e => p[e] + n[e] * p[3]), n, aC: c, aP: [P] }); } } for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < seg; k++) { const a = v + i * (seg + 1) + k, b = a + seg + 1; G.quad(a, a + 1, b + 1, b); } }
// sprays of leaves that stand out of a crown made of balls [x, y, z, radius, flatness]
function sprays(G, B, n, P, seed, size) { const R = rnd(seed); for (let i = 0, g = 0; i < n && g < 900; g++) { const b = B[g % B.length], t = R() * 6.2832, u = R() * 1.92 - .92, h = Math.sqrt(1 - u * u), d = [Math.cos(t) * h, u, Math.sin(t) * h], p = [b[0] + d[0] * b[3], b[1] + d[1] * b[3] * b[4], b[2] + d[2] * b[3]]; if (B.some(q => q !== b && Math.hypot(p[0] - q[0], (p[1] - q[1]) / q[4], p[2] - q[2]) < q[3] * .93)) continue; i++;
    const e = [R() - .5, R() - .5, R() - .5], k = e[0] * d[0] + e[1] * d[1] + e[2] * d[2], a = e.map((x, j) => x - d[j] * k), al = Math.hypot(...a) || 1; a.forEach((x, j) => a[j] = x / al); const c = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], f = .21 + R() * .47, o = d.map((x, j) => x * f + c[j] * (1 - f * f * .8)), ol = Math.hypot(...o), s = size * (.8 + R() * .5), v = G.n, id = (g * 37 % 251) / 255;
    // Bend the normals around the branch, so sunlight catches individual tips.
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const off = a.map((q, j) => q * x + o[j] / ol * (y * .9 + .25));
      const N = d.map((q, j) => q + (j === 1 ? .35 : 0) + off[j] * .46), nl = Math.hypot(...N);
      G.v({ p: p.map((q, j) => q + s * off[j]), n: N.map(q => q / nl), aC: [x > 0 ? 1 : 0, y > 0 ? 1 : 0, id], aP: [P] });
    }
    G.quad(v, v + 1, v + 2, v + 3);
  }
}
const BARK = lin('#6b5238'); let treeG, lampG, lampLight, poolG, roseG; export const roseBush = () => roseG;
function initTrees() {
  treeG = [
    propGeo(G => { // a broad street tree
      limb(G, [[0, -.15, 0, .31], [.02, .22, .01, .20], [.06, 1.2, .05, .155], [0, 2.2, 0, .15], [-.05, 3.4, .02, .09]], BARK, 15, 6); for (const b of [[.80, 3.3, .45], [-.72, 3.4, -.52], [.18, 3.7, -.75]]) limb(G, [[0, 1.95, 0, .10], [b[0] * .45, 2.5, b[2] * .45, .085], [...b, .04]], BARK, 15, 4);
      const L = [[0, 3.6, 0, 1.65, '#617b43', 3], [.95, 3.23, .5, 1.12, '#5d7340', 5], [-.85, 3.33, -.6, 1.2, '#6a804b', 8], [.25, 4.54, -.35, 1.17, '#758c51', 6]]; L.forEach(([x, y, z, q, c, s]) => blob(G, x, y, z, q * .82, .85, lin(c), s)); sprays(G, L.map(l => [l[0], l[1], l[2], l[3] * .91, .85]), 82, 10, 21, .717); }),
    propGeo(G => { // cypress: one tall flame
      cyl(G, 0, 0, 0, .16, .12, 1.1, BARK, 5, 15); const c = lin('#496345'), Q = [[.62, .16], [.95, .66], [1.7, .98], [3.0, 1.06], [4.4, .93], [5.7, .66], [6.8, .35], [7.9, .03]], n = 7, v = G.n, R = rnd(11);
      Q.forEach(([y, r], i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], sl = -(b[1] - a[1]) / (b[0] - a[0]); for (let k = 0; k <= n; k++) { const t = (k % n) / n * 6.2832 + i * .3, q = r * (k === n || !k ? 1 : .88 + R() * .235), l = Math.hypot(1, sl), s = .62 + .07 * i; G.v({ p: [Math.cos(t) * q, y, Math.sin(t) * q], n: [Math.cos(t) / l, sl / l, Math.sin(t) / l], aC: [c[0] * s, c[1] * s, c[2] * s], aP: [13] }); } });
      for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < n; k++) { const a = v + i * (n + 1) + k; G.quad(a, a + n + 1, a + n + 2, a + 1); }
      // Short upward sprays break the silhouette of the cypress.
      for (let i = 0; i < 21; i++) {
        const h = 1 + 5.3 * i / 21, j = Math.floor(h), f = h - j, [y, r] = Q[j], [Y, D] = Q[j + 1];
        const t = i * 2.39 + R() * .46, u = Math.cos(t), w = Math.sin(t), v = G.n, id = R(), l = Math.hypot(1, .15, .55);
        for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          const k = (r + f * (D - r)) * (.79 + b * .28), s = a * (.19 + r * .19);
          G.v({ p: [u * k - w * s, y + f * (Y - y) + (b - .33) * (1.11 + id * .52), w * k + u * s], n: [(u - w * a * .55) / l, .15 / l, (w + u * a * .55) / l], aC: [a > 0 ? 1 : 0, b, id], aP: [9] });
        }
        G.quad(v, v + 1, v + 2, v + 3);
      }
    }),
    propGeo(G => { // date palm
      limb(G, [[0, -.1, 0, .355], [0, .3, 0, .255], [.048, 2.6, .02, .218], [.036, 5.12, 0, .214], [0, 5.69, 0, .311], [0, 6.11, 0, .14]], lin('#897458'), 0, 7);
      // Four ages of frond. aC carries distance, side of the rib and age, so
      // the leaflets follow each fold all the way to its tip. One mesh per palm.
      const R = rnd(829);
      for (let i = 0; i < 28; i++) {
        const ring = i / 7 | 0, a = i * 2.4 + R() * .145, ca = Math.cos(a), sa = Math.sin(a), k = ring * .24 + .07 + R() * .135;
        const len = [.87, 2.74, 2.34, 1.49][ring] * (.93 + R() * .13), up = [.16, 1.07, 1.43, 1.92][ring] * (.91 + R() * .25), drop = [1.58, 1.54, .86, .23][ring], N = [2, 5, 4, 3][ring], v = G.n;
        for (let j = 0; j <= N; j++) {
          const t = j / N, x = .065 + len * t * (1.16 - .22 * t), y = 5.78 + .091 * ring + up * Math.sin(t * 2.22) - drop * t * t;
          const w = .049 + (ring ? .38 : .212) * Math.sin(Math.PI * t) ** .8;
          const slope = (2 * drop * t - up * 2.22 * Math.cos(t * 2.22)) / (len * (1.16 - .44 * t)), h = .935 / Math.hypot(1, slope);
          for (const e of j === N ? [0] : [-1, 0, 1]) {
            const z = e * w, b = Math.abs(z), u = x + b * .14;
            G.v({ p: [ca * u - sa * z, y - b * (.38 + .13 * t), sa * u + ca * z], n: [ca * slope * h - sa * e * .35, h, sa * slope * h + ca * e * .35], aC: [t, e * .5 + .5, k], aP: [12] });
          }
        }
        for (let j = 0; j < N; j++) for (let e = 0; e < 2; e++) {
          const b = v + j * 3 + e;
          if (j === N - 1) G.tri(b, b + 1, G.n - 1); else G.quad(b, b + 1, b + 4, b + 3);
        }
      }
      for (let i = 0; i < 4; i++) { const a = i * 1.571; limb(G, [[.27 * Math.cos(a), 5.77, .27 * Math.sin(a), .05], [.32 * Math.cos(a), 5.54, .32 * Math.sin(a), .104], [.31 * Math.cos(a), 5.35, .31 * Math.sin(a), .032]], lin('#ae6e28'), 0, 4); }
    }),
    propGeo(G => { // a pine: tiers of needles round a tall trunk
      limb(G, [[0, -.15, 0, .30], [.02, .25, 0, .20], [.10, 2.2, .05, .16], [-.05, 4.6, -.04, .10], [0, 6.9, 0, .04]], lin('#7a5a42'), 15, 6); const L = [[.1, 3.0, 0, 1.55, '#41602f', 3], [.3, 4.2, .15, 1.32, '#466634', 5], [-.25, 5.35, -.12, 1.05, '#4c6d38', 8], [0, 6.75, 0, .66, '#55773e', 6]], F = [.62, .67, .72, 1.2]; L.forEach(([x, y, z, q, c, s], i) => blob(G, x, y, z, q * .91, F[i], lin(c), s)); for (const [a, y] of [[.6, 2.5], [2.9, 2.7], [4.7, 2.4], [1.8, 3.7]]) limb(G, [[0, y, 0, .06], [Math.cos(a) * 1.1, y + .35, Math.sin(a) * 1.1, .025]], lin('#7a5a42'), 15, 4); sprays(G, L.map((l, i) => [l[0], l[1], l[2], l[3] * .89, F[i]]), 79, 11, 33, .69); })];
  // a rose bush; every head of it takes the colour given to the plant
  roseG = propGeo(G => { const n = 8, m = 4, v = G.n, R = rnd(4); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = (i % n) / n * 6.2832, e = -.25 + 1.82 * j / m, q = .95 * Math.cos(Math.min(e, 1.5708)) * (j === m ? 0 : .9 + ((i % n) * 7 % 5) * .05), y = .16 + .62 * Math.sin(e); G.v({ p: [Math.cos(t) * q, y, -Math.sin(t) * q], n: [Math.cos(t) * Math.cos(e), .25 + Math.sin(e) * .9, -Math.sin(t) * Math.cos(e)], aC: [1, 1, 1], aP: [14] }); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = v + j * (n + 1) + i, b = a + n + 1; G.tri(a, a + 1, b + 1); if (j < m - 1) G.tri(a, b + 1, b); } });
  lampG = propGeo(G => {
    const c = lin('#929692'), cap = lin('#555957');
    limb(G, [[0, 0, 0, .106], [0, 4.9, 0, .075], [0, 6.68, .08, .062], [0, 7.52, .33, .055], [0, 7.87, .79, .047], [0, 7.935, 1.64, .044]], c, 0, 5);
    cyl(G, 0, 0, 0, .171, .135, .44, cap, 6); pbox(G, 0, 7.885, 1.85, .18, .115, .45, cap);
    pbox(G, 0, 7.806, 1.91, .153, .081, .33, [1, .88, .62], 2);
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setAttribute('aQ', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setAttribute('aC', new T.BufferAttribute(new Float32Array(Array(4).fill([1, .66, .3]).flat().map(v => v * .55)), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); poolG = g;
  // Two quads per street lamp, one for the road, the other facing the camera.
  lampLight = new T.BufferGeometry();
  for (const [k, attr] of Object.entries(g.attributes)) {
    const a = new Float32Array(attr.array.length * 2); a.set(attr.array);
    a.set(k === 'position' ? [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] : attr.array, attr.array.length);
    lampLight.setAttribute(k, new T.BufferAttribute(a, attr.itemSize));
  }
  lampLight.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  shadeG = new T.BufferGeometry(); shadeG.setAttribute('position', new T.BufferAttribute(new Float32Array([-1.45, 0, -3, 1.45, 0, -3, 1.45, 0, 3, -1.45, 0, 3]), 3)); shadeG.setAttribute('aS', new T.BufferAttribute(new Float32Array([-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1]), 3)); shadeG.setIndex([0, 2, 1, 0, 3, 2]);
}
const inRing = (R, x, y) => { let s = false; for (let a = 0, b = R.length - 1; a < R.length; b = a++) if ((R[a].y > y) !== (R[b].y > y) && x < (R[b].x - R[a].x) * (y - R[a].y) / (R[b].y - R[a].y) + R[a].x) s = !s; return s; };
const insideB = (b, x, z, m) => { if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) return false; let s = false; const { X, Z, n } = b; for (let a = 0, q = n - 1; a < n; q = a++) { if ((Z[a] > z) !== (Z[q] > z) && x < (X[q] - X[a]) * (z - Z[a]) / (Z[q] - Z[a]) + X[a]) s = !s; if (m) { const ex = X[q] - X[a], ez = Z[q] - Z[a]; let t = ((x - X[a]) * ex + (z - Z[a]) * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - X[a] - ex * t, z - Z[a] - ez * t) < m) return true; } } return s; };
const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _col = new T.Color(), NRX = {};
export function inst(geo, mat, list, tint) { // list: x,y,z,rot,scale,(color)
  const m = new T.InstancedMesh(geo, mat, list.length); for (let i = 0; i < list.length; i++) { const l = list[i]; _q.setFromAxisAngle(T.Object3D.DEFAULT_UP, l[3]); if (l.lean) _q.premultiply(l.lean); m.setMatrixAt(i, _m.compose(_p.set(l[0], l[1], l[2]), _q, _s.set(l[4], l[4] * (l[6] || 1), l[4]))); if (tint) m.setColorAt(i, _col.set(l[5])); } m.computeBoundingSphere(); return m;
}
export const CARCOL = ['#f2f1ec', '#f2f1ec', '#f2f1ec', '#ecebe6', '#dcdcd8', '#b9bcbf', '#8d9195', '#3a3c40', '#24262a', '#7d1f22', '#2c4a72', '#c7b48f'];
// is this spot free of water, pitches and car parks?
export function dryIn(cx, cz) { const x0 = cx * CH, z0 = cz * CH, wet = world.bare.filter(a => a.x0 < x0 + CH && a.x1 > x0 && a.y0 < -z0 && a.y1 > -(z0 + CH)); return (x, y) => { for (const a of wet) if (x > a.x0 && x < a.x1 && y > a.y0 && y < a.y1 && (a.near ? a.near(x, -y) : inRing(a.ring, x, y) && !a.holes.some(h => inRing(h, x, y)))) return false; return true; }; }
// keep trees and picnics off a place: an outline, or a path with room d on both sides
export function clear(R, d) { const g = d || 0, X = R.map(p => p[0]), Z = R.map(p => p[1]), a = { x0: Math.min(...X) - g, x1: Math.max(...X) + g, y0: -Math.max(...Z) - g, y1: -Math.min(...Z) + g, holes: [] }; if (d) a.near = (x, z) => { for (const p of R) if (Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d && Math.hypot(p[0] - x, p[1] - z) < d) return true; return false; }; else a.ring = R.map(p => ({ x: p[0], y: -p[1] })); world.bare.push(a); }
// The edges of adjacent lots can describe the same bay twice. Compare the
// actual body rectangles (without mirrors) after all the seeded choices are made.
function overlap(a, b) {
  const x = a.x - b.x, z = a.z - b.z;
  if (Math.abs(x) > 5.6 || Math.abs(z) > 5.6) return false;
  const c = Math.abs(Math.cos(a.r - b.r)), s = Math.abs(Math.sin(a.r - b.r));
  const on = (p, q) => {
    const r = Math.sin(p.r), t = Math.cos(p.r), u = world.carSize[p.t], v = world.carSize[q.t];
    return Math.abs(x * r + z * t) < u.l + v.l * c + v.w * s && Math.abs(x * t - z * r) < u.w + v.w * c + v.l * s;
  };
  return on(a, b) && on(b, a);
}
function parking(ch, cars) {
  let n = 0;
  for (const p of cars) {
    let i = 0; while (i < n && !overlap(p, cars[i])) i++;
    if (i === n) cars[n++] = p;
  }
  cars.length = n;
  // At a tile edge use the same winner from either direction of travel.
  const { cx, cz } = ch;
  ch.border = cars.filter(p => Math.max(Math.abs(p.x - (cx + .5) * CH), Math.abs(p.z - (cz + .5) * CH)) > CH / 2 - 5.6);
  if (!ch.border.length) return;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue;
    const other = world.chunks.get((cx + i) + ',' + (cz + j));
    if (!other?.border) continue;
    for (const p of ch.border) for (const q of other.border) if (overlap(p, q)) (i * 3 + j < 0 ? p : q).duplicate = true;
  }
}
function* propMeshes(ch) {
  const { cx, cz, blds, spill } = ch;
  const x0 = cx * CH, z0 = cz * CH, R = rnd(cx * 7919 + cz * 104729 + 5), tr = [[], [], [], []], lamps = [], pools = [], cars = [], P = {};
  const free = (x, z, m) => { for (const b of blds) if (insideB(b, x, z, m)) return false; return true; }, off = (x, z, r) => { const q = nearest(x, z, 11, null, NRX); return q.e < 0 || q.d > city.w[q.e] + r; };
  const TC = ['#f5f8ef', '#e8f5e6', '#f0e5c5', '#d3e6d2', '#fbf1d3'], tree = (x, z, t, s) => tr[t === 0 && (Math.floor(x) * 13 + Math.floor(z) * 7 & 7) < 2 ? 3 : t].push([x, ground(x, z), z, R() * 6.28, s, TC[(R() * 5) | 0], .85 + R() * .35]);
  const inC = (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH; let n = 0;
  const dry = dryIn(cx, cz);
  for (const p of treePts.get(cx + ',' + cz) || []) tree(p.x, p.z, R() < .7 ? 0 : 1, .8 + R() * .5);
  for (const a of world.parks) {
    const ax0 = Math.max(a.x0, x0), ax1 = Math.min(a.x1, x0 + CH), ay0 = Math.max(a.y0, -(z0 + CH)), ay1 = Math.min(a.y1, -z0); if (ax0 >= ax1 || ay0 >= ay1) continue;
    const den = { 1: 60, 4: 170, 5: 190, 7: 55, 10: 260 }[a.k], k = Math.min(420, (ax1 - ax0) * (ay1 - ay0) / den * world.quality);
    for (let i = 0; i < k; i++) { const x = ax0 + R() * (ax1 - ax0), y = ay0 + R() * (ay1 - ay0); if (inRing(a.ring, x, y) && dry(x, y) && !onWalk(x, -y, 1.5) && off(x, -y, 2) && free(x, -y, 1.5)) tree(x, -y, a.k === 1 ? 0 : R() < .62 ? 0 : R() < .6 ? 1 : 2, (a.k === 1 ? .6 : .8) + R() * .55); if (++n % 80 === 0) yield; }
  }
  const by = walks.along.get(cx + ',' + cz); if (by) { // beside the walks in the parks
    for (const [x, z, a] of by.lamp) if (dry(x, -z) && off(x, z, .6) && free(x, z, .5)) { lamps.push([x, ground(x, z), z, a, .52]); pools.push([x + Math.sin(a) * .99, ground(x, z) + .16, z + Math.cos(a) * .99, 0, 6.5]); } yield;
    for (const [x, z] of by.tree) if (R() < .72 && dry(x, -z) && off(x, z, 1.6) && free(x, z, 1.3)) tree(x, z, (x * 7 + z * 3 & 255) < 90 ? 1 : 0, .7 + R() * .3); yield;
  }
  for (const e of edgesNear(x0 + CH / 2, z0 + CH / 2, CH / 2)) {
    const c = city.cls[e], w = city.w[e], len = city.len[e]; if (c === 9 || c === 10 || e >= city.nC) continue; const main = c <= 3, sp = main ? 32 : c === 4 ? 40 : 0, ph = (e * 37) % 20;
    if (sp) for (let s = ph; s < len; s += sp) for (const sd of city.one[e] ? [1] : (((s / sp) | 0) & 1 ? [1] : [-1])) {
      at(e, s, P); const o = (w + .9) * sd, x = P.x - P.dz * o, z = P.z + P.dx * o; if (!inC(x, z)) continue; const up = P.h - ground(x, z); if (up < -.3 || !off(x, z, .4)) continue;
      const an = Math.atan2(P.dz * sd, -P.dx * sd), y = P.h; lamps.push([x, y, z, an, 1]); pools.push([x + P.dz * 1.91 * sd, y + .16, z - P.dx * 1.91 * sd, 0, main ? 11 : 9]);
    }
    if (c <= 4 || c === 6) for (let s = ph + 4; s < len - 6; s += main ? 13 : c === 4 ? 19 : 31) for (const sd of [-1, 1]) {
      if (R() < (c === 6 ? .55 : .3)) continue; at(e, s + R() * 3, P); if (Math.abs(P.h - ground(P.x, P.z)) > .3) continue; const o = (w + (c === 6 ? 1.1 : 1.7)) * sd, x = P.x - P.dz * o, z = P.z + P.dx * o; if (inC(x, z) && dry(x, -z) && off(x, z, .5) && free(x, z, .7)) tree(x, z, main ? (e % 3 === 0 ? 2 : e % 3 === 1 ? 1 : 0) : 0, main ? .85 + R() * .3 : .55 + R() * .3);
      if (++n % 60 === 0) yield;
    }
    if ((c === 4 || c === 6 || c === 5 || c === 7) && w > 2.6 && city.H[city.st[e]] < 15) for (let s = 10 + ph * .4; s < len - 11; s += 6.6 + R() * 9) for (const sd of [-1, 1]) {
      if (R() < .62) continue; at(e, s, P); if (Math.abs(P.h - ground(P.x, P.z)) > .3) continue; const o = (w + .35) * sd, x = P.x - P.dz * o, z = P.z + P.dx * o; if (!inC(x, z) || !off(x, z, -.6) || !free(x, z, 1.15) || !free(x + P.dx * 2, z + P.dz * 2, .9) || !free(x - P.dx * 2, z - P.dz * 2, .9)) continue;
      cars.push({ x, z, y: ground(x, z) + .03, r: Math.atan2(P.dx, P.dz) + (sd < 0 ? Math.PI : 0) + (R() - .5) * .08, t: (R() * R() * 5) | 0, c: CARCOL[(R() * CARCOL.length) | 0] }); if (++n % 60 === 0) yield;
    }
  }
  const bays = []; for (const a of world.lots) { // cars in the painted bays (2.7 m apart, a row every 11 m), lanes left clear
    const i0 = Math.ceil(Math.max(a.x0, x0) / 2.7), i1 = Math.min(a.x1, x0 + CH) / 2.7 - 1, j0 = Math.ceil(Math.max(-a.y1, z0) / 11 - .7), j1 = Math.min(-a.y0, z0 + CH) / 11 - .7; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (R() < .42) continue; const x = (i + .47) * 2.7, z = (j + .725) * 11; if (++n % 60 === 0) yield; if (inRing(a.ring, x - 1.2, -z - 2.6) && inRing(a.ring, x + 1.2, -z + 2.6) && inRing(a.ring, x + 1.2, -z - 2.6) && inRing(a.ring, x - 1.2, -z + 2.6) && off(x, z, 2) && free(x, z, 2.4)) bays.push([x, z]); }
  }
  const most = 230 * world.quality, keep = Math.min(1, most / (bays.length || 1)); for (const [x, z] of bays) if (R() < keep) cars.push({ x: x + (R() - .5) * .2, z: z + (R() - .5) * .5, y: ground(x, z) + .03, r: (R() < .5 ? 0 : Math.PI) + (R() - .5) * .05, t: (R() * R() * 5) | 0, c: CARCOL[(R() * CARCOL.length) | 0] }); yield;
  const out = []; tr.forEach((l, i) => { if (l.length) { const m = inst(treeG[i], i === 2 ? M.palm : M.leaf, l, true); m.castShadow = m.receiveShadow = true; if (!lowDetail.on) m.customDepthMaterial = leafShade(); out.push(m); } }); yield;
  for (const p of pools) { const x = p[0], z = p[2], r = p[4] * .6; if (Math.abs(x) > 330 || Math.abs(z) > 330) continue; const gx = (ground(x + r, z) - ground(x - r, z)) / (2 * r), gz = (ground(x, z + r) - ground(x, z - r)) / (2 * r); if (Math.abs(gx) + Math.abs(gz) > .004) { p.lean = new T.Quaternion().setFromUnitVectors(T.Object3D.DEFAULT_UP, _v.set(-gx, 1, -gz).normalize()); p[1] = Math.max(p[1], (ground(x + r, z) + ground(x - r, z) + ground(x, z + r) + ground(x, z - r)) / 4 + .22); } } // light lies on the slope
  if (lamps.length) { const m = inst(lampG, M.prop, lamps); out.push(m); const p = inst(lampLight, poolMat, pools); p.renderOrder = 3; p.userData.pool = true; out.push(p); }
  if (cars.length && world.carGeo) parking(ch, cars);
  if (cars.length && world.carGeo) for (let t = 0; t < 5; t++) { const l = cars.filter(c => c.t === t); if (l.length) { const m = inst(world.carGeo[t], world.carMat[t], l.map(c => [c.x, c.y, c.z, c.r, 1, c.c]), true); m.userData.parked = l; m.castShadow = m.receiveShadow = true; out.push(m); } }
  if (cars.length) { const s = inst(shadeG, shadeMat, cars.map(c => [c.x, c.y + .12, c.z, c.r, 1])); s.userData.parked = cars; s.renderOrder = 2; out.push(s); }
  for (let i = 0; i < tr.length; i++) for (const p of tr[i]) spill.push(p[0], p[2], p[4] * (i === 1 ? 2.1 : 3.5), 3, i === 2 ? 145 : 238);
  for (const p of pools) if (Math.abs(p[1] - ground(p[0], p[2])) < 2) spill.push(p[0], p[2], p[4] * 1.46, 1, 228);
  return { meshes: out, cars };
}
const treePts = new Map();

// ---------------------------------------------------------------- one-off landmarks
function buildSpecials() {
  for (const p of city.places) if (p.t === 'tree') { const k = Math.floor(p.x / CH) + ',' + Math.floor(p.z / CH); let l = treePts.get(k); if (!l) treePts.set(k, l = []); l.push(p); }
  const G = new Geo(BS), A = new Geo(RS);
  // the outer houses of the Citadel stand shoulder to shoulder and make its wall: tall brick fronts of different heights, open where a road passes through
  const L0 = city.citadel.l, WR = rnd(1907), TINTS = ['#cca779', '#d6b58e', '#b99b7d', '#ccaf8b', '#c4a38a'].map(h => lin(h)), BK = 11.25;
  const side = (A, B, y0, y1, c, k, sd, At = A, Bt = B) => {
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l, v = G.n;
    for (const [p, y] of [[At, y1], [A, y0], [B, y0], [Bt, y1]]) G.v({ p: [p[0], y, p[1]], n: [nx, 0, nz], c, aB: [(p[0] - A[0]) * nz - (p[1] - A[1]) * nx, y - y0, k, sd], aH: [y1 - y0] });
    G.quad(v, v + 1, v + 2, v + 3);
  };
  const top = (R, y, c) => { const v = G.n; for (const p of R) G.v({ p: [p[0], y, p[1]], n: UP, c, aB: [0, 0, 20, 0], aH: [-1] }); G.quad(v, v + 1, v + 2, v + 3); };
  for (let i = 0; i < L0.length; i++) {
    let p = L0[i], q = L0[(i + 1) % L0.length]; if ((q[0] - p[0]) * (p[1] + q[1]) - (q[1] - p[1]) * (p[0] + q[0]) > 0) { const t = p; p = q; q = t; } const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / 2.5)), dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len, at = (s, d) => [p[0] + dx * s - dz * d, p[1] + dz * s + dx * d], shut = s => { const [x, z] = at(s, 0), N = nearest(x, z, 9, null, NRX); return N.e >= 0 && N.d < city.w[N.e] + 1 || x > 43 && x < 69 && z > 136; }; // the south gate has its own building
    // p to q runs clockwise as seen from above. Negative d faces the city.
    const space = (s, d, r) => { const [x, z] = at(s, d), m = nearest(x, z, r + 14, null, NRX); return m.e < 0 || m.d > city.w[m.e] + r + .25; };
    for (let j = 0; j < n;) {
      if (shut((j + .5) * len / n)) { j++; continue; }
      const room = 4 + ((WR() * 4) | 0); let e = j + 1; while (e < n && (e - j < room || n - e < 3) && !shut((e + .5) * len / n)) e++;
      const s0 = j * len / n, s1 = e * len / n, mid = (s0 + s1) * .5, [mx, mz] = at(mid, 0), fresh = mz > 136 && (mx > 2 && mx < 44 || mx > 68 && mx < 84);
      const h = fresh ? 10.2 : 6.6 + WR() * 4.2, d = fresh ? .5 : WR() * 1.3, c = fresh ? lin('#d2b492') : TINTS[(WR() * 5) | 0], sd = fresh ? .06 : .16 + WR() * .8;
      const y0 = 20.2, y1 = 23.8 + h, face = fresh ? -.75 : -.8 + .64 * sd, A0 = at(s0, d), B0 = at(s1, d), A1 = at(s0, face), B1 = at(s1, face);
      side(A0, B0, y0, y1, c, BK, .4); side(B1, A1, y0, y1, c, 11.3, sd); side(A1, A0, y0, y1, c, BK, -1); side(B0, B1, y0, y1, c, BK, -1); top([A0, B0, B1, A1], y1, c);
      const l = s1 - s0, a = Math.atan2(dz, dx), w = Math.min(l * .62, 7.6);
      if (!fresh && l > 9 && WR() < .32 && space(mid, face - .62, w * .5 + .25)) { // projecting timber galleries on deep joists
        const W = lin('#725137'), R = lin('#423831'), y = y1 - 5.09;
        const beam = (u, t, v, x, z, h, col) => { const [px, pz] = at(mid + u, face - v); box(G, px, y + t, pz, x, z, h, a, col); };
        beam(0, 0, .57, w / 2 + .16, .65, .17, W); beam(0, 1.13, 1.16, w / 2 + .08, .066, .08, R);
        for (let g = 0; g <= 12; g++) {
          const u = (g / 12 - .5) * w;
          if (!(g % 2)) beam(u, -.31, .53, .083, .66, .32, W);
          beam(u, .17, 1.16, .043, .044, .97, R);
        }
        for (const t of [.38, .77]) beam(0, t, 1.16, w / 2, .04, .048, W);
        for (const e of [-1, 1]) beam(w / 2 * e, 1.13, .55, .065, .61, .08, R);
      }
      if (!fresh && WR() < .4) { // battered brick buttresses, tight to the wall at the top
        const b = y1 - 2.4 - WR() * 3;
        if (space(s0 + .8, face - .5, 1.22)) {
          const P = at(s0, face - 1.14), Q = at(s0 + 1.6, face - 1.14), R = at(s0, face - .26), S = at(s0 + 1.6, face - .26);
          const v = G.n, lean = .88 / (b - y0), k = 1 / Math.hypot(1, lean);
          for (const [p, y, u] of [[S, b, 0], [Q, y0, 0], [P, y0, 1.6], [R, b, 1.6]]) G.v({ p: [p[0], y, p[1]], n: [dz * k, lean * k, -dx * k], c, aB: [u, y - y0, BK, -1], aH: [b - y0] });
          G.quad(v, v + 1, v + 2, v + 3);
          const T = at(s0 + 1.6, face + .04);
          side(P, A1, y0, b, c, BK, -1, R); side(T, Q, y0, b, c, BK, -1, T, S); top([A1, T, S, R], b, c);
        }
      }
      j = e;
    }
  }
  // The great flag on the Citadel
  lathe(G, 0, 23.5, -20, [[1.4, 0], [1.4, .8], [.35, .9], [.18, 40], [.4, 40.1, GOLD], [.02, 41]], [.8, .8, .8], 8);
  for (const [x, y, z, h] of [[-1179, 25, -221, 14.500], [-330, 10, -110, 13], [59, 14, 146, 18]]) lathe(G, x, y, z, [[.16, 0], [.1, h], [.02, h + .2]], [.8, .8, .8], 6);
  const mm = [-852.6, 410.5], own = p => SHAPES.jet.some(j => Math.hypot(j.c[0] - p.x, j.c[1] - p.z) < 12), lift = p => SHAPES.pyl.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < 6); // landmarks.js builds these
  for (const p of city.places) {
    if (p.t === 'minaret' && Math.hypot(p.x - mm[0], p.z - mm[1]) > 40) minaret(G, p.x, 0, p.z, 28, WHITE, TURQ);
    if (p.t === 'fountain' && !own(p)) { lathe(G, p.x, 0, p.z, [[4.4, 0], [4.4, .6], [4, .6], [4, .3], [.05, .3, lin('#5fb4c8')]], lin('#cdbf9f'), 18); }
    if (p.t === 'pylon' && !lift(p)) { for (const a of [-1, 1]) for (const b of [-1, 1]) lathe(G, p.x + a * 2, 0, p.z + b * 2, [[.18, 0], [.14, 24]], [.55, .57, .58], 4); box(G, p.x, 17, p.z, 6, .2, .4, 0, [.55, .57, .58]); box(G, p.x, 21, p.z, 4.5, .2, .4, 0, [.55, .57, .58]); }
    if (p.t === 'stadium' && Math.hypot(p.x - 224, p.z - 2073) > 90) stadium(G, p);
    if (p.t === 'runway' || p.t === 'taxiway') { const l = p.l, w = p.t === 'runway' ? 30 : 11; let s = 0; for (let i = 0; i < l.length; i++) { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = -(b[1] - a[1]) / dl, rz = (b[0] - a[0]) / dl; if (i) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); for (const d of [-w, w]) A.v({ p: [l[i][0] + rx * d, p.t === 'runway' ? .16 : .13, l[i][1] + rz * d], n: UP, aR: [d, s, w, p.t === 'runway' ? 9 : 5], aE: [0, 0, 0, 0] }); if (i) { const v = A.n; A.quad(v - 4, v - 3, v - 1, v - 2); } } }
  }
  airfield(G);
  const m = new T.Mesh(G.build(), M.bld); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); world.flat.push(m); blocks(citywide, m);
  if (A.ix.length) { const a = new T.Mesh(A.build(), M.walk); a.renderOrder = -7.5; a.receiveShadow = true; a.frustumCulled = false; scene.add(a); }
  flag(); fountains();
}
// aircraft at the real gates of the airport, and its control tower
function slab(G, P, y, h, c) { const v = G.n, n = P.length; for (const p of P) G.v({ p: [p[0], y + h, p[1]], n: UP, c, aB: [0, 0, 20, 0], aH: [-1] }); for (let i = 2; i < n; i++) G.tri(v, v + i, v + i - 1); for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, N = [(q[1] - p[1]) / l, 0, (p[0] - q[0]) / l], w = G.n; for (const [e, yy] of [[p, y + h], [q, y + h], [q, y], [p, y]]) G.v({ p: [e[0], yy, e[1]], n: N, c, aB: [0, 0, 20, 0], aH: [-1] }); G.quad(w, w + 1, w + 2, w + 3); } }
export function airliner(G, x, z, h, tail) {
  const f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], at = (s, u) => [x + f[0] * s + r[0] * u, z + f[1] * s + r[1] * u], W = [.93, .94, .95], S = [[19, .1, 3], [18.2, 1, 3.05], [16.5, 1.7, 3.2], [14, 2, 3.3], [-9, 2, 3.3], [-14, 1.4, 3.8], [-19, .3, 4.4]], n = 12;
  for (let j = 0; j < S.length - 1; j++) { const v = G.n; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, cs = Math.cos(a), sn = Math.sin(a); for (const [s, q, y] of [S[j], S[j + 1]]) { const p = at(s, cs * q); G.v({ p: [p[0], y + sn * q, p[1]], n: [r[0] * cs, sn, r[1] * cs], c: j === 0 ? [.2, .23, .28] : W, aB: [0, 0, 20, 0], aH: [-1] }); } if (i) { const k = v + i * 2; G.quad(k, k + 1, k - 1, k - 2); } } }
  for (const s of [-1, 1]) { const o = l => s > 0 ? l : l.slice().reverse(); slab(G, o([at(4, s * 1.6), at(-4.5, s * 17), at(-7, s * 17), at(-3.5, s * 1.6)]), 2.5, .35, [.8, .82, .84]); slab(G, o([at(-14.5, s * .6), at(-18, s * 6), at(-19.5, s * 6), at(-18, s * .6)]), 4.4, .25, [.8, .82, .84]); const e = at(2.2, s * 5.6); slab(G, [at(4, s * 5.6 - .9), at(4, s * 5.6 + .9), at(.4, s * 5.6 + .9), at(.4, s * 5.6 - .9)].sort(() => 0), 1, 1.6, tail); }
  const v = G.n; for (const u of [.16, -.16]) for (const [s, y] of [[-12.5, 5], [-17, 10.5], [-19.3, 10.5], [-18.4, 5]]) { const p = at(s, u); G.v({ p: [p[0], y, p[1]], n: [r[0] * Math.sign(u), 0, r[1] * Math.sign(u)], c: tail, aB: [0, 0, 20, 0], aH: [-1] }); } G.quad(v, v + 1, v + 2, v + 3); G.quad(v + 7, v + 6, v + 5, v + 4);
}
function airfield(G) {
  lathe(G, -4883, 0, -5518, [[4, 0], [3.2, 3], [2.7, 28], [5, 31, lin('#d8d2c6')], [5.2, 32, lin('#2b4654')], [6, 36, lin('#2b4654')], [6.2, 36.6, WHITE], [2, 37.4], [.25, 37.5, lin('#c22231')], [.1, 46]], WHITE, 16);
}
function stadium(G, p) {
  const n = 44, big = p.a > 100 && p.b > 60 ? 1 : .7; const S = [lin('#c9c2b4'), lin('#2f7a4a'), lin('#d8d2c6'), lin('#b8322c')];
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * 6.2832; for (let r = 0; r < 5; r++) { const a = p.a * .80 + r * 3.2, b = p.b * .80 + r * 3.2, u = Math.cos(t) * a, v = -Math.sin(t) * b, cr = Math.cos(-p.r), sr = Math.sin(-p.r), x = p.x + u * cr - v * sr, z = p.z + u * sr + v * cr, tx = -Math.sin(t) * a, tz = -Math.cos(t) * b, l = Math.hypot(tx, tz); if (Math.hypot(tx, tz)) box(G, x, 0, z, l * Math.PI / n + .1, 1.6, (1.5 + r * 1.9) * big, Math.atan2(tz, tx) - p.r, S[r === 4 ? 0 : (r + (i >> 2)) % 4 === 0 ? 3 : r % 2 ? 1 : 2]); } }
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = a * p.a * .92, v = b * p.b * .95, cr = Math.cos(-p.r), sr = Math.sin(-p.r); lathe(G, p.x + u * cr - v * sr, 0, p.z + u * sr + v * cr, [[.7, 0], [.4, 30]], [.6, .6, .62], 6); box(G, p.x + u * cr - v * sr, 29, p.z + u * sr + v * cr, 3, .5, 3, -p.r, [1, .97, .9], -2); }
}
let flagM, jets; const flags = [[0, 0]];
// another waving flag, s times the size of the one on the Citadel (21 by 14 m)
export function flagAt(x, y, z, s) { const m = new T.Mesh(flagM.geometry, flagM.material); m.scale.setScalar(s); m.position.set(x, y, z); m.userData.keep = m.castShadow = true; if (!flags.some(f => f[0] === x && f[1] === z)) flags.push([x, z]); return m; }
function flag() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ed2024'; g.fillRect(0, 0, 384, 86); g.fillStyle = '#fff'; g.fillRect(0, 85, 384, 86); g.fillStyle = '#278e43'; g.fillRect(0, 170, 384, 86);
  g.translate(192, 128); g.fillStyle = '#febd11'; g.beginPath(); for (let i = 0; i < 42; i++) { const a = i / 42 * 6.28319 - Math.PI / 2, r = i % 2 ? 34 : 64; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  flagM = new T.Mesh(new T.PlaneGeometry(21, 14, 24, 6).translate(10.5, 0, 0), signMat(t)); flagM.position.set(.3, 56, -20); flagM.castShadow = true; flagM.userData.p = flagM.geometry.attributes.position.array.slice(); scene.add(flagM);
  const F = [[-1179, 26, -221, .5], [-330, 11, -110, .42], [59, 26, 146, .3]], m = new T.InstancedMesh(flagM.geometry, flagM.material, F.length), q = new T.Matrix4(); F.forEach(([x, y, z, s], i) => m.setMatrixAt(i, q.makeScale(s, s, s).setPosition(x, y + 12 * s + 4, z))); m.frustumCulled = false; m.castShadow = true; scene.add(m);
}
function fountains() {
  const f = city.places.filter(p => p.t === 'fountain' && !SHAPES.jet.some(j => Math.hypot(j.c[0] - p.x, j.c[1] - p.z) < 12)), g = new T.ConeGeometry(.9, 4.4, 9, 4, true).rotateX(Math.PI).translate(0, 2.4, 0);
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'uniform float uTime;varying float y;varying vec2 q;void main(){vec3 p=position;y=p.y/4.6;q=uv;p.xz*=.6+y*y*1.1+.08*sin(uTime*7.+uv.x*30.);p.y*=.9+.1*sin(uTime*3.+instanceMatrix[3].x);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: 'uniform float uTime,uNight;varying float y;varying vec2 q;void main(){float s=.5+.5*sin(q.x*70.+sin(y*9.)*2.);float f=fract(y*2.5-uTime*1.7+s*.4);gl_FragColor=vec4(vec3(.86,.95,1.)*(1.-uNight*.45),(.18+.4*f*s)*(1.-y*.55));}' });
  jets = new T.InstancedMesh(g, m, f.length); f.forEach((p, i) => jets.setMatrixAt(i, _m.makeTranslation(p.x, .3, p.z))); jets.frustumCulled = false; jets.renderOrder = 4; scene.add(jets);
}

// ---------------------------------------------------------------- streaming
// One metre per pixel near the driver. Red holds roof height, green street
// light, blue shop light and alpha tree cover. Its mip levels give soft edges
// without a scene capture. Move in whole groups of texels so the shade stays put.
const SIZE = 384, pixels = new Uint8Array(SIZE * SIZE * 4), field = new T.DataTexture(pixels, SIZE, SIZE);
field.magFilter = T.LinearFilter; field.minFilter = T.LinearMipmapLinearFilter; field.generateMipmaps = true; U.uTown.value = field;
let last = -1;
function district(x, z) {
  const u = U.uBlock.value, ax = Math.round(x / 32) * 32, az = Math.round(z / 32) * 32, x0 = ax - SIZE / 2, z0 = az - SIZE / 2;
  const near = c => Math.abs((c.cx + .5) * CH - ax) < CH / 2 + SIZE / 2 + 48 && Math.abs((c.cz + .5) * CH - az) < CH / 2 + SIZE / 2 + 48;
  let changed = last < 0 || u.x !== ax || u.y !== az; u.set(ax, az, x, z);
  if (!changed) { let n = 0; for (const c of world.chunks.values()) if (near(c)) { n++; if (c.dirty) changed = true; } if (!changed && last === n) return; }
  pixels.fill(0); last = 0;
  for (const ch of world.chunks.values()) {
    if (!near(ch)) continue; last++; ch.dirty = false;
    const cross = [];
    for (const b of ch.blds) {
      if (b.gone || b.k === 8 || b.x1 < x0 || b.x0 > x0 + SIZE || b.z1 < z0 || b.z0 > z0 + SIZE) continue;
      const { X, Z, n } = b, h = Math.min(255, 46 + b.h * 10);
      for (let j = Math.max(0, Math.ceil(b.z0 - z0 - .5)); j < SIZE && z0 + j + .5 < b.z1; j++) {
        const y = z0 + j + .5; cross.length = 0;
        for (let i = 0, k = n - 1; i < n; k = i++) if ((Z[k] > y) !== (Z[i] > y)) cross.push(Math.ceil(X[i] + (y - Z[i]) * (X[k] - X[i]) / (Z[k] - Z[i]) - x0 - .5));
        if (cross.length === 2 && cross[0] > cross[1]) cross.reverse(); else if (cross.length > 2) cross.sort((a, b) => a - b);
        for (let i = 1; i < cross.length; i += 2) for (let a = Math.max(0, cross[i - 1]), e = Math.min(cross[i], SIZE); a < e; a++) { const q = (j * SIZE + a) * 4; pixels[q] = Math.max(h, pixels[q]); }
      }
    }
    const L = ch.spill;
    for (let i = 0; i < L.length; i += 5) {
      const a = L[i] - x0 - .5, b = L[i + 1] - z0 - .5, r = L[i + 2], f = 1 / (r * r);
      if (a < -r || a >= SIZE + r || b < -r || b >= SIZE + r) continue;
      for (let j = Math.max(0, Math.ceil(b - r)); j <= b + r && j < SIZE; j++) for (let k = Math.max(0, Math.ceil(a - r)); k <= a + r && k < SIZE; k++) {
        const t = 1 - ((j - b) * (j - b) + (k - a) * (k - a)) * f;
        if (t > 0) { const q = (j * SIZE + k) * 4 + L[i + 3]; pixels[q] = Math.min(255, pixels[q] + L[i + 4] * t * t); }
      }
    }
  }
  field.needsUpdate = true;
}

// A square is 250 m wide. The driving camera may see just one shop in it.
// Sort static triangles once into neighbouring blocks. Keep one draw call, fitting
// its range to the view, including things just off screen that cast shadows into it.
const view = new T.Frustum(), vp = new T.Matrix4(), shade = new T.Box3(), sweep = new T.Vector3();
// Interleave the bits of x and z so nearby cells usually share a short index range.
// The Citadel, minarets, stadiums and airfield share one much larger grid.
const citywide = { cx: 0, cz: 0, fit: [] }, spread = Array.from({ length: 64 }, (_, n) =>
  (n & 1) | (n & 2) << 1 | (n & 4) << 2 | (n & 8) << 3 | (n & 16) << 4 | (n & 32) << 5);
const cell = x => spread[Math.min(7, Math.max(0, x * 8 / CH | 0))], large = x => spread[Math.min(63, Math.max(0, Math.round(x / 500) + 32))];
function blocks(ch, m) {
  const g = m.geometry, ix = g.index.array, p = g.attributes.position.array, n = ix.length, x = ch.cx * CH, z = ch.cz * CH;
  if (n < 4500) return;
  const bins = [], idOf = ch === citywide ? large : cell, ids = ch === citywide ? new Uint16Array(n / 3) : new Uint8Array(n / 3), src = ix.slice();
  for (let i = 0; i < n; i += 3) {
    const j = ix[i] * 3, id = idOf(p[j] - x) + 2 * idOf(p[j + 2] - z), b = bins[id] ||= { box: new T.Box3(), len: 0 };
    ids[i / 3] = id; b.len += 3;
    for (let a = i; a < i + 3; a++) b.box.expandByPoint(_p.fromArray(p, ix[a] * 3));
  }
  const rows = bins.filter(Boolean); let end = 0;
  for (const b of rows) { b.start = b.to = end; b.end = end += b.len; b.box.expandByScalar(.5); }
  for (let i = 0; i < n; i += 3) { const b = bins[ids[i / 3]]; ix[b.to++] = src[i]; ix[b.to++] = src[i + 1]; ix[b.to++] = src[i + 2]; }
  ch.fit.push(() => {
    let a = n, b = 0;
    for (const r of rows) {
      shade.copy(r.box); const h = Math.max(0, shade.max.y - Math.min(0, shade.min.y) + 6);
      if (sweep.x < 0) shade.min.x += sweep.x * h; else shade.max.x += sweep.x * h;
      if (sweep.z < 0) shade.min.z += sweep.z * h; else shade.max.z += sweep.z * h;
      shade.min.y -= h;
      if (view.intersectsBox(shade)) { if (!b) a = r.start; b = r.end; }
    }
    g.setDrawRange(a, Math.max(0, b - a));
  });
}
// Trees and parked cars share a shape. Only upload a new list if what is in view changed.
function instances(ch, m) {
  const cars = m.userData.parked, mat = m.instanceMatrix, col = m.instanceColor, a = mat.array.slice(), c = col?.array.slice(), src = new Int32Array(m.count), ball = new T.Sphere();
  const tree = treeG.includes(m.geometry), h = tree ? 14 : 3, r = tree ? 10 : 4, shadowBall = m.boundingSphere.clone();
  for (let i = 0; i < src.length; i++) src[i] = i;
  ch.fit.push(() => {
    const dx = sweep.x * h * .5, dz = sweep.z * h * .5;
    ball.radius = r + Math.sqrt(dx * dx + dz * dz); let k = 0, changed = false;
    shadowBall.radius = m.boundingSphere.radius + ball.radius * 2;
    if (view.intersectsSphere(shadowBall)) for (let i = 0; i < src.length; i++) {
      if (cars && cars[i].duplicate) continue;
      const j = i * 16; ball.center.set(a[j + 12] + dx, a[j + 13] + h * .38, a[j + 14] + dz);
      if (!view.intersectsSphere(ball)) continue;
      if (src[k] !== i) { src[k] = i; changed = true; for (let q = 0; q < 16; q++) mat.array[k * 16 + q] = a[j + q]; if (col) for (let q = 0; q < 3; q++) col.array[k * 3 + q] = c[i * 3 + q]; }
      k++;
    }
    m.count = k; if (changed) { mat.needsUpdate = true; if (col) col.needsUpdate = true; }
  });
}
// Find the face of the building between the camera and the car. Cut along
// that wall so the roof, dishes and balconies disappear on the same edge.
const fronts = [];
function facing() {
  const p = U.uCar.value, c = U.uCam.value, w = U.uWall.value, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
  w.w = 0; if (U.uCut.value <= .5 || d < 3 || d > 190) return;
  buildingsNear(p.x + dx * .5, p.z + dz * .5, d * .5 + 2, fronts);
  let first = 1.07;
  for (const b of fronts) {
    const { X, Z, n } = b;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = X[j] - X[i], ez = Z[j] - Z[i], a = X[i] - p.x, z = Z[i] - p.z, den = dx * ez - dz * ex;
      if (Math.abs(den) < .01) continue;
      const t = (a * ez - z * ex) / den, u = (a * dz - z * dx) / den;
      if (t * d < 2.1 || t >= first || u < -.5 || u > 1.5) continue;
      const l = Math.hypot(ex, ez), beyond = (Math.abs(u - .5) - .5) * l, across = Math.abs(den) / l, h = (b.y || 0) + b.h - p.y - (c.y - p.y) * t;
      if (beyond > 1.2 || h < -1.8 || across < d * .17 || across * t < 2.) continue;
      const cover = Math.min(1, 1.2 - beyond, h + 1.8, (1.07 - t) * 13);
      if (cover < .2) continue;
      first = t; w.set(ez * Math.sign(den) / l, -ex * Math.sign(den) / l, across * t, cover);
    }
  }
}
scene.onBeforeRender = (renderer, scene, camera) => {
  facing();
  view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  sweep.copy(L.d).multiplyScalar(renderer.shadowMap.enabled ? -1 / Math.max(.15, L.d.y) : 0);
  for (const fit of citywide.fit) fit();
  for (const ch of world.chunks.values()) {
    if (ch.pool) ch.pool.visible = L.n > .002;
    for (const fit of ch.fit) fit();
  }
};

const queue = [], focus = new T.Vector2();
// Keep tiny props such as tea glasses, balcony rails and roof dishes near the
// driver. Trees, lamps, parked cars and buildings are visible across the view.
function nearDetail(ch) {
  const r = world.quality < .8 ? 222 : 410;
  const x = Math.max(0, Math.abs((ch.cx + .5) * CH - focus.x) - CH / 2), z = Math.max(0, Math.abs((ch.cz + .5) * CH - focus.y) - CH / 2);
  return x * x + z * z < r * r;
}
function* chunkJob(ch) {
  const add = m => { if (!m || ch.dead) { m?.geometry?.dispose?.(); return; } m.matrixAutoUpdate = false; if (m.userData.pool) ch.pool = m; if (m.material === M.bld) blocks(ch, m); else if (m.isInstancedMesh && (m.userData.parked || m.instanceColor && treeG.includes(m.geometry))) instances(ch, m); ch.g.add(m); };
  if (ch.wild && !world.wild?.ready()) { if (ch.wild > 1) { ch.full = true; return; } } // the hills are not here yet: this square is made again when they are
  for (const m of roadMeshes(ch.cx, ch.cz)) add(m); yield;
  const tx = Math.floor(ch.cx * CH / TILE), ty = Math.floor(-(ch.cz + 1) * CH / TILE), t = tileFor(tx, ty); while (!t.ready) { if (ch.dead) return; yield 'wait'; }
  ch.blds = (t.cells.get(ch.cx + ',' + ch.cz) || []).concat(solids.get(ch.cx + ',' + ch.cz) || []); ch.roofs = new Map(); add(yield* bldMesh(ch.blds, ch.roofs)); yield;
  if (ch.dead) return; if (ch.wild < 2) { const p = yield* propMeshes(ch); ch.dirty = true; for (const m of p.meshes) add(m); ch.cars = p.cars; } if (ch.wild && world.wild?.ready()) yield* world.wild.chunk(ch, add); ch.full = true; world.fresh = true;
  while (!world.near || !nearDetail(ch)) { if (ch.dead) return; yield 'idle'; }
  if (world.detail && (ch.wild < 2 || ch.blds.length > 5)) yield* world.detail(ch, m => { if (ch.dead) m.geometry.dispose(); else { m.matrixAutoUpdate = false; if (m.material === M.propCut) blocks(ch, m); ch.det.add(m); } });
  ch.roofs = null;
}
export function updateWorld(x, z, R, dt, budget = 5, sh) { // sh: [x, z, R], where the shadows are needed, if that is not everywhere
  // The tour parks the car below the map. Centre detail on the place being viewed.
  if (sh && U.uCut.value > 0) focus.set(U.uCar.value.x, U.uCar.value.z); else focus.set(x, z);
  const now = performance.now(), i0 = Math.floor((x - R) / CH), i1 = Math.floor((x + R) / CH), j0 = Math.floor((z - R) / CH), j1 = Math.floor((z + R) / CH);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const k = i + ',' + j; if (world.chunks.has(k)) continue; const dx = Math.max(0, Math.abs(x - (i + .5) * CH) - CH / 2), dz = Math.max(0, Math.abs(z - (j + .5) * CH) - CH / 2); if (Math.hypot(dx, dz) > R) continue;
    const ch = { cx: i, cz: j, g: new T.Group(), det: new T.Group(), fit: [], blds: [], spill: [], dirty: true, cars: [], spots: [], dead: false, full: false, wild: 0 }, far = outside((i + .5) * CH, (j + .5) * CH); ch.wild = far > CH * .71 ? 2 : far > 0 || outside(i * CH + (i > 0 ? CH : 0), j * CH + (j > 0 ? CH : 0)) > 0 ? 1 : 0; ch.g.add(ch.det); ch.job = chunkJob(ch); world.chunks.set(k, ch); scene.add(ch.g); queue.push(ch);
  }
  for (const [k, ch] of world.chunks) { const d = Math.hypot((ch.cx + .5) * CH - x, (ch.cz + .5) * CH - z); ch.d = d; if (d > R + CH * 1.4 || world.again && ch.wild) { ch.dead = true; scene.remove(ch.g); ch.g.traverse(o => { if (o.geometry && !o.userData.own && !shared(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); world.chunks.delete(k); } } world.again = false;
  if (queue.length) {
    queue.sort((a, b) => a.d - b.d); let i = 0;
    while (i < queue.length && performance.now() - now < budget) { const ch = queue[i]; if (ch.dead) { queue.splice(i, 1); continue; } const r = ch.job.next(); if (r.done) queue.splice(i, 1); else if (r.value === 'wait') i++; else if (r.value === 'idle') { ch.idle = true; i++; } }
  }
  let pend = 0; for (const c of queue) if (!c.full) pend++; world.pending = pend; for (const c of world.chunks.values()) c.det.visible = world.near;
  district(focus.x, focus.y);
  // light follows the car
  mixTime(1 - Math.exp(-dt * 1.6)); sun.color.copy(L.sc); sun.intensity = L.si; hemi.color.copy(L.hs); hemi.groundColor.copy(L.hg); hemi.intensity = L.hi + air.flash * 1.2; if (world.shade > 0) { const s = world.shade; sun.intensity *= 1 - .97 * s; hemi.color.lerp(_c.set(0xffd9a8), s); hemi.groundColor.lerp(_c.set(0x8a7358), s); hemi.intensity += (1.15 - hemi.intensity) * s; } scene.background = L.bg; U.uNight.value = L.n; world.r.toneMappingExposure = L.e; world.night = L.n; U.uSun.value.copy(L.d);
  plane.position.set(Math.round(x / 500) * 500, 0, Math.round(z / 500) * 500);
  if (sh) [x, z, R] = sh; const S = Math.min(420, Math.max(78, R * (sh ? .47 : .55))), sc = sun.shadow.camera; if (Math.abs(sc.right - S) > 12) { sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 10; sc.far = 1400; sc.updateProjectionMatrix(); }
  // Snap in the sun's two axes, not the road axes. Shadows stay still as the car moves.
  const tx = 2 * sc.right / world.shadow, p = sun.target.position.set(x, world.y, z);
  const a = _v.set(L.d.z, 0, -L.d.x).normalize(), b = _s.crossVectors(L.d, a);
  for (const axis of [a, b]) { const u = p.dot(axis); p.addScaledVector(axis, Math.round(u / tx) * tx - u); }
  sun.position.copy(p).addScaledVector(L.d, 620);
  sun.shadow.normalBias = tx * (2.08 - .46 * L.d.y); sun.shadow.bias = -(.051 + .13 * tx) / (sc.far - sc.near);
  // motion
  const t = U.uTime.value += dt; if (flagM && flags.some(f => Math.hypot(x - f[0], z - f[1]) < 900)) { const a = flagM.geometry.attributes.position, b = flagM.userData.p; for (let i = 0; i < a.count; i++) { const u = b[i * 3], k = u / 21; a.array[i * 3 + 2] = Math.sin(u * .55 - t * 4.2) * 1.5 * k; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(u * .4 - t * 3) * .5 * k; } a.needsUpdate = true; flagM.geometry.computeVertexNormals(); }
}
const shared = g => g === lampG || g === lampLight || g === roseG || g === poolG || g === shadeG || treeG.includes(g) || (world.carGeo && world.carGeo.includes(g));
export function buildingsNear(x, z, r, out) { out.length = 0; const cx = Math.floor(x / CH), cz = Math.floor(z / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = world.chunks.get((cx + i) + ',' + (cz + j)); if (c) for (const b of c.blds) if (b.k !== 8 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) out.push(b); } return out; }
export function parkedNear(x, z, r, out) { out.length = 0; const cx = Math.floor(x / CH), cz = Math.floor(z / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = world.chunks.get((cx + i) + ',' + (cz + j)); if (c) for (const p of c.cars) if (!p.duplicate && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) out.push(p); } return out; }
export { M as mats, scene, solids, lin, cyl, poolG as poolGeo, shadeG as shadeGeo, Geo, PS, rnd, insideB, inRing, CH, blob };
