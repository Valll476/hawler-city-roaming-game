// Up to three people drive in the same city at once; a fourth waits in line until someone leaves. Each device drives its own car and tells the others where it is.
// friends.place says where this player stands: null looking on, -1 asking for a place, 0 driving with the others, 1 and up waiting in line.
import * as T from '../lib/three.module.min.js';
import { guests, SHAPES, player } from './cars.js';
import { audio, beep } from './audio.js';

export const SAY = [['سڵاو!', 'Hello!'], ['دوام بکەوە', 'Follow me'], ['چاوەڕێم بکە', 'Wait for me'], ['با پێشبڕکێ بکەین', "Let's race"]];
export const PLACES = 3, friends = { name: '', state: 'wait', place: null, alone: false, web: false, known: false, waiting: 0, blind: 0, drivers: [], came: () => { }, left: () => { }, said: () => { }, change: () => { }, moved: () => { } };
const TINT = { '#c22231': 'Red', '#f3f1ea': 'White', '#1d1f24': 'Black', '#1f6fc4': 'Blue', '#e9b53a': 'Yellow', '#2f7d4f': 'Green', '#a9afb5': 'Silver' }; export const carName = c => c === '#e8d6a4' ? 'Taxi' : TINT[c] ? TINT[c] + ' car' : 'Driver'; // what to call somebody who gave no name
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, m => m === '\u200c' ? m : '').replace(/\s+/g, ' ').trimStart().slice(0, 16); // the zero-width non-joiner is part of Kurdish spelling
const all = new Map(), greeted = new Map(), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let room = null, me = '', hitN = 0, hitAt = 0, shoved = 0, sentAt = 0, last = '', lost = 0, sayN = 0, key = '', stood = null, tried = 0;
const quiet = p => p?.catch?.(() => { }), paintOf = L => Array.isArray(L) && /^#[0-9a-f]{6}$/i.test(L[1]) ? L[1].toLowerCase() : '#c22231', nick = (n, c) => (typeof n === 'string' ? cleanName(n).trim() : '') || carName(c);

function places(r) { // inside Claude everybody hears everybody, so the three places follow from what each player says: who is in, and since when the others are asking
  const R = { place: null, waiting: 0, web: false, presence: p => r.presence(p), peers: () => r.peers(), connected: () => r.connected(), known: () => r.connected(), dead: () => false }; let ask = 0, at = 0, up = 0, down = 0;
  const say = p => quiet(r.presence(p)), line = () => r.peers().filter(q => q.kind === 'viewer' && Number.isFinite(q.presence.ask)).sort((a, b) => (b.presence.in === 1) - (a.presence.in === 1) || a.presence.ask - b.presence.ask || (a.peer < b.peer ? -1 : 1));
  R.drivers = () => line().filter(q => q.presence.in === 1).slice(0, PLACES).map(q => [0, q.presence.name, q.presence.look?.[1]]); R.enter = () => { if (R.place === null) { R.place = -1; ask = 0; } }; R.leave = () => { if (R.place === null) return; R.place = null; ask = 0; say({ ask: null, in: null, drive: null, say: null, hit: null }); };
  R.step = now => {
    if (!r.connected()) { if (up) down = now; up = 0; return; } if (!up) { up = now; if (R.place !== null && down && now - down > 8000) { R.place = -1; ask = 0; say({ ask: null, in: null, drive: null }); } }
    const L = line(); R.waiting = Math.max(0, L.length - PLACES); if (R.place === null) return; if (!ask) { if (now - up > 1500) { ask = Math.max(Date.now(), ...L.map(q => q.presence.ask + 1)); at = now; say({ ask }); } return; } // first listen, then ask
    const i = L.findIndex(q => q.sameTab); if (i < 0 || now - at < 600) return; if (i < PLACES) { if (R.place !== 0) { R.place = 0; say({ in: 1 }); } } else { if (R.place === 0) say({ in: null, drive: null }); R.place = i - PLACES + 1; }
  };
  return R;
}
export async function connect() {
  let r = null; const c = window.claude; try { if (c) { r = await c.use?.('room'); if (r) { const end = () => { room = null; friends.state = 'off'; for (const k of [...all.keys()]) drop(k); friends.place = null; friends.change(); friends.moved(null, 0); }; r.onPeers(() => { }, end); r.onConnection(() => { }, end); r = places(r); } } else r = await (await import('./net.js')).webRoom(); } catch { }
  if (!r) { friends.state = 'off'; friends.change(); return; } room = r; friends.web = r.web; r.change = settle; tell(); setInterval(settle, 400); settle();
}
function settle() { // notice a new standing at once, also while the page is out of sight
  if (!room) return; const now = performance.now(); room.step?.(now); friends.place = room.place; friends.waiting = room.waiting; if (stood !== room.place) { const was = stood; stood = room.place; key = ''; if (stood !== 0) last = ''; friends.moved(stood, was); }
  if (friends.alone && room.place === null && now - tried > 15000) { tried = now; room.enter(); }
}
export const join = () => { if (room) { tried = performance.now(); room.enter(); settle(); } }, quit = () => { if (room) { room.leave(); settle(); } };
export function tell() { if (room) quiet(room.presence({ name: friends.name || null, look: [player.shape, player.paint] })); }
export function say(i) { if (room) quiet(room.presence({ say: [i, ++sayN] })); }
function send() { // a car that stands still is still there for the others: in the menu, on the map, or with the page out of sight
  const t = performance.now(), off = document.hidden; if (!room || room.place !== 0 || (t - sentAt < 62 && !off)) return;
  const p = player, d = [r2(p.x), r2(p.y), r2(p.z), r3(wrap(p.h)), off ? 0 : r2(p.vx), off ? 0 : r2(p.vz), (p.brake ? 1 : 0) | (audio.horn && !off ? 2 : 0) | (off ? 4 : 0)], s = d.join(); if (s === last) return; last = s; sentAt = t; quiet(room.presence({ drive: [Math.round(t), ...d] }));
}
document.addEventListener('visibilitychange', send);

