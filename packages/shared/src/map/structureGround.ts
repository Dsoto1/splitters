/**
 * Structures on the terrain (MapMaker step 1.5, docs/STRUCTURE_DESIGNER.md sections 4, 7 and 8): where a copy's datum
 * (its ground level) stands, and how the ground meets it.
 *
 * - **Seat.** Snap sits the datum on the ground as made under the ground storey's footprint, from the heights at its
 *   bay corners only (a 6 × 4 bay footprint is 35 heights): their mean (`average`) or the lowest (`lowest`). The
 *   height is stored as a whole level `z` and a `lift` (0 ≤ lift < 4, 0.05 m steps), so play never works it out.
 * - **The ground step** (beside the ground kept under floors, settle.ts terrainUnderFloors, and the bores,
 *   groundBore.ts): for each copy with `ground` `fit` or `cut`, the terrain round it is shaped from the ground as made
 *   when the map is expanded (map/setPieces.ts expandSetPieces): every load, MapMaker's view, Test, the navigation
 *   check, the host and the server see the same ground, and nothing is stored in the terrain (a moved copy takes its
 *   pad with it). Fit brings the footprint's ground (ground storey and basements) to just under the datum and eases it
 *   back into the hill over STRUCTURE_FIT_BLEND with Fit ground's bank rule (2 m out for every metre up or down); Cut
 *   only lowers inside the footprint. `none` (absent) leaves the terrain as made; where it comes up through the ground
 *   floor of a copy MapMaker placed, the issues list says so.
 * - **Basements always sink**, whatever the copy's ground (Fit, Cut, Leave, a copy baked into the ground, a building
 *   drawn by hand): each basement's footprint below the datum is a ground cut (the exact clip bores make), so no
 *   surface crosses a basement room, nothing (the terrain's collision, a bot's coarse move over its height) stands
 *   anyone in a basement up on the ground over it, and the navmesh has no floor there.
 */
import type { MapDocument, SetPieceDefinition, SetPiecePlacement } from './schema.ts';
import type { ValidationIssue } from './validate.ts';
import { terrainHeightAt, type TerrainData } from './terrain.ts';
import type { GroundCut } from './terrainCuts.ts';
import { SET_PIECE_GRID, placePoint } from './setPieces.ts';
import { bayRects, parseBay } from '../editor/building.ts';

/** How far round a Fit pad the ground is eased back into the hill (m): Fit ground's blend (editor/groundFit.ts GROUND_FIT_BLEND). */
export const STRUCTURE_FIT_BLEND = 6;
/** The bank a pad leaves where the hill is far above or below it: this many metres out for every metre (Fit ground's). */
const BANK = 2;
/** The furthest a pad's bank runs out (m), as Fit ground's blend at most. */
const BANK_MAX = 40;
/** How far under the datum the ground in the footprint comes (as open ground meets any floor's edge: settle.ts). */
export const STRUCTURE_UNDER = 0.05;
/** A lift's step (m). */
export const LIFT_STEP = 0.05;
/** Snap catches a datum this close to a whole level on the level (m): a new map's flat ground is 0.15 m under Ground. */
export const LEVEL_CATCH = 0.16;

type Placed = Pick<SetPiecePlacement, 'x' | 'y' | 'z' | 'rotation' | 'mirror' | 'bay' | 'lift'>;
type Built = Pick<SetPieceDefinition, 'footprint'> & { building: NonNullable<SetPieceDefinition['building']> };

const smooth = (u: number) => u * u * (3 - 2 * u);
const isBuilt = (def: SetPieceDefinition | undefined): def is SetPieceDefinition & Built => !!def?.building;
/** A building with a storey below its datum: its copies cut the ground, whatever their `ground`. */
export const hasBasement = (def: SetPieceDefinition | undefined): boolean => !!def?.building?.storeys.some((s) => s.z < 0 && s.bays.length);
/** Whether a copy changes the ground as played: a pad (Fit), a cut (Cut), or a basement (any). */
export const shapesGround = (p: Pick<SetPiecePlacement, 'ground'>, def: SetPieceDefinition | undefined): boolean =>
  // (Every building with a floored storey: its rooms' cuts, should ground ever reach into one.)
  ((p.ground === 'fit' || p.ground === 'cut') && isBuilt(def)) || hasBasement(def) || (isBuilt(def) && def.building.storeys.some((s) => s.z >= 0 && s.bays.length > (s.noFloor?.length ?? 0)));

