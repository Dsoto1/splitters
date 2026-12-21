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
const body = [grab('splitRide').replace('&gamemode=core.tdm', '&gamemode=core.deathmatch').replace('god=1&', '').replace('if (graphics) await page.addInitScript', "await page.addInitScript(() => { localStorage.setItem('cs.volume', '0'); localStorage.setItem('tiletrigger.captions', 'dir'); }); if (graphics) await page.addInitScript"), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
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
await page.evaluate(() => window.__cs.view.setWeather({ fall: 'rain', amount: 0.45, wind: 0.2, fog: 0.15, clouds: 0 }));
const put = (who, at) => sim(page, (m, me, [who, at]) => void ((who === null ? me : m.slots[who]).move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
const look = (i, yaw, pitch = 0) => page.evaluate(([i, yaw, pitch]) => void Object.assign(i ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw, pitch }), [i, yaw, pitch]);
const health = (v) => sim(page, (m, me, [who, v]) => { for (const c of [me, m.slots[who]]) c.health = v; }, [second, v]);
await put(null, [-32, 0.1, -97]); await put(second, [-32, 0.1, -89]);
for (let k = 0; k < 15; k++) { await look(0, 0, -0.05); await look(1, Math.PI, -0.05); await health(1e6); await sleep(100); }
const read = () => page.evaluate(() => {
  const huds = [window.__cs.hud, window.__couch.seats[0].seat.hud];
  const boxes = [...document.querySelectorAll('#hud')];
  const caps = [window.__cs.captions?.(), (window.__couch.seats[0].captions ?? window.__couch.seats[0].seat.captions ?? window.__couch.seats[0].player?.captions)?.debug?.()];
  return huds.map((h, i) => ({ hurt: +h.hurtOverlay().opacity.toFixed(3), dir: !!boxes[i]?.querySelector('#hurt')?.classList.contains('dir'), low: +(h.lowHealthOverlay?.().opacity ?? 0).toFixed(3), captions: caps[i] ? { mode: caps[i].mode, shown: caps[i].shown, texts: caps[i].log.slice(-6).map((e) => `${e.by}:${e.text}`) } : null }));
});
const reduce = await page.evaluate(() => ({ vol: localStorage.getItem('cs.volume'), caps: localStorage.getItem('tiletrigger.captions'), seatKeys: Object.keys(window.__couch.seats[0]) }));
await page.evaluate(() => { window.__autoInput = { buttons: 2 }; window.__autoInput1 = { buttons: 2 }; });
const under = [];
for (let k = 0; k < 12; k++) { const b = k % 2 ? 0 : 2; await page.evaluate((b) => { window.__autoInput = { buttons: b }; window.__autoInput1 = { buttons: b }; }, b); await health(1e6); await sleep(150); under.push(await read()); }
await page.screenshot({ path: `${OUT}/warn-${GFX}-hit.png` });
await page.evaluate(() => { window.__autoInput = { buttons: 0 }; window.__autoInput1 = { buttons: 0 }; });
await sleep(1500); await health(15); await sleep(2000);
const low = await read();
await page.screenshot({ path: `${OUT}/warn-${GFX}-lowhealth.png` });
const out = { GFX, reduce, under: under.map((u) => u.map((s) => ({ hurt: s.hurt, dir: s.dir }))), peak: [0, 1].map((i) => Math.max(...under.map((u) => u[i].hurt))), dirSeen: [0, 1].map((i) => under.some((u) => u[i].dir)), capsDuring: under[under.length - 1].map((s) => s.captions), shownEach: under.map((u) => u.map((s) => (s.captions?.shown ?? []).join('|'))), low, errs };
writeFileSync(`${OUT}/warn-${GFX}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ shownEach: out.shownEach, ammo: await page.evaluate(() => [...document.querySelectorAll('#hud')].map((h) => h.querySelector('.ammo, #ammo')?.textContent?.trim()))})); console.log(JSON.stringify({ GFX, reduce, peak: out.peak, dirSeen: out.dirSeen, capsDuring: out.capsDuring, low: low.map((s) => ({ low: s.low, hurt: s.hurt })) }));
await browser.close();
