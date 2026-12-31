// The city as data: roads, their graph, a spatial index, the Citadel mound, routing.
// World axes: x = east, z = south, y = up, in metres from the Citadel.

export const CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'track', 'pedestrian', 'link'];
export const SPEED = [27, 20, 16, 14, 11.5, 10, 8, 6, 5.5, 5, 3, 12]; // m/s that traffic aims for
const CELL = 64;

export const city = {
  names: [], places: [], landmarks: [], pois: [], districts: [], manifest: null, box: null,
  nE: 0, nN: 0
};

// On the web every map file is also there packed (tools/pack.py), a third of the size, for phones on mobile data. A browser that cannot unpack takes the plain file.
let packs = !window.claude && 'DecompressionStream' in window;
async function read(url, size, onBytes, raw) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!r.body) return raw ? r.arrayBuffer() : r.text();
  const rd = r.body.getReader(), parts = [], k = size / (+r.headers.get('content-length') || size); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); onBytes?.(value.length * k); }
  let b = new Blob(parts); const h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); if (h[0] === 31 && h[1] === 139) b = await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); return raw ? b.arrayBuffer() : b.text();
}
export async function text(url, size = 1, onBytes, raw) {
  if (packs) { let n = 0; try { return await read(url + '.gz', size, onBytes && (v => { n += v; onBytes(v); }), raw); } catch (e) { onBytes?.(-n); if (/ 404$/.test(e.message)) packs = false; } }
  return read(url, size, onBytes, raw);
}
export const land = { h: null }; // the height of the land outside the city, once wild.js has it

export async function loadCity(progress) {
  const man = city.manifest = JSON.parse(await text('data/manifest.json'));
  city.box = man.box; city.tiles = new Set(man.tiles);
  const files = ['roads.csv', 'names.json', 'areas.csv', 'places.json', 'pois.json', 'paths.csv'];
  const total = files.reduce((a, f) => a + man.sizes[f], 0); let got = 0;
  const [roads, names, areas, places, pois, paths, info, more] = await Promise.all([...files.map(f => text('data/' + f, man.sizes[f], n => { got += n; progress(Math.min(1, got / total)); })), text('data/safin/info.json'), text('data/safin/roads.csv')]);
  city.safin = JSON.parse(info); city.names = JSON.parse(names); city.places = [...JSON.parse(places), ...city.safin.places];
  for (const p of city.places) { p.z = -p.y; if (p.l) p.l = p.l.map(q => [q[0], -q[1]]); }
  city.landmarks = city.places.filter(p => p.t === 'landmark').map((p, i) => ({ ...p, i }));
  city.districts = city.places.filter(p => p.t === 'district'); city.pois = JSON.parse(pois).map(([k, r, x, z, h, en, ku]) => ({ k, r, x, z, h, en, ku }));
  city.areasText = areas; city.pathsText = paths;
  makeMound(city.places.find(p => p.t === 'citadel'));
  await tick(); parseRoads(roads, more, city.names.length); city.names.push(...city.safin.names); shelf(); await tick(); indexRoads(); markSignals(); reach();
}
const tick = () => new Promise(r => setTimeout(r));
function reach() { // how close you must drive to have found a landmark: closer where they stand side by side, but always possible from a street
  for (const l of city.landmarks) { const s = nearest(l.x, l.z, 600, mainland), e = s.e >= 0 ? s.d + 30 : 0; if (l.i < 30) { l.reach = Math.max(l.i === 0 ? 260 : l.i === 6 || l.i === 9 ? 320 : 150, e); continue; } let n = 1e9; for (const m of city.landmarks) if (m !== l) n = Math.min(n, Math.hypot(m.x - l.x, m.z - l.z)); l.reach = Math.max(60, Math.min(150, n * .6), e); }
}

