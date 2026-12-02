// Add ceiling… (editor/ceilings.ts): the room options' Ceiling on any tile, and as grouped blocks on set pieces and blocks.
import { describe, expect, it } from 'vitest';
import {
  MapEntity,
  SetPieceDefinition,
  addCeilingCommand,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coreCatalog,
  invertCommand,
  newMapDocument,
  type MapDocument,
  type SetPieceDefinitionInput,
  type SetPieceLibrary,
  type TilePlacement,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const withTiles = (tiles: TilePlacement[]): MapDocument => {
  const d = newMapDocument('Ceilings');
  return { ...d, classicStructure: { ...d.classicStructure, tiles } };
};
const roofs = (d: MapDocument, id: string) => buildMapGeometry(d).filter((b) => b.sourceId === id && b.roof);

describe('Add ceiling', () => {
  it('roofs a corridor (not a configurable room) with the same slab a room gets, and takes it off again with Open', () => {
    const d = withTiles([{ id: 'c', tile: 'core.corridor', x: 0, y: 0, z: 0, rotation: 0 }]);
    expect(coreCatalog.get('core.corridor')!.configurable).toBeFalsy();
    expect(roofs(d, 'c')).toHaveLength(0);
    const r = ok(addCeilingCommand(d, { tiles: ['c'], entities: [] }, 'roof'));
    expect(r.tiles).toBe(1);
    const roofed = applyCommand(d, r.command);
    expect(roofed.classicStructure.tiles[0]!.options).toEqual({ ceiling: 'roof' });
    const slab = roofs(roofed, 'c');
    expect(slab).toHaveLength(1);
    expect(slab[0]!.max[1]).toBe(4);
    expect(slab[0]!.min).toEqual([-4, 3.5, -4]);
    // As on a room (same code): a room roofed the same way builds the same slab.
    const room = applyCommand(withTiles([{ id: 'c', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]), ok(addCeilingCommand(withTiles([{ id: 'c', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]), { tiles: ['c'], entities: [] }, 'roof')).command);
    expect(roofs(room, 'c')).toEqual(slab);
    const open = applyCommand(roofed, ok(addCeilingCommand(roofed, { tiles: ['c'], entities: [] }, 'open')).command);
    expect(open.classicStructure.tiles[0]!.options).toBeUndefined();
    expect(roofs(open, 'c')).toHaveLength(0);
  });

  it('skylight, beams and vault on a corridor, as on a room', () => {
    const base = withTiles([{ id: 'c', tile: 'core.corridor', x: 0, y: 0, z: 0, rotation: 0 }]);
    const sky = applyCommand(base, ok(addCeilingCommand(base, { tiles: ['c'], entities: [] }, 'skylight')).command);
    expect(roofs(sky, 'c')).toHaveLength(4);
    const beams = applyCommand(base, ok(addCeilingCommand(base, { tiles: ['c'], entities: [] }, 'beams')).command);
    expect(buildMapDecor(beams).filter((b) => b.sourceId === 'c' && b.kind === 'trim' && b.max[1] === 3.5)).toHaveLength(3);
    const vault = applyCommand(base, ok(addCeilingCommand(base, { tiles: ['c'], entities: [] }, 'vault')).command);
    expect(buildMapGeometry(vault).filter((b) => b.sourceId === 'c').length).toBeGreaterThan(buildMapGeometry(base).filter((b) => b.sourceId === 'c').length + 1);
  });

  it('roofs a stair\'s top, and leaves a roof off where something is built on top', () => {
    const def = coreCatalog.get('core.stairs')!;
    const levels = Math.max(...def.cells.map((c) => c[2])) + 1;
    const d = withTiles([{ id: 's', tile: 'core.stairs', x: 0, y: 0, z: 0, rotation: 0 }]);
    const roofed = applyCommand(d, ok(addCeilingCommand(d, { tiles: ['s'], entities: [] }, 'roof')).command);
    const r = roofs(roofed, 's');
    expect(r.length).toBeGreaterThan(0);
    for (const b of r) expect(b.max[1]).toBe(levels * 4);
    const stacked = { ...roofed, classicStructure: { ...roofed.classicStructure, tiles: [...roofed.classicStructure.tiles, ...def.cells.filter((c) => c[2] === levels - 1).map((c, i) => ({ id: `top${i}`, tile: 'core.room', x: c[0], y: c[1], z: levels, rotation: 0 as const }))] } };
    expect(roofs(stacked, 's')).toHaveLength(0);
  });

  it('a pack piece with a ceiling of its own keeps it (no second roof); one without gets the roof', () => {
    const own = coreCatalog.all().find((d) => !d.configurable && d.cells.length === 1 && (d.solids ?? []).some((b) => !b.pitch && !b.roll && b.kind !== 'trim' && b.max[1] >= 3.4 && b.min[1] <= 4 && b.min[0] <= -2 && b.max[0] >= 2 && b.min[2] <= -2 && b.max[2] >= 2));
    expect(own, 'a pack piece with its own ceiling').toBeTruthy();
    const d = withTiles([{ id: 'p', tile: own!.id, x: 0, y: 0, z: 0, rotation: 0 }]);
    expect(roofs(applyCommand(d, ok(addCeilingCommand(d, { tiles: ['p'], entities: [] }, 'roof')).command), 'p')).toHaveLength(0);
    const plain = coreCatalog.all().find((d) => !d.configurable && d.id.startsWith('pack') && d.cells.length === 1 && !(d.solids ?? []).some((b) => b.max[1] >= 3.4))
      ?? coreCatalog.all().find((d) => !d.configurable && d.id !== 'core.corridor' && d.cells.length === 1 && !(d.solids ?? []).some((b) => b.max[1] >= 3.4))!;
    const e = withTiles([{ id: 'q', tile: plain.id, x: 0, y: 0, z: 0, rotation: 0 }]);
    expect(roofs(applyCommand(e, ok(addCeilingCommand(e, { tiles: ['q'], entities: [] }, 'roof')).command), 'q').length, plain.id).toBe(1);
  });

  it('builds grouped blocks on top of a building of blocks and of a set piece, one undo step', () => {
    const d0 = newMapDocument('Blocks');
    const d = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [] } };
    const wall = (id: string, position: [number, number, number], size: [number, number, number]) => MapEntity.parse({ id, kind: 'block', position, size });
    const walls = [wall('wall_n', [0, 0, 3], [8, 3, 0.4]), wall('wall_s', [0, 0, -3], [8, 3, 0.4]), wall('wall_e', [4, 0, 0], [0.4, 3, 6]), wall('wall_w', [-4, 0, 0], [0.4, 3, 6])];
    const doc = { ...d, entities: walls };
    const r = ok(addCeilingCommand(doc, { tiles: [], entities: ['wall_n', 'wall_s', 'wall_e', 'wall_w'] }, 'beams'));
    const after = applyCommand(doc, r.command);
    const added = after.entities.filter((e) => !walls.some((w) => w.id === e.id)) as Extract<MapEntity, { kind: 'block' }>[];
    expect(added.length).toBe(r.blocks);
    const slab = added.find((b) => b.name === 'Ceiling')!;
    expect(slab.position[1] + slab.size[1]).toBeCloseTo(3, 5);
    expect(slab.size[0]).toBeCloseTo(8.4, 5);
    expect(added.filter((b) => b.name === 'Ceiling beam').length).toBeGreaterThan(0);
    expect(after.groups?.[0]?.name).toBe('Ceiling');
    expect(applyCommand(after, invertCommand(r.command)).entities).toEqual(doc.entities);

    const def: SetPieceDefinitionInput = { id: 'setpiece.test_shell', displayName: 'Shell', family: 'test', category: 'Test', footprint: { cells: [[0, 0]], levels: [0, 0] }, mirror: 'none', parts: [{ kind: 'tile', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }] };
    const shipped = builtInSetPieces();
    const lib: SetPieceLibrary = { pieces: new Map([...shipped.pieces, [def.id, SetPieceDefinition.parse(def)]]), packs: shipped.packs };
    const p = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, setPieces: [{ id: 'shell', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] } as MapDocument;
    const s = ok(addCeilingCommand(p, { tiles: [], entities: [], setPieces: ['shell'] }, 'skylight', undefined, lib));
    expect(s.blocks).toBe(4);
    const tops = applyCommand(p, s.command).entities.flatMap((e) => (e.kind === 'block' ? [e.position[1] + e.size[1]] : []));
    expect(tops).toHaveLength(4);
    for (const t of tops) expect(t).toBeCloseTo(4, 5);
  });
});