// what arrives comes from other people's devices, so nothing is trusted: numbers are checked, names are plain text
const okDrive = d => Array.isArray(d) && d.length === 8 && d.every(v => typeof v === 'number' && Number.isFinite(v)) && Math.abs(d[1]) < 14500 && Math.abs(d[3]) < 14500 && Math.abs(d[2]) < 250 && Math.abs(d[5]) < 90 && Math.abs(d[6]) < 90;
function take(q, now) {
  const d = q.presence.drive; let g = all.get(q.peer);
  if (!okDrive(d)) { if (g) drop(q.peer); return; }
  if (!g) { g = { guest: true, peer: q.peer, id: -1, snaps: [], S: SHAPES[0], t: 0, c: new T.Color(), paint: '', name: '', x: d[1], y: d[2], z: d[3], h: d[4], v: 0, vx: 0, vz: 0, py: 0, brk: 0, ox: 0, oz: 0, oh: 0, bx: 0, bz: 0, bh: 0, bt: 0, solid: false, horn: false, say: null, sayT: 0, jit: 20, delay: 140, fresh: true, said: Array.isArray(q.presence.say) ? q.presence.say[1] : 0, hitN: Array.isArray(q.presence.hit) ? q.presence.hit[3] : 0 }; g.push = (x, z) => push(g, x, z); all.set(q.peer, g); }
  if (g.last === q) return; g.last = q; const L = q.presence.look, sh = Array.isArray(L) && Number.isInteger(L[0]) && L[0] >= 0 && L[0] < 5 ? L[0] : 0, pt = paintOf(L); g.t = sh; g.S = SHAPES[sh]; if (pt !== g.paint) { g.paint = pt; g.c.set(pt); }
  g.name = nick(q.presence.name, pt) + (q.isMe ? ' (other screen)' : ''); g.away = !!(d[7] & 4);
  const Y = q.presence.say; if (Array.isArray(Y) && Number.isInteger(Y[0]) && SAY[Y[0]] && typeof Y[1] === 'number' && Y[1] !== g.said) { g.said = Y[1]; g.say = Y[0]; g.sayT = now + 5000; friends.said(g, Y[0]); }
  const K = q.presence.hit; if (Array.isArray(K) && K[0] === me && typeof K[3] === 'number' && K[3] !== g.hitN) { g.hitN = K[3]; const l = Math.hypot(K[1], K[2]); if (Number.isFinite(l) && l > 0 && g.dist < 14 && now - shoved > 250) { shoved = now; const k = Math.min(1, 13 / l); player.vx += K[1] * k; player.vz += K[2] * k; player.hit = Math.max(player.hit, l * k); } }
  const B = g.snaps, z = B[B.length - 1]; if (z && d[0] === z[0]) return; const off = now - d[0]; if (g.off === undefined || Math.abs(off - g.off) > 1500 || (z && d[0] < z[0])) { g.off = off; B.length = 0; } else g.off += (off - g.off) * (off < g.off ? .4 : .01); g.jit += (Math.min(400, off - g.off) - g.jit) * .06; B.push(d); if (B.length > 24) B.shift();
}
function push(g, x, z) { const t = performance.now(); if (!room || room.place !== 0 || t - hitAt < 250 || Math.hypot(x, z) < .8) return; hitAt = t; quiet(room.presence({ hit: [g.peer, r2(x), r2(z), ++hitN] })); } // a bump is felt by both drivers
function drop(k) { const g = all.get(k); if (!g) return; all.delete(k); friends.left(g); }