/** (v68) How far a building's ground floor stands over the ground outside (its plinth; 0: on the ground). */
export const plinthOf = (def: Pick<Built, 'building'> | undefined): number => def?.building?.plinth ?? 0;

/** A copy's datum (world y): its level's floor and its lift. */
export const structureDatum = (p: Pick<SetPiecePlacement, 'z' | 'lift'>): number => p.z * SET_PIECE_GRID.levelHeight + (p.lift ?? 0);

/** A datum as a placement stores it: a whole level and the lift over it (0.05 m steps; 0 is left out). */
export function seatAt<P extends Pick<SetPiecePlacement, 'z' | 'lift'>>(p: P, datum: number): P {
  const L = SET_PIECE_GRID.levelHeight;
  const steps = Math.round(datum / LIFT_STEP);
  let z = Math.floor((steps * LIFT_STEP) / L + 1e-9);
  let lift = Math.round(steps - (z * L) / LIFT_STEP) * LIFT_STEP;
  if (lift >= L - 1e-6) {
    z += 1;
    lift = 0;
  }
  lift = Math.round(lift * 100) / 100 + 0;
  const { lift: _old, ...rest } = p;
  void _old;
  return (lift > 0 ? { ...rest, z, lift } : { ...rest, z }) as P;
}

/** The storeys a seat and a pad go by: the ground storey (z 0; else the lowest storey at or over the datum, else all). */
function groundStorey(b: Built['building']): Built['building']['storeys'] {
  const zero = b.storeys.filter((s) => s.z === 0 && s.bays.length);
  if (zero.length) return zero;
  const up = b.storeys.filter((s) => s.z >= 0 && s.bays.length).sort((p, q) => p.z - q.z);
  return up.length ? [up[0]!] : b.storeys.filter((s) => s.bays.length);
}

/** A rectangle of a structure's frame bays on the map: [x0, z0, x1, z1] (world metres). */
type Rect = [number, number, number, number];

function rectsOf(p: Placed, def: Built, bays: readonly string[]): Rect[] {
  const B = SET_PIECE_GRID.cellSize / 2;
  return bayRects(bays).map(([x0, y0, x1, y1]) => {
    const a = placePoint(p, def, [(x0 - 1) * B, 0, (y0 - 1) * B]);
    const b = placePoint(p, def, [x1 * B, 0, y1 * B]);
    return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])];
  });
}

/**
 * The map rectangles a copy's ground storey covers, its basements' (below the datum) with each one's depth in storeys,
 * and its rooms': the floored bays of each storey at or over the datum, with the storey's height in storeys.
 */
export function structureFootprint(p: Placed, def: Built): { ground: Rect[]; basements: { z: number; rects: Rect[] }[]; rooms: { z: number; rects: Rect[] }[] } {
  const ground = groundStorey(def.building).flatMap((s) => rectsOf(p, def, s.bays));
  const basements = def.building.storeys.filter((s) => s.z < 0 && s.bays.length).map((s) => ({ z: s.z, rects: rectsOf(p, def, s.bays) }));
  const rooms = def.building.storeys
    .filter((s) => s.z >= 0 && s.bays.length)
    .map((s) => ({ z: s.z, rects: rectsOf(p, def, s.noFloor?.length ? s.bays.filter((k) => !s.noFloor!.includes(k)) : s.bays) }))
    .filter((r) => r.rects.length);
  return { ground, basements, rooms };
}

