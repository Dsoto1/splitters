import { beforeEach, describe, expect, it } from 'vitest';
import { handedOnce } from '../src/lightsOnce.ts';

/** A light, a scene and shaders with only what a hand-over reads. */
describe("a light's numbers once a pass", () => {
  let lying: Record<number, unknown>;
  let render: number;
  let engine: { _boundTexturesCache: Record<number, unknown>; currentRenderPassId: number };
  let scene: { getEngine: () => unknown; getRenderId: () => number; activeCamera: object };
  let handed: string[];
  const shadowMap = { map: 1 };
  const shader = (name: string, places: Record<string, number>) => {
    const it = { name, _samplers: places, program: {}, getPipelineContext: () => it.program };
    return it;
  };
  const lamp = (name: string, useUbo = false) => ({ name, _uniformBuffer: { useUbo } });
  let bind: (light: object, index: number, effect: { name: string; _samplers: Record<string, number> }, specular?: boolean, shadows?: boolean) => void;

  beforeEach(() => {
    lying = {};
    render = 1;
    handed = [];
    engine = { _boundTexturesCache: lying, currentRenderPassId: 0 };
    scene = { getEngine: () => engine, getRenderId: () => render, activeCamera: { eye: 1 } };
    const whole = function (this: { name: string }, index: number, _scene: unknown, effect: { name: string; _samplers: Record<string, number> }, specular: boolean, shadows: boolean): void {
      handed.push(`${this.name}${index}>${effect.name}${specular ? 's' : ''}${shadows ? 'r' : ''}`);
      const at = effect._samplers[`shadowTexture${index}`];
      if (at !== undefined) lying[at] = shadowMap;
    };
    const once = handedOnce(whole as unknown as Parameters<typeof handedOnce>[0]);
    bind = (light, index, effect, specular = false, shadows = true) => once.call(light as never, index, scene as never, effect as never, specular, shadows);
  });

  it('does nothing for the same shader, light and pass, and hands over again in the next pass', () => {
    const sun = lamp('sun');
    const wall = shader('wall', { shadowTexture0: 3 });
    for (let i = 0; i < 5; i++) bind(sun, 0, wall);
    expect(handed).toEqual(['sun0>wallr']);
    render++;
    bind(sun, 0, wall);
    engine.currentRenderPassId = 4;
    bind(sun, 0, wall);
    scene.activeCamera = { eye: 2 };
    bind(sun, 0, wall);
    expect(handed).toHaveLength(4);
  });

  it('hands over again when another texture lies in its place', () => {
    const sun = lamp('sun');
    const wall = shader('wall', { shadowTexture0: 3 });
    bind(sun, 0, wall);
    lying[3] = { skin: 1 };
    bind(sun, 0, wall);
    expect(handed).toHaveLength(2);
    expect(lying[3]).toBe(shadowMap);
    // (A texture somewhere else is none of its business.)
    lying[2] = { skin: 1 };
    bind(sun, 0, wall);
    expect(handed).toHaveLength(2);
  });

  it('hands over again to a program built anew', () => {
    const sun = lamp('sun');
    const wall = shader('wall', { shadowTexture0: 3 });
    bind(sun, 0, wall);
    wall.program = {};
    bind(sun, 0, wall);
    expect(handed).toHaveLength(2);
  });

  it('keeps shaders, lights, places in the list, gloss and shadows apart', () => {
    const sun = lamp('sun');
    const sky = lamp('sky');
    const wall = shader('wall', { shadowTexture0: 3 });
    const tree = shader('tree', { shadowTexture0: 3 });
    bind(sun, 0, wall);
    bind(sun, 0, tree);
    bind(sky, 1, wall);
    bind(sky, 0, wall);
    bind(sun, 0, wall);
    bind(sun, 0, wall, true);
    bind(sun, 0, wall, true, false);
    expect(handed).toEqual(['sun0>wallr', 'sun0>treer', 'sky1>wallr', 'sky0>wallr', 'sun0>wallr', 'sun0>wallsr', 'sun0>walls']);
  });

  it('leaves uniform buffers to Babylon', () => {
    const sun = lamp('sun', true);
    const wall = shader('wall', {});
    bind(sun, 0, wall);
    bind(sun, 0, wall);
    expect(handed).toHaveLength(2);
  });
});
