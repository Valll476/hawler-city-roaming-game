// The small things that make a street: shop signs, awnings, goods outside, doors, balconies, roofs, power lines, stalls, benches.
import { walks, onWalk } from './walks.js';
import * as T from '../lib/three.module.min.js';
import { city, ground, edgesNear, nearest, at } from './city.js';
import { world, mats, Geo, PS, pbox, cyl, lin, rnd, insideB, inRing, dryIn, CH } from './world.js';
import { signMat } from './mats.js';

// ---------------------------------------------------------------- painted signs
// Kurdish name, English, background, lettering, what stands outside
export const SHOPS = [
  ['نانەواخانە', 'Bakery', '#d98a1f', '#fff', 'bread'], ['دەرمانخانە', 'Pharmacy', '#0d8a4f', '#fff', ''], ['چایخانە', 'Tea house', '#7a2f1d', '#ffe2ad', 'tea'], ['کەبابخانە', 'Kebab', '#b8231f', '#fff', 'grill'],
  ['چێشتخانە', 'Restaurant', '#7d1935', '#ffd98a', 'tea'], ['سوپەرمارکێت', 'Supermarket', '#e2542b', '#fff', 'crates'], ['میوە و سەوزە', 'Fruit and vegetables', '#3f8f2e', '#fff', 'fruit'], ['شیرینی', 'Sweets', '#d6417f', '#fff', ''],
  ['زێڕنگەر', 'Goldsmith', '#16130f', '#f0c04a', ''], ['مۆبایل', 'Mobile phones', '#1467c8', '#fff', ''], ['جلوبەرگ', 'Clothes', '#f2efe6', '#1b1b1f', 'rack'], ['پێڵاو', 'Shoes', '#23262e', '#fff', 'crates'],
  ['کتێبخانە', 'Bookshop', '#174a5b', '#fff', 'books'], ['سەرتاشخانە', 'Barber', '#ffffff', '#b3202a', 'pole'], ['گوڵفرۆش', 'Florist', '#fbe3ea', '#a81f55', 'flowers'], ['فەرش', 'Carpets', '#6d1720', '#f4d9a4', 'rugs'],
  ['قەسابخانە', 'Butcher', '#c3272b', '#fff', ''], ['کافێ', 'Café', '#2b211c', '#f3d6b0', 'tea'], ['ئایسکرێم', 'Ice cream', '#33b5c4', '#fff', 'tea'], ['ئاڵوگۆڕی دراو', 'Currency exchange', '#0c5a3a', '#ffe08a', ''],
  ['چاککردنەوەی ئۆتۆمبێل', 'Car repair', '#26415f', '#ffd23d', 'tyres'], ['تایە', 'Tyres', '#f0c419', '#17171a', 'tyres'], ['کلینیک', 'Clinic', '#eef6fa', '#0b6aa8', ''], ['پزیشکی ددان', 'Dentist', '#dff2f7', '#12688c', ''],
  ['یاری منداڵان', 'Toys', '#f7b500', '#c2182b', 'toys'], ['کەلوپەلی ماڵ', 'Homeware', '#8c3fa0', '#fff', 'toys'], ['فەلافل', 'Falafel', '#d9a514', '#3a2208', 'grill'], ['شاورمە', 'Shawarma', '#d3372a', '#ffe9a8', 'grill'],
  ['ماسی', 'Fish', '#0e6f9c', '#fff', 'grill'], ['بەهارات', 'Spices', '#a8481a', '#ffe9c4', 'spice'], ['هەنگوین', 'Honey', '#e8a31b', '#3b2305', 'crates'], ['جلی کوردی', 'Kurdish clothes', '#0b4ea2', '#ffd34d', 'rack']];
