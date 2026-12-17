import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { buildMapGeometry, newTerrain, type MapDocument } from '@tiletrigger/shared';
import { BELT_SQUARES, BLOCK_CELL, BackdropVisuals, beltCopies, blockGroup } from '../src/backdrop.ts';
import { MERGE_CELL, PROP_BATCH_MIN, PropBatches } from '../src/game/propBatches.ts';
import { propLodEdges } from '../src/game/propLod.ts';
import '@babylonjs/core/Meshes/meshLODLevel';
import type { ModelLibrary } from '../src/content/models.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** A model's merged sources as ModelLibrary.staticSources gives them: parked, one per material. */
function sources(s: Scene, name: string): Mesh[] {
  const a = CreateBox(`${name}_a`, { size: 1 }, s);
  a.material = new StandardMaterial(`${name}_ma`, s);
  const b = CreateBox(`${name}_b`, { width: 0.5, height: 2, depth: 0.5 }, s);
  b.material = new StandardMaterial(`${name}_mb`, s);
  for (const m of [a, b]) m.position.y = -10000;
  return [a, b];
}

function placed(s: Scene, name: string, x: number, z: number, scale = 1): TransformNode {
  const n = new TransformNode(name, s);
  n.position.set(x, 0, z);
  n.scaling.setAll(scale);
  return n;
}

function styler(s: Scene): MapStyler {
  return { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: (_d: unknown, id: string) => (s.getMaterialByName(`surf_${id}`) as StandardMaterial | null) ?? new StandardMaterial(`surf_${id}`, s) } as unknown as MapStyler;
}

