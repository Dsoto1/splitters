import { describe, expect, it } from 'vitest';
import {
  addSetPieceDefCommand,
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  getProp,
  groupOf,
  isPropGroup,
  loadMap,
  MAX_MAP_GROUPS,
  MapActions,
  newMapDocument,
  newTerrain,
  placePropGroupCommand,
  placeSetPieceCommand,
  propFrame,
  propGroupBack,
  propGroupFrame,
  propGroupFromSelection,
  propGroupUnknown,
  SetPieceDefinition,
  standDrop,
  standWhere,
  supportBoxes,
  yawXZ,
  type MapDocument,
  type MapEntity,
  type Selection,
  type StandFrame,
  type WorldBox,
} from '../src/index.ts';

/**
 * Prop groups (docs/MAPMAKER_BLOCKS.md section 2, landing 6): a selection saved to be placed again as ordinary things in a
 * named group, its back to the wall one points at.
 */
const Q = Math.PI / 2;
const SINK = 'kit.cabinet.sink_mirror';
const MIRROR = 'kit.cabinet.mirror_wall';
const depth = (m: string) => getProp(m)!.size[2];

/** Two sinks and two mirrors over them, their backs on one line: about 2.2 m wide. */
const SINK_ROW = SetPieceDefinition.parse({
  id: 'local.sink_row',
  displayName: 'Sink row',
  family: 'groups',
  category: 'Washroom',
  footprint: { cells: [[0, 0]], levels: [0, 0] },
  parts: [-0.6, 0.6].flatMap((x) => [
    { kind: 'prop', model: SINK, position: [x, 0, 0], yaw: 0 },
    { kind: 'prop', model: MIRROR, position: [x, 1.1, (depth(MIRROR) - depth(SINK)) / 2], yaw: 0, solid: false },
  ]),
});

/** One walled room at the origin: its walls' inner faces 3.5 m out, its floor at 0. */
const room = (): MapDocument => newMapDocument('Room', new Date(0));
const INNER = 3.5;

const footprint = (e: MapEntity): [number, number][] => {
  if (e.kind !== 'prop') throw new Error(e.kind);
  const [w, , d] = getProp(e.model)!.size;
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sz]) => {
    const [x, z] = yawXZ((sx * w * e.scale) / 2, (sz * d * e.scale) / 2, e.yaw);
    return [e.position[0] + x, e.position[2] + z];
  });
};
const bounds = (es: readonly MapEntity[]) => {
  const at = es.flatMap(footprint);
  const [xs, zs] = [at.map((p) => p[0]), at.map((p) => p[1])];
  return { W: Math.min(...xs), E: Math.max(...xs), S: Math.min(...zs), N: Math.max(...zs) };
};
/** Up to 1 cm off the room's wall, and never in it. */
const flush = (v: number, what: string) => {
  expect(Math.abs(v), what).toBeGreaterThan(INNER - 0.01);
  expect(Math.abs(v), what).toBeLessThan(INNER);
};
const all = (doc: MapDocument): Selection => ({ tiles: [], entities: doc.entities.filter((e) => e.kind !== 'spawn').map((e) => e.id) });
const placed = (doc: MapDocument, at: { position: [number, number, number]; yaw: number }, def = SINK_ROW) => {
  const r = placePropGroupCommand(doc, def, at);
  if ('error' in r) throw new Error(r.error);
  const after = applyCommand(doc, r.command);
  return { r, after, things: after.entities.filter((e) => r.selection.entities.includes(e.id)) };
};

