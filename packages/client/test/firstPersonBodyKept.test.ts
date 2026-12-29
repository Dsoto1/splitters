import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { FirstPersonBodyRig, cutAhead } from '../src/game/firstPersonBody.ts';
import type { CharacterInstance } from '../src/content/characters.ts';
import type { CharacterAnimator } from '../src/game/characterAnimator.ts';

/** Joints with their height at rest; a body is one triangle on each. */
const JOINTS: [string, number][] = [
  ['pelvis', 1],
  ['neck_01', 1.5],
  ['Head', 1.6],
  ['upperarm_l', 1.4],
  ['lowerarm_l', 1.2],
  ['hand_l', 1.0],
];

/** A look's file: its shape, which every body of the look wears. */
function look(s: Scene, name: string, wide = 0.1): Mesh {
  const vd = new VertexData();
  const [pos, idx, bones, weights]: number[][] = [[], [], [], []];
  JOINTS.forEach(([_n, y], j) => {
    for (const [x, dy] of [[0, 0], [_n === 'upperarm_l' ? 0.02 : wide, 0], [0, 0.02]] as const) {
      idx!.push(pos!.length / 3);
      pos!.push(x, y + dy, 0);
      bones!.push(j, 0, 0, 0);
      weights!.push(1, 0, 0, 0);
    }
  });
  Object.assign(vd, { positions: pos, normals: pos!.slice(), indices: idx, matricesIndices: bones, matricesWeights: weights });
  const m = new Mesh(name, s);
  vd.applyToMesh(m);
  m.setEnabled(false);
  return m;
}

let n = 0;
/** A body of a look, as the game makes one: a skeleton and a material of its own, the file's shape. */
function body(s: Scene, file: Mesh, colour = 'red'): CharacterInstance {
  const root = new TransformNode(`char_${++n}`, s);
  const skeleton = new Skeleton(`sk_${n}`, `sk_${n}`, s);
  const joints = new Map<string, TransformNode>();
  JOINTS.forEach(([name, y], j) => {
    const node = new TransformNode(name, s);
    node.parent = name === 'Head' ? joints.get('neck_01')! : root;
    joints.set(name, node);
    const bone = new Bone(name, skeleton, null, Matrix.Translation(0, y, 0), null, Matrix.Translation(0, y, 0), j);
    bone.linkTransformNode(node);
  });
  const mesh = new Mesh(`${file.name}_${n}`, s);
  file.geometry!.applyToMesh(mesh);
  mesh.parent = root;
  mesh.skeleton = skeleton;
  mesh.material = new StandardMaterial(colour, s);
  return { root, joints, meshes: [mesh] } as unknown as CharacterInstance;
}

const setup = () => {
  const s = new Scene(new NullEngine());
  const anim = { setFirstPerson: () => undefined } as unknown as CharacterAnimator;
  const live = (ch: CharacterInstance, keep = 1) => new FirstPersonBodyRig(s, ch, anim, ch.root, keep);
  /** What is drawn in the world of your body, and of your forearms over it. */
  const drawn = (rig: FirstPersonBodyRig) => rig.drawnMeshes[0]!;
  const arms = (ch: CharacterInstance) => s.meshes.find((m) => m.name === `${ch.meshes[0]!.name}_fpForearms`) as Mesh;
  /** The joints whose triangles a mesh draws. */
  const parts = (m: Mesh) => [...new Set([...m.getIndices()!].map((v) => JOINTS[m.getVerticesData(VertexBuffer.MatricesIndicesKind)![v * 4]!]![0]))];
  const shapes = () => s.geometries.filter((g) => g.id.endsWith('_cut')).length;
  return { s, live, drawn, arms, parts, shapes };
};

