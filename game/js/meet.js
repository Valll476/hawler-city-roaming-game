// Live driving on the public page, with no server of our own. Every player sends small messages to free public message services (MQTT brokers) and hears the others there. Two phones on mobile data often cannot reach each other directly; through a service in the middle they always can.
// Four services are used side by side, so one that two players both reach is enough. Everybody tells all of them who they are every few seconds; where the car is goes only through the quickest one on which the others are heard.
const SERVICES = [['HiveMQ', 'wss://broker.hivemq.com:8884/mqtt'], ['EMQX', 'wss://broker.emqx.io:8084/mqtt'], ['Eclipse', 'wss://mqtt.eclipseprojects.io:443/mqtt'], ['shiftr.io', 'wss://public.cloud.shiftr.io:443/', 'public', 'public']];
const KEYS = ['name', 'look', 'ask', 'in', 'drive', 'say', 'hit'], HELLO = 4000, GONE = 11000, now = () => performance.now();
const GROUP = /^#[a-z0-9]{1,16}$/i.test(location.hash), CITY = 'hawler-drive/2/' + (GROUP ? 'g-' + location.hash.slice(1).toLowerCase() : 'all'); // a word after # in the address is a city of its own

// ---- one service. MQTT 3.1.1, only the little that is needed: say who we are, listen to one topic, send, stay awake
const enc = new TextEncoder(), dec = new TextDecoder(), str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, ...parts) { const n = parts.reduce((a, p) => a + p.length, 0), H = [head]; let r = n; do { H.push(r > 127 ? r % 128 | 128 : r); r >>= 7; } while (r); const out = new Uint8Array(H.length + n); out.set(H); let i = H.length; for (const p of parts) { out.set(p, i); i += p.length; } return out; }

function service([name, url, user, pass], n, uid, got, change) { // it counts as up only once our own words really come back to us
  const L = { name, up: false, since: 0, ms: 0, failed: false, due: 0, told: -1e9 }, topic = str(`${CITY}/${uid}`); let ws = null, ready = false, buf = new Uint8Array(0), began = 0, sent = 0, pinged = 0, out = 0, outAt = 0, back = 1200, next = 0, woke = 0;
  const put = b => { try { if (ws?.readyState === 1) { ws.send(b); sent = now(); } } catch { } };
  L.say = m => { if (!ready) return; if (!out) { out = m[1]; outAt = now(); } put(packet(0x30, topic, enc.encode(JSON.stringify(m)))); }; L.full = () => (ws?.bufferedAmount || 0) > 6000; L.lag = () => out ? now() - outAt : 0;
  L.own = m => { if (!out || !(m[1] >= out)) return; const d = now() - outAt; L.ms = Math.round(L.up ? L.ms * .7 + d * .3 : d); out = 0; if (!L.up) { L.up = true; L.failed = false; L.since = now(); change(L); } };
  function open() {
    began = now(); ready = false; pinged = out = 0; buf = new Uint8Array(0); let w; try { w = ws = new WebSocket(url, 'mqtt'); } catch { return fail(); } w.binaryType = 'arraybuffer'; w.onclose = w.onerror = () => { if (w === ws) fail(); };
    w.onopen = () => { if (w === ws) put(packet(0x10, str('MQTT'), [4, user ? 0xc6 : 6, 0, 40], str('hd' + uid + n), topic, str('["w"]'), ...(user ? [str(user), str(pass)] : []))); }; // should this connection break, the service itself tells the others: ["w"]
    w.onmessage = e => { if (w !== ws) return; const M = []; try { read(new Uint8Array(e.data), M); } catch { fail(); } for (const [id, txt] of M) got(L, id, txt); };
  }
  function read(b, M) {
    if (buf.length) { const j = new Uint8Array(buf.length + b.length); j.set(buf); j.set(b, buf.length); b = j; }
    for (; ;) { // whole packets only, the rest waits for more
      let i = 1, len = 0, d = 128; while (d & 128 && i < 5 && i < b.length) { d = b[i]; len += (d & 127) * 128 ** (i - 1); i++; } if (d & 128) { if (i === 5) throw 0; break; } if (len > 1e6) throw 0; if (b.length < i + len) break;
      const kind = b[0] >> 4, q = b[0] & 6 ? 2 : 0, m = b.subarray(i, i + len); b = b.subarray(i + len);
      if (kind === 2) { if (m[1]) { back = 60000; throw 0; } put(packet(0x82, [0, 1], str(CITY + '/+'), [0])); }
      else if (kind === 9) { if (m[2] > 2) { back = 60000; throw 0; } ready = true; L.say(['q', 1]); } // who is there?
      else if (kind === 13) pinged = 0;
      else if (kind === 3 && len < 1600) { const t = m[0] << 8 | m[1]; M.push([dec.decode(m.subarray(2, 2 + t)).slice(CITY.length + 1), dec.decode(m.subarray(2 + t + q))]); }
    }
    buf = b.slice();
  }
  const shut = () => { const w = ws; ws = null; L.up = ready = false; pinged = out = 0; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { } } };
  function fail() { const was = L.up, t = now(); shut(); L.failed = true; if (was && t - L.since > 30000) back = 1200; next = t + (woke ? 200 : back * (.7 + Math.random() * .6)); if (woke) woke = 0; else back = Math.min(60000, back * 1.8); if (was) change(L); } // try again, each time a little later
  L.step = t => {
    if (!ws) { if (t >= next) open(); } else if (!L.up) { if (t - began > 12000) fail(); }
    else if (out && t - outAt > (woke && t - woke < 9000 ? 4500 : 7000) || pinged && t - pinged > 9000) fail(); else if (!pinged && t - sent > 15000) { pinged = t; put(packet(0xc0)); } // our words stopped coming back
  };
  L.wake = () => { if (L.up) { woke = now(); L.say(['q', 1]); } else if (!ws) { back = 1200; next = 0; L.step(now()); } }; L.rest = () => { const was = L.up; put(packet(0xe0)); shut(); next = Infinity; if (was) change(L); };
  open(); return L;
}

