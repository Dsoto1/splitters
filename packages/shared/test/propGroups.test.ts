import { describe, expect, it } from 'vitest';
import {
  addSetPieceDefCommand,
  applyCommand,
  buildMapGeometry,
  getProp,
  groupOf,
  isPropGroup,
  loadMap,
  newMapDocument,
  newTerrain,
  placePropGroupCommand,
  propFrame,
  propGroupBack,
  propGroupFrame,
  propGroupFromSelection,
  SetPieceDefinition,
  standWhere,
  supportBoxes,
  yawXZ,
  type MapDocument,
  type MapEntity,
  type Selection,
  type StandFrame,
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

  it('refuses the group that would be the map’s 257th: the map couldn’t be opened again', () => {
    const doc = room();
    const full: MapDocument = { ...doc, groups: Array.from({ length: 256 }, (_, i) => ({ id: `group_${i}`, members: [`a${i}aa`, `b${i}bb`] })) };
    expect(placePropGroupCommand(full, SINK_ROW, { position: [0, 0, 0], yaw: 0 })).toEqual({ error: expect.stringMatching(/256 groups/) });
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
