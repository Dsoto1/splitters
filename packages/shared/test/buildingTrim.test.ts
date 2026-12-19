// MapMaker step 3b, the Trim pass (docs/MAPMAKER_DRESS.md sections 4 and 7): look-only trim from the style file
// (`building.trim` in content/styles/<id>.json): a string course at each floor, plinth, skirting, sills and lintels, a
// cornice under the roof (over the roof slab's edge), pilasters on long walls. Drawn only: never in collision or the
// navmesh, never stored in the map; a style that gives none (every shipped style but those that opt in) makes nothing.
import { describe, expect, it } from 'vitest';
import {
  TRIM_KINDS,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildingTrim,
  builtInSetPieces,
  deriveBuilding,
  expandSetPieces,
  loadMap,
  mapAsPlayed,
  newMapDocument,
  openingCommand,
  roomCommand,
  setPieceTrim,
  styleHoles,
  type BuildingTrimStyle,
  type EditCommand,
  type MapDocument,
  type SetPieceLibrary,
  type SetPieceRolePack,
  type TrimKind,
  type WorldBox,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (theme = 'core.suburban'): MapDocument => {
  const d = newMapDocument('Trim');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme }, terrain: null };
};
/** A 4 × 2-bay house, two storeys, a door and windows on its south side (a long wall: four bays), an inner wall. */
const house = (theme?: string): MapDocument => {
  const b = blank(theme);
  let doc = run(b, roomCommand(b, { x0: 0, y0: 0, x1: 3, y1: 1 }, 0));
  doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 3, y1: 1 }, 1));
  doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  doc = run(doc, openingCommand(doc, { bay: [3, 0], side: 'S' }, 0, 'window'));
  doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 1, 'window'));
  return doc;
};
const ALL: BuildingTrimStyle = Object.fromEntries(TRIM_KINDS.map((k) => [k, { role: 'trim' }]));
/** The library with one style given a trim (Suburban Chaos, the style of the test maps' theme). */
const withTrim = (trim: BuildingTrimStyle | undefined, id = 'suburban'): SetPieceLibrary => {
  const packs = new Map<string, SetPieceRolePack>(lib.packs);
  const p = packs.get(id)!;
  const { trim: _t, ...rest } = p.building ?? {};
  void _t;
  packs.set(id, { ...p, building: { ...rest, ...(trim ? { trim } : {}) } });
  return { pieces: lib.pieces, packs };
};
const pieceOf = (doc: MapDocument) => {
  const p = doc.setPieces![0]!;
  return { p, def: doc.setPieceDefs!.find((d) => d.id === p.piece)! };
};
const kinds = (b: BuildingTrimStyle) => {
  const doc = house();
  const { def } = pieceOf(doc);
  const out = buildingTrim(def.building!, deriveBuilding(def.building!), () => b);
  const n: Partial<Record<TrimKind, number>> = {};
  for (const t of out) n[t.kind] = (n[t.kind] ?? 0) + 1;
  return { out, n };
};
const overlaps = (a: WorldBox, b: WorldBox) => [0, 1, 2].every((i) => a.min[i]! < b.max[i]! - 1e-6 && b.min[i]! < a.max[i]! - 1e-6);

