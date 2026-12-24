// CARD-BEFORE-VOTE in a page: a Team Deathmatch ends with the vote on while the page is slow.
// SITE=<address of a served build> OUT=<folder> CASE=slow|quick node card-vote.mjs
// throttle: the page's processor RATE times slower (Chromium's own throttle; the match's worker keeps its speed), nothing else done to it.
// behind: the page hears its match BEHIND ms late from the end on, as a page does that works off its queue slower than it fills.
// slow: the page hears of the end LATE ms late and then has one frame of FRAME ms (what GitHub's machine does by itself).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const { SITE = 'http://127.0.0.1:4761', OUT = '.', CASE = 'slow' } = process.env;
const BEHIND = +(process.env.BEHIND ?? 2500), LATE = +(process.env.LATE ?? 1500), FRAME = +(process.env.FRAME ?? 2300), RUNS = +(process.env.RUNS ?? 1), RATE = +(process.env.RATE ?? 12);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
let bad = 0;
for (let run = 0; run < RUNS; run++) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('tiletrigger.graphics', 'low');
    // (Everything the match says goes through here, in its order; __behind ms late once that is set.)
    Object.defineProperty(Worker.prototype, 'onmessage', { configurable: true, set(f) { this.addEventListener('message', (e) => (window.__behind ? setTimeout(() => f.call(this, e), window.__behind) : f.call(this, e))); } });
  });
  await page.goto(`${SITE}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&bots=3&vote=1`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__cs.career?.() && window.__cs.view?.prewarmed !== false, null, { timeout: 240000 });
  await page.waitForTimeout(3000);
  if (CASE === 'throttle') {
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: RATE });
    await page.waitForTimeout(4000);
  }
  const rec = await page.evaluate(async ({ slow, late, frame, behind }) => {
    const cs = window.__cs;
    window.__behind = behind;
    cs.career().startedAt -= 60_000;
    const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
    const shown = (id) => { const el = document.getElementById(id); return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; };
    const out = [];
    const t0 = performance.now();
    let held = false;
    const done = new Promise((go) => {
      const look = () => {
        const t = performance.now() - t0;
        const phase = cs.phase();
        out.push([Math.round(t), phase, cs.timeLeft(), shown('scoreboard') ? 1 : 0, shown('match-progress') ? 1 : 0, shown('map-vote') ? 1 : 0, document.querySelector('#map-vote .mv-left')?.textContent ?? '']);
        if (slow && !held && phase === 'intermission') { held = true; busy(frame); }
        if (t > 20000 || (out.length > 5 && t > 4000 && phase !== 'intermission')) return go();
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    void window.__sim.eval('(m) => m.endMatch()');
    // (The word to end the match has to leave the page first.)
    await new Promise((r) => setTimeout(r, 0));
    if (slow) busy(late);
    await done;
    return out;
  }, { slow: CASE === 'slow', late: LATE, frame: FRAME, behind: CASE === 'behind' ? BEHIND : 0 }).catch((e) => ({ error: e.message }));
  if (rec.error) { say('ERROR', rec.error); bad++; await context.close(); continue; }
  // Every change, one line each: ms, phase, pause's seconds, board, card, vote, the vote's line.
  let was = '';
  const lines = [];
  for (const r of rec) { const k = r.slice(1).join('|'); if (k !== was) lines.push(r.join(' | ')); was = k; }
  writeFileSync(`${OUT}/${CASE}-${run}.txt`, lines.join('\n') + '\n');
  const pause = rec.filter((r) => r[1] === 'intermission');
  const span = (i, test) => { let ms = 0; for (let k = 1; k < pause.length; k++) if (test(pause[k - 1][i])) ms += pause[k][0] - pause[k - 1][0]; return Math.round(ms / 100) / 10; };
  const firstCard = pause.find((r) => r[4]);
  const firstVote = pause.find((r) => r[5]);
  let longest = 0; for (let k = 1; k < pause.length; k++) longest = Math.max(longest, pause[k][0] - pause[k - 1][0]);
  const early = pause.filter((r) => r[4] && r[2] > 5).length;
  say(`${CASE} run ${run}: board ${span(3, Boolean)} s, card ${span(4, Boolean)} s, vote ${span(5, Boolean)} s; card first at ${firstCard ? `${firstCard[0]} ms (${firstCard[2]} s left)` : 'never'}, vote first at ${firstVote ? `${firstVote[0]} ms` : 'never'}; frames with the card and more than 5 s left: ${early} of ${pause.length}; longest frame ${longest} ms; page errors ${errors.length}`);
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
