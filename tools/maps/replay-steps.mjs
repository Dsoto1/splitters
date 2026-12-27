// (Headless, in seconds: tools/maps/apply-steps.ts runs the same lists through MapMaker's own actions in Node;
// docs/MAPMAKER_BUILD_TOOL.md section 10. This browser replay is kept to check a list against the real MapMaker.)
// Replays a map's steps file through MapMaker's own UI (docs/map-briefs/<map>/steps-*.json), then Exports the map:
//   node tools/maps/replay-steps.mjs <client url> <map in> <map out | -> <steps.json>
// against a running client (`pnpm build` and `vite preview`, or `pnpm dev`). NOTEST=1 opens MapMaker without ?test=1
// (as maps are made; under test MapMaker repeats ids: SEED=<n> starts them elsewhere, for a map already edited that
// way); CHROMIUM=<path> picks the browser; SHOT=<png> pictures the editor after the import. Each step: `piece` (the
// palette's search, a click in the 3D view, the inspector's X / Y / Level, facing and options), `option` (a set piece's
// option in its inspector), `spmove` / `spdelete` (a set piece's inspector X / Y / Level, or its Delete), `move` /
// `delete` (an entity's inspector X / Y / Z, or Delete), `place` (a prop from the palette, or a light's or block's
// card: `scenario:light:bulb`), `flatten` (the Terrain tool's Flatten brush, held at each point), `probe` (palette
// search; with `from` and `at` what a Paint click there would paint), `paint` (a click of Structure paint from the eye
// `from` at the point `at`; a target named by its part has no click), `set` (a thing's inspector rows), `path` / `pathmove` /
// `pathadd` / `pathdelete` / `pathlength` (the Paths tool, Alt held: an end stays where it is told) and `time` (Map
// settings' hour and day cycle).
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
await page.goto(`${base}/?mode=editor${process.env.NOTEST ? "" : `&test=1${process.env.SEED ? `&seed=${process.env.SEED}` : ""}`}`);
await page.waitForFunction(() => window.__editor, null, { timeout: 600000 });
await page.setInputFiles('#ed-import-file', mapIn, { timeout: 600000 });
const id = JSON.parse(readFileSync(mapIn, 'utf8')).metadata.id;
await page.waitForFunction((i) => window.__editor.doc.metadata.id === i, id, { timeout: 600000 });
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: process.env.SHOT ?? "/dev/null" }).catch(() => {});
/** The middle of the 3D view on the page. */
const middle = () => page.evaluate(() => { const c = window.__editor.view.canvas ?? document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
/** The camera at `from` looking at `at`: the middle of the view is that point. */
const aim = (from, at) => page.evaluate(([f, a]) => {
  const v = window.__editor.view;
  const [dx, dy, dz] = [a[0] - f[0], a[1] - f[1], a[2] - f[2]];
  v.camera.position.set(f[0], f[1], f[2]);
  v.yaw = Math.atan2(dx, dz);
  v.pitch = Math.max(-Math.PI / 2 + 0.0005, Math.min(Math.PI / 2 - 0.0005, Math.atan2(dy, Math.hypot(dx, dz))));
  v.applyCamera();
  v.gate?.wake?.(5000);
}, [from, at]);
/** Straight down on (x, z) from `h` metres. */
const above = (x, z, h = 40) => aim([x, h, z - 0.001], [x, 0, z - 0.001]);
/** Every edit drawn, and the view drawn twice more: what is read from it is where the camera is now, however slow a frame is. */
const drawn = async (ms = 1200) => {
  await page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 120000 });
  const wake = () => { const v = window.__editor.view; v.gate?.wake?.(5000); return v.scene.getFrameId(); };
  const was = await page.evaluate(wake);
  await page.waitForFunction((n) => { const v = window.__editor.view; v.gate?.wake?.(5000); return v.scene.getFrameId() >= n; }, was + 2, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, ms));
};
const selectEntity = (id) => page.evaluate((eid) => { const ed = window.__editor; ed.setSelection({ ...ed.selection, tiles: [], setPieces: [], entities: [eid] }, true); }, id);
/** An inspector row by its label's start ("Pitch", "Colour"), the control in it. */
const rowInput = (label, tag) => page.locator('#ed-inspector .row').filter({ has: page.locator(`text=/^${label.replace(/[()/.*+?^$|[\]\\{}]/g, '\\$&')}/`) }).locator(tag).first();
/** The rows a step types into and picks from: a label, or a control's own selector (`#ed-block-material`). */
const typeRows = async (o) => {
  for (const [label, value] of Object.entries(o.fields ?? {})) {
    const inp = rowInput(label, 'input');
    if ((await inp.getAttribute('type')) === 'color') await inp.evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, String(value).toLowerCase());
    else { await inp.fill(String(value)); await inp.press('Enter'); }
    await drawn();
  }
  for (const [label, value] of Object.entries({ ...o.rowSelects, ...o.selects })) {
    const sel = label.startsWith('#') ? page.locator(label) : rowInput(label, 'select');
    const opts = await sel.evaluate((el) => [...el.options].map((x) => ({ v: x.value, t: x.textContent })));
    const want = opts.find((x) => x.v === value) ?? opts.find((x) => x.t === value);
    if (!want) throw new Error(`${label} has no ${value}`);
    await sel.selectOption(want.v);
    await drawn();
  }
};
const entityNow = (id) => page.evaluate((eid) => window.__editor.doc.entities.find((e) => e.id === eid), id);
const pathNow = (id) => page.evaluate((pid) => window.__editor.doc.paths?.find((p) => p.id === pid) ?? null, id);
/** The Paths tool with this path in it. */
const pathTool = async (id) => { await page.evaluate((pid) => { const ed = window.__editor; ed.setTool({ kind: 'path' }); ed.paths.edit(pid); }, id); await drawn(300); };
const pointOf = (p, o) => {
  if (o.near) return p.points.reduce((b, q, i) => (Math.hypot(q[0] - o.near[0], q[2] - o.near[1]) < Math.hypot(p.points[b][0] - o.near[0], p.points[b][2] - o.near[1]) ? i : b), 0);
  return o.point === 'first' ? 0 : o.point === 'last' ? p.points.length - 1 : Number(o.point);
};
/** Where point i's ball is on the page: every path on the map shows balls by the same names, so the one standing at the point (q) is meant. */
const ball = async (i, q) => {
  const h = await page.evaluate(([i, x, z]) => {
    const v = window.__editor.view;
    const off = (m) => Math.hypot(m.position.x - x, m.position.z - z);
    const m = v.scene.meshes.filter((m) => m.name === `pathPt${i}`).sort((a, b) => off(a) - off(b))[0];
    return m && off(m) < 1 ? v.project({ x: m.position.x, y: m.position.y, z: m.position.z }) : null;
  }, [i, q[0], q[2]]);
  if (!h) throw new Error(`no ball for point ${i}`);
  return h;
};
/**
 * Click a new point into the path in hand at (x, z), from straight above, Alt held (an end stays where it is told);
 * `stretch`: with Shift, into the stretch there. On another path a plain click would pick that one: Shift there too.
 */
