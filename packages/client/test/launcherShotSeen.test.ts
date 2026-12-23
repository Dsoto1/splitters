import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, WEAPONS_BY_SLOT, initPhysics, weaponCode, type GameEvent, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import { GameView } from '../src/game/view.ts';

/**
 * What the other players get of a gun that launches a projectile (CQ01-PROJ-SHOT, 2026-12-23): the real match's events of
 * one pull, through the real sound and flash code. Before, a rocket launcher across the yard fired without a sound or a
 * flash. The shooter's own page plays both from prediction and adds nothing at the match's word.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const LAUNCHERS = WEAPONS_BY_SLOT.filter((w) => w.kind === 'projectile');
const SHOOTER = 0;
/** The sound the content gives the gun. */
const fireSound = (id: string) => CORE_WEAPONS[id]!.view.sound ?? `fire.${id.replace('core.', '')}`;

/** The match's `shot` events of one pull of the trigger. */
function pull(id: string): Extract<GameEvent, { e: 'shot' }>[] {
  const def = CORE_WEAPONS[id]!;
  const match = new Match(makeMap([{ id: 'p', tile: 'core.platform', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.weapons.set(weaponCode(def), { def, mag: Math.max(1, def.magazine), reserve: 0, alt: 0, heat: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  const out: Extract<GameEvent, { e: 'shot' }>[] = [];
  for (let t = 0; t < 60; t++) {
    match.queueInputs(me.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: 0, pitch: 0.7, buttons: t < Math.max(2, (def.windupTicks ?? 0) + 2) ? BUTTON_FIRE : 0 } as PlayerInput]);
    for (const e of match.step()) if (e.e === 'shot') out.push(e);
  }
  expect(me.slot).toBe(SHOOTER);
  match.destroy();
  return out;
}

/** The sounds the page of the player in `slot` makes of them (`seat`: whose second player is in that slot). */
function sounds(events: GameEvent[], slot: number, seat?: number): string[] {
  const plays: string[] = [];
  const audio = new Proxy({}, { get: (_t, k) => (k === 'play' ? (id: string) => void plays.push(id) : () => undefined) });
  const page = Object.create(SessionAudio.prototype) as SessionAudio;
  const own = (s: number) => ({ slot: () => s, armorBreaks: { event: () => false }, from: () => ({}) });
  Object.assign(page, { audio, seats: seat === undefined ? [] : [own(seat)], localSlot: () => slot, armorBreaks: { event: () => false }, localOf: (s: number) => (s === slot || s === seat ? own(s) : null) });
  for (const e of events) page.event(e, () => [], 0);
  return plays;
}

/** The flashes an onlooker sees of them, by the plain star (what a far one is drawn as). */
function flashes(events: Extract<GameEvent, { e: 'shot' }>[], holds: string): number {
  let stars = 0;
  const muzzle = { node: {}, local: {} };
  const flash = { scaling: { setAll: () => void stars++ }, rotation: {}, material: {}, setEnabled: () => {} };
  const body = { root: { name: 'body', position: { x: 0, y: 0, z: 0 } }, muzzle, flash, weaponSlot: weaponCode(CORE_WEAPONS[holds]!) };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, { avatars: new Map([[SHOOTER, body]]), flashLights: { muzzle: () => {} }, muzzleAt: () => ({}), nearEye: () => ({ x: 500, y: 0, z: 0 }), remotePairFlashes: { left: 0, right: 0, skipped: 0 } });
  // (As session.ts asks before it.)
  for (const e of events) if (view.holds(e.s, CORE_WEAPONS[e.w]!)) view.remoteFlash(e.s, CORE_WEAPONS[e.w]!, !!e.alt, !!e.off);
  return stars;
}

describe('a gun that launches, fired by someone else', () => {
  for (const def of LAUNCHERS)
    it(`${def.id}: its own sound once a discharge, and its flash if it has one`, () => {
      const events = pull(def.id);
      const pulls = def.burst?.count ?? 1;
      expect(events).toHaveLength(pulls);
      const each = [fireSound(def.id), ...(def.view.cycle ? [def.view.cycle.sound] : [])];
      expect(sounds(events, 5)).toEqual(Array.from({ length: pulls }, () => each).flat());
      expect(flashes(events, def.id)).toBe(def.view.muzzle?.effect === 'none' ? 0 : pulls);
    });

  it('22 of the 26 have a flash', () => {
    expect(LAUNCHERS).toHaveLength(26);
    expect(LAUNCHERS.filter((w) => w.view.muzzle?.effect !== 'none')).toHaveLength(22);
  });

  it('the shooter\'s own page adds nothing, in either seat of a shared screen', () => {
    for (const id of ['core.rockets', 'core.nailgun', 'core.swarm']) {
      const events = pull(id);
      expect(sounds(events, SHOOTER), id).toEqual([]);
      expect(sounds(events, 5, SHOOTER), id).toEqual([]);
    }
  });

  it('swapped before the word came: heard, and no flash on the gun now in their hands', () => {
    const events = pull('core.nailgun');
    expect(sounds(events, 5)).toEqual([fireSound('core.nailgun')]);
    expect(flashes(events, 'core.rifle')).toBe(0);
  });
});
