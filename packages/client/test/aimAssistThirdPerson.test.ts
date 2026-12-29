import { describe, expect, it } from 'vitest';
import { PhysicsWorld, initPhysics, lookAngles, stepReach, thirdPersonCamera, viewDirection, type RoomQuery, type Vec3 } from '@tiletrigger/shared';
import { ASSIST_CONE, aimAssistPull, onTargetCone, stickSlowdown } from '../src/game/aimAssist.ts';

/**
 * ASSIST-THIRD-PERSON: in third person the crosshair's line runs from the camera, 0.6 m beside the eye. Aim assist
 * measured from the eye, so it took a crosshair that was on an enemy half a metre off them. The session's own method on
 * a bare session: nobody touches the stick, only the assist turns the view.
 */
Object.assign(globalThis, { document: { getElementById: () => null, querySelector: () => null, addEventListener: () => undefined, createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, addEventListener() {} }), documentElement: { dataset: {}, style: {} } }, window: { performance, addEventListener: () => undefined, matchMedia: () => ({ matches: false, addEventListener: () => undefined }), location: { search: '' } }, localStorage: { getItem: () => null, setItem: () => undefined } });
const { GameSession } = await import('../src/game/session.ts');

type Ray = (o: Vec3, d: Vec3, max: number) => number | null;
interface Look { yaw: number; pitch: number; padSlow: number; padOnly: boolean; mouse: { aimAssist: 'standard' | 'high' | 'low' } }
const DT = 1 / 60;
const EYE: Vec3 = { x: 3, y: 1.62, z: -2 };
const open: Ray = () => null;
/** What the camera meets: the level along a ray, and (from a host that knows the shoulder) the room its near edge keeps; how far out it is by now. */
interface World { behind?: Ray; room?: RoomQuery | undefined; reach?: number | undefined }

/** An enemy standing `d` m from the eye, `turn` radians round from north: where their feet and their chest are. */
const enemy = (d: number, turn = 0.4) => ({ slot: 7, alive: true, stance: 0, x: EYE.x + Math.sin(turn) * d, y: 0, z: EYE.z + Math.cos(turn) * d });
const chestOf = (p: { x: number; y: number; z: number }): Vec3 => ({ x: p.x, y: p.y + 1.25, z: p.z });

/** A bare session with player 0 and a second player on the screen (slot 1); `side`: the shoulder of whoever aims (undefined: first person). */
function assist(slot: 0 | 1, side: number | undefined, people: object[], o: World & { knows?: boolean; level?: (from: Vec3, d: Vec3, max: number) => { dist: number } | null } = {}) {
  const player = (s: number | undefined) => ({ shoulder: s, get cameraReach() { return o.reach; }, physics: { raycastWorld: o.behind ?? open, roomWorld: o.room } });
  const other = side === undefined ? 1 : undefined;
  const s = Object.assign(Object.create(GameSession.prototype) as object, {
    seats: [{ slot: 0, hud: { team: () => undefined }, local: player(slot === 0 ? side : other) }], others: [{ slot: 1, seat: { local: player(slot === 1 ? side : other) } }],
    rules: null, knowsShoulder: o.knows ?? false, interp: { sample: () => people }, view: { raycastLevel: o.level ?? (() => null) },
  }) as unknown as { aimAssist(input: Look, slot: number, eye: Vec3, dt: number, now: number): void };
  return (look: Look) => s.aimAssist(look, slot, EYE, DT, 0);
}
/** How far the crosshair's line passes from a point (m). */
function miss(look: Look, p: Vec3, side: number | undefined, { behind = open, room }: World = {}): number {
  const c = side === undefined ? EYE : thirdPersonCamera(behind, EYE, look.yaw, look.pitch, side, room).pos;
  const f = viewDirection(look.yaw, look.pitch);
  const t = (p.x - c.x) * f.x + (p.y - c.y) * f.y + (p.z - c.z) * f.z;
  return Math.hypot(p.x - c.x - f.x * t, p.y - c.y - f.y * t, p.z - c.z - f.z * t);
}
/** A view whose crosshair is exactly on a point. */
function lookAt(p: Vec3, side: number | undefined, { behind = open, room }: World = {}): Look {
  let v = lookAngles(EYE, p);
  if (side !== undefined) for (let k = 0; k < 40; k++) v = lookAngles(thirdPersonCamera(behind, EYE, v.yaw, v.pitch, side, room).pos, p);
  return { ...v, padSlow: 1, padOnly: true, mouse: { aimAssist: 'standard' } };
}

