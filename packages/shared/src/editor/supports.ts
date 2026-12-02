import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { boxBounds, boxQuat, buildMapGeometry, quatRotate, type WorldBox } from '../map/geometry.ts';
import { expandSetPieces, setPiecePartId, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { MapEntity, type MapDocument, type MapGroup } from '../map/schema.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import type { EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import type { Selection } from './operations.ts';

/**
 * Add supports… (MapMaker's selection menu and inspector, beside Fit ground, Settle and Cut ground; MapMaker phase 0,
 * docs/MAPMAKER_PARTS.md "supports to the ground"; docs/BUILDING_KIT.md "Supports"). Owner, 2026-12-02: a building
 * hanging half over a mountain needs supports under the overhang.
 *
 * For the selected tiles, set pieces and blocks: the hanging floor area (a floor with nothing built under it within a
 * storey and the ground more than HANG below) gets posts on its outer edge, at the corners and every `spacing` metres
 * (one or two 4 m bays), each running down to the ground as made (terrainHeightAt) or the first floor below, a
 * footing at its foot, a beam under the floor's edge between posts, knee braces where the drop is over 3 m and cross
 * bracing on tall runs. All of it is ordinary blocks in one new group ("Supports"), added in one undo step: it works on
 * tiles, set pieces and blocks today, with no map format change, and a click on any of it picks the lot (Delete takes
 * it away again). The parts phase (2, "Adapting") derives the same supports and refits them when the ground changes.
 *
 * Collision (owner's decision 5: braces stop shots and grenades always, movement only below 2.2 m): a block collides
 * with everything, so braces are kept out of walking space instead: every brace's lowest point is at least
 * BRACE_CLEAR over the ground under it (knee braces shrink or go; cross bracing stops above it). Bots: posts are thin
 * and stand on the outer edge only, so the navmesh under an overhang stays open.
 */

export const SUPPORT_STYLES = ['timber', 'stone', 'steel', 'concrete'] as const;
export type SupportStyle = (typeof SUPPORT_STYLES)[number];
export const SUPPORT_STYLE_LABELS: Record<SupportStyle, string> = { timber: 'Timber', stone: 'Stone', steel: 'Steel', concrete: 'Concrete' };

interface StyleDef {
  /** Post width (square), beam height and width, brace width, footing width and height (m). */
  post: number;
  beam: readonly [number, number];
  brace: number;
  footing: readonly [number, number];
  /** Library materials: post and beam, braces, footing. */
  material: string;
  braceMaterial: string;
  footingMaterial: string;
}

export const SUPPORT_STYLE_DEFS: Record<SupportStyle, StyleDef> = {
  timber: { post: 0.3, beam: [0.3, 0.25], brace: 0.16, footing: [0.7, 0.3], material: 'core.oak_beam', braceMaterial: 'core.oak_beam', footingMaterial: 'core.pbr_concrete' },
  stone: { post: 0.6, beam: [0.45, 0.45], brace: 0.3, footing: [1.0, 0.35], material: 'core.stone_trim', braceMaterial: 'core.stone_trim', footingMaterial: 'core.stone_trim' },
  steel: { post: 0.25, beam: [0.3, 0.2], brace: 0.12, footing: [0.6, 0.25], material: 'core.pbr_steel', braceMaterial: 'core.pbr_steel', footingMaterial: 'core.pbr_concrete' },
  concrete: { post: 0.45, beam: [0.4, 0.35], brace: 0.25, footing: [0.9, 0.3], material: 'core.pbr_concrete', braceMaterial: 'core.pbr_concrete', footingMaterial: 'core.pbr_concrete_dark' },
};

export interface SupportOptions {
  style?: SupportStyle;
  /** Metres between posts along an edge: one bay (4) or two (8); 2 to 8. */
  spacing?: number;
  /** Knee braces over 3 m and cross bracing on tall runs. */
  braces?: boolean;
}

export const SUPPORT_SPACING = { min: 2, max: 8, bay: 4 } as const;
/** A floor this far over the ground (m), with nothing built under it within a storey, hangs. */
export const HANG = 0.3;
/** Knee braces where a post's drop is over this (m). */
export const KNEE_DROP = 3;
/** Cross bracing between two posts both dropping more than this (m). */
export const CROSS_DROP = 6;
/** The lowest a brace comes to the ground under it (m): movement passes under (decision 5: braces stop bodies only below 2.2 m). */
export const BRACE_CLEAR = 2.25;
/** The names the added blocks carry (and how an earlier Add supports is recognised). */
export const SUPPORT_NAMES = { post: 'Support post', beam: 'Support beam', brace: 'Support brace', footing: 'Support footing' } as const;
const NAMES = new Set<string>(Object.values(SUPPORT_NAMES));

/** The most blocks one Add supports makes (a group holds 2,048). */
const MAX_BLOCKS = 2000;
/** The deepest a post runs (m). */
const MAX_DROP = 96;
/** A block is at most 32 m tall: longer posts are stacked. */
const MAX_BLOCK_H = 32;

interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
  bottom: number;
  box: WorldBox;
}

