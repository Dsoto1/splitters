/**
 * An arch in a wall that wears a front (content/tiles/edges.json: round arch, arched door, twin arches, arched window).
 * Its collision climbs along the curve in steps, and a front took every step for an opening of its own: a hood, a lintel
 * or a pair of jambs each, so the dressing went round the arch in stairs, inside a square frame (St. Jasper's, 2026-12-25;
 * the harbour's fronts boarded the doorway up). An arch is one opening: it wears one ring of stones on its own curve.
 * Looked at from the street: at each point of the front, which piece stands foremost there.
 *
 * And the two fronts whose own dressing lies as low as doors and windows (the half-timbered front's stone ground storey,
 * the Egyptian front's painted band): it went across them, so a half-timbered house had no door or window to be seen in
 * its ground storey, and the band hung into doorways and across the holes of broken walls. It goes where the wall goes.
 */
import { describe, expect, it } from 'vitest';
import { EDGE_SHAPES, FACADE_EDGE_STYLES } from '../src/content/edgeStyles.generated.ts';
import { FACADES, SIDES, boxCorners, buildMapDecor, buildMapGeometry, coplanarOverlaps, edgeSegments, visibleFaces, type EdgeStyle, type Facade, type MapDocument, type ResolvedEdge, type Side, type WorldBox } from '../src/index.ts';
import { doubled } from './drawnFaces.ts';
import { makeMap } from './helpers.ts';

const HALF = 4;
/**
 * The arches of a style: their curves, each a circle through its springing points and its crown, or two arcs that meet in a
 * point. `stones`: each stone's turn and the points round its middle `over` the curve; `wide`: half the opening's width at a
 * height, a little inside the curve.
 */
const curves = (style: EdgeStyle) =>
  (EDGE_SHAPES[style as keyof typeof EDGE_SHAPES]?.trim ?? []).flatMap((t) => {
    if (!('arch' in t)) return [];
    const { u: [u0, u1], y: [spring, crown], count } = t.arch;
    const mid = (u0 + u1) / 2;
    const [c, rise] = [(u1 - u0) / 2, crown - spring];
    if (t.arch.pointed) {
      const past = (rise * rise - c * c) / (2 * c);
      const r = c + past;
      const [top, n] = [Math.asin(past / r), count / 2];
      const step = (Math.PI / 2 - top) / n;
      const stones = [-1, 1].flatMap((side) => Array.from({ length: n }, (_, i) => ({ turn: side * (top + (i + 0.5) * step), at: (off: number, over: number) => [mid + side * ((r + over) * Math.sin(top + (i + 0.5 + off) * step) - past), spring + (r + over) * Math.cos(top + (i + 0.5 + off) * step)] as const })));
      return [{ pointed: true, spring, crown: crown - 0.05, mid, straight: (u1 - u0) / 2, stones, wide: (y: number) => Math.sqrt(Math.max(0, (r - 0.04) ** 2 - (y - spring) ** 2)) - past }];
    }
    const r = (c * c + rise * rise) / (2 * rise);
    const [centre, sweep] = [crown - r, Math.asin(c / r)];
    const step = (2 * sweep) / count;
    const stones = Array.from({ length: count }, (_, i) => ({ turn: -sweep + (i + 0.5) * step, at: (off: number, over: number) => [mid + (r + over) * Math.sin(-sweep + (i + 0.5 + off) * step), centre + (r + over) * Math.cos(-sweep + (i + 0.5 + off) * step)] as const }));
    return [{ pointed: false, spring, crown: crown - 0.04, mid, straight: (u1 - u0) / 2, stones, wide: (y: number) => Math.sqrt(Math.max(0, (r - 0.04) ** 2 - (y - centre) ** 2)) }];
  });
const STYLES = (FACADE_EDGE_STYLES as readonly EdgeStyle[]).filter((s) => curves(s).length);
const FRONTS = FACADES.filter((f) => f !== 'none');

const room = (facade: Facade, style: EdgeStyle, side: Side): MapDocument =>
  makeMap([{ id: 'hall', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, options: { facade, ceiling: 'roof' }, edges: { [`0,0,0:${side}`]: style } }], [[0, 0, 0]]);