describe('aim assist in third person', () => {
  for (const slot of [0, 1] as const)
    for (const side of [1, -1, 0.2])
      it(`leaves a crosshair on an enemy where it is (player ${slot + 1}, shoulder ${side})`, () => {
        for (const d of [2, 5, 8, 15, 30, 60]) {
          const p = enemy(d);
          const look = lookAt(chestOf(p), side);
          expect(miss(look, chestOf(p), side)).toBeLessThan(0.01);
          const step = assist(slot, side, [p]);
          for (let i = 0; i < 60; i++) {
            step(look);
            // (On the target: the stick turns slower.)
            expect(look.padSlow, `${d} m`).toBe(stickSlowdown('standard'));
          }
          expect(miss(look, chestOf(p), side), `${d} m, a second later`).toBeLessThan(0.02);
        }
      });

  it('stays on them with a wall close behind, where the camera is pulled in', () => {
    const behind: Ray = (_o, _d, max) => Math.min(max, 1.1);
    for (const side of [1, -1]) {
      const p = enemy(12);
      const look = lookAt(chestOf(p), side, { behind });
      const step = assist(0, side, [p], { behind });
      for (let i = 0; i < 60; i++) step(look);
      expect(miss(look, chestOf(p), side, { behind })).toBeLessThan(0.02);
    }
  });

  it('measures from where the picture is drawn beside a wall 0.4 m on the camera\'s side', async () => {
    await initPhysics();
    for (const side of [1, -1]) {
      // North along a wall, the enemy ten metres on.
      const [near, far] = [EYE.x + side * 0.4, EYE.x + side * 0.7];
      const world = new PhysicsWorld([{ min: [Math.min(near, far), 0, -12], max: [Math.max(near, far), 3, 20] }] as never);
      const behind: Ray = (o, d, max) => world.raycastWorld(o, d, max);
      const room: RoomQuery = (at, rot, half, d, max) => world.roomWorld(at, rot, half, d, max);
      const chest = chestOf(enemy(10, 0));
      // A host that knows the shoulder keeps the camera clear of the wall; an older one stands where it did, and so does its page.
      for (const [knows, there, elsewhere] of [[true, { behind, room }, { behind }], [false, { behind }, { behind, room }]] as const)
        for (const slot of [0, 1] as const) {
          const look = lookAt(chest, side, there);
          expect(miss(look, chest, side, elsewhere)).toBeGreaterThan(0.04);
          const step = assist(slot, side, [enemy(10, 0)], { behind, room, knows });
          for (let i = 0; i < 60; i++) step(look);
          expect(miss(look, chest, side, there), `side ${side}, player ${slot + 1}, ${knows ? 'this' : 'an older'} host`).toBeLessThan(0.02);
        }
    }
  });

  it('comes to rest at a wall\'s end, where the camera jumps in and out as the view turns', async () => {
    await initPhysics();
    for (const side of [1, -1]) {
      // The wall begins a metre behind you, 0.6 m on the camera's side: looking a little away from it the camera clears its
      // end, a hair less and it is pulled in. Someone five metres on is just between: neither camera has them in its middle.
      const world = new PhysicsWorld([{ min: [EYE.x + Math.min(side * 0.6, side * 0.9), 0, EYE.z - 1], max: [EYE.x + Math.max(side * 0.6, side * 0.9), 3, 40] }] as never);
      const behind: Ray = (o, d, max) => world.raycastWorld(o, d, max);
      const room: RoomQuery = (at, rot, half, d, max) => world.roomWorld(at, rot, half, d, max);
      const chest = chestOf(enemy(5, side * -0.25));
      for (const [knows, there] of [[true, { behind, room }], [false, { behind }]] as const)
        for (const start of [0.04, 0, -0.04]) {
          const look = lookAt(chest, side, there);
          look.yaw += start;
          const from = miss(look, chest, side, there);
          const step = assist(0, side, [enemy(5, side * -0.25)], { behind, room, knows });
          const back = () => thirdPersonCamera(behind, EYE, look.yaw, look.pitch, side, (there as World).room).dist;
          let [jumps, was, swing] = [0, back(), 0];
          for (let i = 0; i < 90; i++) {
            const yaw = look.yaw;
            step(look);
            if (Math.abs(back() - was) > 0.3) jumps++;
            was = back();
            if (i >= 60) swing += Math.abs(look.yaw - yaw);
          }
          expect([swing, jumps <= 1, miss(look, chest, side, there) <= from], `side ${side}, start ${start}, ${knows ? 'this' : 'an older'} host: ${jumps} jumps`).toEqual([0, true, true]);
        }
    }
  });

  it('comes to rest at a wall\'s end too where the camera comes in at once and goes out step by step', async () => {
    await initPhysics();
    // Walls that begin a little behind you, someone five metres on just between: turned onto them from the camera beside
    // the wall it clears the wall's end and goes out past them, turned back it comes in again.
    for (const [off, end, turn] of [[0.6, -2, 0], [1.2, -2, -0.25], [0.5, -1, -0.25]] as const)
      for (const side of [1, -1])
        for (const start of [0, -0.04, 0.04]) {
          const world = new PhysicsWorld([{ min: [EYE.x + Math.min(side * off, side * (off + 0.3)), 0, EYE.z + end], max: [EYE.x + Math.max(side * off, side * (off + 0.3)), 3, 40] }] as never);
          const there: World = { behind: (o, d, max) => world.raycastWorld(o, d, max), room: (at, rot, half, d, max) => world.roomWorld(at, rot, half, d, max) };
          const p = enemy(5, side * turn);
          const look = lookAt(chestOf(p), side, there);
          look.yaw += side * start;
          const step = assist(0, side, [p], Object.assign(there, { knows: true }));
          let swing = 0;
          for (let i = 0; i < 90; i++) {
            const yaw = look.yaw;
            there.reach = stepReach(there.reach, thirdPersonCamera(there.behind!, EYE, look.yaw, look.pitch, side, there.room).share);
            step(look);
            if (i >= 60) swing += Math.abs(look.yaw - yaw);
          }
          expect(swing, `${off} m beside you from ${end}, side ${side}, start ${start}`).toBeLessThan(0.001);
        }
  });

  it('pulls as strongly as in first person: the same share of the way each frame, from either side', () => {
    for (const d of [4, 10, 25])
      for (const off of [0.09, -0.05]) {
        const p = enemy(d);
        const way = [undefined, 1, -1].map((side) => {
          const look = lookAt(chestOf(p), side);
          const on = look.yaw;
          look.yaw += off;
          const step = assist(0, side, [p]);
          return Array.from({ length: 45 }, () => (step(look), (look.yaw - on) / off));
        });
        for (const third of way.slice(1)) third.forEach((v, i) => expect(v, `${d} m, ${off}, frame ${i + 1}`).toBeCloseTo(way[0]![i]!, 1.7));
        expect(way[1]!.at(-1)!).toBeLessThan(0.12);
      }
  });

  it('never pulls toward someone the screen hides, or your rounds could not reach', () => {
    const p = enemy(10);
    const start = lookAt(chestOf(p), 1);
    start.yaw += 0.05;
    const near = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.2;
    // A corner between the camera and them; then cover the camera sees over and the eye doesn't.
    for (const blocks of [(from: Vec3) => !near(from, EYE), (from: Vec3) => near(from, EYE)]) {
      const look = { ...start };
      assist(0, 1, [p], { level: (from) => (blocks(from) ? { dist: 2 } : null) })(look);
      expect([look.yaw, look.pitch, look.padSlow]).toEqual([start.yaw, start.pitch, 1]);
    }
    // Between the camera and the eye.
    const behind = { ...p, x: EYE.x - Math.sin(start.yaw) * 1.6, z: EYE.z - Math.cos(start.yaw) * 1.6 };
    const look = { ...start };
    assist(0, 1, [behind])(look);
    expect(look.yaw).toBe(start.yaw);
  });

  it('is in first person what it was, to the last digit', () => {
    // (The method as it stood before, from the eye.)
    const before = (look: Look, p: { x: number; y: number; z: number }) => {
      look.padSlow = 1;
      const c = { x: p.x - EYE.x, y: p.y + 1.25 - EYE.y, z: p.z - EYE.z };
      const dist = Math.hypot(c.x, c.y, c.z);
      if (dist < 1 || dist > 80) return;
      const yaw = Math.atan2(c.x, c.z);
      const dy = Math.atan2(Math.sin(yaw - look.yaw), Math.cos(yaw - look.yaw));
      const dp = Math.asin(c.y / dist) - look.pitch;
      const off = Math.hypot(dy, dp);
      if (off > ASSIST_CONE) return;
      const pull = aimAssistPull(DT, off, ASSIST_CONE, look.mouse.aimAssist);
      look.yaw += dy * pull;
      look.pitch += dp * pull;
      if (off <= onTargetCone(dist)) look.padSlow = stickSlowdown(look.mouse.aimAssist);
    };
    let moved = 0;
    for (const slot of [0, 1] as const)
      for (let i = 0; i < 300; i++) {
        const p = enemy(0.8 + i * 0.27, i * 0.7);
        const look = { ...lookAt(chestOf(p), undefined), mouse: { aimAssist: (['low', 'standard', 'high'] as const)[i % 3]! } };
        look.yaw += Math.sin(i) * 0.13;
        look.pitch += Math.cos(i * 1.7) * 0.05;
        const [now, was] = [{ ...look }, { ...look }];
        assist(slot, undefined, [p])(now);
        before(was, p);
        expect(now).toEqual(was);
        if (now.yaw !== look.yaw) moved++;
      }
    expect(moved).toBeGreaterThan(300);
  });
});
