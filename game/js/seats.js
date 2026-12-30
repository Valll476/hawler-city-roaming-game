// The places and the line. Up to six people drive together; whoever comes next waits until someone leaves.
// Nobody hands the places out: everybody hears everybody, inside Claude and on the public page alike, so each device works out the same answer from what all players say: who is in, and since when the others are asking.
export const PLACES = 6; // everything else follows this number
const quiet = p => p?.catch?.(() => { });
export function seats(r) { // r is the room: presence() to say something about ourselves, peers() with what everybody said
  const web = !!r.web, R = { place: null, waiting: 0, web, change: () => { }, presence: p => r.presence(p), peers: () => r.peers(), connected: () => r.connected(), known: () => web ? r.known() : r.connected(), dead: () => web && r.dead(), info: () => r.info?.() || [], debug: () => r.debug?.() }; let ask = 0, cut = null, at = 0, up = 0, down = 0; if (web) r.change = () => R.change();
  const say = p => quiet(r.presence(p)), line = () => r.peers().filter(q => q.kind === 'viewer' && Number.isFinite(q.presence.ask)).sort((a, b) => (b.presence.in === 1) - (a.presence.in === 1) || a.presence.ask - b.presence.ask || (a.peer < b.peer ? -1 : 1));
  R.drivers = () => line().filter(q => q.presence.in === 1).slice(0, PLACES).map(q => [0, q.presence.name, q.presence.look?.[1]]); R.enter = () => { if (R.place === null) { R.place = -1; ask = 0; cut = null; } }; R.leave = () => { if (R.place === null) return; R.place = null; ask = 0; cut = null; say({ ask: null, in: null, drive: null, say: null, hit: null, race: null }); };
  R.step = () => { const now = Date.now(); // the wall clock, because the page's own clock may stand still while a phone sleeps
    if (!r.connected()) { if (up) down = now; up = 0; return; } const slept = r.lapsed?.(); if (!up || slept) { up = now; if (R.place !== null && (web ? slept : down && now - down > 8000)) { cut = slept === 2 ? cut || [ask, R.place === 0] : null; R.place = -1; ask = 0; if (!cut) say({ ask: null, in: null, drive: null }); } } // away for too long: ask again
    const L = line(); R.waiting = Math.max(0, L.length - PLACES); if (R.place === null) return; if (!ask) { if (web ? now - up > 900 && r.calm() : now - up > 1500) { // first listen, then ask. Who only lost the connection drives on if nobody took the place, and otherwise stays ahead of those who came later
      if (cut?.[1] && L.filter(q => !q.sameTab && q.presence.in === 1).length < PLACES) { ask = cut[0]; R.place = 0; say({ ask, in: 1 }); } else { ask = cut?.[0] || Math.max(Date.now(), ...L.map(q => q.presence.ask + 1)); say({ ask, in: null, drive: null }); } cut = null; at = now; } return; }
    const i = L.findIndex(q => q.sameTab); if (i < 0 || now - at < (web ? 900 : 600)) return; if (i < PLACES) { if (R.place !== 0 && (!web || r.calm())) { R.place = 0; say({ in: 1 }); } } else { if (R.place === 0) say({ in: null, drive: null }); R.place = i - PLACES + 1; }
  };
  return R;
}