/** The bay corners of a copy's ground storey on the map (each once): what Snap reads. */
export function seatCorners(p: Placed, def: Built): [number, number][] {
  const B = SET_PIECE_GRID.cellSize / 2;
  const seen = new Map<string, [number, number]>();
  for (const s of groundStorey(def.building))
    for (const k of s.bays) {
      const [bx, by] = parseBay(k);
      for (const [cx, cy] of [[bx - 1, by - 1], [bx, by - 1], [bx - 1, by], [bx, by]] as const) {
        const key = `${cx},${cy}`;
        if (seen.has(key)) continue;
        const w = placePoint(p, def, [cx * B, 0, cy * B]);
        seen.set(key, [w[0], w[2]]);
      }
    }
  return [...seen.values()];
}

/** Snap: the datum on the ground as made under the footprint (average or lowest of its corners), and the ground's range there. Null off the terrain. */
export function snapHeight(t: TerrainData, p: Placed, def: Built, at: 'average' | 'lowest'): { datum: number; low: number; high: number } | null {
  let sum = 0;
  let n = 0;
  let low = Infinity;
  let high = -Infinity;
  for (const [x, z] of seatCorners(p, def)) {
    const h = terrainHeightAt(t, x, z);
    if (h === null) continue;
    sum += h;
    n++;
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  if (!n) return null;
  const ground = at === 'lowest' ? low : sum / n;
  // A datum just off a whole level is caught on it: a new map's flat ground lies 0.15 m under Ground (its floors stand
  // on it), and a copy Snapped there belongs on Ground, level with the buildings drawn there (its Fit pad closes the gap).
  // (SET_PIECE_GRID read here, not at load: setPieces.ts and this module import each other.)
  const L = SET_PIECE_GRID.levelHeight;
  const level = Math.round(ground / L) * L;
  // (v68) A building on a plinth: its datum that much over the ground (its steps come down to it).
  return { datum: (Math.abs(ground - level) <= LEVEL_CATCH ? level + 0 : ground) + plinthOf(def), low, high };
}

/** A Snap copy seated on the ground as made (its `seat` kept): the same object when it already sits there. */
export function reseated<P extends SetPiecePlacement>(t: TerrainData | null, p: P, def: SetPieceDefinition | undefined): P {
  if (!t || p.seat?.mode !== 'snap' || !isBuilt(def)) return p;
  const h = snapHeight(t, p, def, p.seat.at);
  if (!h) return p;
  const next = seatAt(p, h.datum);
  return next.z === p.z && (next.lift ?? 0) === (p.lift ?? 0) ? p : next;
}

/** Distance from a point to the nearest of some rectangles (0 inside or on one). */
function rectDistance(rects: readonly Rect[], x: number, z: number): number {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of rects) {
    const dx = Math.max(x0 - x, 0, x - x1);
    const dz = Math.max(z0 - z, 0, z - z1);
    best = Math.min(best, Math.hypot(dx, dz));
    if (best === 0) return 0;
  }
  return best;
}

/** Where a ground storey's cut starts, from its floor (structurePad): a little under the slab's top, so no hairline of a slope shows over it; ground the pad laid (STRUCTURE_UNDER below) stays whole. */
export const ROOM_CLEAR = -0.02;

/** One copy's shaping of the ground: heights (cm over the terrain's base) by vertex, and its basements' cuts. */
interface Pad {
  idx: number[];
  h: number[];
  cuts: GroundCut[];
}

