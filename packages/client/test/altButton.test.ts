/**
 * PAD-ALT (the owner, 24 December 2026), a phone's Alt button: what it says is what the gun's second trigger does now
 * (prediction.ts altState): its own rounds, a magazine with enough in it, its cooldown.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_ALT, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, weaponCode } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A player holding this weapon, with these rounds; `press(ticks, buttons)` plays on, the host and the page in step; the second trigger's shots so far. */
function hold(id: string, mag: number, alt: number) {
  const tiles = [];
  for (let x = -2; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  const def = getWeapon(id);
  me.weapons.clear();
  me.weapons.set(weaponCode(def), { def, mag, reserve: 0, alt });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const read = () => local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
  read();
  let shots = 0;
  const press = (ticks: number, buttons = 0) => {
    for (let i = 0; i < ticks; i++) {
      const { input, shot } = local.tick({ forward: 0, right: 0, buttons }, Math.PI / 2, 0, 0, 0);
      if (shot?.alt) shots++;
      match.queueInputs(me.slot, [input]);
      match.step();
      read();
    }
    return shots;
  };
  return { local, press };
}

describe("what a phone's Alt button says", () => {
  it('its own rounds, down to empty', () => {
    const { local, press } = hold('core.rifle', 30, 2);
    expect(local.altState()).toEqual({ left: 2, ready: true, wait: 0 });
    expect(press(70, BUTTON_ALT)).toBeGreaterThan(0);
    press(60, BUTTON_ALT);
    expect(local.altState()).toEqual({ left: 0, ready: false, wait: 0 });
    const spent = press(0);
    expect(spent).toBe(2);
    expect(press(120, BUTTON_ALT)).toBe(spent);
  });

  it('fed by the magazine: no count of its own, not ready with too few rounds', () => {
    expect(hold('core.shotgun', 8, 0).local.altState()).toEqual({ left: null, ready: true, wait: 0 });
    expect(hold('core.shotgun', 1, 0).local.altState()).toEqual({ left: null, ready: false, wait: 0 });
  });

  it("the Freeze Ray's cooldown: the seconds left, then ready, and it fires", () => {
    const { local, press } = hold('core.freeze_ray', getWeapon('core.freeze_ray').magazine, 0);
    expect(local.altState()?.ready).toBe(true);
    expect(press(1, BUTTON_ALT)).toBe(1);
    expect(local.altState()?.ready).toBe(false);
    expect(local.altState()!.wait).toBeGreaterThan(5);
    press(120);
    expect(local.altState()!.wait).toBeCloseTo(4, 0);
    press(260);
    expect(local.altState()).toEqual({ left: null, ready: true, wait: 0 });
    expect(press(1, BUTTON_ALT)).toBe(2);
  });

  it('only for guns: nothing for a weapon without one, or a melee weapon', () => {
    const shown = Object.values(CORE_WEAPONS).filter((w) => hold(w.id, w.magazine, 1).local.altState());
    expect(shown.map((w) => w.displayName).sort()).toEqual(['Assault Rifle', 'Deck-Sweeper', 'Freeze Ray', 'Oil Slicker', 'Plasma Rifle', 'Shotgun']);
  }, 30_000);
});
