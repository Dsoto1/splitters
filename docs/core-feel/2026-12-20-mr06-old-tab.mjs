// MR06 old tab beside a new tab (2026-12-20; GPT MASTER "MR06/MR05 · B core-feel"; the lead's order 20:40). A tab still
// running a build from before the library's write tokens (MR05 store side, 2a4c9f613; the old build is 7c5162756)
// saves the same map as a tab running main. Both builds are served from one origin (old under /old/, main under /;
// Vite dev servers behind a small same-origin proxy), so both tabs share localStorage and IndexedDB. One browser
// profile, two pages. map_x is saved as Alpha by the new tab, then:
//   new-then-old  both open map_x; the new tab edits (New edit, unsaved); the old tab edits and saves (Old edit); then
//                 the new tab saves: it must ask (Saved somewhere else), not overwrite. Cancel.
//   old-then-new  both open map_x; the old tab edits (Old edit, unsaved); the new tab edits and saves (New edit); then
//                 the old tab saves: it must ask. Cancel.
//   replace       as new-then-old, but the new tab answers Replace it: Old edit must stay in Versions.
//   old-replace   as old-then-new, but the old tab answers Replace it: New edit must stay in Versions.
// Each case: the question asked (or none), then on a fresh new-build page: map_x's saved bytes, its versions and every
// draft. Alpha, Old edit and New edit must each be somewhere (saved, a version, a draft, or still on the asking tab's
// screen). Both builds' page errors are reported.
// Run: `BASE=http://127.0.0.1:<proxy port> CHROMIUM=<chrome> node <this file>`.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:47430';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const MOD = { new: '/src/localMaps.ts', old: '/old/src/localMaps.ts' };
const URL_OF = { new: `${BASE}/?mode=editor&test=1`, old: `${BASE}/old/?mode=editor&test=1` };
let pass = 0;
let all = 0;

async function openTab(ctx, which, errors) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${which}: ${e.message}`));
  await page.goto(URL_OF[which]);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 180000 });
  return page;
}
const openMap = (page, which) =>
  page.evaluate(async (mod) => {
    const L = await import(mod);
    await L.initLocalMaps();
    if (!(await window.__editor.saving.openSaved('map_x', 'Alpha'))) throw new Error('map_x did not open');
    return window.__editor.doc.metadata.name;
  }, MOD[which]);
const rename = (page, name) =>
  page.evaluate((name) => window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name } }), name);
// Save; if a question opens, answer it (choice by its button text) and wait for the save to end.
async function save(page, answer) {
  const done = page.evaluate(() => window.__editor.saving.save().then((r) => ({ r }), (e) => ({ e: String(e) })));
  const asked = await Promise.race([
    done.then(() => null),
    page.waitForSelector('#ed-ask-dialog[open]', { timeout: 15000 }).then(async () => page.textContent('#ed-ask-title')),
  ]);
  if (asked) await page.click(`#ed-ask-dialog[open] button:has-text("${answer}")`);
  const r = await done;
  const screen = await page.evaluate(() => ({ name: window.__editor.doc.metadata.name, dirty: window.__editor.saving.isDirty() }));
  return { asked, saved: r.r, error: r.e, screen };
}
const settle = (page, ms = 1500) => page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);

async function stores(ctx) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const r = await p.evaluate(async (mod) => {
    const L = await import(mod);
    await L.initLocalMaps();
    const name = (t) => {
      try {
        return t ? JSON.parse(t).metadata.name : null;
      } catch {
        return '(unreadable)';
      }
    };
    const saved = name(await L.readLocalMap('map_x'));
    const versions = await Promise.all(L.listVersions('map_x').map(async (v) => name(await L.readVersionText(v.key))));
    const drafts = await Promise.all(L.listDraftEntries().map(async (d) => `${d.key ?? d.id}=${name(await L.readDraftText(d.key ?? d.id))}`));
    return { saved, versions, drafts };
  }, MOD.new);
  await p.close();
  return r;
}

async function run(name, first, second, answer) {
  // first: the tab that edits and waits; second: the tab that edits and saves in between.
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  const errors = [];
  const seed = await openTab(ctx, 'new', errors);
  await seed.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const doc = JSON.parse(JSON.stringify(window.__editor.doc));
    doc.metadata = { ...doc.metadata, id: 'map_x', name: 'Alpha', updatedAt: '2026-12-20T10:00:00.000Z' };
    const r = await L.saveLocalMapChecked({ id: 'map_x', name: 'Alpha', updatedAt: doc.metadata.updatedAt }, JSON.stringify(doc), { base: null, maxFormat: 999 });
    if (!r.ok) throw new Error(`seed: ${JSON.stringify(r)}`);
  });
  await seed.close();
  const label = { new: 'New edit', old: 'Old edit' };
  const A = await openTab(ctx, first, errors);
  const B = await openTab(ctx, second, errors);
  await openMap(A, first);
  await openMap(B, second);
  await rename(A, label[first]);
  await settle(A);
  await rename(B, label[second]);
  const between = await save(B, 'Cancel');
  await settle(B);
  const last = await save(A, answer);
  await settle(A, 2500);
  const onScreen = last.screen.dirty ? last.screen.name : null;
  await A.close();
  await B.close();
  const s = await stores(ctx);
  await ctx.close();
  const where = (n) =>
    [s.saved === n && 'saved', s.versions.includes(n) && 'a version', s.drafts.some((d) => d.endsWith(`=${n}`)) && 'a draft', onScreen === n && 'on screen'].filter(Boolean);
  const lost = ['Alpha', 'Old edit', 'New edit'].filter((n) => where(n).length === 0);
  const askedOk = !!last.asked;
  const ok = askedOk && lost.length === 0 && !errors.length && between.saved === true && !between.asked;
  all++;
  if (ok) pass++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${name} · ${second} tab's save: ${between.saved ? 'saved' : 'NOT saved'}${between.asked ? ` (asked "${between.asked}")` : ''} · ${first} tab's save: ${last.asked ? `asked "${last.asked}", ${answer}` : 'NO QUESTION'} → ${last.saved ? 'saved' : 'not saved'} · saved ${s.saved} · versions [${s.versions}] · drafts [${s.drafts}] · ${['Alpha', 'Old edit', 'New edit'].map((n) => `${n}: ${where(n).join('+') || 'LOST'}`).join(' · ')}`,
  );
  if (errors.length) console.log(`  page errors: ${errors.join(' | ')}`);
}

await run('new-then-old', 'new', 'old', 'Cancel');
await run('old-then-new', 'old', 'new', 'Cancel');
await run('replace', 'new', 'old', 'Replace it');
await run('old-replace', 'old', 'new', 'Replace it');
console.log(`${pass}/${all}`);
await browser.close();
