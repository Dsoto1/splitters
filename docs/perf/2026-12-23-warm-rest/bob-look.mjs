// The first weapon dropped by a fallen player after the warm-up: programs built, and the frames until its ring and its gun are drawn.
// node drop.mjs <site dir>
import { spawn } from 'node:child_process'; import { setTimeout as sleep } from 'node:timers/promises'; import { chromium } from 'playwright';
const PORT = String(4700 + Math.floor(Math.random() * 90)); const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', process.argv[2], '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true }); process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM }); const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0'); });
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('page error', e.message)); await p.goto(`http://127.0.0.1:${PORT}/?offline=${process.env.MAP ?? 'st_johns'}&gamemode=core.tdm&bots=1&test=1&seed=1&god=1&govern=0`);
await p.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__cs.view.prewarmed, null, { timeout: 900000, polling: 500 }); await sleep(8000);
const shot = await p.evaluate(async () => { const v = window.__cs.view, s = v.scene, cv = s.getEngine().getRenderingCanvas(), m = window.__match; m.phaseEndTick = Infinity;
  for (const x of v.pickups.values()) Object.defineProperty(x, 'phase', { get: () => -Math.PI / 2 - performance.now() * 0.003 }); // every one held at the bottom of its bob
  const e = m.map.entities.find((x) => x.kind === 'pickup' && /weapon/.test(x.item)), me = m.slots[window.__cs.slot], at = { x: e.position[0], y: e.position[1] + 0.02, z: e.position[2] - 1.9 };
  setInterval(() => { me.health = 100; me.move = { ...me.move, velY: 0, grounded: true, pos: { ...at } }; window.__cs.input.yaw = 0; window.__cs.input.pitch = -0.7; }, 8); await new Promise((q) => setTimeout(q, 9000)); const p = v.pickups.get(e.id), low = p.root.position.y - p.baseY;
  const out = []; for (let k = 0; k < 6; k++) await new Promise((q) => s.onAfterRenderObservable.addOnce(() => { if (k === 5) out.push(cv.toDataURL('image/png')); q(); })); out.push(`${e.item} ${low.toFixed(3)}`); return out; });
console.log(shot[1]); (await import('node:fs')).writeFileSync(process.argv[3], Buffer.from(shot[0].split(',')[1], 'base64')); await b.close(); process.exit(0);
