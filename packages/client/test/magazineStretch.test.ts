import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { stretchMagazine } from '../src/game/attachments.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe('an extended magazine is the gun\'s own magazine drawn longer (owner, 2026-12-10)', () => {
  it('moves only the magazine\'s points down, leaves a copy sharing the geometry alone, and puts it back', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const gun = new TransformNode('gun', scene);
    gun.scaling.setAll(2); // the gun drawn at some scale: the cut is in its model space
    // A magazine: a box under the receiver, 0..-0.1 m high, z -0.02..0.02; the receiver over it, and a part ahead of it.
    const mag = CreateBox('mag', { width: 0.02, height: 0.1, depth: 0.04 }, scene);
    mag.position.set(0, -0.05, 0);
    mag.parent = gun;
    const ahead = CreateBox('ahead', { size: 0.02 }, scene);
    ahead.position.set(0, -0.05, 0.2);
    ahead.parent = gun;
    const other = mag.clone('other', null)!; // another gun's copy, sharing the geometry
    other.parent = new TransformNode('another gun', scene);
    const before = Array.from(mag.getVerticesData(VertexBuffer.PositionKind)!);
    const aheadBefore = Array.from(ahead.getVerticesData(VertexBuffer.PositionKind)!);
    const undo = stretchMagazine(gun, { y: 0, from: -0.03, to: 0.03, k: 1.35 });
    const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.from(a).every((v, i) => Math.abs(v - b[i]!) < 1e-6);
    const ys = (m: typeof mag) => m.getVerticesData(VertexBuffer.PositionKind)!.filter((_, i) => i % 3 === 1);
    // Its bottom, 0.1 m under the cut, now 0.135 m under it (the mesh's own space is 0.05 m up from the gun's); its top stays.
    expect(Math.min(...ys(mag)) - 0.05).toBeCloseTo(-0.135, 4);
    expect(Math.max(...ys(mag)) - 0.05).toBeCloseTo(0, 4);
    expect(same(ahead.getVerticesData(VertexBuffer.PositionKind)!, aheadBefore)).toBe(true);
    expect(same(other.getVerticesData(VertexBuffer.PositionKind)!, before)).toBe(true);
    undo();
    expect(same(mag.getVerticesData(VertexBuffer.PositionKind)!, before)).toBe(true);
  });
});
