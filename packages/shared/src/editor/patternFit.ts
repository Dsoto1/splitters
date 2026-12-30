/**
 * (DYERS-TOOLS F) Fit to its pattern: a block in a finish with a motif (a carved sun, a fret, a stepped band) moved and
 * resized a little, so that its edges lie between motifs and none is cut. The pattern itself lies in the map's own grid
 * (map/faces.ts flatOf) and stays there; nothing but the block changes, and only the block asked for.
 */
import { coreMaterials, type PatternId } from '../map/materials.ts';
import type { MapDocument, MapEntity } from '../map/schema.ts';
import type { EditCommand } from './commands.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;

const steps = (n: number, from = 0): number[] => Array.from({ length: n }, (_, i) => from + i / n);
/** Where a pattern can be cut without cutting a motif, as shares of its repeat: across, and up (client materials/patterns.ts draws them). */
const CUTS: Partial<Record<PatternId, { across: readonly number[]; up: readonly number[] }>> = {
  // Two panels each way: a mask, a sun or a serpent in each.
  relief: { across: steps(2), up: steps(2) },
  // Four hooks across, half a hook over; a plain course under each row of them.
  fret: { across: steps(4, 1 / 8), up: steps(2) },
  // Six columns of five signs over a register line.
  glyphs: { across: steps(6), up: [0, 0.26, 0.445, 0.63, 0.815] },
  glyphs_painted: { across: steps(6), up: [0, 0.26, 0.445, 0.63, 0.815] },
  stepped_band: { across: [0], up: [0] },
  fan_tile: { across: [0], up: [0] },
};

/** The cuts of a block's finish and the length of its repeat (m), or null: it has no motif to fit to. */
function motifOf(b: Pick<Block, 'material'>): { cuts: NonNullable<(typeof CUTS)[PatternId]>; repeat: number } | null {
  const def = b.material ? coreMaterials.get(b.material) : undefined;
  const cuts = def && CUTS[def.pattern];
  return def && cuts ? { cuts, repeat: def.scale } : null;
}
/** Whether a block has a motif to fit to (its card offers it): upright and solid stuff, no glass and no field. */
export const hasMotif = (b: Block): boolean => !b.pitch && !b.roll && !b.glass && !b.field && !b.doorways?.length && !!motifOf(b);

/** The two cuts that lie nearest a block's two edges and leave it nearest its own length (m): the least of what the edges and the length change by. */
function cutsNear(from: number, to: number, cuts: readonly number[], repeat: number): [number, number] {
  const near = (v: number) => [-1, 0, 1, 2].flatMap((k) => cuts.map((c) => (Math.floor(v / repeat) + k + c) * repeat));
  let best: [number, number] = [from, to];
  let least = Infinity;
  for (const lo of near(from)) for (const hi of near(to)) {
    const change = Math.abs(lo - from) + Math.abs(hi - to) + Math.abs(hi - lo - (to - from));
    if (hi > lo + 1e-6 && change < least - 1e-6) [best, least] = [[lo, hi], change];
  }
  return best;
}
const round3 = (v: number) => Math.round(v * 1000) / 1000 + 0;

/** The block fitted: its long side and its height to whole motifs, its thickness as it is. The same block when it fits already. */
export function fitToPattern(b: Block): Block {
  const motif = hasMotif(b) ? motifOf(b) : null;
  if (!motif) return b;
  const { cuts, repeat } = motif;
  const quarters = Math.round(b.yaw / (Math.PI / 2));
  const rest = b.yaw - quarters * (Math.PI / 2);
  // As its texture lies: quarter turns laid as a block built that way, the rest undone about its middle.
  const odd = quarters % 2 !== 0;
  const wide = odd ? [b.size[2], b.size[0]] : [b.size[0], b.size[2]];
  const axis = wide[0]! >= wide[1]! ? 0 : 1;
  const middle = axis === 0 ? b.position[0] : b.position[2];
  const [lo, hi] = cutsNear(middle - wide[axis]! / 2, middle + wide[axis]! / 2, cuts.across, repeat);
  const [foot, top] = cutsNear(b.position[1], b.position[1] + b.size[1], cuts.up, repeat);
  // (Turned by `rest`, moving along its own side moves its middle by the cosine of that in the pattern's axis.)
  const by = ((lo + hi) / 2 - middle) / Math.cos(rest);
  const [dx, dz] = axis === 0 ? [by * Math.cos(rest), -by * Math.sin(rest)] : [by * Math.sin(rest), by * Math.cos(rest)];
  const size: Block['size'] = [...b.size];
  size[(axis === 0) !== odd ? 0 : 2] = round3(hi - lo);
  size[1] = round3(top - foot);
  const position: Block['position'] = [round3(b.position[0] + dx), round3(foot), round3(b.position[2] + dz)];
  const same = [0, 1, 2].every((i) => Math.abs(position[i]! - b.position[i]!) < 2e-3 && Math.abs(size[i]! - b.size[i]!) < 2e-3);
  return same ? b : { ...b, position, size };
}

/** One undo step, or why not. */
export function fitToPatternCommand(doc: MapDocument, id: string): { command: EditCommand; block: Block } | { error: string } {
  const b = doc.entities.find((e): e is Block => e.id === id && e.kind === 'block');
  if (!b || !hasMotif(b)) return { error: 'Its material has no motif to fit to' };
  const block = fitToPattern(b);
  return block === b ? { error: 'It fits its pattern already' } : { command: { kind: 'updateEntities', before: [b], after: [block] }, block };
}

/**
 * What fitting did, in plain words: how far the block's middle moved (by the map's own sides, as MapMaker names them), the
 * size it has now, and why it moved.
 */
export function fitWords(before: Block, after: Block): string {
  const middle = (b: Block) => [b.position[0], b.position[1] + b.size[1] / 2, b.position[2]] as const;
  const [a, b] = [middle(before), middle(after)];
  const ways = ([[0, 'east', 'west'], [2, 'north', 'south'], [1, 'up', 'down']] as const).flatMap(([i, more, less]) => {
    const cm = Math.round((b[i] - a[i]) * 100);
    return cm ? [`${Math.abs(cm)} cm ${cm > 0 ? more : less}`] : [];
  });
  const moved = ways.length ? `moved ${ways.length > 1 ? `${ways.slice(0, -1).join(', ')} and ${ways.at(-1)}` : ways[0]}, now` : 'now';
  return `Fitted to its pattern: ${moved} ${after.size.map((v) => Math.round(v * 100) / 100).join(' × ')} m. The pattern is fixed to the map's grid; Undo puts it back`;
}