const BOARDS = [['بەخێربێن بۆ هەولێر', 'Welcome to Hawler', '#0b4ea2', '#fff'], ['نەورۆزتان پیرۆز بێت', 'Happy Newroz', '#c8281e', '#ffd34d'], ['ئاو بپارێزە', 'Save water', '#0f7f8f', '#fff'], ['بە هێواشی لێبخوڕە', 'Drive slowly', '#f0b81c', '#1b1b1f']];
let signM, tex;
function paint(cv) {
  const g = cv.getContext('2d'), k = cv.width / 2048; g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t, f, px, w) => { g.font = f(px); const m = g.measureText(t).width; if (m > w) g.font = f(px * w / m); };
  const cell = (x, y, w, h, [ku, en, bg, fg], i, big) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (i % 3 === 1) { g.fillStyle = fg; g.globalAlpha = .16; g.fillRect(x, y, w, h * .14); g.fillRect(x, y + h * .86, w, h * .14); } if (i % 3 === 2) { g.strokeStyle = fg; g.globalAlpha = .7; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18); } g.globalAlpha = 1;
    if (big) { g.fillStyle = fg; g.globalAlpha = .12; for (let q = 0; q < 14; q++) { const a = q / 14 * 6.283; g.beginPath(); g.moveTo(x + w / 2, y + h * 1.1); g.lineTo(x + w / 2 + Math.cos(a) * w, y + h * 1.1 + Math.sin(a) * w); g.lineTo(x + w / 2 + Math.cos(a + .2) * w, y + h * 1.1 + Math.sin(a + .2) * w); g.fill(); } g.globalAlpha = 1; }
    g.fillStyle = fg; g.direction = 'rtl'; fit(ku, p => `800 ${p}px "Noto Kufi Arabic", "Geeza Pro", Tahoma, sans-serif`, big ? 82 : 66, w - 44); g.fillText(ku, x + w / 2, y + h * (big ? .4 : .39)); g.direction = 'ltr'; fit(en, p => `600 ${p}px "Readex Pro", system-ui, sans-serif`, big ? 40 : 27, w - 44); g.fillText(en, x + w / 2, y + h * (big ? .78 : .81)); g.restore();
  };
  SHOPS.forEach((s, i) => cell((i % 4) * 512, (i >> 2) * 128, 512, 128, s, i)); BOARDS.forEach((b, i) => cell(i * 512, 1024, 512, 256, b, 0, true)); tex.needsUpdate = true;
}
export function initDetail(small) {
  const cv = document.createElement('canvas'); cv.width = small ? 1024 : 2048; cv.height = cv.width * 1280 / 2048; tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = small ? 2 : 6; signM = signMat(tex); paint(cv);
  Promise.all(['800 60px "Noto Kufi Arabic"', '600 27px "Readex Pro"'].map((f, i) => document.fonts?.load(f, i ? 'Tea' : 'هەولێر'))).then(() => paint(cv)).catch(() => { });
  world.detail = detailJob;
}

