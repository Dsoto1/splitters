// Set pieces in play (docs/SET_PIECES_PLAN.md): what the expansion builds is what the exploded map builds (collision,
// navigation), no two drawn faces share a plane anywhere in a map of every piece (the z-fighting audit), and shots,
// players and bots go through every arch and doorway of the carriageways and along the skybridges, while the stone
// round them stops them. The new kit pieces collide by tile and edge geometry (the arch edge, the vaulted ceiling).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  isPropGroup,
  DOOR,
  PhysicsWorld,
  SIDE_DIRS,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildOccupancy,
  builtInSetPieces,
  coplanarOverlaps,
  doorLeaves,
  edgeSegments,
  emptyInput,
  explodeSetPieceCommand,
  initPhysics,
  loadMap,
  mapLadders,
  resolveEdge,
  serializeMap,
  setPiecePorts,
  stepMovement,
  visibleFaces,
  type MapDocument,
  type MapEntity, type OBox,
  type MoveState,
  type Rotation,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type Side,
  type TilePlacement,
  type Vec3,
  type WorldBox,
} from '../src/index.ts';
import { EDGE_SHAPES } from '../src/content/edgeStyles.generated.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * The pieces with open sides (no wall of their own at a port): setPieces3.test.ts proves their ways through,
 * setPieces4.test.ts the command bunker's gates and the gatehouse's arches (MAP 21), and setPieces5.test.ts the
 * brainstorm list's open ones (catwalks, the overlook, the dock, the arena, the bunker cluster, the plaza, the ramp
 * junction) and MAP 21's sea wall and its breach; setPiecesAcademy.test.ts the dormitory bays; tunnelFamily.test.ts
 * the Lit Tunnel Run; setPiecesUrban.test.ts the Urban family (the porch, the bus shelter, the parking deck, the concrete
 * frames, the bandstand, the shop unit with its open pavement).
 */