// ---------------------------------------------------------------- mound
const MG = 4, MN = 160, MO = -MN * MG / 2; let mg = null;
function makeMound(c) {
  city.citadel = c; const P = c.l, n = P.length; mg = new Float32Array((MN + 1) * (MN + 1));
  for (let j = 0; j <= MN; j++) for (let i = 0; i <= MN; i++) {
    const x = MO + i * MG, z = MO + j * MG; let d = 1e9, ins = false;
    for (let a = 0, b = n - 1; a < n; b = a++) {
      const ax = P[a][0], az = P[a][1], bx = P[b][0], bz = P[b][1], ex = bx - ax, ez = bz - az;
      let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez); t = t < 0 ? 0 : t > 1 ? 1 : t;
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) ins = !ins;
    }
    const t = ins ? 1 : Math.max(0, 1 - d / c.r); mg[j * (MN + 1) + i] = c.h * t * t * (3 - 2 * t);
  }
}
export function ground(x, z) {
  const u = (x - MO) / MG, v = (z - MO) / MG;
  if (!(u >= 0 && v >= 0 && u < MN && v < MN)) return land.h && outside(x, z) > 0 ? land.h(x, z) : 0;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (MN + 1) + i;
  return (mg[k] * (1 - a) + mg[k + 1] * a) * (1 - b) + (mg[k + MN + 1] * (1 - a) + mg[k + MN + 2] * a) * b;
}
function shelf() { // car parks and streets along the foot of the mound lie level: the slope is cut back beside them
  const c = city, B = MO + MN * MG, W = MN + 1, best = new Float32Array(W * W).fill(1e9), to = new Float32Array(W * W), flat = new Uint8Array(W * W), R = 9, cut = () => { for (let q = 0; q < W * W; q++) if (best[q] < R) { const t = Math.max(0, (best[q] - 3.6) / (R - 3.6)); mg[q] = to[q] + (mg[q] - to[q]) * t * t * (3 - 2 * t); } best.fill(1e9); };
  for (const l of (c.areasText + '\n14,70 -1905 450 -80 20 45 -455 75|').split('\n')) { if (!l.startsWith('14,') && !l.startsWith('15,')) continue;
    const q = l.slice(3).split('|')[0].split(' '), P = []; let x = 0, y = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < q.length; i += 2) { x += +q[i] / 10; y += +q[i + 1] / 10; P.push([x, -y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, -y); z1 = Math.max(z1, -y); } if (x0 > B || x1 < MO || z0 > B || z1 < MO || x1 - x0 > 400 || z1 - z0 > 400) continue;
    let top = 0; for (const [a, b] of P) top = Math.max(top, ground(a, b)); if (top > 8) continue; // up on the Citadel itself
    for (let j = Math.max(0, Math.floor((z0 - R - MO) / MG)); j <= Math.min(MN, Math.ceil((z1 + R - MO) / MG)); j++) for (let i = Math.max(0, Math.floor((x0 - R - MO) / MG)); i <= Math.min(MN, Math.ceil((x1 + R - MO) / MG)); i++) {
      const X = MO + i * MG, Z = MO + j * MG; let d = 1e9, ins = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const ex = P[b][0] - P[a][0], ez = P[b][1] - P[a][1]; let t = ((X - P[a][0]) * ex + (Z - P[a][1]) * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.min(d, Math.hypot(X - P[a][0] - ex * t, Z - P[a][1] - ez * t)); if ((P[a][1] > Z) !== (P[b][1] > Z) && X < ex * (Z - P[a][1]) / ez + P[a][0]) ins = !ins; } if (ins) d = 0; if (d < 4) flat[j * W + i] = 1; if (d < best[j * W + i]) best[j * W + i] = d; } }
  cut(); for (let e = 0; e < c.nC; e++) if (!c.hot[e]) { for (let k = c.st[e]; k < c.st[e + 1]; k++) c.H[k] = ground(c.X[k], c.Z[k]); c.nh[c.a[e]] = c.H[c.st[e]]; c.nh[c.b[e]] = c.H[c.st[e + 1] - 1]; }
  for (let e = 0; e < c.nC; e++) if (c.street[e] && !c.hot[e]) for (let k = c.st[e]; k < c.st[e + 1] - 1; k++) {
    const ax = c.X[k], az = c.Z[k], ex = c.X[k + 1] - ax, ez = c.Z[k + 1] - az, w = c.w[e], m = w + R; if (Math.min(ax, ax + ex) > B + m || Math.max(ax, ax + ex) < MO - m || Math.min(az, az + ez) > B + m || Math.max(az, az + ez) < MO - m) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, ax + ex) - m - MO) / MG)), i1 = Math.min(MN, Math.floor((Math.max(ax, ax + ex) + m - MO) / MG)), j0 = Math.max(0, Math.ceil((Math.min(az, az + ez) - m - MO) / MG)), j1 = Math.min(MN, Math.floor((Math.max(az, az + ez) + m - MO) / MG)), l2 = ex * ex + ez * ez || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = MO + i * MG, z = MO + j * MG; let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - ax - ex * t, z - az - ez * t) - w, q = j * W + i; if (d < best[q]) { best[q] = d; to[q] = c.H[k] + (c.H[k + 1] - c.H[k]) * t; } }
  }
  for (let q = 0; q < W * W; q++) if (flat[q] && best[q] > 1.2) { best[q] = 0; to[q] = 0; }
  cut();
}
// how far beyond the edge of the city itself, in metres
export const fromTop = (x, z) => { const p = city.safin?.plate; return p ? Math.hypot(x - p[0], z + p[1]) - p[3] : 1e9; }; // metres outside the round place on top of Safin
export const outside = (x, z) => { const B = city.box; return Math.hypot(Math.max(0, B[0] - x, x - B[2]), Math.max(0, B[1] + z, -z - B[3])); };
export const MOUND = { MG, MN, MO, grid: () => mg };

