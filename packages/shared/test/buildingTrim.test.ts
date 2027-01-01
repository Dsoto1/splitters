// MapMaker step 3b, the Trim pass (docs/MAPMAKER_DRESS.md sections 4 and 7): look-only trim from the style file
// (`building.trim` in content/styles/<id>.json): a string course at each floor, plinth, skirting, sills and lintels, a
// cornice under the roof (over the roof slab's edge), pilasters on long walls; ART03-G1 (2026-12-21) damp at the
// foot, up to the tide line 0.6 m over the ground, and a salt line just above it. Drawn only: never in collision or the
// navmesh, never stored in the map; a style that gives none (every shipped style but those that opt in) makes nothing.
// ART02-G2 (2026-12-21): the frieze, a band from the door head to the ceiling (3.0 to 3.5 m over each floor), outside
// and inside, its texture starting at its own foot and start (so a 0.5 m pattern shows whole repeats).
import { describe, expect, it } from 'vitest';
import {
  TRIM_KINDS,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildingTrim,
  builtInSetPieces,
  coplanarOverlaps,
  deriveBuilding,
  expandSetPieces,
  flatOf,
  loadMap,
  mapAsPlayed,
  newMapDocument,
  openingCommand,
  roomCommand,
  serializeMap,
  setPieceTrim,
  styleHoles,
  TRIM,
  type BuildingTrimStyle,
  type EditCommand,
  type MapDocument,
  type SetPieceLibrary,
  type SetPieceRolePack,
  type TrimKind,
  type WorldBox,
  visibleFaces,
} from '../src/index.ts';
import { onlyTouching } from './helpers.ts';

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
/** Every kind but the wear bands (ART03-G1), as the styles had them before. */
const ALL_BUT_WEAR: BuildingTrimStyle = Object.fromEntries(TRIM_KINDS.filter((k) => k !== 'damp' && k !== 'salt').map((k) => [k, { role: 'trim' }]));
/** Every kind as the styles had them before ART03-G1 and ART02-G2. */
const ALL_BUT_WEAR_FRIEZE: BuildingTrimStyle = Object.fromEntries(TRIM_KINDS.filter((k) => k !== 'damp' && k !== 'salt' && k !== 'frieze').map((k) => [k, { role: 'trim' }]));
/** The shipped styles that give damp and salt (none yet: the owner picks; docs/design/art/2026-12-21-art03-g1.md). */
const WEAR_STYLES: string[] = [];
/** The shipped styles that give a frieze (none yet: first use is Jade Empire and Sunken Dynasty, ART02-G3 picture review). */
const FRIEZE_STYLES: string[] = [];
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

  it('damp and salt (ART03-G1): a wet band from the foot to 0.6 m fading out, a faint broken salt line above it, outside only', () => {
    const { out, n } = kinds({ damp: { role: 'stone' }, salt: { material: 'core.whitewash' } });
    expect(Object.keys(n).sort()).toEqual(['damp', 'salt']);
    const damp = out.filter((t) => t.kind === 'damp');
    const salt = out.filter((t) => t.kind === 'salt');
    // Round the ground storey's 12 outline sides, split at the door (13 spans): the band and its fade's thin steps.
    expect(damp.length).toBe(13 * (1 + TRIM.damp.steps));
    expect(salt.length).toBeGreaterThan(13);
    for (const t of [...damp, ...salt]) expect(t.storey).toBe(0);
    const top = (t: (typeof out)[number]) => t.block.position[1] + t.block.size[1];
    // The tide line is fixed (ART03-Q5): the damp ends 0.6 m over the ground (the ground storey's floor, here 0).
    expect(Math.max(...damp.map(top))).toBeCloseTo(TRIM.damp.height, 6);
    expect(TRIM.damp.height).toBe(0.6);
    // It starts below the ground, so no gap shows where the ground meets the wall.
    expect(Math.min(...damp.map((t) => t.block.position[1]))).toBeLessThan(0);
    // The fade: thin steps from TRIM.damp.fade up to the line (6 cm each here; the band's top clear of the plinth's 0.45), nothing of the damp above it.
    const steps = new Set(damp.map((t) => +top(t).toFixed(3)));
    expect(steps).toEqual(new Set([0.42, 0.48, 0.54, 0.6]));
    // The salt line: just above the damp line, thin, broken: short pieces of different heights, gaps between some.
    for (const t of salt) {
      expect(t.block.position[1]).toBeCloseTo(TRIM.damp.height, 6);
      expect(t.block.size[1]).toBeLessThanOrEqual(TRIM.salt.height + 1e-6);
      expect(t.block.size[1]).toBeGreaterThanOrEqual(0.4 * TRIM.salt.height - 1e-6);
      expect(Math.max(t.block.size[0], t.block.size[2])).toBeLessThan(TRIM.salt.piece * 1.5 + TRIM.salt.spread + 0.05);
    }
    expect(new Set(salt.map((t) => +t.block.size[1].toFixed(3))).size).toBeGreaterThan(5);
    const saltLength = salt.reduce((n, t) => n + Math.max(t.block.size[0], t.block.size[2]), 0);
    const dampLength = damp.filter((t) => +top(t).toFixed(3) === 0.6).reduce((n, t) => n + Math.max(t.block.size[0], t.block.size[2]), 0);
    expect(saltLength).toBeLessThan(dampLength * 0.95);
    expect(saltLength).toBeGreaterThan(dampLength * 0.5);
    // The same building, the same line.
    expect(kinds({ salt: { material: 'core.whitewash' } }).out).toEqual(salt);
    // Neither crosses the doorway (bay 1's south side: x 0..4 on the line z = -4, the door 3 m wide in its middle).
    for (const t of [...damp, ...salt]) {
      const [x, , z] = t.block.position;
      const [w] = t.block.size;
      if (Math.abs(z + 4) < 0.2) expect(x + w / 2 <= 0.5 + 1e-6 || x - w / 2 >= 3.5 - 1e-6, `${t.kind} at ${x}`).toBe(true);
    }
    // Outside only: every box stands just off the outline (x -4 or 12, z -4 or 4), proud a few centimetres at most.
    for (const t of [...damp, ...salt]) {
      const [x, , z] = t.block.position;
      const [w, , d] = t.block.size;
      expect(Math.min(w, d)).toBeLessThanOrEqual(0.03);
      const off = w < d ? Math.min(Math.abs(x + 4), Math.abs(x - 12)) : Math.min(Math.abs(z + 4), Math.abs(z - 4));
      expect(off).toBeLessThan(0.03);
    }
  });

  it('damp and salt: a raised floor moves the tide line up with the ground, not with the floor', () => {
    const doc = house();
    const { def } = pieceOf(doc);
    const b = { ...def.building!, plinth: 1 };
    const out = buildingTrim(b, deriveBuilding(b), () => ({ damp: { role: 'stone' } }));
    const tops = out.map((t) => t.block.position[1] + t.block.size[1]);
    // The ground is 1 m under the floor: the line stands at 0.6 m over it.
    expect(Math.max(...tops)).toBeCloseTo(TRIM.damp.height - 1, 6);
  });

  it('damp in a role is the wall itself, a fifth darker and a little cool, fading back to the wall', () => {
    const doc = house();
    const { p, def } = pieceOf(doc);
    const trim = setPieceTrim(p, def, doc.classicStructure.theme, withTrim({ damp: { role: 'stone' } }));
    const wall = lib.packs.get('suburban')!.roles.stone!;
    expect(trim.length).toBe(13 * (1 + TRIM.damp.steps));
    expect(new Set(trim.map((t) => t.surface?.material))).toEqual(new Set([wall.material]));
    const rgb = (h: string | null | undefined) => [1, 3, 5].map((i) => parseInt((h ?? '#ffffff').slice(i, i + 2), 16));
    const tints = [...new Set(trim.map((t) => t.surface?.tint ?? null))];
    expect(tints.length).toBe(1 + TRIM.damp.steps);
    const levels = tints.map(rgb).sort((a, b) => a[0]! - b[0]!);
    const base = rgb(wall.tint);
    const dark = levels[0]!;
    // Only darker (a tint never lightens), by 15 to 25 %, blue kept most (cool, not brown).
    for (let i = 0; i < 3; i++) {
      expect(dark[i]! / base[i]!).toBeGreaterThan(0.75);
      expect(dark[i]! / base[i]!).toBeLessThan(0.85);
    }
    expect(dark[2]! / base[2]!).toBeGreaterThan(dark[0]! / base[0]!);
    // The fade: each step nearer the wall, none lighter than it, the last within a few per cent of it (no top line).
    for (let k = 1; k < levels.length; k++) for (let i = 0; i < 3; i++) {
      expect(levels[k]![i]).toBeGreaterThan(levels[k - 1]![i]!);
      expect(levels[k]![i]).toBeLessThanOrEqual(base[i]!);
    }
    for (let i = 0; i < 3; i++) expect(levels[levels.length - 1]![i]! / base[i]!).toBeGreaterThan(0.94);
    // A style's own shade wins over the default.
    const own = setPieceTrim(p, def, doc.classicStructure.theme, withTrim({ damp: { role: 'stone', shade: '#808080' } }));
    expect(own.some((t) => t.surface?.tint === '#808080')).toBe(true);
    // A shade on another kind darkens its role the same way; without one, nothing changes.
    const sills = setPieceTrim(p, def, doc.classicStructure.theme, withTrim({ sills: { role: 'trim' } }));
    expect(sills.every((t) => (t.surface?.tint ?? null) === (lib.packs.get('suburban')!.roles.trim!.tint ?? null))).toBe(true);
  });

  it('damp and salt leave every other kind as it was, and no shipped style changes its picture', () => {
    const before = kinds(ALL_BUT_WEAR).out;
    const after = kinds({ ...ALL_BUT_WEAR, damp: { role: 'stone' }, salt: { role: 'trim' } }).out;
    expect(after.filter((t) => t.kind !== 'damp' && t.kind !== 'salt')).toEqual(before);
    // The shipped styles' trim on the test house, fingerprinted on main before damp and salt existed (3dcd041de):
    // identical boxes, materials and tints, so their pictures are unchanged.
    const doc = house();
    const { p, def } = pieceOf(doc);
    const fnv = (s: string) => {
      let h = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
      return h.toString(16).padStart(8, '0');
    };
    const got: Record<string, string> = {};
    for (const pack of lib.packs.values()) {
      if (!pack.building?.trim || WEAR_STYLES.includes(pack.id)) continue;
      const t = setPieceTrim({ ...p, pack: pack.id }, def, 'core.suburban', lib);
      // (Ids without the copy's own id, which is new on each run. Collegiate's trim has a finish of its own since
      // STJ-LOOKS, docs/LOOK.md: with Dressed Stone's name and tint put back, every box is where it was.)
      const text = JSON.stringify(t).split(p.id).join('#').replaceAll('"core.collegiate_trim","tint":"#e0dbcc"', '"core.stone_trim","tint":"#d8d3c6"');
      got[pack.id] = `${t.length} ${fnv(text)}`;
    }
    expect(got).toEqual({ collegiate: '86 a25b8eff', medieval: '52 15f881d5', imperial: '89 8c634532', urban: '66 20b504fd' });
    // Only the styles listed give damp or salt.
    for (const pack of lib.packs.values()) {
      const t = pack.building?.trim ?? {};
      expect(!!(t.damp || t.salt), pack.id).toBe(WEAR_STYLES.includes(pack.id));
    }
  });

  describe('the frieze (ART02-G2)', () => {
    const F = TRIM.frieze;
    const top = (t: { block: { position: number[]; size: number[] } }) => t.block.position[1]! + t.block.size[1]!;
    /** Outside: on the outline (x -4 or 12, z -4 or 4), proud of it; inside: anywhere else (the walls' inner faces). */
    const outside = (t: { block: { position: number[]; size: number[] } }) => {
      const [x, , z] = t.block.position;
      const [w, , d] = t.block.size;
      return w! < d! ? Math.min(Math.abs(x! + 4), Math.abs(x! - 12)) < 0.04 : Math.min(Math.abs(z! + 4), Math.abs(z! - 4)) < 0.04;
    };

    it('a band from the door head to the ceiling, 3.0 to 3.5 m over each floor, outside and inside', () => {
      const { out, n } = kinds({ frieze: { role: 'trim' } });
      expect(Object.keys(n)).toEqual(['frieze']);
      expect(F.from).toBe(3);
      expect(F.to).toBe(3.5);
      for (const z of [0, 1]) {
        const mine = out.filter((t) => t.storey === z);
        expect(mine.filter(outside).length, `storey ${z} outside`).toBeGreaterThanOrEqual(12);
        expect(mine.filter((t) => !outside(t)).length, `storey ${z} inside`).toBeGreaterThanOrEqual(6);
        for (const t of mine) {
          // (Drawn a few millimetres inside 3.0..3.5, so none of its faces lies on a lintel's foot or a cornice's.)
          expect(F.inset).toBeLessThanOrEqual(0.005);
          expect(t.block.position[1]).toBeCloseTo(z * 4 + F.from + F.inset, 6);
          expect(top(t)).toBeGreaterThan(z * 4 + F.to - 0.011);
          expect(top(t)).toBeLessThanOrEqual(z * 4 + F.to - F.inset + 1e-6);
          // A thin band: a few centimetres proud of its wall.
          expect(Math.min(t.block.size[0], t.block.size[2])).toBeLessThanOrEqual(F.proud + 0.011);
        }
      }
      // Over the door (bay 1's south side, x 0..4, its head at 3 m): the band runs on over the door head, outside and in.
      const overDoor = out.filter((t) => t.storey === 0 && t.block.size[0] > t.block.size[2] && Math.abs(t.block.position[2] + 4) < 0.6);
      const spans = (list: typeof out) => list.some((t) => t.block.position[0] - t.block.size[0] / 2 <= 0.5 && t.block.position[0] + t.block.size[0] / 2 >= 3.5);
      expect(spans(overDoor.filter(outside))).toBe(true);
      expect(spans(overDoor.filter((t) => !outside(t)))).toBe(true);
    });

    it('stops at an opening that reaches it (an arch), outside and inside, and leaves the doorway clear', () => {
      let doc = house();
      // An arch 3.4 m high on bay 2's south side (x 4..8, the arch 4.75..7.25): into the band.
      doc = run(doc, openingCommand(doc, { bay: [2, 0], side: 'S' }, 0, 'arch'));
      const { def } = pieceOf(doc);
      const out = buildingTrim(def.building!, deriveBuilding(def.building!), () => ({ frieze: { role: 'trim' } }));
      const south = out.filter((t) => t.storey === 0 && t.block.size[0] > t.block.size[2] && Math.abs(t.block.position[2] + 4) < 0.6);
      expect(south.length).toBeGreaterThan(1);
      for (const t of south) {
        const [x] = t.block.position;
        const [w] = t.block.size;
        expect(x + w / 2 <= 4.75 + 1e-6 || x - w / 2 >= 7.25 - 1e-6, `frieze at ${x - w / 2}..${x + w / 2}`).toBe(true);
      }
      // Nothing of it comes below the door head: the doorways keep their clearance.
      for (const t of out) expect(t.block.position[1]).toBeGreaterThanOrEqual(t.storey * 4 + 3 - 1e-6);
    });

    it('stands on the floor, not the ground: a raised floor keeps it 3.0 m over the floor', () => {
      const doc = house();
      const { def } = pieceOf(doc);
      const b = { ...def.building!, plinth: 1 };
      const out = buildingTrim(b, deriveBuilding(b), () => ({ frieze: { role: 'trim' } }));
      expect(out.length).toBeGreaterThan(0);
      for (const t of out) expect(t.block.position[1]).toBeCloseTo(t.storey * 4 + F.from + F.inset, 6);
    });

    it('lays its texture from its own foot and start: whole repeats from the start of each span', () => {
      // A copy lifted 3.2 m (a terrace): the ground storey's band stands at 6.20 m, 0.4 of a 0.5 m repeat off the
      // world's own repeat (the span lintel's case, docs/design/art/2026-12-21-art02-prep.md).
      const doc = house();
      const { p, def } = pieceOf(doc);
      const trim = setPieceTrim({ ...p, lift: 3.2 }, def, doc.classicStructure.theme, withTrim({ frieze: { material: 'core.jade_band' }, lintels: { role: 'trim' } }));
      const frieze = trim.filter((b) => b.surface?.material === 'core.jade_band');
      expect(frieze.length).toBeGreaterThan(0);
      expect(frieze.every((b) => !!b.texOrigin)).toBe(true);
      // Every other kind keeps the world's texture as before.
      expect(trim.filter((b) => b.surface?.material !== 'core.jade_band').some((b) => b.texOrigin)).toBe(false);
      const low = frieze.filter((b) => b.min[1] < 7);
      expect(low.length).toBeGreaterThan(0);
      for (const b of low) {
        expect(b.min[1]).toBeCloseTo(6.2 + F.inset, 6);
        // The texture's v is 0 at the band's foot (6.20 m, a few millimetres under the box) and one 0.5 m repeat at
        // its head; u is 0 at its start.
        expect(b.texOrigin![1]).toBeCloseTo(6.2, 6);
        const f0 = flatOf(b, b.min);
        expect(f0[0]).toBeCloseTo(0, 9);
        expect(f0[1]).toBeCloseTo(F.inset, 6);
        expect(f0[2]).toBeCloseTo(0, 9);
        const head = flatOf(b, [b.max[0], b.max[1], b.max[2]])[1];
        expect(head).toBeGreaterThan(F.to - F.from - 0.011);
        expect(head).toBeLessThanOrEqual(F.to - F.from - F.inset + 1e-6);
        // Without it, the foot would sit 0.4 of a repeat into the pattern (6.2 / 0.5 = 12.4).
        const { texOrigin: _o, ...plain } = b;
        void _o;
        expect(((flatOf(plain, b.min)[1] - F.inset) / 0.5) % 1).toBeCloseTo(0.4, 6);
      }
      // A copy turned a quarter or half turn (and mirrored) lays it from its own foot and start too.
      for (const turn of [{ rotation: 1 as const }, { rotation: 2 as const, mirror: true }]) {
        const t2 = setPieceTrim({ ...p, ...turn, lift: 3.2 }, def, doc.classicStructure.theme, withTrim({ frieze: { material: 'core.jade_band' } }));
        for (const b of t2.filter((q) => q.min[1] < 7)) {
          const f = flatOf(b, b.min);
          expect(f[1]).toBeCloseTo(F.inset, 6);
          expect(Math.abs(f[0]) + Math.abs(f[2])).toBeLessThan(1e-6);
        }
      }
      // The faces drawn carry it (the texture coordinates come from `flat`).
      const faces = visibleFaces(low);
      expect(faces.length).toBeGreaterThan(0);
      for (const f of faces) for (const q of f.flat) expect(q[1]).toBeGreaterThanOrEqual(-1e-9);
      // A joining player gets it with the trim (the map as played, read back).
      const doc2 = { ...doc, setPieces: [{ ...p, lift: 3.2 }] };
      const ex = expandSetPieces(doc2, withTrim({ frieze: { material: "core.jade_band" } }));
      expect(ex.issues).toEqual([]);
      const played = ex.map as MapDocument & { setPieceTrim?: WorldBox[] };
      const welcome = loadMap(JSON.parse(JSON.stringify(played)), undefined, { played: true });
      expect(welcome.ok).toBe(true);
      if (!welcome.ok) return;
      const back = (welcome.map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim!;
      expect(back.filter((b) => b.texOrigin).length).toBe(played.setPieceTrim!.filter((b) => b.texOrigin).length);
      expect(back.filter((b) => b.texOrigin).length).toBeGreaterThan(0);
    });

    it('damp and salt say which way is out of their wall, however the building is turned (DAMP-FOOT-DOTS)', () => {
      for (const turn of [{}, { rotation: 1 }, { rotation: 2, mirror: true }] as const) {
        const doc = house();
        const ex = expandSetPieces({ ...doc, setPieces: [{ ...pieceOf(doc).p, ...turn }] }, withTrim({ damp: { role: 'stone' }, salt: { role: 'trim' }, cornice: { role: 'trim' } }));
        const played = ex.map as MapDocument & { setPieceTrim?: WorldBox[] };
        const solid = buildMapGeometry(played);
        const inWall = (x: number, y: number, z: number) => solid.some((b) => !b.yaw && x > b.min[0] && x < b.max[0] && y > b.min[1] && y < b.max[1] && z > b.min[2] && z < b.max[2]);
        const stains = played.setPieceTrim!.filter((b) => b.lit);
        expect(stains.length).toBeGreaterThan(20);
        expect(stains.length).toBeLessThan(played.setPieceTrim!.length);
        for (const b of stains) {
          const [x, z] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
          expect([inWall(x - 0.05 * b.lit![0], b.max[1] - 0.005, z - 0.05 * b.lit![2]), inWall(x + 0.05 * b.lit![0], b.max[1] - 0.005, z + 0.05 * b.lit![2])]).toEqual([true, false]);
        }
      }
    });

    it('a saved map carries none of it, and opened again it is laid the same, box for box', () => {
      const doc = house();
      const lifted = { ...doc, setPieces: [{ ...pieceOf(doc).p, lift: 3.2 }] };
      const style = withTrim({ frieze: { material: 'core.jade_band' }, damp: { role: 'stone' }, lintels: { role: 'trim' } });
      const trimOf = (m: MapDocument) => (expandSetPieces(m, style).map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim!;
      const before = trimOf(lifted);
      expect(before.filter((b) => b.texOrigin).length).toBeGreaterThan(10);
      const text = serializeMap(lifted);
      for (const word of ['setPieceTrim', 'texOrigin', 'frieze', 'jade_band']) expect(text.includes(word), word).toBe(false);
      const again = loadMap(text, undefined, { forEditing: true });
      expect(again.ok).toBe(true);
      if (!again.ok) return;
      expect(trimOf(again.map)).toEqual(before);
      expect(JSON.parse(serializeMap(again.map))).toEqual(JSON.parse(text));
      // Only drawn: the solid geometry is the same as with a style that gives no trim at all.
      expect(buildMapGeometry(expandSetPieces(lifted, style).map)).toEqual(buildMapGeometry(expandSetPieces(lifted, withTrim(undefined)).map));
    });

    it('its pieces and the wall behind them lap at their joins, so no pixel opens along them (TRIM-HAIRLINE); no two share a place', () => {
      const plain = house();
      const doc = run(plain, openingCommand(plain, { bay: [2, 0], side: 'S' }, 0, 'arch'));
      const map = expandSetPieces(doc, withTrim({ frieze: { material: 'core.jade_band' }, lintels: { role: 'trim' }, cornice: { role: 'trim' } })).map;
      const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
      const faces = visibleFaces(boxes);
      expect(faces.filter((f) => boxes[f.box]!.texOrigin).length).toBeGreaterThan(40);
      expect(onlyTouching(boxes, faces)).toEqual([]);
      expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
    });

    it('no shipped style gives it, and the others are as they were', () => {
      for (const pack of lib.packs.values()) expect(!!pack.building?.trim?.frieze, pack.id).toBe(FRIEZE_STYLES.includes(pack.id));
      const before = kinds(ALL_BUT_WEAR_FRIEZE).out;
      const after = kinds({ ...ALL_BUT_WEAR_FRIEZE, frieze: { role: 'trim' } }).out;
      expect(after.filter((t) => t.kind !== 'frieze')).toEqual(before);
    });
  });
});
