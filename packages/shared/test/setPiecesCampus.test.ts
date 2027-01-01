// The campus family (content/setpieces/campus.json; docs/map-briefs/st_johns, steps 7-10: DeVarne's offices, Lantern
// Hall's library, the chapel, the gym and the pool), built ahead of the halls that will use them. Each piece is walked in
// every turn (and mirror, where it may be mirrored) and with each choice of its options: bots path along its halls and
// aisles, into its rooms, up the chapel's spiral stairs to the gallery, round the pool's deck; a player climbs a spiral
// stair; shut rooms stay shut. Then what each is made of and costs (St. Jasper's is near its 4,096 entities). What every
// piece shares (ports, turns, packs, the z-fight audit) is setPieceExpand.test.ts and setPiecePlay.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  PLAYER,
  PhysicsWorld,
  TICK_RATE,
  blockBoxes,
  boxBounds,
  buildFacades,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coplanarOverlaps,
  emptyInput,
  getProp,
  initPhysics,
  loadMap,
  mapLadders,
  mapLiquids,
  mapTerrainMesh,
  mirrorWidth,
  navLinks,
  newTerrain,
  propBoxes,
  rotateXZ,
  serializeMap,
  setPieceParts,
  stepMovement,
  visibleFaces,
  type MapDocument,
  type MoveState,
  type Rotation,
  type SetPiecePlacement,
  type Vec3,
} from '../src/index.ts';
import { NavWorld, buildMapNav, initNavigation } from '../src/match.ts';
import { doubled } from './drawnFaces.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const library = builtInSetPieces();
const ROTATIONS = [0, 1, 2, 3] as Rotation[];
type P3 = [number, number, number];

function mapOf(placements: SetPiecePlacement[]): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: placements, terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const withPiece = (piece: string, rotation: Rotation, mirror = false, options?: Record<string, string>): MapDocument => mapOf([{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) }]);

/** A point of the piece's own frame where the placement puts it. */
function place(p: Vec3, rotation: Rotation, mirror: boolean, W: number): Vec3 {
  const x = mirror ? W * 8 - p.x : p.x;
  const [rx, rz] = rotateXZ(x, p.z, rotation);
  return { x: rx, y: p.y, z: rz };
}
/** The bots' floor as a match builds it (sim/mapNav.ts): the furniture that can break stands in the way too. `shift` lays its grid elsewhere, as on a larger map. */
function navOf(map: MapDocument, shift = 0): NavWorld {
  const solid = [...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)];
  const physics = new PhysicsWorld(solid, mapTerrainMesh(map));
  if (!shift) return NavWorld.build(solid, mapTerrainMesh(map), navLinks(map.entities, physics));
  const [x, z] = [Math.min(...solid.map((b) => b.min[0])), Math.min(...solid.map((b) => b.min[2]))];
  return NavWorld.build([...solid, { ...solid[0]!, min: [x - shift, 0, z - shift], max: [x + 0.1, 0.1, z + 0.1] }], mapTerrainMesh(map), navLinks(map.entities, physics));
}
/** How far a bot's path from a to b ends from b (Infinity: no path). */
function miss(nav: NavWorld, a: Vec3, b: Vec3): number {
  const path = nav.findPath(a, b);
  return path ? Math.hypot(path.at(-1)!.x - b.x, path.at(-1)!.y - b.y, path.at(-1)!.z - b.z) : Infinity;
}
const v = ([x, y, z]: P3): Vec3 => ({ x, y, z });

/** One way of walking a piece: with these options, every point of each chain is reached from the one before; `shut` are not. */
interface Walk {
  options?: Record<string, string>;
  chains: P3[][];
  shut?: { from: P3; to: P3[] };
  /** A closed end: from `from` to `to` (just past it) only the long way round, outside (a path at least `min` m long). */
  closed?: { from: P3; to: P3; min: number };
}

