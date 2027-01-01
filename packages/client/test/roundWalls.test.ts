// Curved walls (map/catalog.ts arc) are turned boxes drawn as one round face: no piece's end stands out at a joint, the
// ends lie flush with the straight walls they meet, and light and texture run on from piece to piece (Lantern Hall's
// bright lines, owner 2027-01-01).
import { describe, expect, it } from 'vitest';
import { buildMapGeometry, visibleFaces, type RenderFace, type Rotation, type TilePlacement, type WorldBox } from '@tiletrigger/shared';
import { faceArrays } from '../src/levelDrawing.ts';
import { makeMap } from '../../shared/test/helpers.ts';

/** The round end's outer stone: its boxes, and the faces that look out or stand on end. */
function roundEnd(rotation: Rotation): { boxes: WorldBox[]; faces: RenderFace[] } {
  const boxes = buildMapGeometry(makeMap([{ id: 'end', tile: 'core.hall_end_round', x: 0, y: 0, z: 0, rotation } as TilePlacement], [[-4, 0, -4]]));
  return { boxes, faces: visibleFaces(boxes).filter((f) => f.curve && Math.abs(f.normal[1]) < 0.5) };
}
const out = (f: RenderFace) => {
  const [x, z] = [f.corners[0]![0] - f.curve!.centre[0], f.corners[0]![2] - f.curve!.centre[1]];
  return (f.normal[0] * x + f.normal[2] * z) / Math.hypot(x, z);
};

describe('curved walls', () => {
  it.each([0, 1, 2, 3] as Rotation[])('no end of a piece shows at a joint, and every joint lies on the round (turned %i)', (rotation) => {
    const { boxes, faces } = roundEnd(rotation);
    expect(faces.length).toBeGreaterThan(40);
    const ends = faces.filter((f) => Math.abs(out(f)) < 0.7 && Math.hypot(f.corners[0]![0] - f.corners[2]![0], f.corners[0]![2] - f.corners[2]![2]) < 0.02);
    expect(ends).toEqual([]);
    for (const f of faces.filter((g) => out(g) > 0.9 && boxes[g.box]!.kind === 'wall')) for (const p of f.corners) expect(Math.hypot(p[0] - f.curve!.centre[0], p[2] - f.curve!.centre[1])).toBeCloseTo(4, 4);
  });

  it.each([0, 1, 2, 3] as Rotation[])('light and texture run on over the joints (turned %i)', (rotation) => {
    const { boxes, faces } = roundEnd(rotation);
    for (const wrap of [false, true]) {
      const at = new Map<string, number[]>();
      let shared = 0;
      for (const f of faces.filter((g) => out(g) > 0.9 && boxes[g.box]!.kind === 'wall')) {
        const a = faceArrays([f], 1 / 2.5, wrap);
        f.corners.forEach((p, i) => {
          // (Each of the two quarters is a round of its own.)
          const key = [...f.curve!.centre, ...p].map((v) => v.toFixed(3)).join();
          const now = [...a.normals.slice(i * 3, i * 3 + 3), ...a.uvs.slice(i * 2, i * 2 + 2)];
          const had = at.get(key);
          if (had) shared++, now.forEach((v, k) => expect(v).toBeCloseTo(had[k]!, 3));
          else at.set(key, now);
        });
      }
      expect(shared).toBeGreaterThan(30);
    }
  });
});
