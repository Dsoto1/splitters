// Does a shot at a set of furniture stop where the eye sees something? Shots from all round (2 to 8 m off, 0.4 to 1.8 m up, at a random point of the
// set) against the model's own triangles, level 0, and against the boxes bullets, bodies and bots meet.
//   node set-shots.mjs <tree with the generated table and models> <kit id> …
import { readFileSync } from 'node:fs';
const [tree, ...ids] = process.argv.slice(2), N = 20000, NEAR = 0.12;
const table = readFileSync(`${tree}/packages/shared/src/content/kitProps.generated.ts`, 'utf8');
const field = (line, key) => { const at = line.indexOf(`${key}: [`); if (at < 0) return null; let i = at + key.length + 2, n = 0; const from = i; do { if (line[i] === '[') n++; if (line[i] === ']') n--; i++; } while (n); return JSON.parse(line.slice(from, i)); };
/** The triangles of a model's nearest level, in the prop's own space (glTF looks the other way along x: the importer mirrors it back). */
function triangles(file) {
  const b = readFileSync(file), jn = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jn).toString()), bin = b.subarray(28 + jn), out = [];
  const read = (k) => {
    const a = g.accessors[k], v = g.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [T, w] = { 5120: ['Int8', 1], 5121: ['UInt8', 1], 5122: ['Int16LE', 2], 5123: ['UInt16LE', 2], 5125: ['UInt32LE', 4], 5126: ['FloatLE', 4] }[a.componentType], step = v.byteStride ?? size * w, o0 = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const scale = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: size }, (_, c) => bin[`read${T}`](o0 + i * step + c * w) / scale));
  };
  const node = g.nodes.filter((n) => n.mesh !== undefined).sort((a, c) => (a.extras?.lod ?? 0) - (c.extras?.lod ?? 0))[0];
  const s = node.scale ?? [1, 1, 1], t = node.translation ?? [0, 0, 0];
  for (const p of g.meshes[node.mesh].primitives) { const v = read(p.attributes.POSITION).map((q) => q.map((n, i) => n * s[i] + t[i])), ix = read(p.indices).flat(); for (let i = 0; i < ix.length; i += 3) out.push([v[ix[i]], v[ix[i + 1]], v[ix[i + 2]]]); }
  return out;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hitTri = (o, d, [a, b, c]) => { const e = sub(b, a), f = sub(c, a), p = cross(d, f), det = dot(e, p); if (Math.abs(det) < 1e-12) return Infinity; const t = sub(o, a), u = dot(t, p) / det; if (u < 0 || u > 1) return Infinity; const q = cross(t, e), v = dot(d, q) / det; if (v < 0 || u + v > 1) return Infinity; const k = dot(f, q) / det; return k > 1e-6 ? k : Infinity; };
const hitBox = (o, d, b) => { let lo = 0, hi = Infinity; for (let i = 0; i < 3; i++) { const a = (b[i] - o[i]) / d[i], c = (b[i + 3] - o[i]) / d[i]; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c)); } return lo <= hi && hi > 0 ? lo : Infinity; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const id of ids) {
  const line = table.split('\n').find((l) => l.includes(`{ id: '${id}', file:`)), size = field(line, 'size'), boxes = field(line, 'boxes') ?? [[-size[0] / 2, 0, -size[2] / 2, size[0] / 2, size[1], size[2] / 2]];
  const files = [...table.split('\n').find((l) => l.includes(`{ id: '${id}', kind:`)).matchAll(/name: '([^']+)', file: '([^']+)'/g)];
  for (const [, name, file] of files) {
    const plain = triangles(`${tree}/packages/client/public/${file}`);
    // Which way round do model and boxes agree? (Tried both, the better one taken: the other would show at once.)
    const run = (flip) => {
      const tris = flip ? plain.map((t) => t.map(([x, y, z]) => [-x, y, z])) : plain, n = { same: 0, both: 0, air: 0, through: 0, none: 0 }, spots = new Map(); seed = 7;
      for (let k = 0; k < N; k++) {
        const target = [(rnd() - 0.5) * size[0], rnd() * Math.min(size[1], 1.3), (rnd() - 0.5) * size[2]], a = rnd() * Math.PI * 2, r = 2 + rnd() * 6, o = [target[0] + Math.cos(a) * r, 0.4 + rnd() * 1.4, target[2] + Math.sin(a) * r], v = sub(target, o), l = Math.hypot(...v), d = v.map((q) => q / l);
        if (boxes.some((b) => [0, 1, 2].every((i) => o[i] > b[i] && o[i] < b[i + 3]))) continue;
        let m = Infinity; for (const t of tris) m = Math.min(m, hitTri(o, d, t));
        const b = Math.min(...boxes.map((q) => hitBox(o, d, q))), floor = d[1] < 0 ? -o[1] / d[1] : Infinity, M = m < floor ? m : Infinity, B = b < floor ? b : Infinity;
        if (M === Infinity && B === Infinity) n.none++;
        else if (Math.abs(M - B) < NEAR) n.same++;
        else if (B < M) { n.air++; if (M === Infinity) n.airOnly = (n.airOnly ?? 0) + 1; }
        else { n.through++; if (B === Infinity) { n.throughOnly = (n.throughOnly ?? 0) + 1; const p = o.map((q, i) => q + d[i] * M), key = p.map((q) => (Math.round(q * 2) / 2).toFixed(1)).join(', '); spots.set(key, (spots.get(key) ?? 0) + 1); } }
      }
      return { n, spots };
    };
    const [p, q] = [run(false), run(true)], best = q.n.same > p.n.same ? q : p, { n, spots } = best, all = n.same + n.air + n.through, pc = (v) => `${((100 * (v ?? 0)) / all).toFixed(1)} %`;
    console.log(`${id}#${name}: ${plain.length} triangles, ${boxes.length} boxes; ${all} shots meet something: ${pc(n.same)} stop within ${NEAR * 100} cm of what is seen, ${pc(n.air)} stop before it (${pc(n.airOnly)} with nothing behind), ${pc(n.through)} go farther than what is seen (${pc(n.throughOnly)} right through; most at ${[...spots].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `(${k}) ${v}`).join(', ')})`);
  }
}