function map(scenery: 'forest' | 'city', theme = 'core.castle'): MapDocument {
  const m = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  m.terrain = newTerrain(160, 2, [0, 0], 'grass');
  m.backdrop = { sky: 'clear', scenery, ground: 'grass', haze: 0.4 };
  m.classicStructure.theme = theme;
  return m;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('the backdrop\'s own prop batches (docs/perf/2026-12-09-backdrop.md)', () => {
  it('names its meshes by its own prefix, casts nothing (but catches shadows) and makes no shadow-only batches, even for small clutter', async () => {
    const s = scene();
    const src = sources(s, 'rock');
    const batches = new PropBatches(s, async () => src, 15, true, false, false, false, { names: 'backdrop', shadows: false, receive: true });
    const roots = Array.from({ length: PROP_BATCH_MIN }, (_, i) => placed(s, `r${i}`, 10 + i * 3, 5));
    // Half of them small clutter: on the map they would cast through a near-shadow batch.
    expect(await Promise.all(roots.map((r, i) => batches.add('rock', r, i % 2 === 0, null)))).toEqual(roots.map(() => true));
    batches.update(new Vector3(0, 2, 0));
    const made = s.meshes.filter((m) => !src.includes(m as Mesh));
    expect(made.length).toBeGreaterThan(0);
    for (const m of made) {
      expect(m.name.startsWith('backdrop_'), m.name).toBe(true);
      expect((m.metadata as { castsNoShadow?: boolean }).castsNoShadow, m.name).toBe(true);
      // It still catches the sun's shadows, as the instances did through their sources.
      expect(m.receiveShadows, m.name).toBe(true);
    }
    expect(made.some((m) => /_shadow_|_near_/.test(m.name))).toBe(false);
    expect(batches.stats().shadows).toBeUndefined();
  });

  it('batches and merges by squares `squares` times as wide', async () => {
    const s = scene();
    const src = sources(s, 'log');
    const wide = new PropBatches(s, async () => src, 15, false, true, false, false, { names: 'backdrop', shadows: false, squares: BELT_SQUARES });
    // Three copies a merged square's width apart on the map: one square here.
    const roots = [0, 1, 2].map((i) => placed(s, `l${i}`, 10 + i * MERGE_CELL, 10));
    expect(await Promise.all(roots.map((r) => wide.add('log', r, false, null, false, false, 3)))).toEqual([true, true, true]);
    wide.update(new Vector3(0, 2, 0));
    const stats = wide.stats();
    expect(stats.merged).toBe(3);
    // One square, one mesh per material.
    expect(stats.mergedMeshes).toBe(2);
    // The map's own batches are as before: three squares.
    const s2 = scene();
    const src2 = sources(s2, 'log');
    const narrow = new PropBatches(s2, async () => src2, 15, false, true);
    const roots2 = [0, 1, 2].map((i) => placed(s2, `l${i}`, 10 + i * MERGE_CELL, 10));
    await Promise.all(roots2.map((r) => narrow.add('log', r, false, null, false, false, 3)));
    narrow.update(new Vector3(0, 2, 0));
    expect(narrow.stats().mergedMeshes).toBe(6);
    expect(s2.meshes.some((m) => m.name.startsWith('static_merged_'))).toBe(true);
  });

  it('switches levels where the model\'s instances did (`instanceLod`: by the model\'s size, not the scaled copy\'s)', async () => {
    const level = async (instanceLod: boolean, d: number, scale: number) => {
      const s = scene();
      const a = CreateBox('rock_a', { size: 1 }, s);
      a.material = new StandardMaterial('rock_m', s);
      const low = CreateBox('rock_low', { size: 1 }, s);
      low.material = a.material;
      for (const m of [a, low]) m.position.y = -10000;
      a.addLODLevel(30, low);
      const batches = new PropBatches(s, async () => [a], 15, false, false, false, false, { names: 'backdrop', shadows: false, instanceLod });
      const root = placed(s, 'r', 0, 0, scale);
      await batches.add('rock', root, false, null, false, false, PROP_BATCH_MIN);
      batches.update(new Vector3(d, 0, 0));
      return batches.copyState(root)!.level;
    };
    const radius = Math.sqrt(3) / 2;
    const scale = 6;
    const asInstance = propLodEdges([0, 30], radius)[1]!;
    const bySize = propLodEdges([0, 30], radius * scale)[1]!;
    expect(bySize).toBeGreaterThan(asInstance);
    const d = (asInstance + bySize) / 2;
    expect(await level(true, d, scale)).toBe(1);
    expect(await level(false, d, scale)).toBe(0);
    expect(await level(true, asInstance * 0.5, scale)).toBe(0);
  });

  it('counts each model\'s copies in the belt, and groups city blocks by material and square', () => {
    expect([...beltCopies([{ model: 'prop.rock_large' }, { model: 'prop.log_big' }, { model: 'prop.rock_large' }])]).toEqual([
      ['prop.rock_large', 2],
      ['prop.log_big', 1],
    ]);
    expect(blockGroup(10, 10, 3)).toBe(blockGroup(BLOCK_CELL - 1, 5, 3));
    expect(blockGroup(10, 10, 3)).not.toBe(blockGroup(10, 10, 4));
    expect(blockGroup(10, 10, 3)).not.toBe(blockGroup(-10, 10, 3));
  });
});

describe('the belt past the border, batched', () => {
  it('draws its props in the backdrop\'s batches (no node of instances each), its levels picked before each frame, and lets them all go', async () => {
    const s = scene();
    const asked: string[] = [];
    const instanced: string[] = [];
    const models = {
      staticSources: async (path: string) => {
        asked.push(path);
        return sources(s, path.replace(/\W/g, '_'));
      },
      instantiateStatic: async (path: string, name: string) => {
        instanced.push(path);
        return new TransformNode(name, s);
      },
      instantiate: async (path: string, name: string) => {
        instanced.push(path);
        return new TransformNode(name, s);
      },
    } as unknown as ModelLibrary;
    const observers = s.onBeforeRenderObservable.observers.length;
    const backdrop = new BackdropVisuals(s, styler(s), models);
    backdrop.build(map('forest'), buildMapGeometry(map('forest')));
    // The models come in and join (a few turns of the event loop), then a frame picks their levels and builds the squares.
    for (let i = 0; i < 20; i++) await settle();
    // And the forest's species (environment/envScatter.ts): their renderer is a lazy import, so wait for it here rather
    // than leave it loading past the end of the file (vitest tears the module runner down under it).
    await backdrop.scattered;
    expect(asked.length).toBeGreaterThan(0);
    expect(s.onBeforeRenderObservable.observers.length).toBeGreaterThan(observers);
    s.activeCamera = null;
    const stats0 = backdrop.beltBatchStats!;
    expect(stats0.copies).toBeGreaterThan(0);
    // Every copy is in a batch or merged: none fell back to instances.
    expect(instanced).toEqual([]);
    // A frame's before-render with a camera builds them (the scene's own observers: nothing in view.ts needed).
    const { FreeCamera } = await import('@babylonjs/core/Cameras/freeCamera');
    const cam = new FreeCamera('c', new Vector3(0, 2, 0), s);
    s.activeCamera = cam;
    s.onBeforeRenderObservable.notifyObservers(s);
    const drawn = s.meshes.filter((m) => /^backdrop_(merged|batch)_/.test(m.name));
    expect(drawn.length).toBeGreaterThan(0);
    // A handful of meshes for the whole belt: one a material and square (or model, level, material and square).
    expect(drawn.length).toBeLessThan(stats0.copies);
    backdrop.dispose();
    // A frame after it makes nothing again (its before-render work is gone with it).
    s.onBeforeRenderObservable.notifyObservers(s);
    expect(s.meshes.filter((m) => m.name.startsWith('backdrop_') && !m.isDisposed()).length).toBe(0);
    expect(backdrop.beltBatchStats).toBeNull();
  });

  it('merges city blocks per material and square, every block\'s box kept (MapMaker\'s backdrop too: no model library)', () => {
    const s = scene();
    const doc = map('city', 'core.factory');
    new BackdropVisuals(s, styler(s)).build(doc, buildMapGeometry(doc));
    expect(s.meshes.filter((m) => m.name.startsWith('backdrop_block_')).length).toBeLessThanOrEqual(new Set(s.materials.filter((m) => m.name.startsWith('surf_')).map((m) => m.uniqueId)).size * 4);
    const merged = s.meshes.filter((m) => /^backdrop_blocks?_/.test(m.name)) as Mesh[];
    expect(merged.length).toBeGreaterThan(0);
    // Boxes of 24 vertices each, every one still there.
    const vertices = merged.reduce((n, m) => n + m.getTotalVertices(), 0);
    expect(vertices % 24).toBe(0);
    expect(vertices / 24).toBeGreaterThan(merged.length);
    for (const m of merged) {
      expect(m.material?.name.startsWith('surf_')).toBe(true);
      expect(m.isPickable).toBe(false);
      expect(m.isWorldMatrixFrozen).toBe(true);
    }
  });
});
