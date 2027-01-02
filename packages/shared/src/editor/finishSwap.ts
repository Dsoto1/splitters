/**
 * "Every surface with this finish" (MapMaker, Paint, Apply to; docs/MAPMAKER_PAINTING_PLAN.md): one finish (a material
 * with its tint) changed for another wherever a map shows it. A finish stands in many places: paint on tiles and
 * blocks, the map's own structures and styles, a building's Materials, a set piece's role that its style gives, the
 * theme. Each is changed where it comes from, so a map keeps its layers and stays small. Plain data.
 */
import { coreMaterials, SURFACE_SLOTS, type SurfaceSlot } from '../map/materials.ts';
import { SET_PIECE_MATERIAL_ROLES, type MapDocument, type MapEntity, type SetPieceDefinition, type SetPiecePlacement, type SurfaceStyle, type TilePlacement, type TileSurfaces } from '../map/schema.ts';
import { expandSetPieces, piecesFor, placementPack, withMapLooks, type SetPieceExpansion, type SetPieceLibrary } from '../map/setPieces.ts';
import { styleKey } from '../map/surfaces.ts';
import { pieceAsItStands } from './buildingJoins.ts';
import { dressBuildingCommand, heldByAddress } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { holding } from './ownChanges.ts';
import { drawnSlots, lookOf, pieceIndex, roleUnder } from './paintLayers.ts';
import { takesGround } from './paintTargets.ts';
import { isOne, parted } from './parting.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;
type Role = (typeof SET_PIECE_MATERIAL_ROLES)[number];
type PartPaint = Record<string, SurfaceStyle | TileSurfaces>;

/** What a swap does: one undo step, and how much of the map it changes. */
export interface FinishSwap {
  command: EditCommand;
  /** Surfaces that change (a tile's slot, a block, a set piece's part, each as drawn). 0: nothing shows the old finish. */
  changed: number;
  /** Surfaces that go on showing the old one: unpainted blocks whose faces show two of the theme's materials (a block holds one). */
  left: number;
}

/** A finish by name: "Dressed Stone", "Dressed Stone (#d8d3c6)". */
export const finishName = (s: SurfaceStyle): string => `${coreMaterials.get(s.material)?.displayName ?? s.material}${s.tint ? ` (${s.tint})` : ''}`;

/** The surfaces drawn in one finish (`styleKey`), by the piece that draws them. */
function showing(map: MapDocument, key: string): Map<string, SurfaceSlot[]> {
  const pieces = pieceIndex(map);
  const out = new Map<string, SurfaceSlot[]>();
  for (const [id, slots] of drawnSlots(map)) {
    const piece = pieces.get(id);
    const hits = piece ? SURFACE_SLOTS.filter((s) => slots.has(s) && styleKey(lookOf(map, piece, s)) === key) : [];
    if (hits.length) out.set(id, hits);
  }
  return out;
}

/** Whether any part of a piece takes its material from this role (a building's parts and trim may wear any). */
const wears = (def: SetPieceDefinition, role: Role): boolean =>
  !!def.building || def.parts.some((p) => (p.kind === 'tile' ? Object.values(p.surfaces ?? {}) : p.kind === 'block' ? [p.material] : []).some((v) => !!v && typeof v === 'object' && 'role' in v && v.role === role));

/**
 * The command that changes finish `from` for `to` on every surface that shows it. The map's own paint, structures and
 * styles where they name it; a building's Materials and the paint on its parts with the building, so every linked copy
 * wears it; a set piece's role across the placement where its style or the piece itself gives it; paint on the one
 * tile, block or part where the theme does. The theme and the game's own styles and pieces stay as they are, for what
 * is built next, and a surface with a finish of its own (a kit tile's carved stone, a facade's cladding) keeps it, as
 * it does under the brush. Refused (`error`): a ground on what isn't a floor or roof.
 */
