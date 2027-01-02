import { ScopeGlints } from '../src/game/scopeGlint.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { ImpactVisuals } from '../src/game/impactVisuals.ts';
import { Splats } from '../src/game/splatDecals.ts';
import { ZoneVisuals } from '../src/game/arsenalVisuals.ts';
import { SteadyArcs } from '../src/game/steadyArcs.ts';
import { GlassVisuals } from '../src/game/glassVisuals.ts';
import { attachOptic, standsOnGun, warmOpticBody, warmOpticGlass } from '../src/game/opticHousing.ts';
import { createStarFlash, kickFlash, warmStarFlash } from '../src/game/muzzleVisuals.ts';
import { GUN_LENS } from '../src/game/gunLens.ts';
import { createBoomRing, warmBoomRing } from '../src/game/boomRing.ts';
import { lootOutlineRadii } from '../src/game/lootGlow.ts';
import { createLootOutline, createPickupVisual, warmDropRing, warmLootOutline } from '../src/game/pickupVisuals.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { WEAPONS_BY_SLOT, getWeapon, type MapEntity } from '@tiletrigger/shared';
import { opticOf } from '../src/game/optics.ts';
import { makeMap } from '../../shared/test/helpers.ts';

// The loading gate's warm-up draws a fight's own pieces as play does (docs/perf/2026-12-18-r03-shaders-after-gate.md;
// the e2e flow warmvariants checks the programs): here, that each draws nothing to see and leaves nothing behind.

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

// The holes' and smoke's textures are drawn on a canvas: a do-nothing one under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, -6), s);
  return s;
}

const names = (s: Scene): string[] => s.meshes.map((m) => m.name).sort();
/** A thin-instanced mesh's instances' matrices, all zero (each draws to a point: nothing on screen). */
const allZero = (m: Mesh): boolean => {
  const n = m.thinInstanceCount;
  const buf = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array | null } })._thinInstanceDataStorage.matrixData;
  return n > 0 && !!buf && Array.from(buf.subarray(0, n * 16)).every((v) => v === 0);
};

