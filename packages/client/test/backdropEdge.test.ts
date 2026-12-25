import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, groundKind, loadMap, newTerrain, terrainHeightAt, withPathsLaid, type MapDocument, type TerrainData } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const styler = (s: Scene): MapStyler => ({ groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) }) as unknown as MapStyler;

// Where a map's own ground ends, the land outside starts. If its first line bends anywhere the map's edge doesn't, it
// stands over the edge in places and the sky shows underneath: a thin bright line in the grass (docs/LOOK.md, "Where the
// map's ground ends").

/** A map whose ground is bumpy right up to its edge, its points `spacing` metres apart. */
function bumpy(spacing: number, wallsPast = 0): MapDocument {
  const m = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  const t = newTerrain(160, spacing, [0, 0], 'grass');
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(90 * Math.sin(c * 1.9 + r * 0.7) + 60 * Math.cos(r * 2.3 - c * 0.4));
  m.terrain = t;
  m.backdrop = { sky: 'plain', scenery: 'none', ground: 'grass', haze: 0 };
  if (wallsPast) m.entities.push({ id: 'block_1', kind: 'block', position: [t.origin[0] - wallsPast + 1, 0, 0], size: [2, 3, 2], yaw: 0, material: 'core.pbr_plaster_white' } as never);
  return m;
}

/** The outside ground's mesh, as triangles. */
interface Outside {
  at(x: number, z: number): number | null;
  /** Its triangles, and how many of them face down or have no width. */
  triangles: number;
  notUp: number;
  /** Where the belt's trees and rocks are stood: the ground's height `d` metres out from the edge's place `i`. */
  stands(i: number, d: number): { x: number; z: number; y: number };
  places: number;
  mesh: { p: number[]; ix: number[] };
}

function outside(doc: MapDocument): Outside {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const backdrop = new BackdropVisuals(s, styler(s));
  backdrop.build(doc, buildMapGeometry(doc));
  const inner = backdrop as unknown as { ground: { per: [number, number][] }; drawnAt(x: number, z: number): number };
  const mesh = s.getMeshByName('backdrop_ground')!;
  const p = mesh.getVerticesData('position')!;
  const ix = mesh.getIndices()!;
  let notUp = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3];
    // (Babylon's own winding, as ComputeNormals reads it: seen from above, a triangle that faces up runs this way round.)
    if ((p[a + 2]! - p[b + 2]!) * (p[c]! - p[b]!) - (p[a]! - p[b]!) * (p[c + 2]! - p[b + 2]!) < 1e-6) notUp++;
  }
  return {
    mesh: { p: [...p], ix: [...ix] },
    triangles: ix.length / 3,
    notUp,
    places: inner.ground.per.length,
    stands(i, d) {
      const [x, z] = inner.ground.per[i]!;
      // (The map lies round the origin; the walls that reach past it move the middle by at most 2 m.)
      const l = Math.hypot(x, z);
      const px = x + (x / l) * d;
      const pz = z + (z / l) * d;
      return { x: px, z: pz, y: inner.drawnAt(px, pz) };
    },
    /** The highest place of the outside ground straight over or under (x, z), or null where there is none. */
    at(x, z) {
      let best: number | null = null;
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3];
        const den = (p[b + 2]! - p[c + 2]!) * (p[a]! - p[c]!) + (p[c]! - p[b]!) * (p[a + 2]! - p[c + 2]!);
        if (Math.abs(den) < 1e-9) continue;
        const u = ((p[b + 2]! - p[c + 2]!) * (x - p[c]!) + (p[c]! - p[b]!) * (z - p[c + 2]!)) / den;
        const v = ((p[c + 2]! - p[a + 2]!) * (x - p[c]!) + (p[a]! - p[c]!) * (z - p[c + 2]!)) / den;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const y = u * p[a + 1]! + v * p[b + 1]! + (1 - u - v) * p[c + 1]!;
        if (best === null || y > best) best = y;
      }
      return best;
    },
  };
}

/**
 * The sides of the outside ground's triangles that only one triangle has, but for the two lines it ends on: along the map
 * and at the far rim. (A line it ends on goes round: every point on it has two such sides, and there are two such lines.)
 */
