// Hawler's own clock (three hours ahead of UTC, all year), where the sun stands over the city right now, and the weather of the hour.
const R = Math.PI / 180, LON = 44.0092, LAT = 36.1912 * R;
export const clock = { shift: 0 }; // tests may turn the hands
const now = () => Date.now() + clock.shift;
export const hawler = () => new Date(now() + 108e5); // read it with getUTC…
export const hhmm = () => hawler().toISOString().slice(11, 16);
export const winter = () => { const m = hawler().getUTCMonth(); return m === 11 || m < 3; };
export function sunAt(t = now()) { // height over the horizon and compass bearing, in degrees; good to a fraction of a degree
  const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * R, L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R, dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), H = ((18.697374558 + 24.06570982441908 * d) * 15 + LON) * R - ra;
  return { alt: Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)) / R, az: (Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(LAT) - Math.sin(LAT) * Math.cos(H)) / R + 360) % 360 };
}
// Weather that changes by itself: worked out from the clock alone, so everybody in the city has the same without a word between them.
export const SLOT = 7 * 6e4; const ODDS = [[.44, .36, .12, .08], [.60, .26, 0, .14], [.80, 0, 0, .20]], KINDS = ['clear', 'rain', 'snow', 'dust'];
export function weatherNow(t = now()) {
  const m = new Date(t + 108e5).getUTCMonth(), o = ODDS[m === 11 || m < 2 ? 0 : m > 3 && m < 9 ? 2 : 1], n = Math.floor(t / SLOT); let r = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); r = Math.imul(r ^ (r >>> 12), 0x297a2d39); r = ((r ^ (r >>> 15)) >>> 0) / 4294967296;
  for (let i = 0; i < 4; i++) { r -= o[i]; if (r < 0) return KINDS[i]; } return 'clear';
}
