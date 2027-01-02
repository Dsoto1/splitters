/**
 * What one linked copy of a structure has otherwise than the others, as its card lists it, each with its way back
 * (docs/MAPMAKER_BLOCKS.md 1.2: "This copy differs: 2 walls, 1 material, 2 parts"). Plain data and commands, no DOM.
 */
import { coreMaterials } from '../map/materials.ts';
import { DOOR_STYLE_LABELS, GLASS_KIND_LABELS, SET_PIECE_ROLES, type DoorStyle, type GlassKind, type MapDocument, type SetPiecePlacement, type SetPieceRole, type SetPieceRoleValues, type SurfaceStyle } from '../map/schema.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { piecesFor, placementPack, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { EDGE_STYLE_LABELS, FACADE_LABELS, type Facade } from '../map/tileOptions.ts';
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { OPPOSITE, canonicalEdgeKey, derivationOf, edgeStyleOf, gridEdgeBays, gridEdgeOf, isBuilding, isOutline, nextAlong, parseEdgeKey } from './building.ts';
import { buildingAt, sideToFrame, sideToMap, structureCopies, toMap, type Result } from './buildTool.ts';
import { styleName } from './changeStyle.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { levelName } from './operations.ts';
import { holding, holdsOwn, isAddress, ownEdgesLost, pieceWith, type OwnEdges } from './ownChanges.ts';
import { asOne, buildingId, buildingPiece, isOne, parted } from './parting.ts';

/** A set piece's role, in words. */
export const ROLE_LABELS: Record<SetPieceRole, string> = { stone: 'Stone', trim: 'Trim', floor: 'Floor', paving: 'Paving', roof: 'Roof', wood: 'Wood', metal: 'Metal', facade: 'Facade', door: 'Doors', glass: 'Glass', frames: 'Frames' };

/** One thing a copy has otherwise than the others. */
export interface CopyDifference {
  kind: 'wall' | 'style' | 'role' | 'parts' | 'lost';
  /** Where or what: "West wall, 2 bays", "Floor", "Style", "Parts"; for a change that has no place any more, all of it in words. */
  what: string;
  /** What this copy has: "Wall", "Walnut", "1 painted, 1 left out"; and what the others have (none for parts and what is lost). */
  now?: string;
  others?: string;
  /** How many it counts for in the line over the list: walls (bays), materials, parts. */
  n: number;
  /** What giving it up takes off the copy. */
  gone: { edges?: OwnEdges; at?: readonly string[]; paint?: true; hide?: true; roles?: readonly SetPieceRole[]; style?: true };
}

const SIDE_WORDS: Record<Side, string> = { N: 'North', E: 'East', S: 'South', W: 'West' };

/** A role's value in words (none: what the map's theme gives). */
export function roleValueName(role: SetPieceRole, v: SetPieceRoleValues[SetPieceRole] | undefined): string {
  if (v && typeof v === 'object') return coreMaterials.get((v as SurfaceStyle).material)?.displayName ?? (v as SurfaceStyle).material;
  if (v === undefined) return 'the theme’s';
  if (role === 'facade') return FACADE_LABELS[v as Facade] ?? String(v);
  if (role === 'door') return DOOR_STYLE_LABELS[v as DoorStyle] ?? String(v);
  return v === 'none' ? 'No glass' : (GLASS_KIND_LABELS[v as GlassKind] ?? String(v));
}

