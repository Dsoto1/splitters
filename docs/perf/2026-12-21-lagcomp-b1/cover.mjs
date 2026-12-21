// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges; report-only): a target running behind cover. The
// question (GPT, the lead): how many rounds hit only because the input now carries the frame the player saw, while the
// target was already behind cover on the HOST when the round was fired, and by how many ticks and metres; against the
// visible hits it recovers.
//   CLIENT=http://127.0.0.1:<port> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/cover.mjs
// Optional: FPS=30,60  DELAY=0,120  ORDERS=second,first  PHASE=0,11  REPS=<runs per condition> (3)  LAGB1=0 (control)
// FROM=x,y,z SHOOTER=x,y,z (the lane from find-cover.mjs).
//
// The target runs along +x past a cover edge; the shooter stands still and, every SHOT_S seconds (0.15) while the target's
// head is in sight in the shooter's own view (the last frame drawn, the match's physics ray from the shooter's camera),
// aims at that drawn head and fires one round. Per round, at the moment the host fires it: whether the target's head or
// chest was in sight from the round's eye at the host's current tick (`hostSeen`), how many ticks it had been out of
// sight (`coveredTicks`, from the match's own history), how far it was past the edge (`pastEdge`, metres along the run),
// the view tick the round was judged at, the rewind, and the zone struck.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
const FPS = (process.env.FPS ?? '30,60').split(',').map(Number);
const DELAYS = (process.env.DELAY ?? '0,120').split(',').map(Number);
const ORDERS = (process.env.ORDERS ?? 'second,first').split(',');
const PHASES = (process.env.PHASE ?? '0,11').split(',').map(Number);
const REPS = Number(process.env.REPS ?? 3);
const FROM = (process.env.FROM ?? '').split(',').map(Number);
const SHOOTER = (process.env.SHOOTER ?? '').split(',').map(Number);
const SHOT_S = Number(process.env.SHOT_S ?? 0.15);
const B1 = process.env.LAGB1 === '0' ? '&lagb1=0' : '';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const shooterSeat of ORDERS) for (const fps of FPS) for (const delay of DELAYS) for (const phase of PHASES) rows.push(...(await one(shooterSeat, fps, delay, phase)));
writeFileSync(`${OUT}/lagcomp-cover.json`, JSON.stringify(rows, null, 1));
const hit = (r) => r.zone !== 'miss' && r.zone !== 'none';
const covered = rows.filter((r) => !r.hostSeen);
console.log(`rounds ${rows.length} · hits ${rows.filter(hit).length} · fired with the target already out of sight on the host ${covered.length}, of which hit ${covered.filter(hit).length} (ticks covered ${JSON.stringify(covered.filter(hit).map((r) => r.coveredTicks))}, metres past the edge ${JSON.stringify(covered.filter(hit).map((r) => r.pastEdge))})`);
await browser.close();

