// Proto (proto/art02-verify, notes only, never merges): ART02's two wall finishes through the real MapMaker.
// Jade Stepped Band (core.jade_band, pattern stepped_band) and Lapis Fan Tile (core.lapis_fan, pattern fan_tile) in a
// disposable draft (its own id): Structure paint (Dress → Paint, B) offers both under All's Tile group; each is clicked
// onto a room's wall (room A jade, room B lapis) and onto a free wall block; a set piece's Materials role select offers
// both and takes one; Undo/Redo; Save, reload, reopen; Export, re-Import; PLAY TEST (the walls drawn, struck as stone,
// no page errors); then an old map (maps/dustwater.json, format 50, read only) imported, edited, undone, saved under its
// own id and reopened. Pictures: docs/design/art/2026-12-21-art02-verify/*.jpg (near and far, editor and play).
// Usage: CLIENT=http://127.0.0.1:5492 node tools/proto/art02-verify.mjs  (a vite dev server or preview on that port)
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CLIENT = process.env.CLIENT ?? 'http://127.0.0.1:5492';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PICS = `${ROOT}docs/design/art/2026-12-21-art02-verify`;
const OUT = process.env.OUT ?? `${ROOT}tools/proto/art02-verify.result.json`;
mkdirSync(PICS, { recursive: true });

