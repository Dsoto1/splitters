/**
 * Who is drawn climbing (ladderClips.ts onLadder, the view's climbOf) against who climbs in the game (sim/movement.ts, which keeps it to
 * itself: a snapshot doesn't say it): walking up to a ladder, up it, down it, off it by a jump, past it on foot, in the air and swimming.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, PhysicsWorld, SWIM_DEPTH, TICK_RATE, buildMapGeometry, emptyInput, initPhysics, ladderAt, liquidAt, mapLadders, mapLiquids, stepMovement, type MapEntity, type MoveEnv, type MoveState, type PlayerInput, type WorldBox } from '@tiletrigger/shared';
import { onLadder } from '../src/game/ladderClips.ts';
import { makeMap } from '../../shared/test/helpers.ts';

beforeAll(() => initPhysics());

type In = Partial<PlayerInput>;
/** The ladder: 5 m on a wall along x at z 13, facing out along -z. */
const LADDER = { kind: 'ladder', position: [20, 0, 13] as [number, number, number], yaw: Math.PI, height: 5, width: 0.9 };
const INTO = 0;

function run(from: { x?: number; y?: number; z: number; grounded?: boolean }, input: (t: number) => In | null, water = 0): { climbs: boolean; drawn: boolean; swims: boolean }[] {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const physics = new PhysicsWorld([...buildMapGeometry(makeMap(tiles)), { min: [12, 0, 13], max: [40, 5, 14], kind: 'wall', sourceId: 'w' } as WorldBox]);
  const ladders = mapLadders([LADDER]);
  const liquids = water ? mapLiquids([{ id: 'w', kind: 'water', liquid: 'water', position: [20, 0, 9], size: [16, water, 8] } as unknown as MapEntity]) : [];
  const env: MoveEnv = { ladders, liquids };
  const collider = physics.createPlayerCollider();
  let s: MoveState = { pos: { x: from.x ?? 20, y: from.y ?? 0, z: from.z }, velY: 0, grounded: from.grounded ?? true };
  let vy = 0;
  let was = false;
  const seen = [];
  for (let t = 0; t < 2000; t++) {
    const i = input(t);
    if (!i) break;
    const before = s.pos.y;
    s = stepMovement(physics, collider, s, { ...emptyInput(t), ...i }, 1, undefined, 1, env);
    // As the view does it, from where the body is drawn (view.ts climbOf).
    vy += ((s.pos.y - before) * TICK_RATE - vy) * Math.min(1, 12 / TICK_RATE);
    const l: ReturnType<typeof ladderAt> = !s.grounded ? ladderAt(ladders, s.pos, was) : null;
    const swims = !!liquidAt(liquids, { ...s.pos, y: s.pos.y + SWIM_DEPTH });
    was = !!l && onLadder(l, { y: s.pos.y, yaw: i.yaw ?? 0 }, vy, swims, was);
    seen.push({ climbs: !!s.climb, drawn: was, swims });
  }
  return seen;
}
/** The longest run of ticks in which the two don't agree. */
const apart = (seen: ReturnType<typeof run>) => seen.reduce((m, s) => (s.climbs === s.drawn ? { now: 0, most: m.most } : { now: m.now + 1, most: Math.max(m.most, m.now + 1) }), { now: 0, most: 0 }).most;

describe('drawn climbing as it climbs', () => {
  const cases: [string, Parameters<typeof run>, 'climbs' | 'never'][] = [
    ['into it, up it and over the top', [{ z: 10.5 }, (t) => (t < 240 ? { forward: 1, yaw: INTO } : null)], 'climbs'],
    ['up, holding on, down again to the floor', [{ z: 11.5 }, (t) => (t < 60 ? { forward: 1, yaw: INTO } : t < 100 ? { yaw: INTO } : t < 260 ? { forward: -1, yaw: INTO } : null)], 'climbs'],
    ['off it by a jump half way up', [{ z: 11.5 }, (t) => (t < 70 ? { forward: 1, yaw: INTO } : t < 74 ? { forward: -1, yaw: INTO, buttons: BUTTON_JUMP } : t < 200 ? { forward: -1, yaw: INTO } : null)], 'climbs'],
    ['along the wall past it', [{ x: 16, z: 12.4 }, (t) => (t < 120 ? { forward: 1, yaw: Math.PI / 2 } : null)], 'never'],
    ['caught in a jump along the wall', [{ x: 17, z: 12.4 }, (t) => (t < 200 ? { forward: 1, yaw: Math.PI / 2, ...(t > 10 && t < 14 ? { buttons: BUTTON_JUMP } : {}) } : null)], 'climbs'],
    ['swimming past it', [{ x: 16, y: 1, z: 12.3, grounded: false }, (t) => (t < 160 ? { forward: 1, yaw: Math.PI / 2 } : null), 2.5], 'never'],
    ['swimming to it and up it', [{ y: 1, z: 10, grounded: false }, (t) => (t < 300 ? { forward: 1, yaw: INTO } : null), 2.5], 'climbs'],
    ['swimming away from it', [{ y: 1, z: 12.3, grounded: false }, (t) => (t < 120 ? { forward: 1, yaw: Math.PI } : null), 2.5], 'never'],
  ];
  it.each(cases)('%s', (_name, args, what) => {
    const seen = run(...args);
    expect(seen.some((s) => s.swims)).toBe(!!args[2]);
    expect(seen.some((s) => s.climbs)).toBe(what === 'climbs');
    if (what === 'never') expect(seen.filter((s) => s.drawn).length).toBe(0);
    // Never further apart than a tenth of a second.
    expect(apart(seen)).toBeLessThanOrEqual(6);
  });
});
