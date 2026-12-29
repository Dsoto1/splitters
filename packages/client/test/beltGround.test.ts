import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { buildMapGeometry, envVariant, getEnvSpecies, getProp, newTerrain, type EnvVec3, type MapDocument, type PropEntity, type SceneryId } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { drawnGround } from './drawnGround.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

// What stands past the border stands on the ground as it is drawn there, also where the map's edge is steep. It used to
// stand on the curve the ground's points lie on, by its middle alone: rocks showed their round undersides on slopes, and
// city blocks hung up to 7 m off the ground at a corner (docs/LOOK.md, "Where the map's ground ends").

interface Copy {
  model: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** The belt of a map `size` m across whose edge rises and falls by up to 9 m, every 60 m or so. */
function belt(scenery: SceneryId, theme = 'core.prototype', size = 160) {
  const doc: MapDocument = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  const t = newTerrain(size, 2, [0, 0], 'grass');
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(450 * Math.sin(c * 0.21) * Math.cos(r * 0.19));
  doc.terrain = t;
  doc.classicStructure.theme = theme;
  doc.backdrop = { sky: 'plain', scenery, ground: 'grass', haze: 0 };
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const styler = { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) } as unknown as MapStyler;
  const backdrop = new BackdropVisuals(s, styler, {} as ModelLibrary);
  const copies: Copy[] = [];
  const props: PropEntity[] = [];
  const blocks: Mesh[] = [];
  Object.assign(backdrop, {
    scatter: (c: Copy[], far: boolean) => void (!far && copies.push(...c)),
    placeProps: (c: PropEntity[]) => void props.push(...c),
    mergeBlocks: () => void blocks.push(...(backdrop as unknown as { blocks: Mesh[] }).blocks),
  });
  backdrop.build(doc, buildMapGeometry(doc));
  const at = drawnGround(s);
  /** The drawn ground's height at a place `lx`, `lz` from the middle of a thing that is turned by `yaw`; NaN over the map's own ground. */
  const under = (c: { x: number; z: number; yaw: number }, lx = 0, lz = 0): number =>
    at(c.x + lx * Math.cos(c.yaw) + lz * Math.sin(c.yaw), c.z + lz * Math.cos(c.yaw) - lx * Math.sin(c.yaw));
  const { density } = (backdrop as unknown as { profile: { density: number } }).profile;
  return { copies, props, blocks, under, most: Math.round(900 * density) };
}
const isRock = (c: Copy) => /^env\.(rock|deadwood)\./.test(c.model);
const most = (values: number[]) => values.reduce((a, b) => (b > a ? b : a), -Infinity);

