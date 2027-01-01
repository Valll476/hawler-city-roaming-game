// The land north-east of the city: the hills, the Masif tunnel, Shaqlawa and Mount Safin. Fetched only when somebody goes there.
// Heights: Copernicus DEM; ground picture: Copernicus Sentinel-2; woods: ESA WorldCover; roads and houses: OpenStreetMap (tools/safin.py).
import * as T from '../lib/three.module.min.js';
import { city, fromTop, text, land, outside, near, nearest, edgesNear, at, ground } from './city.js';
import { world, scene, inst, propGeo, pbox, cyl, lin, rnd, insideB, mats, poolGeo, CH, Geo, PS } from './world.js';
import { U, patch, groundMat, poolMat, signMat, lowDetail, WILD, BARE } from './mats.js';

export const wild = { ready: false, on: false, k: 0, tube: 0, dark: 0, relief: null, state: '' }; // k: how open the view is, tube: 1 in the tunnel, dark: 1 far from its ends
const N = 32; let FX, FY, FN, FS, GX, GY, GW, GH, GS, C, F, W; // the wide grid of heights, the fine one, and the woods

// ---------------------------------------------------------------- fetching
let asked = null;
export function loadWild() { return asked ||= load().catch(e => { console.warn(e); wild.state = 'failed'; setTimeout(() => { asked = null; }, 6000); }); }
const pause = () => new Promise(r => setTimeout(r));
function undo(o, w, h) { // the inverse of pred() in tools/safin.py
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { let p = 0; if (j && i) { const a = o[k - 1], b = o[k - w], c = o[k - w - 1]; p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c; } else if (i) p = o[k - 1]; else if (j) p = o[k - w]; o[k] += p; } return o;
}
async function load() {
  const I = city.safin; wild.state = 'loading'; const pic = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
  const [buf, a, b] = await Promise.all([text('data/safin/land.bin', I.size.land, null, true), pic('data/safin/near.webp'), pic('data/safin/far.webp')]);
  [FX, FY, FN, FS] = I.far; [GX, GY, GW, GH, GS] = I.fin; const B = new Uint8Array(buf), n = (FN + 1) ** 2, m = (GW + 1) * (GH + 1); if (B.length !== 2 * n + m + GW * GH) throw new Error('land.bin'); await pause();
  C = new Float32Array(n); for (let k = 0; k < n; k++) C[k] = B[k] | B[n + k] << 24 >> 16; undo(C, FN + 1, FN + 1); for (let k = 0; k < n; k++) C[k] *= 2; await pause();
  F = new Float32Array(m); for (let k = 0; k < m; k++) F[k] = B[2 * n + k] << 24 >> 24; { let k = 0; for (let j = 0; j <= GH; j++) for (let i = 0; i <= GW; i++, k++) { let p = 0; if (j && i) { const a = F[k - 1], b = F[k - GW - 1], c = F[k - GW - 2]; p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c; } else if (i) p = F[k - 1]; else if (j) p = F[k - GW - 1]; F[k] = (F[k] + p) << 24 >> 24; } } await pause();
  for (let j = 0, k = 0; j <= GH; j++) for (let i = 0; i <= GW; i++, k++) F[k] = F[k] * .5 + wide(GX + i * GS, GY + j * GS); W = B.subarray(2 * n + m); await pause();
  const tex = i => { const t = new T.Texture(i); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; world.r.initTexture(t); return t; };
  UW.tNear.value = tex(a); await pause(); UW.tFar.value = tex(b); await pause();
  build(); land.h = height; wild.relief = relief(); await pause(); wild.ready = true; wild.state = 'ready'; world.wild = { ready: () => wild.ready, chunk: wildChunk }; world.again = true;
}
const UW = { tNear: { value: null }, tFar: { value: null }, uFin: { value: new T.Vector4() }, uAll: { value: new T.Vector4() }, uBox: { value: new T.Vector4() }, uMa: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 1, 0)) }, uMb: { value: [0, 1, 2, 3].map(() => new T.Vector4(-1e4, 0, 0, 0)) } };

