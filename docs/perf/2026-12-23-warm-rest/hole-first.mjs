// A fresh bullet hole on a prop, first drawn frame and third, in the sun and in the shade. node hole-first.mjs <label> <site dir> <out dir>
import { spawn } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs'; import { setTimeout as sleep } from 'node:timers/promises'; import { chromium } from 'playwright';
const [LABEL, SITE, OUT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true }); const PORT = String(4700 + Math.floor(Math.random() * 90));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', SITE, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true }); process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM }); const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0'); });
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
await page.goto(`http://127.0.0.1:${PORT}/?offline=${process.env.MAP ?? 'st_johns'}&gamemode=core.tdm&bots=1&test=1&seed=1&god=1&govern=0&hour=15`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__cs.view.prewarmed, null, { timeout: 900000, polling: 500 }); await sleep(8000);
const spots = await page.evaluate(() => {
  const v = window.__cs.view, s = v.scene, V = s.activeCamera.position.constructor, sun = s.lights.filter((l) => l.direction && l.getShadowGenerator?.()).sort((a, b) => b.intensity - a.intensity)[0]; const to = sun.direction.clone().normalize().scale(-1);
  const solid = (m) => m.isEnabled() && m.isVisible && /^(map_|prop_|batch|block|struct)/.test(m.name) && !/_holes$/.test(m.name) && (m.material?.alpha ?? 1) > 0.99; const Ray = s.createPickingRay(0, 0, null, s.activeCamera).constructor; const out = { sun: [], shade: [] };
  const nodes = s.transformNodes.filter((n) => /^prop_/.test(n.name) && n.isEnabled() && n.getChildMeshes().some((m) => m.getTotalVertices() > 0));
  for (const n of nodes) { if (out.sun.length > 3 && out.shade.length > 3) break; const b = n.getHierarchyBoundingVectors(), c = b.min.add(b.max).scale(0.5), h = b.max.subtract(b.min).scale(0.5); if (h.x < 0.25 || h.z < 0.25 || h.y < 0.3 || h.x > 3 || h.z > 3) continue;
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const dir = new V(x, 0, z), from = c.add(dir.scale((x ? h.x : h.z) + 1.4)); from.y = Math.min(c.y, b.min.y + 1.2); const p = s.pickWithRay(new Ray(from, dir.scale(-1), 3), (m) => solid(m)); if (!p?.hit || !p.pickedMesh.isDescendantOf(n)) continue; const nn = p.getNormal(true); if (!nn || V.Dot(nn, dir) < 0.95 || V.Dot(nn, to) < 0.35) continue; const lit = !s.pickWithRay(new Ray(p.pickedPoint.add(nn.scale(0.05)), to, 80), (m) => solid(m))?.hit; const list = lit ? out.sun : out.shade; if (list.length < 5 && !list.some((q) => q.node === n.name)) list.push({ node: n.name, at: p.pickedPoint.asArray(), n: nn.asArray(), eye: from.asArray() }); } }
  return { ...out, looked: nodes.length, sunDir: to.asArray() };
});
console.log(LABEL, JSON.stringify({ looked: spots.looked, sun: spots.sun.map((x) => x.node), shade: spots.shade.map((x) => x.node) }));
for (const kind of ['sun', 'shade']) for (const [i, q] of spots[kind].slice(0, 3).entries()) {
  const r = await page.evaluate(async ({ q }) => {
    const v = window.__cs.view, s = v.scene, e = s.getEngine(), V = s.activeCamera.position.constructor, cv = e.getRenderingCanvas(), me = window.__match.slots[window.__cs.slot], fr = () => new Promise((r) => { const o = s.onAfterRenderObservable.addOnce(() => r(cv.toDataURL('image/png'))); });
    const eyeH = 1.6; const hold = () => { me.health = 100; me.move = { ...me.move, vel: { x: 0, y: 0, z: 0 }, pos: { x: q.eye[0], y: q.at[1] - eyeH + 0.35, z: q.eye[2] } }; const dx = q.at[0] - q.eye[0], dz = q.at[2] - q.eye[2]; window.__cs.input.yaw = Math.atan2(dx, dz); window.__cs.input.pitch = 0; }; const T = setInterval(hold, 4);
    const cam = s.onBeforeRenderObservable.add(() => { const c = s.activeCamera; c.parent = null; c.position.set(q.eye[0], q.at[1] + 0.05, q.eye[2]); c.setTarget(new V(...q.at)); c.fov = 0.35; v.viewRoot?.setEnabled(false); });
    for (let k = 0; k < 40; k++) await fr(); const before = await fr(); const node = s.transformNodes.find((n) => n.name === q.node); const inv = node.computeWorldMatrix(true).clone().invert(); const lp = V.TransformCoordinates(new V(...q.at), inv), ln = V.TransformNormal(new V(...q.n), inv).normalize();
    const n0 = Object.keys(e._compiledEffects).length; v.impacts.holeOnProp(node, lp, ln, 1, 'wood'); const first = await fr(); const n1 = Object.keys(e._compiledEffects).length; await fr(); const third = await fr(); for (let k = 0; k < 6; k++) await fr(); const later = await fr(); clearInterval(T); s.onBeforeRenderObservable.remove(cam); return { before, first, third, later, built: n1 - n0 };
  }, { q });
  for (const k of ['before', 'first', 'third', 'later']) writeFileSync(`${OUT}/${LABEL}-${kind}-${i}-${k}.png`, Buffer.from(r[k].split(',')[1], 'base64')); console.log(`  ${kind} ${i} ${q.node} at ${q.at.map((x) => x.toFixed(2))}: programs built by the first frame ${r.built}`);
}
await browser.close(); process.exit(0);
