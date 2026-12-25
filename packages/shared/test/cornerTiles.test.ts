/**
 * A building's rounded corner (core.building_corner_round) and the tops that close it (core.building_corner_top,
 * core.building_corner_top_lean_to), on ordinary buildings of Rooms: the tile takes the place of the corner room in any of the
 * four corners, storey on storey, and its walls, floor and roof run on from the rooms beside it.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  PhysicsWorld,
  TICK_RATE,
  buildMapDecor,
  buildMapGeometry,
  coplanarOverlaps,
  coreCatalog,
  emptyInput,
  initPhysics,
  isListedTile,
  setTileOptionCommand,
  stepMovement,
  tileOptionsOf,
  visibleFaces,
  type MapDocument,
  type MoveState,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

type Tiles = Parameters<typeof makeMap>[0];
/** The four corners of a building three cells a side: its cell, the tile's turn, and which way is out. */
const CORNERS = [
  { x: 2, y: 0, rotation: 0, out: [1, -1] },
  { x: 0, y: 0, rotation: 1, out: [-1, -1] },
  { x: 0, y: 2, rotation: 2, out: [-1, 1] },
  { x: 2, y: 2, rotation: 3, out: [1, 1] },
] as const;
const ROUND = 'core.building_corner_round';

/** Two storeys, three cells a side: Rooms, a rounded corner at each of the four, their tops on the roof. */
function house(corner: (storey: number, k: number) => string = () => ROUND): MapDocument {
  const tiles: Tiles = [];
  for (const z of [0, 1]) {
    for (const [x, y] of [[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]] as const) tiles.push({ id: `room_${x}${y}${z}`, tile: 'core.room', x, y, z, rotation: 0 });
    CORNERS.forEach((c, k) => tiles.push({ id: `corner_${k}${z}`, tile: corner(z, k), x: c.x, y: c.y, z, rotation: c.rotation }));
  }
  CORNERS.forEach((c, k) => tiles.push({ id: `top_${k}`, tile: 'core.building_corner_top', x: c.x, y: c.y, z: 2, rotation: c.rotation }));
  return makeMap(tiles, [[8, 0, 8]]);
}
/** A rounding's middle: 2 m in from both outer walls. */
const middle = (c: (typeof CORNERS)[number]) => ({ x: c.x * 8 + c.out[0] * 2, z: c.y * 8 + c.out[1] * 2 });
const run = (physics: PhysicsWorld, body: Parameters<typeof stepMovement>[1], from: MoveState, seconds: number, yaw: number, press: (k: number) => number = () => 0, size: keyof typeof BODY_SIZES = 'standard'): MoveState => {
  let s = from;
  for (let k = 0; k < seconds * TICK_RATE; k++) s = stepMovement(physics, body, s, { ...emptyInput(k), forward: 1, yaw, buttons: press(k) }, 1, undefined, 1, { scale: BODY_SIZES[size].scale });
  return s;
};

