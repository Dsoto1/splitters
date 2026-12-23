import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/home/user/splitters/package.json')('playwright');
const src = readFileSync('/tmp/claude-0/s/241210449632/scratchpad/wt-next4/e2e/run.mjs', 'utf8');
const career = /localStorage\.setItem\('tiletrigger\.career', JSON\.stringify\((\{.*?\})\)\);?\s*\n?/.exec(src.slice(src.indexOf('875 XP (800 points')))[1];
const [url, dir] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [seats, touch] of [[1, 0], [2, 0], [1, 1], [1, 2]]) {
  const ctx = await b.newContext({ viewport: touch === 1 ? { width: 844, height: 390 } : { width: 1280, height: 720 }, deviceScaleFactor: 2, hasTouch: !!touch, isMobile: !!touch });
  await ctx.addInitScript(`if (!localStorage.getItem('tiletrigger.career')) localStorage.setItem('tiletrigger.career', JSON.stringify(${career}));`);
  await ctx.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'low'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); const st = async (t) => console.log(t, JSON.stringify(await p.evaluate(() => ({ ph: window.__cs.phase(), left: window.__cs.timeLeft(), board: !document.getElementById('scoreboard').hidden, vote: document.getElementById('map-vote')?.hidden, card: document.getElementById('match-progress')?.hidden, car: window.__cs.career?.()?.startedAt, hud: document.getElementById('hud').className }))), JSON.stringify(await p.evaluate(() => window.__sim.eval('(m) => [m.phase, m.tick, m.phaseEndTick]'))));
  await p.goto(`${url}/?test=1&god=1&name=Tester&offline=atomic_court&gamemode=core.tdm&bots=5&vote=1&unlocks=1${seats > 1 ? `&seats=${seats}` : ''}`);
  await p.waitForFunction((n) => window.__cs?.phase?.() === 'playing' && window.__cs.career?.() && (window.__couch?.seats?.length ?? 0) >= n - 1, seats, { timeout: 200000 });
  await p.waitForFunction(() => window.__sim.eval('(m) => m.phase === "playing"'), null, { polling: 500, timeout: 120000 });
  await p.waitForTimeout(6000); await p.waitForFunction(() => window.__cs.phase() === 'playing' && window.__cs.local?.alive && window.__cs.timeLeft() > 30 && window.__sim.eval('(m) => m.phase === "playing"'), null, { polling: 500, timeout: 120000 }); await p.evaluate(() => { window.__cs.career().startedAt -= 60000; });
  await p.evaluate(() => window.__sim.eval('(m, me) => { for (let i = 0; i < 6; i++) { const f = m.combatants().find((c) => c.alive && c.faction !== me.faction); if (f) { f.shieldUntil = 0; m.kill(f, me, "core.rifle"); } } m.endMatch(); globalThis.__h = setInterval(() => m.phase === "intermission" && (m.phaseEndTick = m.tick + 1200), 50); }'));
  await st('ended'); await p.waitForTimeout(3000);
  if (touch) { await p.evaluate(() => { const i = window.__cs.input; i.setTouchEngaged(true); Object.defineProperty(i, 'chatOn', { get: () => true, set() {} }); }); await p.waitForFunction(() => document.getElementById('hud').classList.contains('sb-final'), null, { timeout: 60000 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${dir}/touch-board${touch}.png` }); console.log('chat', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('.tc-chat'); const r = c?.getBoundingClientRect(); const t = document.querySelector('.sb-result').getBoundingClientRect(); return { hidden: c?.hidden, chat: r && [r.left, r.top, r.right, r.bottom], title: [t.left, t.top, t.right, t.bottom] }; }))); }
  await p.evaluate(() => window.__sim.eval('(m) => { clearInterval(globalThis.__h); setInterval(() => (m.phaseEndTick = m.tick + 290), 100); }'));
  if (touch === 2) { await ctx.close(); continue; }
  const ok = await p.waitForFunction(() => { const c = document.getElementById('match-progress'); return c && !c.hidden && c.dataset.done === '1'; }, null, { timeout: 90000 }).then(() => 1, () => 0);
  await st('card?'); console.log(seats, touch, 'card', ok, 'cards', await p.evaluate(() => document.querySelectorAll('.mp-unlock').length));
  await p.evaluate(() => { const l = document.querySelector('.mp-cards'); window.__own = [...l.children]; });
  for (const [w, h] of touch ? [[844, 390]] : [[1280, 720], [844, 390]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(1200);
    for (const n of [5, 1, 0]) {
      await p.evaluate((n) => { const l = document.querySelector('.mp-cards'), box = document.querySelector('.mp-unlocks'); box.classList.toggle('some', n > 0); if (!n) l.innerHTML = '<span class="mp-none">Nothing new this match</span>'; else l.replaceChildren(...Array.from({ length: n }, (_, i) => window.__own[i] ?? window.__own[i % window.__own.length].cloneNode(true))); }, n);
      await p.waitForTimeout(300);
      console.log('G', JSON.stringify(await p.evaluate(([seats, touch, w, h, n]) => { const R = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v)) : null; }; const card = document.getElementById('match-progress'); const over = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; const box = R('#match-progress'), vote = R('#map-vote'), next = R('.mp-next'), cards = R('.mp-cards'), chat = R('.tc-chat'); return { seats, touch, w, h, n, box, vote, cards, next, chat, cardOverVote: !!over(box, vote), nextOverCards: !!over(next, cards), chatOverCard: !!over(chat, box), inside: box && box[0] >= 0 && box[1] >= 0 && box[2] <= w && box[3] <= h, scrolls: card.scrollHeight - card.clientHeight }; }, [seats, touch, w, h, n])));
      await p.screenshot({ path: `${dir}/c${seats}${touch ? 't' : ''}-${w}-${n}.png` });
    }
  }
  await ctx.close();
}
await b.close();
