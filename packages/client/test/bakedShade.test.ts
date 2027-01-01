// STJ-LOOKS, baked shade (bakedShade.ts, looks.ts).
import { NullEngine, Scene, StandardMaterial, type BaseTexture } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { boxCorners, type WorldBox } from '@tiletrigger/shared';
import { Solids, shade, shadeAside } from '../src/bakedShade.ts';
import { LevelArrayPlugin } from '../src/levelMerge.ts';

const box = (min: [number, number, number], max: [number, number, number], more: Partial<WorldBox> = {}): WorldBox => ({ min, max, kind: 'solid' as WorldBox['kind'], sourceId: 'x', ...more });
const floor = box([-10, -1, -10], [10, 0, 10]);
const wall = box([5, 0, -10], [6, 4, 10]);
/** The floor as the level draws it (levelDrawing.ts faceArrays). */
const face = { positions: [-10, 0, -10, 5, 0, -10, 5, 0, 10, -10, 0, 10], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uvs: [0, 0, 15, 0, 15, 20, 0, 20], indices: [0, 2, 1, 0, 3, 2] };

type P = [number, number, number];
/** Twice a flat triangle's area, its sign the way round it goes. */
const turned = (a: P, b: P, c: P): number => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);

describe('the baked shade', () => {
  it('leaves the open alone and darkens the foot of a wall, more the nearer', () => {
    const s = new Solids([floor, wall]);
    const at = (x: number) => s.light(x, 0, 0, 0, 1, 0);
    expect(at(0)).toBe(1);
    expect(at(4.95)).toBeLessThan(0.7);
    expect(at(4.5)).toBeGreaterThan(at(4.95));
    expect(at(4.5)).toBeLessThan(1);
    // Half as much of it where the game darkens corners itself.
    expect(1 - new Solids([floor, wall], null, Infinity, 0.5).light(4.95, 0, 0, 0, 1, 0)).toBeCloseTo((1 - at(4.95)) / 2);
  });
  it('knows the ground, and boxes turned and tilted', () => {
    expect(new Solids([], () => 0).light(0, 0.1, 0, 1, 0, 0)).toBeLessThan(1);
    const t = box([1, 1, 1], [3, 2, 6], { yaw: 0.6, pitch: 0.3, roll: -0.2 });
    for (const c of boxCorners(t)) expect(new Solids([t]).away(c[0], c[1], c[2], 1)).toBeLessThan(1e-6);
  });
  it('leaves out bars and mouldings', () => {
    expect(new Solids([box([0, 0, 0], [0.1, 3, 0.1])]).light(0.2, 1, 0, -1, 0, 0)).toBe(1);
  });
  it('cuts a face only where the shade bends, and covers it as before', () => {
    const r = shade(face, new Solids([floor, wall]));
    expect(r.indices.length).toBeGreaterThan(6);
    expect(r.indices.length / 3).toBeLessThan(40);
    const p = (i: number) => [0, 1, 2].map((k) => r.positions[r.indices[i]! * 3 + k]!) as P;
    let area = 0;
    for (let i = 0; i < r.indices.length; i += 3) {
      const [a, b, c] = [p(i), p(i + 1), p(i + 2)];
      const up = turned(a, b, c);
      // Every piece faces as the face did.
      expect(Math.sign(up)).toBe(Math.sign(turned([-10, 0, -10], [5, 0, 10], [5, 0, -10])));
      area += Math.abs(up) / 2;
      for (const k of [0, 1, 2]) {
        const v = r.indices[i + k]!;
        expect(r.uvs[v * 2]).toBeCloseTo(r.positions[v * 3]! + 10, 4);
        expect(r.uvs[v * 2 + 1]).toBeCloseTo(r.positions[v * 3 + 2]! + 10, 4);
      }
    }
    expect(area).toBeCloseTo(300, 3);
    expect(shade(face, new Solids([floor])).indices).toHaveLength(6);
  });
  it('lets no dark spread from what other boxes cover', () => {
    // A wall's face whose lower half stands behind a thick panel: its upper half is as light as if the panel weren't there.
    const front = { positions: [5, 0, 0, 5, 8, 0, 5, 8, 6, 5, 0, 6], normals: [-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], uvs: [0, 0, 8, 0, 8, 6, 0, 6], indices: [0, 2, 1, 0, 3, 2] };
    const tall = box([5, -1, -1], [6, 20, 7]);
    const r = shade(front, new Solids([tall, box([4, -1, -1], [5, 4, 7])]));
    for (let v = 0; v < r.light.length; v++) expect(r.light[v]!).toBeGreaterThan(r.positions[v * 3 + 1]! > 5.5 ? 0.99 : 0);
    expect(Math.min(...Array.from(r.light))).toBeGreaterThan(0.3);
  });
  it('is worked out on the page where there is no worker', async () => {
    const [r] = await shadeAside({ boxes: [floor, wall], terrain: null, strength: 1, meshes: [face] });
    expect(Array.from(r!.light)).toEqual(Array.from(shade(face, new Solids([floor, wall])).light));
  });
});

describe('the level shader', () => {
  it('names the same lines whether its trials are on or off: Babylon asks before the plugin knows', () => {
    const scene = new Scene(new NullEngine());
    const lines = (hollow: boolean, shaded: boolean) => Object.keys(new LevelArrayPlugin(new StandardMaterial('m', scene), {} as BaseTexture, {} as BaseTexture, 0, false, hollow, shaded).getCustomCode('fragment')!).sort();
    for (const [h, s] of [[true, false], [false, true], [true, true]] as const) expect(lines(h, s)).toEqual(lines(false, false));
    const off = new LevelArrayPlugin(new StandardMaterial('m', scene), {} as BaseTexture, {} as BaseTexture, 0).getCustomCode('fragment')!;
    expect(off['!finalDiffuse\\*baseAmbientColor']).toBe('finalDiffuse*baseAmbientColor');
  });
});