const hall = (y = 0): P3[] => [[-7, y, 4], [0, y, 4], [7, y, 4]];
const WALKS: Record<string, Walk[]> = {
  // DeVarne (step 7): along the hall past the trophy case; into each office at its back door, past the desk and out.
  'setpiece.admin_bay': [
    ...['display', 'plain', 'reception'].map((hallChoice): Walk => ({
      options: { hall: hallChoice },
      chains: [hall(), [[0, 0, 4], [2.3, 0, 1.0], [2.2, 0, -2.6], [-0.2, 0, -2.8], [0, 0, 4]], [[0, 0, 4], [2.3, 0, 7.0], [2.2, 0, 10.6], [-0.2, 0, 10.8], [0, 0, 4]]],
    })),
    { options: { offices: 'shut' }, chains: [hall(), [[0, 0, 4], [2.3, 0, 1.0], [2.2, 0, -2.6], [0, 0, 4]]], shut: { from: [0, 0, 4], to: [[2.2, 0, 10.6]] } },
    // A closed east end: in from the west only; past the wall only by going round outside.
    { options: { end: 'east', hall: 'plain' }, chains: [[[-3, 0, 4], [1.5, 0, 4]]], closed: { from: [0, 0, 4], to: [6, 0, 4], min: 30 } },
    // A basement's bay: solid outer walls, the same walks.
    { options: { walls: 'solid' }, chains: [hall(), [[0, 0, 4], [2.3, 0, 1.0], [2.2, 0, -2.6], [-0.2, 0, -2.8], [0, 0, 4]]] },
    // Plain walls (as first built): the same walks.
    { options: { fit: 'plain' }, chains: [hall(), [[0, 0, 4], [2.3, 0, 1.0], [2.2, 0, -2.6], [-0.2, 0, -2.8], [0, 0, 4]], [[0, 0, 4], [2.3, 0, 7.0], [2.2, 0, 10.6], [-0.2, 0, 10.8], [0, 0, 4]]] },
    // Office fronts with a plain hall (its pictures on the north wall) and the north office shut: past the half-glazed door.
    { options: { hall: 'plain', offices: 'shut' }, chains: [hall(), [[0, 0, 4], [2.3, 0, 1.0], [2.2, 0, -2.6], [0, 0, 4]]], shut: { from: [0, 0, 4], to: [[2.2, 0, 10.6]] } },
  ],
  // DeVarne's reception (step 7b): along the hall over the crest; in at the south arch past the desk; the north office.
  'setpiece.admin_entry_bay': [
    { chains: [hall(), [[0, 0, -7], [0, 0, -1], [0, 0, 4]], [[0, 0, 4], [2.3, 0, 7.0], [2.2, 0, 10.6], [-0.2, 0, 10.8], [0, 0, 4]], [[0, 0, 4], [-2.4, 0, -1.5]]] },
    { options: { offices: 'shut' }, chains: [hall(), [[0, 0, -7], [0, 0, 4]]], shut: { from: [0, 0, 4], to: [[2.2, 0, 10.6]] } },
  ],
  // Lantern Hall (step 8): along the reading room between the tables; in at the south door's arch; a closed end.
  'setpiece.library_bay': [
    { chains: [hall(), [[0, 0, 4], [-2.6, 0, -1.8], [2.6, 0, 9.8], [0, 0, 4]]] },
    { options: { door: 'south' }, chains: [hall(), [[0, 0, -7], [0, 0, -1.5], [0, 0, 4]]] },
    { options: { end: 'east' }, chains: [[[-7, 0, 4], [2.5, 0, 4]]], closed: { from: [0, 0, 4], to: [6, 0, 4], min: 20 } },
  ],
  // In at the porch's south door, through it and out of its north door.
  'setpiece.library_porch': [{ chains: [[[0, 0, -7], [0, 0, -1.5], [0, 0, 1.5], [0, 0, 7]]] }],
  // The two-storey library (step 8b). A bay: along the ground storey past the globe, along the upper storey down the
  // runner; in under its arch, through the porch and its door, where it has one.
  'setpiece.library_bay_2': [
    { chains: [[[-7, 0, 6.5], [7, 0, 6.5]], [[-3, 4, 4], [3, 4, 4]]] },
    { options: { door: 'south' }, chains: [[[0, 0, -7], [0, 0, -2], [0, 0, 1.5], [3, 0, 6.5]]] },
    { options: { door: 'north' }, chains: [[[0, 0, 15], [0, 0, 10], [0, 0, 6.5], [3, 0, 6.5]]] },
  ],
  // The end bay: in from the hall, up the spiral stair from its door to the floor above, along the upper storey; down again.
  'setpiece.library_end_bay_2': [
    { chains: [[[7, 0, 7], [-1, 0, 7], [0, 0, 4.5], [0, 4, 4.5], [3.5, 4, 4.5], [0, 4, 4.5], [0, 0, 4.5]]] },
    // Rounded corners (the Lantern Hall pass): the same stair (its drum against the corner now), and between the tall
    // cases in the north cell on both storeys.
    { options: { plan: 'rounded' }, chains: [[[7, 0, 7], [-1, 0, 7], [0, 0, 4.5], [0, 4, 4.5], [3.5, 4, 4.5], [0, 4, 4.5], [0, 0, 4.5]], [[7, 0, 7], [0, 0, 10.5]], [[3.5, 4, 4.5], [0, 4, 10.5]]] },
  ],
  // The faceted end: up the hall's bay to the stair's door, round the drum both ways, up the stair and back down the
  // runner; in at the bay's door where it has one.
  'setpiece.library_faceted_end': [
    { chains: [[[4, 0, -7], [4, 0, 2.5], [-1.2, 0, 6.2], [4, 0, 2.5], [9.2, 0, 6.2]], [[4, 0, 3.5], [4, 4, 3.5], [4, 4, -3], [4, 4, 3.5], [4, 0, 3.5]]] },
    { options: { door: 'east' }, chains: [[[15, 0, 0], [10, 0, 0], [6.5, 0, 0], [4, 0, 2.5]]] },
    { options: { door: 'west' }, chains: [[[-7, 0, 0], [-2, 0, 0], [1.5, 0, 0], [4, 0, 2.5]]] },
    // Rounded corners (the Lantern Hall pass): up the bay into the end among its cases, along the upper storey from
    // the bay into the end; in at the arch either side; onto the window bench's seat, either side.
    { options: { plan: 'rounded' }, chains: [[[4, 0, -7], [4, 0, 2.5], [4, 0, 7], [1, 0, 9.5], [4, 0, 7], [7, 0, 9.5]], [[4, 4, -3], [4, 4, 3.5], [4, 4, 8]]] },
    { options: { plan: 'rounded', door: 'east', bench: 'east' }, chains: [[[15, 0, 0], [10, 0, 0], [6.5, 0, 0], [4, 0, 2.5]], [[4, 4, 0], [10.9, 5, -3], [10.9, 5, 3]]] },
    { options: { plan: 'rounded', door: 'west', bench: 'west' }, chains: [[[-7, 0, 0], [-2, 0, 0], [1.5, 0, 0], [4, 0, 2.5]], [[4, 4, 0], [-2.9, 5, -3], [-2.9, 5, 3]]] },
  ],
  // Up the wing's steps and in at its door under the gable.
  'setpiece.gable_wing': [{ chains: [[[-0.5, 0, 7], [-0.5, 0.6, -1]]] }],
  // The annex (the Lantern Hall pass): up its steps, in at its door, down inside and out through its back.
  'setpiece.gable_annex': [{ chains: [[[4, 0, 7], [4, 0.6, -0.5], [4, 0, -6]]] }],
  // The chapel (step 9): the centre aisle between the pews and both side aisles behind the arcades.
  'setpiece.chapel_bay': ['blue', 'amber'].map((glass): Walk => ({ options: { glass }, chains: [hall(), [[-7, 0, -2.45], [0, 0, -2.45], [7, 0, -2.45]], [[-7, 0, 10.45], [0, 0, 10.45], [7, 0, 10.45]]] })),
  // From the nave up the steps to the altar; along each aisle through its end door: the sacristy and out of the back
  // door, the vestry by the organ and out of the north door.
  'setpiece.chapel_chancel': [
    {
      chains: [
        [[-7, 0, 4], [-1.5, 0.5, 4], [1.5, 0.5, 2.2]],
        [[-7, 0, -2.45], [-2.0, 0, -2.6], [0.5, 0, -1.6], [0, 0, -7]],
        [[-7, 0, 10.45], [-2.0, 0, 10.6], [0, 0, 9.4], [0, 0, 15]],
      ],
    },
  ],
  // In at the red doors along the passage to the nave; into each spiral stair and up it to the gallery; down again.
  'setpiece.chapel_narthex': [
    {
      chains: [
        [[-7, 0, 4], [0, 0, 4], [7, 0, 4]],
        [[0, 0, 4], [0, 0, 1.2], [0, 4, 4], [2.5, 4, 4]],
        [[0, 0, 4], [0, 0, 6.8], [0, 4, 4]],
        [[2.5, 4, 4], [0, 0, 6.8], [0, 0, 4]],
      ],
    },
  ],
  // The wide narthex (the owner: in left and right round each side): in at the red doors into the hall; out round each
  // end of the screen; up each spiral stair to the gallery; no straight way east.
  'setpiece.chapel_narthex_wide': [
    {
      chains: [
        [[-7, 0, 12], [0, 0, 12], [1.5, 0, 5.3], [7, 0, 5.2]],
        [[0, 0, 12], [1.5, 0, 18.7], [7, 0, 18.8]],
        [[0, 0, 12], [0, 0, 1.2], [0, 4, 8], [1.5, 4, 12]],
        [[0, 0, 12], [0, 0, 22.8], [0, 4, 16], [1.5, 4, 12]],
      ],
      closed: { from: [0, 0, 12], to: [6, 0, 12], min: 12 },
    },
  ],
  // The west front (St. Jasper's step 9, photo 9): from the forecourt in under the porch's arch to the door it stands
  // on; across the forecourt in front of it, between the turrets.
  // The lean-to aisle (step 9): along its covered walk end to end; in between the piers.
  'setpiece.chapel_aisle': [{ chains: [[[-7, 0, 2.2], [0, 0, 2.2], [7, 0, 2.2]], [[-1.9, 0, -5], [-1.9, 0, 2.2]]] }],
  'setpiece.chapel_west_front': [{ chains: [[[-7, 0, 4], [0, 0, 4], [3.0, 0, 4]], [[-2, 0, -1], [-2, 0, 9]]] }],
  // The great chapel, five cells across: down the middle between the pews, along both aisles, from the nave into each.
  'setpiece.chapel_great_bay': [
    { chains: [[[-7, 0, 16], [0, 0, 16], [7, 0, 16]], [[-7, 0, 0.8], [0, 0, 0.8], [7, 0, 0.8]], [[-7, 0, 31.2], [0, 0, 31.2], [7, 0, 31.2]], [[0, 0, 16], [-0.7, 0, 0.8]], [[0, 0, 16], [-0.7, 0, 31.2]]] },
    // Its west end: in under the gallery and on by the arch either side of the screen, never straight; along the gallery.
    {
      options: { inside: 'gallery', south: 'west_end', north: 'west_end' },
      chains: [[[-7, 0, 16], [0, 0, 16], [7, 0, 24]], [[0, 0, 16], [7, 0, 8]], [[-3, 4, 9], [0, 4, 16], [-3, 4, 23]]],
      closed: { from: [0, 0, 16], to: [6.5, 0, 16], min: 11 },
    },
    // The same end with its middle aisle open (owner, 2026-12-26): straight through under the gallery, both arches as before.
    {
      options: { inside: 'gallery', south: 'west_end', north: 'west_end', screen: 'aisle' },
      chains: [[[-7, 0, 16], [0, 0, 16], [7, 0, 16]], [[0, 0, 16], [7, 0, 24]], [[0, 0, 16], [7, 0, 8]], [[-3, 4, 9], [0, 4, 16], [-3, 4, 23]]],
    },
    // An aisle closed at the west: into it from the nave only.
    { options: { south: 'west_end' }, chains: [[[0, 0, 16], [-0.7, 0, 0.8], [7, 0, 0.8]]], closed: { from: [-2, 0, 0.8], to: [-7, 0, 0.8], min: 10 } },
    // The altar's end: up onto the raised floor; from there into both flat-roofed ends; out of the south one's door, on
    // east through the north one's.
    { options: { inside: 'altar', south: 'side_door', north: 'east_door' }, chains: [[[-7, 0, 16], [1, 0.4, 16], [0, 0, 0], [0, 0, -7]], [[1, 0.4, 16], [0, 0, 32], [7, 0, 32]], [[-7, 0, 0.8], [0, 0, 0]]] },
    { options: { inside: 'clear', south: 'east_door', north: 'side_door' }, chains: [[[-7, 0, 16], [7, 0, 16]], [[0, 0, 16], [0, 0, 0], [7, 0, 0]], [[0, 0, 16], [0, 0, 32], [0, 0, 39]]] },
    // The same end with a window where the door was, under a tiled lean-to: no way out through the long side, only round.
    {
      options: { inside: 'altar', south: 'side_window', north: 'east_door', ends: 'lean_to', rose: 'framed' },
      chains: [[[-7, 0, 16], [1, 0.4, 16], [0, 0, 0]], [[1, 0.4, 16], [0, 0, 32], [7, 0, 32]], [[-7, 0, 0.8], [0, 0, 0]]],
      closed: { from: [0, 0, 0], to: [0, 0, -7], min: 12 },
    },
    { options: { inside: 'altar', south: 'east_door', north: 'side_window', ends: 'lean_to' }, chains: [[[1, 0.4, 16], [0, 0, 32]]], closed: { from: [0, 0, 32], to: [0, 0, 39], min: 12 } },
  ],
  // The outer side of the range behind it: along the buttresses, onto the doorstep, round both rounded corners, and from
  // where the range stands into the two rooms behind them. With a stair coming up in one, that one keeps the rest of its floor.
  'setpiece.chapel_great_rear': [
    { chains: [[[1.5, 0, -20], [1.5, 0, 0], [1.5, 0, 20]], [[1.5, 0, 0], [-3.2, 0, 0]], [[1.5, 0, -20], [-7, 0, -23]], [[1.5, 0, 20], [-7, 0, 23]], [[-8, 0, -10.5], [-8, 0, -16], [-5.8, 0, -18]], [[-8, 0, 10.5], [-8, 0, 16], [-5.8, 0, 18]]] },
    { options: { stair: 'north' }, chains: [[[-8, 0, -10.5], [-8, 0, -16]], [[-10, 0, 10.5], [-10, 0, 17.8], [-6, 0, 17.5]]], closed: { from: [-10, 0, 14], to: [-6, 0, 14], min: 6 } },
    { options: { stair: 'south' }, chains: [[[-8, 0, 10.5], [-8, 0, 16]], [[-10, 0, -10.5], [-10, 0, -17.8], [-6, 0, -17.5]]] },
  ],
  // (Its roof and the end wall's piers have no way of their own: "a great chapel's rear" below stands it over its range.)
  'setpiece.chapel_great_rear_roof': [{ chains: [] }],
  // Its front: in under the porch and through the doorway into the entrance and on east; into each stair tower and up its
  // spiral stair to the landing over the way in, and down again.
  'setpiece.chapel_great_front': [
    {
      chains: [
        [[-7, 0, 8], [0.5, 0, 8], [7, 0, 8]],
        [[0.5, 0, 8], [0.3, 0, 2.3], [0.3, 4, 2.3], [1.5, 4, 8]],
        [[0.5, 0, 8], [0.3, 0, 13.7], [0.3, 4, 13.7], [1.5, 4, 8], [0.5, 0, 8]],
      ],
    },
  ],
  // A barracks hall's middle, three floors: in under the arch, through the entrance hall and on along the corridor both
  // ways; into the two front rooms. On every floor the washroom, the office and the cadets' rooms either side of it. Up the
  // straight stairs, one flight over the other; over the entrance each officer's home: living room, bedroom, kitchen.
  'setpiece.barracks_centre': [
    {
      chains: [
        [[4, 0, -15], [4, 0, -8.5], [4, 0, 4], [-3, 0, 4.6], [10, 0, 4]],
        [[4, 0, -8.5], [-2, 0, -9.5], [9.6, 0, -9.6]],
        ...[0, 4, 8].flatMap((y): P3[][] => [
          [[1, y, 4], [9.6, y, 1.2], [11, y, -1.2]],
          [[1, y, 4], [2.2, y, 7.2], [5.4, y, 10.6]],
          [[1, y, 4], [-2, y, 7.5], [10, y, 7.5]],
        ]),
        [[1, 0, 4], [4.8, 0, -2.4], [-3, 4, -2.4], [1, 4, 4], [4.8, 4, -2.4], [-3, 8, -2.4], [1, 8, 4], [1, 0, 4]],
        ...[4, 8].flatMap((y): P3[][] => [[[1, y, 4], [3.6, y, -6], [2.4, y, -11]], [[3.6, y, -6], [-1.6, y, -6.6]], [[3.6, y, -6], [9.4, y, -9.4], [11, y, -5]]]),
        [[2.4, 8, -11], [2.4, 8, -11.6]],
      ],
    },
    // Its offices with two doors: in at one, between desk and table to the windows, out at the other; the landings furnished.
    { options: { offices: 'double' }, chains: [0, 4, 8].flatMap((y): P3[][] => [[[1, y, 4], [2, y, 7.2], [4.25, y, 7.7], [4.25, y, 10.3], [6, y, 7.2], [6.2, y, 4]], [[1, y, 4], [5.3, y, 0.4], [9.6, y, 1.2]]]) },
    // A dormitory's floors: the hall straight on from end to end, four cadets' rooms along it over the duty office; past
    // the lounge beside the ground floor's stair, and up both flights as before.
    {
      options: { offices: 'duty', hall: 'open', landing: 'lounge' },
      chains: [
        ...[0, 4, 8].map((y): P3[] => [[-3, y, 4], [11, y, 4]]),
        ...[4, 8].flatMap((y): P3[][] => [-2, 2, 6, 10].map((x): P3[] => [[x, y, 4], [x, y, 7.5], [x + 0.2, y, 8.2]])),
        [[1, 0, 4], [2, 0, 7.2], [4.25, 0, 7.7], [6, 0, 7.2], [6.2, 0, 4]],
        [[-2.9, 0, 4], [-2.9, 0, 1.25], [0.4, 0, 1.4], [3.4, 0, 1.2], [4.8, 0, -2.4], [-3, 4, -2.4], [1, 4, 4], [4.8, 4, -2.4], [-3, 8, -2.4], [1, 8, 4]],
      ],
    },
  ],
  // The gym (step 10): across the court; up the bleachers; a closed end.
  'setpiece.gym_bay': [
    { chains: [hall().map(([x, y]): P3 => [x, y, 8]), [[0, 0, -2], [0, 0, 18]]] },
    { options: { bleachers: 'both' }, chains: [hall().map(([x, y]): P3 => [x, y, 8]), [[0, 0, 4], [0, 1.12, -3.0]], [[0, 0, 12], [0, 1.12, 19.0]]] },
    // Hoops hung over the side courts and the court painted: still clear underneath, along the walls.
    { options: { hoops: 'side', court: 'centre' }, chains: [hall().map(([x, y]): P3 => [x, y, 8]), [[-7, 0, -1], [7, 0, -1]], [[-7, 0, 17], [7, 0, 17]]] },
    { options: { bleachers: 'south' }, chains: [[[0, 0, 4], [0, 1.12, -3.0]]] },
    { options: { bleachers: 'north' }, chains: [[[0, 0, 12], [0, 1.12, 19.0]]] },
    { options: { end: 'east' }, chains: [[[-7, 0, 8], [1.5, 0, 8]]], closed: { from: [0, 0, 8], to: [6, 0, 8], min: 30 } },
  ],
  // In at the wide door across the hall; up a ladder to the balcony and along it.
  'setpiece.gym_entrance': [
    { chains: [[[-7, 0, 8], [0, 0, 8], [7, 0, 8]], [[0, 0, -2.2], [-2.0, 4, -1.5], [-2.0, 4, 17.5]]] },
    // Two small doorways more in the end wall, and the balcony as ever; then out by the open one of the two side doors too.
    { options: { doors: 'lockers' }, chains: [[[7, 0, 0], [-7, 0, 0], [-7, 0, 16], [7, 0, 16]], [[0, 0, -2.2], [-2.0, 4, -1.5], [-2.0, 4, 17.5]]] },
    { options: { doors: 'lockers_side' }, chains: [[[7, 0, 0], [-7, 0, 0], [-7, 0, 16], [7, 0, 16]], [[0, 0, 8], [1.75, 0, 17.6], [1.75, 0, 22.5]], [[0, 0, -2.2], [-2.0, 4, -1.5], [-2.0, 4, 17.5]]] },
  ],
  // The pool: in at the south door onto the landing, up the steps onto the deck and round the pool on it.
  'setpiece.pool_hall': [
    { chains: [[[0, 0, -7], [0, 0, -2], [6.5, 1.5, -1.5], [-2.25, 1.5, 12], [4, 1.5, 26], [10.25, 1.5, 12], [6.5, 1.5, -1.5], [0, 0, -2]]] },
    // Set for matches (step 14): round the deck past the starting blocks, the lifeguard chair and under the diving board.
    { options: { fit: 'matches' }, chains: [[[0, 0, -7], [0, 0, -2], [6.5, 1.5, -1.5], [-2.25, 1.5, 12], [4, 1.5, 26], [10.25, 1.5, 12], [6.5, 1.5, -1.5], [0, 0, -2]]] },
    // From a locker wing (west): the deck round the pool, full width at the south end; no way in from the south.
    { options: { entry: 'west', fit: 'matches' }, chains: [[[-2.5, 1.5, 12], [1.5, 1.5, -2], [6.5, 1.5, -1.5], [4, 1.5, 26], [10.25, 1.5, 12]]], shut: { from: [0, 0, -7], to: [[1.5, 1.5, -2]] } },
    // From the street, beside a locker wing: over the landing up the five steps and round the deck, behind the diving
    // board too; from the landing up the ramp along two walls; onto the landing from the locker room's side.
    ...['plain', 'matches'].map((fit): Walk => ({
      options: { entry: 'street', fit },
      chains: [
        [[0, 0, -7], [0, 0.25, -2.7], [0, 1.5, 1.3], [6.5, 1.5, 0.2], [10.25, 1.5, 12], [4, 1.5, 26], [-2, 1.5, 12], [0, 1.5, 1.3], [0, 0.25, -2.7]],
        [[0, 0.25, -2.7], [10.4, 1.09, -2.4], [10.4, 1.5, 4.6]],
        [[-3.4, 0.06, -2.4], [0, 0.25, -2.7]],
      ],
    })),
    // With a shallow end: the same round on the deck, behind the starting blocks at the deep end too; and down the wide
    // steps into the shallow water, on to the slope's foot, and back out.
    ...[{ entry: 'south', fit: 'plain' }, { entry: 'west', fit: 'matches' }, { entry: 'street', fit: 'matches' }].map((o): Walk => ({
      options: { ...o, depth: 'ends' },
      chains: [
        [[6.5, 1.5, 0.2], [10.25, 1.5, 12], [4, 1.5, 26], [-2, 1.5, 12]],
        [[4, 1.5, 26], [4, 0.7, 20.5], [4, 0, 11], [4, 0.7, 20.5], [4, 1.5, 26]],
      ],
    })),
  ],
  // The gym's front (step 14): in at the front doors down the hallway to the court; into the office and the weight
  // room off it; the washroom and the weight room from the court; up the stair to the mezzanine and along it.
  'setpiece.gym_front': [
    {
      chains: [
        [[-7, 0, 8], [-3.0, 0, 8], [0, 0, 8], [7, 0, 8]],
        [[0, 0, 8], [-1.8, 0, 6.2], [-2.0, 0, 4.3]],
        [[0, 0, 8], [1.2, 0, 9.8], [1.2, 0, 12.0], [-0.5, 0, 14.0]],
        [[7, 0, 0], [3.0, 0, 0], [2.0, 0, -2.5]],
        [[7, 0, 16], [2.5, 0, 15.2]],
        [[1.2, 0, 11.5], [0, 0, 18.5], [-2.4, 0, 18.6], [-2.4, 3, 10.2], [0, 3, 15], [0, 3, 8], [2.2, 3, -1.5]],
      ],
    },
  ],
  // The locker wing (step 14), alone (its gym side a wall then): in at the south door through the boys' locker room
  // to the hall and up the steps to the deck's height; into the girls' locker room; to the toilet; in at
  // the stair's foot on the west and up to the gallery, along the walkway behind its bleachers.
  'setpiece.pool_locker_wing': [
    {
      chains: [
        [[0, 0, -7], [0, 0, -2], [-1.6, 0, 0], [0, 0, 3.0], [0, 0, 8], [3.7, 1.5, 8], [7, 0, 8]],
        [[0, 0, 8], [0, 0, 13], [-1.6, 0, 16]],
        [[0, 0, 2.5], [2.0, 0, 2.6]],
        [[0, 0, 13.0], [2.0, 0, 13.4]],
        [[-7, 0, 21], [-3, 0, 21], [0, 4, 19.3], [-2.5, 4, 15], [-2.5, 4, 8], [-2.5, 4, 0.5]],
      ],
    },
    // With small doors from the locker rooms (2026-12-24): the south one level, the north one up its steps, the hall up
    // the same steps at its end; to a shower each; nobody in from the south; the gallery as ever.
    {
      options: { ways: 'doors' },
      chains: [
        [[0, 0, 8], [3.7, 1, 7], [7, 0, 8]],
        [[0, 0, 8], [0, 0, 3.0], [1.6, 0, -2.3], [7, 0, -2.3]],
        [[0, 0, 8], [0, 0, 13], [3.7, 1, 13.7], [7, 0, 13.7]],
        [[1.6, 0, -2.3], [2.2, 0, 0.3]],
        // Bots stop where the showers' aisle begins, as they always have (1.9 m, they like more); every player gets in: "every body gets to both", below.
        [[0, 0, 13.0], [-1.6, 0, 16], [1.2, 0, 15.2]],
        [[-7, 0, 21], [-3, 0, 21], [0, 4, 19.3], [-2.5, 4, 15], [-2.5, 4, 8], [-2.5, 4, 0.5]],
      ],
      closed: { from: [0, 0, -5.5], to: [0, 0, -2.6], min: 10 },
    },
  ],
  // The stone portal (2026-12-24): over its step and through the arch; with its gable (2026-12-27) between the piers.
  'setpiece.stone_portal': [{ chains: [[[0, 0, -7], [0, 0.2, 3], [0, 0, 7]]] }, { options: { step: 'none' }, chains: [[[0, 0, -7], [0, 0, 3], [0, 0, 7]]] }, { options: { step: 'none', top: 'gable' }, chains: [[[0, 0, -7], [0, 0, 3], [0, 0, 7]]] }],
};

