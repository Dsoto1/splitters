import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Meshes/instancedMesh';
import { CORE_PROPS, glbShotMesh, type PropEntity, type Vec3 } from '@tiletrigger/shared';
import type { ModelLibrary } from '../src/content/models.ts';
import { PropBatches } from '../src/game/propBatches.ts';
import { createPropNode } from '../src/game/propVisuals.ts';
import type { LastingFx, LastingPlace } from '../src/game/lastingFx.ts';
import { lastingFx } from '../src/game/fxMap.ts';
import { PropFlames, flameMaterial } from '../src/game/propFlames.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A stand-in LastingFx: records what is wanted, and draws what `drawnIds` holds. */
function fakeLasting() {
  const wants = new Map<string, { key: string; at: Vec3; place: LastingPlace }>();
  const drawnIds = new Set<string>();
  const lasting = {
    want: (id: string, key: string, at: Vec3, place: LastingPlace = {}) => void wants.set(id, { key, at, place }),
    drawn: (id: string) => drawnIds.has(id),
  } as unknown as LastingFx;
  return { lasting, wants, drawnIds };
}

/** A brazier: a root at `at` with a bowl and its flame (material `fire`). */
function brazier(scene: Scene, at: [number, number, number], scale = 1) {
  const root = new TransformNode('brazier', scene);
  root.position.set(...at);
  root.scaling.setAll(scale);
  const bowl = CreateBox('bowl', { size: 1 }, scene);
  bowl.material = new StandardMaterial('bronze', scene);
  const fire = CreateBox('fire', { size: 0.5 }, scene);
  fire.material = new StandardMaterial('fire', scene);
  bowl.parent = fire.parent = root;
  return { root, fire, bowl };
}

function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