// ---------------------------------------------------------------- heights
function wide(x, y) { const u = Math.max(0, Math.min(FN - .001, (x - FX) / FS)), v = Math.max(0, Math.min(FN - .001, (y - FY) / FS)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (FN + 1) + i; return (C[k] * (1 - a) + C[k + 1] * a) * (1 - b) + (C[k + FN + 1] * (1 - a) + C[k + FN + 2] * a) * b; }
const fine = (i, j) => i >= 0 && j >= 0 && i <= GW && j <= GH ? F[j * (GW + 1) + i] : wide(GX + i * GS, GY + j * GS);
const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function soft(x, y) { const u = (x - GX) / GS, v = (y - GY) / GS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, r = q => cr(fine(i - 1, q), fine(i, q), fine(i + 1, q), fine(i + 2, q), a); return cr(r(j - 1), r(j), r(j + 1), r(j + 2), b); }
const cell = (x, y) => { const i = Math.floor((x - GX) / GS), j = Math.floor((y - GY) / GS); return i >= 0 && j >= 0 && i < GW && j < GH ? W[j * GW + i] : 0; }; // bits 0 and 1: how wooded, bit 2: built up
export const inTown = (x, z) => (cell(x, -z) & 4) > 0;
const hash = (i, j) => { let a = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; a = Math.imul(a ^ a >>> 13, 1274126177); return ((a ^ a >>> 16) >>> 0) / 4294967296; };
const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const CUT = .95, FILL = .62, DROP = .12;
// what lies close enough to shape the ground of one square
function pieces(x0, z0, x1, z1) { const c = city, o = [], m = 52; near((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + m, (e, k) => { if (e < c.nC) return; const tn = c.TN[k] && c.TN[k + 1], br = !tn && c.O[k] && c.O[k + 1]; if (Math.min(c.X[k], c.X[k + 1]) > x1 + m || Math.max(c.X[k], c.X[k + 1]) < x0 - m || Math.min(c.Z[k], c.Z[k + 1]) > z1 + m || Math.max(c.Z[k], c.Z[k + 1]) < z0 - m) return; o.push(c.X[k], c.Z[k], c.X[k + 1] - c.X[k], c.Z[k + 1] - c.Z[k], c.H[k], c.H[k + 1], c.w[e], tn ? 1 : br ? 2 : 0); }); return o; } // 1 in a tunnel, 2 on a bridge
function carved(x, z, P, pad) {
  const y = -z; let h = soft(x, y), lo = -1e9, hi = 1e9, bd = 1e9, bh = 0, bw = 0, cov = -1e9, cap = 1e9; // cap: never above any carriageway close by
  for (let q = 0; q < P.length; q += 8) {
    const ex = P[q + 2], ez = P[q + 3]; let t = ((x - P[q]) * ex + (z - P[q + 1]) * ez) / (ex * ex + ez * ez || 1e-6), tc = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - P[q] - ex * tc, z - P[q + 1] - ez * tc), hr = P[q + 4] + (P[q + 5] - P[q + 4]) * tc;
    if (P[q + 7] !== 1 && d < P[q + 6] + 3.6) cap = Math.min(cap, hr - (P[q + 7] ? .3 : .1) + .3 * Math.max(0, d - P[q + 6] - .6)); if (P[q + 7] === 2) { hi = Math.min(hi, hr - 1.1 + 1.6 * Math.max(0, d - P[q + 6] - 1)); continue; } if (P[q + 7]) { if (d < P[q + 6] + 5 && t > -.1 && t < 1.1) cov = Math.max(cov, hr + 9.8); continue; }
    if (d < bd) { bd = d; bh = hr; bw = P[q + 6]; } const e = Math.max(0, d - P[q + 6] - pad); if (e > 46) continue; lo = Math.max(lo, hr - DROP - FILL * e); hi = Math.min(hi, hr - DROP + CUT * e);
  }
  const far = Math.min(1, Math.max(0, (bd - bw - pad) / 14)); if (far > 0 && h > 3) { const o = Math.min(1, outside(x, z) / 400), s = cell(x, y); if (!(s & 4)) h += ((wave(x / 27, y / 27) - .5) * 2.2 + (wave(x / 10.3 + 9, y / 10.3) - .5) * 1.1) * far * o; }
  h = lo <= hi ? Math.max(lo, Math.min(hi, h)) : bd < bw + 1.5 ? bh - DROP : (lo + hi) / 2; { const d = fromTop(x, z); if (d < 14) h += (city.safin.plate[2] - h) * (1 - Math.max(0, d / 14)); } return cov > h && bd > bw + 2 ? cov : Math.min(h, cap);
}
// the same small squares that are drawn also carry the wheels: 125 m wide, a point every 3.9 m
const LEAF = 125, LS = LEAF / N, leaves = new Map();
function leaf(i, j) { const k = i * 4096 + j; let g = leaves.get(k); if (g) return g; g = new Float32Array((N + 3) * (N + 3)); const x0 = i * LEAF, y0 = j * LEAF, P = pieces(x0, -y0 - LEAF, x0 + LEAF, -y0); for (let b = -1, q = 0; b <= N + 1; b++) for (let a = -1; a <= N + 1; a++) g[q++] = carved(x0 + a * LS, -(y0 + b * LS), P, 4.6); if (leaves.size > 700) { let n = 200; for (const q of leaves.keys()) { leaves.delete(q); if (!--n) break; } } leaves.set(k, g); return g; }
function height(x, z) {
  const u = x / LEAF, v = -z / LEAF, i = Math.floor(u), j = Math.floor(v), g = leaf(i, j), a = (u - i) * N, b = (v - j) * N, p = Math.min(N - 1, a | 0), q = Math.min(N - 1, b | 0), s = a - p, t = b - q, k = (q + 1) * (N + 3) + p + 1, h0 = g[k], h2 = g[k + N + 4];
  return s > t ? h0 + (g[k + 1] - h0) * s + (h2 - g[k + 1]) * t : h0 + (g[k + N + 3] - h0) * t + (h2 - g[k + N + 3]) * s;
}
export const inWild = (x, z) => { const [a, b, c, d, s] = city.safin.fin; return x > a + 100 && x < a + c * s - 100 && -z > b + 100 && -z < b + d * s - 100; };
export const roomFor = (x, z) => wild.ready && inWild(x, z); // where you may drive

// ---------------------------------------------------------------- the land as squares of every size: small ones near you, large ones far away
let IDX, mat, root; const live = []; let stamp = 0, made = 0;
function index() { const I = [], w = N + 1, v = (i, j) => j * w + i; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = v(i, j), b = a + 1, c = a + w + 1, d = a + w; I.push(a, b, c, a, c, d); } let k = w * w; const edge = f => { for (let i = 0; i < N; i++) { const a = f(i), b = f(i + 1), c = k + i, d = c + 1; I.push(a, c, d, a, d, b); } k += w; }; edge(i => v(i, 0)); edge(i => v(N, i)); edge(i => v(N - i, N)); edge(i => v(0, N - i)); return new T.BufferAttribute(new Uint16Array(I), 1); }
const node = (x, y, s) => ({ x, y, s, kids: null, m: null, t: 0, lo: 0, hi: 2000 });
function mesh(q) {
  const { x, y, s } = q, st = s / N, w = N + 1, n = w * w + 4 * w, P = new Float32Array(n * 3), Q = new Int8Array(n * 4), G = N + 3; let g;
  if (s === LEAF) g = leaf(Math.round(x / LEAF), Math.round(y / LEAF)); else { g = new Float32Array(G * G); const R = st < GS ? pieces(x, -y - s, x + s, -y) : null, in_ = x >= GX - s && x <= GX + GW * GS && y >= GY - s && y <= GY + GH * GS; let k = 0; for (let b = -1; b <= N + 1; b++) for (let a = -1; a <= N + 1; a++) { const X = x + a * st, Y = y + b * st; g[k++] = R ? carved(X, -Y, R, st * 1.15) : in_ ? fine(Math.round((X - GX) / GS), Math.round((Y - GY) / GS)) : wide(X, Y); } }
  let lo = 1e9, hi = -1e9, o = 0; const put = (a, b, dy) => { const k = (b + 1) * G + a + 1, h = g[k]; P[o * 3] = a * st; P[o * 3 + 1] = h - dy; P[o * 3 + 2] = -b * st; const nx = g[k - 1] - g[k + 1], nz = g[k + G] - g[k - G], l = 127 / Math.hypot(nx, 2 * st, nz); Q[o * 4] = nx * l; Q[o * 4 + 1] = 2 * st * l; Q[o * 4 + 2] = nz * l; o++; if (!dy) { if (h < lo) lo = h; if (h > hi) hi = h; } };
  for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) put(a, b, 0); const d = st * .55 + 1; for (let i = 0; i <= N; i++) put(i, 0, d); for (let i = 0; i <= N; i++) put(N, i, d); for (let i = 0; i <= N; i++) put(N - i, N, d); for (let i = 0; i <= N; i++) put(0, N - i, d);
  const B = new T.BufferGeometry(); B.setAttribute('position', new T.BufferAttribute(P, 3)); B.setAttribute('normal', new T.BufferAttribute(Q, 4, true)); B.setIndex(IDX); B.boundingSphere = new T.Sphere(new T.Vector3(s / 2, (lo + hi) / 2, -s / 2), Math.hypot(s * .708, (hi - lo) / 2 + d));
  const m = new T.Mesh(B, mat); m.position.set(x, 0, -y); m.updateMatrix(); m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = -10; m.visible = false; scene.add(m); q.m = m; q.lo = lo; q.hi = hi; live.push(q); made++; return m;
}
const cityIn = q => q.x >= city.box[0] && q.x + q.s <= city.box[2] && q.y >= city.box[1] && q.y + q.s <= city.box[3];
function pick(q, x, y, z, until) { // draw this square, or its four quarters once all of them are there
  q.t = stamp; const dx = Math.max(0, Math.abs(x - q.x - q.s / 2) - q.s / 2), dz = Math.max(0, Math.abs(z - q.y - q.s / 2) - q.s / 2), dy = Math.max(0, y - q.hi, q.lo - y), d = Math.hypot(dx, dy, dz);
  if (q.s > LEAF && d < q.s * (q.s <= 250 ? 1.5 : lowDetail.on ? 1.05 : 1.3) && !(q.s <= 8000 && cityIn(q))) {
    if (!q.kids) { const h = q.s / 2; q.kids = [node(q.x, q.y, h), node(q.x + h, q.y, h), node(q.x, q.y + h, h), node(q.x + h, q.y + h, h)]; } let all = true;
    for (const k of q.kids) { k.t = stamp; if (!k.m) { if (performance.now() < until) mesh(k); else all = false; } }
    if (all) { for (const k of q.kids) pick(k, x, y, z, until); return; }
  }
  if (!q.m) mesh(q); q.m.visible = true;
}
function build() { const B = city.box, I = city.safin; IDX = index(); UW.uFin.value.set(GX, GY, GW * GS, GH * GS); UW.uAll.value.set(FX, FY, FN * FS, FN * FS); UW.uBox.value.set(B[0], B[1], B[2], B[3]); I.mouths.forEach((m, i) => { UW.uMa.value[i].set(m[0], -m[1], m[3], -m[4]); UW.uMb.value[i].set(m[2], m[5], 0, 0); }); mat = landMat(); mats.land = mat; root = node(FX, FY, FN * FS); mesh(root); lake(); lights(); tunnel(); }

