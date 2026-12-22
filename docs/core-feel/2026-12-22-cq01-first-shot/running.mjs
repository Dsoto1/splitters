// CQ01-FIRST-SHOT, a running clock: the game's own setup (the match in its worker, real time), two seats, a fresh page.
// Seat 2 (SEAT=0: seat 1) fires six single shots 2.5 s apart; for each: when their page spent the round, and when the
// clip was asked for on their character by the match's word (ms and drawn frames between).
//   W=480 GFX=low SEAT=1 node running.mjs <url> <out.json>
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2), seat = +(process.env.SEAT ?? 1), W = +(process.env.W ?? 480);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await (await b.newContext({ viewport: { width: W, height: W * 9 / 16 }, serviceWorkers: 'block' })).newPage();
await page.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, process.env.GFX ?? 'low');
await page.goto(`${base}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&seats=2&bots=0`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats[0]?.seat?.local?.alive, null, { timeout: 240000 });
await page.waitForFunction(() => [...window.__cs.view.avatars.values()].filter((a) => a.anim?.trigger).length > 1, null, { timeout: 120000 });
const res = await page.evaluate(async (seat) => {
  const v = window.__cs.view, L = () => (seat ? window.__couch.seats[0].seat.local : window.__cs.local), slot = seat ? window.__couch.seats[0].seat.slot : window.__cs.slot, key = seat ? '__autoInput1' : '__autoInput';
  let fr = 0; const clips = [], spent = []; const aa = v.avatarAction.bind(v);
  v.avatarAction = (s, a) => { if (s === slot && a === 'shoot') clips.push([performance.now(), fr]); return aa(s, a); };
  let last = null; const mag = () => { const l = L(), a = l.inventory.get(l.held); return a ? a[0] : null; };
  const t0 = performance.now(), end = t0 + 17000; 
  while (performance.now() < end) { await new Promise((r) => requestAnimationFrame(r)); fr++; const m = mag(); if (last !== null && m !== null && m < last) spent.push([performance.now(), fr]); last = m; const t = performance.now() - t0; window[key] = { forward: 0, right: 0, buttons: t > 500 && (t - 500) % 2500 < 60 + 2000 * 0 ? 2 : 0 }; }
  return { slot, worker: !window.__match, fps: fr / 17, spent, clips };
}, seat);
await b.close(); writeFileSync(out, JSON.stringify(res));
console.log(`seat ${seat + 1}`, res.worker ? 'match in its worker' : 'match on the page', 'frames/s', res.fps.toFixed(1), 'rounds', res.spent.length, 'clips by the match', res.clips.length, '| clip after the round [ms, frames]', JSON.stringify(res.spent.map((s) => { const c = res.clips.find((c) => c[1] >= s[1]); return c ? [Math.round(c[0] - s[0]), c[1] - s[1]] : null; })));
