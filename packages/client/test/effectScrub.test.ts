import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { EffectFallbacks } from '@babylonjs/core/Materials/effectFallbacks';
import { scrubCompiledEffects } from '../src/effectScrub.ts';

/**
 * A match's end lets go of its scene in the engine's shader cache. A shader still compiling then needs its callbacks until
 * it is done; it lets go as soon as it is, or has failed. (It kept them, and with them the whole scene, until the next
 * match ended: the page's last match stayed in memory at the menu.)
 */
type Ctx = { isParallelCompiled: boolean; onCompiled?: () => void };
type Held = { _processCodeAfterIncludes?: unknown; _processFinalCode?: unknown; _fallbacks?: unknown; onCompiled: unknown; onError: unknown };

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.useRealTimers();
});

/** An engine that compiles in the background, as WebGL does where the browser offers it: nothing is ready before `state` says so. */
function backgroundEngine() {
  const engine = new NullEngine();
  engines.push(engine);
  const state: { compile: 'going' | 'done' | 'failed' } = { compile: 'going' };
  const e = engine as unknown as { createPipelineContext(c: unknown): Ctx; _isRenderingStateCompiled(c: Ctx): boolean };
  const make = e.createPipelineContext.bind(engine);
  e.createPipelineContext = (c) => Object.assign(make(c), { isParallelCompiled: true });
  e._isRenderingStateCompiled = (c) => {
    if (state.compile === 'going') return false;
    if (state.compile === 'failed') throw new Error('no such shader');
    const go = c.onCompiled;
    c.onCompiled = undefined;
    go?.();
    return true;
  };
  return { engine, state };
}

/** An effect as a material's plugins ask for it: every callback names the material, and so its scene. */
function effectOf(engine: NullEngine, name: string, material: { compiled: number; failed: number }): Effect {
  return engine.createEffect(
    { vertexSource: `void main(void) { gl_Position = vec4(0.0); } // ${name}`, fragmentSource: 'void main(void) { gl_FragColor = vec4(1.0); }' },
    {
      attributes: [],
      uniformsNames: [],
      uniformBuffersNames: [],
      samplers: [],
      defines: `#define ${name}`,
      fallbacks: new EffectFallbacks(),
      onCompiled: () => material.compiled++,
      onError: () => material.failed++,
      processCodeAfterIncludes: (_type: string, code: string) => (material.compiled < 0 ? '' : code),
      processFinalCode: (_type: string, code: string) => (material.compiled < 0 ? '' : code),
    } as unknown as Parameters<NullEngine['createEffect']>[1],
    engine,
  );
}
const holds = (e: Effect): string[] => {
  const h = e as unknown as Held;
  return Object.entries({ code: h._processCodeAfterIncludes, final: h._processFinalCode, fallbacks: h._fallbacks, onCompiled: h.onCompiled, onError: h.onError })
    .filter(([, v]) => !!v)
    .map(([k]) => k);
};
const ALL = ['code', 'final', 'fallbacks', 'onCompiled', 'onError'];

describe('the shader cache lets go of a match that ended', () => {
  it('a finished shader lets go at once', async () => {
    vi.useFakeTimers();
    const { engine, state } = backgroundEngine();
    const material = { compiled: 0, failed: 0 };
    const effect = effectOf(engine, 'READY', material);
    state.compile = 'done';
    await vi.advanceTimersByTimeAsync(50);
    expect(effect.isReady()).toBe(true);
    expect(holds(effect)).toEqual(ALL);
    expect(scrubCompiledEffects(engine)).toBe(1);
    expect(holds(effect)).toEqual([]);
  });

  it('one still compiling is finished first, with its material told, and lets go then', async () => {
    vi.useFakeTimers();
    const { engine, state } = backgroundEngine();
    const material = { compiled: 0, failed: 0 };
    const effect = effectOf(engine, 'COMPILING', material);
    await vi.advanceTimersByTimeAsync(50);
    expect(effect.isReady()).toBe(false);
    scrubCompiledEffects(engine); // (the match ends)
    expect(holds(effect)).toEqual(ALL);
    await vi.advanceTimersByTimeAsync(200);
    expect(holds(effect)).toEqual(ALL);
    state.compile = 'done';
    await vi.advanceTimersByTimeAsync(50);
    expect(effect.isReady()).toBe(true);
    expect(material).toEqual({ compiled: 1, failed: 0 });
    expect(holds(effect)).toEqual([]);
  });

  it('one that fails after the end lets go too', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { engine, state } = backgroundEngine();
    const material = { compiled: 0, failed: 0 };
    const effect = effectOf(engine, 'FAILING', material);
    await vi.advanceTimersByTimeAsync(50);
    scrubCompiledEffects(engine);
    state.compile = 'failed';
    await vi.advanceTimersByTimeAsync(50);
    expect(material).toEqual({ compiled: 0, failed: 1 });
    expect(holds(effect)).toEqual([]);
  });

  it('while no match ends, a shader keeps its callbacks (the control)', async () => {
    vi.useFakeTimers();
    const { engine, state } = backgroundEngine();
    const effect = effectOf(engine, 'LIVE', { compiled: 0, failed: 0 });
    state.compile = 'done';
    await vi.advanceTimersByTimeAsync(50);
    expect(effect.isReady()).toBe(true);
    expect(holds(effect)).toEqual(ALL);
  });
});
