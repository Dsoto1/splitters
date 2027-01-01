import { describe, expect, it, vi } from 'vitest';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { GRADING, gradeOnce } from '../src/gradeOnce.ts';

/** A shader with a place for `names`, writing down what is set on it. */
function shader(names: readonly string[]) {
  const o = { sent: [] as string[], asked: 0, ready: true, pipeline: {} };
  const set = (n: string) => void o.sent.push(n);
  const effect = {
    getPipelineContext: () => o.pipeline,
    isReady: () => o.ready,
    getUniform: (n: string) => (o.asked++, names.includes(n) ? {} : null),
    getEngine: () => ({ getRenderWidth: () => 800, getRenderHeight: () => 600 }),
    setFloat: set, setFloat2: set, setFloat4: set, setMatrix3x3: set, setTexture: set,
  } as unknown as Effect;
  return Object.assign(o, { effect });
}
const all = () => {
  const c = new ImageProcessingConfiguration();
  c.colorCurvesEnabled = c.vignetteEnabled = c.ditheringEnabled = true;
  c.colorCurves = new ColorCurves();
  c.vignetteWeight = 2;
  return c;
};

describe("the picture's grading", () => {
  it('names every number Babylon sends for it', () => {
    const c = all();
    c.colorGradingTexture = { getSize: () => ({ height: 16 }), level: 1 } as never;
    (c as unknown as { _whiteBalanceEnabled: boolean })._whiteBalanceEnabled = true;
    const s = shader([]);
    c.bind(s.effect);
    expect([...new Set(s.sent)].filter((n) => n !== 'txColorTransform').sort()).toEqual([...GRADING].sort());
  });

  it('goes to a shader with a place for any of it, whole, and to no other', () => {
    gradeOnce();
    gradeOnce();
    const [whole, one, none] = [shader(GRADING), shader(['contrast']), shader([])];
    const c = all();
    for (let i = 0; i < 3; i++) for (const s of [whole, one, none]) c.bind(s.effect, 1.5);
    expect(whole.sent.length).toBeGreaterThan(18);
    expect(one.sent).toEqual(whole.sent);
    expect(none.sent).toEqual([]);
    // Asked once a shader.
    expect(none.asked).toBe(GRADING.length);
  });

  it('asks again of one built anew, and sends as always until a shader is ready', () => {
    gradeOnce();
    const names: string[] = [];
    const s = shader(names);
    const c = all();
    s.ready = false;
    c.bind(s.effect);
    expect(s.sent.length).toBeGreaterThan(0);
    s.ready = true;
    s.sent.length = 0;
    c.bind(s.effect);
    expect(s.sent).toEqual([]);
    // High's grading off: the surfaces grade themselves, by a shader built anew.
    names.push('exposureLinear', 'contrast');
    s.pipeline = {};
    c.bind(s.effect);
    expect(s.sent.length).toBeGreaterThan(0);
  });
});
