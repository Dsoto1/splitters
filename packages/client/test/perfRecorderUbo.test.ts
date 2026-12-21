import { afterEach, describe, expect, it, vi } from 'vitest';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';
// @ts-expect-error a plain .mjs tool
import { readRecording } from '../../../tools/perf/safari-capture.mjs';

/**
 * SAF-UBO (GPT's answer, 2026-12-21; docs/perf/2026-12-21-saf-webgpu-feasibility.md): a recording says which uniform path
 * the engine drew with (Babylon turns uniform buffers off on some browsers, Chrome on macOS among them), beside the
 * renderer, so two captures can be told apart; one made before the field says "unknown", not a guess.
 */
const frame = (dt: number): FrameSample => ({ dt, sim: 0, ticks: 0, batch: 0, msg: 0, js: dt * 0.5, render: dt * 0.3, sys: [], n: [] });

afterEach(() => {
  vi.unstubAllGlobals();
  for (const who of [...perfProbe.users]) perfProbe.use(who, false);
  perfProbe.reset();
});

async function record(ubo: boolean | undefined): Promise<{ settings: { renderer: string; uniformBuffers: boolean | null } }> {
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
  const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'Apple M1 Pro', pos: null, server: null, shaders: 0, outsideMs: 0, ...(ubo === undefined ? {} : { ubo }) }));
  for (let i = 0; i < 2; i++) {
    perfProbe.last = frame(20);
    rec.noteFrame({ draws: 10, meshes: 10, casters: 1, characters: 1, effects: 0 });
  }
  return rec.finish() as { settings: { renderer: string; uniformBuffers: boolean | null } };
}

describe('a recording names its uniform path', () => {
  it('with and without uniform buffers, beside the renderer', { timeout: 60_000 }, async () => {
    expect((await record(false)).settings).toMatchObject({ renderer: 'Apple M1 Pro', uniformBuffers: false });
    expect((await record(true)).settings).toMatchObject({ uniformBuffers: true });
    expect((await record(undefined)).settings.uniformBuffers).toBeNull();
  });

  it('the capture reader prints it, and "unknown" for a capture made before the field', () => {
    const base = { seconds: 1, secondFields: ['frames', 'frameAvg'], perSecond: [[60, 16]], match: { map: 'st_johns' }, machine: { browser: 'Safari' } };
    expect(readRecording({ ...base, settings: { renderer: 'x', uniformBuffers: false } }).uniformBuffers).toBe('off');
    expect(readRecording({ ...base, settings: { renderer: 'x', uniformBuffers: true } }).uniformBuffers).toBe('on');
    expect(readRecording({ ...base, settings: { renderer: 'x' } }).uniformBuffers).toBe('unknown');
  });
});
