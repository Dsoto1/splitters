// STORY-RETURN on the joined page round: Runway Nine from the Atlas, lost, played again, won, back to its sector, won a second time,
// then the browser closed and opened again. Every match runs to its own end by the mode's rule: no score, clock or end is set.
// Who wins is helped along: the bots of the side meant to win can't be hurt. node natural.mjs <base> <out folder>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const [BASE, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const rows = []; const t0 = Date.now();
const say = (step, x) => { const r = { at: `${((Date.now() - t0) / 60000).toFixed(1)} min`, step, ...x }; rows.push(r); console.log(JSON.stringify(r)); writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1)); };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'];
const open = async () => {
  const ctx = await chromium.launchPersistentContext(`${OUT}/profile`, { executablePath: process.env.CHROMIUM, args: ARGS, viewport: { width: 1280, height: 720 } });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  page.setDefaultTimeout(180000);
  page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message.slice(0, 200))); page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => localStorage.setItem('tiletrigger.graphics', 'low'));
  await page.goto(`${BASE}/?test=1&name=Tester&maplocks=1&vote=1&unlocks=1`);
  await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden);
  return { ctx, page };
};
const saves = (page) => page.evaluate(() => { const c = JSON.parse(localStorage.getItem('tiletrigger.career') ?? 'null'), s = JSON.parse(localStorage.getItem('tiletrigger.campaign') ?? 'null'); return { matches: c?.matches ?? 0, wins: c?.wins ?? 0, maps: s?.maps ?? [], characters: s?.characters ?? [] }; });
const sector = (page) => page.evaluate(() => { const d = document.querySelector('#story-detail-lockdown'); return d ? { status: d.querySelector('.story-status')?.textContent, buttons: [...d.querySelectorAll('.story-maps button')].map((b) => `${b.id.replace('story-launch-', '')}: ${b.textContent}${b.disabled ? ' (locked)' : ''}`), focus: document.activeElement?.id } : null; });
const toSector = async (page) => { await page.click('#nav-story'); await page.click('#story-sector-lockdown'); await page.waitForSelector('#story-detail-lockdown'); return sector(page); };
// Plays the running match to its own end; `wins`: whose bots can't be hurt ('us' or 'them').
const play = async (page, name, wins) => {
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.timeLeft() > 0 && window.__cs.career()?.done === false, null, { polling: 500 });
  const start = await page.evaluate(() => ({ map: window.__cs.map, mode: window.__cs.rules().mode, limit: window.__cs.rules().scoreLimit, seconds: window.__cs.rules().timeLimitSeconds, left: Math.round(window.__cs.timeLeft()) }));
  const t = Date.now(); let end = false;
  while (!end) {
    await page.evaluate((wins) => window.__sim.eval(`(m, me, wins) => { let n = 0; for (const c of m.combatants()) if (c.kind === 'bot') { c.invulnerable = (c.faction === me.faction) === (wins === 'us'); n++; } return n; }`, wins), wins).catch(() => {});
    end = await page.waitForFunction(() => window.__cs.phase() === 'intermission', null, { timeout: 5000, polling: 250 }).then(() => true, () => false);
    if (Date.now() - t > 20 * 60000) throw new Error(`${name}: no end after 20 minutes`);
  }
  const board = await page.waitForFunction(() => (document.getElementById('scoreboard').hidden ? null : { says: document.querySelector('#scoreboard .sb-result')?.textContent ?? document.getElementById('banner')?.textContent, text: document.getElementById('scoreboard').innerText.replace(/\s+/g, ' ').slice(0, 260), scores: window.__cs.scores() }), null, { timeout: 60000, polling: 100 }).then((h) => h.jsonValue(), () => null);
  await page.screenshot({ path: `${OUT}/${name}-board.png` }).catch(() => {});
  const card = await page.waitForFunction(() => { const el = document.getElementById('match-progress'); return el?.hidden === false && document.getElementById('am-story') ? { says: el.querySelector('.mp-result')?.textContent, buttons: [...el.querySelectorAll('.mp-actions button')].map((b) => b.id), focus: document.activeElement?.id, unlocked: [...el.querySelectorAll('.mp-unlock')].map((c) => c.querySelector('b')?.textContent), vote: document.getElementById('map-vote')?.hidden === false } : null; }, null, { timeout: 90000, polling: 250 }).then((h) => h.jsonValue(), () => null);
  await page.screenshot({ path: `${OUT}/${name}-card.png` }).catch(() => {});
  const end2 = await page.evaluate(() => window.__sim.eval(`(m) => ({ points: m.teams.map((t) => [t.name ?? t.id, m.teamPoints.get(t.id)]), tick: m.tick })`)).catch((e) => e.message.slice(0, 120));
  say(name, { start, took: `${((Date.now() - t) / 60000).toFixed(1)} min`, match: end2, board, card, saves: await saves(page) });
};
try {
  let { ctx, page } = await open();
  say('a fresh guest', { saves: await saves(page), sector: await toSector(page) });
  await page.click('#story-launch-runway_nine');
  await play(page, '1-lost', 'them');
  await page.evaluate(() => document.getElementById('am-again').click());
  await play(page, '2-won', 'us');
  await page.evaluate(() => document.getElementById('am-story').click());
  await page.waitForFunction(() => !document.getElementById('menu').hidden && document.querySelector('#story-detail-lockdown') && /^story-/.test(document.activeElement?.id ?? ''));
  await page.screenshot({ path: `${OUT}/back.png` });
  say('back from the card', { sector: await sector(page) });
  await page.evaluate(() => document.getElementById('story-launch-runway_nine').click());
  await play(page, '3-won-again', 'us');
  const errors = page.errors; await ctx.close();
  ({ ctx, page } = await open());
  say('the browser closed and opened again', { saves: await saves(page), sector: await toSector(page), errors: [...errors, ...page.errors] });
  await page.screenshot({ path: `${OUT}/after-restart.png` });
  await page.evaluate(() => document.getElementById('story-launch-iron_tide').click());
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.timeLeft() > 0, null, { timeout: 300000, polling: 500 });
  say('the next mission starts', { is: await page.evaluate(() => ({ map: window.__cs.map, mode: window.__cs.rules().mode, story: window.__story?.owner })), errors: page.errors });
  await ctx.close(); console.log('NATURAL-DONE'); process.exit(0);
} catch (e) { say('STOPPED', { why: e.message.slice(0, 400) }); process.exit(1); }
