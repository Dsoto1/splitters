// A map on which walks.ts must find what is wrong: high over the given map, a platform with a room whose doorway is 1.95 m high (a usual
// body walks in, a large one has to crouch), a room of 4 x 4 m without a door, and a shaft 1.1 m wide.
//   node --experimental-transform-types --no-warnings controls.ts <map.json> <folder>     writes controls.json and three places files
import { readFileSync, writeFileSync } from 'node:fs';
const [from, out] = process.argv.slice(2) as [string, string];
const d = JSON.parse(readFileSync(from, 'utf8'));
const like = d.entities.find((e: any) => e.kind === 'block');
let n = 0;
const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => d.entities.push({ kind: 'block', material: like.material, id: `block_control${n++}`, position: [(x0 + x1) / 2, y0, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], yaw: 0 });
const Y = 60, W = 0.3;
block(-14, 14, Y - 0.5, Y, -7, 7);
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
room(8, 9.1, -0.55, 0.55);
writeFileSync(`${out}/controls.json`, JSON.stringify(d));
const places = { inside: [-8.5, Y, -1], outside: [-3, Y, 5] };
const write = (name: string, box?: number[]) => writeFileSync(`${out}/controls-${name}.json`, JSON.stringify({ places, home: 'outside', ...(box ? { box: { x0: box[0], x1: box[1], y0: Y, y1: Y + 1, z0: box[2], z1: box[3] } } : {}) }));
write('doorway');
write('sealed', [0.5, 3.5, -1.5, 1.5]);
write('shaft', [8.5, 8.6, -0.05, 0.05]);
