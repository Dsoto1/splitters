/**
 * The skin between the fingers (game/skinGuard.ts; docs/CHARACTERS.md "A pistol in first person"): owner, 2026-12-06,
 * the first-person pistol showed jagged skin-coloured shards through the grip. A Meshy hand whose index and middle
 * fingertips are one surface tore into a needle when the trigger finger was laid along the frame while the middle
 * finger closed round the grip. The pose now eases back only as far as keeps that skin whole.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SEAM_EXTRA, SEAM_STRETCH, chainName, easeChains, handMesh, handSeams, seamStretch, skinGuardWork, skinPoints, skinReach, turnsOf } from '../src/game/skinGuard.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

type P = [number, number, number];

/**
 * A right hand along +X: the wrist at the origin, index and middle fingers (three joints each, 3 cm apart) 2 cm
 * apart across Z. Each finger's last joint holds a strip of skin; `web` joins the two tips with two triangles (a fused
 * fingertip, as the simplifier leaves a Meshy hand), else each strip is its own.
 */
function hand(web: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const skeleton = new Skeleton('s', 's', scene);
  const local: Record<string, { parent: string | null; at: P }> = {
    hand_r: { parent: null, at: [0, 0, 0] },
    index_01_r: { parent: 'hand_r', at: [0.09, 0, 0.01] },
    index_02_r: { parent: 'index_01_r', at: [0.03, 0, 0] },
    index_03_r: { parent: 'index_02_r', at: [0.025, 0, 0] },
    middle_01_r: { parent: 'hand_r', at: [0.09, 0, -0.01] },
    middle_02_r: { parent: 'middle_01_r', at: [0.03, 0, 0] },
    middle_03_r: { parent: 'middle_02_r', at: [0.025, 0, 0] },
  };
  const bones = new Map<string, Bone>();
  const nodes = new Map<string, TransformNode>();
  for (const [name, { parent, at }] of Object.entries(local)) {
    const b = new Bone(name, skeleton, parent ? bones.get(parent)! : null, Matrix.Translation(...at));
    const n = new TransformNode(name, scene);
    if (parent) n.parent = nodes.get(parent)!;
    n.position.set(...at);
    n.rotationQuaternion = Quaternion.Identity();
    b.linkTransformNode(n);
    bones.set(name, b);
    nodes.set(name, n);
  }
  const names = [...bones.keys()];
  // Tip strips at x 0.145..0.165 (the last joints at 0.145), z ±0.006 round each finger's line.
  const positions: number[] = [];
  const joint: number[] = [];
  for (const [z, j] of [[0.01, 'index_03_r'], [-0.01, 'middle_03_r']] as const) {
    for (const [x, dz] of [[0.145, -0.006], [0.145, 0.006], [0.165, -0.006], [0.165, 0.006]] as const) {
      positions.push(x, 0, z + dz);
      joint.push(names.indexOf(j));
    }
  }
  // index strip: 0-3, middle strip: 4-7; index's inner edge (z 0.004) is 0 and 2, middle's (z -0.004) is 5 and 7.
  const indices = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7];
  if (web) indices.push(0, 2, 5, 5, 2, 7);
  const mesh = new Mesh('skin', scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.applyToMesh(mesh);
  const n = positions.length / 3;
  const mi = new Float32Array(n * 4);
  const mw = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    mi[v * 4] = joint[v]!;
    mw[v * 4] = 1;
  }
  mesh.setVerticesData(VertexBuffer.MatricesIndicesKind, mi);
  mesh.setVerticesData(VertexBuffer.MatricesWeightsKind, mw);
  mesh.skeleton = skeleton;
  const chain = (f: string) => [1, 2, 3].map((k) => nodes.get(`${f}_0${k}_r`)!);
  return { mesh, nodes, chain };
}

/** The index swung away from the middle finger (a trigger finger laid along the frame while the others close). */
function layIndex(h: ReturnType<typeof hand>, angle = 1.1) {
  h.nodes.get('index_01_r')!.rotationQuaternion = Quaternion.RotationAxis(new Vector3(0, 1, 0), -angle);
}

