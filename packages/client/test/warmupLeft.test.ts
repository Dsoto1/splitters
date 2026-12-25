// A match left while its warm-up still waits for the level or the props: the warm-up stops there. It went on, and made
// the splats' and the water's pictures again for a scene already gone, so nothing ever took them off the graphics card
// (seven or eight for each match left early; LEFT-EARLY-TEXTURES).
import { describe, expect, it, vi } from 'vitest';
import { GameView } from '../src/game/view.ts';

/** The parts of a view the warm-up touches first; anything it makes past the waits is counted. */
function view(o: { leaveDuring: 'level' | 'props' | 'frames' }) {
  let gone = false;
  let end = () => {};
  // (The view's own promise that it is left: GameView.left, ended first by dispose(). Every wait asks it too.)
  const left = new Promise<void>((r) => (end = r));
  const leave = () => {
    gone = true;
    end();
  };
  // Whatever it makes (its stage, the copies of guns and characters, an observer, the warm draws) goes through the
  // scene or one of the view's parts: each use of either but asking whether the scene is gone is noted.
  const used: string[] = [];
  const scene = new Proxy({}, { get: (_t, k) => (k === 'isDisposed' ? gone : void used.push(`scene.${String(k)}`)) });
  const made = vi.fn();
  const parts = {
    scene,
    left,
    levelMerge: Promise.resolve().then(() => (o.leaveDuring === 'level' ? leave() : undefined)),
    propBatches: { live: false, settled: async () => (o.leaveDuring === 'props' ? leave() : undefined) },
    afterFrames: async () => (o.leaveDuring === 'frames' ? leave() : undefined),
    scenario: { liquids: { fx: { warm: made } } },
  };
  const v = new Proxy(parts, { get: (t, k) => (k in t ? t[k as keyof typeof t] : void used.push(String(k))) });
  return { v, made, used };
}

describe('the loading gate\'s warm-up, the match left before it is over', () => {
  for (const leaveDuring of ['level', 'props', 'frames'] as const)
    it(`makes nothing more when the scene went while it waited (${leaveDuring})`, async () => {
      const { v, made, used } = view({ leaveDuring });
      await expect(GameView.prototype.prewarm.call(v as unknown as GameView, [])).resolves.toBe(0);
      expect(made).not.toHaveBeenCalled();
      expect(used).toEqual([]);
    });
});