describe('the campus pieces: every way through, every room, every stair, in every turn', () => {
  it('lists every piece of the family', () => {
    expect([...library.pieces.values()].filter((d) => d.family === 'campus').map((d) => d.id).sort()).toEqual(Object.keys(WALKS).sort());
  });
  for (const [id, walks] of Object.entries(WALKS)) {
    it(`${id}: bots path along each chain; shut rooms stay shut`, { timeout: 300_000 }, () => {
      const def = library.pieces.get(id)!;
      const W = mirrorWidth(def);
      for (const { options, chains, shut, closed } of walks) {
        for (const rotation of ROTATIONS) {
          for (const mirror of def.mirror === 'free' ? [false, true] : [false]) {
            const nav = navOf(withPiece(id, rotation, mirror, options));
            const at = (p: P3) => place(v(p), rotation, mirror, W);
            const where = `${id} turned ${rotation}${mirror ? ' mirrored' : ''}${options ? ` ${JSON.stringify(options)}` : ''}`;
            for (const chain of chains) for (let i = 1; i < chain.length; i++) expect(miss(nav, at(chain[i - 1]!), at(chain[i]!)), `${where}: ${chain[i - 1]} → ${chain[i]}`).toBeLessThan(1.2);
            for (const to of shut?.to ?? []) expect(miss(nav, at(shut!.from), at(to)), `${where}: into the shut part at ${to}`).toBeGreaterThan(2);
            if (closed) {
              const path = nav.findPath(at(closed.from), at(closed.to));
              const length = path ? path.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) : 0), 0) : Infinity;
              expect(length, `${where}: through the closed end`).toBeGreaterThan(closed.min);
            }
            nav.destroy();
          }
        }
      }
    });
  }
});

describe("Lantern Hall's rounded plan and DeVarne's office fronts: real windows of breakable glass", () => {
  // Each pane fills a clear opening: a shot (and sight: glass lets both through) passes from 1 m inside to 1 m outside
  // 5 cm in from each of its edges, and is stopped by the wall 5 cm out past each (no gap round the glass).
  for (const [id, options] of [['setpiece.library_faceted_end', { plan: 'rounded', door: 'east' }], ['setpiece.library_faceted_end', { plan: 'rounded', door: 'none' }], ['setpiece.library_end_bay_2', { plan: 'rounded' }], ['setpiece.admin_bay', { hall: 'plain' }]] as const) {
    it(`${id} ${JSON.stringify(options)}: every pane is clear glass filling an open window`, () => {
      for (const rotation of ROTATIONS) {
        const map = withPiece(id, rotation, false, options);
        const panes = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'block' }> => e.kind === 'block' && e.glass === 'breakable');
        expect(panes.length, `${id} turned ${rotation}`).toBeGreaterThanOrEqual(id === 'setpiece.library_end_bay_2' ? 5 : id === 'setpiece.admin_bay' ? 4 : 12);
        const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
        for (const b of panes) {
          // The pane's thin side is its normal (untilted, a quarter turn at most); u runs along the wall.
          const alongX = b.size[0] > b.size[2];
          const n = alongX ? { x: 0, z: 1 } : { x: 1, z: 0 };
          const hu = (alongX ? b.size[0] : b.size[2]) / 2;
          const at = (du: number, y: number, s: number) => ({ x: b.position[0] + (alongX ? du : 0) + s * n.x, y, z: b.position[2] + (alongX ? 0 : du) + s * n.z });
          const shot = (du: number, y: number) => physics.shotLine(at(du, y, -1), at(du, y, 1)) && physics.lineOfSight(at(du, y, -1), at(du, y, 1));
          const y0 = b.position[1];
          const y1 = y0 + b.size[1];
          const ym = (y0 + y1) / 2;
          const where = `${id} turned ${rotation}: the pane at ${b.position}`;
          for (const [du, y] of [[0, ym], [-hu + 0.05, ym], [hu - 0.05, ym], [0, y0 + 0.05], [0, y1 - 0.05]] as const) expect(shot(du, y), `${where}: through it at ${du}, ${y}`).toBe(true);
          for (const [du, y] of [[-hu - 0.05, ym], [hu + 0.05, ym], [0, y0 - 0.05], [0, y1 + 0.05]] as const) expect(shot(du, y), `${where}: past its edge at ${du}, ${y}`).toBe(false);
        }
        physics.free();
      }
    });
  }
});

describe('open doors', () => {
  // The open door's leaf stands behind its frame, so the prop's middle lies 0.92 m into the room and its frame in the wall.
  it('every open oak door of the family hangs in a wall: both posts of its frame stand in it', () => {
    let doors = 0;
    for (const def of library.pieces.values()) {
      if (def.family !== 'campus') continue;
      const map = withPiece(def.id, 0);
      const open = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'prop' }> => e.kind === 'prop' && e.model === 'kit.door.oak_open');
      if (!open.length) continue;
      const walls = buildMapGeometry(map).filter((b) => b.kind !== 'prop').map(boxBounds);
      for (const e of open) {
        doors++;
        for (const side of [-1.12, 1.12]) {
          const [dx, dz] = [side * Math.cos(e.yaw) - 0.92 * Math.sin(e.yaw), -side * Math.sin(e.yaw) - 0.92 * Math.cos(e.yaw)];
          const post = [e.position[0] + dx, e.position[1] + 0.5, e.position[2] + dz];
          expect(walls.some((w) => post.every((n, k) => n > w.min[k]! && n < w.max[k]!)), `${def.id}: the post of the door at ${e.position}`).toBe(true);
        }
      }
    }
    expect(doors).toBeGreaterThanOrEqual(14);
  });
});

describe("the barracks hall's front (core.hall_front)", () => {
  const front = (rotation: Rotation = 0, options?: Record<string, string>) => withPiece('setpiece.barracks_centre', rotation, false, options);

  it('is the same left and right of its middle: a shot from the lawn meets the same stone at the mirrored place', () => {
    const map = front();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    // (No further than the inner face: through the arch it would meet the rooms, which aren't the same left and right.
    // The shots keep off whole centimetres, where the edges are: along an edge a shot may meet it or pass.)
    const reach = (x: number, y: number) => Math.min(8.4, physics.raycastWorld({ x, y, z: -20 }, { x: 0, y: 0, z: 1 }, 30) ?? 30);
    for (let u = 0.0337; u < 8.1; u += 0.1103) for (let y = 0.0537; y < 14.5; y += 0.1307) expect(Math.abs(reach(4 + u, y) - reach(4 - u, y)), `${u.toFixed(2)} m from the middle, ${y.toFixed(2)} m up`).toBeLessThan(0.01);
    physics.free();
  });

  it('bots walk into every room, its furniture in place, wherever their grid falls', () => {
    const rooms = (y: number): P3[] => [[10.6, y, -1.4], [4, y, 7.2], [2.2, y, 8.4], [-2, y, 7.6], [10, y, 7.6]];
    const home = (y: number): P3[] => [[4, y, -5.6], [3, y, -9], [2.4, y, -11], [-1.2, y, -6.4], [9, y, -6], [10.8, y, -9.6]];
    const places: P3[] = [[-2.6, 0, -9], [10.6, 0, -9], ...rooms(0), ...rooms(4), ...home(4), ...rooms(8), ...home(8)];
    // (With two doors an office has its desk where the last spot but two lies: before it, at both doors and by the windows.)
    const furnished: P3[] = [...places.filter(([x, , z]) => !(x === 2.2 && z === 8.4) && !(x === 4 && z === 7.2)), ...[0, 4, 8].flatMap((y): P3[] => [[2, y, 7.2], [6, y, 7.2], [4.25, y, 10.3], [5.3, y, 0.4]])];
    for (const [options, spots] of [[undefined, places], [{ offices: 'double' }, furnished]] as [Record<string, string> | undefined, P3[]][]) for (const shift of [0, 0.05, 0.1, 0.15]) {
      const nav = navOf(front(0, options), shift);
      for (const p of spots) for (const [a, b] of [[[4, 0, 4], p], [p, [4, 0, 4]]] as [P3, P3][]) expect(miss(nav, v(a), v(b)), `the grid moved by ${shift}: ${a} → ${b}`).toBeLessThan(1);
      nav.destroy();
    }
  });

  it('across the hall, as chosen: shut doors that cut the view, or nothing from end to end on any floor', () => {
    // How far one sees along the hall from its west end (16 m), at a crouching and at a standing eye, left, in the
    // middle and right of it: to the doors, or out at the other end.
    const views = (options?: Record<string, string>) => {
      const map = front(0, options);
      const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
      const out = [0, 4, 8].map((y) => Math.min(...[0.6, 1.6].flatMap((h) => [-0.9, 0, 0.9].map((side) => physics.raycastWorld({ x: -3.9, y: y + h, z: 4 + side }, { x: 1, y: 0, z: 0 }, 15.8) ?? 15.8))));
      physics.free();
      return out;
    };
    for (const seen of views()) expect(seen).toBeLessThan(3.5);
    // (`offices` and the lounge bring nothing into it either.)
    for (const options of [{ hall: 'open' }, { hall: 'open', offices: 'double' }, { hall: 'open', offices: 'duty', landing: 'lounge' }] as Record<string, string>[]) expect(views(options), JSON.stringify(options)).toEqual([15.8, 15.8, 15.8]);
  });

  it("with two doors an office is no dead end: a body of any size walks in at one door and out at the other, round the desk and round the table, both ways", { timeout: 60_000 }, () => {
    // (x and z of the piece; the first floor's furniture stands the other way round.)
    const rounds: [string, [number, number][]][] = [
      ['round the desk', [[4.27, 7.75], [2, 7.72], [0.62, 7.9], [0.62, 10.6], [2.6, 10.64], [3.5, 10.35], [4.27, 10], [4.27, 7.75]]],
      ['round the table', [[4.27, 7.75], [4.27, 10], [4.75, 10.4], [5.5, 10.88], [7.38, 10.9], [7.41, 7.9], [6.4, 7.66], [4.27, 7.66]]],
      ['through both doors', [[1.9, 4.2], [1.9, 6.6], [2.35, 7.72], [4.27, 7.72], [5.9, 7.2], [5.9, 4.2]]],
    ];
    const map = front(0, { offices: 'double' });
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const body = physics.createPlayerCollider();
    const held: string[] = [];
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) for (const floor of [0, 1, 2]) for (const [name, round] of rounds) for (const way of [round, [...round].reverse()]) {
      const points = way.map(([x, z]) => [floor === 1 && name !== 'through both doors' ? 8 - x : x, z] as const);
      let s: MoveState = { pos: { x: points[0]![0], y: 4 * floor + 0.05, z: points[0]![1] }, velY: 0, grounded: true };
      let next = 1;
      for (let k = 0; k < 25 * TICK_RATE && next < points.length; k++) {
        const [x, z] = points[next]!;
        s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: Math.atan2(x - s.pos.x, z - s.pos.z) }, 1, undefined, 1, { scale });
        if (Math.hypot(s.pos.x - x, s.pos.z - z) < 0.12) next++;
      }
      if (next < points.length) held.push(`${size}, floor ${floor}, ${name}${way === round ? '' : ' the other way'}: held at ${s.pos.x.toFixed(2)}, ${s.pos.z.toFixed(2)}`);
    }
    physics.free();
    expect(held).toEqual([]);
  });

  it('leaves no gap beside the sofa on the ground floor that just holds a large body (94 cm to the wall until 25 December; such a body is 94.4 cm wide)', () => {
    const map = front(0);
    const sofa = map.entities.find((e) => e.kind === 'prop' && e.model === 'kit.sofa.two_seat' && Math.hypot(e.position[0] - 9.6, e.position[2] + 4.55) < 0.3)!;
    const wall = map.entities.find((e) => e.kind === 'block' && e.name === 'Room wall' && Math.hypot(e.position[0] - 7.65, e.position[2] + 7.8) < 0.01)! as Extract<MapDocument['entities'][number], { kind: 'block' }>;
    const end = Math.min(...propBoxes(map, true).filter((b) => b.sourceId === sofa.id).map((b) => boxBounds(b).min[0]));
    const gap = end - (wall.position[0] + wall.size[0] / 2);
    // Wide enough for the usual body to turn round in, too narrow for the large one to get into.
    expect(gap).toBeGreaterThan(0.86);
    expect(gap).toBeLessThan(2 * 0.4 * BODY_SIZES.large.scale - 0.02);
  });

  it.each([undefined, { offices: 'double' }])('brings its own end walls: two stand back to back where the next bay begins, and no furniture stands in them (%j)', (options) => {
    const map = front(0, options);
    const walls = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'block' }> => e.kind === 'block' && e.name === 'End partition');
    // Three floors, both ends, either side of the corridor; each ends on the piece's own edge, where the neighbour's begins.
    expect(walls.map((w) => `${w.position[1]} ${Math.sign(w.position[0] - 4)} ${Math.sign(w.position[2] - 4)}`).sort()).toEqual([0, 4, 8].flatMap((y) => ['-1 -1', '-1 1', '1 -1', '1 1'].map((s) => `${y} ${s}`)).sort());
    for (const w of walls) expect(Math.abs(w.position[0] - 4) + w.size[0] / 2, `the wall at ${w.position}`).toBeCloseTo(8, 6);
    const solids = [...buildMapGeometry(map), ...propBoxes(map, true)].map((b) => ({ id: b.sourceId, ...boxBounds(b) }));
    for (const w of walls) {
      const [min, max] = [w.position.map((n, k) => n - (k === 1 ? 0 : w.size[k]! / 2)), w.position.map((n, k) => n + (k === 1 ? w.size[k]! : w.size[k]! / 2))] as [number[], number[]];
      const inside = solids.filter((b) => b.id !== w.id && [0, 1, 2].every((k) => Math.min(b.max[k]!, max[k]!) - Math.max(b.min[k]!, min[k]!) > 0.001));
      expect(inside.map((b) => b.id), `in the wall at ${w.position}`).toEqual([]);
    }
  });

  it('turned any way its panes fill their windows: through each a clear shot, past its edges stone', () => {
    for (const rotation of ROTATIONS) {
      const map = front(rotation);
      const panes = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'block' }> => e.kind === 'block' && e.glass === 'breakable');
      expect(panes.length).toBe(8);
      const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
      for (const b of panes) {
        const alongX = b.size[0] > b.size[2];
        const [w, h] = [alongX ? b.size[0] : b.size[2], b.size[1]];
        const open = (du: number, up: number) => {
          const at = (s: number) => ({ x: b.position[0] + (alongX ? du : s), y: b.position[1] + up, z: b.position[2] + (alongX ? s : du) });
          return physics.shotLine(at(-1), at(1));
        };
        const where = `turned ${rotation}: the pane at ${b.position}`;
        // (Off the middle and the quarters: a sash window has its meeting rails there, the band of small windows its posts.)
        for (const du of [(-w * 3) / 8, -w / 8, w / 8, (w * 3) / 8]) for (const up of [h / 4, (h * 3) / 4]) expect(open(du, up), `${where}: through it at ${du}, ${up}`).toBe(true);
        for (const [du, up] of [[-w / 2 - 0.12, h / 2], [w / 2 + 0.12, h / 2], [w / 8, -0.12], [w / 8, h + 0.12]] as const) expect(open(du, up), `${where}: past its edge at ${du}, ${up}`).toBe(false);
      }
      physics.free();
    }
  });

  it("no turned box's hidden side ends within 2 cm behind a floor or a ceiling of the bay (it would shine through as a dashed line)", () => {
    const boxes = buildMapGeometry(front()).filter((b) => b.sourceId?.startsWith('sp_piece') && b.kind !== 'prop' && !b.pitch && !b.roll);
    const turned = boxes.filter((b) => Math.abs(Math.sin(2 * (b.yaw ?? 0))) > 0.01);
    const level = boxes.filter((b) => !turned.includes(b) && (b.kind === 'floor' || b.kind === 'wall'));
    expect(turned.length).toBeGreaterThan(20);
    const near: string[] = [];
    for (const t of turned) {
      const [cx, cz] = [(t.min[0] + t.max[0]) / 2, (t.min[2] + t.max[2]) / 2];
      for (const a of level) {
        if (cx <= a.min[0] || cx >= a.max[0] || cz <= a.min[2] || cz >= a.max[2]) continue;
        const behindFloor = a.max[1] - t.max[1];
        const behindCeiling = t.min[1] - a.min[1];
        if (a.kind === 'floor' && behindFloor >= 0 && behindFloor < 0.02 && t.max[1] > a.min[1]) near.push(`${behindFloor} under the floor at ${a.max[1]}`);
        if (a.kind === 'wall' && behindCeiling >= 0 && behindCeiling < 0.02 && t.min[1] < a.max[1]) near.push(`${behindCeiling} over the ceiling at ${a.min[1]}`);
      }
    }
    expect(near).toEqual([]);
  });
});

