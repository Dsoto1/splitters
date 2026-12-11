import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUTTON_JUMP, BUTTON_SPRINT, PhysicsWorld, initPhysics, loadMap, type MapEntity, type MoveState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer, STEP_EASE, stepEase } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const arenaPath = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));
const RISE = 0.25;
const RUN = 0.35;
const STEPS = 10;
const FOOT = 10;

/** An open yard with a flight of ten stairs (0.25 m rise, 0.35 m run) up the way from the spawn, a deck at their top. */
function stairs() {
  const loaded = loadMap(readFileSync(arenaPath, 'utf8'));
  if (!loaded.ok) throw new Error('arena invalid');
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const block = (id: string, z0: number, z1: number, h: number): MapEntity => ({ id, kind: 'block', position: [16, 0, (z0 + z1) / 2], size: [6, h, z1 - z0], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 }) as MapEntity;
  const entities: MapEntity[] = [{ id: 'spawn_only', kind: 'spawn' as const, position: [16, 0, 6] as [number, number, number], yaw: 0, faction: null } as MapEntity];
  for (let i = 0; i < STEPS; i++) entities.push(block(`step${i}`, FOOT + i * RUN, i === STEPS - 1 ? FOOT + i * RUN + 8 : FOOT + (i + 1) * RUN, RISE * (i + 1)));
  const map = { ...loaded.map, classicStructure: { ...loaded.map.classicStructure, tiles }, entities };
  const match = new Match(map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  match.step();
  me.move = { ...me.move, pos: { x: 16, y: 0, z: 6 }, velY: 0 };
  match.step();
  local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, 0, match.privateState(me.slot));
  return { match, me, local };
}

/** Plays `ticks` of `input` on the page alone (no snapshots): the true and the drawn height at each tick's end and middle. */
function walk(local: LocalPlayer, ticks: number, input: (t: number) => { forward: number; buttons: number; yaw?: number }) {
  const truth: number[] = [];
  const drawn: number[] = [];
  const mid: number[] = [];
  const lag: number[] = [];
  for (let t = 0; t < ticks; t++) {
    const i = input(t);
    local.tick({ forward: i.forward, right: 0, buttons: i.buttons }, i.yaw ?? 0, 0, 0, 0);
    truth.push(local.state.pos.y);
    mid.push(local.renderPos(0.5).y);
    drawn.push(local.renderPos(1).y);
    lag.push(local.stepLag);
  }
  return { truth, drawn, mid, lag };
}
const rises = (ys: number[]) => ys.slice(1).map((y, i) => y - ys[i]!);