describe('skin between the fingers', () => {
  it('finds the seams where one finger meets another', () => {
    const h = hand(true);
    expect(handMesh([h.mesh], 'r')).toBe(h.mesh);
    const seams = handSeams(h.mesh, 'r')!;
    expect(seams.edges.length).toBeGreaterThan(0);
    expect(seams.edges.every((e) => new Set(e.parts).size === 2)).toBe(true);
    expect(chainName(h.chain('index')[0]!)).toBe('index');
    // Separate fingers: no seam between them.
    expect(handSeams(hand(false).mesh, 'r')).toBeNull();
  });

  it('eases a trigger finger back where its fused tip would tear into a needle (the bug: four times its length)', () => {
    const h = hand(true);
    const seams = handSeams(h.mesh, 'r')!;
    const index = h.chain('index');
    const middle = h.chain('middle');
    const before = { index: turnsOf(index), middle: turnsOf(middle) };
    layIndex(h);
    expect(Math.max(...seamStretch(seams).stretch)).toBeGreaterThan(SEAM_STRETCH * 1.5);
    const kept = easeChains(seams, [
      { name: 'index', joints: index, before: before.index },
      { name: 'middle', joints: middle, before: before.middle },
    ]);
    expect(kept[0]).toBeGreaterThan(0);
    expect(kept[0]).toBeLessThan(1);
    // No needle left: every seam within the stretch, or too short a stretch to see.
    const now = seamStretch(seams);
    now.stretch.forEach((st, i) => expect(st <= SEAM_STRETCH + 1e-6 || now.extra[i]! <= SEAM_EXTRA * now.hand + 1e-9).toBe(true));
    expect(Math.max(...now.stretch)).toBeLessThan(SEAM_STRETCH * 1.2);
  });

  it('keeps the whole pose where the skin stays whole', () => {
    // A small lay stretches the web a little: kept.
    const h = hand(true);
    const seams = handSeams(h.mesh, 'r')!;
    const index = h.chain('index');
    const before = turnsOf(index);
    layIndex(h, 0.05);
    expect(easeChains(seams, [{ name: 'index', joints: index, before }])).toEqual([1]);
    // Separate fingers: nothing to tear, the whole lay is kept.
    const free = hand(false);
    const fIndex = free.chain('index');
    const fBefore = turnsOf(fIndex);
    layIndex(free);
    expect(easeChains(handSeams(free.mesh, 'r'), [{ name: 'index', joints: fIndex, before: fBefore }])).toEqual([1]);
  });

  it("reads how far a part's skin reaches as drawn (the support palm set on the shooting fingers' tips)", () => {
    const h = hand(false);
    const tips = skinPoints(h.mesh, /^middle_03_r$/);
    expect(tips.count).toBe(4);
    const from = Vector3.Zero();
    const across = new Vector3(0, 0, 1);
    // The middle fingertip's strip: z -0.016..-0.004 at rest.
    expect(skinReach(tips, from, across, false)).toBeCloseTo(-0.016, 5);
    expect(skinReach(tips, from, across, true)).toBeCloseTo(-0.004, 5);
    // Posed: the finger swung toward +z moves its skin with it.
    h.nodes.get('middle_01_r')!.rotationQuaternion = Quaternion.RotationAxis(new Vector3(0, 1, 0), -0.3);
    expect(skinReach(tips, from, across, true)!).toBeGreaterThan(0);
    expect(skinReach(skinPoints(h.mesh, /^nothing$/), from, across, true)).toBeNull();
  });

  // The cost's shape (docs/perf/2026-12-07-hands-cost.md): your own first-person pistol measured the hand's seams a few
  // dozen times a frame, each reading a joint's world matrix again for every skin point and influence (9 ms a frame on
  // an M1 Pro). A measure reads each joint once, whatever the skin's size, and a frame never reads the mesh's vertices.
  it('reads each joint once a measure, whatever the size of the skin, and the vertices once per mesh', () => {
    const h = hand(true);
    const seams = handSeams(h.mesh, 'r')!;
    const tips = skinPoints(h.mesh, /^(index|middle)_03_r$/);
    const index = h.chain('index');
    const middle = h.chain('middle');
    const reads = h.mesh.getVerticesData.bind(h.mesh);
    let vertexReads = 0;
    h.mesh.getVerticesData = (kind: string, ...rest: never[]) => (vertexReads++, reads(kind, ...rest));
    const frame = () => {
      const before = { index: turnsOf(index), middle: turnsOf(middle) };
      layIndex(h);
      const w0 = { ...skinGuardWork };
      expect(handMesh([h.mesh], 'r')).toBe(h.mesh);
      expect(handSeams(h.mesh, 'r')).toBe(seams);
      easeChains(seams, [
        { name: 'index', joints: index, before: before.index },
        { name: 'middle', joints: middle, before: before.middle },
      ]);
      skinReach(skinPoints(h.mesh, /^(index|middle)_03_r$/), Vector3.Zero(), new Vector3(0, 0, 1), true);
      return { measures: skinGuardWork.measures - w0.measures, reads: skinGuardWork.worldReads - w0.worldReads, builds: skinGuardWork.builds - w0.builds };
    };
    for (let f = 0; f < 3; f++) {
      const w = frame();
      // The two skin sets are held by two joints each (the fingertips): two world reads a measure, never one per point.
      expect(w.measures).toBeGreaterThan(2);
      expect(w.reads).toBe(w.measures * 2);
      expect(w.builds).toBe(0);
    }
    expect(vertexReads).toBe(0);
    expect(seams.points.joints.length).toBe(2);
    expect(tips.joints.length).toBe(2);
    expect(tips.count).toBe(8);
  });
});

