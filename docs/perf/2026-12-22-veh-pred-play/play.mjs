// VEH-PRED in the real game (measurement only): Canyon with its bots, the match in its default worker. Solo, or hosted with
// one guest (GUEST=1). Nothing is changed in the game: the worker is reached through the test hook window.__sim.eval, and
// slowed by a busy wait after each tick (SLOW=0,40,.. ms). Drives the Troop Buggy straight and round bends, then runs on foot.
//   CHROMIUM=... GUEST=1 SLOW=0,30,45,70 SECS=20 node play.mjs <client url> <hub port> <out.json>
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [CLIENT, PORT, OUT] = process.argv.slice(2);
const SECS = +(process.env.SECS ?? 20), SLOW = (process.env.SLOW ?? '0').split(',').map(Number), MAP = process.env.MAP ?? 'canyon';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (name, url) => {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: 'block' });
  await ctx.addInitScript((n) => { try { localStorage.setItem('tiletrigger.graphics', 'low'); localStorage.setItem('tiletrigger.name', n); } catch {} }, name);
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log(name, 'error', e.message.slice(0, 200)));
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 300000, polling: 500 });
  await p.evaluate(() => {
    const T = (window.__t = { on: false, errs: [], big: [], frames: 0, dt: 0, last: 0, slow: 0 }); const wrap = () => {
      const l = window.__cs.local; if (l && !l.__w) { l.__w = 1; const own = l.reconcile; l.reconcile = function (...a) { const v = this.vehicle, b = { ...(v ? v.state.pos : this.state.pos) }, alive = this.alive; const pend = this.pendingCount, sp = v ? Math.hypot(v.state.vel.x, v.state.vel.y, v.state.vel.z) : 0; own.apply(this, a); const f = this.vehicle ? this.vehicle.state.pos : this.state.pos; const err = Math.hypot(f.x - b.x, f.y - b.y, f.z - b.z); if (T.on && alive && this.alive && v === this.vehicle) { T.errs.push(err); if (err > 0.8 && T.big.length < 40) T.big.push({ s: +((performance.now() - T.t0) / 1000).toFixed(2), tick: a[3], err: +err.toFixed(2), up: +(f.y - b.y).toFixed(2), kmh: Math.round(sp * 3.6), pend, frame: Math.round(T.dt) }); } }; }
      const n = performance.now(); T.dt = n - T.last; T.last = n; if (T.on) { T.frames++; T.slow = Math.max(T.slow, T.dt); } requestAnimationFrame(wrap); }; wrap(); });
  if (process.env.NODRAW) await p.evaluate(() => { window.__cs.view.scene.render = () => {}; });
  return p;
};
const host = await open('Host', `${CLIENT}/?offline=${MAP}&hub=127.0.0.1:${PORT}`);
const sim = (fn, arg) => host.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
console.log('match runs in', await host.evaluate(() => window.__sim.mode), 'bots', await sim((m) => m.combatants().filter((c) => c.kind === 'bot').length));
await sim((m) => {
  m.rules.scoreLimit = 0; m.phaseEndTick = Infinity;
  const G = (globalThis.__v = { on: false, slow: 0, given: {}, dropped: {}, q: {}, ticks: 0, ms: 0, gap: 0, max: 0, hitch: 0, last: 0, t0: 0, went: {}, at: {}, log: {} });
  const step = m.step.bind(m);
  m.step = () => {
    const t = performance.now(); if (G.on && G.last) { G.gap = Math.max(G.gap, t - G.last); if (t - G.last > 500) G.hitch++; } G.last = t;
    const out = step(); for (const c of m.slots) if (c?.kind === 'human') c.health = c.maxHealth ?? 100; for (const x of m.mounts) if (x.alive && x.def.id === 'troop_buggy') x.health = x.def.health;
    const own = performance.now() - t; if (G.on) { G.t0 ||= t; G.secs = (t - G.t0) / 1000; for (const c of m.slots) if (c?.kind === 'human') { const p = c.move.pos, l = G.at[c.slot]; if (l) G.went[c.slot] = (G.went[c.slot] ?? 0) + Math.min(5, Math.hypot(p.x - l.x, p.z - l.z)); G.at[c.slot] = { ...p }; const near = Math.min(...m.mounts.filter((x) => x.alive && x !== m.mounts[c.mount?.index]).map((x) => Math.hypot(x.pos.x - p.x, x.pos.z - p.z))), body = Math.min(...m.combatants().filter((e) => e !== c && e.alive).map((e) => Math.hypot(e.move.pos.x - p.x, e.move.pos.z - p.z))); (G.log[c.slot] ??= {})[m.tick] = [+near.toFixed(1), +body.toFixed(1), G.dropped[c.slot] ?? 0]; } G.ticks++; G.ms += own; G.max = Math.max(G.max, own); }
    const end = performance.now() + G.slow; while (performance.now() < end); return out;
  };
  const enq = m.queueInputs.bind(m);
  m.queueInputs = (slot, inputs) => { const c = m.slots[slot], l = c?.queue.length ? c.queue.at(-1).seq : c?.lastSeq, n = c ? inputs.filter((i) => i.seq > l).length : 0, had = c?.queue.length ?? 0; enq(slot, inputs); if (G.on && c) { G.given[slot] = (G.given[slot] ?? 0) + n; G.dropped[slot] = (G.dropped[slot] ?? 0) + had + n - c.queue.length; G.q[slot] = Math.max(G.q[slot] ?? 0, had + n); } };
  // Bots play on, but leave the buggies to the players.
  for (const c of m.slots) if (c?.bot) c.bot.nextMountTick = Number.MAX_SAFE_INTEGER;
});
const pages = [['host', host]];
if (process.env.GUEST) {
  const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
  for (let i = 0; i < 3; i++) { await host.evaluate(() => document.getElementById('host-game').click()); if (await host.waitForFunction(hasCode, null, { timeout: 30000 }).then(() => true, () => false)) break; }
  const code = await host.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
  pages.push(['guest', await open('Guest', `${CLIENT}/?join=${code}&hub=127.0.0.1:${PORT}`)]);
}
const slots = []; for (const [, p] of pages) slots.push(await p.evaluate(() => window.__cs.slot));
const rows = [];
// PAGEHITCH=300,500: the page held up this long every 3 s; WORKERHITCH=600: the match held up so (both with SLOW=0).
const HITCH = [...(process.env.PAGEHITCH ?? '0').split(',').map((v) => ['page', +v]), ...(process.env.WORKERHITCH ? process.env.WORKERHITCH.split(',').map((v) => ['worker', +v]) : [])];
for (const [where, hitch] of HITCH) for (const slow of SLOW) for (const how of (process.env.CASES ?? 'drive,foot').split(',')) {
  await sim((m, me, s) => { globalThis.__v.slow = 0; }, null);
  for (const [, p] of pages) await p.evaluate(() => { window.__autoInput = { forward: 0, buttons: 0 }; });
  // Seated by the match itself (enterMount beside the buggy at its home), or stood by it.
  const placed = await sim((m, me, { slots, how }) => slots.map((slot, i) => {
    const c = m.slots[slot], b = m.mounts.filter((x) => x.def.id === 'troop_buggy' && x.alive)[i]; if (!c?.alive) return 'down';
    if (c.mount) m.leaveMount(c, true);
    for (const s of b.seats) if (s !== null) m.leaveMount(m.actor(s), true);
    // Back at its home, still (as the e2e vehicles flow puts it), for every case.
    if (b.rigid) { const a0 = m.mounts.filter((x) => x.def.id === 'troop_buggy' && x.alive)[0].home, crash = how === 'crash' && i === 1; /* the second faces the first, 30 m ahead of it */ const at = crash ? { pos: { x: a0.pos.x + Math.sin(a0.yaw) * 30, y: a0.pos.y, z: a0.pos.z + Math.cos(a0.yaw) * 30 }, yaw: a0.yaw + Math.PI } : b.home; const h = at.yaw / 2; b.pos = { ...at.pos, y: at.pos.y + 0.3 }; b.yaw = at.yaw; b.speed = 0; b.rigid = { ...b.rigid, pos: { ...b.pos }, q: { x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, air: 0, rest: 0, righting: 0, tipped: 0 }; b.rigidSeen = { pos: b.pos, yaw: b.yaw, speed: 0 }; }
    const a = how === 'foot' ? 5 : 2.4;
    c.move = { pos: { x: b.pos.x + Math.cos(b.yaw) * a, y: b.pos.y + 0.4, z: b.pos.z - Math.sin(b.yaw) * a }, velY: 0, grounded: false };
    return how === 'foot' ? 'foot' : m.enterMount(c) ? 'seated' : 'no seat';
  }), { slots, how });
  await wait(4000);
  await sim((m, me, slow) => { const g = globalThis.__v; g.slow = slow; g.last = 0; Object.assign(g, { t0: 0, went: {}, at: {}, log: {}, given: {}, dropped: {}, q: {}, ticks: 0, ms: 0, gap: 0, max: 0, hitch: 0 }); }, slow);
  await wait(1500);
  await sim(() => { globalThis.__v.on = true; });
  for (const [who, p] of pages) await p.evaluate(([how, still]) => {
    const T = window.__t; T.errs = []; T.big = []; T.slow = 0; T.frames = 0; T.on = true; const t0 = (T.t0 = performance.now());
    window.__autoInput = { forward: 1, right: 0, buttons: 0 }; clearInterval(window.__iv);
    window.__iv = setInterval(() => { if (still) return void (window.__autoInput = { forward: 0, right: 0, buttons: 0 }); const s = ((performance.now() - t0) / 1000) % 12; if (how === 'ram' || how === 'crash') window.__autoInput = { forward: 1, right: 0, buttons: 0 }; else if (how.startsWith('drive')) window.__autoInput = { forward: 1, right: s < 5 ? 0 : s < 8.5 ? 0.7 : -0.7, buttons: 0 }; else { window.__autoInput = { forward: 1, right: 0, buttons: 0 }; window.__cs.input.yaw += 0.02; } }, 50);
  }, [how, (how === 'driveHost' && who !== 'host') || (how === 'driveGuest' && who !== 'guest')]);
  if (hitch) for (const [, p] of pages) await p.evaluate(([w, ms]) => { window.__hv = setInterval(() => { if (w === 'page') { const e = performance.now() + ms; while (performance.now() < e); } else void window.__sim.eval(`(m, me, ms) => { const e = performance.now() + ms; while (performance.now() < e); }`, ms); }, 3000); }, [where, hitch]);
  const t0 = Date.now(); await wait(SECS * 1000); const secs = (Date.now() - t0) / 1000;
  const g = await sim((m) => { const g = globalThis.__v; g.on = false; const r = JSON.parse(JSON.stringify(g)); g.slow = 0; return r; });
  for (const [i, [who, p]] of pages.entries()) {
    const t = await p.evaluate(() => { const T = window.__t; T.on = false; clearInterval(window.__iv); clearInterval(window.__hv); window.__autoInput = { forward: 0, buttons: 0 }; return { errs: T.errs, big: T.big, slowFrame: Math.round(T.slow), frames: T.frames, veh: !!window.__cs.local.vehicle }; });
    if ((how === 'driveHost' && who !== 'host') || (how === 'driveGuest' && who !== 'guest')) continue; const s = slots[i], e = t.errs.filter((x) => x > 0.01).sort((a, b) => a - b), q = (k) => +(e[Math.min(e.length - 1, Math.floor(e.length * k))] ?? 0).toFixed(2);
    const r = { how, who, hitch: hitch ? `${where} ${hitch} ms` : '', slow, placed: placed[i], predicted: t.veh, secs: +secs.toFixed(1), fps: +(t.frames / secs).toFixed(1), tps: +(g.ticks / g.secs).toFixed(1), tickMs: +(g.ms / g.ticks).toFixed(1), tickMax: Math.round(g.max), longestGapMs: Math.round(g.gap), given: g.given[s] ?? 0, dropped: g.dropped[s] ?? 0, maxQueue: g.q[s] ?? 0, reconciles: t.errs.length, corrections: e.length, p50: q(0.5), p95: q(0.95), max: q(1), over08: e.filter((x) => x > 0.8).length, over15: e.filter((x) => x > 1.5).length, over6: e.filter((x) => x > 6).length, wentM: Math.round(g.went[s] ?? 0), slowestFrameMs: t.slowFrame, big: t.big.map((b) => ({ ...b, near: g.log[s]?.[b.tick] })) };
    rows.push(r); console.log(JSON.stringify(r)); writeFileSync(OUT, JSON.stringify(rows, null, 1));
  }
}
await browser.close();
