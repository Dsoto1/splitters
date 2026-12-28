import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import '@babylonjs/core/Meshes/meshLODLevel';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/pbr.fragment';
import surfaces from '../../../content/surfaces.json';
import { applyPropSurfaces } from '../src/content/propSurfaces.ts';
import { PropBatches } from '../src/game/propBatches.ts';
import { GRAIN_LAYERS, GRAIN_SIZE, KIT_ONE_SLOTS, KitGrainPlugin, kitOneFinish, kitOneKind, kitOneOn } from '../src/game/kitOne.ts';
import { enableCloudShadows, watchCloudShadows } from '../src/game/cloudShadows.ts';
import { withPropFade } from '../src/game/propFade.ts';

/**
 * KIT-ONE-MATERIAL (docs/verify/2026-12-24-stj-capacity/one-kit-material.md): our own furniture is a material a surface,
 * nine in a furnished house; on Low they differ by roughness and metalness alone, yet each was a mesh, and a draw, of its
 * own in every square of the map. On Low a square's furniture is one mesh; on Medium and High too, since the grain every
 * surface has there comes from the layers of one array texture (STJ-FRAMES, docs/perf/2026-12-28-stj-frames).
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  // (The engine without a graphics card has no array textures: these keep what they are given, as the real one does.)
  Object.assign(engine, {
    createRawTexture2DArray: (data: Uint8Array) => Object.assign(new InternalTexture(engine, InternalTextureSource.Raw2DArray), { _bufferView: data, isReady: true }),
    updateRawTexture2DArray: (t: InternalTexture, data: Uint8Array) => void (t._bufferView = data),
  });
  engines.push(engine);
  return new Scene(engine);
}

const SURFACES = new Map(surfaces.surfaces.map((s) => [s.id, { roughness: s.roughness, metallic: s.metallic }]));
/** The nine St. Jasper's furniture is made of. */
const NINE = ['wood', 'painted_wood', 'metal', 'painted_metal', 'stone', 'fabric', 'plastic', 'glass', 'glazed'];

/** A surface's material as a kit file brings it (tools/content/kit/glb.mjs), on Low: no picture of any kind. */
function material(s: Scene, surface: string, extras: Record<string, unknown> = {}): PBRMaterial {
  const m = new PBRMaterial(`kit_${surface}`, s);
  m.albedoColor = Color3.White();
  m.roughness = SURFACES.get(surface)!.roughness;
  m.metallic = SURFACES.get(surface)!.metallic;
  m.metadata = { gltf: { extras: { surface, tile: 0.9, uv: 0.001, detail: [0.5, 0.5, 0.5], ...extras } } };
  return m;
}

/** A kit model as ModelLibrary.staticSources gives it: one mesh in one material, parked; with a lighter level at 30 m. */
function source(s: Scene, name: string, mat: PBRMaterial, lod = false): Mesh[] {
  const a = CreateBox(`${name}_a`, { size: 1 }, s);
  a.setVerticesData(VertexBuffer.UV2Kind, Array.from({ length: a.getTotalVertices() * 2 }, (_, i) => 100 + i));
  a.material = mat;
  a.position.y = -10000;
  if (lod) {
    const low = CreateBox(`${name}_low`, { size: 0.9 }, s);
    low.material = mat;
    low.position.y = -10000;
    a.addLODLevel(30, low);
  }
  return [a];
}

function placed(s: Scene, name: string, x: number, z = 4): TransformNode {
  const n = new TransformNode(name, s);
  n.position.set(x, 0, z);
  return n;
}

const merged = (s: Scene) => s.meshes.filter((m) => m.name.startsWith('static_merged_') && !m.isDisposed()) as Mesh[];

/** A room in one square: a piece of each surface, 3 m apart, that can break. */
async function room(one: boolean | 'grain', mats?: (s: Scene) => PBRMaterial[]) {
  const s = scene();
  const list = mats ? mats(s) : NINE.map((n) => material(s, n));
  const models = new Map(list.map((m, i) => [`kit/p${i}`, source(s, `p${i}`, m, true)]));
  const batches = new PropBatches(s, async (p) => models.get(p)!, 15, false, true, true, false, { kitOne: one });
  const nodes = list.map((_, i) => placed(s, `n${i}`, 2 + 3 * i));
  await Promise.all(nodes.map((n, i) => batches.add(`kit/p${i}`, n, false, null, false, true, 1)));
  batches.update(new Vector3(0, 2, 0), 0);
  return { s, list, batches, nodes };
}