function landMat() {
  return patch(new T.MeshLambertMaterial({ color: 0xffffff }), {
    uniforms: UW, vHead: 'varying vec3 vN;', vMain: 'vN=normal;',
    fHead: WILD + `varying vec3 vN;uniform sampler2D tNear,tFar;uniform vec4 uFin,uAll,uBox,uMa[4],uMb[4];
float mouth(vec3 p){ for(int i=0;i<4;i++){ vec2 d=p.xz-uMa[i].xy; float u=dot(d,uMa[i].zw), v=abs(d.x*uMa[i].w-d.y*uMa[i].z), h=p.y-uMb[i].x; if(u>-1.5&&u<17.&&v<uMb[i].y+1.2&&h>-2.&&h<8.6) return 1.; } return 0.; }`,
    fColor: `
      vec2 p=vW.xz, m=vec2(p.x,-p.y); vec2 bx=max(uBox.xy-m,m-uBox.zw); float od=max(bx.x,bx.y); if(od<0.&&max(abs(p.x-uCam.x),abs(p.y-uCam.z))<2500.) discard; if(mouth(vW)>.5) discard; // the city has its own ground; the tunnel its mouths
      vec2 a=(m-uFin.xy)/uFin.zw; float e=min(min(a.x,1.-a.x)*uFin.z,min(a.y,1.-a.y)*uFin.w); vec3 c=texture2D(tFar,(m-uAll.xy)/uAll.zw).rgb; c=mix(c,texture2D(tNear,a).rgb,smoothstep(0.,700.,e));
      float dist=length(vW-uCam), n=fb(p*.017), f=fb(p*.33), g=vn(p*2.3), close=1.-smoothstep(90.,900.,dist), lum=dot(c,vec3(.3,.59,.11)), steep=1.-vN.y, gr=smoothstep(.0,.06,c.g-max(c.r,c.b*1.15));
      c*=mix(1.,.70+.44*f+.16*g,close); { float r=smoothstep(.10,.26,steep+.10*(f-.5)); vec3 k=mix(vec3(.50,.455,.385),vec3(.36,.335,.30),smoothstep(.35,.65,vn(vec2(vW.y*.55+fb(p*.06)*5.,dot(p,vec2(.02))))))*(.72+.5*f)*(.55+1.1*lum); c=mix(c,k,r*close*.8*(1.-gr*.45)); }
      { float gy=dot(c,vec3(.3,.59,.11)); c=max(vec3(0.),mix(vec3(gy),c,1.22)); } if(close>.01) c=mix(c,turf(c,p,.8),smoothstep(.15,.8,gr)*(1.-smoothstep(.2,.35,steep))); c=wild(c,p,.9*(1.-gr*.5)); c=mix(${BARE},c,smoothstep(-20.,520.,od+(n-.5)*300.)); diffuseColor.rgb=c;`,
    fFog: `#ifdef USE_FOG
      if(uFar<.995&&vFogDepth>fogFar*.92){ float b=fract(dot(floor(gl_FragCoord.xy),vec2(.7548776662,.56984029))); if(b>=uFar) discard; } // while the view opens
      { float q=length(vW-uCam), f0=smoothstep(fogNear,fogFar,vFogDepth), hz=.5*(exp(-max(0.,uCam.y)/1400.)+exp(-max(0.,vW.y)/1400.)), f1=1.-exp(-max(0.,q-200.)/15000.*(.25+.75*hz)*(1.+3.2*uWx.w+13.*uWx.z)); vec2 e=min(vec2(vW.x,-vW.z)-uAll.xy,uAll.xy+uAll.zw-vec2(vW.x,-vW.z)); f1=max(f1,1.-smoothstep(500.,9000.,min(e.x,e.y)));
        float f=mix(f0,f1,uFar); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(vec3(.80,.90,1.06),vec3(1.),f),f); }
    #endif`
  }, 'land');
}

