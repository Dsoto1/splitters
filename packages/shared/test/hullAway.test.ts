// A driven vehicle's hull body waits far under the level between its steps instead of being switched off and on
// (PhysicsWorld.hullAway): switched off, the next step of the world cost as if every shape in it were new
// (docs/coordination/2026-12-29-hull-away). It drives as it did, and the same step from the same place ends the same.
// Two steps in one tick, both touching something, remembered the first's contacts when it was only switched off and on:
// a rounding (a thousandth of a millimetre) that a wheel on an edge makes a metre of. So the drive is compared with the
// old way made to forget as well.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_USE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, initPhysics, loadMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import type { ChassisBody, ChassisPose } from '../src/sim/physics.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface World {
  hullAway(c: ChassisBody): void;
  hullReady(c: ChassisBody): void;
  solveChassis: PhysicsWorld['solveChassis'];
}
const proto = PhysicsWorld.prototype as unknown as World;
const built = { away: proto.hullAway, ready: proto.hullReady, solve: proto.solveChassis };
/** As it was: off between its steps; `forget`: with a step of the world before each, so it remembers no contact. */
function today(forget = false): void {
  proto.hullAway = (c) => c.body.setEnabled(false);
  proto.hullReady = function (this: World, c) {
    if (forget) {
      (this as unknown as { dirty: boolean }).dirty = true;
      (this as unknown as PhysicsWorld).commit();
    }
    c.body.setEnabled(true);
  };
}
afterEach(() => {
  proto.hullAway = built.away;
  proto.hullReady = built.ready;
  proto.solveChassis = built.solve;
});

const block = (id: string, x: number, z: number, size: [number, number, number], pitch = 0): MapEntity =>
  ({ id, kind: 'block', position: [x, 0, z], yaw: Math.PI / 2, size, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...(pitch ? { pitch } : {}) }) as MapEntity;
const buggy = (id: string, x: number, z: number): MapEntity => ({ id, kind: 'mount', position: [x, 0, z], model: 'troop_buggy', yaw: Math.PI / 2, faction: null, respawnSeconds: null }) as MapEntity;

