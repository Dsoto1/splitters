// Faces of a download that have no place in the game: a real car maker's name on a parked pickup (`leaveOut` on the
// prop, in content/props/<pack>.json). A rule is `{ part, box, what }`: the download's own object the faces belong to,
// the box they lie in ([x0, y0, z0, x1, y1, z1] in the prop's space as the game draws it, as `cut`), and what they are,
// for the provenance. Unlike `cut` it takes whole faces, and that part's only: lettering lies closer to the sheet it is
// written on than any box can tell apart, and the sheet has to stay.
import { compactPrimitive } from '@gltf-transform/functions';

const place = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/** Take the rules' faces out of the document. Returns how many went (none the second time); a part it hasn't got throws. */
export function leaveOut(doc, rules) {
  let gone = 0;
  for (const { part, box: [x0, y0, z0, x1, y1, z1] } of rules) {
    // The game draws glTF models mirrored in x, so its box is too.
    const [lo, hi] = [[-x1, y0, z0], [-x0, y1, z1]];
    const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh()?.getName() === part);
    if (!nodes.length) throw new Error(`leaveOut: no part is called ${part}`);
    for (const node of nodes) {
      const matrix = node.getWorldMatrix();
      for (const prim of node.getMesh().listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        const index = prim.getIndices()?.getArray() ?? Uint32Array.from({ length: pos.getCount() }, (_, i) => i);
        const inside = (i) => place(matrix, pos.getElement(i, [])).every((v, k) => v >= lo[k] && v <= hi[k]);
        const kept = [];
        for (let i = 0; i + 2 < index.length; i += 3) {
          const face = [index[i], index[i + 1], index[i + 2]];
          if (!face.every(inside)) kept.push(...face);
        }
        if (kept.length === index.length) continue;
        gone += (index.length - kept.length) / 3;
        if (!kept.length) {
          prim.dispose();
          continue;
        }
        prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(pos.getCount() > 65535 ? Uint32Array.from(kept) : Uint16Array.from(kept)).setBuffer(pos.getBuffer()));
        compactPrimitive(prim);
      }
    }
  }
  return gone;
}
