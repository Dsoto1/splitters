// The doorway sill check (feasibility review item 5, map/doorSills.ts): a building's ground-storey door whose outside
// buries the sill (over 5 cm), or whose step up from the ground as played lets nobody in, and its one-click fixes.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  coreCatalog,
  DEFAULT_RULES,
  expandSetPieces,
  initPhysics,
  invertCommand,
  issueFix,
  loadMap,
  MapEntity,
  newMapDocument,
  newTerrain,
  openingCommand,
  piecesFor,
  roomCommand,
  serializeMap,
  terrainHeightAt,
  validateMap,
  type EditCommand,
  type MapDocument,
  type MapPath,
} from '../src/index.ts';
import { doorSills, SILL_OVER, SILL_UNDER } from '../src/map/doorSills.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const lib = builtInSetPieces();
/** A Reactor Room (two doors out, on its ground storey) on ground `cm` from its floor, its ground left as it is (or Fit). */
function doc(cm: (x: number, z: number) => number, ground?: 'fit', paths: MapPath[] = []): MapDocument {
  const t = newTerrain(120, 2);
  t.heights = t.heights.map((_, i) => Math.round(cm(t.origin[0] + (i % t.cols) * 2, t.origin[1] + Math.floor(i / t.cols) * 2)));
  return { ...newMapDocument('Sills'), terrain: t, paths, setPieces: [{ id: 'room', piece: 'setpiece.reactor_room', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...(ground ? { ground } : {}) }] };
}
const sills = (d: MapDocument) => doorSills(d, expandSetPieces(d, lib, coreCatalog), piecesFor(d, lib));
const flagged = (d: MapDocument) => validateMap(d, coreCatalog, lib).filter((i) => i.code === 'structure.door_sill');

const done = (d: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(d, r.command);
};
/** Where a house's door or arch stands: its south wall's outside, in the middle of a bay. */
const [DOOR_X, WALL_Z] = [2, -4];
/** A house of the Build tool, 4 by 3 bays, with a door or an arch in its south wall, on open ground so many cm from its floor; `cellar`: under all of it, drawn after it or `first`; `level`: drawn there, on a hill as high. */
function house({ cm = -15 as number | ((z: number) => number), cellar = false as boolean | 'first', way = 'door' as 'door' | 'arch', spacing = 2, ground = undefined as 'fit' | undefined, level = 0 } = {}): MapDocument {
  const t = newTerrain(96, spacing);
  const heights = t.heights.map((_, i) => level * 400 + (typeof cm === 'number' ? cm : Math.round(cm(t.origin[1] + Math.floor(i / t.cols) * spacing))));
  const d0 = newMapDocument('House');
  const spawn = MapEntity.parse({ id: 'spawn', kind: 'spawn', position: [DOOR_X, level * 4, -20], yaw: 0, faction: null });
  let d: MapDocument = { ...d0, terrain: { ...t, baseY: 0, heights }, entities: [spawn], classicStructure: { ...d0.classicStructure, tiles: [] } };
  const room = (z: number) => (d = done(d, roomCommand(d, { x0: 0, y0: 0, x1: 3, y1: 2 }, z)));
  if (cellar === 'first') room(level - 1);
  room(level);
  d = done(d, openingCommand(d, { bay: [1, 0], side: 'S' }, level, way));
  if (cellar === true) room(level - 1);
  return ground ? { ...d, setPieces: d.setPieces!.map((p) => ({ ...p, ground })) } : d;
}
const block = (at: [number, number, number], size: [number, number, number], pitch?: number) => MapEntity.parse({ id: 'step', kind: 'block', position: at, yaw: 0, size, material: 'core.pbr_concrete', ...(pitch ? { pitch } : {}) });
/** Whether somebody walks in at the house's door (no jump), and a bot finds its way in there, as the map is played; another door: its wall, which way is out of it, and its floor. */
function walkIn(d: MapDocument, { wall, out, floor } = { wall: WALL_Z, out: -1, floor: 0 }): { people: boolean; bots: boolean } {
  const r = loadMap(serializeMap(d));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  // (Its door stands open: the sill is what is asked about here.)
  for (const e of r.map.entities) if (e.kind === 'door') e.startOpen = true;
  const m = new Match(r.map, { ...DEFAULT_RULES['core.tdm']!, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const me = m.addHuman('p')!;
  m.step();
  const from = wall + 3 * out;
  const y = terrainHeightAt(r.map.terrain!, DOOR_X, from)!;
  const inside = () => (wall - me.move.pos.z) * out;
  me.move = { ...me.move, pos: { x: DOOR_X, y: y + 0.03, z: from }, velY: 0, grounded: true };
  for (let i = 1; i <= 240 && inside() < 1.5; i++) {
    m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: Math.atan2(DOOR_X - me.move.pos.x, -3 * out), pitch: 0, buttons: 0 }]);
    m.step();
  }
  const people = inside() > 1;
  const to = wall - 1.8 * out;
  const path = m.nav!.findPath({ x: DOOR_X, y: y + 0.05, z: from }, { x: DOOR_X, y: floor + 0.05, z: to });
  const long = (path ?? []).reduce((a, p, i) => a + (i ? Math.hypot(p.x - path![i - 1]!.x, p.z - path![i - 1]!.z) : 0), 0);
  const end = path?.at(-1);
  m.destroy();
  return { people, bots: !!end && long < 7 && Math.hypot(end.x - DOOR_X, end.z - to) < 1.2 };
}

