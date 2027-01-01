// Breakable walls as a match or a Test begins (game/breakWallVisuals.ts): each wall is clipped against what of the level is near it.
// Every wall worked out the bounds of every box of the level for that: with 64 walls on St. Jasper's (38,108 boxes) 1.9 s of a Test's start.
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { buildMapDecor, buildMapGeometry, cachedWallSections, loadMap, newMapDocument, visibleFaces, wallSectionIndex, type RenderFace, type WorldBox } from '@tiletrigger/shared';
import { expect, it, vi } from 'vitest';
import { BreakWallVisuals } from '../src/game/breakWallVisuals.ts';
import { proxyable } from '../src/game/shadowProxy.ts';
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

it("a wall that breaks casts its own shadow: none of the map's merged casters is made again for it, before or after a break", () => {
  const doc = rooms(5, 3);
  const level = [...buildMapGeometry(doc), ...buildMapDecor(doc)].filter((b) => b.breakWall === undefined);
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  const walls = new BreakWallVisuals(scene, styler);
  walls.build(doc, level);
  const drawn = () => scene.meshes.filter((m) => m.name.includes('breakwall') && m.isEnabled() && m.getTotalVertices() > 0);
  const merged = () => drawn().filter((m) => (m.freezeWorldMatrix(), proxyable(m))).map((m) => m.name);
  const standing = drawn().length;
  expect([standing > 0, merged()]).toEqual([true, []]);
  // (The level's own walls do go in with the rest.)
  const own = styler.buildBoxes(doc, level, 'map_level', visibleFaces(level, () => true));
  expect(own.some((m) => (m.freezeWorldMatrix(), proxyable(m)))).toBe(true);
  walls.apply(new Map([[wallSectionIndex(doc, 0), [0, 0]]]));
  expect([drawn().some((m) => m.name.includes('rest')), merged()]).toEqual([true, []]);
  // And none of them is kept from casting, or from taking blood and soot as the walls beside them do.
  for (const m of drawn()) expect(m.metadata).toMatchObject({ castsAlone: true });
  for (const m of drawn()) expect([m.metadata.castsNoShadow, m.metadata.breakable]).toEqual([undefined, undefined]);
});