/** The roughness and metalness each vertex of a merged mesh reads, by the place (n of the room's pieces) it belongs to. */
function finishes(mesh: Mesh): Map<number, Set<string>> {
  const table = (mesh.material as PBRMaterial).metallicTexture as RawTexture;
  const texels = table.getInternalTexture()!._bufferView as Uint8Array;
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const at = mesh.getVerticesData(VertexBuffer.UV2Kind)!;
  const out = new Map<number, Set<string>>();
  for (let v = 0; v < pos.length / 3; v++) {
    const piece = Math.round((pos[v * 3]! - 2) / 3);
    const slot = Math.floor(at[v * 2]! * KIT_ONE_SLOTS);
    expect([at[v * 2], at[v * 2 + 1]]).toEqual([(slot + 0.5) / KIT_ONE_SLOTS, 0.5]);
    out.set(piece, (out.get(piece) ?? new Set()).add(`${texels[slot * 4 + 1]}|${texels[slot * 4 + 2]}`));
  }
  return out;
}

/** The places (x) of the pieces a merged mesh draws, from its index list. */
function drawnAt(m: Mesh): number[] {
  if (!m.isEnabled()) return [];
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
  return [...new Set(Array.from(m.getIndices()!, (i) => Math.round((pos[i * 3]! - 2) / 3)))].sort((a, b) => a - b);
}

/** The nine surfaces as Medium and High have them: with their grain put on, as a loaded model's (propSurfaces.ts). */
const grained = (s: Scene, extras: Record<string, unknown> = {}): PBRMaterial[] => {
  const c = new AssetContainer(s);
  for (const n of NINE) {
    const d = surfaces.surfaces.find((q) => q.id === n)!;
    const own = 'detail' in d && d.detail ? { tile: d.tile, detail: [d.detail.albedo, d.detail.roughness, d.detail.bump] } : { tile: undefined, detail: undefined };
    c.materials.push(material(s, n, { ...own, ...extras }));
  }
  applyPropSurfaces(c, s);
  return c.materials as PBRMaterial[];
};
const WEBGL2 = { webGLVersion: 2 };

