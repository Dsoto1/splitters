import { ease } from './reduceFlashing.ts';

/**
 * The pack effects on two things of the map that matter to play (content/vfx.json map.lasting, `fixture`):
 * the swirl in a portal's frame (Binbun's Portal VFX, a gate, in the pair's colour) and the column of light
 * rising off a jump pad (Binbun's Magic Area VFX, the blue lift area). Lasting effects: placed after the
 * effects of the moment (fire, gas, a charge) and before every decoration (pickup glows, prop flames), the
 * nearest first (game/lastingFx.ts); one that gets no place keeps its plain look (the portal's painted swirl,
 * the pad's glowing ring), and the frame, the rim in the pair's colour and the plate never change.
 *
 * A jump pad's own motion (padChevrons, padRings; owner, 2026-11-17: "it looks like it should have movement"):
 * chevrons glide over the plate the way it throws you and rings rise off it, at every distance and with Reduce
 * flashing on as well (motion is not flashing). Their brightness never changes: each comes in by growing from
 * nothing and goes by shrinking to nothing, in loops a second and a half or longer.
 */

/** Portals further than this from the camera keep their painted swirl. */
export const PORTAL_FX_RANGE = 60;
/** Jump pads further than this from the camera show no lift. */
export const PAD_FX_RANGE = 36;

/** The pack's gate: its swirl and glow quads are this wide and this tall (metres) at scale 1. */
export const PORTAL_GATE = { width: 2.5, height: 3.5, parts: ['PortalMesh', 'GlowMesh'] } as const;

/**
 * How strong each is and how fast it comes up (level a second). With Reduce flashing on it is dimmer, held still
 * (no turning swirl, no rising streaks: LastingPlace.steady) and comes up slowly; either way it eases in rather
 * than popping (a portal switched on, a pad walked into range).
 */
export const FIXTURE_FX = {
  portal: { level: 1, calmLevel: 0.7, rise: 1.2, calmRise: 0.35 },
  pad: { level: 1, calmLevel: 0.6, rise: 0.9, calmRise: 0.3 },
} as const;
export type FixtureKind = keyof typeof FIXTURE_FX;

/** The effect's level after `dt` seconds: toward its strength while it is drawn, nothing while it isn't. */
export function fixtureLevel(kind: FixtureKind, level: number, drawn: boolean, dt: number, calm: boolean): number {
  if (!drawn) return 0;
  const f = FIXTURE_FX[kind];
  return ease(level, calm ? f.calmLevel : f.level, dt, calm ? f.calmRise : f.rise, 4);
}

/** How much of a portal's painted swirl the pack's covers (0: none drawn, 1: fully up), so one hands over to the other. */
export function portalCover(level: number, calm: boolean): number {
  return Math.max(0, Math.min(1, level / (calm ? FIXTURE_FX.portal.calmLevel : FIXTURE_FX.portal.level)));
}

/** How a `width` x `height` portal places the pack's gate: times its size, and its quads stretched to the frame's shape. */
export function portalFit(width: number, height: number): { size: number; stretch: number } {
  return { size: width, stretch: height / width / (PORTAL_GATE.height / PORTAL_GATE.width) };
}

/** A portal's pack swirl: its shape (MapMaker's Shape) and look (Look: 1-11; absent, look 1 in the pair's colour). */
export type PortalShape = 'gate' | 'oval' | 'round';

/** Look 09 (a white rim on violet, the pack's brightest) is drawn this much dimmer again with Reduce flashing on. */
export const PORTAL_WHITE_CALM = 0.75;

/** The Look choices MapMaker offers (the pack's colours, the rim's over the swirl's). */
export const PORTAL_LOOKS: readonly (readonly [string, string])[] = [
  ['tint', "Pair's colour"],
  ['1', '01 Orange on red'],
  ['2', '02 Yellow on pink'],
  ['3', '03 Lilac on violet'],
  ['4', '04 Sky on plum'],
  ['5', '05 Lime on green'],
  ['6', '06 Mint on teal'],
  ['7', '07 Yellow on green'],
  ['8', '08 Peach on teal'],
  ['9', '09 White on violet'],
  ['10', '10 Amber on dark'],
  ['11', '11 Dark on cyan'],
];

/** The pack effect for a portal's shape and look (Portal VFX: gate_portal_vfx_NN, oval_portal_vfx_NN, portal_vfx_NN). */
export function portalEffect(shape: PortalShape | undefined, look: number | undefined): string {
  const n = String(Math.max(1, Math.min(11, Math.round(look ?? 1)))).padStart(2, '0');
  return shape === 'oval' ? `oval_portal_vfx_${n}` : shape === 'round' ? `portal_vfx_${n}` : `gate_portal_vfx_${n}`;
}

