// Look at a landmark from all sides: a slow turn around it that you can take over with a finger or the mouse.
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { ground } from './city.js';
import { world } from './world.js';
import { LOOK, TOUR } from './facts.js';

export const tour = { l: null, a: .6, p: .4, k: 1, hold: 0, d: 120, sh: 0, from: 'drive', still: false, change: null };
const $ = i => document.getElementById(i), look = new T.Vector3(), pos = new T.Vector3(), _p = new T.Vector3(), _l = new T.Vector3(); let snap = true, veilT = 0, next = null;
const size = l => { const q = LOOK[l.en] || []; return { r: q[0] ?? 34, h: q[1] ?? Math.max(8, l.h || 8), a: q[2] ?? .6, say: q[3] || '', x: q[4] ?? l.x, z: q[5] ?? l.z, p: q[6] }; };
const order = list => TOUR.map(e => list.find(l => l.en === e)).filter(Boolean); let all = [];
function set(l) { const s = size(l); tour.l = l; tour.s = s; tour.a = s.a; const up = s.h / (2 * s.r); tour.p = s.p ?? .15 + .36 * Math.exp(-2.1 * up) + (innerWidth < innerHeight * .8 ? .07 : 0); tour.k = 1; tour.hold = 0; $('tKu').textContent = l.ku || ''; $('tKu').hidden = !l.ku; $('tEn').textContent = l.en || ''; $('tEn').hidden = !l.en; $('tFact').textContent = s.say; $('tFact').hidden = !s.say; const n = all.indexOf(l); $('tN').hidden = n < 0; $('tN').textContent = `${n + 1} of ${all.length}`; free = null; tour.change?.(s); }
// the part of the screen that the sign and the buttons leave open
let free = null; addEventListener('resize', () => { free = null; });
const room = () => { if (free) return free; const w = innerWidth, h = innerHeight, r = $('tPlate').getBoundingClientRect(), t = $('tX').getBoundingClientRect(); return free = { w, h, a: w < h ? t.bottom + 10 : Math.min(26, h * .05), b: r.height ? r.top - 12 : h * .8 }; };
// how a round block of the landmark's size falls on the picture from D metres away: lowest, highest and widest point
const RIM = Array.from({ length: 12 }, (_, i) => [Math.sin(i * Math.PI / 6), Math.cos(i * Math.PI / 6)]), E = [0, 0, 0];
function extent(s, cp, sp, D) { E[0] = 1e9; E[1] = -1e9; E[2] = 0; for (const y of [-s.h * .5, s.h * .5]) for (const [a, b] of RIM) { const r = y > 0 ? s.r * .82 : s.r, z = b * r, d = Math.max(.5, D - sp * y - cp * z), v = (cp * y - sp * z) / d; E[0] = Math.min(E[0], v); E[1] = Math.max(E[1], v); E[2] = Math.max(E[2], a * r / d); } return E; }
export function openTour(l, cam, from, list) {
  if (list) all = order(list);  if (from) tour.from = from; const at = size(l); if (from && cam) { pos.copy(cam.position); _p.set(0, 0, -1).applyQuaternion(cam.quaternion); look.copy(pos).addScaledVector(_p, Math.min(400, pos.y / Math.max(.2, -_p.y))); }
  const near = Math.hypot(at.x - look.x, at.z - look.z) < 620 && (from !== 'title' || l.i === 0); if (near) { set(l); snap = false; } else { next = l; $('veil').classList.add('on'); veilT = performance.now() + 230; if (!tour.l) set(l); }
}
export function closeTour(cam) { cam?.clearViewOffset(); tour.l = null; next = null; $('veil').classList.remove('on'); veilT = 0; }
// the list runs through the best first, then whatever else has a name on the map
export function step(n) { const i = all.indexOf(next || tour.l); return i >= 0 ? all[(i + n + all.length) % all.length] : all.reduce((b, l) => Math.hypot(l.x - tour.l.x, l.z - tour.l.z) < Math.hypot(b.x - tour.l.x, b.z - tour.l.z) ? l : b); }
export function tourCamera(dt, cam, V, coarse, reduce) {
  const now = performance.now(); if (next && now > veilT) { set(next); next = null; snap = true; veilT = now + 420; tour.wait = now + 3800; } else if (!next && veilT && now > veilT && (!world.pending || now > tour.wait)) { veilT = 0; $('veil').classList.remove('on'); }
  const s = tour.s; if (tour.hold > 0) tour.hold -= dt; else if (!reduce && !tour.still) tour.a += dt * .11;
  // step back until all of it fits between the top of the screen and the name plate
  const y0 = ground(s.x, s.z), cp = Math.cos(tour.p), sp = Math.sin(tour.p), th = Math.tan(cam.fov * Math.PI / 360), f = room(), px = f.h / (2 * th), FH = (f.b - f.a) / px, FW = f.w * .5 / px * (f.w < f.h ? 1.12 : .8);
  let a = Math.max(s.r, s.h * .5) * 1.05 + 3, b = 4000; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; extent(s, cp, sp, m); if (E[1] - E[0] > FH || E[2] > FW) a = m; else b = m; }
  extent(s, cp, sp, b); const sh = (f.a + f.b) / 2 - f.h / 2 + (E[0] + E[1]) / 2 * px, D = Math.max(b * tour.k, s.r * .8 + 5); _l.set(s.x, y0 + s.h * .5, s.z); _p.set(s.x - Math.sin(tour.a) * cp * D, _l.y + sp * D, s.z - Math.cos(tour.a) * cp * D); _p.y = Math.max(_p.y, ground(_p.x, _p.z) + 5); if (snap) { look.copy(_l); pos.copy(_p); tour.sh = sh; snap = false; } else { const k = 1 - Math.exp(-dt * 2.6); look.lerp(_l, k); pos.lerp(_p, k); tour.sh += (sh - tour.sh) * k; }
  cam.position.copy(pos); cam.lookAt(look); cam.setViewOffset(f.w, f.h, 0, -tour.sh, f.w, f.h); tour.d = D; V.d = D; V.fx = look.x; V.fz = look.z; V.R = Math.min(coarse ? 560 : 800, Math.max(330, D * 1.1 + 260)); U.uCut.value = 0; U.uCar.value.set(0, -500, 0); U.uCam.value.copy(cam.position); world.scene.fog.near = D + V.R * .30; world.scene.fog.far = D + V.R * .98;
  const nr = Math.max(2, D * .05); if (Math.abs(cam.near - nr) > nr * .15) { cam.near = nr; cam.updateProjectionMatrix(); }
}
export function initTour(view, on) { // drag to turn, pinch or wheel to come closer
  const P = new Map(); let d0 = 0;
  view.addEventListener('pointerdown', e => { if (!on()) return; P.set(e.pointerId, [e.clientX, e.clientY]); d0 = 0; try { view.setPointerCapture(e.pointerId); } catch { } });
  view.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q || !on()) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; tour.hold = 4; if (P.size === 1) { tour.a -= dx * .0062; tour.p = Math.max(.10, Math.min(1.25, tour.p + dy * .0045)); } else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) tour.k = Math.max(.42, Math.min(2.4, tour.k * d0 / d)); d0 = d; } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, e => { P.delete(e.pointerId); d0 = 0; }); view.addEventListener('wheel', e => { if (!on()) return; e.preventDefault(); tour.hold = 4; tour.k = Math.max(.42, Math.min(2.4, tour.k * Math.exp(e.deltaY * .001))); }, { passive: false });
}
