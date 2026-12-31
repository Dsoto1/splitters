// Bullets hit props by one shared shape per model (QUEUE Features, owner 2026-12-04; sim/propShotShapes.ts and
// PhysicsWorld.usePropShots): a shot that strikes a prop's box is tested against the model's triangles in the prop's
// own frame (position, yaw and scale undone), and goes on past the box when it misses them.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, PropShotShapes, boxSpan, buildMapGeometry, flameMaterials, glbShotMesh, initPhysics, propShotFiles, type MapDocument, type MapEntity, type ShotMesh, type Vec3 } from '../src/index.ts';
import { Match } from '../src/match.ts';
import { CORE_PROPS, getProp } from '../src/content/props.ts';
import { makeMap } from './helpers.ts';

beforeAll(async () => {
  await initPhysics();
});

/** A plain prop with one collision box (0.922 x 0.8 x 3.335) and no parts: its shape is ours to give. */
const BENCH = 'prop.stall_bench';
const FILE = getProp(BENCH)!.file;

/** Two upright panels in the bench's frame (as drawn), at x = -0.4 and x = +0.4, along its length: a gap between. */
function panels(): ShotMesh {
  const p: number[] = [];
  const idx: number[] = [];
  for (const x of [-0.4, 0.4]) {
    const b = p.length / 3;
    p.push(x, 0, -1.6, x, 0.8, -1.6, x, 0.8, 1.6, x, 0, 1.6);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { positions: new Float32Array(p), indices: new Uint32Array(idx) };
}

const bench = (id: string, position: [number, number, number], yaw: number, scale: number): MapEntity => ({ id, kind: 'prop', model: BENCH, position, yaw, scale, solid: true, tint: null });
const wall = (id: string, min: Vec3, max: Vec3): MapEntity => ({ id, kind: 'block', position: [(min.x + max.x) / 2, min.y, (min.z + max.z) / 2], size: [max.x - min.x, max.y - min.y, max.z - min.z], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });

function world(entities: MapEntity[]): { map: MapDocument; physics: PhysicsWorld; shapes: PropShotShapes } {
  const map = makeMap([]);
  map.entities.push(...entities);
  const physics = new PhysicsWorld(buildMapGeometry(map));
  const shapes = new PropShotShapes();
  shapes.add(FILE, panels());
  physics.usePropShots(shapes, map);
  return { map, physics, shapes };
}

/** The panel at the bench's own -x, placed at `pos` with `yaw` and `scale`, in the world (local +Z goes to (sin, cos)). */
function toWorld(local: Vec3, pos: [number, number, number], yaw: number, scale: number): Vec3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: pos[0] + (local.x * c + local.z * s) * scale, y: pos[1] + local.y * scale, z: pos[2] + (-local.x * s + local.z * c) * scale };
}

describe('boxSpan', () => {
  it('gives where a ray is inside a turned box', () => {
    expect(boxSpan(-5, 0, 0, { x: 1, y: 0, z: 0 }, 1, 0, 1, 1, 1)).toEqual([4, 6]);
    expect(boxSpan(-5, 2, 0, { x: 1, y: 0, z: 0 }, 1, 0, 1, 1, 1)).toBeNull();
    expect(boxSpan(5, 0, 0, { x: 1, y: 0, z: 0 }, 1, 0, 1, 1, 1)).toBeNull();
    // A 2 x 0.2 slab turned 90°: along x it is only 0.2 thick.
    const t = boxSpan(-5, 0, 0, { x: 1, y: 0, z: 0 }, Math.cos(Math.PI / 2), Math.sin(Math.PI / 2), 1, 1, 0.1)!;
    expect(t[1] - t[0]).toBeCloseTo(0.2, 6);
  });
});

