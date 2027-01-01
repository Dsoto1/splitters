/**
 * The EMP Pulse Disruptor (docs/weapons/2026-12-26-emp-plan.md, step 3): charge it, let go, and a slow orb flies whose
 * burst is the rule of emp.test.ts, 3 m wide at a tap and 6 m at a full charge.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_TDM_RULES, DEFAULT_TEAMS, PROJECTILE_VISUALS, TICK_RATE, chargedEmp, getWeapon, initPhysics, weaponCode, type GameEvent } from '../src/index.ts';
import { CLASS_DEFS } from '../src/sim/classes.ts';
import { EMP_START } from '../src/sim/emp.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { WEAPON_SET_DEFS, setCategoryPool, setMainGuns } from '../src/sim/weaponSets.ts';
import { WEAPON_CATEGORIES } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const EMP = 'core.emp';
const def = getWeapon(EMP);

/** A long yard (x -4..100); `me` at x 0 looks along it, `foe` stands where a test puts them. */
function range() {
  const tiles = [];
  for (let x = 0; x < 13; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const m = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const me = m.addHuman('me', undefined, DEFAULT_TEAMS[0]!.id)!;
  const foe = m.addHuman('foe', undefined, DEFAULT_TEAMS[1]!.id)!;
  let seq = 0;
  const run = (n: number, buttons = 0): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      seq++;
      for (const c of [me, foe]) m.queueInputs(c.slot, [{ seq, buttons: c === me ? buttons : 0, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch } as never]);
      out.push(...m.step());
    }
    return out;
  };
  const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
  run(2);
  put(me, 0, 8);
  put(foe, 0, 14);
  me.yaw = Math.PI / 2;
  me.pitch = 0;
  me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: 0, alt: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  run(1);
  const orbs = () => m.snapshot([]).pr;
  return { m, me, foe, run, put, orbs };
}
const emps = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'emp' }> => e.e === 'emp');

describe('the charge', () => {
  it('sets how far the burst reaches: 3 m at a tap, 4.5 at half, 6 at full; the rest of the rule stays', () => {
    expect([0, 18, 36, 90].map((held) => chargedEmp(def, held).emp)).toEqual([3, 4.5, 6, 6].map((radius) => ({ ...EMP_START, radius })));
  });

  it('shows on the orb: a wide one from half a charge on', () => {
    expect([1, 17, 18, 36].map((held) => chargedEmp(def, held).visual)).toEqual(['pulse', 'pulse', 'pulseWide', 'pulseWide']);
  });

  it('leaves the weapon itself as it is', () => {
    chargedEmp(def, 36);
    expect(getWeapon(EMP).projectile!.emp).toEqual(EMP_START);
  });

  it.each([[1, 3 + 3 / 36, 'pulse'], [18, 4.5, 'pulseWide'], [36, 6, 'pulseWide'], [70, 6, 'pulseWide']] as const)('held %i ticks in a match: a burst of %f m, seen coming as `%s`', (held, reach, look) => {
    const { run, orbs } = range();
    expect(run(held, BUTTON_FIRE).some((e) => e.e === 'shot')).toBe(false);
    run(1);
    expect(orbs().map((p) => PROJECTILE_VISUALS[p[4]!])).toEqual([look]);
    const ev = emps(run(4 * TICK_RATE));
    expect(ev).toHaveLength(1);
    expect(ev[0]!.r).toBeCloseTo(reach, 5);
  });
});

describe('the orb', () => {
  it('flies straight at 25 m/s and bursts by itself after 3 s, 75 m out', () => {
    const { run, orbs, me } = range();
    run(1, BUTTON_FIRE);
    run(1);
    const [, x, y] = orbs()[0]!;
    run(TICK_RATE);
    const after = orbs()[0]!;
    expect(after[1]! - x!).toBeCloseTo(25, 1);
    expect(after[2]).toBeCloseTo(y!, 2);
    const ev = emps(run(3 * TICK_RATE));
    expect(ev).toHaveLength(1);
    expect(ev[0]!.p[0] - me.move.pos.x).toBeGreaterThan(74);
    expect(ev[0]!.p[0] - me.move.pos.x).toBeLessThan(77);
  });

  it('bursts on whom it hits: 5 damage once, their display gone for 3 s, and it is told as its shooter\'s', () => {
    const { m, me, foe, run, put } = range();
    put(foe, 20, 8);
    run(1);
    const before = foe.health;
    run(36, BUTTON_FIRE);
    const ev = emps(run(TICK_RATE));
    expect(ev).toHaveLength(1);
    expect(ev[0]!.s).toBe(me.slot);
    expect(before - foe.health).toBe(5);
    expect(m.privateState(foe.slot)?.eu).toBeGreaterThan(0);
    expect(m.privateState(me.slot)?.eu).toBeUndefined();
  });
});

describe('its charges', () => {
  it('three, one back every 10 s, never a reload', () => {
    const { me, run } = range();
    const held = me.weapons.get(weaponCode(def))!;
    for (let i = 0; i < 3; i++) {
      run(1, BUTTON_FIRE);
      run(def.fireIntervalTicks + 1);
    }
    expect(Math.floor(held.mag)).toBe(0);
    const ev = run(30, BUTTON_FIRE);
    expect(ev.some((e) => e.e === 'shot')).toBe(false);
    run(1);
    expect(me.reloadTicks).toBe(0);
    run(10 * TICK_RATE);
    expect(Math.floor(held.mag)).toBeGreaterThanOrEqual(1);
    expect(Math.floor(held.mag)).toBeLessThanOrEqual(2);
  });
});

it('no weapon set, class or random spawn hands it out, and no bot wants it', () => {
  for (const set of Object.values(WEAPON_SET_DEFS)) {
    expect(setMainGuns(set).map((w) => w.id), set.id).not.toContain(EMP);
    for (const c of WEAPON_CATEGORIES) expect(setCategoryPool(set, c).map((i) => i.id), `${set.id} ${c}`).not.toContain('core.weapon_emp');
  }
  expect(JSON.stringify(CLASS_DEFS)).not.toContain(EMP);
  expect(CORE_WEAPONS[EMP]!.botDesirability).toBe(0);
});
