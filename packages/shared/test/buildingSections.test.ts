// (LONG-BUILDING) A building of more levels or parts than a piece of the map format holds, in sections: together they
// are the building in one piece, each within the format's limits, and an edit makes only what it touches again.
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyCommand,
  asOne,
  BUILDING_LIMITS,
  buildingAt,
  buildingsOn,
  buildMapGeometry,
  builtInSetPieces,
  emptyInput,
  initPhysics,
  mapTerrainMesh,
  navLinks,
  PhysicsWorld,
  stepMovement,
  ceilingCommand,
  copyDifferences,
  coplanarOverlaps,
  copySelection,
  deckCommand,
  derivationOf,
  deleteCommand,
  digBasementCommand,
  doorCommand,
  dressBuildingCommand,
  dressCopyCommand,
  duplicateCommand,
  EditHistory,
  eraseCommand,
  expandSetPieces,
  flatOf,
  holeCommand,
  inWhole,
  loadMap,
  makeUniqueCommand,
  RESOURCE_BUDGETS,
  mirrorSetPieceCommand,
  moveCommand,
  newMapDocument,
  newTerrain,
  openingCommand,
  pasteCommand,
  placeStructureCommand,
  pieceAsItStands,
  piecesFor,
  postCommand,
  roomCommand,
  rotateCommand,
  seatCommand,
  sectionsWith,
  serializeMap,
  setRoofCommand,
  stairCommand,
  stepsCommand,
  structureCopies,
  terrainUnderFloors,
  updateStructureCommand,
  wallAt,
  wallCommand,
  withStructuresReseated,
  type EditCommand,
  MapDocument,
  type MapEdge,
  type MapEntity,
  type MoveState,
  type StructurePlace,
} from '../src/index.ts';
import { wholesOf } from '../src/editor/buildingSections.ts';
import { NavWorld, initNavigation } from '../src/match.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
type Step = (doc: MapDocument) => { command: EditCommand } | { error: string };
const blank = (): MapDocument => {
  const d = newMapDocument('Long buildings');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const made = (steps: readonly Step[], doc: MapDocument = blank()): MapDocument => {
  for (const [i, step] of steps.entries()) {
    const r = step(doc);
    if ('error' in r) throw new Error(`step ${i + 1}: ${r.error}`);
    doc = applyCommand(doc, r.command);
  }
  return doc;
};
const room = (x: number, y: number, w: number, d: number, level: number, kind: 'room' | 'floor' = 'room'): Step => (doc) => roomCommand(doc, { x0: x, y0: y, x1: x + w - 1, y1: y + d - 1 }, level, kind);
const tower = (x: number, y: number, n: number, from: number, to: number): Step[] => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => room(x, y, n, n, from < to ? from + i : from - i));
const walled = (x0: number, y0: number, n: number, level: number): Step => (doc) =>
  wallCommand(doc, Array.from({ length: n * (n - 1) }, (_, i): MapEdge[] => [{ bay: [x0 + (i % (n - 1)), y0 + Math.floor(i / (n - 1))], side: 'E' }, { bay: [x0 + Math.floor(i / (n - 1)), y0 + (i % (n - 1))], side: 'N' }]).flat(), level);

