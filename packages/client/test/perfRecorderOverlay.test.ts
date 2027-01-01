import { afterEach, expect, it, vi } from 'vitest';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';

/** The performance display (F3) costs time in the pictures a recording counts: the file says whether it was up, at the start and at the end. */
const frame = (dt: number): FrameSample => ({ dt, sim: 0, ticks: 0, batch: 0, msg: 0, js: dt * 0.5, render: dt * 0.3, sys: [], n: [] });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const who of [...perfProbe.users]) perfProbe.use(who, false);
  perfProbe.reset();
});

async function record(atStart: boolean | undefined, atEnd: boolean | undefined): Promise<unknown> {
  const target = { addEventListener: () => undefined, removeEventListener: () => undefined };
  vi.stubGlobal('document', { ...target, hidden: false, getElementsByTagName: () => [] });
  vi.stubGlobal('window', target);
  vi.stubGlobal('screen', { width: 1920, height: 1080 });
  vi.stubGlobal('innerWidth', 1920);
  vi.stubGlobal('innerHeight', 958);
  vi.stubGlobal('devicePixelRatio', 2);
  vi.stubGlobal('__APP_VERSION__', '0.0.0');
  vi.stubGlobal('__ASSET_VERSION__', 'test');
  const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  let overlay = atStart;
  const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'x', pos: null, server: null, shaders: 0, outsideMs: 0, ...(overlay === undefined ? {} : { overlay }) }));
  // (The start is what stood when the first second closed.)
  for (let i = 0; i < 60; i++) {
    now += 20;
    perfProbe.last = frame(20);
    rec.noteFrame({ draws: 10, meshes: 10, casters: 1, characters: 1, effects: 0 });
  }
  overlay = atEnd;
  return (rec.finish() as { settings: unknown }).settings;
}

it('a recording says whether the F3 display was up at the start and at the end', { timeout: 60_000 }, async () => {
  expect(await record(true, false)).toMatchObject({ overlay: true, overlayAtEnd: false });
  expect(await record(false, true)).toMatchObject({ overlay: false, overlayAtEnd: true });
  expect(await record(undefined, undefined)).toMatchObject({ overlay: null, overlayAtEnd: null });
});