const OPEN_SIDED = [
  // The campus family (setPiecesCampus.test.ts walks them): bays and ends whose halls run out of an open side, and the
  // round porch (an open tile round its round room).
  'setpiece.admin_bay',
  'setpiece.admin_entry_bay',
  'setpiece.chapel_bay',
  'setpiece.chapel_chancel',
  'setpiece.chapel_narthex',
  'setpiece.chapel_narthex_wide',
  'setpiece.chapel_aisle',
  'setpiece.chapel_west_front',
  // The great chapel's bay and front (its doors stand in walls of blocks, its nave runs on into the next bay).
  'setpiece.chapel_great_bay',
  'setpiece.chapel_great_front',
  // Its low range's roof (a roof and the end wall's piers) and what stands before the range (buttresses, two turrets).
  'setpiece.chapel_great_rear_roof',
  'setpiece.chapel_great_rear',
  // The barracks hall's middle: its corridor runs out of both ends on every floor, its front door is an open arch.
  'setpiece.barracks_centre',
  'setpiece.gym_bay',
  'setpiece.gym_entrance',
  // St. Jasper's step 14: the gym's front (its front wall built of blocks) and the locker wing (its gym side left to the
  // gym's wall): walked in setPiecesCampus.test.ts, the wing between the gym and the pool too.
  'setpiece.gym_front',
  'setpiece.pool_locker_wing',
  'setpiece.library_bay', 'setpiece.library_bay_2', 'setpiece.library_end_bay_2', 'setpiece.library_faceted_end',
  'setpiece.library_porch',
  'setpiece.arena_arcade',
  'setpiece.arena_attic',
  'setpiece.arena_bay_podium',
  'setpiece.arena_bay_tier',
  'setpiece.arena_corner',
  'setpiece.arena_corner_gate',
  'setpiece.arena_vomitorium',
  'setpiece.bandstand',
  'setpiece.bunker_cluster',
  'setpiece.bus_shelter',
  'setpiece.cage_block',
  'setpiece.cage_lift',
  'setpiece.catwalk_bridge_2',
  'setpiece.catwalk_bridge_3',
  'setpiece.catwalk_bridge_4',
  'setpiece.city_gate_wall',
  // The classroom bay (setPiecesAcademy.test.ts): the hall runs out of each end between partitions, as the dorm bays'.
  'setpiece.classroom_bay',
  'setpiece.classroom_entry_bay',
  'setpiece.cliff_stair_gate',
  'setpiece.cliff_stair_grand',
  // The clock tower (setPiecesAcademy.test.ts walks in at its door and up to the belfry): its door is in the tile's own
  // stone walls, not a tile's edge.
  'setpiece.clock_tower',
  // Forward (St. Jasper's step 14): the same tower, its back hall open-sided (walked there too).
  'setpiece.clock_tower_forward',
  'setpiece.command_bunker',
  'setpiece.concrete_frame',
  // A tower of blocks: its door is in its own block walls, not a tile's edge (setPiecesAcademy.test.ts walks it).
  'setpiece.corner_tower_square',
  // A round turret of blocks, solid (setPiecesAcademy.test.ts walks round it).
  'setpiece.corner_turret_round',
  'setpiece.concrete_frame_2',
  'setpiece.courtyard_gate_wall',
  'setpiece.crossroads_plaza',
  // The dormitory bays (setPiecesAcademy.test.ts): the hall runs out of each end between partitions, no doorway of a tile's.
  'setpiece.dorm_bay',
  'setpiece.dorm_bay_closed',
  'setpiece.dorm_bay_end',
  'setpiece.dorm_corner_bay',
  'setpiece.dorm_entry_bay',
  // St. Jasper's step 7c (setPiecesAcademy.test.ts walks them): both stand open against a hall's doorway on their north side.
  'setpiece.entrance_porch',
  // The Broad Porch, the same way: open to the paving, a doorway behind it. Bots and players of every size walk it in
  // setPieceCampusFronts.test.ts.
  'setpiece.broad_porch',
  'setpiece.gate_tower_front',
  'setpiece.dorm_office_bay', 'setpiece.gable_wing', 'setpiece.gable_annex',
  'setpiece.hall_centre',
  // The Honors Wall (setPieceRoofLookout.test.ts walks it): two steps up to a wall, open on three sides.
  'setpiece.honors_wall',
  'setpiece.landing_craft_beached',
  'setpiece.loading_dock',
  // The officer's apartment (setPiecesAcademy.test.ts): open to the hall beside it, its arch between blocks.
  'setpiece.officer_end_bay',
  'setpiece.parking_deck_bay',
  'setpiece.parking_deck_ramp',
  'setpiece.porch',
  'setpiece.ramp_junction',
  // The mess hall bay (setPiecesAcademy.test.ts): the hall runs on out of each end, as the classroom bays'.
  'setpiece.refectory_bay',
  // The serving bay and the kitchen (setPiecesAcademy.test.ts, "a mess hall's kit"): bays of the same hall.
  'setpiece.refectory_kitchen',
  'setpiece.refectory_servery',
  // The Roof Lookout (setPieceRoofLookout.test.ts walks it): a platform on a flat roof, open on three sides.
  'setpiece.roof_lookout',
  // The Roof Tower Room (setPieceRoofTower.test.ts walks it): two doorways of its own, no walled port.
  'setpiece.roof_tower',
  // The Arched Window Heads (setPieceHallFront.test.ts): looks on a hall's walls, hung from its roof; nothing to walk through.
  'setpiece.window_heads',
  'setpiece.sea_wall',
  'setpiece.sea_wall_breach',
  'setpiece.shop_unit',
  // The Basement Stair Bay (setPiecesAcademy.test.ts): the hall runs through between walls of its own, as the stair ends'.
  'setpiece.stair_down_bay',
  'setpiece.stair_end_bay',
  'setpiece.stair_end_bay_3',
  'setpiece.stair_end_bay_arched',
  'setpiece.stair_end_bay_bridge',
  'setpiece.stair_end_bay_roof',
  'setpiece.stair_end_bay_tower',
  // A stone front to stand before a doorway (setPiecesCampus.test.ts): blocks in the open, no wall of its own.
  'setpiece.stone_portal',
  'setpiece.sunken_arena',
  'setpiece.temple_pylon',
  'setpiece.twin_stair_overlook',
  ...['bend', 'end', 'jog', 'junction', 'straight'].flatMap((s) => [`setpiece.trench_${s}`, `setpiece.trench_${s}_sandbag`]),
  'setpiece.tunnel_bend',
  'setpiece.tunnel_cross',
  'setpiece.tunnel_hatch',
  'setpiece.tunnel_junction',
  // (The chamber's openings, closed or joined: tunnelFamilies5.test.ts.)
  'setpiece.tunnel_lit_chamber',
  'setpiece.tunnel_lit_run',
  // (A ladder between a tunnel and the field, or between two levels: tunnelElevation.test.ts, tunnelLadderBots.test.ts.)
  'setpiece.tunnel_riser',
  'setpiece.tunnel_shaft',
  'setpiece.tunnel_straight',
  // The rappelling tower: a tower of blocks, its door in its own block walls (rappelTower.test.ts walks it up and down).
  'setpiece.rappel_tower',
].sort();

const library = builtInSetPieces();
const yard = (id: string, x: number, y: number, z = 0): TilePlacement => ({ id, tile: 'core.yard', x, y, z, rotation: 0 });
const room = (id: string, x: number, y: number, z = 0, extra: Partial<TilePlacement> = {}): TilePlacement => ({ id, tile: 'core.room', x, y, z, rotation: 0, ...extra });
/** A street running east-west (open ground: no walls between streets). */
const street = (id: string, x: number, y: number): TilePlacement => ({ id, tile: 'core.street', x, y, z: 0, rotation: 1 });

