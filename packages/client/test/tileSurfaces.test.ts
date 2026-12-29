// The tile card's surfaces (MapMaker's inspector): a row for each one the tile shows and for what is painted already, no
// others (TILE-SURFACES: every tile had walls, pillars and trim to paint, and a stairwell's rails had no row).
import { describe, expect, it, vi } from 'vitest';
import { SURFACE_SLOTS, SURFACE_SLOT_LABELS, builtInSetPieces, newMapDocument, type MapDocument, type TilePlacement } from '@tiletrigger/shared';
import { El, page, pageDom } from './pageDom.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
vi.stubGlobal('OffscreenCanvas', class {
  getContext(): unknown {
    return noop2d();
  }
});
pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { Inspector } = await import('../src/editor/inspector.ts');
const { DressTool } = await import('../src/editor/dressTool.ts');

/** The surfaces the card of one tile offers, in its order. */
function offered(t: Partial<TilePlacement> & { tile: string }): string[] {
  const tile: TilePlacement = { id: 'tile_one', x: 0, y: 0, z: 0, rotation: 0, ...t };
  const base = newMapDocument('Surfaces');
  const doc: MapDocument = { ...base, classicStructure: { ...base.classicStructure, tiles: [tile] } };
  const app = { doc, setPieceLib: builtInSetPieces(), pieces: { replaceTiles: () => undefined }, paint: { paintScope: 'surface', paintStyle: { material: 'core.pbr_concrete', tint: null }, edgeGlass: null }, run: () => true, hints: { selected: () => null }, designer: { on: false }, tool: { kind: 'select' }, breakWalls: { count: () => ({ marked: 0, most: 64 }) }, dress: null as unknown };
  app.dress = new DressTool(app as never);
  const card = page.createElement('div');
  new Inspector(app as never).tileInspector(card as unknown as HTMLElement, tile);
  return card.querySelectorAll('.surface-row').map((r) => r.children[0]!.textContent);
}
const words = (...slots: (typeof SURFACE_SLOTS)[number][]) => slots.map((s) => SURFACE_SLOT_LABELS[s]);

describe('the surfaces on a tile\'s card', () => {
  it('those it shows, and no others', () => {
    expect(offered({ tile: 'core.platform' })).toEqual(words('floor', 'underside'));
    expect(offered({ tile: 'core.room' })).toEqual(words('floor', 'walls', 'underside', 'trim'));
    expect(offered({ tile: 'core.stairwell' })).toContain(SURFACE_SLOT_LABELS.metal);
    // (Its gravel and lawn lie over the whole floor.)
    expect(offered({ tile: 'gothic.cemetery' })).toEqual(words('underside'));
  });

  it('one that is painted keeps its row, so the paint can be taken off', () => {
    expect(offered({ tile: 'core.platform', surfaces: { trim: { material: 'core.oak_planks', tint: null } } })).toEqual(words('floor', 'underside', 'trim'));
    expect(offered({ tile: 'gothic.cemetery', surfaces: { floor: { material: 'core.oak_planks', tint: null } } })).toEqual(words('floor', 'underside'));
  });
});
