// node tools/shot.js out.png "js to run in page" [w h] [settle seconds] ; drives the real game headlessly
const { chromium } = require('playwright');
(async () => {
  const [out, js = '', w = '1280', h = '800', settle = '3', mobile] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, ignoreHTTPSErrors: false, hasTouch: !!mobile, isMobile: !!mobile }); const p = await c.newPage();
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 900)); }); let errs = 0; p.on('pageerror', e => { if (errs++ < 3) console.log('PAGEERROR', e.stack.slice(0, 900)); });
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => document.body.dataset.mode === 'title', null, { timeout: 90000 }).catch(() => console.log('never reached title'));
  // run the world forward quickly without waiting for slow software rendering
  const r = await p.evaluate(async ([js, settle]) => { const G = window.__game; const res = js ? await (new (Object.getPrototypeOf(async function () { }).constructor)('G', js))(G) : null; const t = performance.now(); while (performance.now() - t < settle * 1000) { await new Promise(r => setTimeout(r, 30)); } return res; }, [js, +settle]);
  if (r) console.log(typeof r === 'string' ? r : JSON.stringify(r)); await p.screenshot({ path: out }); await b.close();
})();