describe('glbShotMesh', () => {
  /** A GLB of one triangle under a translated node, and a lighter level (extras.lod 1) that must be left out. */
  function glb(): Uint8Array {
    const tri = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const bin = new Uint8Array(tri.buffer);
    const json = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0, 1] }],
      nodes: [{ mesh: 0, translation: [2, 0, 3] }, { mesh: 0, extras: { lod: 1 } }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
      bufferViews: [{ buffer: 0, byteLength: bin.byteLength }],
      buffers: [{ byteLength: bin.byteLength }],
    };
    let text = JSON.stringify(json);
    while (text.length % 4) text += ' ';
    const j = new TextEncoder().encode(text);
    const out = new Uint8Array(12 + 8 + j.length + 8 + bin.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true);
    dv.setUint32(4, 2, true);
    dv.setUint32(8, out.length, true);
    dv.setUint32(12, j.length, true);
    dv.setUint32(16, 0x4e4f534a, true);
    out.set(j, 20);
    dv.setUint32(20 + j.length, bin.length, true);
    dv.setUint32(24 + j.length, 0x004e4942, true);
    out.set(bin, 28 + j.length);
    return out;
  }

  it('reads level 0 with node transforms, x mirrored as the game draws glTF', () => {
    const m = glbShotMesh(glb())!;
    expect(m.indices.length).toBe(3);
    expect([...m.positions]).toEqual([-2, 0, 3, -3, 0, 3, -2, 1, 3]);
  });
});

