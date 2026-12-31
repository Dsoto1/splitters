// MINIMAP-GROUND (docs/coordination, lane B): the minimap measures the ground floor from the ground a piece stands on
// (game/planGround.ts), not from the map's zero, so a house on a hill has its walls and floors on the plan.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMapGeometry, loadMap, newMapDocument, newTerrain, terrainHeightAt, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import { Minimap } from '../src/game/minimap.ts';
import { onGroundFloor } from '../src/game/planGround.ts';

type Box = Pick<WorldBox, 'kind' | 'sourceId' | 'min' | 'max'>;
/** A piece from its middle, its size and its bottom and top. */
const box = (kind: Box['kind'], y0: number, y1: number, at: [number, number] = [0, 0], size: [number, number] = [2, 2], sourceId: string = kind): Box => ({ kind, sourceId, min: [at[0] - size[0] / 2, y0, at[1] - size[1] / 2], max: [at[0] + size[0] / 2, y1, at[1] + size[1] / 2] });
/** Terrain `h` metres high everywhere (or as `h` says). */
function ground(h: number | ((x: number, z: number) => number)): Pick<MapDocument, 'terrain'> {
  const t = newTerrain(80, 2);
  const at = typeof h === 'number' ? () => h : h;
  return { terrain: { ...t, baseY: 0, heights: t.heights.map((_, i) => Math.round(at(t.origin[0] + (i % t.cols) * t.spacing, t.origin[1] + Math.floor(i / t.cols) * t.spacing) * 100)) } };
}
const shown = (on: Pick<MapDocument, 'terrain'>, ...boxes: Box[]) => boxes.map(onGroundFloor(on, boxes));
/** The rule as it was: from the map's zero. */
const fromZero = (b: Box) => (b.kind === 'floor' ? b.max[1] : b.min[1]) < 1;
const official = (id: string): MapDocument => {
  const read = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!read.ok) throw new Error(`${id} doesn't load`);
  return read.map;
};

afterEach(() => vi.unstubAllGlobals());

describe('the ground floor on the minimap', () => {
  it('is measured from the ground: a house on a hill as one on the flat', () => {
    const house = (y: number) => [box('floor', y - 0.5, y), box('wall', y, y + 4), box('prop', y + 0.4, y + 1.2), box('solid', y, y + 1)];
    expect(shown({ terrain: null }, ...house(0))).toEqual([true, true, true, true]);
    expect(shown(ground(0), ...house(0))).toEqual([true, true, true, true]);
    expect(shown(ground(6), ...house(6))).toEqual([true, true, true, true]);
  });

  it('leaves the storey above, a gallery and a bridge off, on a hill as on the flat', () => {
    for (const y of [0, 6]) {
      expect(shown(ground(y), box('floor', y + 3.5, y + 4, [0, 0], [8, 8], 'up'), box('wall', y + 4, y + 8, [0, 0], [8, 0.5], 'up'), box('prop', y + 2.4, y + 3), box('wall', y + 3, y + 4))).toEqual([false, false, false, false]);
    }
    // A bridge from bank to bank over a valley in the hills.
    const valley = ground((x) => (Math.abs(x) < 12 ? 2 : 8));
    expect(shown(valley, box('floor', 7.5, 8, [0, 0], [30, 4]), box('wall', 8, 9, [0, 2], [30, 0.2], 'rail'))).toEqual([false, false]);
  });

  it('leaves what is inside the hill off', () => {
    expect(shown(ground(8), box('floor', 1.5, 2), box('wall', 2, 5), box('prop', 2, 3))).toEqual([false, false, false]);
  });

  it('takes nothing away where the terrain is dug out under a floor at zero', () => {
    expect(shown(ground(-4), box('floor', -0.5, 0), box('wall', 0, 4), box('prop', 0, 1), box('floor', -4.5, -4))).toEqual([true, true, true, true]);
  });

  it('shows a room that juts out from a slope whole or not at all', () => {
    // The bank ends under the room's far wall: that wall alone would stand on the ground.
    const slope = ground((x) => (x < -3 ? 4 : 1));
    const room = [box('floor', 3.5, 4, [0, 0], [8, 8], 'room'), box('wall', 4, 8, [-3.8, 0], [0.4, 8], 'room'), box('wall', 4, 8, [3.8, 0], [0.4, 8], 'room')];
    expect(shown(slope, ...room)).toEqual([false, false, false]);
    expect(shown(ground(3.6), ...room)).toEqual([true, true, true]);
  });
});

describe('the minimap of official maps', () => {
  it("draws the red chapel's floors and walls on the academy's hill", () => {
    const map = official('st_johns');
    const boxes = buildMapGeometry(map);
    const low = onGroundFloor(map, boxes);
    const chapel = boxes.filter((b) => b.min[0] > 102 && b.max[0] < 122 && b.min[2] > -70 && b.max[2] < -50);
    const added = chapel.filter((b) => low(b) && !fromZero(b));
    expect(added.filter((b) => b.kind === 'floor').length).toBeGreaterThan(0);
    // Its gallery, over 3 m up, stays off.
    for (const b of added) expect((b.kind === 'floor' ? b.max[1] : b.min[1]) - terrainHeightAt(map.terrain!, (b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2)!).toBeLessThan(1);
  });

  it('keeps every piece the maps showed, and adds none where no ground is higher than zero', () => {
    for (const [id, hills] of [['maple_court', false], ['iron_tide', false], ['ironworks', false], ['hollowmere_manor', false], ['frost_basin', true], ['shingle_point', true]] as const) {
      const map = official(id);
      const boxes = buildMapGeometry(map);
      const low = onGroundFloor(map, boxes);
      const drawn = boxes.filter((b) => b.kind === 'floor' || b.kind === 'wall' || b.kind === 'solid' || b.kind === 'prop');
      expect(drawn.filter((b) => fromZero(b) && !low(b)), id).toEqual([]);
      expect(drawn.some((b) => low(b) && !fromZero(b)), id).toBe(hills);
    }
  });
});

describe('Minimap.setMap', () => {
  /** What the plan of a new map's room is drawn with, `y` metres up on terrain as high. */
  function filled(level: number, terrain: MapDocument['terrain']): string[] {
    const out: string[] = [];
    let style = '';
    const g = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k === 'fillRect' ? (...at: number[]) => void out.push(`${style} ${at.map((v) => v.toFixed(1)).join()}`) : (t[k as string] ?? (() => undefined))),
      set: (t, k, v) => ((t[k as string] = v), k === 'fillStyle' && (style = String(v)), true),
    });
    const canvas = () => ({ width: 180, height: 180, getContext: () => g }) as unknown as HTMLCanvasElement;
    vi.stubGlobal('document', { createElement: canvas });
    const doc = newMapDocument('Hill');
    doc.classicStructure.tiles = doc.classicStructure.tiles.map((t) => ({ ...t, z: level }));
    new Minimap(canvas()).setMap({ ...doc, terrain });
    const own = ['rgba(42, 58, 85, 0.95)', '#9fb6d8'];
    return out.filter((s) => own.some((c) => s.startsWith(c)));
  }

  it('draws a room on a hill as it draws the same room on the flat', () => {
    const lh = newMapDocument('Hill').classicStructure.levelHeight;
    const flat = filled(0, ground(0).terrain);
    expect(flat.length).toBeGreaterThan(0);
    expect(filled(2, ground(2 * lh).terrain)).toEqual(flat);
    // The same room two storeys up over flat ground: off the plan.
    expect(filled(2, ground(0).terrain)).toEqual([]);
  });
});
