import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUTTON_FIRE, PhysicsWorld, initPhysics, loadMap, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { HALT_EASE_MS, LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const arenaPath = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));

/**
 * A graceful match end (owner, 2026-11-29: "when the game ends it seems to freeze and stutter specifically if im moving
 * or shooting when it ends… it lags movement but tugs us back in place"). The host takes no more input at the end; the
 * client, running and shooting with inputs in flight, stops predicting on the end signal (LocalPlayer.halt): it rests
 * where the host ended it, the step back eased (never a snap, never a tug back later), no shot predicted after it, and
 * the host acknowledges (drops) what comes in meanwhile, so nothing waits to move anyone at the next round.
 */
describe('a graceful match end', () => {
  it('stops prediction on the end signal and eases back to where the host ended you', () => {
    const loaded = loadMap(readFileSync(arenaPath, 'utf8'));
    if (!loaded.ok) throw new Error('arena invalid');
    const match = new Match(loaded.map, undefined, 5);
    const me = match.addHuman('me')!;
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    match.step();
    const sp = loaded.map.entities.find((e) => e.kind === 'spawn' && e.position[0] === 8 && e.position[2] === -2)!;
    me.move = { ...me.move, pos: { x: sp.position[0], y: sp.position[1], z: sp.position[2] }, velY: 0 };
    me.yaw = 'yaw' in sp ? sp.yaw : 0;
    match.rules.intermissionTicks = 60 * 30;
    match.step();
    local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, 0, match.privateState(me.slot));

    const latency = 8;
    const toServer: { at: number; input: PlayerInput }[] = [];
    const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined; phase: string }[] = [];
    const endAt = 24;
    let haltedAt = -1;
    let shotsAfter = 0;
    let lastSeq = 0;
    for (let t = 0; t < 360; t++) {
      if (t === endAt) match.endMatch();
      const yaw = me.yaw;
      // Running, the trigger held (the client zeroes its samples once it knows the match is over, as session.ts does).
      const sample = local.stopped ? { forward: 0, right: 0, buttons: 0 } : { forward: 1, right: 0, buttons: BUTTON_FIRE };
      const { input, shot } = local.tick(sample, yaw, 0, 0, 0);
      if (local.stopped && shot) shotsAfter++;
      lastSeq = input.seq;
      toServer.push({ at: t + latency, input });
      while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
      match.step();
      toClient.push({ at: t + latency, snap: match.playerSnapshots().find((p) => p.s === me.slot)!, ack: me.lastSeq, priv: match.privateState(me.slot), phase: match.phase });
      while (toClient.length && toClient[0]!.at <= t) {
        const d = toClient.shift()!;
        if (d.phase === 'intermission' && !local.stopped) {
          local.halt();
          haltedAt = t;
        }
        local.reconcile(d.snap, d.ack, d.priv);
        if (haltedAt === t) {
          // The step back starts from where prediction had you, and eases to the host's place over HALT_EASE_MS.
          const p0 = performance.now();
          const host = d.snap.p;
          const start = local.renderPos(1, p0);
          const end = local.renderPos(1, p0 + HALT_EASE_MS + 1);
          expect(Math.hypot(start.x - host[0], start.z - host[2])).toBeGreaterThan(0.2);
          expect(Math.hypot(end.x - host[0], end.z - host[2])).toBeLessThan(1e-6);
          const mid = local.renderPos(1, p0 + HALT_EASE_MS / 2);
          expect(Math.hypot(mid.x - host[0], mid.z - host[2])).toBeLessThan(Math.hypot(start.x - host[0], start.z - host[2]));
        }
      }
      if (haltedAt >= 0) {
        // Halted: at the host's place, tick after tick (no tug back later).
        expect(Math.hypot(local.state.pos.x - me.move.pos.x, local.state.pos.z - me.move.pos.z)).toBeLessThan(0.01);
      }
    }
    expect(haltedAt).toBeGreaterThanOrEqual(endAt + latency);
    expect(match.phase).toBe('intermission');
    expect(shotsAfter).toBe(0);
    // The host took what came in during the intermission and dropped it: acknowledged up to what arrived.
    expect(me.queue.length).toBe(0);
    expect(me.lastSeq).toBeGreaterThan(lastSeq - latency - 2);
    // Back in play: prediction runs again.
    local.resume();
    expect(local.stopped).toBe(false);
    match.destroy();
  });
});