interface Post {
  x: number;
  z: number;
  /** The floor's underside it holds up, and what it stands on (the ground or a floor's top). */
  top: number;
  foot: number;
  onGround: boolean;
  /** The outer edges it is on: "x|z:<coord>:<top>". */
  lines: Set<string>;
}

type Block = Extract<MapEntity, { kind: 'block' }>;

export interface SupportsResult {
  command: EditCommand;
  group: MapGroup;
  posts: number;
  beams: number;
  braces: number;
  footings: number;
  /** The longest post (m). */
  deepest: number;
}

const r2 = (v: number) => Math.round(v * 1000) / 1000;

function isQuarter(yaw: number | undefined): boolean {
  if (!yaw) return true;
  const q = yaw / (Math.PI / 2);
  return Math.abs(q - Math.round(q)) < 1e-6;
}

function inFootprint(b: WorldBox, x: number, z: number, pad = 0): boolean {
  const bb = boxBounds(b);
  return x >= bb.min[0] - pad && x <= bb.max[0] + pad && z >= bb.min[2] - pad && z <= bb.max[2] + pad;
}

/** A block (position, size, tilt) whose long axis runs between two points (m); tilted by pitch or roll at most 45° (the rest: the block lies along the other axis). */
export function strutBlock(a: readonly [number, number, number], b: readonly [number, number, number], width: number, along: 'x' | 'z'): { position: [number, number, number]; size: [number, number, number]; pitch?: number; roll?: number } {
  const mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const dh = along === 'x' ? b[0] - a[0] : b[2] - a[2];
  const dy = b[1] - a[1];
  const len = Math.hypot(dh, dy);
  // Upright (its height the long side) when it is steeper than 45°, else lying (its width or depth the long side).
  const upright = Math.abs(dy) >= Math.abs(dh);
  const want: [number, number, number] = along === 'x' ? [dh / len, dy / len, 0] : [0, dy / len, dh / len];
  const axis: [number, number, number] = upright ? [0, 1, 0] : along === 'x' ? [1, 0, 0] : [0, 0, 1];
  const angle = upright ? Math.atan2(Math.abs(dh), Math.abs(dy)) : Math.atan2(Math.abs(dy), Math.abs(dh));
  // The sign whose turned long axis points along the strut (either way along it).
  let best = 0;
  let bestDot = -1;
  for (const s of [1, -1]) {
    const q = along === 'x' ? boxQuat(0, 0, s * angle) : boxQuat(0, s * angle, 0);
    const v = quatRotate(q, axis[0], axis[1], axis[2]);
    const dot = Math.abs(v[0] * want[0] + v[1] * want[1] + v[2] * want[2]);
    if (dot > bestDot) {
      bestDot = dot;
      best = s * angle;
    }
  }
  const size: [number, number, number] = upright ? [width, len, width] : along === 'x' ? [len, width, width] : [width, width, len];
  // A block's position is the middle of its bottom face (before the tilt, which turns it about its centre).
  const position: [number, number, number] = [mid[0], mid[1] - size[1] / 2, mid[2]];
  const tilt = Math.abs(best) < 1e-9 ? {} : along === 'x' ? { roll: best } : { pitch: best };
  return { position, size, ...tilt };
}

