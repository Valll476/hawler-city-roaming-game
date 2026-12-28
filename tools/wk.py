# python tools/wk.py out.png "js body with G; return value" w h settle  : runs the game in WebKitGTK (Safari's engine)
import sys, json, base64, time, subprocess, os, urllib.request, random
out, js, w, h, settle = (sys.argv[1:] + ['', '390', '844', '3'][len(sys.argv) - 2:])[:5]
port = random.randint(20000, 40000); env = dict(os.environ, LIBGL_ALWAYS_SOFTWARE='1', WEBKIT_DISABLE_DMABUF_RENDERER='1')
for k in list(env):
    if k.lower() in ('http_proxy', 'https_proxy', 'all_proxy'): pass
env['no_proxy'] = 'localhost,127.0.0.1'
d = subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1600x1200x24', 'WebKitWebDriver', f'--port={port}'], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def rq(m, p, b=None, t=120):
    r = urllib.request.Request(f'http://127.0.0.1:{port}{p}', method=m, data=None if b is None else json.dumps(b).encode(), headers={'Content-Type': 'application/json'})
    try: return json.loads(op.open(r, timeout=t).read())['value']
    except urllib.error.HTTPError as e: return {'ERR': e.read().decode()[:600]}
try:
    for i in range(60):
        try: rq('GET', '/status', t=2); break
        except Exception: time.sleep(.25)
    s = rq('POST', '/session', {'capabilities': {'alwaysMatch': {'browserName': 'MiniBrowser', 'webkitgtk:browserOptions': {'binary': '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', 'args': ['--automation']}, 'timeouts': {'script': 100000, 'pageLoad': 60000}}}})
    if 'ERR' in s: print(s); sys.exit(1)
    b = '/session/' + s['sessionId']; print(s['capabilities'].get('browserVersion'), end=' '); rq('POST', b + '/window/rect', {'width': int(w), 'height': int(h) + 90})
    rq('POST', b + '/url', {'url': os.environ.get('URL', 'http://localhost:8123/index.html')})
    ex = lambda c, a=[]: rq('POST', b + '/execute/sync', {'script': c, 'args': a})
    ex("window.__err=[];addEventListener('error',e=>__err.push(e.message+' '+(e.filename||'')+':'+e.lineno));addEventListener('unhandledrejection',e=>__err.push('rej '+e.reason));const ce=console.error;console.error=(...a)=>{__err.push(a.join(' ').slice(0,700));ce(...a)};const cw=console.warn;console.warn=(...a)=>{__err.push('W '+a.join(' ').slice(0,400));cw(...a)}")
    t0 = time.time()
    while time.time() - t0 < 60:
        m = ex("return document.body.dataset.mode")
        if m not in ('load', None): break
        time.sleep(.5)
    print('mode', m, round(time.time() - t0, 1), 's', ex("return innerWidth+'x'+innerHeight+' dpr '+devicePixelRatio"))
    if js: print(rq('POST', b + '/execute/async', {'script': "const done=arguments[arguments.length-1];(async G=>{" + js + "})(window.__game).then(r=>done(r===undefined?null:r),e=>done('THROW '+e+' '+(e&&e.stack)))", 'args': []}))
    time.sleep(float(settle)); png = rq('GET', b + '/screenshot')
    if isinstance(png, str): open(out, 'wb').write(base64.b64decode(png))
    print('errors:', ex('return window.__err')); rq('DELETE', b)
finally:
    import signal; os.killpg(d.pid, signal.SIGTERM)
