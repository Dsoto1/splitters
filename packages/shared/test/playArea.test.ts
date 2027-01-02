import { beforeAll, describe, expect, it } from 'vitest';
import { PlayAreaIndex, RingGrid, closedAreaBoxes, ringBounds, ringHolds, ringLid, ringProblems, ringWalls, type PlayRing } from '../src/map/playArea.ts';
import { boxBounds, boundaryBoxes, yawXZ, type WorldBox } from '../src/map/geometry.ts';
import { PhysicsWorld, initPhysics } from '../src/sim/physics.ts';
import { BUTTON_JUMP, BUTTON_SPRINT, stepMovement, type MoveState } from '../src/sim/movement.ts';
import { TICK_RATE } from '../src/sim/constants.ts';

beforeAll(async () => {
  await initPhysics();
});

const SQUARE: PlayRing = [[-10, -6], [10, -6], [10, 6], [-10, 6]];
/** An L with a slanting end. */
const ELL: PlayRing = [[0, 0], [30, 0], [34, 9], [12, 9], [12, 25], [0, 25]];
/** A star with narrow notches, five of them: the hardest corners. */
const STAR: PlayRing = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 7 : 22;
  return [r * Math.cos((i * Math.PI) / 5), r * Math.sin((i * Math.PI) / 5)] as const;
});
/** A notch 30 cm wide at its mouth, 8 m deep. */
const SLIT: PlayRing = [[0, 0], [20, 0], [20, 12], [10.3, 12], [10.15, 4], [10, 12], [0, 12]];
const RINGS = { SQUARE, ELL, STAR, SLIT, back: [...ELL].reverse() };

/** How far (x, z) is inside a box's footprint (negative: outside). */
function depth(b: WorldBox, x: number, z: number): number {
  const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
  const [lx, lz] = yawXZ(x - cx, z - cz, -(b.yaw ?? 0));
  return Math.min((b.max[0] - b.min[0]) / 2 - Math.abs(lx), (b.max[2] - b.min[2]) / 2 - Math.abs(lz));
}

describe('a ring drawn by hand', () => {
  it('is taken when its sides are long enough and never cross', () => {
    for (const r of Object.values(RINGS)) expect(ringProblems(r)).toEqual([]);
  });

  it('names the sides that cross, fold back or are too short', () => {
    expect(ringProblems([[0, 0], [10, 10], [10, 0], [0, 10]])).toEqual([{ why: 'crossing', side: 0, other: 2 }]);
    expect(ringProblems([[0, 0], [10, 0], [4, 0], [4, 10]])).toContainEqual({ why: 'crossing', side: 0, other: 1 });
    expect(ringProblems([[0, 0], [0.2, 0], [10, 10], [0, 10]])).toEqual([{ why: 'short', side: 0 }]);
    // (A corner on another side: a body's width of nothing between them.)
    expect(ringProblems([[0, 0], [10, 0], [10, 10], [5, 0], [0, 10]]).some((p) => p.why === 'crossing')).toBe(true);
    expect(ringProblems([[0, 0], [1, 0], [1, 1]])).toEqual([{ why: 'small' }]);
    expect(ringProblems([[0, 0], [1, 0]])).toEqual([{ why: 'points', count: 2 }]);
  });
});