describe('our own furniture in one material on Low (KIT-ONE-MATERIAL)', () => {
  it('nine surfaces in one square are one mesh, nine with ?perfoff=kitone', async () => {
    expect(kitOneOn('low')).toBe(true);
    expect(merged((await room(true)).s).length).toBe(1);
    expect(merged((await room(false)).s).length).toBe(9);
  });

  it('every vertex reads its own surface\'s roughness and metalness, at every level of detail', async () => {
    const { s } = await room(true);
    const mesh = merged(s)[0]!;
    const want = NINE.map((n) => [`${Math.round(SURFACES.get(n)!.roughness * 255)}|${Math.round(SURFACES.get(n)!.metallic * 255)}`]);
    const got = finishes(mesh);
    expect([...got.keys()].sort((a, b) => a - b)).toEqual(NINE.map((_, i) => i));
    expect(NINE.map((_, i) => [...got.get(i)!])).toEqual(want);
    // Both levels of each piece are in it (24 corners a box), only one of them drawn.
    expect(mesh.getTotalVertices()).toBe(9 * 2 * 24);
    expect(mesh.getTotalIndices()).toBe(9 * 36);
    const m = mesh.material as PBRMaterial;
    expect([m.roughness, m.metallic, m.useRoughnessFromMetallicTextureGreen, m.useMetallnessFromMetallicTextureBlue, m.useRoughnessFromMetallicTextureAlpha]).toEqual([1, 1, true, true, false]);
    expect(m.metallicTexture!.coordinatesIndex).toBe(1);
  });

  it('the models keep their own materials and coordinates: what fades, stands alone or shows in MapMaker is as it was', async () => {
    const { list, s } = await room(true);
    expect(list.map((m) => m.name)).toEqual(NINE.map((n) => `kit_${n}`));
    expect(list.every((m) => !m.metallicTexture && m.metallic === SURFACES.get(m.name.slice(4))!.metallic && m.roughness === SURFACES.get(m.name.slice(4))!.roughness)).toBe(true);
    expect((s.getMeshByName('p0_a') as Mesh).getVerticesData(VertexBuffer.UV2Kind)![0]).toBe(100);
    expect((s.getMeshByName('p0_a') as Mesh).material).toBe(list[0]);
  });

  it('only roughness and metalness may differ: glow, back faces, see-through, colour and any other setting keep a material apart', async () => {
    const differ: Record<string, (m: PBRMaterial) => void> = {
      glow: (m) => (m.emissiveColor = new Color3(0.5, 0.2, 0)),
      'both sides': (m) => (m.backFaceCulling = false),
      colour: (m) => (m.albedoColor = new Color3(0.5, 0.5, 0.5)),
      transparency: (m) => (m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST),
      alpha: (m) => (m.alpha = 0.995),
      unlit: (m) => (m.unlit = true),
      'depth offset': (m) => (m.zOffset = -1),
      'a coat of varnish': (m) => (m.clearCoat.isEnabled = true),
      'a note of its own': (m) => ((m.metadata.gltf.extras as Record<string, unknown>).lamp = 2),
    };
    for (const [what, change] of Object.entries(differ)) {
      const s = scene();
      const [a, b, c] = [material(s, 'wood'), material(s, 'metal'), material(s, 'stone')];
      change(b);
      expect(kitOneKind(a), what).toBe(kitOneKind(c));
      expect(kitOneKind(b), what).not.toBe(kitOneKind(a));
      expect(kitOneFinish(b)?.material, what).not.toBe(kitOneFinish(a)!.material);
      expect(kitOneFinish(c)!.material, what).toBe(kitOneFinish(a)!.material);
      // What the kind has in common comes along.
      const shared = kitOneFinish(b)!.material;
      expect([shared.emissiveColor.asArray(), shared.backFaceCulling, shared.albedoColor.asArray(), shared.transparencyMode, shared.alpha, shared.unlit, shared.zOffset, shared.clearCoat.isEnabled], what).toEqual([b.emissiveColor.asArray(), b.backFaceCulling, b.albedoColor.asArray(), b.transparencyMode, b.alpha, b.unlit, b.zOffset, b.clearCoat.isEnabled]);
    }
    // See-through glass is never merged at all: it is sorted by how far it is, a draw of its own.
    const { s, list } = await room(true, (q) => {
      const panes = NINE.map((n) => material(q, n));
      panes[7]!.alpha = 0.4;
      return panes;
    });
    expect(merged(s).length).toBe(1);
    expect(drawnAt(merged(s)[0]!)).toEqual([0, 1, 2, 3, 4, 5, 6, 8]);
    expect(kitOneFinish(list[7]!)!.material).not.toBe(merged(s)[0]!.material);
  });

  it('what changes while a match runs keeps no material apart: the scene\'s exposure, a settled material frozen, a fade given', () => {
    const s = scene();
    const [a, b, c] = [material(s, 'wood'), material(s, 'metal'), material(s, 'stone')];
    const first = kitOneFinish(a)!;
    s.imageProcessingConfiguration.exposure = 1.7;
    s.imageProcessingConfiguration.contrast = 0.9;
    b.freeze();
    withPropFade(c);
    for (const m of [a, b, c]) expect(kitOneFinish(m)!.material).toBe(first.material);
    expect(kitOneFinish(a)!.uv2).toEqual(first.uv2!);
    // A look of its own (not the scene's) does.
    b.imageProcessingConfiguration = new ImageProcessingConfiguration();
    expect(kitOneFinish(b)!.material).not.toBe(first.material);
  });

  it('made from a surface that has settled already (frozen), the shared material is not: it still has its table to take', () => {
    const s = scene();
    const first = material(s, 'wood');
    first.freeze();
    expect(kitOneFinish(first)!.material.isFrozen).toBe(false);
    expect(first.isFrozen).toBe(true);
  });

  it('a surface with a picture (the grain Medium and High put on), an atlas pack\'s and any other material keep their own', () => {
    const s = scene();
    const grained = material(s, 'wood');
    grained.detailMap.texture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s);
    grained.detailMap.isEnabled = true;
    const pictured = material(s, 'wood');
    pictured.albedoTexture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s);
    const plain = new PBRMaterial('tree', s);
    plain.roughness = plain.metallic = 0.5;
    for (const m of [grained, pictured, material(s, 'wood', { atlas: 'pack' }), plain, null]) expect(kitOneFinish(m)).toBeNull();
    expect(kitOneFinish(material(s, 'wood', { wear: { map: 'rust', tile: 1, macro: 4 } }))!.material).toBe(kitOneFinish(material(s, 'metal'))!.material);
  });

  it('a table holds sixteen surfaces: the seventeenth keeps its own material; another scene has a table of its own', () => {
    const s = scene();
    const many = Array.from({ length: KIT_ONE_SLOTS + 1 }, (_, i) => {
      const m = material(s, 'wood');
      m.roughness = 0.3 + i / 100;
      return kitOneFinish(m);
    });
    expect(many.slice(0, KIT_ONE_SLOTS).every((f) => f?.material === many[0]!.material)).toBe(true);
    expect(new Set(many.slice(0, KIT_ONE_SLOTS).map((f) => f!.uv2![0])).size).toBe(KIT_ONE_SLOTS);
    expect(many[KIT_ONE_SLOTS]).toBeNull();
    expect(surfaces.surfaces.length).toBeLessThanOrEqual(KIT_ONE_SLOTS);
    expect(kitOneFinish(material(scene(), 'wood'))!.material).not.toBe(many[0]!.material);
  });

  it('a broken piece leaves the one mesh and is back the next round, its lighter level drawn from afar', async () => {
    const { s, batches, nodes } = await room(true);
    const mesh = merged(s)[0]!;
    const all = NINE.map((_, i) => i);
    expect(drawnAt(mesh)).toEqual(all);
    // As GameView.setPropShown does it: the root off (or on again), then told.
    const stand = (i: number, on: boolean) => {
      nodes[i]!.setEnabled(on);
      batches.shown(nodes[i]!);
    };
    stand(2, false);
    stand(5, false);
    batches.update(new Vector3(0, 2, 0), 8);
    expect(drawnAt(mesh)).toEqual(all.filter((i) => i !== 2 && i !== 5));
    expect(batches.stats()).toMatchObject({ merged: 9, mergedMeshes: 1, breakable: 9, hidden: 2 });
    stand(2, true);
    stand(5, true);
    batches.update(new Vector3(0, 2, 0), 12);
    expect(drawnAt(mesh)).toEqual(all);
    batches.update(new Vector3(0, 2, 200), 16);
    expect(drawnAt(mesh)).toEqual(all);
    // (The lighter boxes are 0.9 m: their corners stand 0.45 m from the middle.)
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    expect(new Set(Array.from(mesh.getIndices()!, (i) => Math.round(Math.abs(pos[i * 3 + 1]!) * 100)))).toEqual(new Set([45]));
    expect(batches.copyState(nodes[3]!)).toMatchObject({ drawn: 9, drawnHere: true, level: 1 });
    expect(merged(s)).toEqual([mesh]);
  });

  it('after a lost graphics context the square is made again in the same material', async () => {
    const s = scene();
    const list = NINE.map((n) => material(s, n));
    const models = new Map(list.map((m, i) => [`kit/p${i}`, source(s, `p${i}`, m)]));
    const batches = new PropBatches(s, async (p) => models.get(p)!, 15, false, true, false, false, { kitOne: true });
    await Promise.all(list.map((_, i) => batches.add(`kit/p${i}`, placed(s, `n${i}`, 2 + 3 * i), false, null, false, false, 1)));
    batches.update(new Vector3(0, 2, 0), 0);
    const before = merged(s)[0]!;
    const { material: shared } = before;
    s.getEngine().onContextRestoredObservable.notifyObservers(s.getEngine());
    const after = merged(s);
    expect([after.length, before.isDisposed(), after[0]!.material === shared, after[0]!.getTotalIndices()]).toEqual([1, true, true, 9 * 36]);
  });
});

