// BREAK-MERGED: the same places drawn with `?perfoff=breakmerge` and without, one page each, on a clock of the script's own.
// node pics.mjs <map> <low|medium|high> <seats> <old|new> <out folder>
import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises'; import { chromium } from 'playwright';
const [MAP, Q, SEATS, MODE, OUT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const PORT = String(4800 + Math.floor(Math.random() * 90)); const tag = `${MAP}-${Q}-x${SEATS}`;
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', ...(process.env.PERF_DIST ? ['--outDir', process.env.PERF_DIST] : [])], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0'); window.__poseCheck = false; }, Q);
const page = await ctx.newPage(); page.setDefaultTimeout(0); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/^pics:/.test(m.text())) console.log(m.text()); });
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.deathmatch&bots=2&test=1&seed=1&god=1${SEATS === '2' ? '&seats=2' : ''}${MODE === 'old' ? '&perfoff=breakmerge' : ''}`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 600000, polling: 1000 });
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 600000, polling: 500 }).catch(() => {});
await page.evaluate(() => window.__cs.view.propBatches.settled()); await sleep(6000);
console.log(`${tag} ${MODE}: loaded in ${Math.round((Date.now() - t0) / 1000)} s`);
await page.addStyleTag({ content: 'body > *:not(canvas):not(#game):not(#app) { visibility: hidden !important } #hud, .hud { visibility: hidden !important }' });
const found = await page.evaluate(async () => {
  const v = window.__cs.view, m = window.__match, gl = v.scene.getEngine()._gl; const W = (window.__P = {});
  const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  W.seed = (n) => { Math.random = seeded(n); };
  let now = 5e6; const d0 = 1.8e12; performance.now = () => now; Date.now = () => Math.round(d0 + now);
  let queue = []; window.requestAnimationFrame = (f) => (queue.push(f), queue.length); window.cancelAnimationFrame = () => {};
  await new Promise((r) => setTimeout(r, 400)); W.seed(7);
  const draw = (on) => { for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (on) delete gl[f]; else gl[f] = () => {}; }; W.draw = draw;
  // Everyone else held far off; you where the pictures are taken.
  const me = () => m.slots[window.__cs.slot], seat1 = () => window.__couch?.seats?.[0]?.seat; const others = m.combatants().filter((c) => c !== me());
  W.eye = null; const place = () => { for (const c of others) if (c.bot) c.move = { ...c.move, pos: { x: W.far.x, y: W.far.y, z: W.far.z }, vx: 0, vz: 0, velY: 0 }; if (!W.eye) return; const who = [me()]; const s1 = seat1(); if (s1) who.push(m.slots[s1.slot]); who.forEach((c, i) => { const e = W.eye[Math.min(i, W.eye.length - 1)]; if (c?.move) c.move = { ...c.move, pos: { x: e.x, y: e.y, z: e.z }, vx: 0, vz: 0, velY: 0 }; const inp = i ? s1.input : window.__cs.input; if (inp) { inp.yaw = e.yaw; inp.pitch = e.pitch; } }); };
  W.step = async (n = 1, dt = 1000 / 60) => { for (let i = 0; i < n; i++) { place(); now += dt; const q = queue; queue = []; for (const f of q) f(now); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); } };
  // Where the most breakable furniture stands together, seen from 4.5 m with nothing between.
  const ents = m.map.entities; const D = [...m.scenario.destructibles.values()].filter((d) => ents[d.i]?.kind === 'prop' && v.props.get(d.i)?.isEnabled(false)); W.D = D;
  const at = (d) => ents[d.i].position; const spots = [];
  const down = (x, y, z) => { const h = v.raycastLevel({ x, y: y + 1.2, z }, { x: 0, y: -1, z: 0 }, 3); return h ? y + 1.2 - h.dist : null; };
  const seen = (a, b) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z); const h = v.raycastLevel(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l); return !h || h.dist > l - 0.6; };
  for (const d of D) { const p = at(d), g = down(p[0], p[1], p[2]) ?? p[1]; for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, x = p[0] + Math.sin(a) * 4.5, z = p[2] + Math.cos(a) * 4.5, y = down(x, g, z); if (y === null || Math.abs(y - g) > 0.4) continue; const e = { x, y: y + 1.6, z }; let n = 0; const files = new Set(); for (const o of D) { const q = at(o); const dx = q[0] - x, dz = q[2] - z, l = Math.hypot(dx, dz); if (l > 11 || l < 1.2 || (dx * -Math.sin(a) + dz * -Math.cos(a)) / l < 0.75 || Math.abs(q[1] - y) > 1.5) continue; if (seen(e, { x: q[0], y: q[1] + 0.4, z: q[2] })) { n++; files.add(ents[o.i].model + (ents[o.i].variant ?? '')); } } spots.push({ x, y: y + 0.02, z, yaw: a + Math.PI, pitch: -0.18, n, files: files.size, score: files.size * 2 + n }); } }
  spots.sort((p, q) => q.score - p.score || p.x - q.x || p.z - q.z); const pick = []; for (const s of spots) { if (pick.every((p) => Math.hypot(p.x - s.x, p.z - s.z) > 10)) pick.push(s); if (pick.length === 3) break; }
  W.spots = pick; const spawn = ents.filter((e) => e.kind === 'spawn').map((e) => e.position).sort((p, q) => Math.hypot(q[0] - pick[0].x, q[2] - pick[0].z) - Math.hypot(p[0] - pick[0].x, p[2] - pick[0].z))[0]; W.far = { x: spawn[0], y: spawn[1] + 0.1, z: spawn[2] };
  draw(false); return { pieces: D.length, spots: pick };
});
console.log(JSON.stringify(found));
const log = { found, shots: {} };
const shot = async (name) => { const info = await page.evaluate(async () => { const W = window.__P, v = window.__cs.view, gl = v.scene.getEngine()._gl; W.draw(true); let n = 0, tri = 0; const count = (f, k, i) => { const was = Object.getPrototypeOf(gl)[f]; gl[f] = function (...a) { n++; tri += (a[k] / 3) * (i ? a[i] : 1); return was.apply(gl, a); }; }; await W.step(1); count('drawElements', 1); count('drawArrays', 2); count('drawElementsInstanced', 1, 4); count('drawArraysInstanced', 2, 3); await W.step(1); W.draw(true); return { draws: n, ktris: Math.round(tri / 1000), stats: v.propBatches.stats() }; }); const b = await page.screenshot({ path: `${OUT}/${tag}-${name}-${MODE}.png` }); void b; await page.evaluate(() => window.__P.draw(false)); log.shots[name] = info; };
const go = (i, back = 0, n = 90) => page.evaluate(async ({ i, back, n }) => { const W = window.__P, s = W.spots; const e = (j) => { const p = s[j % s.length]; return { ...p, x: p.x - Math.sin(p.yaw) * back, z: p.z - Math.cos(p.yaw) * back }; }; W.eye = [e(i), e(i + 1)]; await W.step(n); }, { i, back, n });
const spots = found.spots.length;
for (let i = 0; i < spots; i++) { await go(i); await shot(`${i}-stands`); }
// One piece breaks in front of you: the first frame it is gone in and the two after it, each drawn, with what is there in each.
await go(0); const one = await page.evaluate(async () => { const W = window.__P, v = window.__cs.view, m = window.__match, ents = m.map.entities, s = W.spots[0]; const f = (d) => { const p = ents[d.i].position, dx = p[0] - s.x, dz = p[2] - s.z, l = Math.hypot(dx, dz); return l > 9 || l < 2 || Math.abs(p[1] + 1.6 - s.y) > 1.5 ? -1 : (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / l; }; const d = [...W.D].sort((a, b) => f(b) - f(a))[0]; W.one = d; W.had = new Set(v.debrisBodies.map((b) => b.body)); W.seed(21); W.draw(true); m.scenario.damageDestructible(d, 1e6, true, null); let k = 0; for (; k < 12; k++) { await W.step(1); if (!v.props.get(d.i).isEnabled(false)) break; await new Promise((r) => setTimeout(r, 0)); } return { what: ents[d.i].model, after: k }; });
log.one = { ...one, frames: [] };
for (let k = 0; k < 3; k++) { log.one.frames.push(await page.evaluate(async (k) => { const W = window.__P, v = window.__cs.view; if (k) await W.step(1); const n = v.props.get(W.one.i); return { drawn: !!v.propBatches.copyState(n)?.drawnHere || n.getChildMeshes().some((c) => c.isEnabled()), debris: v.debrisBodies.filter((b) => !W.had.has(b.body)).length }; }, k)); await page.screenshot({ path: `${OUT}/${tag}-0-frame${k}-${MODE}.png` }); }
console.log(`one piece: ${JSON.stringify(log.one)}`);
await page.evaluate(async () => { const W = window.__P; W.draw(false); W.seed(13); window.__match.scenario.reset(); for (let i = 0; i < 40; i++) await W.step(1); await W.step(60, 700); });
// What stands in view broken: all but one of a kind, then the debris gone.
const broke = await page.evaluate(async () => { const W = window.__P, m = window.__match, ents = m.map.entities; W.seed(11); const near = W.D.filter((d) => W.spots.some((s) => { const p = ents[d.i].position; return Math.hypot(p[0] - s.x, p[2] - s.z) < 11; })); W.broken = near.filter((_, i) => i % 3 !== 2); for (const d of W.broken) m.scenario.damageDestructible(d, 1e6, true, null); await W.step(4); return { broken: W.broken.length, off: W.broken.filter((d) => !window.__cs.view.props.get(d.i).isEnabled(false)).length }; });
log.broke = broke; console.log(JSON.stringify(broke));
await page.evaluate(() => window.__P.step(60, 700)); for (let i = 0; i < spots; i++) { await go(i, 0, 60); await shot(`${i}-broken`); }
// A lost graphics context while they lie broken.
const lost = await page.evaluate(async () => { const W = window.__P, e = window.__cs.view.scene.getEngine(); W.draw(true); const x = e._gl.getExtension('WEBGL_lose_context'); if (!x) return false; window.__lose = x; x.loseContext(); return true; });
if (lost) { for (let k = 0; k < 80 && !(await page.evaluate(() => window.__cs.view.scene.getEngine()._contextWasLost)); k++) await sleep(100); await page.evaluate(() => window.__lose.restoreContext()); for (let k = 0; k < 300; k++) { await page.evaluate(() => window.__P.step(2)); if (await page.evaluate(() => !window.__cs.view.scene.getEngine()._contextWasLost && !window.__cs.view.contextState().restoring)) break; await sleep(200); } await page.evaluate(() => window.__P.draw(false)); for (let i = 0; i < spots; i++) { await go(i, 0, 60); await shot(`${i}-restored`); } }
// The next round.
await page.evaluate(async () => { const W = window.__P; W.seed(13); window.__match.scenario.reset(); await W.step(60); }); for (let i = 0; i < spots; i++) { await go(i, 0, 60); await shot(`${i}-again`); }
// While pieces change their level of detail: backing off from the first place in small steps, a picture in the middle of a change.
const fade = await page.evaluate(async () => { const W = window.__P, v = window.__cs.view, s = W.spots[0]; for (let back = 0; back < 40; back += 0.5) { W.eye = [{ ...s, x: s.x - Math.sin(s.yaw) * back, z: s.z - Math.cos(s.yaw) * back }]; await W.step(1); const f = W.D.filter((d) => v.propBatches.copyState(v.props.get(d.i))?.fading); if (f.length) { await W.step(6); return { back, fading: f.length }; } } return null; });
log.fade = fade; console.log(`fade ${JSON.stringify(fade)}`); if (fade) await shot('fading');
log.errors = errors; writeFileSync(`${OUT}/${tag}-${MODE}.json`, JSON.stringify(log, null, 1)); console.log(`${tag} ${MODE}: done in ${Math.round((Date.now() - t0) / 1000)} s, errors ${errors.length} ${errors.slice(0, 2).join(' | ')}`);
await browser.close(); process.exit(0);
