import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { ThinBatch } from '../src/game/thinBatch.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

const matrixAt = (b: ThinBatch, i: number): Matrix => Matrix.FromArray((b.mesh as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData, i * 16);

describe('ThinBatch (thin instances placed like meshes)', () => {
  it('draws each piece where a mesh of its size, placed the same, was drawn', () => {
    const s = scene();
    const b = new ThinBatch(CreateBox('glassShard', { width: 1, height: 1, depth: 0.012 }, s));
    const p = b.add(new Vector3(0.2, 0.14, 1));
    p.position.set(3, 1.5, -2);
    p.rotationQuaternion = Quaternion.RotationYawPitchRoll(0.4, 0.2, 1.1);
    p.scaling.setAll(0.5);
    b.flush();
    // The old shard: a box built at its size, placed by its mesh.
    const old = CreateBox('old', { width: 0.2, height: 0.14, depth: 0.012 }, s);
    old.position.copyFrom(p.position);
    old.rotationQuaternion = p.rotationQuaternion.clone();
    old.scaling.setAll(0.5);
    const w = old.computeWorldMatrix(true);
    // A corner of each: the unit box through the instance matrix, the sized box through its world matrix.
    const a = Vector3.TransformCoordinates(new Vector3(0.5, 0.5, 0.006), matrixAt(b, 0));
    const c = Vector3.TransformCoordinates(new Vector3(0.1, 0.07, 0.006), w);
    expect(Vector3.Distance(a, c)).toBeLessThan(1e-5);
    expect(b.mesh.thinInstanceCount).toBe(1);
    expect(b.mesh.isEnabled()).toBe(true);
  });

  it('is off with no pieces, keeps the rest when one goes, and grows past its first buffer', () => {
    const s = scene();
    const b = new ThinBatch(CreateBox('glassShard', { size: 1 }, s));
    b.flush();
    expect(b.mesh.isEnabled()).toBe(false);
    const pieces = Array.from({ length: 40 }, (_, i) => {
      const p = b.add();
      p.position.set(i, 0, 0);
      return p;
    });
    b.flush();
    expect(b.mesh.thinInstanceCount).toBe(40);
    pieces[3]!.dispose();
    pieces[3]!.dispose();
    expect(pieces[3]!.isDisposed()).toBe(true);
    b.flush();
    expect(b.count).toBe(39);
    expect(b.mesh.thinInstanceCount).toBe(39);
    const xs = new Set(Array.from({ length: 39 }, (_, i) => matrixAt(b, i).getTranslation().x));
    expect(xs.has(3)).toBe(false);
    expect(xs.size).toBe(39);
    // Bounds round the pieces.
    const box = b.mesh.getBoundingInfo().boundingBox;
    expect(box.minimumWorld.x).toBeCloseTo(-0.5, 4);
    expect(box.maximumWorld.x).toBeCloseTo(39.5, 4);
    for (const p of [...b.pieces]) p.dispose();
    b.flush();
    expect(b.mesh.isEnabled()).toBe(false);
  });

  it('writes see-through pieces back to front from the eye', () => {
    const s = scene();
    const b = new ThinBatch(CreateBox('glassShard', { size: 1 }, s), true);
    for (const x of [2, 9, 5, 1]) b.add().position.set(x, 0, 0);
    b.flush({ x: 0, y: 0, z: 0 });
    expect([0, 1, 2, 3].map((i) => matrixAt(b, i).getTranslation().x)).toEqual([9, 5, 2, 1]);
    b.flush({ x: 10, y: 0, z: 0 });
    expect([0, 1, 2, 3].map((i) => matrixAt(b, i).getTranslation().x)).toEqual([1, 2, 5, 9]);
    // Removing after a sort still removes the right piece.
    b.pieces.find((p) => p.position.x === 5)!.dispose();
    b.flush({ x: 10, y: 0, z: 0 });
    expect([0, 1, 2].map((i) => matrixAt(b, i).getTranslation().x)).toEqual([1, 2, 9]);
  });

  it('gives each piece its own colour, and a turn from yaw, pitch and roll as a mesh does', () => {
    const s = scene();
    const b = new ThinBatch(CreateBox('debris', { size: 1 }, s), false, true);
    const red = b.add();
    red.color.splice(0, 3, 1, 0, 0);
    const grey = b.add();
    grey.color.splice(0, 3, 0.5, 0.5, 0.5);
    grey.rotation.set(0.3, 1.2, -0.4);
    grey.scaling.setAll(0.25);
    b.flush();
    const colors = (b.mesh as unknown as { _userThinInstanceBuffersStorage: { data: Record<string, Float32Array> } })._userThinInstanceBuffersStorage.data.instanceColor!;
    expect(Array.from(colors.slice(0, 8))).toEqual([1, 0, 0, 1, 0.5, 0.5, 0.5, 1]);
    const old = CreateBox('old', { size: 1 }, s);
    old.rotation.copyFrom(grey.rotation);
    old.scaling.setAll(0.25);
    const a = Vector3.TransformCoordinates(new Vector3(0.5, -0.5, 0.5), matrixAt(b, 1));
    const c = Vector3.TransformCoordinates(new Vector3(0.5, -0.5, 0.5), old.computeWorldMatrix(true));
    expect(Vector3.Distance(a, c)).toBeLessThan(1e-5);
    // Past the first buffer, colours grow with the matrices.
    for (let i = 0; i < 30; i++) b.add().color[1] = 0.25;
    b.flush();
    const grown = (b.mesh as unknown as { _userThinInstanceBuffersStorage: { data: Record<string, Float32Array> } })._userThinInstanceBuffersStorage.data.instanceColor!;
    expect(grown.length).toBeGreaterThanOrEqual(32 * 4);
    expect(grown[31 * 4 + 1]).toBe(0.25);
  });
});