describe('standing against walls', () => {
  const boxes = buildMapGeometry(room());
  const frame = propGroupFrame(SINK_ROW);
  const walls = [
    ['N', 0, 1],
    ['E', 1, 0],
    ['S', 0, -1],
    ['W', -1, 0],
  ] as const;

  it('knows a group’s size, its back and its front, whatever is above the floor among it', () => {
    expect(frame.w).toBeCloseTo(1.2 + getProp(SINK)!.size[0], 3);
    expect(frame.d).toBeCloseTo(depth(SINK), 3);
  });

  it.each(walls)('the %s wall: flush at it in all four turns, facing the room in the first', (side, dx, dz) => {
    for (const quarter of [0, 1, 2, 3]) {
      const s = standWhere(boxes, [dx * 3.3, 0, dz * 3.3], frame, { turn: quarter * Q });
      expect(s.against).toEqual([side]);
      const b = bounds(placed(room(), s).things);
      flush(b[side], `turn ${quarter}`);
      if (quarter === 0) {
        const [fx, fz] = yawXZ(0, 1, s.yaw);
        expect([Math.round(fx) + 0, Math.round(fz) + 0]).toEqual([-dx + 0, -dz + 0]);
      }
    }
  });

  it.each([
    ['N', 'E', 1, 1],
    ['N', 'W', -1, 1],
    ['S', 'E', 1, -1],
    ['S', 'W', -1, -1],
  ] as const)('the %s%s corner: it touches both walls and goes into neither', (ns, ew, dx, dz) => {
    for (const quarter of [0, 1, 2, 3]) {
      const s = standWhere(boxes, [dx * 2.9, 0, dz * 3.4], frame, { turn: quarter * Q });
      expect([...s.against].sort()).toEqual([ns, ew].sort());
      const b = bounds(placed(room(), s).things);
      for (const side of [ns, ew]) {
        flush(b[side], `turn ${quarter}`);
      }
    }
  });

  it('out in the room nothing pulls it: it stands where it is put, turned as it is', () => {
    const s = standWhere(boxes, [0.4, 0, -0.3], frame, { turn: 0.5 });
    expect(s).toMatchObject({ against: [], yaw: 0.5, position: [0.4, 0, -0.3] });
  });

  it('a doorway is no wall: nothing stands across it', () => {
    const doc = room();
    const t = doc.classicStructure.tiles[0]!;
    const open = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [{ ...t, edges: { '0,0,0:N': 'open' as const } }] } };
    expect(standWhere(buildMapGeometry(open), [0, 0, 3.3], frame, { turn: 0 }).against).toEqual([]);
  });

  it('a wall that isn’t square to the grid: the group turns to it', () => {
    const doc = applyCommand(room(), { kind: 'addEntities', entities: [{ id: 'wall1', kind: 'block', position: [0, 0, 0], size: [6, 3, 0.3], yaw: 0.6, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 }] });
    const [nx, nz] = yawXZ(0, 1, 0.6);
    const s = standWhere(supportBoxes(doc), [nx * 0.4, 0, nz * 0.4], frame, { turn: 0 });
    expect(s.yaw).toBeCloseTo(0.6, 3);
    expect(s.position[0] * nx + s.position[2] * nz).toBeCloseTo(0.15 + frame.d / 2, 1);
    expect(s.against).toHaveLength(1);
  });

  it('a niche too narrow for it: it stands in the middle and says so', () => {
    const block = (id: string, x: number): MapEntity => ({ id, kind: 'block', position: [x, 0, 3], size: [0.3, 3, 1], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    const doc = applyCommand(room(), { kind: 'addEntities', entities: [block('pier1', -0.9), block('pier2', 0.9)] });
    const s = standWhere(supportBoxes(doc), [0.2, 0, 3.3], frame, { turn: 0 });
    expect(s.tight).toBe(true);
    expect(s.position[0]).toBeCloseTo(0, 2);
    expect(standWhere(boxes, [0, 0, 3.3], frame, { turn: 0 }).tight).toBe(false);
  });

  it('pointed at a wall’s top, it stands at that wall, on the side one looks into; with Ctrl it goes up there', () => {
    const from = { x: 0.5, y: 12, z: -9 };
    const at = (x: number, y: number, z: number) => {
      const l = Math.hypot(x - from.x, y - from.y, z - from.z);
      return { x: (x - from.x) / l, y: (y - from.y) / l, z: (z - from.z) / l };
    };
    const top = Math.max(...boxes.filter((b) => b.kind === 'wall').map((b) => b.max[1]));
    // (Over the south wall into the room, and straight down on the east wall's inner and outer half.)
    const near = standDrop(from, at(0.5, top, -3.75), boxes, null, frame, { turn: 0 })!;
    expect(near.hit.on).toBe('top');
    expect(near).toMatchObject({ against: ['S'], on: 'top' });
    expect(near.position[1]).toBeCloseTo(0, 2);
    expect(near.position[2]).toBeCloseTo(-INNER + frame.d / 2, 1);
    const down = { x: 0, y: -1, z: 0 };
    expect(standDrop({ x: 3.6, y: 20, z: 1 }, down, boxes, null, frame, { turn: 0 })!.against).toEqual(['E']);
    const outside = standDrop({ x: 3.95, y: 20, z: 1 }, down, boxes, newTerrain(40, 2), frame, { turn: 0 })!;
    expect(outside.position[0]).toBeGreaterThan(4);
    expect(outside.on).toBe('ground');
    // (A hand's breadth under the top of the far wall's face: still its foot.)
    expect(standDrop(from, at(0.5, top - 0.05, 3.5), boxes, null, frame, { turn: 0 })!).toMatchObject({ against: ['N'], position: [0.5, 0, expect.any(Number)] });
    expect(standDrop(from, at(0.5, top, -3.75), boxes, null, frame, { turn: 0, walls: false })!.position[1]).toBeCloseTo(top, 2);
    // A table is no wall: a small group stands on its top.
    const table = { ...boxes[0]!, kind: 'prop' as const, sourceId: 'table1', min: [-0.4, 0, -0.4] as [number, number, number], max: [0.4, 1.1, 0.4] as [number, number, number], yaw: 0 };
    expect(standDrop({ x: 0, y: 20, z: 0 }, down, [...boxes, table], null, { w: 0.3, d: 0.3 }, { turn: 0 })!.position).toEqual([0, 1.1, 0]);
  });

  describe('in a house of the Build tool’s: walls of blocks, posts at its corners, a doorway', () => {
    const m = new MapActions({ ...newMapDocument('House', new Date(0)), entities: [] });
    m.doc = { ...m.doc, classicStructure: { ...m.doc.classicStructure, tiles: [] } };
    m.step({ op: 'room', rect: [0, 0, 1, 1] });
    m.step({ op: 'opening', edge: [0, 0, 'S'], style: 'door' });
    const house = supportBoxes(m.viewDoc()).filter((b) => b.max[1] < 3.6 || b.min[1] < 1);
    const upright = house.filter((b) => b.min[1] < 0.1 && b.max[1] > 2 && b.max[1] - b.min[1] > 2);
    const middle = [(Math.min(...upright.map((b) => b.min[0])) + Math.max(...upright.map((b) => b.max[0]))) / 2, (Math.min(...upright.map((b) => b.min[2])) + Math.max(...upright.map((b) => b.max[2]))) / 2] as const;
    /** How far a standing group goes into what is built. */
    const inside = (s: { position: readonly number[]; yaw: number }): number => {
      const [w, d] = Math.abs(Math.sin(s.yaw)) > 0.5 ? [frame.d, frame.w] : [frame.w, frame.d];
      const depthOf = (b: WorldBox, k: 0 | 2, half: number) => Math.min(b.max[k], s.position[k]! + half) - Math.max(b.min[k], s.position[k]! - half);
      return Math.max(0, ...upright.map((b) => Math.min(depthOf(b, 0, w / 2), depthOf(b, 2, d / 2))));
    };

    it('in every corner, in all four turns, it touches the post there and goes into nothing', () => {
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) for (const quarter of [0, 1, 2, 3]) {
        const s = standWhere(house, [middle[0] + dx * 2.9, 0, middle[1] + dz * 2.9], frame, { turn: quarter * Q });
        expect(s.against, `${dx}, ${dz}, turn ${quarter}`).toHaveLength(2);
        expect(inside(s), `${dx}, ${dz}, turn ${quarter}`).toBeLessThan(0.001);
      }
    });

    it('a doorway’s jamb is no wall', () => {
      const door = upright.filter((b) => Math.abs((b.min[2] + b.max[2]) / 2 - (middle[1] - 3.75)) < 0.2);
      expect(door.length).toBeGreaterThan(1);
      const z = middle[1] - 3.75;
      for (let x = middle[0] - 3.9; x < middle[0] + 0.2; x += 0.1) {
        if (upright.some((b) => x > b.min[0] - 0.01 && x < b.max[0] + 0.01 && z > b.min[2] && z < b.max[2])) continue;
        expect(standWhere(house, [x, 0, z], frame, { turn: 0 }).against, `x ${x.toFixed(1)}`).toEqual([]);
      }
    });
  });

  it('a prop on its own stands the same way (Stand against walls)', () => {
    const one: StandFrame = propFrame({ model: SINK, scale: 1 });
    expect(one).toEqual({ w: getProp(SINK)!.size[0], d: depth(SINK) });
    const s = standWhere(boxes, [3.4, 0, 1], one, { turn: 0 });
    expect(s.against).toEqual(['E']);
    expect(s.position[0]).toBeCloseTo(INNER - one.d / 2, 1);
  });

  it('along the wall it keeps to the grid, and touches the corner all the same', () => {
    const snap = (v: number) => Math.round(v * 4) / 4;
    expect(standWhere(boxes, [0.4, 0, 3.3], frame, { turn: 0, snap }).position[0]).toBe(0.5);
    const s = standWhere(boxes, [2.9, 0, 3.3], frame, { turn: 0, snap });
    expect(s.position[0]).toBeCloseTo(INNER - frame.w / 2, 1);
  });
});

