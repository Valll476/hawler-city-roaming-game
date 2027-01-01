// The sky: seen when you look across the city, not when you look down on the car. Glass and water mirror the same colours.
import * as T from '../lib/three.module.min.js';
import { U, lowDetail, HORIZON } from './mats.js';
import { scene } from './world.js';
import { RIDGE } from './ridge.js';
import SHAPES from './shapes.js';
import { tallOf } from './lm-towers.js';
import { bounds, longest } from './kit.js';

let dome, hills, tops;
const reach = { value: 1e4 }, uniforms = { ...U, reach };
// Draw into the haze at the end of the view, behind the streets and their shadows.
const farDepth = `uniform float reach;
float depth(float d){return min(1.,-projectionMatrix[2].z+projectionMatrix[3].z/d);}`;
const farPosition = `gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=gl_Position.w*depth(reach);`;

// The same outlines and scaled heights as the nearby towers. Just their silhouettes
// remain when the detailed buildings have faded from view.
function skyline() {
  const P = [], Q = [], I = [];
  const tower = (R, h) => {
    const n = R.length, H = tallOf(h), f = P.length / 3;
    for (let i = 0; i < n; i++) {
      const [x, z] = R[i], [u, v] = R[(i + 1) % n], l = Math.hypot(u - x, v - z) || 1, a = P.length / 3;
      P.push(x, H, z, x, 0, z, u, 0, v, u, H, v);
      for (let j = 0; j < 4; j++) Q.push((z - v) / l, (u - x) / l, H);
      I.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    for (const t of T.ShapeUtils.triangulateShape(R.map(p => new T.Vector2(...p)), [])) I.push(f + t[2] * 4, f + t[1] * 4, f + t[0] * 4);
  };
  const B = SHAPES.b;
  for (const [k, h] of Object.entries({ em1: 130, em2: 118, em3: 100, em4: 100, em5: 118, dm1: 85, dm2: 92, dm3: 85, la: 118, lb: 124, lc: 153, tw1: 62, wv1: 51.6, wv2: 51.6, qa: 122, qb: 122, qc: 122, qd: 122, e1: 140, g1: 150, g2: 150, jus: 130, rot: 40 })) tower(B[k], h);
  for (const [s, n, h] of [['cr', 6, 106], ['cs', 9, 44.8], ['ro', 7, 75.4]]) for (let i = 1; i <= n; i++) tower(B[s + i], h);
  // The upper floors of the two hotels are much smaller than the ground floor.
  const slab = (x, z, a, w, d, h) => {
    const c = Math.cos(a), s = Math.sin(a);
    tower([[-w, d], [w, d], [w, -d], [-w, -d]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]), h);
  };
  const [x, z] = bounds(B.mar); slab(x + 2, z - 6, longest(B.mar).a, 27, 13, 122); slab(-2857, -644, -1.1788, 18, 11, 124);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('q', new T.Float32BufferAttribute(Q, 3)); g.setIndex(I);
  return new T.Mesh(g, new T.ShaderMaterial({
    uniforms, depthWrite: false, fog: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: `${farDepth}
attribute vec3 q;varying vec3 v;varying vec4 t;
void main(){vec4 p=viewMatrix*vec4(position,1.); v=position; t=vec4(q,-p.z);
  gl_Position=projectionMatrix*p; gl_Position.z=gl_Position.w*depth(reach*.972);
}`,
    fragmentShader: `uniform float reach,uNight;uniform vec3 uSkyA,uSun;uniform vec4 uWx;
varying vec3 v;varying vec4 t;
void main(){
  float d=t.w, a=smoothstep(.80,1.04,d/reach)*(1.-smoothstep(2300.,6200.,d));
  a*=smoothstep(2.,32.,v.y)*(1.-.91*max(uWx.w,uWx.z));
  if(a<.003) discard;
  float sun=clamp(dot(t.xy,uSun.xz),0.,1.), top=smoothstep(t.z-3.,t.z,v.y);
  vec3 c=uSkyA*(vec3(.48,.52,.58)+vec3(.29,.225,.133)*sun);
  float pin=step(.74,fract(sin(dot(floor(v.xz/4.),vec2(.171,.763))+floor(v.y/4.)*5.1)*199.));
  c+=vec3(1.,.71,.42)*uNight*(.16*top+.081*pin*(1.-smoothstep(2.3,8.,fwidth(v.y))));
  gl_FragColor=vec4(c,a*.71);
  #include <colorspace_fragment>
}`
  }));
}

