// MR02-E, the refused Save's message on the real page: Ctrl+S and Save as a copy with the library's writes refused
// (the draft's own write allowed, refused, or late), the autosave left to its own time.
// Run: BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file> [folder for pictures], the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE, OUT = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const HOOK = `(() => {
  window.__refuse = [];
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (names, mode, ...rest) {
    const list = typeof names === 'string' ? [names] : [...names];
    if (mode === 'readwrite' && window.__refuse.some((n) => list.includes(n))) throw new DOMException('refused (harness)', 'QuotaExceededError');
    return tx.call(this, names, mode, ...rest);
  };
})()`;
async function run(kind) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(HOOK);
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const e = window.__editor;
    e.run('Rename', { kind: 'setMetadata', before: { name: e.doc.metadata.name }, after: { name: 'Alpha' } });
    if (!(await e.saving.save())) throw new Error('seed save');
    await e.saving.draftWrites;
    window.__said = [];
    const el = document.getElementById('ed-toast'); const t0 = performance.now();
    new MutationObserver(() => window.__said.push([Math.round(performance.now() - t0), el.textContent])).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const before = await page.evaluate(async () => (await import('/src/localMaps.ts')).readLocalMap(window.__editor.doc.metadata.id));
  const id = await page.evaluate(() => window.__editor.doc.metadata.id);
  await page.evaluate((k) => {
    window.__refuse = k === 'both' ? ['files', 'draftFiles'] : ['files'];
    const e = window.__editor;
    e.run('Rename', { kind: 'setMetadata', before: { name: 'Alpha' }, after: { name: 'Alpha edited' } });
  }, kind);
  if (kind === 'waited') await page.waitForFunction(() => window.__editor.draftIds().length > 0).then(() => page.evaluate(() => window.__editor.saving.draftWrites));
  if (kind === 'copy') await page.evaluate(() => window.__editor.saving.saveCopy()); else await page.keyboard.press('Control+s');
  await page.waitForTimeout(2500);
  if (OUT) await page.screenshot({ path: `${OUT}/${kind}.png` });
  const said = await page.evaluate(() => window.__said);
  const shown = await page.evaluate(() => document.getElementById('ed-toast').classList.contains('on'));
  const p2 = await ctx.newPage();
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }));
  await p2.goto(`${BASE}/verify.html`);
  const f = await p2.evaluate(async (id) => { const L = await import('/src/localMaps.ts'); await L.initLocalMaps(); return { saved: await L.readLocalMap(id), drafts: await Promise.all(L.listDraftEntries().map(async (d) => JSON.parse(await L.readDraftText(d.key)).metadata.name)) }; }, id);
  console.log(`${kind}: ${JSON.stringify(said, null, 1)}\n  still shown: ${shown}; a fresh page's drafts: ${JSON.stringify(f.drafts)}; saved file unchanged: ${f.saved === before}; page errors: ${errors.length}`);
  await ctx.close();
}
for (const k of (process.env.ONLY ?? 'quick,waited,both,copy').split(',')) await run(k).catch((e) => console.log(`${k} FAILED ${e.message}`));
await browser.close();