describe('the walls along it', () => {
  it('stand where the rectangle’s do, for a rectangle', () => {
    const { min, max } = ringBounds(SQUARE);
    const old = boundaryBoxes({ min, max, style: 'invisible', height: 8 }, 0);
    const walls = ringWalls(SQUARE, 'out', -20, 60, '__bounds');
    expect(walls).toHaveLength(4);
    // The same inner faces: a place just past each side is in a wall of both, just before it in none.
    for (const [x, z] of [[10, 0], [-10, 0], [0, 6], [0, -6]] as const) {
      const [ux, uz] = [Math.sign(x), Math.sign(z)];
      for (const set of [old, walls]) {
        expect(set.some((b) => depth(b, x + ux * 0.5, z + uz * 0.5) > 0.4)).toBe(true);
        expect(set.some((b) => depth(b, x - ux * 0.01, z - uz * 0.01) > 0)).toBe(false);
      }
    }
    expect(boxBounds(walls[0]!).min[1]).toBe(-20);
  });

  for (const [name, ring] of Object.entries(RINGS)) {
    for (const side of ['out', 'in'] as const) {
      it(`${name}, ${side}: closed along every side, and on no ground of the other side`, () => {
        const walls = ringWalls(ring, side, 0, 3, 'x');
        for (let i = 0; i < ring.length; i++) {
          const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
          for (let u = 0.01; u < 1; u += 0.01) {
            // Just off the line on either hand: one is in a wall, the other isn't.
            const [x, z] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const [nx, nz] = [(-(b[1] - a[1]) / len) * 0.01, ((b[0] - a[0]) / len) * 0.01];
            for (const s of [1, -1]) {
              const [px, pz] = [x + nx * s, z + nz * s];
              const wanted = ringHolds(ring, px, pz) === (side === 'in');
              const got = walls.some((w) => depth(w, px, pz) > -1e-6);
              if (wanted) expect(got, `${name} side ${i} at ${u.toFixed(2)}`).toBe(true);
            }
          }
        }
        // Nowhere on the free side does a wall take room.
        const { min, max } = ringBounds(ring);
        for (let x = min[0] - 2; x <= max[0] + 2; x += 0.31) {
          for (let z = min[1] - 2; z <= max[1] + 2; z += 0.29) {
            if (ringHolds(ring, x, z) === (side === 'in')) continue;
            expect(Math.max(...walls.map((w) => depth(w, x, z))), `${name} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(0.051);
          }
        }
      });
    }
  }

  it('hold a body and a shot, in the game’s own physics', () => {
    for (const ring of [STAR, SLIT, ELL]) {
      const [x0, z0] = ring === STAR ? [0, 0] : ring === SLIT ? [5, 2] : [6, 6];
      const world = new PhysicsWorld([{ min: [-60, -1, -60], max: [60, 0, 60], kind: 'floor', sourceId: 'f' }, ...ringWalls(ring, 'out', -5, 20, 'x')]);
      for (let i = 0; i < 720; i++) {
        const a = (i * Math.PI) / 360;
        expect(world.moveRay({ x: x0, y: 1, z: z0 }, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 50), `at ${i / 2} degrees`).not.toBeNull();
      }
      const grid = new RingGrid(ring);
      let met = 0;
      for (let i = 0; i < 24; i++) {
        const body = world.createPlayerCollider();
        let state: MoveState = { pos: { x: x0, y: 0.05, z: z0 }, velY: 0, grounded: true };
        let leant = false;
        // Sprinting and jumping into a side for five seconds, turning a little: along it, into its corners.
        for (let t = 0; t < 5 * TICK_RATE; t++) {
          state = stepMovement(world, body, state, { seq: t, forward: 1, right: 0, yaw: (i * Math.PI) / 12 + t / 400, pitch: 0, buttons: BUTTON_SPRINT | (t % 50 < 5 ? BUTTON_JUMP : 0) }, 1, 1 / TICK_RATE);
          expect(grid.inside(state.pos.x, state.pos.z), `way ${i}, tick ${t}: ${state.pos.x}, ${state.pos.z}`).toBe(true);
          if (!grid.inside(state.pos.x, state.pos.z, -0.5)) leant = true;
        }
        if (leant) met++;
        world.removePlayerCollider(body);
      }
      // (They did get to the sides.)
      expect(met).toBeGreaterThan(20);
      world.free();
    }
  });
});

describe('a closed area', () => {
  it('a rectangle’s lid is one box, turned or not', () => {
    expect(ringLid(SQUARE, 2.8, 3, 'x')).toHaveLength(1);
    const askew = SQUARE.map(([x, z]) => yawXZ(x, z, 0.4));
    const lid = ringLid(askew, 2.8, 3, 'x');
    expect(lid).toHaveLength(1);
    expect(depth(lid[0]!, 0, 0)).toBeCloseTo(6, 3);
  });

  it('lets nobody down into it from above, and keeps within its line', () => {
    for (const ring of [ELL, STAR, SLIT]) {
      const boxes = closedAreaBoxes({ points: ring, from: 2, to: 5 }, 'x');
      const top = boxes.filter((b) => b.max[1] === 5);
      const { min, max } = ringBounds(ring);
      let held = 0;
      for (let x = min[0] - 1; x <= max[0] + 1; x += 0.37) {
        for (let z = min[1] - 1; z <= max[1] + 1; z += 0.33) {
          const d = Math.max(...top.map((b) => depth(b, x, z)));
          if (ringHolds(ring, x, z)) {
            held++;
            // (Less than a body's half width from a box, everywhere.)
            expect(d, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBeGreaterThan(-0.3);
          } else expect(d).toBeLessThan(0.051);
        }
      }
      expect(held).toBeGreaterThan(100);
      for (const b of boxes) expect(b.min[1] >= 2 && b.max[1] <= 5).toBe(true);
    }
  });

  it('that begins in the air lets a body fall past it, holding on with jump or not', () => {
    for (const ring of [SQUARE, SQUARE.map(([x, z]) => yawXZ(x, z, 0.4)), ELL, STAR]) {
      const world = new PhysicsWorld([{ min: [-60, -1, -60], max: [60, 0, 60], kind: 'floor', sourceId: 'f' }, ...closedAreaBoxes({ points: ring, from: 7, to: 12 }, 'x')]);
      const n = ring.length;
      let fell = 0;
      for (let i = 0; i < n * 4; i++) {
        // Against each side at two places, half a metre off it, turned straight to it.
        const [a, b] = [ring[i >> 2]!, ring[((i >> 2) + 1) % n]!];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const at = i & 1 ? 0.3 : 0.6;
        let [ox, oz] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
        const [mx, mz] = [a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at];
        if (ringHolds(ring, mx + ox * 0.01, mz + oz * 0.01)) [ox, oz] = [-ox, -oz];
        const body = world.createPlayerCollider();
        let state: MoveState = { pos: { x: mx + ox * 0.5, y: 8.7, z: mz + oz * 0.5 }, velY: 0, grounded: false };
        for (let t = 0; t < 2 * TICK_RATE; t++) {
          state = stepMovement(world, body, state, { seq: t, forward: 1, right: 0, yaw: Math.atan2(-ox, -oz), pitch: 0, buttons: BUTTON_SPRINT | (i & 2 && t % 14 > 3 ? BUTTON_JUMP : 0) }, 1, 1 / TICK_RATE);
          if (state.pos.y > 2) expect(state.grounded, `side ${i >> 2}, tick ${t}, at ${state.pos.y.toFixed(2)} m`).toBe(false);
        }
        if (state.pos.y < 2) fell++;
        world.removePlayerCollider(body);
      }
      expect(fell).toBe(n * 4);
      world.free();
    }
  });
});

describe('"is this place inside?"', () => {
  /** The distance to the nearest side. */
  const off = (ring: PlayRing, x: number, z: number) =>
    Math.min(
      ...ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length]!;
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz);
      }),
    );

  for (const [name, ring] of Object.entries(RINGS)) {
    it(`${name}: the grid says what the whole line says`, () => {
      const grid = new RingGrid(ring);
      const { min, max } = ringBounds(ring);
      let seed = 7;
      const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      for (let i = 0; i < 20_000; i++) {
        const x = min[0] - 4 + rnd() * (max[0] - min[0] + 8);
        const z = min[1] - 4 + rnd() * (max[1] - min[1] + 8);
        const d = off(ring, x, z);
        if (d < 1e-6) continue;
        const inside = ringHolds(ring, x, z);
        expect(grid.inside(x, z), `${x}, ${z}`).toBe(inside);
        if (Math.abs(d - 0.6) < 1e-6) continue;
        expect(grid.inside(x, z, 0.6), `give, ${x}, ${z}`).toBe(inside || d < 0.6);
        expect(grid.inside(x, z, -0.6), `within, ${x}, ${z}`).toBe(inside && d > 0.6);
      }
    });
  }

  it('whole numbers too, where lines and squares meet', () => {
    for (const ring of Object.values(RINGS)) {
      const grid = new RingGrid(ring);
      const { min, max } = ringBounds(ring);
      for (let x = Math.floor(min[0]) - 3; x <= max[0] + 3; x += 0.5) for (let z = Math.floor(min[1]) - 3; z <= max[1] + 3; z += 0.5) if (off(ring, x, z) > 1e-6) expect(grid.inside(x, z), `${x}, ${z}`).toBe(ringHolds(ring, x, z));
    }
  });

  it('a closed area leaves the floors under and over it in play', () => {
    const area = new PlayAreaIndex({ outline: SQUARE, closed: [{ points: [[-3, -3], [3, -3], [3, 3], [-3, 3]], from: 4, to: 8 }] });
    expect(area.inside(0, 0, 0)).toBe(true);
    expect(area.inside(0, 5, 0)).toBe(false);
    expect(area.inside(0, 8, 0)).toBe(true);
    expect(area.inside(5, 5, 0)).toBe(true);
    // A body leaning on its line, or on the outline, is in play.
    expect(area.inside(2.8, 5, 0, 0.6)).toBe(true);
    expect(area.inside(10.4, 0, 0, 0.6)).toBe(true);
    expect(area.inside(10.7, 0, 0, 0.6)).toBe(false);
  });

  it('costs no more with many sides than with few', () => {
    const ring = (n: number): PlayRing => Array.from({ length: n }, (_, i) => [60 * Math.cos((i * 2 * Math.PI) / n), 60 * Math.sin((i * 2 * Math.PI) / n)] as const);
    const most = (n: number) => {
      const near = (new RingGrid(ring(n)) as unknown as { near: { sides: Float64Array }[] }).near;
      return Math.max(...near.map((c) => c.sides.length / 4));
    };
    expect(most(64)).toBeLessThanOrEqual(3);
    expect(most(4)).toBeLessThanOrEqual(2);
  });
});
