import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CORE_WEAPONS, MODEL_FALLBACKS, THROWABLE_DEFS, type MountDef } from '@tiletrigger/shared';
import { MOUNT_DEFS } from '@tiletrigger/shared/mountTable';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ModelLibrary, mountModelFallbacks } from '../src/content/models.ts';
import { mountShape, weaponShape } from '../src/content/standInShapes.ts';
import { createMountNode, mountTurret } from '../src/game/mountVisuals.ts';
import { muzzlePoint } from '../src/game/muzzlePoint.ts';

/**
 * The stand-in of a weapon whose own model can't be had is made in code from its own points (standInShapes.ts): a gun
 * of its class held right, its muzzle where the weapon's is, no bigger than the model it stands for. Until 2026-12-25
 * they were files of the two old packs, which could fail as well.
 */
const PUBLIC = join(__dirname, '../public/models');
type Bounds = { min: Vector3; max: Vector3 };

/** A model file's bounds, from its accessors' own (all our guns carry them). */
function fileBounds(path: string): Bounds {
  const b = readFileSync(join(PUBLIC, path));
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
    scene?: number;
    scenes: { nodes: number[] }[];
    nodes: { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
    meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    accessors: { min: number[]; max: number[]; normalized?: boolean; componentType: number }[];
  };
  const out = { min: new Vector3(Infinity, Infinity, Infinity), max: new Vector3(-Infinity, -Infinity, -Infinity) };
  const walk = (i: number, parent: Matrix) => {
    const n = g.nodes[i]!;
    const own = n.matrix ? Matrix.FromArray(n.matrix) : Matrix.Compose(Vector3.FromArray(n.scale ?? [1, 1, 1]), Quaternion.FromArray(n.rotation ?? [0, 0, 0, 1]), Vector3.FromArray(n.translation ?? [0, 0, 0]));
    const at = own.multiply(parent);
    for (const p of n.mesh === undefined ? [] : g.meshes[n.mesh]!.primitives) {
      const a = g.accessors[p.attributes.POSITION]!;
      const by = a.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 } as Record<number, number>)[a.componentType]! : 1;
      for (let c = 0; c < 8; c++) {
        const v = Vector3.TransformCoordinates(new Vector3((c & 1 ? a.max : a.min)[0]! / by, (c & 2 ? a.max : a.min)[1]! / by, (c & 4 ? a.max : a.min)[2]! / by), at);
        out.min.minimizeInPlace(v);
        out.max.maximizeInPlace(v);
      }
    }
    for (const c of n.children ?? []) walk(c, at);
  };
  for (const i of g.scenes[g.scene ?? 0]!.nodes) walk(i, Matrix.Identity());
  return out;
}

const weapons = Object.values(CORE_WEAPONS);
const shaped = weapons.filter((w) => MODEL_FALLBACKS[w.view.model]?.startsWith('procedural/shape/'));

describe("a weapon's stand-in is made in code", () => {
  let engine: NullEngine;
  let scene: Scene;
  let models: ModelLibrary;
  beforeAll(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    models = new ModelLibrary(scene);
  });
  afterAll(() => engine.dispose());

  it('every weapon with a model of its own has one, and none is a file of the old packs', () => {
    expect(weapons.filter((w) => w.view.model.startsWith('guns/') && !MODEL_FALLBACKS[w.view.model]).map((w) => w.id)).toEqual([]);
    expect(shaped.length).toBeGreaterThan(85);
    const old = /^(weapons|turrets|projectiles)\//;
    expect(Object.entries(MODEL_FALLBACKS).filter(([, to]) => old.test(to))).toEqual([]);
    expect(Object.values(THROWABLE_DEFS).filter((t) => old.test(t.view?.fallback ?? ''))).toEqual([]);
    // A vehicle's model a weapon names keeps the vehicle's own stand-in.
    for (const d of Object.values(MOUNT_DEFS)) if (d.model.startsWith('vehicles/')) expect(MODEL_FALLBACKS[d.model], d.model).toBeUndefined();
  });

  it('is no bigger than the model it stands for, held inside it, and small', async () => {
    const wrong: string[] = [];
    for (const w of shaped) {
      const node = await models.instantiate(`procedural/shape/${w.id}`, `shape_${w.id}`);
      node.computeWorldMatrix(true);
      const { min, max } = node.getHierarchyBoundingVectors(true);
      const own = fileBounds(w.view.model);
      // (A couple of centimetres: our pistols' grips are leaned, and a flat box is as wide as its widest place.)
      for (const k of ['x', 'y', 'z'] as const) if (min[k] < own.min[k] - 0.02 || max[k] > own.max[k] + 0.02) wrong.push(`${w.id} ${k}: ${min[k].toFixed(3)}..${max[k].toFixed(3)}, ours ${own.min[k].toFixed(3)}..${own.max[k].toFixed(3)}`);
      // As long as ours, near enough: it reads as that gun.
      if (w.view.muzzleAt && w.view.hold.style !== 'melee' && max.z - min.z < (own.max.z - own.min.z) * 0.8) wrong.push(`${w.id}: ${(max.z - min.z).toFixed(2)} m long, ours ${(own.max.z - own.min.z).toFixed(2)}`);
      // A gun on a stand is as tall and as long as ours, near enough: one finds it, and what one shoots at is there.
      if (!w.view.muzzleAt && w.view.hold.style !== 'melee' && !w.guard) for (const k of ['y', 'z'] as const) if (max[k] - min[k] < (own.max[k] - own.min[k]) * 0.8) wrong.push(`${w.id} ${k}: ${(max[k] - min[k]).toFixed(2)} m, ours ${(own.max[k] - own.min[k]).toFixed(2)}`);
      const triangles = node.getChildMeshes().reduce((n, m) => n + m.getTotalIndices() / 3, 0);
      if (triangles > 400) wrong.push(`${w.id}: ${triangles} triangles`);
      node.dispose();
    }
    expect(wrong.join("\n")).toBe("");
  });

  it("the barrel ends at the weapon's muzzle, the grip is at the hand, the shoulder at the stock", async () => {
    for (const w of shaped.filter((x) => x.view.muzzleAt && x.view.hold.style !== 'melee')) {
      const node = await models.instantiate(`procedural/shape/${w.id}`, `points_${w.id}`);
      const at = muzzlePoint(node, undefined, `shape test ${w.id}`);
      expect(Vector3.Distance(at, Vector3.FromArray(w.view.muzzleAt!)), w.id).toBeLessThan(0.012);
      const grip = weaponShape(w).find((b) => b.name === 'grip')!;
      expect(Math.hypot(grip.at[1] - w.view.hold.grip[1], grip.at[2] - w.view.hold.grip[2]), `${w.id} grip`).toBeLessThan(0.035);
      node.dispose();
    }
  });

  it("a shield is its guard's size as drawn", async () => {
    const riot = CORE_WEAPONS['core.riot_shield']!;
    const node = await models.instantiate(`procedural/shape/${riot.id}`, 'riot');
    node.scaling.fromArray(riot.view.modelScale!);
    node.computeWorldMatrix(true);
    const { min, max } = node.getHierarchyBoundingVectors(true);
    expect(max.x - min.x).toBeCloseTo(riot.guard!.size[0], 1);
    expect(max.y - min.y).toBeCloseTo(riot.guard!.size[1], 1);
  });

  it('no stand-in names a file we do not have, and the frag has one made in code', async () => {
    for (const to of Object.values(MODEL_FALLBACKS)) if (!to.startsWith('procedural/')) expect(existsSync(join(PUBLIC, to)), to).toBe(true);
    const node = await models.instantiate('procedural/frag', 'frag');
    for (const m of node.getChildMeshes()) expect(m.getVerticesData(VertexBuffer.NormalKind)?.length ?? 0).toBeGreaterThan(0);
  });
});

