// The landmarks of Hawler, built by hand on their true outlines. Each is put together a little at a time when you come near, and put away when you leave.
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { scene, world } from './world.js';
import { Kit, finish, initKit } from './kit.js';
import centre from './lm-centre.js';
import towers from './lm-towers.js';
import parks from './lm-parks.js';
import babel from './lm-babel.js';
import grand from './lm-grand.js';
import civic from './lm-civic.js';
import culture from './lm-culture.js';
import campus from './lm-campus.js';
import service from './lm-service.js';
import fair from './lm-fair.js';
import towns from './lm-towns.js';
import rising from './lm-rising.js';
import greens from './lm-greens.js';
import bridges from './lm-bridges.js';
import wash from './lm-wash.js';
import safin from './lm-safin.js';
import palace from './lm-palace.js';
import real from './lm-real.js';
import seen from './lm-seen.js';
import real2 from './lm-true.js';
import malls from './lm-malls.js';

const sites = [], busy = [];
export const tall = {}; // name of a place -> how high its label floats
// x, z, reach in metres, and the builder: function*(kit, site) which may yield, add(mesh), and set site.tick(time, dt)
function site(x, z, r, make, name, h) { const s = { x, z, r, make, g: null }; s.add = m => { s.g.add(m); return m; }; s.thin = () => s.k2 ||= new Kit(); /* thin: wires and lines too fine to cast a shadow */ sites.push(s); if (name) tall[name] = h; return s; }

export const makers = [centre, towers, parks, babel, grand, civic, culture, campus, service, fair, towns, rising, greens, bridges, wash, safin, palace, real, seen, real2, malls];
export function initLandmarks() { initKit(); for (const f of makers) f(site); return sites; }
function drop(s) { s.g.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); scene.remove(s.g); s.g = s.k = s.k2 = s.job = s.tick = null; s.done = false; const i = busy.indexOf(s); if (i >= 0) busy.splice(i, 1); }
export function stepLandmarks(x, z, R, dt, budget = 3) {
  const t = U.uTime.value;
  for (const s of sites) {
    const d = s.d = Math.hypot(s.x - x, s.z - z) - s.r; if (!s.g) { if (d < R) { s.g = new T.Group(); s.k = new Kit(); s.job = s.make(s.k, s); scene.add(s.g); busy.push(s); } } else if (d > R + 320) drop(s);
    if (s.done && s.tick && d < R) s.tick(t, dt);
  }
  if (busy.length) { busy.sort((a, b) => a.d - b.d); const t0 = performance.now(); do { const s = busy[0]; if (s.job.next().done) { finish(s.k, s.g); if (s.k2) finish(s.k2, s.g, false); s.k = s.k2 = s.job = null; s.done = true; busy.shift(); } } while (busy.length && performance.now() - t0 < budget); world.pending += busy.length; }
}
