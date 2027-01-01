import { coreCatalog, type TileCatalog, type TileDefinition, type TileOptionId } from '../map/catalog.ts';
import type { MapDocument, TilePlacement } from '../map/schema.ts';
import { LEGACY_PACK_TILES } from '../content/legacyPacks.generated.ts';
import type { EditCommand } from './commands.ts';

/**
 * MapMaker's tile options that are tiles of their own (content/tiles/core.json `optionOf`): the Vaulted Tunnel's side
 * walls are the tile "Vaulted Tunnel (Side Walls)". The inspector shows a checkbox; switching it swaps the placement's
 * tile for its twin and keeps everything else (place, turn, paint, walls). The palette lists only the plain tile.
 */
export const TILE_OPTION_LABELS: Record<TileOptionId, string> = {
  sideWalls: 'Side walls',
  underGround: 'Under ground',
  gate: 'Gate',
  // The Stairwell's copies folded into it (MapMaker phase 0): Under (closed / open) and Below ground.
  openUnder: 'Open under',
  belowGround: 'Below ground',
};

export const TILE_OPTION_HELP: Record<TileOptionId, string> = {
  openUnder: "Under: open. Without what closes the tile underneath: a stair's solid landing, so a wider door fits beside it, or a floor of its own, so a stair can come up from below (off: closed)",
  belowGround: 'For a stair down below ground: place it a level down; the ground over it is cut out, so the stair is clear up to the floor above',
  sideWalls: 'Masonry up to ground level on the closed sides, so the ground round the tunnel meets a kerb instead of sloping down to it',
  underGround: 'Buried: the hill stays on top of the tunnel and only what crosses its passage is cut out of the ground. Put a Tunnel Portal on each end that comes out of the hill',
  gate: "The Arena Corner's gate: on the ground storeys a Gladiator Gate on the diagonal (a passage under the stand with a portcullis opening, a stair well either side down to the level below, short stairs up the podium); on the attic the walk opens into the gatehouse tower",
};

/** One option a tile offers: whether it is on for that tile, and the tile it is with the option off and on. */
export interface TileOptionState {
  option: TileOptionId;
  label: string;
  on: boolean;
  off: string;
  onTile: string;
}

/**
 * A tile that is another tile with an option on, or the same shape in another material family (the tunnel kit: a
 * placed piece's `family` reaches it): kept out of the palette.
 */
export const isTileOptionTwin = (def: TileDefinition | undefined): boolean => !!def?.optionOf || (!!def?.familyOf && def.familyOf.base !== def.id);

/**
 * A tile drawn with a model of the two old asset packs (content/legacy-packs.json): a map that has one keeps it, and
 * nobody places one anew. It comes back by itself once its model is one of ours.
 */
export const isLegacyTile = (id: string): boolean => LEGACY_PACK_TILES.includes(id);

/** Whether MapMaker offers a tile by itself: not one that another tile's option or family reaches, nor one marked `unlisted`, nor one of the old packs'. */
export const isListedTile = (def: TileDefinition | undefined): boolean => !!def && !def.unlisted && !isLegacyTile(def.id) && !isTileOptionTwin(def);

/** The options a tile has (as the plain tile or as one with an option on). */
export function tileOptionsOf(tile: string, catalog: TileCatalog = coreCatalog): TileOptionState[] {
  const def = catalog.get(tile);
  if (!def) return [];
  // A tile with one option on still offers the plain tile's other options (one at a time: switching one on swaps to its tile).
  const plain = def.optionOf?.tile ?? tile;
  return catalog
    .all()
    .filter((d) => d.optionOf?.tile === plain)
    .map((d) => ({ option: d.optionOf!.option, label: TILE_OPTION_LABELS[d.optionOf!.option], on: d.id === def.id, off: plain, onTile: d.id }));
}

/**
 * Switch an option on or off for the given tiles (one undo step). Tiles without the option, and those already as
 * asked, are left alone; an error when none would change.
 */
export function setTileOptionCommand(doc: MapDocument, tileIds: readonly string[], option: TileOptionId, on: boolean, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const want = new Set(tileIds);
  const before: TilePlacement[] = [];
  const after: TilePlacement[] = [];
  for (const t of doc.classicStructure.tiles) {
    if (!want.has(t.id)) continue;
    const s = tileOptionsOf(t.tile, catalog).find((o) => o.option === option);
    if (!s || s.on === on) continue;
    before.push(t);
    after.push({ ...t, tile: on ? s.onTile : s.off });
  }
  if (!before.length) return { error: `No selected tile can change its ${TILE_OPTION_LABELS[option].toLowerCase()}` };
  return { kind: 'updateTiles', before, after };
}
