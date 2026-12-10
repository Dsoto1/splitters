// (Headless, in seconds: tools/maps/apply-steps.ts runs the same lists through MapMaker's own actions in Node;
// docs/MAPMAKER_BUILD_TOOL.md section 10. This browser replay is kept to check a list against the real MapMaker.)
// Replays a map's steps file through MapMaker's own UI (docs/map-briefs/<map>/steps-*.json), then Exports the map:
//   node tools/maps/replay-steps.mjs <client url> <map in> <map out | -> <steps.json>
// against a running client (`pnpm build` and `vite preview`, or `pnpm dev`). NOTEST=1 opens MapMaker without ?test=1
// (as maps are made; under test MapMaker repeats ids); CHROMIUM=<path> picks the browser; SHOT=<png> pictures the
// editor after the import. Each step: `piece` (the palette's search, a click in the 3D view, the inspector's X / Y /
// Level, facing and options), `option` (a set piece's option in its inspector), `spmove` / `spdelete` (a set piece's
// inspector X / Y / Level, or its Delete), `move` / `delete` (an entity's inspector X / Y / Z, or Delete), `place` (a
// prop from the palette), `flatten` (the Terrain tool's Flatten brush, held at each point), `probe` (palette search).
// A step names its target by `id`, or finds it in the map being edited (so the file replays on any base): `find`
// {piece, at: [x, y, z]} for a set piece by its anchor cell, {model | kind, near: [x, z], r} for the entity nearest a
// point; `findAll` a list of those for `ids`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = require('playwright');
const [base, mapIn, mapOut, opsFile] = process.argv.slice(2);
const raw = JSON.parse(readFileSync(opsFile, 'utf8'));
const ops = Array.isArray(raw) ? raw : raw.steps;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}/?mode=editor${process.env.NOTEST ? "" : "&test=1"}`);
await page.waitForFunction(() => window.__editor, null, { timeout: 600000 });
await page.setInputFiles('#ed-import-file', mapIn, { timeout: 600000 });
const id = JSON.parse(readFileSync(mapIn, 'utf8')).metadata.id;
await page.waitForFunction((i) => window.__editor.doc.metadata.id === i, id, { timeout: 600000 });
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: process.env.SHOT ?? "/dev/null" }).catch(() => {});
for (const o of ops) {
  // Targets found as they stand in the map being edited (any base): a set piece by its piece and anchor cell, an entity
  // by its kind or model nearest a point (within r m). `find` (one) gives o.id, `findAll` (several) o.ids.
  const resolve = (f) => page.evaluate((f) => {
    const d = window.__editor.doc;
    if (f.piece) {
      const sp = d.setPieces.find((p) => p.piece === f.piece && p.x === f.at[0] && p.y === f.at[1] && (p.z ?? 0) === (f.at[2] ?? 0));
      return sp?.id ?? null;
    }
    let best = null;
    let bd = f.r ?? 1;
    for (const e of d.entities) {
      if (f.model && e.model !== f.model) continue;
      if (f.kind && e.kind !== f.kind) continue;
      const dd = Math.hypot(e.position[0] - f.near[0], e.position[2] - f.near[1]);
      if (dd <= bd) { bd = dd; best = e.id; }
    }
    return best;
  }, f);
  if (o.find) {
    o.id = await resolve(o.find);
    console.log('found', JSON.stringify(o.find), '->', o.id);
    if (!o.id) throw new Error(`nothing matches ${JSON.stringify(o.find)}`);
  }
  if (o.findAll) {
    o.ids = [];
    for (const f of o.findAll) {
      const id = await resolve(f);
      console.log('found', JSON.stringify(f), '->', id);
      if (!id) throw new Error(`nothing matches ${JSON.stringify(f)}`);
      o.ids.push(id);
    }
  }
  if (o.op === 'probe') {
    await page.fill('#ed-search', o.search);
    await new Promise((r) => setTimeout(r, 1500));
    console.log('picks', o.search, JSON.stringify(await page.$$eval('#ed-pal-results [data-pick]', (b) => b.map((x) => x.dataset.pick).slice(0, 12))));
  } else if (o.op === 'option') {
    // Select the piece as the Outliner would, then change the option in the set piece inspector.
    await page.evaluate((sid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], entities: [], setPieces: [sid] }, true); }, o.id);
    const sel = `#ed-sp-insp-opt-${o.name}`;
    await page.waitForSelector(sel, { timeout: 60000 });
    await page.selectOption(sel, o.value);
    await new Promise((r) => setTimeout(r, 1500));
    const got = await page.evaluate((sid) => window.__editor.doc.setPieces.find((p) => p.id === sid)?.overrides?.options, o.id);
    console.log('option', o.id, JSON.stringify(got));
  } else if (o.op === 'place') {
    await page.fill('#ed-search', o.search);
    await page.waitForSelector(`#ed-pal-results [data-pick="${o.pick}"]`, { timeout: 120000 });
    await page.click(`#ed-pal-results [data-pick="${o.pick}"]`, { timeout: 180000 });
    // Look straight down on the spot and click the middle of the view.
    await page.evaluate(({ x, z }) => {
      const v = window.__editor.view;
      v.camera.position.set(x, 30, z - 0.001);
      v.yaw = 0; v.pitch = -Math.PI / 2 + 0.0005;
      v.applyCamera();
      v.gate?.wake?.(5000);
    }, o);
    await new Promise((r) => setTimeout(r, 3000));
    const box = await page.evaluate(() => { const c = window.__editor.view.canvas ?? document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const before = await page.evaluate(() => window.__editor.doc.entities.length);
    await page.mouse.click(box.x, box.y);
    await new Promise((r) => setTimeout(r, 1500));
    const ents = await page.evaluate((n) => window.__editor.doc.entities.slice(n).map((e) => ({ id: e.id, model: e.model, position: e.position, yaw: e.yaw, scale: e.scale })), before);
    console.log('placed', JSON.stringify(ents));
    if (o.facing !== undefined && ents[0]) {
      await page.click(`#ed-inspector .ed-quick-facings button[data-facing="${o.facing}"]`);
      await new Promise((r) => setTimeout(r, 800));
      console.log('facing', JSON.stringify(await page.evaluate((eid) => window.__editor.doc.entities.find((e) => e.id === eid)?.yaw, ents[0].id)));
    }
    if (ents[0] && (o.pos || o.selects || o.fields)) {
      await page.keyboard.press('Escape');
      await page.evaluate((eid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], setPieces: [], entities: [eid] }, true); }, ents[0].id);
      for (const [i, axis] of ['x', 'y', 'z'].entries()) {
        if (!o.pos || o.pos[i] === null) continue;
        await page.waitForSelector(`#ed-insp-${axis}`, { timeout: 30000 });
        await page.fill(`#ed-insp-${axis}`, String(o.pos[i]));
        await page.press(`#ed-insp-${axis}`, 'Enter');
        await new Promise((r) => setTimeout(r, 1200));
      }
      for (const [label, value] of Object.entries(o.fields ?? {})) {
        // An inspector number row by its label (e.g. Scale): type the value, Enter.
        const inp = page.locator('#ed-inspector .row', { hasText: label }).locator('input').first();
        await inp.fill(String(value));
        await inp.press('Enter');
        await new Promise((r) => setTimeout(r, 1200));
      }
      for (const [sel, value] of Object.entries(o.selects ?? {})) {
        await page.waitForSelector(sel, { timeout: 30000 });
        const opts = await page.$$eval(`${sel} option`, (os) => os.map((x) => `${x.value}=${x.textContent}`));
        const want = opts.find((t) => t.startsWith(value + '=') || t.endsWith('=' + value) || t.includes(value));
        console.log('options', sel, opts.length, want);
        await page.selectOption(sel, want ? want.split('=')[0] : value);
        await new Promise((r) => setTimeout(r, 1200));
      }
      console.log('entity now', JSON.stringify(await page.evaluate((eid) => window.__editor.doc.entities.find((e) => e.id === eid), ents[0].id)));
    }
    await page.keyboard.press('Escape');
  } else if (o.op === 'delete') {
    // Select them as the Outliner would; the inspector's Delete button.
    const before = await page.evaluate(() => window.__editor.doc.entities.length);
    await page.evaluate((ids) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], setPieces: [], entities: ids }); }, o.ids);
    await page.click('#ed-inspector button:text-is("Delete")', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2000));
    const after = await page.evaluate(() => window.__editor.doc.entities.length);
    console.log('deleted', before - after, 'of', o.ids.length);
  } else if (o.op === 'piece') {
    await page.waitForSelector('#ed-search', { state: 'visible', timeout: 180000 });
    await page.fill('#ed-search', o.search, { timeout: 60000 });
    await page.waitForSelector(`#ed-pal-results [data-pick="${o.pick}"]`, { timeout: 120000 });
    await page.click(`#ed-pal-results [data-pick="${o.pick}"]`, { timeout: 180000 });
    await page.evaluate(({ x, y, ...o2 }) => {
      const v = window.__editor.view;
      v.camera.position.set((o2.cx ?? x) * 8, 60, (o2.cy ?? y) * 8 - 0.001);
      v.yaw = 0; v.pitch = -Math.PI / 2 + 0.0005;
      v.applyCamera();
      v.gate?.wake?.(5000);
    }, o);
    await new Promise((r) => setTimeout(r, 3000));
    const box = await page.evaluate(() => { const c = window.__editor.view.canvas ?? document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const before = await page.evaluate(() => window.__editor.doc.setPieces.length);
    await page.mouse.click(box.x, box.y);
    await new Promise((r) => setTimeout(r, 2500));
    const added = await page.evaluate((n) => window.__editor.doc.setPieces.slice(n), before);
    console.log('toast', await page.evaluate(() => document.getElementById('ed-toast')?.textContent ?? ''), 'tool', await page.evaluate(() => JSON.stringify(window.__editor.tool)));
    console.log('placed', JSON.stringify(added));
    await page.keyboard.press('Escape');
    const sp = added[0];
    if (sp) {
      await page.evaluate((sid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], entities: [], setPieces: [sid] }, true); }, sp.id);
      for (const [axis, val] of [['x', o.x], ['y', o.y], ['z', o.z ?? 0]]) {
        await page.waitForSelector(`#ed-insp-${axis}`, { timeout: 30000 });
        if (Number(await page.inputValue(`#ed-insp-${axis}`)) === val) continue;
        await page.fill(`#ed-insp-${axis}`, String(val));
        await page.press(`#ed-insp-${axis}`, 'Enter');
        await new Promise((r) => setTimeout(r, 2500));
      }
      if (o.facing !== undefined) {
        await page.click(`#ed-inspector .ed-quick-facings button[data-facing="${o.facing}"]`);
        await new Promise((r) => setTimeout(r, 2500));
      }
      for (const [name, value] of Object.entries(o.options ?? {})) {
        await page.waitForSelector(`#ed-sp-insp-opt-${name}`, { timeout: 30000 });
        await page.selectOption(`#ed-sp-insp-opt-${name}`, value);
        await new Promise((r) => setTimeout(r, 1500));
      }
      console.log('now', JSON.stringify(await page.evaluate((sid) => window.__editor.doc.setPieces.find((p) => p.id === sid), sp.id)));
    }
  } else if (o.op === 'flatten') {
    // The Terrain tool's Flatten brush (Environment tab), the height typed in "Flatten to (m)", a stroke held at each
    // point looking straight down on it. {op:'flatten', y, radius, points:[[x,z],...], hold?}
    // The toolbar's Terrain tool (it opens the Environment workspace's terrain pane), then the Flatten brush.
    await page.click('#ed-tb-terrain', { timeout: 60000 }).catch(() => page.evaluate(() => window.__editor.terrain.terrainTool(false)));
    await page.waitForSelector('[data-tool="terrain:flatten"]', { state: 'visible', timeout: 120000 });
    await page.click('[data-tool="terrain:flatten"]', { timeout: 60000 });
    await page.evaluate((r) => { const el = document.getElementById('ed-tr-radius'); el.value = String(r); el.dispatchEvent(new Event('input', { bubbles: true })); }, o.radius ?? 8);
    await page.evaluate(() => { const el = document.getElementById('ed-tr-strength'); el.value = '100'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.fill('#ed-tr-flatten-y', String(o.y));
    const box = await page.evaluate(() => { const c = window.__editor.view.canvas ?? document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    let n = 0;
    for (const [x, z] of o.points) {
      await page.evaluate(({ x, z }) => { const v = window.__editor.view; v.camera.position.set(x, 40, z - 0.001); v.yaw = 0; v.pitch = -Math.PI / 2 + 0.0005; v.applyCamera(); v.gate?.wake?.(3000); }, { x, z });
      await new Promise((r) => setTimeout(r, 400));
      await page.mouse.move(box.x + 1, box.y); await page.mouse.move(box.x, box.y);
      await new Promise((r) => setTimeout(r, 200));
      await page.mouse.down();
      await new Promise((r) => setTimeout(r, o.hold ?? 700));
      await page.mouse.up();
      await new Promise((r) => setTimeout(r, 300));
      n++;
    }
    const t = await page.evaluate((pts) => { const t = window.__editor.doc.terrain; return pts.map(([x, z]) => { const i = Math.round((x - t.origin[0]) / t.spacing), j = Math.round((z - t.origin[1]) / t.spacing); return t.heights[j * t.cols + i]; }); }, o.points);
    console.log('flattened', n, 'heights', JSON.stringify(t));
    await page.keyboard.press('Escape');
  } else if (o.op === 'delpiece') {
    // Select the set piece as the Outliner would; the inspector's Delete button.
    const before = await page.evaluate(() => window.__editor.doc.setPieces.length);
    await page.evaluate((sid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], entities: [], setPieces: [sid] }, true); }, o.id);
    await page.click('#ed-inspector button:text-is("Delete")', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2000));
    console.log('deleted pieces', before - (await page.evaluate(() => window.__editor.doc.setPieces.length)), o.id);
  } else if (o.op === 'spmove') {
    // Select the set piece as the Outliner would; the inspector's X / Y / Level.
    await page.evaluate((sid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], entities: [], setPieces: [sid] }, true); }, o.id);
    for (const [axis, val] of [['x', o.to[0]], ['y', o.to[1]], ['z', o.to[2]]]) {
      if (val === null || val === undefined) continue;
      await page.waitForSelector(`#ed-insp-${axis}`, { timeout: 30000 });
      if (Number(await page.inputValue(`#ed-insp-${axis}`)) === val) continue;
      await page.fill(`#ed-insp-${axis}`, String(val));
      await page.press(`#ed-insp-${axis}`, 'Enter');
      await new Promise((r) => setTimeout(r, 2500));
    }
    console.log('spmoved', o.id, JSON.stringify(await page.evaluate((sid) => { const p = window.__editor.doc.setPieces.find((q) => q.id === sid); return p && [p.x, p.y, p.z, p.rotation]; }, o.id)), await page.evaluate(() => document.getElementById('ed-toast')?.textContent ?? ''));
    await page.keyboard.press('Escape');
  } else if (o.op === 'spdelete') {
    const before = await page.evaluate(() => window.__editor.doc.setPieces.length);
    await page.evaluate((ids) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], entities: [], setPieces: ids }, true); }, o.ids);
    await page.click('#ed-inspector button:text-is("Delete")', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2500));
    console.log('spdeleted', before - await page.evaluate(() => window.__editor.doc.setPieces.length), 'of', o.ids.length);
  } else if (o.op === 'move') {
    await page.evaluate((eid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], setPieces: [], entities: [eid] }, true); }, o.id);
    for (const [i, axis] of ['x', 'y', 'z'].entries()) {
      if (o.to[i] === null) continue;
      await page.waitForSelector(`#ed-insp-${axis}`, { timeout: 30000 });
      await page.fill(`#ed-insp-${axis}`, String(o.to[i]));
      await page.press(`#ed-insp-${axis}`, 'Enter');
      await new Promise((r) => setTimeout(r, 1200));
    }
    console.log('moved', o.id, JSON.stringify(await page.evaluate((eid) => window.__editor.doc.entities.find((e) => e.id === eid)?.position, o.id)));
  }
}
if (mapOut !== '-') {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 600000 }), page.click('#ed-file-btn', { timeout: 180000 }).then(() => page.click('#ed-export', { timeout: 180000 }))]);
  await dl.saveAs(mapOut);
  console.log('exported', mapOut);
}
await browser.close();
