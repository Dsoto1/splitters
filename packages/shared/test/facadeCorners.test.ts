// Nobody looks in behind a facade drawn from models (map/geometry.ts buildFacades: city/facades.glb and the packs' own
// files). Most of its panels are skins that stand 32 cm in front of our wall, so they need an end where the dressed wall
// ends (St. Jasper's Gym Front, 2026-12-22: a pale strip beside the last window). Checked on the models' own triangles.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACADE_FILES, MODEL_FACADES, buildFacades, buildMapDecor, buildMapGeometry, type Facade, type FacadePiece, type MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

type P3 = readonly [number, number, number];
type Triangle = readonly [P3, P3, P3];
type Tile = MapDocument['classicStructure']['tiles'][number];
type Edges = NonNullable<Tile['edges']>;

/** Every facade piece's triangles, as its file has them (each node stands at the origin), by the piece's name. */
const MESHES = new Map<string, Triangle[]>();
interface Gltf {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { attributes: { POSITION: number }; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
}
for (const file of Object.keys(FACADE_FILES)) {
  const glb = readFileSync(new URL(`../../client/public/${file}`, import.meta.url));
  const json = glb.readUInt32LE(12);
  const { nodes, meshes, accessors, bufferViews } = JSON.parse(glb.subarray(20, 20 + json).toString('utf8')) as Gltf;
  const start = (a: Gltf['accessors'][number]) => 28 + json + (bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (const node of nodes) {
    if (node.mesh === undefined) continue;
    MESHES.set(
      node.name,
      meshes[node.mesh]!.primitives.flatMap(({ attributes, indices }) => {
        const p = accessors[attributes.POSITION]!;
        const stride = bufferViews[p.bufferView]!.byteStride ?? 12;
        const point = (i: number): P3 => [0, 4, 8].map((o) => glb.readFloatLE(start(p) + i * stride + o)) as unknown as P3;
        const ix = accessors[indices]!;
        const index = (i: number) => (ix.componentType === 5125 ? glb.readUInt32LE(start(ix) + i * 4) : glb.readUInt16LE(start(ix) + i * 2));
        return Array.from({ length: ix.count / 3 }, (_, t): Triangle => [point(index(t * 3)), point(index(t * 3 + 1)), point(index(t * 3 + 2))]);
      }),
    );
  }
}

/** A map's facades as triangles, each piece placed as the game places it (client game/cityVisuals.ts: turned to face out, x mirrored). */
function drawn(map: MapDocument): Triangle[] {
  return buildFacades(map).flatMap((f) => {
    const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
    const at = ([x, y, z]: P3): P3 => [f.at[0] - x * f.sx * c + z * s, f.at[1] + y * f.sy, f.at[2] + x * f.sx * s + z * c];
    return MESHES.get(f.piece)!.map(([p, q, r]): Triangle => [at(p), at(q), at(r)]);
  });
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** How far a ray goes until it meets a triangle, from either side of it (the kit's materials are drawn from both). */
function reach(triangles: readonly Triangle[], from: P3, dir: P3): number {
  let best = Infinity;
  for (const [a, b, c] of triangles) {
    const [e, f] = [sub(b, a), sub(c, a)];
    const p = cross(dir, f);
    const det = dot(e, p);
    if (Math.abs(det) < 1e-9) continue;
    const t = sub(from, a);
    const u = dot(t, p) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(t, e);
    const v = dot(dir, q) / det;
    if (v < 0 || u + v > 1) continue;
    const d = dot(f, q) / det;
    if (d > 0 && d < best) best = d;
  }
  return best;
}
/** The triangles with a corner within `r` of a place. */
const near = (triangles: readonly Triangle[], [x, , z]: P3, r: number) => triangles.filter((t) => t.some((p) => Math.hypot(p[0] - x, p[2] - z) < r));

const KITS = [...MODEL_FACADES];
const room = (id: string, x: number, y: number, z: number, facade?: Facade, edges?: Edges): Tile => ({ id, tile: 'core.room', x, y, z, rotation: 0, ...(facade ? { options: { facade } } : {}), ...(edges ? { edges } : {}) });
/** The four ways along a wall, and for each the two sides of a room whose walls run that way: unit vectors in x and z. */
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/**
 * Looks out along the wall from 5 cm before the end of the facade on side `out` of the room at the origin (its end
 * toward `along`), everywhere behind the facade's skin from height `y0` to the top of the parapet over the roof line
 * `roof`: how many looks, and those that get out.
 */
function atEnd(map: MapDocument, along: readonly [number, number], out: readonly [number, number], y0: number, roof: number): { looks: number; open: string[] } {
  const place = (u: number, v: number, y: number): P3 => [along[0] * u + out[0] * v, y, along[1] * u + out[1] * v];
  const triangles = near(drawn(map), place(4, 4, 0), 3.2);
  const open: string[] = [];
  let looks = 0;
  for (let y = y0 + 0.07; y < roof + 4 / 3; y += 0.19) {
    for (let v = 4.03; v < 5.1; v += 0.05) {
      const from = place(3.95, v, y);
      // Behind the facade: something of it stands farther out, and over the roof line (a parapet) also overhead.
      if (reach(triangles, from, [out[0], 0, out[1]]) > 0.6 || (y > roof && reach(triangles, from, [0, 1, 0]) > 1.4)) continue;
      looks++;
      if (reach(triangles, from, [along[0], 0, along[1]]) > 0.07) open.push(`${y.toFixed(2)} m up, ${(v - 4).toFixed(2)} m out`);
    }
  }
  return { looks, open };
}

/** The kits whose panels are skins (the packs' own panels are boxes, with sides of their own). */
const SKINS = ['brick', 'storefront', 'plaster'] as const satisfies readonly Facade[];
/** The panels across a facade's ends: no bay is as narrow as 53 cm. */
const ends = (map: MapDocument) => buildFacades(map).filter((f) => f.sx <= 0.2);
/** Where a panel stands, in centimetres. */
const spot = (f: FacadePiece) => f.at.map((v) => Math.round(v * 100)).join(' ');

describe('a facade drawn from models is shut where it ends', () => {
  it.each(KITS)('%s: beside a wall without one, from the ground to the top of its parapet, on every side', (facade) => {
    for (const [ax, ay] of WAYS) {
      // Two rooms side by side, two storeys high; only the first wears the facade.
      const map = makeMap([room('a', 0, 0, 0, facade), room('b', 0, 0, 1, facade), room('c', ax, ay, 0), room('d', ax, ay, 1)]);
      for (const out of [[ay, ax], [-ay, -ax]] as const) {
        const { looks, open } = atEnd(map, [ax, ay], out, 0, 8);
        expect(looks, 'looks from behind it').toBeGreaterThan(200);
        expect(open.slice(0, 5), `along ${ax}, ${ay} on side ${out.join(', ')}: ${open.length} of ${looks} looks get out`).toEqual([]);
      }
    }
  });

  it.each(SKINS)('%s: no slit is left where the panel across its end meets its face', (facade) => {
    // Looks from 3 m off, all round the front, at the last millimetres before the end of the wall and the first ones past it.
    for (const [ax, ay] of WAYS) {
      const triangles = drawn(makeMap([room('a', 0, 0, 0, facade), room('b', 0, 0, 1, facade), room('c', ax, ay, 0), room('d', ax, ay, 1)]));
      for (const [ox, oz] of [[ay, ax], [-ay, -ax]] as const) {
        const end = near(triangles, [ax * 4 + ox * 4, 0, ay * 4 + oz * 4], 3.2);
        const open: string[] = [];
        for (let y = 0.07; y < 8; y += 0.23) {
          for (let mm = -3.5; mm < 5; mm += 1) {
            // (A look that leaves the end behind it goes on in the open air.)
            for (let turn = mm > 0 ? 0 : -60; turn <= 60; turn += 15) {
              const [across, off] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
              const [u, v] = [4 + mm / 1000 + across * 3, 4.32 + off * 3];
              const inward = (reach(end, [ax * u + ox * v, y, ay * u + oz * v], [-ax * across - ox * off, 0, -ay * across - oz * off]) - 3) * off;
              // (The plaster's shop windows lie 12 cm behind its face.)
              if (inward > 0.15) open.push(`${y.toFixed(2)} m up, ${mm} mm past the end, from ${turn} degrees`);
            }
          }
        }
        expect(open.slice(0, 5), `along ${ax}, ${ay} on side ${ox}, ${oz}: ${open.length} looks get in`).toEqual([]);
      }
    }
  });

  it.each(SKINS)('%s: nothing is added where the end is shut already', (facade) => {
    const dressed = (id: string, x: number, y: number, z = 0) => room(id, x, y, z, facade);
    // The facade goes on, or turns a corner: outward (a column) or inward.
    expect(ends(makeMap([dressed('a', 0, 0), dressed('b', 1, 0)])).map(spot), 'a wall that goes on').toEqual([]);
    expect(ends(makeMap([dressed('a', 0, 0), dressed('b', 1, 0), dressed('c', 1, 1)])).map(spot), 'an L of three rooms').toEqual([]);
    // A plain room stands across the end to the north (up to the roof line), none to the south.
    const across = ends(makeMap([dressed('a', 0, 0), room('b', 1, 0, 0), room('c', 1, 1, 0)])).filter((f) => f.at[1] < 4);
    expect(across.length, 'a wall across one of the two ends').toBeGreaterThan(0);
    expect(across.filter((f) => f.at[2] > 0).map(spot), 'a wall across it').toEqual([]);
    // The next room is a storey higher: its own facade stands beside the parapet's end.
    expect(ends(makeMap([dressed('a', 0, 0), dressed('b', 1, 0), dressed('c', 1, 0, 1)])).map(spot), 'a higher house next to it').toEqual([]);
  });

  it.each(SKINS)('%s: the end beside a lower wall of the same facade is shut too', (facade) => {
    const map = makeMap([room('a', 0, 0, 0, facade), room('b', 1, 0, 0, facade, { '0,0,0:N': 'half' })]);
    const { looks, open } = atEnd(map, [1, 0], [0, 1], 1.2, 4);
    expect(looks).toBeGreaterThan(100);
    expect(open.slice(0, 5), `${open.length} of ${looks} looks get out`).toEqual([]);
  });

  it.each(SKINS)('%s: goes on to a corner column that stands farther out, outside the own wall of open ground next door', (facade) => {
    // (A yard builds its own wall against the house, so the facade on that side stands 50 cm farther out and the column with it.)
    const yard = (id: string, x: number, y: number, z: number): Tile => ({ id, tile: 'core.yard', x, y, z, rotation: 0 });
    for (const [ax, ay] of WAYS) {
      const triangles = drawn(makeMap([room('a', 0, 0, 0, facade), room('b', 0, 0, 1, facade), yard('c', ax, ay, 0), yard('d', ax, ay, 1)]));
      for (const [ox, oz] of [[ay, ax], [-ay, -ax]] as const) {
        const place = (u: number, v: number, y: number): P3 => [ax * u + ox * v, y, ay * u + oz * v];
        const corner = near(triangles, place(4, 4, 0), 3.2);
        const open: string[] = [];
        // From the end of the wall to the middle of the column, up to the top of the parapet: looks from 3 m off, all round
        // the front, at a place 3 cm before our wall.
        for (let y = 0.07; y < 8 + 4 / 3; y += 0.23) {
          for (let u = 4.02; u < 4.66; u += 0.07) {
            for (let turn = -75; turn <= 75; turn += 25) {
              const [across, off] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
              if (reach(corner, place(u + across * 3, 4.03 + off * 3, y), [-ax * across - ox * off, 0, -ay * across - oz * off]) > 2.99) open.push(`${y.toFixed(2)} m up, ${(u - 4).toFixed(2)} m past the end, from ${turn} degrees`);
            }
          }
        }
        expect(open.slice(0, 5), `along ${ax}, ${ay} on side ${ox}, ${oz}: ${open.length} looks get to our wall`).toEqual([]);
      }
    }
  });

  it.each(SKINS)('%s: an end shares no plane with the trim on the wall behind it', (facade) => {
    // A courtyard's own wall stands behind the facade to the north, and ends with it where the open part begins.
    const yard = (id: string, x: number, edges?: Edges): Tile => ({ id, tile: 'core.yard', x, y: 1, z: 0, rotation: 0, ...(edges ? { edges } : {}) });
    const map = makeMap([room('a', 0, 0, 0, facade), room('b', 1, 0, 0), yard('c', 0), yard('d', 1, { '0,0,0:S': 'open' })]);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    const panels = ends(map);
    expect(panels.length).toBeGreaterThan(1);
    for (const f of panels) {
      const [u, wide] = [f.at[2], (f.sx * 8) / 3 / 2];
      const facing = Math.sin(f.yaw) > 0 ? 'max' : 'min';
      const level = boxes.filter((b) => Math.abs(b[facing][0] - f.at[0]) < 0.004 && b.min[2] < u + wide - 0.005 && b.max[2] > u - wide + 0.005 && b.max[1] > f.at[1] + 0.005 && b.min[1] < f.at[1] + 1.3);
      expect(level.map((b) => `${b.kind} ${b.sourceId}`), `the end at ${spot(f)}`).toEqual([]);
    }
  });
});

describe('the corner of a facade drawn from models is shut over the roof line', () => {
  it.each(KITS)('%s: no look past the corner column, between the two cornices or down into it', (facade) => {
    const map = makeMap([room('a', 0, 0, 0, facade)]);
    const triangles = drawn(map);
    // How tall the cornice is: what a look straight down meets over the middle of the north wall.
    const tall = 3 - reach(triangles, [0.1, 7, 4.25], [0, -1, 0]);
    expect(tall).toBeGreaterThan(0.4);
    // The column is one length from the ground to 12 cm over the cornices, its pattern drawn out by about a third at the most.
    const columns = buildFacades(map).filter((f) => /Column/.test(f.piece) && f.at[1] === 0);
    expect(columns.map((f) => (f.sy * 4 - tall).toFixed(2))).toEqual(['4.12', '4.12', '4.12', '4.12']);
    for (const f of columns) expect(f.sy).toBeLessThan(1.37);
    for (const [cx, cz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      const corner = near(triangles, [cx * 4, 0, cz * 4], 3.2);
      const open: string[] = [];
      // From 3 m off, all round the corner's outside, at the middle of what is over the column: stopped by our wall's corner at the latest.
      for (let turn = 4; turn < 90; turn += 6) {
        const [dx, dz] = [cx * Math.cos((turn * Math.PI) / 180), cz * Math.sin((turn * Math.PI) / 180)];
        for (let y = 4.05; y < 4 + tall - 0.04; y += 0.09) if (reach(corner, [cx * 4.16 + dx * 3, y, cz * 4.16 + dz * 3], [-dx, 0, -dz]) > 3.3) open.push(`${turn} degrees round, ${(y - 4).toFixed(2)} m over the roof line`);
      }
      // And from above, over the square the two facades leave.
      for (let u = 4.03; u < 4.32; u += 0.05) for (let v = 4.03; v < 4.32; v += 0.05) if (reach(corner, [cx * u, 8, cz * v], [0, -1, 0]) > 4 - tall + 0.05) open.push(`down at ${u.toFixed(2)}, ${v.toFixed(2)}`);
      expect(open.slice(0, 5), `corner ${cx}, ${cz}: ${open.length} looks get past`).toEqual([]);
    }
  });

  it.each(KITS)('%s: nothing goes up under a storey above, at an inner corner or over a low wall', (facade) => {
    const dressed = (id: string, x: number, y: number, z = 0, edges?: Edges) => room(id, x, y, z, facade, edges);
    /** Which corners a column goes on over the roof line at, by its foot (the others stand a storey high). */
    const over = (...tiles: Tile[]) => buildFacades(makeMap(tiles)).filter((f) => /Column/.test(f.piece) && f.sy > 1.01).map((f) => `${Math.round(f.at[0] / 4) * 4} ${f.at[1]} ${Math.round(f.at[2] / 4) * 4}`).sort();
    expect(over(dressed('a', 0, 0), dressed('b', 0, 0, 1)), 'two storeys').toEqual(['-4 4 -4', '-4 4 4', '4 4 -4', '4 4 4']);
    expect(over(dressed('a', 0, 0), dressed('b', 1, 0), dressed('c', 1, 1)), 'an L of three rooms, its inner corner at 4, 4').toEqual(['-4 0 -4', '-4 0 4', '12 0 -4', '12 0 12', '4 0 12']);
    expect(over(dressed('a', 0, 0, 0, { '0,0,0:N': 'half', '0,0,0:E': 'half' })), 'two low walls').toEqual(['-4 0 -4', '-4 0 4', '4 0 -4']);
  });

  it.each(KITS)('%s: no pinhole in the corner column where two storeys meet or at the roof line', (facade) => {
    const triangles = drawn(makeMap([room('a', 0, 0, 0, facade), room('b', 0, 0, 1, facade)]));
    for (const [cx, cz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      const corner = near(triangles, [cx * 4, 0, cz * 4], 3.2);
      // How far from the room's middle the column's outer face stands.
      const face = 7 - reach(corner, [cx * 7, 2, cz * 4.3], [-cx, 0, 0]);
      const open: string[] = [];
      // Looks steeply up at both joints, closer together than the kit's stone column is open there (0.17 mm).
      for (const joint of [4, 8]) {
        for (let mm = -0.6; mm < 0.6; mm += 0.02) if (reach(corner, [cx * (face + 2), joint + mm / 1000 - 2, cz * 4.3], [-cx, 1, 0]) > 2.002) open.push(`${joint} m up, ${mm.toFixed(2)} mm`);
      }
      expect(open.slice(0, 5), `corner ${cx}, ${cz}: ${open.length} looks get in`).toEqual([]);
    }
  });
});