describe('MapMaker 3b: trim from the style', () => {
  it('reads the openings of a style from its pieces', () => {
    expect(styleHoles('window', 2, 3.5, 0.5)).toEqual([{ u0: -1.3, u1: 1.3, y0: 0.9, y1: 2.5 }]);
    expect(styleHoles('door', 2, 3.5, 0.5)).toEqual([{ u0: -1.5, u1: 1.5, y0: 0, y1: 3 }]);
    expect(styleHoles('wall', 2, 3.5, 0.5)).toEqual([]);
  });

  it('makes each kind where it belongs', () => {
    const { n, out } = kinds(ALL);
    for (const k of TRIM_KINDS) expect(n[k], k).toBeGreaterThan(0);
    // The house's outline: 12 bay sides a storey. A course at the floor over the ground only (12), a cornice of two
    // boxes under the roof (24), the plinth round the ground storey but at the door (12 sides, the door's split: 13).
    expect(n.course).toBe(12);
    expect(n.cornice).toBe(24);
    expect(n.plinth).toBe(13);
    // Sills under the two windows, lintels over them and the door.
    expect(n.sills).toBe(2);
    expect(n.lintels).toBe(3);
    // Pilasters: the long sides (4 bays) at their bay lines, clear of the openings: the north side on both storeys
    // (3 + 3), the south side where no opening is near.
    expect(n.pilasters).toBeGreaterThanOrEqual(6);
    // Every box stands where its storey is.
    for (const t of out) {
      const [, y] = t.block.position;
      expect(y).toBeGreaterThanOrEqual(t.storey * 4 - 1.1);
      expect(y).toBeLessThan(t.storey * 4 + 4.1);
    }
    // A course covers the floor slab's edge (0.5 m up to the floor), the cornice the roof slab's.
    const course = out.find((t) => t.kind === 'course')!.block;
    expect(course.position[1]).toBe(3.5);
    expect(course.size[1]).toBe(0.5);
    expect(out.filter((t) => t.kind === 'cornice').map((t) => t.block.position[1])).toContain(7.5);
  });

  it('gives only the kinds the style names', () => {
    expect(Object.keys(kinds({ sills: { role: 'trim' } }).n)).toEqual(['sills']);
    expect(Object.keys(kinds({ course: { role: 'wood' }, skirting: { role: 'wood' } }).n).sort()).toEqual(['course', 'skirting']);
  });

  it('opting out makes nothing: no trim, or a style without it', () => {
    expect(kinds({}).out).toEqual([]);
    const doc = house();
    const { p, def } = pieceOf(doc);
    expect(setPieceTrim(p, def, doc.classicStructure.theme, withTrim(undefined))).toEqual([]);
    // Every shipped style that gives none, on its own map theme: nothing.
    for (const pack of lib.packs.values()) {
      if (pack.building?.trim) continue;
      expect(setPieceTrim({ ...p, pack: pack.id }, def, doc.classicStructure.theme, lib), pack.id).toEqual([]);
    }
    // A kit set piece never has any.
    const kit = [...lib.pieces.values()].find((d) => !d.building)!;
    expect(setPieceTrim({ ...p, piece: kit.id }, kit, 'core.suburban', withTrim(ALL))).toEqual([]);
  });

  it('is drawn only: trim boxes in the decor, none in collision, no new entities', () => {
    const doc = house();
    const plain = expandSetPieces(doc, withTrim(undefined)).map;
    const dressed = expandSetPieces(doc, withTrim(ALL)).map;
    // The parts are the same: the same entities, the same collision boxes.
    expect(dressed.entities).toEqual(plain.entities);
    expect(buildMapGeometry(dressed)).toEqual(buildMapGeometry(plain));
    const extra = buildMapDecor(dressed).length - buildMapDecor(plain).length;
    expect(extra).toBeGreaterThan(50);
    const trim = (dressed as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim!;
    expect(trim.length).toBe(extra);
    expect(trim.every((b) => b.kind === 'trim')).toBe(true);
    // In the trim's material (the style's trim role), on the copy's parts' ids.
    expect(new Set(trim.map((b) => b.surface?.material))).toEqual(new Set([lib.packs.get('suburban')!.roles.trim!.material]));
    expect(trim.every((b) => b.sourceId.startsWith(`sp_${doc.setPieces![0]!.id}_`))).toBe(true);
    expect((plain as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim).toBeUndefined();
  });

  it('never makes two boxes of one kind overlap (no two faces on one plane)', () => {
    const doc = house();
    const trim = (expandSetPieces(doc, withTrim(ALL)).map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim!;
    const same: string[] = [];
    for (let i = 0; i < trim.length; i++) {
      for (let j = i + 1; j < trim.length; j++) {
        const [a, b] = [trim[i]!, trim[j]!];
        // Two boxes overlapping with their tops (or bottoms) at one height would flicker.
        if (overlaps(a, b) && (Math.abs(a.max[1] - b.max[1]) < 1e-6 || Math.abs(a.min[1] - b.min[1]) < 1e-6)) same.push(`${JSON.stringify(a.min)} ${JSON.stringify(b.min)}`);
      }
    }
    expect(same).toEqual([]);
  });

  it('follows the ladder: a storey in another style wears its trim, roles by storey', () => {
    const doc = house();
    const { p, def } = pieceOf(doc);
    const library = withTrim({ course: { role: 'trim' } });
    // The upper storey in Collegiate Gothic (its trim: course, cornice and more, in its own trim stone).
    const b = { ...def.building!, storeys: def.building!.storeys.map((s) => (s.z === 1 ? { ...s, style: 'collegiate' } : s)) };
    const trim = setPieceTrim(p, { ...def, building: b }, 'core.suburban', library);
    const coll = lib.packs.get('collegiate')!;
    const upper = trim.filter((t) => t.min[1] > 3);
    expect(upper.length).toBeGreaterThan(0);
    expect(upper.some((t) => t.surface?.material === coll.roles.trim!.material)).toBe(true);
  });

  it('a copy turned and mirrored keeps its trim on its walls', () => {
    const doc = house();
    const { p, def } = pieceOf(doc);
    const library = withTrim(ALL);
    for (const turn of [{ rotation: 1 as const }, { rotation: 2 as const, mirror: true }]) {
      const q = { ...p, ...turn };
      const parts = expandSetPieces({ ...doc, setPieces: [q] }, library).map;
      const walls = buildMapGeometry(parts).filter((b) => b.sourceId.startsWith('sp_'));
      const lo = [0, 2].map((i) => Math.min(...walls.map((b) => b.min[i]!)));
      const hi = [0, 2].map((i) => Math.max(...walls.map((b) => b.max[i]!)));
      const trim = (parts as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim!;
      // Every trim box within a cornice's reach of the walls.
      for (const t of trim) {
        expect(t.min[0]).toBeGreaterThan(lo[0]! - 0.25);
        expect(t.max[0]).toBeLessThan(hi[0]! + 0.25);
        expect(t.min[2]).toBeGreaterThan(lo[1]! - 0.25);
        expect(t.max[2]).toBeLessThan(hi[1]! + 0.25);
      }
    }
  });

  it('comes with the map as played to a joining player, and only as drawn trim', () => {
    const doc = house('core.castle');
    const played = mapAsPlayed(doc);
    const trim = (played as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim;
    // Collegiate Gothic, Castle Keep's style, opts in.
    expect(trim?.length).toBeGreaterThan(50);
    const welcome = loadMap(JSON.parse(JSON.stringify(played)), undefined, { played: true });
    expect(welcome.ok).toBe(true);
    if (!welcome.ok) return;
    expect((welcome.map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim).toEqual(trim);
    expect(buildMapGeometry(welcome.map).some((b) => b.kind === 'trim')).toBe(false);
    // Anything odd in it and none is read.
    const bad = JSON.parse(JSON.stringify(played));
    bad.setPieceTrim[0].min = [0, 'x', 0];
    const r = loadMap(bad, undefined, { played: true });
    expect(r.ok && (r.map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim).toBeFalsy();
    // A map file never carries it: read for editing or play from a file, it is worked out again (or not at all).
    const file = loadMap(JSON.parse(JSON.stringify({ ...doc, setPieceTrim: [{ min: [0, 0, 0], max: [1, 1, 1] }] })));
    expect(file.ok && (file.map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim).toEqual(trim);
  });
});
