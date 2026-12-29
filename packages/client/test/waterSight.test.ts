/**
 * The water's mirror is drawn only while some of its water can be seen, walls asked (MIRROR-UNSEEN, docs/LOOK.md,
 * "Liquids"). It used to be drawn whenever the water stood in the camera's frame: 44 draws for St. Jasper's pool, in a
 * closed building, from most of the campus.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { initPhysics, PhysicsWorld, type EnvWorldShape, type MapEntity, type Vec3, type WaterEntity, type WorldBox } from '@tiletrigger/shared';
import { drawnWorld, HIDDEN_AFTER, viewSpan, WaterSight, type SightWorld, type WaterSheet } from '../src/game/waterSight.ts';
import { MIRROR_EASE, WaterVisuals } from '../src/game/waterVisuals.ts';

await initPhysics();

const worlds: PhysicsWorld[] = [];
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  for (const w of worlds.splice(0)) w.free();
});

const box = (min: Vec3Tuple, max: Vec3Tuple): WorldBox => ({ min, max, kind: 'wall', sourceId: 'b' }) as WorldBox;
type Vec3Tuple = [number, number, number];

/** The pool: 10 × 12 m, its water 10 cm over the floor of a hall 20 × 20 m and 4 m high, walls all round it. */
const POOL: WaterSheet = { x0: -5, x1: 5, z0: 14, z1: 26, y: 0.1 };

/** The hall in open ground, with what is asked for: a doorway 2 m wide in its south wall (z 10), a skylight 4 m wide over the pool's middle. */
function hall(o: { doorway?: boolean; skylight?: boolean } = {}): PhysicsWorld {
  const south = o.doorway ? [box([-10, 0, 9.8], [-1, 4, 10.2]), box([1, 0, 9.8], [10, 4, 10.2]), box([-1, 2.4, 9.8], [1, 4, 10.2])] : [box([-10, 0, 9.8], [10, 4, 10.2])];
  const roof = o.skylight ? [box([-10, 4, 10], [-2, 4.3, 30]), box([2, 4, 10], [10, 4.3, 30]), box([-2, 4, 10], [2, 4.3, 18]), box([-2, 4, 22], [2, 4.3, 30])] : [box([-10, 4, 10], [10, 4.3, 30])];
  const w = new PhysicsWorld([box([-60, -1, -60], [60, 0, 60]), ...south, box([-10, 0, 29.8], [10, 4, 30.2]), box([-10.2, 0, 10], [-9.8, 4, 30]), box([9.8, 0, 10], [10.2, 4, 30]), ...roof]);
  worlds.push(w);
  return w;
}

/** That world as the page asks it for the mirror. */
const asked = new WeakMap<PhysicsWorld, SightWorld>();
function drawn(w: PhysicsWorld): SightWorld {
  let d = asked.get(w);
  if (!d) asked.set(w, (d = drawnWorld(w)));
  return d;
}

/** A level box's collider: switched off, the wall is gone at once (a gap nobody had seen coming). */
function wallAt(w: PhysicsWorld, x: number, y: number, z: number) {
  const hit = w.raycastBoxes({ x, y, z: z - 1 }, { x: 0, y: 0, z: 1 }, 2)!;
  return w.world.getCollider(hit.handle);
}

/** What somebody looking along (x, y, z) takes in: 55° high, 16 to 9. */
const V = Math.tan((55 * Math.PI) / 360);
const along = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return viewSpan(x / l, y / l, z / l, (V * 16) / 9, V);
};
const NORTH = along(0, 0, 1);
const SOUTH = along(0, 0, -1);

/** Whether any of the pool is in plain view from `eye` whichever way it looks (a ray to every 50 cm of it). */
function plain(world: PhysicsWorld, eye: Vec3, s: WaterSheet = POOL): boolean {
  if (eye.y <= s.y) return false;
  for (let x = s.x0 + 0.05; x < s.x1; x += 0.49) for (let z = s.z0 + 0.05; z < s.z1; z += 0.49) if (world.lineOfSight(eye, { x, y: s.y + 0.04, z })) return true;
  return false;
}