describe('fire props (propFlames.ts)', () => {
  it('asks for each flame at its flame point, sized by the prop, and hides the model flame only while drawn', () => {
    const scene = setup();
    const { lasting, wants, drawnIds } = fakeLasting();
    const flames = new PropFlames(lasting, true);
    const b = brazier(scene, [10, 2, 5], 2);
    flames.add('p1', b.root, { fx: 'brazier', at: [0, 1.2, 0.1], size: 0.6, hide: ['fire'] }, 2, false);
    flames.want({ x: 0, y: 0, z: 0 });
    const w = wants.get('prop:p1')!;
    expect(w.key).toBe('flame.brazier');
    expect(w.at.x).toBeCloseTo(10);
    expect(w.at.y).toBeCloseTo(2 + 2.4);
    expect(w.at.z).toBeCloseTo(5.2);
    expect(w.place.size).toBeCloseTo(1.2);
    flames.show();
    expect(b.fire.isEnabled(false)).toBe(true);
    drawnIds.add('prop:p1');
    flames.show();
    expect(b.fire.isEnabled(false)).toBe(false);
    expect(b.bowl.isEnabled(false)).toBe(true);
    // Past the lasting cap or out of range: the model's own flame is back.
    drawnIds.clear();
    flames.show();
    expect(b.fire.isEnabled(false)).toBe(true);
  });

  it('asks for nothing far off, for broken props, or on low graphics', () => {
    const scene = setup();
    const far = fakeLasting();
    const flames = new PropFlames(far.lasting, true);
    const a = brazier(scene, [200, 0, 0]);
    const broken = brazier(scene, [1, 0, 0]);
    broken.root.setEnabled(false);
    flames.add('far', a.root, { fx: 'torch', at: [0, 1, 0], size: 0.3 }, 1, false);
    flames.add('broken', broken.root, { fx: 'torch', at: [0, 1, 0], size: 0.3 }, 1, false);
    flames.want({ x: 0, y: 0, z: 0 });
    expect(far.wants.size).toBe(0);
    const low = fakeLasting();
    const off = new PropFlames(low.lasting, false);
    const c = brazier(scene, [1, 0, 0]);
    off.add('near', c.root, { fx: 'torch', at: [0, 1, 0], size: 0.3, hide: ['fire'] }, 1, false);
    off.want({ x: 0, y: 0, z: 0 });
    off.show();
    expect(low.wants.size).toBe(0);
    expect(c.fire.isEnabled(false)).toBe(true);
  });

  it('every fire prop names a flame effect that exists, and its flame stands inside the prop', () => {
    const fire = CORE_PROPS.filter((p) => p.flame);
    expect(fire.length).toBeGreaterThan(10);
    for (const p of fire) {
      const f = p.flame!;
      const ref = lastingFx(`flame.${f.fx}`);
      expect(ref, p.id).not.toBeNull();
      expect(ref!.decor, p.id).toBe(true);
      expect(f.at[1], p.id).toBeGreaterThanOrEqual(0);
      expect(f.at[1], p.id).toBeLessThanOrEqual(p.size[1]);
      expect(Math.abs(f.at[0]), p.id).toBeLessThanOrEqual(p.size[0] / 2 + 0.01);
      expect(Math.abs(f.at[2]), p.id).toBeLessThanOrEqual(p.size[2] / 2 + 0.01);
    }
  });

  it('the burn barrel and the burning wreck carry a still flame for where no moving one is drawn, and keep their size', () => {
    // (Low draws no flame effects, and these two had nothing of their own there.)
    const gltf = (file: string) => {
      const b = readFileSync(new URL(`../public/${file}`, import.meta.url));
      return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { materials: { name: string; doubleSided?: boolean; extensions?: Record<string, unknown> }[]; meshes: { primitives: { material: number; attributes: Record<string, number> }[] }[] };
    };
    for (const [id, size] of [['prop.burn_barrel', [0.571, 0.95, 0.557]], ['prop.landing_craft_wreck_burning', [5.9, 3.89, 10.006]]] as const) {
      const p = CORE_PROPS.find((q) => q.id === id)!;
      expect(p.size, id).toEqual(size);
      expect(p.collision, id).toEqual(size);
      expect(p.flame!.hide, id).toEqual(['still_fire']);
      // One draw, its colours in its corners, no light of the map's on it: the same day and night, and nothing to pulse.
      const g = gltf(p.file);
      const parts = g.meshes.flatMap((m) => m.primitives).filter((q) => flameMaterial(g.materials[q.material]!.name, p.flame!.hide!));
      expect(parts, id).toHaveLength(1);
      expect(parts[0]!.attributes.COLOR_0, id).toBeDefined();
      expect(g.materials[parts[0]!.material]!.extensions, id).toHaveProperty('KHR_materials_unlit');
    }
    // The wreck that doesn't burn has none.
    expect(gltf('props/landing_craft_wreck.glb').materials.some((m) => m.name === 'still_fire')).toBe(false);
    // The barrel's stands over its rim, out of its box.
    const top = Math.max(...glbShotMesh(new Uint8Array(readFileSync(new URL('../public/props/burn_barrel.glb', import.meta.url))))!.positions.filter((_, i) => i % 3 === 1));
    expect(top).toBeGreaterThan(1.2);
    expect(top).toBeLessThan(1.45);
  });

  it('a torch merged with the props round it still gives up its painted flame, alone, while the flame effect burns there', async () => {
    const scene = setup();
    const part = (name: string, y: number) => {
      const m = CreateBox(`static_${name}`, { size: 0.2 }, scene);
      m.bakeTransformIntoVertices(Matrix.Translation(0, y, 0));
      m.material = new StandardMaterial(name, scene);
      m.position.y = -10000;
      return m;
    };
    const sources = [part('DarkWood', 0.5), part('Fire', 1)];
    const models = { staticSources: async () => sources } as unknown as ModelLibrary;
    const batches = new PropBatches(scene, async () => sources, 0, false, true);
    const torch = (id: string, x: number) =>
      createPropNode(scene, models, { id, kind: 'prop', model: 'prop.sv_torch_stand', position: [x, 0, 0], yaw: 0, scale: 1, solid: true } as unknown as PropEntity, `prop_${id}`, true, true, null, batches, false, false, 2, true);
    const roots = [torch('a', 1), torch('b', 4)];
    await batches.settled();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    batches.update(new Vector3(0, 1, 0));
    // The wood of both is one merged mesh; no flame went into it.
    const merged = scene.meshes.filter((m) => m.name.startsWith('static_merged_'));
    expect(merged.map((m) => m.material!.name)).toEqual(['DarkWood']);
    const flames = roots.map((r) => r.getChildMeshes());
    expect(flames.map((l) => l.map((m) => m.material!.name))).toEqual([['Fire'], ['Fire']]);
    expect(flames[1]![0]!.getBoundingInfo().boundingBox.centerWorld.asArray().map((v) => +v.toFixed(3))).toEqual([4, 1, 0]);

    const { lasting, drawnIds } = fakeLasting();
    const fires = new PropFlames(lasting, true);
    const def = CORE_PROPS.find((p) => p.id === 'prop.sv_torch_stand')!.flame!;
    roots.forEach((r, i) => fires.add('ab'[i]!, r, def, 1, false));
    drawnIds.add('prop:a');
    fires.show();
    expect(flames.map((l) => l[0]!.isEnabled())).toEqual([false, true]);
    drawnIds.clear();
    fires.show();
    expect(flames.map((l) => l[0]!.isEnabled())).toEqual([true, true]);
  });
});