const clickPoint = async (x, z, stretch = false) => {
  await above(x, z);
  await drawn(2000);
  const box = await middle();
  await page.keyboard.down('Alt');
  await page.mouse.move(box.x + 2, box.y);
  await page.mouse.move(box.x, box.y);
  await drawn(300);
  const over = await page.evaluate(() => window.__editor.paths.hovering);
  const shift = stretch || !!over;
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.click(box.x, box.y);
  if (shift) await page.keyboard.up('Shift');
  await page.keyboard.up('Alt');
  await drawn();
};
/** The pointer on point i's ball, from straight above it (the view runs on under the side panels: seen from far off, a ball can be behind one). */
const reach = async (i, q) => {
  await above(q[0], q[2], q[1] + 30);
  for (let t = 0; ; t++) {
    await drawn(t ? 1000 : 300);
    const at = await ball(i, q);
    await page.mouse.move(at.x + 3, at.y);
    await page.mouse.move(at.x, at.y);
    if (await page.waitForFunction(() => window.__editor.paths.hovering === 'point', null, { timeout: 5000 }).then(() => true, () => false)) return;
    if (t < 5) continue;
    const over = await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}` : 'nothing'; }, at);
    throw new Error(`point ${i} of the path can't be taken hold of: the pointer is over ${over} at ${Math.round(at.x)}, ${Math.round(at.y)}`);
  }
};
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
    if (f.path) {
      // (By the straight lines between its points: near enough to tell which path is meant.)
      let near = (f.r ?? 3) + 2;
      for (const p of d.paths ?? []) {
        if (f.path !== 'any' && p.style !== f.path) continue;
        const pts = p.closed ? [...p.points, p.points[0]] : p.points;
        for (let i = 1; i < pts.length; i++) {
          const [ax, , az] = pts[i - 1];
          const [dx, dz] = [pts[i][0] - ax, pts[i][2] - az];
          const t = Math.max(0, Math.min(1, ((f.near[0] - ax) * dx + (f.near[1] - az) * dz) / (dx * dx + dz * dz || 1)));
          const dist = Math.hypot(ax + dx * t - f.near[0], az + dz * t - f.near[1]);
          if (dist < near) { near = dist; best = p.id; }
        }
      }
      return best;
    }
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
  if (o.op === 'paint' || (o.op === 'probe' && o.from)) {
    if (!o.from) throw new Error('the browser paints with a click: give `from` and `at` (a headless `probe` there names the target)');
    // The brush: Dress → Styles, Paint: the material (all of them shown), its tint, and how far a click reaches.
    await page.evaluate(() => window.__editor.showPane('paint'));
    if (o.op === 'paint' && o.material) {
      await page.click('#ed-mat-view [data-mv="all"]', { timeout: 60000 });
      await page.click(`#ed-materials .mat-btn[data-material="${o.material}"]`, { timeout: 60000 });
      if (o.tint) await page.evaluate((t) => { const el = document.getElementById('ed-tint-custom'); el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); }, o.tint);
      else await page.click('#ed-tints .swatch.none');
    } else await page.evaluate(() => window.__editor.setTool({ kind: 'paint' }));
    if (o.scope) await page.selectOption(o.scope === 'part' || o.scope === 'piece' ? '#ed-piece-scope' : '#ed-scope', o.scope);
    // Every level shown, as a headless click sees the map.
    const all = await page.evaluate(() => window.__editor.showAll);
    if (!all) await page.click('#ed-showall');
    await aim(o.from, o.at);
    await drawn(2500);
    const box = await middle();
    await page.mouse.move(box.x + 2, box.y);
    await page.mouse.move(box.x, box.y);
    await new Promise((r) => setTimeout(r, 1500));
    console.log(o.op, 'over', await page.evaluate(() => document.getElementById('ed-target')?.textContent ?? ''));
    if (o.op === 'paint') {
      const rev = await page.evaluate(() => window.__editor.history.revision);
      await page.mouse.click(box.x, box.y, { button: o.material ? 'left' : 'right' });
      await drawn();
      console.log('painted', await page.evaluate((r) => `${window.__editor.history.revision !== r} ${window.__editor.history.undoLabel ?? ''}`, rev));
    }
    if (!all) await page.click('#ed-showall');
    await page.keyboard.press('Escape');
  } else if (o.op === 'place' && String(o.pick).startsWith('scenario:')) {
    // A light's or block's palette card, a click straight down on (x, z), then its inspector.
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const pane = el?.closest('.ed-pane');
      if (pane) window.__editor.showPane(pane.dataset.pane);
      const group = el?.closest('.ed-group');
      if (group && !group.classList.contains('open')) group.querySelector('.ed-group-head')?.click();
    }, `[data-tool="${o.pick}"]`);
    await page.click(`[data-tool="${o.pick}"]`, { timeout: 60000 });
    await above(o.x ?? o.pos[0], o.z ?? o.pos[2]);
    await drawn(2500);
    const box = await middle();
    const before = await page.evaluate(() => window.__editor.doc.entities.length);
    await page.mouse.move(box.x + 2, box.y);
    await page.mouse.click(box.x, box.y);
    await drawn();
    const made = await page.evaluate((n) => window.__editor.doc.entities.slice(n).map((e) => e.id), before);
    if (!made.length) throw new Error(`${o.pick}: nothing placed`);
    await page.keyboard.press('Escape');
    const id = made.at(-1);
    await selectEntity(id);
    if (o.facing !== undefined) { await page.click(`#ed-inspector .ed-quick-facings button[data-facing="${o.facing}"]`); await drawn(); }
    for (const [i, axis] of ['x', 'y', 'z'].entries()) {
      if (!o.pos || o.pos[i] === null) continue;
      await page.fill(`#ed-insp-${axis}`, String(o.pos[i]));
      await page.press(`#ed-insp-${axis}`, 'Enter');
      await drawn();
    }
    await typeRows(o);
    console.log('placed', JSON.stringify(await entityNow(id)));
    await page.keyboard.press('Escape');
  } else if (o.op === 'set') {
    await selectEntity(o.id);
    await drawn();
    await typeRows(o);
    console.log('set', JSON.stringify(await entityNow(o.id)));
    await page.keyboard.press('Escape');
  } else if (o.op === 'path') {
    // The Paths pane's "New path", its kind (a road if not said), style and width, then a click a point.
    const ids = () => page.evaluate(() => (window.__editor.doc.paths ?? []).map((p) => p.id));
    const had = await ids();
    await page.evaluate(() => { const ed = window.__editor; ed.setTool({ kind: 'path' }); });
    if (had.length) await page.selectOption('#ed-path-list', '');
    await page.selectOption('#ed-path-kind', o.kind ?? 'road');
    // (A route's pane has no style; each kind starts with a style and a width of its own.)
    if (o.style && o.kind !== 'route') await page.selectOption('#ed-path-style', o.style);
    if (!o.kind || o.width !== undefined) {
      await page.fill('#ed-path-width', String(o.width ?? 3));
      await page.dispatchEvent('#ed-path-width', 'change');
    }
    for (const [i, [x, z]] of o.points.entries()) {
      // (The two clicks that make it: beside another path's point they would take hold of that one, Shift or not.)
      const by = i > 1 ? undefined : await page.evaluate(([x, z]) => (window.__editor.doc.paths ?? []).find((p) => p.points.some((q) => Math.hypot(q[0] - x, q[2] - z) <= 1.5))?.id, [x, z]);
      if (by) throw new Error(`the new path's point ${i} lies by a point of ${by}: a click there takes hold of that one (this step runs headless only)`);
      await clickPoint(x, z);
      const p = i && (await pathNow((await ids()).find((p) => !had.includes(p))));
      const at = p && p.points[i];
      if (i && !(at && Math.hypot(at[0] - x, at[2] - z) < 0.1)) throw new Error(`the new path's point ${i} isn't at ${x}, ${z}: ${JSON.stringify(p?.points ?? 'no path')}`);
      if (i === o.points.length - 1) console.log('path', p.id, JSON.stringify(p.points));
    }
    await page.keyboard.press('Escape');
  } else if (o.op === 'pathmove' || o.op === 'pathdelete') {
    const was = await pathNow(o.id);
    const i = pointOf(was, o);
    const q = was.points[i];
    await pathTool(o.id);
    await reach(i, q);
    await page.keyboard.down('Alt');
    await page.mouse.down();
    if (o.op === 'pathmove') {
      // Carried there with the button held: the view goes over where the ball goes, so the pointer lets go exactly there.
      await above(o.to[0], o.to[1], q[1] + 30);
      await drawn(300);
      const box = await middle();
      await page.mouse.move(box.x + 4, box.y);
      await page.mouse.move(box.x, box.y);
      await drawn(300);
    }
    await page.mouse.up();
    await page.keyboard.up('Alt');
    if (o.op === 'pathdelete') await page.keyboard.press('Delete');
    await drawn();
    console.log(o.op, i, JSON.stringify((await pathNow(o.id))?.points ?? 'the path is gone'));
    await page.keyboard.press('Escape');
  } else if (o.op === 'pathadd') {
    await pathTool(o.id);
    if (o.end) { await page.click(`#ed-path-extend-${o.end}`); await drawn(300); }
    await clickPoint(o.at[0], o.at[1], !o.end);
    console.log('pathadd', JSON.stringify((await pathNow(o.id)).points));
    await page.keyboard.press('Escape');
  } else if (o.op === 'pathlength') {
    await pathTool(o.id);
    await page.waitForSelector('#ed-path-length', { timeout: 30000 });
    await page.fill('#ed-path-length', String(o.length));
    await page.dispatchEvent('#ed-path-length', 'change');
    await drawn();
    console.log('pathlength', JSON.stringify((await pathNow(o.id)).points));
    await page.keyboard.press('Escape');
  } else if (o.op === 'time') {
    // Map settings (the title opens them): the Time of day slider let go, or its switch off; then a Day cycle button.
    if (await page.evaluate(() => document.getElementById('ed-map-settings')?.hidden !== false)) await page.click('#ed-title');
    await page.evaluate(() => { for (const d of document.querySelectorAll('details.ed-mc-sec')) d.open = true; });
    if (o.hour === null) await page.evaluate(() => { const on = document.getElementById('ed-tod-on'); if (on.checked) on.click(); });
    else if (o.hour !== undefined) await page.evaluate((h) => { const t = document.getElementById('ed-tod'); t.disabled = false; t.value = String(h); t.dispatchEvent(new Event('input')); t.dispatchEvent(new Event('change')); }, o.hour);
    await drawn();
    if (o.cycle !== undefined) {
      await page.evaluate(() => { for (const d of document.querySelectorAll('details.ed-mc-sec')) d.open = true; });
      const words = o.cycle === 'off' || o.cycle === 0 ? /^Off/ : o.cycle === null ? /default/ : new RegExp(`^${o.cycle} min`);
      await page.locator('#ed-map-settings button', { hasText: words }).first().click();
      await drawn();
    }
    console.log('time', JSON.stringify(await page.evaluate(() => ({ timeOfDay: window.__editor.doc.timeOfDay, dayCycle: window.__editor.doc.dayCycle }))));
    await page.click('#ed-title').catch(() => {});
  } else if (o.op === 'probe') {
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
