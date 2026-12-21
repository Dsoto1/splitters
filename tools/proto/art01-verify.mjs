// Proto (proto/art01-verify, notes only, never merges): ART01's three grounds through the real MapMaker.
// Paints Red Clay, River Silt and Rippled Sand in a disposable draft (its own id), a Dressed Limestone path across them
// as the control; Undo/Redo; Save, reload, reopen; Export, re-Import; PLAY TEST: the surface struck, the impact sound,
// a round landed (its hole), the footstep under each; then an old map (maps/dustwater.json, read only) imported, edited,
// undone, saved under its own id and reopened. Pictures: docs/design/art/2026-12-21-art01-verify/*.jpg.
// Usage: CLIENT=http://127.0.0.1:5491 node tools/proto/art01-verify.mjs  (a vite dev server or preview on that port)
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CLIENT = process.env.CLIENT ?? 'http://127.0.0.1:5491';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PICS = `${ROOT}docs/design/art/2026-12-21-art01-verify`;
const OUT = process.env.OUT ?? `${ROOT}tools/proto/art01-verify.result.json`;
mkdirSync(PICS, { recursive: true });

const GROUNDS = [
  { id: 'core.red_clay', name: 'Red Clay', x: -22, surface: 'dirt', step: 'footstep.dirt' },
  { id: 'core.river_silt', name: 'River Silt', x: 0, surface: 'sand', step: 'footstep.dirt' },
  { id: 'core.rippled_sand', name: 'Rippled Sand', x: 22, surface: 'sand', step: 'footstep.dirt' },
];
const Z = 20;
const SHIPPED = new Set(readdirSync(`${ROOT}maps`).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(readFileSync(`${ROOT}maps/${f}`, 'utf8')).metadata?.id ?? f.slice(0, -5); } catch { return f.slice(0, -5); } }));

