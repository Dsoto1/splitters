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
const body = [grab('splitRide'), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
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
const OUTDOOR = { pos: [-32, 0.1, -97], yaw: 0, pitch: -0.05 }; // jc 'approach' stop, facing the span
const COVER = { pos: [-20.0, 0.1, -93], yaw: -Math.PI / 2, pitch: -0.05 }; // under the gallery's planks roof, looking out west
const put = (who, at) => sim(page, (m, me, [who, at]) => void ((who === null ? me : m.slots[who]).move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
const look = (i, s) => page.evaluate(([i, yaw, pitch]) => void Object.assign(i ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw, pitch }), [i, s.yaw, s.pitch]);
const PRESETS = { clear: { fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, rain: { fall: 'rain', amount: 0.45, wind: 0.2, fog: 0.15, clouds: 0 } };
const cases = SEATS === 2 ? [['p1-out_p2-cover', OUTDOOR, COVER], ['p1-cover_p2-out', COVER, OUTDOOR]] : [['solo-out', OUTDOOR], ['solo-cover', COVER]];
const results = [];
for (const [wname, w] of Object.entries(PRESETS)) {
  await page.evaluate((w) => window.__cs.view.setWeather(w), w);
  for (const [name, a, b] of cases) {
    await put(null, a.pos); if (b) await put(second, b.pos);
    for (let k = 0; k < 20; k++) { await look(0, a); if (b) await look(1, b); await sleep(100); }
    const r = await page.evaluate(async () => {
      const v = window.__cs.view; const W = v.weather; const sc = v.scene;
      const cams = v.seats?.length ? v.seats.map((s) => s.camera) : [sc.activeCamera];
      const per = cams.map(() => ({ draws: 0, shelterSum: 0, coveredTrue: 0 })); const frameStart = [];
      const o1 = sc.onAfterCameraRenderObservable.add((cam) => { const i = cams.indexOf(cam); if (i < 0) return; per[i].draws++; per[i].shelterSum += W.stats.shelter; per[i].coveredTrue += W.covered ? 1 : 0; });
      const o2 = sc.onBeforeRenderObservable.add(() => frameStart.push(W.stats.shelter));
      await new Promise((r) => setTimeout(r, 2000));
      sc.onAfterCameraRenderObservable.remove(o1); sc.onBeforeRenderObservable.remove(o2);
      const eyes = cams.map((c) => { const e = c.globalPosition; return { eye: [e.x, e.y, e.z].map((x) => +x.toFixed(2)), roof: W.roofOver ? !!W.roofOver({ x: e.x, y: e.y, z: e.z }) : null }; });
      return { particles: W.stats.particles, views: per.map((p, i) => ({ ...eyes[i], draws: p.draws, shelterUsed: +(p.shelterSum / Math.max(1, p.draws)).toFixed(3), coveredFrac: +(p.coveredTrue / Math.max(1, p.draws)).toFixed(2) })), soundShelter: +(frameStart.reduce((s, x) => s + x, 0) / Math.max(1, frameStart.length)).toFixed(3), indoorBed: window.__cs.interiors?.() };
    });
    const tag = `${GFX}-${SEATS}-${wname}-${name}`;
    await page.screenshot({ path: `${OUT}/${tag}.png` });
    results.push({ tag, ...r }); console.log(JSON.stringify({ tag, ...r }));
  }
}
writeFileSync(`${OUT}/results-${GFX}-${SEATS}.json`, JSON.stringify({ results, errs }, null, 1));
await browser.close();
