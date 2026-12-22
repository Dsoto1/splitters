// A second side for a sheet a kit modelled with one: a shower's curtain, a plant's leaves (`backs` on the prop, in
// content/props/<pack>.json, names the materials). Faces are drawn from their front only, so from behind such a sheet
// isn't there. Each of its faces gets a copy turned the other way round, lit as the side it is: no second material and
// no second draw, as a two-sided material would cost.

/** Turn a list of vertex numbers, three to a face, the other way round and `by` further on. */
const turned = (index, by) => {
  const out = new Array(index.length);
  for (let i = 0; i < index.length; i += 3) [out[i], out[i + 1], out[i + 2]] = [index[i] + by, index[i + 2] + by, index[i + 1] + by];
  return out;
};

/** Give every face of the materials named `names` its other side. Returns the triangles added; a name no part has throws. */
export function addBacks(doc, names) {
  const found = new Set();
  let added = 0;
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const name = prim.getMaterial()?.getName();
      if (!names.includes(name)) continue;
      found.add(name);
      const count = prim.getAttribute('POSITION').getCount();
      const index = prim.getIndices() ? [...prim.getIndices().getArray()] : Array.from({ length: count }, (_, i) => i);
      for (const semantic of prim.listSemantics()) {
        const from = prim.getAttribute(semantic);
        const array = from.getArray();
        const both = new array.constructor(array.length * 2);
        both.set(array);
        both.set(semantic === 'NORMAL' ? array.map((v) => -v) : array, array.length);
        prim.setAttribute(semantic, doc.createAccessor().setType(from.getType()).setArray(both).setNormalized(from.getNormalized()).setBuffer(buffer));
      }
      const all = [...index, ...turned(index, count)];
      prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(count * 2 > 65535 ? new Uint32Array(all) : new Uint16Array(all)).setBuffer(buffer));
      added += index.length / 3;
    }
  }
  const missing = names.filter((n) => !found.has(n));
  if (missing.length) throw new Error(`backs: no part is made of ${missing.join(', ')}`);
  return added;
}