/** A placement as the tests give it: turn and mirror optional. */
type PieceIn = Omit<SetPiecePlacement, 'mirror' | 'rotation'> & Partial<Pick<SetPiecePlacement, 'mirror' | 'rotation'>>;

/** A map of these tiles and set pieces (theme Castle Keep: Collegiate Gothic), spawn on the first tile. */
function mapOf(tiles: TilePlacement[], pieces: PieceIn[], theme = 'core.castle'): MapDocument {
  const t0 = tiles[0]!;
  const map = makeMap(tiles, [[t0.x * 8, t0.z * 4, t0.y * 8]]);
  return { ...map, classicStructure: { ...map.classicStructure, theme }, setPieces: pieces.map((p) => ({ ...p, rotation: p.rotation ?? 0, mirror: p.mirror ?? false })) };
}

const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
};

/** The carriageway at (0, 0), turned and mirrored, with a yard at each end of the passage and a room at each side. */
function gate(piece: 'setpiece.carriageway_1' | 'setpiece.carriageway_2', rotation: Rotation = 0, mirror = false): MapDocument {
  const wide = piece === 'setpiece.carriageway_2' ? 2 : 1;
  // Unturned the passage runs north-south over cells x 0..wide-1: yards north and south, rooms east and west.
  const local: [number, number, string][] = [];
  for (let x = 0; x < wide; x++) local.push([x, 1, 'yard'], [x, -1, 'yard']);
  local.push([-1, 0, 'room'], [wide, 0, 'room']);
  const turn = (x: number, y: number): [number, number] => {
    let [a, b] = mirror ? [wide - 1 - x, y] : [x, y];
    for (let i = 0; i < rotation; i++) [a, b] = [b, -a];
    return [a, b];
  };
  const tiles = local.map(([x, y, kind], i) => {
    const [a, b] = turn(x, y);
    return kind === 'yard' ? yard(`yard_${i}`, a, b) : room(`room_${i}`, a, b);
  });
  return mapOf(tiles, [{ id: 'gate_piece', piece, x: 0, y: 0, z: 0, rotation, mirror }]);
}

/** Walk along +z (yaw 0) or another facing for `ticks` from `from`. */
function walk(physics: PhysicsWorld, from: Vec3, yaw: number, ticks = 300): MoveState {
  const collider = physics.createPlayerCollider();
  let s: MoveState = { pos: { ...from }, velY: 0, grounded: true };
  for (let i = 0; i < ticks; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw });
  physics.removeCollider(collider);
  return s;
}

describe('set pieces build what their exploded parts build', () => {
  it('collision boxes, trim and navigation from the expansion equal those from the exploded map', () => {
    const doc = mapOf(
      [room('east', 3, 0), room('west', -2, 0), room('bldg_1', 6, 4, 1), room('bldg_2', 6, 8, 1), yard('south', 0, -1), yard('north', 0, 1)],
      [
        { id: 'gate_a', piece: 'setpiece.carriageway_2', x: 0, y: 0, z: 0, rotation: 0, pack: 'collegiate' },
        { id: 'bridge_a', piece: 'setpiece.skybridge_3', x: 6, y: 5, z: 1, rotation: 0, mirror: true },
        { id: 'gate_b', piece: 'setpiece.carriageway_1', x: -6, y: -6, z: 0, rotation: 1, mirror: true, pack: 'gothic' },
      ],
    );
    const asPlayed = played(doc);
    let exploded = doc;
    for (const p of doc.setPieces!) {
      const r = explodeSetPieceCommand(exploded, p.id);
      if ('error' in r) throw new Error(r.error);
      exploded = applyCommand(exploded, r.command);
    }
    const asExploded = played(exploded);
    expect(serializeMap(asExploded)).toBe(serializeMap(asPlayed));
    expect(buildMapGeometry(asExploded)).toEqual(buildMapGeometry(asPlayed));
    expect(buildMapDecor(asExploded)).toEqual(buildMapDecor(asPlayed));
    const a = NavWorld.build(buildMapGeometry(asPlayed));
    const b = NavWorld.build(buildMapGeometry(asExploded));
    for (const [from, to] of [
      [{ x: 0, y: 0, z: -8 }, { x: 0, y: 0, z: 8 }],
      [{ x: 24, y: 0, z: 0 }, { x: -16, y: 0, z: 0 }],
      [{ x: 48, y: 4, z: 32 }, { x: 48, y: 4, z: 64 }],
    ] as const) expect(a.findPath(from, to)).toEqual(b.findPath(from, to));
    a.destroy();
    b.destroy();
  });
});

