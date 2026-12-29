// "Every surface with this finish" (MapMaker's Paint, Apply to; editor/finishSwap.ts): one finish changed for another
// wherever the map shows it, by paint, by a structure of its own, by a building's Materials, by a style or by the theme,
// one undo step. What it is held to: every surface that showed the old finish shows the new one, and no other changes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EditHistory,
  MapActions,
  applyCommand,
  buildingDefinition,
  builtInSetPieces,
  drawnSlots,
  expandSetPieces,
  loadMap,
  lookOf,
  pieceIndex,
  resolveSurface,
  serializeMap,
  styleKey,
  swapFinishCommand,
  type BuildingData,
  type MapDocument,
  type MapEntity,
  type SetPieceDefinition,
  type SurfaceStyle,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const library = builtInSetPieces();
const BRICK: SurfaceStyle = { material: 'core.pbr_brick_old', tint: '#aa8866' };
const GOLD: SurfaceStyle = { material: 'core.gold_leaf', tint: '#ffee99' };
const STEEL: SurfaceStyle = { material: 'core.pbr_steel', tint: null };
const key = (s: SurfaceStyle) => `${s.material}|${s.tint ?? '-'}`;

const block = (id: string, position: [number, number, number], extra: Partial<Extract<MapEntity, { kind: 'block' }>> = {}): MapEntity =>
  ({ id, kind: 'block', position, size: [2, 2, 2], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...extra }) as MapEntity;

/** A one-storey house of two bays by two, walls all round. */
const house = (extra: Partial<BuildingData>): SetPieceDefinition =>
  buildingDefinition('local.house', 'House', {
    storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: Object.fromEntries(['h0,0', 'h1,0', 'h0,2', 'h1,2', 'v0,0', 'v0,1', 'v2,0', 'v2,1'].map((e) => [e, 'wall'])) }],
    ...extra,
  } as unknown as BuildingData);

/** Every surface the map draws, as `piece|slot` → the finish it shows. */
function surfaces(doc: MapDocument): Map<string, string> {
  const { map } = expandSetPieces(doc, library);
  const pieces = pieceIndex(map);
  const out = new Map<string, string>();
  for (const [id, slots] of drawnSlots(map)) {
    const piece = pieces.get(id);
    if (piece) for (const slot of slots) out.set(`${id}|${slot}`, styleKey(lookOf(map, piece, slot)));
  }
  return out;
}

/** The surfaces that show a finish: a tile's by slot, a block (one material, whichever of its faces are drawn) once. */
function showing(doc: MapDocument, s: SurfaceStyle): string[] {
  const tiles = new Set(expandSetPieces(doc, library).map.classicStructure.tiles.map((t) => t.id));
  const keys = [...surfaces(doc)].filter(([, v]) => v === key(s)).map(([k]) => k);
  return [...new Set(keys.map((k) => (tiles.has(k.split('|')[0]!) ? k : k.split('|')[0]!)))];
}

/** The swap done, held to its promise: what showed `from` shows `to` (all but `left`), every other surface as it was. */
function swap(doc: MapDocument, from: SurfaceStyle, to: SurfaceStyle, left = 0): MapDocument {
  const was = surfaces(doc);
  const r = swapFinishCommand(doc, library, from, to);
  if ('error' in r) throw new Error(r.error);
  const after = applyCommand(doc, r.command);
  const now = surfaces(after);
  const old = showing(doc, from);
  expect(old.length).toBeGreaterThan(0);
  expect([r.changed, r.left]).toEqual([old.length - left, left]);
  expect(showing(after, from)).toHaveLength(left);
  expect([...was].filter(([k, v]) => v === key(from) && now.get(k) !== key(to))).toHaveLength(left);
  expect([...was].filter(([k, v]) => v !== key(from) && now.get(k) !== v)).toEqual([]);
  expect(now.size).toBe(was.size);
  return after;
}

const plain = (over: Partial<MapDocument> = {}): MapDocument => {
  const map = makeMap([{ id: 'room', tile: 'core.room', x: -3, y: 0, z: 0, rotation: 0 }], [[-60, 0, -60]]);
  return { ...map, classicStructure: { ...map.classicStructure, theme: 'core.imperial' }, ...over, entities: [...map.entities, ...(over.entities ?? [])] };
};

