// A map on which walks.ts and headroom.mts must find what is wrong: high over the given map a walled platform with a room whose doorway is
// 1.95 m high (a usual body walks in, a large one has to crouch), a room without a door, and in its floor a pit of 4 x 4 m and a hole
// 1.1 m wide, both 3 m deep.
//   node --experimental-transform-types --no-warnings controls.ts <map.json> <folder>     writes controls.json and four places files
// Expected: doorway: walks and headroom fail for `large` alone. pit: some are shut in. hole: some of the small ones are caught (a large body
// hardly fits in). sealed: nobody can be set down.
import { readFileSync, writeFileSync } from 'node:fs';
const [from, out] = process.argv.slice(2) as [string, string];
const d = JSON.parse(readFileSync(from, 'utf8'));
const like = d.entities.find((e: any) => e.kind === 'block');
let n = 0;
const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => d.entities.push({ kind: 'block', material: like.material, id: `block_control${n++}`, position: [(x0 + x1) / 2, y0, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], yaw: 0 });
const Y = 60, W = 0.3, DEEP = 3;
/** The floor from x0 to x1 over the platform's whole depth, with a hole in it: its walls and its bottom. */
const holed = (x0: number, x1: number, hx0: number, hx1: number, hz0: number, hz1: number) => {
  for (const [a, b, c, e] of [[x0, hx0, -7, 7], [hx1, x1, -7, 7], [hx0, hx1, -7, hz0], [hx0, hx1, hz1, 7]] as const) block(a, b, Y - DEEP - 0.5, Y, c, e);
  block(hx0, hx1, Y - DEEP - 0.5, Y - DEEP, hz0, hz1);
};
block(-14, 7, Y - 0.5, Y, -7, 7);
holed(7, 17, 10, 14, -2, 2);
holed(17, 24, 20, 21.1, -0.55, 0.55);
for (const [a, b, c, e] of [[-14 - W, -14, -7 - W, 7 + W], [24, 24 + W, -7 - W, 7 + W], [-14, 24, -7 - W, -7], [-14, 24, 7, 7 + W]] as const) block(a, b, Y, Y + 4, c, e);
const room = (x0: number, x1: number, z0: number, z1: number, open = false) => {
  block(x0 - W, x0, Y, Y + 3, z0 - W, z1 + W);
  block(x1, x1 + W, Y, Y + 3, z0 - W, z1 + W);
  block(x0, x1, Y, Y + 3, z0 - W, z0);
  if (!open) return block(x0, x1, Y, Y + 3, z1, z1 + W);
  const m = (x0 + x1) / 2;
  block(x0, m - 1.2, Y, Y + 3, z1, z1 + W);
  block(m + 1.2, x1, Y, Y + 3, z1, z1 + W);
  block(m - 1.2, m + 1.2, Y + 1.95, Y + 3, z1, z1 + W);
};
room(-11, -6, -3, 2, true);
room(0, 4, -2, 2);
writeFileSync(`${out}/controls.json`, JSON.stringify(d));
const places = { inside: [-8.5, Y, -1], outside: [-3, Y, 5] };
const write = (name: string, box?: number[]) => writeFileSync(`${out}/controls-${name}.json`, JSON.stringify({ places, home: 'outside', ...(box ? { box: { x0: box[0], x1: box[1], y0: Y, y1: Y + 1, z0: box[2], z1: box[3] } } : {}) }));
write('doorway');
write('sealed', [0.5, 3.5, -1.5, 1.5]);
write('pit', [7.5, 16.5, -5, 5]);
write('hole', [18, 23, -3, 3]);
