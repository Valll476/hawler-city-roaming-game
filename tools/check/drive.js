// a robot drives a loop in busy traffic with people out: nobody is hit, traffic keeps moving, motorbikes appear
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [lon, lat, small] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: small ? 390 : 1100, height: small ? 844 : 700 }, hasTouch: !!small, isMobile: !!small }), p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 400)));
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.__q ? 0 : raf(f); }); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => document.body.dataset.mode === 'title', null, { timeout: 60000 });
  console.log(lon, lat, await p.evaluate(async ([js, lon, lat]) => { window.__q = true; const G = __game; G.S.dry = true; return await (new (Object.getPrototypeOf(async function () { }).constructor)('G', js + `
    G.set('traffic','busy',true); await go(${lon},${lat},'day'); let skip=0,min=9, hop=0, far=0, bikes=0, wait=0, sv=0, sn=0; const P=G.player; G.K.u=1; const t0=performance.now(); let secs=0;
    for(let i=0;i<30*70&&performance.now()-t0<38000;i++){ const j=i%240; G.K.l=j>150&&j<185?1:0; G.K.r=j>60&&j<78?1:0; G.K.u=j<215?1:0; G.K.d=j>=215?1:0; G.tick(1/30); secs+=1/30; if(i%15==0) await new Promise(r=>setTimeout(r,0)); if(i%450==449){ G.toRoad(P.x,P.z,true); skip=20; } if(skip-->0) continue;
      const fx=Math.sin(P.h), fz=Math.cos(P.h); for(const o of G.people.list){ const dx=o.x-P.x, dz=o.z-P.z, u=Math.abs(dx*fx+dz*fz), s=Math.abs(dx*fz-dz*fx); if(u<2.0) min=Math.min(min,s); if(o.hop>0) hop++; if(!isFinite(o.x)) far++; }
      if(i%30==0) for(const c of G.traffic.cars){ if(c.t===8) bikes++; sv+=c.v; sn++; if(c.v<.3) wait++; } }
    return JSON.stringify({secs:+secs.toFixed(0),closestPersonBeside:+min.toFixed(2),jumped:hop>0,broken:far,people:G.people.list.length,cars:G.traffic.cars.length,meanSpeed:+(sv/sn).toFixed(1),waiting:+(wait/sn).toFixed(2),bikeShare:+(bikes/sn).toFixed(2)});`))(G); }, [fs.readFileSync(__dirname + '/../pre.js', 'utf8'), lon, lat])); await b.close();
})();
