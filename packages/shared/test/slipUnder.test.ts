// SLIP-UNDER: a body's place is kept to the millimetre. One that only just fitted under a slope or a low edge was rounded a
// hair into it, counted as having started inside the level from then on (the guard in PhysicsWorld.moveCharacter let every
// move pass), and crept on through solid block, a centimetre a tick: out on top of a sloped block, or under a wall that hung
// lower than the body is tall.
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, BUTTON_CROUCH, BUTTON_PRONE, PLAYER, STANCES, emptyInput, initPhysics } from '../src/index.ts';
import { PhysicsWorld } from '../src/sim/physics.ts';
import { stepMovement, type MoveState } from '../src/sim/movement.ts';
import { boxQuat, type WorldBox } from '../src/map/geometry.ts';
import type { Vec3 } from '../src/math.ts';

beforeAll(() => initPhysics());

const box = (min: number[], max: number[], turned: { pitch?: number; yaw?: number } = {}): WorldBox => ({ min, max, kind: 'solid', ...turned }) as unknown as WorldBox;
const FLOOR = box([-20, -0.5, -20], [20, 0, 20]);
const STANCE = [['standing', 0, 0], ['crouched', 1, BUTTON_CROUCH], ['lying', 2, BUTTON_PRONE]] as const;
type Stance = (typeof STANCE)[number];

/** Holding forward at `yaw` from (x, z) for up to four seconds: whether `done` came true. (Three ticks on one spot are the end: the same keys do the same again.) */
function push(physics: PhysicsWorld, x: number, z: number, yaw: number, [, stance, buttons]: Stance, scale: number, done: (p: Vec3) => boolean): boolean {
  const body = physics.createPlayerCollider();
  let q: MoveState = { pos: { x, y: 0.02, z }, velY: 0, grounded: true, ...(stance ? { stance } : {}) };
  let through = false;
  for (let t = 0, still = 0; t < 240 && !through && still < 3; t++) {
    const from = q.pos;
    q = stepMovement(physics, body, q, { ...emptyInput(t), forward: 1, yaw, buttons }, 1, undefined, 1, { scale });
    still = q.pos.x === from.x && q.pos.y === from.y && q.pos.z === from.z ? still + 1 : 0;
    through = done(q.pos);
  }
  physics.removeCollider(body);
  return through;
}

/** How deep (m) the body `headroom` asks for lies in a box, worked out here: on long blocks far from the map's middle the physics engine's own answer wavers by a millimetre or more. */
function depth(b: WorldBox, feet: Vec3, h: number, radius: number): number {
  const r = radius - 0.03;
  const half = Math.max(0.01, h / 2 - r);
  const { x, y, z, w } = boxQuat(b.yaw, b.pitch, b.roll);
  // An end of the body's middle line, as the box sees it.
  const end = (up: number): Vec3 => {
    const v = { x: feet.x - (b.min[0] + b.max[0]) / 2, y: feet.y + h / 2 + 0.03 + up - (b.min[1] + b.max[1]) / 2, z: feet.z - (b.min[2] + b.max[2]) / 2 };
    const t = { x: 2 * (z * v.y - y * v.z), y: 2 * (x * v.z - z * v.x), z: 2 * (y * v.x - x * v.y) };
    return { x: v.x + w * t.x + z * t.y - y * t.z, y: v.y + w * t.y + x * t.z - z * t.x, z: v.z + w * t.z + y * t.x - x * t.y };
  };
  const [from, to] = [end(-half), end(half)];
  const away = (t: number) => {
    const past = (f: number, g: number, i: 0 | 1 | 2) => Math.abs(f + (g - f) * t) - (b.max[i] - b.min[i]) / 2;
    const out = [past(from.x, to.x, 0), past(from.y, to.y, 1), past(from.z, to.z, 2)];
    return Math.max(...out) <= 0 ? Math.max(...out) : Math.hypot(...out.map((o) => Math.max(0, o)));
  };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const third = (hi - lo) / 3;
    if (away(lo + third) < away(hi - third)) hi -= third;
    else lo += third;
  }
  return r - away((lo + hi) / 2);
}

