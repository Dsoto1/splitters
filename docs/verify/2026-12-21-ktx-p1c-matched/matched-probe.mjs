// KTX-P1-C matched loads (lane B weapons, 2026-12-21): on main's build, st_johns, 63 bots, TDM, High, ?texcap=1024
// (the iPad tier), one view. Condition "fixture": every gun model served as the in-house KTX2 fixture (so gun maps
// go through the KTX2 gate beside characters); "plain": today's gun files (no KTX2 gun maps). 8 guns given in play,
// one every 2 s, then 60 s. Each model texture's creation and readiness times are polled in the page (250 ms) from
// the engine's texture cache. Software, headless Chromium: no hardware numbers.
//   CHROMIUM=... node matched.mjs <url> <fixture.glb> <fixture|plain> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [base, fixturePath, cond, out] = process.argv.slice(2);
const fixture = readFileSync(fixturePath);
const GIVE = ['core.battle_rifle', 'core.crossbow', 'core.freeze_ray', 'core.harpoon_bolter', 'core.heart_taser', 'core.goo_gun', 'core.blunderbuss', 'core.flare_gun'];
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
if (cond === 'fixture') await ctx.route(/\/models\/guns\/[^?#]+\.glb/, (route) => route.fulfill({ body: fixture, contentType: 'model/gltf-binary' }));
await ctx.addInitScript(() => {
  try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {}
  const tex = (window.__tex = new Map());
  const poll = () => {
    const cs = window.__cs;
    if (cs?.phase?.() === 'playing' && window.__playAt === undefined) window.__playAt = Math.round(performance.now());
    try {
      const now = Math.round(performance.now());
      for (const t of cs?.view?.scene?.getEngine().getLoadedTexturesCache() ?? []) {
        const u = t.url || '';
        const kind = /\/guns\//.test(u) ? 'gun' : /\/characters\//.test(u) ? 'char' : null;
        if (!kind) continue;
        let r = tex.get(t.uniqueId);
        if (!r) tex.set(t.uniqueId, (r = { u: u.replace(/^.*\/models\//, '').slice(0, 90), kind, seen: now, ready: null }));
        if (r.ready === null && t.isReady) r.ready = now;
      }
    } catch {}
    setTimeout(poll, 250);
  };
  poll();
});
const page = await ctx.newPage();
await page.goto(`${base}/?offline=st_johns&bots=63&gamemode=core.tdm&texcap=1024`);
await page.waitForFunction(() => window.__playAt !== undefined, null, { timeout: 1800000, polling: 1000 });
const givenAt = [];
for (const id of GIVE) {
  givenAt.push([id, await page.evaluate((w) => { window.__give(w); return Math.round(performance.now()); }, id)]);
  await page.waitForTimeout(2000);
}
await page.waitForTimeout(60000);
const res = await page.evaluate(() => ({ playAt: window.__playAt, end: Math.round(performance.now()), tex: [...window.__tex.values()] }));
writeFileSync(out, JSON.stringify({ cond, givenAt, ...res }));
await browser.close();
