import { coreCatalog, TILE_DIMENSIONS, type TileCatalog } from '../map/catalog.ts';
import { boxBounds, buildMapGeometry, type WorldBox } from '../map/geometry.ts';
import { expandSetPieces, setPiecePartId, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { MapEntity, type MapDocument, type MapGroup, type TilePlacement } from '../map/schema.ts';
import { CEILINGS, type Ceiling } from '../map/tileOptions.ts';
import type { EditCommand } from './commands.ts';
import { addGroupsCommand } from './groups.ts';
import { newId } from './ids.ts';
import type { Selection } from './operations.ts';
import { strutBlock } from './supports.ts';

/**
 * Add ceiling… (MapMaker's selection menu and inspector; MapMaker phase 0, docs/BUILDING_KIT.md "Ceilings on any
 * piece"): the room options' Ceiling choices (tileOptions.ts CEILINGS: open, roof, skylight, beams, vault) for any
 * selection, not only the 14 configurable rooms. It grows the one ceiling system there is:
 * - **Tiles** (corridors, pack pieces, stairs' tops, rooms): their `options.ceiling`, which geometry.ts now builds on
 *   every tile, as it always did on rooms (the same slab, skylight, beams and vault; left off where something is built
 *   on top, or where the piece has a ceiling of its own).
 * - **Set pieces and blocks** (a shell from a set piece, a building of free blocks), which take no tile options: the
 *   same choice built as blocks at the top of their walls, in one group ("Ceiling"), in the same undo step.
 */


/** Walls at least this tall count as the walls a block ceiling sits on (m). */
const WALL = 1.5;

type Block = Extract<MapEntity, { kind: 'block' }>;

export interface CeilingResult {
  command: EditCommand;
  /** Tiles whose Ceiling option changed, and the blocks built for set pieces and blocks. */
  tiles: number;
  blocks: number;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** The blocks of one ceiling over an area (world x0..x1, z0..z1) with its top at `top`, in the style chosen. */
export function ceilingBlocks(ceiling: Exclude<Ceiling, 'open'>, x0: number, x1: number, z0: number, z1: number, top: number): Block[] {
  const t = TILE_DIMENSIONS.floorThickness;
  const out: Block[] = [];
  const block = (name: string, position: [number, number, number], size: [number, number, number], material: string | null, tilt: { pitch?: number; roll?: number } = {}) => {
    if (size[0] < 0.05 || size[2] < 0.05 || size[1] < 0.1) return;
    out.push(MapEntity.parse({ id: newId('block'), kind: 'block', name, position: position.map(r3), size: size.map(r3), material, ...tilt }) as Block);
  };
  const slab = (a0: number, a1: number, b0: number, b1: number) => block('Ceiling', [(a0 + a1) / 2, top - t, (b0 + b1) / 2], [a1 - a0, t, b1 - b0], null);
  const w = x1 - x0;
  const d = z1 - z0;
  if (ceiling === 'skylight') {
    // A light well in the middle, 3 m square as on a room (smaller where the area is small).
    const h = Math.min(1.5, w / 4, d / 4);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    slab(x0, x1, z0, mz - h);
    slab(x0, x1, mz + h, z1);
    slab(x0, mx - h, mz - h, mz + h);
    slab(mx + h, x1, mz - h, mz + h);
    return out;
  }
  slab(x0, x1, z0, z1);
  // Across the short way.
  const alongX = w <= d;
  if (ceiling === 'beams') {
    // Beams under the roof every 2 m or so (three across a room's 8 m), as on a room.
    const span = alongX ? d : w;
    const n = Math.max(1, Math.round(span / 2.67));
    for (let i = 1; i <= n; i++) {
      const u = (alongX ? z0 : x0) + (span * i) / (n + 1);
      if (alongX) block('Ceiling beam', [(x0 + x1) / 2, top - t - 0.45, u], [w, 0.45, 0.36], 'core.oak_beam');
      else block('Ceiling beam', [u, top - t - 0.45, (z0 + z1) / 2], [0.36, 0.45, d], 'core.oak_beam');
    }
  } else if (ceiling === 'vault') {
    // A shallow segmental barrel vault under the roof along the long way: eight strips across the short way.
    const span = alongX ? w : d;
    const rise = Math.min(1, span / 8);
    const n = 8;
    const crown = top - t;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push([u * span, crown - rise + rise * (1 - (2 * u - 1) ** 2)]);
    }
    for (let i = 0; i < n; i++) {
      const [ua, ya] = pts[i]!;
      const [ub, yb] = pts[i + 1]!;
      if (alongX) {
        const s = strutBlock([x0 + ua, ya - 0.1, (z0 + z1) / 2], [x0 + ub, yb - 0.1, (z0 + z1) / 2], 0.2, 'x');
        out.push(MapEntity.parse({ id: newId('block'), kind: 'block', name: 'Ceiling vault', position: s.position.map(r3), size: [s.size[0], s.size[1], r3(d)], material: 'core.stone_trim', ...(s.roll ? { roll: s.roll } : {}) }) as Block);
      } else {
        const s = strutBlock([(x0 + x1) / 2, ya - 0.1, z0 + ua], [(x0 + x1) / 2, yb - 0.1, z0 + ub], 0.2, 'z');
        out.push(MapEntity.parse({ id: newId('block'), kind: 'block', name: 'Ceiling vault', position: s.position.map(r3), size: [r3(w), s.size[1], s.size[2]], material: 'core.stone_trim', ...(s.pitch ? { pitch: s.pitch } : {}) }) as Block);
      }
    }
  }
  return out;
}

/** The walls' outline and the height of their tops for a group of boxes (null: no walls). */
function wallTop(boxes: readonly WorldBox[]): { x0: number; x1: number; z0: number; z1: number; top: number } | null {
  const walls = boxes.filter((b) => b.kind !== 'prop' && b.kind !== 'trim' && b.kind !== 'barrier' && !b.pitch && !b.roll && b.max[1] - b.min[1] >= WALL);
  if (!walls.length) return null;
  const bb = walls.map((b) => boxBounds(b));
  return {
    x0: Math.min(...bb.map((b) => b.min[0])),
    x1: Math.max(...bb.map((b) => b.max[0])),
    z0: Math.min(...bb.map((b) => b.min[2])),
    z1: Math.max(...bb.map((b) => b.max[2])),
    top: Math.max(...bb.map((b) => b.max[1])),
  };
}

/**
 * Add ceiling to the selection (see the file's note): one batch, one undo step. `open` takes tiles' Ceiling option
 * off (blocks built by an earlier Add ceiling go as any group does: select and Delete).
 */
export function addCeilingCommand(
  doc: MapDocument,
  sel: Selection,
  ceiling: Ceiling,
  catalog: TileCatalog = coreCatalog,
  library: SetPieceLibrary = builtInSetPieces(),
): CeilingResult | { error: string } {
  if (!CEILINGS.includes(ceiling)) return { error: `no ceiling "${ceiling}"` };
  const pieces = sel.setPieces ?? [];
  if (!sel.tiles.length && !sel.entities.length && !pieces.length) return { error: 'nothing selected' };
  const commands: EditCommand[] = [];
  // Tiles: the option itself.
  const before: TilePlacement[] = [];
  const after: TilePlacement[] = [];
  for (const id of sel.tiles) {
    const t = doc.classicStructure.tiles.find((x) => x.id === id);
    if (!t || !catalog.get(t.tile)) continue;
    const now = t.options?.ceiling ?? 'open';
    if (now === ceiling) continue;
    const { ceiling: _old, ...rest } = t.options ?? {};
    const options = ceiling === 'open' ? rest : { ...rest, ceiling };
    const { options: _o, ...bare } = t;
    before.push(t);
    after.push(Object.keys(options).length ? { ...bare, options } : bare);
  }
  if (after.length) commands.push({ kind: 'updateTiles', before, after });
  // Set pieces and blocks: blocks at the top of their walls.
  const blocks: Block[] = [];
  const blockIds = sel.entities.filter((id) => doc.entities.some((e) => e.id === id && e.kind === 'block'));
  if (ceiling !== 'open' && (pieces.length || blockIds.length)) {
    const geo = buildMapGeometry(expandSetPieces(doc, library, catalog).map, catalog);
    const areas: (ReturnType<typeof wallTop> & {})[] = [];
    for (const p of pieces) {
      const prefix = setPiecePartId(p, 0).slice(0, -1);
      const area = wallTop(geo.filter((b) => b.sourceId.startsWith(prefix)));
      if (area) areas.push(area);
    }
    if (blockIds.length) {
      const ids = new Set(blockIds);
      const area = wallTop(geo.filter((b) => ids.has(b.sourceId)));
      if (area) areas.push(area);
    }
    for (const a of areas) blocks.push(...ceilingBlocks(ceiling, a.x0, a.x1, a.z0, a.z1, a.top));
    if (!areas.length && !after.length) return { error: 'no walls to put a ceiling on (select tiles, a set piece, or blocks with walls at least 1.5 m tall)' };
  }
  if (blocks.length) {
    commands.push({ kind: 'addEntities', entities: blocks });
    if (blocks.length > 1) {
      const group: MapGroup = { id: newId('group'), name: 'Ceiling', members: blocks.map((b) => b.id) };
      const kept = addGroupsCommand(doc, [group]);
      if (kept) commands.push(kept);
    }
  }
  if (!commands.length) return { error: ceiling === 'open' ? 'no ceiling to take off (blocks from Add ceiling: select them and Delete)' : 'it has that ceiling already' };
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, tiles: after.length, blocks: blocks.length };
}