function looseSides({ mesh: { p, ix } }: Outside): string[] {
  // (By place, not by number: the strip's two points are one where the area ends with the ground.)
  const at = (i: number) => `${p[i * 3]!.toFixed(3)},${p[i * 3 + 1]!.toFixed(3)},${p[i * 3 + 2]!.toFixed(3)}`;
  const sides = new Map<string, { n: number; ends: [string, string] }>();
  for (let i = 0; i < ix.length; i += 3) {
    for (const [a, b] of [[ix[i]!, ix[i + 1]!], [ix[i + 1]!, ix[i + 2]!], [ix[i + 2]!, ix[i]!]] as const) {
      const ends = [at(a), at(b)].sort() as [string, string];
      const key = ends.join(' ');
      const side = sides.get(key) ?? { n: 0, ends };
      side.n++;
      sides.set(key, side);
    }
  }
  const single = [...sides.values()].filter((s) => s.n === 1);
  const next = new Map<string, string[]>();
  for (const { ends: [a, b] } of single) for (const [x, y] of [[a, b], [b, a]] as const) next.set(x, [...(next.get(x) ?? []), y]);
  // The two lines, the innermost and the outermost place walked from; a side on neither is loose.
  const reach = (k: string) => Math.hypot(...k.split(',').map(Number).filter((_, i) => i !== 1));
  const places = [...next.keys()].sort((a, b) => reach(a) - reach(b));
  const seen = new Set<string>();
  for (const start of [places[0]!, places.at(-1)!]) {
    const todo = [start];
    for (let k = todo.pop(); k; k = todo.pop()) {
      if (seen.has(k)) continue;
      seen.add(k);
      todo.push(...next.get(k)!);
    }
  }
  const loose = [...sides.values()].filter((s) => s.n > 2 || (s.n === 1 && !(seen.has(s.ends[0]) && seen.has(s.ends[1]))));
  const forks = [...next].filter(([, to]) => to.length !== 2).map(([k]) => k);
  return [...loose.map((s) => s.ends.join(' ')), ...forks];
}

/** Places a hand's width past the ground's edge, all round, with the ground's height at the edge there. */
function* pastEdge(t: TerrainData): Generator<{ x: number; z: number; edge: number }> {
  const [x0, z0] = t.origin;
  const x1 = x0 + (t.cols - 1) * t.spacing;
  const z1 = z0 + (t.rows - 1) * t.spacing;
  for (let s = 5.3; s < x1 - x0 - 5; s += 0.7) {
    for (const [x, z, ox, oz] of [[x0 + s, z0, 0, -1], [x0 + s, z1, 0, 1], [x0, z0 + s, -1, 0], [x1, z0 + s, 1, 0]] as const) yield { x: x + ox * 0.01, z: z + oz * 0.01, edge: terrainHeightAt(t, x, z)! };
  }
}