describe('your own body, from one life to the next', () => {
  it('the next body of the look wears the shapes the last one was cut to, on its own skeleton and material', () => {
    const { s, live, drawn, arms, parts, shapes } = setup();
    const file = look(s, 'dale');
    const one = body(s, file);
    const rig = live(one);
    expect(parts(drawn(rig))).toEqual(['pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l']);
    expect(parts(arms(one))).toEqual(['lowerarm_l', 'hand_l']);
    expect([arms(one).renderingGroupId, drawn(rig).renderingGroupId, one.meshes[0]!.isEnabled()]).toEqual([1, 0, false]);
    const [was, wasArms] = [drawn(rig).geometry, arms(one).geometry];
    rig.dispose();
    // (The body lies there: whole again, its head on.)
    expect(one.meshes[0]!.isEnabled()).toBe(true);
    // The next life, on the other team.
    const two = body(s, file, 'blue');
    const next = live(two);
    expect(drawn(next).geometry).toBe(was);
    expect(arms(two).geometry).toBe(wasArms);
    expect([drawn(next).material!.name, arms(two).material!.name]).toEqual(['blue', 'blue']);
    expect(drawn(next).skeleton).toBe(two.meshes[0]!.skeleton);
    expect(drawn(next).parent).toBe(two.root);
    expect(drawn(next).subMeshes.length).toBe(1);
    expect(shapes()).toBe(2);
    // A mark on it (a scorched body wears another material): what this body wears, not what the last did.
    next.dispose();
    two.meshes[0]!.material = new StandardMaterial('scorched', s);
    expect(drawn(live(two)).material!.name).toBe('scorched');
    s.dispose();
  });

  it('another look, or the same body with a piece gone, is cut for itself, and the last one is let go', () => {
    const { s, live, drawn, parts, shapes } = setup();
    const dale = look(s, 'dale');
    const rook = look(s, 'rook', 0.3);
    const first = live(body(s, dale));
    const daleShape = drawn(first).geometry!;
    first.dispose();
    const second = live(body(s, rook));
    expect(drawn(second).geometry).not.toBe(daleShape);
    expect(drawn(second).getVerticesData(VertexBuffer.PositionKind)![3]).toBeCloseTo(0.3, 5);
    expect(daleShape.isDisposed()).toBe(true);
    expect(shapes()).toBe(2);
    second.dispose();
    // Its hand gone (the last triangle).
    rook.geometry!.setIndices([...rook.getIndices()!].slice(0, -3));
    const third = live(body(s, rook));
    expect(parts(drawn(third))).toEqual(['pelvis', 'upperarm_l', 'lowerarm_l']);
    third.dispose();
    // Its vertices changed.
    const pos = [...rook.getVerticesData(VertexBuffer.PositionKind)!];
    pos[3] = 0.7;
    rook.geometry!.setVerticesData(VertexBuffer.PositionKind, pos);
    expect(drawn(live(body(s, rook))).getVerticesData(VertexBuffer.PositionKind)![3]).toBeCloseTo(0.7, 5);
    expect(shapes()).toBe(2);
    s.dispose();
  });

  it('a lost graphics context: what nobody wears is cut again, what you wear stays yours', () => {
    const { s, live, drawn, parts, shapes } = setup();
    const file = look(s, 'dale');
    const lost = () => s.getEngine().onContextLostObservable.notifyObservers(s.getEngine());
    live(body(s, file)).dispose();
    expect(shapes()).toBe(2);
    lost();
    expect(shapes()).toBe(0);
    const rig = live(body(s, file));
    lost();
    expect(shapes()).toBe(2);
    expect(parts(drawn(rig))).toEqual(['pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l']);
    rig.dispose();
    s.dispose();
    expect(s.getEngine().onContextLostObservable.hasObservers()).toBe(false);
  });

  it('two to four at one screen: each its own look\'s shape, one look shared, and one kept a player', () => {
    const { s, live, drawn, shapes } = setup();
    const files = ['a', 'b', 'c'].map((id, i) => look(s, id, 0.1 * (i + 1)));
    const seats = [files[0]!, files[1]!, files[2]!, files[0]!];
    let rigs = seats.map((f) => live(body(s, f), 4));
    expect(drawn(rigs[0]!).geometry).toBe(drawn(rigs[3]!).geometry);
    expect(shapes()).toBe(6);
    // One of the two of a look dies: the other's body is untouched.
    const shared = drawn(rigs[0]!).geometry!;
    rigs[0]!.dispose();
    expect(shared.isDisposed()).toBe(false);
    expect(drawn(rigs[3]!).geometry).toBe(shared);
    for (const r of rigs.slice(1)) r.dispose();
    // All dead at once, all back: nothing cut again.
    const before = new Set(s.geometries);
    rigs = seats.map((f) => live(body(s, f), 4));
    expect(s.geometries.filter((g) => g.id.endsWith('_cut') && !before.has(g))).toEqual([]);
    rigs.forEach((r, i) => expect(drawn(r).getVerticesData(VertexBuffer.PositionKind)![3], String(i)).toBeCloseTo([0.1, 0.2, 0.3, 0.1][i]!, 5));
    // Down to one player: one look's stay.
    for (const r of rigs) r.dispose();
    live(body(s, files[1]!), 1);
    expect(shapes()).toBe(2);
    s.dispose();
  });

  it('a character that is gone takes its shapes along; a body thrown away with its shapes on is cut again', () => {
    const { s, live, drawn, parts, shapes } = setup();
    const file = look(s, 'dale');
    const one = body(s, file);
    const rig = live(one);
    one.root.dispose(false, true);
    rig.dispose();
    const two = body(s, file);
    const next = live(two);
    expect(parts(drawn(next))).toEqual(['pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l']);
    next.dispose();
    two.root.dispose(false, true);
    file.dispose();
    live(body(s, look(s, 'rook'))).dispose();
    expect(shapes()).toBe(2);
    s.dispose();
  });

  it('cut ahead behind the loading screen: the first life wears it; not for a body whose shape is its own', () => {
    const { s, live, drawn, shapes } = setup();
    const file = look(s, 'dale');
    const warm = body(s, file);
    cutAhead(s, warm, 1);
    expect(shapes()).toBe(2);
    warm.root.dispose(false, true);
    const made = new Set(s.geometries);
    const rig = live(body(s, file));
    expect(made.has(drawn(rig).geometry!)).toBe(true);
    rig.dispose();
    const own = body(s, file);
    (own.meshes[0] as Mesh).makeGeometryUnique();
    const count = s.geometries.length;
    cutAhead(s, own, 1);
    expect(s.geometries.length).toBe(count);
    s.dispose();
  });
});