// ---------------------------------------------------------------- roads
function bends(txt) { // the road into the hills comes with a point every 9 m; in the bends more are put in between, along a smooth curve
  const R = txt.split('\n').filter(Boolean).map(l => { const f = l.split(','), [g, h] = f[7].split('|'), q = g.split(' '), hs = h.split(' '); let x = 0, y = 0, z = 0; return { f, p: hs.map((t, i) => { const c = t[t.length - 1]; return [(x += +q[2 * i]) / 10, (y += +q[2 * i + 1]) / 10, (z += parseFloat(t)) / 10, c > 'a' ? c : '']; }) }; });
  const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), turn = (a, b, c) => { const u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]); return Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); }, back = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  return R.map(({ f, p }, i) => { const n = p.length, A = R[i - 1], B = R[i + 1], P = [A && A.f[5] === f[4] ? A.p[A.p.length - 2] : back(p[0], p[1]), ...p, B && B.f[4] === f[5] ? B.p[1] : back(p[n - 1], p[n - 2])], o = [p[0]]; for (let j = 1; j < n; j++) { const [a, b, c, d] = [P[j - 1], P[j], P[j + 1], P[j + 2]], m = Math.min(4, Math.ceil(Math.max(turn(a, b, c), turn(b, c, d)) / .07)); for (let k = 1; k < m; k++) o.push([...[0, 1, 2].map(q => cr(a[q], b[q], c[q], d[q], k / m)), b[3] === c[3] ? b[3] : '']); o.push(c); } return { f, p: o }; });
}
function parseRoads(txt, more, n0) { // the city's streets, then the road to Shaqlawa and up Safin: those from number c.nC on have heights of their own
  const L = txt.split('\n'), c = city, C = c.nC = L.length - 1, W = bends(more); const n = C + W.length;
  c.nE = n; c.cls = new Uint8Array(n); c.one = new Uint8Array(n); c.w = new Float32Array(n); c.name = new Int32Array(n);
  c.a = new Int32Array(n); c.b = new Int32Array(n); c.lev = new Int8Array(n); c.len = new Float32Array(n); c.st = new Int32Array(n + 1); c.hot = new Uint8Array(n);
  let cap = 420000; let X = new Float32Array(cap), Z = new Float32Array(cap), H = new Float32Array(cap), S = new Float32Array(cap), O = new Uint8Array(cap), TN = new Uint8Array(cap), RL = new Uint8Array(cap), k = 0, nn = 0; // TN: in a tunnel; RL: rails on the left 1, on the right 2
  for (let e = 0; e < n; e++) {
    const wild = e >= C, w = wild && W[e - C], f = wild ? w.f : L[e + 1].split(','); c.cls[e] = f[0]; c.one[e] = f[1]; c.w[e] = f[2] / 10; c.name[e] = f[3]; c.a[e] = f[4]; c.b[e] = f[5]; c.lev[e] = f[6];
    nn = Math.max(nn, c.a[e], c.b[e]); if (wild && c.name[e] >= 0) c.name[e] += n0;
    if (wild) { c.st[e] = k; c.hot[e] = 1; if (k + w.p.length > cap) throw new Error('too many points'); let s = 0, l = null; for (const p of w.p) { if (l) s += Math.hypot(p[0] - l[0], p[1] - l[1]); X[k] = p[0]; Z[k] = -p[1]; H[k] = p[2]; S[k] = s; O[k] = p[3] === 'o' ? 1 : 0; TN[k] = p[3] === 't' ? 1 : 0; RL[k++] = p[3] === 'l' ? 1 : p[3] === 'r' ? 2 : p[3] === 'b' ? 3 : 0; l = p; } c.len[e] = s; continue; }
    const [g, h] = f[7].split('|'), q = g.split(' '), hs = h ? h.split(' ') : null; c.st[e] = k; c.hot[e] = hs ? 1 : 0;
    if (k + q.length > cap) { cap *= 2; const gr = (A, T) => { const B = new T(cap); B.set(A); return B; }; X = gr(X, Float32Array); Z = gr(Z, Float32Array); H = gr(H, Float32Array); S = gr(S, Float32Array); O = gr(O, Uint8Array); TN = gr(TN, Uint8Array); RL = gr(RL, Uint8Array); }
    let x = 0, y = 0, s = 0;
    for (let i = 0; i < q.length; i += 2) {
      const dx = +q[i], dy = +q[i + 1]; x += dx; y += dy; if (i) s += Math.hypot(dx, dy) / 10;
      X[k] = x / 10; Z[k] = -y / 10; S[k] = s; let hh = 0;
      if (hs) { const t = hs[i >> 1]; hh = parseFloat(t) / 10; O[k] = t.endsWith('o') ? 1 : 0; }
      H[k] = hh + ground(X[k], Z[k]); k++;
    }
    c.len[e] = s;
  }
  c.st[n] = k; c.X = X; c.Z = Z; c.H = H; c.S = S; c.O = O; c.TN = TN; c.RL = RL; c.nN = nn + 1;
  c.nx = new Float32Array(c.nN); c.nz = new Float32Array(c.nN); c.nh = new Float32Array(c.nN);
  const deg = new Int32Array(c.nN + 1);
  for (let e = 0; e < n; e++) { deg[c.a[e]]++; deg[c.b[e]]++; const p = c.st[e], q = c.st[e + 1] - 1; c.nx[c.a[e]] = X[p]; c.nz[c.a[e]] = Z[p]; c.nh[c.a[e]] = H[p]; c.nx[c.b[e]] = X[q]; c.nz[c.b[e]] = Z[q]; c.nh[c.b[e]] = H[q]; }
  c.ns = new Int32Array(c.nN + 1); for (let i = 0, a = 0; i < c.nN; i++) { c.ns[i] = a; a += deg[i]; c.ns[i + 1] = a; }
  const fill = c.ns.slice(); c.ne = new Int32Array(2 * n);
  for (let e = 0; e < n; e++) { c.ne[fill[c.a[e]]++] = e; c.ne[fill[c.b[e]]++] = e; }
  // drivable = counts as a street, used by traffic and routing
  c.street = new Uint8Array(n); let km = 0;
  for (let e = 0; e < n; e++) if (c.cls[e] !== 9 && c.cls[e] !== 10) { c.street[e] = 1; km += c.len[e]; }
  c.totalKm = km / 1000;
}
export const degree = n => city.ns[n + 1] - city.ns[n];