// ---------------------------------------------------------------- helpers
class Place extends Geo { // geometry written through a position and a turn; +z is "outwards"
  at(x, y, z, r, s = 1) { this.x = x; this.y = y; this.z = z; this.co = Math.cos(r) * s; this.si = Math.sin(r) * s; this.sc = s; return this; }
  v(q) { const p = q.p, n = q.n, c = this.co, s = this.si, k = this.sc; return super.v({ p: [this.x + p[0] * c + p[2] * s, this.y + p[1] * k, this.z - p[0] * s + p[2] * c], n: [(n[0] * c + n[2] * s) / k, n[1], (n[2] * c - n[0] * s) / k], aC: q.aC, aP: q.aP }); }
  face(a, b, c, d, col, P = 0) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = this.n; for (const p of [a, b, c, d]) this.v({ p, n: n.map(e => e / l), aC: col, aP: [P] }); this.quad(k, k + 1, k + 2, k + 3); }
}
const C = h => lin(h), WOOD = C('#8a6238'), STEEL = C('#a3a8ab'), DARK = C('#2b2c2f'), WHITE = C('#efece4'), GREEN = C('#5c8a3c'), POT = C('#b5653a'), BLACK = [.03, .03, .035];
const CLOTH = ['#c8323a', '#e7e2d6', '#2b5fa8', '#e2a93b', '#3f8f6a', '#8a3f8e', '#f0f0ee', '#d86f9a', '#2f3440', '#4fa3b8'].map(C), GATE = ['#3f6f6c', '#6b4327', '#e2dfd6', '#2f5a3c', '#7a2a2c', '#4a5058', '#a98a4a'].map(C), RUG = ['#8c1f28', '#a3391f', '#1f3f6b', '#6d1f3f', '#b57a2a'].map(C);
const FRUIT = ['#d6352b', '#f08a1c', '#f2c52e', '#6fa832', '#7a2f5a', '#3d7a2e', '#e8593a', '#c9d84a'].map(C), SPICE = ['#c8641a', '#a32d16', '#e0b02c', '#6b7a2a', '#5a3a1e'].map(C), AWN = [['#b8272e', '#f4efe4'], ['#1f5fa8', '#f4efe4'], ['#2f7d4a', '#f4efe4'], ['#e09a22', '#f7f0dd'], ['#8a3a2a', '#e9d7b4'], ['#3a3f48', '#d9d6cc']].map(a => a.map(C));
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function plant(G, x, z, s, c = GREEN) { cyl(G, x, 0, z, .17 * s, .22 * s, .34 * s, POT, 6); for (const [dx, dy, dz, r] of [[0, .62, 0, .3], [.12, .5, .1, .2], [-.13, .52, -.06, .2]]) pbox(G, x + dx * s, dy * s - r * s * .6, z + dz * s, r * s * .75, r * s * 1.4, r * s * .75, dim(c, .85 + dy * .4)); }
function stool(G, x, z) { pbox(G, x, 0, z, .17, .4, .17, WOOD); }
function table(G, x, z, c) { pbox(G, x, .62, z, .42, .06, .42, c); cyl(G, x, 0, z, .05, .05, .62, DARK, 4); for (const [a, b] of [[-.18, .1], [.16, -.12]]) { pbox(G, x + a, .68, z + b, .05, .1, .05, C('#c9672a')); } pbox(G, x, .68, z, .09, .16, .09, STEEL); }
function umbrella(G, x, z, r, h, a, b) { cyl(G, x, 0, z, .04, .04, h, WHITE, 4); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.2832, u = (i + 1) / 8 * 6.2832; G.face([x, h + .45, z], [x + Math.cos(u) * r, h, z + Math.sin(u) * r], [x + Math.cos((t + u) / 2) * r * .97, h - .02, z + Math.sin((t + u) / 2) * r * .97], [x + Math.cos(t) * r, h, z + Math.sin(t) * r], i % 2 ? a : b); } }
function stall(G, R, goods) { // a trader's table, piled high, under a parasol
  pbox(G, 0, 0, 0, 1.05, .72, .55, dim(WOOD, .8)); const F = goods === 1 ? SPICE : goods === 2 ? CLOTH : FRUIT; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const c = F[(R() * F.length) | 0], x = -.76 + i * .5, z = -.26 + j * .52; pbox(G, x, .72, z, .22, .1, .22, dim(WOOD, 1.1)); pbox(G, x, .82, z, .18, .1, .18, c); pbox(G, x, .92, z, .1, .08, .1, dim(c, 1.1)); }
  const a = AWN[(R() * AWN.length) | 0]; umbrella(G, 0, -.1, 1.5, 2.15, a[0], a[1]);
}
function dish(G, r) { const N = 8, h = .7, el = .75, cz = Math.cos(el), sz = Math.sin(el), pt = (a, q, d) => { const x = Math.cos(a) * q, y = Math.sin(a) * q; return [x, h + y * cz + d * sz, d * cz - y * sz]; }; cyl(G, 0, 0, 0, .035, .035, h, STEEL, 4); const c = C('#d5d5d0'); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, o = pt(0, 0, 0), p = pt(a, r, r * .28), q = pt(b, r, r * .28), m = pt((a + b) / 2, r * 1.0, r * .28); G.face(o, p, m, q, c); G.face(o, q, m, p, dim(c, .7)); } pbox(G, 0, h + r * .45, r * .75, .05, .09, .05, DARK); }
function laundry(G, R, w) { for (const x of [-w, w]) cyl(G, x, 0, 0, .03, .03, 1.7, STEEL, 4); pbox(G, 0, 1.66, 0, w, .025, .012, DARK); let x = -w + .3; while (x < w - .4) { const k = .2 + R() * .22, h = .5 + R() * .6; pbox(G, x + k, 1.66 - h, 0, k, h, .018, CLOTH[(R() * CLOTH.length) | 0]); x += k * 2 + .08 + R() * .2; } }
function rug(G, x, y, z, a, b, c) { pbox(G, x, y, z, a, .03, b, c); pbox(G, x, y + .03, z, a * .78, .012, b * .84, dim(c, 1.7)); pbox(G, x, y + .042, z, a * .62, .01, b * .7, c); pbox(G, x, y + .052, z, a * .2, .008, b * .3, C('#e6cf9a')); }

