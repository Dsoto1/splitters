/**
 * Cheaper small shadow casters (docs/PERF_SHADOW_CASTERS_2026-11-17.md; `?perfoff=smallcasters` turns it off): the
 * rules, kept apart from the renderer so they can be tested without one.
 *
 * - **Static shadow sets for trees and rocks** (environment/environmentVisuals.ts): an environment species casts
 *   through batches of its own, made once per square and never changed, instead of through the batches it is drawn
 *   with (which change as the camera walks: a copy moves between levels of detail). They never change, so the static
 *   shadow cache (shadowCache.ts) keeps them: a still or slowly turning view draws none of them a frame. Each set is
 *   cascade-aware: the near cascades (and Medium's one map) take the full-detail set, the far cascade the lightest level
 *   that casts today (a far cascade's texel is a quarter metre: the full detail is lost in it).
 * - **Props with levels of detail cast through the shadow proxies at full detail** (game/shadowProxy.ts,
 *   game/propBatches.ts): the props on the map in fewer copies than a batch takes (GPU instances of a model with levels:
 *   St. Jasper's kit walls, piers, lamp posts) and the batched ones with levels were each their own caster every frame,
 *   at whatever level the camera picked. Their full-detail triangles go into the merged proxies instead (one mesh per
 *   48 m square), drawn only when a cascade moves. A shadow never changes with a prop's level of detail any more.
 * - **Small clutter's near shadows with a band** (game/atmosphere.ts, game/propBatches.ts): small things cast within
 *   SMALL_REACH_IN of the camera and stop past SMALL_REACH_OUT (hysteresis: no shadow blinking on and off at the line),
 *   so nothing within 20 m pops.
 */
import { squareIn, type Span } from '../squares.ts';

/** Small clutter starts casting within this many metres of the camera (its shadow is a speck further off). */
export const SMALL_REACH_IN = 20;
/** And stops casting only past this many (the band between is hysteresis: no flicker at the line). */
export const SMALL_REACH_OUT = 24;

/**
 * Whether a small caster at `distance` (m, from the camera to its bounds) casts now, given whether it did last time
 * (`was`): in within SMALL_REACH_IN, out past SMALL_REACH_OUT, and in the band between it keeps what it had.
 */
export function smallCasts(distance: number, was: boolean): boolean {
  if (distance <= SMALL_REACH_IN) return true;
  if (distance > SMALL_REACH_OUT) return false;
  return was;
}

/** Environment categories that cast only in the near cascades (envShadowSets' `small`). */
export const SMALL_ENV_CATEGORIES: ReadonlySet<string> = new Set(['plant', 'groundcover', 'rock']);

/** Cascades a static environment shadow set is drawn into: a bit per cascade (bit 0 is also Medium's one map). */
export const NEAR_CASCADES = 0b011;
export const FAR_CASCADES = 0b100;
export const ALL_CASCADES = 0b111;

/** Whether a caster tagged with a cascade mask (`shadowLayers` metadata; none: every cascade) draws into cascade `layer`. */
export function castsInLayer(mask: number | undefined, layer: number): boolean {
  return mask === undefined || (mask & (1 << layer)) !== 0;
}

/**
 * An environment species' static shadow sets, from its levels (nearest first; `crossed`: the card stand-in, which
 * never casts): the level the near cascades take (full detail) and the one the far cascade takes, each with its mask.
 * Today's rule for which levels cast at all is kept (environmentVisuals.ts: a level from max(2, levels - 1) on is
 * too light to cast): the far set is the lightest level that still casts. One casting level: one set for every cascade.
 * `small` (SMALL_ENV_CATEGORIES): the near set only.
 */
export function envShadowSets(levels: readonly { crossed: boolean }[], small = false): { level: number; mask: number }[] {
  const casting: number[] = [];
  const cut = Math.max(2, levels.length - 1);
  for (let i = 0; i < levels.length && i < cut; i++) if (!levels[i]!.crossed) casting.push(i);
  if (!casting.length) return [];
  const near = casting[0]!;
  // Small species (plants, ground cover, pebbles; environment Phase 5): no far-cascade shadow. Past the near cascades
  // a bush's or a fern's shadow is a speck of a quarter-metre texel; the trees', rocks' and cliffs' shadows stay.
  if (small) return [{ level: near, mask: NEAR_CASCADES }];
  const far = casting[casting.length - 1]!;
  if (near === far) return [{ level: near, mask: ALL_CASCADES }];
  return [
    { level: near, mask: NEAR_CASCADES },
    { level: far, mask: FAR_CASCADES },
  ];
}

/**
 * The static sets of a map's forest border. A tree of the front row (`front` true: its crown hangs over the edge, and its
 * shadow lies on the wall beside you) casts as the map's own trees do. All behind it are far or half hidden: they cast
 * their lightest casting level in every cascade, so that a redraw of the static cache stays light. A set without `front`
 * is everybody's.
 */