/** The heights a copy's pad (Fit) or cut (Cut) gives the ground as made `t`: only vertices it changes. */
export function structurePad(t: TerrainData, p: Placed & Pick<SetPiecePlacement, 'ground'>, def: Built): Pad {
  const out: Pad = { idx: [], h: [], cuts: [] };
  const mode = p.ground;
  const datum = structureDatum(p);
  const fp = structureFootprint(p, def);
  // Basements always sink (Fit, Cut, Leave and baked copies alike): the surface over a basement's footprint is taken
  // out, from its floor's underside to just under the datum (the ground storey's slab covers it), so no ground crosses
  // a basement room.
  const L = SET_PIECE_GRID.levelHeight;
  for (const b of fp.basements) for (const [ax, az, bx, bz] of b.rects) out.cuts.push({ min: [ax, datum + b.z * L - 0.55, az], max: [bx, datum - 0.01, bz] });
  // Nor does ground cross a room over the datum (owner, 2026-12-13, a tunnel joins a building on any level): where a
  // hill, or the earth banked over a buried tunnel beside the building, would lie inside a floored storey, the surface
  // is taken out from its floor to its top (an upper storey's from its floor's own height: no sliver left
  // between two storeys' cuts). Ground the pad laid under the ground floor stays (the usual case: nothing cut).
  for (const r of fp.rooms) for (const [ax, az, bx, bz] of r.rects) out.cuts.push({ min: [ax, datum + r.z * L + (r.z > 0 ? -0.01 : ROOM_CLEAR), az], max: [bx, datum + (r.z + 1) * L - 0.01, bz] });
  if (mode !== 'fit' && mode !== 'cut') return out;
  const rects = [...fp.ground, ...fp.basements.flatMap((b) => b.rects)];
  if (!rects.length) return out;
  // (v68: under a plinth the ground is at the foot of its steps.)
  const want = Math.floor((datum - plinthOf(def) - STRUCTURE_UNDER - t.baseY) * 100);
  const s = t.spacing;
  const reach = mode === 'fit' ? BANK_MAX : 0;
  const x0 = Math.min(...rects.map((r) => r[0])) - reach;
  const z0 = Math.min(...rects.map((r) => r[1])) - reach;
  const x1 = Math.max(...rects.map((r) => r[2])) + reach;
  const z1 = Math.max(...rects.map((r) => r[3])) + reach;
  const c0 = Math.max(0, Math.ceil((x0 - 1e-6 - t.origin[0]) / s));
  const c1 = Math.min(t.cols - 1, Math.floor((x1 + 1e-6 - t.origin[0]) / s));
  const r0 = Math.max(0, Math.ceil((z0 - 1e-6 - t.origin[1]) / s));
  const r1 = Math.min(t.rows - 1, Math.floor((z1 + 1e-6 - t.origin[1]) / s));
  for (let r = r0; r <= r1; r++) {
    const z = t.origin[1] + r * s;
    for (let c = c0; c <= c1; c++) {
      const x = t.origin[0] + c * s;
      const i = r * t.cols + c;
      const h = t.heights[i]!;
      const d = rectDistance(rects, x, z);
      let to = h;
      if (d <= 1e-6) to = mode === 'fit' ? want : Math.min(h, want);
      else if (mode === 'fit') {
        // Eased back into the hill, further where the hill is far above or below: the bank stays walkable.
        const over = Math.min(BANK_MAX, Math.max(STRUCTURE_FIT_BLEND, (BANK * Math.abs(want - h)) / 100));
        if (d >= over) continue;
        to = Math.round(h + (want - h) * smooth(1 - d / over));
      }
      if (to === h) continue;
      out.idx.push(i);
      out.h.push(to);
    }
  }
  return out;
}

const padCache = new WeakMap<SetPiecePlacement, { def: SetPieceDefinition; t: TerrainData; pad: Pad }>();
function cachedPad(t: TerrainData, p: SetPiecePlacement, def: SetPieceDefinition & Built): Pad {
  const hit = padCache.get(p);
  if (hit && hit.def === def && hit.t === t) return hit.pad;
  const pad = structurePad(t, p, def);
  padCache.set(p, { def, t, pad });
  return pad;
}

/** The last ground worked out, by the ground as made: the same terrain object while no pad changed (MapMaker keeps its ground mesh). */
const shapedCache = new WeakMap<TerrainData, { key: string; terrain: TerrainData; cuts: GroundCut[] }>();

/**
 * The ground step: the ground as made with every structure copy's pad (Fit) or cut (Cut) worked in, and every
 * basement's ground cut (whatever its copy's ground). Copies are shaped in their order (a later pad over an earlier one
 * wins where they meet). The same terrain when no copy shapes it.
 */