describe('a body pushed into a tight place', () => {
  it.each([35, 40, 45])('stays under a sloped block of %d°, however it is pushed into the wedge', (deg) => {
    const pitch = (deg * Math.PI) / 180;
    const y = Math.sin(pitch) * 2;
    const slope = box([-3, y - 0.2, -2], [3, y + 0.2, 2], { pitch });
    const physics = new PhysicsWorld([FLOOR, slope]);
    const out: string[] = [];
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) for (const st of STANCE) {
      // Where it fits, as far in as it goes, and 0.4 m back from there.
      const h = STANCES[st[1]].height * scale;
      let z = 3;
      while (depth(slope, { x: 0, y: 0.01, z: z - 0.05 }, h, PLAYER.radius * scale) < 0) z -= 0.05;
      for (const x of [-1, 0, 1.3]) for (let k = -3; k <= 3; k++)
        if (push(physics, x, z + 0.4, Math.PI + (k * Math.PI) / 9, st, scale, (p) => depth(slope, p, h, PLAYER.radius * scale) > 0.001)) out.push(`${size}, ${st[0]}, from ${x}, ${k * 20}° aside`);
    }
    expect(out).toEqual([]);
  });

  it.each([0.5, 2])('never gets under a wall that hangs lower than it is tall, %d m thick', (thick) => {
    const slipped: string[] = [];
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) for (const st of STANCE) {
      const h = STANCES[st[1]].height * scale;
      for (let gap = Math.ceil((h - 0.3) * 100); gap <= Math.ceil((h + 0.12) * 100); gap++) {
        const physics = new PhysicsWorld([FLOOR, box([-3, gap / 100, -thick], [3, 5, 0])]);
        const under = push(physics, 0, 1, Math.PI, st, scale, (p) => p.z < -thick - 0.3);
        if (under ? gap / 100 < h : gap / 100 > h + 0.1) slipped.push(`${size}, ${st[0]} (${h.toFixed(2)} m), ${under ? '' : 'not '}under ${gap} cm`);
        physics.free();
      }
    }
    expect(slipped).toEqual([]);
  });

  // (540 tries, a third of them for each size of body. Every case draws them all and plays its own.)
  it.each(Object.keys(BODY_SIZES))('nor into a block of any size, turned any way, anywhere on a map: a %s body', (size) => {
    let seed = 7;
    const between = (a: number, b: number) => a + (b - a) * ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const into: string[] = [];
    let tries = 0;
    let played = 0;
    for (let n = 0; n < 60; n++) {
      const [x, z, yaw, wide] = [between(-200, 200), between(-200, 200), between(-Math.PI, Math.PI), between(2, 40)];
      const wall = n % 2 === 1;
      const long = wall ? between(0.3, 3) : between(2, 40);
      const thick = between(0.15, 1.2);
      const pitch = wall ? 0 : between(0.2, Math.PI / 4);
      for (const [name, { scale }] of Object.entries(BODY_SIZES)) for (const st of STANCE) {
        const h = STANCES[st[1]].height * scale;
        // A slope starts on the floor; a wall hangs up to 25 cm lower than the body is tall.
        const foot = wall ? h - between(0, 0.25) : Math.sin(pitch) * (long / 2) - thick / 2;
        const b = box([x - wide / 2, foot, z - long / 2], [x + wide / 2, foot + (wall ? 4 : thick), z + long / 2], { pitch, yaw });
        const aside = between(-0.4, 0.4) * wide;
        const way = yaw + Math.PI + between(-1.4, 1.4);
        tries++;
        if (name !== size) continue;
        played++;
        const at = (d: number): Vec3 => ({ x: x + Math.sin(yaw) * d + Math.cos(yaw) * aside, y: 0.02, z: z + Math.cos(yaw) * d - Math.sin(yaw) * aside });
        let d = long / 2 + 2;
        while (depth(b, at(d), h, PLAYER.radius * scale) < -0.002) d -= 0.05;
        const from = at(d + 0.3);
        const physics = new PhysicsWorld([box([x - 40, -0.5, z - 40], [x + 40, 0, z + 40]), b]);
        if (push(physics, from.x, from.z, way, st, scale, (p) => depth(b, p, h, PLAYER.radius * scale) > 0.001)) into.push(`${tries}: ${wall ? 'wall' : 'slope'} ${long.toFixed(1)} x ${wide.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}: ${st[0]}, ${scale}`);
        physics.free();
      }
    }
    expect([played, tries]).toEqual([180, 540]);
    expect(into).toEqual([]);
  });
});