const grid = new Map(), key = (i, j) => (i + 2048) * 4096 + (j + 2048);
function indexRoads() {
  const { X, Z, st, nE } = city;
  for (let e = 0; e < nE; e++) for (let k = st[e]; k < st[e + 1] - 1; k++) {
    const steps = Math.max(1, Math.ceil(Math.hypot(X[k + 1] - X[k], Z[k + 1] - Z[k]) / (CELL / 2))); let last = -1;
    for (let t = 0; t <= steps; t++) {
      const q = key(Math.floor((X[k] + (X[k + 1] - X[k]) * t / steps) / CELL), Math.floor((Z[k] + (Z[k + 1] - Z[k]) * t / steps) / CELL));
      if (q === last) continue; last = q; let l = grid.get(q); if (!l) grid.set(q, l = []);
      if (l[l.length - 1] !== k * 1) { l.push(e, k); }
    }
  }
}
// visit each polyline piece near a point: f(edge, pointIndex)
export function near(x, z, r, f) {
  const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(key(i, j)); if (l) for (let k = 0; k < l.length; k += 2) f(l[k], l[k + 1]); }
}
export function edgesNear(x, z, r) { const s = new Set(); near(x, z, r + CELL / 2, e => s.add(e)); return s; }

// nearest road piece; fn filters edges
const NR = { e: -1, d: 1e9, s: 0, h: 0, x: 0, z: 0, dx: 0, dz: 0, side: 0 };
export function nearest(x, z, r, ok, out = NR) {
  const { X, Z, H, S } = city; out.e = -1; out.d = 1e9;
  near(x, z, r, (e, k) => {
    if (ok && !ok(e)) return;
    const ex = X[k + 1] - X[k], ez = Z[k + 1] - Z[k], l2 = ex * ex + ez * ez || 1e-6;
    let t = ((x - X[k]) * ex + (z - Z[k]) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = X[k] + ex * t, pz = Z[k] + ez * t, d = Math.hypot(x - px, z - pz);
    if (d < out.d && d <= r) { const l = Math.sqrt(l2); out.e = e; out.d = d; out.s = S[k] + l * t; out.h = H[k] + (H[k + 1] - H[k]) * t; out.x = px; out.z = pz; out.dx = ex / l; out.dz = ez / l; out.side = (x - px) * -ez + (z - pz) * ex > 0 ? 1 : -1; }
  });
  return out;
}

// what a wheel at (x,z) currently at height y stands on
const SF = { y: 0, e: -1, road: false, dirt: false, blocked: false, s: 0 };
export function surface(x, z, y) {
  const { X, Z, H, S, w, cls, nC, TN, RL } = city, g = ground(x, z); let best = 1e9, wall = false, trench = false, rail = false, lane = false;
  SF.e = -1; SF.road = false; SF.dirt = true; SF.blocked = false; SF.y = g;
  near(x, z, 9, (e, k) => {
    const ex = X[k + 1] - X[k], ez = Z[k + 1] - Z[k], l2 = ex * ex + ez * ez || 1e-6;
    let t = ((x - X[k]) * ex + (z - Z[k]) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - X[k] - ex * t, z - Z[k] - ez * t), h = H[k] + (H[k + 1] - H[k]) * t, dy = h - y; if (e >= nC) { if (Math.abs(dy) > 4) return; if (RL[k] && RL[k + 1] && d > w[e] - .45 && d < w[e] + 2 && RL[k] & RL[k + 1] & ((x - X[k]) * -ez + (z - Z[k]) * ex > 0 ? 2 : 1)) rail = true; }
    const hw = Math.abs(h - g) > .9 ? Math.max(1.3, w[e] - .3) : w[e] + .5; if (d > hw) return;
    if (Math.abs(dy) < 1.5) { if (d < w[e] - .9) lane = true;
      const rank = d / hw + Math.abs(dy) * .8 + (cls[e] > 8 && cls[e] < 11 ? 2 : 0);
      if (rank < best) { best = rank; SF.e = e; SF.y = h; SF.road = true; SF.dirt = cls[e] === 9; SF.s = S[k] + Math.sqrt(l2) * t; }
    } else if (dy > 0 && dy < 3.4 && d < hw - .6) wall = true;
    if (h - g < -.9 && d < hw) trench = true;
  });
  if (rail && !lane) SF.blocked = true; if (!SF.road) { if (Math.abs(g - y) > 1.6 || wall || trench) SF.blocked = true; }
  return SF;
}

// position on an edge at arclength s: writes x,z,h and unit direction (a->b)
export function at(e, s, o) {
  const { X, Z, H, S, st } = city; let lo = st[e], hi = st[e + 1] - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const l = S[lo + 1] - S[lo] || 1e-6; let t = (s - S[lo]) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = X[lo + 1] - X[lo], ez = Z[lo + 1] - Z[lo], m = Math.hypot(ex, ez) || 1e-6;
  o.x = X[lo] + ex * t; o.z = Z[lo] + ez * t; o.h = H[lo] + (H[lo + 1] - H[lo]) * t; o.dx = ex / m; o.dz = ez / m; return o;
}

function markSignals() {
  city.sig = new Uint8Array(city.nN); city.signals = [];
  const pts = city.places.filter(p => p.t === 'signal'), used = new Set();
  for (const p of pts) {
    let bn = -1, bd = 32;
    near(p.x, p.z, 32, e => { if (!city.street[e] || city.lev[e]) return; for (const n of [city.a[e], city.b[e]]) { if (degree(n) < 3) continue; const d = Math.hypot(city.nx[n] - p.x, city.nz[n] - p.z); if (d < bd) { bd = d; bn = n; } } });
    if (bn >= 0 && !used.has(bn)) { used.add(bn); city.sig[bn] = 1; city.signals.push(bn); }
  }
}

export function nameOf(e) { const n = e >= 0 ? city.name[e] : -1; return n >= 0 ? city.names[n] : null; }
export function districtAt(x, z) {
  let b = null, bd = 1500; for (const d of city.districts) { const q = Math.hypot(d.x - x, d.z - z) * (d.big ? 1.15 : 1); if (q < bd) { bd = q; b = d; } } return b;
}

// ---------------------------------------------------------------- routing (A* on travel time)
// streets joined to the rest of the city: a lane drawn on its own cannot be driven to
let isle = null; const mainland = e => {
  const c = city; if (!isle) { const P = new Int32Array(c.nN).map((_, i) => i), f = i => { while (P[i] !== i) i = P[i] = P[P[i]]; return i; }, N = new Map(); for (let q = 0; q < c.nE; q++) if (c.street[q]) P[f(c.a[q])] = f(c.b[q]); for (let q = 0; q < c.nE; q++) if (c.street[q]) { const r = f(c.a[q]); N.set(r, (N.get(r) || 0) + 1); } const top = [...N].sort((a, b) => b[1] - a[1])[0][0]; isle = new Uint8Array(c.nE); for (let q = 0; q < c.nE; q++) isle[q] = c.street[q] && f(c.a[q]) === top ? 1 : 0; } return isle[e];
};
export function route(x0, z0, x1, z1) { return path(x0, z0, x1, z1, false) || path(x0, z0, x1, z1, true); } // if one-way streets shut a place off, go in the wrong way rather than not at all
function path(x0, z0, x1, z1, any) {
  const c = city, A = { ...nearest(x0, z0, 400, mainland) }, B = { ...nearest(x1, z1, 600, mainland) };
  if (A.e < 0 || B.e < 0) return null;
  const G = new Float64Array(c.nN).fill(Infinity), from = new Int32Array(c.nN).fill(-1), done = new Uint8Array(c.nN), hp = [], hv = [];
  const h = n => Math.hypot(c.nx[n] - B.x, c.nz[n] - B.z) / 27;
  const push = (v, n) => { let i = hp.length; hp.push(v); hv.push(n); while (i) { const p = (i - 1) >> 1; if (hp[p] <= v) break; hp[i] = hp[p]; hv[i] = hv[p]; i = p; } hp[i] = v; hv[i] = n; };
  const pop = () => { const r = hv[0], v = hp.pop(), n = hv.pop(); if (hp.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= hp.length) break; if (k + 1 < hp.length && hp[k + 1] < hp[k]) k++; if (hp[k] >= v) break; hp[i] = hp[k]; hv[i] = hv[k]; i = k; } hp[i] = v; hv[i] = n; } return r; };
  const v = e => SPEED[c.cls[e]];
  const seed = (n, g) => { if (g < G[n]) { G[n] = g; push(g + h(n), n); } };
  seed(c.b[A.e], (c.len[A.e] - A.s) / v(A.e)); seed(c.a[A.e], (c.one[A.e] ? 60 : 0) + A.s / v(A.e));
  const goal = new Map([[c.a[B.e], B.s / v(B.e)], [c.b[B.e], (c.one[B.e] ? 60 : 0) + (c.len[B.e] - B.s) / v(B.e)]]);
  let end = -1, bestT = Infinity;
  while (hp.length) {
    const n = pop(); if (done[n]) continue; done[n] = 1; if (G[n] + h(n) > bestT) break;
    if (goal.has(n) && G[n] + goal.get(n) < bestT) { bestT = G[n] + goal.get(n); end = n; }
    for (let k = c.ns[n]; k < c.ns[n + 1]; k++) {
      const e = c.ne[k]; if (!c.street[e]) continue; const fwd = c.a[e] === n; if (c.one[e] && !fwd && !any) continue;
      const m = fwd ? c.b[e] : c.a[e], g = G[n] + c.len[e] / v(e) + .8; if (g < G[m]) { G[m] = g; from[m] = e; push(g + h(m), m); }
    }
  }
  const pts = []; const add = (e, rev) => { const p = c.st[e], q = c.st[e + 1]; if (rev) for (let k = p; k < q; k++) pts.push([c.X[k], c.Z[k], c.H[k]]); else for (let k = q - 1; k >= p; k--) pts.push([c.X[k], c.Z[k], c.H[k]]); };
  const part = (e, s0, s1) => { const L = []; for (let k = c.st[e]; k < c.st[e + 1]; k++) if (c.S[k] > Math.min(s0, s1) + .3 && c.S[k] < Math.max(s0, s1) - .3) L.push([c.X[k], c.Z[k], c.H[k]]); if (s1 < s0) L.reverse(); pts.push(...L); }; // the bends of the first and the last street, from s0 to s1
  pts.push([B.x, B.z, B.h]);
  if (A.e === B.e && (any || !(c.one[A.e] && B.s < A.s))) { part(B.e, B.s, A.s); pts.push([A.x, A.z, A.h]); }
  else {
    if (end < 0) return null; part(B.e, B.s, c.a[B.e] === end && (c.b[B.e] !== end || B.s <= c.len[B.e] / 2) ? 0 : c.len[B.e]); let first = end;
    for (let n = end; ;) { const e = from[n]; if (n === end || e < 0) pts.push([c.nx[n], c.nz[n], c.nh[n]]); first = n; if (e < 0) break; const fwd = c.b[e] === n; add(e, !fwd); n = fwd ? c.a[e] : c.b[e]; }
    part(A.e, c.a[A.e] === first && (c.b[A.e] !== first || A.s <= c.len[A.e] / 2) ? 0 : c.len[A.e], A.s); pts.push([A.x, A.z, A.h]);
  }
  pts.reverse(); const out = [pts[0]]; for (const p of pts) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > .5) out.push(p); }
  let len = 0; const cum = [0]; for (let i = 1; i < out.length; i++) { len += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); cum.push(len); }
  return { pts: out, cum, len };
}
