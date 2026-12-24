// Several kit pieces as one prop (kit-prop generator `set`; St. Jasper's, 2026-12: a dorm room's bunk, desks and closet
// fronts). A room that repeats a hundred times costs one of the map's props instead of one a piece, and draws in one
// batch; nothing else may change, so the pieces come in exactly as they are built for themselves:
//
// - every level of detail is the pieces' own finished level (their far looks included), put where the piece stood, its
//   grain lying as it does on the piece (`detail`: each corner's place in the detail picture, kit/glb.mjs);
// - the set collides as the pieces' own boxes, each where it stood (a piece with no collision adds none), so moves, sight
//   lines, the bots' ground and shots (tested against the triangles inside the box they strike) meet what they met.
//
// Settings of a variant (`set.of`): the pieces, each `{ prop, variant, at, turn }`: a kit family's id, its variant's
// index, its place in the set's frame (m) and its turn in quarter turns (local +x to -z, as a prop's yaw). The pieces share
// the set's surface (what a bullet meets) and are no sets themselves. They share its detail picture too, unless the set
// names a second one (`"detail2"`: the glazed wash basin in a room of wood): those pieces' triangles come last and are
// drawn with a material of their own (`second`, kit/glb.mjs), as they are when the piece stands by itself. tools/content/kitprops.mjs
// builds them first and hands each one's levels and boxes in (`parts`).

import { norm } from '../env/mesh.mjs';
import { Mesh } from './geom.mjs';
import { detailCoords } from './glb.mjs';

const COS = [1, 0, -1, 0];
const SIN = [0, 1, 0, -1];
const mm = (v) => Math.round(v * 1000) / 1000 || 0;
/** A corner as the piece's own file has it (kit/glb.mjs writes tenths of a millimetre). */
const file = (v) => Math.round(v * 1e4) / 1e4 || 0;

/** A piece's boxes in the set's frame. */
function placeBox(b, at, turn) {
  const [c, s] = [COS[turn & 3], SIN[turn & 3]];
  const xs = [b[0] * c + b[2] * s, b[3] * c + b[5] * s];
  const zs = [-b[0] * s + b[2] * c, -b[3] * s + b[5] * c];
  const box = [at[0] + Math.min(...xs), at[1] + b[1], at[2] + Math.min(...zs), at[0] + Math.max(...xs), at[1] + b[4], at[2] + Math.max(...zs)].map(mm);
  // (A seventh number turns a box about its own middle: it keeps its turn, and its sides stay its own.)
  if (b.length < 7) return box;
  const [hx, hz] = [(b[3] - b[0]) / 2, (b[5] - b[2]) / 2];
  const [cx, cz] = [(box[0] + box[3]) / 2, (box[2] + box[5]) / 2];
  return [mm(cx - hx), box[1], mm(cz - hz), mm(cx + hx), box[4], mm(cz + hz), b[6] + ((turn & 3) * Math.PI) / 2];
}

export function setMesh(seed, size, g, look, level) {
  const m = new Mesh();
  m.detail = [];
  const boxes = [];
  // (The boxes keep the pieces' order; the triangles go by material, the set's own first.)
  if (level === 0) for (const { boxes: own, at, turn } of g.parts) for (const b of own) boxes.push(placeBox(b, at, turn));
  for (const { levels, at, turn, second } of [...g.parts.filter((p) => !p.second), ...g.parts.filter((p) => p.second)]) {
    if (second) m.second ??= { vertex: m.vertexCount, index: m.I.length };
    const sub = levels[Math.min(level, levels.length - 1)];
    const [c, s] = [COS[turn & 3], SIN[turn & 3]];
    const o = m.vertexCount;
    const n = sub.P.length / 3;
    for (let v = 0; v < n; v++) {
      const [x, y, z] = [file(sub.P[v * 3]), file(sub.P[v * 3 + 1]), file(sub.P[v * 3 + 2])];
      const [nx, ny, nz] = [sub.N[v * 3], sub.N[v * 3 + 1], sub.N[v * 3 + 2]];
      m.vertex([at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], [nx * c + nz * s, ny, -nx * s + nz * c], [0, 0], [sub.C[v * 3], sub.C[v * 3 + 1], sub.C[v * 3 + 2]]);
      m.detail.push(...detailCoords(x, y, z, norm([nx, ny, nz])));
    }
    for (const i of sub.I) m.I.push(i + o);
  }
  if (level === 0 && boxes.length) m.boxes = boxes;
  return m;
}
