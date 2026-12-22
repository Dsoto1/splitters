// PROTO (proto/art02-g3, never merged): the two AS-E1/E2 checks left open on main (docs/design/art/
// 2026-12-21-art02-main-verify.md, "Not covered"): a set piece's own option switched Off on one of two copies, and both
// copies in PLAY TEST. A set piece of two painted wall blocks (jade, lapis), its jade part under a "Band" option, placed
// twice; copy 2's Band set to Off in the inspector; saved, the page reloaded, opened again; then PLAY TEST: copy 1's
// jade wall is there, solid and struck as stone, copy 2's is gone (nothing drawn, nothing hit), the lapis walls stand on both.
//   CLIENT=http://127.0.0.1:<port> [OUT=<json>] [PICS=<dir>] node tools/proto/as-e-copies.mjs   (a preview of this build)
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const CLIENT = process.env.CLIENT ?? 'http://127.0.0.1:5593';
const PICS = process.env.PICS ?? '/tmp/as-e';
mkdirSync(PICS, { recursive: true });
const results = [];
const check = (ok, what, evidence) => { results.push({ ok: !!ok, what, evidence }); console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${evidence === undefined ? '' : JSON.stringify(evidence)}`); };
const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let k = 0; setTimeout(r, 4000); const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
try {
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 300000 });
  await page.click('#ed-file-btn'); await page.click('#ed-new');
  await page.click('#ed-new-sizes [data-size="96"]'); await page.selectOption('#ed-new-start', 'empty'); await page.click('#ed-new-create');
  await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1);
  await page.evaluate(() => {
    const ed = window.__editor;
    const block = (id, position, material) => ({ id, kind: 'block', position, size: [5, 3, 0.4], yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    const doc = structuredClone(ed.doc); doc.classicStructure.tiles = []; ed.saving.replaceDocument(doc);
    ed.history.execute('Place', { kind: 'addEntities', entities: [block('ase_jade', [2, 0, 2], 'core.jade_band'), block('ase_lapis', [8, 0, 2], 'core.lapis_fan')] });
    ed.setTool?.({ kind: 'select' }); ed.showPane?.('setpieces'); ed.setSelection({ tiles: [], entities: ['ase_jade', 'ase_lapis'], setPieces: [] });
  });
  await frames(page);
  if (await page.isEnabled('#ed-sp-save').catch(() => false)) await page.click('#ed-sp-save'); else await page.evaluate(() => window.__editor.pieces.saveSelectionDialog());
  await page.waitForSelector('#ed-sp-save-dialog[open]');
  await page.fill('#ed-sp-save-name', 'AS-E copies'); await page.click('#ed-sp-save-ok'); await frames(page);
  const made = await page.evaluate(() => {
    const ed = window.__editor; const id = [...ed.pieces.myPieces.values()].find((d) => d.displayName === 'AS-E copies')?.id;
    ed.pieces.placeSetPiece(id, 2, 3, 0); ed.pieces.placeSetPiece(id, 4, 3, 0);
    // (The source blocks go: only the two copies are left.)
    ed.history.execute('Delete', { kind: 'removeEntities', entities: ed.doc.entities.filter((e) => e.id === 'ase_jade' || e.id === 'ase_lapis') });
    return { id, copies: ed.doc.setPieces.filter((p) => p.piece === id).map((p) => p.id), left: ed.doc.entities.filter((e) => e.id.startsWith('ase_')).length };
  }).catch((e) => ({ error: e.message }));
  check(made.copies?.length === 2, 'two copies of a map\'s own set piece placed', made);
  const [c1, c2] = made.copies;
  const select = async (c) => { await page.evaluate((c) => window.__editor.setSelection({ tiles: [], entities: [], setPieces: [c] }), c); await frames(page); };
  await select(c1);
  const idx = await page.evaluate((id) => window.__editor.doc.setPieceDefs.find((d) => d.id === id).parts.findIndex((q) => q.material === 'core.jade_band'), made.id);
  await page.check(`#ed-sp-def-picks input[data-pick="${idx}"]`); await page.fill('#ed-sp-opt-name', 'Band'); await page.click('#ed-sp-make-option'); await frames(page);
  await select(c2);
  const offers = await page.evaluate(() => { const s = document.querySelector('#ed-inspector select[data-option="band"]'); return s ? [...s.options].map((o) => o.value) : null; });
  await page.selectOption('#ed-inspector select[data-option="band"]', 'off'); await frames(page);
  const state = () => page.evaluate(([c1, c2]) => {
    const d = window.__editor.doc, v = window.__editor.viewDoc; const opt = (c) => d.setPieces.find((p) => p.id === c)?.overrides?.options ?? null;
    const mats = (c) => v.entities.filter((e) => e.id.startsWith(`sp_${c}_`)).map((e) => e.material).sort();
    const at = (c, m) => { const e = v.entities.find((e) => e.id.startsWith(`sp_${c}_`) && e.material === m); return e ? e.position : null; };
    return { opt: [opt(c1), opt(c2)], mats: [mats(c1), mats(c2)], jade1: at(c1, 'core.jade_band'), lapis1: at(c1, 'core.lapis_fan'), lapis2: at(c2, 'core.lapis_fan') };
  }, [c1, c2]);
  const a = await state();
  check(offers?.includes('off') && a.mats[0].includes('core.jade_band') && !a.mats[1].includes('core.jade_band') && a.mats.every((m) => m.includes('core.lapis_fan')), 'Band Off on copy 2 only: its jade part goes, copy 1 keeps it, both keep the lapis', { offers, ...a });
  await page.keyboard.press('Control+KeyZ'); await frames(page); const undone = await state(); await page.keyboard.press('Control+KeyY'); await frames(page); const redone = await state();
  check(undone.mats[1].includes('core.jade_band') && !redone.mats[1].includes('core.jade_band'), 'Undo brings copy 2\'s band back, Redo takes it again');
  const text = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  await page.setInputFiles('#ed-import-file', { name: 'ase.json', mimeType: 'application/json', buffer: Buffer.from(text) }).catch(() => {});
  await frames(page, 6);
  const again = await state();
  check(JSON.stringify(again.mats) === JSON.stringify(a.mats) && again.opt[1]?.band === 'off', 'the map\'s file opened again: the option as it was on each copy', { opt: again.opt });
  await page.evaluate(() => { document.querySelectorAll('.toast').forEach((t) => t.remove()); });
  await page.click('#ed-test');
  const started = await page.waitForFunction(() => window.__cs?.local && window.__cs.view?.surfaces, null, { timeout: 240000 }).then(() => true, () => false);
  check(started, 'PLAY TEST starts with the two copies');
  if (started) {
    await frames(page, 12);
    // Copy 2's jade wall would stand as far from its lapis one as copy 1's does.
    const jade2 = [a.lapis2[0] + (a.jade1[0] - a.lapis1[0]), a.jade1[1], a.lapis2[2] + (a.jade1[2] - a.lapis1[2])];
    const probes = await page.evaluate(([spots]) => {
      const cs = window.__cs, v = cs.view;
      return spots.map(([label, p]) => {
        const eye = { x: p[0], y: 1.5, z: p[2] - 5 }; const hit = v.raycastLevel(eye, { x: 0, y: 0, z: 1 }, 6);
        const to = hit ? { x: eye.x, y: eye.y, z: eye.z + hit.dist + 0.05 } : null;
        return { label, hit: hit ? Math.round(hit.dist * 100) / 100 : null, surface: to ? v.surfaceStruck(eye, to) : null };
      });
    }, [[['copy 1 jade', a.jade1], ['copy 1 lapis', a.lapis1], ['copy 2 jade (off)', jade2], ['copy 2 lapis', a.lapis2]]]);
    const by = Object.fromEntries(probes.map((p) => [p.label, p]));
    const near = (p) => p.hit !== null && Math.abs(p.hit - 4.8) < 0.3 && p.surface === 'stone';
    check(near(by['copy 1 jade']) && near(by['copy 1 lapis']) && near(by['copy 2 lapis']) && by['copy 2 jade (off)'].hit === null, 'in play: three walls stand and are struck as stone; where copy 2\'s band is off there is nothing to hit', probes);
    const mid = [(a.lapis1[0] + a.lapis2[0]) / 2, 0.05, a.jade1[2] - 16];
    await page.evaluate(async (p) => window.__sim.eval('(m, me, a) => { me.move = { pos: { x: a[0], y: a[1], z: a[2] }, velY: 0, grounded: false }; return true; }', p), mid).catch(() => {});
    await page.evaluate(() => { window.__cs.input.yaw = 0; window.__cs.input.pitch = 0.03; }); await frames(page, 20);
    await page.addStyleTag({ content: '#hud, .toast, #crosshair, #countdown { visibility: hidden !important; }' });
    await page.screenshot({ path: `${PICS}/as-e-copies-play.jpg`, type: 'jpeg', quality: 82 });
  }
  check(errors.length === 0, 'no page errors', errors.slice(0, 4));
} catch (e) { check(false, 'the run', String(e).slice(0, 400)); } finally { await browser.close(); }
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 1) + '\n');
console.log(`${results.filter((r) => r.ok).length} / ${results.length}`);