function lake() { for (const [h, q] of city.safin.lakes) { const P = []; for (let i = 0; i < q.length; i += 2) P.push(new T.Vector2(q[i], q[i + 1])); const ox = P[0].x, oy = P[0].y, g = new T.ShapeGeometry(new T.Shape(P.map(p => new T.Vector2(p.x - ox, p.y - oy)))).rotateX(-Math.PI / 2), n = g.attributes.position.count; g.setAttribute('aK', new T.BufferAttribute(new Float32Array(n).fill(15), 1)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => [.05, .17, .2][i % 3]), 3)); const w = groundMat(true); w.depthTest = w.depthWrite = true; w.stencilWrite = false; const m = new T.Mesh(g, w); m.position.set(ox, h, -oy); m.renderOrder = -9; m.receiveShadow = true; m.userData.wild = 1; scene.add(m); extra.push(m); } }
const extra = [];
// after dark every street lamp of the city down there, and the towns in the hills
function lights() {
  const P = [], c = city, r = rnd(77); for (let e = 0; e < c.nC; e++) { if (c.cls[e] > 6) continue; const k = c.cls[e] <= 3 ? 70 : c.cls[e] === 4 ? 130 : 330; for (let s = r() * k; s < c.len[e]; s += k) { at(e, s, _a); P.push(_a.x, 7, _a.z, c.cls[e] <= 3 ? 1.25 : .8, r()); } }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (W[j * GW + i] & 4 && r() < .55) { const x = GX + (i + r()) * GS, y = GY + (j + r()) * GS; P.push(x, soft(x, y) + 6, -y, .7, r()); }
  const n = P.length / 5, p = new Float32Array(n * 3), q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set(P.slice(i * 5, i * 5 + 3), i * 3); q[i * 2] = P[i * 5 + 3]; q[i * 2 + 1] = P[i * 5 + 4]; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('q', new T.BufferAttribute(q, 2));
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, vertexShader: 'attribute vec2 q;uniform float uNight,uFar,uTime;varying vec3 c;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float d=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=clamp(q.x*2600./d,1.3,7.);float a=smoothstep(900.,2200.,d)*uNight*uFar*q.x*(.25+.75*exp(-d/24000.))*(.86+.14*sin(uTime*(1.+q.y*3.)+q.y*90.));c=mix(vec3(1.,.62,.26),vec3(.95,.92,.82),step(.7,q.y))*a;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(1.-d*d),1.);if(d>1.)discard;}' })); m.frustumCulled = false; m.renderOrder = 6; m.userData.night = 1; scene.add(m); extra.push(m);
}
const _a = {};
function relief() { // for the map: the hills in the blue of a road sign
  const c = document.createElement('canvas'); c.width = GW; c.height = GH; const g = c.getContext('2d'), I = g.createImageData(GW, GH), D = I.data; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = (GH - 1 - j) * (GW + 1) + i, dx = F[k + 1] - F[k], dy = F[k + GW + 1] - F[k], s = (dx * .7 - dy * .7) / Math.hypot(dx, dy, GS), h = Math.min(1, Math.max(0, F[k] / 1500)), e = Math.min(1, Math.min(i, j, GW - 1 - i, GH - 1 - j) / 40), o = (j * GW + i) * 4, w = W[(GH - 1 - j) * GW + i] & 3; D[o] = 13 + h * 66 - s * 60; D[o + 1] = 79 + h * 62 - s * 78 + w * 7; D[o + 2] = 169 + h * 44 - s * 70 - w * 6; D[o + 3] = 255 * e; } g.putImageData(I, 0, 0); return { c, x: GX, z: -(GY + GH * GS), w: GW * GS, h: GH * GS };
}

