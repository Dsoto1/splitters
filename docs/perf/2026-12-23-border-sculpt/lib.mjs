// What the two scripts beside this one share: one MapMaker page, the strokes with MapMaker's own brush, everything drawn outside the map as numbers
// (every point of every mesh, every copy's place), and the comparison of two such states.
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
const { chromium } = createRequire(new URL('../../../packages/client/', import.meta.url))('playwright');
export { sleep };
const T0 = Date.now();
export const say = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0).padStart(4) + 's', ...a);

export async function openBrowser({ heap = false } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', ...(heap ? ['--js-flags=--expose-gc'] : [])] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => localStorage.setItem('tiletrigger.graphics', 'medium'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); say('page error:', e.message.slice(0, 200)); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) { errors.push(m.text()); say('console error:', m.text().slice(0, 200)); } });
  return { browser, ctx, page, errors };
}

/** MapMaker open on a page loaded anew, with my helper in it. */
export async function openMapMaker(page, url) {
  await page.goto(`${url}/?mode=editor&test=1`);
  await page.waitForFunction(() => !!(window.__editor && window.__memory), null, { timeout: 120000 });
  await page.evaluate(helper);
  await page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 60000 });
}

/** Runs in the page: window.__bp. */
function helper() {
  const ed = window.__editor, v = ed.view;
  const b64 = (a) => { const u = new Uint8Array((a instanceof Float32Array ? a.slice() : Float32Array.from(a)).buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const hash = (a) => { if (!a) return 0; const u = new Uint8Array((a instanceof Float32Array ? a.slice() : Float32Array.from(a)).buffer); let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 0x01000193); return h >>> 0; };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  /** Everything drawn past the map's edge: each mesh's points and copies; the trees as their drawer holds them (whatever the camera sees). */
  const outside = () => {
    const rows = [];
    for (const m of v.scene.meshes) {
      if (!/^(border|backdrop)_/.test(m.name) || /^backdrop_sky/.test(m.name) || m.isDisposed()) continue;
      const pos = m.getVerticesData ? m.getVerticesData('position') : null;
      if (!pos) continue;
      const thin = m.hasThinInstances ? m.thinInstanceGetWorldMatrices() : null;
      const copies = thin ? (() => { const f = new Float32Array(thin.length * 16); thin.forEach((x, i) => f.set(x.m, i * 16)); return f; })() : null;
      rows.push({ name: m.name.replace(/\d+/g, (d) => d), id: m.uniqueId, on: m.isEnabled() && m.isVisible, points: pos.length / 3, faces: hash(m.getIndices() ?? []), look: hash(m.getVerticesData('normal')) ^ hash(m.getVerticesData('color')) ^ hash(m.getVerticesData('uv')), world: Array.from(m.computeWorldMatrix(true).m), p: b64(pos), c: copies ? b64(copies) : null, n: copies ? copies.length / 16 : 0 });
    }
    for (const [who, list] of [['border', v.border.scatters], ['backdrop', v.backdrop.scatters ?? []]]) for (const sc of list) for (const g of sc.env?.groups ?? []) {
      const f = new Float32Array(g.copies.length * 16); g.copies.forEach((x, i) => f.set(x.matrix, i * 16));
      rows.push({ name: `${who} trees ${g.file}`, id: 0, on: true, points: 0, faces: 0, look: 0, world: null, p: '', c: b64(f), n: g.copies.length });
    }
    return { rows, floorY: Math.min(...ed.doc.terrain.heights) / 100, border: v.border.meshes.length };
  };
  const settled = async () => {
    for (let i = 0; i < 600 && ed.renderedRevision !== ed.history.revision; i++) await frame();
    await v.border.ready; await frame(); await v.border.ready;
  };
  /** One stroke of MapMaker's brush along `path`, `frames` steps of a thirtieth of a second, let go at the end. */
  const stroke = (brush, path, frames = 45, radius = 8, strength = 1) => {
    const tr = ed.terrain;
    ed.setTool({ kind: 'terrain' }); tr.setTerrainBrush(brush); tr.setBrushRadius(radius); tr.brushStrength = strength; tr.setBrushFalloff(0.5);
    const len = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])); const all = len.reduce((a, b) => a + b, 0);
    const at = (k) => { let d = k * all; for (let i = 0; i < len.length; i++) { if (d <= len[i] || i === len.length - 1) { const f = len[i] ? Math.min(1, d / len[i]) : 0; return { x: path[i][0] + (path[i + 1][0] - path[i][0]) * f, y: 0, z: path[i][1] + (path[i + 1][1] - path[i][1]) * f }; } d -= len[i]; } return { x: path[0][0], y: 0, z: path[0][1] }; };
    const before = ed.doc.terrain.heights;
    tr.terrainHover = at(0); tr.startStroke(false); if (!tr.stroke) return 'no stroke';
    for (let i = 1; i < frames; i++) { tr.terrainHover = at(i / (frames - 1)); tr.strokeStep(1 / 30); }
    tr.endStroke(); tr.terrainHover = null;
    const now = ed.doc.terrain.heights; let up = 0, down = 0, n = 0; for (let i = 0; i < now.length; i++) { const d = now[i] - before[i]; if (d) n++; if (d > up) up = d; if (d < down) down = d; }
    return { up: up / 100, down: down / 100, points: n };
  };
  /** From now on: what of the border each picture MapMaker draws holds (only the changes; `n`: how many pictures stayed like that), and the longest frame. */
  const watch = () => {
    const b = v.border, t0 = performance.now(), log = []; let last = '', prev = t0, longest = 0, stop = false;
    const trees = (l) => (l ?? []).reduce((n, sc) => n + (sc.env?.groups ?? []).reduce((k, g) => k + g.copies.length, 0), 0);
    // (Counted in the scene, not from the border's own list: pieces kept until the new ones stand aren't on it.)
    const stands = () => v.scene.meshes.filter((m) => /^border/.test(m.name) && !/^border_tree_/.test(m.name) && !m.isDisposed() && m.isEnabled());
    const seen = () => { const l = stands(); return { meshes: l.length, copies: l.reduce((n, m) => n + (m.thinInstanceCount || 0), 0), trees: trees(b.scatters) + trees(b.leaving) }; };
    const drawn = v.scene.onAfterRenderObservable.add(() => { const s = JSON.stringify(seen()); if (s === last) return void log[log.length - 1].n++; last = s; log.push({ ms: Math.round(performance.now() - t0), n: 1, ...JSON.parse(s) }); });
    const tick = () => { const now = performance.now(); longest = Math.max(longest, now - prev); prev = now; if (!stop) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    return { log, end: () => { stop = true; v.scene.onAfterRenderObservable.remove(drawn); return { log, longest: Math.round(longest) }; } };
  };
  window.__bp = { ed, v, outside, settled, stroke, watch, frame,
    /** The map being edited under a fixed id (its id is the seed of the border's shapes), from now on. */
    as: (id, name, more = {}) => ed.saving.replaceDocument({ ...ed.doc, ...more, metadata: { ...ed.doc.metadata, id, name } }),
    rect: () => { const d = ed.doc, t = d.terrain; return d.bounds ? { min: [...d.bounds.min], max: [...d.bounds.max] } : { min: [t.origin[0], t.origin[1]], max: [t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing] }; },
    ground: (x, z) => { const t = v.ground ?? ed.doc.terrain; const c = Math.min(t.cols - 1.001, Math.max(0, (x - t.origin[0]) / t.spacing)), r = Math.min(t.rows - 1.001, Math.max(0, (z - t.origin[1]) / t.spacing)); const i = Math.floor(c), j = Math.floor(r), f = c - i, g = r - j; const h = (a, b) => t.heights[b * t.cols + a] / 100; return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; },
    look: (x, y, z, yaw, pitch) => { v.camera.position.set(x, y, z); v.yaw = yaw; v.pitch = pitch; v.applyCamera(); },
  };
}

