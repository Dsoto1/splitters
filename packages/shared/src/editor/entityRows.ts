/**
 * Inspector rows of free blocks, lights and jump pads as data: a row's label, its step and what a typed value makes, held to the
 * row's range. MapMaker's inspector draws them (client editor/entityInspector.ts) and a step list types into them by
 * their label (mapActions.ts), so both make the same thing.
 */
import { clamp } from '../math.ts';
import type { MapEntity } from '../map/schema.ts';

type Of<K extends MapEntity['kind']> = Extract<MapEntity, { kind: K }>;

/** One number row of the inspector. */
export interface NumberRow<E> {
  label: string;
  step: number;
  value(e: E): number;
  /** What typing `v` changes. */
  typed(e: E, v: number): Partial<E>;
  /** Shown only when this says so (absent: always). */
  shown?(e: E): boolean;
}

/** A block's thinnest width and depth, the map format's own: a pane of glass, a partition of 6 or 12 cm. */
const THINNEST = 0.05;
const degrees = (r: number | undefined): number => Math.round(((r ?? 0) * 180) / Math.PI);
/** A tilt typed in degrees, in radians (±45°; level leaves no key). */
const tilt = (d: number): number | undefined => {
  const r = (clamp(Math.round(d), -45, 45) * Math.PI) / 180;
  return r === 0 ? undefined : r;
};

const BLOCK_ROWS: readonly NumberRow<Of<'block'>>[] = [
  { label: 'Width (X)', step: 0.5, value: (e) => e.size[0], typed: (e, v) => ({ size: [clamp(v, THINNEST, 64), e.size[1], e.size[2]] }) },
  { label: 'Thickness', step: 0.25, value: (e) => e.size[1], typed: (e, v) => ({ size: [e.size[0], clamp(v, 0.1, 32), e.size[2]] }) },
  { label: 'Depth (Z)', step: 0.5, value: (e) => e.size[2], typed: (e, v) => ({ size: [e.size[0], e.size[1], clamp(v, THINNEST, 64)] }) },
  { label: 'Pitch ° (±45)', step: 5, value: (e) => degrees(e.pitch), typed: (_, v) => ({ pitch: tilt(v) }) },
  { label: 'Roll ° (±45)', step: 5, value: (e) => degrees(e.roll), typed: (_, v) => ({ roll: tilt(v) }) },
];

const LIGHT_ROWS: readonly NumberRow<Of<'light'>>[] = [
  { label: 'Brightness', step: 0.1, value: (e) => e.intensity, typed: (_, v) => ({ intensity: clamp(v, 0.1, 5) }) },
  { label: 'Reach (m)', step: 1, value: (e) => e.range, typed: (_, v) => ({ range: clamp(v, 1, 30) }) },
  { label: 'Area radius (m)', step: 0.25, value: (e) => e.areaSize ?? 1.5, typed: (_, v) => ({ areaSize: clamp(v, 0.5, 8) }), shown: (e) => !!e.area },
  { label: 'Blinks per s (0 steady)', step: 0.5, value: (e) => e.blink ?? 0, typed: (_, v) => ({ blink: v <= 0 ? undefined : clamp(v, 0.2, 10) }) },
];

const PAD_ROWS: readonly NumberRow<Of<'pad'>>[] = [
  { label: 'Launch up (m/s)', step: 1, value: (e) => e.power, typed: (_, v) => ({ power: clamp(v, 2, 40) }) },
  { label: 'Push forward (m/s)', step: 1, value: (e) => e.push, typed: (_, v) => ({ push: clamp(v, 0, 40) }) },
];

/** The number rows of a kind of thing that has them here. */
export const ENTITY_ROWS: { block: readonly NumberRow<Of<'block'>>[]; light: readonly NumberRow<Of<'light'>>[]; pad: readonly NumberRow<Of<'pad'>>[] } = { block: BLOCK_ROWS, light: LIGHT_ROWS, pad: PAD_ROWS };

/** The row of `e` named `label` (its whole label, or its start: "Width", "Reach"), or null when it has none, or none now. */
export function entityRow(e: MapEntity, label: string): NumberRow<MapEntity> | null {
  const rows = (e.kind === 'block' || e.kind === 'light' || e.kind === 'pad' ? ENTITY_ROWS[e.kind] : []) as unknown as readonly NumberRow<MapEntity>[];
  const want = label.trim().toLowerCase();
  const row = want ? (rows.find((r) => r.label.toLowerCase() === want) ?? rows.find((r) => r.label.toLowerCase().startsWith(want))) : undefined;
  return row && (row.shown?.(e) ?? true) ? row : null;
}
