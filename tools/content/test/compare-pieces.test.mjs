// The comparison an old piece's swap asks for (tools/content/compare-pieces.mts): that it measures what the game does, and flags what its limits say.
import { describe, expect, it } from 'vitest';
import { LIMITS, comparePieces, flagsOf, readPiece, replacedPairs, tableOf } from '../compare-pieces.mts';

const row = (over = {}) => ({
  from: 'prop.a', to: 'kit.b', variant: 0, scale: 1, size: [[1, 1, 1], [1, 1, 1]], boxes: [1, 1], tris: [12, 12], mat: ['wood', 'wood'], lattice: [false, false],
  body: { was: 1, now: 1, freed: 0, taken: 0, topCells: 0, topMax: 0 },
  nav: { lost: 0, gain: 0 },
  sight: { lost: 0, gain: 0 },
  shot: { lost: 0, gain: 0, worst: 0, worstDir: 0, gaps: 0, areaWas: 1, areaNow: 1 },
  stop: [400, 1200, 3000].map((round) => ({ round, was: 1, now: 1 })),
  ...over,
});
const over = (fields) => flagsOf(row(fields)).map((f) => f.short);
const shot = (fields) => ({ shot: { ...row().shot, ...fields } });
const rifle = (was, now) => ({ stop: [{ round: 400, was: 1, now: 9 }, { round: 1200, was, now }, { round: 3000, was: 1, now: 9 }] });

describe('comparing an old piece with the one that takes its place', () => {
  it('flags what is over a limit, and nothing at the limit itself', () => {
    expect(LIMITS).toEqual({ ground: 0.1, shotsLost: 10, shotsLostWorst: 25, gaps: 0, rifle: 15 });
    expect(over({})).toEqual([]);
    expect(over({ body: { ...row().body, freed: 0.1, taken: 0.1 }, nav: { lost: 0.08, gain: 0.08 }, ...shot({ lost: 10, worst: 25 }), ...rifle(1, 1.15) })).toEqual([]);
    expect(over({ body: { ...row().body, freed: 0.103 } })).toEqual(['ground']);
    expect(over({ body: { ...row().body, taken: 0.103 } })).toEqual(['ground']);
    expect(over({ nav: { lost: 0, gain: 0.12 } })).toEqual(["bots' ground"]);
    expect(over(shot({ lost: 10.1 }))).toEqual(['shots']);
    expect(over(shot({ worst: 25.1 }))).toEqual(['worst side']);
    expect(over(shot({ gaps: 0.002 }))).toEqual(['gap']);
    // A rifle's round, stopped on less of it or on more; the other rounds are in the table only, and a square of 10 cm is rounding.
    expect(over(rifle(1, 0.84))).toEqual(['rifle']);
    expect(over(rifle(1, 1.16))).toEqual(['rifle']);
    expect(over(rifle(0, 0.07))).toEqual(['rifle']);
    expect(over(rifle(0.01, 0))).toEqual([]);
    expect(over({ mat: ['concrete', 'wood'] })).toEqual(['material']);
    // More shots struck, or a piece nothing collides with: no limit.
    expect(over(shot({ gain: 80 }))).toEqual([]);
    expect(flagsOf({ ...row({ mat: ['concrete', 'wood'] }), none: true, body: undefined, nav: undefined, sight: undefined, shot: undefined, stop: undefined })).toEqual([]);
  });

  it('reads a piece as it is written, with its variant and scale', () => {
    expect(readPiece('prop.bench')).toEqual({ id: 'prop.bench' });
    expect(readPiece('kit.table.dining#1')).toEqual({ id: 'kit.table.dining', variant: 1 });
    expect(readPiece('kit.table.dining#1@0.9')).toEqual({ id: 'kit.table.dining', variant: 1, scale: 0.9 });
    expect(() => readPiece('kit.table.dining 1')).toThrow('is no piece');
  });

  it('measures by the match\'s own physics: a piece against itself, the bench that became ours, a rock of the environment', async () => {
    const same = await comparePieces({ from: readPiece('kit.crate.wood'), to: readPiece('kit.crate.wood') });
    expect(flagsOf(same)).toEqual([]);
    expect(same).toMatchObject({ body: { freed: 0, taken: 0, topCells: 0 }, nav: { lost: 0, gain: 0 }, sight: { lost: 0, gain: 0 }, shot: { lost: 0, gain: 0, worst: 0, gaps: 0 } });
    expect(same.body.was).toBeGreaterThan(1.4);
    expect(same.shot.areaWas).toBeGreaterThan(0.3);

    // As the page has it (docs/coordination/2026-12-23-replaced-pieces.md): legs and slats of its own, and wood where the old one counted as concrete.
    // (Its legs taper since it was drawn again, KIT-REFRESH: beside a foot, 6 to 10 cm over the floor and seen slantwise, there is an opening just over 12 cm across.)
    const bench = await comparePieces({ from: readPiece('prop.bench'), to: readPiece('kit.seat.bench') });
    expect(bench).toMatchObject({ mat: ['concrete', 'wood'], shot: { lost: 33.7, gain: 7.3, worst: 50, gaps: 0.003 } });
    expect(flagsOf(bench).map((f) => f.short)).toEqual(['shots', 'worst side', 'gap', 'rifle', 'material']);
    expect(tableOf([bench]).split('\n')[2]).toBe('| bench | `kit.seat.bench` | 2 → 2 | 1.73 | −0.04 +0 | same | −0 +0.2 | −33.7 +7.3 | 50 | under 0.01 | concrete → **wood** | 0.3 → 0.04 | 0.14 → 0.01 | 0.09 → 0.01 | shots, worst side, gap, rifle, material |');

    // An old rock is two tiers of boxes to the game, one of ours a shape of its own: both are measured as they play.
    const rock = await comparePieces({ from: readPiece('prop.rock_medium'), to: readPiece('env.rock.boulder_round@0.8') });
    expect(rock.boxes[0]).toBe(2);
    expect(rock.boxes[1]).toBeGreaterThan(0);
    for (const side of [rock.body.was, rock.body.now, rock.shot.areaWas, rock.shot.areaNow, rock.stop[1].was, rock.stop[1].now]) expect(side).toBeGreaterThan(0);
  }, 60000);

  it('knows the pieces of the two old packs that ours takes the place of', () => {
    const pairs = replacedPairs();
    expect(pairs.length).toBeGreaterThan(0);
    expect(pairs).toContainEqual({ from: { id: 'prop.bench' }, to: { id: 'kit.seat.bench', variant: 0, scale: 1 } });
  });
});
