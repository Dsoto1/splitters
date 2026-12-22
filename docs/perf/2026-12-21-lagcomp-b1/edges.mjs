// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges; report-only): the stamp at its edges.
//   CLIENT=http://127.0.0.1:<port of the B1 build> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/edges.mjs
// Each case runs twice on the same build: B1's stamp, and the old one (?lagb1=0). The first player is the shooter; no
// round is fired: every input the match takes is asked, by its own targetsFor, where it would judge the target.
//   first   the first inputs of a match, from the page's start (real time, nothing stepped)
//   stall   a running target, 30 fps, then one frame of STALL ms; the inputs read in that frame, and the one after
//   reuse   a bot leaves its slot and another takes the slot at once, 20 m away; and the same body moved at once, as a
//           respawn does. How many inputs aimed at the new body are judged against the old one
// Aim: what the view last drew before the frame that read the input (what the player saw).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
const STALLS = (process.env.STALL ?? '100,250,500,1000').split(',').map(Number);
const FT = 1000 / 30;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = {};
for (const stamp of ['b1', 'old']) {
  out[stamp] = await one(stamp);
  writeFileSync(`${OUT}/edges.json`, JSON.stringify(out, null, 1));
}
await browser.close();

async function one(stamp) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await context.newPage();
  await page.addInitScript(installFrameClock);
  await page.addInitScript(() => {
    localStorage.setItem('tiletrigger.sim', 'main');
    // Every frame, after the session's own: the inputs it made and the tick it draws.
    const log = (window.__first = []);
    let seen = 0;
    const loop = () => {
      const cs = window.__cs;
      if (cs?.local?.pending && log.length < 60) {
        const made = cs.local.pending.filter((p) => p.seq > seen).map((p) => [p.seq, p.viewTick ?? null]);
        if (made.length) { seen = made[made.length - 1][0]; log.push({ made, now: +cs.viewTick().toFixed(2), match: window.__match?.tick ?? null }); }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch${stamp === 'old' ? '&lagb1=0' : ''}`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__first.length >= 30, null, { timeout: 300000 });
  const first = await page.evaluate(() => window.__first.slice(0, 30));
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  const me = await page.evaluate(() => window.__cs.slot);
  // The bots held still, all but the target far off; every input the shooter's match takes is asked where it looks.
  const target = await sim((m, _, me) => {
    m.rules.scoreLimit = 0;
    m.phaseEndTick = Infinity;
    const bots = m.combatants().filter((c) => c.bot);
    const hold = (c) => { if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, yaw: Math.PI / 2, forward: globalThis.__run ? 1 : 0, right: 0, buttons: 0 }))); c.queue.held = true; } c.health = 1e6; };
    globalThis.__hold = hold;
    for (const c of bots) { hold(c); c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; }
    globalThis.__judged = [];
    const apply = m.applyInputs;
    m.applyInputs = function (c) {
      if (c.slot === me && globalThis.__target !== undefined) for (const i of c.queue.slice(0, 2)) {
        const b = this.targetsFor(c, i.viewTick ?? 0).find((q) => q.slot === globalThis.__target);
        globalThis.__judged.push({ seq: i.seq, view: i.viewTick, tick: this.tick, x: b ? b.feet.x : null, z: b ? b.feet.z : null, hostX: this.slots[globalThis.__target]?.move.pos.x ?? null });
      }
      return apply.apply(this, arguments);
    };
    globalThis.__target = bots[0].slot;
    return bots[0].slot;
  }, me);
  await page.evaluate((target) => {
    const v = window.__cs.view;
    window.__drawn = null;
    v.scene.onAfterRenderObservable.add(() => { const a = v.avatars.get(target); window.__drawn = a && a.root.isEnabled() ? a.root.getAbsolutePosition().asArray() : null; });
    window.__frameClock.freeze();
  }, target);
  // Steps n frames: per frame, what was drawn before it, the inputs it read, its own render tick.
  const steps = (list) => page.evaluate((list) => list.map((ms) => {
    const before = window.__drawn && [...window.__drawn];
    const last = window.__lastSeq ?? 0;
    window.__frameClock.step(ms);
    const made = window.__cs.local.pending.filter((p) => p.seq > last).map((p) => [p.seq, p.viewTick]);
    if (made.length) window.__lastSeq = made[made.length - 1][0];
    return { ms, saw: before, made, now: +window.__cs.viewTick().toFixed(2) };
  }), list);
  const n = (s) => Array(Math.round((s * 1000) / FT)).fill(FT);
  const place = (x) => sim((m, _, [t, x, me]) => {
    m.slots[me].move = { pos: { x: 12, y: 0.2, z: 57 }, velY: 0, grounded: false };
    const c = m.slots[t];
    c.move = { pos: { x, y: 0.2, z: 66 }, velY: 0, grounded: false };
    c.yaw = Math.PI / 2;
  }, [target, x, me]);
  const run = (on) => sim((m, _, on) => void (globalThis.__run = on), on);
  const join = async (frames) => {
    const judged = new Map((await sim(() => globalThis.__judged)).map((j) => [j.seq, j]));
    const rows = [];
    frames.forEach((f, i) => f.made.forEach(([seq, view]) => { const j = judged.get(seq); rows.push({ frame: i, ms: Math.round(f.ms), seq, view, now: f.now, sawX: f.saw && +f.saw[0].toFixed(3), judgedX: j?.x == null ? null : +j.x.toFixed(3), hostX: j?.hostX == null ? null : +j.hostX.toFixed(3), tick: j?.tick ?? null, behind: j ? j.tick - view : null, off: j?.x == null || !f.saw ? null : +(j.x - f.saw[0]).toFixed(3) }); }));
    return rows;
  };
  const res = { first, stall: {}, reuse: {} };
  await place(0);
  await steps(n(1));
  for (const ms of STALLS) {
    await run(false);
    await place(0);
    await steps(n(0.6));
    await run(true);
    const frames = await steps([...n(1), ms, FT, FT, FT, FT]);
    await steps(n(0.5));
    res.stall[ms] = (await join(frames)).filter((r) => r.frame >= frames.length - 7);
    await run(false);
  }
  await place(0);
  await steps(n(0.6));
  // Moved at once, as a respawn moves a body (same slot, same person).
  for (const how of ['moved', 'slot']) {
    await place(0);
    await steps(n(0.6));
    const slot = await sim((m, _, [t, how]) => {
      if (how === 'slot') {
        const old = m.slots[t];
        m.remove(t);
        const c = m.addHuman('Next', undefined, null);
        c.health = 1e6;
        const got = c.slot;
        if (got !== t) return got;
        void old;
      }
      m.slots[t].move = { pos: { x: 20, y: 0.2, z: 66 }, velY: 0, grounded: false };
      return t;
    }, [target, how]);
    const frames = await steps(n(1));
    await steps(n(0.3));
    const rows = await join(frames);
    // At the new body (drawn within 1 m of it), judged at the old one's place.
    const at = rows.filter((r) => r.sawX !== null && Math.abs(r.sawX - 20) < 1);
    res.reuse[how] = { slot, target, aimedAtNew: at.length, judgedOld: at.filter((r) => r.judgedX !== null && Math.abs(r.judgedX) < 1).length, between: rows.filter((r) => r.sawX !== null && r.sawX > 1 && r.sawX < 19).length, rows: rows.slice(0, 40) };
  }
  await context.close();
  const f = first.flatMap((q) => q.made.map(([, v]) => ({ v, d: v === null ? null : +(q.now - v).toFixed(2) })));
  console.log(`${stamp} first: ${JSON.stringify(first.slice(0, 4))} · inputs ${f.length}, no stamp or 0: ${f.filter((q) => !q.v).length}, ahead of the frame: ${f.filter((q) => q.d < -0.5).length}, most behind ${Math.max(...f.map((q) => q.d ?? 0))}`);
  for (const ms of STALLS) for (const r of res.stall[ms].filter((r, i, a) => i === 0 || r.frame !== a[i - 1].frame)) console.log(`${stamp} stall ${ms}: ${JSON.stringify(r)}`);
  for (const how of ['moved', 'slot']) { const { rows, ...r } = res.reuse[how]; console.log(`${stamp} ${how}: ${JSON.stringify(r)}`); }
  return res;
}