/** `frames` looks from one place; what the last one said. */
function stand(sight: WaterSight, world: PhysicsWorld, eye: Vec3, frames: number, view = NORTH, s: WaterSheet = POOL): boolean {
  let seen = false;
  for (let k = 0; k < frames; k++) seen = sight.look(drawn(world), eye, s, view);
  return seen;
}

describe('whether any of a water can be seen (WaterSight)', () => {
  it('is hidden behind walls, and only after half a second of looking: seen until shown otherwise', () => {
    const world = hall();
    const sight = new WaterSight();
    const eye = { x: -4, y: 1.7, z: 0 };
    expect(plain(world, eye)).toBe(false);
    expect(stand(sight, world, eye, HIDDEN_AFTER - 1)).toBe(true);
    expect(stand(sight, world, eye, 1)).toBe(false);
    expect(stand(sight, world, eye, 600)).toBe(false);
  });

  it('is seen in the open, through the doorway and through the skylight from the roof, whatever part shows, for as long as one looks', () => {
    const open = new PhysicsWorld([box([-60, -1, -60], [60, 0, 60])]);
    worlds.push(open);
    const doorway = hall({ doorway: true });
    const skylight = hall({ skylight: true });
    for (const [world, eye, view] of [
      [open, { x: -4, y: 1.7, z: 0 }, NORTH],
      [open, { x: 40, y: 1.7, z: -40 }, along(-1, 0, 1)],
      [doorway, { x: 0, y: 1.7, z: 0 }, NORTH],
      [doorway, { x: -5, y: 1.7, z: 4 }, along(5, 0, 6)],
      [skylight, { x: 0, y: 6, z: 17 }, along(0, -1, 0.8)],
    ] as const) {
      expect(plain(world, eye)).toBe(true);
      const sight = new WaterSight();
      for (let k = 0; k < 900; k++) expect(sight.look(drawn(world), eye, POOL, view), `frame ${k} from ${eye.x}, ${eye.y}, ${eye.z}`).toBe(true);
    }
  });

  // A test for each speed and each line walked: all of them in one took 10 s on a busy machine.
  it.each([2.2, 5.5, 8].flatMap((speed) => [9, 7, 2].map((z) => ({ speed, z }))))('walking past the open doorway at $speed m/s along z = $z: known to be seen before any of it shows, with never a frame of it missed', ({ speed, z }) => {
    const world = hall({ doorway: true });
    for (const way of [1, -1]) {
      const sight = new WaterSight();
      const from = -way * 24;
      stand(sight, world, { x: from, y: 1.7, z }, HIDDEN_AFTER + 5, along(way, 0, 0));
      let hidden = 0;
      let shows = 0;
      for (let x = from; Math.abs(x) <= 24; x += (way * speed) / 60) {
        const eye = { x, y: 1.7, z };
        const seen = sight.look(drawn(world), eye, POOL, along(way, 0, 0));
        if (!seen) hidden++;
        if (!plain(world, eye)) continue;
        shows++;
        expect(seen, `${speed} m/s, ${z}: at ${x.toFixed(2)}`).toBe(true);
        expect(sight.sudden, `${speed} m/s, ${z}: at ${x.toFixed(2)}`).toBe(false);
      }
      expect(shows).toBeGreaterThan(20);
      expect(hidden).toBeGreaterThan(60);
    }
  });

  it('with your back to it: seen all the same, so that a fast turn finds the answer ready', () => {
    const world = hall({ doorway: true });
    const sight = new WaterSight();
    // Out of sight for a while, then into the doorway backwards.
    expect(stand(sight, world, { x: -20, y: 1.7, z: 8 }, 60, SOUTH)).toBe(false);
    for (let x = -20; x < 0; x += 0.09) sight.look(drawn(world), { x, y: 1.7, z: 8 }, POOL, SOUTH);
    expect(stand(sight, world, { x: 0, y: 1.7, z: 8 }, 1, SOUTH)).toBe(true);
    for (let k = 0; k < 900; k++) expect(sight.look(drawn(world), { x: 0, y: 1.7, z: 8 }, POOL, SOUTH), `frame ${k}`).toBe(true);
  });

  it('only what is drawn whole hides it: the walls, floors and blocks of the level, and the ground', () => {
    const eye = { x: 0, y: 1.7, z: 0 };
    const floor = box([-60, -1, -60], [60, 0, 60]);
    const across = (kind: WorldBox['kind'], more: Partial<WorldBox> = {}): WorldBox => ({ ...box([-60, 0, 9.8], [60, 40, 10.2]), kind, ...more });
    const seen = (w: PhysicsWorld): boolean => {
      worlds.push(w);
      return stand(new WaterSight(), w, eye, 300);
    };
    for (const kind of ['wall', 'floor', 'solid'] as const) expect(seen(new PhysicsWorld([floor, across(kind)])), kind).toBe(false);
    // The map's unseen edge and an electric fence (barriers), a railing's or a prop's box, bars, a force field: solid to a body, not to the eye.
    expect(seen(new PhysicsWorld([floor, across('barrier')])), 'an unseen edge').toBe(true);
    expect(seen(new PhysicsWorld([floor, across('prop')])), "a prop's box").toBe(true);
    expect(seen(new PhysicsWorld([floor, across('wall', { lattice: true })])), 'bars').toBe(true);
    expect(seen(new PhysicsWorld([floor, across('wall', { bodyOnly: true })])), 'a force field').toBe(true);
    // A tree's or a rock's shape is only like what is drawn.
    const points = [-60, 60].flatMap((x) => [0, 40].flatMap((y) => [9.8, 10.2].flatMap((z) => [x, y, z])));
    const rock = { kind: 'hull', points, blocks: 'all', sourceId: 'rock', surface: 'stone' } as unknown as EnvWorldShape;
    expect(seen(new PhysicsWorld([floor], null, [rock])), 'a rock').toBe(true);
    // A bank of ground 6 m high across the way.
    const ridge = { positions: new Float32Array([-60, 0, 8, 60, 0, 8, -60, 6, 10, 60, 6, 10, -60, 0, 12, 60, 0, 12]), indices: new Uint32Array([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]) };
    expect(seen(new PhysicsWorld([floor], ridge)), 'a bank').toBe(false);
    const nearer = (b: WorldBox): WorldBox => ({ ...b, min: [b.min[0], b.min[1], 7.9], max: [b.max[0], b.max[1], 8] });
    expect(seen(new PhysicsWorld([floor, nearer(across('barrier')), across('wall')])), 'a wall behind an unseen edge').toBe(false);
  });

  it('what can open, break or be put down hides nothing: a shut door, a pane, a crate, a cover', () => {
    const eye = { x: 0, y: 1.7, z: 0 };
    const door = hall({ doorway: true });
    door.createBox({ x: 0, y: 1.2, z: 10 }, { x: 1, y: 1.2, z: 0.03 });
    door.commit();
    expect(door.lineOfSight(eye, { x: 0, y: 0.14, z: 20 })).toBe(false);
    expect(stand(new WaterSight(), door, eye, 300)).toBe(true);
    for (const reinforced of [false, true]) {
      const pane = hall({ doorway: true });
      pane.createGlassBox({ x: 0, y: 1.2, z: 10 }, { x: 1, y: 1.2, z: 0.03 }, 0, reinforced);
      pane.commit();
      expect(stand(new WaterSight(), pane, eye, 300)).toBe(true);
    }
    // And the walls beside it hide it all the same.
    expect(stand(new WaterSight(), door, { x: -9, y: 1.7, z: 8 }, 300)).toBe(false);
  });

  it('a gap no ray had met: found by the eye itself within a few frames, and it says the water may have been showing', () => {
    const world = hall({ doorway: true });
    const eye = { x: 9, y: 1.7, z: 8 };
    const wall = wallAt(world, 8, 1.7, 10);
    const sight = new WaterSight();
    expect(stand(sight, world, eye, 60)).toBe(false);
    for (let round = 0; round < 3; round++) {
      world.setBoxEnabled(wall, false);
      world.commit();
      let frames = 0;
      while (!sight.look(drawn(world), eye, POOL, NORTH)) frames++;
      expect(frames).toBeLessThanOrEqual(3);
      expect(sight.sudden).toBe(true);
      // There again: hidden half a second later.
      world.setBoxEnabled(wall, true);
      world.commit();
      expect(stand(sight, world, eye, HIDDEN_AFTER - 1)).toBe(true);
      expect(stand(sight, world, eye, 1)).toBe(false);
    }
  });

  it("from below its level its top can't be seen; with the head under its water, or in a wall, it counts as seen", () => {
    const open = new PhysicsWorld([box([-60, -9, -60], [60, -8, 60])]);
    worlds.push(open);
    expect(stand(new WaterSight(), open, { x: 0, y: -1, z: 0 }, 60)).toBe(false);
    expect(stand(new WaterSight(), open, { x: 0, y: -1, z: 20 }, 60)).toBe(true);
    const world = hall();
    expect(stand(new WaterSight(), world, { x: -4, y: 1.7, z: 10 }, 60)).toBe(true);
  });

  it("a lake's dry ground is not its water: only the wet part of its bounds is asked for", () => {
    // The west half of these bounds lies open and dry, the east half behind a long wall is wet.
    const world = new PhysicsWorld([box([-60, -1, -60], [60, 0, 60]), box([0, 0, 5], [0.4, 6, 60]), box([0, 0, 5], [60, 6, 5.4])]);
    worlds.push(world);
    const lake = { ...POOL, x0: -20, x1: 20, z1: 40 };
    const eye = { x: -10, y: 1.7, z: 0 };
    expect(stand(new WaterSight(), world, eye, 120, NORTH, { ...lake, wet: (x) => x > 1 })).toBe(false);
    expect(stand(new WaterSight(), world, eye, 120, NORTH, { ...lake, wet: (x) => x < -1 })).toBe(true);
  });

  it('a sea is one sheet under the whole land: it is asked for where it lies open, so a window on it is met within a few frames', () => {
    // Land 1 m over the sea as far as z 30, a house on it, one window looking out to the open water.
    const window = box([-0.5, 2, 9.8], [0.5, 3, 10.2]);
    const house = [box([-6, 1, 9.8], [-0.5, 4, 10.2]), box([0.5, 1, 9.8], [6, 4, 10.2]), box([-0.5, 1, 9.8], [0.5, 2, 10.2]), box([-0.5, 3, 9.8], [0.5, 4, 10.2]), box([-6, 1, -2.2], [6, 4, -1.8]), box([-6.2, 1, -2], [-5.8, 4, 10]), box([5.8, 1, -2], [6.2, 4, 10]), box([-6, 4, -2], [6, 4.3, 10])];
    const world = new PhysicsWorld([box([-150, -1, -150], [150, 1, 30]), box([-150, -9, 30], [150, -8, 150]), ...house, window]);
    worlds.push(world);
    const sea: WaterSheet = { x0: -150, x1: 150, z0: -150, z1: 150, y: 0, land: (_x, z) => z < 30 };
    const eye = { x: 0, y: 2.7, z: 5 };
    const shut = wallAt(world, 0, 2.5, 10);
    const sight = new WaterSight();
    let frames = 0;
    for (let round = 0; round < 12; round++) {
      expect(stand(sight, world, eye, HIDDEN_AFTER + 3 * round, NORTH, sea)).toBe(false);
      world.setBoxEnabled(shut, false);
      world.commit();
      while (!sight.look(drawn(world), eye, sea, NORTH)) frames++;
      world.setBoxEnabled(shut, true);
      world.commit();
      stand(sight, world, eye, HIDDEN_AFTER, NORTH, sea);
    }
    expect(frames / 12).toBeLessThan(5);
  });

  it("over a wall's top the water's far rim shows first: a slit that shows only that is met within a few frames", () => {
    // A cabin 7 m over the sea; in the wall before the eye a slit 3 m wide and 7 cm high, just under the height of the horizon.
    const slit = box([-1.5, 7.1, 3], [1.5, 7.17, 3.3]);
    const front = [box([-12, 5.7, 3], [-1.5, 9, 3.3]), box([1.5, 5.7, 3], [12, 9, 3.3]), box([-1.5, 5.7, 3], [1.5, 7.1, 3.3]), box([-1.5, 7.17, 3], [1.5, 9, 3.3])];
    const world = new PhysicsWorld([box([-12.3, -3, -12.3], [12.3, 5.7, 3.3]), ...front, slit, box([-12.3, 5.7, -12], [-12, 9, 3]), box([12, 5.7, -12], [12.3, 9, 3]), box([-12, 5.7, -12.3], [12, 9, -12]), box([-12.3, 9, -12.3], [12.3, 9.3, 3.3])]);
    worlds.push(world);
    const sea: WaterSheet = { x0: -160, x1: 160, z0: -160, z1: 160, y: -1.5 };
    const eye = { x: 0, y: 5.7 + 1.62, z: 0 };
    const shut = wallAt(world, 0, 7.13, 3.1);
    const sight = new WaterSight();
    let frames = 0;
    for (let round = 0; round < 12; round++) {
      expect(stand(sight, world, eye, HIDDEN_AFTER + 3 * round, NORTH, sea)).toBe(false);
      world.setBoxEnabled(shut, false);
      world.commit();
      while (!sight.look(drawn(world), eye, sea, NORTH)) frames++;
      world.setBoxEnabled(shut, true);
      world.commit();
      stand(sight, world, eye, HIDDEN_AFTER, NORTH, sea);
    }
    expect(frames / 12).toBeLessThan(4);
  });

  it('water in a room under the ground has land over all of it, and is seen all the same', () => {
    const under = { ...POOL, land: () => true };
    const world = hall({ doorway: true });
    const sight = new WaterSight();
    expect(stand(sight, world, { x: -20, y: 1.7, z: 4 }, 60, NORTH, under)).toBe(false);
    for (let x = -20; x <= 0; x += 0.12) {
      const eye = { x, y: 1.7, z: 4 };
      const seen = sight.look(drawn(world), eye, under, NORTH);
      if (plain(world, eye)) expect(seen, `at ${x.toFixed(2)}`).toBe(true);
    }
    expect(stand(sight, world, { x: 0, y: 1.7, z: 4 }, 300, NORTH, under)).toBe(true);
  });

  it('asks a few rays a frame: two once it is seen, never more than 32, fewest where the water would stand small', () => {
    let rays = 0;
    const count = (w: PhysicsWorld): SightWorld => ({ lineOfSight: (a, b) => (rays++, drawn(w).lineOfSight(a, b)), raycastWorld: (a, b, c) => w.raycastWorld(a, b, c) });
    const most = (w: PhysicsWorld, eye: Vec3, skip: number) => {
      const sight = new WaterSight();
      stand(sight, w, eye, skip);
      let top = 0;
      for (let k = 0; k < 300; k++) {
        rays = 0;
        sight.look(count(w), eye, POOL, NORTH);
        top = Math.max(top, rays);
      }
      return top;
    };
    const open = hall({ doorway: true });
    expect(most(open, { x: 0, y: 1.7, z: 4 }, 30)).toBeLessThanOrEqual(8);
    expect(most(hall(), { x: 0, y: 1.7, z: 9 }, 60)).toBeLessThanOrEqual(32);
    expect(most(hall(), { x: 0, y: 1.7, z: -50 }, 60)).toBe(4);
  });

  it('somewhere else all at once (a new life, a portal, another to watch): seen until shown otherwise again', () => {
    const world = hall();
    const sight = new WaterSight();
    expect(stand(sight, world, { x: -4, y: 1.7, z: 0 }, 60)).toBe(false);
    expect(stand(sight, world, { x: 30, y: 1.7, z: 0 }, 1)).toBe(true);
    expect(stand(sight, world, { x: 30, y: 1.7, z: 0 }, 60)).toBe(false);
  });
});

