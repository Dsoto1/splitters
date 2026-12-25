// POST-OUTSIDE (2026-12-25): some parts of the Build tool's stood out over the building's own outline, and the problem list
// said "its corner … is outside the footprint" of a building nobody had done anything odd to. A post on the middle of an
// open side stood half outside it, out of line with those at the side's ends; a straight stair's last tread ended half a
// millimetre past the bay line (its middle and its size are each kept to a whole millimetre), its handrails and the
// stringers under open treads leaned over it. Now all of it stays inside (editor/building.ts postSpec,
// editor/buildingShapes.ts stairLayout). A house saved before is drawn and numbered as it was until its next edit.
import { describe, expect, it } from 'vitest';
import {
  BAY,
  EditHistory,
  applyCommand,
  boxCorners,
  buildMapDecor,
  buildMapGeometry,
  buildingsOn,
  builtInSetPieces,
  ceilingCommand,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deriveBuilding,
  derivationOf,
  digBasementCommand,
  dressBuildingCommand,
  expandSetPieces,
  loadMap,
  newMapDocument,
  openingCommand,
  partRuleOf,
  postCommand,
  roomCommand,
  serializeMap,
  stairCommand,
  visibleFaces,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type PostLook,
  type SetPiecePart,
} from '../src/index.ts';

const LOOKS: PostLook[] = ['square', 'round', 'quoin', 'timber', 'pillar'];
type Block = Extract<SetPiecePart, { kind: 'block' }>;
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Inside the outline');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
/** Every corner of a part, in the building's frame. */
const corners = ({ position: [x, y, z], size: [w, h, d], yaw, pitch, roll }: Block) => boxCorners({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], yaw, pitch, roll });
const span = (parts: readonly Block[], axis: 0 | 2): [number, number] => {
  const at = parts.flatMap((q) => corners(q).map((c) => Math.round(c[axis] * 1e4) / 1e4));
  return [Math.min(...at), Math.max(...at)];
};
/** The parts of the post on a grid corner (`key`), and of a storey's stairs. */
const madeBy = (b: BuildingData, site: (a: string) => boolean): Block[] => {
  const d = deriveBuilding(b);
  return d.parts.filter((q, i): q is Block => q.kind === 'block' && site(d.addresses[i]![0]!));
};
const postOn = (b: BuildingData, key: string): Block[] => madeBy(b, (a) => a.split('#')[0] === `0:post:${key}`);
/** Bays under one ceiling on open ground, and a post on each of `at` (grid corners). */
const roofed = (bays: readonly (readonly [number, number])[], at: readonly (readonly [number, number])[], look: PostLook): MapDocument => {
  let doc = blank();
  for (const [x, y] of bays) doc = run(doc, ceilingCommand(doc, { x0: x, y0: y, x1: x, y1: y }, 0));
  for (const [X, Y] of at) doc = run(doc, postCommand(doc, X, Y, 0, look));
  return doc;
};
/** Nothing in the problem list about any of the map's buildings, and no two faces drawn in one place. */
const sound = (doc: MapDocument, what: string): void => {
  for (const d of doc.setPieceDefs ?? []) expect(checkSetPieceDefinition(d), what).toEqual([]);
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  const boxes = [...buildMapGeometry(r.map), ...buildMapDecor(r.map)];
  expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) }), what).toEqual([]);
};