describe("Lantern Hall's rounded plan: the upper windows clear of the trusses", () => {
  // The bay's Ridge Roof Bay is the one_truss variant (a single truss in the bay's middle), so each truss post and its
  // corbel stand between the two wide upper windows of a wall, not in front of one (the bench's view out).
  it('setpiece.library_faceted_end rounded: one truss, between the upper panes', () => {
    const map = withPiece('setpiece.library_faceted_end', 0, false, { plan: 'rounded', door: 'east', bench: 'east' });
    const roofs = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'prop' }> => e.kind === 'prop' && e.model === 'kit.roof.ridge_bay');
    expect(roofs.map((r) => r.variant)).toEqual([2]);
    const trussZ = roofs[0]!.position[2];
    const upper = map.entities.filter((e): e is Extract<MapDocument['entities'][number], { kind: 'block' }> => e.kind === 'block' && e.glass === 'breakable' && e.position[1] > 5 && e.size[2] > 2);
    expect(upper.length).toBeGreaterThanOrEqual(4);
    // A post 0.3 m wide each side of the truss line and its corbel: no upper pane reaches within 0.3 m of it.
    for (const b of upper) expect(Math.abs(b.position[2] - trussZ) - b.size[2] / 2, `the pane at ${b.position}`).toBeGreaterThan(0.3);
  });
});

describe('the spiral stair (core.stair_spiral)', () => {
  /** A player steered round the stair: each tick, toward a point a little further round (clockwise seen from above). */
  function climb(physics: PhysicsWorld, centre: Vec3, from: Vec3, ticks: number, r = 1.7): number {
    const collider = physics.createPlayerCollider();
    let s: MoveState = { pos: { ...from }, velY: 0, grounded: true };
    let top = s.pos.y;
    for (let i = 0; i < ticks; i++) {
      const a = Math.atan2(s.pos.z - centre.z, s.pos.x - centre.x) - 0.45;
      const tx = centre.x + r * Math.cos(a);
      const tz = centre.z + r * Math.sin(a);
      s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(tx - s.pos.x, tz - s.pos.z) });
      top = Math.max(top, s.pos.y);
    }
    physics.removeCollider(collider);
    // (Steered on round, it walks off the top landing's far edge again: the highest it got.)
    return top;
  }
  it('a player walks up it, round one turn, to the floor above (both of the narthex\'s)', () => {
    const map = withPiece('setpiece.chapel_narthex', 0);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    // The south stair: its shaft's centre 0.25 m south of the cell's; in at the landing inside its north door.
    expect(climb(physics, { x: 0, y: 0, z: -0.25 }, { x: 0.2, y: 0.05, z: 1.3 }, 200)).toBeGreaterThan(3.9);
    // The north stair, turned half round: its centre 0.25 m north of the north cell's.
    expect(climb(physics, { x: 0, y: 0, z: 8.25 }, { x: -0.2, y: 0.05, z: 6.7 }, 200)).toBeGreaterThan(3.9);
  });
});

describe("Lantern Hall's roofs are solid (owner, 2026-11-30: \"not solid and i can go through it\")", () => {
  // A player dropped onto each roof from above lands on it and stays up there: the ridge roof, the faceted and the
  // rounded spires, the rounded hip end (the library's pieces as St. Jasper's places them).
  const fall = (map: MapDocument, x: number, z: number): number => {
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const collider = physics.createPlayerCollider();
    let s: MoveState = { pos: { x, y: 30, z }, velY: 0, grounded: false };
    for (let i = 0; i < 240; i++) s = stepMovement(physics, collider, s, emptyInput(i));
    physics.removeCollider(collider);
    physics.free();
    return s.pos.y;
  };
  for (const [id, options, points] of [
    ['setpiece.library_bay_2', {}, [[0, 4], [3, 4], [-3, 6]]],
    ['setpiece.library_faceted_end', { plan: 'rounded', door: 'east' }, [[0, 4], [3, 4], [-4, 8]]],
    ['setpiece.library_faceted_end', { door: 'east' }, [[0, 4], [3, 4]]],
    ['setpiece.library_end_bay_2', { plan: 'rounded' }, [[0, 4], [3, 2], [-4, 0]]],
  ] as const) {
    it(`${id} ${JSON.stringify(options)}: a player dropped on its roof stays on it`, { timeout: 120_000 }, () => {
      const map = withPiece(id, 0, false, options as Record<string, string>);
      for (const [x, z] of points) expect(fall(map, x, z), `${id} at (${x}, ${z})`).toBeGreaterThan(6.5);
    });
  }
});

describe("a whole chapel in a row (St. Jasper's step 9): west front, narthex, three nave bays, chancel", () => {
  it('in from the forecourt under the porch, through the red doors and down the nave to the altar steps; up to the gallery', { timeout: 300_000 }, () => {
    const at = (id: string, piece: string, x: number): SetPiecePlacement => ({ id, piece, x, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate' });
    const map = mapOf([at('front', 'setpiece.chapel_west_front', -1), at('narthex', 'setpiece.chapel_narthex', 0), at('bay1', 'setpiece.chapel_bay', 1), at('bay2', 'setpiece.chapel_bay', 2), at('bay3', 'setpiece.chapel_bay', 3), at('chancel', 'setpiece.chapel_chancel', 4), ...[1, 2, 3].map((x) => ({ ...at(`aisle${x}`, 'setpiece.chapel_aisle', x), y: -1 }))]);
    const nav = navOf(map);
    expect(miss(nav, v([-14, 0, 4]), v([-5, 0, 4])), 'the forecourt to the porch').toBeLessThan(1.2);
    expect(miss(nav, v([-14, 0, 4]), v([26, 0, 4])), 'through the porch and the red doors down the nave').toBeLessThan(1.2);
    expect(miss(nav, v([-14, 0, 4]), v([2.5, 4, 4])), 'up to the gallery').toBeLessThan(1.2);
    expect(miss(nav, v([4, 0, -5.8]), v([30, 0, -5.8])), 'along the lean-to aisle by the nave').toBeLessThan(1.2);
    nav.destroy();
  });
});

describe('Chapel Aisles side by side (AISLE-ROOF): one roof over all of them', () => {
  const row = (options: (Record<string, string> | undefined)[], rotation: Rotation = 0): MapDocument =>
    mapOf(options.map((o, i): SetPiecePlacement => {
      const [x, y] = rotateXZ(i, 0, rotation);
      return { id: `aisle${i}`, piece: 'setpiece.chapel_aisle', x: Math.round(x), y: Math.round(y), z: 0, rotation, mirror: false, pack: 'collegiate', ...(o ? { overrides: { options: o } } : {}) };
    }));

  it('no sky shows between two of them, from the front of the slope to the wall', () => {
    const map = row([undefined, undefined, { form: 'enclosed' }]);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const open: string[] = [];
    for (const joint of [4, 12])
      for (let x = joint - 0.1; x <= joint + 0.101; x += 0.02)
        for (let z = 1.2; z < 3.7; z += 0.25) if (physics.raycastWorld({ x, y: 2.8, z }, { x: 0, y: 1, z: 0 }, 4) === null) open.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
    physics.free();
    expect(open).toEqual([]);
  });

  it('no two of its faces lie in one plane, alone or in a row, with any of its choices', () => {
    const choices = library.pieces.get('setpiece.chapel_aisle')!.options!;
    const of = (name: string) => choices.find((o) => o.name === name)!.choices.map((c) => c.value);
    for (const form of of('form'))
      for (const door of of('door'))
        for (const ends of of('ends'))
          for (const options of [[{ form, door, ends }], [undefined, { form, door, ends }, { form: 'enclosed' }]] as (Record<string, string> | undefined)[][]) {
            const map = row(options);
            const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
            const say = (list: { a: number; b: number; area: number }[]) => list.map(({ a, b, area }) => `${boxes[a]!.sourceId} ${boxes[a]!.min.map((v) => v.toFixed(2))} / ${boxes[b]!.sourceId} ${boxes[b]!.min.map((v) => v.toFixed(2))} ${(area * 1e4).toFixed(0)} cm2`);
            expect(say(doubled(boxes, visibleFaces(boxes))), JSON.stringify(options)).toEqual([]);
          }
  });
});

describe("the great chapel's front before its gallery bay: no shot passes beside a window, no shaft lies behind a tower", () => {
  // As a map places them: the front one cell in from the corner of the bay with the gallery, a bay of pews after it.
  const at = (id: string, piece: string, x: number, y: number, options?: Record<string, string>): SetPiecePlacement => ({ id, piece, x, y, z: 0, rotation: 0, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) });
  const row = (): MapDocument =>
    mapOf([at('front', 'setpiece.chapel_great_front', 0, 1), at('west', 'setpiece.chapel_great_bay', 1, 0, { inside: 'gallery', south: 'west_end', north: 'west_end' }), at('pews', 'setpiece.chapel_great_bay', 2, 0)]);

  it('shots along the edge of every great window, from both sides, straight and slanted: the glass and its wall leave no slit', { timeout: 120_000 }, () => {
    const map = row();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    // How wide and high the glass is in its wall's opening.
    const SIZE: Record<string, [number, number]> = { 'kit.window.great': [4.5, 6.8], 'kit.window.great_front': [7.2, 7] };
    let windows = 0;
    const through: string[] = [];
    for (const e of map.entities) {
      if (e.kind !== 'prop' || !SIZE[e.model]) continue;
      windows++;
      const [w, h] = SIZE[e.model]!;
      const [right, ahead] = [[Math.cos(e.yaw), -Math.sin(e.yaw)], [Math.sin(e.yaw), Math.cos(e.yaw)]] as const;
      // A shot through the window's own point (across, up) from 1.2 m before it to 1.2 m behind.
      const shoot = (across: number, up: number, side: number, lean: number, rise: number) => {
        const d = { x: ahead[0]! * side + right[0]! * lean, y: rise, z: ahead[1]! * side + right[1]! * lean };
        const n = Math.hypot(d.x, d.y, d.z);
        const o = { x: e.position[0] + right[0]! * across - d.x * 1.2, y: e.position[1] + up - d.y * 1.2, z: e.position[2] + right[1]! * across - d.z * 1.2 };
        if (physics.raycastWorld(o, { x: d.x / n, y: d.y / n, z: d.z / n }, 2.4 * n) === null) through.push(`${e.id} across ${across.toFixed(2)} up ${up.toFixed(2)}`);
      };
      for (const side of [1, -1]) {
        for (const [lean, rise] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.4], [0, -0.4]] as const)
          for (let off = -0.053; off < 0.06; off += 0.02) {
            for (let up = -0.103; up < h + 0.5; up += 0.05) for (const edge of [-1, 1]) shoot((edge * w) / 2 + off, up, side, lean, rise);
            for (let across = -w / 2 - 0.103; across < w / 2 + 0.1; across += 0.05) shoot(across, off, side, lean, rise);
          }
        for (let across = -w / 2 + 0.013; across < w / 2; across += 0.07) for (let up = h * 0.55; up < h + 0.6; up += 0.031) shoot(across, up, side, 0, 0);
      }
    }
    physics.free();
    expect(windows).toBe(5);
    expect(through.slice(0, 5), `${through.length} shots pass`).toEqual([]);
  });

  it('its middle aisle, once opened, is clear from the forecourt to the nave: nothing solid, and nothing only drawn, stands in the way', () => {
    // (Closed, as it stands unless a map maker opens it: the wall under the gallery ends the line.)
    const line = (map: MapDocument, y: number, z: number): number => {
      const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true)], mapTerrainMesh(map));
      const reach = physics.raycastWorld({ x: -7, y, z }, { x: 1, y: 0, z: 0 }, 26) ?? 26;
      physics.free();
      return reach;
    };
    const open = mapOf([at('front', 'setpiece.chapel_great_front', 0, 1), at('west', 'setpiece.chapel_great_bay', 1, 0, { inside: 'gallery', south: 'west_end', north: 'west_end', screen: 'aisle' }), at('clear', 'setpiece.chapel_great_bay', 2, 0, { inside: 'clear' })]);
    expect(line(row(), 1.65, 16)).toBeLessThan(19);
    for (const y of [0.3, 1.65, 2.4]) for (const z of [15, 16, 17]) expect(line(open, y, z), `${y} m up, z ${z}`).toBe(26);
    // The crest, the shield windows and the gallery's front: clear of the way through, a body and a half wide and as high as its arch.
    const bay = open.entities.filter((e) => e.kind === 'prop' && e.id.startsWith('sp_west_')) as Extract<MapDocument['entities'][number], { kind: 'prop' }>[];
    expect(bay.map((e) => e.model)).toEqual(expect.arrayContaining(['kit.sign.crest_wall', 'kit.roof.truss_bay', 'kit.window.stained']));
    const inWay = bay.filter((e) => {
      const [w, h, d] = getProp(e.model)!.size;
      const [hx, hz] = [Math.abs(Math.cos(e.yaw)) * (w / 2) + Math.abs(Math.sin(e.yaw)) * (d / 2), Math.abs(Math.sin(e.yaw)) * (w / 2) + Math.abs(Math.cos(e.yaw)) * (d / 2)];
      return Math.abs(e.position[2] - 16) < 1.6 + hz && e.position[1] < 3 && e.position[1] + h > 0 && Math.abs(e.position[0] - 8) < 4.2 + hx;
    });
    expect(inWay.map((e) => e.model)).toEqual([]);
  });

  it("whoever comes over the roof can't fall in behind a stair tower: the landing's roof runs on to the nave", () => {
    const map = row();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    let lowest = Infinity;
    for (const [z0, z1] of [[9, 11.2], [20.8, 23]] as const)
      for (let x = 1.9; x <= 3.95; x += 0.1)
        for (let z = z0; z <= z1; z += 0.1) lowest = Math.min(lowest, 24 - (physics.raycastWorld({ x, y: 24, z }, { x: 0, y: -1, z: 0 }, 40) ?? 40));
    physics.free();
    // (13.4 m where the roof meets the nave; 12 m the top of the bay's own wall beside it, a slot too narrow for a body)
    expect(lowest).toBeGreaterThan(11.9);
  });

  it('a large player who walks into either end of the porch walks out again: no slot is left there as wide as a body', () => {
    // (Between the porch's front and the doors' wall 0.95 m were open behind each jamb. A large body is 0.944 m wide: at the
    // mouth it was lifted half a metre off the floor, and further in one in four jammed for good.)
    const map = row();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const body = physics.createPlayerCollider();
    const walk = (from: MoveState, yaw: number, seconds: number): MoveState => {
      let s = from;
      for (let k = 0; k < seconds * TICK_RATE; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw }, 1, undefined, 1, { scale: BODY_SIZES.large.scale });
      return s;
    };
    const held: string[] = [];
    for (const [end, there, back] of [['north', 0, Math.PI], ['south', Math.PI, 0]] as const)
      for (let x = -2.36; x < -2.285; x += 0.005) {
        const into = walk({ pos: { x, y: 0.05, z: 16 }, velY: 0, grounded: true }, there, 3);
        const out = walk(into, back, 1.5);
        if (into.pos.y > 0.2 || Math.abs(out.pos.z - into.pos.z) < 1) held.push(`${end}, x ${x.toFixed(3)}: in to ${into.pos.z.toFixed(2)} at height ${into.pos.y.toFixed(2)}, back ${Math.abs(out.pos.z - into.pos.z).toFixed(2)} m`);
      }
    physics.free();
    expect(held).toEqual([]);
  });
});

