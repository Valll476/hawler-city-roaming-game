// Real places and their names: what kind each one is, its icon, and the labels that float over the city while you drive.
import * as T from '../lib/three.module.min.js';
import { city, ground } from './city.js';
import { tall } from './landmarks.js';

const K = (id, one, c, p) => ({ id, one, c, p });
export const KINDS = [
  K('mosque', 'Mosque', '#138a6a', 'M14.6 3.2a9 9 0 1 0 6.3 13.4A8 8 0 0 1 14.6 3.2zM18.6 6l.9 2 2.2.2-1.7 1.4.6 2.1-2-1.1-1.9 1.1.5-2.1L15.500 8.200l2.200-.2z'),
  K('church', 'Church', '#7356b8', 'M10.200 2.500h3.600v5H19v3.600h-5.200V21.500h-3.600V11.100H5V7.500h5.200z'),
  K('health', 'Hospital', '#d62f45', 'M9 3.500h6V9h5.500v6H15v5.500H9V15H3.500V9H9z'),
  K('study', 'School or university', '#2f62c9', 'M12 4 1 9.300l11 5.300 8-3.900V16h2V9.300zM5.500 13.400V17c0 1.700 2.900 3 6.500 3s6.500-1.300 6.500-3v-3.600L12 16.600z'),
  K('mall', 'Shopping', '#c98309', 'M7 8V7a5 5 0 0 1 10 0v1h3l1 13H3L4 8zM9 8h6V7a3 3 0 0 0-6 0z'),
  K('hotel', 'Hotel', '#b03a86', 'M2 5h2.500v8H20a2 2 0 0 1 2 2v5h-2.500v-3h-15v3H2zM6 7.500h6.500A3.500 3.500 0 0 1 16 11v.5H6z'),
  K('civic', 'Public office', '#55657f', 'M12 2 2 7.500V10h20V7.500zM4 11.500h3.200V18H4zM10.400 11.500h3.200V18h-3.200zM16.800 11.500H20V18h-3.200zM2 19.500h20V22H2z'),
  K('park', 'Park', '#3c9440', 'M12 1.500a6 6 0 0 0-5.200 9A4.600 4.600 0 0 0 8.500 18H10.800v4.500h2.400V18h2.300a4.600 4.600 0 0 0 1.700-7.500A6 6 0 0 0 12 1.500z'),
  K('fun', 'Things to do', '#c8386f', 'M12 2l3 6.500 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.100l1.500-7L2 9.300l7-.8z'),
  K('homes', 'Towers and homes', '#66768e', 'M5 2h14v20h-5v-4.500h-4V22H5zM8 5v2.500h2.500V5zM13.500 5v2.500H16V5zM8 10v2.500h2.500V10zM13.500 10v2.500H16V10z'),
  K('fuel', 'Fuel', '#3d4756', 'M4 3h10v9h1.500a2.500 2.500 0 0 1 2.500 2.500V17a1 1 0 0 0 2 0V9.500L17 6.500 18.400 5 22 8.600V17a3 3 0 0 1-6 0v-2.500a.5.5 0 0 0-.5-.5H14v7H4zM6.500 5.500V10h5V5.500z'),
  K('bus', 'Garage', '#1f7ea3', 'M5 3h14a2.500 2.500 0 0 1 2.500 2.500V18H19v3h-3.200v-3H8.200v3H5v-3H2.500V5.500A2.500 2.500 0 0 1 5 3zM5 6v6h14V6zM5.500 14v2h3v-2zM15.500 14v2h3v-2z'),
  K('grave', 'Cemetery', '#77828f', 'M5.500 21.500V9a6.500 6.500 0 0 1 13 0v12.500zM10.800 7v2.500H8.500v2h2.300V17h2.400v-5.500h2.300v-2h-2.300V7z'),
  K('food', 'Restaurant', '#de6a16', 'M5 2.500h1.600V8h1V2.500h1.600V8h1V2.500h1.600V9a3 3 0 0 1-2.200 2.900V21.500H7.200v-9.600A3 3 0 0 1 5 9zM18.500 2.500V21.500h-2.400V14H13.500V8.500c0-3 2-5.500 5-6z'),
  K('cafe', 'Cafe', '#8d5a34', 'M3 9h13.500v.5H18a3.200 3.200 0 0 1 0 6.500h-1.800A6 6 0 0 1 11 19.500H8.500A5.500 5.500 0 0 1 3 14zM16.500 11.500V14H18a1.200 1.200 0 0 0 0-2.500zM6 3h2v4H6zM11 3h2v4h-2z'),
  K('shop', 'Shop', '#c98309', 'M7 8V7a5 5 0 0 1 10 0v1h3l1 13H3L4 8zM9 8h6V7a3 3 0 0 0-6 0z')
];
export const STAR = 'M12 1.800l3.100 6.600 7.100.9-5.200 4.900 1.400 7.100L12 17.800l-6.400 3.500 1.400-7.100L1.800 9.300l7.100-.9z';
export const FILTERS = [['Landmarks', null], ['Food', [13, 14]], ['Hotels', [5]], ['Mosques', [0]], ['Churches', [1]], ['Parks', [7]], ['Shopping', [4, 15]], ['Hospitals', [2]], ['Schools', [3]], ['Offices', [6]], ['Towers', [9]], ['Fun', [8]]];
export const kindOf = l => l.k === undefined ? 'Landmark' : KINDS[l.k].one;

