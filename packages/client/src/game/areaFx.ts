import type { LightArea } from '@tiletrigger/shared';
import type { LastingPlace } from './lastingFx.ts';

/**
 * Areas of light on the ground (Binbun's Magic Area VFX; content/vfx.json map.lasting `area.*`; docs/LOOK.md, "Areas
 * of light"): the King of the Hill hill's rim in its holder's colour (`area.hill`), ripples on a bomb site
 * (`area.bombsite`), a dimmed pillar of light over a rescue zone (`area.rescue`), a lift in a gravity zone
 * (`area.gravity`: rising where it is light, sinking from the top where it is heavy, stronger the further from normal
 * gravity) and MapMaker's Area of Light (a light's `area`, in its colour: `area.light.<look>`). The rim under a player
 * with spawn protection is the same rim (`shield.spawn`, game/view.ts).
 *
 * Each is one lasting effect (lastingFx.ts: pooled by its id, the nearest few by graphics quality, the objectives as
 * fixtures before decoration, areas of light as decoration), never one per player or per frame; with no place, the
 * thing keeps its plain look (the bomb site's and rescue zone's painted ring, the zone's motes, the light alone).
 *
 * Reduce flashing: every one is held still (`steady`: no rippling, rising or pulsing, no sparkles) and dimmer, a
 * pillar dimmer again (the pack's pillars are among its brightest).
 */
export const AREA_FX = {
  hill: { level: 0.9, calmLevel: 0.55, range: 60 },
  bombsite: { level: 0.85, calmLevel: 0.5, range: 55 },
  /** Dimmed: the pack's pillar at full strength is a white-hot beam. */
  rescue: { level: 0.55, calmLevel: 0.3, range: 55 },
  gravity: { level: 0.8, calmLevel: 0.45, range: 50 },
  light: { level: 0.9, calmLevel: 0.5, range: 45 },
} as const;
export type AreaKind = keyof typeof AREA_FX;

/** A pillar of light (an Area of Light's `pillar`) is drawn this much dimmer again with Reduce flashing on. */
export const PILLAR_CALM = 0.6;

/** An Area of Light's lasting effect, by its look (content/vfx.json map.lasting). */
export const LIGHT_AREA_KEY: Record<LightArea, string> = {
  glow: 'area.light.glow',
  rim: 'area.light.rim',
  pillar: 'area.light.pillar',
  ripple: 'area.light.ripple',
  lift: 'area.light.lift',
};

/** An area of `kind` `radius` metres across its middle (the map scale is per metre of radius), at `strength` 0..1. */
export function areaPlace(kind: AreaKind, radius: number, calm: boolean, o: { tint?: string; strength?: number; pillar?: boolean } = {}): LastingPlace {
  const f = AREA_FX[kind];
  const k = Math.max(0, Math.min(1, o.strength ?? 1)) * (calm && o.pillar ? PILLAR_CALM : 1);
  return { size: Math.max(0.3, radius), level: (calm ? f.calmLevel : f.level) * k, range: f.range, ...(o.tint ? { tint: o.tint } : {}), ...(calm ? { steady: true } : {}) };
}

/**
 * A gravity zone's lift (`gravity` times normal, `size` [x, y, z] metres): fitted to its narrower side, stronger the
 * further from normal (full at half or double gravity), and for heavy gravity turned over from the zone's top
 * (`top`: placed at its ceiling, pointing down), tinted warm.
 */
export function gravityLift(gravity: number, size: readonly [number, number, number], calm: boolean): { top: boolean; place: LastingPlace } {
  const heavy = gravity > 1;
  const strength = Math.max(0.35, Math.min(1, heavy ? gravity - 1 : (1 - gravity) * 2));
  const place = areaPlace('gravity', Math.min(size[0], size[2]) / 2, calm, { strength, ...(heavy ? { tint: GRAVITY_HEAVY } : {}) });
  return { top: heavy, place: heavy ? { ...place, up: { x: 0, y: -1, z: 0 } } : place };
}

/** Heavy gravity's lift colour (the motes' warm orange). */
export const GRAVITY_HEAVY = '#ff9a5a';
