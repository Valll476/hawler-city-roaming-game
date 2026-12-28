// The car radio: sung songs in Kurdish, four stations of instrumentals, all made for this game, plus the player's own songs.
// The singers are made by a computer (tools/sing.py) from the AsoSoft recordings of a real Kurdish voice.
import { audio, actx, startAudio, hiss } from './audio.js';

export const STATIONS = [
  { id: 'sung', en: 'Singing', ku: 'گۆرانی', t: [['hewler', 'Hawler, my dear', 'هەولێر گیان'], ['ajo', 'Open the windows', 'پەنجەرەکان بکەرەوە'], ['shewqala', 'Citadel night', 'شەوی قەڵا'], ['newroz', 'Newroz came', 'نەورۆز هات'], ['barane', 'Baran, baran', 'باران باران']] },
  { id: 'dance', en: 'Halparke', ku: 'هەڵپەڕکێ', t: [['sepe', 'Three steps', 'سێ پێ'], ['geryan', 'Turning dance', 'گەریان'], ['chopi', 'Chopi', 'چۆپی']] },
  { id: 'tembur', en: 'Tembur', ku: 'تەمبوور', t: [['shaqlawa', 'Road to Shaqlawa', 'ڕێگای شەقڵاوە'], ['qalat', 'Citadel at dawn', 'بەیانی قەڵا']] },
  { id: 'night', en: 'Night', ku: 'شەو', t: [['shew', 'Hawler by night', 'شەوی هەولێر'], ['baran', 'Rain', 'باران']] },
  { id: 'pop', en: 'Hawler pop', ku: 'پۆپی هەولێر', t: [['pop', 'Bazaar lights', 'ڕووناکی بازاڕ'], ['ring', 'Ring road at midnight', 'نیوەشەو']] },
  { id: 'mine', en: 'My songs', ku: 'گۆرانییەکانم', t: [] }];
export const radio = { on: true, vol: .7, key: STATIONS[0].t[0][0], live: false, change: () => { }, fail: () => { } };
const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); let gain = null, token = 0, bad = 0, loaded = '', open = false; const cache = new Map();
const SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';

export const songs = () => STATIONS.flatMap(s => s.t.map(t => ({ st: s, id: t[0], en: t[1], ku: t[2], blob: t[3] })));
export const now = () => { const a = songs(); return a.find(s => s.id === radio.key) || a[0]; };
const wants = () => radio.on && audio.on && radio.live && !document.hidden;
async function url(s) {
  if (cache.has(s.id)) return cache.get(s.id); let b = s.blob; if (!b) { const r = await fetch(`radio/${s.id}.mp3`); if (!r.ok) throw new Error(r.status); b = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }); }
  const u = URL.createObjectURL(b); cache.set(s.id, u); if (cache.size > 3) { const k = [...cache.keys()].find(k => k !== s.id && k !== loaded); if (k) { URL.revokeObjectURL(cache.get(k)); cache.delete(k); } } return u;
}
function level() { if (gain) gain.gain.setTargetAtTime(radio.vol * radio.vol * .95, actx().currentTime, .06); else try { el.volume = radio.vol * radio.vol; } catch { } }
export function unlock() { // phones only let sound start from a tap, so this runs inside one
  startAudio(); radio.live = true; try { if (navigator.audioSession) navigator.audioSession.type = radio.on ? 'playback' : 'ambient'; } catch { }
  if (!open) { open = true; el.src = SILENT; el.play().catch(() => { open = false; }); const C = actx(); if (C && !gain) try { const n = C.createMediaElementSource(el); gain = C.createGain(); gain.gain.value = 0; n.connect(gain).connect(C.destination); } catch { gain = null; } }
  refresh();
}
export async function refresh() {
  level(); if (!wants()) { el.pause(); radio.change(); return; } const s = now(), t = ++token; radio.change(); if (loaded === s.id) { el.play().then(() => { bad = 0; }).catch(() => { }); return; }
  try { const u = await url(s); if (t !== token) return; loaded = s.id; el.src = u; await el.play(); bad = 0; } catch (e) { if (t !== token || e?.name === 'AbortError' || e?.name === 'NotAllowedError') return; loaded = ''; if (++bad < 4) setTimeout(() => t === token && step(1), 900); else { bad = 0; radio.on = false; refresh(); radio.fail(); } return; }
  const a = songs(), n = a[(a.findIndex(q => q.id === s.id) + 1) % a.length]; setTimeout(() => { if (t === token && wants()) url(n).catch(() => { }); }, 9000);
}
// the words of the sung songs, line by line: { id: [[start, end, line], ...] }, written by tools/songs.py
let words = null, asked = false;
export function line() { // what is being sung right now
  const s = now(); if (s.st.id !== 'sung' || loaded !== s.id || el.paused) return ''; if (!words) { if (!asked) { asked = true; fetch('radio/words.json').then(r => r.json()).then(w => { words = w; }).catch(() => { }); } return ''; }
  const t = el.currentTime; for (const [a, b, l] of words[s.id] || []) if (t >= a - .15 && t < b) return l; return '';
}
export function step(d) { const a = songs(), i = a.findIndex(s => s.id === radio.key); radio.key = a[(i + d + a.length) % a.length].id; if (wants()) { el.pause(); hiss(); } refresh(); }
export function station(id) { const s = STATIONS.find(q => q.id === id); if (!s?.t.length) return false; radio.key = s.t[now().st.id === id ? (s.t.findIndex(t => t[0] === radio.key) + 1) % s.t.length : 0][0]; if (wants()) { el.pause(); hiss(); } refresh(); return true; }
export function power(on) { radio.on = on; if (on) unlock(); else refresh(); }
export function volume(v) { radio.vol = v; level(); }
el.addEventListener('ended', () => { if (loaded) step(1); }); document.addEventListener('visibilitychange', () => { if (open) refresh(); });

// ---------------------------------------------------------------- the player's own songs, kept in this browser only
const mine = STATIONS.find(s => s.id === 'mine'), store = m => new Promise((ok, no) => { const r = indexedDB.open('hawler-radio', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('songs', m), s = t.objectStore('songs'); ok([s, t]); }; });
export async function loadMine() { try { const [s] = await store('readonly'); await new Promise((ok, no) => { const q = s.getAll(); q.onsuccess = () => { for (const r of q.result) mine.t.push([r.id, r.name, '', r.blob]); ok(); }; q.onerror = no; }); } catch { } }
export async function addSongs(files) {
  const add = [...files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name)).slice(0, 60); let first = null, kept = true;
  for (const f of add) { const id = 'my:' + f.name + ':' + f.size, name = f.name.replace(/\.[^.]+$/, '').slice(0, 80); if (mine.t.some(t => t[0] === id)) continue; const blob = new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' }); mine.t.push([id, name, '', blob]); first ||= id; try { const [s, t] = await store('readwrite'); s.put({ id, name, blob }); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = no; }); } catch { kept = false; } }
  if (first) { radio.key = first; radio.on = true; unlock(); } return { n: add.length, kept };
}
export async function clearMine() { const cur = now().st.id === 'mine'; mine.t.length = 0; try { const [s] = await store('readwrite'); s.clear(); } catch { } if (cur) { radio.key = STATIONS[0].t[0][0]; refresh(); } else radio.change(); }
