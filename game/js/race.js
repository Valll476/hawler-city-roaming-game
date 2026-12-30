// Races on real streets: against your own best run, which drives along as a pale car, and against friends who join before the start.
import * as T from '../lib/three.module.min.js';
import { nearest, route, city } from './city.js';
import { world } from './world.js';
import { player, placePlayer, guests, SHAPES } from './cars.js';
import { gate } from './marks.js';
import { weather } from './weather.js';
import { deep } from './wild.js';
import { friends, friend } from './friends.js';

// W: points on the carriageway that lead the route finder round; gold, silver, bronze in seconds
export const COURSES = [
  { id: 'barzani', en: 'Around the Citadel', ku: 'بە دەوری قەڵادا', sub: 'Barzani Nemir Street, one lap', lap: true, medal: [180, 215, 270], W: [[273.9, -764], [-351.7, -758.7], [-870.9, -341.9], [-760.1, 347.1], [-313.4, 844.8], [458.8, 1091.4], [886.3, 401.7], [821.3, -312.7], [273.9, -764]] },
  { id: 'gulan', en: 'Gulan Street', ku: 'شەقامی گوڵان', sub: 'One end to the other', medal: [167, 200, 250], W: [[668.7, -3198.5], [-396.9, -2893.9], [-1448, -2453.9], [-2222.4, -1715.4], [-2765.4, -650.3], [-3064, 174.5], [-3097.6, 890.5]] },
  { id: 'kurdistan', en: 'The 60 Meter ring', ku: 'شەقامی ٦٠ مەتری', sub: 'Kurdistan Street, one lap', lap: true, line: 125, medal: [275, 325, 415], W: [[499.2, -1334.7], [-545.4, -1189.6], [-1298.4, -540], [-1381, 630.5], [-664.6, 1744.8], [760.7, 1722], [1538, 561.2], [1367.7, -582.4], [499.2, -1334.7]] },
  { id: 'peshawa', en: 'The 100 Meter ring', ku: 'شەقامی ١٠٠ مەتری', sub: 'Peshawa Qazi Street, one lap', lap: true, medal: [685, 810, 1020], W: [[1571, -3896], [-944.4, -3498.4], [-2956.5, -2430.8], [-4168.2, -273.7], [-4119.8, 2644.5], [-1495, 3867.1], [1009, 3833.8], [2566.6, 2134], [2878.8, 109.4], [3143.5, -2049.8], [1571, -3896]] },
  { id: 'tunnel', en: 'Through the Masif Tunnel', ku: 'تونێلی مەسیف', sub: 'Over the hills and under the mountain', hill: true, medal: [250, 295, 375], W: [[14392, -15848], [17103.2, -19533.8], [20670.5, -22108.9]] },
  { id: 'safin', en: 'Climb to the top of Safin', ku: 'سەرکەوتن بۆ لوتکەی سەفین', sub: 'Mountain road, 520 m up', hill: true, medal: [360, 430, 540], W: [[27707.5, -22183], [31349.3, -18354.8]] }
];
export const race = { on: null, hold: false, purse: null, asks: [] }, MEDAL = [['Gold', '#ffc93c'], ['Silver', '#d5dbe2'], ['Bronze', '#d98d4e']], PRIZE = [10000, 6000, 3000];
export const time = (ms, d = 1) => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + (s % 60).toFixed(d).padStart(d ? 3 + d : 2, '0'); }, medalOf = (c, ms) => c.medal.findIndex(s => ms <= s * 1000);
const $ = i => document.getElementById(i), now = () => performance.now(), LINE = 45, nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), KEY = 'hawler-drive-ghost-'; let A, pale, beepT = 0, seen = new Set(), countT = 0;
export function initRace(api, purse) {
  A = api; race.purse = purse; pale = new T.Mesh(world.carGeo[0], new T.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: .42, depthWrite: false })); pale.visible = false; pale.rotation.order = 'YXZ'; pale.renderOrder = 6; world.scene.add(pale);
  $('rAgain').addEventListener('click', () => { const c = race.last; close(); if (c) start(c); }); $('rClose').addEventListener('click', close);
}
const close = () => { $('result').hidden = true; };
function track(c) { // the whole way as one line, and the gates on it
  if (c.t) return c.t; const pts = [], put = q => { const l = pts[pts.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > .5) pts.push(q); }; let first = null; for (let i = 1; i < c.W.length; i++) { const r = route(...c.W[i - 1], ...c.W[i]); if (!r) return null; first ||= r; r.pts.forEach(put); }
  let len = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const lap = len, from = c.line || LINE; if (c.lap) for (let i = 1; i < first.pts.length; i++) { const a = pts[pts.length - 1], b = first.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; pts.push(b); cum.push(len += l); if (first.cum[i] > from + 60) break; }
  const t = c.t = { pts, cum, len, from, to: c.lap ? lap + from : len - 25, gates: [] }, n = Math.max(4, Math.round((t.to - t.from) / 640)); for (let i = 0; i <= n; i++) { const s = t.from + (t.to - t.from) * i / n, q = at(t, s), e = nearest(q.x, q.z, 9, e => city.street[e]); t.gates.push({ ...q, s, w: Math.max(4.5, (e.e >= 0 ? city.w[e.e] : 6) + .8), low: deep(q.x, q.y, q.z) > 0 }); } return t;
}
function at(t, s, i = 0) { const { cum, pts } = t; s = Math.max(0, Math.min(t.len - .01, s)); while (i < cum.length - 2 && cum[i + 1] < s) i++; const a = pts[i], b = pts[i + 1], l = cum[i + 1] - cum[i] || 1, k = (s - cum[i]) / l; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, h: Math.atan2(b[0] - a[0], b[1] - a[1]), i }; }
function where(t, p, i0) { // how far along the course a car is; looks only near where it was, since a lap ends where it begins
  let bd = 1e9, s = 0, bi = i0; for (let i = Math.max(0, i0 - 3); i < Math.min(t.pts.length - 1, i0 + 30); i++) { const a = t.pts[i], b = t.pts[i + 1], ex = b[0] - a[0], ez = b[1] - a[1]; let k = ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / (ex * ex + ez * ez || 1); k = k < 0 ? 0 : k > 1 ? 1 : k; const d = Math.hypot(p.x - a[0] - ex * k, p.z - a[1] - ez * k); if (d < bd) { bd = d; bi = i; s = t.cum[i] + Math.hypot(ex, ez) * k; } } return [s, bi, bd];
}
const say = (r, ms = 0) => { friends.race?.(r ? [COURSES.indexOf(r.c), r.key, r.host ? Math.round(r.t0) : 0, Math.round(ms)] : null); };
export function start(c, join) { // join: { key, at, from } when a friend has asked, or { ask: true } to ask them
  if (A.hills(c.W[0][0], c.W[0][1], () => start(c, join), c.hill)) return; const t = track(c); if (!t) return A.toast('This course cannot be driven right now'); stop(true); A.halt(); close(); A.start();
  const n = now(), host = join?.ask, key = join?.key || Math.floor(Math.random() * 1e9), mates = () => guests.filter(g => g.race?.[1] === key), r = race.on = { c, t, key, t0: join?.at || n + (host ? 20000 : 3900), live: !!(host || join?.key), host: !!host, i: 0, s: 0, next: 1, phase: 'grid', rec: [], recT: 0, off: 0, mates, lost: 0, sync: join?.from || null, slot: join?.key ? 1 + mates().filter(g => g.peer < friends.me && g.peer !== join.from).length : 0 };
  race.last = c; race.asks = race.asks.filter(a => a.key !== key); if (r.live) say(r); else friends.race?.(null); weather.calm = true; A.quiet(true); r.ghost = r.live ? null : ghost(c); grid(r); const e = t.pts[t.pts.length - 1]; r.dest = { x: e[0], z: e[1], en: c.en, ku: c.ku, job: true, fixed: true, text: () => line(r) }; A.navigate(r.dest, { pts: t.pts, cum: t.cum, len: t.len }); A.changed();
}
function grid(r) { const q = at(r.t, r.t.from - 7 - (r.slot >> 1) * 8.5), w = Math.min(2.4, r.t.gates[0].w * .4) * (r.slot & 1 ? -1 : 1); A.place(q.x - Math.cos(q.h) * w, q.z + Math.sin(q.h) * w, q.h, q.y); [r.s, r.i] = where(r.t, player, q.i); }
export function stop(quiet) { const r = race.on; if (!r) return; race.on = null; race.hold = false; weather.calm = false; pale.visible = false; $('count').textContent = ''; A.quiet(false); if (A.S.dest === r.dest) A.clearRoute(); if (r.live && r.phase !== 'done') friends.race?.(null); if (!quiet) { A.toast('Race ended', '', '', true); A.changed(); } }
export function back() { const r = race.on; if (!r || r.phase !== 'run') return false; const q = at(r.t, Math.max(r.t.from, r.s - 4)); A.place(q.x, q.z, q.h, q.y); return true; } // back on the course where you left it
const left = r => r.t.to - r.s, mine = r => r.ms ?? now() - r.t0;
function board(r) { // everybody in this race, the fastest first, then by the way they have left
  const L = [{ me: true, name: 'You', paint: player.paint, ms: r.ms || 0, left: left(r) }]; for (const g of r.mates()) { const o = r.track ||= new Map(); let q = o.get(g.peer) || [0, 0]; const w = where(r.t, g, q[1]); if (w[2] < 60) q = w; o.set(g.peer, q); L.push({ name: g.name, paint: g.paint, ms: g.race[3], left: r.t.to - q[0] }); } return L.sort((a, b) => (a.ms ? 0 : 1) - (b.ms ? 0 : 1) || (a.ms ? a.ms - b.ms : a.left - b.left));
}
function line(r) {
  if (r.phase === 'grid') return [r.live ? 'Ready' : 'Get ready', r.live ? `${r.mates().length + 1} at the start` : r.c.sub]; const L = [A.dist(left(r)) + ' to go']; if (r.live) { const B = board(r); if (B.length > 1) L.push(`${nth(B.findIndex(b => b.me) + 1)} of ${B.length}`); } else if (r.gap !== undefined) L.push(`${Math.abs(r.gap / 1000).toFixed(1)} s ${r.gap < 0 ? 'ahead of' : 'behind'} your best`); return [time(mine(r), 1), L.join(', ')];
}
function tick321(r, n) { // three, two, one
  const d = Math.ceil((r.t0 - n) / 1000), el = $('count'); if (d > 3) { if (r.live && d !== r.shown) { r.shown = d; el.textContent = ''; } return; } if (d === r.shown) return; r.shown = d; el.classList.remove('pop'); void el.offsetWidth; el.textContent = d > 0 ? d : 'بڕۆ!'; el.classList.add('pop'); A.beat(d > 0 ? 440 : 880, d > 0 ? .16 : .5); if (d <= 0) { clearTimeout(countT); countT = setTimeout(() => { if (!race.on || race.on === r) el.textContent = ''; }, 900); }
}
export function stepRace(dt) {
  const n = now(), r = race.on; asks(n); if (!r) return; const { t } = r, p = player; if (A.S.dest !== r.dest && r.phase !== 'done') return stop();
  if (r.sync) { const f = friend(r.sync); if (f?.race?.[1] === r.key && f.race[2]) r.t0 = f.race[2] + f.off; } // the start by the clock of whoever asked
  if (r.phase === 'grid') { race.hold = true; tick321(r, n); if (n >= r.t0) { r.phase = 'run'; race.hold = false; r.s0 = r.s; } }
  if (r.phase === 'run') {
    const [s, i, d] = where(t, p, r.i); if (d < 45) { r.i = i; r.s = s; r.off = 0; } else if ((r.off += dt) > 5) { r.off = -6; A.toast('You left the course', A.coarse ? '' : 'Press R to go back', '', true); }
    const g = t.gates[r.next], fx = Math.sin(g.h), fz = Math.cos(g.h), a = (p.x - g.x) * fx + (p.z - g.z) * fz, l = Math.abs((p.x - g.x) * fz - (p.z - g.z) * fx); if (a > -1 && a < 40 && l < g.w + 9 && Math.abs(p.y - g.y) < 7) { if (r.next === t.gates.length - 1) finish(r, n - r.t0 - Math.max(0, a + 1) / Math.max(4, Math.abs(p.vf)) * 1000); else { r.next++; r.miss = 0; A.beat(660, .09); if (r.ghost) r.gap = n - r.t0 - when(r.ghost, r.next - 1); r.split ||= []; r.split.push(Math.round(n - r.t0)); } } else if (s > g.s + 60 && !r.miss) { r.miss = 1; A.toast('You missed a gate', 'Go back through it', '', true); }
    if ((r.recT -= dt) < 0 && r.phase === 'run') { r.recT += .2; if (r.recT < -.2) r.recT = 0; r.rec.push(Math.round(n - r.t0), Math.round(p.x * 10), Math.round(p.z * 10), Math.round(p.y * 10), Math.round((p.h % 6.28319) * 100)); }
  }
  if (r.phase !== 'done') for (let k = r.next; k < Math.min(t.gates.length, r.next + 3); k++) { const g = t.gates[k], fin = k === t.gates.length - 1; if (Math.hypot(g.x - p.x, g.z - p.z) < 1500) gate(g.x, g.y, g.z, g.h, g.w, k === r.next ? '#ffc52e' : '#3b82d6', fin, g.low); }
  if (r.phase === 'grid') { const g = t.gates[0]; gate(g.x, g.y, g.z, g.h, g.w, '#ffffff', true, g.low); }
  drive(r, n); if (r.live && r.phase === 'done' && (r.boardT = (r.boardT || 0) - dt) < 0) { r.boardT = .5; results(r); }
}
function finish(r, ms) {
  ms = Math.round(ms); r.ms = ms; r.phase = 'done'; const { c } = r, P = race.purse, was = P.best[c.id], m = medalOf(c, ms), had = was ? medalOf(c, was) : -1, prize = m >= 0 && (had < 0 || m < had) ? PRIZE[m] - (had >= 0 ? PRIZE[had] : 0) : 0; r.was = was; r.prize = prize; r.medal = m; r.best = !was || ms < was;
  if (r.best) { P.best[c.id] = ms; r.rec.push(ms, Math.round(player.x * 10), Math.round(player.z * 10), Math.round(player.y * 10), Math.round((player.h % 6.28319) * 100)); keep(c, { ms, shape: player.shape, split: r.split || [], rec: r.rec }); } if (prize) { P.money += prize; A.till(); } if (r.live) say(r, ms); A.chime(); if (A.S.dest === r.dest) A.clearRoute(); weather.calm = false; A.quiet(false); results(r); $('result').hidden = false; A.save(); A.changed();
}
function results(r) {
  const { c } = r, B = r.live ? board(r) : [], el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, first = B.length > 1 && B[0].me && B[0].ms; $('rTitle').textContent = c.en; $('rTime').textContent = time(r.ms, 2); if (first && !r.won) { r.won = true; race.purse.money += 5000; r.prize += 5000; A.till(); A.save(); A.changed(); }
  $('rSay').textContent = [B.length > 1 ? (first ? 'You won the race' : `You are ${nth(B.findIndex(b => b.me) + 1)} of ${B.length}`) : '', r.best ? r.was ? `Your best so far, ${((r.was - r.ms) / 1000).toFixed(1)} s faster` : B.length > 1 ? '' : 'Your first time here' : `Your best is ${time(r.was, 2)}`, r.prize ? `${r.prize.toLocaleString('en')} dinars for you` : ''].filter(Boolean).join('. ') + '.';
  const next = r.medal < 0 ? 2 : r.medal - 1; $('rMedal').hidden = r.medal < 0; if (r.medal >= 0) { $('rMedal').style.setProperty('--m', MEDAL[r.medal][1]); $('rMedal').textContent = MEDAL[r.medal][0]; } $('rNext').textContent = next >= 0 && r.medal !== 0 ? `${MEDAL[next][0]} is ${time(c.medal[next] * 1000, 0)}` : '';
  $('rBoard').replaceChildren(...(B.length > 1 ? B : []).map((b, i) => { const q = el('div', 'rr'), d = el('i'); d.style.background = b.paint; q.append(el('b', '', i + 1), d, el('span', '', b.name), el('small', '', b.ms ? time(b.ms, 2) : A.dist(Math.max(0, b.left)) + ' to go')); return q; }));
}
// ---- the best run is kept on this device: five points a second, written as differences to stay small
const keep = (c, g) => { try { const R = g.rec, o = []; for (let i = 0; i < R.length; i++) o.push(i < 5 ? R[i] : R[i] - R[i - 5]); localStorage.setItem(KEY + c.id, JSON.stringify({ ms: g.ms, shape: g.shape, split: g.split, d: o.join() })); } catch { } };
function ghost(c) { try { const g = JSON.parse(localStorage.getItem(KEY + c.id)); if (!g || g.ms !== race.purse.best[c.id]) return null; const R = g.d.split(',').map(Number); if (R.some(v => !Number.isFinite(v))) return null; for (let i = 5; i < R.length; i++) R[i] += R[i - 5]; return { ...g, rec: R, k: 0 }; } catch { return null; } }
const when = (g, i) => g.split[i - 1] ?? g.ms;
function drive(r, n) { // the pale car
  const g = r.ghost; if (!g || r.phase === 'done') { pale.visible = false; return; } const R = g.rec, t = Math.max(0, n - r.t0), m = R.length / 5; while (g.k < m - 2 && R[(g.k + 1) * 5] < t) g.k++; const a = g.k * 5, b = Math.min(m - 1, g.k + 1) * 5, u = Math.max(0, Math.min(1, (t - R[a]) / (R[b] - R[a] || 1))), f = j => R[a + j] + (R[b + j] - R[a + j]) * u; let dh = (R[b + 4] - R[a + 4]) / 100; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  pale.geometry = world.carGeo[SHAPES[g.shape] ? g.shape : 0]; pale.position.set(f(1) / 10, f(3) / 10 + .06, f(2) / 10); pale.rotation.set(0, R[a + 4] / 100 + dh * u, 0); const d = Math.hypot(pale.position.x - player.x, pale.position.z - player.z); pale.material.opacity = .42 * Math.min(1, Math.max(0, (d - 2.5) / 6)); pale.visible = r.phase === 'run' && t < g.ms + 600 && d < 900;
}
export const raceTags = () => race.on && pale.visible && race.on.phase === 'run' ? [[pale.position, 'Your best', -1, '#bfe0ff']] : [];
// ---- a friend stands at a start and asks who comes along
function asks(n) {
  if (n - beepT < 400) return; beepT = n; const L = []; for (const g of guests) { const q = g.race; if (!q || !q[2] || q[3]) continue; const left = q[2] + g.off - n; if (left < 1500 || left > 26000) continue; L.push({ key: q[1], c: COURSES[q[0]], from: g.peer, name: g.name, at: q[2] + g.off }); } const k = L.map(a => a.key).join(); if (k !== race.asks.map(a => a.key).join()) { race.asks = L; A.changed(); }
  for (const a of L) if (!seen.has(a.key)) { seen.add(a.key); if (race.on && race.on.phase !== 'done') continue; A.toast(a.name, () => [`starts a race: ${a.c.en}`, ['Join', () => join(a)]], 'با پێشبڕکێ بکەین', true); A.chime(); }
}
export const join = a => { if (now() > a.at - 600) return A.toast('That race has already started', '', '', true); start(a.c, { key: a.key, at: a.at, from: a.from }); };
