/**
 * What a step list changed in a map (packages/shared/test/mapActions.test.ts, tools/maps/step-fixtures.ts): the set
 * pieces, things and tiles added and removed (compared without their ids, numbers to the centimetre, keys sorted), the
 * ground cells whose height changed, and the other top-level fields that changed. Two runs of a list made the same map
 * when their changes are the same.
 */
import type { MapDocument } from '../src/index.ts';

const norm = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])])) : typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v;
const key = (o: { id?: string }): string => {
  const { id: _id, ...rest } = o;
  void _id;
  return JSON.stringify(norm(rest));
};

/** The members of `b` not in `a` (as multisets), sorted. */
function added<T extends { id?: string }>(a: readonly T[], b: readonly T[]): string[] {
  const left = new Map<string, number>();
  for (const x of a) left.set(key(x), (left.get(key(x)) ?? 0) + 1);
  const out: string[] = [];
  for (const x of b) {
    const k = key(x);
    const n = left.get(k) ?? 0;
    if (n > 0) left.set(k, n - 1);
    else out.push(k);
  }
  return out.sort();
}

export interface StepChanges {
  setPieces: { added: string[]; removed: string[] };
  entities: { added: string[]; removed: string[] };
  tiles: { added: string[]; removed: string[] };
  /** [cell index, height in cm] of every ground cell whose height changed. */
  terrain: [number, number][];
  /** Other top-level fields that changed, with their value after. */
  fields: Record<string, unknown>;
}

const SKIP = new Set(['metadata', 'setPieces', 'entities', 'classicStructure', 'terrain', 'setPieceDefs']);

export function stepChanges(before: MapDocument, after: MapDocument): StepChanges {
  const hb = before.terrain?.heights ?? [];
  const ha = after.terrain?.heights ?? [];
  const terrain: [number, number][] = [];
  for (let i = 0; i < ha.length; i++) if (ha[i] !== hb[i]) terrain.push([i, ha[i]!]);
  const fields: Record<string, unknown> = {};
  const a = after as unknown as Record<string, unknown>;
  const b = before as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!SKIP.has(k) && JSON.stringify(norm(a[k])) !== JSON.stringify(norm(b[k]))) fields[k] = a[k] ?? null;
  return {
    setPieces: { added: added(before.setPieces ?? [], after.setPieces ?? []), removed: added(after.setPieces ?? [], before.setPieces ?? []) },
    entities: { added: added(before.entities, after.entities), removed: added(after.entities, before.entities) },
    tiles: { added: added(before.classicStructure.tiles, after.classicStructure.tiles), removed: added(after.classicStructure.tiles, before.classicStructure.tiles) },
    terrain,
    fields,
  };
}
