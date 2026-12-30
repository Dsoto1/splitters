/**
 * (DYERS-TOOLS D) The finish of the blocks and props selected: one material for the blocks, one tint for all of them, in
 * one undo step. What each has beside it stays: a tint keeps every block's own material, a material keeps every tint.
 * (The Paint tool sets both at once, the brush's.)
 *
 * - A block in the theme's paint has no material to tint: it is passed over, and `themed` counts it.
 * - A force field's tint is the colour of its glow (its own card): neither changes it.
 * - A prop takes a tint, never a material.
 */
import type { MapDocument, MapEntity } from '../map/schema.ts';
import type { EditCommand } from './commands.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;
type Prop = Extract<MapEntity, { kind: 'prop' }>;

export interface SelectionFinish {
  blocks: number;
  props: number;
  /** Blocks in the theme's own paint, which take no tint until they have a material. */
  themed: number;
  /** The material all the blocks share (null: the theme's floor paint, '@solids' its cover paint), or undefined: they differ, or there is none. */
  material: string | null | undefined;
  /** The tint all that can take one share (null: none), or undefined: they differ, or none can. */
  tint: string | null | undefined;
}

const materialOf = (b: Block): string | null => b.material ?? (b.paint === 'solids' ? '@solids' : null);
const same = <T>(all: readonly T[]): T | undefined => (all.length && all.every((v) => v === all[0]) ? all[0] : undefined);
function chosen(doc: MapDocument, ids: readonly string[]): { blocks: Block[]; props: Prop[] } {
  const of = new Set(ids);
  const all = doc.entities.filter((e) => of.has(e.id));
  return { blocks: all.filter((e): e is Block => e.kind === 'block' && !e.field), props: all.filter((e): e is Prop => e.kind === 'prop') };
}

/** What the things selected share, for the rows on their card. */
export function selectionFinish(doc: MapDocument, ids: readonly string[]): SelectionFinish {
  const { blocks, props } = chosen(doc, ids);
  const tinted = [...blocks.filter((b) => b.material), ...props];
  return { blocks: blocks.length, props: props.length, themed: blocks.filter((b) => !b.material).length, material: same(blocks.map(materialOf)), tint: same(tinted.map((e) => e.tint ?? null)) };
}

/** Give the blocks a material (as the block card's list names it: null and '@solids' are the theme's paints), or blocks and props a tint (null or white: none). Null: nothing would change. */
export function selectionFinishCommand(doc: MapDocument, ids: readonly string[], set: { material: string | null } | { tint: string | null }): EditCommand | null {
  const { blocks, props } = chosen(doc, ids);
  const change = (e: Block | Prop): MapEntity | null => {
    if ('material' in set) {
      if (e.kind !== 'block' || materialOf(e) === set.material) return null;
      return set.material === '@solids' ? { ...e, material: null, paint: 'solids' } : { ...e, material: set.material, paint: undefined };
    }
    const tint = set.tint?.toLowerCase() === '#ffffff' ? null : (set.tint?.toLowerCase() ?? null);
    return (e.kind === 'block' && !e.material) || (e.tint ?? null) === tint ? null : { ...e, tint };
  };
  const pairs = ('material' in set ? blocks : [...blocks, ...props]).flatMap((e) => {
    const after = change(e);
    return after ? [[e, after] as const] : [];
  });
  return pairs.length ? { kind: 'updateEntities', before: pairs.map((p) => p[0]), after: pairs.map((p) => p[1]) } : null;
}
