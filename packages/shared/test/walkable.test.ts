// MapMaker's Walkable overlay (nav/walkable.ts): the checks' navmesh as triangles, the main area apart from what is cut off.
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type MapDocument } from '../src/index.ts';
import { initNavigation, mapNavigation, walkableAreas } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('Walkable overlay', () => {
  it('marks the yard the spawns are on as the main area, and the top of a tall block nobody gets onto as cut off', () => {
    const tiles: MapDocument['classicStructure']['tiles'] = [];
    for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
    const map = makeMap(tiles, [[0, 0, 0], [16, 0, 16]]);
    map.entities.push({ id: 'tower', kind: 'block', position: [8, 0, 8], size: [5, 6, 5], yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 } as MapDocument['entities'][number]);
    const built = mapNavigation(map);
    const w = walkableAreas(built.nav);
    expect(w.positions.length).toBe(w.main.length * 9);
    expect(w.polys.main).toBeGreaterThan(0);
    // The tower's top (6 m up): its triangles are there, and not in the main area.
    const top: number[] = [];
    for (let t = 0; t < w.main.length; t++) if (w.positions[t * 9 + 1]! > 5) top.push(w.main[t]!);
    expect(top.length).toBeGreaterThan(0);
    expect(top.every((m) => m === 0)).toBe(true);
    expect(w.main.some((m) => m === 1)).toBe(true);
    built.nav.destroy();
  });
});
