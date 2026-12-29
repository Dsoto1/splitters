// The Round Corner Turret (setpiece.corner_turret_round) is round from blocks that run right through it, each showing at
// both ends. This measures the outline, so that fewer blocks never mean another shape.
import { describe, expect, it } from 'vitest';
import { builtInSetPieces, setPieceParts } from '../src/index.ts';

const PIECE = 'setpiece.corner_turret_round';
const library = builtInSetPieces();
const blocks = (options: Record<string, string>) =>
  setPieceParts({ id: 'p', piece: PIECE, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options } }, library.pieces.get(PIECE)!, 'core.castle', library).entities.flatMap((e) => (e.kind === 'block' ? [e] : []));
/** How far it reaches from its middle, 2.25 m east and south of the cell's, towards deg (0 north, 90 east), y m up. */
const reach = (list: ReturnType<typeof blocks>, deg: number, y: number) =>
  Math.max(
    ...list.filter((b) => y > b.position[1] && y < b.position[1] + b.size[1]).map((b) => {
      expect(b.position[0]).toBeCloseTo(2.25, 5);
      expect(b.position[2]).toBeCloseTo(-2.25, 5);
      const a = (deg * Math.PI) / 180 - (b.yaw ?? 0);
      return Math.min(b.size[0] / 2 / Math.max(1e-9, Math.abs(Math.sin(a))), b.size[2] / 2 / Math.max(1e-9, Math.abs(Math.cos(a))));
    }),
  );
const FACES = Array.from({ length: 12 }, (_, i) => 15 + i * 30);

describe('the Round Corner Turret', () => {
  it('has twelve faces 1.5 m out with no dent between them and a cornice 1.65 m out, from 13 blocks and its top', () => {
    const list = blocks({ top: 'slate' });
    expect(list).toHaveLength(13);
    expect(blocks({})).toHaveLength(19);
    for (const [y, r] of [[0.1, 1.5], [7, 1.5], [13.8, 1.5], [14.1, 1.65]] as const) {
      for (const deg of FACES) {
        expect(reach(list, deg, y), 'the face at ' + deg + ' degrees, ' + y + ' m up').toBeCloseTo(r, 3);
        expect(reach(list, deg + 15, y), 'the edge at ' + (deg + 15) + ' degrees, ' + y + ' m up').toBeCloseTo(r / Math.cos(Math.PI / 12), 3);
      }
    }
  });

  it('shows its slit windows, 2 cm proud: one a storey at both ends of the diagonal (the outer front corner at either end of a hall), or six a storey on every other face, each storey a face on', () => {
    const plain = blocks({});
    const [corner, all] = [blocks({ slits: 'yes' }), blocks({ slits: 'all' })];
    expect(corner).toHaveLength(plain.length + 3);
    expect(all).toHaveLength(plain.length + 9);
    [3, 7, 11].forEach((y, storey) => {
      for (const deg of FACES) {
        const at = deg + ' degrees, ' + y + ' m up';
        expect(reach(corner, deg, y) - reach(plain, deg, y), at).toBeCloseTo(deg === 45 || deg === 225 ? 0.02 : 0, 3);
        expect(reach(all, deg, y) - reach(plain, deg, y), at).toBeCloseTo(((deg - 45) / 30 + storey) % 2 === 0 ? 0.02 : 0, 3);
      }
    });
  });

  it('keeps every part at its number, by which maps hide and paint them: shaft from 0, cornice from 12, the cap 24, the merlons 25 to 30, the cones 31 and 32', () => {
    const names = library.pieces.get(PIECE)!.parts.map((p) => (p.kind === 'block' ? p.name : p.kind));
    expect(names).toHaveLength(33);
    expect(names.slice(0, 6)).toEqual(Array(6).fill('Shaft'));
    expect(names.slice(12, 18)).toEqual(Array(6).fill('Cornice'));
    expect(names.slice(24)).toEqual(['Cap', ...Array(6).fill('Merlon'), 'prop', 'prop']);
  });
});