const results = [];
function check(ok, what, evidence) {
  results.push({ ok: !!ok, what, evidence });
  console.error(`${ok ? 'PASS' : 'FAIL'} ${what} ${evidence !== undefined ? JSON.stringify(evidence) : ''}`);
}
// (Frames, or at most 3 s: a page whose loop is parked must not hang the run.)
const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let k = 0; setTimeout(r, 3000); const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const t0 = Date.now();
const step = (what) => console.error(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${what}`);
async function fileItem(page, id) {
  if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn');
  await page.click(`#${id}`);
}
// The 3D view alone: MapMaker's panels (and the match's HUD) hidden for the picture, then shown again.
async function pic(page, name) {
  await page.addStyleTag({ content: '#editor, #hud, #ed-toast { visibility: hidden !important; }' }).then((h) => h.evaluate((el) => el.setAttribute('data-proto-pic', '1')));
  await frames(page, 2);
  await page.locator('#view').screenshot({ path: `${PICS}/${name}.jpg`, type: 'jpeg', quality: 72 }).catch((e) => console.error('shot failed', name, e.message));
  await page.evaluate(() => document.querySelectorAll('[data-proto-pic]').forEach((el) => el.remove()));
}
async function settleTextures(page) {
  // Patterned grounds are painted on the client: wait for the scene to finish loading, then a few frames.
  await page.waitForFunction(() => { const s = (window.__editor?.view ?? window.__cs?.view)?.scene; return !s || s.isReady(); }, null, { timeout: 30000 }).catch(() => {});
  await frames(page, 8);
}
async function editorCam(page, pos, yaw, pitch) {
  await page.evaluate(([p, yaw, pitch]) => {
    const v = window.__editor.view;
    v.camera.position.set(p[0], p[1], p[2]);
    v.yaw = yaw;
    v.pitch = pitch;
    v.applyCamera();
  }, [pos, yaw, pitch]);
  await frames(page, 4);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1100, height: 700 }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(30000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
try {
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });

  step('new map');
  // ---- A new 96 m map, the starter room only.
  await fileItem(page, 'ed-new');
  await page.click('#ed-new-sizes [data-size="96"]');
  await page.selectOption('#ed-new-start', 'empty');
  await page.click('#ed-new-create');
  await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1, null, { timeout: 10000 });
  const fresh = await page.evaluate(() => ({ id: window.__editor.doc.metadata.id, theme: window.__editor.doc.terrain.groundTheme, spawns: window.__editor.doc.entities.filter((e) => e.kind === 'spawn').length }));
  console.log('new map', fresh);
  // The Dressed Limestone path (the control) across all three grounds, a spawn and a tower to look down from in play.
  await page.evaluate(([z]) => {
    const ed = window.__editor;
    const block = (id, position, size, material) => ({ id, kind: 'block', position, size, yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    const doc = structuredClone(ed.doc);
    doc.classicStructure.tiles = [{ id: 'tile_starter', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }];
    ed.saving.replaceDocument(doc);
    ed.history.execute('Place', { kind: 'addEntities', entities: [block('art01_path', [0, 0, z], [62, 0.1, 2.5], 'core.pbr_limestone'), block('art01_tower', [0, 0, z + 18], [3, 12, 3], null)] });
    ed.setSelection({ tiles: [], entities: [] });
  }, [Z]);
  await editorCam(page, [0, 110, Z], 0, -1.5);

  step('paint');
  // ---- Ground paint (Shift+B): each ground, two dabs (radius 8) along the path.
  await page.keyboard.press('Shift+KeyB');
  await frames(page, 3);
  const palette = await page.evaluate(() => [...document.querySelectorAll('#ed-tr-materials [data-ground]')].map((b) => b.dataset.ground));
  check(GROUNDS.every((g) => palette.includes(g.id)), 'Ground paint offers all three ART01 grounds', { offered: palette.length, art01: GROUNDS.map((g) => palette.includes(g.id)) });
  const undoLabels = [];
  for (const g of GROUNDS) {
    // Picked by clicking its swatch, as a map maker would.
    const sw = `#ed-tr-materials [data-ground="${g.id}"]`;
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sw);
    await page.click(sw);
    await page.evaluate(() => window.__editor.terrain.setBrushRadius(8));
    const picked = await page.evaluate(() => window.__editor.terrain.terrainMaterial);
    check(picked === g.id, `clicking ${g.name}'s swatch picks it`, picked);
    for (const dz of [-6, 6]) {
      const p = await page.evaluate(([x, z]) => window.__editor.view.project({ x, y: 0, z }), [g.x, Z + dz]);
      const onCanvas = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'view', [p.x, p.y]);
      if (!onCanvas) console.error('dab not on the canvas', g.id, dz, p);
      await page.mouse.move(p.x, p.y);
      await frames(page, 2);
      await page.mouse.down();
      await page.mouse.up();
      await frames(page, 2);
    }
    undoLabels.push(await page.evaluate(() => window.__editor.history.undoLabel));
  }
  const painted = await page.evaluate((gs) => {
    const t = window.__editor.doc.terrain;
    const counts = {};
    for (const g of gs) { const k = (t.grounds ?? []).indexOf(g) + 1; counts[g] = k ? t.materials.filter((m) => m === k).length : 0; }
    return { grounds: t.grounds, counts, materials: t.materials.join(',') };
  }, GROUNDS.map((g) => g.id));
  check(GROUNDS.every((g) => painted.counts[g.id] > 20), 'each ground painted on the terrain (cells per ground)', { grounds: painted.grounds, counts: painted.counts, undo: undoLabels });

  // Undo takes the last stroke back, Redo puts it back.
  const beforeUndo = painted.materials;
  await page.mouse.move(550, 350);
  await page.keyboard.press('Control+KeyZ');
  await frames(page, 2);
  const undone = await page.evaluate(() => window.__editor.doc.terrain.materials.join(','));
  await page.keyboard.press('Control+KeyY');
  await frames(page, 2);
  const redone = await page.evaluate(() => window.__editor.doc.terrain.materials.join(','));
  check(undone !== beforeUndo && redone === beforeUndo, 'Undo takes the last ground stroke back, Redo restores it', { undoLabelAfterRedo: await page.evaluate(() => window.__editor.history.undoLabel) });

  step('editor pictures');
  // Pictures in the editor: overhead and near (eye height, looking along the path).
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__editor.setTool?.({ kind: 'select' }));
  await editorCam(page, [0, 46, Z], 0, -1.5);
  await settleTextures(page);
  await pic(page, 'editor-overhead');
  for (const g of GROUNDS) {
    await editorCam(page, [g.x, 18, Z - 6], 0, -1.5);
    await settleTextures(page);
    await pic(page, `editor-${g.id.slice(5)}-overhead`);
    await editorCam(page, [g.x - 3, 1.7, Z - 5], Math.atan2(3, 5), -0.3);
    await settleTextures(page);
    await pic(page, `editor-${g.id.slice(5)}-near`);
  }

  step('save');
  // ---- Save under its own id, reload, reopen.
  await fileItem(page, 'ed-save');
  await page.waitForSelector('#ed-save-dialog[open]', { timeout: 5000 });
  await page.fill('#ed-save-name', 'ART01 verify draft');
  await page.click('#ed-save-ok');
  const savedOk = await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'), null, { timeout: 20000 }).then(() => true, () => false);
  if (!savedOk) console.error('save state', JSON.stringify(await page.evaluate(() => ({ dialogs: [...document.querySelectorAll('dialog[open]')].map((d) => d.id + ': ' + d.textContent.replace(/\s+/g, ' ').slice(0, 300)), toast: document.getElementById('ed-toast')?.textContent, dirty: document.getElementById('ed-dirty')?.className, id: window.__editor.doc.metadata.id, name: window.__editor.doc.metadata.name }))));
  const saved = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  check(!SHIPPED.has(saved.metadata.id), 'Save gives the draft its own id (not a shipped map id)', { id: saved.metadata.id, name: saved.metadata.name, shippedIds: SHIPPED.size });
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await fileItem(page, 'ed-open');
  await page.waitForSelector('#ed-library li', { timeout: 10000 });
  const rows = await page.$$eval('#ed-library li', (ls) => ls.map((l) => l.textContent.slice(0, 60)));
  await page.click('#ed-library li:not(.draft):has-text("ART01 verify draft") > button:first-of-type');
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, saved.metadata.id, { timeout: 15000 }).catch(() => {});
  const reopened = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  check(reopened.metadata.id === saved.metadata.id && JSON.stringify(reopened.terrain.grounds) === JSON.stringify(saved.terrain.grounds) && reopened.terrain.materials.join() === saved.terrain.materials.join(), 'reload + Open… brings the map back with the same grounds and cells', { rows: rows.slice(0, 3), grounds: reopened.terrain.grounds });
  await editorCam(page, [0, 46, Z], 0, -1.5);
  await settleTextures(page);
  await pic(page, 'editor-reopened-overhead');

  step('export');
  // ---- Export, then Import the file.
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('ed-export').click())]);
  const text = readFileSync(await download.path(), 'utf8');
  const exported = JSON.parse(text);
  writeFileSync(`${process.env.SCRATCH ?? '/tmp'}/art01-verify-export.cmap.json`, text);
  check(exported.metadata.id === saved.metadata.id && GROUNDS.every((g) => exported.terrain.grounds.includes(g.id)), 'Export writes the grounds by id', { file: download.suggestedFilename(), formatVersion: exported.formatVersion, bytes: text.length, grounds: exported.terrain.grounds });
  // New map first (so the Import is a real load), then Import.
  await fileItem(page, 'ed-new');
  await page.click('#ed-new-sizes [data-size="96"]');
  await page.click('#ed-new-create');
  await page.waitForFunction((id) => window.__editor.doc.metadata.id !== id, saved.metadata.id, { timeout: 10000 }).catch(() => {});
  await page.setInputFiles('#ed-import-file', { name: download.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, saved.metadata.id, { timeout: 15000 }).catch(() => {});
  const imported = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  // (Compared key by key, as e2e's round trips do: the order of an object's keys is not part of the map.)
  const canon = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  check(imported.metadata.id === saved.metadata.id && JSON.stringify(imported.terrain.grounds) === JSON.stringify(saved.terrain.grounds) && imported.terrain.materials.join() === saved.terrain.materials.join() && canon(imported.entities) === canon(saved.entities) && canon(imported.terrain) === canon(saved.terrain), 'Import of the exported file gives the same grounds, cells and blocks', { id: imported.metadata.id, name: imported.metadata.name, grounds: imported.terrain.grounds, sameCells: imported.terrain.materials.join() === saved.terrain.materials.join(), sameEntities: canon(imported.entities) === canon(saved.entities), sameTerrain: canon(imported.terrain) === canon(saved.terrain), sameKeyOrder: JSON.stringify(imported.entities) === JSON.stringify(saved.entities), counts: [saved.entities.length, imported.entities.length] });

  step('play');
  // ---- PLAY TEST: surfaces, impacts, footsteps, a round landed in each ground; the limestone path as the control.
  await page.click('#ed-test');
  const started = await page.waitForFunction(() => window.__cs?.local && window.__cs.view?.surfaces, null, { timeout: 90000 }).then(() => true, () => false);
  check(started, 'PLAY TEST starts on the painted map');
  if (started) {
    await frames(page, 10);
    const probes = await page.evaluate(([gs, z]) => {
      const cs = window.__cs, view = cs.view;
      const at = (x, zz) => {
        const eye = { x, y: 30, z: zz };
        const hit = view.raycastLevel(eye, { x: 0, y: -1, z: 0 }, 60);
        return hit ? { eye, to: { x, y: eye.y - hit.dist - 0.05, z: zz }, top: eye.y - hit.dist } : null;
      };
      const probe = (label, x, zz) => {
        const p = at(x, zz);
        if (!p) return { label, found: false };
        const surface = view.surfaceStruck(p.eye, p.to);
        const sound = cs.sfx.worldImpact?.(p.eye, p.to) ?? null;
        const step = cs.sfx.stepSound?.({ x, y: p.top + 0.05, z: zz }) ?? null;
        const before = view.impacts.holesInLevel;
        view.landRound({ eye: p.eye, to: p.to, victim: null, zone: 0, strength: 1 });
        return { label, found: true, y: Math.round(p.top * 100) / 100, surface, impactSound: sound, footstep: step, holes: view.impacts.holesInLevel - before, holeTint: view.impacts.holeTint().map((v) => Math.round(v * 100) / 100) };
      };
      return [...gs.map((g) => probe(g.id, g.x, z - 6)), probe('core.pbr_limestone (path)', 0, z), probe('base ground', 40, -40)];
    }, [GROUNDS, Z]);
    for (const g of GROUNDS) {
      const p = probes.find((q) => q.label === g.id);
      check(p?.found && p.surface === g.surface && p.footstep === g.step && p.holes === 1, `${g.name} in play: ${g.surface} impacts, ${g.step}, a hole left`, p);
    }
    const lime = probes.find((q) => q.label.startsWith('core.pbr_limestone'));
    check(lime?.found && lime.surface === 'stone' && lime.footstep === 'footstep', 'Dressed Limestone path (control) in play: stone, plain footsteps', lime);
    console.log('base ground', JSON.stringify(probes.at(-1)));
    // Pictures in play: from the tower (overhead) and near each ground at eye height.
    const shotPlay = async (name, x, y, z, yaw, pitch) => {
      // Moved in the match itself (where it runs: window.__sim.eval, the worker's test hook); the client follows.
      await page.evaluate(async ([x, y, z]) => window.__sim.eval('(m, me, a) => { me.move = { pos: a, velY: 0, grounded: false }; return true; }', { x, y, z }), [x, y, z]);
      await page.waitForFunction(([x, z]) => { const p = window.__cs.local.state.pos; return Math.hypot(p.x - x, p.z - z) < 0.6; }, [x, z], { timeout: 10000 }).catch(() => {});
      await page.evaluate(([yaw, pitch]) => { window.__cs.input.yaw = yaw; window.__cs.input.pitch = pitch; }, [yaw, pitch]);
      await frames(page, 10);
      await settleTextures(page);
      const where = await page.evaluate(() => { const p = window.__cs.local.state.pos; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +window.__cs.input.yaw.toFixed(2), pitch: window.__cs.input.pitch }; });
      await pic(page, name);
      return where;
    };
    const tower = await shotPlay('play-tower-overhead', 0, 12.05, Z + 18, Math.PI, -0.75);
    console.log('tower shot at', JSON.stringify(tower));
    for (const g of GROUNDS) {
      const w = await shotPlay(`play-${g.id.slice(5)}-near`, g.x - 4, 0.05, Z - 12, Math.atan2(4, 12), -0.35);
      console.log(g.id, 'near shot at', JSON.stringify(w));
    }
    // (The local player may be pulled back by the match; the positions above are logged as evidence.)
    // Back to MapMaker.
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('editor').hidden, null, { timeout: 30000 }).catch(() => {});
  }

  step('old map');
  // ---- An old map that doesn't use them: maps/dustwater.json (format 50, Desert ground theme), read, never written.
  // (A fresh MapMaker page: the Test's pause menu may still hold the page.)
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  const oldText = readFileSync(`${ROOT}maps/dustwater.json`, 'utf8');
  const old = JSON.parse(oldText);
  await page.setInputFiles('#ed-import-file', { name: 'dustwater.json', mimeType: 'application/json', buffer: Buffer.from(oldText) });
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, old.metadata.id, { timeout: 30000 }).catch(() => {});
  const loaded = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  check(loaded.metadata.id === old.metadata.id && JSON.stringify(loaded.terrain.grounds) === JSON.stringify(old.terrain.grounds) && loaded.terrain.materials.join() === old.terrain.materials.join() && loaded.terrain.groundTheme === old.terrain.groundTheme, 'an old map (dustwater, format 50) imports with its grounds and cells unchanged', { formatVersionFile: old.formatVersion, formatVersionLoaded: loaded.formatVersion, grounds: loaded.terrain.grounds, theme: loaded.terrain.groundTheme, art01Used: GROUNDS.some((g) => (loaded.terrain.grounds ?? []).includes(g.id)) });
  // Give it its own id before anything is saved (never over a shipped id).
  await page.evaluate(() => {
    const ed = window.__editor;
    const doc = structuredClone(ed.doc);
    doc.metadata.id = 'proto_art01_oldmap';
    doc.metadata.name = 'ART01 verify old map copy';
    ed.saving.replaceDocument(doc);
  });
  const base = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  // An edit (Ground paint with a ground it already has) and Undo.
  await page.keyboard.press('Shift+KeyB');
  await page.evaluate(() => { window.__editor.terrain.terrainMaterial = 'core.pbr_rock'; window.__editor.terrain.setBrushRadius(6); });
  await editorCam(page, [0, 70, 0], 0, -1.5);
  const pc = await page.evaluate(() => window.__editor.view.project({ x: 0, y: 0, z: 0 }));
  await page.mouse.move(pc.x, pc.y);
  await frames(page, 2);
  await page.mouse.down();
  await page.mouse.up();
  await frames(page, 2);
  const editedOld = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  await page.keyboard.press('Control+KeyZ');
  await frames(page, 2);
  const undoneOld = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  check(editedOld !== base && undoneOld === base, 'old map: a ground stroke then Undo leaves it exactly as loaded');
  await fileItem(page, 'ed-save');
  await page.waitForSelector('#ed-save-dialog[open]', { timeout: 5000 }).then(async () => { await page.fill('#ed-save-name', 'ART01 verify old map copy'); await page.click('#ed-save-ok'); }, () => {});
  await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
  const savedOldId = await page.evaluate(() => window.__editor.doc.metadata.id);
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await fileItem(page, 'ed-open');
  await page.waitForSelector('#ed-library li', { timeout: 10000 });
  await page.click('#ed-library li:not(.draft):has-text("ART01 verify old map copy") > button:first-of-type');
  await page.waitForFunction(() => window.__editor.doc.metadata.id === 'proto_art01_oldmap', null, { timeout: 15000 }).catch(() => {});
  const reold = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  check(savedOldId === 'proto_art01_oldmap' && reold.metadata.id === 'proto_art01_oldmap' && JSON.stringify(reold.terrain.grounds) === JSON.stringify(old.terrain.grounds) && reold.terrain.materials.join() === old.terrain.materials.join(), 'old map: saved under its own id and reopened, grounds and cells as in maps/dustwater.json', { savedOldId, grounds: reold.terrain.grounds });
  await editorCam(page, [0, 90, 0], 0, -1.5);
  await settleTextures(page);
  await pic(page, 'editor-oldmap-dustwater-overhead');
  check(errors.length === 0, 'no page errors', errors.slice(0, 5));
} catch (e) {
  check(false, 'script ran to the end', String(e.stack ?? e).slice(0, 800));
} finally {
  writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), results, errors }, null, 2));
  await browser.close();
}
