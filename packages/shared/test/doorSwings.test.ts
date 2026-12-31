import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blockBoxes, buildMapGeometry, doorHeight, doorMotion, doorWidth, leafBox, loadMap, propBoxes, type MapEntity } from '../src/index.ts';

/**
 * No leaf on St. Jasper's swings into anything (the lead, 31 December 2026, after lane B found one in a wall, one in a pew and one in a
 * bookcase): every door that swings, from a seventh open to wide open, both ways where it opens away from people, keeps 6 cm from every
 * solid thing but the wall it hangs in. Breakable furniture and blocks count (they aren't in the map's fixed geometry), and a turned box is turned.
 */
type Door = Extract<MapEntity, { kind: 'door' }>;
const CLEAR = 0.06;
const loaded = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
if (!loaded.ok) throw new Error('the map does not load');
const { map } = loaded;
const boxes = [...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)].map((b) => {
  const yaw = b.yaw ?? 0;
  return { id: b.sourceId ?? '', low: b.min[1], high: b.max[1], x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2, a: (b.max[0] - b.min[0]) / 2, b: (b.max[2] - b.min[2]) / 2, c: Math.cos(yaw), s: Math.sin(yaw) };
});
type Box = (typeof boxes)[number];
/** From a point to a box seen from above: below 0 inside it. */
const gap = (g: Box, x: number, z: number): number => {
  const [dx, dz] = [x - g.x, z - g.z];
  const [u, v] = [Math.abs(dx * g.c - dz * g.s) - g.a, Math.abs(dx * g.s + dz * g.c) - g.b];
  return u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v);
};
const what = new Map(map.entities.map((e) => [e.id, e.kind === 'prop' ? e.model : e.kind]));

/** What the leaves of a door come nearer than CLEAR to. */
function swungInto(door: Door, among: readonly Box[] = boxes): string[] {
  const [x, y, z] = door.position;
  const [c, s] = [Math.cos(door.yaw), Math.sin(door.yaw)];
  const near = among.filter((g) => g.id !== door.id && Math.hypot(g.x - x, g.z - z) < 4.2 + Math.hypot(g.a, g.b) && g.high > y + 0.05 && g.low < y + doorHeight(door));
  // The wall it hangs in: what stands right beside either jamb, in the door's own plane.
  const jambs = [1, -1].map((k) => k * (doorWidth(door) / 2 + 0.08)).map((u) => [x + u * c, z - u * s] as const);
  const own = new Set(near.filter((g) => jambs.some(([u, v]) => gap(g, u, v) <= 0)).map((g) => g.id));
  const found = new Map<string, number>();
  for (const leaf of doorMotion(door)) {
    if (leaf.kind !== 'swing') continue;
    for (const side of leaf.into === 'away' ? ([1, -1] as const) : ([1] as const))
      for (let k = 3; k <= 20; k++) {
        const b = leafBox(leaf, { x, y, z }, door.yaw, k / 20, side);
        const [lc, ls] = [Math.cos(b.yaw), Math.sin(b.yaw)];
        for (let u = 0.3; u <= leaf.width; u += 0.05) {
          const along = (u - b.half.x) * leaf.way;
          for (const g of near) {
            if (own.has(g.id) || g.high <= b.center.y - b.half.y + 0.05 || g.low >= b.center.y + b.half.y - 0.05) continue;
            const d = gap(g, b.center.x + along * lc, b.center.z - along * ls) - leaf.thick / 2;
            if (d < CLEAR && d < (found.get(g.id) ?? 9)) found.set(g.id, d);
          }
        }
      }
  }
  return [...found].map(([id, d]) => `${door.id} at ${door.position.map((v) => v.toFixed(1)).join(', ')}: ${d.toFixed(2)} m from ${what.get(id) ?? 'a wall'} ${id}`);
}

describe("the swing of St. Jasper's doors", () => {
  const doors = map.entities.filter((e): e is Door => e.kind === 'door');

  it('is clear at every door', () => {
    expect(doors.length).toBeGreaterThan(90);
    expect(doors.flatMap((d) => swungInto(d))).toEqual([]);
  });

  it('would be seen not to be: a turned bookcase in the way of one', () => {
    const door = doors.find((d) => d.style === 'dorm')!;
    const [c, s] = [Math.cos(door.yaw), Math.sin(door.yaw)];
    // Beside the open leaf's tip, its long side along the leaf.
    const [u, v] = [doorWidth(door) / 2 - 0.3, door.parts?.into === 'back' ? -1.9 : 1.9];
    const box: Box = { id: 'case', low: door.position[1], high: door.position[1] + 2, x: door.position[0] + u * c + v * s, z: door.position[2] - u * s + v * c, a: 1, b: 0.3, c: Math.cos(door.yaw + Math.PI / 2), s: Math.sin(door.yaw + Math.PI / 2) };
    expect(swungInto(door, [box])).toHaveLength(1);
  });
});
