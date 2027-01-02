import { describe, expect, it } from 'vitest';
import { deviceBudget, highEffects, highTargetsMB, supportedSamples } from '../src/game/deviceBudget.ts';
import { trimTargetCaches } from '../src/game/atmosphere.ts';

/** GPT audit DS02/DS03 (docs/audits/gpt/DISPLAY.md on wip/gpt-engine-audit b9c820bd): High's samples and targets. */
const small = deviceBudget({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0, deviceMemory: 2 });
const gl = { maxSamples: 4, drawBuffers: true, webgl2: true, webgpu: false };
const FULL_HD = 1920 * 1080;
const r2 = (x: number) => Math.round(x * 100) / 100;

describe("High's samples on a small device (GPT audit DS02)", () => {
  it("reproduces the audit's budget: 112.5 MiB for targets; 4 samples at 320×180, 2 at full HD (71.19 MiB counted)", () => {
    expect(small.gpuBudgetMB! * 0.25).toBe(112.5);
    expect(highEffects(small, { ...gl, pixels: 320 * 180 }).samples).toBe(4);
    const fresh = highEffects(small, { ...gl, pixels: FULL_HD });
    expect(fresh.samples).toBe(2);
    expect(r2(highTargetsMB(FULL_HD, 2, false))).toBe(71.19);
    // What the card made for that request: 4 samples (it has no 2), 118.65 MiB, past the 112.5.
    expect(r2(highTargetsMB(FULL_HD, 4, false))).toBe(118.65);
  });

  it('picks only a count the card gives exactly: with only 4, full HD falls back to 1 sample (FXAA), counted as made', () => {
    const fx = highEffects(small, { ...gl, pixels: FULL_HD, supported: [4] });
    expect(fx.samples).toBe(1);
    expect(fx.estimateMB).toBe(Math.round(highTargetsMB(FULL_HD, 1, false)));
    // Where 2 exists, 2; at 320×180, 4.
    expect(highEffects(small, { ...gl, pixels: FULL_HD, supported: [2, 4] }).samples).toBe(2);
    expect(highEffects(small, { ...gl, pixels: 320 * 180, supported: [4] }).samples).toBe(4);
  });

  it("a phone or tablet with 8 GB (an Android one counts as a desktop for its textures) draws no ambient occlusion, so its samples reach the scene; a desktop keeps it", () => {
    // The owner's phone, 2 Jan 2027: Chrome asked for desktop sites, 8 GB, High at 1070 x 513. The occlusion's pre-pass holds one sample.
    const phone = deviceBudget({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', maxTouchPoints: 5, deviceMemory: 8 });
    expect(phone).toEqual({ kind: 'desktop', textureCap: null, gpuBudgetMB: null });
    const at = { ...gl, pixels: 1070 * 513, supported: [4] };
    expect(highEffects(phone, { ...at, touch: true })).toMatchObject({ ssao: false, samples: 4 });
    expect(highEffects(phone, { ...at, touch: false })).toMatchObject({ ssao: true, samples: 4 });
    expect(highEffects(phone, at).ssao).toBe(true);
  });

  it('reads back what GL gives: a count the card rounds up is not supported', () => {
    // A card listing 2 and 4 for colour but giving 4 when asked for 2 (as SwiftShader did in the audit), 4 for depth.
    const made = new Map<unknown, number>();
    let bound: unknown = null;
    const fake = {
      RGBA16F: 1,
      DEPTH24_STENCIL8: 2,
      RENDERBUFFER: 3,
      SAMPLES: 4,
      RENDERBUFFER_SAMPLES: 5,
      RENDERBUFFER_BINDING: 6,
      getInternalformatParameter: (_t: number, f: number) => (f === 1 ? new Int32Array([4, 2]) : new Int32Array([4, 2])),
      createRenderbuffer: () => ({}),
      deleteRenderbuffer: () => {},
      getParameter: () => bound,
      bindRenderbuffer: (_t: number, rb: unknown) => (bound = rb),
      renderbufferStorageMultisample: (_t: number, n: number) => made.set(bound, n === 2 ? 4 : n),
      getRenderbufferParameter: () => made.get(bound),
    } as unknown as WebGL2RenderingContext;
    expect(supportedSamples(fake)).toEqual([4]);
    expect(supportedSamples(null)).toBeNull();
  });
});

describe("High's targets through many sizes (GPT audit DS03)", () => {
  /** A post-process with Babylon's cache: one target per size it was drawn at, the current one in use. */
  function postProcess(sizes: number, current: number) {
    const freed: number[] = [];
    const cache = Array.from({ length: sizes }, (_, i) => ({ texture: { id: i, dispose: () => freed.push(i) } }));
    return { pp: { _textureCache: cache, _textures: { data: [cache[current]!.texture], length: 1 } }, freed };
  }

  it('after a resize, every size but the one in use is let go (Babylon kept each for 100 more frames)', () => {
    // 30 sizes of a drag, on two post-processes of one camera (and the same one on a second camera, counted once).
    const a = postProcess(30, 29);
    const b = postProcess(30, 29);
    const scene = { cameras: [{ _postProcesses: [a.pp, b.pp, null] }, { _postProcesses: [a.pp] }] };
    expect(trimTargetCaches(scene)).toBe(58);
    expect(a.pp._textureCache).toHaveLength(1);
    expect(b.pp._textureCache).toHaveLength(1);
    expect(a.freed).toHaveLength(29);
    expect(a.freed).not.toContain(29);
    // Nothing left to let go: a second call frees nothing.
    expect(trimTargetCaches(scene)).toBe(0);
  });
});
