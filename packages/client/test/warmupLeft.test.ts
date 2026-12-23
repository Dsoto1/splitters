// A match left while its warm-up still waits for the level or the props: the warm-up stops there. It went on, and made
// the splats' and the water's pictures again for a scene already gone, so nothing ever took them off the graphics card
// (seven or eight for each match left early; LEFT-EARLY-TEXTURES).
import { describe, expect, it, vi } from 'vitest';
import { GameView } from '../src/game/view.ts';

/** The parts of a view the warm-up touches first; anything it makes past the waits is counted. */
function view(o: { leaveDuring: 'level' | 'props' | 'frames' }) {
  const scene = { isDisposed: false };
  const leave = () => void (scene.isDisposed = true);
  const made = vi.fn();
  const v = {
    scene,
    levelMerge: Promise.resolve().then(() => (o.leaveDuring === 'level' ? leave() : undefined)),
    propBatches: { live: false, settled: async () => (o.leaveDuring === 'props' ? leave() : undefined) },
    afterFrames: async () => (o.leaveDuring === 'frames' ? leave() : undefined),
    scenario: { liquids: { fx: { warm: made } } },
  };
  return { v, made };
}

describe('the loading gate\'s warm-up, the match left before it is over', () => {
  for (const leaveDuring of ['level', 'props', 'frames'] as const)
    it(`makes nothing more when the scene went while it waited (${leaveDuring})`, async () => {
      const { v, made } = view({ leaveDuring });
      await expect(GameView.prototype.prewarm.call(v as unknown as GameView, [])).resolves.toBe(0);
      expect(made).not.toHaveBeenCalled();
    });
});
