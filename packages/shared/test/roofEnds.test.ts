// GABLE-STEPS (2026-12-24): under the boards at the end of a gable or a lean-to one looked, and shot, right through the
// roof. The courses of the wall there stop 2 cm short of the sloped skin, half a metre each, and the topmost is left out:
// 0.35 to 2.8 m² open at an end on every size, and a lean-to's high side open by 22 to 46 cm along its whole length. Now a
// lining of the wall's material lies under each slope's skin, and a last strip closes the high wall (editor/buildingShapes.ts).
// GABLE-FOOT (2026-12-25): the boards themselves are cut square to the slope. At the eaves one looked past that cut at the
// dark low end of the skin, and at a lean-to's high wall 8 cm of the skin's end stood out past the board. Drawn only, an
// upright block at each takes the board on to the outline (boardEnds; map/setPieces.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BAY,
  EditHistory,
  PhysicsWorld,
  STAIR_KINDS,
  STOREY,
  applyCommand,
  boardEnds,
  boxCorners,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  deriveBuilding,
  derivationOf,
  designedStructure,
  designerMap,
  eraseCommand,
  expandSetPieces,
  initPhysics,
  loadMap,
  newMapDocument,
  openingCommand,
  partRuleOf,
  roofRise,
  roofShape,
  roomCommand,
  serializeMap,
  setRoofCommand,
  stairCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PlayedTrim,
  type Rotation,
  type WorldBox,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
type Sloped = 'gable' | 'lean_to';
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Roof ends');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
/** A house of `w` × `d` bays from map bay (1, 1): from 0 to 4w m along x, from 0 to 4d along z. */
const house = (roof: BuildingData['roof'], w: number, d: number): MapDocument => {
  const doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: w, y1: d }, 0));
  return run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, roof));
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const blocks = (doc: MapDocument): Block[] => expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');

/**
 * Shots at a house's roof from outside, level: at each of its two ends, every 10 cm across and every 4 cm down from the
 * skin's underside to half a metre under it, and every 25 cm lower down; at a lean-to's high side the same from its top.
 * How many went on past the wall there (more than 20 cm in). (The skin's low end leans in by the slope: before its plane
 * one is out of doors, over the wall's top.)
 */
function through(doc: MapDocument, kind: Sloped, w: number, d: number): { ends: number; high: number; shots: number } {
  const map = expandSetPieces(doc, lib).map;
  const physics = new PhysicsWorld(buildMapGeometry(map), null);
  const alongX = w >= d;
  const [length, span] = [Math.max(w, d) * BAY, Math.min(w, d) * BAY];
  const rise = roofRise(kind, { x0: 0.01, x1: w * BAY - 0.01, z0: 0.01, z1: d * BAY - 0.01 });
  const foot = Math.max(...map.entities.filter((e): e is Block => e.kind === 'block' && !e.pitch && !e.roll && e.size[0] > 1 && e.size[2] > 1 && e.position[1] < STOREY).map((e) => e.position[1] + e.size[1]));
  const at = (u: number, y: number, v: number) => (alongX ? { x: u, y, z: v } : { x: v, y, z: u });
  const shot = (from: ReturnType<typeof at>, to: ReturnType<typeof at>): boolean => {
    const way = { x: to.x - from.x, y: 0, z: to.z - from.z };
    const far = Math.hypot(way.x, way.z);
    const hit = physics.raycastWorld(from, { x: way.x / far, y: 0, z: way.z / far }, far);
    return hit === null || hit > 1.2;
  };
  const out = { ends: 0, high: 0, shots: 0 };
  const down = function* (from: number): Generator<number> {
    for (let y = from - 0.02; y > foot + 0.01; y -= from - y < 0.5 ? 0.04 : 0.25) yield y;
  };
  for (let v = 0.05; v < span - 0.02; v += 0.1) {
    const under = foot + rise * (kind === 'lean_to' ? (v - 0.01) / (span - 0.02) : 1 - Math.abs(v - span / 2) / (span / 2 - 0.01));
    const tan = rise / (kind === 'lean_to' ? span - 0.02 : span / 2 - 0.01);
    for (const y of down(under)) {
      const eaves = Math.min(v, kind === 'lean_to' ? v : span - v) - 0.03;
      if (eaves < (0.25 * Math.hypot(1, tan) - (y - foot)) * tan) continue;
      out.shots += 2;
      if (shot(at(-1, y, v), at(length + 1, y, v))) out.ends++;
      if (shot(at(length + 1, y, v), at(-1, y, v))) out.ends++;
    }
  }
  if (kind === 'lean_to')
    for (let u = 0.3; u < length - 0.25; u += 0.5)
      for (const y of down(foot + rise)) {
        out.shots++;
        if (shot(at(u, y, span + 1), at(u, y, -1))) out.high++;
      }
  physics.free();
  return out;
}