// The parts of a map as played: slabs and beams by the metre they cover (a cut divides them), every other part as it is.
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
function asPlayed(doc: MapDocument): { parts: string[]; slabs: Map<string, number> } {
  const slabs = new Map<string, number>();
  const parts: string[] = [];
  const { map } = expandSetPieces(doc, lib);
  for (const e of map.entities) {
    const at = [e.position[0], e.position[1], e.position[2]].map(r3).join();
    if (e.kind === 'block' && e.size[1] <= 0.5 && e.size[0] >= 2 && e.size[2] >= 2 && !e.pitch && !e.roll) {
      const b = e as Block;
      for (let x = b.position[0] - b.size[0] / 2 + 1; x < b.position[0] + b.size[0] / 2; x += 2)
        for (let z = b.position[2] - b.size[2] / 2 + 1; z < b.position[2] + b.size[2] / 2; z += 2) {
          const k = `${r3(x)},${r3(b.position[1])},${r3(z)} ${b.material}`;
          slabs.set(k, (slabs.get(k) ?? 0) + 1);
        }
      continue;
    }
    // (The beam under a hanging floor's edge is as long as the floor: by the metre too.)
    if (e.kind === 'block' && e.size[1] === 0.25 && Math.min(e.size[0], e.size[2]) === 0.3 && Math.max(e.size[0], e.size[2]) % 4 === 0 && !e.pitch && !e.roll) {
      const along = e.size[0] > e.size[2] ? 0 : 2;
      for (let d = -e.size[along] / 2 + 2; d < e.size[along] / 2; d += 4) {
        const at = [...e.position];
        at[along]! += d;
        const k = `beam ${at.map(r3).join()} ${along}`;
        slabs.set(k, (slabs.get(k) ?? 0) + 1);
      }
      continue;
    }
    const { id: _id, position: _p, ...rest } = e as MapEntity & { size?: unknown };
    parts.push(`${at} ${JSON.stringify(Object.fromEntries(Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1))))}`);
  }
  return { parts: parts.sort(), slabs };
}
/** Nothing one has that the other hasn't. */
function alike(a: ReturnType<typeof asPlayed>, b: ReturnType<typeof asPlayed>): void {
  const less = (p: readonly string[], q: readonly string[]) => {
    const left = [...q];
    return p.filter((v) => {
      const i = left.indexOf(v);
      if (i >= 0) left.splice(i, 1);
      return i < 0;
    });
  };
  const [sa, sb] = [a, b].map((x) => [...x.slabs].map(([k, n]) => `${k} x${n}`));
  expect({ more: [...less(a.parts, b.parts), ...less(sa!, sb!)], missing: [...less(b.parts, a.parts), ...less(sb!, sa!)] }).toEqual({ more: [], missing: [] });
}
const sections = (doc: MapDocument) => (doc.setPieces ?? []).length;
/** The sections together are the building in one piece, each inside the format's limits; the map saves and opens again. */
function whole(doc: MapDocument): void {
  const [a, b] = [asPlayed(doc), asPlayed(asOne(doc))];
  alike(a, b);
  expect([...a.slabs].filter(([, n]) => n !== 1)).toEqual([]);
  for (const d of doc.setPieceDefs ?? []) for (const l of BUILDING_LIMITS) expect(l.count(d), l.refused).toBeLessThanOrEqual(l.most);
  const back = loadMap(serializeMap(doc));
  expect(back.ok).toBe(true);
  // (Opened again, its sections make the same building.)
  if (back.ok) expect(asPlayed(back.map)).toEqual(a);
}
/** The same steps with a piece holding only so many parts: cuts through all sorts of buildings, not only tall ones. */
const PARTS = BUILDING_LIMITS.find((l) => /parts/.test(l.refused))! as { most: number };
afterEach(() => {
  PARTS.most = 1024;
});
const furnished: Step[] = [
  room(0, 0, 6, 5, 0),
  (d) => wallCommand(d, [0, 1, 2, 3, 4].map((y): MapEdge => ({ bay: [2, y], side: 'E' })), 0),
  (d) => openingCommand(d, { bay: [2, 1], side: 'E' }, 0, 'door'),
  (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 0, 'windows', true),
  (d) => stairCommand(d, 4, 1, 0, 'straight', 'N'),
  room(0, 0, 6, 5, 1),
  (d) => openingCommand(d, { bay: [5, 2], side: 'E' }, 1, 'arch'),
  (d) => stairCommand(d, 1, 1, 1, 'u', 'N'),
  room(0, 0, 4, 5, 2),
  room(4, 0, 2, 5, 2, 'floor'),
  room(-2, 1, 2, 2, 2),
  (d) => deckCommand(d, { x0: 1, y0: 4, x1: 3, y1: 4 }, 2, 1.5),
  (d) => stepsCommand(d, 0, 4, 2, 'E', 1.5),
  (d) => holeCommand(d, 6, 6, 1),
  (d) => postCommand(d, 2, 3, 2, 'round'),
  room(1, 0, 3, 3, 3),
  (d) => ceilingCommand(d, { x0: 4, y0: 0, x1: 5, y1: 1 }, 2, 'roof'),
];