function glide(g, dt, now) { // play the car back a moment late, so uneven arrivals still look smooth
  g.delay += ((room?.place === 0 || !friends.web ? Math.max(110, Math.min(420, 95 + g.jit * 2.4)) : 460) - g.delay) * Math.min(1, dt * .8); const B = g.snaps, t = now - g.off - g.delay; if (!B.length) return; let i = B.length - 1; while (i > 0 && B[i][0] > t) i--; const a = B[i], b = B[i + 1]; let x, y, z, h, vx, vz;
  if (b && t >= a[0]) {
    const T_ = (b[0] - a[0]) / 1000, u = Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)), far = Math.hypot(b[1] - a[1], b[3] - a[3]) > 25 + T_ * 75;
    if (far) { const q = u < .5 ? a : b; [, x, y, z, h, vx, vz] = q; g.solid = false; }
    else { const k = Math.min(1, T_), u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, H = (u3 - 2 * u2 + u) * k, D = 3 * u2 - 2 * u3, E = (u3 - u2) * k; x = A * a[1] + H * a[5] + D * b[1] + E * b[5]; z = A * a[3] + H * a[6] + D * b[3] + E * b[6]; y = a[2] + (b[2] - a[2]) * u; h = a[4] + wrap(b[4] - a[4]) * u; vx = a[5] + (b[5] - a[5]) * u; vz = a[6] + (b[6] - a[6]) * u; }
  } else { const e = Math.max(0, Math.min(.35, (t - a[0]) / 1000)), stale = t - a[0] > 700; [, x, y, z, h, vx, vz] = a; x += vx * e; z += vz * e; if (stale) vx = vz = 0; }
  if (g.fresh) { g.fresh = false; g.x = x; g.y = y; g.z = z; g.h = h; } const mv = Math.hypot(x - g.x, z - g.z), v = Math.sin(h) * vx + Math.cos(h) * vz; if (mv > .05 && mv < 8) g.py += (Math.max(-.3, Math.min(.3, (y - g.y) / mv * Math.sign(v || 1))) - g.py) * .2; if (mv > 25) g.solid = false;
  g.x = x; g.y = y; g.z = z; g.h = h; g.vx = vx; g.vz = vz; g.v = v; const f = (b || a)[7]; g.brk = f & 1; const hn = !!(f & 2), dist = Math.hypot(x - player.x, z - player.z); if (hn && !g.horn && dist < 240) beep(dist * .5); g.horn = hn; g.bx = g.bz = g.bh = g.bt = 0; if (!g.solid && dist > 7) g.solid = true; g.dist = dist;
}
export function stepFriends(dt, driving) {
  const now = performance.now(); if (room) {
    send(); const up = room.connected(); lost = up ? 0 : lost || now; friends.state = up ? 'live' : room.dead() ? 'off' : friends.state === 'live' && now - lost < 5000 ? 'live' : 'wait'; friends.known = room.known(); friends.blind = room.blind?.() || 0; friends.drivers = room.drivers().map(([, n, c]) => { const paint = paintOf([0, c]); return { name: nick(n, paint), paint }; });
    const P = lost && now - lost > 5000 ? [] : room.peers(), seen = new Set(); for (const q of P) { if (q.sameTab) me = q.peer; if (q.sameTab || q.kind !== 'viewer') continue; seen.add(q.peer); take(q, now); } for (const k of [...all.keys()]) if (!seen.has(k)) drop(k);
  }
  guests.length = 0; for (const g of all.values()) { glide(g, dt, now); if (guests.length < 40) guests.push(g); if (driving && !g.met) { g.met = true; const w = greeted.get(g.peer) || -1e9; greeted.set(g.peer, now); if (now - w > 60000) friends.came(g); } } guests.sort((a, b) => a.dist - b.dist);
  const k = [friends.state, friends.place, friends.waiting, friends.known, friends.alone, friends.blind].join() + friends.drivers.map(d => d.name + d.paint).join() + '|' + guests.map(g => g.peer + g.name + g.paint + g.away).sort().join(); if (k !== key) { key = k; friends.change(); }
}
export const friend = id => all.get(id);
export const ghostAll = () => { for (const g of all.values()) g.solid = false; };