const DIG = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_', TALL = 1.6; // the mountains a little taller than they are, as a long lens would show them
function ridges() { // far mountains first, each row a strip around the whole horizon
  const P = [], Q = [], I = []; for (let r = 2; r >= 0; r--) { const s = RIDGE[r], n = s.length / 2, b = P.length / 3; for (let i = 0; i <= n; i++) { const k = (i % n) * 2, h = (DIG.indexOf(s[k]) * 64 + DIG.indexOf(s[k + 1])) / 1000 * TALL, a = i / n * Math.PI * 2, x = Math.sin(a) * 100, z = Math.cos(a) * 100; P.push(x, -2, z, x, Math.tan(h * Math.PI / 180) * 100, z); Q.push(r, 0, r, h); if (i) { const v = b + i * 2; I.push(v - 2, v - 1, v + 1, v - 2, v + 1, v); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('q', new T.Float32BufferAttribute(Q, 2)); g.setIndex(I);
  return new T.Mesh(g, new T.ShaderMaterial({ uniforms, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false, vertexShader: `${farDepth}attribute vec2 q;varying vec3 d;varying vec2 v;void main(){d=position;v=q;${farPosition}}`,
    fragmentShader: `uniform float uNight,uFar,uCap;uniform vec4 uWx;uniform vec3 uSun,uSkyA,uSkyB,uGlow;varying vec3 d;varying vec2 v;
float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){ vec3 r=normalize(d); float y=degrees(asin(r.y)), a=atan(r.x,r.z)*57.3+360.; vec3 far=mix(uSkyA,uSkyB,.35)*vec3(.74,.80,.90), near=uSkyA*vec3(.50,.50,.50); vec3 c=v.x>1.5?far:v.x>.5?mix(far,near,.50):near; float w=n2(vec2(a*2.3+y*1.4,y*1.1+v.x*9.))*.6+n2(vec2(a*6.1-y*2.6,y*2.3+v.x*5.))*.4; c*=.86+.26*w; { float sn=max(uWx.y,uCap*smoothstep(.55,1.35,y+(w-.5)*1.1)*step(1.5,v.x)); c=mix(c,mix(uSkyA,vec3(dot(uSkyA,vec3(.33))),.5)*(1.12+.3*(w-.5)),sn*.85); } c+=uGlow*.10*pow(max(dot(r,uSun),0.),6.); c=mix(uSkyA,c,(v.x>1.5?.58:v.x>.5?.78:.88)*(1.-.75*max(uWx.z,.7*uWx.w))); gl_FragColor=vec4(c,smoothstep(-.18,1.24,y)*(v.x>1.5?1.-.35*uFar:1.-uFar)); // out in the real hills the painted ones step back
  #include <colorspace_fragment>
}` }));
}
export function initSky() {
  const m = new T.ShaderMaterial({
    uniforms, depthWrite: false, side: T.BackSide, fog: false, toneMapped: false, defines: lowDetail.on ? { LOW: 1 } : {},
    vertexShader: `${farDepth}varying vec3 d;void main(){d=position;${farPosition}}`,
    fragmentShader: `uniform float uTime,uNight,reach;uniform vec4 uWx;uniform vec3 uSun,uSkyA,uSkyB,uGlow;varying vec3 d;
float h21(vec2 p){p=fract(mod(p,913.)*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);}
uniform sampler2D uNo;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(uNo,(i+f+.5)/256.).r;}
float fb(vec2 p){float s=vn(p)*.56+vn(p*2.13+7.)*.29;
#ifndef LOW
return s+vn(p*4.33+17.)*.15;
#else
return s+.075;
#endif
}
${HORIZON}
void main(){
  vec3 r=normalize(d); float y=max(r.y,0.), g=max(dot(r,uSun),0.), warm=smoothstep(.36,.97,uGlow.r), night=smoothstep(.50,1.,uNight);
  vec3 c=airColour(r); float clr=(1.-uWx.w)*(1.-.92*uWx.z), cover=0.;
  // Project the low, hazy roof line at eye height as the camera rises.
  if(reach<2500.&&r.y<.055&&r.y>-.36){
    vec2 u=normalize(r.xz+vec2(1e-6)), q=cameraPosition.xz+u*2650.;
    float h=r.y*2650.+cameraPosition.y, mass=vn(q*.006), blocks=vn(floor(q*.034));
    float rim=5.+(10.+30.*mass)*blocks, m=1.-smoothstep(rim-2.,rim+1.8,h);
    float vis=smoothstep(-.30,-.09,r.y)*(1.-.91*max(uWx.w,uWx.z));
    vec3 roofs=uSkyA*mix(vec3(.65,.66,.70),vec3(.94,.89,.82),mass)+vec3(.016,.007,.002)*warm;
    float lamps=smoothstep(.70,.86,vn(q*.18))*(1.-smoothstep(3.,14.,abs(h-7.)));
    roofs+=night*vec3(1.,.64,.32)*(.018+.084*lamps);
    roofs=mix(uSkyA,roofs,.54+.38*blocks);
    if(h<5.&&cameraPosition.y>3.){
      float t=max(3.,cameraPosition.y)/max(.002,-r.y);
      float walk=exp2(floor(log2(t)*5.)*.2);
      for(int i=0;i<3;i++){
        vec2 s=cameraPosition.xz+u*walk, b=floor(s*.048);
        float roof=vn(b), lamps=vn(b*3.+19.), y=cameraPosition.y+r.y*walk;
        float mask=1.-smoothstep(4.+roof*13.,7.+roof*13.,y);
        vec3 c0=uSkyA*vec3(.997,.946,.891)*(.69+.16*roof+.063*lamps+.084*smoothstep(3.,10.,y));
        c0+=night*vec3(.069,.03,.011)*smoothstep(.64,.95,lamps);
        roofs=mix(roofs,c0,mask*(1.-smoothstep(1650.,3200.,walk)));
        walk*=.87055;
      }
      roofs=mix(uSkyA,roofs,smoothstep(.98,1.46,t/reach));
    }
    c=mix(c,roofs,m*vis);
  }
  if(r.y>.006){
    vec2 p=r.xz/(y+.13), breeze=uTime*vec2(.004,.002), q=p*vec2(1.26,2.23)+breeze;
    float drifts=vn(p*vec2(.82,5.9)+breeze*.56+7.)*.63+vn(p*vec2(2.,14.)+14.)*.37;
    c=mix(c,mix(vec3(.89,.925,.975),vec3(1.,.665,.445),warm),smoothstep(.46,.84,drifts)*smoothstep(.01,.30,r.y)*clr*.26*(1.-night));
    float n=fb(q), m=fb(p*4.3-breeze*.8), shape=n+.33*(m-.5), cv=smoothstep(.51-.39*uWx.w,.687-.33*uWx.w,shape);
    float side=smoothstep(-.22,.22,n-vn(q+uSun.xz*.18)), light=.78+.32*side-.15*cv;
    vec3 cc=mix(uSkyA,vec3(1.,.992,.98),.85)*light;
    vec3 edge=mix(vec3(.39,.282,.323),vec3(1.06,.66,.385),side*.62+.38*g);
    cc=mix(cc,edge+vec3(.22,.096,.038)*(1.-cv),warm);
    cc=mix(cc,uSkyA*vec3(1.5,1.24,1.16)*light,night);
    cc=mix(cc,mix(uSkyA,uSkyB,.49)*(.52+1.04*n)*light,uWx.w);
    cover=cv*smoothstep(.006,.128,r.y)*(1.-.87*uWx.z);
    c=mix(c,cc,cover*(.86-.26*night+.11*uWx.w));
    c+=uGlow*(.1+.69*pow(g,4.))*cover*(1.-cv*.67)*clr;
  }
  clr*=1.-.78*cover;
  if(night>.01&&clr>.01){
    vec2 q=vec2(atan(r.x,r.z)*46.,r.y*62.), i=floor(q); float s=h21(i); vec2 o=vec2(h21(i+3.),h21(i+9.))*.7+.15;
    float st=step(.90,s)*(1.-smoothstep(.0,.10+.09*fract(s*57.),length(fract(q)-o)));
    c+=vec3(.85,.90,1.)*st*night*clr*(.35+.65*fract(s*91.))*smoothstep(.09,.32,r.y)*(.78+.22*sin(uTime*2.+s*400.));
    c+=night*clr*(vec3(.98,.95,.84)*smoothstep(.99975,.99983,g)*(.76+.26*vn(r.xy*160.))+vec3(.30,.36,.50)*pow(g,160.)*.35);
  }
  c+=(1.-night)*clr*(vec3(1.,.93,.78)+uGlow)*(smoothstep(.99982,.99990,g)*1.55+.18*pow(g,520.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}` });
  dome = new T.Mesh(new T.SphereGeometry(100, 40, 24), m); dome.frustumCulled = false; dome.renderOrder = 80; dome.matrixAutoUpdate = false; dome.visible = false; scene.add(dome); hills = ridges(); hills.frustumCulled = false; hills.renderOrder = 81; hills.matrixAutoUpdate = false; hills.visible = false; scene.add(hills);
  tops = skyline(); tops.frustumCulled = false; tops.renderOrder = 82; tops.matrixAutoUpdate = false; tops.visible = false; scene.add(tops);
}
export function stepSky(on) {
  if (!dome) return;
  dome.visible = hills.visible = on;
  const city = on && U.uFar.value < .001 && scene.fog.far < 2400;
  reach.value = city ? scene.fog.far : 1e4; tops.visible = city && U.uCam.value.y < 290;
}
