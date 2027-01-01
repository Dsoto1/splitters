// A front goes with its breakable wall in play (BREAK-FRONTS; shared sim/breakWalls.ts): drawn beside the standing wall,
// and once broken, what is left of it round the hole; chunks of its colour fly too.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Scene } from '@babylonjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMapDecor, buildMapGeometry, cachedWallSections, wallSectionIndex, type MapDocument, type RenderFace, type WorldBox } from '@tiletrigger/shared';

const drawn = vi.hoisted(() => new Map<string, { boxes: WorldBox[]; faces: RenderFace[] }>());
vi.mock('../src/mapMeshes.ts', () => ({
  MapStyler: class {
    buildBoxes(_doc: unknown, boxes: WorldBox[], name: string, faces: RenderFace[]) {
      drawn.set(name, { boxes, faces });
      return [];
    }
  },
}));
const { BreakWallVisuals, frontColour } = await import('../src/game/breakWallVisuals.ts');

const base = JSON.parse(readFileSync(fileURLToPath(new URL('../../../maps/test_coverage.json', import.meta.url)), 'utf8')) as MapDocument;
/** One room about the origin in fieldstone, its south wall breakable. */
const map: MapDocument = {
  ...base,
  entities: [],
  classicStructure: {
    cellSize: 8,
    levelHeight: 4,
    theme: base.classicStructure.theme,
    tiles: [{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, options: { facade: 'collegiate_fieldstone' }, edges: { '0,0,0:S': 'windows_school' }, breakWalls: { sides: ['0,0,0:S'] } }],
  },
};
/** The materials whose faces a set draws. */
const looks = (name: string) => new Set((drawn.get(name)?.faces ?? []).map((f) => drawn.get(name)!.boxes[f.box]!.surface?.material));

describe('a front and its breakable wall, drawn', () => {
  beforeEach(() => drawn.clear());

  it('stands with the wall, and is cut with it', () => {
    const level = [...buildMapGeometry(map), ...buildMapDecor(map)].filter((b) => b.breakWall === undefined);
    // The level itself keeps none of the cladding before the wall.
    expect(level.some((b) => b.surface?.material === 'core.pbr_collegiate_rubble' && b.min[0] < 0 && b.max[0] > 0 && b.min[1] < 1 && b.max[1] > 1 && b.max[2] < -3.9)).toBe(false);
    const view = new BreakWallVisuals({} as Scene, {} as never);
    view.build(map, level);
    expect(looks('map_breakwall')).toContain('core.pbr_collegiate_rubble');
    expect(looks('map_breakwall')).toContain('core.collegiate_trim');
    expect(looks('map_breakwall_rest').size).toBe(0);

    view.apply(new Map([[wallSectionIndex(map, 0), [0, 0] as const]]));
    expect(looks('map_breakwall').size).toBe(0);
    expect(looks('map_breakwall_rest')).toContain('core.pbr_collegiate_rubble');
    expect(looks('map_breakwall_rest')).toContain('core.collegiate_trim');
    // Nothing of it hangs in the middle of the hole.
    const rest = drawn.get('map_breakwall_rest')!;
    expect(rest.faces.some((f) => ((b) => b.min[0] < 0 && b.max[0] > 0 && b.min[1] < 1.5 && b.max[1] > 1.5)(rest.boxes[f.box]!))).toBe(false);
  });

  it('gives its colour to its share of the chunks: the material under its tint', () => {
    const [wall] = cachedWallSections(map);
    // #8f8068 under #fff5e0.
    expect(frontColour(wall!)).toBe('#8f7b5b');
    expect(frontColour({ ...wall!, trim: [] })).toBeUndefined();
  });
});