describe('placing a group', () => {
  it('puts ordinary things on the map in a group of its name, in one step', () => {
    const doc = room();
    const { r, after, things } = placed(doc, { position: [0, 0, 0], yaw: 0 });
    expect(things.map((e) => e.kind)).toEqual(['prop', 'prop', 'prop', 'prop']);
    expect(after.setPieces ?? []).toEqual([]);
    expect(after.setPieceDefs ?? []).toEqual([]);
    const g = groupOf(after, things[0]!.id)!;
    expect(g.name).toBe('Sink row');
    expect(g.members).toEqual(things.map((e) => e.id));
    expect(things.map((e) => e.position[1])).toEqual([0, 1.1, 0, 1.1]);
    expect(applyCommand(after, { kind: 'batch', commands: [] }).entities).toHaveLength(5);
    // Twice is two groups, of things of their own.
    const again = placePropGroupCommand(after, SINK_ROW, { position: [0, 0, 2], yaw: Q });
    if ('error' in again) throw new Error(again.error);
    const two = applyCommand(after, again.command);
    expect(two.groups).toHaveLength(2);
    expect(new Set(two.entities.map((e) => e.id)).size).toBe(9);
    expect(r.group.id).not.toBe(again.group.id);
    // Saved and loaded: the map is one an older MapMaker reads (groups since v31).
    const back = loadMap(JSON.parse(JSON.stringify(two)));
    expect(back.ok).toBe(true);
  });

  it('refuses one that holds what this version of the game doesn’t have: the map couldn’t be played', () => {
    const odd = { ...SINK_ROW, parts: [...SINK_ROW.parts, { kind: 'prop' as const, model: 'prop.never_made', position: [0, 0, 1] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null }] };
    expect(propGroupUnknown(SINK_ROW)).toBeNull();
    expect(propGroupUnknown(odd)).toBe('this version of the game doesn’t have prop.never_made');
    expect(placePropGroupCommand(room(), odd, { position: [0, 0, 0], yaw: 0 })).toEqual({ error: 'this version of the game doesn’t have prop.never_made' });
    // (Its card still says how large it is.)
    expect(propGroupFrame(odd).w).toBeGreaterThan(1);
  });

  it('refuses the group past the most a map holds: the map couldn’t be opened again', () => {
    const doc = room();
    const full: MapDocument = { ...doc, groups: Array.from({ length: MAX_MAP_GROUPS }, (_, i) => ({ id: `group_${i}`, members: [`a${i}aa`, `b${i}bb`] })) };
    expect(placePropGroupCommand(full, SINK_ROW, { position: [0, 0, 0], yaw: 0 })).toEqual({ error: expect.stringMatching(/1,024 groups/) });
  });

  it('on a slope what stands on the floor stands on the ground there, and what hangs over it goes along', () => {
    const terrain = newTerrain(40, 2);
    const slope = { ...terrain, heights: terrain.heights.map((_, i) => (terrain.origin[0] + (i % terrain.cols) * terrain.spacing) * 20 + 500) };
    const doc: MapDocument = { ...room(), terrain: slope, classicStructure: { ...room().classicStructure, tiles: [] } };
    const { things } = placed(doc, { position: [6, 5 + 6 * 0.2, 6], yaw: 0 });
    for (const [i, x] of [-0.6, -0.6, 0.6, 0.6].entries()) {
      const ground = 5 + (6 + x - (getProp(SINK)!.size[0] / 2)) * 0.2;
      expect(things[i]!.position[1], `thing ${i}`).toBeCloseTo(ground - 0.03 + (i % 2 ? 1.1 : 0), 1);
    }
  });
});