describe('the step-up ease: the camera glides up stairs instead of following each step (core-feel M4, camera part)', () => {
  for (const [name, buttons] of [['a walk', 0], ['a sprint', BUTTON_SPRINT]] as const) {
    it(`up a flight at ${name}: the drawn height rises evenly, a little behind, and is yours again on the landing`, () => {
      const { match, local } = stairs();
      const { truth, drawn, mid, lag } = walk(local, buttons ? 110 : 170, () => ({ forward: 1, buttons }));
      const top = RISE * STEPS;
      expect(truth[truth.length - 1]!).toBeCloseTo(top, 1);
      // On the flight (the ticks the true height is between the first and the last step).
      const from = truth.findIndex((y) => y > RISE * 0.5);
      const to = truth.findIndex((y) => y > top - 0.02);
      expect(to - from).toBeGreaterThan(10);
      const raw = rises(truth.slice(from, to));
      const eased = rises(drawn.slice(from, to));
      // The feet rise in bursts: the biggest tick is several times the middle one. The drawn height doesn't.
      const biggest = (a: number[]) => Math.max(...a);
      const middle = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
      expect(biggest(raw)).toBeGreaterThan(0.085);
      expect(biggest(raw) / middle(raw)).toBeGreaterThan(2.2);
      expect(biggest(eased)).toBeLessThan(biggest(raw) * 0.75);
      expect(biggest(eased) / middle(eased)).toBeLessThan(1.8);
      // Tick to tick the drawn rise changes far less than the feet's (the jolt).
      const jolt = (a: number[]) => Math.max(...rises(a).map(Math.abs));
      expect(jolt(eased)).toBeLessThan(jolt(raw) * 0.5);
      // Never above where you are, never more than STEP_EASE.max below, never going down on the way up.
      for (let t = 0; t < truth.length; t++) {
        expect(drawn[t]!).toBeLessThanOrEqual(truth[t]! + 1e-9);
        expect(truth[t]! - drawn[t]!).toBeLessThanOrEqual(STEP_EASE.max + 1e-9);
        expect(lag[t]!).toBeCloseTo(truth[t]! - drawn[t]!, 9);
        if (t > 0) expect(mid[t]!).toBeGreaterThanOrEqual(Math.min(drawn[t - 1]!, drawn[t]!) - 1e-9);
        if (t > 0) expect(mid[t]!).toBeLessThanOrEqual(Math.max(drawn[t - 1]!, drawn[t]!) + 1e-9);
      }
      for (const r of eased) expect(r).toBeGreaterThanOrEqual(-1e-9);
      // On the landing: caught up within 17 ticks (0.28 s; 95 % of it in 8), exactly.
      const landed = truth.findIndex((y, t) => t > to && Math.abs(y - truth[truth.length - 1]!) < 1e-6);
      expect(landed).toBeGreaterThan(0);
      expect(lag[Math.min(lag.length - 1, landed + 8)]!).toBeLessThan(STEP_EASE.max * 0.06);
      expect(lag[Math.min(lag.length - 1, landed + 17)]!).toBe(0);
      expect(drawn[drawn.length - 1]!).toBe(truth[truth.length - 1]!);
      match.destroy();
    });
  }

  it('flat ground, a jump and the way down are drawn as they are', () => {
    const { match, local } = stairs();
    // On the yard: a walk, then a jump.
    const flat = walk(local, 40, (t) => ({ forward: 1, buttons: t === 20 ? BUTTON_JUMP : 0, yaw: Math.PI / 2 }));
    expect(Math.max(...flat.truth)).toBeGreaterThan(0.5);
    for (let t = 4; t < 40; t++) expect(flat.drawn[t]!).toBe(flat.truth[t]!);
    match.destroy();
    // Down the flight: from the deck back to the yard.
    const s = stairs();
    walk(s.local, 150, () => ({ forward: 1, buttons: 0 }));
    const down = walk(s.local, 200, () => ({ forward: 1, buttons: 0, yaw: Math.PI }));
    expect(down.truth[down.truth.length - 1]!).toBeLessThan(0.05);
    // (Coming off a stair the body can settle up a few millimetres as it lands: nothing more than that is held back.)
    expect(Math.max(...down.lag.slice(12))).toBeLessThan(0.03);
    s.match.destroy();
  });

  it('stepEase: only rises made on the ground, out in 8 ticks, never more than its most', () => {
    const at = (y: number, grounded = true, more: Partial<MoveState> = {}): MoveState => ({ pos: { x: 0, y, z: 0 }, velY: 0, grounded, ...more });
    expect(stepEase(0, at(0), at(0.2))).toBeCloseTo(-0.2, 9);
    // Not in the air, on a ladder, in water; not a drop; not a rise bigger than a step (a lift, a teleport).
    expect(stepEase(0, at(0), at(0.2, false))).toBe(0);
    expect(stepEase(0, at(0, false), at(0.2))).toBe(0);
    expect(stepEase(0, at(0), at(0.2, true, { climb: true }))).toBe(0);
    expect(stepEase(0, at(0), at(0.2, true, { swim: true }))).toBe(0);
    expect(stepEase(0, at(0.2), at(0))).toBe(0);
    expect(stepEase(0, at(0), at(STEP_EASE.rise + 0.1))).toBe(0);
    // Step after step it is capped; left alone it runs out.
    let o = 0;
    for (let i = 0; i < 6; i++) o = stepEase(o, at(i * 0.25), at((i + 1) * 0.25));
    expect(o).toBe(-STEP_EASE.max);
    let ticks = 0;
    while (o !== 0 && ticks < 60) {
      o = stepEase(o, at(2), at(2));
      ticks++;
      if (ticks === 2) expect(o).toBeCloseTo(-STEP_EASE.max * STEP_EASE.keep ** 2, 9);
    }
    expect(ticks).toBeLessThanOrEqual(16);
    expect(stepEase(-0.2, at(2), at(2))).toBeCloseTo(-0.14, 9);
  });
});
