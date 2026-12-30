// The city map (full screen) and the small round one, drawn like a road sign: white streets on sign blue.
import { city } from './city.js';
import { KINDS, STAR, placesIn } from './places.js';
import { wild } from './wild.js';

const B = 1000, GRP = c => c <= 1 ? 0 : c <= 3 ? 1 : c === 4 || c === 5 || c === 11 ? 2 : c === 9 || c === 10 ? 4 : 3;
const buckets = new Map(); export const driven = { set: null, path: new Path2D(), km: 0, n: 0 };
export const COL = { bg: '#0b4596', land: '#0d4fa9', park: '#1668a8', water: '#3f9bd8', road: ['#ffffff', '#ffffff', '#cfe0f7', '#8fb3e2', '#5f8fcf'], driven: '#ffd34d', route: '#ff6b57' };
export function initMap() {
  const c = city, lists = new Map();
  for (let e = 0; e < c.nE; e++) { const m = (c.st[e] + c.st[e + 1]) >> 1, k = Math.floor(c.X[m] / B) + ',' + Math.floor(c.Z[m] / B); let l = lists.get(k); if (!l) lists.set(k, l = [[], [], [], [], []]); l[GRP(c.cls[e])].push(e); }
  for (const [k, l] of lists) { const [i, j] = k.split(',').map(Number); buckets.set(k, { i, j, l, p: [] }); }
  driven.set = new Uint8Array(c.nE);
}
const trace = (P, e) => { const c = city; P.moveTo(c.X[c.st[e]], c.Z[c.st[e]]); for (let k = c.st[e] + 1; k < c.st[e + 1]; k++) P.lineTo(c.X[k], c.Z[k]); };
const pathOf = (b, g) => { if (!b.p[g]) { const P = b.p[g] = new Path2D(); for (const e of b.l[g]) trace(P, e); } return b.p[g]; };
export function mark(e) { if (e < 0 || driven.set[e] || !city.street[e]) return false; driven.set[e] = 1; driven.km += city.len[e] / 1000; driven.n++; trace(driven.path, e); return true; }

const parks = []; export function addParks(P) { for (const a of P) if ((a.x1 - a.x0) * (a.y1 - a.y0) > 5000 && (a.k === 4 || a.k === 5 || a.k === 7)) parks.push(a); }
let parkP; function parkPath() { if (!parkP) { parkP = new Path2D(); for (const a of parks) { a.ring.forEach((p, i) => i ? parkP.lineTo(p.x, -p.y) : parkP.moveTo(p.x, -p.y)); parkP.closePath(); } } return parkP; }

// draw roads into ctx whose transform already maps metres to pixels; s = pixels per metre
export function drawRoads(g, s, x0, z0, x1, z1, dpr) {
  const R = wild.relief; if (R && x1 > R.x && x0 < R.x + R.w && z0 < R.z + R.h && z1 > R.z) { const q = R.w / R.c.width, i0 = Math.max(0, Math.floor((x0 - R.x) / q) - 1), j0 = Math.max(0, Math.floor((z0 - R.z) / q) - 1), i1 = Math.min(R.c.width, Math.ceil((x1 - R.x) / q) + 1), j1 = Math.min(R.c.height, Math.ceil((z1 - R.z) / q) + 1); g.drawImage(R.c, i0, j0, i1 - i0, j1 - j0, R.x + i0 * q, R.z + j0 * q, (i1 - i0) * q, (j1 - j0) * q); } // only the piece in view: Safari's engine draws nothing when the rest reaches far outside
  g.fillStyle = COL.park; g.fill(parkPath()); const cl = city.citadel.l; g.beginPath(); cl.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = '#c78a4c'; g.fill();
  g.lineCap = 'round'; g.lineJoin = 'round'; const vis = []; for (const b of buckets.values()) if ((b.i + 1.3) * B > x0 && (b.i - .3) * B < x1 && (b.j + 1.3) * B > z0 && (b.j - .3) * B < z1) vis.push(b);
  const px = v => v * dpr / s; const W = [Math.max(px(2.1), 11), Math.max(px(1.35), 9), Math.max(px(.7), 7), Math.max(px(.42), 5), Math.max(px(.35), 3)];
  for (const i of [4, 3, 2, 1, 0]) { if (i === 4 && s / dpr < .03) continue; g.strokeStyle = COL.road[i]; g.lineWidth = W[i]; g.globalAlpha = i === 3 ? Math.min(1, .5 + s / dpr * 3) : 1; for (const b of vis) if (b.l[i].length) g.stroke(pathOf(b, i)); }
  g.globalAlpha = 1; if (driven.n) { g.strokeStyle = COL.driven; g.lineWidth = Math.max(px(2), 8); g.stroke(driven.path); }
}
export function drawRoute(g, r, w) { if (!r) return; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = COL.route; g.lineWidth = w; g.stroke(); }
export function arrow(g, x, y, a, r, c = '#ff4b3a') { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .42); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = r * .24; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }

