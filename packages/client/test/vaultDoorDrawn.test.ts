// The Vault's slab is drawn where its body stands (sim/scenarioDefs.ts doorMotion), shut and all the way open.
import { expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { doorLeaves, doorMotion, newMapDocument, type MapEntity } from '@tiletrigger/shared';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;

it.each([[undefined, 0], ['room', 0], [undefined, 0.7], [undefined, -2.1]] as const)('size %s, turned %s', (size, yaw) => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const e = { id: 'door_1', kind: 'door', position: [3, 1, 5], yaw, style: 'vault', ...(size ? { size } : {}), startOpen: false, locked: false, auto: false } as Door;
  const map = newMapDocument('door', new Date(0));
  map.entities.push(e);
  const visuals = new ScenarioVisuals(scene);
  visuals.build(map.entities, map);
  const clock = vi.spyOn(performance, 'now');
  let now = 1e6;
  const show = (open: number, seconds: number) => {
    for (let t = 0; t <= seconds; t += 0.05) {
      clock.mockReturnValue((now += 50));
      visuals.apply(new Map([[map.entities.indexOf(e), [open * 100, 0]]]));
    }
  };
  const slab = scene.meshes.find((m) => m.name === 'sc_door_1_slab')!;
  // (From the top down: a node asks its parent's place only once a picture.)
  const world = () => {
    const up: TransformNode[] = [];
    for (let n = slab.parent as TransformNode | null; n; n = n.parent as TransformNode | null) up.unshift(n);
    for (const n of up) n.computeWorldMatrix(true);
    return slab.computeWorldMatrix(true);
  };
  const same = (open: number) => {
    const m = world();
    const [b, ...more] = doorLeaves(e, open);
    expect(more).toHaveLength(0);
    // (A cylinder lying on its side: x across the leaf, y through it, z its height.)
    const half = (v: Vector3) => Vector3.TransformNormal(v, m).length();
    const box = slab.getBoundingInfo().boundingBox.extendSize;
    const [w, t, h] = [half(new Vector3(box.x, 0, 0)), half(new Vector3(0, box.y, 0)), half(new Vector3(0, 0, box.z))];
    expect(Math.abs(w - b!.half.x)).toBeLessThan(0.03);
    expect(t).toBeCloseTo(b!.half.z, 3);
    expect(Math.abs(h - b!.half.y)).toBeLessThan(0.03);
    const at = Vector3.TransformCoordinates(Vector3.Zero(), m);
    expect(Vector3.Distance(at, new Vector3(b!.center.x, b!.center.y, b!.center.z)), `middle at ${open}`).toBeLessThan(0.001);
    const through = Vector3.TransformNormal(new Vector3(0, 1, 0), m).normalize();
    expect(Math.abs(through.x * Math.sin(b!.yaw) + through.z * Math.cos(b!.yaw)), `facing at ${open}`).toBeCloseTo(1, 5);
  };
  same(0);
  // It goes at the body's pace: a moment before the body stands open, the slab isn't yet; then it is.
  const seconds = doorMotion(e)[0]!.seconds;
  show(1, seconds - 0.1);
  expect(Vector3.Distance(Vector3.TransformCoordinates(Vector3.Zero(), world()), (({ x, y, z }) => new Vector3(x, y, z))(doorLeaves(e, 1)[0]!.center))).toBeGreaterThan(0.05);
  show(1, 0.2);
  same(1);
  show(0.4, 1);
  same(0.4);
  clock.mockRestore();
  engine.dispose();
});
