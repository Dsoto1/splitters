// Prototype (never merged): the download change per category if every embedded map became KTX2 by the characters'
// recipe, estimated from a sample of real encodes (tools/proto/ktx2-model-proto.mjs, variant `ours`): the sample's
// bytes per texel by kind of map and size, applied to every picture in the inventory's pictures.csv.
//
//   node tools/proto/ktx2-estimate.mjs <pictures.csv> <results.jsonl>...
import { readFileSync } from 'node:fs';

const [csvPath, ...resultPaths] = process.argv.slice(2);
const rows = readFileSync(csvPath, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const sample = resultPaths.flatMap((p) => readFileSync(p, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))).filter((r) => r.variant === 'ours');

const sizeClass = (w, h) => (Math.max(w, h) >= 2048 ? 2048 : Math.max(w, h) >= 1024 ? 1024 : Math.max(w, h) >= 512 ? 512 : 256);
const kindOfRoles = (roles) => (roles.includes('colour') || roles.includes('emissive') ? 'colour' : roles.includes('normal') ? 'normal' : 'data');
// bytes per texel in the sample, by kind and size class
const acc = {};
const seen = new Set();
for (const r of sample) {
  if (seen.has(r.file)) continue;
  seen.add(r.file);
  for (const m of r.maps) {
    const [w, h] = m.to.split('x').map(Number);
    const k = `${m.kind}/${sizeClass(w, h)}`;
    const a = (acc[k] ??= { n: 0, texels: 0, bytes: 0, before: 0, ratios: [] });
    a.n++; a.texels += w * h; a.bytes += m.bytes; a.before += m.bytesBefore; a.ratios.push(m.bytes / m.bytesBefore);
  }
}
console.log('Sample (variant ours): ' + seen.size + ' files');
console.log('| Kind / size | Maps | Shipped bytes a texel | KTX2 bytes a texel | KTX2 / shipped (whole sample) | per map: least to most |');
console.log('|---|---:|---:|---:|---:|---|');
for (const [k, a] of Object.entries(acc).sort()) console.log(`| ${k} | ${a.n} | ${(a.before / a.texels).toFixed(3)} | ${(a.bytes / a.texels).toFixed(3)} | ${(a.bytes / a.before).toFixed(2)} | ${Math.min(...a.ratios).toFixed(2)} to ${Math.max(...a.ratios).toFixed(2)} |`);

const bpt = (kind, cls) => {
  const a = acc[`${kind}/${cls}`] ?? acc[`${kind}/512`] ?? acc[`${kind}/1024`] ?? acc[`${kind}/256`];
  return a ? a.bytes / a.texels : null;
};
const cat = {};
for (const r of rows) {
  const [file, category, , , , , , roles, format, w, h, , , bytes] = r;
  if (format.startsWith('ktx2')) continue;
  const c = (cat[category] ??= { pictures: 0, before: 0, after: 0, files: new Set(), unknown: 0 });
  const [W, H] = [Number(w), Number(h)];
  const b = bpt(kindOfRoles(roles), sizeClass(W, H));
  c.pictures++; c.before += Number(bytes); c.files.add(file);
  // (KTX2's fixed cost a map: header, level index, ETC1S codebooks; taken with the sample's small maps.)
  if (b === null) { c.unknown++; c.after += Number(bytes); } else c.after += Math.max(b * W * H, 600);
}
console.log('\n| Category | Files with pictures | Pictures | Pictures now MB | as KTX2 (ours) MB, estimate | Change MB |');
console.log('|---|---:|---:|---:|---:|---:|');
const MB = (b) => (b / 1048576).toFixed(1);
let [tb, ta] = [0, 0];
for (const [k, c] of Object.entries(cat).sort()) { console.log(`| ${k} | ${c.files.size} | ${c.pictures} | ${MB(c.before)} | ${MB(c.after)} | ${c.after >= c.before ? '+' : ''}${MB(c.after - c.before)} |`); if (!/first-person arms/.test(k)) { tb += c.before; ta += c.after; } }
console.log(`| **All but the unused arms** | | | ${MB(tb)} | ${MB(ta)} | +${MB(ta - tb)} |`);
