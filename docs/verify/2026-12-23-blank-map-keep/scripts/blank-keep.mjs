// What MapMaker still holds of the last map once another is opened: a blank map, a big official one opened from Open…,
// a blank one again, MapMaker left and opened three times, then the kept things let go by hand to weigh them.
// BASE: a served client build; MAP: the big map's name; CHROMIUM: a browser binary. About a minute.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { BASE = 'http://127.0.0.1:4173', MAP = "St. Jasper's", OUT = join(tmpdir(), 'blank-keep.json'), CHROMIUM } = process.env;
const T0 = Date.now();
const say = (...a) => console.log(`${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.goto(`${BASE}/?mode=editor&test=1`, { timeout: 60000 });
await page.waitForFunction(() => window.__editor, null, { timeout: 60000 });

/** Until nothing is being loaded and the number of pieces has stood still for a second and a half. */
const calm = async () => {
  let last = -1;
  for (let i = 0, same = 0; i < 160 && same < 6; i++) {
    const n = await page.evaluate(() => {
      const s = window.__editor.view.scene;
      window.__editor.view.gate?.wake?.();
      return s.meshes.length * 1e6 + s.getWaitingItemsCount();
    });
    same = n === last && n % 1e6 === 0 ? same + 1 : 0;
    last = n;
    await sleep(250);
  }
};
const look = () =>
  page.evaluate(async () => {
    const v = window.__editor.view;
    const s = v.scene;
    const kept = [...(v.retired?.values() ?? [])].flat();
    gc();
    await new Promise((r) => setTimeout(r, 300));
    gc();
    return { map: window.__editor.doc.metadata.name, pieces: s.meshes.length, off: s.meshes.filter((m) => !m.isEnabled()).length, nodes: s.transformNodes.length, kept: kept.length, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) };
  });
const out = {};
const note = async (k) => {
  await calm();
  out[k] = await look();
  say(k.padEnd(26), JSON.stringify(out[k]));
};

await page.evaluate(() => window.__editor.startFresh());
await note('a blank map');
await page.evaluate(() => window.__editor.saving.openDialog());
await sleep(500);
await page.evaluate((m) => [...document.querySelectorAll('#ed-library li button')].find((x) => x.textContent.includes(m)).click(), MAP);
await page.waitForFunction((m) => window.__editor.doc.metadata.name.includes(m), MAP, { timeout: 60000 });
await note(MAP);
await page.evaluate(() => window.__editor.startFresh());
await note('a blank map after it');
for (let i = 1; i <= 3; i++) {
  await page.evaluate(() => window.__editor.saving.quit());
  await sleep(200);
  if (await page.evaluate(() => document.getElementById('ed-quit-dialog').open)) await page.click('#ed-quit-discard');
  await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 20000 });
  await page.evaluate(() => document.getElementById('nav-mapmaker').click());
  await page.waitForFunction(() => document.getElementById('menu').hidden, null, { timeout: 20000 });
  await note(`left and opened again, ${i}`);
}
await page.evaluate(() => {
  const v = window.__editor.view;
  for (const [id, l] of [...v.retired]) for (const r of [...l]) v.unretire(id, r.key, true);
});
await note('the kept things let go');
say('page errors', JSON.stringify(errors));
writeFileSync(OUT, JSON.stringify(out, null, 1));
await browser.close();
