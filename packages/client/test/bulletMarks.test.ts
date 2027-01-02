/**
 * Bullet marks by surface (docs/LOOK.md, "Bullet marks"; STJ-ART): which row a surface takes, which of its marks a hit leaves
 * and how it lies, and that the marks of a wall, a block and a prop stay one draw each, the plain hole among them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { SURFACE_TYPES, materialSurfaceOf, type WorldBox } from '@tiletrigger/shared';
import { GRAZE, MARK_SIZE, blastArt, blockMark, markGrain, markPivot, markRow, pickMark } from '../src/game/bulletMarks.ts';
import { impactStyle, marksOfFace, surfaceMap } from '../src/game/fxMap.ts';
import { BLAST_KINDS, MARK_MATERIALS, MARK_SURFACES, MARK_TONES, MARKS_PER_ROW, PLAIN_CELL } from '../src/game/impactMarks.generated.ts';
import { ImpactVisuals } from '../src/game/impactVisuals.ts';
import { holeLook } from '../src/game/propHoles.ts';
import { turnAlong } from '../src/game/splatDecals.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function fx(): { v: ImpactVisuals; scene: Scene } {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  return { v: new ImpactVisuals(scene, () => null), scene };
}
const holesOf = (v: ImpactVisuals) => (v as unknown as { holes: Mesh; holeMatrices: Float32Array; holeCells: Float32Array });
const WALL = { x: -1, y: 0, z: 0 };
const UP = { x: 0, y: 1, z: 0 };
const WOOD = MARK_SURFACES.wood!;
const BRICK = MARK_SURFACES.brick!;
const seq = (...k: number[]) => {
  let i = 0;
  return () => k[i++ % k.length]!;
};
const isGraze = (cell: number) => cell % MARKS_PER_ROW >= 3;

describe('which marks a surface takes', () => {
  it('by its type, glazed tiles by their material before it; one with none keeps the plain hole', () => {
    expect(markRow('brick')).toBe(BRICK);
    expect(markRow('thin_wood', 'core.oak_planks')).toBe(WOOD);
    expect(markRow('stone', 'core.white_tiles')).toBe(MARK_MATERIALS['core.white_tiles']);
    // (Dressed stone borrows concrete's.)
    expect(markRow('stone', 'core.marble')).toBe(MARK_SURFACES.concrete);
    for (const s of ['bark', 'rock', 'grass', 'snow', 'ice', 'fabric', 'armor', null, undefined] as const) expect(markRow(s)).toBeNull();
  });

  it('no surface that keeps no hole has marks, and every row is one of the sheet', () => {
    for (const [id, row] of Object.entries(MARK_SURFACES)) {
      expect(SURFACE_TYPES[id as keyof typeof SURFACE_TYPES].impact.decal).toBe('hole');
      expect(row).toBeLessThan(MARK_TONES.length);
    }
    expect(PLAIN_CELL).toBe(MARK_TONES.length * MARKS_PER_ROW);
    for (const id of Object.keys(MARK_MATERIALS)) expect(materialSurfaceOf(id)).toBeDefined();
  });

  it('a face by its material; a surface only guessed from a name keeps the plain hole', () => {
    const map = surfaceMap({ entities: [{ id: 'p', kind: 'prop', model: 'nobody/steel_crate.glb' }], classicStructure: { tiles: [], theme: 'core' }, terrain: null } as never);
    const box = (o: object) => ({ min: [0, 0, 0], max: [1, 1, 1], kind: 'wall', sourceId: 'b', ...o }) as WorldBox;
    const at = { normal: WALL, point: { x: 0, y: 0, z: 0 } };
    const marks = (w: object) => marksOfFace({ ...at, ...w } as never, WALL, map)?.row ?? null;
    expect(marks({ box: box({ surface: { material: 'core.red_brick', tint: null } }) })).toBe(BRICK);
    expect(marks({ box: box({ surface: { material: 'core.hex_tiles', tint: null } }) })).toBe(MARK_MATERIALS['core.hex_tiles']);
    expect(marks({ box: box({ kind: 'prop', sourceId: 'p' }) })).toBeNull();
    expect(marks({ box: box({ kind: 'prop', sourceId: 'nobody' }) })).toBeNull();
    expect(marks({ surface: 'bark' })).toBeNull();
    expect(marks({})).toBe(MARK_SURFACES.dirt);
    expect(blockMark('core.red_brick', WALL)).toEqual({ row: BRICK, dir: WALL });
    expect(blockMark(null, WALL)).toBeNull();
  });
});

describe('which of its marks a hit leaves', () => {
  const out = new Vector3();
  it('straight on: one of the three straight ones, turned any way on the face', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const cell = pickMark({ row: BRICK, dir: { x: 1, y: 0.2, z: 0 } }, WALL, UP, out);
      expect(isGraze(cell)).toBe(false);
      expect(Math.floor(cell / MARKS_PER_ROW)).toBe(BRICK);
      expect(out.length()).toBeCloseTo(1, 5);
      expect(out.x).toBeCloseTo(0, 5);
      seen.add(cell);
    }
    expect(seen.size).toBe(3);
  });

  it('at a glancing angle: a graze, its tail the way the round went on', () => {
    const cell = pickMark({ row: BRICK, dir: { x: GRAZE / 2, y: 0, z: -1 } }, WALL, UP, out);
    expect(isGraze(cell)).toBe(true);
    expect(out.z).toBeCloseTo(-1, 5);
    expect(markPivot(cell)).toBeGreaterThan(0);
    expect(markPivot(PLAIN_CELL)).toBe(0);
  });

  it('wood along its boards: a graze only where the round goes their way', () => {
    // Level boards where nothing says otherwise; upright ones on a tall post.
    pickMark({ row: WOOD, dir: { x: 1, y: 0, z: 0 } }, WALL, UP, out);
    expect(Math.abs(out.z)).toBeCloseTo(1, 5);
    const post = markGrain({ min: [0, 0, 0], max: [0.2, 3, 0.2] }, WALL)!;
    pickMark({ row: WOOD, dir: { x: 1, y: 0, z: 0 }, along: post }, WALL, UP, out);
    expect(Math.abs(out.y)).toBeCloseTo(1, 5);
    expect(isGraze(pickMark({ row: WOOD, dir: { x: 0.1, y: 0, z: -1 } }, WALL, UP, out))).toBe(true);
    expect(out.z).toBeCloseTo(-1, 5);
    expect(isGraze(pickMark({ row: WOOD, dir: { x: 0.1, y: 1, z: 0 } }, WALL, UP, out))).toBe(false);
    expect(Math.abs(out.z)).toBeCloseTo(1, 5);
    // A floor: still on it.
    pickMark({ row: WOOD, dir: { x: 0.1, y: -1, z: 0 } }, UP, UP, out);
    expect(out.y).toBeCloseTo(0, 5);
    expect(out.length()).toBeCloseTo(1, 5);
  });

  it('a board turned on the map: along it, and none where neither side is the longer', () => {
    const g = markGrain({ min: [0, 0, 0], max: [4, 0.3, 0.1], yaw: Math.PI / 2 }, { x: 1, y: 0, z: 0 })!;
    expect(Math.abs(g.z)).toBeCloseTo(1, 5);
    expect(markGrain({ min: [0, 0, 0], max: [1, 1, 1] }, WALL)).toBeUndefined();
  });

  it('by the material: boards drawn upright are upright on a wall however wide it is, and run along z on a floor', () => {
    const wide = { min: [0, 0, 0], max: [0.2, 3, 12] };
    expect(markGrain(wide, WALL, 'core.oak_planks')).toEqual(UP);
    expect(markGrain(wide, WALL, 'core.pbr_planks')).toBeUndefined();
    expect(markGrain(wide, UP, 'core.oak_planks')!.z).toBeCloseTo(1, 5);
    expect(markGrain(wide, UP, 'core.pbr_planks')!.x).toBeCloseTo(1, 5);
    expect(blockMark('core.crate_wood', WALL)!.along).toEqual(UP);
  });
});

describe('the marks as drawn', () => {
  it('on one mesh and one material, whatever the surface, each instance with its own cell', () => {
    const { v, scene } = fx();
    const meshes = scene.meshes.length;
    const hit = { dir: { x: 1, y: 0, z: 0 } };
    v.wallImpact({ x: 0, y: 1, z: 0 }, WALL, 1, impactStyle('brick'), { row: BRICK, ...hit });
    const brick = v.holeCell();
    v.wallImpact({ x: 0, y: 1, z: 1 }, WALL, 1, impactStyle('wood'), { row: WOOD, ...hit });
    v.wallImpact({ x: 0, y: 1, z: 2 }, WALL, 1, impactStyle('stone'), null);
    expect([Math.floor(brick / MARKS_PER_ROW), Math.floor(v.holeCell(1) / MARKS_PER_ROW), v.holeCell()]).toEqual([BRICK, WOOD, PLAIN_CELL]);
    // The plain hole's tint and size as before.
    expect(v.holeTint()).toEqual(holeLook('stone').tint.map((x) => Math.fround(x)));
    expect(scene.meshes.filter((m) => /hole/i.test(m.name)).length).toBe(1);
    expect(scene.meshes.length - meshes).toBeLessThan(40);
    expect(holesOf(v).holes.thinInstanceCount).toBe(3);
    v.dispose();
  });

  it('a graze has its contact where the round landed, its picture facing out', () => {
    const { v } = fx();
    const at = { x: 2, y: 1, z: 3 };
    v.wallImpact(at, WALL, 1, impactStyle('brick'), { row: BRICK, dir: { x: 0.1, y: 0, z: 1 } });
    const m = holesOf(v).holeMatrices.slice(0, 16);
    const size = Math.hypot(m[0]!, m[1]!, m[2]!);
    // Right along the round's way, back into the wall, a rotation (not a mirror).
    expect(m[2]! / size).toBeCloseTo(1, 5);
    expect(m[8]! / size).toBeCloseTo(1, 5);
    const det = m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) - m[1]! * (m[4]! * m[10]! - m[6]! * m[8]!) + m[2]! * (m[4]! * m[9]! - m[5]! * m[8]!);
    expect(det / size ** 3).toBeCloseTo(1, 4);
    const pivot = markPivot(v.holeCell()) * 0.05;
    expect(m[14]! - m[2]! * pivot).toBeCloseTo(at.z, 5);
    v.dispose();
  });

  it('on a turned, scaled prop: the mark lies along the round in the world, at its own size', () => {
    const { v, scene } = fx();
    const node = new TransformNode('crate', scene);
    node.rotation.y = Math.PI / 2;
    node.scaling.setAll(2);
    node.computeWorldMatrix(true);
    // Its own +x face looks along the world's -z; the round grazes it along the world's +x.
    const ref = v.holeOnProp(node, { x: 0.5, y: 0.5, z: 0 }, { x: 1, y: 0, z: 0 }, 1, 'brick', { row: BRICK, dir: { x: 1, y: 0, z: 0.1 } });
    const right = Vector3.TransformNormal(new Vector3(ref.buf[0]!, ref.buf[1]!, ref.buf[2]!), node.getWorldMatrix());
    expect(right.x / right.length()).toBeCloseTo(1, 4);
    expect(right.length()).toBeGreaterThan(0.79 * MARK_SIZE);
    expect(right.length()).toBeLessThan(1.21 * MARK_SIZE);
    expect(ref.mesh.material).toBe(holesOf(v).holes.material);
    v.dispose();
  });

  it('put off: the plain hole everywhere, no picture of the marks kept', () => {
    const { v, scene } = fx();
    const before = scene.textures.length;
    v.useMarks(false);
    v.wallImpact({ x: 0, y: 1, z: 0 }, WALL, 1, impactStyle('brick'), { row: BRICK, dir: { x: 1, y: 0, z: 0 } });
    expect(v.holeCell()).toBe(PLAIN_CELL);
    expect(holesOf(v).holes.material!.name).toBe('bulletHoleMat');
    expect(scene.textures.length).toBe(before);
    expect(scene.textures.some((t) => /marks\/bullets/.test(t.name))).toBe(false);
    v.dispose();
  });
});

describe("a blast's mark", () => {
  it("is its surface's, by what went off; none on a surface with no marks", () => {
    const n = BLAST_KINDS.length;
    expect(blastArt({ row: BRICK, dir: WALL }, UP, 'rocket')).toEqual({ cell: BRICK * n + 1 });
    expect(blastArt({ row: BRICK, dir: WALL }, UP, 'burn')).toEqual({ cell: BRICK * n + 2 });
    expect(blastArt(null, UP, 'burst')).toBeNull();
  });

  it('on oak lies along the boards, on a wall, a turned wall and a floor', () => {
    // As cutMark lays it: a mark's right, turned by the angle, in the world.
    const right = (normal: { x: number; y: number; z: number }, a: number) => {
      const yaw = -Math.atan2(normal.z, normal.x) - Math.PI / 2;
      const m = Matrix.RotationYawPitchRoll(yaw, Math.atan2(normal.y, Math.hypot(normal.x, normal.z)), a).m;
      return { x: m[0]!, y: m[1]!, z: m[2]! };
    };
    const faces = [WALL, { x: 0.6, y: 0, z: 0.8 }, { x: 0, y: 0, z: 1 }, UP];
    for (const normal of faces) {
      for (const along of [undefined, UP, { x: 0, y: 0, z: 1 }]) {
        const art = blastArt({ row: WOOD, dir: WALL, ...(along ? { along } : {}) }, normal, 'burst')!;
        const k = art.along!.x * normal.x + art.along!.y * normal.y + art.along!.z * normal.z;
        if (Math.abs(k) > 0.99) continue;
        const r = right(normal, turnAlong(normal, art.along!));
        const flat = { x: art.along!.x - normal.x * k, y: art.along!.y - normal.y * k, z: art.along!.z - normal.z * k };
        expect((r.x * flat.x + r.y * flat.y + r.z * flat.z) / Math.hypot(flat.x, flat.y, flat.z)).toBeCloseTo(1, 4);
      }
    }
  });
});