/** High's water in that hall, seen by one camera (a second one beside it); `world` as GameSession gives it. */
function pool(physics: PhysicsWorld | null) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const cam = new FreeCamera('camera', new Vector3(0, 1.7, 0), scene);
  const two = new FreeCamera('camera2', new Vector3(0, 1.7, -4), scene);
  scene.activeCamera = cam;
  const water = new WaterVisuals(scene, 'high');
  let rays = 0;
  water.world = physics;
  const own = water as unknown as { walls: SightWorld | null };
  const { walls } = own;
  if (walls) own.walls = { ...walls, lineOfSight: (a, b) => (rays++, walls.lineOfSight(a, b)) };
  const entity = { id: 'pool', kind: 'water', position: [0, -1.4, 20], size: [10, 1.53, 12], liquid: 'water' } as unknown as MapEntity;
  // (Its surface hangs from the entity's node, as ScenarioVisuals has it.)
  const surface = water.surface('pool', entity as WaterEntity, '#2e5a66');
  surface.mesh.position.fromArray(entity.position);
  const look = (x: number, y: number, z: number, tx: number, tz: number, frames = 1, cameras: Camera[] = [cam]) => {
    scene.activeCameras = cameras.length > 1 ? cameras : [];
    scene.activeCamera = cameras[0]!;
    water.setCameras(cameras);
    cam.position.set(x, y, z);
    cam.setTarget(new Vector3(tx, y, tz));
    two.setTarget(new Vector3(0, 1.7, 20));
    for (let k = 0; k < frames; k++) scene.render();
    return scene.customRenderTargets.find((t) => t.name === 'waterMirror')!.refreshRate;
  };
  const shown = () => (water as unknown as { mirrorShown: number }).mirrorShown;
  /** What the shader of a surface is told in this frame: how dark it reflects. */
  const dark = (material: unknown): number => {
    const told: Record<string, number> = {};
    const effect = new Proxy({}, { get: (_, k) => (name: string, v: number) => void (k === 'setFloat' && (told[name] = v)) });
const own = material as { getEffect?: unknown };
    const before = own.getEffect;
    own.getEffect = () => effect;
    (water as unknown as { bind(m: unknown): void }).bind(own);
    own.getEffect = before;
    return told.hidden!;
  };
  return { water, scene, look, shown, dark, two, cam, rays: () => rays };
}

