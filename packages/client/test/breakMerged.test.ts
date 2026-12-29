import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/meshLODLevel';
import { MERGE_MODEL_VERTICES, PROP_BATCH_MIN, PropBatches, joinsPropBatch } from '../src/game/propBatches.ts';
import { PROP_FADE_MS } from '../src/game/propFade.ts';
import { proxyable } from '../src/game/shadowProxy.ts';
import { stillable } from '../src/game/shadowCache.ts';

/**
 * BREAK-MERGED (docs/verify/2026-12-24-stj-capacity/, "What makes the extra draws"): furniture that can break was drawn
 * piece by piece, a draw for every model file in view, and every colour of a piece is a file of its own: 45 of 303 draws
 * on St. Jasper's furnished copy on Low. While it stands it draws in its square's mesh with the props that can't break.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** A model's merged sources as ModelLibrary.staticSources gives them: parked, in one material. */
function source(s: Scene, name: string, material: StandardMaterial, lod = false): Mesh[] {
  const a = CreateBox(`${name}_a`, { size: 1 }, s);
  a.material = material;
  a.position.y = -10000;
  if (lod) {
    const low = CreateBox(`${name}_low`, { size: 0.9 }, s);
    low.material = material;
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

const named = (s: Scene, start: string) => s.meshes.filter((m) => m.name.startsWith(start) && !m.isDisposed()) as Mesh[];
const merged = (s: Scene) => named(s, 'static_merged_');
/** The places (x) of the boxes a merged mesh draws, from its index list: a box's middle, once each, in order. */
function drawnAt(m: Mesh): number[] {
  if (!m.isEnabled()) return [];
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
  const at = new Map<number, number[]>();
  for (const i of Array.from(m.getIndices()!)) at.set(Math.floor(i / 24), [...(at.get(Math.floor(i / 24)) ?? []), pos[i * 3]!]);
  return [...at.values()].map((xs) => Math.round((Math.min(...xs) + Math.max(...xs)) * 50) / 100).sort((a, b) => a - b);
}
const broken = (batches: PropBatches, on: boolean, ...roots: TransformNode[]) => {
  // As GameView.setPropShown does it: the root off (or on again), then told.
  for (const r of roots) {
    r.setEnabled(on);
    batches.shown(r);
  }
};

/** A room in one square and one material: a shelf that can't break at 2, chairs that can at 6, 10, 14 (three files). */
async function room(o: { lod?: boolean; fade?: boolean; shadowSets?: boolean; indoor?: boolean; small?: boolean } = {}) {
  const s = scene();
  const atlas = new StandardMaterial('atlas', s);
  const models = new Map<string, Mesh[]>();
  const batches = new PropBatches(s, async (p) => models.get(p) ?? models.set(p, source(s, p, atlas, o.lod)).get(p)!, 15, o.shadowSets ?? true, true, true, o.fade ?? false);
  const shelf = placed(s, 'shelf', 2);
  const chairs = [6, 10, 14].map((x) => placed(s, `chair${x}`, x));
  const ok = await Promise.all([batches.add('shelf', shelf, false, null, o.indoor, false, 1), ...chairs.map((c, i) => batches.add(`chair_${i}`, c, !!o.small, null, o.indoor, true, 1))]);
  batches.update(new Vector3(0, 2, 0), 0);
  return { s, atlas, batches, shelf, chairs, ok };
}

describe('furniture that can break draws in its square\'s mesh while it stands (BREAK-MERGED)', () => {
  it('every prop the game merges goes to the batches, breakable or not; ?perfoff=breakmerge: breakable ones as before', () => {
    // (copies, breakable here, breakable in the catalogue, breakbatch, propmerge, breakmerge)
    expect(joinsPropBatch(1, true, true, true, true, true)).toBe(true);
    expect(joinsPropBatch(1, false, true, true, true, true)).toBe(true);
    expect(joinsPropBatch(1, true, true, true, true, false)).toBe(false);
    expect(joinsPropBatch(PROP_BATCH_MIN, true, true, true, true, false)).toBe(true);
    expect(joinsPropBatch(1, false, false, true, false, false)).toBe(false);
  });

  it('one mesh for the shelf and three chairs of a file each: no draw of their own', async () => {
    const { s, batches, chairs, shelf, ok } = await room();
    expect(ok).toEqual([true, true, true, true]);
    expect(merged(s).length).toBe(1);
    expect(drawnAt(merged(s)[0]!)).toEqual([2, 6, 10, 14]);
    expect(named(s, 'static_batch_').filter((m) => m.isEnabled() && m.layerMask !== 0)).toEqual([]);
    expect(batches.copyState(chairs[0]!)).toMatchObject({ breakable: true, drawn: 4, drawnHere: true });
    expect(batches.copyState(shelf)).toMatchObject({ breakable: false, drawn: 4, drawnHere: true });
    expect(batches.stats()).toMatchObject({ merged: 4, mergedMeshes: 1, breakable: 3, hidden: 0 });
  });

  it('broken it is gone from the next picture, the camera still; the others stay; a new round brings it back', async () => {
    const { s, batches, chairs, shelf } = await room();
    const mesh = merged(s)[0]!;
    const vertices = mesh.getTotalVertices();
    broken(batches, false, chairs[1]!);
    batches.update(new Vector3(0, 2, 0), 16);
    expect(drawnAt(mesh)).toEqual([2, 6, 14]);
    expect(batches.copyState(chairs[1]!)).toMatchObject({ drawn: 3, drawnHere: false });
    expect(batches.copyState(shelf)).toMatchObject({ drawn: 3, drawnHere: true });
    expect(batches.stats()).toMatchObject({ breakable: 3, hidden: 1 });
    // A camera move (levels of detail looked at again) keeps it out.
    batches.update(new Vector3(4, 2, 0), 32);
    expect(drawnAt(mesh)).toEqual([2, 6, 14]);
    broken(batches, true, chairs[1]!);
    batches.update(new Vector3(4, 2, 0), 48);
    expect(drawnAt(mesh)).toEqual([2, 6, 10, 14]);
    // The mesh and its vertices are the ones made at the start.
    expect(merged(s)).toEqual([mesh]);
    expect(mesh.getTotalVertices()).toBe(vertices);
  });

  it('all of a square broken: its mesh is off, not taken down, and on again with the next round', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    const batches = new PropBatches(s, async () => source(s, 'crate', wood), 15, true, true, true);
    const crates = [4, 8].map((x) => placed(s, `c${x}`, x));
    await Promise.all(crates.map((c) => batches.add('crate', c, false, null, false, true, 2)));
    batches.update(new Vector3(0, 2, 0), 0);
    const mesh = merged(s)[0]!;
    broken(batches, false, ...crates);
    batches.update(new Vector3(0, 2, 0), 16);
    expect([mesh.isEnabled(), mesh.isDisposed()]).toEqual([false, false]);
    expect(batches.copyState(crates[0]!)).toMatchObject({ drawn: 0, drawnHere: false });
    broken(batches, true, ...crates);
    batches.update(new Vector3(0, 2, 0), 32);
    expect(drawnAt(mesh)).toEqual([4, 8]);
  });

  it('ten broken by one blast: one index list a material and one shadow batch filled, not ten', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    const steel = new StandardMaterial('steel', s);
    const models: Record<string, Mesh[]> = { crate: source(s, 'crate', wood), drum: source(s, 'drum', steel) };
    const batches = new PropBatches(s, async (p) => models[p]!, 15, true, true, true);
    const crates = Array.from({ length: 10 }, (_, i) => placed(s, `c${i}`, 3 * i));
    const drums = Array.from({ length: 4 }, (_, i) => placed(s, `d${i}`, 3 * i, 9));
    await Promise.all([...crates.map((c) => batches.add('crate', c, false, null, false, true, 10)), ...drums.map((d) => batches.add('drum', d, false, null, false, true, 4))]);
    batches.update(new Vector3(0, 2, 0), 0);
    const shadow = () => named(s, 'static_shadow_').map((m) => (m.metadata as { thinVersion: number }).thinVersion).reduce((a, b) => a + b, 0);
    const v0 = shadow();
    const lists: string[] = [];
    const proto = Mesh.prototype as unknown as { setIndices: (...a: unknown[]) => unknown };
    const real = proto.setIndices;
    proto.setIndices = function (this: Mesh, ...a: unknown[]) {
      lists.push((this.material as StandardMaterial).name);
      return real.apply(this, a);
    };
    try {
      broken(batches, false, ...crates.slice(0, 9), drums[0]!);
      expect(lists).toEqual([]);
      batches.update(new Vector3(0, 2, 0), 16);
      expect(lists.sort()).toEqual(['steel', 'wood']);
      // Nothing more broke: nothing is made again.
      batches.update(new Vector3(0, 2, 0), 32);
      expect(lists.length).toBe(2);
    } finally {
      proto.setIndices = real;
    }
    expect(shadow() - v0).toBe(2);
  });

  it('while it changes its level of detail: broken it leaves both looks at once, back it stands at the level the camera asks for', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    const batches = new PropBatches(s, async () => source(s, 'crate', wood, true), 15, true, true, true, true);
    const near = placed(s, 'near', 5, 0);
    const far = placed(s, 'far', 60, 0);
    await Promise.all([near, far].map((r) => batches.add('crate', r, false, null, false, true, 2)));
    let t = 0;
    for (const x of [0, 10, 20, 30]) batches.update(new Vector3(x, 0, 0), (t += 16));
    const fading = () => named(s, 'static_fade_').filter((m) => m.isEnabled()).length;
    batches.update(new Vector3(36, 0, 0), 1000);
    expect(batches.copyState(far)).toMatchObject({ level: 0, fading: true });
    expect(fading()).toBe(2);
    broken(batches, false, far);
    batches.update(new Vector3(36, 0, 0), 1016);
    expect(fading()).toBe(0);
    expect(drawnAt(merged(s)[0]!)).toEqual([5]);
    // Its time to fade runs out, and the camera goes back: still gone.
    batches.update(new Vector3(36, 0, 0), 1001 + PROP_FADE_MS);
    batches.update(new Vector3(20, 0, 0), 2000);
    expect(drawnAt(merged(s)[0]!)).toEqual([5]);
    broken(batches, true, far);
    batches.update(new Vector3(20, 0, 0), 2016);
    expect(batches.copyState(far)).toMatchObject({ level: 1, fading: false, drawnHere: true });
    expect(drawnAt(merged(s)[0]!)).toEqual([5, 60]);
  });

  it('broken already when you join, or while its square waits for another model: never drawn', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    let late: (m: Mesh[]) => void = () => {};
    const batches = new PropBatches(s, (p) => (p === 'late' ? new Promise<Mesh[]>((r) => (late = r)) : Promise.resolve(source(s, p, wood))), 15, true, true, true);
    const crates = [4, 8, 12].map((x) => placed(s, `c${x}`, x));
    const joined = crates.map((c) => batches.add('crate', c, false, null, false, true, 3));
    // The snapshot lands while the model still loads.
    broken(batches, false, crates[0]!);
    await Promise.all(joined);
    batches.update(new Vector3(0, 2, 0), 0);
    expect(drawnAt(merged(s)[0]!)).toEqual([8, 12]);
    // Another copy joins the square and its model takes its time: the square stands as it was, but what breaks leaves it.
    const waits = batches.add('late', placed(s, 'l', 16), false, null, false, false, 1);
    const more = placed(s, 'c20', 20);
    await batches.add('crate', more, false, null, false, true, 4);
    batches.update(new Vector3(0, 2, 0), 16);
    broken(batches, false, crates[1]!);
    batches.update(new Vector3(0, 2, 0), 32);
    expect(merged(s).flatMap(drawnAt)).toEqual([12]);
    late(source(s, 'late', wood));
    await waits;
    batches.update(new Vector3(0, 2, 0), 48);
    expect(merged(s).flatMap(drawnAt)).toEqual([12, 16, 20]);
  });

  it('after a lost graphics context the square is made again without what is broken', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    // (As the game has it: the merged vertices not kept in the page.)
    const batches = new PropBatches(s, async () => source(s, 'crate', wood), 15, true, true);
    const crates = [4, 8, 12].map((x) => placed(s, `c${x}`, x));
    await Promise.all(crates.map((c) => batches.add('crate', c, false, null, false, true, 3)));
    batches.update(new Vector3(0, 2, 0), 0);
    broken(batches, false, crates[1]!);
    batches.update(new Vector3(0, 2, 0), 16);
    const before = merged(s)[0]!;
    batches.restored();
    const after = merged(s)[0]!;
    expect(after).not.toBe(before);
    expect(after.getIndices()!.length).toBe(2 * 36);
    broken(batches, true, crates[1]!);
    batches.update(new Vector3(0, 2, 0), 32);
    expect(after.getIndices()!.length).toBe(3 * 36);
  });

  it('its shadow stands and goes with it: a shadow-only batch at full detail, never in the proxies, kept by the still-shadow cache', async () => {
    const { s, batches, chairs } = await room({ lod: true });
    const all = named(s, 'static_shadow_');
    const own = all.filter((m) => (m.metadata as { breakable?: boolean }).breakable);
    // The shelf's is merged into the proxies as before; the chairs' three files each have their own.
    expect(all.filter((m) => !own.includes(m)).every((m) => proxyable(m))).toBe(true);
    expect(own.length).toBe(3);
    for (const m of own) {
      expect(proxyable(m)).toBe(false);
      expect(stillable(m)).toBe(true);
      expect([m.layerMask, m.thinInstanceCount, m.isEnabled(), m.getTotalVertices()]).toEqual([0, 1, true, 24]);
      expect((m.metadata as { castsNoShadow?: boolean }).castsNoShadow).toBeUndefined();
    }
    const version = () => own.map((m) => (m.metadata as { thinVersion: number }).thinVersion);
    const v0 = version();
    broken(batches, false, chairs[1]!);
    batches.update(new Vector3(0, 2, 0), 16);
    expect(own.map((m) => m.isEnabled())).toEqual([true, false, true]);
    // (The still-shadow cache lets go of a caster that is switched off or says its copies changed; the others stay in it.)
    expect([version()[0], version()[2]]).toEqual([v0[0], v0[2]]);
    broken(batches, true, chairs[1]!);
    batches.update(new Vector3(0, 2, 0), 32);
    expect(own.map((m) => [m.isEnabled(), m.thinInstanceCount])).toEqual([[true, 1], [true, 1], [true, 1]]);
    // A level of detail doesn't change it (the walk below takes the chairs to their lighter look).
    const v1 = version();
    for (const x of [-10, -20, -30, -40]) batches.update(new Vector3(x, 2, 0), 100 - x);
    expect(batches.copyState(chairs[0]!)).toMatchObject({ level: 1 });
    expect(version()).toEqual(v1);
  });

  it('indoors it casts nothing, small it casts near the camera only, and its near shadow goes with it', async () => {
    const inside = await room({ indoor: true });
    expect(named(inside.s, 'static_shadow_').length).toBe(0);
    const { s, batches, chairs } = await room({ small: true });
    expect(named(s, 'static_shadow_').filter((m) => (m.metadata as { breakable?: boolean }).breakable).length).toBe(0);
    const near = named(s, 'static_batch_near');
    expect(near.map((m) => m.isEnabled())).toEqual([true, true, true]);
    broken(batches, false, chairs[0]!);
    expect(near.map((m) => m.isEnabled())).toEqual([false, true, true]);
  });

  it('split screen: the piece stands at the level the nearer player asks for, and leaves both pictures', async () => {
    const { s, batches, chairs } = await room({ lod: true });
    const eyes = [new Vector3(200, 2, 0), new Vector3(0, 2, 0)];
    batches.update(eyes[0]!, 100, eyes);
    expect(batches.copyState(chairs[0]!)).toMatchObject({ level: 0, drawnHere: true });
    broken(batches, false, chairs[0]!);
    batches.update(eyes[0]!, 116, eyes);
    expect(drawnAt(merged(s)[0]!)).toEqual([2, 10, 14]);
  });

  it('a model too heavy to merge, and ?perfoff=breakmerge: in batches of their own or the caller\'s, as before', async () => {
    const s = scene();
    const wood = new StandardMaterial('wood', s);
    const heavy = new PropBatches(s, async () => source(s, 'big', wood), 15, true, true, true);
    const copies = Math.ceil(MERGE_MODEL_VERTICES / 24) + 1;
    expect(await heavy.add('big', placed(s, 'h', 4), false, null, false, true, copies)).toBe(true);
    heavy.update(new Vector3(0, 2, 0), 0);
    expect([merged(s).length, named(s, 'static_batch_').filter((m) => (m.metadata as { breakable?: boolean }).breakable).length]).toEqual([0, 1]);
    const off = new PropBatches(s, async () => source(s, 'crate', wood), 15, true, true, true, false, { mergeBreakable: false });
    expect(await off.add('crate', placed(s, 'c1', 4), false, null, false, true, PROP_BATCH_MIN - 1)).toBe(false);
    expect(await off.add('crate', placed(s, 'c2', 4), false, null, false, true, PROP_BATCH_MIN)).toBe(true);
    off.update(new Vector3(0, 2, 0), 0);
    expect(merged(s).length).toBe(0);
  });
});
