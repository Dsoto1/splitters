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
/** The plates of one style: the tilted pieces that run through the whole wall, from behind its face or, closing the stones' joints, a little before it. */
const plates = (style: ResolvedEdge) => edgeTrimBoxes(style, HALF, HEIGHT).filter((p) => p.v0 <= 0 && p.v1 > 0.1 && p.depth === undefined).map(under);

describe('the underside of an arch', () => {
  it('is known for every arched style', () => {
    expect(styles.length).toBeGreaterThanOrEqual(7);
    for (const s of styles) expect(plates(s).length, s).toBeGreaterThanOrEqual(9);
  });

  it.each(styles)('%s: covers every step of the wall over it, the one at the crown too', (style) => {
    const steps = edgeSegments(style, HALF, HEIGHT).filter(([, , y0, y1]) => y1 > y0 && y0 > 0);
    // How far behind the plates' faces each step's underside lies (at a joint the one of two plates that covers it better).
    let least = Infinity;
    for (const [u0, u1, y0] of steps) {
      for (let u = u0 + 0.0025; u < u1; u += 0.005) {
        const behind = plates(style).flatMap((p) => {
          const s = (u - p.u) / p.au;
          const y = p.y + s * p.ay;
          return Math.abs(s) <= p.reach && Math.abs(y0 - y) < 0.4 ? [(y0 - y) * p.au] : [];
        });
        if (behind.length) least = Math.min(least, Math.max(...behind));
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
      // (Stones of one arch turn a little from one to the next; a sharp turn: another arch of the same style begins here.)
      if (a.au * b.au + a.ay * b.ay < 0.5) continue;
      // The end of the one before, seen from this one: past its own end, and behind its face, inside its thickness.
      const du = a.u + a.reach * a.au - b.u;
      const dy = a.y + a.reach * a.ay - b.y;
      const along = du * b.au + dy * b.ay;
      joints++;
      const behind = -du * b.ay + dy * b.au;
      expect(along, `${style} joint ${i}`).toBeGreaterThan(-b.reach + 1e-4);
      expect(behind, `${style} joint ${i}`).toBeGreaterThan(1e-5);
      expect(behind, `${style} joint ${i}`).toBeLessThan(b.thick);
    }
    expect(joints).toBeGreaterThanOrEqual(8);
  });
});