export function withStructureGround(t: TerrainData, placements: readonly SetPiecePlacement[], pieces: ReadonlyMap<string, SetPieceDefinition>): { terrain: TerrainData; cuts: GroundCut[] } {
  const pads: Pad[] = [];
  for (const p of placements) {
    const def = pieces.get(p.piece);
    if (!isBuilt(def) || !shapesGround(p, def)) continue;
    const pad = cachedPad(t, p, def);
    if (pad.idx.length || pad.cuts.length) pads.push(pad);
  }
  if (!pads.length) return { terrain: t, cuts: [] };
  // What the pads do, as text: the same text gives the same terrain object back.
  const key = pads.map((d) => `${d.idx.join(',')}|${d.h.join(',')}|${d.cuts.map((c) => `${c.min.join(',')},${c.max.join(',')}`).join(';')}`).join('#');
  const hit = shapedCache.get(t);
  if (hit?.key === key) return { terrain: hit.terrain, cuts: hit.cuts };
  let heights: number[] | null = null;
  const cuts: GroundCut[] = [];
  for (const d of pads) {
    if (d.idx.length) heights ??= [...t.heights];
    for (let k = 0; k < d.idx.length; k++) heights![d.idx[k]!] = d.h[k]!;
    cuts.push(...d.cuts);
  }
  const terrain = heights ? { ...t, heights } : t;
  shapedCache.set(t, { key, terrain, cuts });
  return { terrain, cuts };
}

/** How far the ground as made comes up over a copy's datum inside its ground storey (m; 0 when it doesn't). */
export function groundThroughFloor(t: TerrainData, p: Placed, def: Built): number {
  const datum = structureDatum(p);
  // (Where a bay has no floor there is none to come through: porch steps stand in the ground.)
  const rects = groundStorey(def.building).flatMap((st) => rectsOf(p, def, st.noFloor?.length ? st.bays.filter((k) => !st.noFloor!.includes(k)) : st.bays));
  const s = t.spacing;
  let most = 0;
  for (const [x0, z0, x1, z1] of rects) {
    // Inside only (the outline's own vertices meet the walls' feet).
    const c0 = Math.max(0, Math.floor((x0 - t.origin[0]) / s) + 1);
    const c1 = Math.min(t.cols - 1, Math.ceil((x1 - t.origin[0]) / s) - 1);
    const r0 = Math.max(0, Math.floor((z0 - t.origin[1]) / s) + 1);
    const r1 = Math.min(t.rows - 1, Math.ceil((z1 - t.origin[1]) / s) - 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) most = Math.max(most, t.baseY + t.heights[r * t.cols + c]! / 100 - datum);
  }
  return Math.round(most * 100) / 100;
}

/** Issues of the map's structure copies: ground through a Leave copy's floor, a lift on a piece of tiles. */
export function structureIssues(doc: Pick<MapDocument, 'terrain' | 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (!def) continue;
    if (p.lift && def.parts.some((x) => x.kind === 'tile'))
      out.push({ severity: 'warning', code: 'structure.lift_tiles', message: `set piece ${p.id}: ${def.displayName}'s tiles stand on whole levels; its lift of ${p.lift} m moves only its other parts`, targetId: p.id });
    if (!doc.terrain || !isBuilt(def) || (p.ground ?? 'none') !== 'none' || (!p.seat && p.ground !== 'none')) continue;
    const up = groundThroughFloor(doc.terrain, p, def);
    if (up > 0.1) out.push({ severity: 'warning', code: 'structure.ground', message: `${def.displayName} (${p.id}): the ground comes up through its ground floor by ${up.toFixed(2)} m (Ground: Leave). Ground Cut or Fit fixes it`, targetId: p.id });
  }
  return out;
}

/** The ground as made with one copy's Fit pad written in (Bake into the ground): the terrain to store. Null when it changes nothing. */
export function bakedTerrain(t: TerrainData, p: SetPiecePlacement, def: SetPieceDefinition): TerrainData | null {
  if (!isBuilt(def)) return null;
  const pad = structurePad(t, { ...p, ground: 'fit' }, def);
  if (!pad.idx.length) return null;
  const heights = [...t.heights];
  for (let k = 0; k < pad.idx.length; k++) heights[pad.idx[k]!] = pad.h[k]!;
  return { ...t, heights };
}
