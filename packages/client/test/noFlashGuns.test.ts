import { afterEach, describe, expect, it, vi } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { OwnStar } from '../src/game/muzzleVisuals.ts';
import { GameView } from '../src/game/view.ts';

/**
 * A gun set to no muzzle flash (`view.muzzle.effect: none`: a bow, a harpoon, a taser, the Repulsion Cannon) shows none,
 * neither the pack's nor the plain star, and lights no wall (NO-FLASH-GUNS, 2026-12-22): "no pack flash for it" was read
 * as "the pack isn't in", which draws the star. The real GameView.kick and remoteFlash on a bare view that only counts.
 */
const NONE = Object.values(CORE_WEAPONS).filter((w) => w.view.muzzle?.effect === 'none').map((w) => w.id);
type How = 'own view' | 'own view, another player on the screen' | 'third person' | 'an onlooker';
const HOWS: How[] = ['own view', 'own view, another player on the screen', 'third person', 'an onlooker'];

/** One shot of `id`: the stars and pack flashes drawn, the lights lit, and your own star lit for the next frame. `pack`: the pack's flashes are loaded. */
function shot(id: string, how: How, pack: boolean) {
  const seen = { stars: 0, rigs: 0, lights: 0 };
  const flash = () => ({ scaling: { setAll: () => void seen.stars++ }, rotation: {}, material: {}, setEnabled: () => {} });
  const rig = () => ({ fire: () => (pack ? (seen.rigs++, true) : false) });
  const muzzle = { node: {}, local: {} };
  // (The onlooker is far: the pack's flash there needs a scene; the star is what a far or unloaded one falls back to.)
  const body = { anim: { trigger: () => {} }, root: { name: 'body', position: { x: 0, y: 0, z: 0 } }, muzzle, flash: flash(), hiddenSelf: how === 'own view' };
  const first = how !== 'third person';
  const seat = { index: 0, viewRoot: { isEnabled: () => first }, flashGate: { allow: () => true }, kickAmount: 0, kickAmount2: 0, flashRig: rig(), flashRig2: rig(), flash: flash(), flash2: flash(), ownStar: new OwnStar(), ownStar2: new OwnStar() };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    seat, seats: how === 'own view, another player on the screen' ? [seat, { index: 1 }] : [seat], seatOfSlot: (s: number) => (s === 0 ? 0 : -1),
    avatars: new Map([[0, body]]), scene: { activeCamera: null }, ownFlashes: { left: 0, right: 0, skipped: 0 }, remotePairFlashes: { left: 0, right: 0, skipped: 0 },
    flashLights: { muzzle: () => void seen.lights++ }, muzzleAt: () => ({}), localMuzzle: () => ({}), nearEye: () => ({ x: 500, y: 0, z: 0 }), pairShown: () => false,
    ejectCasing: () => {}, ejectCasingFrom: () => {},
  });
  const def = CORE_WEAPONS[id]!;
  if (how === 'an onlooker') view.remoteFlash(0, def);
  else view.kick(def, false, 0, { off: false, tick: 1, paired: false });
  return { ...seen, lit: seat.ownStar.draws(performance.now()), kicked: seat.kickAmount > 0 };
}

describe('a gun set to no muzzle flash shows none', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('is what the content says of these seven', () => {
    expect(NONE.sort()).toEqual(['core.barrier_foam', 'core.crossbow', 'core.emp', 'core.harpoon_bolter', 'core.heart_taser', 'core.repulsion', 'core.scorpio_carbine']);
  });

  for (const id of NONE)
    for (const how of HOWS)
      for (const pack of [true, false])
        it(`${id}, ${how}${pack ? '' : ', the flash pack not in'}`, () => {
          expect(shot(id, how, pack)).toEqual({ stars: 0, rigs: 0, lights: 0, lit: false, kicked: how !== 'an onlooker' });
        });

  it('and a gun that has one still flashes, with its light, in all of them', () => {
    for (const id of ['core.rifle', 'core.launcher', 'core.nailgun'])
      for (const how of HOWS)
        for (const pack of [true, false]) {
          const s = shot(id, how, pack);
          expect(s.lights, `${id}, ${how}`).toBe(1);
          expect(s.stars + s.rigs, `${id}, ${how}`).toBeGreaterThan(0);
          if (how.startsWith('own view')) expect(s.lit, `${id}, ${how}`).toBe(!pack);
        }
  });
});
