// MapMaker: supports per bay (docs/MAPMAKER_SUPPORTS_LADDERS.md part A; map format v70). A hanging bay's supports can
// be turned off by itself (the bay's card, or Erase on a support post): the posts and beams follow the outline of the
// bays still carried, a post shared with a carried bay stays, the Air check names the bays left hanging, and the
// building's Supports switch keeps the choices under it. Below: what a post stands on (2026-12-22).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingChecks,
  buildingsOn,
  builtInSetPieces,
  deriveBuilding,
  derivationOf,
  designerMap,
  EditHistory,
  eraseCommand,
  expandSetPieces,
  holeCommand,
  loadMap,
  MapDocument as MapSchema,
  MAP_FORMAT_VERSION,
  migrateMapDocument,
  newMapDocument,
  openingCommand,
  partRuleOf,
  plinthCommand,
  roomCommand,
  serializeMap,
  setRuleCommand,
  stairCommand,
  supportAt,
  supportsHere,
  supportsHereCommand,
  withDesignJoined,
  type BayRect,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Supports per bay');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 3 × 1-bay room on Level 1 over open ground (map bays 2..4 × 2): every bay hangs; 8 posts round it. */
const deck = (): MapDocument => run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 2 }, 1));
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const supports = (doc: MapDocument) => {
  const d = deriveBuilding(only(doc).def.building);
  const parts = d.parts.filter((_, i) => d.rules[i] === 'support') as { kind: string; position: number[]; size: number[] }[];
  // Posts: the tall thin blocks standing from the ground.
  const posts = parts.filter((p) => p.kind === 'block' && p.size[1]! > 2 && p.size[0]! < 1 && p.size[2]! < 1);
  return { n: parts.length, posts: posts.map((p) => `${Math.round(p.position[0]! / 4)},${Math.round(p.position[2]! / 4)}`).sort() };
};
const air = (doc: MapDocument) => buildingChecks(only(doc).def.building).filter((c) => c.check === 'air');