describe('the ground past the edge of a map meets the map', () => {
  for (const [name, spacing, walls] of [['points 2 m apart', 2, 0], ['points 2.5 m apart', 2.5, 0], ['walls that reach 4 m past the ground', 2, 4]] as const) {
    it(`never stands over the map's own edge, where the sky would show under it, and never leaves a hole (${name})`, () => {
      const doc = bumpy(spacing, walls);
      const out = outside(doc);
      let worst = 0;
      let deepest = 0;
      let holes = 0;
      for (const { x, z, edge } of pastEdge(doc.terrain!)) {
        const y = out.at(x, z);
        if (y === null) {
          holes++;
          continue;
        }
        worst = Math.max(worst, y - edge);
        deepest = Math.max(deepest, edge - y);
      }
      expect(holes).toBe(0);
      expect(worst).toBeLessThan(0.005);
      expect(deepest).toBeLessThan(0.05);
    });
  }

  it('faces up everywhere and has no triangle without width, also where only some of the edge has a strip to fill', () => {
    for (const walls of [0, 4]) {
      const out = outside(bumpy(2, walls));
      expect(out.triangles).toBeGreaterThan(1000);
      expect(out.notUp).toBe(0);
    }
    // A map of tiles without ground of its own: the land also runs under it.
    const tiles = outside(makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]));
    expect(tiles.triangles).toBeGreaterThan(100);
    expect(tiles.notUp).toBe(0);
  });

  it('needs the edge\'s every point at the edge only: past it the land has no more triangles than one every 4 m makes', () => {
    // bumpy(1.25)'s sides, 14 bands from the edge outwards; the first also holds the edge's own points between.
    const doc = bumpy(1.25);
    const { cols, rows } = doc.terrain!;
    const edge = 2 * (cols - 1 + rows - 1);
    const far = 2 * (Math.ceil((cols - 1) / 3) + Math.ceil((rows - 1) / 3));
    expect(outside(doc).triangles).toBe(edge + far + far * 2 * 13);
  });

  // No point may lie loose on another triangle's side: the crack would show the sky as a dotted line.
  const dir = new URL('../../../maps/', import.meta.url);
  const ours = readdirSync(dir).filter((f) => f.endsWith('.json') && JSON.parse(readFileSync(new URL(f, dir), 'utf8')).terrain);
  it.each(ours)('has no crack past the edge of %s', (f) => {
    const read = loadMap(readFileSync(new URL(f, dir), 'utf8'));
    if (!read.ok) throw new Error(`${f} doesn't load`);
    expect(looseSides(outside({ ...read.map, terrain: withPathsLaid(read.map, []).terrain }))).toEqual([]);
  });
  it('would find a crack: one side cut in two by a point of its own', () => {
    expect(ours.length).toBeGreaterThan(40);
    expect(looseSides(outside(bumpy(2)))).toEqual([]);
    const cut = outside(bumpy(2));
    const { p, ix } = cut.mesh;
    const [a, b, c] = [ix[0]!, ix[1]!, ix[2]!];
    p.push(...[0, 1, 2].map((k) => (p[a * 3 + k]! + p[b * 3 + k]!) / 2));
    const m = p.length / 3 - 1;
    ix.splice(0, 3, a, m, c, m, b, c);
    expect(looseSides(cut).length).toBeGreaterThan(0);
  });

  it('spends nothing on the edge where water lies outside, flat under every floor', () => {
    const doc = bumpy(1.25);
    const { cols, rows, spacing } = doc.terrain!;
    doc.backdrop!.ground = 'water';
    const out = outside(doc);
    expect(out.triangles).toBe(2 * 14 * 2 * (Math.round(((cols - 1) * spacing) / 4) + Math.round(((rows - 1) * spacing) / 4)));
    for (const { x, z, edge } of pastEdge(doc.terrain!)) if (out.at(x, z)! > edge) throw new Error(`stands over the edge at ${x}, ${z}`);
  });

  it('carries the trees and rocks near the edge: they stand on the ground that is drawn', () => {
    for (const spacing of [2, 2.5]) {
      const out = outside(bumpy(spacing));
      let worst = 0;
      for (let i = 0; i < out.places; i++) {
        // (Between the ground's rings too, 30 m apart where the last trees stand: on the curve they lie on, a tree stood off it.)
        for (const d of [1, 3, 5, 10, 14, 23, 34, 48, 68, 95, 112]) {
          const p = out.stands(i, d);
          worst = Math.max(worst, Math.abs(p.y - out.at(p.x, p.z)!));
        }
      }
      expect(worst, `points ${spacing} m apart`).toBeLessThan(0.001);
    }
  });
});