describe("a great chapel's rear: the altar bay, a low range behind it under one tiled roof, two rounded corners", () => {
  // The bay at cells (0, 0..4); the range three rooms at (1, 1..3), the piece's own rounded corners at its ends; its roof a level up.
  const at = (id: string, piece: string, x: number, y: number, z: number, options?: Record<string, string>): SetPiecePlacement => ({ id, piece, x, y, z, rotation: 0, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) });
  const ALTAR = { inside: 'altar', south: 'side_window', north: 'east_door', ends: 'lean_to', rose: 'framed' };
  const rear = (altar = ALTAR): MapDocument => {
    const wall = (k: number): Record<string, string> => ({ '0,0,0:W': 'wall', '0,0,0:E': k === 2 ? 'door_arched' : 'wall', '0,0,0:S': 'open', '0,0,0:N': 'open' });
    const rooms = [1, 2, 3].map((k) => ({ id: `range_${k}`, tile: 'core.room', x: 1, y: k, z: 0, rotation: 0, edges: wall(k) }));
    const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }, ...rooms] as Parameters<typeof makeMap>[0], [[-160, 0, -160]]);
    const setPieces = [at('altar', 'setpiece.chapel_great_bay', 0, 0, 0, altar), at('tiles', 'setpiece.chapel_great_rear_roof', 1, 0, 1), at('front', 'setpiece.chapel_great_rear', 2, 2, 0)];
    const l = loadMap(serializeMap({ ...map, setPieces, terrain: newTerrain(200, 2, [0, 0], 'grass') }));
    if (!l.ok) throw new Error(l.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
    return l.map;
  };

  it('no rain falls in: straight down over the range and both of the aisles\' ends everything lands on the tiles', { timeout: 120_000 }, () => {
    const physics = new PhysicsWorld(buildMapGeometry(rear()), null);
    const low: string[] = [];
    for (let x = -3.93; x < 12; x += 0.137)
      for (let z = -3.93; z < 36; z += 0.137) {
        if (x < 4 && z > 3.9 && z < 28.1) continue;
        if (x > 10 && (z < -2 || z > 34) && Math.hypot(x - 10, z < 0 ? z + 2 : z - 34) > 1.95) continue; // (outside the rounding)
        const y = 30 - (physics.raycastWorld({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 40) ?? 40);
        if (y < 4.05) low.push(`(${x.toFixed(2)}, ${z.toFixed(2)}) at ${y.toFixed(2)}`);
      }
    physics.free();
    expect(low.slice(0, 5), `${low.length} fall lower`).toEqual([]);
  });

  it('the bay\'s tiles and the range\'s run on in the same planes, round both corners', () => {
    const physics = new PhysicsWorld(buildMapGeometry(rear()), null);
    const top = (x: number, z: number) => 30 - physics.raycastWorld({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 40)!;
    for (const z of [-3.5, -2, -0.5, 1, 2, 30, 31.5, 33, 35.5]) expect(top(3.9, z), `z ${z}, either side of the joint`).toBeCloseTo(top(4.1, z), 1);
    // It falls 1.35 m to the outside, to the east between the corners.
    for (const z of [6, 16, 26]) expect(top(4.6, z) - top(11.9, z), `z ${z}`).toBeCloseTo((1.35 * 7.3) / 8, 1);
    physics.free();
  });

  it('nobody climbs onto the roof: every ledge lies under a jump\'s height or out of reach over it', () => {
    // A body gets a foothold on any ledge, jumps 1.2 m from it and pulls itself up another 1.5 m at most (MANTLE, the
    // large body): from the ground, a sill or a buttress's foot (1.2 m) nothing up to 2.8 m may offer the next hold.
    const map = rear();
    const boxes = buildMapGeometry(map).filter((b) => (b.sourceId ?? '').includes('front')).map(boxBounds);
    const outside = boxes.filter((b) => b.max[0] > 12.05);
    expect(outside.length).toBeGreaterThan(20);
    expect(outside.filter((b) => b.max[1] > 1.6 && b.max[1] < 2.7).map((b) => `${b.min.map((n) => n.toFixed(2))} .. ${b.max.map((n) => n.toFixed(2))}`)).toEqual([]);
    // Bodies that run and jump at the buttresses, the door's front and both corners for five seconds each.
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const up: string[] = [];
    for (const size of ['small', 'large'] as const) {
      const body = physics.createPlayerCollider();
      for (const z of [-5, -2.6, 1, 4, 12, 14, 16, 18, 20, 28, 31, 34.6, 37])
        for (const lean of [-0.7, 0, 0.7])
          for (const period of [9, 20]) {
            let s: MoveState = { pos: { x: 15.6, y: 0.05, z }, velY: 0, grounded: true };
            for (let k = 0; k < 5 * TICK_RATE; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: -Math.PI / 2 + lean * (k < 1.2 * TICK_RATE ? 1 : -1), buttons: 128 | (k % period < 3 ? 1 : 0) }, 1, undefined, 1, { scale: BODY_SIZES[size].scale });
            if (s.pos.y > 3) up.push(`${size} from z ${z}: ${s.pos.y.toFixed(2)} m up`);
          }
      physics.removeCollider(body);
    }
    physics.free();
    expect(up).toEqual([]);
  });

  it('nobody gets through the window where the side door was, from either side (its bars; a plain one lets the small body through)', { timeout: 120_000 }, () => {
    const through = (south: string): string[] => {
      const map = rear({ ...ALTAR, south });
      const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
      const got: string[] = [];
      for (const size of ['small', 'standard', 'large'] as const) {
        const body = physics.createPlayerCollider();
        for (const side of [-1, 1])
          for (const x of [-0.8, -0.4, 0, 0.4, 0.8])
            // Jumping, jumping from a sprint, and jumping with the legs tucked, which is how one climbs in at a sill.
            for (const press of [(k: number) => (k % 24 < 4 ? 1 : 0), (k: number) => 128 | (k % 24 < 4 ? 1 : 0), (k: number) => (k % 60 < 4 ? 1 : k % 60 > 5 && k % 60 < 50 ? 256 : 0)]) {
              let s: MoveState = { pos: { x, y: 0.05, z: -3.75 + side * 1.9 }, velY: 0, grounded: true };
              for (let k = 0; k < 3 * TICK_RATE && (s.pos.z + 3.75) * side > -0.7; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: side > 0 ? Math.PI : 0, buttons: press(k) }, 1, undefined, 1, { scale: BODY_SIZES[size].scale });
              if ((s.pos.z + 3.75) * side <= -0.7) got.push(`${size} from ${side > 0 ? 'inside' : 'outside'}, x ${x}`);
            }
        physics.removeCollider(body);
      }
      physics.free();
      return got;
    };
    expect(through('side_window')).toEqual([]);
    expect(through('east_door').length).toBeGreaterThan(10);
  });

  it('in and out by the one door in its middle, and through the range into both rounded corners', { timeout: 120_000 }, () => {
    const map = rear();
    const nav = navOf(map);
    expect(miss(nav, v([15, 0, 16]), v([8, 0, 16])), 'in at the door').toBeLessThan(1.2);
    for (const z of [-1.5, 33.5]) expect(miss(nav, v([15, 0, 16]), v([9.8, 0, z])), `into the corner at z ${z}`).toBeLessThan(1.2);
    nav.destroy();
  });
});

describe("a chapel with its side aisles outside (St. Jasper's, the owner, 2026-12-01: the lean-to is the aisle; in by the aisles, the sacristy off the left aisle's end)", () => {
  it('in by each aisle\'s doors, from the aisles through the low arches into the pews, by the narthex down the nave, and from the left aisle into the sacristy', { timeout: 300_000 }, () => {
    const at = (id: string, piece: string, x: number, y = 0, rotation: Rotation = 0, options?: Record<string, string>): SetPiecePlacement => ({ id, piece, x, y, z: 0, rotation, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) });
    const out = { aisles: 'outside' };
    const map = mapOf([
      at('front', 'setpiece.chapel_west_front', -1), at('narthex', 'setpiece.chapel_narthex', 0),
      at('bay1', 'setpiece.chapel_bay', 1, 0, 0, out), at('bay2', 'setpiece.chapel_bay', 2, 0, 0, out), at('bay3', 'setpiece.chapel_bay', 3, 0, 0, out),
      at('chancel', 'setpiece.chapel_chancel', 4, 0, 0, { sacristy: 'north' }),
      // The right (south) aisle: a door in its west end, one in the middle bay's front, a door out at its east end.
      at('aisle_s1', 'setpiece.chapel_aisle', 1, -1, 0, { form: 'enclosed', ends: 'west_door' }), at('aisle_s2', 'setpiece.chapel_aisle', 2, -1, 0, { form: 'enclosed', door: 'middle' }), at('aisle_s3', 'setpiece.chapel_aisle', 3, -1, 0, { form: 'enclosed', ends: 'east_door' }),
      // The left (north) aisle, turned to face north: on past the nave to the sacristy's door, walled at the chancel's east end.
      at('aisle_n1', 'setpiece.chapel_aisle', 1, 2, 2, { form: 'enclosed', ends: 'east_door' }), at('aisle_n2', 'setpiece.chapel_aisle', 2, 2, 2, { form: 'enclosed', door: 'middle' }), at('aisle_n3', 'setpiece.chapel_aisle', 3, 2, 2, { form: 'enclosed' }), at('aisle_n4', 'setpiece.chapel_aisle', 4, 2, 2, { form: 'enclosed', ends: 'west' }),
    ]);
    const nav = navOf(map);
    expect(miss(nav, v([-14, 0, 4]), v([26, 0, 4])), 'through the porch and the red doors down the nave').toBeLessThan(1.2);
    expect(miss(nav, v([-1, 0, -5.85]), v([12, 0, -5.8])), 'in at the right aisle\'s west door').toBeLessThan(1.2);
    expect(miss(nav, v([16, 0, -11]), v([16, 0, -5.8])), 'in at the right aisle\'s middle door').toBeLessThan(1.2);
    expect(miss(nav, v([12, 0, -5.8]), v([12, 0, 4])), 'from the right aisle through a low arch past the pews to the centre aisle').toBeLessThan(1.2);
    expect(miss(nav, v([24, 0, -5.8]), v([33, 0, -5.85])), 'out at the right aisle\'s east end').toBeLessThan(1.2);
    expect(miss(nav, v([-1, 0, 13.85]), v([12, 0, 13.8])), 'in at the left aisle\'s west door').toBeLessThan(1.2);
    expect(miss(nav, v([16, 0, 19]), v([16, 0, 13.8])), 'in at the left aisle\'s middle door').toBeLessThan(1.2);
    expect(miss(nav, v([20, 0, 13.8]), v([20, 0, 4])), 'from the left aisle through a low arch past the pews to the centre aisle').toBeLessThan(1.2);
    expect(miss(nav, v([20, 0, 13.8]), v([32, 0, 10.4])), 'down the left aisle to its end and through the door into the sacristy').toBeLessThan(1.2);
    expect(miss(nav, v([-14, 0, 4]), v([2.5, 4, 4])), 'up to the gallery').toBeLessThan(1.2);
    nav.destroy();
  });
});

