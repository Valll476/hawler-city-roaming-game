// what a player sees: puts the car on the street at each spot and takes a picture.  node player.js "name|x,z[,time[,traffic]]" ...  [W=900 H=560 D=2 for sharp screens, M=1 for a phone]   -> out/lm/name.png
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const W = +(process.env.W || 900), H = +(process.env.H || 560), m = !!process.env.M, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), L = process.argv.slice(2);
  await Promise.all([0, 1].map(async w => {
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.D || 1), hasTouch: m, isMobile: m }), p = await c.newPage(); await c.route('https://upload.wikimedia.org/**', r => r.abort()); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 300)));
    await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.__q ? 0 : raf(f); }); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => document.body.dataset.mode === 'title', null, { timeout: 60000 }); await p.evaluate(() => { window.__q = true; __game.S.dry = true; __game.set('radio', 'off', true); document.getElementById('go').click(); });
    for (let i = w; i < L.length; i += 2) { const [n, a] = L[i].split('|'), [x, z, time = 'day', tr = 'light'] = a.split(',');
      await p.evaluate(async ([x, z, time, tr]) => { const G = __game; G.S.dry = true; G.set('time', time, true); G.set('traffic', tr, true); G.toRoad(x, z, true); for (let j = 0; j < 700; j++) { G.tick(1 / 30); if (!G.world.pending && j > 90) break; await new Promise(q => setTimeout(q, 1)); } for (let j = 0; j < 40; j++) G.tick(1 / 30); document.querySelectorAll('.toast,#keys,.keys,#tip').forEach(e => { e.style.display = 'none'; }); G.S.dry = false; G.tick(1 / 60); G.S.dry = true; }, [+x, +z, time, tr]);
      await p.screenshot({ path: path.join(__dirname, '../../out/lm', n + '.png') }); }
  })); await b.close();
})();