describe('sculpting at the edge in MapMaker', () => {
  /** The same map after an edit: new objects, as every edit makes them. */
  function edited(doc: MapDocument, change: (t: TerrainData) => void): MapDocument {
    const terrain = structuredClone(doc.terrain!);
    change(terrain);
    return { ...doc, terrain };
  }
  function open(theme?: string) {
    const doc = bumpy(2);
    // (A city stands past the edge, and one on the horizon.)
    if (theme) {
      doc.classicStructure.theme = theme;
      doc.backdrop = { ...doc.backdrop!, sky: 'clear', scenery: 'city' };
    }
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const plain = new StandardMaterial('block', s);
    const backdrop = new BackdropVisuals(s, { groundMaterial: (name: string) => new StandardMaterial(name, s), groundScale: () => 8, surfaceMaterial: () => plain } as unknown as MapStyler);
    const show = (d: MapDocument) => backdrop.build(d, buildMapGeometry(d));
    show(doc);
    return { doc, s, show, land: () => s.getMeshByName('backdrop_ground')!, heights: () => [...s.getMeshByName('backdrop_ground')!.getVerticesData('position')!] };
  }
  const edgeUp = (t: TerrainData) => {
    for (let r = 20; r < 26; r++) t.heights[r * t.cols] = t.heights[r * t.cols]! + 400;
  };

  it('the land outside follows once the edge has moved, and goes back with an undo', () => {
    const { doc, show, heights } = open();
    const before = heights();
    const up = edited(doc, edgeUp);
    show(up);
    const after = heights();
    // The edge's first points, on their own height (2 cm under it).
    const t = up.terrain!;
    const near = (x: number, z: number) => {
      for (let i = 0; i < after.length; i += 3) if (Math.abs(after[i]! - x) < 1e-6 && Math.abs(after[i + 2]! - z) < 1e-6) return after[i + 1]!;
      return NaN;
    };
    for (const r of [19, 20, 23, 25, 26]) {
      const z = t.origin[1] + r * t.spacing;
      expect(near(t.origin[0], z)).toBeCloseTo(terrainHeightAt(t, t.origin[0], z)! - 0.02, 5);
    }
    show(doc);
    expect(heights()).toEqual(before);
  });

  it('is left alone, the very same mesh, when the edit was anywhere else', () => {
    const { doc, show, land } = open();
    const was = land();
    show(edited(doc, (t) => {
      t.heights[30 * t.cols + 30] = t.heights[30 * t.cols + 30]! + 300;
    }));
    show({ ...doc, terrain: structuredClone(doc.terrain) });
    expect(land()).toBe(was);
  });

  it('draws only the land and what stands on it again: the sky and the far city stay, and nothing is left behind', () => {
    const { doc, s, show, land } = open('core.industrial');
    const names = () => s.meshes.map((m) => m.name).sort();
    const first = names();
    const materials = s.materials.length;
    const kept = s.meshes.filter((m) => m.name === 'backdrop_sky' || m.name === 'backdrop_city');
    expect(first.some((n) => n.startsWith('backdrop_block'))).toBe(true);
    expect(kept.length).toBeGreaterThan(0);
    const was = land();
    show(edited(doc, edgeUp));
    expect(land()).not.toBe(was);
    expect(names()).toEqual(first);
    // (This test's styler makes a new ground material each time; the game's keeps one.)
    expect(s.materials.length).toBeLessThanOrEqual(materials + 1);
    for (const m of kept) expect(m.isDisposed(), m.name).toBe(false);
  });

  it('a new lowest ground, anywhere, draws all of it again but the sky: it stays, its picture with it', () => {
    const { doc, s, show, land } = open('core.industrial');
    watchCloudShadows(s);
    const sky = s.getMeshByName('backdrop_sky')!;
    const picture = (sky.material as StandardMaterial).reflectionTexture!;
    const [was, names] = [land(), s.meshes.map((m) => m.name).sort()];
    show(edited(doc, (t) => {
      t.heights[30 * t.cols + 30] = -3000;
    }));
    expect(land()).not.toBe(was);
    expect(s.meshes.map((m) => m.name).sort()).toEqual(names);
    expect(s.getMeshByName('backdrop_sky')).toBe(sky);
    expect((sky.material as StandardMaterial).reflectionTexture).toBe(picture);
    expect(s.textures).toContain(picture);
    // (What stands far out is made anew: with the clouds' shade in its first picture.)
    const far = s.meshes.filter((m) => /^backdrop_(ridge|city)$/.test(m.name)).map((m) => m.material as StandardMaterial);
    expect(far.length).toBeGreaterThan(0);
    for (const m of far) expect(!!m.pluginManager?.getPlugin('CloudShadow'), m.name).toBe(true);
  });

  it('another sky takes the old one and its picture with it', () => {
    const { doc, s, show } = open('core.industrial');
    const sky = s.getMeshByName('backdrop_sky')!;
    const pictures = s.textures.length;
    show({ ...doc, backdrop: { ...doc.backdrop!, sky: 'sunset' } });
    expect(sky.isDisposed()).toBe(true);
    expect(s.meshes.filter((m) => m.name.startsWith('backdrop_sky'))).toHaveLength(1);
    expect(s.textures.length).toBe(pictures);
  });

  it('takes the edge\'s new ground too, on a map whose land outside is the theme\'s', () => {
    const { doc, show, land } = open();
    // (From snow to ice, both the snow kind: a different kind of ground changes the backdrop itself, and all of it is built again.)
    const own = { ...edited(doc, (t) => {
      t.materials = t.materials.map(() => 1);
      t.grounds = ['core.pbr_snow'];
    }), backdrop: undefined } as unknown as MapDocument;
    expect(groundKind('core.pbr_ice')).toBe(groundKind('core.pbr_snow'));
    show(own);
    const was = land().material!.name;
    show(edited(own, (t) => {
      t.materials = t.materials.map(() => 1);
      t.grounds = ['core.pbr_ice'];
    }));
    expect(land().material!.name).not.toBe(was);
  });
});