describe('saving a selection as a group', () => {
  /** The row at the room's east wall, as a map maker sets it out by hand. */
  const furnished = () => placed(room(), standWhere(buildMapGeometry(room()), [3.3, 0, 1], propGroupFrame(SINK_ROW), { turn: 0 }));

  it('finds the back at the wall it stands at, and gives the same group back', () => {
    const { after } = furnished();
    expect(propGroupBack(after, all(after))).toBeCloseTo(-Q, 3);
    const r = propGroupFromSelection(after, all(after), { displayName: 'Sink row' });
    if ('error' in r) throw new Error(r.error);
    expect(r.definition).toMatchObject({ id: 'local.sink_row', family: 'groups', displayName: 'Sink row' });
    expect(isPropGroup(r.definition)).toBe(true);
    expect(r.problems).toEqual([]);
    expect(r.definition.parts).toHaveLength(4);
    r.definition.parts.forEach((p, i) => {
      const was = SINK_ROW.parts[i]!;
      if (p.kind !== 'prop' || was.kind !== 'prop') throw new Error(p.kind);
      expect(p.model).toBe(was.model);
      expect(p.solid).toBe(was.solid);
      p.position.forEach((v, k) => expect(v).toBeCloseTo(was.position[k]!, 2));
      expect(p.yaw).toBeCloseTo(0, 3);
    });
  });

  it('in the open the back is behind what faces one way; a button turns it', () => {
    const { after } = placed(room(), { position: [0, 0, 0], yaw: Math.PI });
    expect(Math.abs(propGroupBack(after, all(after)))).toBeCloseTo(Math.PI, 3);
    const r = propGroupFromSelection(after, all(after), { displayName: 'Side on', facing: Q });
    if ('error' in r) throw new Error(r.error);
    const f = propGroupFrame(r.definition);
    expect(f.d).toBeCloseTo(propGroupFrame(SINK_ROW).w, 2);
    expect(f.w).toBeCloseTo(propGroupFrame(SINK_ROW).d, 2);
  });

  it('holds blocks, doors, ladders and lights as well, and keeps how high a thing hangs', () => {
    const doc = room();
    const things: MapEntity[] = [
      { id: 'part1', kind: 'block', position: [1, 0, 1], size: [0.1, 2, 1.5], yaw: 0, material: 'core.wood', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 },
      { id: 'lamp1', kind: 'light', position: [1, 2.8, 1], yaw: 0, color: '#fff1d6', intensity: 1, range: 6, fixture: 'ceiling' },
    ];
    const at = applyCommand(doc, { kind: 'addEntities', entities: things });
    const r = propGroupFromSelection(at, { tiles: [], entities: ['part1', 'lamp1'] }, { displayName: 'Stall' });
    if ('error' in r) throw new Error(r.error);
    expect(r.definition.parts.map((p) => [p.kind, p.kind === 'tile' ? 0 : p.position[1]])).toEqual([['block', 0], ['light', 2.8]]);
    // Only what hangs: over the floor under it, not on it.
    const lamps = propGroupFromSelection(applyCommand(at, { kind: 'addEntities', entities: [{ ...things[1]!, id: 'lamp2', position: [2, 2.8, 1] }] }), { tiles: [], entities: ['lamp1', 'lamp2'] }, { displayName: 'Lamps' });
    if ('error' in lamps) throw new Error(lamps.error);
    expect(lamps.definition.parts.map((p) => (p.kind === 'tile' ? 0 : p.position[1]))).toEqual([2.8, 2.8]);
  });

  it('says what it can’t hold, and why', () => {
    const doc = room();
    expect(propGroupFromSelection(doc, { tiles: [doc.classicStructure.tiles[0]!.id], entities: [] }, { displayName: 'x' })).toEqual({ error: expect.stringMatching(/tiles.*set piece/) });
    expect(propGroupFromSelection(doc, { tiles: [], entities: [doc.entities[0]!.id] }, { displayName: 'x' })).toEqual({ error: expect.stringMatching(/spawn/) });
    const { after, things } = placed(doc, { position: [0, 0, 0], yaw: 0 });
    expect(propGroupFromSelection(after, { tiles: [], entities: [things[0]!.id] }, { displayName: 'x' })).toEqual({ error: expect.stringMatching(/two things/) });
  });

  it('a group from a slope stands level where the floor is level', () => {
    const terrain = newTerrain(40, 2);
    const slope = { ...terrain, heights: terrain.heights.map((_, i) => (terrain.origin[0] + (i % terrain.cols) * terrain.spacing) * 20 + 500) };
    const hill: MapDocument = { ...room(), terrain: slope, classicStructure: { ...room().classicStructure, tiles: [] } };
    const { after } = placed(hill, { position: [6, 6.2, 6], yaw: 0 });
    const r = propGroupFromSelection(after, all(after), { displayName: 'Sink row' });
    if ('error' in r) throw new Error(r.error);
    expect(r.definition.parts.map((p) => (p.kind === 'tile' ? 0 : Math.round(p.position[1] * 100) / 100))).toEqual([0, 1.1, 0, 1.1]);
  });

  it('is no set piece: nothing puts one on the map as one', () => {
    const doc = room();
    const c = addSetPieceDefCommand(doc, SINK_ROW);
    expect(c).toEqual({ error: expect.stringMatching(/prop group/) });
  });
});