export function borderShadowSets(levels: readonly { crossed: boolean }[], small = false): { level: number; mask: number; front?: boolean }[] {
  const sets = envShadowSets(levels, small);
  if (small || sets.length < 2) return sets;
  return [...sets.map((s) => ({ ...s, front: true })), { level: sets[sets.length - 1]!.level, mask: ALL_CASCADES, front: false }];
}

/**
 * Split screen on High: this frame's casters for the first view's map and for the further views' (metadata `shadowView`:
 * 'first' or 'further' casts into those alone, none into all). `all` is left with the first view's; the further views' come
 * back in `further`, or as `all` itself when nothing is marked.
 */
export function byView<T extends { metadata: unknown }>(all: T[], further: T[]): T[] {
  further.length = 0;
  let marked = false;
  let n = 0;
  for (const m of all) {
    const view = (m.metadata as { shadowView?: 'first' | 'further' } | null)?.shadowView;
    if (view) marked = true;
    if (view !== 'first') further.push(m);
    if (view !== 'further') all[n++] = m;
  }
  all.length = n;
  return marked ? further : all;
}

/**
 * How high the sun stands (radians) from where on the trees behind a border's front row cast into a further view's far cascade
 * alone (docs/perf/2026-12-26-seat-border): lower, their shade reaches deep into the map and lies on walls beside you.
 */
export const ROW_SUN = (28 * Math.PI) / 180;

/**
 * Whether a caster draws into cascade `layer` of a further view's map, by the row it stands in (metadata `behindRow`: a tree
 * behind the border's front row). `lightY`: the height of the light's direction (unit; down is negative).
 */
export function rowCasts(metadata: unknown, layer: number, lightY: number): boolean {
  if (!(metadata as { behindRow?: boolean } | null)?.behindRow) return true;
  return layer >= 2 || -lightY < Math.sin(ROW_SUN);
}

/** The shadow sets' squares (m): the near set's are small (the near cascades are), the far set's wide (fewer draws). */
export function envShadowSector(mask: number): number {
  return mask === FAR_CASCADES ? 256 : 64;
}

/**
 * Sort copies (world positions) into squares of side `size`: one static shadow batch per square. Every copy is in
 * exactly one square, so no copy casts twice and none is left out.
 */
export function bySquare<T extends { x: number; z: number }>(copies: readonly T[], size: number, span: Span | null = null): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const c of copies) {
    const k = squareIn(c.x, c.z, size, span);
    let list = out.get(k);
    if (!list) out.set(k, (list = []));
    list.push(c);
  }
  return out;
}

/**
 * Moving casters by view depth (Performance round 5, docs/perf/2026-12-03-perf-round5.md). High's cascades nest: every
 * cascade's square holds the camera, so a character a few metres off was drawn into all three maps, though the picture
 * reads only the first one there. The shader picks a pixel's cascade by its view depth, so a caster whose shadow can
 * only land nearer than where cascade `layer` starts being read is left out of it. Static casters are not asked (the
 * static cache keeps a cascade's whole square while the camera moves inside it).
 *
 * `depth`: the caster's middle along the view; `radius`: its bounding sphere; `shadowLength`: how far its shadow can
 * reach past it along the ground; `prevFar`: where the cascade before ends (view depth); `prevLength`: that cascade's
 * depth span; `blend`: the share of it over which the two are blended (cascadeBlendPercentage).
 */
export function castsAtDepth(depth: number, radius: number, shadowLength: number, prevFar: number, prevLength: number, blend: number): boolean {
  // Read from cascade `layer` beyond where the blend into it begins; a margin of a metre more.
  const startsAt = prevFar - prevLength * blend - 1;
  return depth + radius + shadowLength >= startsAt;
}

/** How far (m) past itself a caster `radius` big can throw its shadow with the sun this high (unit light direction's y), at most MAX_SHADOW_REACH. */
export const MAX_SHADOW_REACH = 16;
export function shadowReach(radius: number, lightY: number): number {
  const up = Math.abs(lightY);
  const flat = Math.sqrt(Math.max(0, 1 - up * up));
  // The caster's top (its sphere's diameter above the ground at most) along the light to the ground.
  return Math.min(MAX_SHADOW_REACH, up < 1e-3 ? MAX_SHADOW_REACH : (2 * radius * flat) / up);
}

/**
 * How far (m) a still caster whose top is at `top` can throw its shadow along the ground, down to the lowest ground there
 * is (`lowest`), with the sun this high (unit light direction's y). No cap, and from its own height rather than its size:
 * a roof, a bridge or a tower on a hill throws much further than something its size standing on the ground.
 */
export function stillReach(top: number, lowest: number, lightY: number): number {
  const up = Math.abs(lightY);
  if (up < 1e-3) return Infinity;
  return (Math.max(0, top - lowest) * Math.sqrt(Math.max(0, 1 - up * up))) / up;
}
