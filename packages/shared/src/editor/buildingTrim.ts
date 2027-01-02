/**
 * MapMaker step 3b, the Trim pass (docs/MAPMAKER_DRESS.md section 4, "The parts that follow a style"): the look-only
 * trim a style gives a building made of parts. A style file names the kinds it wants under `building.trim`
 * (content/styles/<id>.json), each in a material role or a material of its own:
 *
 * - `course`: a string course at each floor above the ground, over the floor slab's edge (which otherwise shows as a
 *   band of the floor's material round the walls);
 * - `plinth`: a band round the foot of the ground storey's outside walls (stopping at doorways);
 * - `skirting`: a skirting board round every room's walls, on the inside (stopping at doorways);
 * - `sills` under windows and `lintels` over square windows and doorways, on the outside;
 * - `cornice`: a cornice under the roof, over the roof slab's edge (the band left out of 3.3);
 * - `pilasters`: flat piers on long outside walls (three bays or more in a line), at the bay lines between openings;
 * - (ART03-G1) `damp`: rising damp round the ground storey's outside walls, from below the ground up to the tide line
 *   (TRIM.damp.height over the ground, fixed: ART03-Q5), stopping at doorways, in its look darkened by a shade (by
 *   default TRIM.damp.shade: about a fifth darker, a little cool), fading out over its top 18 cm in thin steps back to
 *   the wall's own colour, so it has no top line;
 *   With a plinth it lies on that, in the plinth's own stone, and fades out up the wall over it (DYERS-TOOLS A);
 * - (ART03-G1) `salt`: a faint, broken line of salt just above the tide line (the style gives the pale look): short
 *   pieces of different heights with gaps between, laid out from where they stand (the same building, the same line);
 * - (ART02-G2) `frieze`: a band from the door head to the ceiling (TRIM.frieze.from to .to over each storey's floor),
 *   round the outline outside and on every inner wall face inside, stopping at openings that reach it; its texture
 *   starts at its own foot and start (WorldBox.texOrigin), so a band pattern one band high shows whole repeats.
 *
 * Damp and salt are weathering drawn from the building's own materials: no texture, no shader, nothing animated.
 *
 * A style without a kind makes none of it, and a style without `trim` makes nothing at all: every shipped style but
 * those that opt in, so no shipped map changes its picture. Trim is drawn only: it never collides, never reaches the
 * navmesh, and is not stored in the map (map/setPieces.ts setPieceTrim works it out as a building's copy is expanded,
 * map/geometry.ts draws it with the other trim). This module is pure: the building, what deriveBuilding made of it, and
 * the trim each storey wears in, boxes in the piece's own frame out.
 */
import type { BuildingData, SetPieceMaterialRole, SurfaceStyle } from '../map/schema.ts';
import { edgeSegments } from '../map/edgeShapes.ts';
import { BAY, BUILD_SLAB, STOREY, bayKey, ceilingBays, edgeAt, gridEdgeKey, insideOf, parseBay, ruleOn, type DerivedBuilding, type GridEdge } from './building.ts';
import { block, r3, type BlockPart } from './buildingShapes.ts';
import { SIDE_DIRS, type Side } from '../map/catalog.ts';

/** The trim kinds a style may give (content/styles/<id>.json `building.trim`; tools/content/setpieces.mjs reads this list). */
export const TRIM_KINDS = ['course', 'plinth', 'skirting', 'sills', 'lintels', 'cornice', 'pilasters', 'damp', 'salt', 'frieze'] as const;
export type TrimKind = (typeof TRIM_KINDS)[number];
/**
 * What one kind is made of: a material role of the building (its style's, its storey's, its Materials), or a material
 * of its own. `shade` (#rrggbb): multiplied onto the look's tint, so it only darkens (damp: the wall's own role, wet).
 */
export type TrimLook = ({ role: SetPieceMaterialRole } | { material: string; tint?: string | null }) & { shade?: string };
/** A style's trim: the kinds it gives, each in its look. */
export type BuildingTrimStyle = Partial<Record<TrimKind, TrimLook>>;

