// node tools/shots.js outdir '{"name":"js",...}' [w h] [m] : several pictures from one page load; drawing is held until each picture
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [dir, spec, w = '1280', h = '800', mobile] = process.argv.slice(2), S = JSON.parse(spec), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  const pre = fs.readFileSync(path.join(__dirname, 'pre.js'), 'utf8');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!mobile, isMobile: !!mobile }), p = await c.newPage(); let errs = 0;
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errs++ < 8) console.log('[' + m.type() + ']', m.text().slice(0, 700)); }); p.on('pageerror', e => { if (errs++ < 5) console.log('PAGEERROR', e.stack.slice(0, 700)); });
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let held = [], hold = false; window.requestAnimationFrame = f => { if (hold) { held.push(f); return 0; } return raf(f); }; window.__hold = v => { hold = v; if (!v) { const h = held; held = []; h.forEach(f => raf(f)); } }; });
  await p.goto((process.env.AT || 'http://localhost:8123') + '/index.html'); await p.waitForFunction(() => document.body.dataset.mode === 'title', null, { timeout: 25000 }).catch(() => { console.log('never reached title'); process.exit(1); }); await p.evaluate(() => __hold(true));
  for (const [n, js] of Object.entries(S)) {
    const r = await p.evaluate(async js => { __hold(true); const G = window.__game; G.S.dry = true; const r = await (new (Object.getPrototypeOf(async function () { }).constructor)('G', js))(G); G.S.dry = false; return r; }, pre + '\n' + js).catch(e => 'FAILED ' + e.message.slice(0, 400));
    await p.evaluate(() => new Promise(ok => { __hold(false); let k = 0; const f = () => { if (++k > 1) { __hold(true); ok(); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    await p.evaluate(() => new Promise(r => setTimeout(r, 60))); const cl = c.newCDPSession ? await c.newCDPSession(p) : null; await p.evaluate(() => __hold(false)); await p.screenshot({ path: path.join(dir, n + '.png') }); await p.evaluate(() => __hold(true)); console.log(n, T(), r === undefined ? '' : typeof r === 'string' ? r : JSON.stringify(r)); await cl?.detach();
  }
  await b.close();
})();