describe('doorway sills', () => {
  it('the thresholds: a path may stand 5 cm proud; the step up is the highest a body gets up at a door, no more and no less', () => {
    expect(SILL_OVER).toBe(0.05);
    for (const cm of [41, 42]) {
      const d = house({ cm: -cm });
      expect({ cm, gets: walkIn(d).people, named: sills(d).length }).toEqual({ cm, gets: cm <= SILL_UNDER * 100, named: cm <= SILL_UNDER * 100 ? 0 : 1 });
    }
  });

  it('a cellar draws the lawn down along the wall, too low to walk in at the door above it: named, where it was silent, and only where it is so', () => {
    const said = flagged(house({ cellar: true }));
    expect(said).toHaveLength(1);
    expect(said[0]!.message).toMatch(/^\S+: a door can't be walked through: the step up to it is 4\d cm, and without a jump a player gets up 41 cm at most\. The cellar draws the ground down along the wall: put a step there$/);
    expect(flagged(house({ cellar: true, way: 'arch' }))[0]!.message).toMatch(/^\S+: an opening can't be walked through: .*: put a step there$/);
    // Whatever the grid of the ground, with a cellar or without, its ground left or fitted: the check says what the game does.
    for (const spacing of [1, 2, 4]) for (const cellar of [false, true]) for (const ground of [undefined, 'fit'] as const) {
      const d = house({ cellar, spacing, ground });
      expect({ spacing, cellar, ground, named: sills(d).length > 0 }).toEqual({ spacing, cellar, ground, named: !walkIn(d).people });
    }
  });

  /** A paving slab before the door, its top `cm` under the floor: the ground lies under it, however the lawn runs. */
  const sunk = (d: MapDocument, cm: number): MapDocument => ({ ...d, entities: [...d.entities, { ...block([DOOR_X, -cm / 100 - 0.1, WALL_Z - 2], [4, 0.1, 4]), id: 'sunk' }] });

  it('its fix: a step before the door, one undo step; people and bots walk in, and the list is clear', () => {
    for (const d of [house({ cellar: true }), house({ cellar: true, way: 'arch' }), sunk(house(), 50)]) {
      expect(walkIn(d)).toEqual({ people: false, bots: false });
      const fix = issueFix(d, flagged(d)[0]!, coreCatalog, lib)!;
      expect(fix.label).toBe('Put a step there');
      const r = fix.run();
      if ('error' in r) throw new Error(r.error);
      const after = applyCommand(d, r.command);
      expect(r.note).toBe('Put a step before the door');
      expect(after.entities.length).toBe(d.entities.length + 1);
      expect(flagged(after)).toEqual([]);
      expect(walkIn(after)).toEqual({ people: true, bots: true });
      expect(applyCommand(after, invertCommand(r.command)).entities).toEqual(d.entities);
      expect(issueFix(after, flagged(d)[0]!, coreCatalog, lib)!.run()).toMatchObject({ error: 'its doors can be walked through already' });
    }
  });

  it('a door in the far wall of a house with an odd number of bays is read as well (it was taken for one between two rooms: half its cell is open ground)', () => {
    const d = house({ cm: -60 });
    expect(flagged(d)).toHaveLength(1);
    expect(flagged(done(d, openingCommand(d, { bay: [1, 2], side: 'N' }, 0, 'door')))).toHaveLength(2);
    // Onto the neighbour's room it is an inner door still.
    const both = done(d, roomCommand(d, { x0: 0, y0: 3, x1: 3, y1: 4 }, 0));
    expect(flagged(done(both, openingCommand(both, { bay: [1, 2], side: 'N' }, 0, 'door')))).toHaveLength(1);
  });

  it('a door upstairs that opens on to a hill is read too: the walls under it draw the hill down as a cellar’s do; one over open air is a balcony’s', () => {
    // Two storeys, the upper one's door in the north wall (z 8); the ground behind the house 15 cm under that floor, before it under the lower one.
    const upstairs = (spacing: number, behind: number): MapDocument => {
      const low = house({ spacing, cm: (z) => (z > 7.5 ? behind : -15) });
      const d = done(low, roomCommand(low, { x0: 0, y0: 0, x1: 3, y1: 2 }, 1));
      return done(d, openingCommand(d, { bay: [1, 2], side: 'N' }, 1, 'door'));
    };
    const door = { wall: 8, out: 1, floor: 4 };
    for (const spacing of [1, 2]) {
      const d = upstairs(spacing, 385);
      expect({ spacing, named: flagged(d).length > 0 }).toEqual({ spacing, named: !walkIn(d, door).people });
    }
    const d = upstairs(2, 385);
    expect(flagged(d)[0]!.message).toMatch(/the step up to it is 4\d cm, .*\. The ground dips along the wall: put a step there$/);
    const r = issueFix(d, flagged(d)[0]!, coreCatalog, lib)!.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(d, r.command);
    expect([flagged(after), walkIn(after, door)]).toEqual([[], { people: true, bots: true }]);
    expect(flagged(upstairs(2, -15))).toEqual([]);
  });

  it('the front door of a house drawn on a hill, or cellar first, is read as any other (it was taken for one upstairs), and Fit ground mends it there', () => {
    const says = (d: MapDocument) => flagged(d).map((i) => i.message.slice(i.message.indexOf(':')));
    for (const cm of [40, -15, -60, -180]) expect(says(house({ cm, level: 1 }))).toEqual(says(house({ cm })));
    expect(says(house({ cm: -60, level: 1 }))).toHaveLength(1);
    // The hill comes up to the door: it isn't dug away under the house.
    const d = house({ cm: -60, level: 1 });
    const r = issueFix(d, flagged(d)[0]!, coreCatalog, lib)!.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(d, r.command);
    expect([flagged(after), walkIn(after, { wall: WALL_Z, out: -1, floor: 4 }), Math.min(...after.terrain!.heights)]).toEqual([[], { people: true, bots: true }, 340]);
    // On posts over open ground it is no way in, as before.
    expect(says(house({ cm: -415, level: 1 }))).toEqual([]);
    for (const cm of [-15, -60]) expect(says(house({ cm, cellar: 'first' }))).toEqual(says(house({ cm, cellar: true })));
    expect(says(house({ cellar: 'first' }))[0]).toMatch(/The cellar draws the ground down along the wall: put a step there$/);
  });

  it('where one step is too few it says to add steps, and offers no button that would only pile them up', () => {
    const d = sunk(house(), 90);
    const said = flagged(d)[0]!;
    expect(said.message).toMatch(/the step up to it is 90 cm, .*: add steps$/);
    expect(issueFix(d, said, coreCatalog, lib)).toBeNull();
    // Pressed all the same (the list drawn before the edit), it changes nothing.
    expect(issueFix(d, { ...said, message: said.message.replace('add steps', 'put a step there') }, coreCatalog, lib)!.run()).toEqual({ error: 'one step is not enough there: add steps by hand' });
  });

  it('a door on a bank people walk in at is not named (it was, for the ground falling away further out); a steeper drop is, and Fit ground mends it', () => {
    // From 20 cm under the floor at the wall, 60 cm a metre down.
    const bank = house({ cm: (z) => -20 - 60 * Math.min(3, Math.max(0, WALL_Z - z)) });
    expect(terrainHeightAt(bank.terrain!, DOOR_X, WALL_Z - 0.8)! < -0.3).toBe(true);
    expect(walkIn(bank).people).toBe(true);
    expect(flagged(bank)).toEqual([]);
    const drop = house({ cm: -70 });
    expect(walkIn(drop).people).toBe(false);
    expect(flagged(drop)[0]!.message).toMatch(/the step up to it is 70 cm, .*: Fit ground to it, add steps, or lower it$/);
    const fix = issueFix(drop, flagged(drop)[0]!, coreCatalog, lib)!;
    expect(fix.label).toBe('Fit ground to it');
    const r = fix.run();
    expect('command' in r && flagged(applyCommand(drop, r.command))).toEqual([]);
  });

  it('steps before the door count: enough of them and it is not named, one too few and it is; a landing or a ramp there is not judged', () => {
    const drop = house({ cm: -100 });
    const at = (...e: MapEntity[]) => sills({ ...drop, entities: [...drop.entities, ...e.map((q, i) => ({ ...q, id: `s${i}` }))] }).length;
    const step = (top: number, out: number, deep: number) => block([DOOR_X, -1, WALL_Z - out - deep / 2], [3, 1 + top, deep]);
    expect(at()).toBe(1);
    expect(at(step(-0.35, 0, 0.3), step(-0.7, 0.3, 0.3))).toBe(0);
    expect(at(step(-0.35, 0, 0.5))).toBe(1);
    expect(at(step(-0.3, 0, 2))).toBe(0);
    expect(at(block([DOOR_X, -0.9, WALL_Z - 1.2], [3, 0.2, 2.6], 0.4))).toBe(0);
  });

  it('a building on ground at its floor, or a little under it (a base showing), is fine; its doors are found', () => {
    const doors = expandSetPieces(doc(() => 0), lib, coreCatalog).map.entities.filter((e) => e.kind === 'door');
    expect(doors.length).toBeGreaterThan(0);
    expect(sills(doc(() => 0))).toEqual([]);
    expect(sills(doc(() => -15))).toEqual([]);
    expect(sills(doc(() => 0, 'fit'))).toEqual([]);
  });

  it('earth over the sill, or a drop under it, is flagged once a door, with the building and how far', () => {
    const buried = sills(doc(() => 40));
    expect(buried.length).toBeGreaterThan(0);
    expect(buried.every((s) => s.placement === 'room' && Math.round((s.top - s.sill) * 100) === 40 && s.path === null)).toBe(true);
    const hung = flagged(doc(() => -80));
    expect(hung.length).toBe(buried.length);
    expect(hung[0]!.message).toMatch(/^room: a door can't be walked through: the step up to it is 80 cm, and without a jump a player gets up 41 cm at most: Fit ground to it, add steps, or lower it$/);
    expect(flagged(doc(() => 40))[0]!.message).toMatch(/^room: a door is 40 cm under the ground outside it: Fit ground to it, or clear the earth/);
  });

  it('a laid path up a slope to the door of a Fit building meets the sill high (its own height, an average along it): flagged, naming the path', () => {
    // Ground rising 5 cm a metre away from the room's south face, a walk up to a door there.
    const d0 = doc(() => 0, 'fit');
    const door = expandSetPieces(d0, lib, coreCatalog).map.entities.find((e) => e.kind === 'door')!;
    const [x, , z] = door.position;
    const yaw = (door as { yaw: number }).yaw;
    // Outward: the side of the door with nothing built (the test finds it the way the check does).
    const out = [Math.sin(yaw), Math.cos(yaw)];
    const side = sills(doc(() => 40)).find((s) => s.door === door.id)!;
    const sign = Math.sign((side.at[0] - x) * out[0]! + (side.at[1] - z) * out[1]!) || 1;
    const dir = [out[0]! * sign, out[1]! * sign];
    const rise = (px: number, pz: number) => 5 * Math.max(0, (px - x) * dir[0]! + (pz - z) * dir[1]!);
    const walk: MapPath = { id: 'walk', points: [[x + dir[0]! * 30, 1.5, z + dir[1]! * 30], [x + dir[0]! * 0.2, 0, z + dir[1]! * 0.2]], closed: false, uses: ['road'], width: 2, style: 'dirt', lay: true };
    const s = sills(doc(rise, 'fit', [walk])).find((q) => q.door === door.id);
    expect(s?.path).toBe('walk');
    expect(s!.top - s!.sill).toBeGreaterThan(SILL_OVER);
  });

  it('a building standing over another one or a tile has an upper floor’s doors: a storey down to the ground is no sill, a step still is', () => {
    const over = (d: MapDocument, tile?: string): MapDocument => ({ ...d, setPieces: [{ ...d.setPieces![0]!, z: 1 }, ...(tile ? [] : [{ ...d.setPieces![0]!, id: 'under' }])], classicStructure: { ...d.classicStructure, tiles: tile ? [{ id: 't', tile, x: 0, y: 0, z: 0, rotation: 0 }] : [] } });
    // In the air over open ground its doors are named, as before; over a house or a tile they aren't.
    const alone = over(doc(() => 0), 'core.room');
    expect(new Set(flagged({ ...alone, classicStructure: { ...alone.classicStructure, tiles: [] } }).map((i) => i.targetId))).toEqual(new Set(['room']));
    expect(flagged(alone)).toEqual([]);
    expect(flagged(over(doc(() => 0)))).toEqual([]);
    // On a hill with a tunnel's tile in it, the ground 50 cm under its floor.
    expect(flagged(over(doc(() => 350), 'core.room'))[0]!.message).toMatch(/^room: a door can't be walked through: the step up to it is 50 cm/);
  });

  it('the fix: Fit ground to it, one undo step, and the doorways are clear after', () => {
    const d = doc(() => 40);
    const issue = flagged(d)[0]!;
    const fix = issueFix(d, issue, coreCatalog, lib);
    expect(fix?.label).toBe('Fit ground to it');
    const r = fix!.run();
    expect('command' in r && r.command.kind).toBe('setTerrain');
    if (!('command' in r)) return;
    expect(flagged(applyCommand(d, r.command))).toEqual([]);
  });
});