/** One trim box: a block in the piece's frame (its bottom's middle, its size), the kind, the storey, the part it dresses. */
export interface TrimPiece {
  kind: TrimKind;
  storey: number;
  /** The derived part (deriveBuilding's index) it stands on: its id in play is that part's (editor focus, levels). */
  part: number;
  block: BlockPart;
  /** A shade (#rrggbb) to multiply onto the tint its material resolves to (shadeTint), when its look darkens. */
  shade?: string;
  /**
   * (ART02-G2) A band's texture starts here (m up, the piece's frame) and at the box's own start along its wall, not at
   * the world's origin (WorldBox.texOrigin): a pattern one band high shows whole repeats wherever the band stands.
   */
  texFoot?: number;
  /** (DAMP-FOOT-DOTS) Damp and salt are stains, not mouldings: the way out of their wall [x, z], whose light their thin edges take (WorldBox.lit). */
  stain?: readonly [number, number];
}
/** The kinds that are stains on the wall itself (TrimPiece.stain). */
export const STAIN_KINDS: ReadonlySet<TrimKind> = new Set(['damp', 'salt']);

/** A tint darkened by a shade: the two multiplied (null: white), lower case #rrggbb. */
export function shadeTint(tint: string | null | undefined, shade: string): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  const t = tint ?? '#ffffff';
  return `#${[0, 1, 2].map((i) => Math.round((ch(t, i) * ch(shade, i)) / 255).toString(16).padStart(2, '0')).join('')}`;
}
/** A number 0..1 from integers (a small integer hash): the same inputs, the same number, on every machine. */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2f) ^ Math.imul(c + 0x165667b1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/**
 * (ART03-G1) A broken line along u0..u1 on a wall line (the salt): pieces TRIM.salt.piece to + spread m long, each its
 * own height (a share 0.4..1 of the band's), one piece in about TRIM.salt.gap left out. Laid from where each piece
 * starts (to the centimetre) and the line, so a building always gets the same line.
 */
export function brokenLine(u0: number, u1: number, line: number, o: 'h' | 'v'): [number, number, number][] {
  const S = TRIM.salt;
  const out: [number, number, number][] = [];
  const key = Math.round(line * 100) * 2 + (o === 'h' ? 0 : 1);
  for (let u = u0; u < u1 - 0.02; ) {
    const cm = Math.round(u * 100);
    const len = S.piece + S.spread * hash01(cm, key, 1);
    // (Inner ends on the centimetre, each piece stopping 2 mm short of the next, so boxes rounded to the millimetre never overlap.)
    const end = u1 - (u + len) < S.piece / 2 ? u1 : Math.round((u + len) * 100) / 100;
    if (hash01(cm, key, 2) >= 1 / S.gap) out.push([u, end === u1 ? u1 : end - 0.002, 0.4 + 0.6 * hash01(cm, key, 3)]);
    u = end;
  }
  return out;
}
/** A shade a share `f` of the way back to white (no darkening), for a fading edge. */
export function lighten(shade: string, f: number): string {
  return `#${[0, 1, 2].map((i) => { const c = parseInt(shade.slice(1 + 2 * i, 3 + 2 * i), 16); return Math.round(c + (255 - c) * f).toString(16).padStart(2, '0'); }).join('')}`;
}

/** One strip of damp: from and to over the ground, how far it has faded (0 to 1), and whether it lies on the plinth or on the wall. */
export interface DampStrip {
  y0: number;
  y1: number;
  fade: number;
  on: 'plinth' | 'wall';
}
/**
 * The strips of a damp foot, up from the ground: full to TRIM.damp.fade, then lighter in steps to the tide line. With a
 * plinth (`top`: its top over the ground; DYERS-TOOLS A) the plinth stands in the wet too: it is damp to its top, in its own
 * stone, and the fade runs up the wall over it; one as high as the tide line takes it all. Without, all on the wall, as it
 * was; the same number of strips either way.
 */
export function dampStrips(top: number | null): DampStrip[] {
  const D = TRIM.damp;
  const all = top !== null && top >= D.height + 0.002;
  const wet = top !== null && !all && top > 0.05 ? top : null;
  const from = wet ?? D.fade;
  const step = (D.height - from) / D.steps;
  const on = all ? 'plinth' : 'wall';
  // (On the plinth it ends 2 mm under its top, so the two never share a top face.)
  return [
    { y0: -D.sink, y1: wet === null ? from : from - 0.002, fade: 0, on: wet === null ? on : 'plinth' },
    ...Array.from({ length: D.steps }, (_, i): DampStrip => ({ y0: from + i * step, y1: from + (i + 1) * step, fade: (i + 1) / (D.steps + 1), on })),
  ];
}
/** What a strip of damp on the plinth is made of: the plinth's look, wet. */
export const wetLook = (plinth: TrimLook, shade: string): string => shadeTint(plinth.shade ?? null, shade);
/** How far damp on a plinth goes round the plinth's own ends, so that they are wet too: less than the 2.5 mm two walls' trims stand apart. */
export const DAMP_WRAP = 0.002;

/**
 * Sizes (m). `proud`: how far it stands out from the wall's face. Each band is let 1 cm into the wall (EMBED), so no
 * face of it lies on the wall's face. Heights differ from kind to kind, so two kinds never share a top face.
 */
export const TRIM = {
  course: { proud: 0.08 },
  plinth: { proud: 0.06, height: 0.45 },
  skirting: { proud: 0.03, height: 0.14 },
  sill: { proud: 0.13, height: 0.1, past: 0.12 },
  lintel: { proud: 0.07, height: 0.22, past: 0.18 },
  cornice: { proud: 0.1, cap: 0.21, capFrom: 0.16, capOver: 0.04 },
  pilaster: { proud: 0.12, width: 0.5, clear: 0.35 },
  /**
   * (ART03-G1) `height`: the tide line over the ground (fixed, ART03-Q5); `fade`: where its fade starts, in `steps`
   * thin bands each a step nearer the wall's colour; `shade`: the default darkening (about 18 to 22 %), blue kept most
   * (wet reads a little cool, not brown); `sink`: how far below the ground it starts.
   */
  damp: { proud: 0.012, height: 0.6, fade: 0.42, steps: 3, shade: '#c6cad4', sink: 0.02 },
  /** `height`: the tallest piece (each 40 to 100 % of it); pieces `piece` to `piece` + `spread` m long, one in `gap` left out. */
  salt: { proud: 0.016, height: 0.05, piece: 0.5, spread: 0.6, gap: 4 },
  /**
   * (ART02-G2) From the door head (3 m) to the ceiling (the floor slab's underside, 3.5 m), over the storey's floor;
   * drawn `inset` short of both (a lintel's foot is the door head, a pilaster's top and a cornice's or course's foot
   * the ceiling), its texture still laid from 3 m: a 0.5 m pattern loses a millimetre-thin edge, not a step.
   */
  frieze: { proud: 0.03, from: 3, to: 3.5, inset: 0.004 },
} as const;
const EMBED = 0.01;
/** A long wall, for pilasters: this many bay sides in a straight line, or more. */
export const PILASTER_RUN = 3;
/** The most trim boxes one building makes (a building also has at most 1024 parts). */
export const MAX_TRIM_PIECES = 2048;

/** Edge styles too low or too open for trim (half walls, railings, fences, bars). */
const NO_TRIM: ReadonlySet<string> = new Set(['none', 'half', 'railing', 'fence', 'bars', 'bars_gate', 'broken']);
/** Styles whose openings get a sill, and those that get a lintel (square heads only: an arch has its own voussoirs). */
const SILLS: ReadonlySet<string> = new Set(['window', 'window_sash', 'windows', 'windows_sash', 'windows_school', 'slit', 'window_arched', 'shutter']);
const LINTELS: ReadonlySet<string> = new Set(['window', 'window_sash', 'windows', 'windows_sash', 'windows_school', 'slit', 'shutter', 'door', 'door_room']);

/** An opening in a wall: along its run u0..u1 (m, the piece's frame), its bottom and top (m over the wall's foot). */
interface Hole {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  style: string;
}

/**
 * The openings an edge style cuts in a side `half` m each way, from its collision pieces (edgeSegments): the gaps
 * between them, each with its sill (0: down to the floor) and head. In the style's own frame (u from the side's middle).
 */
export function styleHoles(style: string, half: number, height: number, wall: number): Omit<Hole, 'style'>[] {
  const segs = edgeSegments(style as Parameters<typeof edgeSegments>[0], half, height, wall)
    .map(([a, b, y0, y1]) => [Math.max(-half, Math.min(a, b)), Math.min(half, Math.max(a, b)), y0, y1] as const)
    .filter(([a, b, y0, y1]) => b - a > 1e-3 && y1 - y0 > 1e-3);
  const gaps = (y: number): [number, number][] => {
    const cover = segs.filter((s) => s[2] <= y + 1e-6 && s[3] > y + 1e-6).sort((p, q) => p[0] - q[0]);
    const out: [number, number][] = [];
    let at = -half;
    for (const [a, b] of cover) {
      if (a > at + 0.2) out.push([at, a]);
      at = Math.max(at, b);
    }
    if (half > at + 0.2) out.push([at, half]);
    return out;
  };
  const out: Omit<Hole, 'style'>[] = [];
  for (const ys of [0.5, 1.2, 1.5, 2.2]) {
    if (ys >= height) continue;
    for (const [g0, g1] of gaps(ys)) {
      const uc = (g0 + g1) / 2;
      if (out.some((o) => uc > o.u0 && uc < o.u1)) continue;
      const over = segs.filter((s) => s[0] <= uc + 1e-6 && s[1] >= uc - 1e-6);
      const y0 = Math.max(0, ...over.filter((s) => s[3] <= ys + 1e-6).map((s) => s[3]));
      const y1 = Math.min(height, ...over.filter((s) => s[2] >= ys - 1e-6).map((s) => s[2]));
      // Its width at half its height.
      const [u0, u1] = gaps((y0 + y1) / 2).find(([a, b]) => a <= uc && b >= uc) ?? [g0, g1];
      out.push({ u0, u1, y0, y1 });
    }
  }
  return out.sort((p, q) => p.u0 - q.u0);
}

/** A wall block of a storey as the trim reads it. */
interface Wall {
  part: number;
  o: 'h' | 'v';
  /** Along: its ends (m); across: its faces (m). */
  a: number;
  b: number;
  c0: number;
  c1: number;
  y: number;
  h: number;
  holes: Hole[];
}

/**
 * The trim of a building: boxes in its own frame, each in its look's material (a role names the storey it is on, so a
 * storey's style and the upper rule reach it, map/setPieces.ts). `trimOf(z)`: the trim storey z wears (its style's).
 * `shared`: outline edges another building stands beyond, by storey (no outside trim there: it would stand in that
 * building's room).
 */
export function buildingTrim(b: BuildingData, d: Pick<DerivedBuilding, 'parts' | 'rules' | 'addresses' | 'posts'>, trimOf: (z: number) => BuildingTrimStyle | undefined, shared?: ReadonlyMap<number, ReadonlySet<string>>, low?: number): TrimPiece[] {
  const out: TrimPiece[] = [];
  const byZ = new Map(b.storeys.map((s) => [s.z, s] as const));
  // The wall blocks of each storey, by the storey their address names.
  const walls = new Map<number, Wall[]>();
  d.parts.forEach((q, i) => {
    const r = d.rules[i];
    if (q.kind !== 'block' || (r !== 'wall' && r !== 'opening')) return;
    const at = d.addresses[i]?.[0] ?? '';
    const z = Number(at.slice(0, at.indexOf(':')));
    if (!Number.isFinite(z)) return;
    const [x, y, zz] = q.position;
    const [w, h, dd] = q.size;
    const o = w >= dd ? 'h' : 'v';
    const [mid, across, len, thick] = o === 'h' ? [x, zz, w, dd] : [zz, x, dd, w];
    const holes: Hole[] = [];
    for (const dw of q.doorways ?? []) {
      for (const hole of styleHoles(dw.style, dw.half ?? len / 2, h - (dw.y ?? 0), thick)) {
        holes.push({ u0: mid + dw.at + hole.u0, u1: mid + dw.at + hole.u1, y0: hole.y0 + (dw.y ?? 0), y1: hole.y1 + (dw.y ?? 0), style: dw.style });
      }
    }
    (walls.get(z) ?? walls.set(z, []).get(z)!).push({ part: i, o, a: mid - len / 2, b: mid + len / 2, c0: across - thick / 2, c1: across + thick / 2, y: y, h, holes });
  });
  const posts = new Set(d.posts.filter((p) => p.look).map((p) => `${p.z}:${p.key}`));
  // A box along a line (o: the line's direction; at: across, from p0 to p1 off it), u0..u1 along, y0..y1 up.
  const push = (kind: TrimKind, z: number, part: number, look: TrimLook, o: 'h' | 'v', u0: number, u1: number, c0: number, c1: number, y0: number, y1: number, shade = look.shade, texFoot?: number) => {
    if (out.length >= MAX_TRIM_PIECES || u1 - u0 < 0.02 || y1 - y0 < 0.01) return;
    const [cA, cB] = [Math.min(c0, c1), Math.max(c0, c1)];
    const [x, zz, w, dd] = o === 'h' ? [(u0 + u1) / 2, (cA + cB) / 2, u1 - u0, cB - cA] : [(cA + cB) / 2, (u0 + u1) / 2, cB - cA, u1 - u0];
    const m = 'role' in look ? { role: look.role, storey: z } : { material: look.material, tint: look.tint ?? null };
    const q = block(x, y0, zz, w, y1 - y0, dd, 'trim');
    out.push({ kind, storey: z, part, block: { ...q, ...('role' in m ? { material: m } : { material: m.material, tint: m.tint }) } as BlockPart, ...(shade ? { shade } : {}), ...(texFoot !== undefined ? { texFoot } : {}), ...(STAIN_KINDS.has(kind) ? { stain: o === 'h' ? ([0, Math.sign(c1 - c0)] as const) : ([Math.sign(c1 - c0), 0] as const) } : {}) });
  };
  // Spans of u0..u1 left once the holes reaching down to `below` (m over the wall's foot) are cut out, `pad` m clear.
  const around = (u0: number, u1: number, holes: readonly Hole[], below: number, pad = 0): [number, number][] => {
    let spans: [number, number][] = [[u0, u1]];
    for (const hole of holes) {
      if (hole.y0 > below) continue;
      const [h0, h1] = [hole.u0 - pad, hole.u1 + pad];
      spans = spans.flatMap(([a, c]) => (h1 <= a || h0 >= c ? [[a, c] as [number, number]] : ([[a, h0], [h1, c]] as [number, number][]).filter(([p, q]) => q - p > 0.05)));
    }
    return spans;
  };
  /** Spans of u0..u1 left once the holes reaching up into ya..yb (m over the wall's foot) are cut out. */
  const clearOf = (u0: number, u1: number, holes: readonly Hole[], ya: number, yb: number): [number, number][] =>
    around(u0, u1, holes.filter((h) => h.y1 > ya + 0.01 && h.y0 < yb), Infinity);

  const zs = [...b.storeys].filter((s) => s.bays.length).map((s) => s.z).sort((p, q) => p - q);
  // (LONG-BUILDING) `low`: the building's lowest storey, where `b` is only what is round one of its sections.
  const lowest = low ?? zs[0];
  for (const z of zs) {
    const spec = trimOf(z);
    if (!spec || !Object.keys(spec).length) continue;
    const st = byZ.get(z)!;
    const bays = new Set(st.bays);
    const y0 = z * STOREY;
    const mine = walls.get(z) ?? [];
    const above = byZ.get(z + 1);
    const aboveBays = new Set(above?.bays ?? []);
    const aboveBare = new Set(above?.noFloor ?? []);
    const covered = ceilingBays(st, bays, b.roof !== 'none' && ruleOn(b, 'ceilings'));
    const roofed = (k: string) => !(aboveBays.has(k) && !aboveBare.has(k)) && covered.has(k);
    const sharedHere = shared?.get(z);

    // ---- Inside: skirting round every room, on each inner face of the storey's walls.
    if (spec.skirting) {
      for (const w of mine) {
        if (w.h < 1.5) continue;
        // The faces that are inside: an inner wall stands centred on its grid line (both faces), an outline wall just
        // inside the outline, its outer face on the line (deriveBuilding): the other face only.
        const onGrid = (v: number) => Math.abs(v - Math.round(v / BAY) * BAY) < 1e-3;
        const inner = onGrid((w.c0 + w.c1) / 2);
        const low = inner || !onGrid(w.c0);
        const high = inner || !onGrid(w.c1);
        // (Walls along z are a few millimetres lower, so where two meet in a corner their tops are never one plane.)
        const top = TRIM.skirting.height - (w.o === 'v' ? 0.005 : 0);
        for (const [u0, u1] of around(w.a, w.b, w.holes, 0.05)) {
          if (low) push('skirting', z, w.part, spec.skirting, w.o, u0, u1, w.c0 + EMBED, w.c0 - TRIM.skirting.proud, w.y, w.y + top);
          if (high) push('skirting', z, w.part, spec.skirting, w.o, u0, u1, w.c1 - EMBED, w.c1 + TRIM.skirting.proud, w.y, w.y + top);
        }
      }
    }

    // ---- (ART02-G2) Inside: the frieze on each inner face, as skirting finds them, where the wall reaches its top.
    const F = TRIM.frieze;
    if (spec.frieze) {
      for (const w of mine) {
        if (w.h < F.to - 1e-3) continue;
        const onGrid = (v: number) => Math.abs(v - Math.round(v / BAY) * BAY) < 1e-3;
        const inner = onGrid((w.c0 + w.c1) / 2);
        const low = inner || !onGrid(w.c0);
        const high = inner || !onGrid(w.c1);
        // (Along z a few millimetres lower at the top, as the skirting, so where two meet in a corner their tops are never one plane.)
        const drop = w.o === 'v' ? 0.005 : 0;
        for (const [u0, u1] of clearOf(w.a, w.b, w.holes, F.from, F.to)) {
          const [ya, yb] = [w.y + F.from + F.inset, w.y + F.to - F.inset - drop];
          if (low) push('frieze', z, w.part, spec.frieze, w.o, u0, u1, w.c0 + EMBED, w.c0 - F.proud, ya, yb, undefined, w.y + F.from);
          if (high) push('frieze', z, w.part, spec.frieze, w.o, u0, u1, w.c1 - EMBED, w.c1 + F.proud, ya, yb, undefined, w.y + F.from);
        }
      }
    }

    // ---- Outside: the storey's outline edges that have a wall on them.
    const outline: { e: GridEdge; s: 1 | -1; line: number; a: number; b: number; wall: Wall; holes: Hole[] }[] = [];
    for (const k of bays) {
      const [bx, by] = parseBay(k);
      for (const side of ['N', 'E', 'S', 'W'] as Side[]) {
        const [dx, dy] = SIDE_DIRS[side];
        if (bays.has(bayKey(bx + dx, by + dy))) continue;
        const e: GridEdge = side === 'N' ? { o: 'h', x: bx, y: by + 1 } : side === 'S' ? { o: 'h', x: bx, y: by } : side === 'E' ? { o: 'v', x: bx + 1, y: by } : { o: 'v', x: bx, y: by };
        if (sharedHere?.has(gridEdgeKey(e))) continue;
        if (NO_TRIM.has(edgeAt(st, bays, e).style)) continue;
        const s = insideOf(bays, e) as 1 | -1;
        const line = ((e.o === 'h' ? e.y : e.x) - 1) * BAY;
        const a = ((e.o === 'h' ? e.x : e.y) - 1) * BAY;
        // The wall block standing on it (a corner opening's block covers two edges; a wall split round its opening, several).
        const on = mine.filter((w) => w.o === e.o && w.h >= 1.5 && Math.abs((s === 1 ? w.c1 : w.c0) - line) < 1e-3 && w.b > a + 0.5 && w.a < a + BAY - 0.5);
        if (!on.length) continue;
        outline.push({ e, s, line, a, b: a + BAY, wall: on.find((w) => w.holes.length) ?? on[0]!, holes: on.flatMap((w) => w.holes).filter((h) => h.u1 > a && h.u0 < a + BAY) });
      }
    }
    outline.sort((p, q) => (p.e.o === q.e.o ? p.line - q.line || p.a - q.a : p.e.o === 'h' ? -1 : 1));
    // How a band's end meets the outline at a grid point: 1 an outside corner (it runs on round it), −1 an inside one
    // (it stops short, the other side's band filling the corner), 0 straight on. Only bands along x change length.
    const endOf = (o: { e: GridEdge; s: 1 | -1 }, dir: 1 | -1): 1 | -1 | 0 => {
      const { e, s } = o;
      // The bay inside the edge and the one outside it, then those one bay along.
      const [ix, iy] = e.o === 'h' ? [e.x, s === 1 ? e.y - 1 : e.y] : [s === 1 ? e.x - 1 : e.x, e.y];
      const [ox, oy] = e.o === 'h' ? [e.x, s === 1 ? e.y : e.y - 1] : [s === 1 ? e.x : e.x - 1, e.y];
      const [sx, sy] = e.o === 'h' ? [dir, 0] : [0, dir];
      const inNext = bays.has(bayKey(ix + sx, iy + sy));
      const outNext = bays.has(bayKey(ox + sx, oy + sy));
      return outNext ? -1 : inNext ? 0 : 1;
    };
    /** A band along each outline edge where `want` says, `proud` out from the face, y0..y1. */
    const band = (kind: TrimKind, look: TrimLook, proud: number, ya: number, yb: number, want: (o: (typeof outline)[number]) => boolean, cut?: (o: (typeof outline)[number]) => [number, number][], shade?: string, broken?: boolean, texFoot?: number) => {
      for (const o of outline) {
        if (!want(o)) continue;
        let [u0, u1] = [o.a, o.b];
        const [e0, e1] = [endOf(o, -1), endOf(o, 1)];
        if (o.e.o === 'h') {
          u0 -= e0 * proud;
          u1 += e1 * proud;
        } else {
          // (Along z a band stops just short of an outside corner, where the band along x runs on round it.)
          if (e0 === 1) u0 += EMBED + 0.001;
          if (e1 === 1) u1 -= EMBED + 0.001;
        }
        const spans = cut ? cut(o).map(([p, q]) => [Math.max(p, u0), Math.min(q, u1)] as [number, number]).filter(([p, q]) => q > p) : [[u0, u1] as [number, number]];
        for (const [p, q] of spans) {
          if (!broken) push(kind, z, o.wall.part, look, o.e.o, p, q, o.line - o.s * EMBED, o.line + o.s * proud, ya, yb, shade ?? look.shade, texFoot);
          else for (const [a, c, top] of brokenLine(p, q, o.line, o.e.o)) push(kind, z, o.wall.part, look, o.e.o, a, c, o.line - o.s * EMBED, o.line + o.s * proud, ya, ya + (yb - ya) * top, shade ?? look.shade);
        }
      }
    };

    // A string course at this floor (above the ground): over the floor slab's edge, the floor's top to its underside.
    if (spec.course && z > lowest!) band('course', spec.course, TRIM.course.proud, y0 - BUILD_SLAB, y0, () => true);
    // The plinth: round the ground storey's foot, from below the floor (and a raised floor's base) up, round doorways.
    // (Round the doorways: a raised floor's steps keep 1.5 m clear of the doorway's middle.)
    const footCut = (o: (typeof outline)[number]) => around(o.a - 1, o.b + 1, o.holes, 0.05, b.plinth ? Math.max(0, 1.5 - (o.holes[0] ? (o.holes[0].u1 - o.holes[0].u0) / 2 : 0)) : 0);
    if (spec.plinth && z === lowest) {
      const foot = y0 - BUILD_SLAB - (b.plinth ?? 0);
      band('plinth', spec.plinth, TRIM.plinth.proud, foot, y0 + TRIM.plinth.height, () => true, footCut);
    }
    // (ART03-G1) Damp and salt: round the ground storey's foot, by the ground (under a raised floor's base), at doorways cut as the plinth.
    if ((spec.damp || spec.salt) && z === lowest) {
      const ground = y0 - (b.plinth ?? 0);
      const D = TRIM.damp;
      if (spec.damp) {
        // Thin bands, each after the first a step back toward the wall's own colour (the last a quarter of the shade left).
        const wet = spec.damp.shade ?? D.shade;
        dampStrips(spec.plinth ? y0 + TRIM.plinth.height - ground : null).forEach((q, i) => {
          const shade = q.fade ? lighten(wet, q.fade) : wet;
          const from = i ? ground + q.y0 : y0 - BUILD_SLAB - (b.plinth ?? 0) - D.sink;
          if (q.on === 'wall') band('damp', spec.damp!, D.proud, from, ground + q.y1, () => true, footCut, shade);
          else band('damp', spec.plinth!, TRIM.plinth.proud + D.proud, from, ground + q.y1, () => true, (o) => footCut(o).map(([p, q2]) => [p - DAMP_WRAP, q2 + DAMP_WRAP]), wetLook(spec.plinth!, shade));
        });
      }
      if (spec.salt) band('salt', spec.salt, TRIM.salt.proud, ground + D.height, ground + D.height + TRIM.salt.height, () => true, footCut, undefined, true);
    }
    // The cornice under the roof: over the roof slab's edge, where the bay inside has the roof over it.
    if (spec.cornice) {
      const top = y0 + STOREY;
      const inBay = (o: (typeof outline)[number]) => bayKey(o.e.o === 'h' ? o.e.x : o.s === 1 ? o.e.x - 1 : o.e.x, o.e.o === 'v' ? o.e.y : o.s === 1 ? o.e.y - 1 : o.e.y);
      const want = (o: (typeof outline)[number]) => roofed(inBay(o));
      band('cornice', spec.cornice, TRIM.cornice.proud, top - BUILD_SLAB, top - TRIM.cornice.capFrom, want);
      band('cornice', spec.cornice, TRIM.cornice.cap, top - TRIM.cornice.capFrom, top + TRIM.cornice.capOver, want);
    }
    // Pilasters on long walls: at the bay lines inside a straight run of PILASTER_RUN sides or more, clear of openings and posts.
    // (Worked out before the frieze, which ends at them, so that its pattern is whole where one sees it.)
    const piers: { wall: (typeof outline)[number]; u: number; ya: number; yb: number }[] = [];
    if (spec.pilasters) {
      const byLine = new Map<string, (typeof outline)[number][]>();
      for (const o of outline) {
        const k = `${o.e.o}${o.line}:${o.s}`;
        (byLine.get(k) ?? byLine.set(k, []).get(k)!).push(o);
      }
      for (const list of byLine.values()) {
        list.sort((p, q) => p.a - q.a);
        let run: (typeof outline)[number][] = [];
        const flush = () => {
          if (run.length >= PILASTER_RUN) {
            for (let i = 1; i < run.length; i++) {
              const [l, r] = [run[i - 1]!, run[i]!];
              const u = r.a;
              const X = l.e.o === 'h' ? Math.round(u / BAY) + 1 : Math.round(l.line / BAY) + 1;
              const Y = l.e.o === 'h' ? Math.round(l.line / BAY) + 1 : Math.round(u / BAY) + 1;
              if (posts.has(`${z}:${bayKey(X, Y)}`)) continue;
              const half = TRIM.pilaster.width / 2;
              if ([...l.holes, ...r.holes].some((h) => h.u1 > u - half - TRIM.pilaster.clear && h.u0 < u + half + TRIM.pilaster.clear)) continue;
              const ya = Math.max(l.wall.y, r.wall.y);
              const yb = Math.min(l.wall.y + l.wall.h, r.wall.y + r.wall.h);
              piers.push({ wall: l, u, ya, yb });
            }
          }
          run = [];
        };
        for (const o of list) {
          if (run.length && Math.abs(run[run.length - 1]!.b - o.a) > 1e-3) flush();
          run.push(o);
        }
        flush();
      }
    }
    // (ART02-G2) The frieze outside: round the outline from the door head to the ceiling, stopping at openings reaching it.
    if (spec.frieze) {
      const reach = (o: (typeof outline)[number]) => {
        const pier = piers.filter((q) => q.wall.e.o === o.e.o && q.wall.s === o.s && Math.abs(q.wall.line - o.line) < 1e-3).map((q): Hole => ({ u0: q.u - TRIM.pilaster.width / 2, u1: q.u + TRIM.pilaster.width / 2, y0: 0, y1: STOREY, style: 'pier' }));
        return clearOf(o.a - 1, o.b + 1, [...o.holes.map((h) => ({ ...h, y0: h.y0 + o.wall.y - y0, y1: h.y1 + o.wall.y - y0 })), ...pier], F.from, F.to);
      };
      band('frieze', spec.frieze, F.proud, y0 + F.from + F.inset, y0 + F.to - F.inset, (o) => o.wall.y + o.wall.h >= y0 + F.to - 1e-3, reach, undefined, false, y0 + F.from);
    }
    // Sills and lintels of the openings on the outline.
    for (const o of outline) {
      for (const hole of o.holes) {
        const w = o.wall;
        if (spec.sills && SILLS.has(hole.style) && hole.y0 > 0.3) {
          const yt = w.y + hole.y0;
          push('sills', z, w.part, spec.sills, o.e.o, hole.u0 - TRIM.sill.past, hole.u1 + TRIM.sill.past, o.line - o.s * EMBED, o.line + o.s * TRIM.sill.proud, yt - TRIM.sill.height, yt);
        }
        if (spec.lintels && LINTELS.has(hole.style) && hole.y1 < w.h - TRIM.lintel.height - 0.02) {
          const yb = w.y + hole.y1;
          push('lintels', z, w.part, spec.lintels, o.e.o, hole.u0 - TRIM.lintel.past, hole.u1 + TRIM.lintel.past, o.line - o.s * EMBED, o.line + o.s * TRIM.lintel.proud, yb, yb + TRIM.lintel.height);
        }
      }
    }
    const half = TRIM.pilaster.width / 2;
    for (const { wall: l, u, ya, yb } of piers) push('pilasters', z, l.wall.part, spec.pilasters!, l.e.o, u - half, u + half, l.line - l.s * EMBED, l.line + l.s * TRIM.pilaster.proud, ya, yb);
  }
  for (const p of out) p.block.position = p.block.position.map(r3) as [number, number, number];
  return out;
}