describe('a building in sections', () => {
  it('a tower from -16 to 16 is built storey by storey, up and down', () => {
    const doc = made([...tower(0, 0, 4, 0, 15), ...tower(0, 0, 4, -1, -16)]);
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(buildingsOn(doc)[0]!.def.building.storeys).toHaveLength(32);
    expect(sections(doc)).toBe(3);
    whole(doc);
  });

  for (const most of [40, 70, 110, 200])
    it(`cut anywhere (${most} parts a section), a furnished house is the same house`, () => {
      const one = made(furnished);
      expect(sections(one)).toBe(1);
      PARTS.most = most;
      let doc = blank();
      for (const step of furnished) {
        doc = made([step], doc);
        whole(doc);
      }
      expect(sections(doc)).toBeGreaterThan(1);
      alike(asPlayed(doc), asPlayed(one));
    });

  // A tower with a stair from storey to storey, 9 levels up and 9 down: three sections (0..7 with -8..-1, 8, -9).
  const climbed = (): MapDocument => {
    const steps: Step[] = [...tower(0, 0, 4, 0, 9), ...tower(0, 0, 4, -1, -10)];
    for (let z = -10; z < 9; z++) steps.push((d) => stairCommand(d, z % 2 ? 1 : 3, 1, z, 'straight', 'N'));
    return made(steps);
  };
  /** An edit taken, undone and done again on its map: back to the letter, and only the sections it says are other objects. */
  const edited = (doc: MapDocument, step: Step, made_: number | null = null): MapDocument => {
    const r = step(doc);
    if ('error' in r) throw new Error(r.error);
    const h = new EditHistory(doc);
    h.execute('step', r.command);
    const next = h.doc;
    h.undo();
    expect(serializeMap(h.doc)).toBe(serializeMap(doc));
    h.redo();
    expect(h.doc).toEqual(next);
    whole(next);
    if (made_ !== null) {
      const was = new Set(doc.setPieceDefs);
      expect(next.setPieceDefs!.filter((d) => !was.has(d))).toHaveLength(made_);
    }
    return next;
  };

  it('an edit makes its own section again, and no other', () => {
    const doc = climbed();
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(sections(doc)).toBe(3);
    whole(doc);
    let next = edited(doc, (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 9, 'window', false), 1);
    next = edited(next, (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 3, 'door', false), 1);
    next = edited(next, (d) => wallCommand(d, [{ bay: [2, 2], side: 'E' }], -10), 1);
    expect(sections(next)).toBe(3);
    // (Across a cut: a storey taken out between two sections, then put back.)
    edited(next, (d) => eraseCommand(d, { kind: 'bay', bay: [0, 3] }, 8));
  });

  it('a basement is dug under a basement, past the eighth too', () => {
    let doc = made(tower(0, 0, 4, 0, 1));
    for (let z = -1; z >= -16; z--) {
      const r = digBasementCommand(doc, buildingsOn(doc)[0]!.placement.id);
      if ('error' in r) throw new Error(`${z}: ${r.error}`);
      expect(r.level).toBe(z);
      doc = applyCommand(doc, r.command);
    }
    expect(buildingsOn(doc)).toHaveLength(1);
    whole(doc);
    expect(digBasementCommand(doc, buildingsOn(doc)[0]!.placement.id)).toEqual({ error: expect.stringContaining('deep') });
  });

  it('is dressed, painted, moved, turned, copied, mirrored and taken away as one', () => {
    const doc = climbed();
    const any = doc.setPieces!.at(-1)!.id;
    const first = doc.setPieces![0]!.id;
    expect(sectionsWith(doc, any)).toHaveLength(3);
    const look = edited(doc, (d) => dressBuildingCommand(d, any, { roles: { stone: { material: 'core.pbr_brick_red', tint: null } } }));
    for (const d of look.setPieceDefs!) expect(d.building!.roles?.stone).toBeTruthy();
    edited(doc, (d) => setRoofCommand(d, any, 'none'));
    // (Paint on one part of an upper section, by the address a click there gives.)
    const top = doc.setPieces!.find((p) => p.z > 0)!;
    const at = derivationOf(piecesFor(doc, lib).get(top.piece)!)!.addresses.flat().find((a) => a.includes(':wall:'))!;
    const painted = edited(doc, (d) => dressBuildingCommand(d, top.id, { paint: [{ at: [inWhole(doc, top.id).at(at)], style: { material: 'core.pbr_brick_red', tint: null } }] }), 1);
    expect(Object.keys(piecesFor(painted, lib).get(top.piece)!.building!.paint!)).toEqual([at]);
    const sel = { tiles: [], entities: [], setPieces: [any] };
    const error = (r: EditCommand | { error: string }): { command: EditCommand } | { error: string } => ('error' in r ? r : { command: r });
    const moved = edited(doc, (d) => error(moveCommand(d, sel, 3, -2, 0)));
    expect(buildingsOn(moved)).toHaveLength(1);
    const turned = edited(doc, (d) => error(rotateCommand(d, sel)));
    expect(buildingsOn(turned)).toHaveLength(1);
    const over = edited(doc, (d) => error(mirrorSetPieceCommand(d, any)));
    expect(buildingsOn(over)).toHaveLength(1);
    const copied = edited(doc, (d) => duplicateCommand(d, sel));
    expect(buildingsOn(copied).map((b) => b.def.building.storeys.length)).toEqual([20, 20]);
    expect(copied.setPieceDefs).toHaveLength(3);
    // A linked copy: an edit of the building is both copies'; of one alone, that one's; made unique, it is its own.
    const both = edited(copied, (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 9, 'door', false, lib, { inPlace: first }));
    expect(buildingsOn(both).map((b) => JSON.stringify(b.def.building).includes('door'))).toEqual([true, true]);
    const second = buildingsOn(copied)[1]!.placement.id;
    const own = edited(copied, (d) => dressCopyCommand(d, second, { roles: { stone: { material: 'core.pbr_brick_red', tint: null } } }), 0);
    expect(copyDifferences(own, second)).toHaveLength(1);
    expect(copyDifferences(own, first)).toHaveLength(0);
    const unique = edited(copied, (d) => makeUniqueCommand(d, second));
    expect(unique.setPieceDefs).toHaveLength(6);
    expect(structureCopies(asOne(unique), buildingsOn(unique)[0]!.def.id)).toHaveLength(1);
    const gone = applyCommand(copied, deleteCommand(copied, { tiles: [], entities: [], setPieces: [second] }));
    expect(buildingsOn(gone)).toHaveLength(1);
    expect(sections(applyCommand(doc, deleteCommand(doc, sel)))).toBe(0);
  });

  it('a door keeps its name in the map\'s logic when a cut puts it in another section', () => {
    let doc = made([room(0, 0, 4, 4, 0), room(0, 0, 4, 4, 1), room(0, 0, 4, 4, 2)]);
    const e: MapEdge = { bay: [1, 0], side: 'S' };
    const r = (() => {
      doc = made([(d) => openingCommand(d, e, 2, 'door', false)], doc);
      return doorCommand(doc, e, 2, { locked: true });
    })();
    if ('error' in r) throw new Error(r.error);
    doc = applyCommand(doc, r.command);
    const id = r.doorId!;
    const rule = { id: 'rule_a', name: 'Opens', enabled: true, once: false, when: { event: 'game_start' }, if: [], do: [{ type: 'door_toggle', target: id }] };
    doc = { ...doc, logic: { ...doc.logic, rules: [rule as unknown as (typeof doc.logic.rules)[number]] } };
    PARTS.most = Math.ceil(derivationOf(piecesFor(doc, lib).get(doc.setPieces![0]!.piece)!)!.parts.length * 0.7);
    const next = made([(d) => wallCommand(d, [{ bay: [1, 1], side: 'N' }], 0)], doc);
    expect(sections(next)).toBeGreaterThan(1);
    const now = wallAt(next, e, 2)!.doorId!;
    expect(now).not.toBe(id);
    expect(expandSetPieces(next, lib).map.entities.some((x) => x.id === now && x.kind === 'door')).toBe(true);
    expect(JSON.stringify(next.logic)).toContain(now);
    expect(JSON.stringify(next.logic)).not.toContain(`"${id}"`);
  });

  // A tower of 33 storeys, -16 to 16, a flight on each: east along one row, west along the next. A player's body walks
  // from the lowest floor to the highest and back down, and bots find the way.
  const stairway = (): MapDocument => {
    const steps: Step[] = [...tower(0, 0, 4, 0, 16), ...tower(0, 0, 4, -1, -16)];
    for (let z = -16; z < 16; z++) steps.push((d) => (z % 2 ? stairCommand(d, 2, 2, z, 'straight', 'W') : stairCommand(d, 1, 1, z, 'straight', 'E')));
    return made(steps);
  };
  const STOOD = 0.9; // a player's feet above or under the floor they should be on, at most
  it('one route from level -16 to 16: walked up and down, and found by the bots', { timeout: 120_000 }, async () => {
    await Promise.all([initPhysics(), initNavigation()]);
    const doc = stairway();
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(sections(doc)).toBe(4);
    whole(doc);
    // (As a match has it: on ground, kept under the floors and cut out of the basements, and a map the format takes.)
    const laid = expandSetPieces({ ...doc, terrain: newTerrain(128, 2) }, lib).map;
    const map: MapDocument = { ...laid, terrain: terrainUnderFloors(laid) };
    expect(MapDocument.safeParse(map).error?.issues ?? []).toEqual([]);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const middle = (x: number, y: number, z: number): [number, number, number] => [x * 4 - 2, z * 4, y * 4 - 2];
    // (On each storey: the foot's bay, along the flight, and the bay it arrives in.)
    const way: [number, number, number][] = [];
    for (let z = -16; z < 16; z++) way.push(...(z % 2 ? [middle(3, 2, z), middle(0, 2, z + 1)] : [middle(0, 1, z), middle(3, 1, z + 1)]));
    way.push(middle(0, 1, 16));
    const walk = (route: readonly [number, number, number][]) => {
      const body = physics.createPlayerCollider();
      let s: MoveState = { pos: { x: route[0]![0], y: route[0]![1] + 0.05, z: route[0]![2] }, velY: 0, grounded: true };
      let tick = 0;
      for (const [x, y, z] of route) {
        for (let n = 0; Math.hypot(x - s.pos.x, z - s.pos.z) > 0.4; n++) {
          if (n > 600) throw new Error(`stuck at ${[s.pos.x, s.pos.y, s.pos.z].map((v) => v.toFixed(2)).join(', ')} on the way to ${[x, y, z].join(', ')}`);
          s = stepMovement(physics, body, s, { ...emptyInput(tick++), forward: 1, yaw: Math.atan2(x - s.pos.x, z - s.pos.z) });
        }
        expect(Math.abs(s.pos.y - y), `at ${[x, y, z].join(', ')}`).toBeLessThan(STOOD);
      }
      physics.removeCollider(body);
    };
    walk(way);
    walk([...way].reverse());
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const at = ([x, y, z]: [number, number, number]) => ({ x, y, z });
    for (const [a, b] of [[way[0]!, way.at(-1)!], [way.at(-1)!, way[0]!]] as const) {
      const end = nav.findPath(at(a), at(b))?.at(-1);
      expect(end && Math.hypot(end.x - b[0], end.y - b[1], end.z - b[2])).toBeLessThan(1.5);
    }
    nav.destroy();
  });

  it('is copied to another map whole, and placed again as a linked copy', () => {
    const doc = climbed();
    const clip = copySelection(doc, { tiles: [], entities: [], setPieces: [doc.setPieces![0]!.id] });
    if ('error' in clip) throw new Error(clip.error);
    const there = edited(blank(), (d) => pasteCommand(d, clip, [3, 0], -10));
    expect(buildingsOn(there).map((b) => b.def.building.storeys.length)).toEqual([20]);
    const one = asOne(doc).setPieceDefs![0]!;
    const placed = edited(doc, (d) => placeStructureCommand(d, one, { x: 6, y: 0, rotation: 1, seat: { mode: 'free' }, datum: 0, ground: 'none' } as StructurePlace));
    expect(buildingsOn(placed)).toHaveLength(2);
    expect(placed.setPieceDefs).toHaveLength(3);
    expect(structureCopies(asOne(placed), one.id)).toHaveLength(2);
  });

  it('stands on the ground as one: seated, and seated again when the ground under it is raised', () => {
    const ground = (up: number) => ({ ...newTerrain(128, 2), baseY: 0, heights: newTerrain(128, 2).heights.map(() => up) });
    const doc: MapDocument = { ...climbed(), terrain: ground(0) };
    const last = doc.setPieces!.at(-1)!.id;
    const seated = edited(doc, (d) => { const r = seatCommand(d, last, { mode: 'snap', at: 'average' }); return 'error' in r ? r : { command: r }; });
    expect(buildingsOn(seated)).toHaveLength(1);
    const raised = applyCommand(seated, withStructuresReseated(seated, { kind: 'setTerrain', before: seated.terrain, after: ground(150) }));
    expect(buildingsOn(raised)).toHaveLength(1);
    expect(new Set(raised.setPieces!.map((p) => p.lift ?? 0))).toHaveLength(1);
    expect(raised.setPieces!.map((p) => p.z * 4 + (p.lift ?? 0))).not.toEqual(seated.setPieces!.map((p) => p.z * 4 + (p.lift ?? 0)));
  });

  it('an edit no section can take changes nothing, and says which limit and where', () => {
    const doc = climbed();
    PARTS.most = 20;
    const was = serializeMap(doc);
    const r = openingCommand(doc, { bay: [1, 0], side: 'S' }, 9, 'window', false);
    expect(r).toEqual({ error: expect.stringMatching(/^Too many parts: .*\(.*Level \d/) });
    expect(serializeMap(doc)).toBe(was);
  });

  it('a saved structure goes on past one piece too, with its copies, and takes its library version whole', () => {
    const low = made(tower(0, 0, 4, 0, 6));
    const saved = { ...low.setPieceDefs![0]!, id: 'local.keep', displayName: 'Keep', building: { ...low.setPieceDefs![0]!.building!, rev: 2 } };
    const doc: MapDocument = { ...low, setPieceDefs: [saved], setPieces: [{ ...low.setPieces![0]!, piece: saved.id }, { ...low.setPieces![0]!, id: 'second', piece: saved.id, x: 8 }] };
    const first = doc.setPieces![0]!.id;
    const on = (z: number): Step => (d) => roomCommand(d, { x0: 0, y0: 0, x1: 3, y1: 3 }, z, 'room', lib, { inPlace: first });
    const tall = [7, 8, 9].reduce((d, z) => edited(d, on(z)), doc);
    expect(buildingsOn(tall).map((b) => b.def.building.storeys.length)).toEqual([10, 10]);
    expect(asOne(tall).setPieceDefs![0]!.building!.rev).toBe(2);
    const newer = { ...saved, building: { ...saved.building, rev: 3 } } as Parameters<typeof updateStructureCommand>[1];
    const back = edited(tall, (d) => { const r = updateStructureCommand(d, newer); return 'error' in r ? r : { command: r }; });
    expect(buildingsOn(back).map((b) => [b.def.building.storeys.length, b.def.building.rev])).toEqual([[7, 3], [7, 3]]);
    expect(back.setPieces).toHaveLength(2);
  });

  it('a new building near one in sections takes none of its pieces, its own copy made unique neither', () => {
    const doc = climbed();
    const was = buildingsOn(doc)[0]!.def.building;
    const room = { x0: 12, y0: 0, x1: 13, y1: 1 };
    const beside = edited(doc, (d) => roomCommand(d, room, 0));
    expect(buildingsOn(beside).map((b) => b.def.building.storeys.length)).toEqual([20, 1]);
    expect(buildingsOn(beside)[0]!.def.building).toEqual(was);
    expect(new Set(beside.setPieceDefs!.map((d) => d.id)).size).toBe(doc.setPieceDefs!.length + 1);
    const twice = edited(beside, (d) => duplicateCommand(d, { tiles: [], entities: [], setPieces: [beside.setPieces!.at(-1)!.id] }));
    const own = edited(twice, (d) => makeUniqueCommand(d, twice.setPieces!.at(-1)!.id));
    expect(buildingsOn(own).map((b) => b.def.building.storeys.length)).toEqual([20, 1, 1]);
    expect(buildingsOn(own)[0]!.def.building).toEqual(was);
  });

  it('a room hanging off it high up stands on posts to the ground, in blocks a map can hold', () => {
    const doc = climbed();
    const hung = edited(doc, (d) => roomCommand(d, { x0: 4, y0: 0, x1: 7, y1: 3 }, 9));
    expect(buildingsOn(hung)).toHaveLength(1);
    const posts = expandSetPieces(hung, lib).map.entities.flatMap((e) => (e.kind === 'block' && e.size[0] === 0.45 && e.size[2] === 0.45 && e.position[0] > 20 ? [e] : []));
    const over = posts.filter((e) => e.position[0] === Math.max(...posts.map((q) => q.position[0])) && e.position[2] === posts[0]!.position[2]).sort((a, b) => a.position[1] - b.position[1]);
    expect(Math.max(...posts.map((e) => e.size[1]))).toBeLessThanOrEqual(32);
    for (const [i, e] of over.slice(1).entries()) expect(e.position[1]).toBeCloseTo(over[i]!.position[1] + over[i]!.size[1], 3);
  });

  const storeys = (d: MapDocument) => buildingsOn(d).map((b) => b.def.building.storeys.length).sort((a, b) => a - b);
  const bays = (d: MapDocument) => d.setPieces!.reduce((n, p) => n + d.setPieceDefs!.find((q) => q.id === p.piece)!.building!.storeys.reduce((m, st) => m + st.bays.length, 0), 0);

  it('copies side by side, turned, mirrored or pasted are buildings of their own', () => {
    const doc = climbed();
    // (The same copy put down by hand against each side of it, in either order of its sections in the file.)
    for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1]] as const)
      for (const turn of [false, true]) {
        const copy = doc.setPieces!.map((p) => ({ ...p, id: `c_${p.id}`, x: p.x + x, y: p.y + y }));
        const two = { ...doc, setPieces: [...doc.setPieces!, ...(turn ? copy.reverse() : copy)] };
        expect(storeys(two), `${x}, ${y}`).toEqual([20, 20]);
        whole(two);
        edited(two, (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 9, 'window', false));
      }
    // (A row of copies cut sideways: a section touches the next copy's as it does its own.)
    PARTS.most = 24;
    const long = made([room(0, 0, 12, 4, 0)]);
    const n = sections(long);
    expect(n).toBeGreaterThan(1);
    const row = { ...long, setPieces: [1, 0, 2].flatMap((i) => (i === 2 ? [...long.setPieces!].reverse() : long.setPieces!).map((p) => ({ ...p, id: `r${i}_${p.id}`, x: p.x + 6 * i }))) };
    expect(buildingsOn(row)).toHaveLength(3);
    whole(row);
    expect(buildingsOn(edited(row, (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 0, 'window', false)))).toHaveLength(3);
    PARTS.most = 1024;
    const sel = { tiles: [], entities: [], setPieces: [doc.setPieces![0]!.id] };
    const clip = copySelection(doc, sel);
    if ('error' in clip) throw new Error(clip.error);
    let many = edited(doc, (d) => pasteCommand(d, clip, [8, 0], -10));
    many = edited(many, (d) => duplicateCommand(d, sel));
    const last = many.setPieces!.at(-1)!.id;
    many = edited(many, (d) => { const r = mirrorSetPieceCommand(d, last); return 'error' in r ? r : { command: r }; });
    expect(storeys(many)).toEqual([20, 20, 20]);
    expect(storeys(edited(many, (d) => makeUniqueCommand(d, last)))).toEqual([20, 20, 20]);
  });

  it('sections that no longer fit together are buildings of their own, with nothing lost', () => {
    const doc = climbed();
    const [ground, ...others] = doc.setPieces!;
    const top = others.find((p) => p.z > 0)!;
    const as = (setPieces: MapDocument['setPieces'], setPieceDefs = doc.setPieceDefs): MapDocument => ({ ...doc, setPieces, setPieceDefs });
    const plain = (id: string) => doc.setPieceDefs!.map((d) => (d.id === id ? { ...d, family: 'building' } : d));
    const broken: [string, MapDocument, number][] = [
      ['the one between taken out', as(others), 2],
      ['one taken out', as(doc.setPieces!.filter((p) => p !== top)), 1],
      ['one moved off', as(doc.setPieces!.map((p) => (p === top ? { ...p, x: p.x + 5 } : p))), 2],
      ['one moved half off', as(doc.setPieces!.map((p) => (p === top ? { ...p, x: p.x + 1 } : p))), 1],
      ['one moved up', as(doc.setPieces!.map((p) => (p === top ? { ...p, z: p.z + 2 } : p))), 2],
      ['one turned', as(doc.setPieces!.map((p) => (p === top ? { ...p, rotation: 1 as const } : p))), 2],
      // (A version from before sections writes the one it edits as an ordinary building.)
      ['one written by an older version', as(doc.setPieces, plain(top.piece)), 2],
      ['the first written by an older version', as(doc.setPieces, plain(ground!.piece)), 3],
    ];
    for (const [what, d, n] of broken) {
      expect(buildingsOn(d), what).toHaveLength(n);
      expect(bays(asOne(d)), what).toBe(bays(d));
      const played = expandSetPieces({ ...d, terrain: newTerrain(64, 2) }, lib);
      expect(played.issues.filter((q) => q.severity === 'error'), what).toEqual([]);
      expect(loadMap(serializeMap(d)).ok, what).toBe(true);
      expect(MapDocument.parse(JSON.parse(serializeMap(d))).setPieces, what).toEqual(d.setPieces);
      // (And each is built on as any other.)
      const next = made([(q) => roomCommand(q, { x0: 20, y0: 20, x1: 21, y1: 21 }, 0)], d);
      expect(bays(next), what).toBe(bays(d) + 4);
      for (const p of d.setPieces!) expect(next.setPieces, what).toContainEqual(p);
    }
  });

  it('a full tower takes little of a map, and a map with no room left says so and stays as it is', () => {
    const doc = made([...tower(0, 0, 4, 0, 16), ...tower(0, 0, 4, -1, -16), ...Array.from({ length: 32 }, (_, i): Step => (d) => stairCommand(d, i % 2 ? 1 : 3, 1, i - 16, 'straight', 'N'))]);
    const bytes = new TextEncoder().encode(serializeMap(doc)).length;
    const blocks = expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'block').length;
    expect(blocks).toBeLessThan(1500);
    expect(sections(doc)).toBe(4);
    expect(bytes).toBeLessThan(RESOURCE_BUDGETS.mapBytes / 2);
    // (A tower that needs one section more, on a map with as many set pieces of its own, or placed, as a map holds.)
    const low = made(tower(0, 0, 4, 0, 6));
    const own = low.setPieceDefs![0]!;
    const defs = Array.from({ length: 63 }, (_, i) => ({ ...own, id: `local.other_${i}` }));
    const placed = Array.from({ length: 1023 }, (_, i) => ({ ...low.setPieces![0]!, id: `o_${i}`, piece: 'local.other_0', x: 100 + 3 * (i % 32), y: 100 + 3 * Math.floor(i / 32) }));
    const full = (more: Partial<MapDocument>): MapDocument => ({ ...low, ...more });
    for (const [at, said] of [[full({ setPieceDefs: [own, ...defs] }), 'set pieces of its own'], [full({ setPieceDefs: [own, defs[0]!], setPieces: [...low.setPieces!, ...placed] }), '1,024 set pieces']] as const) {
      const was = serializeMap(at);
      let d: MapDocument = at;
      let error = '';
      for (let z = 7; z <= 9 && !error; z++) {
        const r = roomCommand(d, { x0: 0, y0: 0, x1: 3, y1: 3 }, z);
        if ('error' in r) error = r.error;
        else d = applyCommand(d, r.command);
      }
      expect(error).toContain(said);
      expect(serializeMap(at)).toBe(was);
    }
  });

  it('a building that fits in one piece is stored as ever: no tag, the piece the edit itself made', () => {
    let doc = blank();
    for (const step of furnished) {
      const direct = asOne(doc);
      const r = step(doc);
      const plain = step(direct);
      if ('error' in r || 'error' in plain) throw new Error('refused');
      const [a, b] = [applyCommand(doc, r.command), applyCommand(direct, plain.command)];
      expect(a.setPieceDefs).toEqual(b.setPieceDefs);
      expect(a.setPieceDefs!.map((d) => d.family)).toEqual(['building']);
      doc = a;
    }
  });

  it('no map of ours holds a section: their buildings are expanded, trimmed and edited as before', () => {
    const maps = new URL('../../../maps/', import.meta.url);
    const files = readdirSync(maps).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) {
      const map = JSON.parse(readFileSync(new URL(f, maps), 'utf8')) as Pick<MapDocument, 'setPieces' | 'setPieceDefs'>;
      const pieces = new Map((map.setPieceDefs ?? []).map((d) => [d.id, d]));
      expect(wholesOf(map.setPieces ?? [], pieces), f).toEqual([]);
    }
  });
});