// ---------------------------------------------------------------- minimap
const dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * .42; g.strokeStyle = '#fff'; g.stroke(); };
const ink = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150 ? '#0a2c5e' : '#fff'; }, letter = (g, f, x, y, px) => { g.font = `700 ${px}px "Readex Pro","Noto Kufi Arabic",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink(f.paint); g.fillText([...f.name][0]?.toUpperCase() || '', x, y + px * .06); };
export function drawMini(cv, p, yaw, route, lm, speed, pals = [], marks = []) {
  const g = cv.getContext('2d'), n = cv.width, dpr = n / cv.clientWidth || 1, R = 230 + speed * 7, s = n / 2 / R;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = COL.land; g.fillRect(0, 0, n, n); g.translate(n / 2, n * .58); g.rotate(yaw); g.scale(s, s); g.translate(-p.x, -p.z);
  drawRoads(g, s, p.x - R * 1.5, p.z - R * 1.5, p.x + R * 1.5, p.z + R * 1.5, dpr); drawRoute(g, route, 5.5 * dpr / s);
  g.setTransform(1, 0, 0, 1, 0, 0); const ca = Math.cos(yaw), sa = Math.sin(yaw), to = (x, z) => { const dx = (x - p.x) * s, dz = (z - p.z) * s; return [n / 2 + dx * ca - dz * sa, n * .58 + dx * sa + dz * ca]; };
  const mk = []; placesIn(p.x - R * 1.4, p.z - R * 1.4, p.x + R * 1.4, p.z + R * 1.4, l => { if (l.k === undefined || l.r < 3) mk.push(l); }); mk.sort((a, b) => (a.r || 0) - (b.r || 0)); const put = [];
  for (const l of mk) { const [x, y] = to(l.x, l.z), big = l.k === undefined, r = big ? 9 : 7; if (Math.hypot(x - n / 2, y - n / 2) > n / 2 - 5 * dpr || put.some(q => Math.hypot(q[0] - x, q[1] - y) < 15 * dpr)) continue; put.push([x, y]); const w = (r + 2) * 2 * dpr; g.drawImage(icon(big ? l.found ? 'found' : 'land' : l.k, r, dpr), x - w / 2, y - w / 2, w, w); if (put.length > 12) break; }
  if (route) { const e = route.pts[route.pts.length - 1], q = to(e[0], e[1]), dx = q[0] - n / 2, dy = q[1] - n / 2, d = Math.hypot(dx, dy), k = Math.min(1, (n / 2 - 9 * dpr) / d); g.beginPath(); g.arc(n / 2 + dx * k, n / 2 + dy * k, 7 * dpr, 0, 7); g.fillStyle = COL.route; g.fill(); g.strokeStyle = '#fff'; g.stroke(); }
  for (const [x, z, c] of marks) { const q = to(x, z), dx = q[0] - n / 2, dy = q[1] - n / 2, k = Math.min(1, (n / 2 - 10 * dpr) / (Math.hypot(dx, dy) || 1)); dot(g, n / 2 + dx * k, n / 2 + dy * k, 7 * dpr, c); } // people who want a taxi
  arrow(g, n / 2, n * .58, Math.PI - p.h + yaw, 11 * dpr);
  for (const f of [...pals].reverse()) { // everybody who drives is on the round map: on the rim, in the right direction, when far away
    const q = to(f.x, f.z), dx = q[0] - n / 2, dy = q[1] - n / 2, l = Math.hypot(dx, dy) || 1, R = n / 2 - 12.5 * dpr, k = Math.min(1, R / l), x = n / 2 + dx * k, y = n / 2 + dy * k; if (Math.hypot(q[0] - n / 2, q[1] - n * .58) < 15 * dpr) continue;
    if (k < 1) { const a = Math.atan2(dy, dx); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(13 * dpr, 0); g.lineTo(7.5 * dpr, -6 * dpr); g.lineTo(7.5 * dpr, 6 * dpr); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore(); } else { g.save(); g.translate(x, y); g.rotate(Math.PI - f.h + yaw); g.beginPath(); g.moveTo(0, -13 * dpr); g.lineTo(6 * dpr, -7 * dpr); g.lineTo(-6 * dpr, -7 * dpr); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore(); }
    dot(g, x, y, 8.5 * dpr, f.paint); letter(g, f, x, y, 10.5 * dpr);
  }
}

// ---------------------------------------------------------------- full map
export class CityMap {
  constructor(cv, onPick) {
    this.cv = cv; this.on = onPick; this.x = 0; this.z = 0; this.s = .05; this.pins = new Map(); this.buf = document.createElement('canvas'); this.dirty = true; this.items = []; this.fresh = 0; this.only = undefined; let moved = 0, d0 = 0;
    const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); this.pins.set(e.pointerId, loc(e)); moved = this.pins.size > 1 ? 99 : 0; d0 = 0; });
    cv.addEventListener('pointermove', e => { const a = this.pins.get(e.pointerId); if (!a) return; const b = loc(e); if (this.pins.size === 1) { this.x -= (b[0] - a[0]) / this.s; this.z -= (b[1] - a[1]) / this.s; moved += Math.hypot(b[0] - a[0], b[1] - a[1]); } this.pins.set(e.pointerId, b); if (this.pins.size === 2) { const [p, q] = [...this.pins.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d0) this.zoom(d / d0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); d0 = d; } this.touch(); });
    const up = e => { const a = this.pins.get(e.pointerId); this.pins.delete(e.pointerId); d0 = 0; if (a && e.type === 'pointerup' && moved < 6) { for (const f of this.pals || []) { const m = f.mark; if (m && a[0] > m[0] && a[1] > m[1] && a[0] < m[2] && a[1] < m[3]) { this.x = f.x; this.z = f.z; this.touch(); return this.on(f.x, f.z, f); } } const [w, z] = this.toWorld(...loc(e)); let hit = null, hd = 22; for (const l of [...(this.pals || []), ...this.items.filter(i => i.l).map(i => i.l)]) { const q = this.toPx(l.x, l.z), d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d < hd) { hd = d; hit = l; } } this.on(hit ? hit.x : w, hit ? hit.z : z, hit); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016), ...loc(e)); }, { passive: false });
  }
  get w() { return this.cv.clientWidth; } get h() { return this.cv.clientHeight; }
  toPx(x, z) { return [(x - this.x) * this.s + this.w / 2, (z - this.z) * this.s + this.h / 2]; }
  toWorld(a, b) { return [(a - this.w / 2) / this.s + this.x, (b - this.h / 2) / this.s + this.z]; }
  zoom(f, a = this.w / 2, b = this.h / 2) { const [x, z] = this.toWorld(a, b); this.s = Math.max(Math.min(this.w, this.h) / 52000, Math.min(2.2, this.s * f)); const [x2, z2] = this.toWorld(a, b); this.x += x - x2; this.z += z - z2; this.touch(); }
  touch() { this.x = Math.max(-13500, Math.min(33000, this.x)); this.z = Math.max(-28000, Math.min(13500, this.z)); this.last = performance.now(); this.dirty = this.stale = true; }
  open(x, z, s) { const d = Math.min(2, devicePixelRatio || 1); this.d = d; this.cv.width = this.buf.width = this.w * d; this.cv.height = this.buf.height = this.h * d; this.x = x; this.z = z; if (s) this.s = s; this.last = 0; this.dirty = this.stale = true; }
  render(p, route, pick, pals = [], marks = []) {
    this.pals = pals;
    const { cv, buf, d } = this, now = performance.now(), g = cv.getContext('2d'); if (cv.width !== Math.round(this.w * d) || cv.height !== Math.round(this.h * d)) { this.open(this.x, this.z); }
    if (this.dirty && now - this.last > 110) { const b = buf.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = COL.bg; b.fillRect(0, 0, buf.width, buf.height); const s = this.s * d; b.setTransform(s, 0, 0, s, buf.width / 2 - this.x * s, buf.height / 2 - this.z * s); const [x0, z0] = this.toWorld(0, 0), [x1, z1] = this.toWorld(this.w, this.h); drawRoads(b, s, x0, z0, x1, z1, d); this.b = { x: this.x, z: this.z, s: this.s }; this.dirty = false; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = COL.bg; g.fillRect(0, 0, cv.width, cv.height); if (this.b) { const k = this.s / this.b.s, o = this.toPx(this.b.x, this.b.z); g.drawImage(buf, o[0] * d - buf.width / 2 * k, o[1] * d - buf.height / 2 * k, buf.width * k, buf.height * k); }
    const s = this.s * d; g.setTransform(s, 0, 0, s, cv.width / 2 - this.x * s, cv.height / 2 - this.z * s); g.lineCap = g.lineJoin = 'round'; drawRoute(g, route, 5 / this.s); g.setTransform(d, 0, 0, d, 0, 0);
    if (this.stale && now - this.fresh > 130) { this.layout(p, pals); this.fresh = now; this.stale = false; }
    const PP = pals.map(f => [f, ...this.toPx(f.x, f.z)]), [cx, cy] = this.toPx(p.x, p.z); g.textBaseline = 'middle'; g.lineJoin = 'round'; g.textAlign = 'left';
    for (const i of this.items) {
      const [x, y] = this.toPx(i.x, i.z); if (x < -260 || y < -60 || x > this.w + 260 || y > this.h + 60) continue;
      if (i.a !== undefined) { g.save(); g.translate(x, y); g.rotate(i.a); g.font = i.f; g.textAlign = 'center'; g.lineWidth = 4.5; g.strokeStyle = i.o; g.strokeText(i.t, 0, 0); g.fillStyle = i.c; g.fillText(i.t, 0, 0); g.restore(); continue; }
      if (i.l) { const q = i.l, n = q.k === undefined ? q.found ? 'found' : 'land' : q.k, r = q.k === undefined ? 11 : 9; g.drawImage(icon(n, r, d), x - r - 2, y - r - 2, (r + 2) * 2, (r + 2) * 2); }
      if (i.t) { g.font = i.f; g.lineWidth = 4; g.strokeStyle = '#0a3d86'; g.strokeText(i.t, x + i.dx, y); g.fillStyle = i.c; g.fillText(i.t, x + i.dx, y); }
    }
    const far = [], box = [30, 146, this.w - 30, this.h - 96]; for (let i = PP.length - 1; i >= 0; i--) { const [f, x, y] = PP[i]; f.mark = null; if (x > 16 && y > 16 && x < this.w - 16 && y < this.h - 16) continue; PP.splice(i, 1); far.push([f, Math.max(box[0], Math.min(box[2], x)), Math.max(box[1], Math.min(box[3], y)), Math.atan2(y - this.h / 2, x - this.w / 2), Math.hypot(f.x - p.x, f.z - p.z)]); }
    if (pick) { const [x, y] = this.toPx(pick.x, pick.z); g.beginPath(); g.arc(x, y - 22, 11, Math.PI * .85, Math.PI * .15); g.lineTo(x, y); g.closePath(); g.fillStyle = COL.route; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(x, y - 22, 4, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    const plate = (t, x, y, left) => { g.font = '700 14px "Readex Pro", "Noto Kufi Arabic", sans-serif'; g.textAlign = 'left'; const w = g.measureText(t).width, tx = left ? x : x - w; g.beginPath(); g.roundRect ? g.roundRect(tx - 8, y - 15, w + 16, 30, 7) : g.rect(tx - 8, y - 15, w + 16, 30); g.fillStyle = '#fff'; g.fill(); g.fillStyle = '#0a2c5e'; g.fillText(t, tx, y + 1); return [tx - 8, tx + w + 8]; };
    for (const [f, x, y] of PP) { plate(f.name, x + (x < this.w * .7 ? 26 : -26), y, x < this.w * .7); arrow(g, x, y, Math.PI - f.h, 14, f.paint); }
    arrow(g, cx, cy, Math.PI - p.h, 12);
    far.sort((a, b) => a[2] - b[2]).forEach((m, i) => { if (i && Math.abs(m[2] - far[i - 1][2]) < 46 && Math.abs(m[1] - far[i - 1][1]) < 190) m[2] = far[i - 1][2] + 46; }); // a player outside this view waits at its edge, with the way there and the distance
    for (const [f, x, y, a, d] of far) { const left = x < this.w / 2, t = `${f.name}  ${d < 9500 ? (d / 1000).toFixed(1) : Math.round(d / 1000)} km`; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(24, 0); g.lineTo(12, -11); g.lineTo(12, 11); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore(); dot(g, x, y, 14, f.paint); letter(g, f, x, y, 16); const [l, r] = plate(t, left ? x + 28 : x - 28, y, left); f.mark = [Math.min(x - 18, l), y - 22, Math.max(x + 18, r), y + 22]; }
  }
  // choose which names fit: most important first, never on top of each other
  layout(p, pals) {
    const W = this.w, H = this.h, s = this.s, g = this.buf.getContext('2d'), used = [], I = this.items = [], M = 70, only = this.only, FF = ' "Readex Pro", "Noto Kufi Arabic", sans-serif';
    const free = (x, y, w, h) => { for (const u of used) if (x < u[2] && x + w > u[0] && y < u[3] && y + h > u[1]) return false; return true; }, take = (x, y, w, h) => used.push([x, y, x + w, y + h]);
    const wide = (t, f) => { const k = f + t; let w = widths.get(k); if (w === undefined) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = f; w = g.measureText(t).width; g.restore(); widths.set(k, w); } return w; };
    for (const id of ['search', 'chips', 'x', 'zoom', 'stats2', 'card']) { const e = document.getElementById(id); if (!e || e.hidden) continue; const r = e.getBoundingClientRect(); take(r.left, r.top - 2, r.width, r.height + 2); }
    for (const f of [p, ...pals]) { const [x, y] = this.toPx(f.x, f.z); take(x - 16, y - 16, 32, 32); if (f.name) take(x < W * .7 ? x + 16 : x - 100, y - 16, 84, 32); }
    const place = (l, label, icons) => {
      const [x, y] = this.toPx(l.x, l.z), big = l.k === undefined, r = big ? 11 : 9; if (x < -M || y < -20 || x > W + M || y > H + 20) return; const q = big ? r - 4 : r; if (!free(x - q, y - q, q * 2, q * 2)) return; const t = l.en || l.ku, f = (big ? '700 14px' : '600 13px') + FF, w = wide(t, f); let dx = null;
      if (label) { if (free(x + r + 2, y - 9, w + 6, 18)) dx = r + 5; else if (free(x - r - w - 8, y - 9, w + 6, 18)) dx = -r - w - 5; } if (dx === null && !icons) return; take(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); if (dx !== null) take(x + dx - 3, y - 9, w + 6, 18); I.push({ x: l.x, z: l.z, l, t: dx === null ? '' : t, dx, f, c: big ? '#fff' : '#e6f0ff' });
    };
    const [x0, z0] = this.toWorld(-M, -20), [x1, z1] = this.toWorld(W + M, H + 20), P = []; if (only !== null) placesIn(x0, z0, x1, z1, l => { if (l.k !== undefined && (only ? only.includes(l.k) : l.r === 1 ? s > .07 : l.r === 2 ? s > .15 : s > .42)) P.push(l); });
    if (!only) for (const l of city.landmarks) place(l, s > .045, true); if (only) { P.sort((a, b) => a.r - b.r); for (const l of P) place(l, true, true); }
    const name = (l, f, c) => { const [x, y] = this.toPx(l.x, l.z), t = l.en || l.ku; if (x < -M || y < -20 || x > W + M || y > H + 20) return; const w = wide(t, f); if (!free(x - w / 2 - 4, y - 10, w + 8, 20)) return; take(x - w / 2 - 4, y - 10, w + 8, 20); I.push({ x: l.x, z: l.z, t, dx: -w / 2, f, c }); };
    if (s < 1.1) for (const l of city.districts) if (l.big) name(l, '700 15px' + FF, '#a9cbf7'); if (!only) { P.sort((a, b) => a.r - b.r); for (const l of P) if (l.r === 1) place(l, true, true); }
    if (s > .1 && s < 1.5) for (const l of city.districts) if (!l.big) name(l, '600 14px' + FF, '#a9cbf7'); if (s > .12) this.streets(s, W, H, free, take, wide, FF); if (!only) for (const l of P) if (l.r > 1) place(l, true, l.r === 2 && s > .3);
  }
  streets(s, W, H, free, take, wide, FF) { // names written along the roads themselves
    const c = city, top = s > .9 ? 3 : s > .34 ? 2 : 1, at = new Map(), [x0, z0] = this.toWorld(0, 0), [x1, z1] = this.toWorld(W, H); let n = 0;
    for (let q = 0; q <= top; q++) { const L = []; for (const b of buckets.values()) if ((b.i + 1.3) * B > x0 && (b.i - .3) * B < x1 && (b.j + 1.3) * B > z0 && (b.j - .3) * B < z1) for (const e of b.l[q]) if (c.name[e] >= 0 && c.cls[e] !== 11) L.push(e); L.sort((a, b) => c.len[b] - c.len[a]);
      for (const e of L) { if (n > 60) return; const m = (c.st[e] + c.st[e + 1] - 1) >> 1, k = Math.min(m + 1, c.st[e + 1] - 1), o = k === m ? m - 1 : m, X = (c.X[o] + c.X[k]) / 2, Z = (c.Z[o] + c.Z[k]) / 2, [x, y] = this.toPx(X, Z); if (x < 10 || y < 10 || x > W - 10 || y > H - 10) continue; const nm = c.names[c.name[e]], t = nm[1] || nm[0], f = (q < 2 ? '600 13px' : '600 12px') + FF, w = wide(t, f), len = c.len[e] * s; if (q > 1 && len < w * .9 || len < w * .35) continue;
        const prev = at.get(c.name[e]) || []; if (prev.some(v => Math.hypot(v[0] - x, v[1] - y) < 340)) continue; let a = Math.atan2(c.Z[k] - c.Z[o], c.X[k] - c.X[o]); if (a > Math.PI / 2) a -= Math.PI; else if (a <= -Math.PI / 2) a += Math.PI; const parts = Math.max(1, Math.ceil(w / 22)), box = []; let ok = true; for (let i = 0; i < parts && ok; i++) { const u = ((i + .5) / parts - .5) * w, bx = x + Math.cos(a) * u - 11, by = y + Math.sin(a) * u - 9; ok = free(bx, by, 22, 18); box.push([bx, by]); } if (!ok) continue; for (const v of box) take(v[0], v[1], 22, 18); prev.push([x, y]); at.set(c.name[e], prev); this.items.push({ x: X, z: Z, a, t, f, c: q < 2 ? '#0a2c5e' : '#fff', o: q < 2 ? '#fff' : '#0a3d86' }); n++; } }
  }
}
const widths = new Map(), icons = new Map();
function icon(n, r, d) { // a round picture for each kind of place
  const k = n + '|' + r + '|' + d; let c = icons.get(k); if (c) return c; c = document.createElement('canvas'); const R = (r + 2) * d; c.width = c.height = Math.ceil(R * 2); const g = c.getContext('2d'), big = typeof n === 'string'; g.scale(d, d); g.beginPath(); g.arc(r + 2, r + 2, r, 0, 7); g.fillStyle = big ? n === 'found' ? COL.driven : '#fff' : KINDS[n].c; g.fill(); g.lineWidth = 2; g.strokeStyle = big ? '#08336f' : '#fff'; g.stroke();
  const s = r * 1.3 / 24; g.translate(r + 2 - 12 * s, r + 2 - 12 * s); g.scale(s, s); g.fillStyle = big ? '#0b4596' : '#fff'; g.fill(new Path2D(big ? STAR : KINDS[n].p), 'evenodd'); icons.set(k, c); return c;
}