describe("the mirror of High's water behind walls (WaterVisuals)", () => {
  it('is not drawn while walls hide the water, though it stands in the frame, and is where the doorway shows some of it', () => {
    const { look, shown } = pool(hall({ doorway: true }));
    const wait = HIDDEN_AFTER + MIRROR_EASE + 1;
    // Beside the hall, looking through its wall at the pool.
    expect(look(-20, 1.7, 0, 0, 20, wait)).toBe(0);
    expect(shown()).toBe(0);
    // Walking to the doorway, looking at the pool all the way: whole before any of it shows.
    const world = worlds[0]!;
    let before = 0;
    for (let x = -20; x <= 0; x += 0.09) {
      const drawn = look(x, 1.7, 4, 0, 20);
      if (plain(world, { x, y: 1.7, z: 4 })) expect([drawn, shown()], `at ${x.toFixed(2)}`).toEqual([1, 1]);
      else if (!drawn) before++;
    }
    expect(before).toBeGreaterThan(100);
    // Turned round in the doorway: not in the frame, not drawn, as ever. Back again: drawn in that same frame.
    expect(look(0, 1.7, 4, 0, -20)).toBe(0);
    expect(look(0, 1.7, 4, 0, -20, 90)).toBe(0);
    expect([look(0, 1.7, 4, 0, 20), shown()]).toEqual([1, 1]);
  });

  it('comes in over a few frames where a gap shows all at once, and goes the same way', () => {
    const world = hall();
    const wall = wallAt(world, 0, 1.7, 10);
    const { look, shown } = pool(world);
    expect(look(0, 1.7, 4, 0, 20, HIDDEN_AFTER + MIRROR_EASE + 1)).toBe(0);
    world.setBoxEnabled(wall, false);
    world.commit();
    const came: number[] = [];
    for (let k = 0; k < MIRROR_EASE + 4; k++) {
      const drawn = look(0, 1.7, 4, 0, 20);
      came.push(shown());
      // (Whatever shows of it is this frame's.)
      if (shown() > 0) expect(drawn).toBe(1);
    }
    expect(came.at(-1)).toBe(1);
    for (let k = 1; k < came.length; k++) expect(came[k]! - came[k - 1]!).toBeGreaterThanOrEqual(0);
    world.setBoxEnabled(wall, true);
    world.commit();
    const went: number[] = [];
    for (let k = 0; k < HIDDEN_AFTER + MIRROR_EASE + 1; k++) {
      const drawn = look(0, 1.7, 4, 0, 20);
      went.push(shown());
      if (shown() > 0) expect(drawn).toBe(1);
    }
    expect(went.at(-1)).toBe(0);
    expect(Math.max(...went.slice(1).map((v, k) => went[k]! - v))).toBeLessThanOrEqual(1 / MIRROR_EASE + 1e-9);
  });

  it('reflects the dark while walls hide it (a hairline gap in a floor would show the bright sky), a lake out of reach the sky as ever', () => {
    const { water, look, shown, dark, scene } = pool(hall({ doorway: true }));
    const far = { id: 'lake', kind: 'water', position: [0, -1.4, 400], size: [12, 1.53, 12], liquid: 'water' } as unknown as MapEntity;
    const lake = water.surface('lake', far as WaterEntity, '#2e5a66').mesh;
    lake.position.fromArray(far.position!);
    const own = scene.meshes.find((m) => m !== lake && m.material?.name.startsWith('liquid_'))!;
    look(-20, 1.7, 0, 0, 20, HIDDEN_AFTER + MIRROR_EASE + 1);
    expect([shown(), dark(own.material), dark(lake.material)]).toEqual([0, 1, 0]);
    // In the doorway the pool has its mirror and nothing is darkened; gone out of the pool's reach neither.
    look(0, 1.7, 4, 0, 20, 2);
    expect([dark(own.material), dark(lake.material)]).toEqual([0, 0]);
    look(-20, 1.7, 0, 0, 20, HIDDEN_AFTER + MIRROR_EASE + 1);
    look(0, 1.7, -300, 0, 20);
    expect([dark(own.material), dark(lake.material)]).toEqual([0, 0]);
  });

  it('is drawn as before where there is no collision world to ask (MapMaker, the menu)', () => {
    const { look, shown } = pool(null);
    expect(look(-20, 1.7, 0, 0, 20, 120)).toBe(1);
    expect(shown()).toBe(1);
  });

  it('two views ask no rays; back to one, it is drawn at once and hidden again when the walls have been asked', () => {
    const { look, rays, cam, two } = pool(hall());
    expect(look(0, 1.7, 0, 0, 20, 60)).toBe(0);
    const asked = rays();
    expect(asked).toBeGreaterThan(0);
    expect(look(0, 1.7, 0, 0, 20, 30, [cam, two])).toBe(0);
    expect(rays()).toBe(asked);
    expect(look(0, 1.7, 0, 0, 20)).toBe(1);
    expect(look(0, 1.7, 0, 0, 20, 60)).toBe(0);
  });

  it('is drawn by the warm-up though walls hide it: its programs are built then', () => {
    const { water, look } = pool(hall());
    expect(look(0, 1.7, 0, 0, 20, 60)).toBe(0);
    const end = water.warmDraw();
    expect(look(0, 1.7, 0, 0, 20)).toBe(1);
    end();
    expect(look(0, 1.7, 0, 0, 20, 60)).toBe(0);
  });
});