/** What this linked copy holds of its own, in the order the card lists it. Empty: the copy is as the others (or there are no others). */
export function copyDifferences(doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces()): CopyDifference[] {
  if (!isOne(doc)) return copyDifferences(asOne(doc, library), buildingId(doc, id, library), library);
  const pieces = piecesFor(doc, library);
  const p = doc.setPieces?.find((q) => q.id === id);
  const def = p && pieces.get(p.piece);
  if (!p || !isBuilding(def) || structureCopies(doc, def.id).length < 2) return [];
  const b = def.building;
  const lib = withMapLooks(doc, library);
  const out: CopyDifference[] = [];
  // Its walls and openings, a wall's bays with the same change together.
  const lost = ownEdgesLost(b, p);
  const gone = new Set(lost.map(({ z, key }) => `${z} ${key}`));
  const several = b.storeys.filter((s) => s.bays.length).length > 1;
  const walls = new Map<string, CopyDifference & { gone: { edges: OwnEdges } }>();
  for (const [z, own] of Object.entries(p.overrides?.edges ?? {})) {
    const st = b.storeys.find((s) => s.z === Number(z));
    const bays = new Set(st?.bays);
    // (The other half of an opening on a bay corner is its wall: one change with it.)
    const halves = new Map(Object.entries(own).flatMap(([k, v]) => (edgeStyleOf(v).corner ? [[canonicalEdgeKey(bays, nextAlong(parseEdgeKey(k))), k] as const] : [])));
    const row = new Map<string, CopyDifference & { gone: { edges: OwnEdges } }>();
    const list = Object.entries(own).filter(([k]) => !gone.has(`${z} ${k}`));
    for (const [k, v] of list.sort(([a], [c]) => Number(halves.has(a)) - Number(halves.has(c)))) {
      const with_ = halves.get(k);
      if (with_ && edgeStyleOf(v).style === 'wall' && row.has(with_)) {
        row.get(with_)!.gone.edges[z]![k] = v;
        continue;
      }
      const e = parseEdgeKey(k);
      const outer = isOutline(bays, e);
      const [now, theirs] = [edgeStyleOf(v), edgeStyleOf(st!.edges?.[canonicalEdgeKey(bays, e)!] ?? (outer ? 'wall' : 'open'))].map(({ style, corner }) => (style === 'open' ? (outer ? 'Left open' : 'No wall') : style === 'wall' ? 'Wall' : `${EDGE_STYLE_LABELS[style]}${corner ? ' (two bays)' : ''}`));
      const [, , side] = gridEdgeBays(e).find(([x, y]) => bays.has(`${x},${y}`))!;
      const facing = sideToMap(p, p.mirror && (side === 'E' || side === 'W') ? OPPOSITE[side] : side);
      const where = `${outer ? `${SIDE_WORDS[facing]} wall` : 'Inside wall'}${several ? ` on ${levelName(p.z + Number(z))}` : ''}`;
      const same = `${where}|${now}|${theirs}`;
      let d = walls.get(same);
      if (!d) walls.set(same, (d = { kind: 'wall', what: where, now: now!, others: theirs!, n: 0, gone: { edges: {} } }));
      d.n++;
      (d.gone.edges[z] ??= {})[k] = v;
      row.set(k, d);
    }
  }
  for (const d of walls.values()) out.push(d.n > 1 ? { ...d, what: `${d.what}, ${d.n} bays` } : d);
  // Its style and Materials.
  if (p.pack) out.push({ kind: 'style', what: 'Style', now: styleName(p.pack, doc, lib), others: styleName(b.style ?? '', doc, lib), n: 1, gone: { style: true } });
  const theirs = placementPack({}, doc.classicStructure.theme, lib, def);
  for (const role of SET_PIECE_ROLES) {
    const v = p.overrides?.roles?.[role];
    if (v !== undefined) out.push({ kind: 'role', what: ROLE_LABELS[role], now: roleValueName(role, v), others: roleValueName(role, b.roles?.[role] ?? theirs?.roles[role] ?? def.roles?.[role]), n: 1, gone: { roles: [role] } });
  }
  // Its painted and left-out parts, counted as one sees them (a slab is one, however many bays it is held by).
  const paint = new Set(Object.keys(p.overrides?.paint ?? {}));
  const hide = new Set((p.overrides?.hide ?? []).map(String));
  if (paint.size || hide.size) {
    const all = derivationOf(pieceWith(def, holding(p, { hide: [] })))!.addresses;
    const count = (held: ReadonlySet<string>) => all.filter((at) => at.some((a) => held.has(a))).length + [...held].filter((a) => !isAddress(a)).length;
    const [painted, left] = [count(paint), count(hide)];
    const known = new Set(all.flat());
    const nowhere = [...paint, ...hide].filter((a) => isAddress(a) && !known.has(a));
    if (painted || left) out.push({ kind: 'parts', what: 'Parts', now: [...(painted ? [`${painted} painted`] : []), ...(left ? [`${left} left out`] : [])].join(', '), n: painted + left, gone: { at: [...paint, ...hide].filter((a) => !nowhere.includes(a)) } });
    if (nowhere.length) out.push({ kind: 'lost', what: `${nowhere.length} painted or left-out part${nowhere.length === 1 ? ' isn’t' : 's aren’t'} there any more`, n: nowhere.length, gone: { at: nowhere } });
  }
  if (lost.length) {
    const edges: OwnEdges = {};
    for (const { z, key } of lost) (edges[z] ??= {})[key] = p.overrides!.edges![z]![key]!;
    out.push({ kind: 'lost', what: `${lost.length} change${lost.length === 1 ? ' has' : 's have'} no wall any more`, n: lost.length, gone: { edges } });
  }
  return out;
}

