// The house walkthrough (2026-12-12): File → Open and the Map card showed a plan with spawn dots on bare ground for a
// map made with the Build tool. MapMaker's map is the map as made, where a building is one placement, and the plan
// drew only what was already floors and walls. frontend/mapPlan.ts planMap works the buildings out first.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCommand, buildMapGeometry, loadMap, newMapDocument, newTerrain, roomCommand, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import { drawMapPlan, planMap } from '../src/frontend/mapPlan.ts';

const blank = (): MapDocument => {
  const d = newMapDocument('Plan');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [] };
};
/** A map as MapMaker holds it: one room made with the Build tool, bays (2,2) to (4,3) on the ground level. */
const withRoom = (): MapDocument => {
  const doc = blank();
  const r = roomCommand(doc, { x0: 2, y0: 2, x1: 4, y1: 3 }, 0);
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
/** What the plan draws of a map's structure: its floor boxes (a building's walls and roof are floor boxes too), by their place. */
const drawn = (map: MapDocument): WorldBox[] => buildMapGeometry(map).filter((b) => b.kind === 'floor');
const places = (boxes: WorldBox[]): string[] => boxes.map((b) => `${b.min.map((v) => v.toFixed(2))} ${b.max.map((v) => v.toFixed(2))}`).sort();
const spawn: MapDocument['entities'][number] = { id: 'spawn_a', kind: 'spawn', position: [10, 0, 10], yaw: 0, faction: null };

describe('the plan of a map as MapMaker holds it', () => {
  it('draws a building made with the Build tool', () => {
    const made = withRoom();
    expect(made.setPieces?.length).toBe(1);
    // As made there is nothing to draw: the room is one placement, not floors and walls.
    expect(drawn(made)).toEqual([]);
    const plan = drawn(planMap(made));
    expect(plan.length).toBeGreaterThan(4);
    // It lies where the room was drawn: 3 bays by 2 of 4 m, from (4, 4) to (16, 12).
    expect([Math.min(...plan.map((b) => b.min[0])), Math.min(...plan.map((b) => b.min[2])), Math.max(...plan.map((b) => b.max[0])), Math.max(...plan.map((b) => b.max[2]))]).toEqual([4, 4, 16, 12]);
    // A slab at the ground and walls standing on it.
    expect(plan.some((b) => b.max[1] <= 0.01 && b.max[0] - b.min[0] === 12 && b.max[2] - b.min[2] === 8)).toBe(true);
    expect(plan.some((b) => b.min[1] === 0 && b.max[1] > 3 && Math.min(b.max[0] - b.min[0], b.max[2] - b.min[2]) <= 0.6)).toBe(true);
  });

  it('is the plan of the same map loaded to play', () => {
    const made: MapDocument = { ...withRoom(), entities: [spawn] };
    const loaded = loadMap(JSON.parse(JSON.stringify(made)));
    if (!loaded.ok) throw new Error(loaded.issues.map((i) => i.message).join('; '));
    expect(loaded.map.setPieces).toBeUndefined();
    expect(places(drawn(planMap(made)))).toEqual(places(drawn(loaded.map)));
    // The map's own things are the ones given: its name, its spawn points.
    expect(planMap(made).metadata).toEqual(made.metadata);
    expect(planMap(made).entities.filter((e) => e.kind === 'spawn').map((e) => e.id)).toEqual(['spawn_a']);
  });

  it('a map with no buildings, and one loaded to play, are drawn as they are', () => {
    const plain = newMapDocument('Plain');
    expect(planMap(plain)).toBe(plain);
    // Loaded to play, the buildings are floors and walls already: nothing is worked out a second time.
    const loaded = loadMap(JSON.parse(JSON.stringify({ ...withRoom(), entities: [spawn] })));
    if (!loaded.ok) throw new Error(loaded.issues.map((i) => i.message).join('; '));
    expect(planMap(loaded.map)).toBe(loaded.map);
    // And the plan's own map, handed back in, is not worked out again.
    const once = planMap(withRoom());
    expect(planMap(once)).toBe(once);
  });
});

// The plan on a map card measured its ground floor from the map's zero: on a hill a house had no walls and see-through floors.
describe('the plan on a map card, on a hill', () => {
  afterEach(() => vi.unstubAllGlobals());
  const [GROUND, UPPER, WALL] = ['#22314c', 'rgba(79, 107, 255, 0.22)', '#a9c0e0'];

  /** What the plan of a new map's room is drawn with, `level` storeys up, on terrain `y` metres high. */
  function filled(level: number, y: number): string[] {
    const out: string[] = [];
    let style = '';
    const g = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k === 'fillRect' ? (...at: number[]) => void out.push(`${style} ${at.map((v) => v.toFixed(1)).join()}`) : (t[k as string] ?? (() => undefined))),
      set: (t, k, v) => ((t[k as string] = v), k === 'fillStyle' && (style = String(v)), true),
    });
    vi.stubGlobal('window', { devicePixelRatio: 1 });
    const doc = newMapDocument('Hill');
    doc.classicStructure.tiles = doc.classicStructure.tiles.map((t) => ({ ...t, z: level }));
    const flat = newTerrain(80, 2);
    const terrain = { ...flat, baseY: 0, heights: flat.heights.map(() => Math.round(y * 100)) };
    drawMapPlan({ clientWidth: 360, clientHeight: 170, getContext: () => g } as unknown as HTMLCanvasElement, { ...doc, terrain });
    return out.filter((s) => [GROUND, UPPER, WALL].some((c) => s.startsWith(c!)));
  }

  it('draws a room there as the same room on the flat, and a storey above as before', () => {
    const lh = newMapDocument('Hill').classicStructure.levelHeight;
    // (Terrain, flat at zero: a map's ground changes what the plan frames.)
    const flat = filled(0, 0);
    expect(flat.some((s) => s.startsWith(GROUND!))).toBe(true);
    expect(flat.some((s) => s.startsWith(WALL!))).toBe(true);
    expect(filled(2, 2 * lh)).toEqual(flat);
    // Two storeys over flat ground: see-through floors, no walls.
    const up = filled(2, 0);
    expect(up.length).toBeGreaterThan(0);
    expect(up.every((s) => s.startsWith(UPPER!))).toBe(true);
  });
});
