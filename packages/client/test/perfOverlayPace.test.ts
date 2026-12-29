import { afterEach, describe, expect, it, vi } from 'vitest';
import { OVERLAY_EVERY_MS, PerfOverlay } from '../src/game/perfOverlay.ts';
import { Hud } from '../src/game/hud.ts';
import { perfProbe } from '../src/game/perfProbe.ts';

/** The performance display (F3) was worked out and written anew with every picture: 0.4 ms of the pictures it measures. */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function clock() {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  return (ms: number) => (now += ms);
}

describe('the performance display', () => {
  it('writes its text a few times a second, at once when it comes up, and hides at once', () => {
    const pass = clock();
    let text = '';
    let writes = 0;
    let asked = 0;
    const perf = {
      hidden: true,
      get textContent() {
        return text;
      },
      set textContent(v: string) {
        text = v;
        writes++;
      },
    };
    const hud = { perf, perfAt: -Infinity };
    const draw = (visible: boolean, n: number) => Hud.prototype.renderPerf.call(hud as unknown as Hud, visible, { n }, null, () => (asked++, ['  Dunmore        flank']));
    draw(true, 0);
    expect(writes).toBe(1);
    for (let i = 1; i <= 60; i++) {
      pass(1000 / 60);
      draw(true, i);
    }
    expect(writes).toBeLessThanOrEqual(1 + 1000 / OVERLAY_EVERY_MS);
    expect(writes).toBeGreaterThanOrEqual(1000 / OVERLAY_EVERY_MS - 1);
    draw(false, 61);
    expect(perf.hidden).toBe(true);
    draw(true, 62);
    expect(text).toMatch(/62\n\nbots\n  Dunmore        flank$/);
    // The bots' list is worded for what is written, never beside it.
    expect(asked).toBe(writes);
  });

  it('works its lines out as often as they are shown, and afresh when it is switched on again', () => {
    const pass = clock();
    vi.stubGlobal('document', { getElementsByTagName: () => [] });
    const overlay = new PerfOverlay();
    overlay.visible = true;
    const first = overlay.lines();
    pass(OVERLAY_EVERY_MS / 2);
    expect(overlay.lines()).toBe(first);
    pass(OVERLAY_EVERY_MS);
    expect(overlay.lines()).not.toBe(first);
    const last = overlay.lines();
    overlay.visible = false;
    overlay.visible = true;
    expect(overlay.lines()).not.toBe(last);
    overlay.visible = false;
    expect(perfProbe.on).toBe(false);
  });
});