/** One piece in front of a side's wall as the street sees it: its outline (u along the side, y up), how far out its face stands, how far it is turned in the wall's plane. */
interface Piece {
  outline: [number, number][];
  out: number;
  turn: number;
  box: WorldBox;
}
function pieces(boxes: readonly WorldBox[], side: Side): Piece[] {
  const along = side === 'N' || side === 'S';
  return boxes.flatMap((box) => {
    const at = boxCorners(box).map(([x, y, z]) => ({ u: along ? x : z, y, out: (side === 'N' ? z : side === 'S' ? -z : side === 'E' ? x : -x) - HALF }));
    const out = Math.max(...at.map((p) => p.out));
    if (out < 0.005) return [];
    // The four corners of its outer face, in order round it (corner i: bit 0 x, bit 1 y, bit 2 z).
    const far = side === 'N' ? 4 : side === 'E' ? 1 : 0;
    const face = (along ? [0, 1, 3, 2] : [0, 4, 6, 2]).map((i) => at[i | far]!);
    return [{ outline: face.map((p) => [p.u, p.y] as [number, number]), out, turn: (along ? box.roll : box.pitch) ?? 0, box }];
  });
}
/** Whether an outline (convex, corners in order) holds a point. */
function holds(outline: readonly [number, number][], u: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i]!, outline[(i + 1) % outline.length]!];
    const cross = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (u - a[0]);
    if (Math.abs(cross) < 1e-9) continue;
    if (sign && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}
const foremost = (all: readonly Piece[], u: number, y: number): Piece | undefined => all.filter((p) => holds(p.outline, u, y)).sort((a, b) => b.out - a.out)[0];
/** Whether a piece is (part of) one that stands before a plain wall of the same front too: its plinth, a buttress, a cornice. */
const ofTheFront = (p: Piece, plain: readonly Piece[]): boolean =>
  !p.turn && plain.some((q) => !q.turn && Math.abs(q.out - p.out) < 1e-6 && [0, 1].every((k) => Math.min(...p.outline.map((c) => c[k]!)) > Math.min(...q.outline.map((c) => c[k]!)) - 1e-6 && Math.max(...p.outline.map((c) => c[k]!)) < Math.max(...q.outline.map((c) => c[k]!)) + 1e-6));