describe('a post with no wall at it', () => {
  it('stands inside the outline on an open side, in one line with those at the side’s ends, in every look', () => {
    // A ceiling of 3 × 2 bays: a post on each corner of its grid, the two in the middle of it among them.
    const bays = [0, 1, 2].flatMap((x) => [0, 1].map((y) => [x, y] as const));
    const at = [0, 1, 2, 3].flatMap((X) => [0, 1, 2].map((Y) => [X, Y] as const));
    for (const look of LOOKS) {
      const doc = roofed(bays, at, look);
      expect(buildingsOn(doc)).toHaveLength(1);
      const b = only(doc).def.building;
      const x = (X: number) => (X - 1) * BAY;
      for (const [X, Y] of at) {
        const post = postOn(b, `${X},${Y}`);
        expect(post.length, `${look} ${X},${Y}`).toBeGreaterThan(0);
        // Along each axis: in the outline and touching it on a side, else in the middle of its grid corner.
        for (const [axis, k, last] of [[0, X, 3], [2, Y, 2]] as const) {
          const [lo, hi] = span(post, axis);
          if (k === 0) expect([look, X, Y, axis, lo]).toEqual([look, X, Y, axis, x(0)]);
          else if (k === last) expect([look, X, Y, axis, hi]).toEqual([look, X, Y, axis, x(last)]);
          else expect((lo + hi) / 2, `${look} ${X},${Y}`).toBeCloseTo(x(k), 3);
          expect(hi - lo, `${look} ${X},${Y}`).toBeLessThan(1.2);
        }
      }
      // As deep on the side as at its ends: one line of posts, front and back.
      for (const Y of [0, 2]) expect(new Set(at.filter(([, y]) => y === Y).map(([X]) => span(postOn(b, `${X},${Y}`), 2).join())).size, look).toBe(1);
      sound(doc, look);
    }
  });

  it('stands over the building’s own bays wherever they lie round its corner, in every look', () => {
    // The four bays round grid corner (2, 2), any of them there: on the cells' own corner, where the footprint ends.
    const round = [[1, 1], [2, 1], [1, 2], [2, 2]] as const;
    let n = 0;
    for (let m = 1; m < 16; m++) {
      const bays = round.filter((_, i) => m & (1 << i));
      for (const look of LOOKS) {
        // (Written down as a building holds it, every outline side open: corner to corner two ceilings are two buildings.)
        const keys = bays.map(([x, y]) => `${x},${y}`);
        const beside = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] } as const;
        const edges = Object.fromEntries(bays.flatMap(([x, y]) => Object.entries(beside).flatMap(([side, [dx, dy]]) => (keys.includes(`${x + dx},${y + dy}`) ? [] : [[`${x},${y}:${side}`, 'open']]))));
        const b = { ...only(roofed([[1, 1]], [], look)).def.building, storeys: [{ z: 0, bays: keys, edges, noFloor: keys, ceiling: keys, posts: { '2,2': look } }] } as BuildingData;
        const post = postOn(b, '2,2');
        expect(post.length).toBeGreaterThan(0);
        for (const q of post) {
          const [[x0, x1], [z0, z1]] = [span([q], 0), span([q], 2)];
          // Whatever quarter round the corner (at 4 m, 4 m) it reaches into is one of the bays.
          for (const [i, [px, pz]] of [[x0 < 4 - 1e-3, z0 < 4 - 1e-3], [x1 > 4 + 1e-3, z0 < 4 - 1e-3], [x0 < 4 - 1e-3, z1 > 4 + 1e-3], [x1 > 4 + 1e-3, z1 > 4 + 1e-3]].entries()) if (px && pz) expect(!!(m & (1 << i)), `${look}, bays ${m}, quarter ${i}`).toBe(true);
          n++;
        }
      }
    }
    expect(n).toBeGreaterThan(100);
  });
});

/** Rooms of 4 × 4 bays from two places in the cells' grid, and a stair of every length, width and look up from each bay that has room. */
const stairs = (each: (doc: MapDocument, name: string) => void): number => {
  let n = 0;
  for (const o of [0, 1]) {
    const room = run(blank(), roomCommand(blank(), { x0: o, y0: o, x1: o + 3, y1: o + 3 }, 0));
    for (const dir of ['N', 'E', 'S', 'W'] as const)
      for (const options of [{}, { rails: true }, { open: true }, { long: true, rails: true }, { long: true, open: true }, { wide: true, open: true, rails: true, look: 'wood' }] as const)
        for (let i = 0; i < 16; i++) {
          const r = stairCommand(room, o + (i % 4), o + (i >> 2), 0, 'straight', dir, undefined, { options });
          if ('error' in r) continue;
          n++;
          each(applyCommand(room, r.command), `${JSON.stringify(options)} ${dir} from ${o + (i % 4)}, ${o + (i >> 2)}`);
        }
  }
  return n;
};

