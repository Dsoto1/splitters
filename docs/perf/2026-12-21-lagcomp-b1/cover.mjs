// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges; report-only): a target running behind cover.
// How many rounds hit only because the input carries the frame the player saw, when the target was already out of the
// shooter's sight on the HOST as the round was fired; against the rounds at a target still in sight it recovers.
//   CLIENT=http://127.0.0.1:<port> BUILD=<b1|main> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/cover.mjs
// Optional: FPS=30,60  DELAY=0,120  ORDERS=second,first  PHASE=0,4,8,12 (ms stepped before a pass)  LAST=0,1,2,3,4,5
//
// The target runs along +x past a cover edge (find-cover.mjs). One round a pass, fired at the head where the shooter's
// view last drew it, with LAST more frames to come before that head is out of the shooter's sight (0: the last frame
// it is seen in). THE SAME BULLET is then judged by the match's own code at both stamps: the one B1 sends (the last
// drawn frame's tick) and the old one (the tick of the frame that read the input). `sent` is what the build really
// stamped, `struck` what the match really did; both are checked against the judgement for that stamp (`selfOk`).
// Sight on the host is from the round's eye to the target where the match has it as it fires: `hostCentre` the middle
// of the head or chest, `hostAny` any of 12 points over the body (0.3 m either side, four heights).
//
// Then a fan of aims, judged at the same moment by the same code: straight at 9 points across the drawn body (every
// 0.1 m, square to the shot) at 4 heights, no spread. `fan` counts those whose point the shooter's camera has in sight
// (nothing solid before it): struck under both stamps, only B1's, only the old one, neither. Most of a fan's outer
// points lie off the body, so its counts compare the two stamps; they are not a hit rate.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, BUILD, OUT = '.' } = process.env;
const list = (v, d) => (process.env[v] ?? d).split(',');
const FROM = [60, 0, -21], SHOOTER = [74, 0, -30];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
const t0 = Date.now();
const mark = (what) => process.env.TIMES && console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s ${what}`);
for (const o of list('ORDERS', 'second,first')) for (const f of list('FPS', '30,60').map(Number)) for (const d of list('DELAY', '0,120').map(Number)) {
  rows.push(...(await one(o, f, d)));
  writeFileSync(`${OUT}/cover-${BUILD}.json`, JSON.stringify(rows, null, 1));
}
await browser.close();

async function one(shooterSeat, fps, delay) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.aimAssist.seat2', 'off'); localStorage.setItem('tiletrigger.sim', 'main'); });
  await page.addInitScript(installFrameClock);
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 300000 });
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  const first = await page.evaluate(() => window.__cs.slot);
  const second = await page.evaluate(() => window.__couch.seats[0].slot);
  const [shooter, target] = shooterSeat === 'second' ? [second, first] : [first, second];
  const [sCam, tSeat] = shooterSeat === 'second' ? [1, 0] : [0, 1];
  await sim((m, me, [shooter, target]) => {
    for (const c of m.combatants()) {
      if (c.slot === shooter || c.slot === target) { c.health = 1e6; continue; }
      if (!c.bot) continue;
      c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } };
      if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; }
    }
    const clear = (a, b) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; const len = Math.hypot(d.x, d.y, d.z); const h = m.physics.raycastNormal(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len); return !h || h.dist >= len - 0.05; };
    const at = (p, dx, y) => ({ x: p.x + dx, y: p.y + y, z: p.z });
    const centre = (eye, p) => clear(eye, at(p, 0, 1.65)) || clear(eye, at(p, 0, 1.2));
    const any = (eye, p) => [0.3, 0.9, 1.3, 1.65].some((y) => [-0.3, 0, 0.3].some((dx) => clear(eye, at(p, dx, y))));
    globalThis.__clear = clear;
    globalThis.__fires = [];
    const seg = m.bulletSegment, fly = m.flyTick, fire = m.fireBullets;
    let shot = null, busy = false;
    const name = (r) => (!r ? 'flying' : r.victim?.slot === target ? ['torso', 'head', 'legs', 'arms', 'shield'][r.zone] : 'miss');
    // This bullet, judged as the match judges one stamped `t` (fireBullets: the near ray, then the ticks it spent on its way).
    const judge = (c, b, from, to, t) => {
      const lag = Math.max(0, Math.min(18, m.tick - t));
      const nb = { ...b, pos: { ...b.pos }, vel: { ...b.vel }, marks: [] };
      let end = seg.call(m, nb, from, to, m.targetsFor(c, m.tick - lag));
      for (let k = 1; !end && k <= Math.max(1, lag); k++) end = fly.call(m, nb, m.targetsFor(c, m.tick - lag + k));
      return name(end);
    };
    // The fan: aims round the body as drawn (window.__fan: { at, cam, shown, read }, set as the input is read).
    const fan = (c, b, eye) => {
      const f = window.__fan;
      if (!f) return null;
      const dx = f.at[0] - eye.x, dz = f.at[2] - eye.z, h = Math.hypot(dx, dz);
      const speed = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
      const n = { both: 0, b1Only: 0, oldOnly: 0, neither: 0, hidden: 0, b1OnlyAt: [], oldOnlyAt: [] };
      for (const y of [0.5, 1.15, 1.45, 1.65]) for (let i = -4; i <= 4; i++) {
        const to = { x: f.at[0] + (dz / h) * i * 0.1, y: f.at[1] + y, z: f.at[2] - (dx / h) * i * 0.1 };
        if (!clear({ x: f.cam[0], y: f.cam[1], z: f.cam[2] }, to)) { n.hidden++; continue; }
        const d = [to.x - eye.x, to.y - eye.y, to.z - eye.z], l = Math.hypot(...d), u = d.map((v) => v / l);
        const near = { x: eye.x + u[0] * 8, y: eye.y + u[1] * 8, z: eye.z + u[2] * 8 };
        const vb = { ...b, vel: { x: u[0] * speed, y: u[1] * speed, z: u[2] * speed }, pos: near };
        const hit = (t) => !['miss', 'flying'].includes(judge(c, vb, eye, near, t));
        const now = hit(f.shown), old = hit(f.read);
        n[now ? (old ? 'both' : 'b1Only') : old ? 'oldOnly' : 'neither']++;
        if (now !== old) n[now ? 'b1OnlyAt' : 'oldOnlyAt'].push([+(i * 0.1).toFixed(1), y]);
      }
      return n;
    };
    m.fireBullets = function (c, def, gp, eye, aim, spread, viewTick) {
      if (c.slot !== shooter) return fire.apply(this, arguments);
      const now = this.slots[target].move.pos;
      const past = {};
      for (const e of this.history) { const p = e?.at?.get(target); if (p) past[e.tick] = { x: p.x, y: p.y, z: p.z }; }
      const gone = (seen) => { let n = 0; if (seen(eye, now)) return 0; for (let t = this.tick; t > this.tick - 18; t--) { if (past[t] && seen(eye, past[t])) break; n++; } return n; };
      shot = { tick: this.tick, sent: viewTick, eye: [eye.x, eye.y, eye.z], hostX: now.x, hostY: now.y, stance: this.slots[target].move.stance ?? 0, hostCentre: centre(eye, now), hostAny: any(eye, now), goneCentre: gone(centre), goneAny: gone(any), past: Object.fromEntries(Object.entries(past).map(([t, p]) => [t, p.x])), byTick: null, struck: null };
      globalThis.__fires.push(shot);
      const r = fire.apply(this, arguments);
      shot = null;
      return r;
    };
    m.bulletSegment = function (b, a, c, targets) {
      if (shot && !busy && !shot.byTick) {
        // (The judging must leave the match as it was: no damage to what a copy strikes.)
        busy = true;
        const note = this.noteTargetHit, body = this.damageMountBody;
        this.noteTargetHit = () => {};
        this.damageMountBody = () => true;
        shot.byTick = {};
        for (let t = shot.sent - 8; t <= Math.min(this.tick, shot.sent + 8); t++) shot.byTick[t] = judge(b.by, b, a, c, t);
        shot.fan = fan(b.by, b, a);
        this.noteTargetHit = note;
        this.damageMountBody = body;
        busy = false;
      }
      const r = seg.apply(this, arguments);
      if (shot && !busy && r) shot.struck = name(r);
      return r;
    };
  }, [shooter, target]);
  // Late snapshots: the page's transport hands snapshots on through a queue the script releases by the page's clock.
  await page.evaluate(([delay]) => {
    const tr = window.__cs.transport;
    const inner = tr.onMessage;
    const q = [];
    let n = 0;
    tr.onMessage = (m) => {
      if (m.t === 'snapshot' && delay > 0) {
        n++;
        if (q.length || n % 15 === 0) return void q.push({ m, at: q.length ? q[q.length - 1].at : performance.now() + delay });
      }
      inner(m);
    };
    window.__lagRelease = () => { while (q.length && q[0].at <= performance.now()) inner(q.shift().m); };
  }, [delay]);
  await page.evaluate(([sCam, target]) => {
    const v = window.__cs.view;
    window.__drawn = null;
    v.scene.onBeforeCameraRenderObservable.add((cam) => { if (v.seats.findIndex((s) => s.camera === cam) === sCam) { const a = v.avatars.get(target); if (a) window.__drawn = a.root.getAbsolutePosition().asArray(); } });
    window.__frameClock.freeze();
  }, [sCam, target]);
  const FT = 1000 / fps;
  const frames = (s) => Math.round((s * 1000) / FT);
  const put = (who, at) => sim((m, me, [who, at]) => void (m.slots[who].move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
  const steps = (n) => page.evaluate(([FT, n]) => { for (let i = 0; i < n; i++) { window.__lagRelease(); window.__frameClock.step(FT); } }, [FT, n]);
  const input = (seat, v) => page.evaluate(([seat, v]) => { window[seat ? '__autoInput1' : '__autoInput'] = v; }, [seat, v]);
  const still = { forward: 0, buttons: 0 };
  const out = [];
  let edge = null;
  await input(0, still);
  await input(1, still);
  await put(shooter, [SHOOTER[0], 0.2, SHOOTER[2]]);
  mark('loaded, wrapped');
  await steps(frames(1));
  mark(`${frames(1)} frames stepped`);
  for (const phase of list('PHASE', '0,4,8,12').map(Number)) for (const last of list('LAST', '0,1,2,3,4,5').map(Number)) {
    if (phase) await page.evaluate((ms) => { window.__lagRelease(); window.__frameClock.step(ms); }, phase);
    const base = await sim(() => globalThis.__fires.length);
    await put(target, [FROM[0] + 1.5, 0.2, FROM[2]]);
    await page.evaluate(([tSeat, sCam, yaw]) => {
      const of = (i) => (i ? window.__couch.seats[0].seat.input : window.__cs.input);
      Object.assign(of(tSeat), { yaw: Math.PI / 2, pitch: 0 });
      Object.assign(of(sCam), { yaw, pitch: 0 });
    }, [tSeat, sCam, Math.atan2(FROM[0] + 5 - SHOOTER[0], FROM[2] - SHOOTER[2])]);
    await steps(frames(0.6));
    // Where the head goes out of this view's sight, from its camera (once: the shooter stands still).
    const cam = await page.evaluate((i) => { const c = window.__cs.view.seats[i].camera.globalPosition; return [c.x, c.y, c.z]; }, sCam);
    edge ??= await sim((m, me, [c, x0, z]) => { for (let x = x0; x < x0 + 9; x += 0.01) if (!globalThis.__clear({ x: c[0], y: c[1], z: c[2] }, { x, y: 1.65, z })) return x; return null; }, [cam, FROM[0] + 1.5, FROM[2]]);
    mark(`pass ${phase}/${last} set up, edge ${edge}`);
    await input(tSeat, { forward: 1, buttons: 0 });
    // Run up, and fire once at the drawn head, `last` frames before it goes.
    const f = await page.evaluate(([FT, sCam, edge, last, max]) => {
      const key = sCam ? '__autoInput1' : '__autoInput';
      let was = null;
      for (let i = 0; i < max; i++) {
        window.__lagRelease();
        window.__frameClock.step(FT);
        const d = window.__drawn && [...window.__drawn];
        if (!d) continue;
        const step = was ? d[0] - was[0] : 0;
        was = d;
        const left = edge - d[0];
        if (left <= 0) return { late: true, drawn: d };
        if (step < 0.05 || left > step * (last + 1)) continue;
        const c = window.__cs.view.seats[sCam].camera.globalPosition;
        const dx = d[0] - c.x, dy = d[1] + 1.65 - c.y, dz = d[2] - c.z;
        Object.assign(sCam ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
        const shown = Math.round(window.__cs.viewTick());
        window.__fan = null;
        window[key] = { forward: 0, buttons: 2 };
        window.__lagRelease();
        window.__frameClock.step(FT);
        const read = Math.round(window.__cs.viewTick());
        const readX = window.__drawn[0];
        window.__fan = { at: d, cam: [c.x, c.y, c.z], shown, read };
        window[key] = { forward: 0, buttons: 0 };
        for (let k = 0; k < 4; k++) { window.__lagRelease(); window.__frameClock.step(FT); }
        return { drawn: d, step, left, shown, read, readX };
      }
      return { late: true };
    }, [FT, sCam, edge, last, frames(3)]);
    await input(tSeat, still);
    await steps(frames(0.4));
    const shots = await sim((m, me, base) => globalThis.__fires.slice(base), base);
    if (f.late || shots.length !== 1) { console.log(`skipped: ${shooterSeat} ${fps} fps delay ${delay} phase ${phase} last ${last}: ${JSON.stringify({ late: !!f.late, shots: shots.length, edge })}`); continue; }
    const s = shots[0];
    const r3 = (v) => (v === undefined || v === null ? null : +v.toFixed(3));
    const row = {
      build: BUILD, shooter: shooterSeat, fps, delay, phase, last, edge: r3(edge), drawnX: r3(f.drawn[0]), left: r3(f.left),
      tick: s.tick, shown: f.shown, read: f.read, sent: s.sent, rewindB1: s.tick - f.shown, rewindOld: s.tick - f.read,
      b1: s.byTick?.[f.shown] ?? null, old: s.byTick?.[f.read] ?? null, struck: s.struck ?? 'flying',
      judgedB1X: r3(s.past[f.shown]), judgedOldX: r3(s.past[f.read]), hostX: r3(s.hostX), hostY: r3(s.hostY), stance: s.stance,
      fan: s.fan ?? null,
      hostCentre: s.hostCentre, hostAny: s.hostAny, goneCentre: s.goneCentre, goneAny: s.goneAny,
    };
    row.selfOk = s.byTick?.[s.sent] === row.struck && s.sent === (BUILD === 'main' ? f.read : f.shown);
    out.push(row);
    console.log(JSON.stringify(row));
  }
  await context.close();
  return out;
}
