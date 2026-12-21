import { describe, expect, it } from 'vitest';
import { glNameOf, glNamesWanted, installGlNames, type GlNamesEngine } from '../src/game/glNames.ts';

/** A fake engine: its begin-frame observers, its GL calls, its compiled programs. */
function fakeEngine(effects: GlNamesEngine['_compiledEffects']) {
  const observers: (() => void)[] = [];
  const calls: [unknown, string][] = [];
  let touched = 0;
  const gl = new Proxy(
    { getUniformLocation: (p: unknown, n: string) => (calls.push([p, n]), null) },
    { get: (t, k) => (touched++, Reflect.get(t, k)) },
  );
  const engine: GlNamesEngine = { _gl: gl, _compiledEffects: effects, onBeginFrameObservable: { add: (cb) => observers.push(cb) } };
  const frame = () => observers.forEach((cb) => cb());
  return { engine, observers, calls, frame, touched: () => touched };
}

describe('?glnames=1: programs named in a Safari Graphics recording', () => {
  it('reads the flag', () => {
    expect(glNamesWanted('?glnames=1')).toBe(true);
    expect(glNamesWanted('?test=1&glnames=yes')).toBe(true);
    expect(glNamesWanted('')).toBe(false);
    expect(glNamesWanted('?glnames=0')).toBe(false);
    expect(glNamesWanted('?glnames=')).toBe(false);
  });

  it('without the flag installs nothing: no observer, no GL call', () => {
    const f = fakeEngine({ 'pbr@#define A': { _pipelineContext: { program: {} } } });
    expect(installGlNames(f.engine, '?test=1')).toBe(false);
    f.frame();
    expect(f.observers).toHaveLength(0);
    expect(f.calls).toHaveLength(0);
    expect(f.touched()).toBe(0);
  });

  it('with the flag marks each compiled program once a frame, skipping ones not built yet', () => {
    const p1 = { id: 1 };
    const p2 = { id: 2 };
    const f = fakeEngine({
      'pbr@#define NUM_BONE_INFLUENCERS 4\n#define NORMAL': { _pipelineContext: { program: p1 } },
      'default@#define INSTANCES': { _pipelineContext: { program: p2 } },
      'shadowMap@#define X': { _pipelineContext: null },
    });
    expect(installGlNames(f.engine, '?glnames=1')).toBe(true);
    f.frame();
    expect(f.calls).toEqual([
      [p1, '__tt:|pbr|NUM_BONE_INFLUENCERS,NORMAL'],
      [p2, '__tt:|default|INSTANCES'],
    ]);
    f.frame();
    expect(f.calls).toHaveLength(4);
  });

  it('names a key by its shaders and define names', () => {
    expect(glNameOf('pbr+pbr@#define A 1\n#define B\n')).toBe('__tt:|pbr+pbr|A,B');
    expect(glNameOf('plain')).toBe('__tt:|plain|');
    expect(glNameOf('a|b@#define C')).toBe('__tt:|a/b|C');
    // A define set to 0 is off (Babylon writes NUM_BONE_INFLUENCERS 0 into unskinned programs).
    expect(glNameOf('fire@#define NUM_BONE_INFLUENCERS 0\n#define INSTANCES\n#define NUM_MORPH_INFLUENCERS 0')).toBe('__tt:|fire|INSTANCES');
  });
});
