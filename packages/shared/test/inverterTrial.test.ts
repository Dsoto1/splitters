import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_THROW, DEFAULT_DEATHMATCH_RULES, THROWABLE_DEFS, initPhysics, reachEdge, reachOut, setInverterTrial, type PlayerInput } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/** PROTOTYPE (proto/inverter-cues): what is drawn as the trigger's edge is where a fighter is lifted, for all three triggers. */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
afterAll(() => setInverterTrial(null));

const tiles: Parameters<typeof makeMap>[0] = [];
for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
const map = makeMap(tiles, [[0, 0, 4], [20, 0, 4]]);

/** An armed Inverter on the yard's floor, a second fighter's feet put `(dx, dz)` from it: whether they are lifted. */
function lifted(dx: number, dz: number): boolean {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const a = match.addHuman('a')!, t = match.addHuman('t')!;
  a.move = { pos: { x: 0, y: 0, z: 4 }, velY: 0, grounded: true };
  t.move = { pos: { x: 30, y: 0, z: 4 }, velY: 0, grounded: true };
  a.throwable = { kind: 'inverter', count: 1 };
  let seq = 0;
  const hold = (c: Combatant, i: Partial<PlayerInput>) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: -0.4, buttons: 0, ...i }]);
  for (let i = 0; i < 2; i++) { hold(a, { buttons: BUTTON_THROW }); match.step(); }
  for (let i = 0; i < 92; i++) { hold(a, {}); match.step(); }
  const mine = (match as unknown as { projectiles: { pos: { x: number; z: number }; stuck?: boolean }[] }).projectiles[0]!;
  expect(mine.stuck).toBe(true);
  a.move = { pos: { x: -3, y: 0, z: -3 }, velY: 0, grounded: true };
  t.move = { pos: { x: mine.pos.x + dx, y: 0, z: mine.pos.z + dz }, velY: 0, grounded: true };
  return match.step().some((e) => e.e === 'float' && e.t.includes(t.slot));
}

describe('the Inverter trial: three triggers', () => {
  for (const [trigger, across] of [['today', 2.8], ['circle', 4], ['square', 4]] as const)
    it(`${trigger}: lifted 3 cm inside its edge, not 3 cm outside it, all the way round`, () => {
      setInverterTrial(`cue,${trigger}`);
      const { triggerRadius: r, corner } = THROWABLE_DEFS.inverter.projectile.mine! as { triggerRadius: number; corner?: number };
      expect(r * 2).toBeCloseTo(across, 6);
      const wrong: string[] = [];
      let far = 0;
      for (let i = 0; i < 40; i++) {
        const [x, z] = reachEdge(i / 40, r, corner), d = Math.hypot(x, z);
        far = Math.max(far, d);
        for (const [off, want] of [[-0.03, true], [0.03, false]] as const) if (lifted(x * (1 + off / d), z * (1 + off / d)) !== want) wrong.push(`${x.toFixed(2)},${z.toFixed(2)} ${off}`);
      }
      expect(wrong).toEqual([]);
      // (What a bot keeps clear of is no nearer than the farthest of it.)
      expect(reachOut(r, corner)).toBeGreaterThanOrEqual(far - 1e-6);
    });
});
