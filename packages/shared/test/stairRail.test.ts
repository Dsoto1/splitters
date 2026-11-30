// St. Jasper's step 15 (owner, 2026-11-28): the Stairwell tiles' details. "Railings like we use elsewhere" along the
// flights' open sides (black metal in the tile's Metal paint: posts and two rails collide, thin, so shots pass between
// them, and they never block sight; the bars are drawn only), "a simple cubed pillar that runs from end of stairs up
// to the other stairs" under the open-under Stairwell's raised steps, and "a wood log detail on the underside" where
// the stair is cut out of the floor above.
import { describe, expect, it } from 'vitest';
import { buildMapDecor, buildMapGeometry, coreCatalog, type LocalBox, type MapDocument, type Rotation } from '../src/index.ts';
import { makeMap } from './helpers.ts';

type Tile = MapDocument['classicStructure']['tiles'][number];
const t = (id: string, tile: string, rotation: Rotation = 0): Tile => ({ id, tile, x: 0, y: 0, z: 0, rotation });
const solids = (id: string): readonly LocalBox[] => coreCatalog.get(id)!.solids ?? [];
const metal = (b: LocalBox) => b.paint === 'metal';

describe("the Stairwell's details (St. Jasper's step 15)", () => {
  for (const id of ['core.stairwell', 'core.stairwell_open_under', 'core.stairwell_basement']) {
    it(`${id}: a railing on the upper flight's open side, collision only posts and rails, and a beam under the opening`, () => {
      const rail = solids(id).filter(metal);
      const collide = rail.filter((b) => b.kind !== 'trim');
      const bars = rail.filter((b) => b.kind === 'trim');
      const railings = id === 'core.stairwell_open_under' ? 2 : 1;
      // Each railing: two posts, a handrail and a low rail collide (lattice: never in the way of sight).
      expect(collide.length).toBe(4 * railings);
      expect(collide.every((b) => b.lattice)).toBe(true);
      expect(bars.length).toBeGreaterThan(10 * railings);
      // The upper flight's: over its open side (z 0 to 0.08), from its second step (x 1.25) to the landing (x -1.9).
      const upper = collide.filter((b) => b.min[2] >= 0 && b.max[2] <= 0.1);
      const posts = upper.filter((b) => !b.roll).map((b) => (b.min[0] + b.max[0]) / 2).sort((a, b) => a - b);
      expect(posts[0]).toBeCloseTo(-1.9, 6);
      expect(posts[1]).toBeCloseTo(1.25, 6);
      // The handrail and the low rail stand 0.6 m apart: a shot at chest height passes between them, through the bars.
      const rails = upper.filter((b) => b.roll);
      expect(rails.length).toBe(2);
      const ys = rails.map((b) => (b.min[1] + b.max[1]) / 2).sort((a, b) => a - b);
      expect(ys[1]! - ys[0]!).toBeGreaterThan(0.6);
      expect(rails[0]!.roll).toBeCloseTo(-Math.atan(0.25 / 0.45), 6);
      // The oak beam under the upper floor's edge, wall to wall.
      const beam = solids(id).find((b) => b.surface?.material === 'core.oak_beam');
      expect(beam?.min).toEqual([-2.15, 3.25, -3.5]);
      expect(beam?.max).toEqual([-1.9, 3.5, 3.5]);
    });
  }

  it('the open-under Stairwell: a pillar from the floor to the raised steps at the first flight\'s foot', () => {
    const pillar = solids('core.stairwell_open_under').find((b) => b.min[1] === 0 && b.max[1] === 2.75 && !b.step);
    expect(pillar).toBeDefined();
    expect(pillar!.max[0] - pillar!.min[0]).toBeCloseTo(0.35);
    expect(pillar!.max[2] - pillar!.min[2]).toBeCloseTo(0.35);
    // The plain one has none: its upper flight is solid to the floor.
    expect(solids('core.stairwell').some((b) => b.min[1] === 0 && b.max[1] === 2.75 && !b.step)).toBe(false);
  });

  it('builds into a map in every turn: the rails in the Metal paint, the bars drawn only', () => {
    for (const r of [0, 1, 2, 3] as Rotation[]) {
      const map = makeMap([t('s', 'core.stairwell_open_under', r)]);
      const geometry = buildMapGeometry(map).filter((b) => b.sourceId === 's');
      expect(geometry.filter((b) => b.paint === 'metal' && b.lattice).length, `turn ${r}`).toBe(8);
      expect(buildMapDecor(map).filter((b) => b.paint === 'metal').length, `turn ${r}`).toBeGreaterThan(20);
    }
  });
});
