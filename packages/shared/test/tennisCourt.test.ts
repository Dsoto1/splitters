// The Tennis Court Fence and Net (kit.fence.tennis_court, tools/content/kit/court.mjs): one piece is a whole court's
// fence, its two gateways and its net. Nobody of any size gets through the mesh or over it, not even from the net's top
// (it collides as posts and upright bars: a body in the air stands on a level rail from 0.2 m below it, and so went up
// from rung to rung), everybody walks through the gateways and jumps the net, and sight and most rounds go through.
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, PhysicsWorld, buildMapGeometry, emptyInput, getProp, initPhysics, propBoxes, propMaterial, stepMovement, type BodySize, type MapDocument, type MapEntity, type MoveState, type Vec3 } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/nav/index.ts';
import { makeMap } from './helpers.ts';

const ID = 'kit.fence.tennis_court';
/** Half the fence, across and along, and the middle of its gateways (the one on +x is at +z, the other opposite). */
const [X, Z, GATE] = [8.2, 14.6, 10.26];
const [SPRINT, JUMP] = [128, 1];
const SIZES: BodySize[] = ['small', 'standard', 'large'];

/** A paved yard, 56 m square, with the court in its middle. */
function court(): MapDocument {
  const tiles = [];
  for (let x = -3; x < 4; x++) for (let y = -3; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles as never, [[-20, 0, -20], [20, 0, 20]]);
  return { ...map, entities: [...map.entities, { id: 'court', kind: 'prop', model: ID, position: [0, 0, 0], yaw: 0, scale: 1, solid: true, tint: null } as unknown as MapEntity] };
}

let physics: PhysicsWorld;
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
  physics = new PhysicsWorld(buildMapGeometry(court()), null);
});

/** Every place a body is at on its way from `a` to `b` (x, z), for `seconds` or until it is there; `jump(place, tick)`: whether jump is down. */
function run(size: BodySize, a: readonly [number, number], b: readonly [number, number], seconds: number, jump: (at: Vec3, tick: number) => boolean = () => false, up = 0.02): Vec3[] {
  const collider = physics.createPlayerCollider();
  const { scale, speed } = BODY_SIZES[size];
  let s: MoveState = { pos: { x: a[0], y: up, z: a[1] }, velY: 0, grounded: true };
  const way: Vec3[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    const yaw = Math.atan2(b[0] - s.pos.x, b[1] - s.pos.z);
    s = stepMovement(physics, collider, s, { ...emptyInput(t), forward: 1, yaw, buttons: SPRINT | (jump(s.pos, t) ? JUMP : 0) }, speed, undefined, 1, { scale });
    way.push({ ...s.pos });
    if (Math.hypot(s.pos.x - b[0], s.pos.z - b[1]) < 0.25) break;
  }
  physics.removeCollider(collider);
  return way;
}
const inside = (p: Vec3) => Math.abs(p.x) < X && Math.abs(p.z) < Z;
const arrives = (way: Vec3[], b: readonly [number, number]) => Math.hypot(way.at(-1)!.x - b[0], way.at(-1)!.z - b[1]) < 0.25;

