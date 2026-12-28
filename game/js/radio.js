// The car radio: Kurdish stations sending live, three old recordings of Hasan Zirak, instrumentals made for this game, plus the player's own songs.
import { audio, actx, startAudio, hiss } from './audio.js';
import { LIVE } from './live.js';

const commons = (d, f) => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${d}/${f}/${f}.mp3`; // public domain recordings, played straight from Wikimedia Commons on the web page
const WEB = !window.claude; // inside Claude a page may not load from other sites
export const STATIONS = [ // songs: [id, name, singer, own file, where it comes from]
  { id: 'live', en: 'Live radio', ku: 'ڕادیۆی ڕاستەوخۆ', t: (window.__live || LIVE).map(([u, en, by, loud]) => ['live:' + en, en, by, null, { live: u, loud }]) },
  { id: 'zirak', en: 'Hasan Zirak', ku: 'حەسەن زیرەک', t: [['kur', 'Kur dele feleka', 'Hasan Zirak', null, { src: commons('8/82', 'K%C3%BB%C5%99_dell%C3%AA_feleka_-_Hesen_Z%C3%AErek.ogg') }], ['shert', 'Sherte fire bidem', 'Hasan Zirak', null, { src: commons('8/83', '%C5%9Eerte_fi%C5%99%C3%AA_bidem_bed_u_bedfe%C5%99%C3%AE_-_Hesen_Z%C3%AErek.ogg') }], ['shewz', 'Shew (Night)', 'Hasan Zirak', null, { src: commons('6/6a', '%D8%B4%DB%95%D9%88_-_%D8%AD%DB%95%D8%B3%DB%95%D9%86_%D8%B2%DB%8C%D8%B1%DB%95%DA%A9.ogg') }]] },
  { id: 'music', en: 'Instrumental', ku: 'میوزیک', t: [['shaqlawa', 'Road to Shaqlawa'], ['sepe', 'Three steps'], ['shew', 'Hawler by night'], ['pop', 'Bazaar lights'], ['geryan', 'Turning dance'], ['qalat', 'Citadel at dawn'], ['chopi', 'Chopi'], ['baran', 'Rain'], ['ring', 'Ring road at midnight']] },
  { id: 'mine', en: 'My songs', ku: 'گۆرانییەکانم', t: [] }].filter(s => s.id === 'mine' || (s.t.length && (WEB || s.id === 'music')));
export const radio = { on: true, vol: .7, key: STATIONS[0].t[0][0], live: false, wait: false, change: () => { }, fail: () => { } };
const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); let gain = null, token = 0, bad = 0, way = 1, loaded = '', open = false; const cache = new Map(), busy = new Map(), trim = new Map();
const SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';

export const songs = () => STATIONS.flatMap(s => s.t.map(t => ({ st: s, id: t[0], en: t[1], by: t[2] || '', blob: t[3], ...t[4] })));
export const now = () => { const a = songs(); return a.find(s => s.id === radio.key) || a[0]; };
const wants = () => radio.on && audio.on && radio.live && !document.hidden;
const air = new Audio(); air.preload = 'none'; air.setAttribute('playsinline', ''); let onAir = '', airT = 0, airId = 0; // a station's own live stream; it does not go through our sound graph, because that needs the station's permission
function silence() { clearTimeout(airT); radio.wait = false; if (!onAir) return; onAir = ''; air.pause(); air.removeAttribute('src'); air.load(); }
let airAt = 0, airN = 0; setInterval(() => { if (!onAir || radio.wait || air.currentTime !== airAt) { airAt = air.currentTime; airN = 0; } else if (++airN > 3) { airN = 0; silence(); refresh(); } }, 2500); // the stream dried up on the way: open it again
function lost(s, t, all) { // nothing comes: say so if a whole source is gone, else go on with the next one
  if (t !== token) return; if (++bad > 4 || all) { bad = 0; radio.fail(s); const a = songs(), i = STATIONS.indexOf(s.st), n = STATIONS.slice(i + 1).concat(STATIONS).find(q => q !== s.st && q.t.length); way = 1; radio.key = n ? n.t[0][0] : a[0].id; return refresh(); } setTimeout(() => t === token && step(way), 500);
}
async function url(s) { // a song that is already on its way is not fetched twice
  if (cache.has(s.id)) return cache.get(s.id); if (!busy.has(s.id)) busy.set(s.id, bring(s).finally(() => busy.delete(s.id))); return busy.get(s.id);
}
async function bring(s) {
  let b = s.blob; if (!b) { const r = await fetch(s.src || `radio/${s.id}.mp3`); if (!r.ok) throw new Error(r.status); b = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }); if (s.src) await even(s.id, b).catch(() => { }); }
  const u = URL.createObjectURL(b); cache.set(s.id, u); if (cache.size > 3) { const k = [...cache.keys()].find(k => k !== s.id && k !== loaded); if (k) { URL.revokeObjectURL(cache.get(k)); cache.delete(k); } } return u;
}
async function even(id, b) { // old recordings are softer or louder than ours: measure them once and set them to the same strength
  const a = await actx().decodeAudioData(await b.arrayBuffer()), d = a.getChannelData(0); let s = 0, n = 0, top = .01; for (let i = 0; i < d.length; i += 5) { const v = Math.abs(d[i]); s += v * v; n++; if (v > top) top = v; } trim.set(id, Math.max(.35, Math.min(3.5, .19 / (Math.sqrt(s / n) || .19), 1.9 / top)));
}
function level() { const k = radio.vol * radio.vol * (trim.get(loaded) || 1); if (gain) gain.gain.setTargetAtTime(k * .95, actx().currentTime, .06); else try { el.volume = Math.min(1, k); } catch { } try { air.volume = Math.min(1, radio.vol * radio.vol * (now().loud || 1)); } catch { } }
export function unlock() { // phones only let sound start from a tap, so this runs inside one
  startAudio(); radio.live = true; try { if (navigator.audioSession) navigator.audioSession.type = radio.on ? 'playback' : 'ambient'; } catch { }
  if (!open) { open = true; if (LIVE.length && WEB) { air.src = SILENT; air.play().catch(() => { }); } el.src = SILENT; el.play().catch(e => { if (e?.name === 'NotAllowedError') open = false; }); const C = actx(); if (C && !gain) try { const n = C.createMediaElementSource(el); gain = C.createGain(); gain.gain.value = 0; const stop = C.createDynamicsCompressor(); stop.threshold.value = -2; stop.knee.value = 0; stop.ratio.value = 20; stop.attack.value = .002; stop.release.value = .12; n.connect(gain).connect(stop).connect(C.destination); } catch { gain = null; } }
  refresh();
}
export async function refresh() {
  level(); const s = now(), t = ++token, on = wants(); if (!on || !s.live) silence(); if (!on || s.live) el.pause(); radio.change(); if (!on) return;
  if (s.live) { if (onAir === s.live) return; onAir = s.live; air.src = s.live; radio.wait = true; radio.change(); const mine = ++airId; airT = setTimeout(() => { silence(); lost(s, token); }, 12000); air.play().then(() => { if (mine !== airId || !onAir) return; clearTimeout(airT); bad = 0; radio.wait = false; radio.change(); }).catch(e => { if (mine !== airId || !onAir || e?.name === 'AbortError') return; silence(); if (e?.name === 'NotAllowedError') return radio.change(); lost(s, token); }); return; } if (loaded === s.id) { el.play().then(() => { bad = 0; }).catch(() => { }); return; }
  try { const u = await url(s); if (t !== token) return; loaded = s.id; level(); el.src = u; await el.play(); bad = 0; } catch (e) { if (t !== token || e?.name === 'AbortError' || e?.name === 'NotAllowedError') return; loaded = ''; if (s.src) return lost(s, t, true); if (++bad < 4) setTimeout(() => t === token && step(way), 900); else { bad = 0; radio.on = false; refresh(); radio.fail(); } return; }
  const a = songs().filter(q => q.st === s.st), n = a[(a.findIndex(q => q.id === s.id) + 1) % a.length]; if (!n.live) setTimeout(() => { if (t === token && wants()) url(n).catch(() => { }); }, 9000);
}
export function step(d) { // the next song of the same station
  way = d < 0 ? -1 : 1; const c = now(), a = songs().filter(s => s.st === c.st), i = a.findIndex(s => s.id === c.id); if (a.length === 1) loaded = ''; radio.key = a[(i + way + a.length) % a.length].id; if (wants()) { el.pause(); hiss(); } refresh(); }
export function station(id) { const s = STATIONS.find(q => q.id === id); if (!s?.t.length) return false; way = 1; radio.key = s.t[now().st.id === id ? (s.t.findIndex(t => t[0] === radio.key) + 1) % s.t.length : 0][0]; if (wants()) { el.pause(); hiss(); } refresh(); return true; }
export function power(on) { radio.on = on; if (on) unlock(); else refresh(); }
export function volume(v) { radio.vol = v; level(); }
el.addEventListener('ended', () => { if (loaded) step(1); }); for (const e of ['ended', 'error']) air.addEventListener(e, () => { if (onAir && now().live === onAir) { const s = now(); silence(); lost(s, token); } });
document.addEventListener('visibilitychange', () => { if (radio.live) refresh(); });

// ---------------------------------------------------------------- the player's own songs, kept in this browser only
const mine = STATIONS.find(s => s.id === 'mine'), store = m => new Promise((ok, no) => { const r = indexedDB.open('hawler-radio', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('songs', m), s = t.objectStore('songs'); ok([s, t]); }; });
export async function loadMine() { try { const [s] = await store('readonly'); await new Promise((ok, no) => { const q = s.getAll(); q.onsuccess = () => { for (const r of q.result) if (r.blob) mine.t.push([r.id, r.name, '', r.blob]); ok(); }; q.onerror = no; }); } catch { } }
async function keep(r) { try { const [s, t] = await store('readwrite'); s.put(r); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = no; }); return true; } catch { return false; } }
export async function addSongs(files) {
  const add = [...files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name)).slice(0, 60); let first = null, kept = true;
  for (const f of add) { const id = 'my:' + f.name + ':' + f.size, name = f.name.replace(/\.[^.]+$/, '').slice(0, 80); if (mine.t.some(t => t[0] === id)) continue; const blob = new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' }); mine.t.push([id, name, '', blob]); first ||= id; if (!await keep({ id, name, blob })) kept = false; }
  if (first) { radio.key = first; radio.on = true; unlock(); } return { n: add.length, kept };
}
export async function clearMine() { const cur = now().st.id === 'mine'; mine.t.length = 0; try { const [s] = await store('readwrite'); s.clear(); } catch { } if (cur) { radio.key = STATIONS[0].t[0][0]; refresh(); } else radio.change(); }