/** The line over the list: "2 walls, 1 material, 2 parts". */
export function differenceSummary(all: readonly CopyDifference[]): string {
  const count = (kinds: readonly CopyDifference['kind'][]) => all.filter((d) => kinds.includes(d.kind)).reduce((n, d) => n + d.n, 0);
  const say = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []);
  return [...say(count(['wall']), 'wall'), ...(count(['style']) ? ['its style'] : []), ...say(count(['role']), 'material'), ...say(count(['parts']), 'part'), ...say(count(['lost']), 'change with no place')].join(', ');
}

/**
 * A copy put back as the others are, in these things (`Reset` on its card), or in all of them (`Reset copy`; its options
 * and where it stands are no difference). A wall it shares with another linked copy is put back on that side as well: it is
 * one wall. One undo step.
 */
export function resetCopyCommand(doc: MapDocument, id: string, which: readonly Pick<CopyDifference, 'gone'>[] | 'all' = 'all', library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => resetCopyCommand(one, buildingId(doc, id, library), which, library));
  const p = doc.setPieces?.find((q) => q.id === id);
  if (!p) return { error: 'No such copy' };
  const all = which === 'all' ? [{ gone: { edges: p.overrides?.edges ?? {}, paint: true as const, hide: true as const, roles: SET_PIECE_ROLES, style: true as const } }] : which;
  let next = p;
  const sides: { z: number; key: string }[] = [];
  for (const { gone } of all as readonly Pick<CopyDifference, 'gone'>[]) {
    const { edges = {}, paint = {}, hide = [] } = next.overrides ?? {};
    const out = new Set(gone.at ?? []);
    for (const [z, own] of Object.entries(gone.edges ?? {})) for (const key of Object.keys(own)) sides.push({ z: Number(z), key });
    next = holding(next, {
      edges: Object.fromEntries(Object.entries(edges).map(([z, own]) => [z, Object.fromEntries(Object.entries(own).filter(([k]) => gone.edges?.[z]?.[k] === undefined))])),
      paint: gone.paint ? {} : Object.fromEntries(Object.entries(paint).filter(([a]) => !out.has(a))),
      hide: gone.hide ? [] : hide.filter((a) => !out.has(String(a))),
    });
    if (gone.style || gone.roles?.length) {
      const { pack, overrides, ...bare } = next;
      const roles = Object.fromEntries(Object.entries(overrides?.roles ?? {}).filter(([r]) => !gone.roles?.includes(r as SetPieceRole)));
      const { roles: _r, ...rest } = overrides ?? {};
      void _r;
      const o = { ...rest, ...(Object.keys(roles).length ? { roles } : {}) };
      next = { ...bare, ...(pack && !gone.style ? { pack } : {}), ...(Object.keys(o).length ? { overrides: o } : {}) } as SetPiecePlacement;
    }
  }
  if (JSON.stringify(next) === JSON.stringify(p)) return { error: 'This copy is as the others already' };
  const commands: EditCommand[] = [{ kind: 'updateSetPieces', before: [p], after: [next] }];
  let cur = applyCommand(doc, commands[0]!);
  // (A mirrored copy shares no wall with the building beside it, buildingJoins.ts, and onlyThisCopy gives it none of its own.
  // One that had them before it was turned over has them on its other side now: the neighbour's stay its own, with its own Reset.)
  for (const { z, key } of sides) {
    const other = p.mirror ? null : besideOwn(cur, p, z, key, library);
    if (!other) continue;
    commands.push(other);
    cur = applyCommand(cur, other);
  }
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, placement: id };
}