describe('the tennis court', () => {
  it('nobody gets through its fence or over it, from outside or from inside, however they jump', () => {
    const over: string[] = [];
    for (const size of SIZES)
      for (const jump of [() => false, (_: Vec3, t: number) => t % 30 < 4])
        for (const side of [1, -1]) {
          const lines: [string, [number, number], [number, number]][] = [];
          for (const x of [-7.2, -3.3, 0.1, 4.9, 7.2]) lines.push([`end ${side} at ${x}`, [x, side * (Z + 2)], [x, side * (Z - 2)]]);
          // (Clear of the gateway, 8.96 to 11.56 along its side; against its open leaves and past them.)
          for (const z of [13.3, 8.2, 7.4, 3, -1.4, -9, -14]) lines.push([`side ${side} at ${z}`, [side * (X + 2), side * z], [side * (X - 2), side * z]]);
          for (const [where, a, b] of lines)
            for (const [from, to] of [[a, b], [b, a]] as const) {
              const way = run(size, from, to, 2.5, jump);
              if (way.some((p) => inside(p) !== inside({ x: from[0], y: 0, z: from[1] }))) over.push(`${size}, ${where}, from ${from === a ? 'outside' : 'inside'}`);
            }
        }
    expect(over).toEqual([]);
  }, 60_000);

  it('nobody gets over it from the top of the net either, the highest thing to stand on beside it', () => {
    const over: string[] = [];
    for (const size of SIZES)
      for (const x of [-5.8, -4, 0, 3, 5.5])
        // At a side's middle and beside its posts, and at both ends of the court.
        for (const to of [[10.4, 0], [10.4, 0.6], [10.4, -2.4], [-10.4, 0], [-10.4, 1.7], [2, 17], [-3, -17]] as const) {
          const way = run(size, [x, 0], to, 3, (_, t) => t % 9 < 4, 1.1);
          expect(Math.max(...way.map((p) => p.y))).toBeGreaterThan(1.9); // (it did jump from up there)
          if (way.some((p) => !inside(p))) over.push(`${size} from ${x} towards ${to}`);
        }
    expect(over).toEqual([]);
  });

  it('everybody walks through both gateways, in and out, along either post', () => {
    for (const size of SIZES)
      for (const side of [1, -1])
        for (const dir of [1, -1])
          for (const aside of [-1, 0, 1]) {
            const z = side * GATE + aside * (1.3 - 0.4 * BODY_SIZES[size].scale - 0.03);
            const to = [side * (X - dir * 2), z] as const;
            expect(arrives(run(size, [side * (X + dir * 2), z], to, 4), to), `${size}, side ${side}, ${dir > 0 ? 'in' : 'out'}, ${aside}`).toBe(true);
          }
  });

  it('the net stops a runner, a jump clears it, and there is room round its ends', () => {
    for (const size of SIZES)
      for (const dir of [1, -1]) {
        for (const x of [-5.4, -2.5, 0, 4]) {
          const to = [x, dir * 3] as const;
          expect(arrives(run(size, [x, -dir * 3], to, 3), to), `${size} at ${x}`).toBe(false);
          expect(arrives(run(size, [x, -dir * 3], to, 4, (p) => Math.abs(p.z) < 0.95), to), `${size} at ${x}, jumping`).toBe(true);
        }
        const past = [7.3, dir * 3] as const;
        expect(arrives(run(size, [7.3, -dir * 3], past, 3), past), `${size} past its end`).toBe(true);
      }
  });

  it('bots pass the net round its ends too, and get in and out by the gateways', () => {
    // (They keep 0.8 m from everything: with the net's posts 1.7 m from the fence they went out by one gateway, round
    // the whole court and in by the other, 70 m to somebody 5 m away.)
    for (const yaw of [0, 0.3, 1.1, Math.PI / 2]) {
      const map = court();
      const piece = map.entities.at(-1)! as unknown as { yaw: number };
      piece.yaw = yaw;
      const boxes = [...buildMapGeometry(map), ...propBoxes(map)];
      const nav = NavWorld.build(boxes, null);
      const at = (x: number, z: number): Vec3 => ({ x: x * Math.cos(yaw) + z * Math.sin(yaw), y: 0.02, z: -x * Math.sin(yaw) + z * Math.cos(yaw) });
      const length = (a: Vec3, b: Vec3) => {
        const way = nav.findPath(a, b);
        if (!way) return Infinity;
        return way.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - way[i]!.x, p.z - way[i]!.z), 0);
      };
      for (const side of [1, -1]) {
        expect(length(at(side * 4, 2.5), at(side * 4, -2.5)), `round the net, turned ${yaw}`).toBeLessThan(14);
        expect(length(at(side * (X + 2.5), side * GATE), at(side * (X - 2.5), side * GATE)), `by the gateway, turned ${yaw}`).toBeLessThan(6);
      }
    }
  });

  it('one sees through all of it, and most rounds go through', () => {
    const boxes = propBoxes(court());
    expect(boxes.every((b) => b.lattice)).toBe(true);
    // Posts, rails and bars: nothing in it is a wall.
    for (const b of getProp(ID)!.boxes!) expect([b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((p, q) => p - q)[1]!).toBeLessThan(0.081);
    let hit = 0;
    const n = 600;
    for (let i = 0; i < n; i++) {
      // From round the court to somebody inside, chest high.
      const turn = (i / n) * Math.PI * 2;
      const a = { x: Math.cos(turn) * 22, y: 1.6, z: Math.sin(turn) * 26 };
      const b = { x: ((i * 7) % 13) - 6, y: 0.5 + ((i * 11) % 13) / 10, z: ((i * 5) % 23) - 11 };
      expect(physics.lineOfSight(a, b)).toBe(true);
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (physics.raycastHit(a, { x: (b.x - a.x) / len, y: (b.y - a.y) / len, z: (b.z - a.z) / len }, len)) hit++;
    }
    expect(hit / n).toBeLessThan(0.25);
    // What a bar stops is what sheet metal stops.
    expect(propMaterial(ID)).toBe('thin_metal');
  });
});