async function one(shooterSeat, fps, delay, phase) {
  const out = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  if (process.env.E2E_THROTTLE) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.E2E_THROTTLE });
  await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; });
  await page.addInitScript(installFrameClock);
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2${B1}`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 300000 });
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  const first = await page.evaluate(() => window.__cs.slot);
  const second = await page.evaluate(() => window.__couch.seats[0].slot);
  const [shooter, target] = shooterSeat === 'second' ? [second, first] : [first, second];
  const [sCam, tSeat] = shooterSeat === 'second' ? [1, 0] : [0, 1];
  await sim((m, me, [shooter, slots]) => {
    for (const c of m.combatants()) {
      if (slots.includes(c.slot)) { c.health = 1e6; continue; }
      if (!c.bot) continue;
      c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } };
      if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; }
    }
    const target = slots.find((s) => s !== shooter);
    const ph = m.physics;
    const clear = (a, b) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; const len = Math.hypot(d.x, d.y, d.z); const h = ph.raycastNormal(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len); return !h || h.dist >= len - 0.05; };
    const seen = (eye, p) => clear(eye, { x: p.x, y: p.y + 1.65, z: p.z }) || clear(eye, { x: p.x, y: p.y + 1.2, z: p.z });
    globalThis.__clear = clear;
    globalThis.__fires = [];
    globalThis.__rounds = [];
    globalThis.__hist = {};
    const fire = m.fire;
    m.fire = function (c, def, viewTick) {
      if (c.slot === shooter) {
        const eye = this.eyeOf(c);
        const now = this.slots[target].move.pos;
        // How long the target had been out of sight from this eye, by the match's own history (newest first).
        let coveredTicks = 0;
        for (let t = this.tick - 1; t >= this.tick - 18; t--) { const e = this.history[t % 20]; const p = e?.tick === t ? e.at.get(target) : null; if (!p || seen(eye, p)) break; coveredTicks++; }
        const hostSeen = seen(eye, now);
        for (const e of this.history) { const p = e?.at?.get(target); if (p) globalThis.__hist[e.tick] = [p.x, p.y, p.z]; }
        globalThis.__fires.push({ tick: this.tick, viewTick, rewind: this.tick - viewTick, eye: [eye.x, eye.y, eye.z], hostAt: [now.x, now.y, now.z], hostSeen, coveredTicks: hostSeen ? 0 : coveredTicks + 1, tStance: this.slots[target].move.stance ?? 0 });
      }
      return fire.apply(this, arguments);
    };
    for (const fn of ['bulletSegment', 'flyTick']) {
      const inner = m[fn];
      m[fn] = function (b) { const r = inner.apply(this, arguments); if (r && b.owner === shooter) globalThis.__rounds.push({ born: b.born, victim: r.victim ? r.victim.slot : null, zone: r.zone }); return r; };
    }
  }, [shooter, [first, second]]);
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
  }, [sCam, target]);
  await page.evaluate((phase) => { window.__frameClock.freeze(); if (phase) window.__frameClock.step(phase); }, phase);
  const FT = 1000 / fps;
  const frames = (s) => Math.round((s * 1000) / FT);
  const put = (who, at) => sim((m, me, [who, at]) => void (m.slots[who].move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
  const steps = (n) => page.evaluate(([FT, n]) => { for (let i = 0; i < n; i++) { window.__lagRelease(); window.__frameClock.step(FT); } }, [FT, n]);
  const inputOf = (i) => `(${i} ? window.__couch.seats[0].seat.input : window.__cs.input)`;
  await steps(frames(0.5));
  for (let rep = 0; rep < REPS; rep++) {
    const base = await sim(() => ({ fires: globalThis.__fires.length }));
    await put(target, [FROM[0] - 2, FROM[1] + 0.2, FROM[2]]);
    await put(shooter, [SHOOTER[0], SHOOTER[1] + 0.2, SHOOTER[2]]);
    await page.evaluate(([tSeat, sCam, from, sh]) => {
      const inputOf = (i) => (i ? window.__couch.seats[0].seat.input : window.__cs.input);
      Object.assign(inputOf(tSeat), { yaw: Math.PI / 2, pitch: 0 });
      Object.assign(inputOf(sCam), { yaw: Math.atan2(from[0] + 4 - sh[0], from[2] - sh[2]), pitch: 0 });
    }, [tSeat, sCam, FROM, SHOOTER]);
    await steps(frames(1.2));
    await page.evaluate((tSeat) => { window[tSeat ? '__autoInput1' : '__autoInput'] = { forward: 1, buttons: 0 }; }, tSeat);
    // The edge as the host's map has it: the first point along the run where the head and chest leave the shooter's sight.
    const plan = [];
    let goneFor = 0;
    for (let i = 0; i < frames(3.2) && goneFor < frames(0.4); i++) {
      // The shooter's camera and the target as this frame drew them (before stepping, the frame just shown).
      const f = await page.evaluate(([sCam]) => {
        const cam = window.__cs.view.seats[sCam].camera.globalPosition;
        return { drawn: window.__drawn && [...window.__drawn], cam: [cam.x, cam.y, cam.z] };
      }, [sCam]);
      const vis = f.drawn ? await sim((m, me, [c, d]) => globalThis.__clear({ x: c[0], y: c[1], z: c[2] }, { x: d[0], y: d[1] + 1.65, z: d[2] }), [f.cam, f.drawn]) : false;
      goneFor = vis ? 0 : goneFor + 1;
      const shoot = vis && i % Math.max(1, frames(SHOT_S)) === 0 && f.drawn[0] > FROM[0];
      await page.evaluate(([FT, sCam, tSeat, shoot, at, cam]) => {
        const key = sCam ? '__autoInput1' : '__autoInput';
        const fwd = sCam === tSeat ? 1 : 0;
        window[key] = { forward: fwd, buttons: 0 };
        if (shoot) {
          const dx = at[0] - cam[0], dy = at[1] + 1.65 - cam[1], dz = at[2] - cam[2];
          Object.assign(sCam ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
          window[key] = { forward: fwd, buttons: 2 };
        }
        window.__lagRelease();
        window.__frameClock.step(FT);
        window[key] = { forward: fwd, buttons: 0 };
        if (tSeat !== sCam) window[tSeat ? '__autoInput1' : '__autoInput'] = { forward: 1, buttons: 0 };
      }, [FT, sCam, tSeat, shoot, f.drawn, f.cam]);
      if (shoot) plan.push({ aimedX: +f.drawn[0].toFixed(3) });
    }
    await page.evaluate(() => { window.__autoInput = { forward: 0, buttons: 0 }; window.__autoInput1 = { forward: 0, buttons: 0 }; });
    await steps(frames(0.5));
    // The edge along the run (host map, from the shooter's standing eye), to 5 cm.
    const edge = await sim((m, me, [from, sh, shooter]) => {
      const eye = m.eyeOf(m.slots[shooter]);
      for (let x = from[0]; x < from[0] + 20; x += 0.05) if (!globalThis.__clear(eye, { x, y: from[1] + 1.65, z: from[2] }) && !globalThis.__clear(eye, { x, y: from[1] + 1.2, z: from[2] })) return +x.toFixed(2);
      return null;
    }, [FROM, SHOOTER, shooter]);
    const { fires, rounds, hist } = await sim(() => ({ fires: globalThis.__fires, rounds: globalThis.__rounds, hist: globalThis.__hist }));
    const mine = fires.slice(base.fires);
    const zones = new Map();
    for (const r of rounds) if (!zones.has(r.born) || r.victim === target) zones.set(r.born, r.victim === target ? ['torso', 'head', 'legs', 'arms', 'shield'][r.zone] : 'miss');
    const struck = [...zones.values()].slice(base.fires);
    mine.forEach((fire, k) => {
      const judged = hist[fire.viewTick];
      const row = {
        b1: !B1, shooter: shooterSeat, fps, delay, phase, rep, zone: struck[k] ?? 'none', aimedX: plan.length === mine.length ? plan[k].aimedX : null,
        firedAt: fire.tick, viewTick: fire.viewTick, rewind: fire.rewind, hostX: +fire.hostAt[0].toFixed(3), judgedX: judged ? +judged[0].toFixed(3) : null,
        hostSeen: fire.hostSeen, coveredTicks: fire.coveredTicks, edge, pastEdge: edge === null ? null : +(fire.hostAt[0] - edge).toFixed(3), tStance: fire.tStance,
      };
      out.push(row);
      console.log(JSON.stringify(row));
    });
  }
  await context.close();
  return out;
}