describe("the chapel's west and east ends with the aisles out (St. Jasper's, the owner, 2026-12-01): in left and right round the narthex's screen; the organ chamber, the back hallway, the way out right, the stair down to a small basement", () => {
  it('walks every way: red doors left and right into the nave\'s sides and the aisles, not straight down the middle; organ chamber to the back hallway to the way out; down to the office and back', { timeout: 300_000 }, () => {
    const at = (id: string, piece: string, x: number, y = 0, rotation: Rotation = 0, options?: Record<string, string>, z = 0): SetPiecePlacement => ({ id, piece, x, y, z, rotation, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) });
    const out = { aisles: 'outside' };
    const enc = (o: Record<string, string> = {}) => ({ form: 'enclosed', ...o });
    const map = mapOf([
      at('front', 'setpiece.chapel_west_front', -1), at('narthex', 'setpiece.chapel_narthex_wide', 0, -1),
      at('bay1', 'setpiece.chapel_bay', 1, 0, 0, out), at('bay2', 'setpiece.chapel_bay', 2, 0, 0, out), at('bay3', 'setpiece.chapel_bay', 3, 0, 0, out),
      at('chancel', 'setpiece.chapel_chancel', 4, 0, 0, { rooms: 'wings' }),
      at('aisle_s1', 'setpiece.chapel_aisle', 1, -1, 0, enc({ ends: 'west' })), at('aisle_s2', 'setpiece.chapel_aisle', 2, -1, 0, enc({ door: 'middle' })), at('aisle_s3', 'setpiece.chapel_aisle', 3, -1, 0, enc()),
      at('aisle_s4', 'setpiece.chapel_aisle', 4, -1, 0, enc({ door: 'middle' })),
      at('aisle_n1', 'setpiece.chapel_aisle', 1, 2, 2, enc({ ends: 'east' })), at('aisle_n2', 'setpiece.chapel_aisle', 2, 2, 2, enc({ door: 'middle' })), at('aisle_n3', 'setpiece.chapel_aisle', 3, 2, 2, enc()),
      at('organ', 'setpiece.chapel_aisle', 4, 2, 2, enc({ room: 'organ' })),
      at('hall_n', 'setpiece.chapel_aisle', 5, 2, 3, enc({ ends: 'east' })), at('hall_1', 'setpiece.chapel_aisle', 5, 1, 3, enc()), at('hall_2', 'setpiece.chapel_aisle', 5, 0, 3, enc({ door: 'middle' })), at('hall_s', 'setpiece.chapel_aisle', 5, -1, 3, enc({ ends: 'west_door' })),
      at('stairdown', 'setpiece.stair_down_bay', 6, 0, 0, { top: 'roof' }), at('basement', 'setpiece.admin_bay', 7, 0, 0, { hall: 'plain', offices: 'shut', walls: 'solid', end: 'east' }, -1),
    ]);
    const nav = navOf(map);
    const len = (a: P3, b: P3) => { const p = nav.findPath(v(a), v(b)); if (!p) return Infinity; let d = 0; for (let k = 1; k < p.length; k++) d += Math.hypot(p[k]!.x - p[k - 1]!.x, p[k]!.z - p[k - 1]!.z); return d; };
    expect(miss(nav, v([-14, 0, 4]), v([-2, 0, 4])), 'in at the red doors to the hall').toBeLessThan(1.2);
    expect(len([-2, 0, 4], [6, 0, 4]), 'no straight way from the hall into the nave: round the screen').toBeGreaterThan(12);
    expect(miss(nav, v([-2, 0, 4]), v([7, 0, -2.5])), 'right round the screen into the nave\'s south side').toBeLessThan(1.2);
    expect(miss(nav, v([-2, 0, 4]), v([7, 0, 10.5])), 'left round the screen into the nave\'s north side').toBeLessThan(1.2);
    expect(miss(nav, v([-2, 0, 4]), v([12, 0, -5.8])), 'on through a low arch into the right aisle').toBeLessThan(1.2);
    expect(miss(nav, v([-2, 0, 4]), v([12, 0, 13.8])), 'on through a low arch into the left aisle').toBeLessThan(1.2);
    expect(miss(nav, v([-2, 0, 4]), v([1.5, 4, 4])), 'up a spiral stair to the gallery').toBeLessThan(1.2);
    expect(miss(nav, v([20, 0, 13.8]), v([28, 0, 13.8])), 'down the left aisle into the organ chamber').toBeLessThan(1.2);
    expect(miss(nav, v([28, 0, 13.8]), v([32, 0, 4])), 'from the organ chamber through its arch to the altar').toBeLessThan(1.2);
    expect(miss(nav, v([28, 0, 13.8]), v([37.8, 0, 8])), 'from the organ chamber into the back hallway').toBeLessThan(1.2);
    expect(miss(nav, v([37.8, 0, 8]), v([37.8, 0, -14])), 'down the back hallway and out at its south door').toBeLessThan(1.2);
    expect(miss(nav, v([20, 0, -5.8]), v([37.8, 0, -6])), 'from the right aisle on to the way out').toBeLessThan(1.2);
    expect(miss(nav, v([37.8, 0, 4]), v([46, 0, 4])), 'out of the back hallway to the stair down').toBeLessThan(1.2);
    expect(miss(nav, v([46, 0, 4]), v([56, -4, -1])), 'down the stair to the open office').toBeLessThan(1.2);
    expect(miss(nav, v([56, -4, -1]), v([37.8, 0, 4])), 'and back up').toBeLessThan(1.2);
    nav.destroy();
  });
});

describe("St. Jasper's gym and pool in a row (step 14): court, east end, locker wing, pool", () => {
  it('from the court through the locker wing up onto the deck; up to the gallery from outside and over the gym balcony', { timeout: 300_000 }, () => {
    const at = (id: string, piece: string, x: number, y: number, rotation: Rotation, options?: Record<string, string>): SetPiecePlacement => ({ id, piece, x, y, z: 0, rotation, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) });
    const map = mapOf([at('bay0', 'setpiece.gym_bay', -1, 0, 0), at('east', 'setpiece.gym_entrance', 0, 2, 2, { upper: 'door' }), at('wing', 'setpiece.pool_locker_wing', 1, 0, 0), at('pool', 'setpiece.pool_hall', 2, 0, 0, { entry: 'west', fit: 'matches' })]);
    const nav = navOf(map);
    expect(miss(nav, v([-8, 0, 8]), v([8, 0, 8])), 'the court to the wing\'s hall').toBeLessThan(1.2);
    expect(miss(nav, v([-8, 0, 8]), v([13.75, 1.5, 12])), 'up the steps onto the pool deck').toBeLessThan(1.2);
    expect(miss(nav, v([8, 0, 8]), v([8, 0, 0])), "into the boys' locker room").toBeLessThan(1.2);
    expect(miss(nav, v([8, 0, 8]), v([8, 0, 16])), "into the girls' locker room").toBeLessThan(1.2);
    expect(miss(nav, v([1, 0, 21]), v([8, 4, 8])), 'up the stair from outside to the gallery').toBeLessThan(1.2);
    expect(miss(nav, v([-8, 0, 8]), v([8, 4, 8])), 'up the gym balcony and through its door to the gallery').toBeLessThan(1.2);
    nav.destroy();
    // The gallery's front: a half wall over the pool, shot over standing, cover crouching.
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    expect(physics.shotLine({ x: 11.2, y: 5.6, z: 4 }, { x: 18, y: 4.5, z: 4 }), 'shot over the half wall from standing').toBe(true);
    expect(physics.shotLine({ x: 11.2, y: 5.0, z: 4 }, { x: 18, y: 5.0, z: 4 }), 'stopped by the half wall at a crouch').toBe(false);
    physics.free();
  });
});

