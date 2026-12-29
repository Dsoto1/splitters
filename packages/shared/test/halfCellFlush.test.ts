// HALF-CELL-FLUSH (docs/QUEUE.md): a room drawn half an 8 m cell off the grid lies across its cells, and its twin set
// flush against it was refused ("its footprint overlaps…"), as both claim the cell between them. Two buildings may share
// a cell now, never a 4 m bay (map/setPieces.ts setPieceBays). Everything else still holds its cells alone.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  MIGRATIONS,
  anchorBays,
  applyCommand,
  atAnchor,
  buildMapGeometry,
  builtInSetPieces,
  checkLayout,
  expandSetPieces,
  loadMap,
  mapFormatRefusal,
  migrateMapDocument,
  newMapDocument,
  roomCommand,
  serializeMap,
  updateSetPieceCommand,
  type EditCommand,
  type MapDocument,
  type SetPiecePlacement,
} from '../src/index.ts';

const ok = (r: { command: EditCommand } | { error: string }): EditCommand => {
  if ('error' in r) throw new Error(r.error);
  return r.command;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Flush');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
/** A 2 × 2 room at bays `x0`.. (odd: half a cell off the grid), and a copy of it with its first bay at (cx, cy). */
const twins = (x0: number, y0: number): { doc: MapDocument; room: SetPiecePlacement; at: (cx: number, cy: number, extra?: Partial<SetPiecePlacement>) => SetPiecePlacement } => {
  const doc = applyCommand(blank(), ok(roomCommand(blank(), { x0, y0, x1: x0 + 1, y1: y0 + 1 }, 0)));
  const room = doc.setPieces![0]!;
  const [ax, ay] = anchorBays(room);
  return { doc, room, at: (cx, cy, extra = {}) => ({ ...atAnchor(room, ax + cx - x0, ay + cy - y0), id: 'twin_1', ...extra }) };
};
const check = (doc: MapDocument, p: SetPiecePlacement) => checkLayout(doc, { setPieces: [p] });

describe('a copy of a building half a cell off the grid', () => {
  it('stands flush against its twin on every side, and opens again', () => {
    const { doc, at } = twins(3, 3);
    for (const [cx, cy] of [[5, 3], [1, 3], [3, 5], [3, 1]] as const) {
      const p = at(cx, cy);
      expect(check(doc, p), `bay ${cx}, ${cy}`).toEqual({ ok: true });
      const both: MapDocument = { ...doc, setPieces: [...doc.setPieces!, p] };
      const r = loadMap(serializeMap(both));
      expect(r.ok ? [] : r.issues.map((i) => i.message)).toEqual([]);
      // One wall between the two, as for rooms on whole cells: at eye height, a line across their shared side meets one.
      const solid = buildMapGeometry(expandSetPieces(both, builtInSetPieces()).map).filter((b) => b.kind !== 'barrier' && b.min[1] < 1.6 && b.max[1] > 1.6);
      // (Bay b spans 4b − 4 to 4b: the side both share, and the middle of it, a little off a post that may stand there.)
      const line = (Math.max(cx === 3 ? cy : cx, 3) - 1) * 4;
      const at1 = (x: number, z: number) => solid.filter((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2]).length;
      const across = Array.from({ length: 41 }, (_, k) => (k - 20) / 20).map((d) => (cx === 3 ? at1(12.7, line + d) : at1(line + d, 12.7)));
      expect(across.filter((n, k) => n && !across[k - 1]).length, `walls across the side at bay ${cx}, ${cy}: ${across.join('')}`).toBe(1);
      expect(Math.max(...across)).toBe(1);
    }
  });

  it('a map with two in one cell is written as format 81, and a build that reads less says it is newer, not that they overlap', () => {
    const { doc, at } = twins(3, 3);
    // (Nothing else of format 81 is in it.)
    const raw = JSON.parse(serializeMap({ ...doc, setPieces: [...doc.setPieces!, at(5, 3)] })) as Record<string, unknown>;
    expect(raw.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(81);
    expect(() => migrateMapDocument(raw, MIGRATIONS, 80)).toThrow(/is newer than this game supports \(v80\)/);
    expect(mapFormatRefusal(raw.formatVersion as number, 80)).toMatch(/newer/);
    // The number is asked first: also where the pieces of a newer map would be refused here.
    const newer = loadMap({ ...raw, formatVersion: MAP_FORMAT_VERSION + 1, setPieces: [...doc.setPieces!, at(4, 3)] });
    expect(newer.ok).toBe(false);
    expect(newer.issues.map((i) => i.message).join('; ')).toMatch(/newer than this game supports/);
    expect(newer.issues.map((i) => i.code)).not.toContain('setpiece.overlap');
  });

  it('by a bay over it, or a storey through it, it is refused as ever', () => {
    const { doc, at } = twins(3, 3);
    for (const [cx, cy] of [[4, 3], [3, 4], [4, 4], [3, 3]] as const) {
      expect(check(doc, at(cx, cy)), `bay ${cx}, ${cy}`).toMatchObject({ ok: false, reason: expect.stringContaining('its footprint overlaps the Building set piece on Ground') });
      const r = loadMap(serializeMap({ ...doc, setPieces: [...doc.setPieces!, at(cx, cy)] }));
      expect(r.issues.map((i) => i.code)).toContain('setpiece.overlap');
    }
    expect(check(doc, at(3, 3, { z: 1 }))).toEqual({ ok: true });
  });

  it('three moved together are held against each other by their bays too', () => {
    const { doc, at } = twins(3, 3);
    const none: MapDocument = { ...doc, setPieces: [] };
    expect(checkLayout(none, { setPieces: [at(3, 3), { ...at(5, 3), id: 'twin_2' }, { ...at(7, 3), id: 'twin_3' }] })).toEqual({ ok: true });
    expect(checkLayout(none, { setPieces: [at(3, 3), { ...at(4, 3), id: 'twin_2' }] })).toMatchObject({ ok: false, conflicts: expect.arrayContaining(['twin_1']) });
  });

  it('a tile or a kit piece still holds its cell alone', () => {
    const { doc, room } = twins(3, 3);
    const tile = (x: number) => ({ id: 'tile_1', tile: 'core.room', x, y: 1, z: 0, rotation: 0 as const });
    expect(checkLayout(doc, { tiles: [tile(2)] })).toMatchObject({ ok: false, conflicts: [room.id] });
    expect(checkLayout(doc, { tiles: [tile(3)] })).toEqual({ ok: true });
    const kit = (x: number): SetPiecePlacement => ({ id: 'kit_1', piece: 'setpiece.tunnel_hatch', x, y: 1, z: 0, rotation: 0, mirror: false });
    expect(checkLayout(doc, { setPieces: [kit(2)] })).toMatchObject({ ok: false });
  });

  it('is moved there from the inspector', () => {
    const { doc, room, at } = twins(3, 3);
    const far: MapDocument = { ...doc, setPieces: [room, at(9, 3)] };
    const r = updateSetPieceCommand(far, far.setPieces![1]!, at(5, 3));
    expect('error' in r).toBe(false);
  });
});
