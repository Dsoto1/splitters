import { afterEach, describe, expect, it, vi } from 'vitest';
import { HITCH_MS } from '../src/game/perfOverlay.ts';
import { perfProbe } from '../src/game/perfProbe.ts';

/**
 * PERF-F3 (docs/perf/2026-12-20-arsenal-long-frame.md): the F3 overlay turns the probe on inside a frame (session.ts
 * checks `perfProbe.on` at the frame's top, then sets the overlay visible, then closes the frame when the probe is on).
 * That frame was never begun, so it was measured from frameStart 0 (the page's age: the arsenal flow's 38–41 s
 * "worst frame") or, on a reopen, from the last frame measured before (the time the overlay was hidden).
 */

// One frame as session.ts runs it: the probe's check at the top, then whatever turns it on or off, then the close.
const frame = (start: number, work = 5, during?: () => void): number => {
  if (perfProbe.on) perfProbe.beginFrame(start);
  during?.();
  if (perfProbe.on) perfProbe.endFrame(start + work);
  return start + 16;
};

afterEach(() => {
  perfProbe.use('overlay', false);
  perfProbe.use('record', false);
  perfProbe.reset();
  // A fresh page: no frame measured yet.
  perfProbe.frameStart = 0;
});

describe('the frame probe, turned on inside a frame', () => {
  it('records no frame measured from the page start (F3 at a page age of 40 s)', () => {
    let t = 40_000;
    for (let i = 0; i < 3; i++) t = frame(t);
    // The F3 frame: the overlay comes on between the frame's top and its close.
    t = frame(t, 5, () => {
      perfProbe.frames = [];
      perfProbe.use('overlay', true);
    });
    for (let i = 0; i < 5; i++) t = frame(t);
    const dts = perfProbe.frames.map((f) => f.dt);
    expect(dts.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...dts)).toBeLessThan(HITCH_MS);
    expect(perfProbe.frames.filter((f) => f.dt > HITCH_MS)).toHaveLength(0);
    expect(Math.max(...perfProbe.frames.map((f) => f.js))).toBeLessThan(HITCH_MS);
  });

  it('records no frame spanning the time it was off (closed 15 s, opened again)', () => {
    let t = 40_000;
    t = frame(t, 5, () => perfProbe.use('overlay', true));
    for (let i = 0; i < 5; i++) t = frame(t);
    t = frame(t, 5, () => perfProbe.use('overlay', false));
    t += 15_000;
    t = frame(t, 5, () => {
      perfProbe.frames = [];
      perfProbe.use('overlay', true);
    });
    for (let i = 0; i < 5; i++) t = frame(t);
    const dts = perfProbe.frames.map((f) => f.dt);
    expect(dts.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...dts)).toBeLessThan(HITCH_MS);
    expect(Math.max(...perfProbe.frames.map((f) => f.js))).toBeLessThan(HITCH_MS);
  });

  it('a recording turned on between frames measures its first frame as before', () => {
    let t = 40_000;
    perfProbe.use('record', true);
    for (let i = 0; i < 4; i++) t = frame(t, 7);
    expect(perfProbe.frames.map((f) => f.dt)).toEqual([16, 16, 16]);
    expect(perfProbe.frames.map((f) => f.js)).toEqual([7, 7, 7]);
    expect(perfProbe.last?.dt).toBe(16);
  });

  it('a real long frame is still recorded once the probe is on', () => {
    let t = 40_000;
    t = frame(t, 5, () => perfProbe.use('overlay', true));
    t = frame(t);
    t = frame(t, 300) + 300;
    t = frame(t);
    t = frame(t);
    const dts = perfProbe.frames.map((f) => f.dt);
    expect(dts).toContain(316);
    expect(perfProbe.frames.filter((f) => f.dt > HITCH_MS)).toHaveLength(1);
  });
});

describe('the overlay and its report after F3', () => {
  it('count no hitch and no long frame from the frame F3 came on in', async () => {
    // The overlay's lines read the memory readout (DOM node count) and the drawn size; the copied report reads the
    // same perfProbe.frames as these lines and the first test.
    vi.stubGlobal('document', { getElementsByTagName: () => [] });
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('innerWidth', 960);
    vi.stubGlobal('innerHeight', 540);
    const { PerfOverlay } = await import('../src/game/perfOverlay.ts');
    const overlay = new PerfOverlay();
    let t = 40_000;
    for (let i = 0; i < 3; i++) t = frame(t);
    t = frame(t, 5, () => (overlay.visible = true));
    for (let i = 0; i < 5; i++) t = frame(t);
    const lines = overlay.lines();
    expect(lines.hitches).toMatch(/^0 over/);
    expect(lines.fps).toMatch(/worst 16 ms/);
    overlay.visible = false;
    vi.unstubAllGlobals();
  });
});