describe("the same row entered from the street (2026-12-24): doors from the court to the locker rooms and on to the pool", () => {
  // The pool hall's own frame is 16 m east of the row's middle; the gym's court runs west from its end wall at x 4.
  const row = (pool: Record<string, string>, wing: Record<string, string>, end: Record<string, string>, portal: boolean) => {
    const at = (id: string, piece: string, x: number, y: number, rotation: Rotation, options: Record<string, string>): SetPiecePlacement => ({ id, piece, x, y, z: 0, rotation, mirror: false, pack: 'collegiate', overrides: { options } });
    return mapOf([
      at('bay0', 'setpiece.gym_bay', -1, 0, 0, {}),
      at('east', 'setpiece.gym_entrance', 0, 2, 2, { upper: 'door', ...end }),
      at('wing', 'setpiece.pool_locker_wing', 1, 0, 0, wing),
      at('pool', 'setpiece.pool_hall', 2, 0, 0, { fit: 'matches', ...pool }),
      ...(portal ? [at('portal', 'setpiece.stone_portal', 2, -1, 0, {})] : []),
    ]);
  };
  const today = () => row({ entry: 'west' }, {}, {}, false);
  const after = (pool: Record<string, string> = {}) => row({ entry: 'street', ...pool }, { ways: 'doors' }, { doors: 'lockers_side' }, true);
  /** The metres of a bot's path from a to b (Infinity: no path that ends there). */
  const metres = (nav: NavWorld, a: P3, b: P3): number => {
    const path = nav.findPath(v(a), v(b));
    if (!path || Math.hypot(path.at(-1)!.x - b[0], path.at(-1)!.y - b[1], path.at(-1)!.z - b[2]) > 1.2) return Infinity;
    return path.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - path[i - 1]!.x, p.y - path[i - 1]!.y, p.z - path[i - 1]!.z) : 0), 0);
  };
  const STREET: P3 = [16, 0, -13];
  const DECK: P3 = [16, 1.5, 1.3];
  const COURT: P3 = [-8, 0, 8];
  const SOUTH: P3 = [7.2, 0, 1.5];
  const NORTH: P3 = [7.2, 0, 14.6];
  const LANDING: P3 = [16, 0.25, -2.7];
  const RAMP_TOP: P3 = [26.4, 1.5, 4.6];

  it('the short ways are short, and what one could reach before one still reaches', { timeout: 300_000 }, () => {
    const [was, now] = [navOf(today()), navOf(after())];
    expect(metres(now, STREET, DECK), 'from the street to the deck').toBeLessThan(17);
    expect(metres(was, STREET, DECK), 'before').toBeGreaterThan(30);
    for (const [name, room] of [['south', SOUTH], ['north', NORTH]] as const) {
      expect(metres(now, COURT, room), `from the court to the ${name} locker room`).toBeLessThan(19);
      expect(metres(was, COURT, room), `before, ${name}`).toBeGreaterThan(metres(now, COURT, room) + 1);
    }
    expect(metres(now, SOUTH, LANDING), 'from the south locker room to the landing').toBeLessThan(13);
    expect(metres(now, NORTH, [13.5, 1.5, 15.5]), 'from the north locker room to the deck').toBeLessThan(10);
    expect(metres(now, LANDING, RAMP_TOP), 'up the ramp').toBeLessThan(18);
    // Down to the court, the gallery over the pool from the balcony, and the stair from outside: kept.
    for (const [a, b] of [[DECK, COURT], [COURT, DECK], [COURT, [8, 4, 8]], [[1, 0, 21], [8, 4, 8]], [[-1.75, 0, -7], COURT]] as [P3, P3][]) expect(metres(now, a, b), `${a} to ${b}`).toBeLessThan(80);
    was.destroy();
    now.destroy();
  });

  it.each(['level', 'ends'])("no bot swims to get out: from the deck's far end the way to every door stays dry, and the ladder still leads out of the water (depth: %s)", { timeout: 120_000 }, (depth) => {
    const map = after({ depth });
    const level = buildMapGeometry(map);
    const physics = new PhysicsWorld([...level, ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    // (As a match builds it: with the climbs out of the water over the pool's edge, which is what makes a swim a short cut.)
    const nav = buildMapNav(map, level, physics, [], { gravity: 1, fallDamage: true });
    expect(nav.parkour.filter((l) => l.kind === 'up' && l.start.y < 0.5 && l.end.y > 1.3).length, 'climbs out of the water').toBeGreaterThan(4);
    // (With a shallow end a bot may wade a corner of it, down the steps and out over the edge, up to its knees: no deeper.)
    const wet = (p: Vec3) => p.x > 15 && p.x < 25 && p.y < (depth === 'ends' ? 0.65 : 1.05) && p.z > 2.5 && p.z < 24.5;
    for (const x of [16, 18, 20, 22, 24]) for (const to of [STREET, [-1.75, 0, -7] as P3, COURT, SOUTH, NORTH]) for (const [a, b] of [[[x, 1.5, 26] as P3, to], [to, [x, 1.5, 26] as P3]] as [P3, P3][]) {
      const path = nav.findPath(v(a), v(b))!;
      const swum = path.reduce((sum, p, i) => {
        const [q, n] = [path[i - 1] ?? p, Math.ceil(Math.hypot(p.x - (path[i - 1] ?? p).x, p.z - (path[i - 1] ?? p).z) / 0.1)];
        return sum + Array.from({ length: n }, (_, k) => wet({ x: q.x + ((p.x - q.x) * k) / n, y: q.y + ((p.y - q.y) * k) / n, z: q.z + ((p.z - q.z) * k) / n })).filter(Boolean).length * 0.1;
      }, 0);
      expect(swum, `${a} to ${b}: metres through the water`).toBe(0);
    }
    nav.destroy();
    const [ladders, liquids] = [mapLadders(map.entities), mapLiquids(map.entities)];
    const ladder = ladders.find((l) => wet({ ...l.pos, y: 0 }))!;
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
      const body = physics.createPlayerCollider();
      let s: MoveState = { pos: { x: ladder.pos.x + Math.sin(ladder.yaw) * 1.5, y: 0.05, z: ladder.pos.z + Math.cos(ladder.yaw) * 1.5 }, velY: 0, grounded: true };
      for (let k = 0; k < 300 && s.pos.y < 1.45; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: ladder.yaw + Math.PI }, 1, undefined, 1, { scale, ladders, liquids });
      expect(s.pos.y, `${size}: up the ladder onto the deck`).toBeGreaterThan(1.45);
      physics.removeCollider(body);
    }
    physics.free();
  });

  it('with a shallow end whoever is in the water walks out of it, every size, from everywhere and without a jump', () => {
    const map = after({ depth: 'ends' });
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const [ladders, liquids] = [mapLadders(map.entities), mapLiquids(map.entities)];
    const bottom = (x: number, z: number) => 1.4 - (physics.raycastWorld({ x, y: 1.4, z }, { x: 0, y: -1, z: 0 }, 4) ?? 9);
    // 1.4 m deep under the board, 0.7 m at the other end, and no step on the way there that one can't walk up.
    expect(bottom(20, 5), 'the deep end').toBeCloseTo(0, 2);
    expect(bottom(20, 20), 'the shallow end').toBeCloseTo(0.7, 2);
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
      const body = physics.createPlayerCollider();
      for (const x of [15.6, 20, 24.4]) for (const z of [3.2, 8, 13.5, 19]) {
        let s: MoveState = { pos: { x, y: bottom(x, z) + 0.05, z }, velY: 0, grounded: true };
        let k = 0;
        for (; k < 7 * TICK_RATE && !(s.pos.z > 24.5 && s.pos.y > 1.45); k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: 0 }, 1, undefined, 1, { scale, ladders, liquids });
        expect(s.pos.y, `${size} from ${x}, ${z}: on the deck after ${(k / TICK_RATE).toFixed(1)} s`).toBeGreaterThan(1.45);
      }
      physics.removeCollider(body);
    }
    physics.free();
  });

  it('there is a way from the street to the deck without a step', () => {
    const map = after();
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const floor = (x: number, z: number) => 2.6 - (physics.raycastWorld({ x, y: 2.6, z }, { x: 0, y: -1, z: 0 }, 4) ?? 9);
    // Over the portal's step, the landing, up along the south wall, round the level corner and along the east wall; and out of the locker room.
    for (const way of [[[16, -6.7], [16, -2.4], [26.4, -2.4], [26.4, 6]], [[10, -2.3], [16, -2.3]]] as [number, number][][]) {
      let last = floor(...way[0]!);
      for (let i = 1; i < way.length; i++) {
        const [[ax, az], [bx, bz]] = [way[i - 1]!, way[i]!];
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
        for (let k = 1; k <= n; k++) {
          const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
          const y = floor(x, z);
          expect(Math.abs(y - last), `a step at ${x.toFixed(2)}, ${z.toFixed(2)}: ${last.toFixed(3)} to ${y.toFixed(3)}`).toBeLessThan(0.02);
          last = y;
        }
      }
    }
    expect(floor(26.4, 6)).toBeCloseTo(1.5, 2);
    // Two of the largest bodies pass each other between the steps from the hall and the water (the top step's edge stands 6 mm proud).
    for (const z of [6, 10, 14.5]) for (const x of [12.98, 14, 14.98]) expect(Math.abs(floor(x, z) - 1.5), `the deck at ${x}, ${z}`).toBeLessThan(0.01);
    physics.free();
  });

  it('every step of both flights has its dark edge, on the step and not beside it', () => {
    const map = after();
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const floor = (x: number, z: number) => 2.6 - (physics.raycastWorld({ x, y: 2.6, z }, { x: 0, y: -1, z: 0 }, 4) ?? 9);
    const edges = map.entities.flatMap((e) => (e.kind === 'block' && e.tint === '#7a2730' && e.size[1] < 0.11 ? [e] : []));
    const tops = edges.map((e) => e.position[1] + e.size[1]);
    expect(tops.map((y) => +(y - 0.006).toFixed(2)).sort()).toEqual([0.25, 0.5, 0.5, 0.75, 0.75, 1, 1, 1.25, 1.25, 1.5, 1.5]);
    edges.forEach((e, i) => {
      // The flights rise to +x (from the hall) and to +z (from the street): the thin side of an edge says which.
      const [dx, dz] = e.size[0] < e.size[2] ? [1, 0] : [0, 1];
      const off = Math.min(e.size[0], e.size[2]) / 2 + 0.05;
      const at = (k: number) => floor(e.position[0] + dx * off * k, e.position[2] + dz * off * k);
      expect(tops[i]! - at(1), `the tread behind the edge at ${tops[i]!.toFixed(3)}`).toBeCloseTo(0.006, 3);
      expect(tops[i]! - at(-1), `the drop before the edge at ${tops[i]!.toFixed(3)}`).toBeCloseTo(0.256, 3);
    });
    physics.free();
  });

  it('the steps in the hall run from wall to wall, the opening in their middle', () => {
    const map = after();
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const floor = (x: number, z: number) => 2.6 - (physics.raycastWorld({ x, y: 2.6, z }, { x: 0, y: -1, z: 0 }, 4) ?? 9);
    // The hall is 7 m wide between its walls (z 4.5 to 11.5), the opening to the pool 5 m (z 5.5 to 10.5).
    for (const [x, y] of [[10.5, 0.25], [10.92, 0.5], [11.34, 0.75]] as const) for (const z of [4.55, 5.4, 8, 10.6, 11.45]) expect(floor(x, z), `the step at ${x}, ${z}`).toBeCloseTo(y, 2);
    for (const z of [5.55, 8, 10.45]) expect(floor(11.78, z), `the step in the opening at ${z}`).toBeCloseTo(1, 2);
    physics.free();
  });

  it("the showers are our own pairs: each partition stops a shot, and every body steps in and out", () => {
    const map = after();
    const props = map.entities.flatMap((e) => (e.kind === 'prop' ? [e] : []));
    expect(props.filter((e) => e.model.startsWith('prop.hm_')).map((e) => e.model), 'nothing of the old household pack in the new choice').toEqual([]);
    const pairs = props.filter((e) => e.model === 'kit.sport.fittings' && e.variant === 12);
    expect(pairs.map((e) => +e.position[2].toFixed(2)).sort((a, b) => a - b), 'one pair in each locker room').toEqual([1.1, 17.5]);
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    for (const pair of pairs) for (const side of [-1, 1]) {
      const [x, z] = [pair.position[0], pair.position[2] + side * 0.52];
      for (const y of [0.3, 1.2, 2.1]) for (const dir of [-1, 1]) expect(physics.raycastWorld({ x, y, z }, { x: 0, y: 0, z: dir }, 2), `the partition beside the stall at ${z.toFixed(2)}, ${y} m up`).toBeCloseTo(0.5, 1);
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const body = physics.createPlayerCollider();
        let s: MoveState = { pos: { x: x - 1.15, y: 0.02, z }, velY: 0, grounded: true };
        for (let k = 0; k < 40; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: Math.PI / 2 }, 1, undefined, 1, { scale });
        expect(s.pos.x, `${size}: in at ${z.toFixed(2)}`).toBeGreaterThan(x - 0.1);
        for (let k = 0; k < 40; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: -Math.PI / 2 }, 1, undefined, 1, { scale });
        expect(s.pos.x, `${size}: out again at ${z.toFixed(2)}`).toBeLessThan(x - 0.9);
        physics.removeCollider(body);
      }
    }
    physics.free();
  });

  it('nobody in the hall looks at a toilet, and every body gets to both', () => {
    const map = after();
    const toilets = map.entities.flatMap((e) => (e.kind === 'prop' && e.model === 'prop.hh_toilet' ? [e.position] : [])).sort((a, b) => a[2] - b[2]);
    expect(toilets).toHaveLength(2);
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    for (const [x, , z] of toilets) for (let a = 4.5; a < 10.2; a += 0.4) for (let b = 4.7; b < 11.4; b += 0.4) {
      expect(physics.shotLine({ x: a, y: 1.6, z: b }, { x: x - 0.45, y: 0.5, z }), `the toilet at ${z.toFixed(1)} from ${a.toFixed(1)}, ${b.toFixed(1)}`).toBe(false);
    }
    // The south one at the end of the showers' aisle, the north one beside the steps.
    for (const [from, yaw, there] of [[{ x: 9.85, y: 0.02, z: -1.9 }, 0, (p: Vec3) => toilets[0]![2] - p.z], [{ x: 9, y: 0.02, z: toilets[1]![2] }, Math.PI / 2, (p: Vec3) => toilets[1]![0] - 0.8 - p.x]] as const) {
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const body = physics.createPlayerCollider();
        let s: MoveState = { pos: { ...from }, velY: 0, grounded: true };
        for (let k = 0; k < 120; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw }, 1, undefined, 1, { scale });
        expect(there(s.pos), `${size}: to the toilet, from ${from.x}, ${from.z}`).toBeLessThan(0.1);
        physics.removeCollider(body);
      }
    }
    physics.free();
  });

  it('a small, a usual and a large body walk every way, both ways, upright', { timeout: 300_000 }, () => {
    const map = after();
    const solid = [...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)];
    const physics = new PhysicsWorld(solid, mapTerrainMesh(map));
    const nav = navOf(map);
    const pairs: [P3, P3][] = [[COURT, SOUTH], [COURT, NORTH], [COURT, DECK], [SOUTH, LANDING], [NORTH, [13.5, 1.5, 15.5]], [STREET, DECK], [LANDING, RAMP_TOP], [[-1.75, 0, -7], COURT]];
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
      const body = physics.createPlayerCollider();
      for (const [from, to] of pairs.flatMap(([a, b]) => [[a, b], [b, a]] as [P3, P3][])) {
        const path = nav.findPath(v(from), v(to), 0, false, 0, false, scale > 1.1)!;
        let s: MoveState = { pos: { x: path[0]!.x, y: path[0]!.y + 0.1, z: path[0]!.z }, velY: 0, grounded: true };
        let next = 1;
        for (let k = 0; k < 1800 && next < path.length; k++) {
          const t = path[next]!;
          if (Math.hypot(t.x - s.pos.x, t.z - s.pos.z) < 0.35) next++;
          else s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw: Math.atan2(t.x - s.pos.x, t.z - s.pos.z) }, 1, undefined, 1, { scale });
        }
        expect(next, `${size}: ${from} to ${to} stops at ${s.pos.x.toFixed(2)}, ${s.pos.y.toFixed(2)}, ${s.pos.z.toFixed(2)}`).toBe(path.length);
      }
      physics.removeCollider(body);
    }
    nav.destroy();
    physics.free();
  });
});