describe('swapFinishCommand: one finish for another, wherever the map shows it', () => {
  it('your paint: on a tile, a block, a set piece’s role and one part of it', () => {
    const doc = plain({
      entities: [block('own', [40, 0, 0], BRICK), block('same_other_tint', [44, 0, 0], { material: BRICK.material }), block('unpainted', [48, 0, 0])],
      setPieces: [
        { id: 'role', piece: 'setpiece.cage_block', x: 2, y: -3, z: 0, rotation: 0, mirror: false, overrides: { roles: { paving: BRICK } } },
        { id: 'part', piece: 'setpiece.cage_block', x: 8, y: -3, z: 0, rotation: 0, mirror: false, overrides: { paint: { 0: { walls: BRICK } } } },
      ],
    });
    doc.classicStructure.tiles[0]!.surfaces = { walls: BRICK };
    const after = swap(doc, BRICK, GOLD);
    expect(after.classicStructure.tiles[0]!.surfaces).toEqual({ walls: GOLD });
    expect(after.setPieces!.map((p) => p.overrides)).toEqual([{ roles: { paving: GOLD } }, { paint: { 0: { walls: GOLD } } }]);
    // The same material in another tint is another finish.
    expect(after.entities.find((e) => e.id === 'same_other_tint')).toMatchObject({ material: BRICK.material, tint: null });
  });

  it('what the map keeps of its own: a structure’s fixed parts and roles, and a style', () => {
    const def = { ...builtInSetPieces().pieces.get('setpiece.cage_block')!, id: 'local.cage', roles: { paving: BRICK } };
    const doc = plain({
      setPieceDefs: [def],
      lookDefs: [{ id: 'local.look', displayName: 'Mine', roles: { stone: BRICK, trim: STEEL } }],
      setPieces: [
        { id: 'a', piece: 'local.cage', x: 2, y: -3, z: 0, rotation: 0, mirror: false },
        { id: 'b', piece: 'setpiece.cage_block', x: 8, y: -3, z: 0, rotation: 0, mirror: false, pack: 'local.look' },
      ],
    } as Partial<MapDocument>);
    const after = swap(doc, BRICK, GOLD);
    expect([after.setPieceDefs![0]!.roles?.paving, after.lookDefs![0]!.roles.stone, after.lookDefs![0]!.roles.trim]).toEqual([GOLD, GOLD, STEEL]);
    // Nothing is written on the copies: what they wear changed where it comes from.
    expect(after.setPieces).toEqual(doc.setPieces);
  });

  it('a building: its Materials and the paint on its parts, for every linked copy', () => {
    const doc = plain({
      setPieceDefs: [house({ roles: { stone: BRICK, trim: STEEL }, paint: { '0:wall:h0,2': STEEL } })],
      setPieces: [
        { id: 'a', piece: 'local.house', x: 2, y: -3, z: 0, rotation: 0, mirror: false },
        { id: 'b', piece: 'local.house', x: 8, y: -3, z: 0, rotation: 1, mirror: false },
      ],
    });
    const once = swap(doc, BRICK, GOLD);
    expect(once.setPieceDefs![0]!.building).toMatchObject({ roles: { stone: GOLD, trim: STEEL }, paint: { '0:wall:h0,2': STEEL } });
    expect(once.setPieces!.every((p) => !p.overrides)).toBe(true);
    // Its one painted wall and its trim wear the same finish: both change.
    const twice = swap(once, STEEL, BRICK);
    expect(twice.setPieceDefs![0]!.building).toMatchObject({ roles: { stone: GOLD, trim: BRICK }, paint: { '0:wall:h0,2': BRICK } });
  });

  it('a copy with a finish of its own (Only this copy) keeps it, on its walls and in its Materials; its own of the old finish changes', () => {
    const at = (id: string, x: number, overrides?: object) => ({ id, piece: 'local.house', x, y: -3, z: 0, rotation: 0 as const, mirror: false, ...(overrides ? { overrides } : {}) });
    const own = [
      at('a', 2, { paint: { '0:wall:h0,2': STEEL }, roles: { stone: STEEL } }),
      at('b', 8, { paint: { '0:wall:h0,2': STEEL, '0:wall:v0,0': BRICK }, edges: { 0: { '0,0:S': 'window' } } }),
      at('c', 14, { roles: { stone: BRICK } }),
      at('d', 20),
    ];
    // (Four copies; and each of them the only one.)
    for (const copies of [own, ...own.map((p) => [p])]) {
      const doc = plain({ setPieceDefs: [house({ roles: { stone: BRICK, trim: STEEL }, paint: { '0:wall:h0,2': BRICK, '0:wall:h1,2': BRICK } })], setPieces: copies as MapDocument['setPieces'] });
      const after = swap(doc, BRICK, GOLD);
      const wall = (id: string) => after.setPieces!.find((p) => p.id === id)?.overrides?.paint?.['0:wall:h0,2'];
      for (const { id } of copies) if (id === 'a' || id === 'b') expect(wall(id), `${id} of ${copies.length}`).toEqual(STEEL);
      expect(after.setPieceDefs![0]!.building!.roles).toMatchObject({ stone: GOLD, trim: STEEL });
    }
  });

  it('a style’s finish changes across the placement, by its role; the style itself stays', () => {
    const stone = library.packs.get('collegiate')!.roles.stone as SurfaceStyle;
    const doc = plain({ setPieces: [{ id: 'gate', piece: 'setpiece.courtyard_gate', x: 2, y: -3, z: 0, rotation: 0, mirror: false, pack: 'collegiate' }] });
    const after = swap(doc, { material: stone.material, tint: stone.tint ?? null }, GOLD);
    expect(after.setPieces![0]!.overrides).toEqual({ roles: { stone: GOLD } });
    expect(library.packs.get('collegiate')!.roles.stone).toEqual(stone);
  });

  it('the theme’s finish is painted over where it shows; the theme stays for what is built next', () => {
    const doc = plain({ entities: [block('theirs', [40, 0, 0], BRICK)], setPieces: [{ id: 'cage', piece: 'setpiece.cage_block', x: 2, y: -3, z: 0, rotation: 0, mirror: false }] });
    const walls = resolveSurface(doc, undefined, 'walls');
    const after = swap(doc, { material: walls.material.id, tint: walls.tint }, GOLD);
    expect(after.classicStructure.theme).toBe('core.imperial');
    expect(after.classicStructure.tiles[0]!.surfaces?.walls).toEqual(GOLD);
    expect(styleKey(resolveSurface(after, undefined, 'walls'))).toBe(styleKey(walls));
  });

  it('a block with two of the theme’s materials on it stays, and is counted', () => {
    const doc = plain({ entities: [block('slab', [40, 0, 0], { size: [4, 0.3, 4] })] });
    const own = [...surfaces(doc)].filter(([k]) => k.startsWith('slab|')).map(([, v]) => v);
    expect(new Set(own).size).toBe(2);
    const [material, tint] = own[0]!.split('|') as [string, string];
    const after = swap(doc, { material, tint: tint === '-' ? null : tint }, GOLD, 1);
    expect(after.entities.find((e) => e.id === 'slab')).toMatchObject({ material: null });
  });

  it('one undo step takes it all back, and the file opened again shows the same', () => {
    const file = readFileSync(new URL('../../../maps/test_coverage.json', import.meta.url), 'utf8');
    const read = loadMap(file, undefined, { forEditing: true });
    if (!read.ok) throw new Error('the coverage map loads');
    const doc = read.map;
    const counts = new Map<string, number>();
    for (const v of surfaces(doc).values()) counts.set(v, (counts.get(v) ?? 0) + 1);
    for (const [k] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
      const [material, tint] = k.split('|') as [string, string];
      const r = swapFinishCommand(doc, library, { material, tint: tint === '-' ? null : tint }, GOLD);
      if ('error' in r) throw new Error(r.error);
      const history = new EditHistory(doc);
      history.execute('Change', r.command);
      const shown = showing(history.doc, GOLD).length;
      expect(shown).toBe(r.changed);
      const again = loadMap(serializeMap(history.doc), undefined, { forEditing: true });
      expect(again.ok && showing(again.map, GOLD).length).toBe(shown);
      history.undo();
      expect(serializeMap(history.doc)).toBe(serializeMap(doc));
    }
  });

  it('refuses a ground on walls, and changes nothing where the finish isn’t shown', () => {
    const doc = plain({ entities: [block('own', [40, 0, 0], BRICK)] });
    doc.classicStructure.tiles[0]!.surfaces = { walls: BRICK };
    const ground = swapFinishCommand(doc, library, BRICK, { material: 'core.pbr_grass', tint: null });
    expect('error' in ground && ground.error).toMatch(/is a ground/);
    expect(swapFinishCommand(doc, library, STEEL, GOLD)).toMatchObject({ changed: 0, left: 0 });
    expect(swapFinishCommand(doc, library, BRICK, BRICK)).toMatchObject({ changed: 0, left: 0 });
  });
});

describe('the `paint` step with `scope: "finish"`', () => {
  it('changes what the named surface shows, everywhere, as one step', () => {
    const doc = plain({ entities: [block('own', [40, 0, 0], BRICK), block('two', [44, 0, 0], BRICK), block('other', [48, 0, 0], STEEL)] });
    const m = new MapActions(doc);
    const said = m.step({ op: 'paint', id: 'own', scope: 'finish', material: GOLD.material, tint: GOLD.tint });
    expect(said).toMatch(/^Change .+ \(#aa8866\) to .+ \(#ffee99\) on 2 surfaces/);
    expect([showing(m.doc, BRICK).length, showing(m.doc, STEEL)]).toEqual([0, ['other']]);
    expect(() => m.step({ op: 'paint', id: 'own', scope: 'finish', material: null })).toThrow(/needs a `material`/);
  });
});
