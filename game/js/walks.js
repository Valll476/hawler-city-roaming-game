// Footpaths. The true ones come from the map; the parks it leaves empty get made-up ones (tools/paths.py). Lamps, seats and trees line the walks in the parks.
import { city, ground } from './city.js';
const CELL = 24, H = new Map(), key = (x, z) => Math.floor(x / CELL) * 4099 + Math.floor(z / CELL);
export const walks = { list: [], gardens: [], along: new Map() }; // list: {k, w, P}, gardens: [kind, x, z, radius, turn], along: chunk -> things beside the walks
export function loadWalks(txt, CH) {
  for (const row of txt.split('\n').slice(1)) {
    const [a, b, c] = row.split(','), k = +a, v = c.split(' ').map(Number); if (k >= 10) { walks.gardens.push([k, v[0] / 10, v[1] / 10, b / 10, v[2] / 100]); continue; }
    const P = [], w = b / 10; let x = 0, z = 0; for (let i = 0; i < v.length; i += 2) { x += v[i]; z += v[i + 1]; P.push([x / 10, z / 10]); } if (P.length < 2) continue; walks.list.push({ k, w, P });
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], m = w + 3.2, x0 = Math.floor((Math.min(p[0], q[0]) - m) / CELL), x1 = Math.floor((Math.max(p[0], q[0]) + m) / CELL), z0 = Math.floor((Math.min(p[1], q[1]) - m) / CELL), z1 = Math.floor((Math.max(p[1], q[1]) + m) / CELL); for (let s = x0; s <= x1; s++) for (let t = z0; t <= z1; t++) { const h = s * 4099 + t; let l = H.get(h); if (!l) H.set(h, l = []); l.push(p[0], p[1], q[0], q[1], w); } }
  }
  const put = (t, x, z, a) => { const h = Math.floor(x / CH) + ',' + Math.floor(z / CH); let l = walks.along.get(h); if (!l) walks.along.set(h, l = { lamp: [], seat: [], tree: [], walk: [] }); l[t].push([x, z, a]); };
  for (const { k, w, P } of walks.list) if (k === 0 || k === 5) { // lamps and trees on both sides in turn, a seat now and then
    let s = 0, next = [8, 19, 5, 13], sd = 1; const step = [23, 41, 9.5, 27], T = ['lamp', 'seat', 'tree', 'walk'], out = [.55, .62, 2.3, 0];
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .05) continue; const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; for (let j = 0; j < 4; j++) while (next[j] < s + l) { const f = next[j] - s, o = (w + out[j]) * (j === 3 ? .4 : 1) * (sd = -sd), x = p[0] + ux * f - uz * o, z = p[1] + uz * f + ux * o; if (j === 3 || !onWalk(x, z, .3)) put(T[j], x, z, j === 3 ? Math.atan2(ux * sd, uz * sd) : Math.atan2(uz * sd, -ux * sd)); next[j] += step[j] * (j === 2 && k === 0 ? 1.5 : 1); } s += l; }
  }
}
export function onWalk(x, z, r = 0) { const l = H.get(key(x, z)); if (l) for (let i = 0; i < l.length; i += 5) { const ax = l[i], az = l[i + 1], ex = l[i + 2] - ax, ez = l[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), d = l[i + 4] + r, u = x - ax - ex * t, v = z - az - ez * t; if (u * u + v * v < d * d) return true; } return false; }
// flat strips laid on the grass, kerb first, in squares of 1.4 km
export function walkGeos(Geo, lin) {
  const S = 1400, M = new Map(), COL = { 0: ['#cdbf9f', '#a08f70'], 1: ['#c4b698', '#a08f70'], 2: ['#b39a72', '#a78c62'], 3: ['#bdb3a0', '#8d8272'], 4: ['#a8604a', '#d9d2c4'], 5: ['#cdbf9f', '#a08f70'] }, UP = [0, 1, 0]; for (const k in COL) COL[k] = COL[k].map(lin);
  const G = P => { const h = Math.floor(P[0][0] / S) + ',' + Math.floor(P[0][1] / S); let g = M.get(h); if (!g) M.set(h, g = new Geo({ p: 3, n: 3, c: 3, aK: 1 })); return g; }, N = P => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], n = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; }, u = i ? n(a, p) : n(p, b), v = i < P.length - 1 ? n(p, b) : u, x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z) || 1, m = 1 / Math.max(.55, (x * u[0] + z * u[1]) / l); return [x / l * m, z / l * m]; });
  for (const rim of [1, 0]) for (const { k, w, P } of walks.list) { if (rim && k === 2) continue; const g = G(P), n = N(P), c = COL[k][rim], h = w + (rim ? .24 : 0), base = g.n; P.forEach((p, i) => { for (const e of [-1, 1]) g.v({ p: [p[0] + n[i][0] * h * e, .02, p[1] + n[i][1] * h * e], n: UP, c, aK: [rim || k === 2 ? 6 : 11] }); }); for (let i = 1; i < P.length; i++) { if (ground(P[i][0], P[i][1]) > .3 || ground(P[i - 1][0], P[i - 1][1]) > .3) continue; const a = base + i * 2; g.quad(a - 2, a - 1, a + 1, a); } }
  return [...M.values()];
}
