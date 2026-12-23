import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Scene } from '@babylonjs/core/scene';
import { CharacterLibrary } from '../src/content/characters.ts';

/**
 * A dyed outfit's picture that fails to load (PICTURE-REFUSED): asked for again like a model file (retryLoad.ts), and a
 * failed answer is kept by nobody, so the next character with the same dyes asks once more. Undyed until it comes, as
 * before.
 */
describe('a dyed outfit whose picture fails to load', () => {
  /** The pictures asked for, in order, and how many of the next ones fail. */
  let asked: string[] = [];
  let failing = 0;
  let scene: Scene;
  let engine: NullEngine;

  beforeEach(() => {
    asked = [];
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'Image',
      class {
        width = 2;
        height = 1;
        onload = () => {};
        onerror = (_: unknown) => {};
        set src(url: string) {
          asked.push(url);
          const fails = failing-- > 0;
          queueMicrotask(() => (fails ? this.onerror({ type: 'error' }) : this.onload()));
        }
      },
    );
    // (Two green pixels, the ranger's cloth: what they become is dye.ts's own business.)
    const ctx = { drawImage() {}, putImageData() {}, getImageData: () => ({ data: new Uint8ClampedArray([60, 90, 40, 255, 50, 80, 30, 255]) }) };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,AA==' }) });
    engine = new NullEngine();
    scene = new Scene(engine);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /** A character put on: its outfit's dyed picture, or null for undyed (each test an outfit of its own: dye.ts keeps pictures for the page). */
  const wear = (lib: CharacterLibrary, outfit: string, cloth = '#5a6b3a') => (lib as unknown as { dyed(tex: string, family: string, cloth: string, trim: null): Promise<Texture | null> }).dyed(outfit, 'ranger', cloth, null);

  it('one lost request: dyed on the second', async () => {
    failing = 1;
    const dyed = wear(new CharacterLibrary(scene), 'ranger_lost_once');
    await vi.runAllTimersAsync();
    expect(await dyed).not.toBeNull();
    expect(asked).toHaveLength(2);
  });

  it('never served: undyed, and the next character with the same dyes asks again and has it', async () => {
    const lib = new CharacterLibrary(scene);
    failing = Infinity;
    const first = wear(lib, 'ranger_lost');
    await vi.runAllTimersAsync();
    expect(await first).toBeNull();
    expect(asked).toHaveLength(3);
    failing = 0;
    const next = wear(lib, 'ranger_lost');
    await vi.runAllTimersAsync();
    expect(await next, 'the next character').not.toBeNull();
    expect(asked).toHaveLength(4);
  });

  it('left while it waits: nothing is made in the scene that is gone', async () => {
    failing = 1;
    const dyed = wear(new CharacterLibrary(scene), 'ranger_left');
    await vi.advanceTimersByTimeAsync(100);
    scene.dispose();
    await vi.runAllTimersAsync();
    expect(await dyed).toBeNull();
    expect(scene.textures).toHaveLength(0);
  });

  it('nobody waits twice: characters with the same dyes share one picture, other dyes the file it is made from', async () => {
    const lib = new CharacterLibrary(scene);
    failing = 1;
    const two = [wear(lib, 'ranger_shared'), wear(lib, 'ranger_shared')];
    const other = wear(lib, 'ranger_shared', '#2a7a6a');
    await vi.runAllTimersAsync();
    const later = await wear(lib, 'ranger_shared');
    expect(later).not.toBeNull();
    expect(await Promise.all(two)).toEqual([later, later]);
    expect(await other).not.toBe(later);
    expect(asked).toHaveLength(2);
  });
});
