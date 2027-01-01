// DYERS-TOOLS A (docs/design/art/2026-12-30-dyers-tools): a plinth in the wet is wet. It used to hide the damp but for the
// top 15 cm, a dark line over dry stone.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SetPieceBlockPart, TRIM, applyCommand, buildingTrim, dampStrips, deriveBuilding, newMapDocument, roomCommand, shadeTint, wallTrim, type BuildingTrimStyle, type MapDocument, type SetPiecePart, type TrimPiece } from '../src/index.ts';

const LIME = { material: 'core.pbr_limestone', tint: '#eeddcc' };
const WET: BuildingTrimStyle = { damp: { role: 'stone' }, plinth: LIME };
const wall = (trim: BuildingTrimStyle) => wallTrim([SetPieceBlockPart.parse({ kind: 'block', position: [0, 0, 0], yaw: 0, size: [6, 4, 0.5], material: 'core.stucco', tint: '#aa3322', wall: { faces: ['front'] } })] as SetPiecePart[], trim, 99);
const house = (trim: BuildingTrimStyle, raised = 0) => {
  const d = newMapDocument('damp', new Date(0));
  let doc = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null } as MapDocument;
  const r = roomCommand(doc, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0);
  if ('error' in r) throw new Error(r.error);
  doc = applyCommand(doc, r.command);
  const b = { ...doc.setPieceDefs![0]!.building!, ...(raised ? { plinth: raised } : {}) };
  return buildingTrim(b, deriveBuilding(b), () => trim);
};
type Piece = Pick<TrimPiece, 'kind' | 'block' | 'shade'>;
const damp = (all: Piece[]) => all.filter((t) => t.kind === 'damp');
const top = (t: Piece) => t.block.position[1] + t.block.size[1]!;
const deep = (t: Piece) => Math.min(t.block.size[0]!, t.block.size[2]!);
const onPlinth = (t: Piece) => t.block.material === LIME.material;

describe('damp with a plinth', () => {
  it.each([['a wall marked in a piece', wall], ['a building', house]] as const)('%s: the plinth is wet to its top in its own stone, the wall fades over it', (_n, of) => {
    const all = damp(of(WET) as Piece[]);
    const [low, high] = [all.filter(onPlinth), all.filter((t) => !onPlinth(t))];
    expect([low.length > 0, high.length]).toEqual([true, low.length * TRIM.damp.steps]);
    for (const t of low) {
      expect(top(t)).toBeCloseTo(TRIM.plinth.height - 0.002, 6);
      // Out over the plinth's face, so it shows.
      expect(deep(t)).toBeCloseTo(0.01 + TRIM.plinth.proud + TRIM.damp.proud, 6);
      expect([t.block.tint, t.shade]).toEqual([LIME.tint, TRIM.damp.shade]);
    }
    expect(Math.min(...high.map((t) => t.block.position[1]))).toBeCloseTo(TRIM.plinth.height, 6);
    expect(Math.max(...high.map(top))).toBeCloseTo(TRIM.damp.height, 6);
    // No more strips than without the plinth.
    expect(all.length).toBe(damp(of({ damp: { role: 'stone' } }) as Piece[]).length);
  });

  it('a raised floor has a plinth higher than the tide line: all of it is on the plinth', () => {
    const all = damp(house(WET, 1));
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(onPlinth)).toBe(true);
    expect(Math.max(...all.map(top))).toBeCloseTo(TRIM.damp.height - 1, 6);
  });

  it('either alone is as it was', () => {
    expect(dampStrips(null).map((q) => [q.y0, q.y1, q.on].map((v) => (typeof v === 'number' ? +v.toFixed(3) : v)))).toEqual([[-0.02, 0.42, 'wall'], [0.42, 0.48, 'wall'], [0.48, 0.54, 'wall'], [0.54, 0.6, 'wall']]);
    for (const of of [wall, house] as const) {
      const alone = (of({ plinth: LIME }) as Piece[]).map((t) => JSON.stringify(t));
      expect((of(WET) as Piece[]).filter((t) => t.kind === 'plinth').map((t) => JSON.stringify(t))).toEqual(alone);
    }
  });

  it("a plinth that has a shade of its own is wet over it", () => {
    const [low] = damp(wall({ damp: { role: 'stone' }, plinth: { ...LIME, shade: '#808080' } }) as Piece[]).filter(onPlinth);
    expect(low!.shade).toBe(shadeTint('#808080', TRIM.damp.shade));
  });

  it('no style of ours has a damp, so none of our maps changes', () => {
    const dir = new URL('../../../content/styles/', import.meta.url);
    const styles = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { building?: { trim?: BuildingTrimStyle } });
    expect(styles.length).toBeGreaterThan(5);
    expect(styles.filter((s) => s.building?.trim?.damp)).toEqual([]);
  });
});
