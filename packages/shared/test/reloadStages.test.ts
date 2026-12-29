/**
 * RELOAD-FEEL (owner, 2026-12-29), the match's side: a reload broken off after its magazine went in needs only its
 * chambering, whatever is left in reserve; a pair's reloads keep the stage they reached.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_AUTO_RELOAD, BUTTON_MELEE, BUTTON_RELOAD, BUTTON_SPRINT, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, getWeapon, gunplayOf, initPhysics, setAkimboReady, weaponCode, type PlayerInput } from '../src/index.ts';
import { Match, heldWeapon, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const RIFLE = 'core.rifle';

function setup(id: string, mag: number, reserve: number) {
  const match = new Match(makeMap([{ id: 'room', tile: 'core.room_large', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const a = match.addHuman('a')!;
  const def = getWeapon(id);
  a.weapons.set(weaponCode(def), { def, mag, reserve, alt: 0 });
  a.current = weaponCode(def);
  a.raiseTicks = 0;
  let seq = 0;
  const run = (n: number, i: Partial<PlayerInput> = {}): void => {
    for (let k = 0; k < n; k++) {
      match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, ...i }]);
      match.step();
    }
  };
  return { match, a, def, run, held: () => heldWeapon(a) };
}

describe('sprinting just after the new magazine is in, nothing left in reserve', () => {
  /** The stock rifle, empty with 30 in reserve: reloaded up to the magazine going in (input 76 of 108), then a sprint. */
  const broken = (keep = 0) => {
    const s = setup(RIFLE, 0, 30);
    s.run(1, { buttons: BUTTON_RELOAD | keep });
    let n = 0;
    while (!s.held().unchambered && n++ < 200) s.run(1, { buttons: keep });
    expect([n, s.held().mag, s.held().reserve]).toEqual([76, 30, 0]);
    s.run(4, { buttons: BUTTON_SPRINT | keep, forward: 1 });
    expect([s.a.reloadTicks, s.held().unchambered, s.held().mag]).toEqual([0, true, 30]);
    return s;
  };

  it('auto-reload finishes only the chambering once the gun is up again', () => {
    const s = broken(BUTTON_AUTO_RELOAD);
    s.run(gunplayOf(s.def).handling.sprintExit + 1, { buttons: BUTTON_AUTO_RELOAD });
    expect([s.a.reload?.kind, s.a.reloadTicks]).toEqual(['chamber', 32]);
    s.run(32, { buttons: BUTTON_AUTO_RELOAD });
    expect([s.a.reloadTicks, !!s.held().unchambered, s.held().mag, s.held().reserve]).toEqual([0, false, 30, 0]);
  });

  it('with auto-reload off it waits for the key, which chambers', () => {
    const s = broken();
    s.run(60);
    expect(s.a.reloadTicks).toBe(0);
    s.run(1, { buttons: BUTTON_RELOAD });
    expect([s.a.reload?.kind, s.a.reloadTicks]).toEqual(['chamber', 32]);
    s.run(32);
    expect(!!s.held().unchambered).toBe(false);
  });

  it('the tactical reload stays 84 inputs, the empty one 108', () => {
    for (const [mag, total] of [[10, 84], [0, 108]] as const) {
      const s = setup(RIFLE, mag, 90);
      s.run(1, { buttons: BUTTON_RELOAD });
      expect(s.a.reloadTicks).toBe(total);
    }
  });
});

describe('a pair broken off keeps what each gun has reached', () => {
  const pair = () => {
    setAkimboReady(true);
    const s = setup('core.pistol', 5, 60);
    const w = s.held();
    (s.match as unknown as { makePair(c: Combatant, w: unknown, mag: number): void }).makePair(s.a, w, 2);
    s.a.fireCooldown2 = 0;
    s.run(1, { buttons: BUTTON_RELOAD });
    return { ...s, w };
  };
  const swap = (s: ReturnType<typeof pair>) => {
    const other = [...s.a.weapons.keys()].find((c) => c !== s.a.current) ?? weaponCode(getWeapon(RIFLE));
    if (!s.a.weapons.has(other)) s.a.weapons.set(other, { def: getWeapon(RIFLE), mag: 30, reserve: 0, alt: 0 });
    s.run(1, { weapon: other });
  };

  for (const [name, act] of [
    ['sprint', (s: ReturnType<typeof pair>) => s.run(1, { buttons: BUTTON_SPRINT, forward: 1 })],
    ['use', (s: ReturnType<typeof pair>) => s.run(1, { buttons: BUTTON_USE })],
    ['melee', (s: ReturnType<typeof pair>) => s.run(1, { buttons: BUTTON_MELEE })],
    ['swap', swap],
  ] as const) it(`${name}: both stop, the emptier gun (the second) with its magazine out, the other untouched`, () => {
    const s = pair();
    expect([!!s.a.reload, !!s.a.reload2]).toEqual([true, true]);
    let n = 0;
    while (s.a.reload2?.stage === 0 && n++ < 200) s.run(1);
    const at = [s.w.mag, s.w.off!.mag, s.w.reserve];
    expect(at).toEqual([5, 1, 61]);
    act(s);
    expect([s.a.reloadTicks, s.a.reloadTicks2]).toEqual([0, 0]);
    s.run(5);
    expect([s.w.mag, s.w.off!.mag, s.w.reserve]).toEqual(at);
  });
});
