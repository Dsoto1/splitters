import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { BuildAreaVisuals, GRID_ACTIVE } from '../src/editor/buildAreaVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => engines.splice(0).forEach((e) => e.dispose()));

/** The grid's line vertices: each one's position and colour (r, g, b). */
const lines = (scene: Scene) => {
  const g = scene.meshes.find((m) => m.name === 'grid') as LinesMesh;
  const pos = g.getVerticesData(VertexBuffer.PositionKind)!;
  const col = g.getVerticesData(VertexBuffer.ColorKind)!;
  return Array.from({ length: pos.length / 3 }, (_, i) => ({ x: pos[i * 3]!, y: Math.round(pos[i * 3 + 1]! * 10) / 10, z: pos[i * 3 + 2]!, rgb: [col[i * 4]!, col[i * 4 + 1]!, col[i * 4 + 2]!].map((v) => Math.round(v * 100)).join(',') }));
};
const rgb = (hex: string) => {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b].map((v) => Math.round(v * 100)).join(',');
};

describe("MapMaker's level grid (buildAreaVisuals.ts)", () => {
  it('draws one grid, in green, on the level being edited only, round the pointer', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const area = new BuildAreaVisuals(scene);
    // (No setMap: its outlines' labels need a page. Its defaults: 8 m cells, 4 m levels, Ground being edited.)
    area.update({ x: 0, y: 40, z: -40 }, { x: 0, y: -0.7, z: 0.7 });
    expect(new Set(lines(scene).map((v) => v.rgb))).toEqual(new Set([rgb(GRID_ACTIVE)]));
    expect(new Set(lines(scene).map((v) => v.y))).toEqual(new Set([0]));
    // Off the view: no tint; the pointer on the level: the tint under it and the grid round it.
    expect(scene.meshes.some((m) => m.name === 'levelTint' && m.isEnabled())).toBe(false);
    area.setPointer({ x: 400, z: 400 });
    area.update({ x: 0, y: 40, z: -40 }, { x: 0, y: -0.7, z: 0.7 });
    const g = lines(scene);
    const mid = (k: 'x' | 'z') => (Math.min(...g.map((v) => v[k])) + Math.max(...g.map((v) => v[k]))) / 2;
    expect(Math.abs(mid('x') - 400)).toBeLessThan(40);
    expect(Math.abs(mid('z') - 400)).toBeLessThan(40);
    const tint = scene.meshes.find((m) => m.name === 'levelTint')!;
    expect(tint.isEnabled()).toBe(true);
    const tp = tint.getVerticesData(VertexBuffer.PositionKind)!;
    const avg = (o: number) => Array.from({ length: tp.length / 3 }, (_, i) => tp[i * 3 + o]!).reduce((a, b) => a + b, 0) / (tp.length / 3);
    expect([Math.round(avg(0)), Math.round(avg(2))]).toEqual([400, 400]);
    expect(area.gridState()).toMatchObject({ active: GRID_ACTIVE, y: 0, pointer: { x: 400, z: 400 }, full: false });
    // The bay lines are in the same grid from the start (MapMaker 2a: always on; no second grid): without them it has
    // fewer lines. The full grid stays one level's.
    expect(area.bayGrid).toBe(true);
    const n = g.length;
    area.setBayGrid(false);
    area.update({ x: 0, y: 40, z: -40 }, { x: 0, y: -0.7, z: 0.7 });
    expect(lines(scene).length).toBeLessThan(n);
    area.setBayGrid(true);
    area.update({ x: 0, y: 40, z: -40 }, { x: 0, y: -0.7, z: 0.7 });
    expect(lines(scene).length).toBe(n);
    expect(scene.meshes.filter((m) => m.name === 'grid')).toHaveLength(1);
    area.setGridFull(true);
    area.update({ x: 0, y: 40, z: -40 }, { x: 0, y: -0.7, z: 0.7 });
    expect(new Set(lines(scene).map((v) => v.y))).toEqual(new Set([0]));
  });
});