// ---------------------------------------------------------------- every frame
const _v = new T.Vector3(); let mk = 0;
export function stepWild(dt, cam, x, z) { // x, z: what the camera is about
  const B = city.box, o = outside(x, z), corner = x > B[2] - 6500 && -z > B[3] - 6500; if (corner && !wild.ready && (o > 0 || (x > 7400 && -z > 9200))) loadWild();
  const on = wild.on = wild.ready && (o > 0 || corner); U.uFar.value = wild.k = on ? Math.min(1, Math.max(0, (o - 60) / 1100)) ** 1.4 : 0; on ? U.uEdge.value.set(B[0], B[1], B[2], B[3]) : U.uEdge.value.set(-1e9, -1e9, 1e9, 1e9);
  const far = on ? 70000 : 2600; if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); } if (!root) return; if (!on && mk === 0) return; { const in_ = !on || o < 2600; for (const m of world.flat) m.visible = in_; } stamp++; for (const q of live) q.m.visible = false; for (const m of extra) m.visible = on && (!m.userData.night || U.uNight.value * wild.k > .02) && (!m.userData.tube || Math.abs(x - 18474) < 4200 && Math.abs(z + 20380) < 4200); mk = on ? 1 : 0; if (!on) return;
  pick(root, cam.position.x, cam.position.y, -cam.position.z, performance.now() + (made < 60 ? 9 : 3.2));
  if (live.length > 520) { live.sort((a, b) => b.t - a.t); for (const q of live.splice(420)) { scene.remove(q.m); q.m.geometry.setIndex(null); q.m.geometry.dispose(); q.m = null; } }
  for (const g of glare) g.visible = wild.tube > .98;
}
// how deep in the tunnel: 1 inside it, falling to 0 on the way out; and the line of the tube for the camera
const TB = { e: -1, d: 1e9, s: 0, h: 0, x: 0, z: 0, dx: 0, dz: 0, side: 0 }, inTube = e => e >= city.nC && city.TN[city.st[e]] + city.TN[city.st[e + 1] - 1] > 0;
export function tube(x, y, z, r = 12) { nearest(x, z, r, inTube, TB); return TB.e >= 0 && Math.abs(TB.h - y) < 9 ? TB : null; }
export function deep(x, y, z) { // 1 in the tunnel, 0 more than 80 m before it
  if (!wild.ready) return 0; let k = 0; for (const m of city.safin.mouths) { const dx = x - m[0], dz = z + m[1]; if (Math.abs(dx) > 3000 || Math.abs(dz) > 3000 || Math.abs(m[2] - y) > 160) continue; const u = dx * m[3] - dz * m[4], v = Math.abs(dx * m[4] + dz * m[3]); if (u < 6 && u > -140 && v < 14 && Math.abs(m[2] - y) < 14) k = Math.max(k, 1 - Math.max(0, -u - 14) / 110); } if (k < 1) { const t = tube(x, y, z, 7); if (t) { const a = city.st[t.e], T_ = city.TN; let i = a; while (i < city.st[t.e + 1] - 2 && city.S[i + 1] < t.s) i++; if (T_[i] && T_[i + 1]) k = 1; } } return Math.max(0, k);
}

// ---------------------------------------------------------------- what stands on the land, chunk by chunk
let oakG, rockG; const glare = [];
const OAK = ['#ffffff', '#e8f0cc', '#d9e6b8', '#f4f2d2', '#cfdcae'];
function shapes() {
  oakG = propGeo(G => { const a = lin('#74893f'), b = lin('#869a4c'); for (const [x, y, z, r, c, s] of [[0, 1.75, 0, 1.75, a, 4], [.95, 2.45, .35, 1.1, b, 9]]) lump(G, x, y, z, r, .86, c, s); cyl(G, 0, -.6, 0, .22, .18, 1.6, lin('#5d4a35'), 4); });
  rockG = propGeo(G => lump(G, 0, .25, 0, 1, .62, lin('#a39a88'), 21, .5));
}
function lump(G, x, y, z, r, sy, c, s, jag = .3) { const R = rnd(s), I = new T.IcosahedronGeometry(1, 0), p = I.attributes.position, J = new Map(); for (let i = 0; i < p.count; i += 3) { const q = [0, 1, 2].map(k => { const a = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)], w = a.map(v => v.toFixed(2)).join(); if (!J.has(w)) J.set(w, 1 - jag / 2 + R() * jag); const m = J.get(w) * r; return [x + a[0] * m, y + a[1] * m * sy, z + a[2] * m]; }), v = G.n; for (const w of q) { const nx = w[0] - x, ny = (w[1] - y) / sy + r * .3, nz = w[2] - z, l = Math.hypot(nx, ny, nz), sh = .74 + .42 * Math.max(0, (w[1] - y) / (r * sy)); G.v({ p: w, n: [nx / l, ny / l, nz / l], aC: [c[0] * sh, c[1] * sh, c[2] * sh], aP: [1] }); } G.tri(v, v + 1, v + 2); } }
const Q9 = {}, onTop = (x, z) => fromTop(x, z) < 7;
export function* wildChunk(ch, add) {
  if (!oakG) shapes(); const x0 = ch.cx * CH, z0 = ch.cz * CH, r = rnd(ch.cx * 7919 + ch.cz * 104729 + 3), blds = ch.blds, trees = [], pops = [], rocks = [], few = lowDetail.on ? .5 : world.quality < .8 ? .7 : 1; let n = 0;
  yield* roadside(ch, add); yield;
  for (let j = 0; j < 8; j++) { for (let i = 0; i < 8; i++) {
    const X = x0 + i * GS, Z = z0 + j * GS, c = cell(X + 5, -(Z + GS - 5)), wood = c & 3, m = (wood ? wood * 4.2 : c & 4 ? 1.1 : .55) * few; for (let q = 0; q < m + r() - .5; q++) {
      const x = X + r() * GS, z = Z + r() * GS; if (outside(x, z) < 30 || onTop(x, z)) continue; nearest(x, z, 16, null, Q9); if (Q9.e >= 0 && Q9.d < city.w[Q9.e] + 4.5 && !(city.TN[city.st[Q9.e]] && Math.abs(Q9.h - height(x, z)) > 12)) continue; if (blds.some(b => insideB(b, x, z, 1.8))) continue; const h = height(x, z), s = .55 + r() * r() * .85;
      if (c & 4 && r() < .4 && h < 700) pops.push([x, h - .2, z, r() * 6.28, .7 + r() * .4, OAK[r() * 5 | 0], 1.1]); else trees.push([x, h - .3, z, r() * 6.28, s * (wood ? 1.1 : .85), OAK[r() * 5 | 0], .8 + r() * .4]); }
    if (r() < .5 * few) { const x = X + r() * GS, z = Z + r() * GS, h = height(x, z), sl = Math.hypot(height(x + 4, z) - h, height(x, z + 4) - h) / 4; if (h > 60 && !onTop(x, z) && r() < sl * 2.2 + (h > 1250 ? .35 : .03) && outside(x, z) > 100) { nearest(x, z, 16, null, Q9); if (Q9.e < 0 || Q9.d > city.w[Q9.e] + 4) rocks.push([x, h - .1, z, r() * 6.28, .5 + r() * r() * 1.9, '#ffffff', .8]); } }
  } if (++n % 2 === 0) yield; }
  for (const [g, l, sh] of [[oakG, trees, 1], [treeG(), pops, 1], [rockG, rocks, 0]]) if (l.length) { const m = inst(g, sh ? mats.leaf : mats.propCut, l, true); m.castShadow = !!sh && !lowDetail.on; m.receiveShadow = true; m.userData.own = 1; add(m); }
}
let popG; const treeG = () => popG ||= propGeo(G => { cyl(G, 0, 0, 0, .16, .12, 1.4, lin('#6b5238'), 5); for (const [y, r, sy, s] of [[3.6, 1.1, 2.3, 11], [6.2, .72, 2.4, 4]]) lump(G, 0, y, 0, r, sy, lin('#5d8142'), s, .2); });

