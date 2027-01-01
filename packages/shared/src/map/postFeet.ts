import type { TileCatalog } from './catalog.ts';
import { coreCatalog } from './catalog.ts';
import { buildMapGeometry, worldBoxBounds, type WorldBox } from './geometry.ts';
import { mapGroundBores } from './groundBore.ts';
import { withPathsLaid } from './paths.ts';
import type { MapDocument, SetPieceDefinition } from './schema.ts';
import { placePoint, setPiecePartId, type SetPieceExpansion } from './setPieces.ts';
import { FLOAT_TOLERANCE, supportBoxes, supportUnder, terrainUnderFloors } from './settle.ts';
import { structureDatum } from './structureGround.ts';
import { terrainHeightAt } from './terrain.ts';
import type { ValidationIssue } from './validate.ts';
import { derivationOf } from '../editor/building.ts';
import { pieceAsItStands } from '../editor/buildingJoins.ts';

/**
 * The posts under a building's overhang against the ground (owner, 2027-01-01: "Walls, posts and sloping supports must
 * visibly meet the floor or a fitted base"). They are made with the building, which knows nothing of the terrain: they
 * end at its own ground level, and where the ground falls away under the overhang their feet hang in the air (Fit, the
 * copy's ground step, levels the ground under the ground storey only). A warning: nothing is changed by the check itself.
 */
export interface HangingPosts {
  /** The building's placement. */
  placement: string;
  /** How many of its posts hang, and the furthest any of them does (m). */
  posts: number;
  gap: number;
  /** Where that one stands (world x, z). */
  at: [number, number];
}

/** The ground is looked at this far round a post's middle (m): its footing's half width. */
const ROUND = 0.3;

/** The buildings with posts whose feet hang more than FLOAT_TOLERANCE over the ground as played, and over all else there. */
export function hangingPosts(doc: MapDocument, ex: Pick<SetPieceExpansion, 'map'>, pieces: ReadonlyMap<string, SetPieceDefinition>, catalog: TileCatalog = coreCatalog): HangingPosts[] {
  const played = ex.map;
  if (!played.terrain || !doc.setPieces?.length) return [];
  const shown = new Set<string>();
  const feet: { p: string; x: number; y: number; z: number }[] = [];
  for (const p of doc.setPieces) {
    const bare = pieces.get(p.piece);
    if (!bare?.building || !derivationOf(bare)?.supports.some((q) => q.foot <= 0)) continue;
    const def = pieceAsItStands(doc, pieces, p)!;
    const d = derivationOf(def)!;
    if (!shown.size) for (const e of played.entities) if (e.kind === 'block') shown.add(e.id);
    // (A definition may hold parts of older days before the ones that are worked out.)
    const before = def.parts.length - d.parts.length;
    const seen = new Set<string>();
    d.parts.forEach((q, i) => {
      if (d.rules[i] !== 'support' || q.kind !== 'block' || q.pitch || q.roll || q.position[1] > 0.01 || !shown.has(setPiecePartId(p.id, i + before))) return;
      // (A post and its footing stand in one place.)
      const [x, , z] = placePoint(p, def, q.position);
      const key = `${x},${z}`;
      if (!seen.has(key)) feet.push({ p: p.id, x, y: structureDatum(p) + q.position[1], z });
      seen.add(key);
    });
  }
  if (!feet.length) return [];
  const near = (boxes: readonly WorldBox[], r: number): WorldBox[] =>
    boxes.filter((b) => {
      const { min, max } = worldBoxBounds(b);
      return feet.some((f) => f.x > min[0] - r && f.x < max[0] + r && f.z > min[2] - r && f.z < max[2] + r);
    });
  // The ground as played there: the paths laid, and kept under the floors near the posts.
  const laid = withPathsLaid(played, mapGroundBores(played, catalog).cuts);
  const ground = terrainUnderFloors(laid, near(buildMapGeometry(played, catalog), 3 * laid.terrain!.spacing + 2), catalog)!;
  const stands = near(supportBoxes(played), 1);
  const out = new Map<string, HangingPosts>();
  for (const f of feet) {
    // The lowest ground round its foot: none of it may show a gap.
    const round = [[0, 0], [-ROUND, -ROUND], [ROUND, -ROUND], [-ROUND, ROUND], [ROUND, ROUND]].map(([dx, dz]) => terrainHeightAt(ground, f.x + dx!, f.z + dz!));
    if (round.some((h) => h === null)) continue;
    const gap = f.y - Math.max(Math.min(...(round as number[])), supportUnder(stands, f.x, f.z, f.y, ''));
    if (gap <= FLOAT_TOLERANCE + 0.005) continue;
    const had = out.get(f.p);
    if (!had) out.set(f.p, { placement: f.p, posts: 1, gap, at: [f.x, f.z] });
    else {
      had.posts++;
      if (gap > had.gap) Object.assign(had, { gap, at: [f.x, f.z] });
    }
  }
  return [...out.values()];
}

/** The checks' warnings for hangingPosts: one per building, whose id leads the message (MapMaker shows the outliner's name for it). */
export function hangingPostIssues(found: readonly HangingPosts[]): ValidationIssue[] {
  return found.map((h) => ({
    severity: 'warning',
    code: 'structure.post_hangs',
    message: `${h.placement}: ${h.posts === 1 ? 'a post under its overhang hangs' : `${h.posts} posts under its overhang hang`} in the air, up to ${h.gap.toFixed(1)} m over the ground: Fit ground to it`,
    targetId: h.placement,
  }));
}