describe('a straight stair', () => {
  it('ends on the bay line: its last tread right on it, nothing of it past it, and no line in the problem list', () => {
    const n = stairs((doc, name) => {
      const b = only(doc).def.building;
      const s = b.storeys[0]!.stairs![0]!;
      const [bx, by] = s.bay.split(',').map(Number) as [number, number];
      const [dx, dz] = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] }[s.dir] as [number, number];
      const runs = s.long ? 3 : 2;
      // How far along its climb a corner is, from the back edge of its bottom bay.
      const along = (c: readonly number[]) => (dx ? (c[0]! - (bx * BAY - BAY / 2)) * dx : (c[2]! - (by * BAY - BAY / 2)) * dz) + BAY / 2;
      const parts = madeBy(b, (a) => a.startsWith('0:stair:'));
      const ends = parts.map((q) => Math.max(...corners(q).map(along)));
      expect(Math.max(...ends), name).toBeLessThanOrEqual(runs * BAY + 1e-9);
      const treads = parts.filter((q) => !q.pitch && !q.roll && Math.min(q.size[0], q.size[2]) > 0.3).map((q) => ({ from: Math.min(...corners(q).map(along)), to: Math.max(...corners(q).map(along)), top: q.position[1] + q.size[1] }));
      treads.sort((p, q) => p.top - q.top);
      expect(treads, name).toHaveLength(16);
      expect(treads[15]!.to, name).toBeCloseTo(runs * BAY, 9);
      // No tread stands off the one before it by more than the rounding to whole millimetres; the last one meets it.
      treads.forEach((t, i) => i && expect(t.from - treads[i - 1]!.to, `${name}, tread ${i + 1}`).toBeLessThan(i === 15 && !s.long ? 1e-9 : 1.01e-3));
      expect(checkSetPieceDefinition(only(doc).def), name).toEqual([]);
      // Handrails and stringers run as they did, as steep and in the same line: only their upper ends come sooner.
      const was = deriveBuilding(b, undefined, 1).parts;
      deriveBuilding(b).parts.forEach((q, i) => {
        const o = was[i]!;
        if (q.kind !== 'block' || o.kind !== 'block' || !(q.pitch || q.roll)) return;
        expect([q.pitch, q.roll], name).toEqual([o.pitch, o.roll]);
        const [run, up] = [Math.hypot(o.position[0] - q.position[0], o.position[2] - q.position[2]), o.position[1] - q.position[1]];
        expect(run, name).toBeGreaterThan(0.01);
        expect(run, name).toBeLessThan(0.1);
        expect(up / run, name).toBeCloseTo(Math.tan(Math.abs(q.pitch || q.roll || 0)), 1);
      });
    });
    expect(n).toBeGreaterThan(300);
  });

  it('dug with a basement, under a room at any place in the grid: no line in the problem list either', () => {
    for (const [x0, y0, x1, y1] of [[0, 0, 1, 1], [0, 0, 1, 0], [1, 1, 2, 1], [0, 0, 0, 1], [1, 0, 1, 2], [0, 0, 2, 1], [1, 1, 3, 3]] as const) {
      const room = run(blank(), roomCommand(blank(), { x0, y0, x1, y1 }, 0));
      const doc = run(room, digBasementCommand(room, only(room).placement.id));
      expect(checkSetPieceDefinition(only(doc).def), `${x0},${y0} to ${x1},${y1}`).toEqual([]);
    }
  });
});