describe("the gym's front: its mezzanine's floor ends inside the round tower (St. Jasper's, 2026-12-24)", () => {
  it('no corner of it stands out of the wall, and it has no hole', () => {
    const map = withPiece('setpiece.gym_front', 0);
    const physics = new PhysicsWorld([...buildMapGeometry(map), ...blockBoxes(map, true)], mapTerrainMesh(map));
    const top = (x: number, z: number, from: number) => from - (physics.raycastWorld({ x, y: from, z }, { x: 0, y: -1, z: 0 }, from + 1) ?? from + 1);
    // Outside, in the corner between the tower and the line of the walls: no floor, and at its foot the tower's stone over the hall's boards.
    for (const [x, z] of [[-3.55, -3.55], [-3.4, -3.4], [-3.55, -3.1], [-3.1, -3.55], [-3.95, -3.95], [-0.6, -3.95], [-3.95, -0.6]] as const) expect(top(x, z, 6), `outside, at ${x}, ${z}`).toBeCloseTo(0.15, 2);
    // Inside, from wall to wall but for the stair's opening and the doors' recess.
    for (let x = -3.5; x < 3.95; x += 0.2) for (let z = -3.5; z < 19.4; z += 0.2) {
      if ((x < -1.2 && z > 12.7) || (x < -3.25 && z > 6.2 && z < 9.8) || (x < -1.5 && z < -1.5 && Math.hypot(x + 1.5, z + 1.5) > 2.45)) continue;
      expect(top(x, z, 3.5), `the floor at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(2.99);
    }
    physics.free();
  });
});

describe("the gym's front: its roof ends at the round tower when asked to (St. Jasper's, 2026-12-30)", () => {
  const roofs = (map: MapDocument) => map.entities.filter((e) => e.kind === 'prop' && e.model.startsWith('kit.roof.vault'));
  const W = mirrorWidth(library.pieces.get('setpiece.gym_front')!);
  it('a copy that says nothing keeps the square end; cut to the tower the other end stands in the same place, mirrored too', () => {
    for (const mirror of [false, true]) {
      const [plain, square, cut] = ([{}, { roofCorner: 'square' }, { roofCorner: 'tower' }] as Record<string, string>[]).map((o) => roofs(withPiece('setpiece.gym_front', 0, mirror, o)));
      expect(plain).toEqual(square);
      expect(plain).toMatchObject([{ model: 'kit.roof.vault_bay', variant: 4 }]);
      expect(cut).toMatchObject([{ model: mirror ? 'kit.roof.vault_end_tower_mirrored' : 'kit.roof.vault_end_tower' }]);
      expect({ ...cut![0], id: '', model: '', variant: 0 }).toEqual({ ...plain![0], id: '', model: '', variant: 0 });
    }
  });

  it("solid up to the tower's stone and no further, in every turn and mirrored", () => {
    for (const rotation of ROTATIONS) for (const mirror of [false, true]) for (const roofCorner of ['square', 'tower']) {
      const map = withPiece('setpiece.gym_front', rotation, mirror, { roofCorner });
      const physics = new PhysicsWorld([...buildMapGeometry(map), ...blockBoxes(map, true)], mapTerrainMesh(map));
      const top = (x: number, z: number) => {
        const p = place({ x, y: 11, z }, rotation, mirror, W);
        return 11 - (physics.raycastWorld(p, { x: 0, y: -1, z: 0 }, 12) ?? 12);
      };
      const where = `${roofCorner}, turn ${rotation}${mirror ? ', mirrored' : ''}`;
      // Past the stone on the diagonal: the old corner; with the cut end, down to the tower's foot.
      for (const [x, z] of [[-3.7, -3.7], [-3.5, -3.5], [-3.9, -3.2], [-3.2, -3.9]] as const) {
        if (roofCorner === 'square') expect(top(x, z), `${where} at ${x}, ${z}`).toBeGreaterThan(7.9);
        else expect(top(x, z), `${where} at ${x}, ${z}`).toBeLessThan(0.2);
      }
      // Round the tower on the hall's side, a hand from its stone: the roof, with no gap.
      for (let a = -0.15; a < Math.PI / 2 + 0.15; a += 0.05) expect(top(-1.5 + 2.62 * Math.cos(a), -1.5 + 2.62 * Math.sin(a)), `${where} at ${a.toFixed(2)}`).toBeGreaterThan(8);
      physics.free();
    }
  });
});

describe("the Pool Locker Wing's way in to its stair, from outside", () => {
  const id = 'setpiece.pool_locker_wing';
  /** In each turn: how far (m) a standing player gets in a second and a half, from one point of the piece straight towards another. */
  const inEveryTurn = (check: (walked: (from: P3, ahead: P3) => number, turned: string) => void) => {
    const W = mirrorWidth(library.pieces.get(id)!);
    for (const rotation of ROTATIONS) {
      const map = withPiece(id, rotation);
      const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
      check((a, b) => {
        const [from, ahead] = [place(v(a), rotation, false, W), place(v(b), rotation, false, W)];
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: { ...from }, velY: 0, grounded: true };
        for (let i = 0; i < 90; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(ahead.x - from.x, ahead.z - from.z) });
        physics.removeCollider(collider);
        return Math.hypot(s.pos.x - from.x, s.pos.z - from.z);
      }, `turned ${rotation}`);
      physics.free();
    }
  };
  // From 2.5 m west of its wall, straight at it.
  const inAt = (z: number): [P3, P3] => [[-6.5, 0.02, z], [-5.5, 0.02, z]];
  it('a standing player walks in, in every turn', () => {
    // At a point that was open before 2026-12-22 too (z 20 to 22.1 then: the Archway's pier wasn't there).
    inEveryTurn((walked, turned) => expect(walked(...inAt(21.4)), turned).toBeGreaterThan(4.5));
  });
  it('it is 2.1 m clear; beside it the wall stands, and nobody gets under the stair behind it; in every turn', () => {
    inEveryTurn((walked, turned) => {
      for (const z of [20.75 + PLAYER.radius, 22.85 - PLAYER.radius]) expect(walked(...inAt(z)), `${turned}, in at ${z}`).toBeGreaterThan(4.5);
      for (const z of [20.3, 26]) expect(walked(...inAt(z)), `${turned}, against the wall at ${z}`).toBeLessThan(2.6);
      // From inside, north to the stair's side: solid from the wall's end on (z 22.85; its first two steps reach over it).
      expect(walked([-1.75, 0.02, 21.4], [-1.75, 0.02, 22.4]), `${turned}, at the stair's side`).toBeLessThan(22.85 - PLAYER.radius - 21.4 + 0.02);
    });
  });
  it('its stone corner column stands on the ground, in every turn', () => {
    for (const rotation of ROTATIONS) {
      const columns = buildFacades(withPiece(id, rotation)).filter((f) => /Column/.test(f.piece));
      const above = columns.filter((c) => c.at[1] > 0.05);
      expect(above.length, `turned ${rotation}`).toBeGreaterThan(0);
      for (const { at } of above) expect(columns.some((c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < 0.05 && Math.abs(c.at[1]) < 0.05), `turned ${rotation}: under the column at ${at.map((n) => n.toFixed(2)).join(', ')}`).toBe(true);
    }
  });
});

describe("Lantern Hall's doorway into its annex", () => {
  // The rounded end's floor stops inside its own wall, 25 cm short of the annex's (seen as a strip of grass, 28 Dec 2026).
  it.each(ROTATIONS)('a floor all the way through, no strip of ground between the two (turn %i)', (rotation) => {
    const at = (piece: string, z: number, options: Record<string, string>): SetPiecePlacement => {
      const [x, zz] = rotateXZ(0, z, rotation);
      return { id: piece.slice(9), piece, x: Math.round(x), y: Math.round(zz), z: 0, rotation, mirror: false, pack: 'collegiate', overrides: { options } };
    };
    const map = mapOf([at('setpiece.library_faceted_end', 0, { plan: 'rounded', annex: 'north' }), at('setpiece.gable_annex', 2, {})]);
    const boxes = buildMapGeometry(map).filter((b) => b.kind !== 'prop' && !b.pitch && !b.roll && !b.yaw);
    const bare: string[] = [];
    for (let x = 3.05; x < 4.96; x += 0.1) {
      for (let z = 11.03; z < 13.4; z += 0.05) {
        const p = place({ x, y: 0, z }, rotation, false, 2);
        if (!boxes.some((b) => p.x > b.min[0] && p.x < b.max[0] && p.z > b.min[2] && p.z < b.max[2] && b.max[1] > -0.01 && b.max[1] < 0.7)) bare.push(`${x.toFixed(2)},${z.toFixed(2)}`);
      }
    }
    expect(bare).toEqual([]);
  });
});

describe('what the campus pieces are made of, and what they cost', () => {
  const made = (id: string, options?: Record<string, string>) => {
    const def = library.pieces.get(id)!;
    const { tiles, entities } = setPieceParts({ id: 'p_1234', piece: id, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) }, def, 'core.castle', library);
    const n = (k: string) => entities.filter((e) => e.kind === k).length;
    return { tiles: tiles.length, entities: entities.length, blocks: n('block'), props: n('prop'), lights: n('light'), doors: n('door'), water: n('water'), ladders: n('ladder'), tileIds: [...new Set(tiles.map((t) => t.tile))].sort() };
  };
  it('each is the tiles, blocks, props and lights it says (entities as placed, for the budget)', () => {
    // Office fronts (the default, the owner's photo 8): the reeded glass front, caps, rails, posts, the floor, pictures.
    expect(made('setpiece.admin_bay')).toMatchObject({ tiles: 2, blocks: 31, props: 10, lights: 1, doors: 0, entities: 42 });
    expect(made('setpiece.admin_bay', { hall: 'plain', offices: 'shut' })).toMatchObject({ blocks: 38, props: 5, entities: 44 });
    expect(made('setpiece.admin_bay', { hall: 'reception' })).toMatchObject({ blocks: 36, props: 11, entities: 48 });
    // Plain walls, as first built.
    expect(made('setpiece.admin_bay', { fit: 'plain' })).toMatchObject({ tiles: 2, blocks: 14, props: 10, lights: 1, doors: 0, entities: 25 });
    expect(made('setpiece.admin_bay', { fit: 'plain', hall: 'plain', offices: 'shut' })).toMatchObject({ props: 5, entities: 20 });
    expect(made('setpiece.admin_bay', { fit: 'plain', hall: 'reception' })).toMatchObject({ props: 11, entities: 26 });
    expect(made('setpiece.library_bay')).toMatchObject({ tiles: 2, blocks: 0, props: 6, lights: 1, entities: 7, tileIds: ['core.hall_tall'] });
    expect(made('setpiece.library_porch')).toMatchObject({ tiles: 1, props: 1, lights: 1, entities: 2, tileIds: ['core.porch_round'] });
    expect(made('setpiece.chapel_bay')).toMatchObject({ tiles: 2, blocks: 6, props: 4, lights: 1, entities: 11 });
    expect(made('setpiece.chapel_chancel')).toMatchObject({ tiles: 2, blocks: 9, props: 5, lights: 2, entities: 16 });
    expect(made('setpiece.chapel_aisle')).toMatchObject({ tiles: 1, props: 0, lights: 0, tileIds: ['core.platform'] });
    expect(made('setpiece.chapel_west_front')).toMatchObject({ tiles: 2, props: 0, lights: 1, tileIds: ['core.platform'] });
    expect(made('setpiece.chapel_narthex')).toMatchObject({ tiles: 2, blocks: 9, props: 2, lights: 2, entities: 13, tileIds: ['core.stair_spiral'] });
    expect(made('setpiece.chapel_narthex', { height: 'two' })).toMatchObject({ tiles: 2, blocks: 4, props: 2, lights: 2, entities: 8, tileIds: ['core.stair_spiral'] });
    // (Both its stairs' roofs, and no more blocks than before it had them: the front wall is one, its doorway cut in it.)
    expect(made('setpiece.chapel_narthex_wide')).toMatchObject({ tiles: 6, blocks: 9, props: 2, lights: 2, entities: 13 });
    // The altar's end under tiles, a barred window for its side door: a roof, a gable on its foot and a coping a side for two parapets, four bars.
    expect(made('setpiece.chapel_great_bay', { inside: 'altar', south: 'side_door', north: 'east_door' })).toMatchObject({ tiles: 5, blocks: 68, props: 7, lights: 5 });
    expect(made('setpiece.chapel_great_bay', { inside: 'altar', south: 'side_window', north: 'east_door', ends: 'lean_to', rose: 'framed' })).toMatchObject({ tiles: 5, blocks: 76, props: 7, lights: 5 });
    // The gallery's end: the middle aisle open costs three props more than the wall across (a rail, two windows; the crest only moves).
    expect(made('setpiece.chapel_great_bay', { inside: 'gallery', south: 'west_end', north: 'west_end' })).toMatchObject({ tiles: 6, props: 8, lights: 4 });
    expect(made('setpiece.chapel_great_bay', { inside: 'gallery', south: 'west_end', north: 'west_end', screen: 'aisle' })).toMatchObject({ tiles: 6, props: 11, lights: 4 });
    expect(made('setpiece.chapel_great_rear_roof')).toMatchObject({ tiles: 5, blocks: 14, props: 0, lights: 0, entities: 14 });
    expect(made('setpiece.chapel_great_rear')).toMatchObject({ tiles: 3, blocks: 24, props: 0, lights: 0, entities: 24, tileIds: ['core.building_corner_round', 'core.door_front_pointed'] });
    expect(made('setpiece.gym_bay')).toMatchObject({ tiles: 3, props: 1, lights: 1, blocks: 8, entities: 10 });
    expect(made('setpiece.gym_bay', { look: 'trusses', court: 'none' })).toMatchObject({ tiles: 3, props: 1, lights: 1, entities: 2 });
    expect(made('setpiece.gym_bay', { scoreboard: 'hung' })).toMatchObject({ blocks: 15, entities: 17 });
    expect(made('setpiece.gym_bay', { hoops: 'side', court: 'centre' })).toMatchObject({ blocks: 8 + 18 + 2 * 8 });
    expect(made('setpiece.gym_bay', { bleachers: 'both', end: 'east' })).toMatchObject({ props: 4, entities: 13 });
    expect(made('setpiece.gym_entrance')).toMatchObject({ tiles: 3, blocks: 2, ladders: 2, props: 2, lights: 1, entities: 7 });
    expect(made('setpiece.pool_hall')).toMatchObject({ tiles: 8, blocks: 11, water: 1, ladders: 1, props: 1, lights: 2, entities: 16 });
    // Step 14: the pool from a locker wing and set for matches; the gym's front; the locker wing; the east end's upper door.
    expect(made('setpiece.pool_hall', { entry: 'west', fit: 'matches' })).toMatchObject({ tiles: 8, blocks: 12, water: 1, ladders: 1, props: 13, lights: 2, entities: 29 });
    expect(made('setpiece.gym_front')).toMatchObject({ tiles: 3, blocks: 119, props: 19, lights: 5, entities: 143 });
    expect(made('setpiece.gym_front', { lights: 'few' })).toMatchObject({ lights: 1, entities: 139 });
    // 2026-12-30, the roof's corner cut to the tower: one end for the other.
    expect(made('setpiece.gym_front', { roofCorner: 'tower' })).toMatchObject({ tiles: 3, blocks: 119, props: 19, lights: 5, entities: 143 });
    expect(made('setpiece.pool_locker_wing', { lights: 'few' })).toMatchObject({ lights: 1, entities: 33 });
    expect(made('setpiece.pool_locker_wing')).toMatchObject({ tiles: 7, blocks: 18, props: 14, lights: 4, entities: 36, tileIds: ['core.room', 'core.stairwell_open_under'] });
    expect(made('setpiece.gym_entrance', { upper: 'door' })).toMatchObject({ tiles: 3, blocks: 2, ladders: 2, props: 2, lights: 1, entities: 7 });
    // 2026-12-24, the pool from the street: 22 blocks more in the hall and 16 in the wing (11 of them the steps' edges, 6 the showers' partitions), 1 for the pair of side doors, 6 for the portal.
    expect(made('setpiece.pool_hall', { entry: 'street', fit: 'matches' })).toMatchObject({ tiles: 8, blocks: 34, water: 1, ladders: 1, props: 13, lights: 2 });
    // 2026-12-27, a shallow and a deep end: 4 blocks more (the shallow floor, the slope, two steps), 2 props more (three depth marks for a pair of starting blocks).
    expect(made('setpiece.pool_hall', { entry: 'street', fit: 'matches', depth: 'ends' })).toMatchObject({ tiles: 8, blocks: 38, water: 1, ladders: 1, props: 15, lights: 2 });
    expect(made('setpiece.pool_locker_wing', { ways: 'doors' })).toMatchObject({ tiles: 7, blocks: 34, props: 12, lights: 4 });
    expect(made('setpiece.gym_entrance', { doors: 'lockers' })).toMatchObject({ tiles: 3, blocks: 2, ladders: 2, props: 2, lights: 1 });
    expect(made('setpiece.gym_entrance', { doors: 'lockers_side' })).toMatchObject({ tiles: 3, blocks: 3, ladders: 2, props: 2, lights: 1 });
    expect(made('setpiece.stone_portal')).toMatchObject({ tiles: 0, blocks: 6, lights: 2 });
    expect(made('setpiece.stone_portal', { step: 'none' })).toMatchObject({ tiles: 0, blocks: 5, lights: 2 });
    for (const foot of ['stone', 'red']) expect(made('setpiece.stone_portal', { step: 'none', top: 'gable', foot })).toMatchObject({ tiles: 0, blocks: 17, props: 2, lights: 2 });
  });
  it("the pool's water fills its basin (turned with the piece) and the deck stands over it", () => {
    for (const rotation of ROTATIONS) {
      const map = withPiece('setpiece.pool_hall', rotation);
      const water = map.entities.filter((e) => e.kind === 'water');
      expect(water).toHaveLength(1);
      const w = water[0] as Extract<MapDocument['entities'][number], { kind: 'water' }>;
      const [cx, cz] = rotateXZ(4, 13.5, rotation);
      expect(w.position[0]).toBeCloseTo(cx);
      expect(w.position[2]).toBeCloseTo(cz);
      // 10 m across, 22 m long, its long way along the piece's z whatever the turn.
      expect([...w.size].sort((a, b) => a - b)).toEqual([1.4, 10, 22]);
      expect(rotation % 2 === 0 ? w.size[2] : w.size[0]).toBe(22);
    }
  });
});
