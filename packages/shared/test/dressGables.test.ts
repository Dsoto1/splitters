// MapMaker step 3.0, "what the cards already promise" (docs/MAPMAKER_DRESS.md; owner, 2026-12-12). A pitched roof's
// wedge is filled with courses under its skin; where the skin ends they show: a gable's two ends, a lean-to's two ends
// and its high side. That is wall, and it wore the roof's material. Those courses now take the walls' material; the
// skins keep the roof's, and a hip (all of it under its skin) is as it was.
import { describe, expect, it } from 'vitest';
import {
  BAY,
  STOREY,
  applyCommand,
  applyLookCommand,
  buildingsOn,
  builtInSetPieces,
  checkSetPieceDefinition,
  deriveBuilding,
  expandSetPieces,
  newMapDocument,
  openingCommand,
  partRuleOf,
  roomCommand,
  setRoofCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPiecePart,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Dress gables');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
/** A 3 × 2-bay house (map bays 2..4 × 2..3, 12 m by 8 m: its ridge runs along x) with a door south, under a roof. */
const house = (roof: BuildingData['roof']): MapDocument => {
  let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 3 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
  return run(doc, setRoofCommand(doc, only(doc).placement.id, roof));
};
const inLook = (doc: MapDocument, pack: string): MapDocument => applyCommand(doc, ok(applyLookCommand(doc, [only(doc).placement.id], pack, { library: lib })));

type BlockPart = Extract<SetPiecePart, { kind: 'block' }>;
const roleOf = (p: SetPiecePart): string => ((p as BlockPart).material as { role: string }).role;
const tilted = (p: SetPiecePart): boolean => !!((p as BlockPart).pitch || (p as BlockPart).roll);
/** The roof rule's parts of a building, by what they are: the fill's courses, the sloped skins, the lining under them, the boards and cap. */
const roofParts = (b: BuildingData) => {
  const d = deriveBuilding(b);
  const parts = d.parts.filter((_, i) => d.rules[i] === 'roof');
  const sloped = parts.filter((p) => tilted(p) && roleOf(p) !== 'trim') as BlockPart[];
  return {
    all: parts,
    courses: parts.filter((p) => !tilted(p) && roleOf(p) !== 'trim'),
    // A skin is a quarter of a metre thick, the lining under it (GABLE-STEPS, roofEnds.test.ts) as deep as a course.
    skins: sloped.filter((p) => p.size[1] < 0.3),
    linings: sloped.filter((p) => p.size[1] >= 0.3),
    trim: parts.filter((p) => roleOf(p) === 'trim'),
  };
};
const roles = (ps: SetPiecePart[]): string[] => [...new Set(ps.map(roleOf))].sort();

type Block = Extract<MapEntity, { kind: 'block' }>;
/** The building's blocks on the map as played. */
const blocks = (doc: MapDocument): Block[] => expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');
const look = (b: Block): string => `${b.material} ${b.tint}`;

describe('a pitched roof’s ends', () => {
  it('a gable’s and a lean-to’s courses are the walls’ material; the skins stay the roof’s', () => {
    for (const roof of ['gable', 'lean_to'] as const) {
      const r = roofParts(only(house(roof)).def.building!);
      expect(r.courses.length, roof).toBeGreaterThan(3);
      expect(roles(r.courses), roof).toEqual(['stone']);
      expect(r.skins.length, roof).toBe(roof === 'gable' ? 2 : 1);
      expect(roles(r.skins), roof).toEqual(['roof']);
      expect(r.linings.length, roof).toBe(r.skins.length);
      expect(roles(r.linings), roof).toEqual(['stone']);
      // Barge boards over the courses' steps at each end (and a gable's ridge cap): trim, as before.
      expect(r.trim.length, roof).toBe(roof === 'gable' ? 5 : 2);
    }
  });

  it('a hip has no ends: its courses are all under its skin and keep the roof’s material; the dome is as it was', () => {
    const hip = roofParts(only(house('hip')).def.building!);
    expect(hip.courses.length).toBeGreaterThan(3);
    expect(roles(hip.courses)).toEqual(['roof']);
    expect(roles(hip.skins)).toEqual(['roof']);
    expect(hip.linings).toEqual([]);
    const dome = roofParts(only(house('cone')).def.building!);
    expect(roles(dome.all)).not.toContain('stone');
  });

  it('the courses are where they were, part for part: only their material changed', () => {
    // (A building stored before this keeps its part count, so its paint by part number stays on the same parts and
    // nothing calls it out of date.)
    for (const roof of ['gable', 'lean_to'] as const) {
      const doc = house(roof);
      const b = only(doc);
      const d = deriveBuilding(b.def.building!);
      expect(b.def.parts).toHaveLength(d.parts.length);
      expect(partRuleOf(doc, `sp_${b.placement.id}_0`)?.stale).toBeFalsy();
      // Every course lies over the roof slab's top, inside the house's outline (x 4..16, z 4..12 on the map).
      const base = STOREY;
      for (const p of roofParts(b.def.building!).courses as BlockPart[]) {
        expect(p.position[1], roof).toBeGreaterThanOrEqual(base - 1e-6);
        expect(p.position[1] + p.size[1], roof).toBeLessThanOrEqual(2 * STOREY);
        expect(p.size[0], roof).toBeLessThanOrEqual(3 * BAY);
        expect(p.size[2], roof).toBeLessThanOrEqual(2 * BAY);
      }
      expect(checkSetPieceDefinition(b.def), roof).toEqual([]);
    }
  });

  it('as played, in every look: the gable end is the wall’s material and tint, the slope the roof’s', () => {
    const doc = house('gable');
    const b = only(doc);
    const d = deriveBuilding(b.def.building!);
    const index = (rule: string, pick: (p: SetPiecePart) => boolean) => d.parts.findIndex((p, i) => d.rules[i] === rule && pick(p));
    const wall = index('wall', (p) => p.kind === 'block');
    const course = index('roof', (p) => !tilted(p) && roleOf(p) !== 'trim');
    const skin = index('roof', (p) => tilted(p) && roleOf(p) !== 'trim');
    expect(Math.min(wall, course, skin)).toBeGreaterThanOrEqual(0);
    const id = (i: number) => `sp_${b.placement.id}_${i}`;
    let differ = 0;
    for (const pack of lib.packs.values()) {
      const played = new Map(blocks(inLook(doc, pack.id)).map((e) => [e.id, e]));
      const [w, c, s] = [played.get(id(wall))!, played.get(id(course))!, played.get(id(skin))!];
      expect(look(c), pack.id).toBe(look(w));
      if (look(s) !== look(w)) differ++;
    }
    // (The test means something: most looks roof a house in something other than its walls.)
    expect(differ).toBeGreaterThan(lib.packs.size / 2);
  });

  it('follows the building’s own Materials: walls changed on its card change the gable end with them', () => {
    const doc = house('gable');
    const b = only(doc);
    const d = deriveBuilding(b.def.building!);
    const course = d.parts.findIndex((p, i) => d.rules[i] === 'roof' && !tilted(p) && roleOf(p) !== 'trim');
    const skin = d.parts.findIndex((p, i) => d.rules[i] === 'roof' && tilted(p) && roleOf(p) !== 'trim');
    const brick = { material: 'core.pbr_brick_red', tint: '#aa5544' };
    const own: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, overrides: { ...p.overrides, roles: { stone: brick } } })) };
    const played = new Map(blocks(own).map((e) => [e.id, e]));
    expect(look(played.get(`sp_${b.placement.id}_${course}`)!)).toBe('core.pbr_brick_red #aa5544');
    expect(look(played.get(`sp_${b.placement.id}_${skin}`)!)).not.toBe('core.pbr_brick_red #aa5544');
  });

  it('a gable stored before 3.0 plays as it was stored; the next edit draws its ends as wall', () => {
    let doc = house('gable');
    const b = only(doc);
    const d = deriveBuilding(b.def.building!);
    const course = d.parts.findIndex((p, i) => d.rules[i] === 'roof' && !tilted(p) && roleOf(p) !== 'trim');
    // The way it was stored: its courses in the roof's material.
    const before = (p: SetPiecePart, i: number): SetPiecePart => (d.rules[i] === 'roof' && !tilted(p) && roleOf(p) === 'stone' ? ({ ...p, material: { role: 'roof' } } as SetPiecePart) : p);
    doc = { ...doc, setPieceDefs: doc.setPieceDefs!.map((def) => ({ ...def, parts: def.parts.map(before) })) };
    // (In a look as a map of then holds it: on the copy. Since 3.1 the Look row is itself an edit, which redraws.)
    const stored: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, pack: 'medieval' })) };
    const id = `sp_${b.placement.id}_${course}`;
    const roofLook = (m: MapDocument) => look(blocks(m).find((e) => e.id === `sp_${b.placement.id}_${d.parts.findIndex((p, i) => d.rules[i] === 'roof' && tilted(p) && roleOf(p) === 'roof')}`)!);
    expect(look(blocks(stored).find((e) => e.id === id)!)).toBe(roofLook(stored));
    // One edit (a second door) redraws the building.
    const edited = run(stored, openingCommand(stored, { bay: [4, 2], side: 'S' }, 0, 'door'));
    const after = only(edited);
    const d2 = deriveBuilding(after.def.building!);
    const course2 = d2.parts.findIndex((p, i) => d2.rules[i] === 'roof' && !tilted(p) && roleOf(p) !== 'trim');
    const wall2 = d2.parts.findIndex((p, i) => d2.rules[i] === 'wall' && p.kind === 'block');
    expect(roleOf(after.def.parts[course2]!)).toBe('stone');
    const played = new Map(blocks(edited).map((e) => [e.id, e]));
    expect(look(played.get(`sp_${after.placement.id}_${course2}`)!)).toBe(look(played.get(`sp_${after.placement.id}_${wall2}`)!));
  });
});