describe('the prop groups we ship (content/setpieces/groups.json)', () => {
  const shipped = [...builtInSetPieces().pieces.values()].filter(isPropGroup);
  /** A 30° section of round tiers: its circle's centre lies 7.6125 m in front of its middle. */
  const ROUND = 'kit.seat.tiers_round';
  const boxOf = (e: MapEntity) => {
    if (e.kind !== 'prop') throw new Error(e.kind);
    const at = footprint(e);
    const [xs, zs] = [at.map((p) => p[0]), at.map((p) => p[1])];
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: e.position[1], y1: e.position[1] + getProp(e.model)!.size[1] * e.scale };
  };

  it('there are some, each of two things or more, all of them kit pieces of ours', () => {
    expect(shipped.length).toBeGreaterThanOrEqual(7);
    for (const d of shipped) {
      expect(d.parts.length, d.id).toBeGreaterThanOrEqual(2);
      for (const p of d.parts) expect(p.kind === 'prop' && p.model.startsWith('kit.'), `${d.id}: ${p.kind === 'prop' ? p.model : p.kind}`).toBe(true);
    }
  });

  it.each(shipped.map((d) => [d.displayName, d] as const))('%s: put down at a wall nothing of it stands in the wall, in the floor or in another of its things', (_, def) => {
    const boxes = buildMapGeometry(room());
    const s = standWhere(boxes, [0, 0, 3.4], propGroupFrame(def), { turn: 0 });
    expect(s.against).toContain('N');
    const { things } = placed(room(), s, def);
    const at = things.map(boxOf);
    expect(Math.max(...at.map((b) => b.z1))).toBeLessThan(INNER);
    // (Something of it is at the wall: its back is the side saved as its back.)
    expect(Math.max(...at.map((b) => b.z1))).toBeGreaterThan(INNER - 0.01);
    expect(Math.min(...at.map((b) => b.y0))).toBeGreaterThanOrEqual(0);
    at.forEach((a, i) => at.slice(i + 1).forEach((b, k) => {
      const [p, q] = [things[i]!, things[i + 1 + k]!].map((e) => e as Extract<MapEntity, { kind: 'prop' }>) as [Extract<MapEntity, { kind: 'prop' }>, Extract<MapEntity, { kind: 'prop' }>];
      if (p.model === ROUND || q.model === ROUND) {
        // Slices of one ring: their rectangles cross, the slices meet face to face (tools/content/test/roundTiers.test.mjs), and what they stand round
        // keeps inside the first tier's front, 6.6 m from the centre.
        const centre = (e: typeof p) => [e.position[0] + 7.6125 * Math.sin(e.yaw), e.position[2] + 7.6125 * Math.cos(e.yaw)] as const;
        const [c, other] = p.model === ROUND ? [centre(p), q] : [centre(q), p];
        if (other.model === ROUND) {
          const d = centre(other);
          expect(Math.hypot(c[0] - d[0], c[1] - d[1]), `${def.displayName}: ${i} and ${i + 1 + k}, one centre`).toBeLessThan(0.01);
          const turns = ((q.yaw - p.yaw) * 6) / Math.PI;
          expect(Math.abs(turns - Math.round(turns))).toBeLessThan(0.01);
          expect(Math.abs(Math.round(turns)) % 12).not.toBe(0);
        } else expect(Math.max(...footprint(other).map(([x, z]) => Math.hypot(x! - c[0], z! - c[1])))).toBeLessThan(6.5);
        return;
      }
      const deep = Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      expect(deep, `${def.displayName}: ${i} and ${i + 1 + k}`).toBeLessThan(0.02);
    }));
  });

  it('none can be placed as a set piece', () => {
    for (const d of shipped) expect(placeSetPieceCommand(room(), d.id, 5, 5, 0)).toEqual({ error: expect.stringMatching(/prop group/) });
  });
});