// ---- everybody hears everybody, the same kind of room as inside Claude, so friends.js gives out the three places the same way in both
export async function webRoom() {
  if (!window.WebSocket) return null; if (/^(localhost|127\.|\[)/.test(location.hostname) && !window.__net && !/[?&]live\b/.test(location.search)) return null; // a copy on your own computer plays alone, so it never takes a place from the players on the web; ?live joins them
  const uid = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''), folk = new Map(), gone = new Map(), R = { web: true, change: () => { } };
  let mine = {}, seq = 1, helloAt = 0, last = now(), wall = Date.now(), echo = 0, first = 0, down = now(), lapsed = 0, mute = false, soon = 0, best = [], bestAt = -1e9, idle = 0;
  const on = () => mine.ask != null && !lapsed && !mute, full = () => ['h', seq, mine], up = () => lines.some(L => L.up), news = () => { if (!soon) soon = setTimeout(() => { soon = 0; R.change(); }); };
  function got(L, id, txt) { // this comes from other people's devices, so nothing in it is trusted; friends.js checks the numbers and names
    const t = now(); awake(t); let m; try { m = JSON.parse(txt); } catch { return; } if (!Array.isArray(m)) return; const [k, q, pr] = m; if (id === uid) { if (k !== 'w') { echo = t; L.own(m); } return; } if (!/^[0-9a-f]{16}$/.test(id)) return; let e = folk.get(id);
    if (k === 'q') return answer(L, t); if (k === 'w') { if (e && e.via.delete(L) && !e.via.size) e.heard = Math.min(e.heard, t - GONE + 3000); return; } // the last line to somebody broke: three seconds to come back, as when a phone changes from Wi-Fi to mobile data
    if (!(q > 0 && q < 1e9)) return; if (k === 'x') { if (gone.size > 200) gone.clear(); gone.set(id, [q, t]); if (folk.delete(id)) news(); return; }
    const x = gone.get(id); if ((k !== 'h' && k !== 'p') || !pr || typeof pr !== 'object' || (x && q <= x[0] && t - x[1] < 20000)) return; if (!e) { if (folk.size > 60) return; folk.set(id, e = { via: new Map(), at: {}, pr: {}, stand: '' }); }
    e.via.set(L, t); e.heard = t; for (const key of KEYS) if ((k === 'h' || key in pr) && !(e.at[key] > q)) { e.at[key] = q; if (pr[key] == null) delete e.pr[key]; else e.pr[key] = pr[key]; } // the same words come by several services, and not always in order
    e.q = { peer: id, presence: { ...e.pr }, sameTab: false, isMe: false, kind: 'viewer', guest: false }; const s = JSON.stringify([e.pr.ask, e.pr.in, e.pr.name, e.pr.look]); if (s !== e.stand) { e.stand = s; news(); } if (on() && t - helloAt > HELLO + 1500) hello(); // a page in the background has slow clocks, but it still hears
  }
  function answer(L, t) { if (!on() || L.due) return; const go = () => { L.due = 0; L.told = now(); if (on()) L.say(full()); }, rest = L.told + 500 - t; if (document.hidden && rest < 0) go(); else L.due = setTimeout(go, Math.max(20 + Math.random() * 180, rest)); }
  // the first service to answer after a time without any: the others will be back too, and so will the people we knew
  function change(L) { const t = now(); bestAt = -1e9; if (L.up) { if (!lines.some(l => l.up && l !== L)) { first = t; for (const e of folk.values()) e.heard = t; for (const l of lines) if (l !== L) l.wake(); } if (on()) L.say(full()); } else { for (const e of folk.values()) e.via.delete(L); if (!up()) down = t; } news(); }
  const lines = (window.__net || SERVICES).map((s, n) => service(s, n, uid, got, change)); // tests bring services of their own
  function hello() { helloAt = now(); for (const L of lines) L.say(full()); }
  function awake(t) { const w = Date.now(), nap = t - last > 9000 || w - wall > 9000; wall = w; if (nap) { // the wall clock too: on an iPhone the other one stands still while the screen is locked
    if (on()) lapsed = 1; // from here on nothing is said until seats.js has asked for a place again
    folk.clear(); last = t; for (const L of lines) L.wake(); } last = t; } // this page slept, a phone in a pocket: listen again before doing anything
  function quick() { // the quickest service for each of the others, usually one for all
    const t = now(); if (t - bestAt < 500) return best; bestAt = t; const S = new Set(); for (const e of folk.values()) { let b = null, c = 0; for (const [L, s] of e.via) { if (!L.up || t - s > 9000) continue; const k = L.ms + Math.max(0, L.lag() - 2 * L.ms - 300) + (best.includes(L) ? 0 : 40); if (!b || k < c) { b = L; c = k; } } if (b) S.add(b); } return best = [...S];
  }
  function step() {
    const t = now(); awake(t); for (const L of lines) L.step(t); for (const [id, e] of folk) { for (const [L, s] of e.via) if (t - s > GONE) e.via.delete(L); if (up() && t - e.heard > GONE) { folk.delete(id); news(); } }
    if (on()) { if (t - helloAt > HELLO - 500) hello(); if (t - echo > 9500) lapsed = 2; } // the others have not heard us for so long that our place is gone
    if (document.hidden && !on()) { if (++idle === 60) for (const L of lines) L.rest(); } else idle = 0;
  }
  const calm = () => { const t = now(); return lines.some(L => L.up && t - L.since > 900) && (t - first > 3500 || lines.every(L => L.up && t - L.since > 600)); }; // we have listened long enough to know who is there
  setInterval(step, 1000); document.addEventListener('visibilitychange', () => { if (document.hidden) return; idle = 0; if (!up()) down = now(); step(); for (const L of lines) L.wake(); news(); }); addEventListener('online', () => { for (const L of lines) L.wake(); });
  addEventListener('pagehide', () => { for (const L of lines) { if (on()) L.say(['x', seq]); L.rest(); } }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const self = { peer: uid, get presence() { return mine; }, sameTab: true, isMe: true, kind: 'viewer', guest: false };
  R.presence = async patch => { // who only looks on says nothing
    awake(now()); const was = on(); let small = true; if ('ask' in patch) mute = false; for (const k in patch) { if (patch[k] == null) delete mine[k]; else mine[k] = patch[k]; if (k !== 'drive') small = false; } mine = { ...mine }; seq++; if (!was) { if (on()) { echo = now(); hello(); } return; }
    const m = ['p', seq, patch]; if (small) { for (const L of quick()) if (!L.full()) L.say(m); } else for (const L of lines) L.say(m);
  };
  R.peers = () => [self, ...[...folk.values()].filter(e => e.q).map(e => e.q)]; R.connected = up; R.calm = calm; R.known = () => calm() || [...folk.values()].some(e => e.pr.ask != null); R.dead = () => !up() && now() - down > 8000; R.lapsed = () => { const l = lapsed; if (l) { lapsed = 0; mute = l === 2; echo = now(); } return l; }; // 1 the page slept, 2 it was cut off: then it stays silent until seats.js has listened and decided
  R.info = () => lines.map(L => [L.name, L.up ? L.ms : L.failed ? -1 : 0]); R.debug = () => ({ uid, up: lines.map(L => L.up), ms: lines.map(L => L.ms), folk: [...folk.values()].map(e => [e.pr.name, [...e.via.keys()].map(L => L.name).join('+')]), quick: quick().map(L => L.name) });
  return R;
}
// the address to send to others: the front page, with the word of the group if there is one
export const address = () => location.origin + location.pathname.replace(/(game\/)?(index\.html)?$/, '') + (GROUP ? location.hash : '');
