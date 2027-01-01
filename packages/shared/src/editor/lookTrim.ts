/**
 * (STYLE-TRIM F2b, docs/design/art/2026-12-29-style-trim/FORMAT.md) The trim a style of your own gives, as MapMaker's Trim…
 * sets it: the patterned band, the damp base and the cornice. What else it holds ("Save as my style…" keeps all that was
 * worn: ledges, sills, skirting…) stays as it is, or is taken out there: a plinth, say, which a damp base wets as well.
 */
import { SetPieceLookDef, type MapDocument } from '../map/schema.ts';
import { TRIM, type BuildingTrimStyle, type TrimKind, type TrimLook } from './buildingTrim.ts';
import type { EditCommand } from './commands.ts';

/** The kinds Trim… sets. */
export const OWN_TRIM_KINDS = ['frieze', 'damp', 'cornice'] as const;
export type OwnTrimKind = (typeof OWN_TRIM_KINDS)[number];
export const TRIM_LABELS: Readonly<Record<TrimKind, string>> = { frieze: 'Patterned band', damp: 'Damp base', cornice: 'Cornice', course: 'Ledges between storeys', plinth: 'Plinth', skirting: 'Skirting', sills: 'Window sills', lintels: 'Lintels', pilasters: 'Pilasters', salt: 'Salt line' };
/** How dark the damp is: the colour multiplied onto the wall's own (it only darkens). `medium` is a building's own. */
export const DAMP_SHADES = { light: '#dfe2e8', medium: TRIM.damp.shade, strong: '#a4aab8' } as const;
export type DampShade = keyof typeof DAMP_SHADES;
/** Which of them a look's damp is; `own`: another, kept as it is; null: none. */
export function dampShadeOf(look: SetPieceLookDef): DampShade | 'own' | null {
  const damp = look.building?.trim?.damp;
  if (!damp) return null;
  const shade = damp.shade ?? DAMP_SHADES.medium;
  return 'role' in damp && damp.role === 'stone' ? ((Object.keys(DAMP_SHADES) as DampShade[]).find((k) => DAMP_SHADES[k] === shade) ?? 'own') : 'own';
}
/** The damp of the wall itself (its style's stone), this dark. */
export const dampLook = (shade: DampShade): TrimLook => (shade === 'medium' ? { role: 'stone' } : { role: 'stone', shade: DAMP_SHADES[shade] });

/** The look with these kinds set, or taken out (null; `drop`: others of its kinds taken out too); one that gives no trim at all says nothing of it (older builds go on reading it). */
export function withLookTrim(look: SetPieceLookDef, change: Partial<Record<OwnTrimKind, TrimLook | null>>, drop: readonly TrimKind[] = []): SetPieceLookDef {
  const trim: BuildingTrimStyle = { ...look.building?.trim };
  for (const k of OWN_TRIM_KINDS) {
    const v = change[k];
    if (v === null) delete trim[k];
    else if (v) trim[k] = v;
  }
  for (const k of drop) delete trim[k];
  const { building: _b, ...rest } = look;
  void _b;
  const { trim: _t, ...others } = look.building ?? {};
  void _t;
  const building = { ...others, ...(Object.keys(trim).length ? { trim } : {}) };
  return SetPieceLookDef.parse(Object.keys(building).length ? { ...rest, building } : rest);
}

/** What else its trim holds: the kinds Trim… doesn't set. */
export const otherTrim = (look: SetPieceLookDef): TrimKind[] => (Object.keys(look.building?.trim ?? {}) as TrimKind[]).filter((k) => !(OWN_TRIM_KINDS as readonly string[]).includes(k));

/** Put a look of your own in place of this map's copy of it: everything here that wears it follows. Null: the map hasn't got it, or it is the same. */
export function updateLookCommand(doc: MapDocument, look: SetPieceLookDef): EditCommand | null {
  const before = doc.lookDefs ?? null;
  const mine = before?.find((l) => l.id === look.id);
  if (!mine || JSON.stringify(mine) === JSON.stringify(look)) return null;
  return { kind: 'setLookDefs', before, after: before!.map((l) => (l.id === look.id ? look : l)) };
}
