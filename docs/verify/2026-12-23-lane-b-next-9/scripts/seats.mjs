// LANE-B-NEXT-9 in split screen: big rocks (ROCK-REPEAT) and the trees outside (SCENERY-SECOND-EYE) beside either player, on the joined build.
// node seats.mjs <map> <site dir> <pictures prefix> <quality>
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const [MAP, SITE, OUT, Q] = process.argv.slice(2);
const PORT = String(4700 + Math.floor(Math.random() * 90)), T0 = Date.now(), say = (...a) => console.log(new Date().toISOString().slice(11, 19), ((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', SITE, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const ctx = await b.newContext({ viewport: { width: 960, height: 1080 } });
await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0'); }, Q);
const p = await ctx.newPage(); const errors = [];
p.on('pageerror', (e) => { errors.push(String(e).slice(0, 200)); say('PAGE ERROR', String(e).slice(0, 200)); });
await p.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=1&test=1&seed=1&god=1&govern=0&seats=2`);
await p.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__cs.view.prewarmed && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 1500000, polling: 500 });
say(MAP, Q, 'both players stand'); await sleep(4000);
await p.evaluate(async () => {
  const v = window.__cs.view, s = v.scene, m = window.__match; m.phaseEndTick = Infinity;
  let now = performance.now(); const d0 = Date.now() - now; performance.now = () => now; Date.now = () => Math.round(d0 + now);
  let queue = []; window.requestAnimationFrame = (f) => (queue.push(f), queue.length); window.cancelAnimationFrame = () => {}; await new Promise((r) => setTimeout(r, 500));
  s.onBeforeRenderObservable.add(() => { for (const a of v.avatars.values()) a.root.setEnabled(false); self.__spots?.forEach((L, k) => s.activeCameras[k]?.position.set(L.x, L.y + 1.64, L.z)); });
  const put = () => self.__spots?.forEach((L, k) => { const c = m.slots[k ? window.__couch.seats[0].slot : window.__cs.slot]; c.health = 100; c.move = { ...c.move, velY: 0, grounded: true, pos: { x: L.x, y: L.y, z: L.z } }; const i = k ? window.__couch.seats[0].seat.input : window.__cs.input; i.yaw = L.yaw; i.pitch = L.pitch; });
  self.__step = (ms) => { put(); now += ms; const q = queue; queue = []; for (const f of q) f(now); };
});
const spots = await p.evaluate(() => {
  const v = window.__cs.view, scene = v.scene, V = scene.activeCameras[0].position.constructor, m = window.__match.map;
  const H = { boulder_round: 1.4, boulder_angular: 1.5, outcrop: 2.4, slab: 0.4, boulder_shard: 1.85, sandstone: 1.2, sandstone_spires: 7.9, pebbles: 0.3 };
  const sp = m.entities.filter((e) => e.kind === 'spawn').map((e) => ({ x: e.position[0], y: e.position[1] + 0.02, z: e.position[2] }));
  const rocks = m.entities.filter((e) => /^env\.rock\./.test(e.model ?? '')).map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2], h: (H[e.model.split('.')[2]] ?? 0.6) * (e.scale ?? 1), kind: e.model.split('.')[2] }));
  const Ray = scene.createPickingRay(0, 0, null, scene.activeCameras[0]).constructor;
  const solid = scene.meshes.filter((q) => q.isEnabled() && q.isVisible && q.getTotalVertices() && !/^(sky|cloud|weather|fx_|player|actor|border_glow|backdrop_(?!ground))/.test(q.name) && !/env\.rock/.test(q.name + (q.material?.name ?? '')));
  const free = (e, at, short) => { const d = new V(at.x - e.x, at.y - e.y, at.z - e.z), len = d.length(); d.normalize(); return !scene.pickWithRay(new Ray(new V(e.x, e.y, e.z), d, Math.max(0.1, len - short)), (q) => solid.includes(q), true)?.hit; };
  const look = (s, at) => ({ ...s, yaw: Math.atan2(at.x - s.x, at.z - s.z), pitch: Math.atan2(at.y - (s.y + 1.64), Math.hypot(at.x - s.x, at.z - s.z)) });
  let rock = null, best = Infinity;
  for (const s of sp) for (const r of rocks) { if (r.h < 3.4) continue; const d = Math.hypot(r.x - s.x, r.z - s.z); if (d < r.h * 1.1 + 2 || d > 40) continue; const small = rocks.filter((q) => q.h < 2.4 && Math.hypot(q.x - r.x, q.z - r.z) < 14).length; const score = d - Math.min(small, 4) * 3; if (score < best && free({ x: s.x, y: s.y + 1.64, z: s.z }, { x: r.x, y: r.y + r.h * 0.6, z: r.z }, r.h)) { best = score; rock = { ...look(s, { x: r.x, y: r.y + r.h * 0.5, z: r.z }), d: +d.toFixed(1), of: `${r.kind} ${r.h.toFixed(1)} m`, small }; } }
  const sc = [...(v.border?.scatters ?? []), ...(v.backdropVisuals?.scatters ?? [])].filter((x) => x.env && !x.options.farOnly); self.__scatters = sc;
  const trees = []; for (const x of sc) for (const g of x.env.groups ?? []) if (!/rock|log|deadwood|bush|grass|fern|flower/.test(g.file ?? '')) for (const c of g.copies ?? []) trees.push({ x: c.x, y: c.y, z: c.z, file: g.file });
  let tree = null; best = Infinity;
  for (const s of sp) for (const t of trees) { const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < 5 || d >= best) continue; if (free({ x: s.x, y: s.y + 1.64, z: s.z }, { x: t.x, y: t.y + 3, z: t.z }, 1.5)) { best = d; tree = { ...look(s, { x: t.x, y: t.y + 2.2, z: t.z }), d: +d.toFixed(1), of: t.file }; } }
  const far = (from) => [...sp].sort((a, c) => Math.hypot(c.x - from.x, c.z - from.z) - Math.hypot(a.x - from.x, a.z - from.z))[0];
  return { spawns: sp.length, rocks: rocks.length, trees: trees.length, rock, tree, farRock: rock && { ...far(rock), yaw: 0, pitch: 0 }, farTree: tree && { ...far(tree), yaw: 0, pitch: 0 } };
});
say('spots', JSON.stringify(spots));
const rows = [];
for (const [name, two] of [['rock-2', [spots.farRock, spots.rock]], ['rock-1', [spots.rock, spots.farRock]], ['tree-2', [spots.farTree, spots.tree]], ['tree-1', [spots.tree, spots.farTree]]]) {
  if (!two[0] || !two[1]) { say(name, 'no place for it on this map'); continue; }
  const r = await p.evaluate(async (two) => {
    const v = window.__cs.view, s = v.scene, cv = s.getEngine().getRenderingCanvas(); self.__spots = two;
    for (let k = 0; k < 30; k++) { self.__step(50); if (k % 4 === 0) await new Promise((r) => setTimeout(r, 0)); }
    v.atmosphere.cache?.invalidate(); self.__step(0); self.__step(0);
    return { url: cv.toDataURL('image/png'), eyes: s.activeCameras.map((c) => c.globalPosition.asArray().map((x) => +x.toFixed(1))), levels: self.__scatters.map((x) => x.env.stats().perLevel.join('/')), rock: s.materials.filter((m) => /env\.rock/.test(m.name)).map((m) => m.name) };
  }, two);
  writeFileSync(`${OUT}-${MAP}-${Q}-${name}.png`, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; rows.push({ name, ...r }); say(name, JSON.stringify(r));
}
writeFileSync(`${OUT}-${MAP}-${Q}.json`, JSON.stringify({ spots, rows, errors }, null, 1));
say(rows.length, 'pictures,', errors.length, 'page errors'); await b.close(); process.exit(0);
