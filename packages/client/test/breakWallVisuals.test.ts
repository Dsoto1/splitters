// Breakable walls as a match or a Test begins (game/breakWallVisuals.ts): each wall is clipped against what of the level is near it.
// Every wall worked out the bounds of every box of the level for that: with 64 walls on St. Jasper's (38,108 boxes) 1.9 s of a Test's start.
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { buildMapDecor, buildMapGeometry, cachedWallSections, loadMap, newMapDocument, visibleFaces, type RenderFace, type WorldBox } from '@tiletrigger/shared';
import { expect, it, vi } from 'vitest';
import { BreakWallVisuals } from '../src/game/breakWallVisuals.ts';
import { MapStyler } from '../src/mapMeshes.ts';

/** A row of rooms, `walls` of them with walls that break. */
function rooms(n: number, walls: number) {
  const d = newMapDocument('Rooms', new Date(0));
  const r = loadMap({ ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: Array.from({ length: n }, (_, i) => ({ id: `room_${i}`, tile: 'core.room', x: i, y: 0, z: 0, rotation: 0, ...(i < walls ? { breakWalls: {} } : {}) })) } });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
}
/** How often a box of the level that is far from every wall is looked at as the walls are made ready. */
function looks(walls: number): number {
  const doc = rooms(14, walls);
  const level = [...buildMapGeometry(doc), ...buildMapDecor(doc)].filter((b) => b.breakWall === undefined);
  let n = 0;
  const far = new Proxy<WorldBox>({ ...level[0]!, min: [900, 0, 900], max: [908, 1, 908] }, { get: (t, k, r) => (k === 'min' && n++, Reflect.get(t, k, r)) });
  const scene = new Scene(new NullEngine());
  new BreakWallVisuals(scene, new MapStyler(scene)).build(doc, [...level, far]);
  return n;
}

it('the level is gone through once, however many walls break', () => {
  expect(looks(2)).toBeGreaterThan(0);
  expect(looks(12)).toBe(looks(2));
});

it('the faces are those of each wall clipped against the whole level', () => {
  const doc = rooms(5, 3);
  const level = [...buildMapGeometry(doc), ...buildMapDecor(doc)].filter((b) => b.breakWall === undefined);
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  const drawn: RenderFace[][] = [];
  vi.spyOn(MapStyler.prototype, 'buildBoxes').mockImplementation((_d, _b, _n, faces) => (drawn.push([...faces!]), []));
  new BreakWallVisuals(scene, styler).build(doc, level);
  vi.restoreAllMocks();
  const whole = cachedWallSections(doc).flatMap((s) => {
    const own: WorldBox[] = [...s.boxes, ...s.trim];
    return visibleFaces([...own, ...level], (i) => i < own.length);
  });
  expect(whole.length).toBeGreaterThan(20);
  expect(drawn[0]!.map((f) => JSON.stringify(f.corners))).toEqual(whole.map((f) => JSON.stringify(f.corners)));
});
