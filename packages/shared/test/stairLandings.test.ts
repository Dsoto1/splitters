// The halls' stair landings (content/setpieces/academy.json; STAIR-STRIP, 26 December 2026). A landing is a floor of
// terrazzo over a plastered ceiling, beside the hall's own floor, whose side is plaster from top to bottom. While the
// terrazzo was as thick as the plaster, its speckled side stood there as a dark band, half as long as the landing. Now
// it is a floor's edge, 10 cm, and the plaster under it is White Plaster on Stone, so that no shot comes through that
// the old one stopped.
import { describe, expect, it } from 'vitest';
import { builtInSetPieces, surfaceMaterial, type SetPiecePart } from '../src/index.ts';
import { penetrationLoss } from '../src/sim/gunplay.ts';

type Block = Extract<SetPiecePart, { kind: 'block' }>;
const top = (b: Block): number => b.position[1] + b.size[1];
const floors = [...builtInSetPieces().pieces.values()].flatMap((piece) =>
  piece.parts
    .map((part, i) => ({ part, name: `${piece.id} ${i}` }))
    .filter((x): x is { part: Block; name: string } => x.part.kind === 'block' && x.part.material === 'core.pbr_terrazzo' && /landing/i.test(x.part.name ?? ''))
    .flatMap(({ part, name }) => {
      const under = piece.parts.find((p): p is Block => p.kind === 'block' && /landing/i.test(p.name ?? '') && Math.abs(top(p) - part.position[1]) < 1e-6 && p.position[0] === part.position[0] && p.position[2] === part.position[2]);
      return under ? [{ name, floor: part, under }] : [];
    }));

describe("a hall's stair landing", () => {
  it('stands in eight pieces, twelve times', () => {
    expect(floors.map((f) => f.name.replace(/ \d+$/, '')).sort()).toEqual([
      'hall_centre', 'hall_centre', 'stair_down_bay', 'stair_end_bay', 'stair_end_bay_3', 'stair_end_bay_3', 'stair_end_bay_arched', 'stair_end_bay_bridge',
      'stair_end_bay_roof', 'stair_end_bay_roof', 'stair_end_bay_roof', 'stair_end_bay_tower',
    ].map((id) => `setpiece.${id}`));
  });

  it.each(floors)('$name shows a floor\'s edge over plaster, and stops what half a metre of terrazzo and plaster stopped', ({ floor, under }) => {
    expect(floor.size[1]).toBeLessThanOrEqual(0.1);
    expect(floor.size[1] + under.size[1]).toBeCloseTo(0.5, 6);
    expect(top(floor) % 4).toBeCloseTo(0, 6);
    const lost = [floor, under].reduce((n, b) => n + penetrationLoss(surfaceMaterial(b.material as string), b.size[1]), 0);
    expect(lost).toBeGreaterThanOrEqual(penetrationLoss('stone', 0.25) + penetrationLoss('drywall', 0.25));
  });
});
