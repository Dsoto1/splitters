import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUTTON_CROUCH, BUTTON_SPRINT, PhysicsWorld, initPhysics, loadMap, type MapEntity, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const arenaPath = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));

/** A match on an open yard (40 × 32 m, plus `entities`), one human at (16, 0, 6), and the page's prediction of them. */
function setup(entities: MapEntity[] = []) {
  const loaded = loadMap(readFileSync(arenaPath, 'utf8'));
  if (!loaded.ok) throw new Error('arena invalid');
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = { ...loaded.map, classicStructure: { ...loaded.map.classicStructure, tiles }, entities: [{ id: 'spawn_only', kind: 'spawn' as const, position: [16, 0, 6] as [number, number, number], yaw: 0, faction: null }, ...entities] };
  const match = new Match(map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  match.step();
  me.move = { ...me.move, pos: { x: 16, y: 0, z: 6 }, velY: 0 };
  match.step();
  local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, 0, match.privateState(me.slot));
  return { match, me, local };
}

/**
 * Plays `ticks` ticks of `input(t)` through the page's prediction and the host, `latencyTicks` each way, a snapshot
 * every other tick; `each` runs after every host tick.
 */
function play(s: ReturnType<typeof setup>, latencyTicks: number, ticks: number, input: (t: number) => { forward: number; right?: number; buttons: number; yaw?: number }, each?: (t: number) => void): void {
  const { match, me, local } = s;
  const toServer: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  for (let t = 0; t < ticks; t++) {
    const i = input(t);
    const { input: sent } = local.tick({ forward: i.forward, right: i.right ?? 0, buttons: i.buttons }, i.yaw ?? 0, 0, 0, 0);
    toServer.push({ at: t + latencyTicks, input: sent });
    while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
    match.step();
    each?.(t);
    if (t % 2 === 0) toClient.push({ at: t + latencyTicks, snap: match.playerSnapshots().find((p) => p.s === me.slot)!, ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (toClient.length && toClient[0]!.at <= t) {
      const { snap, ack, priv } = toClient.shift()!;
      local.reconcile(snap, ack, priv);
    }
  }
}

/**
 * The movement-feel fixes (core-feel review 2026-12-11, section 3) keep a little state the snapshot doesn't carry
 * (shared LOCAL_MOVE_FIELDS); the page keeps its own and puts it back at each snapshot, so nothing is corrected.
 */
describe('movement feel is predicted without corrections (no new wire fields)', () => {
  for (const latencyTicks of [3, 6, 9]) {
    it(`M2: a slide that ends up and sprinting, crouch still held, at ${Math.round((latencyTicks * 2000) / 60)} ms round trip`, () => {
      const s = setup();
      let slid = 0;
      let upTicks = 0;
      let crouchWalked = 0;
      // Up the yard: sprint 0.5 s, then sprint and crouch held for 2 s (a slide, then on at a sprint with crouch still down).
      play(s, latencyTicks, 150, (t) => ({ forward: 1, buttons: t < 30 ? BUTTON_SPRINT : BUTTON_SPRINT | BUTTON_CROUCH }), (t) => {
        if (s.me.move.slide) slid++;
        if (s.me.move.up) upTicks++;
        if (t > 30 + latencyTicks + 50 && s.me.move.stance === 1) crouchWalked++;
      });
      expect(slid).toBeGreaterThan(40);
      expect(upTicks).toBeGreaterThan(40);
      expect(crouchWalked).toBe(0);
      expect(s.local.state.stance).toBeUndefined();
      expect(s.local.state.up).toBe(true);
      expect(s.local.corrections).toBe(0);
      s.match.destroy();
    });
  }
});
