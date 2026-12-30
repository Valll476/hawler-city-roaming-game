// Rain, snow and dust: what falls or blows round the camera, how wet and how white the city is, how far you can see, how the tyres hold.
import * as T from '../lib/three.module.min.js';
import { U, lowDetail } from './mats.js';
import { world, air } from './world.js';
import { weatherNow, winter } from './clock.js';
import { outside, thunder } from './audio.js';
import { wild } from './wild.js';

export const weather = { want: 'clear', kind: 'clear', k: 0, grip: 1, calm: false, changed: () => { } }; // kind: what comes down now, k: how hard; calm: no slippery roads (a race)
const near = (a, b, k) => a + (b - a) * k; const _a = new T.Vector3(); let mesh, u, soaked = 0, white = 0, boom = 30, look = 0;
export function initWeather(coarse) {
  const n = coarse ? 1100 : 2400, C = [[-1, 0], [1, 0], [1, 1], [-1, 1]], S = new Float32Array(n * 12), Q = new Float32Array(n * 12), I = []; for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(), r = Math.random(); C.forEach((q, j) => { S.set([a, b, c], (i * 4 + j) * 3); Q.set([q[0], q[1], r], (i * 4 + j) * 3); }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(S, 3)); g.setAttribute('q', new T.BufferAttribute(Q, 3)); g.setIndex(I);
  u = { uC: { value: new T.Vector3() }, uB: { value: 40 }, uV: { value: new T.Vector3() }, uO: { value: new T.Vector3() }, uR: { value: new T.Vector2(1, 1) }, uK: { value: 0 }, uFlake: { value: 0 }, uLen: { value: 1 }, uPx: { value: 1 }, uCol: { value: new T.Color() }, uTime: U.uTime };
  mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, vertexShader: `attribute vec3 q;uniform vec3 uC,uV,uO;uniform vec2 uR;uniform float uB,uK,uFlake,uLen,uPx,uTime;varying vec2 v;varying float a;
void main(){ v=vec2(q.x,q.y*2.-1.); vec3 p=(fract(position+uO)-.5)*uB+uC; if(uFlake>.5) p.xz+=vec2(sin(uTime*1.3+q.z*40.),cos(uTime*1.1+q.z*57.))*.7;
  vec4 A=projectionMatrix*viewMatrix*vec4(p,1.); float d=A.w; a=smoothstep(1.2,4.,d)*(1.-smoothstep(.36,.5,length((p-uC).xz)/uB))*(1.-smoothstep(.40,.5,abs(p.y-uC.y)/uB))*step(q.z,uK);
  if(a<=0.||A.w<.6){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(uFlake>.5){ float s=max(uPx*1.15,(.045+.06*fract(q.z*9.))*projectionMatrix[1][1]*uR.y*.5/d); s=min(s,uPx*7.); A.xy+=v*s*2./uR*A.w; gl_Position=A; return; }
  vec4 B=projectionMatrix*viewMatrix*vec4(p-uV*uLen,1.); if(B.w<.3) B=A; vec2 e=(B.xy/B.w-A.xy/A.w)*uR; float l=length(e); e=l>.01?e/l:vec2(0.,1.); vec4 M=mix(A,B,q.y); if(l<uPx*3.) M.xy=A.xy+(M.xy-A.xy)+e*(q.y-.5)*uPx*3./uR*A.w; M.xy+=vec2(-e.y,e.x)*q.x*uPx*(.62+.5*smoothstep(40.,8.,d))/uR*2.*A.w; gl_Position=M; }`,
    fragmentShader: 'uniform vec3 uCol;uniform float uFlake,uK;varying vec2 v;varying float a;void main(){ float s=uFlake>.5?smoothstep(1.,.35,length(v)):(1.-abs(v.x))*(1.-.75*abs(v.y)); gl_FragColor=vec4(uCol,s*a*(uFlake>.5?.92:.42)); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 30; mesh.visible = false; world.scene.add(mesh);
}
const FOG = { rain: [.62, .80], snow: [.46, .66], dust: [.24, .44] };
export function stepWeather(dt, cam, V, S, player, renderer) {
  const W = weather, want = W.want === 'auto' ? weatherNow() : W.want, live = S.mode !== 'load'; if ((look -= dt) < 0) { look = 5; U.uCap.value = winter() ? 1 : 0; }
  if (W.kind !== want) { W.k = Math.max(0, W.k - dt * .55); if (W.k <= 0) { W.kind = want; W.changed(want); } } else if (want !== 'clear') W.k = Math.min(1, W.k + dt * (S.mode === 'title' || S.mode === 'load' ? 1.5 : .3)); else W.k = 0;
  const k = W.k, on = n => W.kind === n ? k : 0, r = on('rain'), s = on('snow'), d = on('dust'), tb = wild.tube || 0, x = U.uWx.value; air.rain = r; air.snow = s; air.dust = d;
  soaked = r > soaked ? Math.min(r, soaked + dt * .22) : Math.max(r, soaked - dt * (s > .1 ? .3 : .045)); white = s > white ? Math.min(s, white + dt * .12) : Math.max(s, white - dt * (r > .1 ? .16 : .05)); // it takes a while to get wet, and longer to dry
  if (S.mode === 'title' || W.jump) { soaked = r; white = s; if (W.k === (want === 'clear' ? 0 : 1)) W.jump = false; } x.set(soaked * (1 - tb), white * (1 - tb), d, Math.max(r, s * .85) * (1 - .2 * tb)); world.wet = x.x; world.white = x.y;
  W.grip = W.calm ? 1 : 1 - .20 * x.x - .42 * x.y;
  const f = world.scene.fog; for (const n of ['rain', 'snow', 'dust']) { const q = on(n) * (1 - tb); if (q) { f.near *= 1 + (FOG[n][0] - 1) * q; f.far *= 1 + (FOG[n][1] - 1) * q; } }
  if (r > .8 && live && S.mode !== 'title' && (boom -= dt) < 0) { boom = 28 + Math.random() * 50; const far = Math.random(); if (!W.still) air.flash = .5 + .5 * (1 - far); thunder(.25 + far * .75); } air.flash = air.flash > .01 ? air.flash * Math.exp(-dt * 6.5) : 0;
  outside(S.mode === 'title' || S.mode === 'load' ? 0 : r * (1 - tb), S.mode === 'title' || S.mode === 'load' ? 0 : d * (1 - tb), Math.abs(player.vf));
  const D = cam.position.distanceTo(V.look), show = live && k > .02 && tb < .9 && D < 300 && S.mode !== 'map'; mesh.visible = show; if (!show) return;
  const B = u.uB.value = near(u.uB.value, Math.max(24, Math.min(110, D * .85)), 1 - Math.exp(-dt * 2)), v = u.uV.value; if (r) v.set(2.2, -17, 1.2); else if (s) v.set(1.1, -2.1, .5); else v.set(17, -.7, 6);
  // the box travels with the camera, the drops stay where they are
  _a.copy(u.uC.value); u.uC.value.lerpVectors(cam.position, V.look, Math.min(.62, (B * .46) / Math.max(1, D))); _a.sub(u.uC.value).addScaledVector(v, dt).divideScalar(B).add(u.uO.value); u.uO.value.set(_a.x - Math.floor(_a.x), _a.y - Math.floor(_a.y), _a.z - Math.floor(_a.z)); u.uK.value = k * (1 - tb) * (d ? .55 : 1) * (lowDetail.on ? .55 : 1); u.uFlake.value = s ? 1 : 0; u.uLen.value = d ? .11 : .058 * Math.max(1, B / 42); const pr = renderer.getPixelRatio(); u.uPx.value = Math.max(1, pr * .8); renderer.getDrawingBufferSize(u.uR.value);
  const n = world.night, l = 1 - n * .55; if (d) u.uCol.value.setRGB(.86 * l, .66 * l, .44 * l); else if (s) u.uCol.value.setRGB(l, l, l * 1.02); else u.uCol.value.setRGB(.80 * l, .87 * l, .95 * l);
}