describe('supports per bay (v70)', () => {
  it('the format is v70 and a v69 map migrates as it is', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(70);
    const doc = deck();
    const old = { ...structuredClone(doc), formatVersion: 69 };
    const up = migrateMapDocument(old);
    expect(up.fromVersion).toBe(69);
    expect(up.doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(up.doc.setPieceDefs).toEqual(doc.setPieceDefs);
    expect(MapSchema.safeParse(up.doc).success).toBe(true);
  });

  it('every hanging bay is carried to start with: 8 posts, nothing in the air', () => {
    const doc = deck();
    expect(supports(doc).posts).toHaveLength(8);
    expect(air(doc)).toEqual([]);
    expect(supportsHere(doc, 3, 2, 1)).toEqual({ hangs: true, on: true, rule: true });
  });

  it('one end bay off: its two own posts go, the two it shares with the next bay stay', () => {
    const doc = deck();
    const r = ok(supportsHereCommand(doc, [[4, 2]], 1, false));
    expect(r.changed).toBe(1);
    const off = applyCommand(doc, r.command);
    expect(only(off).def.building.storeys.find((s) => s.z === 1)!.noSupports).toHaveLength(1);
    expect(supports(off).posts).toHaveLength(6);
    const before = new Set(supports(doc).posts);
    for (const p of supports(off).posts) expect(before.has(p)).toBe(true);
    expect(MapSchema.safeParse(off).success).toBe(true);
    expect(supportsHere(off, 4, 2, 1)).toEqual({ hangs: true, on: false, rule: true });
  });

  it('the middle bay off: every post stays (each is shared with a carried bay)', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[3, 2]], 1, false));
    expect(supports(off).posts).toEqual(supports(doc).posts);
  });

  it('the Air check names only the bays whose supports are off', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[3, 2], [4, 2]], 1, false));
    const found = air(off);
    expect(found).toHaveLength(1);
    expect(found[0]!.bays).toHaveLength(2);
    expect(found[0]!.message).toMatch(/2 bays stand in the air/);
    const one = air(run(doc, supportsHereCommand(doc, [[4, 2]], 1, false)));
    expect(one[0]!.message).toMatch(/1 bay stands in the air/);
  });

  it('all off: no supports; on again brings them back as they were; one undo step each', () => {
    const doc = deck();
    const r = ok(supportsHereCommand(doc, [[2, 2], [3, 2], [4, 2]], 1, false));
    expect(r.changed).toBe(3);
    const off = applyCommand(doc, r.command);
    expect(supports(off).n).toBe(0);
    const on = run(off, supportsHereCommand(off, [[2, 2], [3, 2], [4, 2]], 1, true));
    expect(supports(on)).toEqual(supports(doc));
    expect(only(on).def.building.storeys.find((s) => s.z === 1)!.noSupports).toBeUndefined();
  });

  it("the building's switch is all off, and keeps the per-bay choices under it", () => {
    const doc = deck();
    const part = run(doc, supportsHereCommand(doc, [[4, 2]], 1, false));
    const allOff = run(part, setRuleCommand(part, only(part).placement.id, 'supports', false));
    expect(supports(allOff).n).toBe(0);
    expect(air(allOff)[0]!.bays).toHaveLength(3);
    const back = run(allOff, setRuleCommand(allOff, only(allOff).placement.id, 'supports', true));
    expect(supports(back)).toEqual(supports(part));
  });

  it('refusals: a bay on the ground has nothing to turn off; twice says so', () => {
    const ground = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 2 }, 0));
    expect(supportsHereCommand(ground, [[2, 2]], 0, false)).toMatchObject({ error: expect.stringMatching(/Nothing hangs here/) });
    expect(supportsHere(ground, 2, 2, 0)).toMatchObject({ hangs: false });
    const doc = deck();
    expect(supportsHereCommand(doc, [[2, 2]], 1, true)).toMatchObject({ error: expect.stringMatching(/on here already/) });
    expect(supportsHereCommand(doc, [[9, 9]], 1, false)).toMatchObject({ error: 'No building here' });
  });

  it('Erase on a support post (from the ground level) turns off the bays it carries', () => {
    const doc = deck();
    // The south-west corner of map bay (2, 2): the end post, carrying bay (2, 2) alone.
    const hit = supportAt(doc, 2, 2, 0)!;
    expect(hit.z).toBe(1);
    expect(hit.bays).toHaveLength(1);
    const off = run(doc, eraseCommand(doc, { kind: 'support', corner: [2, 2] }, 0));
    expect(supportsHere(off, 2, 2, 1)).toMatchObject({ on: false });
    expect(supports(off).posts).toHaveLength(6);
    // A post between two bays carries both.
    expect(supportAt(doc, 3, 2, 0)!.bays).toHaveLength(2);
    const both = run(doc, eraseCommand(doc, { kind: 'support', corner: [3, 2] }, 0));
    expect(supports(both).posts).toHaveLength(4);
    // Nothing there once they are off, and nothing where no post stands.
    expect(supportAt(off, 2, 2, 0)).toBeNull();
    expect(eraseCommand(doc, { kind: 'support', corner: [8, 8] }, 0)).toMatchObject({ error: 'No support post here' });
  });

  it('a room joined beside it keeps the choice on its bay', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[4, 2]], 1, false));
    // A room west of it (the building's frame moves): the bay turned off is still map bay (4, 2).
    const wider = run(off, roomCommand(off, { x0: 0, y0: 2, x1: 1, y1: 2 }, 1));
    expect(buildingsOn(wider)).toHaveLength(1);
    expect(supportsHere(wider, 4, 2, 1)).toMatchObject({ hangs: true, on: false });
    expect(supportsHere(wider, 0, 2, 1)).toMatchObject({ hangs: true, on: true });
  });
});

