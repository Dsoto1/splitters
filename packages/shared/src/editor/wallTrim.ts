/**
 * (STYLE-TRIM F1, docs/design/art/2026-12-29-style-trim/FORMAT.md) The trim of an upright block of a set piece of your own
 * that its maker marked as a wall (`wall.faces`): on each chosen face what the copy's style gives a building's walls, in the
 * same sizes (buildingTrim.ts TRIM), drawn only. The block stays the one thing that is stood on, hidden behind and shot at.
 *
 * What a face takes: plinth, damp and salt at its foot, the frieze (band) from 3.0 to 3.5 m over it, the cornice at its
 * top. Never a course, skirting, sills, lintels or pilasters: those need a building's floors, rooms and openings.
 * - A wall too low for the band has none; one that has no room for both (3.5 m, under a roof) has the band and no cornice.
 * - Damp is the wall itself, wet: the block's own material darkened, whatever role the style names; with a plinth, the
 *   plinth's own stone darkened, and the wall over it.
 * - At a corner where both faces are chosen the band goes round it. Where a marked wall goes on in the next one, so does
 *   the band; where one stands on another, no foot is drawn between them and no cornice.
 * - A wall with both its long faces chosen has the cornice's cap right across its top (a coping): a building has its roof
 *   there. Not where a block of the piece stands on all of it.
 */
import type { SetPieceBlockPart, SetPiecePart, WallFace } from '../map/schema.ts';
import type { z } from 'zod';
import { DAMP_WRAP, STAIN_KINDS, TRIM, brokenLine, dampStrips, lighten, type BuildingTrimStyle, type TrimKind, type TrimLook, wetLook } from './buildingTrim.ts';

type Block = z.infer<typeof SetPieceBlockPart>;
const EMBED = 0.01;
/** The end of a band, short of the block's own end face, so neither lies on the other. */
const SHORT = 0.002;
/** How far down from the wall's top its cornice reaches (a building's: the roof slab's thickness). */
const CORNICE = 0.5;
/** The cornice's cap stands this much over the wall's top (a building's covers its roof's edge; here it is stood on). */
const LIP = 0.01;
/** A wall is at least this high (as a building's: lower ones take no trim). */
export const WALL_TRIM_MIN = 1.5;

/** Why a block marked as a wall takes no trim, or null: its card says it. */
export function wallMarkIdle(b: Block): string | null {
  if (b.pitch || b.roll) return 'it is tilted';
  if (b.doorways?.length) return 'it has openings';
  if (b.glass) return 'it is glass';
  if (b.field) return 'it is a force field';
  if (b.behaviour !== 'solid') return 'it breaks or falls';
  if (b.startHidden) return 'it is hidden at the start';
  if (b.size[1] < WALL_TRIM_MIN) return `it is under ${WALL_TRIM_MIN} m high`;
  return null;
}

/** One trim box of a marked wall, in the piece's frame; `part`: the block's index. */
export interface WallTrimPiece {
  kind: TrimKind;
  part: number;
  block: Block;
  shade?: string;
  /** Where its texture starts (m up, the piece's frame): a pattern one band high shows whole repeats. */
  texFoot?: number;
  /** The way out of its wall [x, z] in the piece's frame, for damp and salt (buildingTrim.ts TrimPiece.stain). */
  stain?: readonly [number, number];
}

/** Each face's outward direction in the block's own frame, and whether it runs along x. */
const FACES: Readonly<Record<WallFace, { n: readonly [number, number]; alongX: boolean }>> = { front: { n: [0, 1], alongX: true }, back: { n: [0, -1], alongX: true }, right: { n: [1, 0], alongX: false }, left: { n: [-1, 0], alongX: false } };
/** The faces a wall's mark names, once its block is another one that stands as `way` turns its directions (map/setPieces.ts placedWallFaces): the same sides of it. */
export const facesTurned = (faces: readonly WallFace[], way: (n: readonly [number, number]) => readonly [number, number]): WallFace[] =>
  faces.map((f) => {
    const [x, z] = way(FACES[f].n);
    return (Object.keys(FACES) as WallFace[]).reduce((a, b) => (FACES[b].n[0] * x + FACES[b].n[1] * z > FACES[a].n[0] * x + FACES[a].n[1] * z ? b : a));
  });
