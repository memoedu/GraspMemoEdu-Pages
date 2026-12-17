const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright-core');
(async () => {
  const config = JSON.parse(fs.readFileSync('deployment.json', 'utf8').replace(/^\uFEFF/, ''));
  assert.deepEqual(Object.keys(config).sort(), ['api_origin']);
  const endpoint = new URL(config.api_origin);
  assert.ok(endpoint.protocol === 'https:' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash);
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_EXECUTABLE});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    for (const name of ['index.html','download.html']) {
      const response=await page.goto('http://127.0.0.1:8712/'+name);
      assert.equal(response.status(),200);
      assert.ok(await page.title());
      const assets = await page.locator('script[src],link[rel="stylesheet"],link[rel="manifest"]').evaluateAll(nodes=>nodes.map(e=>e.src||e.href));
      assert.ok(assets.length>0);
      const versions=new Set();
      for (const ref of assets) {
        const u=new URL(ref);
        if (u.hostname!=='127.0.0.1') continue;
        assert.equal((await page.request.get(ref)).status(),200,u.pathname);
        if (u.searchParams.has('v')) versions.add(u.searchParams.get('v'));
      }
      assert.ok(versions.size<=1,'Mixed asset versions in '+name);
    }
    for (const f of ['manifest.webmanifest','sw.js','restore.html','origin-transfer.js']) assert.ok(fs.statSync(path.resolve(f)).isFile());
    await verifyInstalledEntries(browser, endpoint);
  } finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});

async function verifyInstalledEntries(browser, endpoint) {
  const base = 'http://127.0.0.1:8712/';
  const context = await browser.newContext({isMobile:true, hasTouch:true, viewport:{width:390,height:844}});
  const installer = await context.newPage();
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  await context.addInitScript(origin => {
    if (location.hostname !== '127.0.0.1') return;
    Object.defineProperty(navigator, 'standalone', {value:true});
    localStorage.setItem('graspmemoedu:identity:' + origin, 'isolated');
    // Browser request routing disables HTTP caching. Stub only the application
    // transport so the real worker and native navigation cache remain active.
    const native = window.fetch;
    window.reads = [];
    window.preset = 'fox';
    window.fetch = (input, options) => {
      const url = new URL(input.url || input, location.href);
      if (url.origin === location.origin) return native(input, options);
      if (url.origin !== origin || !url.pathname.startsWith('/api/')) throw Error('Unexpected remote request');
      window.reads.push(url.pathname);
      const access = {learner_id:'fixture', role:'account', features:[], topics:[], access_revision:'stable'};
      const profile = {display_name:'Fixture', timezone:'UTC'};
      const directory = {subjects:[{id:'math', title:'数学', available:true}], domains:[], dlc_mounts:[]};
      const replies = {
        '/api/access':url.searchParams.get('portal') === '1' ? {access, directory, profile, avatar:{preset:window.preset}} : access,
        '/api/catalog':{courses:[]}, '/api/free-study/selection':{selection:{}}, '/api/graphs':{graphs:[]},
        '/api/announcements':{items:[]},
      };
      return Promise.resolve(Response.json(replies[url.pathname] || {}, {headers:{'Cache-Control':'no-store'}}));
    };
  }, endpoint.origin);
  await installer.goto(base + 'download.html');
  await installer.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const entry of ['', 'pwa-free-study/', 'pwa-math-courses/']) {
    const page = await context.newPage();
    const moduleResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/app.js');
    await page.goto(base + entry);
    const module = await moduleResponse;
    assert.ok(module.fromServiceWorker());
    if (entry) assert.equal((await module.allHeaders())['x-cache-probe'], 'hit', 'reuse the verified module across entries');
    await page.waitForSelector('#userMenuButton [data-preset="fox"]');
    await page.waitForSelector('#portalContent:not([inert]) ' + (entry ? 'h1' : '.subjectCard'));
    const reads = await page.evaluate(() => window.reads);
    assert.ok(reads.includes('/api/access'));
    assert.ok(!reads.some(item => ['/api/subjects','/api/profile','/api/profile/avatar'].includes(item)));
    await page.waitForFunction(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        const key = (await cache.keys()).find(key => new URL(key.url).pathname === '/app.js');
        if (!key) continue;
        // Mark the cached response in this disposable browser only. Neither a
        // network fetch nor the HTTP cache can supply this header.
        const stored = await cache.match(key);
        const headers = new Headers(stored.headers);
        headers.set('X-Cache-Probe', 'hit');
        await cache.put(key, new Response(stored.body, {headers}));
        return true;
      }
      return false;
    });
    await page.evaluate(() => {
      window.preset = 'pause';
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForSelector('#userMenuButton [data-preset="pause"]', {timeout:3000});
  }
  const keys = await installer.evaluate(async () => (await Promise.all((await caches.keys()).map(async name =>
    (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname)))).flat());
  assert.ok(!keys.some(key => key.startsWith('/api/') || key === '/deployment.json'));
  assert.deepEqual(errors, []);
  await context.close();
}
