import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/meshLODLevel';
import { PROP_BATCH_MIN, PROP_SECTOR, PropBatches, joinsPropBatch, propLoadOrder, propSectorSize, sightOf } from '../src/game/propBatches.ts';
import { setPropLodZoom } from '../src/game/propLod.ts';
import { PROP_FADE_MS } from '../src/game/propFade.ts';
import { buildShadowProxies, proxyable } from '../src/game/shadowProxy.ts';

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
function sources(s: Scene, name: string, lod = false): Mesh[] {
  const a = CreateBox(`${name}_a`, { size: 1 }, s);
  a.material = new StandardMaterial(`${name}_ma`, s);
  const b = CreateBox(`${name}_b`, { width: 0.5, height: 2, depth: 0.5 }, s);
  b.material = new StandardMaterial(`${name}_mb`, s);
  for (const m of [a, b]) m.position.y = -10000;
  if (lod) {
    const low = CreateBox(`${name}_low`, { size: 1 }, s);
    low.material = a.material;
    low.position.y = -10000;
    a.addLODLevel(30, low);
    return [a];
  }
  return [a, b];
}

function placed(s: Scene, name: string, x: number, z: number, yaw = 0, scale = 1): TransformNode {
  const n = new TransformNode(name, s);
  n.position.set(x, 0, z);
  n.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), yaw);
  n.scaling.setAll(scale);
  return n;
}

const batchMeshes = (s: Scene) => s.meshes.filter((m) => m.name.startsWith('static_batch_') && !m.name.startsWith('static_batch_near')) as Mesh[];

