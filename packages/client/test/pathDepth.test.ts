// What hides what where walks and roads are drawn (docs/LOOK.md, "No flicker: walks and roads"): the depth a graphics card
// compares for planes a few centimetres apart, with the depth bias the built meshes have: near, far, over the brow of a
// slope and from above.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { applyBrush, newMapDocument, newTerrain, type MapDocument, type MapPath } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { FOLD_BEND } from '../src/ribbonTriangles.ts';
import { buildPathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes } from '../src/roadMeshes.ts';

/** A level plane as drawn: its height (m) and its polygon offset. */
interface Plane {
  y: number;
  factor: number;
  units: number;
}

/** The nearest anything is drawn (m), a step of a 24-bit depth buffer, and the rows a picture 720 high has for a slope of 1. */
const NEAR = 0.1;
const STEP = 2 ** -24;
const ROWS = 550;
const EYE = 1.6;

/** The depth of `p` in the picture `rows` rows under the one where it is seen edge-on; the eye is `h` m over the ground's plane (a plane's depth changes by the same amount from row to row). */
const depth = (p: Plane, h: number, rows: number): number => 1 + ((p.factor - rows) * NEAR) / (ROWS * (h - p.y)) + p.units * STEP;
/** The depth of `p` along the ray from standing height that meets level ground `d` m away. */
const along = (p: Plane, d: number): number => depth(p, EYE, (ROWS * EYE) / d);
/** The depth of `p` looking straight down on it from `h` m above the ground (no slope then). */
const above = (p: Plane, h: number): number => 1 - NEAR / (h - p.y) + p.units * STEP;

const FAR = [1, 2, 3, 5, 8, 13, 20, 35, 50, 80, 130, 200, 400];
const HIGH = [3, 10, 25, 60, 120, 250, 400];
/** Ground that falls away behind the brow of a slope: how high the eye is over its plane (m), and rows under the one where it is seen edge-on. */
const OVER_ITS_PLANE = [0.15, 0.2, 0.3, 0.5, 0.8, 1.2];
const ROWS_IN = [0.05, 0.25, 0.5, 0.75, 1, 2, 5, 20];
/** `a` hides `b` from everywhere. */
const hides = (a: Plane, b: Plane): void => {
  expect(FAR.filter((d) => along(a, d) >= along(b, d)), 'metres away').toEqual([]);
  expect(HIGH.filter((h) => above(a, h) >= above(b, h)), 'metres above').toEqual([]);
};
/** How far off `a`, `gap` m over `b`, still hides it. */
const hidesTo = (gap: number, b: Plane, a: Omit<Plane, 'y'>): number => FAR.filter((d) => along({ ...a, y: b.y + gap }, d) < along(b, d)).at(-1) ?? 0;

const path = (id: string, points: MapPath['points'], style: MapPath['style'], width: number, uses: MapPath['uses'] = ['road']): MapPath =>
  ({ id, points, closed: false, uses, width, style, layIntoTerrain: true, speed: 1, race: null }) as unknown as MapPath;

/** Level ground with a disc of sand on it, a walk, a road across it, another half over that one, and what they are drawn with. */
const drawn = (() => {
  const t = applyBrush(newTerrain(80, 2), { brush: 'paint', x: 0, z: 0, radius: 9, strength: 1, ground: 'core.pbr_sand' });
  const doc: MapDocument = { ...newMapDocument('Depth'), terrain: t, paths: [path('walk', [[-30, 0, 0], [30, 0, 0]], 'cobble', 3), path('first', [[-10, 0, -30], [-10, 0, 30]], 'asphalt', 6), path('second', [[-13, 0, -30], [-7, 0, 30]], 'asphalt', 6)] };
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  styler.buildTerrain(doc, 't');
  const paths = buildPathMeshes(scene, doc, t, styler, 'p');
  const race = buildRoadMeshes(scene, { ...doc, paths: [path('race', [[-30, 0, -20], [30, 0, -20]], 'asphalt', 8, ['road', 'race'])] }, styler, 'r');
  const plane = (m: AbstractMesh): Plane => ({ y: Math.max(...(m.getVerticesData('position') ?? []).filter((_, i) => i % 3 === 1)), factor: m.material!.zOffset, units: m.material!.zOffsetUnits });
  const all = [...scene.meshes, ...paths, ...race];
  return (start: string): Plane => plane(all.find((m) => m.name.startsWith(start) && m.getTotalVertices() > 0)!);
})();

describe('walks and roads, and what lies over and under them', () => {
  const ground = drawn('t_terrain_');
  const border = drawn('t_terrainblend_');
  const walk = drawn('p_walk');
  const roads = ['first', 'second'].map((id) => ({ surface: drawn(`p_${id}`), line: drawn(`p_${id}_centre`) }));
  const race = { surface: drawn('r_surface'), line: drawn('r_centre'), kerb: drawn('r_curb_l'), start: drawn('r_chequer') };

  it('a floor over a walk or a road hides it: 2 cm above it up to 8 m away, 5 cm up to 20 m, 10 cm up to 50 m', () => {
    for (const under of [walk, ...roads.map((r) => r.surface), race.surface]) {
      expect([0.02, 0.05, 0.1].map((gap) => hidesTo(gap, under, ground))).toEqual([8, 20, 50]);
    }
  });

  it('a flat thing lying on them shows (a prop has no bias), 1 cm thick', () => {
    for (const under of [walk, ...roads.map((r) => r.surface), race.surface]) expect(hidesTo(0.01, under, { factor: 0, units: 0 })).toBe(400);
  });

  it('the ground and the soft borders of its paint never come through them', () => {
    // (The ground may bend up by FOLD_BEND between a ribbon's points.)
    for (const over of [walk, ...roads.map((r) => r.surface), race.surface]) for (const g of [ground, border]) hides(over, { ...g, y: g.y + FOLD_BEND });
  });

  it('nor where they fall away behind the brow of a slope, in the last row they are seen in either', () => {
    for (const over of [walk, ...roads.map((r) => r.surface), race.surface]) for (const g of [ground, border]) {
      const under = { ...g, y: g.y + FOLD_BEND };
      const through = OVER_ITS_PLANE.flatMap((h) => ROWS_IN.filter((rows) => depth(over, h, rows) >= depth(under, h, rows)).map((rows) => `${h} m, row ${rows}`));
      expect(through, 'eye over the plane, row').toEqual([]);
    }
  });

  it('their lines and kerbs lie on them, the start line over all', () => {
    for (const r of [...roads, race]) hides(r.line, r.surface);
    hides(race.kerb, race.surface);
    for (const p of [race.surface, race.line]) hides(race.start, p);
  });

  it('where two roads lie over one another, the one on top hides the other with its lines', () => {
    const [low, high] = [...roads].sort((a, b) => a.surface.y - b.surface.y);
    expect(high!.surface.y).toBeGreaterThan(low!.surface.y);
    hides(high!.surface, low!.surface);
    hides(high!.surface, low!.line);
  });
});