const along = e => { const c = city, p = c.st[e], n = c.st[e + 1] - p, w = c.w[e], R = []; for (let i = 0; i < n; i++) { const a = p + Math.max(0, i - 1), b = p + Math.min(n - 1, i + 1), dx = c.X[b] - c.X[a], dz = c.Z[b] - c.Z[a], l = Math.hypot(dx, dz) || 1; R.push([-dz / l, dx / l]); } return { p, n, w, R, P: (i, d, y) => [c.X[p + i] + R[i][0] * d, c.H[p + i] + y, c.Z[p + i] + R[i][1] * d] }; };
function* roadside(ch, add) { // shoulders, rails, and the tunnel
  const c = city, x0 = ch.cx * CH, z0 = ch.cz * CH, E = [...edgesNear(x0 + CH / 2, z0 + CH / 2, CH / 2)].filter(e => { if (e < c.nC) return false; const m = (c.st[e] + c.st[e + 1]) >> 1; return Math.floor(c.X[m] / CH) === ch.cx && Math.floor(c.Z[m] / CH) === ch.cz; }); if (!E.length) return;
  const A = new Geo({ p: 3, n: 3, aR: 4, aE: 4 }), G = new Geo(PS), RED = lin('#b8322c'), WH = lin('#e9e4d8'), ST = lin('#a9afb2'), DK = lin('#6d7275');
  for (const e of E) {
    const { p, n, w, R, P } = along(e), hill = c.cls[e] >= 6;
    for (let i = 0; i < n - 1; i++) {
      const k = p + i; if (c.TN[k] && c.TN[k + 1] || fromTop(c.X[k + 1], c.Z[k + 1]) < 1) continue;
      if (!(c.O[k] && c.O[k + 1])) for (const s of [-1, 1]) { const v = A.n; for (const [j, d, y] of [[i, w - .1, .05], [i, w + 1.5, -.5], [i + 1, w + 1.5, -.5], [i + 1, w - .1, .05]]) A.v({ p: P(j, d * s, y), n: [0, 1, 0], aR: [9, c.S[p + j], 9, 3], aE: [99, 99, 0, 0] }); s > 0 ? A.quad(v, v + 3, v + 2, v + 1) : A.quad(v, v + 1, v + 2, v + 3); }
      const f = c.RL[k] & c.RL[k + 1]; for (const s of [-1, 1]) if (f & (s > 0 ? 2 : 1)) {
        const o = (w + .5) * s; if (hill) { const L = c.S[k + 1] - c.S[k], m = Math.max(1, Math.round(L / 3)); for (let q = 0; q < m; q++) { const t = (q + .5) / m, a = P(i, o, 0), b = P(i + 1, o, 0); slab(G, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .4, a[2] + (b[2] - a[2]) * t, .17, .8, Math.atan2(b[0] - a[0], b[2] - a[2]), .95, (k + q) & 1 ? WH : RED); } }
        else { const a = P(i, o, 0), b = P(i + 1, o, 0), nx = -R[i][0] * s, nz = -R[i][1] * s; for (const [y0, y1, q, u] of [[.42, .58, .04, 1], [.58, .74, .04, -1]]) for (const g of [1, -1]) { const v = G.n; for (const [t, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) G.v({ p: [t[0] + nx * q * g, t[1] + y, t[2] + nz * q * g], n: [nx * g, u * .5, nz * g], aC: ST, aP: [0] }); g * s > 0 ? G.quad(v, v + 1, v + 2, v + 3) : G.quad(v, v + 3, v + 2, v + 1); } for (const t of [.25, .75]) pbox(G, a[0] + (b[0] - a[0]) * t - nx * .1, a[1] + (b[1] - a[1]) * t - .3, a[2] + (b[2] - a[2]) * t - nz * .1, .06, 1, .06, DK); }
      }
    } yield;
  }
  if (A.ix.length) { const m = new T.Mesh(A.build(), mats.road); m.renderOrder = -7; m.receiveShadow = true; add(m); }
  if (G.ix.length) { const m = new T.Mesh(G.build(), mats.prop); m.receiveShadow = m.castShadow = true; add(m); }
}
function slab(G, x, y, z, a, h, r, b, col) { const ca = Math.cos(r), sa = Math.sin(r), w = (u, v) => [x + u * ca + v * sa, z - u * sa + v * ca]; for (const [n, q] of [[[0, 1, 0], [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]], [[0, 0, 1], [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]]], [[0, 0, -1], [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]]], [[1, 0, 0], [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]]], [[-1, 0, 0], [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]]]]) { const v = G.n, m = w(n[0], n[2]); for (const p of q) { const t = w(p[0], p[2]); G.v({ p: [t[0], y + p[1], t[1]], n: [m[0] - x, n[1], m[1] - z], aC: col, aP: [0] }); } G.quad(v, v + 1, v + 2, v + 3); } }

