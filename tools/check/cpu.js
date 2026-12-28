// how long the game's own code takes per frame (no drawing), on a processor slowed 4x to stand in for a mid-range phone
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 400)));
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__q = false; window.requestAnimationFrame = f => window.__q ? 0 : raf(f); }); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => document.body.dataset.mode === 'title', null, { timeout: 60000 });
  const cd = await c.newCDPSession(p); await cd.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  console.log(await p.evaluate(async pre => { window.__q = true; const G = __game; G.S.dry = true; return await (new (Object.getPrototypeOf(async function () { }).constructor)('G', pre + `
    G.set('traffic','busy',true); await go(44.0092,36.1878,'day'); for(let i=0;i<150;i++)G.tick(1/60); const a=[]; G.K.u=1; for(let i=0;i<420;i++){ if(i%60==0){ G.K.l=(i/60)%4==1?1:0; G.K.r=(i/60)%4==3?1:0; } const t=performance.now(); G.tick(1/60); a.push(performance.now()-t); if(i%6==0) await new Promise(r=>setTimeout(r,0)); }
    a.sort((x,y)=>x-y); return 'per frame at 4x slower: median '+a[210].toFixed(1)+' ms, 95% '+a[399].toFixed(1)+' ms, worst '+a[419].toFixed(1)+' ms; people '+G.people.list.length+', cars '+G.traffic.cars.length;`))(G); }, fs.readFileSync(__dirname + '/../pre.js', 'utf8'))); await b.close();
})();