describe('z-fighting audit over every set piece', () => {
  it('a map of every shipped piece, in each turn, mirrored and not, in packs with facades: no coplanar overlaps left', { timeout: 120_000 }, () => {
    const pieces: SetPiecePlacement[] = [];
    let n = 0;
    const packs = ['collegiate', 'military', 'medieval', 'orbital'];
    // Pieces wider than 4 cells (the Arena Corner, 9 × 9) each in a map of their own, one per turn and mirror.
    const wide = (def: SetPieceDefinition) => Math.max(...def.footprint.cells.flat()) - Math.min(...def.footprint.cells.flat()) >= 4;
    for (const def of library.pieces.values()) {
      for (const rotation of [0, 1, 2, 3] as Rotation[]) {
        for (const mirror of def.mirror === 'free' ? [false, true] : [false]) {
          if (wide(def)) {
            const map = played(mapOf([room('home', -30, -30)], [{ id: 'piece_wide', piece: def.id, x: 0, y: 0, z: 0, rotation, mirror, pack: packs[rotation % packs.length] }]));
            const boxes: WorldBox[] = [...buildMapGeometry(map), ...buildMapDecor(map)];
            const left = coplanarOverlaps(boxes, { faces: visibleFaces(boxes) });
            expect(left.slice(0, 5).map((o) => `${def.id} ${rotation} ${mirror}: ${boxes[o.a]!.sourceId} / ${boxes[o.b]!.sourceId} at ${o.center.map((v) => v.toFixed(2))}`)).toEqual([]);
            continue;
          }
          // 8 cells apart, 16 a row: the largest pieces (the command bunker, 4 × 4) turn about their anchor into the cells behind it.
          pieces.push({ id: `piece_${n}`, piece: def.id, x: (n % 20) * 8 - 80, y: Math.floor(n / 20) * 8 - 96, z: def.id.includes('skybridge') ? 1 : 0, rotation, mirror, pack: packs[n % packs.length] });
          n++;
        }
      }
    }
    // In maps of 96 placements each, every piece where the one map had it: all of them as played are over a map's
    // entities (4,096 then) since the dormitory bays (47 parts a bay, in eight turns).
    for (let i = 0; i < pieces.length; i += 96) {
      const map = played(mapOf([room('home', -10, -10)], pieces.slice(i, i + 96)));
      const boxes: WorldBox[] = [...buildMapGeometry(map), ...buildMapDecor(map)];
      const faces = visibleFaces(boxes);
      const left = coplanarOverlaps(boxes, { faces });
      expect(left.slice(0, 5).map((o) => `${boxes[o.a]!.kind} ${boxes[o.a]!.sourceId} / ${boxes[o.b]!.kind} ${boxes[o.b]!.sourceId} at ${o.center.map((v) => v.toFixed(2))} (${o.area.toFixed(3)} m²)`)).toEqual([]);
    }
  });

  it('carriageways between buildings and skybridges meeting them: no coplanar overlaps left', () => {
    for (const rotation of [0, 1] as Rotation[]) {
      const map = played(gate('setpiece.carriageway_2', rotation, rotation === 1));
      const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
      expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
    }
    const bridge = played(mapOf([room('bldg_a', 0, -1, 1, { options: { facade: 'collegiate_stone' } }), room('bldg_b', 0, 2, 1, { options: { facade: 'gothic_stone' } }), room('bldg_a0', 0, -1), room('bldg_b0', 0, 2)], [{ id: 'bridge_1', piece: 'setpiece.skybridge_2', x: 0, y: 0, z: 1 }]));
    const boxes = [...buildMapGeometry(bridge), ...buildMapDecor(bridge)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
  });
});

describe('the carriageway: shots, players and bots pass its arches and doorways; its stone stops them', () => {
  it('shots go through both arches under the curve, and stop on the piers and the stone over the arch', () => {
    for (const piece of ['setpiece.carriageway_1', 'setpiece.carriageway_2'] as const) {
      const physics = new PhysicsWorld(buildMapGeometry(played(gate(piece))));
      const lanes = piece === 'setpiece.carriageway_1' ? [0] : [0, 8];
      for (const cx of lanes) {
        // Through the whole passage, south to north (z -6 to +6 is 12 m: the yards beyond are open).
        for (const [u, y] of [[0, 1.4], [0, 3.2], [-1.9, 2.8], [1.9, 2.8], [-1.5, 0.9], [1.5, 3], [0.8, 3.22], [-2.35, 2.72], [2.35, 2.72]]) {
          const hit = physics.raycastHit({ x: cx + u!, y: y!, z: -6 }, { x: 0, y: 0, z: 1 }, 12);
          expect(hit === null || hit.dist > 11.9, `${piece} lane ${cx}: a shot at u ${u}, ${y} m stopped at ${hit?.dist}`).toBe(true);
        }
        // Into the stone: a pier beside the opening, the spandrel over the crown. The yard beyond the arch builds the
        // same arch on its side (as it would a doorway), so the stone starts at its face, 1.5 m on.
        for (const [u, y] of [[3.2, 1.5], [-3.2, 1.5], [0, 3.6], [2.45, 2.95]]) {
          const hit = physics.raycastHit({ x: cx + u!, y: y!, z: -6 }, { x: 0, y: 0, z: 1 }, 12);
          expect(hit, `${piece} lane ${cx}: a shot at u ${u}, ${y} m went through`).not.toBeNull();
          expect(hit!.dist).toBeGreaterThan(1.4);
          expect(hit!.dist).toBeLessThan(2.1);
        }
      }
    }
  });

  it('shots go through the side doorways; the doors close them and open clear of them', () => {
    const map = played(gate('setpiece.carriageway_1'));
    const physics = new PhysicsWorld(buildMapGeometry(map));
    for (const [z, y] of [[0, 1.5], [-1.3, 0.4], [1.3, 2.8]]) {
      // From the west room through both doorways into the east room (16 m), with no door in the static level.
      const hit = physics.raycastHit({ x: -8, y: y!, z: z! }, { x: 1, y: 0, z: 0 }, 16);
      expect(hit === null || hit.dist > 11.4, `doorway at z ${z}, ${y} m`).toBe(true);
    }
    const doors = map.entities.filter((e): e is Extract<MapEntity, { kind: 'door' }> => e.kind === 'door');
    expect(doors).toHaveLength(2);
    for (const d of doors) {
      expect(d.style).toBe('oak');
      // Shut, its leaf fills the 3 m doorway; open, it stands at its post, out of the doorway but for its own thickness
      // (the door turns a quarter: its leaf runs along z).
      const reach = (leaf: OBox) => Math.abs(Math.sin(leaf.yaw)) * leaf.half.x + Math.abs(Math.cos(leaf.yaw)) * leaf.half.z;
      for (const leaf of doorLeaves(d, 0)) expect(Math.abs(leaf.center.z - d.position[2]) + reach(leaf)).toBeLessThanOrEqual(DOOR.width / 2 + 1e-6);
      for (const leaf of doorLeaves(d, 1)) expect(Math.abs(leaf.center.z - d.position[2]) - reach(leaf)).toBeGreaterThanOrEqual(DOOR.width / 2 - leaf.half.z - 1e-6);
    }
  });

  it('players walk through the passage in every turn and mirror, and through its doorways into the buildings', () => {
    for (const rotation of [0, 1, 2, 3] as Rotation[]) {
      for (const mirror of [false, true]) {
        const map = played(gate('setpiece.carriageway_1', rotation, mirror));
        const physics = new PhysicsWorld(buildMapGeometry(map));
        // Along the passage, which runs north-south turned by `rotation`: forward is local +z.
        const yaw = -rotation * (Math.PI / 2);
        const [sx, sz] = [-Math.sin(yaw) * 9, -Math.cos(yaw) * 9];
        const end = walk(physics, { x: sx, y: 0, z: sz }, yaw);
        expect(Math.hypot(end.pos.x - sx, end.pos.z - sz), `turned ${rotation} ${mirror}: walked from the yard through the arches`).toBeGreaterThan(14);
      }
    }
    const physics = new PhysicsWorld(buildMapGeometry(played(gate('setpiece.carriageway_2'))));
    // East-west through both side doorways and the wide passage, beside its column (yaw π/2 faces +x).
    expect(walk(physics, { x: -8, y: 0, z: 1 }, Math.PI / 2, 420).pos.x).toBeGreaterThan(18);
    // Straight into the column: stopped in front of it.
    expect(walk(physics, { x: -2, y: 0, z: 0 }, Math.PI / 2).pos.x).toBeLessThan(3.6);
    // Into a pier: stopped.
    expect(walk(physics, { x: 3.2, y: 0, z: -9 }, 0).pos.z).toBeLessThan(-4.2);
  });

  it("bots' paths go through the passage end to end, and through the doorways", () => {
    for (const piece of ['setpiece.carriageway_1', 'setpiece.carriageway_2'] as const) {
      for (const rotation of [0, 1] as Rotation[]) {
        const map = played(gate(piece, rotation));
        const nav = NavWorld.build(buildMapGeometry(map));
        const along = (z: number): Vec3 => (rotation ? { x: z, y: 0, z: 0 } : { x: 0, y: 0, z });
        const path = nav.findPath(along(-9), along(9));
        expect(path, `${piece} ${rotation}`).not.toBeNull();
        const last = path!.at(-1)!;
        expect(Math.hypot(last.x - along(9).x, last.z - along(9).z), `${piece} ${rotation}: reached the far yard`).toBeLessThan(1);
        // Every point of the path stays in the passage's lanes or the yards: it went through, not round.
        const wide = piece === 'setpiece.carriageway_2' ? 16 : 8;
        for (const p of path!) expect(Math.abs(rotation ? p.z : p.x) < wide, `${piece}: ${JSON.stringify(p)}`).toBe(true);
        // West room to east room, through both doorways.
        const across = (x: number): Vec3 => (rotation ? { x: 0, y: 0, z: -x } : { x, y: 0, z: 0 });
        const side = nav.findPath(across(-8), across(wide));
        expect(side && Math.hypot(side.at(-1)!.x - across(wide).x, side.at(-1)!.z - across(wide).z) < 1, `${piece} ${rotation}: through the doorways`).toBe(true);
        nav.destroy();
      }
    }
  });
});

describe('the skybridge: between two buildings on level 1, nothing underneath', () => {
  /** Rooms at both ends on level 1 (on rooms on the ground), the bridge between them over a street running east-west. */
  const bridged = (piece: string, cells: number) =>
    mapOf([room('bldg_a', 0, -1, 1), room('bldg_b', 0, cells, 1), room('bldg_a0', 0, -1), room('bldg_b0', 0, cells), street('under_w', -1, 0), street('under', 0, 0), street('under_e', 1, 0)], [{ id: 'bridge_1', piece, x: 0, y: 0, z: 1 }]);

  it('players walk from one building to the other along it; shots go through its windows and doors; the street passes under it', () => {
    for (const [piece, cells] of [['setpiece.skybridge_2', 2], ['setpiece.skybridge_3', 3], ['setpiece.skybridge_4', 4]] as const) {
      const map = played(bridged(piece, cells));
      const physics = new PhysicsWorld(buildMapGeometry(map));
      const end = walk(physics, { x: 0, y: 4, z: -8 }, 0, 240 + cells * 100);
      expect(end.pos.z, piece).toBeGreaterThan(cells * 8);
      expect(end.pos.y).toBeGreaterThan(3.9);
      // Through both end doorways, the length of the bridge (static level: no door leaves, no glass panes).
      const along = physics.raycastHit({ x: 0, y: 5.5, z: -8 }, { x: 0, y: 0, z: 1 }, cells * 8 + 12);
      expect(along === null || along.dist > cells * 8 + 7, piece).toBe(true);
      // Across, through a window on each side (sill 0.9, head 2.5 over the bridge's floor at 4 m).
      const across = physics.raycastHit({ x: -10, y: 5.7, z: 1.75 }, { x: 1, y: 0, z: 0 }, 20);
      expect(across === null || across.dist > 19, `${piece} windows`).toBe(true);
      // Under it: the street runs on under the bridge, open from the road to the bridge's underside; the bridge builds
      // nothing below its deck.
      const under = physics.raycastHit({ x: -10, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }, 20);
      expect(under === null || under.dist > 19.9, `${piece}: the street under it`).toBe(true);
      expect(buildMapGeometry(map).filter((b) => b.sourceId.startsWith('sp_bridge_1_') && b.min[1] < 3.4)).toEqual([]);
      const nav = NavWorld.build(buildMapGeometry(map));
      const path = nav.findPath({ x: 0, y: 4, z: -8 }, { x: 0, y: 4, z: cells * 8 });
      expect(path && path.at(-1)!.z > cells * 8 - 1, `${piece}: bots path along it`).toBe(true);
      nav.destroy();
    }
  });

  it('its windows have glass from the role pack; its doors meet the buildings at their level', () => {
    const map = played(bridged('setpiece.skybridge_2', 2));
    const glass = map.classicStructure.tiles.filter((t) => t.id.startsWith('sp_')).flatMap((t) => Object.values(t.glass ?? {}));
    expect(glass).toEqual(['breakable', 'breakable', 'breakable', 'breakable']);
    const doors = map.entities.filter((e) => e.kind === 'door');
    expect(doors.map((d) => d.position)).toEqual([[0, 4, -4], [0, 4, 12]]);
  });
});

describe('every ladder of every piece, in every turn and mirror, is a way up', () => {
  it('a player at its foot climbs it, and stands on the floor it leads to', () => {
    const TOP = 0.6;
    let climbed = 0;
    for (const def of library.pieces.values()) {
      if (!def.parts.some((q) => q.kind === 'ladder')) continue;
      for (const options of [{}, ...(def.options ?? []).flatMap((o) => o.choices.map((c) => ({ [o.name]: c.value })))]) {
        for (const rotation of [0, 1, 2, 3] as Rotation[]) {
          for (const mirror of def.mirror === 'none' ? [false] : [false, true]) {
            const map = played({ ...makeMap([]), setPieces: [{ id: 'piece', piece: def.id, x: 0, y: 0, z: 0, rotation, mirror, overrides: { options } }] });
            const ladders = mapLadders(map.entities);
            const physics = new PhysicsWorld(buildMapGeometry(map), null);
            for (const l of ladders) {
              const [fx, fz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
              const collider = physics.createPlayerCollider();
              let s: MoveState = { pos: { x: l.pos.x + fx * 0.6, y: l.pos.y + 0.05, z: l.pos.z + fz * 0.6 }, velY: 0, grounded: true };
              let up = false;
              for (let i = 0; i < 60 * (6 + l.height / 3) && !up; i++) {
                s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: l.yaw + Math.PI }, 1, 1 / 60, 1, { ladders });
                up = (s.pos.x - l.pos.x) * fx + (s.pos.z - l.pos.z) * fz < -0.9 && s.pos.y > l.pos.y + l.height - TOP;
              }
              expect(up, `${def.id} ${JSON.stringify(options)} turned ${rotation}${mirror ? ' mirrored' : ''}: up to ${(s.pos.y - l.pos.y).toFixed(2)} of ${l.height} m`).toBe(true);
              climbed++;
            }
            physics.free();
          }
        }
      }
    }
    expect(climbed).toBeGreaterThan(100);
  });
});

