import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { borderEdges, borderFloor, borderGround, buildMapGeometry, coastHeightAt, coastSides, loadMap, newTerrain, type MapDocument } from '@tiletrigger/shared';
import { BorderVisuals } from '../src/borderVisuals.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import { EnvScatter } from '../src/environment/envScatter.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const styler = (s: Scene): MapStyler => ({ groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) }) as unknown as MapStyler;

function ironCoast(): MapDocument {
  const r = loadMap(readFileSync(new URL('../../../maps/iron_coast.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('iron_coast does not load');
  return r.map;
}

/** Bumpy ground right up to its edge, its points `spacing` metres apart, coast on two sides. */
function bumpy(spacing: number): MapDocument {
  const m = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  const t = newTerrain(160, spacing, [0, 0], 'grass');
  t.boundary = true;
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(90 * Math.sin(c * 1.9 + r * 0.7) + 60 * Math.cos(r * 2.3 - c * 0.4));
  m.terrain = t;
  m.backdrop = { sky: 'plain', scenery: 'none', ground: 'water', haze: 0, border: 'none', borderSides: { east: 'coast', west: 'coast' } };
  return m;
}

async function drawn(doc: MapDocument, models?: ModelLibrary): Promise<Scene> {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const border = new BorderVisuals(s, styler(s), models);
  border.update(doc, buildMapGeometry(doc));
  await border.ready;
  return s;
}

interface Shore {
  /** The most the shore stands over and under the map's edge, in metres, looked at every 25 cm along both sides. */
  over: number;
  under: number;
  /** Triangles of the shore that have no width seen from above, or lie the wrong way up. */
  notUp: number;
  triangles: number;
}

/** The shore's own first line against the map's edge. */
function shore(doc: MapDocument, s: Scene): Shore {
  const floor = borderFloor(doc, buildMapGeometry(doc));
  const mesh = s.getMeshByName('border_coast') as Mesh;
  const p = mesh.getVerticesData('position')!;
  const ix = mesh.getIndices()!;
  let over = -Infinity;
  let under = -Infinity;
  for (const e of borderEdges(doc).filter((x) => x.style === 'coast')) {
    // The points on the line itself (it used to start 5 cm out), in order along it.
    const line: [number, number][] = [];
    for (let i = 0; i < p.length; i += 3) {
      const v = (p[i]! - e.a[0]) * e.out[0] + (p[i + 2]! - e.a[1]) * e.out[1];
      const u = ((p[i]! - e.a[0]) * (e.b[0] - e.a[0]) + (p[i + 2]! - e.a[1]) * (e.b[1] - e.a[1])) / e.length;
      if (Math.abs(v) < 0.06) line.push([u, p[i + 1]!]);
    }
    line.sort((a, b) => a[0] - b[0]);
    expect(line[0]![0]).toBeLessThanOrEqual(0);
    expect(line.at(-1)![0]).toBeGreaterThanOrEqual(e.length);
    let k = 0;
    for (let u = 0; u <= e.length; u += 0.25) {
      while (line[k + 1]![0] < u) k++;
      const [u0, y0] = line[k]!;
      const [u1, y1] = line[k + 1]!;
      const y = u1 > u0 ? y0 + ((y1 - y0) * (u - u0)) / (u1 - u0) : y0;
      const edge = borderGround(doc, e.a[0] + ((e.b[0] - e.a[0]) * u) / e.length, e.a[1] + ((e.b[1] - e.a[1]) * u) / e.length, floor);
      over = Math.max(over, y - edge);
      under = Math.max(under, edge - y);
    }
  }
  let notUp = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3];
    if ((p[a + 2]! - p[b + 2]!) * (p[c]! - p[b]!) - (p[a]! - p[b]!) * (p[c + 2]! - p[b + 2]!) < 1e-6) notUp++;
  }
  return { over, under, notUp, triangles: ix.length / 3 };
}

describe('the shore past a coast side', () => {
  it("meets the map's edge along both of Iron Coast's sea sides: no gap to see through", async () => {
    const doc = ironCoast();
    const got = shore(doc, await drawn(doc));
    expect(got.over).toBeLessThan(0.01);
    expect(got.under).toBeLessThan(0.05);
    expect(got.notUp).toBe(0);
  });

  it.each([1, 1.25, 2, 4])('meets a bumpy edge with a point every %s m', async (spacing) => {
    const doc = bumpy(spacing);
    const got = shore(doc, await drawn(doc));
    expect(got.over).toBeLessThan(0.01);
    expect(got.under).toBeLessThan(0.05);
    expect(got.notUp).toBe(0);
  });

  it("a sand forest's low band comes down to the ground where the forest ends at the shore", async () => {
    vi.spyOn(EnvScatter.prototype, 'set').mockResolvedValue(undefined as never);
    const doc = ironCoast();
    doc.backdrop = { ...doc.backdrop!, ground: 'sand' };
    const s = await drawn(doc, {} as ModelLibrary);
    const sides = coastSides(doc, borderFloor(doc, buildMapGeometry(doc)));
    let ends = 0;
    for (const c of sides) {
      // The band's last points towards the sea (south), past this side only.
      const points: [number, number, number][] = [];
      for (const m of s.meshes.filter((x) => x.name === 'border_shade')) {
        const p = m.getVerticesData('position')!;
        const mine: [number, number, number][] = [];
        for (let i = 0; i < p.length; i += 3) if ((p[i]! - c.edge.a[0]) * c.edge.out[0] > 5) mine.push([p[i]!, p[i + 1]!, p[i + 2]!]);
        // (The north side's own band reaches round the corner; the coast's is the one that runs south along it.)
        if (Math.min(...mine.map((q) => q[2])) < c.edge.a[1] / 2 + c.edge.b[1] / 2 + 100) points.push(...mine);
      }
      const south = Math.min(...points.map((q) => q[2]));
      const last = points.filter((q) => q[2] < south + 0.01).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
      // Between its points too: the ground falls away outwards, and a straight line over it would leave a thin gap.
      for (let i = 1; i < last.length; i++) {
        const [[x0, y0], [x1, y1]] = [last[i - 1]!, last[i]!];
        for (let k = 0; k <= 1; k += 0.05) {
          const x = x0 + (x1 - x0) * k;
          expect(y0 + (y1 - y0) * k - coastHeightAt(sides, x, south)!, `the band's end at ${x.toFixed(0)}, ${south.toFixed(0)}`).toBeLessThan(0);
          ends++;
        }
      }
      // Along the forest it closes the view.
      expect(Math.max(...points.map(([x, y, z]) => y - (coastHeightAt(sides, x, z) ?? y)))).toBeGreaterThan(5);
    }
    expect(ends).toBeGreaterThanOrEqual(100);
  });

  it('the forest behind it stands on its own land all along', async () => {
    const doc = ironCoast();
    const s = await drawn(doc);
    const sides = coastSides(doc, borderFloor(doc, buildMapGeometry(doc)));
    // (The coast's trees and the north side's, cones without a model library; the coast's reach further south.)
    const woods = s.meshes.filter((m) => m.name === 'border_trees_far').map((m) => (m as Mesh).thinInstanceGetWorldMatrices().map((w) => w.getTranslation()));
    const coast = woods.sort((a, b) => Math.min(...a.map((p) => p.z)) - Math.min(...b.map((p) => p.z)))[0]!;
    for (const c of sides) {
      const mine = coast.filter((p) => (p.x - c.edge.a[0]) * c.edge.out[0] > 0);
      expect(mine.length).toBeGreaterThan(200);
      // (A front tree's foot 15 cm in the ground, a far one's 30 cm.)
      const deep = mine.map((p) => coastHeightAt(sides, p.x, p.z)! - p.y);
      expect(Math.min(...deep)).toBeGreaterThan(0.149);
      expect(Math.max(...deep)).toBeLessThan(0.301);
    }
  });
});