/** The swirl quad's size (metres, at scale 1) of a portal effect: gates 01-08 are 2.5 x 3.5, gates 09-11 and ovals 2 x 3, rounds 2.5 x 2.5. */
export function portalQuad(shape: PortalShape | undefined, look: number | undefined): { width: number; height: number } {
  if (shape === 'round') return { width: 2.5, height: 2.5 };
  if (shape === 'oval' || (look ?? 1) >= 9) return { width: 2, height: 3 };
  return { width: PORTAL_GATE.width, height: PORTAL_GATE.height };
}

/**
 * How a `width` x `height` frame places a portal effect (content/vfx.json `portal`'s scale is per metre over the gate's
 * 2.5): a gate fills the frame (its quads stretched to its shape), an oval or a round keeps its shape, as large as fits.
 */
export function portalPlace(width: number, height: number, shape: PortalShape | undefined, look: number | undefined): { size: number; stretch: number } {
  const q = portalQuad(shape, look);
  if (shape === 'oval' || shape === 'round') return { size: Math.min(width / q.width, height / q.height) * PORTAL_GATE.width, stretch: 1 };
  return { size: (width / q.width) * PORTAL_GATE.width, stretch: height / width / (q.height / q.width) };
}

/**
 * A portal shutting and opening again as someone steps through (the pack's own close and open, in place of a flash):
 * how far open it is `ms` after they went through. Down to `shut` over its first `closing` share, back over the rest,
 * eased; with Reduce flashing on less deep and slower. 1 once over.
 */
export const PORTAL_BLINK = { ms: 700, shut: 0.35, calmMs: 1200, calmShut: 0.7, closing: 0.35 } as const;
export function portalBlink(ms: number, calm: boolean): number {
  const b = PORTAL_BLINK;
  const len = calm ? b.calmMs : b.ms;
  if (!(ms >= 0) || ms >= len) return 1;
  const u = ms / len;
  const k = u < b.closing ? u / b.closing : 1 - (u - b.closing) / (1 - b.closing);
  return 1 - (1 - (calm ? b.calmShut : b.shut)) * k * k * (3 - 2 * k);
}

/**
 * A jump pad's motion, in its own frame (+Z the way it throws you; metres and seconds). Reduce flashing slows it.
 * Every loop is longer than a second, and a chevron or ring grows in and shrinks away at one steady brightness.
 */
export const PAD_MOTION = {
  chevrons: 3,
  /** A chevron's glide over the plate (z, from the back to the front). */
  from: -0.55,
  to: 0.7,
  period: 1.6,
  calmPeriod: 2.4,
  rings: 2,
  /** A ring's rise up the lift (height over the plate's foot), and its radius from bottom to top. */
  ringFrom: 0.2,
  ringTo: 2.4,
  ringRadius: [0.85, 0.45] as const,
  ringPeriod: 2,
  calmRingPeriod: 3,
} as const;

const frac = (v: number) => v - Math.floor(v);

/** The pad's chevrons at `t` seconds: where each is along the plate (z) and its size (0 to 1: grown in, then away). */
export function padChevrons(t: number, calm: boolean): { z: number; s: number }[] {
  const m = PAD_MOTION;
  const period = calm ? m.calmPeriod : m.period;
  return Array.from({ length: m.chevrons }, (_, k) => {
    const p = frac(t / period + k / m.chevrons);
    return { z: m.from + (m.to - m.from) * p, s: Math.sin(Math.PI * p) };
  });
}

/** The pad's rings at `t` seconds: height (y), radius (r) and size (s, 0 to 1: grown in at the foot, gone at the top). */
export function padRings(t: number, calm: boolean): { y: number; r: number; s: number }[] {
  const m = PAD_MOTION;
  const period = calm ? m.calmRingPeriod : m.ringPeriod;
  return Array.from({ length: m.rings }, (_, k) => {
    const p = frac(t / period + k / m.rings);
    // Quick off the plate, slowing as it goes up (as a thrown player does).
    const up = 1 - (1 - p) * (1 - p);
    return { y: m.ringFrom + (m.ringTo - m.ringFrom) * up, r: m.ringRadius[0] + (m.ringRadius[1] - m.ringRadius[0]) * p, s: Math.sin(Math.PI * p) };
  });
}