describe('static prop batches', () => {
  it('draws the copies of a model in a square as thin instances: one mesh per material, at each copy\'s place, tint in the instance colour', async () => {
    const s = scene();
    const src = sources(s, 'crate');
    const batches = new PropBatches(s, async () => src, 15);
    const roots = [placed(s, 'p1', 5, 5), placed(s, 'p2', 20, 10, Math.PI / 2, 2), placed(s, 'p3', PROP_SECTOR + 5, 5)];
    const ok = await Promise.all([batches.add('crate', roots[0]!, false, null), batches.add('crate', roots[1]!, false, '#ff0000'), batches.add('crate', roots[2]!, false, null)]);
    expect(ok).toEqual([true, true, true]);
    batches.update(new Vector3(0, 2, 0));
    const meshes = batchMeshes(s);
    // Two squares, two materials each.
    expect(meshes.length).toBe(4);
    const near = meshes.filter((m) => m.name.endsWith('_0:0'));
    expect(near.map((m) => m.thinInstanceCount)).toEqual([2, 2]);
    // The second copy's matrix: turned, doubled, placed.
    const m = near[0]!.thinInstanceGetWorldMatrices()[1]!;
    const p = Vector3.TransformCoordinates(new Vector3(1, 0, 0), m);
    expect(p.x).toBeCloseTo(20, 4);
    expect(p.z).toBeCloseTo(10 - 2, 4);
    // Tinted: the instance colour carries it (white for the untinted copy).
    const colors = (near[0] as unknown as { _userThinInstanceBuffersStorage: { data: Record<string, Float32Array> } })._userThinInstanceBuffersStorage.data.instanceColor!;
    expect([...colors.slice(0, 8)]).toEqual([1, 1, 1, 1, 1, 0, 0, 1]);
    expect(batches.stats()).toEqual({ meshes: 4, copies: 3, models: 1 });
    // Static (no levels of detail): merged into the shadow proxies like the instances were.
    expect(near.every((x) => proxyable(x))).toBe(true);
    const { sources: merged } = buildShadowProxies(s, near);
    expect(merged.length).toBe(2);
  });

  it('copies pick their level of detail by distance; a model the library can\'t merge stays with the caller', async () => {
    const s = scene();
    const src = sources(s, 'tree', true);
    const batches = new PropBatches(s, async (path) => (path === 'tree' ? src : null), 15);
    const a = placed(s, 'near', 5, 0);
    const b = placed(s, 'far', 60, 0);
    expect(await batches.add('tree', a, false, null)).toBe(true);
    expect(await batches.add('tree', b, false, null)).toBe(true);
    expect(await batches.add('skinned', placed(s, 'x', 0, 0), false, null)).toBe(false);
    batches.update(new Vector3(0, 0, 0));
    const shown = batchMeshes(s).filter((m) => m.isEnabled());
    expect(shown.map((m) => [m.name.includes('_l0_') ? 0 : 1, m.thinInstanceCount]).sort()).toEqual([
      [0, 1],
      [1, 1],
    ]);
    // Walk up to the far one: both at full detail (inside the hysteresis band, 30 m × 0.85, from the far one).
    batches.update(new Vector3(33, 0, 0));
    expect(batchMeshes(s).filter((m) => m.isEnabled()).length).toBe(2);
    batches.update(new Vector3(36, 0, 0));
    const full = batchMeshes(s).filter((m) => m.isEnabled());
    expect(full.length).toBe(1);
    expect(full[0]!.thinInstanceCount).toBe(2);
  });

  it('keeps the lifts the map applies after placing (a box flush on a crate, a hung chandelier) in the copy drawn', async () => {
    const s = scene();
    const src = sources(s, 'box');
    // The model is already loaded (the library's promise settled): the copy still joins only after the caller's loop.
    const batches = new PropBatches(s, () => Promise.resolve(src), 15);
    const root = placed(s, 'onCrate', 4, 6);
    const joined = batches.add('box', root, false, null);
    // GameView.buildMap lifts flush and hung props right after createPropNode, in the same loop.
    root.position.addInPlaceFromFloats(0.002, 0.004, -0.001);
    root.position.y += 0.5;
    expect(await joined).toBe(true);
    batches.update(new Vector3(0, 2, 0));
    const at = Vector3.TransformCoordinates(Vector3.Zero(), batchMeshes(s)[0]!.thinInstanceGetWorldMatrices()[0]!);
    expect(at.x).toBeCloseTo(4.002, 5);
    expect(at.y).toBeCloseTo(0.504, 5);
    expect(at.z).toBeCloseTo(5.999, 5);
  });

  it('small clutter casts only near the camera, through a shadow-only batch', async () => {
    const s = scene();
    const src = sources(s, 'grass');
    const batches = new PropBatches(s, async () => src, 15);
    await batches.add('grass', placed(s, 'g1', 3, 0), true, null);
    await batches.add('grass', placed(s, 'g2', 50, 0), true, null);
    batches.update(new Vector3(0, 0, 0));
    const drawn = batchMeshes(s);
    expect(drawn.every((m) => (m.metadata as { castsNoShadow?: boolean }).castsNoShadow)).toBe(true);
    const near = s.meshes.filter((m) => m.name.startsWith('static_batch_near')) as Mesh[];
    expect(near.length).toBe(2);
    expect(near.every((m) => m.layerMask === 0 && m.isEnabled() && m.thinInstanceCount === 1)).toBe(true);
    batches.update(new Vector3(200, 0, 0));
    expect(near.every((m) => !m.isEnabled())).toBe(true);
  });
  it('batches far copies by wider squares: two squares apart at full detail, one batch at range', async () => {
    expect([0, 1, 2, 3].map(propSectorSize)).toEqual([PROP_SECTOR, PROP_SECTOR * 2, PROP_SECTOR * 4, PROP_SECTOR * 4]);
    const s = scene();
    const src = sources(s, 'tree', true);
    const batches = new PropBatches(s, async () => src, 15);
    // Two copies in neighbouring full-detail squares, the same square at the next level.
    await batches.add('tree', placed(s, 'a', PROP_SECTOR - 8, 0), false, null);
    await batches.add('tree', placed(s, 'b', PROP_SECTOR + 8, 0), false, null);
    batches.update(new Vector3(-300, 0, 0));
    const far = batchMeshes(s).filter((m) => m.isEnabled());
    expect(far.map((m) => [m.name.includes('_l1_') ? 1 : 0, m.thinInstanceCount])).toEqual([[1, 2]]);
    // Near both: one full-detail batch in each square.
    batches.update(new Vector3(PROP_SECTOR, 0, 0));
    const near = batchMeshes(s).filter((m) => m.isEnabled());
    expect(near.map((m) => [m.name.includes('_l0_') ? 0 : 1, m.thinInstanceCount])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  it('breakable props join the batches while intact (?perfoff=breakbatch: their own nodes, as before)', () => {
    expect(joinsPropBatch(PROP_BATCH_MIN, true, false, true)).toBe(true);
    expect(joinsPropBatch(PROP_BATCH_MIN, false, true, true)).toBe(true);
    expect(joinsPropBatch(PROP_BATCH_MIN - 1, true, false, true)).toBe(false);
    // The old path: a prop the map makes breakable, or the catalogue calls breakable, is its own node.
    expect(joinsPropBatch(PROP_BATCH_MIN, true, false, false)).toBe(false);
    expect(joinsPropBatch(PROP_BATCH_MIN, false, true, false)).toBe(false);
    expect(joinsPropBatch(PROP_BATCH_MIN, false, false, false)).toBe(true);
  });

  it('breakable copies draw in batches of their own, which cast as they draw (never merged into the shadow proxies)', async () => {
    const s = scene();
    const src = sources(s, 'crate');
    const batches = new PropBatches(s, async () => src, 15);
    const plain = [placed(s, 'p1', 5, 5), placed(s, 'p2', 9, 5)];
    const breaks = [placed(s, 'b1', 13, 5), placed(s, 'b2', 17, 5), placed(s, 'b3', 21, 5)];
    await Promise.all([...plain.map((r) => batches.add('crate', r, false, null)), ...breaks.map((r) => batches.add('crate', r, false, null, false, true))]);
    batches.update(new Vector3(0, 2, 0));
    const meshes = batchMeshes(s);
    // One square, two materials: a plain batch and a breakable one.
    expect(meshes.length).toBe(4);
    const breakable = meshes.filter((m) => (m.metadata as { breakable?: boolean }).breakable);
    expect(breakable.map((m) => m.thinInstanceCount)).toEqual([3, 3]);
    expect(meshes.filter((m) => !breakable.includes(m)).map((m) => m.thinInstanceCount)).toEqual([2, 2]);
    expect(breakable.some((m) => proxyable(m))).toBe(false);
    expect(meshes.filter((m) => !breakable.includes(m)).every((m) => proxyable(m))).toBe(true);
    expect(batches.copyState(breaks[0]!)).toMatchObject({ breakable: true, drawn: 3, drawnHere: true });
    expect(batches.copyState(plain[0]!)).toMatchObject({ breakable: false, drawn: 2, drawnHere: true });
    expect(batches.stats()).toEqual({ meshes: 4, copies: 5, models: 1, breakable: 3, hidden: 0 });
  });

  it('a broken copy leaves its batch at once, its meshes kept and the others drawn; a new round brings it back', async () => {
    const s = scene();
    const src = sources(s, 'crate');
    const batches = new PropBatches(s, async () => src, 15);
    const roots = [placed(s, 'b1', 5, 5), placed(s, 'b2', 9, 5), placed(s, 'b3', 13, 5)];
    await Promise.all(roots.map((r) => batches.add('crate', r, false, null, false, true)));
    batches.update(new Vector3(0, 2, 0));
    const before = batchMeshes(s);
    // The places drawn: the buffer's first thinInstanceCount matrices (read from the buffer: Babylon's
    // thinInstanceGetWorldMatrices keeps its first reading).
    const at = (m: Mesh) => {
      const data = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
      return Array.from({ length: m.thinInstanceCount }, (_, i) => Math.round(data[16 * i + 12]!));
    };
    expect(at(before[0]!)).toEqual([5, 9, 13]);
    // Broken (GameView.breakProp: the root off, then shown): no camera move needed, no batch made again. The batch
    // counts the change, so the static shadow cache draws it again (shadowCache.ts thinVersion).
    const version = () => (before[0]!.metadata as { thinVersion: number }).thinVersion;
    const v0 = version();
    roots[1]!.setEnabled(false);
    batches.shown(roots[1]!);
    expect(version()).toBeGreaterThan(v0);
    const after = batchMeshes(s);
    expect(after).toEqual(before);
    expect(after.every((m) => !m.isDisposed() && m.thinInstanceCount === 2)).toBe(true);
    expect(at(after[0]!)).toEqual([5, 13]);
    expect(batches.copyState(roots[1]!)).toMatchObject({ drawn: 2, drawnHere: false });
    expect(batches.copyState(roots[0]!)).toMatchObject({ drawn: 2, drawnHere: true });
    expect(batches.stats()).toMatchObject({ breakable: 3, hidden: 1 });
    // A camera move (levels of detail checked again) keeps it out.
    batches.update(new Vector3(4, 2, 0));
    expect(at(batchMeshes(s)[0]!)).toEqual([5, 13]);
    // All broken: the batch is switched off, not taken down.
    for (const r of roots) {
      r.setEnabled(false);
      batches.shown(r);
    }
    expect(batchMeshes(s).every((m) => !m.isEnabled() && !m.isDisposed())).toBe(true);
    // A new round: every root back on.
    for (const r of roots) {
      r.setEnabled(true);
      batches.shown(r);
    }
    expect(batchMeshes(s)).toEqual(before);
    expect(batchMeshes(s).every((m) => m.isEnabled() && m.thinInstanceCount === 3)).toBe(true);
    expect(at(batchMeshes(s)[0]!)).toEqual([5, 9, 13]);
  });

  it('a late joiner: props already broken in the snapshot (switched off before their batch is made) are never drawn', async () => {
    const s = scene();
    const src = sources(s, 'crate');
    const batches = new PropBatches(s, async () => src, 15);
    const roots = [placed(s, 'b1', 5, 5), placed(s, 'b2', 9, 5), placed(s, 'b3', 13, 5)];
    const joined = roots.map((r) => batches.add('crate', r, false, null, false, true));
    // The snapshot lands while the model is still loading.
    roots[0]!.setEnabled(false);
    batches.shown(roots[0]!);
    await Promise.all(joined);
    // And after it joined, before the first frame made its batch.
    roots[2]!.setEnabled(false);
    batches.shown(roots[2]!);
    batches.update(new Vector3(0, 2, 0));
    const meshes = batchMeshes(s);
    expect(meshes.every((m) => m.thinInstanceCount === 1)).toBe(true);
    expect(batches.copyState(roots[1]!)).toMatchObject({ drawn: 1, drawnHere: true });
    expect(batches.copyState(roots[0]!)).toMatchObject({ drawnHere: false });
  });

  it('a broken small breakable leaves its near shadow batch too; indoors it never had one', async () => {
    const s = scene();
    const src = sources(s, 'can');
    const batches = new PropBatches(s, async () => src, 15);
    const out = [placed(s, 'c1', 3, 0), placed(s, 'c2', 5, 0)];
    const inside = placed(s, 'c3', 7, 0);
    await Promise.all([...out.map((r) => batches.add('can', r, true, null, false, true)), batches.add('can', inside, true, null, true, true)]);
    batches.update(new Vector3(0, 0, 0));
    const near = s.meshes.filter((m) => m.name.startsWith('static_batch_near')) as Mesh[];
    expect(near.every((m) => m.thinInstanceCount === 2)).toBe(true);
    out[0]!.setEnabled(false);
    batches.shown(out[0]!);
    expect(near.every((m) => m.isEnabled() && m.thinInstanceCount === 1)).toBe(true);
    // Drawn: quiet (no shadow from the batch itself), the indoor one in its own quiet batch with the outdoor ones.
    expect(batchMeshes(s).every((m) => (m.metadata as { castsNoShadow?: boolean }).castsNoShadow)).toBe(true);
    out[1]!.setEnabled(false);
    batches.shown(out[1]!);
    expect(near.every((m) => !m.isEnabled())).toBe(true);
  });
});

/** A fade mesh's per-copy values (`propFade`) as drawn, and its level from its name. */
const fadeMeshes = (s: Scene) => s.meshes.filter((m) => m.name.startsWith('static_fade_')) as Mesh[];
const fadeValues = (m: Mesh) => [...(m as unknown as { _userThinInstanceBuffersStorage: { data: Record<string, Float32Array> } })._userThinInstanceBuffersStorage.data.propFade!.slice(0, m.thinInstanceCount)];
const shownFades = (s: Scene) =>
  fadeMeshes(s)
    .filter((m) => m.isEnabled())
    .map((m) => [Number(/_l(\d+)_/.exec(m.name)![1]), fadeValues(m).map((v) => +v.toFixed(2))])
    .sort();

describe('prop fades between levels of detail (game/propFade.ts)', () => {
  /** Two copies, near (5 m) and far (60 m); the camera walks up from the origin in 10 m steps (no jump). */
  async function walk(merge: boolean) {
    const s = scene();
    const src = sources(s, 'tree', true);
    const batches = new PropBatches(s, async () => src, 15, false, merge, merge, true);
    const near = placed(s, 'near', 5, 0);
    const far = placed(s, 'far', 60, 0);
    await Promise.all([batches.add('tree', near, false, null, false, false, merge ? 2 : Infinity), batches.add('tree', far, false, null, false, false, merge ? 2 : Infinity)]);
    let t = 0;
    for (const x of [0, 10, 20, 30]) batches.update(new Vector3(x, 0, 0), (t += 16));
    return { s, batches, near, far, t };
  }

  for (const merge of [false, true]) {
    it(`a copy changing level draws in both for ${PROP_FADE_MS} ms, the new level dithering in as the old one goes, then back in its ${merge ? 'square' : 'batch'}`, async () => {
      const { s, batches, far } = await walk(merge);
      // Nothing fading at the start (the first update is a jump: levels set at once), fade meshes made and off.
      expect(fadeMeshes(s).length).toBe(2);
      expect(shownFades(s)).toEqual([]);
      expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
      // 36 m: 24 m from the far copy, inside 30 m × 0.85: it comes to full detail, fading.
      batches.update(new Vector3(36, 0, 0), 1000);
      expect(batches.copyState(far)).toMatchObject({ level: 0, fading: true, drawnHere: false });
      expect(shownFades(s)).toEqual([
        [0, [0]],
        [1, [-2]],
      ]);
      // Halfway: as much of each (the camera still: the fades move on every frame all the same).
      batches.update(new Vector3(36, 0, 0), 1000 + PROP_FADE_MS / 2);
      expect(shownFades(s)).toEqual([
        [0, [0.5]],
        [1, [-1.5]],
      ]);
      batches.update(new Vector3(36, 0, 0), 1001 + PROP_FADE_MS);
      expect(shownFades(s)).toEqual([]);
      expect(batches.copyState(far)).toMatchObject({ level: 0, fading: false, drawnHere: true });
      expect(batches.stats()).toMatchObject({ fading: 0, fades: 1 });
      // The fade meshes cast nothing and carry the dither's define switch.
      expect(fadeMeshes(s).every((m) => (m.metadata as { castsNoShadow?: boolean; propFade?: boolean }).castsNoShadow && (m.metadata as { propFade?: boolean }).propFade)).toBe(true);
    });
  }

  it('turned back mid-fade, it fades back from where it got to; a jump of the camera swaps at once', async () => {
    const { s, batches, far } = await walk(false);
    batches.update(new Vector3(36, 0, 0), 1000);
    batches.update(new Vector3(36, 0, 0), 1000 + PROP_FADE_MS * 0.25);
    // Back out past 30 m × 1.15: level 1 again. Each pixel keeps the level it showed (full detail still under 0.25 in
    // the pattern, the far look over it), and the progress runs back down from 0.25.
    batches.update(new Vector3(24, 0, 0), 1000 + PROP_FADE_MS * 0.25);
    expect(batches.copyState(far)).toMatchObject({ level: 1, fading: true });
    expect(shownFades(s)).toEqual([
      [0, [0.25]],
      [1, [-1.75]],
    ]);
    batches.update(new Vector3(24, 0, 0), 1000 + PROP_FADE_MS * 0.4);
    expect(shownFades(s)).toEqual([
      [0, [0.1]],
      [1, [-1.9]],
    ]);
    batches.update(new Vector3(24, 0, 0), 1001 + PROP_FADE_MS * 0.5);
    expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
    // A respawn 30 m on: straight to full detail.
    batches.update(new Vector3(54, 0, 0), 2000);
    expect(batches.copyState(far)).toMatchObject({ level: 0, fading: false, drawnHere: true });
  });

  for (const merge of [false, true]) {
    it(`a scope up and down, standing still (${merge ? 'a square' : 'a batch'}): the far copy at full detail in that very update, and back; an optic that eases in: a frame later`, async () => {
      setPropLodZoom(1);
      const { s, batches, far } = await walk(merge);
      const still = new Vector3(5, 0, 0);
      const ahead = sightOf({ x: 1, y: 0, z: 0 }, 0.4, 16 / 9);
      batches.update(still, 900);
      batches.update(still, 1300);
      expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
      const buffers = s.geometries.length;
      const meshes = s.meshes.length;
      for (let i = 0; i < 5; i++) {
        batches.reachChanged(setPropLodZoom(4)!, ahead);
        batches.update(still, 1400 + i * 100);
        expect(batches.copyState(far)).toMatchObject({ level: 0, fading: false, drawnHere: true });
        expect(setPropLodZoom(4)).toBeNull();
        batches.reachChanged(setPropLodZoom(1)!);
        batches.update(still, 1450 + i * 100);
        // (Down again it follows a frame later: more detail than needed is nothing to see.)
        batches.update(still, 1460 + i * 100);
        expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
      }
      expect(shownFades(s)).toEqual([]);
      expect([s.geometries.length, s.meshes.length]).toEqual([buffers, meshes]);
      // Eased in: in small steps, one change, swapped in the next update.
      const said = [1.2, 1.5, 1.9, 2.4, 3, 3.5, 3.5].map((z) => setPropLodZoom(z)).filter(Boolean);
      expect(said).toEqual(['ease']);
      batches.reachChanged('ease', ahead);
      batches.update(still, 3000);
      expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
      batches.update(still, 3016);
      expect(batches.copyState(far)).toMatchObject({ level: 0, fading: false, drawnHere: true });
      setPropLodZoom(1);
    });
  }

  it('a scope up: what it shows in that update, the rest of the map a square at a time after it; down again before it is through, nothing is left behind', async () => {
    setPropLodZoom(1);
    const s = scene();
    const src = sources(s, 'tree', true);
    const batches = new PropBatches(s, async () => src, 15, false, true, true, true);
    // One ahead, and others all round in squares of their own.
    const at = [[60, 0], [-400, 0], [0, 400], [0, -400], [-400, 400], [400, -400]].map(([x, z], i) => placed(s, `p${i}`, x!, z!));
    await Promise.all(at.map((n) => batches.add('tree', n, false, null, false, false, 2)));
    const eye = new Vector3(0, 0, 0);
    for (let t = 0; t < 4; t++) batches.update(eye, t);
    const levels = () => at.map((n) => batches.copyState(n)!.level);
    expect(levels()).toEqual([1, 1, 1, 1, 1, 1]);
    const ahead = sightOf({ x: 1, y: 0, z: 0 }, 0.05, 16 / 9);
    batches.reachChanged(setPropLodZoom(32)!, ahead);
    batches.update(eye, 100);
    expect(levels()).toEqual([0, 1, 1, 1, 1, 1]);
    for (let t = 0; t < 12; t++) batches.update(eye, 101 + t);
    expect(levels()).toEqual([0, 0, 0, 0, 0, 0]);
    // Down and up and down again at once: they end as the last one wants them.
    batches.reachChanged(setPropLodZoom(1)!);
    batches.update(eye, 200);
    batches.reachChanged(setPropLodZoom(32)!, ahead);
    batches.update(eye, 201);
    batches.reachChanged(setPropLodZoom(1)!);
    batches.update(eye, 202);
    // A few steps on meanwhile: those that wait still get their turn, by where you are then.
    for (let t = 0; t < 14; t++) batches.update(new Vector3(0, 0, Math.min(t, 5) * 2), 203 + t);
    expect(levels()).toEqual([1, 1, 1, 1, 1, 1]);
    expect(at.every((n) => batches.copyState(n)!.drawnHere)).toBe(true);
    // A jump while some wait: all at once.
    batches.reachChanged(setPropLodZoom(32)!, ahead);
    batches.update(eye, 300);
    batches.update(new Vector3(0, 0, 60), 301);
    expect(levels()).toEqual([0, 0, 0, 0, 0, 0]);
    setPropLodZoom(1);
  });

  it('the rest follows from the view\'s edge outwards; quick scoping leaves no work piled up', async () => {
    setPropLodZoom(1);
    const s = scene();
    const src = sources(s, 'tree', true);
    const batches = new PropBatches(s, async () => src, 15, false, true, true, true);
    // All round at 400 m, each in a square of its own, in no order: by how far they stand from straight ahead.
    const angles = [180, 60, 120, 30, 90, 150];
    const at = angles.map((a) => placed(s, `p${a}`, Math.cos((a * Math.PI) / 180) * 400, Math.sin((a * Math.PI) / 180) * 400));
    await Promise.all(at.map((n) => batches.add('tree', n, false, null, false, false, 2)));
    const eye = new Vector3(0, 0, 0);
    for (let t = 0; t < 4; t++) batches.update(eye, t);
    const ahead = sightOf({ x: 1, y: 0, z: 0 }, 0.05, 16 / 9);
    // (Each square takes the whole of its frame's share here.)
    const clock = performance.now.bind(performance);
    let c = 0;
    performance.now = () => (c += 5);
    try {
      batches.reachChanged(setPropLodZoom(32)!, ahead);
      batches.update(eye, 100);
      expect(batches.stats().waiting).toBe(6);
      const order: number[] = [];
      for (let t = 1; t <= 6; t++) {
        batches.update(eye, 100 + t);
        at.forEach((n, i) => batches.copyState(n)!.level === 0 && !order.includes(angles[i]!) && order.push(angles[i]!));
        expect(order.length).toBe(t);
      }
      expect(order).toEqual([30, 60, 90, 120, 150, 180]);
      // An optic that eases in changes nothing in its own frame and begins with what is in the middle of the view.
      batches.reachChanged(setPropLodZoom(1)!);
      for (let t = 1; t <= 7; t++) batches.update(eye, 150 + t);
      expect(batches.stats().waiting).toBeUndefined();
      setPropLodZoom(32);
      const side = (90 * Math.PI) / 180;
      batches.reachChanged('ease', sightOf({ x: Math.cos(side), y: 0, z: Math.sin(side) }, 1, 16 / 9));
      batches.update(eye, 160);
      expect(batches.stats().waiting).toBe(6);
      batches.update(eye, 161);
      expect(at.filter((n) => batches.copyState(n)!.level === 0)).toEqual([at[angles.indexOf(90)]]);
      for (let t = 1; t <= 6; t++) batches.update(eye, 161 + t);
      expect(batches.stats().waiting).toBeUndefined();
      // Up, a shot, down, up, three times within a second: only what the last of them still needs waits.
      let t = 200;
      for (let i = 0; i < 6; i++) {
        batches.reachChanged(setPropLodZoom(i % 2 ? 32 : 1)!, i % 2 ? ahead : null);
        for (let f = 0; f < 3; f++) batches.update(eye, (t += 16));
        expect(batches.stats().waiting ?? 0).toBeLessThanOrEqual(6);
      }
      for (let f = 0; f < 6; f++) batches.update(eye, (t += 16));
      expect(batches.stats().waiting).toBeUndefined();
      expect(at.map((n) => batches.copyState(n)!.level)).toEqual([0, 0, 0, 0, 0, 0]);
      expect(at.every((n) => batches.copyState(n)!.drawnHere)).toBe(true);
    } finally {
      performance.now = clock;
      setPropLodZoom(1);
    }
  });

  it('a copy whose model comes in after the start dithers in; ?perfoff=propfade (fade off) swaps and pops as before', async () => {
    const { s, batches } = await walk(false);
    batches.live = true;
    const late = placed(s, 'late', 33, 2);
    await batches.add('tree', late, false, null);
    batches.update(new Vector3(31, 0, 0), 500);
    expect(batches.copyState(late)).toMatchObject({ level: 0, fading: true, drawnHere: false });
    expect(shownFades(s)).toEqual([[0, [0]]]);
    batches.update(new Vector3(31, 0, 0), 501 + PROP_FADE_MS);
    expect(batches.copyState(late)).toMatchObject({ level: 0, fading: false, drawnHere: true });

    const s2 = scene();
    const src = sources(s2, 'tree', true);
    const off = new PropBatches(s2, async () => src, 15);
    const far = placed(s2, 'far', 60, 0);
    await off.add('tree', far, false, null);
    for (const x of [0, 10, 20, 30, 36]) off.update(new Vector3(x, 0, 0), x);
    expect(off.copyState(far)).toMatchObject({ level: 0, fading: false, drawnHere: true });
    expect(fadeMeshes(s2).length).toBe(0);
  });

  it('props are made nearest a spawn first (their models asked for in that order)', () => {
    const at = (x: number, z: number) => ({ position: [x, 0, z] });
    expect(propLoadOrder([at(100, 0), at(0, 50), at(5, 5), at(-40, 0), at(5, 5)], [[0, 0, 0], [100, 0, 10]])).toEqual([2, 4, 0, 3, 1]);
    // No spawns: the map's order.
    expect(propLoadOrder([at(100, 0), at(0, 0)], [])).toEqual([0, 1]);
  });
});

