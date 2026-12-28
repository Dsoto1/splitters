/**
 * COUCH-LEAVE-KEEPS: marks on the ground keep an index of what they may lie on, and a list of every mesh made since. Only
 * the next mark emptied them: with nobody hit, each player who joined and left on this screen stayed in memory with all
 * their meshes (about 10 MB a time on High).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Splats } from '../src/game/splatDecals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const UP = { x: 0, y: 1, z: 0 };

async function ground() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
  const slab = async (name: string, x: number) => {
    // (Babylon tells of a new mesh a moment after it is made, on a timer of 1 ms: wait for the telling itself. A bare
    // setImmediate comes before it when the page is quick, and the mark laid next then knows nothing of the mesh.)
    const told = new Promise((r) => scene.onNewMeshAddedObservable.addOnce(r));
    const m = CreateBox(name, { width: 4, height: 0.2, depth: 4 }, scene);
    m.position.set(x, -0.1, 0);
    m.material = new StandardMaterial(name, scene);
    m.computeWorldMatrix(true);
    await told;
    return m;
  };
  await slab('floor', 0);
  let now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const splats = new Splats(scene, () => null);
  /** `ms` on, and the frames after it in which the index is made again (a part in each). */
  const later = (ms: number, frames = 31) => {
    now += ms;
    for (let i = 0; i < frames; i++) {
      splats.update();
      now += 16;
    }
  };
  return { scene, slab, splats, later };
}

/** Is `m` still held by the splats: in the list of new meshes, or in the index (its cells, its loose ones, its last answer)? */
function holds(splats: Splats, m: AbstractMesh): boolean {
  const s = splats as unknown as { added: AbstractMesh[]; receiverIndex: { cells: Map<number, AbstractMesh[]>; loose: AbstractMesh[]; picked: Set<AbstractMesh>; out: AbstractMesh[] } | null; remaking: { of: AbstractMesh[]; added: AbstractMesh[] } | null };
  const i = s.receiverIndex;
  if (s.remaking && (s.remaking.of.includes(m) || s.remaking.added.includes(m))) return true;
  return s.added.includes(m) || (!!i && (i.loose.includes(m) || i.out.includes(m) || i.picked.has(m) || [...i.cells.values()].some((l) => l.includes(m))));
}

describe('what the marks keep', () => {
  it('lets go of a mesh made and gone since the last mark, though no other mark is laid', async () => {
    const { slab, splats, later } = await ground();
    expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 2)).toBeGreaterThan(0);
    for (let guest = 0; guest < 3; guest++) {
      const m = await slab('guest', 40);
      expect(holds(splats, m)).toBe(true);
      m.dispose();
      later(2100);
      expect(holds(splats, m)).toBe(false);
    }
  });

  it('lets go of a mesh that was in the index itself', async () => {
    const { slab, splats, later } = await ground();
    const guest = await slab('guest', 0.5);
    guest.freezeWorldMatrix();
    expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 2)).toBeGreaterThan(0);
    expect(holds(splats, guest)).toBe(true);
    guest.dispose();
    later(2100);
    expect(holds(splats, guest)).toBe(false);
  });

  it('a mark laid after that finds what was made in between, and one laid before it too', async () => {
    for (const wait of [500, 2100, 9000]) {
      const { slab, splats, later } = await ground();
      expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 2)).toBeGreaterThan(0);
      expect(splats.land('scorch', { x: 40, y: 0, z: 0 }, UP, 2)).toBe(0);
      await slab('made since', 40);
      later(wait);
      expect(splats.land('scorch', { x: 40, y: 0, z: 0 }, UP, 2), `${wait} ms`).toBeGreaterThan(0);
      later(wait);
      await slab('made later', 80);
      expect(splats.land('scorch', { x: 80, y: 0, z: 0 }, UP, 2), `${wait} ms`).toBeGreaterThan(0);
    }
  });

  it('while the index is made again, part by part, a mark finds everything, what was made meanwhile too, and never makes it whole', async () => {
    const { scene, slab, splats, later } = await ground();
    for (let i = 0; i < 40; i++) await slab(`far ${i}`, 100 + i * 5);
    expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 2)).toBeGreaterThan(0);
    const s = splats as unknown as { receiverIndex: object; remaking: object | null; index(m: AbstractMesh, i: object): void };
    const first = s.receiverIndex;
    later(2100, 5);
    expect([s.receiverIndex === first, s.remaking !== null], 'under way, the old one still used').toEqual([true, true]);
    await slab('made meanwhile', 40);
    const looked = vi.spyOn(s, 'index');
    expect(splats.land('scorch', { x: 40, y: 0, z: 0 }, UP, 2), 'the old index').toBeGreaterThan(0);
    expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 2)).toBeGreaterThan(0);
    expect(looked).not.toHaveBeenCalled();
    let most = 0;
    for (let i = 0; i < 40; i++) {
      looked.mockClear();
      later(0, 1);
      most = Math.max(most, looked.mock.calls.length);
    }
    expect(most, 'meshes looked at in a frame').toBeLessThanOrEqual(Math.ceil(scene.meshes.length / 30));
    expect([s.receiverIndex === first, s.remaking], 'the new one in its place').toEqual([false, null]);
    looked.mockClear();
    for (const x of [0, 40, 100, 295]) expect(splats.land('scorch', { x, y: 0, z: 0 }, UP, 2), `the new index, at ${x}`).toBeGreaterThan(0);
    expect(looked).not.toHaveBeenCalled();
  });
});