// Room A (tile 0,0: x -4..4) wears the jade band, room B (tile 2,0: x 12..20) the lapis fan; each also on a free wall block.
const FINISHES = [
  { id: 'core.jade_band', name: 'Jade Stepped Band', pattern: 'stepped_band', room: 'art02_room_a', x: 0, block: 'art02_wall_jade', bx: 36 },
  { id: 'core.lapis_fan', name: 'Lapis Fan Tile', pattern: 'fan_tile', room: 'art02_room_b', x: 16, block: 'art02_wall_lapis', bx: 48 },
];
const IDS = FINISHES.map((f) => f.id);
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
// (Compared key by key, as e2e's round trips do: the order of an object's keys is not part of the map.)
const canon = (v) => JSON.stringify(v ?? null, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
async function fileItem(page, id) {
  if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn');
  await page.click(`#${id}`);
}
// The 3D view alone: MapMaker's panels (and the match's HUD) hidden for the picture, then shown again.
async function pic(page, name) {
  await page.addStyleTag({ content: '#editor, #hud, #ed-toast { visibility: hidden !important; }' }).then((h) => h.evaluate((el) => el.setAttribute('data-proto-pic', '1')));
  await frames(page, 2);
  await page.locator('#view').screenshot({ path: `${PICS}/${name}.jpg`, type: 'jpeg', quality: 80 }).catch((e) => console.error('shot failed', name, e.message));
  await page.evaluate(() => document.querySelectorAll('[data-proto-pic]').forEach((el) => el.remove()));
}
async function settleTextures(page) {
  // Patterned materials are painted on the client: wait for the scene to finish loading, then a few frames.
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
// What the map holds for the two finishes: room walls, the free blocks, the set piece's role.
const finishState = (page) =>
  page.evaluate(() => {
    const d = window.__editor.doc;
    const t = (id) => d.classicStructure.tiles.find((q) => q.id === id)?.surfaces?.walls ?? null;
    const e = (id) => { const b = d.entities.find((q) => q.id === id); return b ? { material: b.material ?? null, tint: b.tint ?? null } : null; };
    const sp = (d.setPieces ?? []).find((q) => q.id === 'art02_cage');
    return { roomA: t('art02_room_a'), roomB: t('art02_room_b'), wallJade: e('art02_wall_jade'), wallLapis: e('art02_wall_lapis'), cageRoles: sp?.overrides?.roles ?? null };
  });
// Click the middle of a wall face seen square on from `back` metres away (Structure paint must be the tool).
async function clickWall(page, x, z, back, y = 1.7) {
  await editorCam(page, [x, y, z - back], 0, 0);
  const p = await page.evaluate(([x, y, z]) => window.__editor.view.project({ x, y, z }), [x, y, z]);
  await page.mouse.move(p.x + 2, p.y + 2);
  await frames(page, 2);
  await page.mouse.move(p.x, p.y);
  await frames(page, 2);
  const target = await page.evaluate(() => { const t = window.__editor.paint.paintTarget(); return t && t.kind ? { kind: t.kind, slot: t.slot ?? null, id: t.tile?.id ?? t.block?.id ?? null } : t; });
  await page.mouse.click(p.x, p.y);
  await frames(page, 2);
  return target;
}

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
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
  // ---- A new 96 m map; two rooms, two free wall blocks (5 × 3 × 0.4 m), a Cage Block set piece. Laid out by code as
  // art01-verify did (the layout is not what is checked); every finish is then applied through MapMaker's own UI.
  await fileItem(page, 'ed-new');
  await page.click('#ed-new-sizes [data-size="96"]');
  await page.selectOption('#ed-new-start', 'empty');
  await page.click('#ed-new-create');
  await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1, null, { timeout: 10000 });
  await page.evaluate(([fs]) => {
    const ed = window.__editor;
    const block = (id, position, size) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    const doc = structuredClone(ed.doc);
    doc.classicStructure.tiles = [
      { id: 'art02_room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'art02_room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ];
    ed.saving.replaceDocument(doc);
    ed.history.execute('Place', { kind: 'addEntities', entities: fs.map((f) => block(f.block, [f.bx, 0, 0], [5, 3, 0.4])) });
    ed.history.execute('Place', { kind: 'addSetPieces', setPieces: [{ id: 'art02_cage', piece: 'setpiece.cage_block', x: 0, y: 3, z: 0, rotation: 0, mirror: false }] });
    ed.setSelection({ tiles: [], entities: [], setPieces: [] });
  }, [FINISHES]);
  const fresh = await page.evaluate(() => ({ id: window.__editor.doc.metadata.id, theme: window.__editor.doc.classicStructure.theme, spawns: window.__editor.doc.entities.filter((e) => e.kind === 'spawn').length, setPieces: (window.__editor.doc.setPieces ?? []).length }));
  console.log('new map', JSON.stringify(fresh));

  step('palette');
  // ---- 1. Structure paint (Dress → Paint): both finishes offered, under All in the Tile group.
  await page.click('#ed-modes [data-ws="props"]');
  await page.click('#ed-tb-paint');
  await frames(page, 3);
  const themedView = await page.evaluate((ids) => ids.map((id) => !document.querySelector(`#ed-materials [data-material="${id}"]`)?.classList.contains('mv-out')), IDS);
  await page.click('#ed-mat-view [data-mv="all"]');
  await frames(page, 2);
  const offered = await page.evaluate((ids) => {
    const box = document.getElementById('ed-materials');
    const kids = [...box.children];
    return ids.map((id) => {
      const b = box.querySelector(`[data-material="${id}"]`);
      if (!b) return { id, found: false };
      const i = kids.indexOf(b);
      const head = kids.slice(0, i).reverse().find((c) => c.classList.contains('mat-cat'))?.textContent ?? null;
      const img = b.querySelector('img');
      return { id, found: true, label: b.querySelector('.lbl')?.textContent, group: head, visible: getComputedStyle(b).display !== 'none' && !b.classList.contains('mv-out'), thumb: !!img?.src && img.src.startsWith('data:image'), thumbLoaded: !!img && img.complete && img.naturalWidth > 0 };
    });
  }, IDS);
  check(offered.every((o) => o.found && o.visible && o.group === 'Tile' && o.thumb && o.thumbLoaded) && offered[0].label === 'Jade Stepped Band' && offered[1].label === 'Lapis Fan Tile', 'Structure paint (All) offers both finishes in the Tile group, with their pictures', { offered, inThisMapsThemesView: themedView });
  // A picture of the two cards.
  await page.evaluate(() => document.querySelector('#ed-materials [data-material="core.jade_band"]')?.scrollIntoView({ block: 'center' }));
  await frames(page, 2);
  const cards = await page.evaluate((ids) => {
    const r = ids.map((id) => document.querySelector(`#ed-materials [data-material="${id}"]`).getBoundingClientRect());
    const x = Math.max(0, Math.min(...r.map((q) => q.left)) - 60), y = Math.max(0, Math.min(...r.map((q) => q.top)) - 140);
    return { x, y, width: Math.max(...r.map((q) => q.right)) + 60 - x, height: Math.max(...r.map((q) => q.bottom)) + 20 - y };
  }, IDS);
  await page.screenshot({ path: `${PICS}/palette-cards.jpg`, type: 'jpeg', quality: 85, clip: cards }).catch((e) => console.error('palette shot failed', e.message));

  step('apply');
  // ---- 2. Each finish clicked onto its room's south wall (outside face) and onto its free block, as a map maker would.
  const applied = [];
  for (const f of FINISHES) {
    await page.click(`#ed-materials [data-material="${f.id}"]`);
    const brush = await page.evaluate(() => ({ material: window.__editor.paint.paintStyle.material, label: document.getElementById('ed-brush-label')?.textContent, tool: window.__editor.tool?.kind }));
    check(brush.material === f.id && brush.tool === 'paint', `clicking ${f.name}'s card puts it on the brush`, brush);
    const roomTarget = await clickWall(page, f.x, -4, 10);
    const roomLabel = await page.evaluate(() => window.__editor.history.undoLabel);
    const blockTarget = await clickWall(page, f.bx, -0.2, 8, 1.5);
    applied.push({ id: f.id, roomTarget, blockTarget, undoLabelAfterRoom: roomLabel });
  }
  let st = await finishState(page);
  check(st.roomA?.material === 'core.jade_band' && st.roomB?.material === 'core.lapis_fan', 'each finish painted on its room\'s walls (surfaces.walls)', { roomA: st.roomA, roomB: st.roomB, applied });
  check(st.wallJade?.material === 'core.jade_band' && st.wallLapis?.material === 'core.lapis_fan', 'each finish painted on its free wall block', { wallJade: st.wallJade, wallLapis: st.wallLapis });

  // Set piece Materials (the Dress role pick in the inspector): both offered, each taken.
  await page.keyboard.press('Escape');
  await page.evaluate(() => { const ed = window.__editor; ed.setTool?.({ kind: 'select' }); ed.showPane?.('setpieces'); ed.setSelection({ tiles: [], entities: [], setPieces: ['art02_cage'] }); });
  await frames(page, 4);
  const roleSel = await page.waitForSelector('#ed-inspector select[data-role]', { timeout: 10000 }).then(() => true, () => false);
  const roles = roleSel ? await page.evaluate((ids) => [...document.querySelectorAll('#ed-inspector select[data-role]')].map((s) => ({ role: s.dataset.role, offers: ids.map((id) => { const o = [...s.options].find((q) => q.value === id); return o ? { text: o.text, group: o.parentElement?.label ?? null } : null; }) })), IDS) : [];
  const matRoles = roles.filter((r) => ['stone', 'trim', 'floor', 'paving', 'roof', 'wood', 'metal'].includes(r.role));
  const role = (matRoles.find((r) => r.role === 'stone') ?? matRoles.find((r) => r.role === 'trim') ?? matRoles[0])?.role ?? null;
  check(matRoles.length > 0 && matRoles.every((r) => r.offers.every((o) => o && o.group === 'Tile')), 'a set piece\'s Materials role selects offer both finishes (Tile group)', { roles });
  if (role) {
    for (const f of FINISHES) {
      await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: ['art02_cage'] }));
      await frames(page, 3);
      await page.selectOption(`#ed-inspector select[data-role="${role}"]`, f.id);
      await frames(page, 3);
      st = await finishState(page);
      const drawn = await page.evaluate((id) => {
        const v = window.__editor.viewDoc;
        const mats = new Set();
        for (const t of v.classicStructure.tiles.filter((t) => t.id.startsWith('sp_art02_cage_'))) for (const s of Object.values(t.surfaces ?? {})) if (s?.material) mats.add(s.material);
        for (const e of v.entities.filter((e) => e.id.startsWith('sp_art02_cage_'))) if (e.material) mats.add(e.material);
        return { uses: mats.has(id), mats: [...mats] };
      }, f.id);
      check(st.cageRoles?.[role]?.material === f.id && drawn.uses, `Cage Block's ${role} role takes ${f.name} (kept as your paint, drawn on its parts)`, { roles: st.cageRoles, drawn });
    }
  }

  step('undo');
  // ---- 3. Undo/Redo: back through the role picks to room B's wall stroke, then forward again.
  const full = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  const fullState = await finishState(page);
  await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: [] }));
  await page.mouse.move(550, 350);
  const undos = [];
  // Room A, block A, room B, block B, role ×2: undo the last four (two role picks, block B, room B).
  for (let i = 0; i < 4; i++) { undos.push(await page.evaluate(() => window.__editor.history.undoLabel)); await page.keyboard.press('Control+KeyZ'); await frames(page, 2); }
  const undone = await finishState(page);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Control+KeyY'); await frames(page, 2); }
  const redone = await finishState(page);
  const redoneDoc = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  check(undone.roomA?.material === 'core.jade_band' && !undone.roomB && undone.wallJade?.material === 'core.jade_band' && !undone.wallLapis?.material && !undone.cageRoles, 'Undo ×4 takes back the role picks, the lapis block and the lapis room wall (jade stays)', { undone, labels: undos });
  check(canon(redone) === canon(fullState) && redoneDoc === full, 'Redo ×4 puts every one back exactly', { redone });

  step('editor pictures');
  // ---- Pictures in the editor: each finish near (3 m, square on) and far (25 m), outside; and inside the room.
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__editor.setTool?.({ kind: 'select' }));
  for (const f of FINISHES) {
    const tag = f.id.slice(5);
    await editorCam(page, [f.x, 1.8, -7], 0, 0);
    await settleTextures(page);
    await pic(page, `editor-${tag}-near`);
    await editorCam(page, [f.x + 6, 4, -29], -0.2, -0.08);
    await settleTextures(page);
    await pic(page, `editor-${tag}-far`);
    await editorCam(page, [f.x, 1.8, -3], 0, 0.05);
    await settleTextures(page);
    await pic(page, `editor-${tag}-inside`);
    await editorCam(page, [f.bx, 1.5, -3.5], 0, 0);
    await settleTextures(page);
    await pic(page, `editor-${tag}-block-near`);
  }
  await editorCam(page, [24, 22, -40], 0, -0.45);
  await settleTextures(page);
  await pic(page, 'editor-overview');

  step('save');
  // ---- 4. Save under its own id, reload, reopen.
  await fileItem(page, 'ed-save');
  await page.waitForSelector('#ed-save-dialog[open]', { timeout: 5000 });
  await page.fill('#ed-save-name', 'ART02 verify draft');
  await page.click('#ed-save-ok');
  const savedOk = await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'), null, { timeout: 20000 }).then(() => true, () => false);
  const saved = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  const savedState = await finishState(page);
  check(savedOk && !SHIPPED.has(saved.metadata.id), 'Save gives the draft its own id (not a shipped map id) and clears the dirty mark', { id: saved.metadata.id, name: saved.metadata.name, savedOk });
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await fileItem(page, 'ed-open');
  await page.waitForSelector('#ed-library li', { timeout: 10000 });
  await page.click('#ed-library li:not(.draft):has-text("ART02 verify draft") > button:first-of-type');
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, saved.metadata.id, { timeout: 15000 }).catch(() => {});
  const reopened = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  const reopenedState = await finishState(page);
  check(reopened.metadata.id === saved.metadata.id && canon(reopenedState) === canon(savedState) && canon(reopened.classicStructure) === canon(saved.classicStructure) && canon(reopened.entities) === canon(saved.entities) && canon(reopened.setPieces) === canon(saved.setPieces), 'reload + Open… brings the map back with both finishes on walls, blocks and the set piece role', reopenedState);
  await editorCam(page, [24, 22, -40], 0, -0.45);
  await settleTextures(page);
  await pic(page, 'editor-reopened-overview');

  step('export');
  // ---- 5. Export, then Import the file.
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('ed-export').click())]);
  const text = readFileSync(await download.path(), 'utf8');
  const exported = JSON.parse(text);
  const inFile = IDS.map((id) => (text.match(new RegExp(`"${id.replace('.', '\\.')}"`, 'g')) ?? []).length);
  // Each finish on its room's walls and its block; the set piece's role holds the last one picked (Lapis Fan Tile).
  const want = IDS.map((id) => 2 + (savedState.cageRoles?.stone?.material === id ? 1 : 0));
  check(exported.metadata.id === saved.metadata.id && inFile.every((n, i) => n === want[i]), 'Export writes both finishes by id (room walls, block; the role\'s last pick)', { file: download.suggestedFilename(), formatVersion: exported.formatVersion, bytes: text.length, occurrences: Object.fromEntries(IDS.map((id, i) => [id, inFile[i]])), expected: want });
  await fileItem(page, 'ed-new');
  await page.click('#ed-new-sizes [data-size="96"]');
  await page.click('#ed-new-create');
  await page.waitForFunction((id) => window.__editor.doc.metadata.id !== id, saved.metadata.id, { timeout: 10000 }).catch(() => {});
  await page.setInputFiles('#ed-import-file', { name: download.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, saved.metadata.id, { timeout: 15000 }).catch(() => {});
  const imported = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  const importedState = await finishState(page);
  check(imported.metadata.id === saved.metadata.id && canon(importedState) === canon(savedState) && canon(imported.classicStructure) === canon(saved.classicStructure) && canon(imported.entities) === canon(saved.entities) && canon(imported.setPieces) === canon(saved.setPieces), 'Import of the exported file gives the same tiles, blocks and set piece roles', importedState);

  step('play');
  // ---- 6. PLAY TEST: the walls drawn, struck as stone; pictures near and far in play.
  await page.click('#ed-test');
  const started = await page.waitForFunction(() => window.__cs?.local && window.__cs.view?.surfaces, null, { timeout: 90000 }).then(() => true, () => false);
  check(started, 'PLAY TEST starts on the map');
  if (started) {
    await frames(page, 10);
    const probes = await page.evaluate(([fs]) => {
      const cs = window.__cs, view = cs.view;
      // Horizontal rays at 1.7 m onto the outside face of each room's south wall and each block.
      const probe = (label, x, zFrom) => {
        const eye = { x, y: 1.7, z: zFrom };
        const hit = view.raycastLevel(eye, { x: 0, y: 0, z: 1 }, 30);
        if (!hit) return { label, found: false };
        const to = { x, y: 1.7, z: zFrom + hit.dist + 0.05 };
        return { label, found: true, dist: Math.round(hit.dist * 100) / 100, surface: view.surfaceStruck(eye, to), impactSound: cs.sfx.worldImpact?.(eye, to) ?? null };
      };
      return fs.flatMap((f) => [probe(`${f.id} room`, f.x, -12), probe(`${f.id} block`, f.bx, -8)]);
    }, [FINISHES]);
    check(probes.every((p) => p.found && p.surface === 'stone'), 'in play: each finished wall and block is hit and struck as stone (the entries\' surface)', { probes });
    const shotPlay = async (name, x, y, z, yaw, pitch) => {
      await page.evaluate(async ([x, y, z]) => window.__sim.eval('(m, me, a) => { me.move = { pos: a, velY: 0, grounded: false }; return true; }', { x, y, z }), [x, y, z]);
      await page.waitForFunction(([x, z]) => { const p = window.__cs.local.state.pos; return Math.hypot(p.x - x, p.z - z) < 0.6; }, [x, z], { timeout: 10000 }).catch(() => {});
      await page.evaluate(([yaw, pitch]) => { window.__cs.input.yaw = yaw; window.__cs.input.pitch = pitch; }, [yaw, pitch]);
      await frames(page, 10);
      await settleTextures(page);
      const where = await page.evaluate(() => { const p = window.__cs.local.state.pos; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +window.__cs.input.yaw.toFixed(2), pitch: window.__cs.input.pitch }; });
      await pic(page, name);
      return where;
    };
    for (const f of FINISHES) {
      const tag = f.id.slice(5);
      console.log(f.id, 'play near at', JSON.stringify(await shotPlay(`play-${tag}-near`, f.x, 0.05, -7, 0, 0.05)));
      console.log(f.id, 'play far at', JSON.stringify(await shotPlay(`play-${tag}-far`, f.x + 6, 0.05, -29, -0.2, 0.02)));
    }
    check(errors.length === 0, 'no page errors through the play test', errors.slice(0, 5));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('editor').hidden, null, { timeout: 30000 }).catch(() => {});
  }

  step('old map');
  // ---- 7. An old map that doesn't use them: maps/dustwater.json (format 50), read, never written.
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  const oldText = readFileSync(`${ROOT}maps/dustwater.json`, 'utf8');
  const old = JSON.parse(oldText);
  await page.setInputFiles('#ed-import-file', { name: 'dustwater.json', mimeType: 'application/json', buffer: Buffer.from(oldText) });
  await page.waitForFunction((id) => window.__editor.doc.metadata.id === id, old.metadata.id, { timeout: 30000 }).catch(() => {});
  const loaded = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  const mats = (d) => { const out = []; JSON.stringify(d, (k, v) => { if (k === 'material' && typeof v === 'string') out.push(v); return v; }); return out.sort(); };
  const surf = (d) => canon(d.classicStructure.tiles.map((t) => [t.id, t.surfaces ?? null]));
  const loadedText = JSON.stringify(loaded);
  check(loaded.metadata.id === old.metadata.id && surf(loaded) === surf(old) && mats(loaded).join() === mats(old).join() && canon(loaded.setPieces) === canon(old.setPieces) && !IDS.some((id) => loadedText.includes(id)), 'an old map (dustwater, format 50) imports with its tiles\' surfaces, every material and its set pieces unchanged, no ART02 id in it', { formatVersionFile: old.formatVersion, formatVersionLoaded: loaded.formatVersion, materials: mats(loaded).length, tiles: loaded.classicStructure.tiles.length, setPieces: (loaded.setPieces ?? []).length });
  await page.evaluate(() => {
    const ed = window.__editor;
    const doc = structuredClone(ed.doc);
    doc.metadata.id = 'proto_art02_oldmap';
    doc.metadata.name = 'ART02 verify old map copy';
    ed.saving.replaceDocument(doc);
  });
  const base = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  // An edit with an ART02 finish (Structure paint on the first tile wall found), then Undo.
  await page.click('#ed-modes [data-ws="props"]');
  await page.click('#ed-tb-paint');
  await page.click('#ed-mat-view [data-mv="all"]');
  await page.click('#ed-materials [data-material="core.jade_band"]');
  // The first ground-level room whose north wall Structure paint takes, aimed at from inside (inner face, 1.7 m up).
  const rooms = await page.evaluate(() => window.__editor.doc.classicStructure.tiles.filter((t) => t.tile === 'core.room' && t.z === 0).map((t) => ({ id: t.id, x: t.x * 8, z: t.y * 8 + 3.5 })));
  let wallAt = null, oldTarget = null;
  for (const r of rooms.slice(0, 12)) {
    await editorCam(page, [r.x, 1.7, r.z - 3.5], 0, 0);
    const p = await page.evaluate(([x, z]) => window.__editor.view.project({ x, y: 1.7, z }), [r.x, r.z]);
    await page.mouse.move(p.x + 2, p.y + 2);
    await frames(page, 2);
    await page.mouse.move(p.x, p.y);
    await frames(page, 2);
    const t = await page.evaluate(() => { const t = window.__editor.paint.paintTarget(); return t && t.kind ? { kind: t.kind, slot: t.slot ?? null, id: t.tile?.id ?? null } : t; });
    if (t?.kind === 'tile' && t.slot === 'walls') {
      wallAt = r;
      oldTarget = t;
      await page.mouse.click(p.x, p.y);
      await frames(page, 2);
      break;
    }
  }
  const editedOld = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  await page.mouse.move(550, 350);
  await page.keyboard.press('Control+KeyZ');
  await frames(page, 2);
  const undoneOld = await page.evaluate(() => JSON.stringify(window.__editor.doc));
  check(editedOld !== base && editedOld.includes('core.jade_band') && undoneOld === base, 'old map: a Jade Stepped Band stroke on a room wall, then Undo, leaves it exactly as loaded', { wallAt, oldTarget, roomsTried: rooms.length });
  await page.keyboard.press('Escape');
  await fileItem(page, 'ed-save');
  await page.waitForSelector('#ed-save-dialog[open]', { timeout: 5000 }).then(async () => { await page.fill('#ed-save-name', 'ART02 verify old map copy'); await page.click('#ed-save-ok'); }, () => {});
  await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
  const savedOldId = await page.evaluate(() => window.__editor.doc.metadata.id);
  await page.goto(`${CLIENT}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await fileItem(page, 'ed-open');
  await page.waitForSelector('#ed-library li', { timeout: 10000 });
  await page.click('#ed-library li:not(.draft):has-text("ART02 verify old map copy") > button:first-of-type');
  await page.waitForFunction(() => window.__editor.doc.metadata.id === 'proto_art02_oldmap', null, { timeout: 15000 }).catch(() => {});
  const reold = await page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
  check(savedOldId === 'proto_art02_oldmap' && reold.metadata.id === 'proto_art02_oldmap' && surf(reold) === surf(old) && mats(reold).join() === mats(old).join() && !IDS.some((id) => JSON.stringify(reold).includes(id)), 'old map: saved under its own id and reopened, surfaces and materials as in maps/dustwater.json', { savedOldId });
  await editorCam(page, [0, 90, 0], 0, -1.5);
  await settleTextures(page);
  await pic(page, 'editor-oldmap-dustwater-overhead');
  check(errors.length === 0, 'no page errors (whole run)', errors.slice(0, 5));
} catch (e) {
  check(false, 'script ran to the end', String(e.stack ?? e).slice(0, 800));
} finally {
  writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), results, errors }, null, 2));
  await browser.close();
}