beforeAll(async () => {
  await initPhysics();
});

describe('the ends of a sloped roof', () => {
  const SIZES = [1, 2, 3, 4, 6, 8].flatMap((w) => [1, 2, 3, 4, 6].map((d) => [w, d] as const));
  it.each(['gable', 'lean_to'] as const)('a %s of any size is closed: no shot goes in under its boards, nor over a lean-to’s high wall', (kind) => {
    for (const [w, d] of SIZES) {
      const { ends, high, shots } = through(house(kind, w, d), kind, w, d);
      expect(shots, `${w} × ${d}`).toBeGreaterThan(400);
      expect([ends, high], `${w} × ${d}`).toEqual([0, 0]);
    }
  });

  it('as it was made until then, the same shots go through', () => {
    for (const kind of ['gable', 'lean_to'] as const) {
      const doc = house(kind, 3, 2);
      const old = { ...doc, setPieceDefs: doc.setPieceDefs!.map((q) => ({ ...q, parts: deriveBuilding(q.building!, undefined, 2).parts })) };
      const { ends, high } = through(old, kind, 3, 2);
      expect(ends, kind).toBeGreaterThan(50);
      if (kind === 'lean_to') expect(high).toBeGreaterThan(50);
    }
  });

  it('from afar nothing of the wall shines through the roof: all of it lies 17 cm or more under its top', () => {
    // (The level is drawn a hair behind what stands on it, on a slope by about what a pixel covers: LEVEL_DEPTH_BIAS. What
    // lay 3 cm under a roof's top came through it as lines from 20 m on; 17 cm are a pixel at 150 m and more.)
    for (const kind of ['gable', 'lean_to'] as const)
      for (const [w, d] of [...SIZES, [10, 8], [12, 10]] as const) {
        const alongX = w >= d;
        const [length, span] = [Math.max(w, d) * BAY, Math.min(w, d) * BAY];
        const half = (span - 0.02) / (kind === 'gable' ? 2 : 1);
        const slope = roofRise(kind, { x0: 0.01, x1: w * BAY - 0.01, z0: 0.01, z1: d * BAY - 0.01 }) / half;
        for (const q of roofShape(kind, { x0: 0, x1: w * BAY, z0: 0, z1: d * BAY }, 0)) {
          const is = `${kind} ${w} × ${d}, ${(q.material as { role: string }).role} at ${q.position.join(', ')}`;
          const [[cx, y0, cz], [sx, sy, sz]] = [q.position, q.size];
          for (const [x, y, z] of boxCorners({ min: [cx - sx / 2, y0, cz - sz / 2], max: [cx + sx / 2, y0 + sy, cz + sz / 2], pitch: q.pitch, roll: q.roll })) {
            const [u, v] = alongX ? [x, z] : [z, x];
            // In the piece's outline, and no lower than the inside of the roof slab it stands on.
            expect(Math.min(u, length - u, v, span - v), is).toBeGreaterThan(-0.001);
            expect(y, is).toBeGreaterThan(-0.48);
            if ((q.material as { role: string }).role !== 'stone') continue;
            const from = Math.min(v, kind === 'gable' ? span - v : v) - 0.01;
            expect((from * slope - y) / Math.hypot(1, slope) + 0.25, is).toBeGreaterThan(0.17);
          }
        }
      }
  });

  it('two blocks more a roof, after all the others, which are as they were to the last number; a dome is the same (a hip: hipRoof.test.ts)', () => {
    for (const [w, d] of SIZES) {
      const r = { x0: 0, x1: w * BAY, z0: 0, z1: d * BAY };
      for (const kind of ['gable', 'lean_to'] as const) {
        const [now, was] = [roofShape(kind, r, 0), roofShape(kind, r, 0, true)];
        expect(now.slice(0, was.length), `${kind} ${w} × ${d}`).toEqual(was);
        const more = now.slice(was.length);
        expect(more.map((q) => `${(q.material as { role: string }).role} ${q.pitch || q.roll ? 'sloped' : 'level'}`)).toEqual(kind === 'gable' ? ['stone sloped', 'stone sloped'] : ['stone sloped', 'stone level']);
        // The lining shows as one band under the boards: its ends stand 2 cm before the courses', never in one plane with them.
        const along = w >= d ? 0 : 2;
        expect(more[0]!.size[along] - was[0]!.size[along], `${kind} ${w} × ${d}`).toBeCloseTo(0.04, 3);
      }
      expect(roofShape('cone', r, 0)).toEqual(roofShape('cone', r, 0, true));
    }
  });

  it('a roof as it was made until then is made the same, number for number', () => {
    const made = (kind: Sloped, x1: number, z1: number) => roofShape(kind, { x0: 0, x1, z0: 0, z1 }, 3.5, true).map((q) => [(q.material as { role: string }).role, ...q.position, ...q.size, q.pitch ?? 0, q.roll ?? 0].join(' '));
    expect(made('gable', 8, 4)).toEqual([
      'stone 4 3.5 2 7.78 0.5 2.512 0 0',
      'stone 4 4 2 7.78 0.5 1.084 0 0',
      'roof 4 4.275 1.077 7.98 0.25 2.429 0.611 0',
      'roof 4 4.275 2.923 7.98 0.25 2.429 -0.611 0',
      'trim 0.11 4.133 1.134 0.2 0.45 2.429 0.611 0',
      'trim 0.11 4.133 2.866 0.2 0.45 2.429 -0.611 0',
      'trim 7.89 4.133 1.134 0.2 0.45 2.429 0.611 0',
      'trim 7.89 4.133 2.866 0.2 0.45 2.429 -0.611 0',
      'trim 4 5.119 2 7.98 0.18 0.32 0 0',
    ]);
    expect(made('lean_to', 4, 4)).toEqual([
      'stone 2 3.5 2.546 3.78 0.5 2.888 0 0',
      'stone 2 4 3.082 3.78 0.5 1.815 0 0',
      'stone 2 4.5 3.618 3.78 0.5 0.743 0 0',
      'roof 2 4.441 2 3.98 0.25 4.275 0.436 0',
      'trim 0.11 4.271 2 0.2 0.45 4.182 0.436 0',
      'trim 3.89 4.271 2 0.2 0.45 4.182 0.436 0',
    ]);
  });
});

