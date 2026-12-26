import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUTTON_CROUCH, BUTTON_JUMP, BUTTON_SPRINT, PhysicsWorld, initPhysics, loadMap, mapLadders, type MapEntity, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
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
  local.ladders = mapLadders(map.entities);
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
    it(`M5: up a ladder, down it and off along its wall, at ${Math.round((latencyTicks * 2000) / 60)} ms round trip`, () => {
      // A wall across the yard at z 14 with a 4 m ladder on it at x 16, facing the spawn.
      const s = setup([
        { id: 'wall', kind: 'block', position: [16, 0, 14.5], size: [12, 6, 1], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 } as MapEntity,
        { id: 'ladder', kind: 'ladder', position: [16, 0, 14], yaw: Math.PI, height: 4, width: 0.9 } as MapEntity,
      ]);
      let top = 0;
      let climbed = 0;
      let after = 0;
      // Walk in and climb 2.5 s, back down 2 s (to the ground at its foot), then along the wall 1.5 s.
      play(s, latencyTicks, 510, (t) => (t < 270 ? { forward: 1, buttons: 0 } : t < 420 ? { forward: -1, buttons: 0 } : { forward: 1, buttons: 0, yaw: Math.PI / 2 }), (t) => {
        top = Math.max(top, s.me.move.pos.y);
        if (s.me.move.climb) climbed++;
        if (t >= 430) after = Math.max(after, s.me.move.pos.y);
      });
      expect(top).toBeGreaterThan(2.5);
      expect(climbed).toBeGreaterThan(150);
      expect(after).toBeLessThan(0.1);
      expect(s.me.move.pos.x).toBeGreaterThan(19);
      expect(Math.hypot(s.local.state.pos.x - s.me.move.pos.x, s.local.state.pos.z - s.me.move.pos.z)).toBeLessThan(1.5);
      expect(s.local.corrections).toBe(0);
      s.match.destroy();
    });

    it(`a ladder whose foot is 0.6 m over the ground: up it from the ground, down to the ground and off along its wall, at ${Math.round((latencyTicks * 2000) / 60)} ms round trip`, () => {
      const s = setup([
        { id: 'wall', kind: 'block', position: [16, 0, 14.5], size: [12, 6, 1], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 } as MapEntity,
        { id: 'ladder', kind: 'ladder', position: [16, 0.6, 14], yaw: Math.PI, height: 4, width: 0.9 } as MapEntity,
      ]);
      let top = 0;
      let after = 0;
      play(s, latencyTicks, 510, (t) => (t < 270 ? { forward: 1, buttons: 0 } : t < 420 ? { forward: -1, buttons: 0 } : { forward: 1, buttons: 0, yaw: Math.PI / 2 }), (t) => {
        top = Math.max(top, s.me.move.pos.y);
        if (t >= 430) after = Math.max(after, s.me.move.pos.y);
      });
      expect(top).toBeGreaterThan(2.5);
      expect(after).toBeLessThan(0.1);
      expect(s.me.move.pos.x).toBeGreaterThan(19);
      expect(s.local.corrections).toBe(0);
      s.match.destroy();
    });

    it(`M6: a mantle with jump held, a jump in the grace off its far edge and taps just before landing, at ${Math.round((latencyTicks * 2000) / 60)} ms round trip`, () => {
      // A 1.6 m ledge across the way, 4 m deep (z 11 to 15).
      const s = setup([{ id: 'ledge', kind: 'block', position: [16, 0, 13], size: [8, 1.6, 4], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 } as MapEntity]);
      const seen = { mh: 0, coy: 0, jb: 0 };
      let top = 0;
      let hops = 0;
      let wasGrounded = true;
      let graceJumps = 0;
      let taps = 0;
      play(
        s,
        latencyTicks,
        420,
        () => {
          // (Decided from the page's own predicted state, as a player's hands are.)
          const st = s.local.state;
          let buttons = 0;
          // Up the ledge with jump held until well on top.
          if (st.pos.z < 12.5) buttons = BUTTON_JUMP;
          // Off its far edge (the body rounds the lip and leaves it about 1.2 m up): jump 3 ticks into the air.
          else if (!st.grounded && st.coy === 3 && st.pos.y > 1) {
            buttons = BUTTON_JUMP;
            graceJumps++;
          }
          // Coming down past it: a tap a few ticks before each landing (three of them).
          else if (!st.grounded && st.velY < -3 && st.pos.y < 0.45 && st.pos.z > 15 && !st.jb && taps < 3) {
            buttons = BUTTON_JUMP;
            taps++;
          }
          return { forward: 1, buttons };
        },
        () => {
          const m = s.me.move;
          if (m.mh) seen.mh++;
          if (m.coy) seen.coy++;
          if (m.jb) seen.jb++;
          top = Math.max(top, m.pos.y);
          if (wasGrounded && !m.grounded && m.velY > 3 && m.pos.z > 15) hops++;
          wasGrounded = m.grounded;
        },
      );
      // The host did all of it: held through the mantle, jumped in the grace (a jump's height over the ledge), and
      // hopped on each buffered tap.
      expect(seen.mh).toBeGreaterThan(10);
      expect(graceJumps).toBe(1);
      expect(top).toBeGreaterThan(2.2);
      expect(taps).toBe(3);
      expect(hops).toBe(3);
      expect(seen.coy).toBeGreaterThan(0);
      expect(seen.jb).toBeGreaterThan(0);
      expect(s.local.corrections).toBe(0);
      s.match.destroy();
    });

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