/** The border set as a map maker does: Environment, Sky, Border (or its sides, one after the other). */
export async function setBorder(page, kind, sides, wait = true) {
  const sky = async () => { if (!(await page.isVisible('#ed-pal-tabs [data-pane="sky"]'))) await page.click('#ed-env-btn'); if (!(await page.isVisible('#ed-bd-border'))) await page.click('#ed-pal-tabs [data-pane="sky"]'); await page.waitForSelector('#ed-bd-border', { state: 'visible', timeout: 10000 }); };
  for (const [id, v] of sides ? Object.entries(sides).map(([side, v]) => [`#ed-bd-border-${side}`, v]) : [['#ed-bd-border', kind]]) { await sky(); await page.evaluate(() => { document.getElementById('ed-bd-border-sides').open = true; }); await page.selectOption(id, v, { timeout: 8000 }); if (wait) await settled(page); else await sleep(300); }
  const is = await page.evaluate(() => JSON.stringify(window.__editor.doc.backdrop?.borderSides ?? window.__editor.doc.backdrop?.border)); say(`border set in Environment, Sky: ${is}`);
}

/** Drawing in software takes about 170 ms a picture at full size: small while counting, full for the pictures and the panels. */
export const small = (page) => page.setViewportSize({ width: 480, height: 300 });
export const full = (page) => page.setViewportSize({ width: 1280, height: 720 });
export const outside = (page) => page.evaluate(() => window.__bp.outside());
export const settled = (page) => page.evaluate(() => window.__bp.settled());