describe('shots against a prop by its shared shape', () => {
  const POS: [number, number, number] = [1, 0, 2];
  const YAW = Math.PI / 2;
  const SCALE = 1.5;

  it('moves the ray into the prop frame: yaw and scale undone, the hit on the panel with its normal', () => {
    const { physics } = world([bench('b', POS, YAW, SCALE)]);
    expect(physics.propShotColliders).toBe(1);
    // The bench's -x panel, at its middle: in the world (yaw 90°: local -x goes to world +z).
    const panel = toWorld({ x: -0.4, y: 0.4, z: 0 }, POS, YAW, SCALE);
    const out = toWorld({ x: -0.461, y: 0.4, z: 0 }, POS, YAW, SCALE);
    const from = { x: panel.x, y: panel.y, z: panel.z + 5 };
    const dir = { x: 0, y: 0, z: -1 };
    const shot = physics.raycastNormal(from, dir, 20)!;
    expect(shot.dist).toBeCloseTo(5, 3);
    expect(shot.normal.z).toBeCloseTo(1, 5);
    // The box alone stops the ray at its face, a little nearer.
    expect(physics.raycastBoxes(from, dir, 20)!.dist).toBeCloseTo(from.z - out.z, 3);
    expect(physics.raycastHit(from, dir, 20)!.dist).toBeCloseTo(5, 3);
  });

  it('lets a ray through the gap between the panels go on to the wall behind', () => {
    const { physics } = world([bench('b', POS, YAW, SCALE), wall('w', { x: 6, y: 0, z: -2 }, { x: 7, y: 3, z: 6 })]);
    // Along the bench's length (local z: world +x at yaw 90°), down its middle.
    const from = { x: -8, y: 0.4, z: POS[2] };
    const dir = { x: 1, y: 0, z: 0 };
    const box = physics.raycastBoxes(from, dir, 30)!;
    expect(box.dist).toBeCloseTo(POS[0] - 3.335 / 2 * SCALE - from.x, 2);
    const shot = physics.raycastHit(from, dir, 30)!;
    expect(shot.dist).toBeCloseTo(6 - from.x, 3);
    expect(physics.boxAt(shot.handle)?.kind).not.toBe('prop');
    expect(physics.shotLine(from, { x: 5.9, y: 0.4, z: POS[2] })).toBe(true);
    expect(physics.botShotHit(from, dir, 30)!.dist).toBeCloseTo(6 - from.x, 3);
    // Movement and sight keep the box.
    expect(physics.raycastWorld(from, dir, 30)).toBeCloseTo(box.dist, 3);
    expect(physics.lineOfSight(from, { x: 5.9, y: 0.4, z: POS[2] })).toBe(false);
  });

  it('keeps hits in order by distance: a missed prop, then the panel of one behind it', () => {
    // A ray down one bench's gap and into the near panel of a second, turned across it behind.
    const { physics } = world([bench('a', [0, 0, 0], 0, 1), bench('c', [0, 0, 3.335], Math.PI / 2, 1)]);
    const from = { x: 0, y: 0.4, z: -6 };
    const dir = { x: 0, y: 0, z: 1 };
    const shot = physics.raycastHit(from, dir, 30)!;
    // The second bench's +x panel (yaw 90°: local +x goes to world -z), the nearer of its two.
    expect(shot.dist).toBeCloseTo(3.335 - 0.4 - from.z, 3);
  });

  it('tests each prop in boxes merged end to end', () => {
    // Two benches end to end, unturned and the same size: their boxes merge into one collider. Down both gaps to the wall.
    const { physics } = world([bench('a', [0, 0, 0], 0, 1), bench('c', [0, 0, 3.335], 0, 1), wall('w', { x: -2, y: 0, z: 8 }, { x: 2, y: 3, z: 9 })]);
    expect(physics.propShotColliders).toBe(1);
    const from = { x: 0, y: 0.4, z: -6 };
    expect(physics.raycastHit(from, { x: 0, y: 0, z: 1 }, 30)!.dist).toBeCloseTo(14, 3);
    // Across the second one: its -x panel.
    expect(physics.raycastHit({ x: -3, y: 0.4, z: 3.335 }, { x: 1, y: 0, z: 0 }, 30)!.dist).toBeCloseTo(2.6, 3);
  });

  it('works past a collider the shot is let through (raycastHitPast), as for an open vehicle', () => {
    const { physics } = world([bench('b', POS, YAW, SCALE)]);
    const hull = physics.createBox({ x: POS[0], y: 0.4, z: POS[2] + 3 }, { x: 1, y: 1, z: 0.5 });
    physics.commit();
    const panel = toWorld({ x: -0.4, y: 0.4, z: 0 }, POS, YAW, SCALE);
    const from = { x: panel.x, y: 0.4, z: panel.z + 6 };
    const dir = { x: 0, y: 0, z: -1 };
    expect(physics.raycastHit(from, dir, 20)!.handle).toBe(hull.handle);
    const past = physics.raycastHitPast(from, dir, 20, hull)!;
    expect(past.dist).toBeCloseTo(6, 3);
    expect(past.handle).not.toBe(hull.handle);
  });

  it('counts a ray from inside the box as struck at once only where asked (where a round comes out)', () => {
    const { physics } = world([bench('b', [0, 0, 0], 0, 1)]);
    const from = { x: 0, y: 0.4, z: 0 };
    const dir = { x: 1, y: 0, z: 0 };
    expect(physics.raycastHit(from, dir, 5)!.dist).toBeCloseTo(0.4, 4);
    expect(physics.raycastHitFromInside(from, dir, 5)!.dist).toBe(0);
    expect(physics.raycastBoxes(from, dir, 5)!.dist).toBe(0);
  });

  it('switches a model from its box to its shape when the shape arrives later (a renderer still loading)', () => {
    const map = makeMap([]);
    map.entities.push(bench('b', [0, 0, 0], 0, 1));
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const shapes = new PropShotShapes();
    physics.usePropShots(shapes, map);
    const from = { x: 0, y: 0.4, z: -6 };
    const dir = { x: 0, y: 0, z: 1 };
    expect(physics.raycastHit(from, dir, 30)!.dist).toBeCloseTo(6 - 3.335 / 2, 3);
    shapes.add(FILE, panels());
    physics.refreshPropShots();
    expect(physics.propShotColliders).toBe(1);
    expect(physics.raycastHit(from, dir, 30)?.dist ?? 30).toBeGreaterThan(6 + 3.335 / 2);
    physics.clearPropShots();
    shapes.free();
    expect(physics.raycastHit(from, dir, 30)!.dist).toBeCloseTo(6 - 3.335 / 2, 3);
  });

  it('leaves every query as it was without shot shapes', () => {
    const map = makeMap([]);
    map.entities.push(bench('b', [0, 0, 0], 0, 1));
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const from = { x: 0, y: 0.4, z: -6 };
    const dir = { x: 0, y: 0, z: 1 };
    expect(physics.propShotColliders).toBe(0);
    expect(physics.raycastHit(from, dir, 30)!.dist).toBeCloseTo(6 - 3.335 / 2, 3);
  });
});