describe('a house saved before, its roof open at the ends', () => {
  const open = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    return r.map;
  };
  const style = (i: number) => ({ material: 'core.pbr_brick_red', tint: `#${(0x100000 + i * 257).toString(16)}` });
  type Dress = { paint?: BuildingData['paint']; hide?: string[] };
  /** The house as it was stored then; dressed by address on the building, or by the parts' numbers on its copy. */
  const saved = (kind: Sloped, dress: (addresses: readonly (readonly string[])[], roof: number[]) => { paint?: Map<number, ReturnType<typeof style>>; hide?: number[] } = () => ({}), on: 'the building' | 'the copy' = 'the building', deep = 2): MapDocument => {
    const doc = house(kind, 3, deep);
    const def = doc.setPieceDefs![0]!;
    const plain = deriveBuilding(def.building!, undefined, 2);
    const { paint = new Map(), hide = [] } = dress(plain.addresses, plain.rules.flatMap((r, i) => (r === 'roof' ? [i] : [])));
    if (on === 'the copy') return { ...doc, setPieceDefs: [{ ...def, parts: plain.parts }], setPieces: [{ ...doc.setPieces![0]!, overrides: { ...(paint.size ? { paint: Object.fromEntries(paint) } : {}), ...(hide.length ? { hide } : {}) } }] };
    const held: Dress = { ...(paint.size ? { paint: Object.fromEntries([...paint].flatMap(([i, s]) => plain.addresses[i]!.map((a) => [a, s]))) } : {}), ...(hide.length ? { hide: hide.flatMap((i) => plain.addresses[i]!) } : {}) };
    const building = { ...def.building!, ...held };
    return { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, 2).parts }] };
  };
  const door = (doc: MapDocument) => openingCommand(doc, { bay: [2, 1], side: 'S' }, 0, 'door');
  const own = (e: Block): string | null => (e.material === style(0).material ? (e.tint ?? null) : null);
  const roofed = (doc: MapDocument): Block[] => blocks(doc).filter((e) => partRuleOf(doc, e.id)!.rule === 'roof');
  /** The gable wall's courses from the floor up: how high each reaches, and its colour (null: none of its own). */
  const courses = (doc: MapDocument): [number, string | null][] =>
    roofed(doc)
      .filter((e) => !e.pitch && !e.roll && Math.min(e.size[0], e.size[2]) > 0.4)
      .sort((p, q) => p.position[1] - q.position[1])
      .map((e) => [Math.round((e.position[1] + e.size[1]) * 100) / 100, own(e)]);
  /** The colours of the linings under the skin, and of the last strip of a lean-to's high wall. */
  const linings = (doc: MapDocument): (string | null)[] => roofed(doc).filter((e) => (e.pitch || e.roll) && e.size[1] > 0.46).map(own);
  const strip = (doc: MapDocument): (string | null)[] => roofed(doc).filter((e) => Math.min(e.size[0], e.size[2]) === 0.16).map(own);

  it.each(['gable', 'lean_to'] as const)('a %s opens, is drawn and is saved again as it is; the next edit closes it, and undone it is as it was', (kind) => {
    const doc = open(serializeMap(saved(kind)));
    const text = serializeMap(doc);
    expect(serializeMap(open(text))).toBe(text);
    const b = only(doc);
    const [was, now] = [deriveBuilding(b.def.building, undefined, 2), deriveBuilding(b.def.building)];
    expect(b.def.parts).toEqual(was.parts);
    expect(now.parts).toHaveLength(was.parts.length + 2);
    // Each part goes by its own rule on the hover card.
    was.parts.forEach((_, i) => expect([i, partRuleOf(doc, `sp_${b.placement.id}_${i}`)]).toMatchObject([i, { rule: was.rules[i], stale: false }]));
    expect(derivationOf(b.def)!.addresses).toEqual(was.addresses);
    const h = new EditHistory(doc);
    h.execute('Door', ok(door(doc)).command);
    const { ends, high } = through(h.doc, kind, 3, 2);
    expect([ends, high]).toEqual([0, 0]);
    h.undo();
    expect(h.doc).toEqual(doc);
    expect(serializeMap(h.doc)).toBe(text);
  });

  for (const on of ['the building', 'the copy'] as const)
    it.each(['gable', 'lean_to'] as const)(`a %s painted course by course (held by ${on}): the lining goes on in the lowest one's colour, the last strip of the high wall in the topmost one's`, (kind) => {
      const doc = saved(kind, (_a, roof) => ({ paint: new Map(roof.map((i, k) => [i, style(k)])) }), on);
      const was = courses(doc);
      const worn = was.map(([, c]) => c);
      expect(new Set(worn).size).toBe(was.length);
      expect(worn).not.toContain(null);
      expect([linings(doc), strip(doc)]).toEqual([[], []]);
      const after = run(doc, door(doc));
      expect(courses(after)).toEqual(was);
      expect(linings(after)).toEqual(kind === 'gable' ? [worn[0], worn[0]] : [worn[0]]);
      expect(strip(after)).toEqual(kind === 'gable' ? [] : [worn.at(-1)]);
      // Nothing else of the roof is without its colour, and none has a new one.
      expect(new Set(roofed(after).map(own))).toEqual(new Set(roofed(doc).map(own)));
    });

  it.each([
    ['gable', 'lower'],
    ['gable', 'higher'],
    ['lean_to', 'lower'],
    ['lean_to', 'higher'],
  ] as const)('a %s made %s: its lowest course alone in a colour, that is still the lowest one, and the lining with it', (kind, way) => {
    // Lower: the middle bay of nine taken out leaves four roofs one bay deep. Higher: a second row of bays joined on.
    const start = saved(kind, (_a, roof) => ({ paint: new Map([[roof[0]!, style(0)]]) }), 'the building', way === 'lower' ? 3 : 1);
    const after = way === 'lower' ? run(start, eraseCommand(start, { kind: 'bay', bay: [2, 2] }, 0)) : run(start, roomCommand(start, { x0: 1, y0: 2, x1: 3, y1: 2 }, 0));
    const [was, now] = [courses(start), courses(after)];
    const top = (l: typeof now): number => Math.max(...l.map(([h]) => h));
    expect(way === 'lower' ? top(was) - top(now) : top(now) - top(was)).toBeGreaterThan(0.9);
    const heights = [...new Set(now.map(([h]) => h))];
    const worn = heights.filter((h) => now.some(([g, c]) => g === h && c));
    expect(now).toEqual(now.map(([h]) => [h, worn.includes(h) ? style(0).tint : null]));
    expect(worn, 'from the eaves up, none left out, and not all').toEqual(heights.slice(0, worn.length));
    expect(worn.length >= 1 && worn.length < heights.length, `${worn.length} of ${heights.length}`).toBe(true);
    expect(new Set(linings(after))).toEqual(new Set([style(0).tint]));
    expect(new Set(strip(after))).toEqual(new Set(kind === 'gable' ? [] : [null]));
  });

  it.each(['lower', 'higher'] as const)('a lean-to made %s: its topmost course alone in a colour, that is still the topmost one, and the last strip with it', (way) => {
    const n = courses(saved('lean_to', undefined, 'the building', way === 'lower' ? 3 : 1)).length;
    const start = saved('lean_to', (_a, roof) => ({ paint: new Map([[roof[n - 1]!, style(0)]]) }), 'the building', way === 'lower' ? 3 : 1);
    const after = way === 'lower' ? run(start, eraseCommand(start, { kind: 'bay', bay: [2, 2] }, 0)) : run(start, roomCommand(start, { x0: 1, y0: 2, x1: 3, y1: 2 }, 0));
    const top = Math.max(...courses(start).map(([h]) => h));
    expect(courses(start)).toEqual(courses(start).map(([h]) => [h, h === top ? style(0).tint : null]));
    const now = courses(after);
    const high = Math.max(...now.map(([h]) => h));
    expect(way === 'lower' ? top - high : high - top).toBeGreaterThan(0.9);
    // (Lower: four roofs one bay deep. Higher: the course under the topmost may wear it too, never the lowest.)
    expect(now.filter(([h]) => h === high).every(([, c]) => c === style(0).tint)).toBe(true);
    expect(now.filter(([h]) => h < high - (way === 'lower' ? 0.1 : 0.6)).every(([, c]) => c === null)).toBe(true);
    expect(new Set(strip(after))).toEqual(new Set([style(0).tint]));
    expect(new Set(linings(after))).toEqual(new Set([null]));
  });

  it('a lining and a strip in colours of their own keep them when the house is made longer, or higher', () => {
    for (const kind of ['gable', 'lean_to'] as const) {
      const plain = house(kind, 3, 1);
      const def = plain.setPieceDefs![0]!;
      const d = deriveBuilding(def.building!);
      const roof = d.rules.flatMap((r, i) => (r === 'roof' ? [i] : []));
      const building = { ...def.building!, paint: Object.fromEntries(roof.slice(-2).map((i, k) => [d.addresses[i]![0]!, style(k + 1)])) };
      const doc = { ...plain, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building).parts }] };
      const [a, b] = [style(1).tint, style(2).tint];
      const all = (m: MapDocument) => [[...new Set(linings(m))].sort(), [...new Set(strip(m))], [...new Set(courses(m).map(([, c]) => c))]];
      const want = kind === 'gable' ? [[a, b], [], [null]] : [[a], [b], [null]];
      expect(all(doc)).toEqual(want);
      expect(all(run(doc, roomCommand(doc, { x0: 4, y0: 1, x1: 6, y1: 1 }, 0)))).toEqual(want);
      expect(all(run(doc, roomCommand(doc, { x0: 1, y0: 2, x1: 3, y1: 2 }, 0)))).toEqual(want);
    }
  });

  it('its gable wall left out by hand stays open: the lining is left out with it', () => {
    const n = courses(saved('gable')).length;
    const doc = saved('gable', (_a, roof) => ({ hide: roof.slice(0, n) }));
    expect(n).toBeGreaterThan(3);
    expect([courses(doc), linings(doc)]).toEqual([[], []]);
    const after = run(doc, door(doc));
    expect([courses(after), linings(after)]).toEqual([[], []]);
    expect(roofed(after)).toHaveLength(roofed(doc).length);
  });

  it('in the Structure Designer, and saved from there, the same', () => {
    const doc = saved('gable', (_a, roof) => ({ paint: new Map(roof.map((i, k) => [i, style(k)])) }));
    const def = only(doc).def;
    const was = courses(doc);
    const both = [was[0]![1], was[0]![1]];
    const start = designerMap(def, { map: doc });
    expect(courses(start.doc).map(([, c]) => c)).toEqual(was.map(([, c]) => c));
    expect(linings(start.doc)).toEqual(both);
    const made = designedStructure(start.doc)!;
    const again = { ...doc, setPieceDefs: [buildingDefinition(def.id, def.displayName, made.building)] };
    expect(courses(again)).toEqual(was);
    expect(linings(again)).toEqual(both);
    // One that came into the designer as it was stored (pasted there): saved with them too.
    const pasted = { ...doc, setPieceDefs: [buildingDefinition(def.id, def.displayName, designedStructure(doc)!.building)] };
    expect([courses(pasted), linings(pasted)]).toEqual([was, both]);
  });
});