export function swapFinishCommand(doc: MapDocument, library: SetPieceLibrary, from: SurfaceStyle, to: SurfaceStyle): FinishSwap | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => swapFinishCommand(one, library, from, to));
  const style: SurfaceStyle = { material: to.material, tint: to.tint ?? null };
  const oldKey = `${from.material}|${from.tint ?? '-'}`;
  const none: FinishSwap = { command: { kind: 'batch', commands: [] }, changed: 0, left: 0 };
  const material = coreMaterials.get(style.material);
  if (!material) return { error: `${style.material} is not a material` };
  const played = (d: MapDocument): SetPieceExpansion => expandSetPieces(d, library);
  const before = played(doc);
  const first = showing(before.map, oldKey);
  if (!first.size || oldKey === `${style.material}|${style.tint ?? '-'}`) return none;
  if (material.category === 'Ground') {
    const pieces = pieceIndex(before.map);
    if ([...first].some(([id, slots]) => 'tile' in pieces.get(id)! && !slots.every(takesGround))) return { error: `${material.displayName} is a ground: on buildings it goes on floors and roofs only, and this finish is on other surfaces too` };
  }
  const commands: EditCommand[] = [];
  let now = doc;
  const run = (c: EditCommand): void => {
    commands.push(c);
    now = applyCommand(now, c);
  };
  const isOld = (v: unknown): v is SurfaceStyle => !!v && typeof v === 'object' && (v as SurfaceStyle).material === from.material && ((v as SurfaceStyle).tint ?? null) === (from.tint ?? null);

  // 1. Wherever the map itself names the finish.
  /** The same value with the finish changed wherever it is named (the very same object where it isn't). */
  const swapped = <T>(v: T): T => {
    if (!v || typeof v !== 'object') return v;
    if (isOld(v)) return { ...v, ...style };
    const next = Object.entries(v).map(([k, x]) => [k, swapped(x)] as const);
    if (next.every(([k, x]) => x === (v as Record<string, unknown>)[k])) return v;
    return (Array.isArray(v) ? next.map(([, x]) => x) : Object.fromEntries(next)) as T;
  };
  const changes = <T>(list: readonly T[]): { before: T[]; after: T[] } => {
    const named = list.filter((x) => swapped(x) !== x);
    return { before: named, after: named.map(swapped) };
  };
  const tiles = changes(doc.classicStructure.tiles);
  if (tiles.before.length) run({ kind: 'updateTiles', ...tiles });
  const blocks = changes(doc.entities.filter((e) => e.kind === 'block' && !e.glass));
  if (blocks.before.length) run({ kind: 'updateEntities', ...blocks });
  if (swapped(doc.lookDefs) !== doc.lookDefs) run({ kind: 'setLookDefs', before: doc.lookDefs ?? null, after: swapped(doc.lookDefs) ?? null });
  const copies = changes(doc.setPieces ?? []);
  if (copies.before.length) run({ kind: 'updateSetPieces', ...copies });
  // (A building's parts are worked out from it: it is changed below, not they.)
  const defs = doc.setPieceDefs?.map((d) => (d.building ? d : swapped(d)));
  if (defs?.some((d, i) => d !== doc.setPieceDefs![i])) run({ kind: 'setSetPieceDefs', before: doc.setPieceDefs!, after: defs });

  // 2. The map's own buildings: their Materials (their style's too, where every copy wears it) and their parts' paint.
  const theme = doc.classicStructure.theme;
  /** Whether a storey above the ground, or one in a style of its own, takes other values than the building's style gives. */
  const byStorey = (def: SetPieceDefinition, pack: ReturnType<typeof placementPack>): boolean => !!def.building && (!!pack?.building?.upper || def.building.storeys.some((s) => s.style));
  for (const { id } of (doc.setPieceDefs ?? []).filter((d) => d.building)) {
    const on = (now.setPieces ?? []).filter((p) => p.piece === id);
    if (!on.length) continue;
    const looks = withMapLooks(now, library);
    const def = piecesFor(now, library).get(id)!;
    const pack = placementPack(on[0]!, theme, looks, def);
    const alike = !byStorey(def, pack) && on.every((p) => (p.pack ?? null) === (on[0]!.pack ?? null));
    const roles = SET_PIECE_MATERIAL_ROLES.filter((k) => isOld(def.building!.roles?.[k] ?? (alike && on.every((p) => !p.overrides?.roles?.[k]) ? (pack?.roles[k] ?? def.roles?.[k]) : undefined)));
    const paint = Object.entries(def.building!.paint ?? {}).filter(([, v]) => isOld(v));
    if (!roles.length && !paint.length) continue;
    const r = dressBuildingCommand(now, on[0]!.id, { roles: Object.fromEntries(roles.map((k) => [k, style])), paint: paint.map(([at]) => ({ at: [at], style })) }, looks);
    if ('error' in r) continue;
    // (v80, Only this copy) A copy with another finish of its own there keeps it: the dressing takes the first copy's off, as
    // a click on that one does.
    const other = (v: unknown): boolean => !!v && JSON.stringify(v) !== JSON.stringify(style);
    const own = on.map((p) => heldByAddress(now, piecesFor(now, library), p));
    run(r.command);
    const lost = (now.setPieces ?? []).flatMap((p) => {
      const was = own.find((q) => q.id === p.id)?.overrides;
      const parts = paint.flatMap(([at]) => (other(was?.paint?.[at]) ? [[at, was!.paint![at]!] as const] : []));
      const worn = roles.flatMap((k) => (other(was?.roles?.[k]) ? [[k, was!.roles![k]!] as const] : []));
      if (!parts.length && !worn.length) return [];
      const next = holding(p, { paint: { ...p.overrides?.paint, ...Object.fromEntries(parts) } });
      return [{ p, next: worn.length ? { ...next, overrides: { ...next.overrides, roles: { ...next.overrides?.roles, ...Object.fromEntries(worn) } } } : next }];
    });
    const back = lost.filter(({ p, next }) => JSON.stringify(p) !== JSON.stringify(next));
    if (back.length) run({ kind: 'updateSetPieces', before: back.map((x) => x.p), after: back.map((x) => x.next) });
  }

  // 3. A role its style, or the piece itself, gives in the finish: across each placement.
  const looks = withMapLooks(now, library);
  const pieces = piecesFor(now, library);
  const worn = (now.setPieces ?? []).flatMap((p) => {
    const def = pieceAsItStands(now, pieces, p);
    const pack = def ? placementPack(p, theme, looks, def) : null;
    if (!def || byStorey(def, pack)) return [];
    const roles = SET_PIECE_MATERIAL_ROLES.filter((k) => isOld(roleUnder(k, p, def, pack)) && wears(def, k));
    return roles.length ? [{ p, next: { ...p, overrides: { ...p.overrides, roles: { ...p.overrides?.roles, ...Object.fromEntries(roles.map((k) => [k, style])) } } } }] : [];
  });
  if (worn.length) run({ kind: 'updateSetPieces', before: worn.map((w) => w.p), after: worn.map((w) => w.next) });

  // 4. What still shows it: the theme's own finish, and what the game's pieces are made in. Paint on that one surface.
  const all = played(now);
  const parts = pieceIndex(all.map);
  const drawn = drawnSlots(all.map);
  const tileBefore: TilePlacement[] = [];
  const blockBefore: Block[] = [];
  const partPaint = new Map<string, PartPaint>();
  let left = 0;
  const rest = showing(all.map, oldKey);
  const onSlots = (slots: readonly SurfaceSlot[]): TileSurfaces => Object.fromEntries(slots.map((s) => [s, style]));
  for (const [id, slots] of rest) {
    const piece = parts.get(id)!;
    const of = all.partOf.get(id);
    // A block is one material: one that shows another of the theme's on its other faces stays as it is.
    if (!('tile' in piece) && slots.length < drawn.get(id)!.size) left++;
    else if (of !== undefined) partPaint.set(of, { ...partPaint.get(of), [id.slice(id.lastIndexOf('_') + 1)]: 'tile' in piece ? onSlots(slots) : style });
    else if ('tile' in piece) tileBefore.push(piece);
    else blockBefore.push(piece);
  }
  if (tileBefore.length) run({ kind: 'updateTiles', before: tileBefore, after: tileBefore.map((t) => ({ ...t, surfaces: { ...t.surfaces, ...onSlots(rest.get(t.id)!) } })) });
  if (blockBefore.length) run({ kind: 'updateEntities', before: blockBefore, after: blockBefore.map((b) => ({ ...b, ...style })) });
  const painted = (now.setPieces ?? []).filter((p) => partPaint.has(p.id));
  if (painted.length) {
    const after = painted.map((p) => {
      const paint: PartPaint = { ...p.overrides?.paint };
      for (const [k, v] of Object.entries(partPaint.get(p.id)!)) paint[k] = 'material' in v ? v : { ...(paint[k] as TileSurfaces | undefined), ...v };
      return { ...p, overrides: { ...p.overrides, paint } };
    });
    run({ kind: 'updateSetPieces', before: painted, after });
  }
  const were = pieceIndex(before.map);
  const shown = [...first].reduce((n, [id, slots]) => n + ('tile' in were.get(id)! ? slots.length : 1), 0);
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, changed: shown - left, left };
}
