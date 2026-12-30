// What there is to do: taxi work, races, and a garage where the dinars go. All of it stays on this device.
import { initTaxi, stepTaxi, taxi, duty, moved, dinars, taxiTags, taxiMarks, taxiLine } from './taxi.js';
import { initRace, stepRace, race, start, stop, back, join, raceTags, COURSES, MEDAL, medalOf, time } from './race.js';
import { initMarks, flushMarks } from './marks.js';
import { player, guests, GILT } from './cars.js';

export const purse = { money: 0, rides: 0, stars: 0, own: [], on: [], best: {} };
const GOODS = [ // bit: what the others see and hear of it
  { id: 'horn', en: 'Wedding horn', ku: 'هۆڕنی زەماوەند', say: 'A tune instead of a beep', cost: 12000, bit: 4 },
  { id: 'flag', en: 'Kurdistan flag', ku: 'ئاڵای کوردستان', say: 'Flies on the back of your car', cost: 20000, bit: 1 },
  { id: 'glow', en: 'Lights under the car', ku: 'ڕووناکی ژێر ئۆتۆمبێل', say: 'They shine after dark, in your colour', cost: 35000, bit: 2 },
  { id: 'gold', en: 'Golden paint', ku: 'بۆیەی زێڕین', say: 'You choose it under Your car', cost: 60000 }
];
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, ku = x => Object.assign(el('em', '', x), { lang: 'ckb' }); let A;
export const has = id => purse.own.includes(id), wears = id => has(id) && purse.on.includes(id);
export function initPlay(api, old) {
  A = api; if (old && typeof old === 'object') { for (const k of ['money', 'rides', 'stars']) if (Number.isFinite(old[k])) purse[k] = Math.max(0, Math.round(old[k])); for (const k of ['own', 'on']) if (Array.isArray(old[k])) purse[k] = old[k].filter(i => GOODS.some(g => g.id === i)); if (old.best) for (const c of COURSES) if (old.best[c.id] > 20000) purse.best[c.id] = old.best[c.id]; }
  A.halt = () => { if (taxi.on) { A.hush = true; duty(false); A.hush = false; } }; A.changed = () => { A.dressed(); if (!$('plays').hidden) paint(); }; initMarks(); initTaxi(A, purse); initRace(A, purse); wear();
  $('plays').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const [what, k] = b.dataset.do.split(':'); if (what === 'taxi') { const on = !taxi.on; if (on && race.on) stop(true); show(false); duty(on); } else if (what === 'run' || what === 'ask') { show(false); start(COURSES[k], what === 'ask' ? { ask: true } : null); } else if (what === 'join') { const a = race.asks.find(a => a.key === +k); show(false); if (a) join(a); } else if (what === 'buy') buy(GOODS[k]); else if (what === 'wear') { const g = GOODS[k]; if (purse.on.includes(g.id)) purse.on = purse.on.filter(i => i !== g.id); else purse.on.push(g.id); wear(); A.save(); paint(); } });
}
function wear() { player.extra = GOODS.reduce((n, g) => n | (g.bit && wears(g.id) ? g.bit : 0), 0); A.dressed(); }
function buy(g) { if (has(g.id) || purse.money < g.cost) return; purse.money -= g.cost; purse.own.push(g.id); purse.on.push(g.id); A.till(); wear(); if (g.id === 'gold') A.gild(GILT); if (g.id === 'horn') A.tune(); A.save(); paint(); }
export function show(on = $('plays').hidden) { $('plays').hidden = !on; if (on) paint(); }
const btn = (x, what, c = '', off) => { const b = el('button', c, x); b.type = 'button'; b.dataset.do = what; b.disabled = !!off; return b; };
function paint() {
  const at = $('plays').scrollTop, box = $('playList'), L = []; $('money').textContent = dinars(purse.money);
  for (const a of race.asks) { const r = el('div', 'job ask'), t = el('div'); t.append(el('b', '', `${a.name} starts a race`), el('small', '', a.c.en)); r.append(t, btn('Join', 'join:' + a.key, 'red')); L.push(r); }
  { const r = el('div', 'job'), t = el('div'), b = el('b', '', 'Taxi work'); b.append(ku('تاکسی')); t.append(b, el('small', '', taxiLine())); r.append(t, btn(taxi.on ? 'Stop' : 'Start', 'taxi', taxi.on ? '' : 'red')); L.push(r); }
  L.push(el('h3', '', guests.length ? 'Races, alone or with your friends' : 'Races against your own best time')); COURSES.forEach((c, i) => { const r = el('div', 'job'), t = el('div'), b = el('b', '', c.en), best = purse.best[c.id], m = best ? medalOf(c, best) : -1, s = el('small', '', best ? `Best ${time(best, 1)}${m !== 0 ? `, ${MEDAL[m < 0 ? 2 : m - 1][0].toLowerCase()} is ${time(c.medal[m < 0 ? 2 : m - 1] * 1000, 0)}` : ''}` : c.sub); b.append(ku(c.ku)); if (m >= 0) { const d = el('i', 'medal'); d.style.background = MEDAL[m][1]; d.title = MEDAL[m][0]; b.prepend(d); } t.append(b, s); const q = el('div', 'go2'); q.append(btn('Race', 'run:' + i)); if (guests.length) q.append(btn('With friends', 'ask:' + i)); r.append(t, q); L.push(r); });
  L.push(el('h3', '', 'Garage')); GOODS.forEach((g, i) => { const r = el('div', 'job'), t = el('div'), b = el('b', '', g.en); b.append(ku(g.ku)); t.append(b, el('small', '', g.say)); r.append(t, has(g.id) ? g.bit ? btn(wears(g.id) ? 'On' : 'Off', 'wear:' + i, wears(g.id) ? 'on' : '') : el('span', 'mine', 'Yours') : btn(`${g.cost.toLocaleString('en')}`, 'buy:' + i, 'price', purse.money < g.cost)); L.push(r); });
  box.replaceChildren(...L); $('plays').scrollTop = at;
}
export const stepPlay = dt => { stepTaxi(dt); stepRace(dt); }, drawPlay = flushMarks, jumped = () => { stop(true); moved(); }, tags = () => [...taxiTags(), ...raceTags()], marks = taxiMarks, putBack = back, holds = () => race.hold;
export { taxi, race, COURSES, start as startRace, stop as stopRace, duty };
