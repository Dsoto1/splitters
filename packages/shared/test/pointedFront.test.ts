import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The Pointed Doorway Front's arcs (docs/map-briefs/st_johns/scripts/tiles-door-front.py): struck from points past the middle, over the springing. */
const PAST = 0.7718, SPRING = 1.5;
type Solid = { box: number[]; roll?: number };
const tile = (JSON.parse(readFileSync(new URL('../../../content/tiles/core.json', import.meta.url), 'utf8')) as { tiles: { id: string; solids: Solid[] }[] }).tiles.find((t) => t.id === 'core.door_front_pointed')!;

/** Every stone of a ring: how far its inner edge lies from the arc's centre, where along the arc it stands, and its face. */
const stones = tile.solids.filter((s) => s.roll).map((s) => {
  const [x0, y0, z0, x1, y1] = s.box as [number, number, number, number, number];
  const u = (x0 + x1) / 2, y = (y0 + y1) / 2 - SPRING;
  // (The stones by the tip reach over the middle: the arc they belong to is the one they are turned along.)
  const arcs = [1, -1].map((side) => ({ side, r: Math.hypot(side * u + PAST, y), at: Math.atan2(y, side * u + PAST) }));
  const off = (a: (typeof arcs)[number]) => Math.min(Math.abs(s.roll! - a.side * a.at), Math.abs(s.roll! - a.side * (a.at - Math.PI / 2)));
  const arc = off(arcs[0]!) < off(arcs[1]!) ? arcs[0]! : arcs[1]!;
  const across = arc.at <= Math.PI / 4 ? x1 - x0 : y1 - y0;
  return { side: arc.side, at: arc.at, edge: arc.r - across / 2, band: across, face: z0, off: off(arc) };
});

describe('the joints between an arch\'s stones', () => {
  it('are shallow and closed at both edges of the arch: open there, each showed as a notch (St. Jasper\'s, the great chapel\'s rear door by night)', () => {
    expect(Math.max(...stones.map((s) => s.off))).toBeLessThan(0.002);
    // Two orders of stones (0.22 and 0.27 m wide), each before a narrower ring that is its joints' ground.
    for (const [band, count] of [[0.22, 16], [0.27, 18]] as const) {
      const ring = stones.filter((s) => Math.abs(s.band - band) < 0.0015 && Math.abs(s.edge - (band < 0.25 ? 1.92 : 2.14)) < 0.02);
      const behind = stones.filter((s) => s.band < band - 0.005 && Math.abs(s.edge - (band < 0.25 ? 1.92 : 2.14)) < 0.05);
      expect(ring).toHaveLength(count);
      expect(behind).toHaveLength(count + 2);
      const edge = Math.min(...ring.map((s) => s.edge)), face = Math.min(...ring.map((s) => s.face));
      for (const g of behind) {
        expect(g.edge - edge, 'the ground reaches the edge').toBeLessThan(0.006);
        expect(g.edge - edge, 'and stays behind it').toBeGreaterThan(0);
        expect(edge + band - (g.edge + g.band), 'on the outer side as well').toBeGreaterThan(0.005);
        expect(edge + band - (g.edge + g.band), 'on the outer side as well').toBeLessThan(0.01);
        expect(g.face - face, 'no deeper than this').toBeLessThan(0.026);
      }
      expect(behind.filter((g) => g.face - face > 0.0155).length, 'only the one behind the keystone lies back').toBeLessThanOrEqual(1);
    }
  });
});