/** The change a linked copy beside `p` holds on the other side of one of `p`'s walls taken off it; null where there is none. */
function besideOwn(doc: MapDocument, p: SetPiecePlacement, z: number, key: string, library: SetPieceLibrary): EditCommand | null {
  const bays = new Set(piecesFor(doc, library).get(p.piece)?.building?.storeys.find((s) => s.z === z)?.bays);
  const side = gridEdgeBays(parseEdgeKey(key)).find(([x, y]) => bays.has(`${x},${y}`));
  if (!side) return null;
  const [bay, dir] = [toMap(p, side[0], side[1]), sideToMap(p, side[2])];
  const hit = buildingAt(doc, bay[0] + SIDE_DIRS[dir][0], bay[1] + SIDE_DIRS[dir][1], p.z + z, library);
  if (!hit || hit.b.placement.id === p.id) return null;
  const n = hit.b.placement;
  const mine = n.overrides?.edges?.[hit.storey.z];
  const k = canonicalEdgeKey(new Set(hit.storey.bays), gridEdgeOf(hit.bay[0], hit.bay[1], sideToFrame(n, OPPOSITE[dir])));
  if (!mine || !k || mine[k] === undefined) return null;
  const { [k]: _k, ...rest } = mine;
  void _k;
  return { kind: 'updateSetPieces', before: [n], after: [holding(n, { edges: { ...n.overrides!.edges, [hit.storey.z]: rest } })] };
}

/** The linked copies of a structure that hold a style or Materials of their own, which a change of the structure's own doesn't show on; and the command that takes them off ("Clear overrides too"). */
export function ownLooks(doc: MapDocument, defId: string): { ids: string[]; clear: EditCommand | null } {
  if (!isOne(doc)) {
    let ids: string[] = [];
    const clear = parted(doc, builtInSetPieces(), (one) => {
      const r = ownLooks(one, buildingPiece(doc, defId));
      ids = r.ids;
      return r.clear;
    });
    return { ids, clear: clear && 'error' in clear ? null : clear };
  }
  const before = structureCopies(doc, defId).filter((p) => p.pack || p.overrides?.roles);
  const after = before.map((p) => {
    const { pack: _p, overrides, ...bare } = p;
    void _p;
    const { roles: _r, ...rest } = overrides ?? {};
    void _r;
    return (Object.keys(rest).length ? { ...bare, overrides: rest } : bare) as SetPiecePlacement;
  });
  return { ids: before.map((p) => p.id), clear: before.length ? { kind: 'updateSetPieces', before, after } : null };
}

/** The linked copies of a map that have something of their own: for the mark beside their names. */
export const copiesThatDiffer = (map: MapDocument, library: SetPieceLibrary = builtInSetPieces()): ReadonlySet<string> => {
  const doc = asOne(map, library);
  const own = (doc.setPieces ?? []).filter((p) => p.pack || p.overrides?.roles || p.overrides?.paint || p.overrides?.hide || holdsOwn(p));
  if (!own.length) return new Set();
  const pieces = piecesFor(doc, library);
  const copies = new Map<string, number>();
  for (const p of doc.setPieces!) copies.set(p.piece, (copies.get(p.piece) ?? 0) + 1);
  return new Set(own.flatMap((p) => (pieces.get(p.piece)?.building && copies.get(p.piece)! > 1 ? [p.id] : [])));
};