describe('the warm-up draws of a fight\'s pieces', () => {
  it('bullet holes: one zero-size hole on the level\'s mesh and a prop look\'s, back to none at the end', () => {
    const s = scene();
    const fx = new ImpactVisuals(s, () => null);
    const before = names(s);
    const level = s.getMeshByName('bulletHoles') as Mesh;
    // (Off while the level has none: at a count of 0 Babylon draws the disc itself, a hole at the map's middle.)
    expect([level.thinInstanceCount, level.isVisible]).toEqual([0, false]);
    const end = fx.warmDraw();
    expect([level.thinInstanceCount, level.isVisible]).toEqual([1, true]);
    const prop = s.getMeshByName('bulletHolesWarm') as Mesh;
    expect(allZero(level)).toBe(true);
    expect(allZero(prop)).toBe(true);
    expect((prop.material?.name ?? '').startsWith('bulletHoleMat_')).toBe(true);
    // As the holes of play are from their first frame (propHoles.test.ts): the same program.
    expect(prop.receiveShadows).toBe(true);
    end();
    expect([level.thinInstanceCount, level.isVisible]).toEqual([0, false]);
    // (The puff's mesh goes back to its pool, kept for the first puffs in play.)
    expect(names(s).filter((n) => n !== 'puff')).toEqual(before);
    expect(fx.holesInLevel).toBe(0);
  });

  it('puffs: one in a puff\'s own material (not the dust\'s), a speck, uniform; back to its pool, material gone at the end', () => {
    const s = scene();
    const fx = new ImpactVisuals(s, () => null);
    const end = fx.warmDraw();
    const puff = s.meshes.find((m) => m.name === 'puff' && m.isEnabled()) as Mesh;
    expect(puff.material?.name).toBe('puff_warm');
    expect(puff.alwaysSelectAsActiveMesh).toBe(true);
    expect(puff.scaling.x).toBeLessThan(0.01);
    expect(puff.scaling.x).toBe(puff.scaling.y);
    expect(puff.scaling.y).toBe(puff.scaling.z);
    end();
    expect(puff.isEnabled()).toBe(false);
    expect(puff.alwaysSelectAsActiveMesh).toBe(false);
    expect(s.materials.some((m) => m.name === 'puff_warm')).toBe(false);
  });

  it('bullet holes: a hole made during the warm-up stays', () => {
    const s = scene();
    const fx = new ImpactVisuals(s, () => null);
    const end = fx.warmDraw();
    const level = s.getMeshByName('bulletHoles') as Mesh;
    (fx as unknown as { holeCount: number }).holeCount = 1;
    level.thinInstanceCount = 1;
    end();
    expect(level.thinInstanceCount).toBe(1);
  });

  it('splats: a patch of every look on the stage, near invisible, with its own material, gone at the end', () => {
    const s = scene();
    const splats = new Splats(s, () => null);
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const mats = s.materials.length;
    const end = splats.warmDraw(stage);
    const made = s.meshes.filter((m) => m.parent === stage);
    expect(made.map((m) => m.name).sort()).toEqual(['splat_acid', 'splat_blood', 'splat_goo', 'splat_oil', 'splat_scorch', 'splat_scorch_glow']);
    for (const m of made.filter((x) => !x.name.endsWith('_glow'))) {
      expect(m.visibility).toBeLessThanOrEqual(0.01);
      expect(m.receiveShadows).toBe(true);
      expect(m.material?.name).toBe(m.name);
    }
    end();
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
  });

  it("splats: a burning patch's glow is warmed on the very piece play makes: its shape, its mask, near invisible, drawn every frame", () => {
    const s = scene();
    const splats = new Splats(s, () => null);
    const stage = new TransformNode('stage', s);
    const textures = () => s.textures.length;
    // (The looks' own shapes are kept for play; made here first, so what is counted is the glow's.)
    splats.warmDraw(stage)();
    const before = textures();
    const end = splats.warmDraw(stage);
    const patch = s.getMeshByName('splat_scorch') as Mesh;
    const glow = s.getMeshByName('splat_scorch_glow') as Mesh;
    const mat = glow.material as StandardMaterial;
    expect(mat.name).toBe('splatGlow');
    expect(mat.opacityTexture).toBe((patch.material as StandardMaterial).diffuseTexture);
    expect(mat.emissiveTexture).not.toBeNull();
    expect(glow.geometry).toBe(patch.geometry);
    expect(glow.visibility).toBeLessThanOrEqual(0.01);
    expect(glow.alwaysSelectAsActiveMesh).toBe(true);
    expect(glow.isWorldMatrixFrozen).toBe(false);
    end();
    expect(s.meshes.some((m) => m.name.endsWith('_glow'))).toBe(false);
    expect(textures()).toBe(before);
  });

  it('smoke: one zero-size puff of the cloud\'s material, gone at the end', () => {
    const s = scene();
    const zones = new ZoneVisuals(s);
    const before = names(s);
    const end = zones.warmDraw();
    const puffs = s.getMeshByName('zone_smoke') as Mesh;
    expect(puffs.material?.name).toBe('arsenal_smoke');
    expect(allZero(puffs)).toBe(true);
    end();
    expect(names(s)).toEqual(before);
    expect(zones.effectCount()).toBe(0);
  });

  it('an arc beam: stretched as a beam is, additive at a thousandth, gone at the end', () => {
    const s = scene();
    const arcs = new SteadyArcs(s);
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const end = arcs.warmDraw(stage);
    const beam = s.getMeshByName('steadyArc_warm') as Mesh;
    expect(beam.scaling.x).toBeCloseTo(0.035);
    expect(beam.scaling.y).toBeGreaterThan(1);
    expect((beam.material as unknown as { alpha: number }).alpha).toBeLessThanOrEqual(0.001);
    expect(arcs.count).toBe(0);
    end();
    expect(names(s)).toEqual(before);
  });

  it('glass cracks: one zero-size crack on a map with panes, back to none at the end; the first real one then makes nothing new', () => {
    const s = scene();
    const map = makeMap([]);
    const pane = { id: 'p1', kind: 'destructible', model: 'glass', position: [10, 0, 10], yaw: 0 } as MapEntity;
    const glass = new GlassVisuals(s);
    glass.build({ ...map, entities: [...map.entities, pane] });
    expect(s.getMeshByName('glass_cracks')).toBeNull();
    const end = glass.warmDraw();
    const sheet = s.getMeshByName('glass_cracks') as Mesh;
    expect(allZero(sheet)).toBe(true);
    expect(glass.counts.cracks).toBe(0);
    end();
    expect(sheet.thinInstanceCount).toBe(0);
    // A round stopped by the pane, 2 m in front of it: drawn on the same sheet, no mesh or material of its own.
    const mats = s.materials.length;
    const before = names(s);
    const box = (glass as unknown as { panes: { box: { center: { x: number; y: number; z: number }; half: { x: number; z: number } } }[] }).panes[0]!.box;
    const { x, y, z } = box.center;
    const hit = box.half.z < box.half.x ? glass.strike({ x, y, z: z - 2 }, { x, y, z: z - box.half.z }) : glass.strike({ x: x - 2, y, z }, { x: x - box.half.x, y, z });
    expect(hit).not.toBeNull();
    expect(sheet.thinInstanceCount).toBe(1);
    expect(allZero(sheet)).toBe(false);
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
  });

  it('glass cracks: a crack made during the warm-up stays, and a map without panes makes nothing', () => {
    const s = scene();
    const map = makeMap([]);
    const pane = { id: 'p1', kind: 'destructible', model: 'glass', position: [10, 0, 10], yaw: 0 } as MapEntity;
    const glass = new GlassVisuals(s);
    glass.build({ ...map, entities: [...map.entities, pane] });
    const end = glass.warmDraw();
    const { center: c, half } = (glass as unknown as { panes: { box: { center: { x: number; y: number; z: number }; half: { x: number; z: number } } }[] }).panes[0]!.box;
    if (half.z < half.x) glass.strike({ x: c.x, y: c.y, z: c.z - 2 }, { x: c.x, y: c.y, z: c.z - half.z });
    else glass.strike({ x: c.x - 2, y: c.y, z: c.z }, { x: c.x - half.x, y: c.y, z: c.z });
    end();
    const sheet = s.getMeshByName('glass_cracks') as Mesh;
    expect(sheet.thinInstanceCount).toBe(1);
    expect(allZero(sheet)).toBe(false);
    const bare = scene();
    const none = new GlassVisuals(bare);
    none.build(map);
    const before = names(bare);
    none.warmDraw()();
    expect(names(bare)).toEqual(before);
    expect(bare.materials.some((m) => m.name === 'glassCrackMat')).toBe(false);
  });

  it('a sight\'s glass: a speck on the stage, gone at the end', () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const mats = s.materials.length;
    const end = warmOpticGlass(s, stage);
    const glass = s.getMeshByName('opticGlass_warm') as Mesh;
    expect(glass.parent).toBe(stage);
    glass.computeWorldMatrix(true);
    const size = glass.getBoundingInfo().boundingBox.extendSize;
    expect(Math.max(size.x, size.y)).toBeLessThanOrEqual(0.001);
    end();
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
  });
  it('a sight\'s housing: a speck that wears what the sight on your own gun wears, and only for a sight that stands on its gun', () => {
    const s = scene();
    const gun = new TransformNode('gun', s);
    const plasma = getWeapon('core.plasma');
    expect(standsOnGun(opticOf(plasma))).toBe(true);
    attachOptic(s, gun, plasma, true);
    const real = s.getMeshByName('opticBody') as Mesh;
    const speck = warmOpticBody(s, gun);
    expect(speck.material).toBe(real.material);
    expect([speck.renderingGroupId, speck.receiveShadows]).toEqual([real.renderingGroupId, real.receiveShadows]);
    expect(speck.getVerticesDataKinds().sort()).toEqual(real.getVerticesDataKinds().sort());
    speck.dispose();
    expect(real.material).not.toBeNull();
    expect(standsOnGun(null)).toBe(false);
    for (const w of WEAPONS_BY_SLOT) if (opticOf(w)?.window || opticOf(w)?.kind.scopeModel) expect(standsOnGun(opticOf(w)), w.id).toBe(false);
  });
  it('a far player\'s star flash: a speck on the stage, its texture turned as a fired flash\'s is (the same program), gone at the end', () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const mats = s.materials.length;
    // A fired flash's texture is turned (kickFlash): Babylon then reads its UVs through the texture's matrix, another program.
    const fired = createStarFlash(s, 'fired', 0.55);
    kickFlash(fired, 1);
    const firedTex = (fired.material as StandardMaterial).diffuseTexture!;
    (firedTex as unknown as { wAng: number }).wAng = 0;
    expect(firedTex.getTextureMatrix().isIdentityAs3x2()).toBe(true);
    fired.material!.dispose(false, false);
    fired.dispose();
    const end = warmStarFlash(s, stage, 'prewarm_star_flash', 0.55);
    const star = s.getMeshByName('prewarm_star_flash') as Mesh;
    expect(star.parent).toBe(stage);
    expect(star.isEnabled()).toBe(true);
    expect(star.alwaysSelectAsActiveMesh).toBe(true);
    expect(Math.max(star.scaling.x, star.scaling.y)).toBeLessThan(0.01);
    const tex = (star.material as StandardMaterial).diffuseTexture!;
    expect(tex.getTextureMatrix().isIdentityAs3x2()).toBe(false);
    end();
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
    // The texture is every flash's: it stays.
    expect(s.textures.includes(tex)).toBe(true);
  });

  it('your own star at the hip: also warmed under the hip view root\'s scaling (GUN_LENS, GUN_LENS, 1), so its non-uniform program is built too; gone at the end', () => {
    // Your own star hangs under the view root, which the hip draws GUN_LENS larger across the view axis only
    // (view.ts opticRoot): a non-uniform world matrix, Babylon's NONUNIFORMSCALING define, a program of its own. Warmed
    // uniform only, a railgun shot from the hip built it in play (docs/perf/2026-12-20-warm-nus-weapons-review.md;
    // e2e warmvariants' hip shot).
    const s = scene();
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const mats = s.materials.length;
    const end = warmStarFlash(s, stage, 'prewarm_own_star', 0.32, [GUN_LENS, GUN_LENS, 1]);
    const star = s.getMeshByName('prewarm_own_star') as Mesh;
    expect(star.isEnabled()).toBe(true);
    expect(star.alwaysSelectAsActiveMesh).toBe(true);
    star.computeWorldMatrix(true);
    expect(star.nonUniformScaling).toBe(true);
    // Still a speck: no bigger on screen than the far star's warm.
    const world = star.getWorldMatrix();
    expect(Math.hypot(world.m[0]!, world.m[1]!, world.m[2]!)).toBeLessThan(0.01);
    end();
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
  });

  it("the ring under a dropped weapon: catches shadows from the moment it is made, and the warm-up draws the very shape play copies", () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const end = warmDropRing(s, stage);
    const [warm] = stage.getChildMeshes() as InstancedMesh[];
    expect(warm!.isAnInstance).toBe(true);
    expect(warm!.alwaysSelectAsActiveMesh).toBe(true);
    // Before any sweep of new meshes (atmosphere.ts sortNew): one program, not two.
    expect(warm!.sourceMesh.receiveShadows).toBe(true);
    warm!.computeWorldMatrix(true);
    expect(Math.max(...warm!.getBoundingInfo().boundingBox.extendSizeWorld.asArray())).toBeLessThan(0.01);
    const src = warm!.sourceMesh;
    end();
    expect(stage.getChildMeshes()).toEqual([]);
    // The first weapon dropped in play: another copy of that shape, in its material, nothing new made for it.
    const made = [s.meshes.length, s.materials.length];
    const never = { instantiateWhole: () => new Promise(() => {}) } as unknown as ModelLibrary;
    const root = createPickupVisual(s, never, 'core.weapon_sniper', 'drop_1', true, true);
    const [ring] = root.getChildMeshes() as InstancedMesh[];
    expect(ring!.sourceMesh).toBe(src);
    expect([s.meshes.length, s.materials.length]).toEqual([made[0]! + 1, made[1]]);
  });

  it("the dark outline round a pickup's glow: a speck on the stage drawn as play draws it, gone at the end, and its shape stays for play", () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const end = warmLootOutline(s, stage);
    const [warm] = stage.getChildMeshes() as Mesh[];
    expect(warm!.isEnabled()).toBe(true);
    expect(warm!.alwaysSelectAsActiveMesh).toBe(true);
    // See-through and with its fading edge, as in play (both choose the program).
    expect(warm!.hasVertexAlpha).toBe(true);
    expect(warm!.visibility).toBeGreaterThan(0);
    expect(warm!.visibility).toBeLessThan(1);
    warm!.computeWorldMatrix(true);
    expect(Math.max(...warm!.getBoundingInfo().boundingBox.extendSizeWorld.asArray())).toBeLessThan(0.01);
    const mat = warm!.material;
    end();
    expect(stage.getChildMeshes()).toEqual([]);
    const made = s.materials.length;
    expect(createLootOutline(s, ...lootOutlineRadii('loot.weapon', 1)!, 'first').material).toBe(mat);
    expect(s.materials.length).toBe(made);
  });

  it("a sniper's glint: a speck at no level on the stage, gone at the end; the first glint in play wears the same material and makes no other", () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const glints = new ScopeGlints(s);
    const end = glints.warmDraw(stage);
    const [warm] = stage.getChildMeshes() as Mesh[];
    expect(warm!.alwaysSelectAsActiveMesh).toBe(true);
    warm!.computeWorldMatrix(true);
    expect(Math.max(...warm!.getBoundingInfo().boundingBox.extendSizeWorld.asArray())).toBeLessThan(0.01);
    expect(glints.shown).toEqual({ count: 0, level: 0 });
    const mat = warm!.material;
    end();
    expect(stage.getChildMeshes()).toEqual([]);
    const made = [s.meshes.length, s.materials.length];
    // A scope 30 m off, straight at your eye.
    glints.update(1, { x: 0, y: 1.6, z: 0 }, 1, [{ slot: 3, eye: { x: 0, y: 1.6, z: 30 }, yaw: Math.PI, pitch: 0 }]);
    expect(glints.shown.count).toBe(1);
    expect(s.getMeshByName('scopeGlint_3')!.material).toBe(mat);
    expect([s.meshes.length, s.materials.length]).toEqual([made[0]! + 1, made[1]]);
  });

  it('a pickup made with nothing warmed: its shapes catch shadows from the moment they are made', () => {
    const s = scene();
    const never = { instantiateWhole: () => new Promise(() => {}) } as unknown as ModelLibrary;
    const root = createPickupVisual(s, never, 'core.weapon_sniper', 'drop_1', true, true);
    expect((root.getChildMeshes()[0] as InstancedMesh).sourceMesh.receiveShadows).toBe(true);
  });

  it("a vehicle's blast ring: warmed as play stretches it (wider than it is tall, a program of its own), catching shadows as in play, a speck, gone at the end", () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const before = names(s);
    const mats = s.materials.length;
    // Play's ring, at any moment of its growth.
    const { ring, grow } = createBoomRing(s);
    grow(0.4, 5, 1);
    ring.computeWorldMatrix(true);
    expect(ring.nonUniformScaling).toBe(true);
    expect(ring.receiveShadows).toBe(true);
    ring.material!.dispose();
    ring.dispose();
    const end = warmBoomRing(s, stage);
    const warm = s.getMeshByName('boomRing') as Mesh;
    warm.computeWorldMatrix(true);
    expect(warm.parent).toBe(stage);
    expect(warm.nonUniformScaling).toBe(true);
    expect(warm.receiveShadows).toBe(true);
    expect(warm.alwaysSelectAsActiveMesh).toBe(true);
    expect((warm.material as StandardMaterial).alpha).toBeLessThan(1);
    expect(Math.max(...warm.getBoundingInfo().boundingBox.extendSizeWorld.asArray())).toBeLessThan(0.01);
    end();
    expect(names(s)).toEqual(before);
    expect(s.materials.length).toBe(mats);
  });

  it('a star warmed without a parent scale stays uniform (the far star: no parent, drawn uniform)', () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const end = warmStarFlash(s, stage, 'prewarm_star_flash', 0.55);
    const star = s.getMeshByName('prewarm_star_flash') as Mesh;
    star.computeWorldMatrix(true);
    expect(star.nonUniformScaling).toBe(false);
    end();
  });
});