// Until 2026-12-22 a post under a hanging floor stood on the highest floor in any bay round its corner. Under a room two
// storeys over another it went down through that room's ceiling, and beside a taller house it ended in the air.
describe('what a support post stands on', () => {
  const lib = builtInSetPieces();
  const rect = (x0: number, y0: number, x1 = x0, y1 = y0): BayRect => ({ x0, y0, x1, y1 });
  /** The two editors, and one's way of running a step. In the Structure Designer all that is drawn is one structure. */
  const EDITORS = {
    'on the map': { start: blank, run },
    'in the Structure Designer': {
      start: () => designerMap(null, { theme: 'core.prototype' }).doc,
      run: (doc: MapDocument, r: { command: EditCommand } | { error: string }) => applyCommand(doc, withDesignJoined(doc, ok(r).command, lib)),
    },
  };
  type Editor = (typeof EDITORS)[keyof typeof EDITORS];
  /** Rooms of 2 × 2 bays (map bays 2..3 × 2..3) one over the other, then the levels in `out` erased again. */
  const stack = (at: Editor, top: number, out: readonly number[]): MapDocument => {
    let doc = at.start();
    for (let level = 0; level <= top; level++) doc = at.run(doc, roomCommand(doc, rect(2, 2, 3, 3), level));
    for (const level of out) for (const bay of [[2, 2], [3, 2], [2, 3], [3, 3]] as const) doc = at.run(doc, eraseCommand(doc, { kind: 'bay', bay }, level));
    expect(buildingsOn(doc)).toHaveLength(1);
    return doc;
  };
  /** A house of two storeys and, beside it, a room on Level 3: its posts on the line they share stood at 4 m, on nothing. */
  const lean = (at: Editor): MapDocument => {
    let doc = at.start();
    for (const level of [0, 1, 2, 3]) doc = at.run(doc, roomCommand(doc, rect(2, 2, 3, 3), level));
    doc = at.run(doc, roomCommand(doc, rect(4, 2, 5, 3), 3));
    for (const level of [2, 3]) for (const bay of [[2, 2], [3, 2], [2, 3], [3, 3]] as const) doc = at.run(doc, eraseCommand(doc, { kind: 'bay', bay }, level));
    return doc;
  };
  /** The posts under the hanging floors as the map is drawn: each by its corner of the bay grid, `foot` to `top` (m). */
  const posts = (doc: MapDocument): string[] =>
    expandSetPieces(doc, lib)
      .map.entities.flatMap((e) => (e.kind === 'block' && partRuleOf(doc, e.id)?.rule === 'support' && e.size[0] === 0.45 && e.size[2] === 0.45 ? [`${Math.round(e.position[0] / 4) + 1},${Math.round(e.position[2] / 4) + 1}: ${e.position[1]} to ${e.position[1] + e.size[1]}`] : []))
      .sort();
  /** The eight posts round rooms of 2 × 2 bays, each from `foot` (its own where `but` names it) to `top`. */
  const round = (foot: number, top: number, but: Record<string, number> = {}) => ['2,2', '2,3', '2,4', '3,2', '3,4', '4,2', '4,3', '4,4'].map((at) => `${at}: ${but[at] ?? foot} to ${top}`);
  /** The lowest any part of the supports reaches (m): posts, footings, braces and beams. */
  const lowest = (doc: MapDocument) => Math.min(...expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' && partRuleOf(doc, e.id)?.rule === 'support' ? [e.position[1]] : [])));

  for (const [where, at] of Object.entries(EDITORS)) {
    it(`${where}: the ceiling of the room two storeys down, nothing of it in that room`, () => {
      const doc = stack(at, 2, [1]);
      expect(posts(doc)).toEqual(round(4, 7.5));
      expect(lowest(doc)).toBe(4);
      // Four storeys, the second and the fourth taken out: one ceiling carries the next.
      const four = stack(at, 4, [1, 3]);
      expect(posts(four)).toEqual([...round(4, 7.5), ...round(12, 15.5)].sort());
    });

    it(`${where}: where that ceiling is taken out, the floor under it, as before`, () => {
      const doc = stack(at, 2, [1]);
      const off = (...bays: [number, number][]) => bays.reduce((d, bay) => at.run(d, eraseCommand(d, { kind: 'ceiling', bay }, 0)), doc);
      // (Of the posts round a bay, the ones at its other corners have the next bay's ceiling under them.)
      expect(posts(off([2, 2]))).toEqual(round(4, 7.5, { '2,2': 0 }));
      expect(posts(off([2, 2], [3, 2]))).toEqual(round(4, 7.5, { '2,2': 0, '3,2': 0, '4,2': 0 }));
      expect(posts(off([2, 2], [3, 2], [2, 3], [3, 3]))).toEqual(round(0, 7.5));
    });

    it(`${where}: through a hole and through a stairwell, the floor below them`, () => {
      // Two storeys and a room over them on Level 3: on Level 1's ceiling, and where that is out on Level 1's floor.
      let doc = stack(at, 3, [2]);
      expect(posts(doc)).toEqual(round(8, 11.5));
      for (const bay of [[2, 2], [3, 2]] as const) doc = at.run(doc, eraseCommand(doc, { kind: 'ceiling', bay }, 1));
      expect(posts(doc)).toEqual(round(8, 11.5, { '2,2': 4, '3,2': 4, '4,2': 4 }));
      // (Half-bay cells of 2 m: the corner of bay 2, 2 where the first of them stands.)
      const [hx, hy] = [2, 2];
      expect(posts(at.run(doc, holeCommand(doc, hx, hy, 1)))).toEqual(round(8, 11.5, { '2,2': 0, '3,2': 4, '4,2': 4 }));
      const stairs = at.run(doc, stairCommand(doc, 2, 2, 0, 'straight', 'E'));
      expect(posts(stairs)).toEqual(round(8, 11.5, { '2,2': 0, '3,2': 0, '4,2': 0 }));
    });

    it(`${where}: beside a taller house the ground, not the air at the height of its upper floor`, () => {
      const doc = lean(at);
      expect(buildingsOn(doc)[0]!.def.building.storeys.map((s) => s.bays.length)).toEqual([4, 4, 4]);
      expect(posts(doc)).toEqual(['4,2', '4,3', '4,4', '5,2', '5,4', '6,2', '6,3', '6,4'].map((c) => `${c}: 0 to 11.5`));
    });

    it(`${where}: beside a building on a plinth the ground outside, a plinth below its floor`, () => {
      // A room, and a balcony hung on the one over it.
      let doc = at.start();
      doc = at.run(doc, roomCommand(doc, rect(2, 2, 3, 3), 0));
      doc = at.run(doc, roomCommand(doc, rect(2, 2, 4, 3), 1));
      const balcony = (d: MapDocument) => posts(d).join('; ');
      const as = (rise: number) => ['5,2', '5,3', '5,4'].map((c) => `${c}: 0 to ${rise + 3.5}`).join('; ');
      expect(balcony(doc)).toBe(as(0));
      for (const plinth of [0.5, 1, 1.5]) {
        const up = at.run(doc, plinthCommand(doc, buildingsOn(doc)[0]!.placement.id, plinth));
        expect([plinth, balcony(up), lowest(up)]).toEqual([plinth, as(plinth), 0]);
      }
    });
  }

  it('Erase takes a post off on the levels it stands on: not from the room under that ceiling', () => {
    const doc = stack(EDITORS['on the map'], 2, [1]);
    expect(supportAt(doc, 2, 2, 0)).toBeNull();
    expect(eraseCommand(doc, { kind: 'support', corner: [2, 2] }, 0)).toEqual({ error: 'No support post here' });
    expect(supportAt(doc, 2, 2, 1)).toMatchObject({ z: 2, bays: [expect.any(String)] });
    // (The bay it carried hangs free: the outline of the ones still carried turns in at the middle.)
    const off = run(doc, eraseCommand(doc, { kind: 'support', corner: [2, 2] }, 1));
    expect(posts(off)).toEqual([...round(4, 7.5).slice(1), '3,3: 4 to 7.5'].sort());
  });

  describe('a map saved before, its posts down through the lower room', () => {
    /** The map with its buildings' parts as they were stored then. */
    const asSaved = (doc: MapDocument): MapDocument => ({ ...doc, setPieceDefs: doc.setPieceDefs!.map((d) => ({ ...d, parts: deriveBuilding(d.building!, undefined, true).parts })) });
    /** Rooms on Ground, Level 2 and Level 4 one over the other, and one that hangs over open ground beside them on Level 1. */
    const tower = (): MapDocument => {
      let doc = blank();
      for (const level of [0, 1, 2, 3, 4]) doc = run(doc, roomCommand(doc, rect(2, 2, 3, 3), level));
      doc = run(doc, roomCommand(doc, rect(4, 2, 4, 3), 1));
      for (const level of [1, 3]) for (const bay of [[2, 2], [3, 2], [2, 3], [3, 3]] as const) doc = run(doc, eraseCommand(doc, { kind: 'bay', bay }, level));
      return doc;
    };
    const beside = ['5,2', '5,3', '5,4'].map((c) => `${c}: 0 to 3.5`);
    // (Level 2's corners on the line it shares with that one are carried by it.)
    const west = (foot: number, top: number) => round(foot, top).filter((q) => !q.startsWith('4,'));
    const then = [...west(0, 7.5), ...round(8, 15.5), ...beside].sort();
    const now = [...west(4, 7.5), ...round(12, 15.5), ...beside].sort();

    it('opens, is drawn and is saved again as it is, until the building is edited', () => {
      const open = (text: string): MapDocument => {
        const r = loadMap(text, undefined, { forEditing: true });
        if (!r.ok) throw new Error(JSON.stringify(r.issues));
        return r.map;
      };
      const doc = open(serializeMap(asSaved(tower())));
      expect(posts(tower())).toEqual(now);
      expect(posts(doc)).toEqual(then);
      const text = serializeMap(doc);
      expect(open(text)).toEqual(doc);
      expect(serializeMap(open(text))).toBe(text);
      // Each part goes by its own rule on the hover card, and Erase finds the post where it is drawn.
      const def = doc.setPieceDefs![0]!;
      const was = deriveBuilding(def.building!, undefined, true);
      def.parts.forEach((_, i) => expect([i, partRuleOf(doc, `sp_${doc.setPieces![0]!.id}_${i}`)]).toMatchObject([i, { rule: was.rules[i], stale: false }]));
      expect(supportAt(doc, 2, 2, 0)).toMatchObject({ z: 2 });
      // One edit, anywhere on it, and the posts stand on the ceilings; undone, all is as it was.
      const h = new EditHistory(doc);
      h.execute('Door', ok(openingCommand(doc, { bay: [2, 2], side: 'S' }, 0, 'door')).command);
      expect(posts(h.doc)).toEqual(now);
      h.undo();
      expect(h.doc).toEqual(doc);
    });

    // What is painted, or left out, by hand is held by a number: on the building by its place and number there, on a copy
    // ("Keep current look") by the part's number in the whole. Every part its own colour, every seventh left out.
    const BUILDINGS = {
      // (Footings and braces go with the posts that stand on a ceiling now.)
      'over a room': { make: tower, gone: 27, stay: 26, come: 0 },
      // (Three posts reach the ground now, each on a footing it hadn't.)
      'beside a taller house': { make: () => lean(EDITORS['on the map']), gone: 0, stay: 28, come: 3 },
    };
    for (const [what, { make, ...expected }] of Object.entries(BUILDINGS))
      for (const held of ['the building', 'the copy'] as const)
        it(`${what}: its paint and what is left out stay on their parts through that edit (held by ${held})`, () => {
          const plain = make();
          const [p, def] = [plain.setPieces![0]!, plain.setPieceDefs![0]!];
          const was = deriveBuilding(def.building!, undefined, true);
          const style = (i: number) => ({ material: 'core.pbr_brick_red', tint: `#${(0x100000 + i * 257).toString(16)}` });
          const left = was.parts.flatMap((_, i) => (i % 7 === 3 ? [i] : []));
          const building = { ...def.building!, paint: Object.fromEntries(was.addresses.flatMap((at, i) => at.map((a) => [a, style(i)]))), hide: left.flatMap((i) => was.addresses[i]!) };
          const doc: MapDocument =
            held === 'the building'
              ? { ...plain, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, true).parts }] }
              : { ...plain, setPieceDefs: [{ ...def, parts: was.parts }], setPieces: [{ ...p, overrides: { paint: Object.fromEntries(was.parts.map((_, i) => [i, style(i)])), hide: left } }] };
          /** What is drawn: each part by its rule, where it stands and its size (a post by its top: its foot moves), with its colour. */
          const drawn = (d: MapDocument) =>
            new Map(
              expandSetPieces(d, lib).map.entities.flatMap((e): [string, string | null][] => {
                if (e.kind !== 'block') return [];
                const [x, y, z] = e.position;
                const n = (...v: (number | undefined)[]) => v.map((q) => (q ?? 0).toFixed(3)).join(' ');
                return [[`${partRuleOf(d, e.id)!.rule} ${n(x, z, y + e.size[1], e.size[0], e.size[2], e.pitch, e.roll)}`, e.tint ?? null]];
              }),
            );
          const all = [...drawn(asSaved(plain)).keys()];
          const before = drawn(doc);
          expect([all.length, before.size, new Set(before.values()).size]).toEqual([was.parts.length, was.parts.length - left.length, was.parts.length - left.length]);
          const after = drawn(run(doc, openingCommand(doc, { bay: [2, 2], side: 'S' }, 0, 'door')));
          // (The doorway wears what the wall there wore; a new footing or brace nothing of another part's.)
          for (const [k, tint] of after) if (!k.startsWith('opening ')) expect([k, tint]).toEqual([k, all.includes(k) ? before.get(k) : null]);
          // Besides the wall the door is in, only parts of the supports come and go.
          const supports = (keys: readonly string[]) => keys.filter((k) => k.startsWith('support ')).length;
          const gone = [...before.keys()].filter((k) => !after.has(k));
          const come = [...after.keys()].filter((k) => !all.includes(k));
          expect([gone.length - supports(gone), come.length - supports(come)]).toEqual([1, 1]);
          expect({ gone: supports(gone), stay: supports([...after.keys()]) - supports(come), come: supports(come) }).toEqual(expected);
        });

    it('a copy that leaves a wall to its neighbour is drawn with them too', () => {
      // (Two copies side by side; the second one's west wall is the first one's.)
      const doc = asSaved(stack(EDITORS['on the map'], 2, [1]));
      const p = doc.setPieces![0]!;
      const two = { ...doc, setPieces: [p, { ...p, id: 'beside', x: p.x + 1 }] };
      const parts = (id: string) => expandSetPieces(two, lib).map.entities.filter((e) => e.id.startsWith(`sp_${id}_`)).length;
      expect(parts('beside')).toBeLessThan(parts(p.id));
      expect(posts(two)).toEqual([...round(0, 7.5), ...round(0, 7.5).map((q) => `${Number(q[0]) + 2}${q.slice(1)}`)].sort());
    });
  });
});