// ---------------------------------------------------------------- one 250 m square at a time
function* detailJob(ch, add) {
  const G = new Place(PS), S = new Geo({ p: 3, n: 3, uv: 2 }), x0 = ch.cx * CH, z0 = ch.cz * CH, lite = world.quality < .8, R = rnd(ch.cx * 5081 + ch.cz * 91813 + 11), spots = [], smoke = [], Q = {}, P = {};
  const inC = (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH, free = (x, z, m) => { for (const b of ch.blds) if (insideB(b, x, z, m)) return false; return true; };
  const board = (x, y, z, nx, nz, w, h, lean, u0, v0, u1, v1) => { const tx = nz, tz = -nx, v = S.n, ny = lean / Math.hypot(lean, h), k = h / Math.hypot(lean, h); for (const [a, b, u, q] of [[-1, 1, u0, v0], [-1, 0, u0, v1], [1, 0, u1, v1], [1, 1, u1, v0]]) S.v({ p: [x + tx * a * w + nx * (b ? 0 : lean), y + b * h, z + tz * a * w + nz * (b ? 0 : lean)], n: [nx * k, ny, nz * k], uv: [u, 1 - q] }); S.quad(v, v + 1, v + 2, v + 3); };
  let cnt = 0; const dry = dryIn(ch.cx, ch.cz);
  for (const b of ch.blds) {
    if (++cnt % 6 === 0) yield; const { X, Z, n, k } = b; if (k === 8 || k === 9 || b.gone || b.y === undefined) continue;
    const g = b.y, H = b.h, B = rnd(b.id * 7 + ((b.x0 * 13) | 0)), sd = Math.floor(B() * 251) / 251, r = rnd(b.id * 131 + ch.cx * 17 + ch.cz); let u = sd * 9, best = null;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dx = X[j] - X[i], dz = Z[j] - Z[i], l = Math.hypot(dx, dz); if (l < .05) continue; const u0 = u; u += l; if (l < 2.6 || H < 2.8) continue;
      const tx = dx / l, tz = dz / l, nx = -tz, nz = tx, mx = (X[i] + X[j]) / 2, mz = (Z[i] + Z[j]) / 2; nearest(mx + nx * 4, mz + nz * 4, 9, e => city.street[e] || city.cls[e] === 10, Q); if (Q.e < 0 || Math.abs(Q.h - g) > 1.6) continue;
      if (!free(mx + nx * 1.4, mz + nz * 1.4, .2)) continue; const room = Math.abs((Q.x - mx) * nx + (Q.z - mz) * nz) - city.w[Q.e], face = Math.atan2(nx, nz); if (!best || l > best.l) best = { l, X: X[i], Z: Z[i], tx, tz, nx, nz, face, room, mx, mz };
      if (k === 2 && H > 3.6) for (let q = Math.floor(u0 / 5.2); q * 5.2 < u; q++) { // one shop per bay
        const a = Math.max(u0, q * 5.2) - u0, e = Math.min(u, (q + 1) * 5.2) - u0; if (e - a < 2.6) continue; const m = (a + e) / 2, w = (e - a) / 2 - .12, x = X[i] + tx * m, z = Z[i] + tz * m, t = (r() * SHOPS.length) | 0, kind = SHOPS[t][4], cu = (t % 4) / 4, cv = (t >> 2) * .1, crop = Math.min(1, w / 2.4);
        board(x + nx * .1, g + 2.98, z + nz * .1, nx, nz, w, 1.12, .42, cu + .125 * (1 - crop) + .001, cv + .001, cu + .25 - .125 * (1 - crop) - .001, cv + .099);
        G.at(x, g, z, face); if (room > .9 && r() < .62) { const A = AWN[(r() * AWN.length) | 0], out = Math.min(1.7, room * .8), N = 6; for (let s = 0; s < N; s++) { const p = -w + s * 2 * w / N, o = p + 2 * w / N, c = A[s % 2]; G.face([p, 2.95, .1], [p, 2.45, out], [o, 2.45, out], [o, 2.95, .1], c); G.face([p, 2.45, out], [p, 2.24, out + .02], [o, 2.24, out + .02], [o, 2.45, out], dim(c, .85)); } }
        if (room < 1 || (lite && r() < .35)) continue;
        if (kind === 'fruit' || kind === 'spice') { const F = kind === 'fruit' ? FRUIT : SPICE; for (let c = 0; c < 5; c++) for (let d = 0; d < 2; d++) { const px = -w + .5 + c * (2 * w - 1) / 4, pz = .55 + d * .5, y = .62 - d * .25; pbox(G, px, 0, pz, .3, y, .24, dim(WOOD, .9)); pbox(G, px, y, pz, .26, .13, .2, F[(r() * F.length) | 0]); } spots.push([x + nx * 1.7 + tx * .6, z + nz * 1.7 + tz * .6, face + 3.1, 1]); }
        else if (kind === 'tea') { const two = room > 2.2; for (const px of two ? [-1.3, 1.1] : [-1.1]) { const pz = Math.min(1.2, room * .55), c = r() < .5 ? WHITE : dim(WOOD, 1.3); table(G, px, pz, c); for (const [sx, sz] of [[-.75, 0], [.75, .05]]) { stool(G, px + sx, pz + sz); if (r() < .7) { const co = Math.cos(face), si = Math.sin(face), X1 = px + sx, Z1 = pz + sz; spots.push([x + X1 * co + Z1 * si, z - X1 * si + Z1 * co, face + (sx < 0 ? Math.PI / 2 : -Math.PI / 2), 3]); } } } }
        else if (kind === 'grill') { pbox(G, -w + .9, 0, .8, .6, .8, .28, DARK); pbox(G, -w + .9, .8, .8, .54, .05, .22, [1, .28, .06], 3); for (let c = 0; c < 5; c++) pbox(G, -w + .5 + c * .2, .86, .8, .04, .05, .3, C('#6b3318')); const co = Math.cos(face), si = Math.sin(face), a1 = -w + .9; smoke.push([x + a1 * co + .8 * si, g + 1.2, z - a1 * si + .8 * co]); spots.push([x + a1 * co + .35 * si, z - a1 * si + .35 * co, face, 0]); if (r() < .6) spots.push([x + 1.5 * si, z + 1.5 * co, face + 3, r() < .5 ? 1 : 0]); }
        else if (kind === 'rack') { for (const pz of [.7]) { pbox(G, .2, 1.5, pz, w - .5, .03, .02, STEEL); for (const px of [-w + .7, w - .3]) pbox(G, px, 0, pz, .025, 1.5, .025, STEEL); for (let c = -w + .85; c < w - .4; c += .17) pbox(G, c, .62 + r() * .2, pz, .05, .8, .2, CLOTH[(r() * CLOTH.length) | 0]); } if (r() < .6) spots.push([x + nx * 1.4, z + nz * 1.4, face + 3.14, 1]); }
        else if (kind === 'rugs') { for (let c = 0; c < 3; c++) { const px = -w + .8 + c * (2 * w - 1.6) / 2, q2 = RUG[(r() * RUG.length) | 0]; rug(G, px, .02, .95, .6, .8, q2); } for (let c = 0; c < 3; c++) cyl(G, -w + .4 + c * .3, 0, .3, .12, .12, 1.7, RUG[c], 6); }
        else if (kind === 'tyres') { for (let c = 0; c < 4; c++) for (let d = 0; d < 2 + r() * 3; d++) { cyl(G, -w + .6 + c * .75, d * .22, .7, .33, .33, .2, BLACK, 8); pbox(G, -w + .6 + c * .75, d * .22 + .2, .7, .22, .012, .22, [.08, .08, .085]); } }
        else if (kind === 'flowers') { for (let c = 0; c < 7; c++) plant(G, -w + .4 + c * (2 * w - .8) / 6, .55 + (c % 2) * .45, .8 + r() * .4, r() < .6 ? CLOTH[[0, 3, 5, 7][(r() * 4) | 0]] : GREEN); }
        else if (kind === 'crates' || kind === 'books' || kind === 'bread' || kind === 'toys') { for (let c = 0; c < 4; c++) { const px = -w + .5 + c * .62, q2 = kind === 'bread' ? C('#d9a35a') : kind === 'books' || kind === 'toys' ? CLOTH[(r() * CLOTH.length) | 0] : dim(WOOD, 1.2); pbox(G, px, 0, .6, .27, .35 + (kind === 'toys' ? r() * .5 : .1), .25, q2); if (r() < .6) pbox(G, px, .46, .6, .24, .28, .22, dim(q2, .85)); } if (kind === 'crates') { pbox(G, w - .5, 0, .45, .38, 1.85, .32, C('#c9302c')); pbox(G, w - .5, .25, .78, .32, 1.35, .01, [.5, .75, .85], 2); } }
        else if (kind === 'pole') { for (let c = 0; c < 6; c++) cyl(G, w - .3, 1.2 + c * .16, .3, .09, .09, .16, c % 2 ? CLOTH[0] : WHITE, 6); }
        else if (r() < .5) plant(G, w - .4, .5, 1.1);
        if (r() < (lite ? .16 : .3)) spots.push([x + nx * Math.min(1.4, room * .6), z + nz * Math.min(1.4, room * .6), face + (r() < .5 ? 0 : 3) + r() - .5, (r() * 3) | 0]);
      }
      if (H > 6.4 && k <= 2) { // balconies and cooling units on the floors above
        const fh = k === 1 ? 3.4 : 3.45, fl = Math.min(k === 1 ? 14 : 5, Math.floor((H - 1.2) / fh)), W = 4.4, nb = Math.floor(l / W), wall = dim(k === 1 ? C('#cfcac0') : C('#d9c9a8'), .9 + sd * .2), glassy = k === 1 && sd > .55; if (nb < 1) continue; const px0 = (l - nb * W) / 2 + W / 2;
        for (let f = 1; f < fl + (k === 1 ? 0 : 1) && f * fh < H - 2; f++) for (let c = 0; c < nb; c++) {
          const bal = k === 1 ? !glassy && (c + ((sd * 9) | 0)) % 2 === 0 : r() < (k === 2 ? .2 : .26); const m = px0 + c * W; G.at(X[i] + tx * m, g + f * fh, Z[i] + tz * m, face);
          if (bal) { const w = 1.5, d = 1.05; pbox(G, 0, -.12, d / 2, w, .14, d / 2, wall); pbox(G, 0, .02, d - .04, w, .82, .04, dim(wall, .92)); for (const q of [-w + .04, w - .04]) pbox(G, q, .02, d / 2, .04, .82, d / 2, dim(wall, .92)); if (r() < .3) pbox(G, -.4 + r() * .8, .5, d + .02, .3 + r() * .3, .42, .03, CLOTH[(r() * CLOTH.length) | 0]); if (r() < .25) pbox(G, w - .35, .02, .5, .18, .7, .18, GREEN); }
          else if (r() < (lite ? .2 : .38)) { pbox(G, 1.55, .25, .2, .42, .55, .19, C('#d4d3cd')); pbox(G, 1.5, .34, .395, .22, .36, .01, DARK); }
        }
      }
    }
    if (best && k === 0 && best.l > 3.6) { // a house front: painted metal gate, step, lamp, plants
      const { l, tx, tz, nx, nz, face, room } = best, m = 1.9 + sd * (l - 3.8), c = GATE[(r() * GATE.length) | 0]; G.at(best.X + tx * m, g, best.Z + tz * m, face); for (const s of [-1, 1]) { pbox(G, s * .72, .08, .06, .68, 2.45, .05, c); pbox(G, s * .72, .3, .115, .5, .85, .012, dim(c, 1.35)); pbox(G, s * .72, 1.35, .115, .5, .95, .012, dim(c, 1.35)); } pbox(G, 0, 2.55, .22, 1.65, .14, .3, WHITE); pbox(G, 0, 0, .45, 1.6, .1, .4, C('#b9ad99')); pbox(G, 1.75, 2.0, .12, .08, .2, .08, [1, .82, .5], 2);
      if (room > 1.1) { if (r() < .5) plant(G, -1.9, .4, 1.2 + r() * .5); if (r() < .4) plant(G, 2.1, .4, 1 + r() * .6, r() < .3 ? CLOTH[7] : GREEN); if (r() < .09) spots.push([best.X + tx * (m + .9) + nx * .9, best.Z + tz * (m + .9) + nz * .9, face + r() - .5, (r() * 3) | 0]); }
      if (l > 6 && r() < .5) { const a = m > l / 2 ? 1.1 : l - 1.1; G.at(best.X + tx * a, g, best.Z + tz * a, face); pbox(G, 0, 2.3, .2, .42, .55, .19, C('#d4d3cd')); pbox(G, -.05, 2.39, .395, .22, .36, .01, DARK); }
    }
    if ((k === 0 || k === 2 || k === 7) && !b.tile && H > 3 && b.x1 - b.x0 > 7 && b.z1 - b.z0 > 7) { // the roof is another room of the house
      const top = g + H - .7, N = (k === 7 ? 1 : 2) + ((r() * (lite ? 1.6 : 3.4)) | 0) + (((b.x1 - b.x0) * (b.z1 - b.z0) > 260) ? 2 : 0); for (let i = 0; i < N; i++) {
        let x, z, ok = false; for (let t = 0; t < 5 && !ok; t++) { x = b.x0 + 1.5 + r() * (b.x1 - b.x0 - 3); z = b.z0 + 1.5 + r() * (b.z1 - b.z0 - 3); ok = insideB(b, x - 1.3, z - 1.3, 0) && insideB(b, x + 1.3, z + 1.3, 0) && insideB(b, x + 1.3, z - 1.3, 0) && insideB(b, x - 1.3, z + 1.3, 0); } if (!ok) continue;
        const q = r(); G.at(x, top, z, q < .4 ? -.5 + r() * .3 : r() * 6.28); if (q < .4) dish(G, .55 + r() * .35); else if (q < .6) laundry(G, r, 1.6 + r() * .9); else if (q < .7) { for (const s of [-1, 1]) G.face([s * .75 - .68, .25, .6], [s * .75 + .68, .25, .6], [s * .75 + .68, 1.05, -.5], [s * .75 - .68, 1.05, -.5], C('#1c3558')); cyl(G, 0, 1.05, -.62, .24, .24, .5, WHITE, 6); }
        else if (q < .8) { rug(G, 0, .02, 0, 1.1, 1.5, RUG[(r() * RUG.length) | 0]); for (const s of [-1, 1]) pbox(G, s * .85, .03, 0, .16, .16, 1.2, CLOTH[(r() * CLOTH.length) | 0]); } else if (q < .9) { pbox(G, 0, 0, 0, .5, .45, .4, dim(WOOD, .9)); pbox(G, .7, 0, .5, .3, .3, .3, C('#8f8f8c')); } else for (let c = 0; c < 4; c++) plant(G, -1 + c * .6, 0, 1 + r() * .5);
      }
    }
  }
  // ---- along the streets
  const W3 = (x, y, z) => [x, y, z], wire = (a, b, sag) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / L * .035, sz = (b[0] - a[0]) / L * .035, N = 5; let p = a; for (let i = 1; i <= N; i++) { const t = i / N, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; G.face([p[0] - sx, p[1], p[2] - sz], [p[0] + sx, p[1], p[2] + sz], [q[0] + sx, q[1], q[2] + sz], [q[0] - sx, q[1], q[2] - sz], BLACK); p = q; } };
  for (const e of edgesNear(x0 + CH / 2, z0 + CH / 2, CH / 2)) {
    const c = city.cls[e], w = city.w[e], len = city.len[e], mid = (city.st[e] + city.st[e + 1]) >> 1; if (city.lev[e] || !inC(city.X[mid], city.Z[mid])) continue; if (++cnt % 5 === 0) yield; const E = rnd(e + 7), bz = Math.hypot(city.X[mid] + 60, city.Z[mid] - 380);
    const side = (s, o) => { at(e, s, P); const x = P.x - P.dz * o, z = P.z + P.dx * o; nearest(x, z, 12, null, Q); return Math.abs(P.h - ground(x, z)) < .4 && (Q.e < 0 || Q.d > city.w[Q.e] + .25) && free(x, z, .35) ? [x, z] : null; };
    if ((c === 5 || c === 6 || c === 7) && w > 2) { // power poles and the tangle between them
      const sd = e % 2 ? 1 : -1; let prev = null; for (let s = 4; s < len; s += 31) { const q = side(s, (w + .55) * sd); if (!q) { prev = null; continue; } const [x, z] = q, y = ground(x, z), r = Math.atan2(P.dx, P.dz); G.at(x, y, z, r); cyl(G, 0, 0, 0, .13, .09, 7.6, C('#8b8a86'), 5); pbox(G, 0, 7.0, 0, .8, .09, .05, C('#7b776f')); pbox(G, 0, 6.3, 0, .5, .08, .05, C('#7b776f')); if (E() < .22) { pbox(G, 0, 4.9, .35, .34, .8, .26, C('#7e8b86')); } G.at(0, 0, 0, 0);
        const T4 = [[-.72, 7.12], [.72, 7.12], [.4, 6.4]].map(([a, h]) => W3(x - P.dz * -a, y + h, z + P.dx * -a)); if (prev) T4.forEach((a, i) => wire(prev[i], a, .55 + i * .16)); prev = T4;
        let nb = null, nd = 17; for (const b of ch.blds) { if (b.k === 8 || b.h < 3 || x < b.x0 - 16 || x > b.x1 + 16 || z < b.z0 - 16 || z > b.z1 + 16) continue; for (let i = 0; i < b.n; i++) { const d = Math.hypot(b.X[i] - x, b.Z[i] - z); if (d > 3 && d < nd && E() < .5) { nd = d; nb = [b.X[i], b.y + Math.min(b.h - .4, 5.6), b.Z[i]]; } } } if (nb) wire(T4[2], nb, .35); }
    }
    if (c <= 4 && len > 30) { let s = 12 + (e % 11); for (; s < len - 8; s += 46 + E() * 30) { const sd = E() < .5 ? 1 : -1, q = side(s, (w + 1.5) * sd); if (!q || city.one[e] && sd < 0) continue; G.at(q[0], ground(q[0], q[1]), q[1], Math.atan2(P.dz * sd, -P.dx * sd)); if (E() < .55) { pbox(G, 0, .42, 0, .85, .06, .24, WOOD); pbox(G, 0, .5, -.24, .85, .42, .04, WOOD); for (const a of [-.7, .7]) pbox(G, a, 0, 0, .05, .42, .2, DARK); if (E() < .3) spots.push([q[0], q[1], Math.atan2(P.dz * sd, -P.dx * sd), 3]); } pbox(G, 1.35, 0, 0, .22, .75, .22, C('#2f6b4a')); pbox(G, 1.35, .75, 0, .25, .06, .25, DARK); } }
    if ((c === 2 || c === 3) && len > 70 && e % 5 === 0) { const q = side(len * .5, w + 1.35); if (q) { const f = Math.atan2(P.dz, -P.dx); G.at(q[0], ground(q[0], q[1]), q[1], f); pbox(G, 0, 2.35, 0, 2.1, .1, .8, C('#0b4ea2')); for (const a of [-2, 2]) pbox(G, a, 0, -.7, .05, 2.35, .05, STEEL); pbox(G, 0, .3, -.74, 2, 1.8, .02, [.55, .7, .75]); pbox(G, 0, .45, -.4, 1.5, .06, .2, WOOD); for (let i = 0; i < 3; i++) if (E() < .75) spots.push([q[0] + Math.cos(f) * (i - 1) * 1.1 + Math.sin(f) * .3, q[1] - Math.sin(f) * (i - 1) * 1.1 + Math.cos(f) * .3, f + E() - .5, (E() * 3) | 0]); } }
    if (c <= 3 && len > 90 && e % 7 === 2) { const q = side(len * .45, w + 5), t = (e >> 2) % 4; if (q && free(q[0], q[1], 4)) { const f = Math.atan2(-P.dx, -P.dz), y = ground(q[0], q[1]), nx = Math.sin(f), nz = Math.cos(f); G.at(q[0], y, q[1], f); for (const a of [-2.6, 2.6]) cyl(G, a, 0, 0, .16, .14, 4.6, STEEL, 6); pbox(G, 0, 4.4, -.02, 4.2, 4.1, .14, dim(STEEL, .7)); for (const s of [1, -1]) board(q[0] + nx * .2 * s, y + 4.5, q[1] + nz * .2 * s, nx * s, nz * s, 4.05, 3.9, .02, t / 4 + .001, .801, t / 4 + .249, .999); } }
    if ((c === 10 || (c >= 5 && c <= 7)) && bz < 520 && w > 1.2) for (let s = 6 + E() * 5; s < len - 4; s += 5.5 + E() * 8) for (const sd of [-1, 1]) { if (E() < (c === 10 ? .4 : .62)) continue; const q = side(s, (c === 10 ? Math.max(1.2, w - .9) : w + .95) * sd); if (!q && c !== 10) continue; const x = q ? q[0] : P.x - P.dz * (w - .9) * sd, z = q ? q[1] : P.z + P.dx * (w - .9) * sd; if (!free(x, z, .8) || !dry(x, -z)) continue; const f = Math.atan2(P.dz * sd, -P.dx * sd); G.at(x, ground(x, z), z, f); stall(G, E, (E() * 3) | 0); spots.push([x - Math.sin(f) * .95, z - Math.cos(f) * .95, f, E() < .6 ? 2 : 0]); if (E() < .6) spots.push([x + Math.sin(f) * 1.15 + .4, z + Math.cos(f) * 1.15, f + 3.14, 1]); }
    if (c === 10 && len > 16) for (let s = 5; s < len; s += 9 + E() * 14) { at(e, s, P); if (E() < .5) spots.push([P.x + (E() - .5) * w * 1.4, P.z + (E() - .5) * w * 1.4, E() * 6.28, (E() * 3) | 0]); }
  }
  // ---- seats and strollers along the walks in the parks
  const by = walks.along.get(Math.floor(x0 / CH + .5) + ',' + Math.floor(z0 / CH + .5)); if (by) {
    for (const [x, z, f] of by.seat) { if (!dry(x, -z) || !free(x, z, .8)) continue; nearest(x, z, 8, null, Q); if (Q.e >= 0 && Q.d < city.w[Q.e] + 1) continue; G.at(x, 0, z, f); pbox(G, 0, .42, 0, .85, .06, .24, WOOD); pbox(G, 0, .5, -.24, .85, .42, .04, WOOD); for (const a of [-.7, .7]) pbox(G, a, 0, 0, .05, .42, .2, DARK); if (R() < .3) spots.push([x, z, f, 4]); }
    for (const [x, z, f] of by.walk) if (R() < (lite ? .22 : .42)) { spots.push([x, z, f, (R() * 3) | 0]); if (R() < .4) spots.push([x + .55, z + .3, f + .1, (R() * 3) | 0]); } yield;
  }
  // ---- families out on the grass
  for (const a of world.parks) {
    if (a.k !== 4 && a.k !== 5) continue; const ax = Math.max(a.x0, x0), bx = Math.min(a.x1, x0 + CH), ay = Math.max(a.y0, -(z0 + CH)), by = Math.min(a.y1, -z0); if (ax >= bx || ay >= by) continue; const N = Math.min(26, (bx - ax) * (by - ay) / (lite ? 900 : 520));
    for (let i = 0; i < N; i++) { const x = ax + R() * (bx - ax), y = ay + R() * (by - ay), z = -y; if (!inRing(a.ring, x, y) || !dry(x, y) || onWalk(x, z, 2.2) || !free(x, z, 2) || world.calm.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2])) continue; nearest(x, z, 11, null, Q); if (Q.e >= 0 && Q.d < city.w[Q.e] + 2) continue; G.at(x, ground(x, z), z, R() * 6.28); if (R() < .6) { rug(G, 0, .015, 0, 1.3, 1.7, RUG[(R() * RUG.length) | 0]); pbox(G, .2, .06, .1, .14, .34, .14, STEEL); pbox(G, -.3, .06, .3, .22, .04, .22, CLOTH[3]); const m = 2 + (R() * 3 | 0); for (let q = 0; q < m; q++) { const t = q / m * 6.28 + R(); spots.push([x + Math.cos(t) * 1.1, z + Math.sin(t) * 1.1, Math.atan2(-Math.cos(t), -Math.sin(t)), 4]); } } else { pbox(G, 0, .42, 0, .85, .06, .24, WOOD); pbox(G, 0, .5, -.24, .85, .42, .04, WOOD); for (const q of [-.7, .7]) pbox(G, q, 0, 0, .05, .42, .2, DARK); } if (i % 6 === 0) yield; }
  }
  ch.spots = spots; ch.smoke = smoke; yield;
  if (G.ix.length) { const m = new T.Mesh(G.build(), mats.propCut); m.castShadow = m.receiveShadow = true; add(m); } yield;
  if (S.ix.length) add(new T.Mesh(S.build(), signM));
}
