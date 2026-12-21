// AS-B6 probe: one player in the open, one under the gallery roof of art01_study's jc courtyard; clear vs rain; per view
// what the weather layer used (shelter), what each eye's own roof test says, rain particles, the shelter the rain
// sound reads, pictures. WT=<fixture worktree> OUT=<dir> GFX=low|high SEATS=1|2 PORT=<served build>
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const WT = process.env.WT; const OUT = process.env.OUT; const GFX = process.env.GFX ?? 'high'; const SEATS = +(process.env.SEATS ?? 2);
mkdirSync(OUT, { recursive: true });
const require = createRequire(`${WT}/e2e/`); const { chromium } = require('playwright');
const src = readFileSync(`${WT}/e2e/run.mjs`, 'utf8');
const grab = (n) => { const s = src.indexOf(`async function ${n}(`); const e = src.indexOf('\nasync function ', s + 10); return src.slice(s, e); };
const CLIENT = `http://127.0.0.1:${process.env.PORT ?? 4399}`; const T = (ms) => ms * 2; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
async function simWait(page, fn, arg, ms) { const until = Date.now() + ms; while (Date.now() < until) { if (await sim(page, fn, arg).catch(() => false)) return true; await sleep(100); } return false; }
const body = [grab('splitRide').replace('&seats=2', '&daycycle=2&seats=2'), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const H = new Function('CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide, holdBots, playWithoutMouse };`)(CLIENT, T, new Set(), sim, simWait, sleep, () => {});
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let page, second = null;
if (SEATS === 2) ({ page, second } = await H.splitRide(browser, 'art01_study', { assist: 'off', graphics: GFX }));
else {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); page = await ctx.newPage();
  await page.addInitScript((g) => localStorage.setItem('tiletrigger.graphics', g), GFX);
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=art01_study&gamemode=core.tdm&seats=1`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 360000 });
  await H.holdBots(page); await H.playWithoutMouse?.(page).catch(() => {});
}
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await sim(page, (m) => { for (const c of m.combatants()) if (c.bot) c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; });
const put = (who, at) => sim(page, (m, me, [who, at]) => void ((who === null ? me : m.slots[who]).move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
const look = (i, s) => page.evaluate(([i, yaw, pitch]) => void Object.assign(i ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw, pitch }), [i, s.yaw, s.pitch]);
await page.evaluate(() => window.__cs.view.setWeather({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }));
await put(null, [-32, 0.1, -97]); await put(second, [-31, 0.1, -97]);
const samples = [];
const t0 = Date.now();
for (let k = 0; k < 16; k++) {
  for (let j = 0; j < 20; j++) { await look(0, { yaw: 0, pitch: -0.05 }); await look(1, { yaw: 0, pitch: -0.05 }); await sleep(250); }
  const info = await page.evaluate(() => { const v = window.__cs.view; const d = v.dayCycle; return d ? { sun: +d.sunHours.toFixed(2), look: +d.lookHours.toFixed(2), steps: d.stats.steps, redraws: d.stats.shadowRedraws, lights: d.lights, interiors: window.__cs.interiors?.().beds } : null; });
  const file = `${OUT}/dusk-${k}.png`; await page.screenshot({ path: file });
  samples.push({ t: Math.round((Date.now() - t0) / 1000), info, file }); console.log(JSON.stringify(samples[samples.length - 1]));
}
writeFileSync(`${OUT}/dusk.json`, JSON.stringify(samples, null, 1));
await browser.close();
