// intermissionvote failed on the check's machine: is the room kept for the vote still the old size's in the first DRAWN frame of the
// new size, or only when the test looks before the browser has told the page? For each change of size: what the page says right after
// setViewportSize, when the resize event comes, and what every drawn frame after it has.
import { chromium } from 'playwright';
const E = process.env, BASE = E.BASE, RATE = Number(E.RATE ?? 1);
const say = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const b = await chromium.launch({ executablePath: E.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage();
page.on('pageerror', (e) => say('page error', e.message.slice(0, 160)));
await page.goto(`${BASE}/?test=1&name=Tester&offline=${E.MAP ?? 'arena'}&gamemode=core.tdm&vote=1`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 240000 });
await page.evaluate(() => { const t = window.__cs.career(); if (t) t.startedAt -= 60_000; });
await page.evaluate(() => window.__sim.eval('(m) => m.endMatch()'));
await page.waitForFunction(() => document.getElementById('map-vote')?.hidden === false, null, { timeout: 60000 });
await page.evaluate(() => window.__sim.eval('(m) => void (globalThis.__h = setInterval(() => (m.phaseEndTick = m.tick + 290), 100))'));
await page.waitForFunction(() => document.getElementById('match-progress')?.dataset.done === '1', null, { timeout: 120000 });
say('card and vote are up');
if (RATE > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); say('page slowed', RATE, 'times'); }
await page.evaluate(() => {
  const room = () => ({ kept: parseFloat(document.getElementById('hud').style.getPropertyValue('--vote-h')), needs: document.getElementById('map-vote').offsetHeight + 16 });
  window.__room = room; window.__log = [];
  addEventListener('resize', () => { window.__log.push(['resize event', Math.round(performance.now()), innerWidth, room()]); });
  let last = 0; const f = (t) => { const w = innerWidth, r = room(); window.__log.push(['drawn frame', Math.round(performance.now()), w, r, Math.round(t - last)]); last = t; if (window.__log.length > 4000) window.__log.splice(0, 2000); requestAnimationFrame(f); }; requestAnimationFrame(f);
});
let early = 0, wrongDrawn = 0, n = 0;
for (let i = 0; i < Number(E.TIMES ?? 12); i++) {
  const [w, h] = i % 2 ? [1280, 720] : [844, 390];
  await page.evaluate(() => (window.__log.length = 0));
  await page.setViewportSize({ width: w, height: h });
  const first = await page.evaluate((w) => ({ at: Math.round(performance.now()), width: innerWidth, new: innerWidth === w, room: window.__room(), eventYet: window.__log.some((x) => x[0] === 'resize event') }), w);
  await page.waitForTimeout(1500);
  const log = await page.evaluate((w) => window.__log.filter((x) => x[2] === w).slice(0, 6), w);
  n++; if (first.new && !first.eventYet) early++;
  const drawn = log.filter((x) => x[0] === 'drawn frame'); if (drawn.some((x) => x[3].kept !== x[3].needs)) wrongDrawn++;
  say(`${w}x${h}`, 'first look', JSON.stringify(first), '| then', JSON.stringify(log.slice(0, 3)));
}
say(`${n} changes of size: the test's first look came before the resize event ${early} times; a drawn frame of the new size with the old room: ${wrongDrawn} times`);
await b.close();
