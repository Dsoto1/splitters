// R04-CALLBACK driver (proto/r04-callback build, ?cbprobe=1): one match from the menu, the player standing at spawn
// (the owner's steps: the first view after spawning, no fight, no overlay), WARM_S warm-up, then MEAS_S recorded;
// writes every engine display callback (rAF timestamp, entry, accepted/skipped by the frame cap, frame work, exit, cap)
// and the long animation frames. Software (headless Chromium, SwiftShader): no frame time here is a Mac's.
//   CHROMIUM=... MAP=st_johns BOTS=63 CAP=60|0 QUALITY=high SCALE=sharp WARM_S=20 MEAS_S=60 node cbrun.mjs <repo> <dist> <port> <out.json>
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [dir, dist, PORT, OUT] = process.argv.slice(2);
const CFG = { map: process.env.MAP ?? 'st_johns', bots: Number(process.env.BOTS ?? 63), cap: process.env.CAP ?? '60', quality: process.env.QUALITY ?? 'high', scale: process.env.SCALE ?? 'sharp' };
const WARM_S = Number(process.env.WARM_S ?? 20);
const MEAS_S = Number(process.env.MEAS_S ?? 60);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', '--outDir', dist], { cwd: dir, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript((c) => {
  localStorage.setItem('cs.arcade', JSON.stringify({ map: c.map, mode: 'core.tdm', bots: c.bots, skill: 'normal', scoreLimit: 10000, minutes: 60 }));
  localStorage.setItem('tiletrigger.graphics', c.quality);
  localStorage.setItem('tiletrigger.renderScale', c.scale);
  localStorage.setItem('tiletrigger.frameCap', c.cap);
}, CFG);
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${PORT}/?test=1&name=Tester&vote=0&cbprobe=1&offline=${CFG.map}&bots=${CFG.bots}&gamemode=core.tdm`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase?.() === 'playing', null, { timeout: 900000, polling: 1000 });
const loadS = Math.round((Date.now() - t0) / 1000);
await page.evaluate(() => window.__sim?.eval?.('(m) => void (m.phaseEndTick = Infinity)')).catch(() => {});
await sleep(WARM_S * 1000);
await page.evaluate(() => window.__cbProbe.reset());
await sleep(MEAS_S * 1000);
const data = await page.evaluate(() => ({ rows: window.__cbProbe.rows(), loaf: window.__cbProbe.loaf(), cap: localStorage.getItem('tiletrigger.frameCap'), map: window.__cs?.map, bots: window.__cs ? undefined : null }));
const roster = await page.evaluate(() => window.__sim?.eval?.('(m) => ({ humans: m.combatants().filter((c) => c.kind === "human").length, bots: m.combatants().filter((c) => c.kind === "bot").length })')).catch(() => null);
writeFileSync(OUT, JSON.stringify({ cfg: CFG, warmS: WARM_S, measS: MEAS_S, loadS, roster, errors, ...data }));
console.log(JSON.stringify({ out: OUT, loadS, rows: data.rows.length, loaf: data.loaf.length, roster, errors: errors.length }));
await browser.close();
process.exit(0);
