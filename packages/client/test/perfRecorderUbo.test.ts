import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioSystem, type SoundDelay } from '../src/audio/audio.ts';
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

async function record(ubo: boolean | undefined, sound?: SoundDelay): Promise<{ settings: { renderer: string; uniformBuffers: boolean | null }; sound: { start: SoundDelay | null; end: SoundDelay | null } }> {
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
  const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'Apple M1 Pro', pos: null, server: null, shaders: 0, outsideMs: 0, ...(sound ? { sound } : {}), ...(ubo === undefined ? {} : { ubo }) }));
  for (let i = 0; i < 2; i++) {
    perfProbe.last = frame(20);
    rec.noteFrame({ draws: 10, meshes: 10, casters: 1, characters: 1, effects: 0 });
  }
  return rec.finish() as Awaited<ReturnType<typeof record>>;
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

describe("a recording says how late the browser plays sound (the owner's phone, 2 Jan 2027: sound reported late)", () => {
  it('at its start and its end, and null where no sound has started', { timeout: 60_000 }, async () => {
    const sound: SoundDelay = { base: 10, output: 180, rate: 48000, state: 'running' };
    expect((await record(true, sound)).sound).toEqual({ start: sound, end: sound });
    expect((await record(true)).sound).toEqual({ start: null, end: null });
  });

  it('read from the audio context in ms; null where the browser does not say', () => {
    const audio = new AudioSystem();
    expect(audio.delay()).toBeNull();
    (audio as unknown as { ctx: unknown }).ctx = { baseLatency: 0.0053, outputLatency: 0.1804, sampleRate: 48000, state: 'running' };
    expect(audio.delay()).toEqual({ base: 5, output: 180, rate: 48000, state: 'running' });
    (audio as unknown as { ctx: unknown }).ctx = { baseLatency: 0.0053, sampleRate: 44100, state: 'suspended' };
    expect(audio.delay()).toEqual({ base: 5, output: null, rate: 44100, state: 'suspended' });
  });
});
