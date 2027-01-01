// Your own capsule in the page's collision world is on, in a group nothing meets (PhysicsWorld.createPlayerCollider
// `standing`): off, as it was and as the match keeps its own, every update of the world after it moved took it out anew,
// 0.7 ms on St. Jasper's (docs/coordination/2026-12-29-messages). It must be there for the move alone.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, buildMapGeometry, emptyInput, environmentShapes, initPhysics, loadMap, mapTerrainMesh, stepMovement, type MapDocument, type MoveState, type Vec3 } from '@tiletrigger/shared';
import { LocalPlayer } from '../src/game/prediction.ts';
import { SeatPlayer } from '../src/game/seatPlayer.ts';

beforeAll(() => initPhysics());

const map = (id: string): MapDocument => {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(id);
  return r.map;
};
const world = (m: MapDocument) => new PhysicsWorld(buildMapGeometry(m), mapTerrainMesh(m), environmentShapes(m));
const colliderOf = (l: LocalPlayer) => (l as unknown as { collider: ReturnType<PhysicsWorld['createPlayerCollider']> }).collider;

/** Where a body with this capsule stands after every tick of the same walk from `from`: turning, jumping, crouching, lying down, sprinting. */
function walk(physics: PhysicsWorld, standing: boolean, from: Vec3, seed: number, ticks: number): string[] {
  const body = physics.createPlayerCollider(standing);
  let state: MoveState = { pos: { ...from }, velY: 0, grounded: false };
  const out: string[] = [];
  for (let t = 0; t < ticks; t++) {
    const input = { ...emptyInput(t), forward: 1, right: Math.sin(t / 25 + seed), yaw: seed + Math.sin(t / 70) * 3, buttons: t % 53 === 0 ? 1 : t % 200 > 160 ? 2 : 0 };
    state = stepMovement(physics, body, state, input, 1);
    out.push(`${state.pos.x} ${state.pos.y} ${state.pos.z} ${state.grounded} ${state.stance ?? 0}`);
  }
  physics.removePlayerCollider(body);
  return out;
}

describe("your own capsule in the page's collision world", () => {
  it('moves over real maps as before, to the last digit', () => {
    for (const id of ['phase0_arena', 'st_johns', 'm4_outpost']) {
      const m = map(id);
      const physics = world(m);
      const starts = m.entities.filter((e) => e.kind === 'spawn').slice(0, 12);
      expect(starts.length).toBeGreaterThan(3);
      starts.forEach((e, i) => {
        const from = { x: e.position[0]!, y: e.position[1]! + 0.05, z: e.position[2]! };
        const was = walk(physics, false, from, i, 600);
        expect(new Set(was).size, `${id} ${i} goes somewhere`).toBeGreaterThan(100);
        expect(walk(physics, true, from, i, 600)).toEqual(was);
      });
      physics.free();
    }
  }, 120_000);

  it('no ray, sweep, overlap or other body finds it; a lift and a door go through it as before', () => {
    const answers = (add: boolean) => {
      const m = map('phase0_arena');
      const physics = world(m);
      const at = { x: 0, y: 30, z: 0 };
      const local = add ? new LocalPlayer(physics) : null;
      if (local) colliderOf(local).setTranslation(at);
      const block = physics.createBox({ x: 3, y: 30, z: 0 }, { x: 0.5, y: 0.5, z: 0.5 });
      const lift = physics.createBox({ x: 0, y: 27, z: 0 }, { x: 1, y: 0.2, z: 1 });
      const other = physics.createPlayerCollider(true);
      physics.commit();
      const out: unknown[] = [];
      const ask = () => {
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const from = { x: Math.cos(a) * 2, y: 30 + Math.sin(a * 3) * 0.5, z: Math.sin(a) * 2 };
          const len = Math.hypot(from.x, from.y - 30, from.z);
          const dir = { x: -from.x / len, y: (30 - from.y) / len, z: -from.z / len };
          const pick = (h: { dist: number } | null) => h && h.dist;
          out.push(pick(physics.raycastHit(from, dir, 6)), pick(physics.raycastHitFromInside(from, dir, 6)), pick(physics.raycastBoxes(from, dir, 6)), pick(physics.raycastNormal(from, dir, 6)), physics.raycastWorld(from, dir, 6), physics.lineOfSight(from, { x: -from.x, y: 30, z: -from.z }));
        }
        out.push(physics.boxClear(at, { x: 0.4, y: 0.4, z: 0.4 }));
        // (Another player's move past the same place, and what lies under it.)
        const moved = physics.moveCharacter(other, { x: -2, y: 29.2, z: 0 }, { x: 4, y: 0, z: 0 });
        out.push(moved.feet.x, moved.feet.y, moved.feet.z, moved.grounded);
      };
      ask();
      // The lift comes up through it, the block goes into it.
      for (let i = 1; i <= 20; i++) {
        physics.moveBox(lift, { x: 0, y: 27 + i * 0.15, z: 0 });
        physics.setBoxPose(block, { x: 3 - i * 0.15, y: 30, z: 0 }, i * 0.1);
        physics.commit();
        if (i % 5 === 0) ask();
      }
      if (local) {
        // Nothing touches it, and nothing has pushed it.
        const c = colliderOf(local);
        let pairs = 0;
        physics.world.contactPairsWith(c, () => pairs++);
        physics.world.intersectionPairsWith(c, () => pairs++);
        expect(pairs).toBe(0);
        expect([c.translation().x, c.translation().y, c.translation().z]).toEqual([0, 30, 0]);
      }
      physics.free();
      return out;
    };
    expect(answers(true)).toEqual(answers(false));
  });

  it('a player on this screen who leaves takes theirs along; joining again adds one', () => {
    const physics = world(map('phase0_arena'));
    const count = () => physics.world.colliders.len();
    const first = new LocalPlayer(physics);
    const alone = count();
    const hud = new Proxy({}, { get: () => () => undefined, set: () => true });
    const made = () => new LocalPlayer(physics);
    // (The seat as the session keeps it: `seated` gives it a place, or takes it back.)
    const seat = { seat: { slot: -1, local: null as LocalPlayer | null, hud }, host: { makeLocal: made, nameNpcs() {} }, states: new Map(), bodies: new Map() };
    const seated = (slot: number) => {
      try {
        SeatPlayer.prototype.seated.call(seat as unknown as SeatPlayer, slot, null, '', '');
      } catch {
        // (The rest of the seat isn't here: its local player comes first.)
      }
    };
    for (let i = 0; i < 3; i++) {
      seated(4 + i);
      expect(seat.seat.local).not.toBeNull();
      expect(count()).toBe(alone + 1);
      seated(9);
      expect(count(), 'another place, the one before let go').toBe(alone + 1);
      seated(-1);
      expect(count()).toBe(alone);
    }
    // The first player's own is still theirs to move.
    expect(colliderOf(first).isValid()).toBe(true);
    physics.commit();
    physics.free();
  });
});
