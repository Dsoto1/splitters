/**
 * The underside of every arched wall style (content/tiles/edges.json): stone plates along the curve, through the wall's
 * thickness, drawn only (map/edgeShapes.ts). They cover the wall's own steps over them: the one at the crown lay in one
 * plane with the keystone, so the wall showed through it, and corners of others stuck out of the stone by up to 2 cm
 * (St. Jasper's, 2026-12-24). And they overlap at their joints: where they only touched, the wall showed as a hairline.
 */
import { describe, expect, it } from 'vitest';
import { EDGE_SHAPES } from '../src/content/edgeStyles.generated.ts';
import { edgeSegments, edgeTrimBoxes, type ResolvedEdge, type SideTrim } from '../src/map/edgeShapes.ts';

const HALF = 4;
const HEIGHT = 8;
const styles = Object.entries(EDGE_SHAPES).filter(([, s]) => s?.trim?.some((t) => 'arch' in t)).map(([id]) => id as ResolvedEdge);

/** A plate's middle on its lower face, the way along it, how far it reaches each way, and how thick it is. */
const under = (p: SideTrim) => {
  const t = p.tilt ?? 0;
  const thick = p.y1 - p.y0;
  return { u: (p.u0 + p.u1) / 2 + (Math.sin(t) * thick) / 2, y: (p.y0 + p.y1) / 2 - (Math.cos(t) * thick) / 2, au: Math.cos(t), ay: Math.sin(t), reach: (p.u1 - p.u0) / 2, thick };
};
/** The plates of one style: the pieces that run through the whole wall (v from its face) and stand off no face. */
const plates = (style: ResolvedEdge) => edgeTrimBoxes(style, HALF, HEIGHT).filter((p) => p.v0 === 0 && p.depth === undefined && Math.abs(p.y1 - p.y0 - 0.2) < 1e-9).map(under);

describe('the underside of an arch', () => {
  it('is known for every arched style', () => {
    expect(styles.length).toBeGreaterThanOrEqual(7);
    for (const s of styles) expect(plates(s).length, s).toBeGreaterThanOrEqual(9);
  });

  it.each(styles)('%s: covers every step of the wall over it, the one at the crown too', (style) => {
    const steps = edgeSegments(style, HALF, HEIGHT).filter(([, , y0, y1]) => y1 > y0 && y0 > 0);
    let least = Infinity;
    for (const p of plates(style)) {
      for (let s = -p.reach; s <= p.reach; s += 0.005) {
        const u = p.u + s * p.au;
        const y = p.y + s * p.ay;
        // A step that starts within the plate's own reach of heights: how far behind the plate's face its underside lies.
        for (const [u0, u1, y0] of steps) if (u > u0 && u < u1 && Math.abs(y0 - y) < 0.4) least = Math.min(least, (y0 - y) * p.au);
      }
    }
    expect(least).toBeGreaterThan(0.002);
    expect(least).toBeLessThan(0.05);
  });

  it.each(styles)('%s: its plates overlap at every joint', (style) => {
    const all = plates(style);
    let joints = 0;
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]!;
      const b = all[i]!;
      // The end of the one before, seen from this one: past its own end, and behind its face, inside its thickness.
      const du = a.u + a.reach * a.au - b.u;
      const dy = a.y + a.reach * a.ay - b.y;
      const along = du * b.au + dy * b.ay;
      if (Math.abs(along + b.reach) > 0.05) continue; // another arch of the same style begins here
      joints++;
      const behind = -du * b.ay + dy * b.au;
      expect(along, `${style} joint ${i}`).toBeGreaterThan(-b.reach + 1e-4);
      expect(behind, `${style} joint ${i}`).toBeGreaterThan(1e-5);
      expect(behind, `${style} joint ${i}`).toBeLessThan(b.thick);
    }
    expect(joints).toBeGreaterThanOrEqual(8);
  });
});
