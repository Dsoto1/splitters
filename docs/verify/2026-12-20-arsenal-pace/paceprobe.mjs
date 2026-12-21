// ARS-TRACE pace (lane B weapons, 2026-12-20): does the host (MatchHost in its worker, setTimeout loop,
// MAX_CATCH_UP_TICKS 4) keep real time while the page draws slowly, so that a dropped weapon's 30 match seconds
// (DROP_LIE_SECONDS) can run out inside the arsenal check's 30 wall seconds? The arsenal flow's page (Rockfall
// Canyon, Standard weapons, bots on), under CDP CPU throttling 1x/4x/8x. Each scenario: 20 s of samples (wall ms,
// host tick, inputs taken, page frames), then a bot killed holding a rifle (as the flow does) and, once a second,
// whether its drop is still on the host and drawn by the client, until it leaves the host (or 45 s).
// Measurement only. Usage: CHROMIUM=<path> node paceprobe.mjs <client dir with dist> <port> [rates]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const [dir, PORT = '4795', RATES = '1,4,8'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
// (A sample the page can't answer: window.__sim gone, e.g. the match changed. Kept as such.)
const trySim = (page, fn, arg) => sim(page, fn, arg).catch((e) => ({ simErr: String(e.message).slice(0, 80) }));
for (const rate of RATES.split(',').map(Number)) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__frames = 0; const f = () => { window.__frames++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.goto(`http://127.0.0.1:${PORT}/?offline=canyon&weapons=standard&test=1&god=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown' && window.__give, null, { timeout: 300000 });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const sample = async () => {
    const w = Date.now();
    const h = await sim(page, (m, me) => [m.tick, me.lastSeq]);
    return { w, tick: h[0], seq: h[1], frames: await page.evaluate(() => window.__frames) };
  };
  const a = await sample();
  await sleep(20000);
  const b = await sample();
  const pace = { ticksPerWallS: +((b.tick - a.tick) / ((b.w - a.w) / 1000)).toFixed(1), inputsPerWallS: +((b.seq - a.seq) / ((b.w - a.w) / 1000)).toFixed(1), fps: +((b.frames - a.frames) / ((b.w - a.w) / 1000)).toFixed(2) };
  console.error(JSON.stringify({ rate, pace }));
  // The flow's drop: a bot holding a rifle with 7 + 23, killed by you.
  const fell = await sim(page, (m, me) => {
    let bot = null;
    for (let s = 0; s < 32 && !bot; s++) { const c = m.actor(s); if (c && c !== me && c.alive && !c.mount) bot = c; }
    if (!bot) return { err: 'no bot' };
    const gun = m.rules.startingWeapons.includes('core.rifle') ? 'core.sniper' : 'core.rifle';
    return { slot: bot.slot, gun };
  });
  let drop = null;
  if (!fell.err) {
    await page.evaluate((id) => window.__give(id), fell.gun);
    for (let i = 0; i < 100 && !(await sim(page, (m, me, id) => [...me.weapons.values()].some((w) => w.def.id === id), fell.gun)); i++) await sleep(100);
    drop = await sim(page, (m, me, a) => {
      const bot = m.actor(a.slot);
      const hit = [...me.weapons].find(([, x]) => x.def.id === a.gun);
      if (!bot || !hit) return { err: 'no bot or gun' };
      const [code, w] = hit;
      bot.weapons.set(code, { ...w, mag: 7, reserve: 23, alt: 0 });
      bot.current = code;
      // (Out of your hands first, as the flow does: deleting the gun you hold stops the match.)
      me.current = [...me.weapons].find(([c, x]) => c !== code && x.def.id === 'core.pistol')?.[0] ?? [...me.weapons.keys()].find((c) => c !== code);
      me.weapons.delete(code);
      // Who takes a drop (any combatant, any drop), and drops removed by the match's own sweep: the exits named.
      if (!m.__takeLog) {
        m.__takeLog = [];
        const take = m.takeDrop.bind(m);
        m.takeDrop = (c, d) => { const r = take(c, d); if (r) m.__takeLog.push({ tick: m.tick, slot: c.slot, you: c === me, bot: c.kind === 'bot', drop: d.id, left: [d.mag, d.reserve] }); return r; };
      }
      const before = Math.max(0, ...m.drops.map((x) => x.id));
      m.kill(bot, me, a.gun);
      const d = m.drops.find((x) => x.id > before && x.def.id === a.gun);
      if (d) m.__lastSeen = { until: d.until, pos: d.pos };
      return d ? { id: d.id, tick: m.tick, until: d.until, pos: d.pos, you: me.move.pos } : { err: 'no drop' };
    }, fell);
  }
  const trail = [];
  if (drop && !drop.err) {
    const w0 = Date.now();
    for (let s = 0; s < 46; s++) {
      const h = await trySim(page, (m, me, id) => { const d = m.drops.find((x) => x.id === id); if (d) m.__lastSeen = { until: d.until, pos: d.pos }; return [m.tick, d ? [d.mag, d.reserve] : null, d ? null : { takes: m.__takeLog.filter((t) => t.drop === id), lastSeen: m.__lastSeen, you: me.slot, near: m.combatants().filter((c) => c.alive && m.__lastSeen && Math.hypot(c.move.pos.x - m.__lastSeen.pos.x, c.move.pos.z - m.__lastSeen.pos.z) < 3).map((c) => [c.slot, c.kind]) }]; }, drop.id);
      const drawn = await page.evaluate((id) => window.__cs?.view?.dropsDrawn().some(([d]) => d === id) ?? null, drop.id).catch(() => null);
      if (h.simErr) { trail.push([Math.round((Date.now() - w0) / 1000), h.simErr, drawn]); break; }
      trail.push([Math.round((Date.now() - w0) / 1000), h[0] - drop.tick, h[1] ? 1 : 0, drawn ? 1 : 0, ...(h[2] ? [h[2]] : [])]);
      if (!h[1]) break;
      await sleep(1000 - ((Date.now() - w0) % 1000));
    }
  }
  const firstDrawnS = trail.find((r) => r[3])?.[0] ?? null;
  const goneS = trail.find((r) => !r[2])?.[0] ?? null;
  console.log(JSON.stringify({ rate, pace, drop, firstDrawnS, hostGoneAtWallS: goneS, hostGoneAtTicks: trail.find((r) => !r[2])?.[1] ?? null, trail }));
  await ctx.close();
}
await browser.close();
kill();
process.exit(0);
