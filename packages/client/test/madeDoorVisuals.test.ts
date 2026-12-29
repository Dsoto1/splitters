// Doors made of parts as they are drawn (game/madeDoorVisuals.ts): each leaf stands where its body does (shared
// sim/scenarioDefs.ts leafBox), all of a kind are one draw, and a leaf that rests isn't touched.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { MADE_DOORS, doorLeafModel, doorLeaves, doorMotion, getProp, kitModelFile, leafBox, localToWorld, newMapDocument, type DoorParts, type MadeDoor, type MapEntity, type OBox } from '@tiletrigger/shared';
import { stillCopies } from '../src/game/stillCasters.ts';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;
const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});
const door = (style: MadeDoor, i = 0, parts?: DoorParts): Door => ({ id: `door_${style}_${i}`, kind: 'door', position: [i * 6, i % 2 ? 4 : 0, i], yaw: i * 0.7, style, startOpen: false, locked: false, auto: true, ...(parts ? { parts } : {}) });

/** The doors drawn, a leaf's model being a box as big as the kit's (`missing`: none of them comes). */
async function drawn(doors: Door[], missing = false) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const asked: string[] = [];
  const sizes = new Map(doors.filter((d) => doorLeafModel(d)).map((d) => {
    const [model, variant] = doorLeafModel(d)!;
    const b = getProp(model)!.boxes!;
    const span = (k: number) => [Math.min(...b.map((x) => x[k]!)), Math.max(...b.map((x) => x[k + 3]!))] as const;
    return [kitModelFile(model, variant)!, [span(0), span(1), span(2)]] as const;
  }));
  const sv = new ScenarioVisuals(scene);
  const made = new Map<string, Promise<Mesh[]>>();
  sv.models = {
    staticSources: (file) => {
      asked.push(file);
      if (missing) return Promise.reject(new Error('gone'));
      if (!made.has(file)) {
        // (Hardware: any small box.)
        const [x, y, z] = sizes.get(file) ?? [[-0.1, 0], [1, 1.1], [-0.1, 0.1]];
        const m = CreateBox(file, { width: x[1] - x[0], height: y[1] - y[0], depth: z[1] - z[0] }, scene);
        m.bakeTransformIntoVertices(m.computeWorldMatrix(true).clone().setTranslationFromFloats((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2));
        m.position.y = -10000;
        made.set(file, Promise.resolve([m]));
      }
      return made.get(file)!;
    },
  };
  const map = newMapDocument('doors', new Date(0));
  const first = map.entities.length;
  map.entities.push(...doors);
  sv.build(map.entities, map);
  await new Promise((r) => setTimeout(r, 0));
  const moved = new Set<string>();
  for (const n of [...scene.meshes, ...scene.transformNodes] as TransformNode[]) n.onAfterWorldMatrixUpdateObservable.add(() => moved.add(n.name));
  const run = (open: number, pictures: number, side: 1 | -1 = 1) => {
    const states = new Map(doors.map((_, i) => [first + i, [open, 0]] as const));
    for (let k = 0; k < pictures; k++) {
      clock += 1000 / 60;
      scene.incrementRenderId();
      moved.clear();
      sv.apply(states as never, { doorSide: () => side });
      for (const n of [...scene.transformNodes, ...scene.meshes]) if (!n.isDisposed()) n.computeWorldMatrix();
    }
    return [...moved];
  };
  const leavesOf = (d: Door) => scene.meshes.filter((m) => m.name.startsWith(`sc_${d.id}_hung`));
  return { scene, sv, run, asked, leavesOf };
}
type P3 = [number, number, number];
const corners = (b: OBox): P3[] => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => localToWorld(b.center, b.yaw, x * b.half.x, y * b.half.y, z * b.half.z)))).map(({ x, y, z }) => [x, y, z]);
const drawnCorners = (m: AbstractMesh): P3[] => {
  const p = m.getVerticesData('position')!;
  const world = m.computeWorldMatrix(true);
  return Array.from({ length: p.length / 3 }, (_, i) => Vector3.TransformCoordinates(new Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), world).asArray() as P3);
};
/** How far the farthest corner of either is from the nearest of the other, metres. */
const apart = (a: P3[], b: P3[]): number => {
  const far = (u: P3[], v: P3[]) => Math.max(...u.map((p) => Math.min(...v.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));
  return Math.max(far(a, b), far(b, a));
};

describe('the leaves of doors made of parts', () => {
  it('stand where their bodies do, shut, on the way and open, however they hang and move', async () => {
    const doors = MADE_DOORS.flatMap((style, s) => ([undefined, { hinge: 'left' }, { into: 'back' }, { motion: 'slide' }, { motion: 'rise', hinge: 'left' }] as (DoorParts | undefined)[]).map((parts, k) => door(style, s * 5 + k, parts)));
    const { run, leavesOf } = await drawn(doors);
    for (const open of [0, 37, 100]) {
      run(open, 200);
      for (const d of doors) {
        const bodies = doorLeaves(d, open / 100);
        const drawnLeaves = leavesOf(d);
        expect(drawnLeaves, d.id).toHaveLength(bodies.length);
        bodies.forEach((b, k) => expect(apart(drawnCorners(drawnLeaves[k]!), corners(b)), `${d.id} ${JSON.stringify(d.parts)} at ${open}, leaf ${k}`).toBeLessThan(1e-4));
      }
    }
  });

  it('that open away from people go to the side the match says; the others to their own', async () => {
    const doors = [door('entrance', 1), door('gym', 2), door('dorm', 3), door('dorm', 4, { into: 'away' }), door('chapel', 5, { top: 'pointed' })];
    const { run, leavesOf } = await drawn(doors);
    for (const side of [-1, 1] as const) {
      run(100, 200, side);
      for (const d of doors)
        doorMotion(d).forEach((m, k) => expect(apart(drawnCorners(leavesOf(d)[k]!), corners(leafBox(m, { x: d.position[0], y: d.position[1], z: d.position[2] }, d.yaw, 1, side))), `${d.id} side ${side}`).toBeLessThan(1e-4));
      // (Measuring worked every place out anew; the picture after the next is one at rest.)
      run(100, 1, side);
      expect(run(100, 1, side)).toEqual([]);
      run(0, 200, side);
    }
  });

  it('fourteen of a kind are one draw for the leaves and one for their knobs, the copies named for the kept shadows', async () => {
    const { scene, asked, leavesOf } = await drawn(Array.from({ length: 14 }, (_, i) => door('dorm', i)));
    expect(asked).toEqual([expect.stringContaining('leaf_dorm'), expect.stringContaining('hardware.knob')]);
    const leaves = Array.from({ length: 14 }, (_, i) => leavesOf(door('dorm', i))[0]!);
    const sources = new Set(leaves.map((m) => (m as InstancedMesh).sourceMesh));
    expect(sources.size).toBe(1);
    expect(stillCopies([...sources][0]!)).toEqual(leaves);
    // (A knob hangs at the leaf's other edge, wherever its hinge is.)
    const knob = scene.meshes.find((m) => m.name.startsWith('sc_door_dorm_0_handle0'))!;
    const leaf = leaves[0]!.getBoundingInfo().boundingBox;
    knob.computeWorldMatrix(true);
    expect(knob.getAbsolutePosition().x).toBeCloseTo(leaf.minimumWorld.x, 4);
    expect(scene.meshes.filter((m) => !(m instanceof InstancedMesh) && m.isEnabled() && m.position.y > -5000 && m.getTotalVertices() > 0)).toEqual([]);
  });

  it('numbers of any length are one mesh, on both faces, that goes with the leaf and rests with it', async () => {
    const { scene, run } = await drawn([door('dorm', 0, { number: '1' }), door('dorm', 1, { number: '204' }), door('utility', 2, { number: 'B12A' }), door('gym', 3)]);
    const plates = scene.meshes.filter((m) => m.name === 'doorNumbers');
    expect(plates).toHaveLength(1);
    // (A face: an end, a square a letter, an end.)
    expect(plates[0]!.getTotalIndices() / 6).toBe(2 * (3 + 5 + 6));
    const at = () => Array.from(plates[0]!.getVerticesData('position')!);
    run(0, 60);
    const shut = at();
    expect(run(0, 1)).toEqual([]);
    // Door 0 stands at the map's middle, unturned: its plate is 4.25 cm before either side of its middle, 1.7 to 1.84 m up.
    const first = shut.slice(0, 2 * 3 * 4 * 3);
    expect(new Set(first.filter((_, i) => i % 3 === 2).map((z) => Math.abs(z).toFixed(4)))).toEqual(new Set(['0.0425']));
    expect(new Set(first.filter((_, i) => i % 3 === 1).map((y) => y.toFixed(3)))).toEqual(new Set(['1.705', '1.835']));
    run(100, 200);
    expect(at()).not.toEqual(shut);
    const open = at();
    expect(run(100, 1)).toEqual([]);
    expect(at()).toEqual(open);
    run(0, 200);
    at().forEach((v, i) => expect(v).toBeCloseTo(shut[i]!, 4));
  });

  it('made one by one, as MapMaker does, each has its leaves and its own number, goes where it is moved and leaves nothing', async () => {
    const { scene, sv } = await drawn([door('dorm', 0), door('entrance', 0)]);
    sv.clear();
    const before = scene.meshes.length;
    let told = 0;
    sv.onFigureReady = () => void told++;
    const [a, b] = [door('dorm', 0, { number: '7' }), door('entrance', 0, { number: '12' })].map((d, i) => sv.createNode(d, `ed_${i}`));
    await new Promise((r) => setTimeout(r, 0));
    expect(told).toBeGreaterThanOrEqual(2);
    // (Leaf, knob, number; two leaves with straps and rings, one number.)
    expect([a!, b!].map((n) => n.getChildMeshes().length)).toEqual([3, 7]);
    const plate = a!.getChildMeshes().find((m) => m.name === 'doorNumbers')!;
    const x = plate.getBoundingInfo().boundingBox.centerWorld.x;
    a!.position.x += 5;
    plate.computeWorldMatrix(true);
    expect(plate.getBoundingInfo().boundingBox.centerWorld.x).toBeCloseTo(x + 5, 4);
    for (const n of [a!, b!]) n.dispose(false, false);
    expect(scene.meshes.filter((m) => m.name === 'doorNumbers' || m.name.startsWith('ed_'))).toEqual([]);
    expect(scene.meshes.length).toBe(before);
  });

  it("a model that doesn't come leaves a plain leaf in the doorway; taken down, nothing is left", async () => {
    const d = door('entrance', 1);
    const { scene, sv, leavesOf } = await drawn([d], true);
    await new Promise((r) => setTimeout(r, 0));
    const plain = leavesOf(d);
    expect(plain).toHaveLength(2);
    doorLeaves(d, 0).forEach((b, k) => expect(apart(drawnCorners(plain[k]!), corners(b))).toBeLessThan(1e-4));
    sv.clear();
    expect(scene.meshes.filter((m) => /door/.test(m.name))).toEqual([]);
  });
});

describe('the older doors that swing or rise by their bodies too', () => {
  const old = (style: Door['style'], i: number, size?: 'room'): Door => ({ ...door('dorm', i), id: `door_${style}_${i}`, style, ...(size ? { size } : {}) }) as Door;

  // How far the drawing may stand from its body's box, along the leaf, up and through it (m): a grille's outermost bars
  // stand 15 cm in from the piers and its spikes go 23 cm below; rings, wheels, knobs and bolts stand off their leaves; a
  // saloon door's halves leave 3 cm at the post and in the middle.
  const slack: Partial<Record<NonNullable<Door['style']>, [number, number, number]>> = { oak: [0.01, 0.01, 0.07], portcullis: [0.16, 0.23, 0.01], vault: [0.03, 0.03, 0.2], saloon: [0.04, 0.02, 0.02], arched: [0.01, 0.01, 0.07], painted: [0.01, 0.01, 0.1] };

  it('stand where their bodies are, shut, on the way and open, in the sizes they have', async () => {
    const doors = [old('oak', 0), old('oak', 1, 'room'), old('portcullis', 2), old('portcullis', 3, 'room'), old('vault', 4), old('vault', 5, 'room'), old('saloon', 6), old('saloon', 7, 'room'), old('arched', 8), old('painted', 9), old('painted', 10, 'room')];
    const { scene, run } = await drawn(doors);
    for (const open of [0, 37, 100]) {
      run(open, 200);
      for (const d of doors) {
        const nodes = scene.transformNodes.filter((n) => n.name.startsWith(`sc_${d.id}_hinge`) || n.name === `sc_${d.id}_grille`);
        const bodies = doorLeaves(d, open / 100);
        expect(nodes, d.id).toHaveLength(bodies.length);
        // (Nodes are made for the left post first, as the bodies are.)
        nodes.forEach((node, n) => {
          const body = bodies[n]!;
          const [c, s] = [Math.cos(body.yaw), Math.sin(body.yaw)];
          const at = node.getChildMeshes().filter((m) => m.getTotalVertices() > 0).flatMap(drawnCorners).map(([x, y, z]): P3 => {
            const [dx, dz] = [x - body.center.x, z - body.center.z];
            return [dx * c - dz * s, y - body.center.y, dx * s + dz * c];
          });
          ([body.half.x, body.half.y, body.half.z] as const).forEach((half, k) => {
            const v = at.map((q) => q[k]!);
            for (const off of [Math.min(...v) + half, Math.max(...v) - half]) expect(Math.abs(off), `${d.id} ${d.size ?? ''} at ${open}, leaf ${n}, axis ${k}`).toBeLessThan(slack[d.style!]![k]!);
          });
        });
      }
    }
  });
});
