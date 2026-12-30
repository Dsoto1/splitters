/**
 * RELOAD-FEEL (owner, 2026-12-29), the match's side: a reload broken off after its magazine went in needs only its
 * chambering, whatever is left in reserve; a pair's reloads keep the stage they reached.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, akimboLoader, barrelLoader, beginReload, reloadNow, stepReload, type AmmoBox, type ReloadNow, BUTTON_AUTO_RELOAD, BUTTON_MELEE, BUTTON_RELOAD, BUTTON_SPRINT, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, getWeapon, gunplayOf, initPhysics, setAkimboReady, weaponCode, type PlayerInput } from '../src/index.ts';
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

describe('reloadNow: where a reload is, from the state there is', () => {
  /** A reload played input by input: what reloadNow says before each, and the ammunition then. */
  const played = (id: string, box: AmmoBox) => {
    const def = getWeapon(id);
    let run = beginReload(def, box);
    const out: (ReloadNow & AmmoBox)[] = [];
    while (run) {
      out.push({ ...reloadNow(def, { reload: run })!, ...box });
      run = stepReload(def, box, run);
    }
    return out;
  };
  const stages = (r: { stage: string }[]) => r.map((x) => x.stage).filter((x, i, a) => x !== a[i - 1]);

  it('the rifle: out until the old magazine is out, in until the new one is in, then settle or chamber', () => {
    const t = played(RIFLE, { mag: 10, reserve: 60 });
    expect(stages(t)).toEqual(['out', 'in', 'settle']);
    expect(t.filter((x) => x.stage === 'out').every((x) => x.mag === 10)).toBe(true);
    expect(t.filter((x) => x.stage === 'in').every((x) => x.mag === 1)).toBe(true);
    expect(t.filter((x) => x.stage === 'settle').every((x) => x.mag === 30)).toBe(true);
    const e = played(RIFLE, { mag: 0, reserve: 60 });
    expect(stages(e)).toEqual(['out', 'in', 'chamber']);
    expect(e.filter((x) => x.stage === 'chamber').length).toBe(32);
    expect(e.filter((x) => x.stage === 'chamber').every((x) => x.unchambered)).toBe(true);
    const c = played(RIFLE, { mag: 30, reserve: 0, unchambered: true });
    expect([stages(c), c.length, c[0]!.at, c[16]!.at]).toEqual([['chamber'], 32, 0, 0.5]);
  });

  it('shell by shell: each one counted as it goes in, and each starts from 0', () => {
    const id = Object.values(CORE_WEAPONS).find((w) => w.reload?.type === 'shell' && w.magazine >= 6)!.id;
    const t = played(id, { mag: getWeapon(id).magazine - 3, reserve: 60 });
    expect(stages(t)).toEqual(['open', 'shell', 'close']);
    expect(t.every((x) => x.toLoad === 3 && x.loaded === x.mag - (getWeapon(id).magazine - 3))).toBe(true);
    for (const n of [0, 1, 2]) expect(t.find((x) => x.stage === 'shell' && x.loaded === n)!.at).toBe(0);
  });

  it('every weapon that reloads: from 0 up to the end, never backwards within a stage, whole and broken off', () => {
    let seen = 0;
    for (const def of Object.values(CORE_WEAPONS)) {
      const barrel = barrelLoader(def);
      if (def.magazine > 0 && def.reloadTicks === 0) {
        // Thrown, or charged by itself: never reloaded.
        expect([def.reserveMax, reloadNow(def, { reload: { kind: 'empty', t: 0, total: 0, stage: 0 } })], def.id).toEqual([0, null]);
        continue;
      }
      const size = (barrel ?? def).magazine;
      for (const box of [{ mag: 0, reserve: 500 }, { mag: Math.min(1, size - 1), reserve: 500 }, { mag: 0, reserve: 1 }]) {
        const t = played(def.id, barrel ? { mag: 0, reserve: box.reserve, alt: box.mag } : box);
        if (!t.length) continue;
        seen++;
        expect(t[0]!.done, def.id).toBe(0);
        t.forEach((x, i) => {
          expect(x.at >= 0 && x.at < 1 && x.done < 1, `${def.id} ${i}`).toBe(true);
          const before = t[i - 1];
          if (before && before.stage === x.stage && before.loaded === x.loaded) expect(x.at, `${def.id} ${i}`).toBeGreaterThan(before.at);
        });
      }
    }
    expect(seen).toBeGreaterThan(60);
  });

  it('between two inputs it moves on by the share asked for, and stops at the end of the stage', () => {
    const run = beginReload(getWeapon(RIFLE), { mag: 0, reserve: 60 })!;
    const at = (part: number) => reloadNow(getWeapon(RIFLE), { reload: run }, part)!;
    expect(at(0.5).done).toBeCloseTo(0.5 / 108);
    run.t = 31;
    expect([at(0.9).stage, at(5).at]).toEqual(['out', 1]);
  });

  it('a pair: the hand whose turn it is, never the gun that waits, and its own pace', () => {
    const def = getWeapon('core.pistol');
    const pace = akimboLoader(def);
    const a = beginReload(pace, { mag: 5, reserve: 60 })!;
    const b = beginReload(pace, { mag: 2, reserve: 60 })!;
    expect(reloadNow(def, { reload: a, reload2: b, paired: true, mag: 5, mag2: 2 })!.hand).toBe('off');
    expect(reloadNow(def, { reload: a, reload2: b, paired: true, mag: 2, mag2: 5 })!.hand).toBe('main');
    expect(reloadNow(def, { reload: null, reload2: b, paired: true })!.hand).toBe('off');
    expect(reloadNow(def, { reload: null, reload2: b })).toBeNull();
    expect(reloadNow(def, { reload: null })).toBeNull();
  });
});
