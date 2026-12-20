// MR06 interrupted cleanup (2026-12-20; GPT MASTER "MR06/MR05 · B core-feel": "interrupted cleanup"; the lead's order
// 20:40). The tab closes after the drafts are written and before the old localStorage keys are removed: modelled by a
// first load on which `localStorage.removeItem` does nothing for the drafts' keys (`cs.editor.drafts`,
// `cs.editor.autosave`), then a normal reload, then another. Both storage paths:
//   IndexedDB:    the first load moves the drafts into IndexedDB, the fallback keys stay behind;
//   no IndexedDB: the first load rewrites the drafts list (a tie written under its own key), the autosave stays behind.
// Arrangements (map_x unless said): one draft; a same-time tie (list and autosave, other bytes); the autosave newer than
// the list's entry; a discard (no IndexedDB: map_a in the list, map_b the autosave, map_b's draft discarded on the
// interrupted load); a cross-store tie (IndexedDB: map_x in IndexedDB at T, the fallback's map_x at T, other bytes).
// After each reload: every draft listed, read exactly; nothing that should be there gone; duplicates (one content under
// two keys) and a discarded draft back are recorded, not failed (nothing lost).
// Run: `BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file>` with the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5397';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const T1 = '2026-12-20T09:00:00.000Z';
const T2 = '2026-12-20T09:05:00.000Z';
const doc = (id, name) => JSON.stringify({ format: 'tiletrigger.map', formatVersion: 1, metadata: { id, name }, note: `bytes of ${name}` });
const entry = (id, name, at) => `{"map":${doc(id, name)},"savedAt":"${at}"}`;

const ARRANGEMENTS = {
  'one draft': { list: [['map_x', 'Only', T1]], want: ['Only'] },
  'same-time tie': { list: [['map_x', 'List', T1]], autosave: ['map_x', 'Autosave', T1], want: ['List', 'Autosave'] },
  'autosave newer': { list: [['map_x', 'List (older)', T1]], autosave: ['map_x', 'Autosave (newer)', T2], want: ['Autosave (newer)'] },
  discard: { paths: ['no IndexedDB'], list: [['map_a', 'Kept', T1]], autosave: ['map_b', 'Discarded', T1], discard: 'map_b', want: ['Kept'], gone: ['Discarded'] },
  'cross-store tie': { paths: ['IndexedDB'], idb: ['map_x', 'In IndexedDB'], list: [['map_x', 'In localStorage', 'IDB_TIME']], want: ['In IndexedDB', 'In localStorage'] },
};

const look = (page) =>
  page.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const listed = await Promise.all(L.listDraftEntries().map(async (d) => ({ key: d.key ?? d.id, text: await L.readDraftText(d.key ?? d.id) })));
    return { listed, ls: { drafts: localStorage.getItem('cs.editor.drafts'), autosave: localStorage.getItem('cs.editor.autosave') } };
  });

async function run(name, path) {
  const a = ARRANGEMENTS[name];
  const ctx = await browser.newContext();
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  if (path === 'no IndexedDB') await ctx.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }));
  // (The interrupted load: while `__harness_block` is set, removing the drafts' keys does nothing, as if the tab closed
  // right after the write.)
  await ctx.addInitScript(() => {
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) {
      if (this === window.localStorage && /^cs\.editor\.(drafts|autosave)$/.test(k) && window.localStorage.getItem('__harness_block')) return;
      return remove.call(this, k);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let idbTime = null;
  if (a.idb) {
    await page.goto(`${BASE}/?mode=editor&test=1`);
    await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
    idbTime = await page.evaluate(async ([id, text]) => {
      const L = await import('/src/localMaps.ts');
      await L.initLocalMaps();
      await L.writeDraftText(id, 'x', text);
      return L.listDraftEntries().find((d) => (d.key ?? d.id) === id).savedAt;
    }, [a.idb[0], doc(a.idb[0], a.idb[1])]);
  } else await page.goto(`${BASE}/verify.html`);
  const seeded = {};
  for (const [id, n] of [...a.list, ...(a.autosave ? [a.autosave] : []), ...(a.idb ? [a.idb] : [])].map((e) => [e[0], e[1]])) seeded[n] = doc(id, n);
  const listJson = `[${a.list.map(([id, n, at]) => entry(id, n, at === 'IDB_TIME' ? idbTime : at)).join(',')}]`;
  await page.evaluate(([list, auto]) => {
    localStorage.setItem('cs.editor.drafts', list);
    if (auto) localStorage.setItem('cs.editor.autosave', auto);
    localStorage.setItem('__harness_block', '1');
  }, [listJson, a.autosave ? entry(...a.autosave) : null]);
  // The interrupted load.
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  if (a.discard)
    await page.evaluate(async (id) => {
      const L = await import('/src/localMaps.ts');
      await L.initLocalMaps();
      await L.deleteDraft(L.listDraftEntries().find((d) => d.id === id).key ?? id);
    }, a.discard);
  const interrupted = await look(page);
  await page.evaluate(() => localStorage.removeItem('__harness_block'));
  const steps = [['interrupted load', interrupted]];
  for (const step of ['reload', 'reload again']) {
    await page.reload();
    await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
    steps.push([step, await look(page)]);
  }
  await ctx.close();
  const out = [];
  for (const [step, f] of steps) {
    const byText = (n) => f.listed.filter((d) => d.text === seeded[n]);
    const missing = a.want.filter((n) => byText(n).length === 0);
    const dupes = a.want.filter((n) => byText(n).length > 1).map((n) => `${n}×${byText(n).length}`);
    const back = (a.gone ?? []).filter((n) => byText(n).length > 0 && step !== 'interrupted load');
    const strays = f.listed.filter((d) => !Object.values(seeded).includes(d.text)).map((d) => d.key);
    out.push({ step, ok: missing.length === 0 && strays.length === 0, text: `${step}: [${f.listed.map((d) => `${d.key}=${JSON.parse(d.text ?? 'null')?.metadata?.name ?? '(unreadable)'}`).join(', ')}]${missing.length ? ` MISSING ${missing}` : ''}${dupes.length ? ` · duplicates ${dupes}` : ''}${back.length ? ` · discarded back: ${back}` : ''} · fallback keys ${f.ls.drafts === null && f.ls.autosave === null ? 'removed' : `left (${[f.ls.drafts !== null && 'drafts', f.ls.autosave !== null && 'autosave'].filter(Boolean)})`}` });
  }
  return { name, path, out, errors };
}

let pass = 0;
let all = 0;
for (const path of ['IndexedDB', 'no IndexedDB'])
  for (const name of Object.keys(ARRANGEMENTS)) {
    if (ARRANGEMENTS[name].paths && !ARRANGEMENTS[name].paths.includes(path)) continue;
    const r = await run(name, path);
    for (const o of r.out) {
      all++;
      if (o.ok && !r.errors.length) pass++;
      console.log(`${o.ok && !r.errors.length ? 'PASS' : 'FAIL'} ${path} · ${name} · ${o.text}`);
    }
    if (r.errors.length) console.log(`  page errors: ${r.errors.join(' | ')}`);
  }
console.log(`${pass}/${all}`);
await browser.close();
