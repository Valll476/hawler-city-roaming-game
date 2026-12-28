// Live driving on the public page, three people at a time, with no server of our own. The free PeerJS meeting service lets only one browser hold a name, so three names are the three places and a fourth player cannot get in. Those who wait hold numbered names in a line, and only the first in line may take a place. Once players have met, their browsers talk straight to each other.
const SEATS = 3, LINE = 40, KEYS = ['name', 'look', 'drive', 'say', 'hit'], now = () => performance.now(), wait = ms => new Promise(r => setTimeout(r, ms));
const ROOM = 'hawler-drive-1' + (/^#[a-z0-9]{1,16}$/i.test(location.hash) ? '-' + location.hash.slice(1).toLowerCase() : ''), seatName = n => `${ROOM}-p${n}`, lineName = n => `${ROOM}-w${n}`; // a word after # in the address is a game of its own
const numberOf = (id, k) => { const m = String(id).match(/-([pw])(\d{1,2})$/); return m && m[1] === k && id === `${ROOM}-${k}${+m[2]}` ? +m[2] : 0; };
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

export async function webRoom() {
  if (!window.RTCPeerConnection) return null; if (/^(localhost|127\.|\[)/.test(location.hostname) && !window.__net && !/[?&]live\b/.test(location.search)) return null; // a copy on your own computer plays alone, so it never takes a place from the players on the web; ?live joins them
  if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = no; document.head.append(s); });
  const uid = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''), ice = window.peerjs?.util?.defaultConfig, opt = { debug: 0, ...(ice ? { config: { ...ice, iceServers: [...ice.iceServers, { urls: 'stun:stun.cloudflare.com:3478' }] } } : {}), ...(window.__net || {}) }; // tests bring a meeting service of their own
  const R = { place: null, waiting: 0, change: () => { } }, links = new Map(), calls = new Map(), folk = new Map(), watchers = new Map(), due = {}, tries = {};
  let P = null, seat = 0, spot = 0, gen = 0, seq = 0, mine = {}, eye = null, roster = [], blind = new Set(), free = new Set(), own = 0, dead = 0, shown = '', shownAt = 0, lookAt = 0, again = 0, back = 1500, grabbing = false, heard = false, vain = 0, hid = 0, looks = 0, asking = false, seen = '', poke = () => { }, told = '', toldAt = 0, beat = 0;
  const say = (c, m) => { try { if (c.open) c.send(m); } catch { } }, close = c => { try { c.close(); } catch { } }, kill = p => { try { p?.destroy(); } catch { } };

  // ---- names at the meeting service
  const claim = name => new Promise((ok, no) => { // the name is ours (a Peer), or somebody else has it (null)
    const p = new window.Peer(name, opt); let done = false; const end = (f, v) => { if (done) return; done = true; clearTimeout(t); if (!v || f === no) kill(p); const was = dead; dead = f === no ? dead + 1 : 0; if (!was !== !dead) setTimeout(R.change); f(v); }, t = setTimeout(() => end(no, new Error('slow')), 9000);
    p.on('open', () => end(ok, p)); p.on('error', e => e.type === 'unavailable-id' ? end(ok, null) : end(no, e));
  });
  function use(p) { // from here on this name is how others reach us
    const old = P; P = p; back = 1500; for (const k of calls.values()) close(k.c); calls.clear(); if (eye) { const e = eye; eye = null; close(e); } if (old) kill(old); if (!p) return;
    p.on('connection', c => { if (p !== P) return close(c); const n = numberOf(c.peer, 'p'); if (R.place !== 0 || n === seat) c.on('open', () => close(c)); else if (n) join(n, c, false); else if (watchers.size < 12) guest(c, numberOf(c.peer, 'w')); else close(c); });
    p.on('open', () => { back = 1500; });
    p.on('error', e => { if (p !== P) return; if (e.type === 'unavailable-id') return lose(); if (e.type !== 'peer-unavailable') return; const n = numberOf(String(e.message).split(' ').pop(), 'p'), k = calls.get(n); if (!k) return; calls.delete(n); close(k.c); due[n] = Infinity; blind.delete(n); free.add(n); if (R.place !== 0) roster = roster.filter(r => r[0] !== n); R.change(); if (R.place !== 0) poke(); });
  }
  function call(n) { // ring a place: a driver there answers, an empty one is reported empty
    if (!P || P.disconnected || P.destroyed || calls.has(n) || links.get(n)?.open) return; const c = P.connect(seatName(n), { serialization: 'json', reliable: false }); if (!c) return; calls.set(n, { c, t: now() }); R.place === 0 ? join(n, c, true) : look(n, c);
  }

  // ---- looking on from outside: who is driving
  function look(n, c) {
    c.on('open', () => { calls.delete(n); free.delete(n); if (eye?.open || R.place === 0) return close(c); eye = c; vain = 0; for (const [m, k] of calls) if (k.c !== c) { calls.delete(m); close(k.c); } });
    c.on('data', m => { if (c !== eye || !Array.isArray(m)) return; if (m[0] === 'r' && Array.isArray(m[1])) { roster = m[1].filter(r => Array.isArray(r) && r[0] >= 1 && r[0] <= SEATS).slice(0, SEATS).map(r => [r[0] | 0, text(r[1], 16), /^#[0-9a-f]{6}$/i.test(r[2]) ? r[2] : '#c22231']); blind.clear(); heard = true; R.change(); const k = JSON.stringify([m[1], m[2]]); if (roster.length < SEATS || k !== seen) poke(); seen = k; } else if (m[0] === 'w' && Array.isArray(m[1]) && R.place > 0) film(m[1]); else if (m[0] === 'x') { roster = roster.filter(r => r[0] !== n); R.change(); close(c); } });
    const end = () => { if (calls.get(n)?.c === c) calls.delete(n); if (eye !== c) return; eye = null; heard = false; free.clear(); if (R.place !== 0) folk.clear(); lookAt = now() + 400; poke(); }; c.on('close', end); c.on('error', end);
  }
  function film(L) { // those who wait watch the others drive
    const on = new Set(); for (const r of L.slice(0, SEATS)) { if (!Array.isArray(r) || typeof r[0] !== 'string' || r[0].length > 20 || !r[2] || typeof r[2] !== 'object') continue; on.add(r[0]); folk.set(r[0], { seat: r[1] | 0, at: {}, pr: r[2], near: [], wait: 0, heard: now(), q: { peer: r[0], presence: r[2], sameTab: false, isMe: false, kind: 'viewer', guest: false } }); } for (const id of [...folk.keys()]) if (!on.has(id)) folk.delete(id);
  }
  setInterval(() => { if (R.place !== 0 || !own) return; const pub = ({ name, look, drive, say }) => ({ name, look, drive, say }), m = ['w', [[uid, seat, pub(mine)], ...[...folk].map(([id, e]) => [id, e.seat, pub(e.pr)])]], k = JSON.stringify(m); if (k === shown && now() - shownAt < 3000) return; shown = k; shownAt = now(); for (const [c, w] of watchers) if (w) say(c, m); }, 230);
  function guest(c, w) { c.on('open', () => { watchers.set(c, w); say(c, ['r', names(), R.waiting]); shown = ''; count(); }); const end = () => { if (watchers.delete(c)) count(); }; c.on('close', end); c.on('error', end); }
  function count() { const w = new Set([...watchers.values()].filter(Boolean)).size; if (w !== own) { own = w; spread(all()); } let n = own; for (const e of folk.values()) n += e.wait; if (n !== R.waiting) { R.waiting = n; R.change(); } } // each of those who wait looks on at one driver; the drivers add up
  const names = () => [[seat, text(mine.name, 16), text(mine.look?.[1], 7)], ...[...folk.values()].map(e => [e.seat, text(e.pr.name, 16), text(e.pr.look?.[1], 7)])].sort((a, b) => a[0] - b[0]);

  // ---- drivers among themselves
  function join(n, c, out) {
    c.out = out; const caller = k => k.out ? seat : n;
    c.on('open', () => { if (calls.get(n)?.c === c) calls.delete(n); if (R.place !== 0) return close(c); const o = links.get(n); c.born = now(); if (o && o !== c && o.open && c.born - o.born < 8000 && caller(o) < caller(c)) return close(c); links.set(n, c); if (o && o !== c) close(o); tries[n] = 0; blind.delete(n); say(c, all()); told = ''; }); // two calls crossed: both sides keep the same one; much later it is somebody new in that place
    c.on('data', m => { if (links.get(n) === c) hear(m, n); }); const end = () => { if (calls.get(n)?.c === c) { calls.delete(n); tries[n] = (tries[n] || 0) + 1; due[n] = now() + 4000 * tries[n]; } if (links.get(n) === c) { links.delete(n); due[n] = now() + (seat > n ? 1000 : 3500); } }; c.on('close', end); c.on('error', end);
  }
  const near = () => [...links].filter(([, c]) => c.open).map(([n]) => n), all = () => ['a', uid, seat, seq, mine, near(), 0, own], spread = m => { for (const c of links.values()) say(c, m); };
  function hear(m, n) { // every message is checked; a direct one may only speak for its own place
    if (!Array.isArray(m) || R.place !== 0) return; const [k, id, s, q, pr, near, passed, w] = m; if (typeof id !== 'string' || id.length > 20 || id === uid) return;
    if (k === 'x') { if (folk.get(id)?.seat === n || passed) { folk.delete(id); if (!passed) for (const [x, c] of links) if (x !== n) say(c, ['x', id, 0, 0, 0, 0, 1]); } return; }
    if ((k !== 'p' && k !== 'a') || !(s >= 1 && s <= SEATS) || s === seat || typeof q !== 'number' || !pr || typeof pr !== 'object' || (passed ? links.get(s)?.open : s !== n)) return;
    let e = folk.get(id); if (e && e.seat !== s) e = null; if (!e) { for (const [i, o] of folk) if (o.seat === s) folk.delete(i); folk.set(id, e = { seat: s, at: {}, pr: {}, near: [], q: null, wait: 0 }); } e.heard = now(); if (k === 'a' && w >= 0 && w < 99 && w !== e.wait) { e.wait = w | 0; setTimeout(count); } if (!passed && Array.isArray(near)) e.near = near.slice(0, SEATS);
    for (const key of KEYS) if ((k === 'a' || key in pr) && !(e.at[key] > q)) { e.at[key] = q; if (pr[key] == null) delete e.pr[key]; else e.pr[key] = pr[key]; } e.q = { peer: id, presence: { ...e.pr }, sameTab: false, isMe: false, kind: 'viewer', guest: false };
    if (!passed) for (const [x, c] of links) if (x !== n && !e.near.includes(x)) say(c, [k, id, s, q, pr, 0, 1, w]); // two players whose devices cannot reach each other hear of each other through the third
  }

  // ---- taking a place, waiting, leaving
  async function grab(g) { // only for the first in line
    if (grabbing) return false; grabbing = true; try { const full = new Set(eye?.open ? roster.map(r => r[0]) : []); if (full.size >= SEATS) return false; for (const s of [1, 2, 3].sort((a, b) => full.has(a) - full.has(b))) { const p = await claim(seatName(s)); if (g !== gen) { kill(p); return false; } if (p) { seat = s; spot = 0; links.clear(); folk.clear(); watchers.clear(); blind.clear(); R.waiting = own = 0; R.place = 0; use(p); for (let n = 1; n <= SEATS; n++) { due[n] = 0; tries[n] = 0; } step(); R.change(); return true; } } } catch { } finally { grabbing = false; } return false;
  }
  async function climb(g) { // move up as those ahead get in
    let quick = 8; while (g === gen && R.place > 0) {
      if (spot > 1) { await Promise.race([new Promise(r => { poke = r; }), wait(quick-- > 0 ? 600 : 3000 + Math.random() * 2000)]); poke = () => { }; await wait(200); if (g !== gen) return; let p = null; try { p = await claim(lineName(spot - 1)); } catch { } if (g !== gen) return kill(p); if (!p) continue; spot--; use(p); lookAt = 0; if (spot === 1 && await grab(g)) return; if (g !== gen) return; R.place = spot; R.change(); step(); }
      else { await Promise.race([new Promise(r => { poke = r; }), wait(9000)]); poke = () => { }; await wait(60); if (g !== gen || await grab(g)) return; }
    }
  }
  R.enter = async () => {
    if (R.place !== null) return; const g = ++gen; R.place = -1; vain = 0; R.change();
    try { for (let n = 1; n <= LINE; n++) { const p = await claim(lineName(n)); if (g !== gen) return kill(p); if (!p) continue; spot = n; use(p); lookAt = 0; if (n === 1 && await grab(g)) return; if (g !== gen) return; R.place = n; R.change(); lookAt = 0; step(); climb(g); return; } } catch { } if (g !== gen) return; R.place = null; R.change();
  };
  function clear() { gen++; seat = spot = 0; mine.drive = undefined; links.clear(); folk.clear(); watchers.clear(); R.waiting = own = 0; R.place = null; roster = []; heard = false; free.clear(); lookAt = now() + 800; }
  R.leave = quick => { if (R.place === null) return; if (R.place === 0) { spread(['x', uid]); for (const c of watchers.keys()) say(c, ['x']); } const old = P; P = null; clear(); if (quick) kill(old); else setTimeout(() => kill(old), 150); R.change(); };
  function lose() { const was = R.place; use(null); clear(); R.change(); if (was !== null) R.enter(); } // somebody else holds our name now: we were gone too long, so back to the line

  function step() { // once a second
    const t = now(); if (P && P.disconnected && !P.destroyed && t > again) { again = t + (back = Math.min(20000, back * 1.6)); try { P.reconnect(); } catch { } }
    for (const [n, k] of calls) if (!k.c.open && t - k.t > (R.place === 0 ? 13000 : 7000)) { calls.delete(n); close(k.c); tries[n] = (tries[n] || 0) + 1; due[n] = t + Math.min(40000, 5000 * tries[n]); blind.add(n); free.delete(n); vain++; R.change(); }
    if (document.hidden && R.place === null && P) { if (++hid > 20) { use(null); roster = []; heard = false; free.clear(); blind.clear(); } } else hid = 0;
    if (R.place === 0) {
      for (const e of folk.values()) for (const n of e.near) if (n !== seat && due[n] === Infinity) due[n] = t + 2500; for (let n = 1; n <= SEATS; n++) if (n !== seat && !links.get(n)?.open && t >= due[n]) call(n);
      if (t - beat > 1900) { beat = t; spread(all()); } for (const [id, e] of folk) if (t - e.heard > (links.get(e.seat)?.open ? 100000 : 9000)) folk.delete(id); count();
      const r = names(), k = JSON.stringify(r) + R.waiting; if (k !== told || t - toldAt > 6000) { if (k !== told) R.change(); told = k; toldAt = t; for (const c of watchers.keys()) say(c, ['r', r, R.waiting]); }
    } else if (!document.hidden && !eye?.open && !calls.size && t > lookAt) { lookAt = t + (R.place > 0 || looks++ < 12 ? 5000 : 15000) * (1 + Math.min(3, vain / 3)); if (P?.destroyed) P = null; if (!P) { if (R.place === null && !asking) { asking = true; claim(`${ROOM}-${uid}${gen}`).then(p => { asking = false; if (R.place === null && !P && p) { use(p); lookAt = 0; step(); } else kill(p); }, () => { asking = false; }); } } else for (let n = 1; n <= SEATS; n++) { due[n] = 0; call(n); } }
  }
  setInterval(step, 1000); setTimeout(step, 50); document.addEventListener('visibilitychange', () => { if (!document.hidden) { again = lookAt = looks = 0; back = 1500; step(); } }); addEventListener('pagehide', () => R.leave(true)); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const self = { peer: uid, get presence() { return mine; }, sameTab: true, isMe: true, kind: 'viewer', guest: false };
  R.presence = async patch => { for (const k in patch) if (patch[k] == null) delete mine[k]; else mine[k] = patch[k]; mine = { ...mine }; seq++; if (R.place === 0) spread(['p', uid, seat, seq, patch, near()]); };
  R.peers = () => [self, ...[...folk.values()].filter(e => e.q).map(e => e.q)]; R.connected = () => R.place === 0 || !!(P && P.open && !P.disconnected); R.drivers = () => R.place === 0 ? names() : roster.length >= blind.size ? roster : [...blind].sort().map(n => [n, '', '#8fa6c4']); R.known = () => R.place === 0 || heard || free.size + blind.size >= SEATS; R.blind = () => R.place === 0 ? [...blind].filter(n => n !== seat && ![...folk.values()].some(e => e.seat === n)).length : 0; R.dead = () => R.place !== 0 && dead > 0; R.web = true; R.debug = () => ({ seat, spot, place: R.place, links: near(), folk: [...folk.values()].map(e => e.seat), waiting: R.waiting, roster, calls: [...calls.keys()], id: P?.id });
  return R;
}
// the address to send to others: the front page, with the name of the group if there is one
export const address = () => location.origin + location.pathname.replace(/(game\/)?(index\.html)?$/, '') + (ROOM.includes('-', 14) ? location.hash : '');