const floats = (s) => (s ? new Float32Array(Uint8Array.from(Buffer.from(s, 'base64')).buffer) : new Float32Array(0));
const keyed = (d) => { const n = new Map(); return new Map([...d.rows].map((r) => { const k = n.get(r.name) ?? 0; n.set(r.name, k + 1); return [`${r.name}#${k}`, r]; })); };
/**
 * Two states of everything outside: the very same (every point, face, colour and copy), and if not, what moved: points and copies more than half a
 * millimetre off, the farthest up and down, and what only one of them has. `only`: names to look at.
 */
export function compare(a, b, only = /./) {
  const A = keyed(a), B = keyed(b); const out = { same: true, items: 0, points: 0, copies: 0, movedPoints: 0, movedCopies: 0, up: 0, down: 0, far: 0, differ: [], onlyA: [], onlyB: [], sameObjects: true };
  for (const [k, r] of A) {
    if (!only.test(k)) continue; const s = B.get(k); if (!s) { out.onlyA.push(k); out.same = false; continue; }
    out.items++; out.points += r.points; out.copies += r.n; if (r.id !== s.id) out.sameObjects = false;
    if (r.p === s.p && r.c === s.c && r.faces === s.faces && r.look === s.look && JSON.stringify(r.world) === JSON.stringify(s.world) && r.on === s.on) continue;
    out.same = false; const d = { name: k, points: [r.points, s.points], copies: [r.n, s.n], moved: 0, up: 0, down: 0 };
    for (const [x, y, step, at, what] of [[floats(r.p), floats(s.p), 3, 0, 'movedPoints'], [floats(r.c), floats(s.c), 16, 12, 'movedCopies']]) {
      if (x.length !== y.length) { d.other = true; continue; }
      for (let i = 0; i < x.length; i += step) { const dx = y[i + at] - x[i + at], dy = y[i + at + 1] - x[i + at + 1], dz = y[i + at + 2] - x[i + at + 2]; const far = Math.hypot(dx, dy, dz); if (far > 0.0005) { out[what]++; d.moved++; } out.far = Math.max(out.far, far); out.up = Math.max(out.up, dy); out.down = Math.min(out.down, dy); d.up = Math.max(d.up, dy); d.down = Math.min(d.down, dy); }
    }
    out.differ.push(d);
  }
  for (const k of B.keys()) if (only.test(k) && !A.has(k)) { out.onlyB.push(k); out.same = false; }
  for (const k of ['up', 'down', 'far']) out[k] = +out[k].toFixed(3);
  return out;
}
export const BORDER = /^border/, LAND = /^backdrop/;
/** One line of it. */
export const line = (c) => (c.same ? `the very same (${c.items} pieces, ${c.points} points, ${c.copies} copies)${c.sameObjects ? ', not drawn again' : ''}` : `differs: ${c.movedPoints} of ${c.points} points and ${c.movedCopies} of ${c.copies} copies moved, up to ${c.up} m up and ${-c.down} m down${c.differ.some((d) => d.other) ? '; other counts: ' + c.differ.filter((d) => d.other).map((d) => `${d.name} ${d.points[0]}/${d.copies[0]} to ${d.points[1]}/${d.copies[1]}`).join(', ') : ''}${c.onlyA.length + c.onlyB.length ? `; only before ${c.onlyA.length}, only after ${c.onlyB.length}` : ''}`);