// ---------------------------------------------------------------- the Masif tunnel: two tubes under Pirmam, 2.5 km each
const ARCH = w => { const W = w + 1, o = [[-w + .05, .06], [-w + .05, .24], [-W, .24], [-W, 3.1]]; for (let i = 1; i < 12; i++) { const a = Math.PI * (1 - i / 12); o.push([Math.cos(a) * W, 3.1 + Math.sin(a) * 4.5]); } o.push([W, 3.1], [W, .24], [w - .05, .24], [w - .05, .06]); return o; };
function tunnel() { // both tubes in one piece, floor and all
  const c = city, B = new Geo({ p: 3, n: 3, aT: 4 }), G = new Geo(PS), glow = []; for (let e = c.nC; e < c.nE; e++) { let q = null; for (let k = c.st[e]; k < c.st[e + 1] - 1; k++) if (c.TN[k] && c.TN[k + 1]) { q ||= along(e); bore(B, G, glow, k, k - c.st[e], q.P, q.R, q.w); } }
  const m = new T.Mesh(B.build(), boreMat()), g = new T.Mesh(G.build(), mats.prop), l = inst(poolGeo, tubePool(), glow); l.renderOrder = 3; for (const o of [m, g, l, portals()]) { o.userData.tube = 1; scene.add(o); extra.push(o); }
}
let mouthS = null; const deepAt = (x, z) => { let d = 1e9; for (const m of city.safin.mouths) d = Math.min(d, Math.hypot(x - m[0], z + m[1])); return d; };
function bore(B, G, glow, k, i, P, R, w) {
  const c = city, S = [...ARCH(w), [-w + .05, .03]], v0 = B.n, s0 = c.S[k], s1 = c.S[k + 1]; for (let j = 0; j < 2; j++) { let u = 0; const d = deepAt(c.X[k + j], c.Z[k + j]); for (let q = 0; q < S.length; q++) { if (q) u += Math.hypot(S[q][0] - S[q - 1][0], S[q][1] - S[q - 1][1]); const [a, y] = S[q], nx = y > 3 ? -a / (w + 1) : -Math.sign(a), ny = y > 3 ? -(y - 3.1) / 4.5 : 0; B.v({ p: P(i + j, a, y), n: [R[i + j][0] * nx, ny, R[i + j][1] * nx], aT: [s0 + (s1 - s0) * j, y, a, d] }); } }
  for (let q = 0; q < S.length - 1; q++) { const a = v0 + q, b = v0 + S.length + q; B.quad(a, b, b + 1, a + 1); }
  const m = Math.floor(s1 / 8) - Math.floor(s0 / 8); for (let q = 0; q < m; q++) { const t = ((Math.floor(s0 / 8) + 1 + q) * 8 - s0) / (s1 - s0), a = P(i, 0, .25), b = P(i + 1, 0, .25), l = -3.3 + ((Math.floor(s0 / 8) + q) & 1) * 6.6; glow.push([a[0] + (b[0] - a[0]) * t + R[i][0] * l, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + R[i][1] * l, 0, 6.5]); }
  if (Math.floor(s1 / 160) !== Math.floor(s0 / 160)) { const r = Math.atan2(R[i][1], -R[i][0]) + Math.PI / 2; for (const a of [-1.7, 1.7]) { const p = P(i, a, 5.55); const u = -R[i][1], q = R[i][0]; for (let g = 0; g < 8; g++) { const t0 = g / 8 * 6.2832, t1 = (g + 1) / 8 * 6.2832, v = G.n; for (const [t, l] of [[t0, -1.7], [t0, 1.7], [t1, 1.7], [t1, -1.7]]) G.v({ p: [p[0] + R[i][0] * Math.cos(t) * .55 - u * -l, p[1] + Math.sin(t) * .55, p[2] + R[i][1] * Math.cos(t) * .55 + q * l], n: [R[i][0] * Math.cos(t), Math.sin(t), R[i][1] * Math.cos(t)], aC: [.55, .57, .58], aP: [0] }); G.quad(v, v + 1, v + 2, v + 3); G.ix.push(v, v + 2, v + 1, v, v + 3, v + 2); } } }
  if (Math.floor(s1 / 100) !== Math.floor(s0 / 100)) { const p = P(i, w + .9, 2.5), r = Math.atan2(c.X[k + 1] - c.X[k], c.Z[k + 1] - c.Z[k]); slab(G, p[0], p[1], p[2], .07, .5, r, .5, [.05, .75, .32]); const v = G.n - 20; for (let q = v; q < G.n; q++) G.a.aP[q] = 2; }
}
function boreMat() {
  return new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, toneMapped: true, vertexShader: 'attribute vec4 aT;varying vec4 t;varying vec3 n,w;void main(){t=aT;n=normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uNight;uniform vec3 uCar,uCam;varying vec4 t;varying vec3 n,w;
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float ln(float d,float a,float q){return (1.-smoothstep(a-q*.5,a+q*.5,abs(d)))*min(1.,2.*a/q);}
void main(){ float s=t.x,y=t.y,a=t.z,m=vn(vec2(s*.21,y*1.3))*.6+vn(vec2(s*1.7,y*4.))*.4; vec3 c;
  // Get pixel widths before the wall, roof and kerb split. A derivative
  // across a material boundary or a wrapped seam can sparkle even at rest.
  vec3 px=fwidth(t.xyz)+.001;
  if(y<.055) c=vec3(.20,.195,.19)*(.8+.3*m); else if(y<.3) c=vec3(.42,.41,.39)*(.8+.3*m)*mix(1.,step(.5,fract(s/2.))*.5+.6,step(y,.25)*step(.05,y)*.6);
  else if(y<3.12){ c=vec3(.80,.77,.69)*(.86+.18*m); c*=1.-.22*ln(fract(s/2.4+.5)-.5,.008,px.x/2.4)-.2*ln(fract(y/1.2)-.5,.01,px.y/1.2); float b=y-1.15; c=mix(c,vec3(.78,.16,.12),ln(b-.14,.07,px.y)); c=mix(c,vec3(.95),ln(b,.07,px.y)); c=mix(c,vec3(.12,.50,.24),ln(b+.14,.07,px.y)); c*=.6+.4*smoothstep(.2,1.,y); }
  else { c=vec3(.40,.385,.36)*(.75+.45*m); c*=1.-.3*ln(fract(s/9.)-.5,.006,px.x/9.); }
  float l=fract(s/8.)-.5, up=abs(abs(a)-4.9), lamp=step(5.55,y)*ln(up,.22,max(.04,px.z))*ln(l,.1325,max(.005,px.x/8.));
  float br=.34+.52*exp(-9.61*l*l)*(.55+.45*smoothstep(0.,5.,y));
  float day=(1.-uNight)*exp(-max(t.w,0.)/22.); vec3 e=c*(vec3(1.,.83,.60)*br*1.25+vec3(.9,.95,1.)*day*1.3); { float d=length(w-uCar); e+=c*vec3(1.,.95,.85)*.28*exp(-d*d/420.); }
  e=mix(e,vec3(2.1,1.75,1.25),lamp); e=mix(e,vec3(.40,.27,.14),1.-exp(-length(w-uCam)/330.)); gl_FragColor=vec4(e,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
let tp = null; const tubePool = () => tp ||= (() => { const m = poolMat.clone(); m.uniforms = { ...m.uniforms, uNight: { value: .42 }, uWx: { value: new T.Vector4() }, uNo: U.uNo }; return m; })();

// the two ends: walls, arches, the name above, and daylight at the end of the tunnel
function portals() {
  const G = new Geo(PS), CO = lin('#bdb4a2'), DC = lin('#8f8779'), group = new T.Group(), I = city.safin; group.position.set(I.mouths[0][0], 0, -I.mouths[0][1]); const ox = group.position.x, oz = group.position.z;
  I.mouths.forEach((m, mi) => {
    const [mx, my, h, ux, uy, w] = m, uz = -uy, rx = -uz, rz = ux, S = ARCH(w).slice(2, -2), W = w + 1, at3 = (a, y, u) => [mx + rx * a + ux * u - ox, h + y, -my + rz * a + uz * u - oz], N3 = (a, y, u) => [rx * a + ux * u, y, rz * a + uz * u];
    const quad = (p, n, col, k = 0) => { const v = G.n; for (const q of p) G.v({ p: at3(...q), n: N3(...n), aC: col, aP: [k] }); const A = p.map(q => at3(...q)), e1 = A[1].map((t, i) => t - A[0][i]), e2 = A[2].map((t, i) => t - A[0][i]), nn = N3(...n), cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] > 0 ? G.quad(v, v + 1, v + 2, v + 3) : G.quad(v, v + 3, v + 2, v + 1); };
    const f = -8, L = W + 6.2, TOP = 11.6; // the front stands 8 m out from where the rock begins
    for (let i = 0; i < S.length - 1; i++) { const [a0, y0] = S[i], [a1, y1] = S[i + 1], o0 = [a0 * 1.09, y0 > 3 ? y0 + .55 : y0], o1 = [a1 * 1.09, y1 > 3 ? y1 + .55 : y1]; quad([[a0, y0, f - .5], [a1, y1, f - .5], [...o1, f - .5], [...o0, f - .5]], [0, 0, -1], lin('#d9d0bd')); quad([[a0, y0, f - .5], [a1, y1, f - .5], [a1, y1, 1], [a0, y0, 1]], [-(a0 + a1) / 2 / W, y0 > 3 ? -.5 : 0, 0], DC); quad([[...o0, f - .5], [...o1, f - .5], [...o1, f], [...o0, f]], [(a0 + a1) / 2 / W, .5, 0], CO); }
    const out_ = a => { const q = Math.min(1, Math.abs(a) / (W * 1.09)); return 3.1 + 5.05 * Math.sqrt(Math.max(0, 1 - q * q)); }, col = 24; for (let i = 0; i < col; i++) { const a0 = -L + 2 * L * i / col, a1 = -L + 2 * L * (i + 1) / col, y = a => Math.abs(a) >= W * 1.09 ? -1 : out_(a), rim = a => TOP - Math.max(0, Math.abs(a) - W - 1) * .75; quad([[a0, y(a0), f], [a1, y(a1), f], [a1, rim(a1), f], [a0, rim(a0), f]], [0, 0, -1], i % 2 ? CO : CO.map(v => v * .96)); quad([[a0, rim(a0), f], [a1, rim(a1), f], [a1, rim(a1), 9], [a0, rim(a0), 9]], [0, 1, 0], CO); }
    for (const s of [-1, 1]) { quad([[L * s, -2, f], [L * s, -2, 9], [L * s, TOP - 5.2, 9], [L * s, TOP - 5.2, f]], [s, 0, 0], DC); for (let q = 0; q < 6; q++) quad([[(W + .75) * s - .16, 1.2 + q, f - .06], [(W + .75) * s + .16, 1.2 + q, f - .06], [(W + .75) * s + .16, 1.7 + q, f - .06], [(W + .75) * s - .16, 1.7 + q, f - .06]], [0, 0, -1], [1, .8, .5], 2); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#0b4596'; g.fillRect(0, 0, 1024, 160); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(9, 9, 1006, 142); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '700 78px "Noto Kufi Arabic", "Readex Pro", sans-serif'; g.fillText('تونێلی مەسیف', 760, 78); g.direction = 'ltr'; g.font = '700 62px "Readex Pro", sans-serif'; g.fillText('Masif Tunnel', 270, 84);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const s = new T.Mesh(new T.PlaneGeometry(11.5, 1.8), signMat(t)), p = at3(0, 9.85, f - .12); s.position.set(...p); s.rotation.y = Math.atan2(-ux, -uz); group.add(s);
    const ge = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { ...U, uW: { value: W } }, transparent: true, depthWrite: false, fog: false, toneMapped: false, vertexShader: 'varying vec2 q;varying float d;void main(){q=(uv-.5)*2.;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float uNight;varying vec2 q;varying float d;void main(){float r=length(vec2(q.x,q.y*.9+.1));float a=smoothstep(26.,120.,d)*(1.-uNight*.93);gl_FragColor=vec4(vec3(1.,.985,.95),a*(1.-smoothstep(.80,1.,r))*.95);}' }));
    ge.scale.set(W * 2, 7.7, 1); ge.position.set(...at3(0, 3.85, f - .2)); ge.rotation.y = Math.atan2(ux, uz); ge.renderOrder = 7; ge.visible = false; glare.push(ge); group.add(ge);
  });
  const m = new T.Mesh(G.build(), mats.prop); m.castShadow = m.receiveShadow = true; group.add(m); return group;
}
// how far it is from here to the open, inside the tunnel
export const deepIn = (x, y, z) => { let d = 1e9; for (const m of city.safin.mouths) { const u = (x - m[0]) * m[3] - (z + m[1]) * m[4]; d = Math.min(d, u < 0 && Math.hypot(x - m[0], z + m[1]) < 400 ? 0 : Math.hypot(x - m[0], z + m[1])); } return d; };
