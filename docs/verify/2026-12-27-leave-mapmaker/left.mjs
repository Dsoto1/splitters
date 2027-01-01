// BASE=<url of a running client> node left.mjs <maker|fresh> [map]: what a visit to MapMaker on a big map leaves behind (script memory after a clean-up, things per scene, pictures on the card), at Home, in MapMaker, back at Home and in a match.
import { chromium } from 'playwright';
const [how = 'maker', map = 'st_johns'] = process.argv.slice(2), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); page.on('pageerror', (x) => say('pageerror', x.message)); page.setDefaultTimeout(400000);
const cdp = await page.context().newCDPSession(page);
await page.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'low'); localStorage.setItem('cs.mapVote', '0'); } catch { /* */ } });
const tell = async (what) => {
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const s = window.__memory.sample(), e = window.__cs?.view?.scene.getEngine() ?? window.__editor?.view.scene.getEngine() ?? window.__front?.scene?.scene?.getEngine?.();
    const scenes = (e?.scenes ?? []).map((c) => `${c === window.__editor?.view.scene ? 'maker' : c === window.__cs?.view?.scene ? 'match' : 'other'}: ${c.meshes.length} meshes ${c.materials.length} mats ${c.textures.length} tex ${c.geometries.length} geo ${c.transformNodes.length} nodes ${c.lights.length} lights`);
    return { s, scenes };
  });
  say(`== ${what}: script ${r.s.heapMB} MB, ${r.s.gpuTextures} textures ${r.s.gpuTextureMB} MB, ${r.s.meshes} meshes, ${r.s.scenes} scenes, ${r.s.domNodes} elements, ${r.s.workers} workers`); for (const l of r.scenes) say('     ' + l);
};
try {
  await page.goto(`${process.env.BASE}/?test=1&name=Tester`); await page.waitForFunction(() => window.__front && !window.__front.root.hidden && !document.querySelector('#boot:not([hidden])'), null).catch((e) => say(e.message.slice(0, 200)));
  await page.waitForTimeout(4000); await tell('Home');
  if (how !== 'fresh') {
    await page.evaluate((m) => window.__front.hooks.editMap(m), map); await page.waitForFunction(() => window.__editor?.doc.entities.length > 100, null); say('map in');
    // (Its models in, and its checks through.)
    let n = -1; for (let i = 0; i < 40; i++) { await page.waitForTimeout(3000); const k = await page.evaluate(() => window.__editor.view.scene.meshes.length + window.__editor.view.scene.textures.length * 1000); if (k === n && await page.evaluate(() => !!window.__editor.checks.prebuilt)) break; n = k; }
    await tell(`MapMaker on ${map}`);
    const ms = await page.evaluate(() => { const t = performance.now(); window.__editor.host.goHome(); return performance.now() - t; }); await page.waitForFunction(() => !document.getElementById('menu').hidden, null); say(`left in ${ms.toFixed(0)} ms`);
    await page.waitForTimeout(6000); await tell('Home after MapMaker');
  }
  await page.evaluate(() => window.__front.go('play')); await page.waitForTimeout(3000);
  await page.evaluate(() => window.__front.pickMap('sandgate')); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector('#arcade-start').click());
  await page.waitForFunction(() => window.__cs?.view && window.__cs.local, null); await page.waitForTimeout(15000); await tell('in a match on Sandgate');
} catch (e) { say('failed', e.message.slice(0, 400)); process.exitCode = 1; } finally { await browser.close(); }