describe('a house saved before', () => {
  /** A yard under a ceiling with a post on its open side, and a stair with handrails up to the edge of the storey above. */
  const today = (): MapDocument => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 3, y1: 1 }, 0));
    doc = run(doc, stairCommand(doc, 2, 0, 0, 'straight', 'E', undefined, { options: { rails: true, open: true } }));
    doc = run(doc, ceilingCommand(doc, { x0: 0, y0: 2, x1: 3, y1: 2 }, 0));
    for (const X of [0, 1, 2, 3, 4]) doc = run(doc, postCommand(doc, X, 3, 0, 'pillar'));
    expect(buildingsOn(doc)).toHaveLength(1);
    return doc;
  };
  /** The same house as it was stored until 2026-12-25. */
  const saved = (dress: Pick<BuildingData, 'paint' | 'hide'> = {}): MapDocument => {
    const doc = today();
    const def = doc.setPieceDefs![0]!;
    const building = { ...def.building!, ...dress };
    return { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, 1).parts }] };
  };
  const open = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true });
    if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
    return r.map;
  };

  it('is drawn and saved again as it is, each part under the number it had; the next edit brings its posts and its stair in, and undone it is as it was', () => {
    const doc = open(serializeMap(saved()));
    const text = serializeMap(doc);
    expect(serializeMap(open(text))).toBe(text);
    const b = only(doc);
    const [was, now] = [deriveBuilding(b.def.building, undefined, 1), deriveBuilding(b.def.building)];
    expect(checkSetPieceDefinition(b.def).length).toBeGreaterThan(3);
    // The same parts under the same numbers and addresses by either rules: only where some of them stand differs.
    expect(now.addresses).toEqual(was.addresses);
    expect(now.rules).toEqual(was.rules);
    expect(new Set(was.parts.flatMap((q, i) => (JSON.stringify(q) === JSON.stringify(now.parts[i]) ? [] : [was.rules[i]])))).toEqual(new Set(['corner', 'stair']));
    expect(b.def.parts).toEqual(was.parts);
    expect(derivationOf(b.def)!.parts).toEqual(was.parts);
    was.parts.forEach((_, i) => expect([i, partRuleOf(doc, `sp_${b.placement.id}_${i}`)]).toMatchObject([i, { rule: was.rules[i], stale: false }]));
    const h = new EditHistory(doc);
    h.execute('Window', ok(openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'window')).command);
    expect(checkSetPieceDefinition(only(h.doc).def)).toEqual([]);
    expect(only(h.doc).def.parts).toEqual(deriveBuilding(only(h.doc).def.building).parts);
    h.undo();
    expect(serializeMap(h.doc)).toBe(text);
  });

  it('is known by its posts alone, and by its stair alone; one made by neither rules is taken as made today', () => {
    let yard = run(blank(), ceilingCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    yard = run(yard, postCommand(yard, 1, 0, 0, 'square'));
    const hall = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const steps = run(hall, stairCommand(hall, 0, 0, 0, 'straight', 'N'));
    for (const [doc, rule] of [[yard, 'corner'], [steps, 'stair']] as const) {
      const def = only(doc).def;
      const [now, was] = [deriveBuilding(def.building), deriveBuilding(def.building, undefined, 1)];
      expect(was.parts).not.toEqual(now.parts);
      expect(derivationOf({ building: def.building, parts: structuredClone(now.parts) })!.parts).toEqual(now.parts);
      expect(derivationOf({ building: def.building, parts: structuredClone(was.parts) })!.parts).toEqual(was.parts);
      // (A part of it moved by hand in the file: neither rules made that.)
      const odd = structuredClone(was.parts).map((q, i) => (was.rules[i] === rule && q.kind === 'block' ? { ...q, position: [q.position[0], q.position[1] + 0.3, q.position[2]] as [number, number, number] } : q));
      expect(derivationOf({ building: def.building, parts: odd })!.parts).toEqual(now.parts);
    }
  });

  it('keeps the paint on a post and on the last tread, before its next edit and after it', () => {
    const doc0 = saved();
    const def = only(doc0).def;
    const { addresses, rules } = derivationOf(def)!;
    const post = addresses.findIndex(([a]) => a!.split('#')[0] === '0:post:2,3');
    const tread = rules.lastIndexOf('stair', rules.length - 1);
    expect(Math.min(post, tread)).toBeGreaterThan(0);
    const red = { material: 'core.red_brick', tint: '#aa3322' };
    // (Painted by hand on the house as it stands: the building takes the paint by the part's address, and is made anew.)
    const painted = run(doc0, dressBuildingCommand(doc0, only(doc0).placement.id, { paint: [{ at: addresses[post]!, style: red }, { at: addresses[tread]!, style: red }] } as Parameters<typeof dressBuildingCommand>[2]));
    const wears = (doc: MapDocument, i: number) => {
      const e = expandSetPieces(doc, builtInSetPieces()).map.entities.find((q) => q.id === `sp_${only(doc).placement.id}_${i}`);
      return e?.kind === 'block' ? [e.material, e.tint] : null;
    };
    for (const i of [post, tread]) expect(wears(painted, i)).toEqual([red.material, red.tint]);
    // Stored with its paint until 2026-12-25, opened today: it wears it there, and after the next edit too.
    const old = saved({ paint: only(painted).def.building.paint });
    for (const i of [post, tread]) expect(wears(old, i)).toEqual([red.material, red.tint]);
    const edited = run(old, openingCommand(old, { bay: [0, 0], side: 'S' }, 0, 'window'));
    const at = derivationOf(only(edited).def)!.addresses;
    for (const i of [post, tread]) expect(wears(edited, at.findIndex((a) => a.includes(addresses[i]![0]!)))).toEqual([red.material, red.tint]);
  });
});