/** Drawn faces in one plane on a house of two storeys, its sides in these styles in turn. */
function inOnePlane(facade: Facade, styles: readonly EdgeStyle[]): string[] {
  const hall = (z: number) => ({ id: `hall${z}`, tile: 'core.room', x: 0, y: 0, z, rotation: 0 as const, options: { facade, ceiling: 'roof' as const }, edges: Object.fromEntries(SIDES.map((side, i) => [`0,0,0:${side}`, styles[(i + z) % styles.length]!])) });
  const map = makeMap([hall(0), hall(1)], [[0, 0, 0]]);
  const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
  const faces = visibleFaces(boxes);
  return [...coplanarOverlaps(boxes, { faces }), ...doubled(boxes, faces)].map((o) => `${o.area.toFixed(4)} m2: ${[boxes[o.a]!, boxes[o.b]!].map((b) => `${b.kind} ${b.surface?.material ?? ''} ${[...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ')} ${b.roll ?? b.pitch ?? 0}`).join(' | ')}`);
}
const name = (p: Piece) => `${p.box.surface?.material ?? p.box.kind} ${p.outline.map((c) => c.map((v) => v.toFixed(2)).join('/')).join(' ')}`;

describe('an arch on a dressed front', () => {
  it('knows the arched styles a front dresses', () => {
    expect([...STYLES].sort()).toEqual(['arch_round', 'arch_twin', 'door_arched', 'door_gothic', 'door_round', 'window_arched']);
  });

  describe.each(STYLES)('%s', (style) => {
    it.each(FRONTS)('%s: one ring of stones on the curve from springing to springing, no hood a step', (facade) => {
      for (const side of SIDES) {
        const [all, plain] = [pieces(buildMapDecor(room(facade, style, side)), side), pieces(buildMapDecor(room(facade, 'wall', side)), side)];
        const wrong = new Set<string>();
        for (const a of curves(style)) {
          // Round the middle of each stone's place, from just over the curve to past the farthest corner of the wall's
          // steps (14 cm), that stone is foremost, or a piece of the front itself that stands before it (a buttress, a cornice).
          for (const stone of a.stones) for (const off of [-0.35, 0, 0.35]) for (const over of [0.01, 0.05, 0.09, 0.14]) {
            const [u, y] = stone.at(off, over);
            const p = foremost(all, u, y);
            // (A pointed arch's keystone stands upright over its point, before the two stones that meet there.)
            const key = a.pointed && p && !p.turn && p.outline.every(([x, h]) => Math.abs(x - a.mid) < 0.2 && h > a.crown);
            if (!p || (!key && Math.abs(p.turn + stone.turn) > 0.01 && !ofTheFront(p, plain))) wrong.add(`${side}, ${u.toFixed(2)}/${y.toFixed(2)}: ${p ? name(p) : 'nothing'}`);
          }
        }
        expect([...wrong], `${facade} ${style}`).toEqual([]);
      }
    });

    it.each(FRONTS)('%s: nothing of the dressing stands in the opening', (facade) => {
      for (const side of SIDES) {
        // (A lattice screen fills a desert front's window. The temple's base and frieze run across every doorway, straight ones too, and collide: not the dressing's to break.)
        const plain = facade === 'temple' ? pieces(buildMapDecor(room(facade, 'wall', side)), side) : [];
        const all = pieces(buildMapDecor(room(facade, style, side)), side).filter((p) => p.box.surface?.material !== 'core.mashrabiya' && !ofTheFront(p, plain));
        const wrong = new Set<string>();
        const opening = EDGE_SHAPES[style as keyof typeof EDGE_SHAPES]!.openings!;
        curves(style).forEach((a, i) => {
          // (The stones are straight, so their middles lie up to 3 cm under the curve.)
          for (let y = opening[i]![2] + 0.04; y < a.crown; y += 0.07) {
            const wide = y <= a.spring ? a.straight - 0.04 : a.wide(y);
            for (let u = -wide; u <= wide; u += 0.05) {
              const p = foremost(all, a.mid + u, y);
              if (p) wrong.add(`${side}: ${name(p)}`);
            }
          }
        });
        expect([...wrong], `${facade} ${style}`).toEqual([]);
      }
    });
  });

  it.each(FRONTS)('%s: no two drawn faces lie in one plane', (facade) => {
    expect(inOnePlane(facade, STYLES)).toEqual([]);
  });

  it('nothing of the ring collides: before the wall stands only what stands there without an arch', () => {
    const solid = (facade: Facade, style: EdgeStyle, side: Side) => pieces(buildMapGeometry(room(facade, style, side)).filter((b) => b.kind !== 'barrier'), side);
    for (const facade of FRONTS) for (const side of SIDES) {
      const plain = solid(facade, 'wall', side);
      for (const style of STYLES) expect(solid(facade, style, side).filter((p) => !ofTheFront(p, plain)).map(name), `${facade} ${style} ${side}`).toEqual([]);
    }
  });
});

describe.each([
  ['timber_frame', 'core.pbr_castle_stone', 0, 4],
  ['egyptian', 'core.hieroglyphs_painted', 2.5, 3.55],
] as const)('%s: dressing as low as doors and windows', (facade, material, from, to) => {
  const straight = (FACADE_EDGE_STYLES as readonly EdgeStyle[]).filter((s) => !STYLES.includes(s));

  it.each(FACADE_EDGE_STYLES as readonly EdgeStyle[])('%s: it stands where the wall stands, and before no opening', (style) => {
    const wall = edgeSegments(style as ResolvedEdge, HALF, 4).filter((s) => s[4] >= 0.3);
    for (const side of SIDES) {
      const dressing = pieces(buildMapDecor(room(facade, style, side)), side).filter((p) => p.box.surface?.material === material);
      const wrong: string[] = [];
      // (Off the round numbers, where the pieces' own edges lie. A wall that stops short of the storey carries no band.)
      if (from === 0 || wall.some((s) => s[3] >= 4)) for (let y = from + 0.013; y < to; y += 0.06) for (let u = -HALF + 0.017; u < HALF; u += 0.06) {
        const [stands, dressed] = [wall.some(([u0, u1, y0, y1]) => u > u0 && u < u1 && y > y0 && y < y1), dressing.some((p) => holds(p.outline, u, y))];
        if (stands !== dressed) wrong.push(`${side} ${u.toFixed(2)}/${y.toFixed(2)}: ${dressed ? 'dressing before the opening' : 'bare wall'}`);
      }
      expect(wrong.slice(0, 5), `${facade} ${style}: ${wrong.length} points`).toEqual([]);
    }
  });

  it.each(straight)('%s: no two drawn faces lie in one plane', (style) => {
    expect(inOnePlane(facade, [style])).toEqual([]);
  });
});
