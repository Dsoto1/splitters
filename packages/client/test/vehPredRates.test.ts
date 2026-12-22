// VEH-PRED evidence (measurement only, never lands): at what host tick rate are a player's inputs dropped, and what does it
// do to them. The real Match, VehiclePrediction and LocalPlayer on a virtual clock; the host's wake loop is MatchHost.loop's
// (at most 4 ticks a wake, the backlog dropped, messages handled between wakes) with a set cost per tick, or a single hitch.
//   VP_OUT=out.json npx vitest run packages/client/test/vehPredRates.test.ts      (from the repo root)
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { BUTTON_SPRINT, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, SNAPSHOT_INTERVAL_TICKS, buildMapGeometry, environmentShapes, initPhysics, mapTerrainMesh, rigidOf, type MapDocument, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { MountState } from '../src/game/mountState.ts';
import { VehiclePrediction } from '../src/game/vehiclePrediction.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { makeMap } from '../../shared/test/helpers.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function yard(buggy: boolean): MapDocument {
  const tiles = [];
  for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  // (On foot there is no buggy: the walking client isn't told of its collider here, and would walk into it.)
  if (!buggy) return map;
  return { ...map, entities: [...map.entities, { id: 'mount_0', kind: 'mount' as const, position: [40, 0, 40], model: 'troop_buggy', yaw: Math.PI / 2, faction: null, respawnSeconds: null } as Any] };
}

interface Run { how: 'drive' | 'foot'; who: 'host' | 'guest'; fps: number; costMs: number; hitchMs?: number; hitchEvery?: number; pageHitchMs?: number; linkStallMs?: number; secs?: number }
function run(o: Run) {
  const map = yard(o.how === 'drive'), secs = o.secs ?? 20, oneWay = o.who === 'guest' ? 30 : 0, tickMs = 1000 / 60;
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0, spawnProtection: 0 }, 1) as Any;
  const c = match.addHuman('p')! as Combatant as Any;
  match.step();
  const host = match.mounts[0];
  let seq = 0;
  const mk = (i: Partial<PlayerInput>): PlayerInput => ({ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, ...i });
  const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map), environmentShapes(map));
  const ms = new MountState(map, physics);
  let veh: VehiclePrediction | null = null;
  const local = new LocalPlayer(physics) as Any;
  if (o.how === 'drive') {
    c.move = { pos: { x: host.pos.x + Math.cos(host.yaw) * 2.4, y: host.pos.y + 0.3, z: host.pos.z - Math.sin(host.yaw) * 2.4 }, velY: 0, grounded: true };
    match.queueInputs(c.slot, [mk({ buttons: BUTTON_USE })]);
    for (let i = 0; i < 31; i++) { match.step(); match.queueInputs(c.slot, [mk({})]); }
    if (!c.mount) throw new Error('not aboard');
    ms.apply(match.mountSnapshots(), match.tick);
    veh = new VehiclePrediction(host.index, ms.mounts.get(host.index)!.def, rigidOf(host.def)!, physics, ms.mounts.get(host.index)!.body, match.privateState(c.slot).vp);
  } else {
    c.move = { pos: { x: 40, y: 0.3, z: 40 }, velY: 0, grounded: true };
    for (let i = 0; i < 40; i++) match.step();
  }
  const snapNow = () => { const s = match.snapshot([]); return { ack: c.lastSeq, me: match.privateState(c.slot), p: s.players.find((p: Any) => p.s === c.slot), mt: match.mountSnapshots(), tick: match.tick }; };
  if (!veh) { const s = snapNow(); local.reconcile(s.p, s.ack, s.me, s.tick); if (local.nextSeq !== undefined) seq = 0; }
  // Counters (the first second, a spawn's settling, left out of the corrections).
  let made = 0, dropped = 0, maxQueue = 0, ticks = 0, queueSum = 0, droppedAt = 0;
  const errs: number[] = [];
  const pendingV: PlayerInput[] = [];
  const toHost: { at: number; inputs: PlayerInput[] }[] = [], toPage: { at: number; s: Any }[] = [];
  let far = 0, base = c.move.pos; const steer = (t: number) => (Math.floor(t / 1000) % 8 < 3 ? 0 : Math.floor(t / 4000) % 2 ? 0.6 : -0.6);
  let stallAt = 4000, linkFreeAt = 0; let wakeAt = 0, next = 0, frameAt = 0, last = 0, acc = 0, nextHitch = o.hitchEvery ?? Infinity, clock = 0;
  const end = secs * 1000;
  const deliver = (at: number) => { while (toHost.length && toHost[0]!.at <= at) { const m = toHost.shift()!; const l = c.queue.length ? c.queue.at(-1).seq : c.lastSeq, before = c.queue.length + m.inputs.filter((i) => i.seq > l).length; match.queueInputs(c.slot, m.inputs); const d = before - c.queue.length; if (d) droppedAt++; dropped += d; maxQueue = Math.max(maxQueue, before); } };
  while (clock < end) {
    if (frameAt <= wakeAt) {
      clock = frameAt;
      // One correction a drawn frame: however many snapshots waited for it, the player sees their sum.
      const pos = () => (veh ? veh.state.pos : local.state.pos), b = { ...pos() }; let any = false;
      while (toPage.length && toPage[0]!.at <= clock) {
        const { s } = toPage.shift()!; any = true;
        if (veh) { ms.apply(s.mt, s.tick); while (pendingV.length && pendingV[0]!.seq <= s.ack) pendingV.shift(); veh.reconcile(s.me.vp, pendingV); } else local.reconcile(s.p, s.ack, s.me, s.tick);
      }
      if (any && clock > 1000) { const a = pos(); errs.push(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); }
      acc += Math.min(0.25, (clock - last) / 1000); last = clock;
      const out: PlayerInput[] = [];
      while (acc >= 1 / 60) {
        acc -= 1 / 60; made++;
        if (veh) { const i = mk({ forward: 1, right: steer(clock) }); veh.step(i); pendingV.push(i); out.push(i); }
        else out.push(local.tick({ forward: 1, right: 0, buttons: BUTTON_SPRINT }, clock / 2500, 0, c.current, match.tick).input);
      }
      if (veh) veh.fade(1 / o.fps);
      if (out.length) toHost.push({ at: Math.max(clock, linkFreeAt) + oneWay, inputs: out });
      frameAt += 1000 / o.fps;
      if (clock >= stallAt) { stallAt += 4000; if (o.pageHitchMs) frameAt = clock + o.pageHitchMs; if (o.linkStallMs) linkFreeAt = clock + o.linkStallMs; }
    } else {
      clock = wakeAt; deliver(clock);
      const now = clock; let t = clock, n = 0;
      for (; now >= next && n < 4; n++) {
        queueSum += c.queue.length; match.step(); ticks++; far = Math.max(far, c.move.velY < -5 ? 999 : 0); c.health = 100; if (host) host.health = host.def.health;
        t += o.costMs; if (t >= nextHitch) { t += o.hitchMs!; nextHitch += o.hitchEvery!; }
        if (match.tick % SNAPSHOT_INTERVAL_TICKS === 0) toPage.push({ at: t + oneWay, s: snapNow() });
        next += tickMs;
      }
      if (now - next > tickMs) next = now;
      wakeAt = Math.max(t + 0.1, next);
    }
  }
  const big = errs.filter((e) => e > 0.01).sort((a, b) => a - b), q = (p: number) => +(big[Math.min(big.length - 1, Math.floor(big.length * p))] ?? 0).toFixed(2);
  void base; if (far) throw new Error('fell off');
  return { ...o, tps: +(ticks / secs).toFixed(1), droppedPct: +((100 * dropped) / made).toFixed(1), dropsPerMin: Math.round((droppedAt * 60) / secs), maxQueue, meanQueueMs: Math.round(((queueSum / ticks) * 1000) / 60), corrections: big.length, perMin: Math.round((big.length * 60) / secs), p50: q(0.5), p95: q(0.95), max: q(1), over08: big.filter((e) => e > 0.8).length, over15: big.filter((e) => e > 1.5).length, over6: big.filter((e) => e > 6).length };
}