// Every way through every piece (as propOpenings.test.ts proves for props): each port, in every turn and mirror, with a
// room built beyond it so it meets a doorway or the arch, is open in the physics world across all of its opening, and
// players and bots go through it.
describe('every port of every piece, in every turn and mirror, is a way through', () => {
  const OUT: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };
  /** Facing (yaw) that walks from beyond a port's side back into the piece. */
  const INWARD: Record<Side, number> = { N: Math.PI, S: 0, E: -Math.PI / 2, W: Math.PI / 2 };
  const turns = (mirror: 'free' | 'none') => ([0, 1, 2, 3] as Rotation[]).flatMap((rotation) => (mirror === 'free' ? [false, true] : [false]).map((m) => [rotation, m] as const));

  /** The piece at (0, 0) on its level (a skybridge on level 1), and a room beyond each of its ports, at the port's level. */
  function withNeighbours(id: string, rotation: Rotation, mirror: boolean) {
    const def = library.pieces.get(id)!;
    const p: SetPiecePlacement = { id: 'piece_ports', piece: id, x: 0, y: 0, z: id.startsWith('setpiece.skybridge') ? 1 : 0, rotation, mirror };
    const ports = setPiecePorts(p, def);
    const beyond = new Map<string, TilePlacement>();
    for (const port of ports) {
      const [dx, dy] = SIDE_DIRS[port.side];
      const key = `${port.x + dx},${port.y + dy},${port.z}`;
      if (!beyond.has(key)) beyond.set(key, room(`next_${beyond.size}`, port.x + dx, port.y + dy, port.z));
    }
    return { map: played(mapOf([...beyond.values()], [p])), ports };
  }
  /** A point on a port's side: `u` along it (world x on a north or south side, z on an east or west one), `v` out of the piece, `y` over its level's floor. */
  const onSide = (port: { x: number; y: number; z: number; side: Side }, u: number, v: number, y: number): Vec3 => {
    const [dx, dy] = SIDE_DIRS[port.side];
    const [cx, cz] = [port.x * 8 + dx * 4, port.y * 8 + dy * 4];
    return dx !== 0 ? { x: cx + dx * v, y: port.z * 4 + y, z: cz + u } : { x: cx + u, y: port.z * 4 + y, z: cz + dy * v };
  };
  /** The widest opening an edge style leaves from the floor up (a doorway, an arch), in metres; 0 for none. */
  const floorOpening = (style: string) => (EDGE_SHAPES[style as keyof typeof EDGE_SHAPES]?.openings ?? []).filter((o) => o[2] === 0).reduce((w, o) => Math.max(w, o[1] - o[0]), 0);
  /**
   * The pieces whose every port is a doorway or an arch in a wall of their own (a room built beyond it): these tests
   * shoot and walk through each. Pieces with open sides (trenches, the grand stair, the arena's seating and arcades,
   * tunnels, hatches) have their own in setPieces3.test.ts.
   */
  const walled = [...library.pieces.values()].filter((def) => {
    if (!def.ports.length) return false;
    // Not the locker wing, though its stair's way in is an arch of its own: its gym side is the gym's wall, and its way
    // out to the pool deck stands 1.5 m up its steps. Bots and a player walk it in setPiecesCampus.test.ts.
    if (def.id === 'setpiece.pool_locker_wing') return false;
    // Walled by the piece itself: each port is a wall style of its own with nothing built beyond it (an open tile's side
    // is no wall at all, whatever a neighbour builds there).
    const p: SetPiecePlacement = { id: 'piece_alone', piece: def.id, x: 0, y: 0, z: def.id.startsWith('setpiece.skybridge') ? 1 : 0, rotation: 0, mirror: false };
    const { cells } = buildOccupancy(played(mapOf([room('far_room', 40, 40)], [p])));
    return setPiecePorts(p, def).every((port) => resolveEdge(cells, port.x, port.y, port.z, port.side) !== 'none');
  });

  it('covers every piece with walled ports; the open-sided ones are proved on their own', () => {
    expect(walled.length).toBeGreaterThanOrEqual(14);
    // (A prop group is never placed as a set piece: propGroups.test.ts.)
    const own = [...library.pieces.values()].filter((d) => !isPropGroup(d) && !walled.includes(d)).map((d) => d.id).sort();
    expect(own).toEqual(OPEN_SIDED);
  });

  it("the static collision leaves each opening open: rays straight through pass wherever the port's own walls do", { timeout: 240_000 }, () => {
    let rays = 0;
    for (const def of walled) {
      for (const [rotation, mirror] of turns(def.mirror)) {
        const { map, ports } = withNeighbours(def.id, rotation, mirror);
        // The tiles' and edges' collision: the guard stones and the column are blocks kept beside the ways through on
        // purpose (the walks below go past them).
        const blocks = new Set(map.entities.filter((e) => e.kind === 'block').map((e) => e.id));
        const physics = new PhysicsWorld(buildMapGeometry(map).filter((b) => !blocks.has(b.sourceId)));
        const { cells } = buildOccupancy(map);
        for (const port of ports) {
          const [dx, dy] = SIDE_DIRS[port.side];
          const style = resolveEdge(cells, port.x, port.y, port.z, port.side);
          const where = `${def.id} ${rotation} ${mirror}: port ${JSON.stringify(port)}`;
          if (port.kind === 'door') expect(style, where).toBe('door');
          else expect(floorOpening(style), `${where}: ${style} leaves an opening from the floor`).toBeGreaterThanOrEqual(3);
          // What both sides of the wall build there (a point within 5 cm of either is too close to call).
          const walls = [...edgeSegments(style, 4, 4), ...edgeSegments(resolveEdge(cells, port.x + dx, port.y + dy, port.z, OUT[port.side]), 4, 4)];
          const wall = (u: number, y: number) => walls.some(([u0, u1, y0, y1]) => u > u0 - 0.05 && u < u1 + 0.05 && y > y0 - 0.05 && y < y1 + 0.05);
          let open = 0;
          for (let u = -3.875; u < 3.9; u += 0.25) {
            for (let y = 0.1; y < 3.45; y += 0.15) {
              if (wall(u, y)) continue;
              const from = onSide(port, u, -0.75, y);
              const to = onSide(port, u, 0.75, y);
              const hit = physics.raycastHit(from, { x: (to.x - from.x) / 1.5, y: 0, z: (to.z - from.z) / 1.5 }, 1.5);
              expect(hit, `${def.id} turned ${rotation}${mirror ? ' mirrored' : ''}: the ${port.kind} at ${port.x}, ${port.y}, level ${port.z}, side ${port.side}, is shut at u ${u}, ${y.toFixed(2)} m`).toBeNull();
              open++;
            }
          }
          expect(open, `${def.id}: the ${port.kind} at ${JSON.stringify(port)} has a way through`).toBeGreaterThan(120);
          rays += open;
        }
      }
    }
    expect(rays).toBeGreaterThan(40_000);
  });

  it('players walk through each port from the room beyond, and bots find a path', { timeout: 240_000 }, () => {
    for (const def of walled) {
      for (const [rotation, mirror] of turns(def.mirror)) {
        const { map, ports } = withNeighbours(def.id, rotation, mirror);
        const geometry = buildMapGeometry(map);
        const physics = new PhysicsWorld(geometry);
        const nav = NavWorld.build(geometry);
        for (const port of ports) {
          const where = `${def.id} turned ${rotation}${mirror ? ' mirrored' : ''}: the ${port.kind} at ${port.x}, ${port.y}, level ${port.z}, side ${port.side}`;
          // From 2.5 m into the room beyond, straight at the middle of the port, for two seconds.
          const end = walk(physics, onSide(port, 0, 2.5, 0.02), INWARD[port.side], 120);
          const inside = (end.pos.x - onSide(port, 0, 0, 0).x) * SIDE_DIRS[port.side][0] + (end.pos.z - onSide(port, 0, 0, 0).z) * SIDE_DIRS[port.side][1];
          expect(inside, `${where}: walked through`).toBeLessThan(-1.5);
          expect(Math.abs(end.pos.y - port.z * 4), `${where}: on the floor`).toBeLessThan(0.3);
          // Bots: from the middle of the room beyond to 2 m inside the piece's cell (its middle may hold a column).
          const [dx, dy] = SIDE_DIRS[port.side];
          const target: Vec3 = onSide(port, 0, -2, 0);
          const path = nav.findPath({ x: (port.x + dx) * 8, y: port.z * 4, z: (port.y + dy) * 8 }, target);
          expect(path, `${where}: a bot's path`).not.toBeNull();
          expect(Math.hypot(path!.at(-1)!.x - target.x, path!.at(-1)!.z - target.z), `${where}: the path gets there`).toBeLessThan(1);
        }
        nav.destroy();
      }
    }
  });
});