/**
 * Add supports under the selection's hanging floors (see the file's note): one batch (the blocks and their group),
 * one undo step.
 */
export function addSupportsCommand(
  doc: MapDocument,
  sel: Selection,
  options: SupportOptions = {},
  catalog: TileCatalog = coreCatalog,
  library: SetPieceLibrary = builtInSetPieces(),
): SupportsResult | { error: string } {
  const style = SUPPORT_STYLE_DEFS[options.style ?? 'timber'];
  const spacing = Math.max(SUPPORT_SPACING.min, Math.min(SUPPORT_SPACING.max, options.spacing ?? SUPPORT_SPACING.bay));
  const braces = options.braces ?? true;
  const levelHeight = doc.classicStructure.levelHeight;
  const ids = new Set([...sel.tiles, ...sel.entities]);
  const pieces = sel.setPieces ?? [];
  if (!ids.size && !pieces.length) return { error: 'nothing selected' };
  const prefixes = pieces.map((p) => setPiecePartId(p, 0).slice(0, -1));
  const mine = (id: string) => ids.has(id) || prefixes.some((p) => id.startsWith(p));
  const geo = buildMapGeometry(expandSetPieces(doc, library, catalog).map, catalog);
  const rects: Rect[] = [];
  for (const b of geo) {
    if (b.kind !== 'floor' || b.pitch || b.roll || !isQuarter(b.yaw) || !mine(b.sourceId)) continue;
    const bb = boxBounds(b);
    if (bb.max[0] - bb.min[0] < 0.5 || bb.max[2] - bb.min[2] < 0.5) continue;
    rects.push({ x0: bb.min[0], x1: bb.max[0], z0: bb.min[2], z1: bb.max[2], top: bb.max[1], bottom: bb.min[1], box: b });
  }
  if (!rects.length) return { error: 'the selection has no floors (select tiles, a set piece or blocks with a floor)' };
  const built = new Set(doc.entities.filter((e) => e.kind === 'block' && e.name && NAMES.has(e.name)).map((e) => e.id));
  // What can carry a post: anything built (not props, trim or barriers), and not the supports already there.
  const solid = geo.filter((b) => b.kind !== 'prop' && b.kind !== 'trim' && b.kind !== 'barrier' && !built.has(b.sourceId));
  const t = doc.terrain ?? null;
  /** The ground's height at a point, or null off the terrain. */
  const groundAt = (x: number, z: number) => (t ? terrainHeightAt(t, x, z) : null);
  /** The highest top built under a point, below `y` (null: none). */
  const builtUnder = (x: number, z: number, y: number, skip: WorldBox | null) => {
    let best: number | null = null;
    for (const b of solid) {
      if (b === skip) continue;
      const bb = boxBounds(b);
      if (bb.max[1] > y + 0.05 || bb.max[1] < y - MAX_DROP) continue;
      if (x < bb.min[0] || x > bb.max[0] || z < bb.min[2] || z > bb.max[2]) continue;
      if (best === null || bb.max[1] > best) best = bb.max[1];
    }
    return best;
  };
  // Supports already under these floors: Add supports again would double them.
  for (const e of doc.entities) {
    if (e.kind !== 'block' || !built.has(e.id)) continue;
    if (rects.some((r) => e.position[0] >= r.x0 - 0.5 && e.position[0] <= r.x1 + 0.5 && e.position[2] >= r.z0 - 0.5 && e.position[2] <= r.z1 + 0.5 && e.position[1] < r.bottom))
      return { error: 'it has supports already: click them (the group is picked whole) and Delete, then Add supports again' };
  }

  const inset = style.post / 2 + 0.02;
  /** Another selected floor at about this height covers the point (so an edge there is inside the build, not its outer edge). */
  const covered = (x: number, z: number, top: number, self: Rect) => rects.some((r) => r !== self && Math.abs(r.top - top) < 0.3 && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  const posts: Post[] = [];
  let deepest = 0;
  const addPost = (x: number, z: number, r: Rect, line: string) => {
    const found = posts.find((p) => Math.abs(p.top - r.bottom) < 0.3 && Math.hypot(p.x - x, p.z - z) < Math.max(0.6, style.post * 1.5));
    if (found) {
      found.lines.add(line);
      return;
    }
    // Hanging: nothing built under it within a storey, and the ground (if any) more than HANG below.
    const under = builtUnder(x, z, r.bottom, r.box);
    if (under !== null && r.bottom - under <= levelHeight + 0.05) return;
    const g = groundAt(x, z);
    const foot = Math.max(under ?? -Infinity, g ?? -Infinity);
    if (!Number.isFinite(foot) || r.bottom - foot <= HANG || r.bottom - foot > MAX_DROP) return;
    posts.push({ x, z, top: r.bottom, foot, onGround: g !== null && g >= (under ?? -Infinity), lines: new Set([line]) });
    deepest = Math.max(deepest, r.bottom - foot);
  };
  for (const r of rects) {
    // The four edges: each with its outward normal, run along x or z.
    const edges: { axis: 'x' | 'z'; fixed: number; from: number; to: number; nx: number; nz: number; inFixed: number }[] = [
      { axis: 'x', fixed: r.z0, from: r.x0, to: r.x1, nx: 0, nz: -1, inFixed: r.z0 + inset },
      { axis: 'x', fixed: r.z1, from: r.x0, to: r.x1, nx: 0, nz: 1, inFixed: r.z1 - inset },
      { axis: 'z', fixed: r.x0, from: r.z0, to: r.z1, nx: -1, nz: 0, inFixed: r.x0 + inset },
      { axis: 'z', fixed: r.x1, from: r.z0, to: r.z1, nx: 1, nz: 0, inFixed: r.x1 - inset },
    ];
    for (const e of edges) {
      const a = e.from + inset;
      const b = e.to - inset;
      if (b < a) continue;
      const n = Math.max(1, Math.ceil((b - a) / spacing - 1e-6));
      const line = `${e.axis}:${r2(e.inFixed)}:${r2(r.bottom)}`;
      for (let i = 0; i <= n; i++) {
        const u = a + ((b - a) * i) / n;
        const ex = e.axis === 'x' ? u : e.fixed;
        const ez = e.axis === 'x' ? e.fixed : u;
        // Inside the build on this side: no post.
        if (covered(ex + e.nx * 0.25, ez + e.nz * 0.25, r.top, r)) continue;
        addPost(e.axis === 'x' ? u : e.inFixed, e.axis === 'x' ? e.inFixed : u, r, line);
      }
    }
  }
  if (!posts.length) return { error: 'nothing hangs: every floor selected has the ground or a storey under it (Fit ground closes a small gap)' };

  const blocks: Block[] = [];
  const block = (name: string, position: [number, number, number], size: [number, number, number], material: string, tilt: { pitch?: number; roll?: number } = {}) =>
    blocks.push(MapEntity.parse({ id: newId('block'), kind: 'block', name, position: position.map(r2), size: size.map(r2), material, ...tilt }) as Block);
  let footings = 0;
  for (const p of posts) {
    // The post, stacked where it runs past a block's 32 m.
    let y = p.foot;
    while (p.top - y > 1e-3) {
      const h = Math.min(MAX_BLOCK_H, p.top - y);
      block(SUPPORT_NAMES.post, [p.x, y, p.z], [style.post, h, style.post], style.material);
      y += h;
    }
    const [fw, fh] = style.footing;
    if (p.onGround && t) {
      // Down to the lowest ground under the footing, a little proud of the ground at the post.
      const low = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([sx, sz]) => groundAt(p.x + (sx! * fw) / 2, p.z + (sz! * fw) / 2) ?? p.foot));
      const bottom = low - 0.1;
      block(SUPPORT_NAMES.footing, [p.x, bottom, p.z], [fw, Math.min(MAX_BLOCK_H, p.foot + Math.min(0.15, fh) - bottom), fw], style.footingMaterial);
    } else {
      // On a floor: a plate on it.
      block(SUPPORT_NAMES.footing, [p.x, p.foot, p.z], [fw * 0.8, 0.1, fw * 0.8], style.footingMaterial);
    }
    footings++;
  }
  // Beams under the floor's outer edges, between neighbouring posts on the same edge.
  const [beamH, beamW] = style.beam;
  let beams = 0;
  let braceCount = 0;
  const lines = new Map<string, Post[]>();
  for (const p of posts) for (const l of p.lines) lines.set(l, [...(lines.get(l) ?? []), p]);
  for (const [line, on] of lines) {
    const axis = line[0] as 'x' | 'z';
    const along = (p: Post) => (axis === 'x' ? p.x : p.z);
    on.sort((a, b) => along(a) - along(b));
    for (let i = 0; i + 1 < on.length; i++) {
      const a = on[i]!;
      const b = on[i + 1]!;
      const d = along(b) - along(a);
      if (d > spacing + style.post + 0.1) continue;
      const top = Math.min(a.top, b.top);
      const mid = (along(a) + along(b)) / 2;
      const len = d + style.post;
      if (axis === 'x') block(SUPPORT_NAMES.beam, [mid, top - beamH, a.z], [len, beamH, beamW], style.material);
      else block(SUPPORT_NAMES.beam, [a.x, top - beamH, mid], [beamW, beamH, len], style.material);
      beams++;
      if (!braces) continue;
      const under = top - beamH;
      // Knee braces from each post up to the beam, where the drop is over 3 m, clear of anyone walking under.
      for (const [p, dir] of [[a, 1], [b, -1]] as const) {
        const drop = p.top - p.foot;
        if (drop <= KNEE_DROP) continue;
        const k = Math.min(0.9, drop - beamH - BRACE_CLEAR, d / 2 - style.post);
        if (k < 0.35) continue;
        const h0 = along(p) + dir * (style.post / 2);
        const from: [number, number, number] = axis === 'x' ? [h0, under - k, p.z] : [p.x, under - k, h0];
        const to: [number, number, number] = axis === 'x' ? [h0 + dir * k, under, p.z] : [p.x, under, h0 + dir * k];
        const s = strutBlock(from, to, style.brace, axis);
        block(SUPPORT_NAMES.brace, s.position, s.size, style.braceMaterial, { pitch: s.pitch, roll: s.roll });
        braceCount++;
      }
      // Cross bracing on a tall run: an X between the posts, from under the knees down to clear of the ground.
      if (a.top - a.foot > CROSS_DROP && b.top - b.foot > CROSS_DROP) {
        const hi = under - 1.0;
        const lo = Math.max(a.foot, b.foot) + BRACE_CLEAR + 0.15;
        if (hi - lo < 1.5) continue;
        const u0 = along(a) + style.post / 2;
        const u1 = along(b) - style.post / 2;
        const at = (u: number, y: number): [number, number, number] => (axis === 'x' ? [u, y, a.z] : [a.x, y, u]);
        for (const [p0, p1] of [[at(u0, lo), at(u1, hi)], [at(u0, hi), at(u1, lo)]] as const) {
          const s = strutBlock(p0, p1, style.brace, axis);
          block(SUPPORT_NAMES.brace, s.position, s.size, style.braceMaterial, { pitch: s.pitch, roll: s.roll });
          braceCount++;
        }
      }
    }
  }
  if (blocks.length > MAX_BLOCKS) return { error: `that would be ${blocks.length} blocks (${MAX_BLOCKS} at most): select less, or space the posts wider` };
  const group: MapGroup = { id: newId('group'), name: 'Supports', members: blocks.map((b) => b.id) };
  const command: EditCommand = {
    kind: 'batch',
    commands: [
      { kind: 'addEntities', entities: blocks },
      { kind: 'setGroups', before: doc.groups ?? null, after: [...(doc.groups ?? []), group] },
    ],
  };
  return { command, group, posts: posts.length, beams, braces: braceCount, footings, deepest: Math.round(deepest * 100) / 100 };
}