const SIDES_OF: Readonly<Record<WallFace, readonly [WallFace, WallFace]>> = { front: ['left', 'right'], back: ['left', 'right'], right: ['back', 'front'], left: ['back', 'front'] };

/** The trim of every marked wall of a piece as `trim` gives it, `max` boxes at most. `shown`: whether a part is in this copy (its options, left-out parts). */
export function wallTrim(parts: readonly SetPiecePart[], trim: BuildingTrimStyle, max: number, shown: (part: number) => boolean = () => true): WallTrimPiece[] {
  const blocks = parts.flatMap((q, part) => (q.kind === 'block' && shown(part) && !q.pitch && !q.roll ? [{ part, q }] : []));
  const walls = parts.flatMap((q, part) => (q.kind === 'block' && q.wall && shown(part) && wallMarkIdle(q) === null ? [{ part, q }] : []));
  const out: WallTrimPiece[] = [];
  for (const { part, q } of walls) {
    const [w, h, d] = q.size;
    const [px, y0, pz] = q.position;
    const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
    /** A place of the block's own frame, in the piece's. */
    const at = (x: number, z: number): [number, number] => [px + x * c + z * s, pz - x * s + z * c];
    /** Whether another marked wall of the piece is there (`among`: any of these blocks). */
    const joined = (x: number, y: number, z: number, among: typeof walls = walls): boolean => {
      const [gx, gz] = at(x, z);
      return among.some(({ part: o, q: b }) => {
        if (o === part || y < b.position[1] || y > b.position[1] + b.size[1]) return false;
        const [dx, dz] = [gx - b.position[0], gz - b.position[2]];
        const [bc, bs] = [Math.cos(b.yaw), Math.sin(b.yaw)];
        return Math.abs(dx * bc - dz * bs) <= b.size[0] / 2 && Math.abs(dx * bs + dz * bc) <= b.size[2] / 2;
      });
    };
    const faces = new Set(q.wall!.faces);
    let capped = false;
    for (const f of q.wall!.faces) {
      const { n, alongX } = FACES[f];
      const half = (alongX ? w : d) / 2;
      const face = (alongX ? d : w) / 2;
      /** A box on this face: u along it, `proud` out of it, y over the block's foot. */
      const push = (kind: TrimKind, look: TrimLook, proud: number, ya: number, yb: number, opts: { shade?: string; own?: boolean; texFoot?: number; wrap?: boolean; span?: [number, number] } = {}) => {
        const mid = y0 + (ya + yb) / 2;
        const [u0, u1] = opts.span ?? ([-1, 1] as const).map((e) => {
          const beyond = e * (half + 0.02);
          // The next wall carries it on (its face in the same line): end to end.
          const inFace = (face - 0.02) * (alongX ? n[1] : n[0]);
          if (alongX ? joined(beyond, mid, inFace) : joined(inFace, mid, beyond)) return e * half;
          const next = SIDES_OF[f][e === -1 ? 0 : 1];
          if (!faces.has(next)) return e * (half - SHORT + (opts.wrap ? DAMP_WRAP : 0));
          // Round a corner: the front's and the back's bands go on over the ends of the sides'.
          return alongX ? e * (half + proud) : e * (half - EMBED - 0.001);
        }) as [number, number];
        if (out.length >= max || u1 - u0 < 0.02 || yb - ya < 0.01) return;
        const [a, b] = [face - EMBED, face + proud];
        const off = ((a + b) / 2) * (alongX ? n[1] : n[0]);
        const u = (u0 + u1) / 2;
        const [x, z] = alongX ? at(u, off) : at(off, u);
        const own = opts.own && q.material !== null;
        out.push({
          kind,
          part,
          block: { kind: 'block', position: [x, y0 + ya, z], size: alongX ? [u1 - u0, yb - ya, b - a] : [b - a, yb - ya, u1 - u0], yaw: q.yaw, material: own ? q.material : 'role' in look ? { role: look.role } : look.material, tint: own ? q.tint : 'role' in look ? null : (look.tint ?? null) } as Block,
          ...(opts.shade ?? look.shade ? { shade: opts.shade ?? look.shade } : {}),
          ...(opts.texFoot !== undefined ? { texFoot: opts.texFoot } : {}),
          ...(STAIN_KINDS.has(kind) ? { stain: [n[0] * c + n[1] * s, n[1] * c - n[0] * s] as const } : {}),
        });
      };
      const [ix, iz] = alongX ? [0, (face - 0.02) * n[1]] : [(face - 0.02) * n[0], 0];
      const foot = !joined(ix, y0 - 0.02, iz);
      const top = !joined(ix, y0 + h + 0.02, iz);
      const D = TRIM.damp;
      if (foot && trim.plinth) push('plinth', trim.plinth, TRIM.plinth.proud, -D.sink, TRIM.plinth.height);
      if (foot && trim.damp) {
        const wet = trim.damp.shade ?? D.shade;
        for (const q of dampStrips(trim.plinth ? TRIM.plinth.height : null)) {
          const shade = q.fade ? lighten(wet, q.fade) : wet;
          if (q.on === 'wall') push('damp', trim.damp, D.proud, q.y0, q.y1, { shade, own: true });
          else push('damp', trim.plinth!, TRIM.plinth.proud + D.proud, q.y0, q.y1, { shade: wetLook(trim.plinth!, shade), wrap: true });
        }
      }
      if (foot && trim.salt) for (const [u0, u1, share] of brokenLine(-half + SHORT, half - SHORT, part + face, alongX ? 'h' : 'v')) push('salt', trim.salt, TRIM.salt.proud, D.height, D.height + TRIM.salt.height * share, { span: [u0, u1] });
      const F = TRIM.frieze;
      const band = !!trim.frieze && h >= F.to - 1e-3;
      if (band) push('frieze', trim.frieze!, F.proud, F.from + F.inset, F.to - F.inset, { texFoot: y0 + F.from });
      const K = TRIM.cornice;
      if (top && trim.cornice && !(band && h - CORNICE < F.to - 1e-3)) {
        push('cornice', trim.cornice, K.proud, h - CORNICE, h - K.capFrom);
        push('cornice', trim.cornice, K.cap, h - K.capFrom, h + LIP);
        capped = true;
      }
    }
    // The coping, between the caps of the two long faces (and of an end that is chosen), level with them.
    const alongX = w >= d;
    const long: [WallFace, WallFace] = alongX ? ['front', 'back'] : ['right', 'left'];
    const [len, thick] = alongX ? [w, d] : [d, w];
    const over = (u: number) => (alongX ? joined(u, y0 + h + 0.02, 0, blocks) : joined(0, y0 + h + 0.02, u, blocks));
    if (capped && trim.cornice && out.length < max && long.every((f) => faces.has(f)) && ![-len / 2 + 0.02, 0, len / 2 - 0.02].every(over)) {
      const [e0, e1] = ([-1, 1] as const).map((e) => {
        const end: WallFace = alongX ? (e === 1 ? 'right' : 'left') : e === 1 ? 'front' : 'back';
        const u = e * (len / 2 + 0.02);
        if (alongX ? joined(u, y0 + h - 0.02, 0) : joined(0, y0 + h - 0.02, u)) return (e * len) / 2;
        return e * (len / 2 - (faces.has(end) ? EMBED : SHORT));
      }) as [number, number];
      const m = (e0 + e1) / 2;
      const [x, z] = alongX ? at(m, 0) : at(0, m);
      const look = trim.cornice;
      const across = thick - 2 * EMBED;
      out.push({ kind: 'cornice', part, block: { kind: 'block', position: [x, y0 + h - EMBED, z], size: alongX ? [e1 - e0, EMBED + LIP, across] : [across, EMBED + LIP, e1 - e0], yaw: q.yaw, material: 'role' in look ? { role: look.role } : look.material, tint: 'role' in look ? null : (look.tint ?? null) } as Block, ...(look.shade ? { shade: look.shade } : {}) });
    }
  }
  return out;
}