/** A yard with a ramp, a kerb under the left wheels, a second buggy in the way and a wall at the end. */
function course(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 9; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push(buggy('bug_1', 8, 16), block('ramp', 26, 16, [6, 0.4, 7], 0.3), block('kerb', 40, 14.6, [1.6, 0.4, 5], 0.45), buggy('bug_2', 52, 17), block('wall', 64, 16, [16, 3, 1]));
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

interface Mount {
  alive: boolean;
  wreckUntil: number;
  def: { half: [number, number, number] };
  pos: { x: number; y: number; z: number };
  yaw: number;
  chassisBody?: ChassisBody;
  rigid?: { vel: { x: number; y: number; z: number }; q: { x: number; y: number; z: number; w: number } };
}

/** Somebody gets in and drives the length of it: where both vehicles are after every tick. */
function drive(each?: (m: Mount[]) => void): number[][] {
  const match = new Match(course(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 3);
  const me = match.addHuman('me')!;
  const mounts = (match as unknown as { mounts: Mount[] }).mounts;
  const rows: number[][] = [];
  let seq = 0;
  match.step();
  me.move = { pos: { x: 8, y: 0, z: 13.6 }, velY: 0, grounded: true };
  for (let t = 0; t < 420; t++) {
    const go = t > 10 && t < 330;
    match.queueInputs(me.slot, [{ seq: ++seq, forward: go ? 1 : t >= 330 ? -1 : 0, right: go ? Math.sin(t / 30) * 0.15 : 0, yaw: me.yaw, pitch: 0, buttons: t === 2 ? BUTTON_USE : 0 }]);
    match.step();
    rows.push(mounts.flatMap((m) => [m.pos.x, m.pos.y, m.pos.z, m.yaw, m.rigid!.q.x, m.rigid!.q.w]));
    each?.(mounts);
  }
  match.destroy();
  return rows;
}

describe("a driven vehicle's hull between its steps", () => {
  it('drives, jumps, bumps and strikes as it did when it was switched off', () => {
    today();
    const kept = drive();
    today(true);
    const was = drive();
    proto.hullAway = built.away;
    proto.hullReady = built.ready;
    const is = drive();
    // Up to the ramp's edge, the first tick with two touching steps: to the last bit.
    expect(is.slice(0, 150)).toEqual(kept.slice(0, 150));
    // The whole drive, over the edge and into the wall: within 2 cm (the solver takes the contacts in another order).
    expect(Math.max(...is.flatMap((r, t) => r.map((x, i) => Math.abs(x - was[t]![i]!))))).toBeLessThan(0.02);
    const xs = is.map((r) => r[0]!);
    expect(Math.max(...xs)).toBeGreaterThan(45);
    expect(Math.max(...is.map((r) => r[1]!))).toBeGreaterThan(0.4);
  });

  it('is on, still, and far under the level, where nothing meets it', () => {
    let seen = 0;
    drive((mounts) => {
      for (const m of mounts) {
        const b = m.chassisBody!.body;
        expect(b.isEnabled()).toBe(true);
        expect(b.translation().y).toBeLessThan(-900);
        expect(b.linvel()).toEqual({ x: 0, y: 0, z: 0 });
        seen++;
      }
    });
    expect(seen).toBe(840);
  });

  it("the same step again, straight after it, ends the same (a driver's page plays several in a row)", () => {
    const copy = (p: ChassisPose): ChassisPose => ({ pos: { ...p.pos }, q: { ...p.q }, vel: { ...p.vel }, spin: { ...p.spin } });
    let steps = 0;
    let touching = 0;
    proto.solveChassis = function (this: PhysicsWorld, c, own, pose, dt) {
      const from = copy(pose);
      const out = built.solve.call(this, c, own, pose, dt);
      steps++;
      if (out.touching) touching++;
      for (let i = 0; i < 2; i++) {
        const again = copy(from);
        expect(built.solve.call(this, c, own, again, dt)).toEqual(out);
        expect(copy(again), `step ${steps}`).toEqual(copy(pose));
      }
      return out;
    };
    drive();
    expect(steps).toBeGreaterThan(200);
    expect(touching).toBeGreaterThan(5);
  });

  it('two parked wall to wall, one blown up and set up again: no step of the world for either, neither pushed', () => {
    const near = course();
    near.entities = near.entities.filter((e) => e.kind !== 'mount' && !['ramp', 'kerb', 'wall'].includes(e.id));
    const half = 1.17;
    near.entities.push({ ...buggy('bug_1', 20, 16 - half), respawnSeconds: 2 } as MapEntity, { ...buggy('bug_2', 20, 16 + half), respawnSeconds: 2 } as MapEntity);
    const match = new Match(near, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 3);
    const inside = match as unknown as { mounts: Mount[]; damageMount(m: Mount, n: number, by: null): void };
    const [a, b] = inside.mounts as [Mount, Mount];
    const commit = PhysicsWorld.prototype.commit;
    let steps = 0;
    PhysicsWorld.prototype.commit = function (this: PhysicsWorld) {
      if ((this as unknown as { dirty: boolean }).dirty) steps++;
      commit.call(this);
    };
    try {
      const at = (m: Mount) => [m.pos.x, m.pos.y, m.pos.z, m.yaw];
      const hull = (m: Mount) => {
        const t = m.chassisBody!.body.translation();
        return [m.chassisBody!.body.isEnabled(), t.x, t.y, t.z];
      };
      const wait = (ticks: number) => {
        steps = 0;
        for (let i = 0; i < ticks; i++) match.step();
      };
      wait(120);
      const stood = [at(a), at(b)];
      const hulls = [hull(a), hull(b)];
      // They do stand side by side: their boxes are less than 5 cm apart, and don't overlap.
      expect(Math.abs(b.pos.z - a.pos.z) - 2 * a.def.half[0]).toBeGreaterThanOrEqual(-1e-3);
      expect(Math.abs(b.pos.z - a.pos.z) - 2 * a.def.half[0]).toBeLessThan(0.05);
      wait(300);
      expect(steps).toBe(0);
      expect([at(a), at(b)]).toEqual(stood);
      expect([hull(a), hull(b)]).toEqual(hulls);
      // One goes up, its wreck goes, and it is back where it was placed.
      inside.damageMount(a, 1e6, null);
      expect(a.alive).toBe(false);
      for (let i = 0; i < 3000 && !a.alive; i++) match.step();
      expect(a.alive).toBe(true);
      wait(120);
      wait(300);
      expect(steps).toBe(0);
      const back = [at(a), at(b)];
      for (const k of [0, 1]) for (const i of [0, 1, 2, 3]) expect(Math.abs(back[k]![i]! - stood[k]![i]!), `vehicle ${k}, ${i}`).toBeLessThan(k ? 0.05 : 0.02);
      expect(a.rigid!.vel).toEqual({ x: 0, y: 0, z: 0 });
    } finally {
      PhysicsWorld.prototype.commit = commit;
      match.destroy();
    }
  });
});
