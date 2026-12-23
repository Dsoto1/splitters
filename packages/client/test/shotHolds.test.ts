import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, SNAPSHOT_INTERVAL_TICKS, TICK_RATE, WEAPONS_BY_SLOT, initPhysics, weaponCode, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { Interpolator } from '../src/game/interpolation.ts';
import { GameView } from '../src/game/view.ts';

/**
 * Whose gun shows the match's word on a shot, its flash and the kick of the body holding it (CQ01-PROJ-SHOT, RECOIL-SWAP,
 * 2026-12-23; session.ts asks before both): a hand gun only while the body holds the very gun that fired; a mounted gun
 * that fires bullets as before; a mounted one that launches never, its shot left another gun than the one in hand.
 */
function holding(id: string | null) {
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, { avatars: new Map([[4, { weaponSlot: id ? weaponCode(CORE_WEAPONS[id]!) : 0 }]]) });
  return (fired: string) => view.holds(4, CORE_WEAPONS[fired]!);
}

describe('whose gun shows a shot', () => {
  it('every gun a hand can hold: the body that holds it', () => {
    for (const w of WEAPONS_BY_SLOT) expect(holding(w.id)(w.id), w.id).toBe(true);
  });

  it('fired, then swapped before the word came: not the gun drawn now', () => {
    expect(holding('core.pistol')('core.nailgun')).toBe(false);
    expect(holding('core.pistol')('core.rifle')).toBe(false);
    expect(holding(null)('core.rifle')).toBe(false);
  });

  it('a mounted gun with bullets: as drawn before, on the gunner', () => {
    expect(holding('core.rifle')('core.mount_mg')).toBe(true);
  });

  it('a mounted gun that launches: never on the gun in hand', () => {
    for (const id of ['core.tank_cannon', 'core.mount_rockets', 'core.speeder_guns']) expect(holding('core.rifle')(id), id).toBe(false);
  });

  it('nobody drawn: nothing', () => {
    const view = Object.create(GameView.prototype) as GameView;
    Object.assign(view, { avatars: new Map() });
    expect(view.holds(4, CORE_WEAPONS['core.rifle']!)).toBe(false);
  });
});

/**
 * Other bodies are drawn 6 ticks in the past and the shot's word is shown as it comes: a first shot straight after a swap
 * must find its gun drawn already. The guns quickest to raise, in the real match, over the real interpolation.
 */
describe('swap, then the first shot as soon as it can', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
  const quickest = [...WEAPONS_BY_SLOT].filter((w) => w.kind !== 'melee').sort((a, b) => a.raiseTicks - b.raiseTicks).slice(0, 6);

  it('a shot finds its own gun in the drawn hands, whatever tick the snapshots fall on and a frame or two of jitter', () => {
    let shots = 0;
    for (const def of quickest)
      for (let phase = 0; phase < SNAPSHOT_INTERVAL_TICKS; phase++)
        for (const jitter of [0, 1, 2]) {
          const match = new Match(makeMap([{ id: 'p', tile: 'core.platform', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
          const me = match.addHuman('me')!;
          match.step();
          const from = CORE_WEAPONS['core.shotgun']!;
          for (const d of [from, def]) me.weapons.set(weaponCode(d), { def: d, mag: d.magazine, reserve: d.reserveMax, alt: 0, heat: 0 });
          me.current = weaponCode(from);
          me.raiseTicks = 0;
          const drawn = new Interpolator();
          const view = Object.create(GameView.prototype) as GameView;
          const body = { weaponSlot: weaponCode(from) };
          Object.assign(view, { avatars: new Map([[me.slot, body]]) });
          let evs: ReturnType<Match['step']> = [];
          let first: boolean | null = null;
          for (let t = 0; t < 120 && first === null; t++) {
            match.queueInputs(me.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: 0, pitch: 0, weapon: t < 60 ? weaponCode(from) : weaponCode(def), buttons: t > 61 ? BUTTON_FIRE : 0 } as PlayerInput]);
            evs.push(...match.step());
            // (A message early by up to `jitter` ticks, every other one: the clock is only nudged by it.)
            const now = ((t - ((t / SNAPSHOT_INTERVAL_TICKS) & 1 ? jitter : 0)) * 1000) / TICK_RATE;
            if (t % SNAPSHOT_INTERVAL_TICKS === phase) {
              const shot = evs.find((e) => e.e === 'shot' && e.s === me.slot);
              if (shot?.e === 'shot') first = view.holds(me.slot, CORE_WEAPONS[shot.w]!);
              drawn.push(match.tick, match.playerSnapshots(), [], undefined, now);
              evs = [];
            }
            const pose = drawn.sample(now).find((p) => p.slot === me.slot);
            if (pose) body.weaponSlot = pose.weapon;
          }
          match.destroy();
          if (first === null) continue;
          shots++;
          expect(first, `${def.id}, snapshots on ${phase}, jitter ${jitter}`).toBe(true);
        }
    expect(shots).toBeGreaterThan(20);
  });
});
