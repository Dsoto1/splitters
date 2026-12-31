import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it } from 'vitest';
import { BloodVisuals } from '../src/game/bloodVisuals.ts';
import { GameView } from '../src/game/view.ts';
import { DEFAULT_MASK, cameraMask, drawnBy } from '../src/game/viewSeats.ts';

/**
 * Your own blood (PALE-BALL): it is thrown from your chest, half a metre from your eyes, so its mist and drops were balls
 * across your picture whenever you were shot. Your own view leaves it out, as it does your body; everyone else's has it.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const at = { x: 0, y: 1.1, z: 0 };
const dir = { x: 1, y: 0, z: 0 };

/** A view as far as blood goes: `avatars` by slot, `n` seats. */
function bled(n: number, avatar: Record<string, unknown>, how: (v: GameView) => void) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const landed: string[] = [];
  const blood = new BloodVisuals(scene, () => ({ raycast: () => ({ dist: 1, normal: { x: -1, y: 0, z: 0 } }) }) as never, { land: (look: string) => landed.push(look), count: 0 } as never);
  const view = Object.create(GameView.prototype) as GameView;
  const set = { blood, avatars: new Map([[3, { blood: null, ...avatar }]]), seats: Array.from({ length: n }, (_, index) => ({ index })), physics: null, impacts: { puff: () => {}, hit: () => {} }, accent: () => {}, movingRagdolls: () => [], restingBodyOnRay: () => null, landsDrawn: 0 };
  for (const [k, value] of Object.entries(set)) Object.defineProperty(view, k, { value, writable: true });
  how(view);
  const drawn = scene.meshes.filter((m) => m.name === 'bloodMist' || m.name === 'bloodDrop');
  return { landed, drawn, seenBy: Array.from({ length: n }, (_, i) => drawn.filter((m) => drawnBy(m.layerMask, cameraMask(i, n))).length) };
}

const round = (v: GameView) => void v.landRound({ eye: { x: -9, y: 1.1, z: 0 }, to: at, victim: 3, zone: 0, strength: 1 });
const ways: [string, (v: GameView) => void][] = [
  ['a round', round],
  ['a blade', (v) => v.bleed(3, at, dir, 1.4)],
];

describe('your own blood', () => {
  for (const [name, how] of ways) {
    it(`${name}: not in your own view, one player`, () => {
      const r = bled(1, { hiddenSelf: true }, how);
      expect(r.drawn.length).toBeGreaterThan(1);
      expect(r.seenBy).toEqual([0]);
      expect(r.landed.length, 'the splat behind you stays').toBeGreaterThan(0);
    });
    it(`${name}: on a split screen only the player hit is without it`, () => {
      const r = bled(4, { ownSeat: 2 }, how);
      expect(r.seenBy).toEqual([r.drawn.length, r.drawn.length, 0, r.drawn.length]);
    });
    it(`${name}: anyone else's blood is in every view`, () => {
      const r = bled(2, { ownSeat: -1 }, how);
      expect(r.seenBy).toEqual([r.drawn.length, r.drawn.length]);
      expect(bled(1, {}, how).seenBy[0]).toBeGreaterThan(1);
    });
  }

  it('a drop or puff used again for someone else is seen again', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const blood = new BloodVisuals(scene, () => null);
    blood.hit(at, dir, 1, null, 0);
    blood.update(5);
    blood.hit(at, dir, 1, null);
    const masks = scene.meshes.filter((m) => (m.name === 'bloodMist' || m.name === 'bloodDrop') && m.isEnabled()).map((m) => m.layerMask);
    expect(masks.length).toBeGreaterThan(1);
    expect(new Set(masks)).toEqual(new Set([DEFAULT_MASK]));
  });
});
