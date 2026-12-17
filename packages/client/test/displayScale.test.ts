import { afterEach, describe, expect, it, vi } from 'vitest';
import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { effectiveRenderRatio, setRenderRatioCap, type RenderScale } from '../src/game/graphicsSettings.ts';
import { watchDisplayScale } from '../src/game/displayScale.ts';

/**
 * GPT audit DS01 (docs/audits/gpt/DISPLAY.md on wip/gpt-engine-audit b9c820bd): a change of the screen's pixel ratio
 * could override the chosen render scale. Babylon's own `resize` (the real AbstractEngine code, run here on a canvas
 * with a CSS size) multiplies the hardware scaling level by old ÷ new pixel ratio when `adaptToDeviceRatio` is on, as
 * the game's WebGL engine has it.
 */

/** A window with a pixel ratio, a CSS size, resize events and `(resolution)` queries that can be made to change. */
function fakeWindow(dpr: number) {
  const w = Object.assign(new EventTarget(), { devicePixelRatio: dpr, innerWidth: 0, innerHeight: 0 });
  const queries: EventTarget[] = [];
  const matchMedia = (q: string) => {
    const m = Object.assign(new EventTarget(), { media: q, matches: true });
    queries.push(m);
    return m as unknown as MediaQueryList;
  };
  /** The pixel ratio changes (zoom, another screen): the armed queries fire; no resize event (as in Chromium's emulation). */
  const setDpr = (d: number) => {
    w.devicePixelRatio = d;
    for (const q of queries.splice(0)) q.dispatchEvent(new Event('change'));
  };
  return { w: Object.assign(w, { matchMedia }), setDpr };
}

/** An engine running Babylon's real resize on a canvas whose CSS size the test sets; created as `new Engine(canvas, true, …, true)` is. */
function engineOn(dpr: number) {
  const canvas = { width: 0, height: 0, clientWidth: 0, clientHeight: 0, getBoundingClientRect: () => ({ width: canvas.clientWidth, height: canvas.clientHeight }) };
  const e = Object.create(AbstractEngine.prototype) as AbstractEngine & Record<string, unknown>;
  Object.assign(e, { _renderingCanvas: canvas, adaptToDeviceRatio: true, _hardwareScalingLevel: 1 / dpr, _lastDevicePixelRatio: dpr, scenes: [], onResizeObservable: { hasObservers: () => false } });
  return { e, canvas };
}

let restore: (() => void) | null = null;
/** Babylon reads the global window and document; the test's window stands in. */
function useGlobals(w: object) {
  vi.stubGlobal('window', w);
  vi.stubGlobal('document', {});
  restore = () => vi.unstubAllGlobals();
}
afterEach(() => {
  restore?.();
  restore = null;
  setRenderRatioCap(null);
});

const SCALES: RenderScale[] = ['performance', 'sharp', 'auto', 'native'];
const TRANSITIONS: [number, number][] = [
  [1, 2],
  [2, 1],
  [1.25, 2],
];

/** GPT's procedure: a page at the first ratio, resized to 656×368, the ratio changed, resized to 640×360. */
function oldPath(scale: RenderScale, from: number, to: number): [number, number] {
  const { w } = fakeWindow(from);
  useGlobals(w);
  const { e, canvas } = engineOn(from);
  // main.ts before the fix: the scale applied once, then every resize only calls the engine.
  e.setHardwareScalingLevel(1 / effectiveRenderRatio(scale, from));
  [canvas.clientWidth, canvas.clientHeight] = [656, 368];
  e.resize();
  w.devicePixelRatio = to;
  [canvas.clientWidth, canvas.clientHeight] = [640, 360];
  e.resize();
  restore?.();
  restore = null;
  return [canvas.width, canvas.height];
}