describe('what stands past the border, on a steep edge', () => {
  it.each(['mountains', 'mesas', 'forest'] as const)('%s: trees on the ground, and no rock seen from below', (scenery) => {
    const { copies, under } = belt(scenery);
    const trees = copies.filter((c) => !isRock(c));
    const rocks = copies.filter(isRock);
    expect(Math.min(trees.length, rocks.length)).toBeGreaterThan(15);
    // (10 cm in, as ever: a trunk's foot is not level.)
    expect(most(trees.map((c) => Math.abs(c.y + 0.1 - under(c))))).toBeLessThan(0.001);
    // From 24 sides: where a rock's outline starts to turn in by more than 45 degrees, it is in the ground.
    const off = rocks.map((c) => {
      const [id, look] = c.model.split('#');
      const outline = envVariant(getEnvSpecies(id!)!, look === undefined ? look : Number(look)).shapes.flatMap((s) => (s.kind === 'hull' ? s.points : []));
      if (!outline.length) return -Infinity;
      return most(
        Array.from({ length: 24 }, (_, k) => {
          const a = 0.1 + (k * Math.PI) / 12;
          const reach = (q: EnvVec3) => q[0] * Math.sin(a) + q[2] * Math.cos(a) - q[1];
          const q = outline.reduce((x, y) => (reach(y) > reach(x) ? y : x));
          return c.y + q[1] * c.scale - under(c, q[0] * c.scale, q[2] * c.scale);
        }),
      );
    });
    expect(most(off)).toBeLessThan(0.02);
    expect(most(rocks.map((c) => c.y - under(c)))).toBeLessThan(0.001);
  });

  it.each([['city', 'core.factory'], ['forest', 'core.ruins']] as const)('%s, %s: a long thing lies along the hillside, not with one end deep in it', (scenery, theme) => {
    const { props, under } = belt(scenery, theme);
    let hill = 0;
    for (const e of props) {
      const [w, h, l] = getProp(e.model)!.size.map((v) => v * e.scale) as [number, number, number];
      const at = { x: e.position[0], z: e.position[2], yaw: 0 };
      const r = Math.max(w, l) / 2;
      const up = [under(at, r, 0) - under(at, -r, 0), under(at, 0, r) - under(at, 0, -r)] as const;
      const steep = Math.hypot(...up);
      if (!(steep > 2 * r * 0.15)) continue;
      hill++;
      // How much of its long side goes uphill: within 14 degrees of the level line (its own x goes along (cos, -sin) of its turn, its z along (sin, cos)).
      const long = w >= l ? [Math.cos(e.yaw), -Math.sin(e.yaw)] : [Math.sin(e.yaw), Math.cos(e.yaw)];
      expect(Math.abs(long[0]! * up[0] + long[1]! * up[1]) / steep, e.id).toBeLessThan(Math.sin((14 * Math.PI) / 180));
      expect((under({ ...at, yaw: e.yaw }) - e.position[1]) / h, `${e.id}, ${e.model}`).toBeLessThan(0.5);
    }
    expect(hill).toBeGreaterThan(15);
  });

  it.each([['city', 'core.prototype'], ['city', 'core.factory']] as const)('%s, %s: no corner of a prop or a building over the ground', (scenery, theme) => {
    const { props, blocks, under } = belt(scenery, theme);
    expect(Math.min(props.length, blocks.length)).toBeGreaterThan(15);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    const gaps = props.map((e) => {
      const [w, , l] = getProp(e.model)!.size;
      return most(corners.map(([x, z]) => e.position[1] - under({ x: e.position[0], z: e.position[2], yaw: e.yaw }, (x * w * e.scale) / 2, (z * l * e.scale) / 2)));
    });
    expect(most(gaps)).toBeLessThan(-0.09);
    const heights = blocks.map((m) => {
      const e = m.getBoundingInfo().boundingBox.extendSize;
      const at = { x: m.position.x, z: m.position.z, yaw: m.rotation.y };
      gaps.push(most(corners.map(([x, z]) => m.position.y - e.y - under(at, x * e.x, z * e.z))));
      return m.position.y + e.y - under(at);
    });
    expect(most(gaps.slice(props.length))).toBeLessThan(-0.29);
    // (Its walls go down to the lowest corner; its roof stays as high over the ground as it was: 6 m and more.)
    expect(Math.min(...heights)).toBeGreaterThan(5.6);
  });
});

// The belt holds so many things at most. It used to be filled going round from one corner, so where the number ran out
// (on maps from about 240 m across) the last side stayed bare: on St. Jasper's 8 things in the west, 456 in the south.
describe('what stands past a long border', () => {
  it.each([['forest', 'core.prototype'], ['hills', 'core.prototype'], ['city', 'core.factory']] as const)('%s, %s: every side has its share, and no more in all', (scenery, theme) => {
    const { copies, props, blocks, most: budget } = belt(scenery, theme, 400);
    const places = [...copies.map((c) => [c.x, c.z]), ...props.map((e) => [e.position[0], e.position[2]]), ...blocks.map((m) => [m.position.x, m.position.z])] as [number, number][];
    expect(places.length).toBeLessThanOrEqual(budget);
    expect(places.length).toBeGreaterThan(budget - 6);
    const sides = [0, 0, 0, 0];
    for (const [x, z] of places) sides[Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 1) : z > 0 ? 2 : 3]!++;
    expect(Math.min(...sides) / Math.max(...sides), sides.join()).toBeGreaterThan(0.7);
  });
});
