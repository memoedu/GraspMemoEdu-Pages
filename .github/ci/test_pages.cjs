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
  } finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