describe('the ends of the boards (GABLE-FOOT)', () => {
  type Part = ReturnType<typeof roofShape>[number];
  const role = (q: Part): string => (q.material as { role: string }).role;
  /** Every end of a roof's boards, with its board. */
  const endsOf = (parts: readonly Part[], kind: Sloped): [Part, Part][] => parts.flatMap((q) => boardEnds(q, kind).map((e): [Part, Part] => [q, e]));

  it.each(['gable', 'lean_to'] as const)('a %s of any size: seen from its end, its boards cover the skin from one end to the other, and the corner over the eaves', (kind) => {
    for (const w of [1, 2, 3, 4, 6, 8])
      for (const d of [1, 2, 3, 4, 6]) {
        const parts = roofShape(kind, { x0: 0, x1: w * BAY, z0: 0, z1: d * BAY }, 0);
        const k = w >= d ? 2 : 0;
        const [length, span] = [Math.max(w, d) * BAY, Math.min(w, d) * BAY];
        // In the plane across the ridge: a part's middle, the way it slopes, and half its length and depth there.
        const flat = (q: Part) => ({ c: [q.position[k], q.position[1] + q.size[1] / 2] as const, t: q.pitch || q.roll || 0, half: [q.size[k] / 2, q.size[1] / 2] as const });
        const has = (q: Part, v: number, y: number): boolean => {
          const { c, t, half } = flat(q);
          const [a, b] = [(v - c[0]) * Math.cos(t) + (y - c[1]) * Math.sin(t), (y - c[1]) * Math.cos(t) - (v - c[0]) * Math.sin(t)];
          return Math.abs(a) < half[0] + 1e-3 && Math.abs(b) < half[1] + 1e-3;
        };
        for (const u of [0.02, length - 0.02]) {
          const here = (q: Part): boolean => Math.abs(q.position[2 - k]! - u) < q.size[2 - k]! / 2;
          const boards = parts.filter((q) => role(q) === 'trim' && (q.pitch || q.roll) && here(q));
          const ends = boards.flatMap((q) => boardEnds(q, kind));
          expect([boards.length, ends.length], `${w} × ${d}`).toEqual(kind === 'gable' ? [2, 2] : [1, 2]);
          const open: string[] = [];
          let asked = 0;
          const ask = (what: string, v: number, y: number, by: readonly Part[]) => {
            asked++;
            if (!by.some((q) => has(q, v, y))) open.push(`${what} ${v.toFixed(2)}, ${y.toFixed(2)}`);
          };
          for (const q of parts.filter((x) => role(x) === 'roof')) {
            const { c, t, half } = flat(q);
            for (let a = -half[0] + 0.001; a < half[0]; a += 0.02)
              for (let b = -half[1] + 0.001; b < half[1]; b += 0.03) ask('skin', c[0] + a * Math.cos(t) - b * Math.sin(t), c[1] + a * Math.sin(t) + b * Math.cos(t), [...boards, ...ends]);
          }
          // Over the eaves: from the outline in, from the roof slab up to the board's top.
          for (const from of kind === 'gable' ? [0.011, span - 0.011] : [0.011]) for (let y = 0.005; y < 0.29; y += 0.02) ask('eaves', from, y, [...boards, ...ends]);
          expect(asked).toBeGreaterThan(300);
          expect(open, `${kind} ${w} × ${d}`).toEqual([]);
        }
        // Inside the outline, as thick as the boards and in their planes.
        for (const [q, e] of endsOf(parts, kind)) {
          expect([e.position[2 - k], e.size[2 - k]]).toEqual([q.position[2 - k], q.size[2 - k]]);
          expect(Math.min(e.position[k]! - e.size[k]! / 2, span - e.position[k]! - e.size[k]! / 2)).toBeGreaterThan(0.008);
        }
      }
  });

  it('nothing else of a building has such ends: no stair, rail, brace, ramp or post', () => {
    for (const kind of STAIR_KINDS)
      for (const look of [undefined, { look: 'metal', open: true, rails: true }] as const) {
        const plain = blank();
        let doc = run(plain, roomCommand(plain, { x0: 1, y0: 1, x1: 4, y1: 4 }, 0));
        doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 5, y1: 4 }, 1));
        const r = stairCommand(doc, 2, 2, 0, kind, 'N', undefined, look ? { options: look as never } : undefined);
        if (!('error' in r)) doc = run(doc, r);
        for (const roof of ['gable', 'hip'] as const) {
          const d = derivationOf(only(run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, roof))).def)!;
          const own = d.parts.flatMap((q, i) => (q.kind === 'block' && boardEnds(q, roof).length ? [d.rules[i]] : []));
          expect(own, `${kind}, ${roof}`).toEqual(['roof', 'roof', 'roof', 'roof']);
        }
      }
  });

  /** The ends as drawn on a map, by their board's id. */
  const drawn = (doc: MapDocument): Map<string, WorldBox[]> => {
    const boards = new Set(roofBoards(doc).map((e) => e.id));
    const out = new Map<string, WorldBox[]>();
    for (const b of (expandSetPieces(doc, lib).map as PlayedTrim).setPieceTrim ?? []) if (boards.has(b.sourceId)) out.set(b.sourceId, [...(out.get(b.sourceId) ?? []), b]);
    return out;
  };
  const roofBoards = (doc: MapDocument): Block[] => blocks(doc).filter((e) => (e.pitch || e.roll) && e.size[1] === 0.45);

  it.each(['gable', 'lean_to'] as const)('a %s on a map, turned and mirrored any way: each board has its own at its corners, drawn only', (kind) => {
    const doc = house(kind, 3, 2);
    for (const rotation of [0, 1, 2, 3] as Rotation[])
      for (const mirror of [false, true]) {
        const at = { ...doc, setPieces: [{ ...doc.setPieces![0]!, rotation, mirror }] };
        const boards = roofBoards(at);
        const ends = drawn(at);
        expect(ends.size).toBe(boards.length);
        for (const e of boards) {
          const [x, y, z] = e.position;
          const [w, h, d] = e.size;
          const tilted = boxCorners({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], yaw: e.yaw, pitch: e.pitch, roll: e.roll });
          const own = ends.get(e.id)!;
          expect(own).toHaveLength(kind === 'gable' ? 1 : 2);
          for (const b of own) {
            expect([b.kind, b.yaw, b.pitch, b.roll]).toEqual(['trim', undefined, undefined, undefined]);
            expect(b.surface).toEqual({ material: e.material, tint: e.tint });
            // The board's cut runs from one edge of the block to the one across it: four corners in common.
            const met = boxCorners(b).filter((c) => tilted.some((t) => Math.hypot(t[0] - c[0], t[1] - c[1], t[2] - c[2]) < 0.002));
            expect(met, `${rotation} ${mirror} ${e.id}`).toHaveLength(4);
          }
        }
        // Nothing solid of them.
        const { map } = expandSetPieces(at, lib);
        const { setPieceTrim: _t, ...bare } = map as MapDocument & PlayedTrim;
        void _t;
        expect(buildMapGeometry(map)).toEqual(buildMapGeometry(bare));
      }
  });

  it('they wear what their board wears, painted on the building or on its copy; a board left out has none', () => {
    const doc = house('gable', 3, 2);
    const id = doc.setPieces![0]!.id;
    const [first, second, third] = roofBoards(doc).map((e) => Number(e.id.slice(e.id.lastIndexOf('_') + 1))) as [number, number, number];
    const red = { material: 'core.pbr_brick_red', tint: '#a04030' };
    const copy = { ...doc, setPieces: [{ ...doc.setPieces![0]!, overrides: { paint: { [first]: red }, hide: [second] } }] };
    const looks = (d: MapDocument) => new Map([...drawn(d)].map(([k, [b]]) => [Number(k.slice(k.lastIndexOf('_') + 1)), b!.surface]));
    const plain = looks(doc).get(third);
    expect(plain).toBeTruthy();
    expect(looks(copy).get(first)).toEqual(red);
    expect(looks(copy).get(third)).toEqual(plain);
    expect([...looks(copy).keys()]).not.toContain(second);
    const def = doc.setPieceDefs![0]!;
    const building = { ...def.building!, paint: { [derivationOf(def)!.addresses[first]![0]!]: red } };
    const own = { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building).parts }] };
    expect(looks(own).get(first)).toEqual(red);
    expect(looks(own).get(third)).toEqual(plain);
    expect([...looks(own).keys()].every((i) => own.setPieces![0]!.id === id && i < own.setPieceDefs![0]!.parts.length)).toBe(true);
  });

  it('a house saved before has them as it stands, and its file stays as it was', () => {
    for (const kind of ['gable', 'lean_to'] as const) {
      const now = house(kind, 3, 2);
      const def = now.setPieceDefs![0]!;
      const was = { ...now, setPieceDefs: [{ ...def, parts: deriveBuilding(def.building!, undefined, 2).parts }] };
      expect(was.setPieceDefs[0]!.parts.length).toBeLessThan(def.parts.length);
      const boxes = (doc: MapDocument) => [...drawn(doc).values()].flat().map((b) => [...b.min, ...b.max].map((v) => Math.round(v * 1000)).join(' ')).sort();
      expect(boxes(was)).toEqual(boxes(now));
      expect(boxes(was)).toHaveLength(4);
      const open = (file: string): MapDocument => {
        const r = loadMap(file, undefined, { forEditing: true });
        if (!r.ok) throw new Error(JSON.stringify(r.issues));
        return r.map;
      };
      const doc = open(serializeMap(was));
      const text = serializeMap(doc);
      expect(boxes(doc)).toEqual(boxes(now));
      expect(serializeMap(doc)).toBe(text);
      expect(text).not.toContain('setPieceTrim');
      expect(open(text).setPieceDefs![0]!.parts).toHaveLength(was.setPieceDefs[0]!.parts.length);
    }
  });
});