describe('our own furniture in one material on Medium and High, its grain with it (`?perfoff=kitgrain`)', () => {
  it('nine surfaces with their grain are one mesh; nine where the page draws without array textures', async () => {
    expect(kitOneOn('medium', WEBGL2)).toBe('grain');
    expect(kitOneOn('high', WEBGL2)).toBe('grain');
    expect([kitOneOn('high', { webGLVersion: 1 }), kitOneOn('high', { isWebGPU: true, webGLVersion: 2 }), kitOneOn('high')]).toEqual([false, false, false]);
    expect(merged((await room('grain', grained)).s).length).toBe(1);
    expect(merged((await room(true, grained)).s).length).toBeGreaterThan(1);
    expect(merged((await room(false, grained)).s).length).toBe(9);
  });

  it("the clouds' shade, which every lit material of a match has beside its own pictures, keeps none apart", async () => {
    // As a match has it: the materials take the plugin as they are made, and the clouds' picture once the sky is up.
    const clouded = (s: Scene): PBRMaterial[] => {
      const list = grained(s);
      watchCloudShadows(s);
      enableCloudShadows(s, RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s), new DirectionalLight('sun', new Vector3(0, -1, 0), s));
      expect(list.every((m) => m.pluginManager!.getPlugin('CloudShadow'))).toBe(true);
      return list;
    };
    const { s } = await room('grain', clouded);
    expect(merged(s).length).toBe(1);
    // The shared material is shaded by them as well, by one plugin.
    const one = merged(s)[0]!.material as PBRMaterial;
    expect(one.serialize().plugins).toHaveProperty('CloudShadowPlugin');
    // A material made after the others hasn't the plugin yet: the same kind all the same.
    const late = grained(s);
    expect([...new Set(late.map((m) => kitOneFinish(m, true)!.material))]).toEqual([one]);
  });

  it("every vertex reads its own surface's numbers and grain, as large as its own material had it", async () => {
    const { s, list } = await room('grain', grained);
    const mesh = merged(s)[0]!;
    const m = mesh.material as PBRMaterial;
    const table = (m.metallicTexture as RawTexture).getInternalTexture()!._bufferView as Uint8Array;
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const at = mesh.getVerticesData(VertexBuffer.UVKind)!;
    const uv = mesh.getVerticesData(VertexBuffer.UV2Kind)!;
    expect([m.metallicTexture!.coordinatesIndex, m.albedoTexture!.coordinatesIndex, m.detailMap.texture!.coordinatesIndex, m.detailMap.isEnabled]).toEqual([0, 1, 1, true]);
    const layers = new Map<number, number>();
    for (let v = 0; v < pos.length / 3; v++) {
      const piece = Math.round((pos[v * 3]! - 2) / 3);
      const own = list[piece]!;
      const slot = Math.floor(at[v * 2]! * KIT_ONE_SLOTS);
      expect([at[v * 2], at[v * 2 + 1]]).toEqual([(slot + 0.5) / KIT_ONE_SLOTS, 0.25]);
      expect([table[slot * 4 + 1], table[slot * 4 + 2]]).toEqual([Math.round(own.roughness! * 255), Math.round(own.metallic! * 255)]);
      const d = own.detailMap;
      const row = [...table.subarray((KIT_ONE_SLOTS + slot) * 4, (KIT_ONE_SLOTS + slot) * 4 + 4)];
      expect(row.slice(0, 3)).toEqual(d.isEnabled ? [d.diffuseBlendLevel, d.roughnessBlendLevel, d.bumpLevel].map((n) => Math.round(n * 255)) : [0, 0, 0]);
      layers.set(piece, row[3]!);
      // (Each piece's own coordinates count up from 100, corner by corner, at every level the same way or as the box made them.)
      const repeat = d.isEnabled ? (d.texture as Texture).uScale : 1;
      if (v < 24) expect(uv[v * 2]! / repeat).toBeCloseTo(100 + v * 2, 2);
    }
    // A layer a picture; glass and glazed ware, which have none, read the plain one.
    const pictured = NINE.map((_, i) => i).filter((i) => list[i]!.detailMap.isEnabled);
    expect(new Set(pictured.map((i) => layers.get(i))).size).toBe(pictured.length);
    expect(pictured.length).toBeGreaterThan(5);
    for (const i of pictured) expect(layers.get(i)).toBeGreaterThan(0);
    for (let i = 0; i < 9; i++) if (!pictured.includes(i)) expect(layers.get(i)).toBe(0);
    expect(surfaces.surfaces.filter((q) => 'texture' in q && q.texture).length).toBeLessThan(GRAIN_LAYERS);
    expect(surfaces.size).toBe(GRAIN_SIZE);
  });

  it('a picture goes into its layer when it comes, a late one too; until then the layer is plain', async () => {
    const s = scene();
    const [wood, painted] = grained(s) as [PBRMaterial, PBRMaterial];
    const pictures = [wood, painted].map((m, i) => {
      const t = m.detailMap.texture as Texture;
      const p = { side: 1, ready: i === 0 };
      t.isReady = () => p.ready;
      t.getSize = () => ({ width: p.side, height: p.side }) as ReturnType<Texture['getSize']>;
      t.readPixels = () => Promise.resolve(new Uint8Array(GRAIN_SIZE * GRAIN_SIZE * 4).fill(10 + i));
      return p;
    });
    pictures[0]!.side = GRAIN_SIZE;
    const grains = (kitOneFinish(wood, true)!.material.detailMap.texture as RawTexture2DArray).getInternalTexture()!;
    kitOneFinish(painted, true);
    const layer = (i: number) => new Set((grains._bufferView as Uint8Array).subarray(i * GRAIN_SIZE * GRAIN_SIZE * 4, (i + 1) * GRAIN_SIZE * GRAIN_SIZE * 4));
    await expect.poll(() => [...layer(1)]).toEqual([10]);
    expect([[...layer(0)], [...layer(2)]]).toEqual([[128], [128]]);
    pictures[1]!.side = GRAIN_SIZE;
    pictures[1]!.ready = true;
    await expect.poll(() => [...layer(2)]).toEqual([11]);
    expect([...layer(0)]).toEqual([128]);
  });

  it("what else rides the first coordinates keeps its own material: a weathered family's masks, a lamp's glass; the grain of another make too", () => {
    const s = scene();
    const [wood, painted, metal] = grained(s) as [PBRMaterial, PBRMaterial, PBRMaterial];
    expect(kitOneFinish(wood, true)).not.toBeNull();
    (painted.metadata.gltf.extras as Record<string, unknown>).wear = { map: 'rust', tile: 1, macro: 4 };
    expect(kitOneFinish(painted, true)).toBeNull();
    metal.emissiveTexture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s);
    expect(kitOneFinish(metal, true)).toBeNull();
    const odd = material(s, 'stone');
    odd.detailMap.texture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s);
    odd.detailMap.isEnabled = true;
    expect(kitOneFinish(odd, true)).toBeNull();
    // The models' own materials keep their pictures.
    expect([wood.albedoTexture!.coordinatesIndex, (wood.detailMap.texture as Texture).name.includes('surfaces/wood')]).toEqual([1, true]);
  });

  it("the lines the shared material's shader replaces are in Babylon's text, once each", () => {
    const includes = ShaderStore.IncludesShadersStore;
    const text = `${includes['samplerFragmentDeclaration']!.replaceAll('_SAMPLERNAME_', 'detail').replaceAll('_DEFINENAME_', 'DETAIL')}\n${includes['bumpFragment']}`;
    const code = new KitGrainPlugin(new PBRMaterial('any', scene())).getCustomCode('fragment')!;
    expect(Object.keys(code).length).toBe(2);
    for (const line of Object.keys(code)) expect(text.match(new RegExp(line.slice(1), 'g'))?.length, line).toBe(1);
    const main = ShaderStore.ShadersStore['pbrPixelShader']!;
    expect(main).toMatch(/#include<samplerFragmentDeclaration>\(_DEFINENAME_,DETAIL,_VARYINGNAME_,Detail,_SAMPLERNAME_,detail\)|#include<pbrFragmentSamplersDeclaration>/);
    expect(main).toContain('#include<bumpFragment>');
    // Its strengths are read by the name the plugin takes over, in the same function (main).
    expect(main.indexOf(',vDetailInfos')).toBeGreaterThan(main.indexOf('#include<bumpFragment>'));
  });
});
