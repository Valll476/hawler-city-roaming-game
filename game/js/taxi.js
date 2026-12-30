// Taxi work: people wait at the roadside, name a real place and pay in dinars, more for a quick and gentle ride.
import { city, nearest, outside, route } from './city.js';
import { buildingsNear, insideB } from './world.js';
import { player } from './cars.js';
import { crew } from './people.js';
import { ring } from './marks.js';
import { wild } from './wild.js';

export const taxi = { on: false, ride: null, wait: [], purse: null };
const GOLD = '#ffc52e', GREEN = '#35d07f', MAX = 3, HI = [['سڵاو! بمبە بۆ ئەوێ، تکایە', 'Hello! Take me there, please'], ['تکایە خێرا، دواکەوتووم', 'Quickly please, I am late'], ['بەیانیت باش', 'Good morning'], ['سڵاو، چۆنی؟', 'Hello, how are you?']], BYE = [['دەستت خۆش بێت!', 'Well driven, thank you!'], ['زۆر سوپاس!', 'Thank you very much!'], ['خوات لەگەڵ', 'God be with you']], SLOW = ['هێواش، تکایە!', 'Slowly, please!'];
const pick = a => a[(Math.random() * a.length) | 0], num = n => Math.round(n).toLocaleString('en'), Q = {}, nb = []; let A, folk, places = null, look = 0, bye = null;
export const dinars = n => num(n) + ' dinars', clockOf = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function initTaxi(api, purse) { A = api; taxi.purse = purse; folk = crew(MAX + 1); }
const blocked = (x, z) => { buildingsNear(x, z, 1, nb); return nb.some(b => insideB(b, x, z, .4)); }, ok = e => city.street[e] && city.cls[e] > 1 && city.cls[e] < 7 && !city.hot[e] && !city.lev[e] && e < city.nC;
function somewhere(x, z) { // a real place, a few minutes away
  places ||= [...city.landmarks.map(l => [l, 3]), ...city.pois.filter(l => l.en && l.k !== 10 && l.k !== 12).map(l => [l, l.r < 3 ? 2 : 1])].filter(([l]) => !outside(l.x, l.z));
  for (let t = 0; t < 60; t++) { const [l, w] = pick(places), d = Math.hypot(l.x - x, l.z - z); if (d < 700 || d > 4200 || Math.random() * 3 > w || Math.random() < (d - 1500) / 4000) continue; return l; } return null;
}
function hail(first) { // one more person at the kerb, somewhere round the car and out of its way
  const p = player; for (let t = 0; t < 16; t++) {
    const a = Math.random() * 6.283, r = first ? 45 + Math.random() * 90 : 130 + Math.random() * 330, n = nearest(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 60, ok, Q); if (n.e < 0 || Math.hypot(n.x - p.x, n.z - p.z) < 32 || taxi.wait.some(w => Math.hypot(w.x - n.x, w.z - n.z) < 90)) continue;
    const s = city.one[n.e] || Math.random() < .5 ? 1 : -1, dx = n.dx * s, dz = n.dz * s, w = city.w[n.e], x = n.x - dz * (w + 1), z = n.z + dx * (w + 1); if (blocked(x, z)) continue; const to = somewhere(n.x, n.z); if (!to) continue; const R = route(n.x - dz * w * .5, n.z + dx * w * .5, to.x, to.z); if (!R || R.len < 600 || R.len > 9000) continue; const E = R.pts[R.pts.length - 1]; if (Math.hypot(E[0] - to.x, E[1] - to.z) > 125) continue;
    taxi.wait.push({ x: n.x - dz * Math.max(.4, w - 1.7), z: n.z + dx * Math.max(.4, w - 1.7), y: n.h, len: R.len, fare: Math.round((2000 + R.len * .75) / 250) * 250, to, who: Object.assign(folk.make(), { x, z, y: n.h + .1, h: Math.atan2(dz, -dx) }), t: Math.random() * 9 }); return true;
  } return false;
}
export function duty(on) {
  if (taxi.on === on) return; taxi.on = on; taxi.wait.length = 0; if (on) { look = 0; A.start(); for (let i = 0; i < 6 && !hail(true); i++); const n = taxi.wait.length; A.toast('Taxi work', n ? 'Stop beside somebody who waits in a ring of light' : 'Drive around until somebody waves', 'کاری تاکسی', true); } else { if (taxi.ride) drop('Your passenger got out here'); A.toast('Taxi work is over', `${dinars(taxi.purse.money)} in your pocket`, '', true); } A.changed();
}
function drop(why) { const r = taxi.ride; taxi.ride = null; if (A.S.dest === r.dest) A.clearRoute(); if (r.in) bye = { ...r.who, x: player.x + Math.cos(player.h) * 1.6, z: player.z - Math.sin(player.h) * 1.6, y: player.y + .1, t: 0, vx: Math.cos(player.h), vz: -Math.sin(player.h) }; if (why) A.toast(why, r.in ? 'No fare this time' : '', '', true); look = 1.2; A.changed(); }
export const moved = () => { if (taxi.ride) drop('Your passenger got out'); taxi.wait.length = 0; look = .4; }; // the car has jumped somewhere else
function pay() {
  const r = taxi.ride, P = taxi.purse, late = Math.max(0, r.t - r.time), tip = late ? 0 : Math.round(r.fare * .4 * r.mood / 250) * 250, stars = Math.max(1, Math.round(5 - (1 - r.mood) * 5 - (late > 30 ? 1 : 0))), [ku, en] = r.mood < .45 ? ['سوپاس', 'Thanks. That was a rough ride'] : pick(BYE);
  P.money += r.fare + tip; P.rides++; P.stars += stars; drop(''); A.toast('+' + dinars(r.fare + tip), `${en}\n${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}${tip ? `, ${num(tip)} of it a tip` : ''}`, ku, true, 'cash'); A.till(); A.save();
}
export function stepTaxi(dt) {
  const p = player, L = [], still = Math.abs(p.vf) < 1.3; if (bye) { bye.t += dt; const k = Math.max(0, 1 - bye.t / 3); bye.x += bye.vx * dt * 1.3 * (k > 0 ? 1 : 0); bye.z += bye.vz * dt * 1.3 * (k > 0 ? 1 : 0); bye.h = Math.atan2(bye.vx, bye.vz); bye.ph += dt * 7; bye.amp = k > 0 ? 1 : 0; if (bye.t > 5) bye = null; else L.push(bye); }
  if (taxi.on && A.S.mode === 'drive') {
    const r = taxi.ride; if (r) {
      if (!r.in) { const o = r.who, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), k = Math.max(3.2, d * .6); if (d > 18) { drop('They stayed at the roadside'); } else { o.x += dx / d * dt * k; o.z += dz / d * dt * k; o.h = Math.atan2(dx, dz); o.ph += dt * 9; o.amp = 1.1; if (d < 1.5) { r.in = true; const [ku, en] = r.hi; A.toast(r.to.en, en, ku, true); A.beep(); } else L.push(o); } }
      else { r.t += dt; r.mood = Math.min(1, r.mood + dt * .003); if (p.bumped > 2.6) { const was = r.mood; r.mood = Math.max(0, r.mood - .03 - Math.min(.17, p.bumped * .011)); if (was - r.mood > .04 && r.t - (r.said || -9) > 6) { r.said = r.t; A.toast(SLOW[1], '', SLOW[0], true); } }
        const e = r.end, d = Math.min(Math.hypot(p.x - e[0], p.z - e[1]), Math.hypot(p.x - r.to.x, p.z - r.to.z)); if (Math.abs(e[2] - p.y) < 8 && Math.hypot(e[0] - p.x, e[1] - p.z) < 700) ring(e[0], e[2], e[1], 7, 9, GREEN); if (d < 15 && still) pay(); else if (A.S.dest !== r.dest) drop('Your passenger got out'); }
    } else {
      for (let i = taxi.wait.length - 1; i >= 0; i--) { const w = taxi.wait[i], d = Math.hypot(w.x - p.x, w.z - p.z); if (d > 760) { taxi.wait.splice(i, 1); continue; } w.d = d; w.t += dt; const o = w.who; o.h = Math.atan2(p.x - o.x, p.z - o.z); o.ph = Math.sin(w.t * 5) * 1.2; o.amp = d < 90 ? .8 : .3; L.push({ ...o, y: o.y + (d < 90 ? Math.abs(Math.sin(w.t * 4.2)) * .13 : 0) }); ring(w.x, w.y, w.z, 6, 7, GOLD); if (d < 8 && still && Math.abs(w.y - p.y) < 3) board(w); }
      if ((look -= dt) < 0) { look = 1.1; if (taxi.wait.length < MAX && !(wild.on && outside(p.x, p.z) > 0)) hail(!taxi.wait.length && Math.random() < .5); }
    }
  }
  p.bumped = 0; folk.show(L);
}
function board(w) {
  const dest = { x: w.to.x, z: w.to.z, en: w.to.en, ku: w.to.ku, job: true, text: left => [A.dist(left), r.in ? r.t < r.time ? `${dinars(r.fare)}, tip for ${clockOf(r.time - r.t)} more` : `${dinars(r.fare)}, no tip now` : 'Getting in'] }, r = taxi.ride = { ...w, dest, in: false, t: 0, mood: 1, time: 18 + w.len / 10.5, hi: new Date(Date.now() + 108e5).getUTCHours() < 11 && Math.random() < .4 ? HI[2] : pick([HI[0], HI[1], HI[3]]) };
  taxi.wait.length = 0; if (!A.navigate(dest)) { taxi.ride = null; return; } const P = A.S.route.pts; r.end = P[P.length - 1]; A.changed();
}
// what stands over people and at the way out, for the name tags and the maps
export const taxiTags = () => !taxi.on ? [] : taxi.ride ? [] : taxi.wait.filter(w => w.d < 260).map(w => [{ x: w.who.x, y: w.y, z: w.who.z }, `${w.to.en}  ${num(w.fare)}`, -1, GOLD]);
export const taxiMarks = () => !taxi.on || taxi.ride ? [] : taxi.wait.map(w => [w.x, w.z, GOLD]);
export const taxiLine = () => { const P = taxi.purse; return !P.rides ? 'People at the roadside tell you where they want to go. A quick, gentle ride earns a tip.' : `${P.rides} ${P.rides === 1 ? 'ride' : 'rides'}, ${(P.stars / P.rides).toFixed(1)} stars`; };
