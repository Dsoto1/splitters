import { THROWABLE_DEFS } from '../content/equipment.generated.ts';

/**
 * PROTOTYPE ONLY (proto/inverter-cues; nothing of it lands): the Gravity Inverter's looks and triggers beside each other.
 * look: `today` · `cue` (no lasting ring and no light: a short cue as it arms, then stones along the edge) · `cueglow`
 * (the same, with today's faint light left on). trigger: `today` (1.4 m round) · `circle` (4 m across) · `square` (4 x 4 m,
 * corners rounded). Set by the page's `?inv=look,trigger`, or a script's INV. A third part, a number: the light without its
 * two inner curtains (content/vfx.json `mine.inverterLean`), drawn that many times as strong as today's.
 */
export type InverterLook = 'today' | 'cue' | 'cueglow';
export type InverterTrigger = 'today' | 'circle' | 'square';
/** `still`: for pictures, the moment to draw every planted one at (ms since it armed; null: the clock's own). */
export const INVERTER_TRIAL: { look: InverterLook; trigger: InverterTrigger; still: number | null; lean: number } = { look: 'today', trigger: 'today', still: null, lean: 0 };
/** The square's corners (m). */
export const INVERTER_CORNER = 0.6;

export function setInverterTrial(spec: string | null | undefined): void {
  const [look = 'today', trigger = 'today', lean = '0'] = (spec ?? '').split(',');
  INVERTER_TRIAL.lean = Math.max(0, Number(lean) || 0);
  INVERTER_TRIAL.look = (['today', 'cue', 'cueglow'] as const).find((l) => l === look) ?? 'today';
  INVERTER_TRIAL.trigger = (['today', 'circle', 'square'] as const).find((l) => l === trigger) ?? 'today';
  const mine = THROWABLE_DEFS.inverter.projectile.mine as { armSeconds: number; triggerRadius: number; corner?: number };
  mine.triggerRadius = INVERTER_TRIAL.trigger === 'today' ? 1.4 : 2;
  if (INVERTER_TRIAL.trigger === 'square') mine.corner = INVERTER_CORNER;
  else delete mine.corner;
}

/** Whether a point (dx, dz) from the middle lies on a reach of `r` m whose corners are rounded by `corner` m (none: a circle). */
export function onReach(dx: number, dz: number, r: number, corner = r): boolean {
  const qx = Math.max(0, Math.abs(dx) - (r - corner));
  const qz = Math.max(0, Math.abs(dz) - (r - corner));
  return qx * qx + qz * qz <= corner * corner;
}

/** The farthest point of that reach from its middle: what a bot walks round. */
export const reachOut = (r: number, corner = r): number => r + (r - corner) * (Math.SQRT2 - 1);

/** The point `u` (0..1, once round) of that reach's edge, `inset` m inside it. */
export function reachEdge(u: number, r: number, corner = r, inset = 0): [number, number] {
  const out = r - inset;
  const c = Math.max(0.001, corner - inset);
  const straight = 2 * (out - c);
  const side = straight + (Math.PI / 2) * c;
  let d = (((u % 1) + 1) % 1) * 4 * side;
  const k = Math.min(3, Math.floor(d / side));
  d -= k * side;
  const a = (d - straight) / c;
  let [x, z] = d < straight ? [out, d - straight / 2] : [out - c + Math.cos(a) * c, out - c + Math.sin(a) * c];
  for (let i = 0; i < k; i++) [x, z] = [-z, x];
  return [x, z];
}
