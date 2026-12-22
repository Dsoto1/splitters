// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges; report-only): a target running behind cover, judged at
// EVERY frame of the shooter's view, from the open until long after it is gone; the shooter on a shared screen, or
// alone on a machine of their own, joined to the host's match (MODE=online).
//   CLIENT=http://127.0.0.1:<port> CHROMIUM=<chrome> OUT=<dir> MODE=<split|online> node docs/perf/2026-12-21-lagcomp-b1/cover-frames.mjs
// Optional: FPS=30,60  DELAY=0,120 (one snapshot in 15 late)  PHASE=0,8 (ms stepped before a pass)
//   split: ORDERS=second,first    online: LINK=0,50,100 (ms every snapshot is late: the whole ping, laid one way)
// Online the delays count the match's own ticks (50 ms = 3), not the shooter's frames: the host's page steps a tick at a
// time, and a held message goes at the tick it is due. (Until 12:25 on 2026-12-22 they went at the frame after, on the
// frame's old clock: "50 ms" was 67 to 100.) The host runs 60 frames a second whatever FPS the shooter has.
//   WIRE=50/0,0/50,50/50 (ms down/up): online, instead of LINK and UP.
//   SWAP=1: online the other way round, the host shooting at the joined player (whose link the wire is on). Use FPS=60:
//   the host's page is then the shooter's and steps by its frames.
//   HOP=1: the target jumps so as to be in the air at the edge (0.35 s into the first pass's run, 0.55 into the others').
//   STALL=page|wire: online, STALL_MS (250) once a pass, as the target nears the edge: the shooter's page draws no frame, or
//   nothing comes or goes on their link and then all of it at once.
//   TWO=1: online, three machines: the host stands aside, the target is a joined player too, whose own link holds their
//   inputs UP2 ms (50). `own` in each pass's line: the target's camera on their own screen ahead of the match, ms.
//   CLIENT_HOST, CLIENT_FRIEND: each page its own build (mixed versions; read the stamp sent, the first of each aim).
//   UP=<ms> (0): online, the shooter's inputs late too, on their way to the host.
// Every online row carries what the delay did, measured on the match's own ticks: `down`, how old the newest snapshot
// the shooter's page had was as it drew the frame aimed at; `up`, from the frame that made the input to the match
// taking it.
//
// cover.mjs fires one round a pass, and none once the target has left the shooter's screen, so it can't say whether a
// stamp lets a LATER hit through. Here, as the match takes each of the shooter's inputs, it is asked what a round fired
// by that input would hit, with its own code (bulletSegment, flyTick, targetsFor) and no spread, for 36 aims: 9 points
// across the body as the shooter's last frame drew it (every 0.1 m) at 4 heights, those the shooter's camera has in
// sight (nothing solid before them). Each aim is judged at every stamp from the last frame's tick on; the summary reads
// B1's (the tick of the last frame shown) and the old one (that of the frame that read the input), so a pair is the
// same bullet at the same moment. `gone` is how many ticks before the round the target was last in sight of the round's
// eye on the HOST (any of 12 points over the body; 0: still in sight), `all` whether all 12 are.
// One real round a pass checks the judging: what the match did with it against the judgement at the stamp it carried.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const repo = new URL('../../../', import.meta.url).pathname;
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.', MODE = 'split' } = process.env;
const list = (v, d) => (process.env[v] ?? d).split(',');
const { CLIENT_HOST = CLIENT, CLIENT_FRIEND = CLIENT, STALL, TAG } = process.env;
const STALL_MS = Number(process.env.STALL_MS ?? 250);
const HOP = !!process.env.HOP, TWO = !!process.env.TWO, UP2 = Number(process.env.UP2 ?? 50);
const FROM = [60, 0, -21], SHOOTER = [74, 0, -30];
const HUB_PORT = Number(process.env.HUB_PORT ?? 9179);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAUSE = Number(process.env.PAUSE ?? 30);
let stopHub = () => {};
if (MODE === 'online') {
  const hub = spawn('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { cwd: repo, env: { ...process.env, PORT: String(HUB_PORT), HOST: '127.0.0.1' }, stdio: 'ignore', detached: true });
  stopHub = () => { try { process.kill(-hub.pid); } catch {} };
  process.on('exit', stopHub);
  for (let i = 0; i < 120; i++) { if (await fetch(`http://127.0.0.1:${HUB_PORT}/`).then((r) => r.ok, () => false)) break; await sleep(1000); }
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
try {
  for (const who of MODE === 'online' ? (process.env.WIRE ? list('WIRE') : list('LINK', '0,50,100').map((l) => `${l}/${process.env.UP ?? 0}`)) : list('ORDERS', 'second,first')) for (const fps of list('FPS', '30,60').map(Number)) for (const delay of list('DELAY', '0,120').map(Number)) {
    rows.push(...(await one(who, fps, delay)));
    writeFileSync(`${OUT}/cover-frames-${MODE}.json`, JSON.stringify(rows));
  }
} finally {
  await browser.close();
  stopHub();
}

function med(a, f) { const v = a.map(f).filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; }
async function one(who, fps, delay) {
  const online = MODE === 'online', swap = online && !!process.env.SWAP;
  const [down, up] = online ? who.split('/').map(Number) : [0, 0];
  const open = async (url, size) => {
    const context = await browser.newContext({ viewport: size });
    const page = await context.newPage();
    await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.aimAssist.seat2', 'off'); localStorage.setItem('tiletrigger.sim', 'main'); });
    await page.addInitScript(installFrameClock);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    return page;
  };
  // host: the page with the match. sPage: the shooter's (the same one on a shared screen).
  let third = null, host, sPage, shooter, target, sCam = 0, tSeat = 0;
  const sim = (fn, arg) => host.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  if (!online) {
    host = sPage = await open(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2`, { width: 640, height: 360 });
    await host.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 300000 });
    const slots = [await host.evaluate(() => window.__cs.slot), await host.evaluate(() => window.__couch.seats[0].slot)];
    [sCam, tSeat] = who === 'second' ? [1, 0] : [0, 1];
    [shooter, target] = [slots[sCam], slots[tSeat]];
  } else {
    const peer = `hub=127.0.0.1:${HUB_PORT}`;
    host = await open(`${CLIENT_HOST}/?name=Host&offline=iron_compound&gamemode=core.deathmatch&${peer}`, { width: 480, height: 270 });
    await host.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
    let code = '';
    for (let i = 0; i < 3 && !code; i++) {
      await host.evaluate(() => document.getElementById('host-game').click());
      code = await host.waitForFunction(() => document.querySelector('#host-info .host-code b')?.textContent.match(/^[A-Z0-9]{6}$/)?.[0], null, { timeout: 60000 }).then((h) => h.jsonValue(), () => '');
    }
    if (!code) throw new Error('no join code');
    sPage = await open(`${CLIENT_FRIEND}/?name=Friend&join=${code}&${peer}`, { width: 640, height: 360 });
    await sPage.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
    target = await host.evaluate(() => window.__cs.slot);
    shooter = await sPage.evaluate(() => window.__cs.slot);
    if (swap) [target, shooter] = [shooter, target];
    if (TWO) {
      third = await open(`${CLIENT}/?name=Runner&join=${code}&${peer}`, { width: 480, height: 270 });
      await third.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
      await sim((m, me, s) => { m.slots[s].health = 1e9; m.slots[s].move = { pos: { x: 2, y: 0.2, z: 66 }, velY: 0, grounded: false }; }, target);
      target = await third.evaluate(() => window.__cs.slot);
    }
  }
  const joined = sPage, tPage = third ?? (swap ? sPage : host);
  if (swap) sPage = host;
  for (const p of new Set([host, joined, ...(third ? [third] : [])])) await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged?.(true); });
  await sim((m, me, [shooter, target]) => {
    m.rules.scoreLimit = 0; m.phaseEndTick = Infinity;
    for (const c of m.combatants()) {
      if (c.slot === shooter || c.slot === target) { c.health = 1e9; continue; }
      if (!c.bot) continue;
      c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } };
      if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; }
    }
    const clear = (a, b) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; const len = Math.hypot(d.x, d.y, d.z); const h = m.physics.raycastNormal(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len); return !h || h.dist >= len - 0.05; };
    globalThis.__clear = clear;
    const sight = (eye, p) => { let n = 0; for (const y of [0.3, 0.9, 1.3, 1.65]) for (const dx of [-0.3, 0, 0.3]) if (clear(eye, { x: p.x + dx, y: p.y + y, z: p.z })) n++; return n; };
    const seg = m.bulletSegment, fly = m.flyTick, fireB = m.fireBullets, reload = m.advanceReload;
    const name = (r) => (!r ? 'flying' : r.victim?.slot === target ? ['torso', 'head', 'legs', 'arms', 'shield'][r.zone] : 'miss');
    let tmpl = null, shot = null, busy = false, cur = null, where = new Map();
    // A copy judged as the match judges one stamped `t` (fireBullets: the near ray, then the ticks it spent on its way).
    const judge = (c, b, from, to, t) => {
      const lag = Math.max(0, Math.min(18, m.tick - t));
      const nb = { ...b, pos: { ...b.pos }, vel: { ...b.vel }, marks: [], born: m.tick };
      let end = seg.call(m, nb, from, to, m.targetsFor(c, m.tick - lag));
      for (let k = 1; !end && k <= Math.max(1, lag); k++) end = fly.call(m, nb, m.targetsFor(c, m.tick - lag + k));
      return name(end);
    };
    const quiet = (fn) => { busy = true; const a = m.noteTargetHit, b = m.damageMountBody; m.noteTargetHit = () => {}; m.damageMountBody = () => true; try { return fn(); } finally { m.noteTargetHit = a; m.damageMountBody = b; busy = false; } };
    globalThis.__seen = new Map(); // the shooter's frames, by the tick each showed: { at, cam }
    globalThis.__log = [];
    globalThis.__real = [];
    globalThis.__on = false;
    m.fireBullets = function (c, def, gp, eye, aim, spread, viewTick) {
      if (c.slot !== shooter) return fireB.apply(this, arguments);
      shot = { sent: viewTick, says: null, struck: null };
      globalThis.__real.push(shot);
      const r = fireB.apply(this, arguments);
      shot = null;
      return r;
    };
    m.bulletSegment = function (b, a, c, targets) {
      if (shot && !busy && !shot.says) { tmpl = { ...b, vel: { ...b.vel }, pos: { ...b.pos }, marks: [] }; shot.says = quiet(() => judge(b.by, b, a, c, shot.sent)); }
      const r = seg.apply(this, arguments);
      if (shot && !busy && r && !shot.struck) shot.struck = name(r);
      return r;
    };
    m.advanceReload = function (c) {
      if (c.slot === shooter) {
        if (!c.queue.watched) { const q = c.queue; q.watched = true; q.shift = function () { const i = Array.prototype.shift.call(this); if (i) cur = i; return i; }; }
        // The frame it was aimed at: the one before the frame that made it (online by its number, else by its stamp).
        const f = cur && (globalThis.__aimedAt?.get(cur.seq) ?? globalThis.__seen.get(cur.viewTick));
        if (globalThis.__on && f && tmpl) {
          for (const e of m.history) { const p = e?.at?.get(target); if (p) where.set(e.tick, { x: p.x, y: p.y, z: p.z }); }
          const eye = m.eyeOf(c), now = m.slots[target].move.pos, n = sight(eye, now);
          let gone = 0;
          if (!n) for (gone = 1; gone < 90; gone++) { const p = where.get(m.tick - gone); if (p && sight(eye, p)) break; }
          const row = { tick: m.tick, seq: cur.seq, frame: f.n, down: f.down, up: m.tick - (globalThis.__madeAt?.get(cur.seq) ?? NaN), sent: cur.viewTick, drawnX: f.at[0], hostX: now.x, hostY: now.y, sight: n, gone, aims: [] };
          const dx = f.at[0] - eye.x, dz = f.at[2] - eye.z, h = Math.hypot(dx, dz), v = Math.hypot(tmpl.vel.x, tmpl.vel.y, tmpl.vel.z);
          quiet(() => {
            for (const y of [0.5, 1.15, 1.45, 1.65]) for (let i = -4; i <= 4; i++) {
              const to = { x: f.at[0] + (dz / h) * i * 0.1, y: f.at[1] + y, z: f.at[2] - (dx / h) * i * 0.1 };
              if (!clear({ x: f.cam[0], y: f.cam[1], z: f.cam[2] }, to)) continue;
              const d = [to.x - eye.x, to.y - eye.y, to.z - eye.z], l = Math.hypot(...d), u = d.map((k) => k / l);
              const near = { x: eye.x + u[0] * 8, y: eye.y + u[1] * 8, z: eye.z + u[2] * 8 };
              const b = { ...tmpl, by: c, vel: { x: u[0] * v, y: u[1] * v, z: u[2] * v }, pos: near };
              // One letter a stamp, from the one sent on: - miss, h head, t torso, a arms, l legs.
              let s = '';
              for (let t = cur.viewTick; t <= Math.min(m.tick, cur.viewTick + 24); t++) { const z = judge(c, b, eye, near, t); s += z === 'miss' || z === 'flying' ? '-' : z[0]; }
              row.aims.push([i, y, s]);
            }
          });
          globalThis.__log.push(row);
        }
      }
      return reload.apply(this, arguments);
    };
  }, [shooter, target]);
  // Late snapshots, released by the shooter's page clock before each of its frames.
  const hold = (page, args) => page.evaluate(([link, delay, up, tick]) => {
    const tr = window.__cs.transport;
    // (A shared screen's transport has the handler itself; a joined player's hands each decoded snapshot to its
    // coalescer. Until 2026-12-22 only the first was hooked here and in trace-remote.mjs: online nothing was delayed.)
    const [at0, key] = typeof tr.onMessage === 'function' ? [tr, 'onMessage'] : [tr.snapshots, 'push'];
    if (typeof at0?.[key] !== 'function') throw new Error('no way to hold this transport\'s snapshots back');
    const inner = at0[key].bind(at0);
    const q = [];
    let n = 0;
    window.__held = 0;
    window.__newest = null;
    window.__made = [];
    window.__tick = tick; // online: the match's tick, told again before each release
    const T = 1000 / 60, clock = () => (window.__tick === null ? performance.now() : window.__tick * T + 0.01);
    at0[key] = (m) => {
      if (m.t !== 'snapshot') return inner(m);
      if (!(link || delay || window.__stallTo)) { window.__newest = m.tick; return inner(m); }
      window.__held++;
      const at = Math.max((window.__tick === null ? performance.now() : m.tick * T) + link + (delay && ++n % 15 === 0 ? delay : 0), window.__stallTo ?? 0);
      q.push({ m, at: Math.max(at, q.length ? q[q.length - 1].at : 0) });
    };
    // The way up: the page's inputs, noted as they are made and held UP ms.
    const send = tr.send, out = [];
    if (up && typeof send !== 'function') throw new Error('no way to hold this transport\'s inputs back');
    if (typeof send === 'function') tr.send = function (m) {
      if (m?.t !== 'input') return send.apply(this, arguments);
      for (const i of m.inputs) window.__made.push(i.seq);
      if (!up && !window.__stallTo) return send.apply(this, arguments);
      out.push({ m, at: Math.max(window.__tick * T + up, window.__stallTo ?? 0) });
    };
    window.__lagRelease = () => {
      while (q.length && q[0].at <= clock()) { const { m } = q.shift(); window.__newest = m.tick; inner(m); }
      while (out.length && out[0].at <= clock()) send.call(tr, out.shift().m);
    };
    // (A stall holds what is already on its way too.)
    window.__stall = (ms) => { window.__stallTo = window.__tick * T + ms; for (const w of [q, out]) for (const o of w) o.at = Math.max(o.at, window.__stallTo); };
  }, args);
  await hold(joined, [down, delay, up, online ? await sim((m) => m.tick) : null]);
  if (third) await hold(third, [0, 0, UP2, await sim((m) => m.tick)]);
  await sPage.evaluate(([sCam, target]) => {
    const v = window.__cs.view;
    window.__drawn = null;
    v.scene.onBeforeCameraRenderObservable.add((cam) => { if (cam === (v.seats?.[sCam]?.camera ?? v.scene.activeCamera)) { const a = v.avatars.get(target); if (a) window.__drawn = a.root.getAbsolutePosition().asArray(); } });
  }, [sCam, target]);
  for (const p of new Set([host, joined, ...(third ? [third] : [])])) await p.evaluate(() => window.__frameClock.freeze());
  const reads = new Map(); // the tick a frame showed → the tick of the frame after it (the old stamp of the same input)
  let last = null;
  const sentAt = new Map(), trips = []; // TWO: the target's inputs, ticks from made to taken
  // One frame of the shooter's view (and, online, one of the host's page before it).
  const frame = async (ms) => {
    const parts = Math.max(1, Math.round((ms * 60) / 1000));
    if (swap) {
      const tick = await sim((m) => m.tick);
      await joined.evaluate(([t, ms]) => { window.__tick = t; window.__lagRelease(); window.__frameClock.step(ms); window.__made.length = 0; }, [tick, ms]);
      await sleep(PAUSE);
    }
    for (let i = 0; online && !swap && i < parts; i++) {
      await host.evaluate((ms) => window.__frameClock.step(ms), ms / parts);
      const tick = await sim((m) => m.tick);
      await sleep(PAUSE);
      await sPage.evaluate((t) => { window.__tick = t; window.__lagRelease(); }, tick);
      if (up) await sleep(PAUSE);
      if (third) {
        const made = await third.evaluate(([t, ms]) => { window.__tick = t; window.__lagRelease(); window.__frameClock.step(ms); return window.__made.splice(0); }, [tick, ms / parts]);
        const took = await sim((m, me, c) => m.slots[c].lastSeq, target);
        for (const q of made) sentAt.set(q, tick);
        for (const [q, t] of sentAt) if (q <= took) { trips.push(tick - t); sentAt.delete(q); }
        await sleep(PAUSE);
      }
    }
    const f = await sPage.evaluate(([ms, sCam]) => {
      if (window.__tick === null) window.__lagRelease?.();
      window.__frameClock.step(ms);
      const v = window.__cs.view, c = (v.seats?.[sCam]?.camera ?? v.scene.activeCamera).globalPosition;
      return { shown: Math.round(window.__cs.viewTick()), at: window.__drawn && [...window.__drawn], cam: [c.x, c.y, c.z], newest: window.__newest ?? null, made: window.__made?.splice(0) ?? [] };
    }, [ms, sCam]);
    if (last !== null) reads.set(last, f.shown);
    last = f.shown;
    // (Known to the match before the input of the next frame reaches it.)
    if (f.at) await sim((m, me, f) => { f.down = f.newest === null ? null : m.tick - f.newest; for (const q of f.made) { (globalThis.__madeAt ??= new Map()).set(q, m.tick); (globalThis.__aimedAt ??= new Map()).set(q, globalThis.__lastFrame); } globalThis.__lastFrame = f; f.n = globalThis.__n = (globalThis.__n ?? 0) + 1; globalThis.__seen.set(f.shown, f); }, f);
    if (online) await sleep(PAUSE);
    return f;
  };
  // OWN=1: also where the target's own screen has them (its camera) against where the match does, after each frame.
  const own = [];
  const ownRow = async () => {
    const cam = await tPage.evaluate((i) => { const v = window.__cs.view; return (v.seats?.[i]?.camera ?? v.scene.activeCamera).globalPosition.x; }, tSeat);
    own.push([+cam.toFixed(3), +(await sim((m, me, t) => m.slots[t].move.pos.x, target)).toFixed(3)]);
  };
  const FT = 1000 / fps;
  const run = async (s, ms = FT) => { let f; for (let i = 0; i < Math.round((s * 1000) / ms); i++) f = await frame(ms); return f; };
  const put = (w, at) => sim((m, me, [w, at]) => void (m.slots[w].move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [w, at]);
  const input = (p, seat, v) => p.evaluate(([seat, v]) => { window[seat ? '__autoInput1' : '__autoInput'] = v; }, [seat, v]);
  const look = (p, seat, yaw, pitch = 0) => p.evaluate(([seat, yaw, pitch]) => Object.assign(seat ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw, pitch }), [seat, yaw, pitch]);
  const still = { forward: 0, buttons: 0 };
  await input(tPage, tSeat, still);
  await input(sPage, sCam, still);
  await put(shooter, [SHOOTER[0], 0.2, SHOOTER[2]]);
  await put(target, [FROM[0] + 1.5, 0.2, FROM[2]]);
  await look(sPage, sCam, Math.atan2(FROM[0] + 5 - SHOOTER[0], FROM[2] - SHOOTER[2]));
  await look(tPage, tSeat, Math.PI / 2);
  // (The view's clock follows a slower link by 5 % a snapshot: time to settle on it.)
  if (online && (down || up)) await run(6, 50);
  const c0 = await run(1.2, 50);
  // The wire checked before anything is counted: frames shown at the asked age (0 to 3 ticks more: snapshots go every
  // other tick, and a frame reads whenever it is drawn), and inputs the asked ticks longer on their way.
  if (online && !swap) {
    const want = Math.round(down * 0.06), wantUp = 1 + Math.round(up * 0.06);
    for (let i = 0; i < 12; i++) await frame(FT);
    let usual = 0;
    for (let i = 0; i < 12; i++) {
      const f = await frame(FT);
      const got = await sim((m, me, c) => ({ last: m.slots[c].lastSeq, tick: m.tick }), shooter);
      const age = got.tick - f.newest, first = f.made[0];
      // (With one snapshot in 15 held back, frames may be older by that and a snapshot more, but not all of them.)
      if (age <= want + 3) usual++;
      if (!(age >= want && age <= want + 3 + (delay ? Math.round(delay * 0.06) + 2 : 0)) || (i === 11 && usual < 3)) throw new Error(`the wire down: a frame ${age} ticks old, asked ${want}`);
      if (i === 11) {
        let n = 0;
        for (; n < 20 && !(await sim((m, me, [c, q]) => m.slots[c].lastSeq >= q, [shooter, first])); n++) { await host.evaluate((ms) => window.__frameClock.step(ms), 1000 / 60); const tick = await sim((m) => m.tick); await sleep(PAUSE); await sPage.evaluate((t) => { window.__tick = t; window.__lagRelease(); }, tick); if (up) await sleep(PAUSE); }
        const took = (await sim((m) => m.tick)) - got.tick;
        console.log(JSON.stringify({ check: 'wire', who, fps, age, asked: want, up: took, askedUp: wantUp }));
        if (Math.abs(took - wantUp) > 1) throw new Error(`the wire up: an input took ${took} ticks, asked ${wantUp}`);
      }
    }
    await run(0.4, 50);
  }
  const edge = await sim((m, me, [c, x0, z]) => { for (let x = x0; x < x0 + 9; x += 0.01) if (!globalThis.__clear({ x: c[0], y: c[1], z: c[2] }, { x, y: 1.65, z })) return x; return null; }, [c0.cam, FROM[0] + 1.5, FROM[2]]);
  // A first round, at nothing in particular: the bullet the others are copied from.
  // (Held until the match has it: at 60 a one-frame pull can fall between two of the page's ticks, and the pass then
  // logged nothing before its own round: the 22-input passes.)
  await input(sPage, sCam, { forward: 0, buttons: 2 });
  let first = 0;
  for (let i = 0; i < 30 && !first; i++) { await frame(FT); first = await sim(() => globalThis.__real.filter((r) => r.says).length); }
  if (!first) throw new Error('the first round never reached the match');
  await input(sPage, sCam, still);
  await run(0.4, 50);
  const out = [];
  for (const phase of list('PHASE', '0,8').map(Number)) {
    if (phase) await frame(phase);
    await put(target, [FROM[0] + 1.5, 0.2, FROM[2]]);
    await run(0.6, 50);
    await sim(() => { globalThis.__log.length = 0; globalThis.__real.length = 0; globalThis.__on = true; });
    reads.clear();
    await input(tPage, tSeat, { forward: 1, buttons: 0 });
    const jump = Math.round((phase ? 0.55 : 0.35) * fps);
    let fired = false, was = null, after = 0, stalled = false;
    for (let i = 0; i < 6 * fps && after < Math.ceil(0.4 * fps); i++) {
      if (HOP) await input(tPage, tSeat, { forward: 1, buttons: i === jump || i === jump + 1 ? 1 : 0 });
      let ms = FT;
      if (STALL && !stalled && was !== null && edge - was < 0.9) {
        stalled = true;
        if (STALL === 'page') ms = STALL_MS; else await joined.evaluate((ms) => window.__stall(ms), STALL_MS);
        await sim((m) => void (globalThis.__stallAt = m.tick));
      }
      const f = await frame(ms);
      if (process.env.OWN || third) await ownRow();
      await input(sPage, sCam, still);
      if (!f.at) continue;
      const step = was === null ? 0 : f.at[0] - was;
      was = f.at[0];
      if (f.at[0] > edge) after++;
      if (!fired && step > 0.05 && edge - f.at[0] <= step) {
        const d = [f.at[0] - f.cam[0], f.at[1] + 1.65 - f.cam[1], f.at[2] - f.cam[2]];
        await look(sPage, sCam, Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])));
        await input(sPage, sCam, { forward: 0, buttons: 2 });
        fired = true;
      }
    }
    await input(tPage, tSeat, still);
    const got = await sim(() => { globalThis.__on = false; return { log: globalThis.__log.slice(), real: globalThis.__real.slice() }; });
    await run(0.3, 50);
    const base = { mode: MODE, ...(online ? { link: down, wireUp: up, ...(swap ? { swap: true } : {}), ...(HOP ? { hop: true } : {}), ...(STALL ? { stall: STALL, stallMs: STALL_MS, stallAt: await sim(() => globalThis.__stallAt) } : {}), ...(TWO ? { two: UP2 } : {}), ...(TAG ? { tag: TAG } : {}) } : { shooter: who }), fps, delay, phase, edge: +edge.toFixed(2) };
    if (process.env.OWN) { writeFileSync(`${OUT}/own-${MODE}-${String(who).replace('/', '-')}-${fps}-${phase}.json`, JSON.stringify(own)); }
    const ahead = own.map(([c, h]) => c - h).sort((a, b) => a - b);
    const ownMs = own.length ? Math.round((ahead[ahead.length >> 1] / 5.2) * 1000) : null;
    own.length = 0;
    let unread = 0;
    // (Online the old stamp is what the next frame's inputs were sent on: the page's own number, no rounding of ours.)
    const sentOn = new Map(got.log.map((r) => [r.frame, r.sent]));
    for (const r of got.log) { const read = online && !swap ? sentOn.get(r.frame + 1) : reads.get(r.sent); if (read === undefined) { unread++; continue; } out.push({ ...base, ...r, drawnX: +r.drawnX.toFixed(3), hostX: +r.hostX.toFixed(3), read }); }
    console.log(JSON.stringify({ ...base, ...(third ? { own: ownMs, targetUp: trips.sort((a, b) => a - b)[trips.length >> 1] } : {}), top: got.log.length ? +Math.max(...got.log.map((r) => r.hostY)).toFixed(2) : null, held: await sPage.evaluate(() => window.__held), down: med(got.log, (r) => r.down), up: med(got.log, (r) => r.up), rewind: got.log.length ? got.log.map((r) => r.tick - r.sent).sort((a, b) => a - b)[got.log.length >> 1] : null, inputs: got.log.length, unread, seenLast: got.log.length ? got.log[got.log.length - 1].gone : null, real: got.real.map((s) => [s.sent, s.says, s.struck ?? 'flying']) }));
  }
  for (const p of new Set([host, joined, ...(third ? [third] : [])])) await p.context().close();
  return out;
}
