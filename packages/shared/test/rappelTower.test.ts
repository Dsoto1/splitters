/**
 * The Rappelling Tower (setpiece.rappel_tower): a wedge of boards one climbs inside and leaves down its red front. Bots
 * and all three body sizes get up to the deck and down again by the stairs, in every turn and mirror; whoever walks over
 * the edge comes down the wall unhurt where falls hurt, whoever runs over it pays; and MapMaker's `seat` step sets its
 * height (it has no tile that would stay behind).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES, BUTTON_SPRINT, MapActions, PhysicsWorld, TICK_RATE, blockBoxes, buildMapGeometry, builtInSetPieces, emptyInput, initPhysics, loadMap, mapTerrainMesh, navLinks, newMapDocument, newTerrain,
  serializeMap, stepMovement, type MapDocument, type MoveState, type Rotation,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

const ID = 'setpiece.rappel_tower';
const def = builtInSetPieces().pieces.get(ID)!;
type P3 = [number, number, number];

/** A map with one tower on flat ground; `at` takes a place in the piece's own metres into the map. */
function withTower(rotation: Rotation, mirror: boolean): { map: MapDocument; at: (p: P3) => { x: number; y: number; z: number } } {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -8, y: -8, z: 0, rotation: 0 }], [[-64, 0, -64]]);
  const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'tower', piece: ID, x: 0, y: 0, z: 0, rotation, mirror }], terrain: newTerrain(160, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.find((i) => i.severity === 'error')?.message);
  const at = ([x, y, z]: P3): { x: number; y: number; z: number } => {
    let [a, b] = [mirror ? -x : x, z];
    for (let i = 0; i < rotation; i++) [a, b] = [b, -a];
    return { x: a, y, z: b };
  };
  return { map: r.map, at };
}

describe('the Rappelling Tower', () => {
  beforeAll(async () => {
    await initPhysics();
    await initNavigation();
  });

  it('is our own blocks alone: no prop, no light, no tile, at most 60', () => {
    expect(def.parts.every((p) => p.kind === 'block')).toBe(true);
    expect(def.parts.length).toBeLessThanOrEqual(60);
  });

  it('lets bots and every body size up to the deck and down again, in every turn and mirror', { timeout: 120_000 }, () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      for (const mirror of [false, true]) {
        const { map, at } = withTower(rotation, mirror);
        const boxes = [...buildMapGeometry(map), ...blockBoxes(map, true)];
        const world = new PhysicsWorld(boxes, mapTerrainMesh(map));
        const nav = NavWorld.build(boxes, mapTerrainMesh(map), navLinks(map.entities, world))!;
        const door = at([-6, 0.1, 1.9]);
        const deck = at([-1.2, 8.9, 4.4]);
        for (const size of ['small', 'standard', 'large'] as const) {
          const scale = BODY_SIZES[size].scale;
          for (const [from, to] of [[door, deck], [deck, door]] as const) {
            const path = nav.findPath(from, to, 0, false, 0, false, scale > 1.1);
            const end = path?.at(-1);
            const name = `${size}, turn ${rotation}${mirror ? ', mirrored' : ''}, ${from === door ? 'up' : 'down'}`;
            expect(end && Math.hypot(end.x - to.x, end.y - to.y, end.z - to.z), name).toBeLessThan(1.6);
            const body = world.createPlayerCollider();
            let s: MoveState = { pos: { x: path![0]!.x, y: path![0]!.y + 0.1, z: path![0]!.z }, velY: 0, grounded: true };
            let i = 1;
            for (let k = 0; k < 15 * TICK_RATE && i < path!.length; k++) {
              const dx = path![i]!.x - s.pos.x;
              const dz = path![i]!.z - s.pos.z;
              if (Math.hypot(dx, dz) < 0.25) i++;
              else s = stepMovement(world, body, s, { ...emptyInput(k), forward: 1, yaw: Math.atan2(dx, dz) }, 1, undefined, 1, { scale });
            }
            expect(i, name).toBe(path!.length);
            expect(Math.abs(s.pos.y - to.y), name).toBeLessThan(0.6);
          }
        }
      }
    }
  });

  it('is a way down: walking over the edge one runs down the wall, sprinting over it one falls free', () => {
    const { map } = withTower(0, false);
    const world = new PhysicsWorld([...buildMapGeometry(map), ...blockBoxes(map, true)], mapTerrainMesh(map));
    for (const [buttons, least, most] of [[0, 20, 60], [BUTTON_SPRINT, 0, 5]] as const) {
      const body = world.createPlayerCollider();
      let s: MoveState = { pos: { x: -1.2, y: 8.9, z: 4.4 }, velY: 0, grounded: true };
      let onWall = 0;
      let k = 0;
      for (; k < 4 * TICK_RATE && s.pos.y > 0.6; k++) {
        s = stepMovement(world, body, s, { ...emptyInput(k), forward: 1, yaw: 0, buttons }, 1);
        if (s.grounded && s.pos.y < 8.5 && s.pos.y > 0.7) onWall++;
      }
      expect(k).toBeLessThan(2 * TICK_RATE);
      expect(onWall).toBeGreaterThanOrEqual(least);
      expect(onWall).toBeLessThanOrEqual(most);
    }
  });

  it('takes a height of its own in MapMaker\'s steps (a piece without a tile rises whole)', () => {
    const m = new MapActions({ ...newMapDocument('Seat'), terrain: newTerrain(160, 2) });
    m.step({ op: 'place', pick: `setpiece:${ID}`, x: 4, y: 4, z: 0 });
    expect(m.step({ op: 'seat', find: { piece: ID, at: [4, 4, 0] }, at: 'free', y: -1.1 })).toContain('free at -1.1 m');
    // One with tiles that is no building still says no: its tiles would stay on their level.
    const tiled = [...builtInSetPieces().pieces.values()].find((d) => !d.building && d.parts.some((p) => p.kind === 'tile'))!;
    m.step({ op: 'place', pick: `setpiece:${tiled.id}`, x: -8, y: -8, z: 0 });
    expect(() => m.step({ op: 'seat', find: { piece: tiled.id, at: [-8, -8, 0] }, at: 'free', y: -1 })).toThrow('Not a building');
  });
});