describe("a vehicle's stand-in is a hull made from its own box", () => {
  let engine: NullEngine;
  let scene: Scene;
  let models: ModelLibrary;
  beforeAll(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    models = new ModelLibrary(scene);
  });
  afterAll(() => engine.dispose());
  const vehicles = Object.values(MOUNT_DEFS).filter((d) => d.model.startsWith('vehicles/')) as MountDef[];

  it('every vehicle and every tire has one, and none is a file', async () => {
    const to = await mountModelFallbacks();
    expect(vehicles.length).toBeGreaterThan(11);
    for (const d of vehicles) {
      expect(to[d.model], d.id).toMatch(/^procedural\/hull\//);
      if (d.wheels) expect(to[d.wheels.model], d.id).toBe('procedural/tire');
    }
    // Turrets and sentries have their gun's shape.
    for (const d of Object.values(MOUNT_DEFS)) if (!d.model.startsWith('vehicles/')) expect(MODEL_FALLBACKS[d.model], d.id).toMatch(/^procedural\/shape\//);
  });

  it("is its box's size, under its seats, nose to +z", async () => {
    for (const d of vehicles) {
      const node = await models.instantiate(`procedural/hull/${d.id}`, `hull_${d.id}`);
      node.computeWorldMatrix(true);
      const { min, max } = node.getHierarchyBoundingVectors(true, (m) => !/_(gun|turretBody)$/.test(m.name));
      const [hx, , hz] = d.half;
      expect(max.x - min.x, d.id).toBeCloseTo(2 * hx, 1);
      expect(max.z, d.id).toBeCloseTo(hz, 1);
      expect(min.z, d.id).toBeCloseTo(-hz, 1);
      expect(min.y, d.id).toBeGreaterThanOrEqual(-0.001);
      const ride = d.rideHeight ?? (d.vehicle?.hover ? 0.35 : 0);
      const top = mountShape(d).boxes.find((b) => b.name === 'hull')!;
      // Nobody sits up to the neck in it.
      for (const s of d.seats) expect(top.at[1] + top.size[1] / 2 + ride, `${d.id} ${s.label}`).toBeLessThan(s.offset[1] + 0.45);
      node.dispose();
    }
  });

  it('is painted in its team colour like the model, and the tank turns its gun', async () => {
    const lib = Object.create(models) as ModelLibrary;
    lib.instantiate = (_: string, name: string) => models.instantiate('procedural/hull/tank', name);
    const root = createMountNode(scene, lib, 'tank', 'tank7', '#2244cc');
    for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 0));
    const gun = mountTurret(root)!;
    expect(gun.barrel).toBeTruthy();
    const at = () => (root.getChildMeshes().find((m) => m.name.endsWith('gun'))!.computeWorldMatrix(true), root.getChildMeshes().find((m) => m.name.endsWith('gun'))!.getBoundingInfo().boundingBox.centerWorld.clone());
    const before = at();
    gun.turret.rotation.y = Math.PI / 2;
    gun.turret.computeWorldMatrix(true);
    gun.barrel!.computeWorldMatrix(true);
    const after = at();
    expect(before.z).toBeGreaterThan(1);
    expect(after.x).toBeCloseTo(before.z, 1);
    const hull = root.getChildMeshes().find((m) => m.name.endsWith('hull'))!.material as StandardMaterial;
    expect(hull.diffuseColor.b).toBeGreaterThan(hull.diffuseColor.r * 1.3);
  });
});