const CELL = 400, cells = new Map(), ck = (i, j) => (i + 512) * 1024 + j + 512;
export function initPlaces() { for (const l of [...city.landmarks, ...city.pois]) { const k = ck(Math.floor(l.x / CELL), Math.floor(l.z / CELL)); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(l); } }
export function placesIn(x0, z0, x1, z1, f) { const i1 = Math.floor(x1 / CELL), j0 = Math.floor(z0 / CELL), j1 = Math.floor(z1 / CELL); for (let i = Math.floor(x0 / CELL); i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = cells.get(ck(i, j)); if (c) for (const l of c) f(l); } }

// ---------------------------------------------------------------- labels while driving
const _v = new T.Vector3(), live = new Map(), pen = document.createElement('canvas').getContext('2d'), HUD = ['street', 'radar', 'tools', 'radio', 'dash', 'nav', 'toast', 'pals', 'help', 'stick', 'hand', 'honk', 'gas', 'stop', 'wheel'];
let pickT = 0, hudT = 0, blocks = [];
function size(l) { // measured once per place
  if (l.w) return; const big = l.k === undefined, nm = (l.en || l.ku).replace(/, Ankawa$/, ''); pen.font = `${big ? 700 : 600} ${big ? 15 : 13}px "Readex Pro","Noto Kufi Arabic",sans-serif`; let w = pen.measureText(nm).width; if (big && l.ku) { pen.font = '700 13px "Noto Kufi Arabic",sans-serif'; w = Math.max(w, pen.measureText(l.ku).width); } pen.font = '600 13px "Readex Pro","Noto Kufi Arabic",sans-serif'; l.lines = pen.measureText(nm).width > 96 ? 2 : 1; l.w = Math.min(w, 210) + (big ? 24 : 40); l.hh = big ? (l.ku ? 52 : 32) : 28;
}
function make(l) {
  const e = document.createElement('div'), big = l.k === undefined; e.className = 'tag ' + (big ? 'land' : 'poi');
  if (!big) { const i = document.createElement('i'), k = KINDS[l.k]; i.style.background = k.c; i.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${k.p}"/></svg>`; e.append(i); }
  const s = document.createElement('span'); s.textContent = (l.en || l.ku).replace(/, Ankawa$/, ''); if (!l.en) s.lang = 'ckb'; e.append(s); if (big && l.ku) { const m = document.createElement('em'); m.textContent = l.ku; m.lang = 'ckb'; e.append(m); } const f = document.createElement('small'), a = document.createElement('b'); a.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l7 17-7-4.500L5 20z"/></svg>'; e.far = document.createElement('u'); e.arr = a; f.append(a, e.far); e.append(f); return e;
}
function screen(l, cam, W, H) { _v.set(l.x, l.i === 0 ? 48 : l.y0 + (tall[l.en] || l.h || 5) + 2.5, l.z).project(cam); l.sx = (_v.x + 1) / 2 * W; l.sy = (1 - _v.y) / 2 * H - 7; return _v.z < 1; }
const far10 = d => d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';
// A place in view carries its name on its roof. One just out of view waits at the edge of the screen with an arrow and how far it is.
export function stepLabels(dt, cam, p, view, yaw, mode = 'all') {
  const W = innerWidth, H = innerHeight, small = Math.min(W, H) < 520; pickT -= dt; hudT -= dt; const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const dir = l => { const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz) || 1; l.d = d; l.u = (-dx * fz + dz * fx) / d; l.f = (dx * fx + dz * fz) / d; };
  if (pickT < 0) {
    pickT = .16; if (hudT < 0) { hudT = .5; blocks = []; for (const id of HUD) { const e = document.getElementById(id); if (!e || e.hidden || (id === 'toast' || id === 'help') && !e.classList.contains('show') || id === 'stick' && e.classList.contains('gone')) continue; const r = e.getBoundingClientRect(); if (r.width) blocks.push([r.left - 5, r.top - 5, r.right + 5, r.bottom + 5]); } }
    const C = [], E = [], R = Math.max(view * 2.3, 460); if (mode !== 'off') placesIn(p.x - R, p.z - R, p.x + R, p.z + R, l => {
      const big = l.k === undefined; if (!big && mode !== 'all') return; dir(l); const d = l.d; if (d > R) return; if (l.y0 === undefined) l.y0 = ground(l.x, l.z); size(l); const w = l.w / 2 + 4;
      if (d < view * (big ? 2.3 : l.r < 3 ? 2 : 1.4) && screen(l, cam, W, H) && l.sx > w && l.sx < W - w && l.sy > l.hh + 12 && l.sy < H - 8) { l.q = (big ? 0 : l.r * 70) + d - (live.has(l) ? 45 : 0); C.push(l); }
      else if (d < (big ? 460 : l.r === 1 ? 260 : l.r === 2 ? 130 : 45)) { l.q = d * (l.f < -.3 ? 1.6 : 1) * (big ? .5 : 1.2) + (l.found ? 90 : 0) - (live.has(l) ? 40 : 0); E.push(l); }
    }); C.sort((a, b) => a.q - b.q); E.sort((a, b) => a.q - b.q);
    const B = blocks.slice(), max = Math.max(4, Math.min(13, Math.round(W * H / 62000))), box = Math.min(W, H) * .11; let n = 0; const now = new Set(); B.push([W / 2 - box, H * .5 - box * 1.4, W / 2 + box, H * .5 + box * 1.3]);
    const tight = W < 520; 
    const free = (x0, y0, x1, y1, own) => { for (const b of B) if (b !== own && x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) return false; return true; };
    for (const l of C) { const g = live.has(l) && !l.edge ? 0 : 5, x0 = l.sx - l.w / 2 - g, x1 = l.sx + l.w / 2 + g, y1 = l.sy + 8 + g, y0 = l.sy - l.hh - g; if (!free(x0, y0, x1, y1)) continue; B.push(l.room = [x0, y0, x1, y1]); now.add(l); l.to = 0; if (++n >= max) break; }
    if (tight) B.push([W / 2 - 64, 0, W / 2 + 64, H * .5]); // on a phone the road ahead stays clear
    let m = 0; for (const l of E) { // slide along the edge until there is room
      const w = tight ? 118 : l.w + 66, h = tight ? 34 + l.lines * 18 : l.hh, ax = W / 2 - w / 2 - 8, ay = H / 2 - h / 2 - 12, k = Math.min(ax / Math.max(.001, Math.abs(l.u)), ay / Math.max(.001, Math.abs(l.f))), x = W / 2 + l.u * k, y = H / 2 - l.f * k, side = Math.abs(l.u) * ay > Math.abs(l.f) * ax * .55, X = side ? W / 2 + Math.sign(l.u) * ax : x; let ok = false;
      const tries = l.edge && live.has(l) ? [[l.ex, l.ey]] : []; for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, 6]) { tries.push([X, y + o * 34]); if (!side) tries.push([W / 2 + (l.u < 0 ? -1 : 1) * ax, y + Math.abs(o) * 34 * Math.sign(l.f)]); }
      if (tries[0][0] === l.ex && (Math.abs(l.ex - X) > 60 || Math.abs(l.ey - y) > 150)) tries.shift();
      for (const [a, b] of tries) { if (a < w / 2 + 4 || a > W - w / 2 - 4 || b < h / 2 + 6 || b > H - h / 2 - 6) continue; if (free(a - w / 2 - 3, b - h / 2 - 3, a + w / 2 + 3, b + h / 2 + 3)) { l.ex = a; l.ey = b; ok = true; break; } }
      if (!ok) continue; B.push(l.room = [l.ex - w / 2 - 3, l.ey - h / 2 - 3, l.ex + w / 2 + 3, l.ey + h / 2 + 3]); now.add(l); l.to = 1; if (++m >= (small ? 3 : 4)) break;
    }
    for (const l of now) { let e = live.get(l); if (!e) { e = make(l); live.set(l, e); l.edge = l.to; l.ox = l.oy = 0; l.px = undefined; document.getElementById('tags').append(e); e.style.opacity = 0; requestAnimationFrame(() => e.style.opacity = 1); } else if (e.off) { clearTimeout(e.off); e.off = 0; e.style.opacity = 1; } l.edge = l.to; e.classList.toggle('edge', !!l.edge); e.classList.toggle('mini', !!l.edge && tight); l.eh = tight ? 34 + l.lines * 18 : l.hh; if (l.edge) e.far.textContent = far10(l.d);
      // Only glide if the whole path is clear, including the other labels' glides.
      const x = l.edge ? l.ex : l.sx, y = l.edge ? l.ey + l.eh / 2 : l.sy;
      if (l.px !== undefined && (l.was !== l.edge || l.edge && (l.wx !== x || l.wy !== y))) { l.ox = l.px - x; l.oy = l.py - y; }
      l.was = l.edge; l.wx = x; l.wy = y;
      if (Math.abs(l.ox) + Math.abs(l.oy) > .5) {
        const r = l.room, a = r[0] + Math.min(0, l.ox), b = r[1] + Math.min(0, l.oy), c = r[2] + Math.max(0, l.ox), d = r[3] + Math.max(0, l.oy);
        if (free(a, b, c, d, r)) B.push([a, b, c, d]); else l.ox = l.oy = 0;
      }
    }
    for (const [l, e] of live) if (!now.has(l) && !e.off) { e.style.opacity = 0; e.off = setTimeout(() => { e.remove(); live.delete(l); }, 220); }
  }
  const ease = Math.exp(-dt * 8);
  for (const [l, e] of live) { // steady once in place, a short glide whenever the place to stand changes
    let x, y; if (l.edge) { dir(l); x = l.ex; y = l.ey + (l.eh || l.hh) / 2; e.arr.style.transform = `rotate(${Math.atan2(l.u, l.f).toFixed(2)}rad)`; } else { screen(l, cam, W, H); x = l.sx; y = l.sy; }
    l.ox *= ease; l.oy *= ease; l.px = x + l.ox; l.py = y + l.oy; e.style.transform = `translate(-50%,-100%) translate(${l.px.toFixed(1)}px,${l.py.toFixed(1)}px)`;
  }
}