describe('a rounded building corner among Rooms', () => {
  it('its walls stand in one line with the rooms\' beside it, in all four corners and on both storeys', () => {
    const physics = new PhysicsWorld(buildMapGeometry(house()), null);
    const off: string[] = [];
    for (const c of CORNERS)
      for (const y of [0.3, 3.3, 4.3, 7.3])
        // From the middle of the side to where the round begins, once along each of the corner's two walls.
        for (let u = 0; u < 9.9; u += 0.31) {
          const a = physics.raycastWorld({ x: 8 + c.out[0] * u, y, z: 8 + c.out[1] * 18 }, { x: 0, y: 0, z: -c.out[1] }, 20) ?? 99;
          const b = physics.raycastWorld({ x: 8 + c.out[0] * 18, y, z: 8 + c.out[1] * u }, { x: -c.out[0], y: 0, z: 0 }, 20) ?? 99;
          for (const d of [a, b]) if (Math.abs(d - 6) > 1e-3) off.push(`corner ${c.x},${c.y}, ${u.toFixed(2)} m along at ${y}: ${d.toFixed(3)}`);
        }
    physics.free();
    expect(off).toEqual([]);
  });

  it('nothing gets in at the round, from the foot to the battlements, and no rain from above', () => {
    const physics = new PhysicsWorld(buildMapGeometry(house()), null);
    const through: string[] = [];
    for (const c of CORNERS) {
      const m = middle(c);
      for (let deg = 1; deg < 90; deg += 1.7)
        for (let y = -0.4; y < 8.9; y += 0.13) {
          const dx = Math.cos((deg * Math.PI) / 180) * c.out[0], dz = Math.sin((deg * Math.PI) / 180) * c.out[1];
          const d = physics.raycastWorld({ x: m.x + dx * 9, y, z: m.z + dz * 9 }, { x: -dx, y: 0, z: -dz }, 12) ?? 99;
          if (d > 7.51) through.push(`corner ${c.x},${c.y}, ${deg.toFixed(0)} degrees at ${y.toFixed(2)}: ${d.toFixed(2)} m in`);
        }
      for (let x = c.x * 8 - 3.95; x < c.x * 8 + 4; x += 0.21)
        for (let z = c.y * 8 - 3.95; z < c.y * 8 + 4; z += 0.21) {
          const [a, b] = [(x - m.x) * c.out[0], (z - m.z) * c.out[1]];
          if (a > 0 && b > 0 && Math.hypot(a, b) > 1.95) continue; // (outside the round)
          const top = 20 - (physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 30) ?? 30);
          if (top < 7.95) through.push(`rain at ${x.toFixed(2)}, ${z.toFixed(2)}: down to ${top.toFixed(2)}`);
        }
    }
    physics.free();
    expect(through.slice(0, 5), `${through.length} got in`).toEqual([]);
  });

  it('one walks from the room beside it into the round on both storeys, and no face is drawn twice', () => {
    const map = house();
    const physics = new PhysicsWorld(buildMapGeometry(map), null);
    const body = physics.createPlayerCollider();
    for (const c of CORNERS)
      for (const y of [0, 4]) {
        // From the middle of the next room straight at the round: 0.4 m of body and 0.5 m of wall short of its outside.
        const m = middle(c), from = { x: 8, y: y + 0.05, z: c.y * 8 };
        const s = run(physics, body, { pos: from, velY: 0, grounded: true }, 3, Math.atan2(m.x + c.out[0] * 0.75 - from.x, m.z + c.out[1] * 0.75 - from.z));
        expect(Math.hypot(s.pos.x - m.x, s.pos.z - m.z), `corner ${c.x},${c.y} at ${y}: stands at ${s.pos.x.toFixed(2)}, ${s.pos.z.toFixed(2)}`).toBeGreaterThan(0.95);
        expect(Math.hypot(s.pos.x - m.x, s.pos.z - m.z)).toBeLessThan(1.2);
        expect(s.pos.y).toBeCloseTo(y, 1);
      }
    physics.removeCollider(body);
    physics.free();
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)].filter((b) => (b.sourceId ?? '').startsWith('corner') || (b.sourceId ?? '').startsWith('top'));
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes), minArea: 0.02 }).map((o) => o.center.map((n) => +n.toFixed(2)))).toEqual([]);
  });

  it('"Open under": a tick in the inspector, not a tile of its own in the palette; a stair may come up there, and nobody walks into the opening', () => {
    const twin = 'core.building_corner_round_open';
    expect(isListedTile(coreCatalog.get(ROUND))).toBe(true);
    expect(isListedTile(coreCatalog.get(twin))).toBe(false);
    expect(tileOptionsOf(ROUND).map((o) => [o.option, o.on, o.onTile])).toEqual([['openUnder', false, twin]]);
    expect(setTileOptionCommand(house(), ['corner_01'], 'openUnder', true)).toMatchObject({ kind: 'updateTiles', after: [{ tile: twin }] });
    for (const [k, c] of CORNERS.entries()) {
      const map = house((z, n) => (z === 1 && n === k ? twin : ROUND));
      const physics = new PhysicsWorld(buildMapGeometry(map), null);
      // The four bays of the upper corner's floor: one open down to the ground storey's floor, three as they were.
      const down = [-2, 2].flatMap((a) => [-2, 2].map((b) => 7 - (physics.raycastWorld({ x: c.x * 8 + a, y: 7, z: c.y * 8 + b }, { x: 0, y: -1, z: 0 }, 12) ?? 99)));
      expect(down.map((y) => Math.round(y)).sort(), `turn ${c.rotation}`).toEqual([0, 4, 4, 4]);
      // Its long side has a low wall: whoever runs at it from the room stays up. (The short side is the stair's own way in.)
      const body = physics.createPlayerCollider();
      const hole = [-2, 2].flatMap((a) => [-2, 2].map((b) => [a, b] as const)).find((_, n) => down[n]! < 1)!, from = c.rotation % 2 ? [-hole[0], hole[1]] : [hole[0], -hole[1]];
      for (const lean of [-0.6, 0, 0.6]) {
        const s = run(physics, body, { pos: { x: c.x * 8 + from[0]!, y: 4.05, z: c.y * 8 + from[1]! }, velY: 0, grounded: true }, 1.2, Math.atan2(hole[0] - from[0]!, hole[1] - from[1]!) + lean, () => 128);
        expect(s.pos.y, `turn ${c.rotation}, ${lean} aslant`).toBeGreaterThan(3.9);
      }
      physics.removeCollider(body);
      physics.free();
    }
  });

  it('nobody is caught in the battlements on a flat roof: whoever jumps in gets out again', { timeout: 60_000 }, () => {
    const physics = new PhysicsWorld(buildMapGeometry(house()), null);
    const held: string[] = [];
    for (const size of ['small', 'standard', 'large'] as const) {
      const body = physics.createPlayerCollider();
      const m = middle(CORNERS[0]);
      for (let deg = 90; deg <= 180; deg += 15) {
        const a = (deg * Math.PI) / 180, from = { x: m.x + Math.cos(a) * 5, y: 8.05, z: m.z + Math.sin(a) * 5 };
        const toward = Math.atan2(m.x - from.x, m.z - from.z), jump = (k: number) => 128 | (k % 26 < 3 ? 1 : 0);
        const there = run(physics, body, { pos: from, velY: 0, grounded: true }, 4, toward, jump, size);
        const back = run(physics, body, there, 4, toward + Math.PI, jump, size);
        if (Math.hypot(back.pos.x - there.pos.x, back.pos.z - there.pos.z) < 1.5) held.push(`${size} from ${deg} degrees at ${there.pos.x.toFixed(2)}, ${there.pos.y.toFixed(2)}, ${there.pos.z.toFixed(2)}`);
      }
      physics.removeCollider(body);
    }
    physics.free();
    expect(held).toEqual([]);
  });

  it('between two Lean-to Roofs the tiles run up to it in the same planes, and the eaves go round', () => {
    const map = makeMap(
      [
        { id: 'corner', tile: ROUND, x: 1, y: 0, z: 0, rotation: 0 },
        { id: 'south', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
        { id: 'east', tile: 'core.room', x: 1, y: 1, z: 0, rotation: 0 },
        { id: 'top', tile: 'core.building_corner_top_lean_to', x: 1, y: 0, z: 1, rotation: 0 },
        { id: 'roof_s', tile: 'core.roof_lean_to', x: 0, y: 0, z: 1, rotation: 0 },
        { id: 'roof_e', tile: 'core.roof_lean_to', x: 1, y: 1, z: 1, rotation: 3 },
      ],
      [[0, 0, 0]],
    );
    const physics = new PhysicsWorld(buildMapGeometry(map), null);
    const top = (x: number, z: number) => 30 - physics.raycastWorld({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 40)!;
    for (const u of [-3.4, -2, -0.5, 1, 2.5, 3.2]) {
      expect(top(3.9, u), `over the south wall, ${u}`).toBeCloseTo(top(4.1, u), 1);
      expect(top(8 - u, 3.9), `over the east wall, ${u}`).toBeCloseTo(top(8 - u, 4.1), 1);
    }
    physics.free();
    const eaves = buildMapDecor(map).filter((b) => ['top', 'roof_s', 'roof_e'].includes(b.sourceId ?? '') && b.max[1] - b.min[1] > 0.25 && b.max[1] < 4.2 && b.max[1] > 4.05);
    expect(new Set(eaves.map((b) => b.sourceId))).toEqual(new Set(['top', 'roof_s', 'roof_e']));
    expect(new Set(eaves.map((b) => `${b.min[1].toFixed(2)}..${b.max[1].toFixed(2)}`)).size, 'one height all round').toBe(1);
  });
});
