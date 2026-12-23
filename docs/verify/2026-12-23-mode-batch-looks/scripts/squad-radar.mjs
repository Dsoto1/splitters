// A squadmate's streak rewards in the page (SQUAD-RADAR, 23 Dec 2026): their UAV shows on your map, their Counter-UAV
// doesn't jam you, and the feed calls neither an enemy's. The same for a teammate; an enemy's jams you and reads "enemy".
// BASE: a served client build; OUT: a folder for the pictures; CHROMIUM: a browser binary.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { BASE = 'http://127.0.0.1:4173', OUT = join(tmpdir(), 'squad-radar'), CHROMIUM, ONLY } = process.env;
mkdirSync(OUT, { recursive: true });
let bad = 0;
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const want = (ok, what, x) => { if (!ok) bad++; say(ok ? 'right' : 'WRONG', what, x === undefined ? '' : JSON.stringify(x)); };
const CASES = [
  // [address, mode, who earns it, is it one of yours]
  ['offline=sandgate&gamemode=core.zombies', 'Zombies', 'mate'],
  ['offline=sandgate&gamemode=core.horde', 'Horde', 'mate'],
  ['offline=mercy_ward&gamemode=core.coop', 'Co-op', 'mate'],
  ['offline=sandgate&gamemode=core.tdm', 'Team Deathmatch', 'mate'],
  ['offline=sandgate&gamemode=core.tdm', 'Team Deathmatch', 'enemy'],
  ['offline=sandgate&gamemode=core.deathmatch', 'Deathmatch', 'enemy'],
].filter((c) => !ONLY || ONLY.split(',').includes(c[1]));
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const errors = [];
for (const [address, mode, who] of CASES) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  // Every line the feed gets, as it comes: one stays six seconds, and a page that still loads can be busy for longer.
  await page.addInitScript(() => {
    window.__feedLines = [];
    const watch = () => {
      const feed = document.getElementById('feed');
      if (!feed) return void setTimeout(watch, 50);
      new MutationObserver((list) => list.forEach((r) => r.addedNodes.forEach((n) => window.__feedLines.push(n.textContent.trim())))).observe(feed, { childList: true });
    };
    watch();
  });
  page.on('pageerror', (e) => errors.push(`${mode}: ${e.message.slice(0, 200)}`));
  const label = `${mode}, ${who === 'mate' ? 'one of yours' : 'an enemy'}`;
  await page.goto(`${BASE}/?test=1&god=1&name=Tester&${address}`, { waitUntil: 'domcontentloaded' });
  const up = await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__cs.rules?.()?.mode, null, { timeout: 150000, polling: 200 }).then((h) => h.jsonValue(), () => null);
  if (!up) { want(false, `${label}: the match starts`); await page.context().close(); continue; }
  // (The shaders and figures are ready: before that a frame can take seconds.)
  await page.waitForFunction(() => window.__cs.view?.prewarmed, null, { timeout: 240000, polling: 500 }).catch(() => say(label, 'still warming up'));
  const ran = await page.evaluate(() => (window.__sim ? 'worker' : window.__match ? 'page' : null));
  // In the match: a bot's third kill in a row, then its Counter-UAV streak, by the match's own rule.
  const earn = (reward, who) => page.evaluate(({ reward, who }) => {
    const src = `(m, me, a) => { const bot = m.combatants().find((c) => c.kind === 'bot' && c.alive && m.hostile(me, c) === (a.who === 'enemy')); if (!bot) return null;
      const list = a.kills; bot.streak = list[a.reward]; m.streakReward(bot); return { name: bot.name, faction: bot.faction, mine: me.faction, mode: m.rules.mode, teams: !!m.teams }; }`;
    const kills = { uav: 3, counter_uav: 7 };
    return window.__sim.eval(src, { reward, who, kills });
  }, { reward, who });
  const mine = () => page.evaluate(() => window.__sim.eval('(m, me) => { const p = m.privateState(me.slot); return { uv: p.uv ?? 0, jm: p.jm ?? 0 }; }'));
  const feed = (name) => page.evaluate((name) => window.__feedLines.filter((t) => t.includes(name)), name);
  const jamWord = () => page.evaluate(() => /MINIMAP JAMMED/.test(document.body.innerText));
  const kills = await page.evaluate(() => window.__sim.eval('() => 1').then(() => null, (e) => String(e)));
  if (kills) say(label, 'match in', ran, kills);
  const a = await earn('uav', who);
  if (!a) { want(false, `${label}: a bot of that side is in the match`, up); await page.context().close(); continue; }
  await page.waitForFunction((n) => window.__feedLines.some((t) => t.includes(n) && /UAV/.test(t)), a.name, { timeout: 10000, polling: 100 }).catch(() => {});
  const one = { ...(await mine()), feed: (await feed(a.name)).filter((t) => /UAV/.test(t)) };
  await page.screenshot({ path: join(OUT, `${mode.toLowerCase().replace(/ /g, '-')}-${who}-uav.png`) });
  const b = await earn('counter_uav', who);
  await page.waitForFunction((n) => window.__feedLines.some((t) => t.includes(n) && /Counter/.test(t)), b?.name ?? '', { timeout: 10000, polling: 100 }).catch(() => {});
  const two = { ...(await mine()), word: await jamWord(), feed: b ? (await feed(b.name)).filter((t) => /Counter/.test(t)) : [] };
  await page.screenshot({ path: join(OUT, `${mode.toLowerCase().replace(/ /g, '-')}-${who}-counter.png`) });
  const enemy = who === 'enemy';
  want(one.uv > 0 === !enemy, `${label}: their UAV ${enemy ? "doesn't show" : 'shows'} on your map`, { ...a, uv: one.uv });
  want(one.feed.length > 0 && one.feed.every((t) => /enemy/.test(t) === enemy), `${label}: the feed names their UAV ${enemy ? "an enemy's" : 'without "enemy"'}`, one.feed);
  want(two.jm > 0 === enemy && two.word === enemy, `${label}: their Counter-UAV ${enemy ? 'jams' : "doesn't jam"} your map`, { jm: two.jm, word: two.word });
  want(two.feed.length > 0 && two.feed.every((t) => /enemy/.test(t) === enemy), `${label}: and so does the feed for it`, two.feed);
  await page.context().close();
}
want(!errors.length, 'no page error', errors);
await browser.close();
process.exit(bad ? 1 : 0);