it('rates', { timeout: 1200000 }, () => {
  const out: Any[] = [];
  const say = (r: Any) => { out.push(r); console.log(Object.entries(r).map(([k, v]) => `${k} ${v}`).join(' ')); };
  for (const how of ['drive', 'foot'] as const) for (const who of ['host', 'guest'] as const) {
    for (const tps of [60, 50, 40, 35, 32, 30, 28, 25, 20, 15, 10, 6]) say(run({ how, who, fps: 60, costMs: tps === 60 ? 4 : 1000 / tps }));
  }
  for (const fps of [30, 15, 6, 3]) for (const how of ['drive', 'foot'] as const) say(run({ how, who: 'host', fps, costMs: 4 }));
  for (const who of ['host', 'guest'] as const) for (const hitchMs of [250, 400, 500, 600, 800, 1200]) for (const how of ['drive', 'foot'] as const) say(run({ how, who, fps: 60, costMs: 4, hitchMs, hitchEvery: 4000 }));
  for (const ms of [100, 200, 250, 300, 400, 500, 700, 1000]) for (const how of ['drive', 'foot'] as const) say(run({ how, who: 'host', fps: 60, costMs: 4, pageHitchMs: ms }));
  for (const ms of [100, 200, 250, 300, 400, 500, 700, 1000]) for (const how of ['drive', 'foot'] as const) say(run({ how, who: 'guest', fps: 60, costMs: 4, linkStallMs: ms }));
  for (const fps of [5, 4, 2.5, 2]) say(run({ how: 'drive', who: 'host', fps, costMs: 4 }));
  if (process.env.VP_OUT) writeFileSync(process.env.VP_OUT, JSON.stringify(out, null, 1));
});
