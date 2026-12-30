// The robot drives race courses to the end: gates in the right places, a time, a medal, the pale car the second time.   node races.js [id …] [--again]
const R = require('./robot.js'); let bad = 0; const check = (n, ok, x) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'WRONG ') + n, x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  const want = process.argv.slice(2).filter(a => a[0] !== '-'), again = process.argv.includes('--again'), b = await R.launch(), p = await R.page(b, {}, () => bad++); await p.evaluate(() => { __game.drive(); robot.take(); __game.set('sky', 'clear', true); }); const ids = await p.evaluate(() => __game.COURSES.map(c => c.id));
  for (const id of want.length ? want : ids) for (let turn = 0; turn < (again ? 2 : 1); turn++) {
    const r = await p.evaluate(async ([id, turn]) => {
      const G = __game, c = G.COURSES.find(c => c.id === id), P = G.player; G.stopRace(true); G.startRace(c); const t0 = robot.real(); while (!G.race.on && robot.real() - t0 < 15000) await new Promise(r => setTimeout(r, 50)); const r = G.race.on; if (!r) return { none: true }; const at = [P.x, P.z], held = await robot.run(() => r.phase !== 'grid', 6), moved = Math.hypot(P.x - at[0], P.z - at[1]); let bumps = 0, far = 0, where = [], pale = 0; const t = r.t; const T = await robot.run(() => { if (P.hit > 1.4) { bumps++; if (where.length < 6) where.push([Math.round(P.x), Math.round(P.z), +P.hit.toFixed(1)]); } far = Math.max(far, r.off); if (G.raceSeen?.()) pale++; return r.phase === 'done' || !G.race.on; }, 1500, { ms: 52000, top: 60, keen: turn ? 1.15 : 1 });
      return { len: Math.round(t.to - t.from), gates: t.gates.length, low: t.gates.filter(g => g.low).length, held, moved: +moved.toFixed(1), T, ms: r.ms, next: r.next, miss: r.miss, s: Math.round(r.s), bumps, where, far: +far.toFixed(1), best: G.purse.best[id], medal: r.medal, prize: r.prize, ghost: !!r.ghost, gap: r.gap && Math.round(r.gap), kept: (localStorage.getItem('hawler-drive-ghost-' + id) || '').length, text: document.getElementById('result').hidden ? '' : document.getElementById('result').innerText.replace(/\n+/g, ' / ') };
    }, [id, turn]); check(id + (turn ? ' again' : ''), !r.none && r.held > 3 && r.moved < 1 && r.ms > 0 && r.kept > 500 && (!turn || r.ghost), r);
  }
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all good'); process.exit(bad ? 1 : 0);
})();
