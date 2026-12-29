import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { GameView } from '../src/game/view.ts';
import { cameraMask, drawnBy } from '../src/game/viewSeats.ts';

// (Node has no canvas: one that draws nothing.)
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};
(globalThis as { window?: unknown }).window ??= { addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout };

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe('a second player sits down, or leaves, while somebody stands in a flag\'s ring (view.ts retakeRing)', () => {
  const at = { x: 1, y: 0, z: 2 };
  const setup = () => {
    const engine = new NullEngine();
    engines.push(engine);
    const view = new GameView(engine);
    /** Which of `n` views draw a ring now, by the ring's pieces. */
    const seen = (n: number) => Array.from({ length: n }, (_, i) => view.scene.meshes.some((m) => m.name.startsWith('retakeRing_') && drawnBy(m.layerMask, cameraMask(i, n))));
    return { view, seen };
  };

  it('player 1\'s ring is in their view alone once there are two', () => {
    const { view, seen } = setup();
    view.setSeatSlots([3]);
    view.retakeRing(3, at, 1.3);
    expect(seen(1)).toEqual([true]);
    view.setSeats(2);
    view.setSeatSlots([3, 5]);
    // (Asked for every frame while they stand in it: modeHud.ts showRetake.)
    view.retakeRing(3, at, 1.3);
    expect(seen(2)).toEqual([true, false]);
  });

  it('player 2 leaves: their ring goes with them, player 1\'s stays', () => {
    const { view, seen } = setup();
    view.setSeats(2);
    view.setSeatSlots([3, 5]);
    view.retakeRing(5, at, 1.3);
    expect(seen(2)).toEqual([false, true]);
    view.setSeats(1, true);
    expect(view.retaking).toEqual([]);
    expect(seen(1)).toEqual([false]);
    view.retakeRing(3, at, 1.3);
    expect(seen(1)).toEqual([true]);
  });
});