describe('the match takes the shapes from its reader', () => {
  it('builds one shape per model file and tests the map props by it', () => {
    const map = makeMap([], [[0, 0, -10]]);
    map.entities.push(bench('a', [0, 0, 0], 0, 1), bench('c', [4, 0, 0], 1, 1.2));
    expect(propShotFiles(map)).toEqual([FILE]);
    const reads: string[] = [];
    // No bytes: no shape, the props stay boxes.
    const none = new Match(map, undefined, 1, { lean: true, propMeshes: (f) => (reads.push(f), null) });
    expect(reads).toEqual([FILE]);
    expect(none.propShots!.missing).toEqual([FILE]);
    expect(none.physics.propShotColliders).toBe(0);
    none.destroy();
    // The bench's real model file (the client's public folder): read once, both placements tested by it.
    const real = new Match(map, undefined, 1, { lean: true, propMeshes: (f) => readFileSync(fileURLToPath(new URL(`../../client/public/${f}`, import.meta.url))) });
    expect(real.propShots!.models).toBe(1);
    expect(real.propShots!.triangles).toBeGreaterThan(12);
    expect(real.physics.propShotColliders).toBe(2);
    // Straight down onto its seat: the real top, at most the box's.
    const down = real.physics.raycastHit({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 6)!;
    expect(down.dist).toBeGreaterThanOrEqual(5 - 0.8 - 1e-3);
    expect(down.dist).toBeLessThan(5);
    real.destroy();
  });
});

describe('open flames', () => {
  const read = (file: string): Uint8Array => new Uint8Array(readFileSync(fileURLToPath(new URL(`../../client/public/${file}`, import.meta.url))));
  const FIRES = CORE_PROPS.filter((p) => p.collision && p.flame?.hide?.length);

  it('a shot flies through every fire prop\'s flame, and still stops on what is solid', () => {
    expect(FIRES.length).toBeGreaterThan(10);
    for (const def of FIRES) {
      const map = makeMap([]);
      map.entities.push({ id: 'fire', kind: 'prop', model: def.id, position: [0, 0, 0], yaw: 0, scale: 1, solid: true, tint: null });
      const all = glbShotMesh(read(def.file))!;
      const solid = glbShotMesh(read(def.file), flameMaterials(def.file))!;
      expect(solid.indices.length, def.id).toBeLessThan(all.indices.length);
      const shapes = PropShotShapes.build(map, read);
      expect(shapes.missing, def.id).toEqual([]);
      expect(shapes.triangles, def.id).toBe(solid.indices.length / 3);
      shapes.free();
    }
  });

  it('over the burn barrel\'s rim there is fire to see and nothing to hit', () => {
    const map = makeMap([]);
    map.entities.push({ id: 'fire', kind: 'prop', model: 'prop.burn_barrel', position: [0, 0, 0], yaw: 0, scale: 1, solid: true, tint: null });
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const shapes = PropShotShapes.build(map, read);
    physics.usePropShots(shapes, map);
    const past = (y: number): boolean => (physics.raycastHit({ x: -3, y, z: 0.013 }, { x: 1, y: 0, z: 0 }, 6)?.dist ?? 99) > 5;
    expect(past(0.93)).toBe(true);
    expect(past(0.4)).toBe(false);
    physics.clearPropShots();
    shapes.free();
  });

  it('a model without a flame of its own keeps every triangle', () => {
    expect(flameMaterials(FILE)).toEqual([]);
    expect(flameMaterials(getProp('prop.sd_brazier')!.file)).toEqual([]);
  });
});