describe('the render scale through a change of pixel ratio (GPT audit DS01)', () => {
  it("reproduces the audit's table on the old path: Babylon's own adaptation overrides the setting", () => {
    const got = Object.fromEntries(SCALES.map((s) => [s, TRANSITIONS.map(([a, b]) => oldPath(s, a, b).join('×'))]));
    expect(got).toEqual({
      performance: ['960×540', '240×135', '768×432'],
      sharp: ['1280×720', '320×180', '1024×576'],
      auto: ['1280×720', '400×225', '1280×720'],
      native: ['1280×720', '640×360', '1280×720'],
    });
  });

  for (const scale of SCALES) {
    for (const [from, to] of TRANSITIONS) {
      it(`${scale}, ${from} → ${to}: the setting's size after the change, within a pixel`, () => {
        const { w, setDpr } = fakeWindow(from);
        useGlobals(w);
        const { e, canvas } = engineOn(from);
        const watch = watchDisplayScale(e, { scale: () => scale, win: w as unknown as Window });
        [canvas.clientWidth, canvas.clientHeight] = [656, 368];
        w.dispatchEvent(new Event('resize'));
        // The ratio alone changes (zoom, another screen): applied at once, before any resize event.
        setDpr(to);
        const r = effectiveRenderRatio(scale, to);
        expect(Math.abs(canvas.width - 656 * r)).toBeLessThanOrEqual(1);
        [canvas.clientWidth, canvas.clientHeight] = [640, 360];
        w.dispatchEvent(new Event('resize'));
        expect(Math.abs(canvas.width - 640 * r)).toBeLessThanOrEqual(1);
        expect(Math.abs(canvas.height - 360 * r)).toBeLessThanOrEqual(1);
        expect(e.adaptToDeviceRatio).toBe(false);
        watch.dispose();
      });
    }
  }

  it('fullscreen and back, and a split match capping and freeing the scale, each land on the setting within a pixel', () => {
    const { w } = fakeWindow(2);
    useGlobals(w);
    const { e, canvas } = engineOn(2);
    const watch = watchDisplayScale(e, { scale: () => 'native', win: w as unknown as Window });
    const size = (cw: number, ch: number) => {
      [canvas.clientWidth, canvas.clientHeight] = [cw, ch];
      w.dispatchEvent(new Event('resize'));
    };
    const near = (cw: number, ch: number, ratio: number) => {
      expect(Math.abs(canvas.width - cw * ratio)).toBeLessThanOrEqual(1);
      expect(Math.abs(canvas.height - ch * ratio)).toBeLessThanOrEqual(1);
    };
    size(1440, 900);
    near(1440, 900, 2);
    size(1920, 1200); // fullscreen
    near(1920, 1200, 2);
    setRenderRatioCap(1.25); // a split match's step down
    w.dispatchEvent(new Event('tiletrigger:render-scale'));
    near(1920, 1200, 1.25);
    size(1440, 900); // out of fullscreen, still capped
    near(1440, 900, 1.25);
    setRenderRatioCap(null); // the split match ends
    w.dispatchEvent(new Event('tiletrigger:render-scale'));
    near(1440, 900, 2);
    expect(watch.state()).toEqual({ ratio: 2, dpr: 2, scale: 'native' });
    watch.dispose();
  });
});

describe('a choice whose write to storage fails (GPT audit DS04)', () => {
  /** localStorage that holds `auto` and, while `blocked`, throws on every write. */
  function store() {
    const data = new Map<string, string>([['tiletrigger.renderScale', 'auto']]);
    const s = {
      blocked: true,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (s.blocked) throw new DOMException('quota', 'QuotaExceededError');
        data.set(k, v);
      },
      data,
    };
    return s;
  }

  it('Performance applies at once for the visit (1080×675 at 1440×900, ratio 2), Options is told it was not saved, and a later save stores it', async () => {
    const ls = store();
    const { w } = fakeWindow(2);
    useGlobals(Object.assign(w, { localStorage: ls }));
    vi.stubGlobal('localStorage', ls);
    const gs = await import('../src/game/graphicsSettings.ts');
    // The old path: the setting read straight from storage after the failed write, so it stayed Auto (1800×1125).
    expect(effectiveRenderRatio(ls.getItem('tiletrigger.renderScale') as RenderScale, 2) * 1440).toBe(1800);
    const { e, canvas } = engineOn(2);
    [canvas.clientWidth, canvas.clientHeight] = [1440, 900];
    const watch = watchDisplayScale(e, { scale: gs.loadRenderScale, win: w as unknown as Window });
    expect([canvas.width, canvas.height]).toEqual([1800, 1125]);
    // Performance chosen with writes rejected: not stored, but live.
    expect(gs.saveRenderScale('performance')).toBe(false);
    expect(gs.saveFrameCap(30)).toBe(false);
    expect(gs.loadRenderScale()).toBe('performance');
    expect([canvas.width, canvas.height]).toEqual([1080, 675]);
    expect(gs.unsavedSettings()).toEqual(expect.arrayContaining(['tiletrigger.renderScale', 'tiletrigger.frameCap']));
    expect(ls.data.get('tiletrigger.renderScale')).toBe('auto');
    // Writes work again: the next choice is stored and nothing is left unsaved for it.
    ls.blocked = false;
    expect(gs.saveRenderScale('performance')).toBe(true);
    expect(ls.data.get('tiletrigger.renderScale')).toBe('performance');
    expect(gs.unsavedSettings()).not.toContain('tiletrigger.renderScale');
    expect([canvas.width, canvas.height]).toEqual([1080, 675]);
    watch.dispose();
  });
});
