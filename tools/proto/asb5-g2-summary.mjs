// PROTO AS-B5-WEAR-G2: tables from asb5-g2-measure.mjs's results.  node tools/proto/asb5-g2-summary.mjs <results.json>
import { readFileSync } from 'node:fs';
const R = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const f = (x, d = 2) => (x === undefined || Number.isNaN(x) ? '-' : (+x.toFixed(d)).toString());
const V = [...'cwfbe'].filter((v) => R.some((r) => r.v === v)).join('');
for (const q of ['low', 'medium', 'high']) for (const seats of [1, 2]) {
  const rows = R.filter((r) => r.quality === q && r.seats === seats);
  if (!rows.length) continue;
  console.log(`\n== ${q}, ${seats} view(s): cost, mean over loads`);
  const keys = ['textures', 'textureMiB', 'geometryMiB', 'vertices', 'indices', 'meshes', 'materials', 'programs', 'boxes', 'trim', 'decor', 'geometryMs', 'decorMs', 'buildMapMs'];
  const of = (v, k) => rows.filter((r) => r.v === v).map((r) => r.cost[k]);
  for (const k of keys) {
    const m = Object.fromEntries([...V].map((v) => [v, mean(of(v, k))]));
    console.log(k.padEnd(12), [...V].map((v) => `${v} ${f(m[v], 3)}${new Set(of(v, k)).size > 1 ? ` (${of(v, k).map((x) => f(x, 1)).join('/')})` : ''}`).join('  '), ` both-clean ${f(m.b - m.c, 3)}, sum of parts ${f(m.w + m.f - 2 * m.c, 3)}`);
  }
  for (const v of V) console.log('arrays', v, JSON.stringify(rows.find((r) => r.v === v)?.cost.arrays));
  console.log('stop: draws / k triangles per version; sum of parts against both');
  for (const s of rows[0].views.map((x) => x.stop)) {
    const g = (v, k) => mean(rows.filter((r) => r.v === v).map((r) => r.views.find((x) => x.stop === s)[k]));
    console.log(s.padEnd(16), [...V].map((v) => `${v} ${f(g(v, 'draws'), 1)}/${f(g(v, 'triangles') / 1000, 1)}`).join('  '), ` draws +${f(g('b', 'draws') - g('c', 'draws'), 1)} v +${f(g('w', 'draws') + g('f', 'draws') - 2 * g('c', 'draws'), 1)}, tris +${f(g('b', 'triangles') - g('c', 'triangles'), 0)} v +${f(g('w', 'triangles') + g('f', 'triangles') - 2 * g('c', 'triangles'), 0)}`);
  }
  if (seats > 1) continue;
  console.log('reading (mean luminance; frieze motif sd; contrast = band/wall-0.75-0.95 for foot and salt, frieze/under)');
  for (const s of rows[0].views.filter((x) => x.read).map((x) => x.stop)) for (const v of V) {
    const g = (id, k) => mean(rows.filter((r) => r.v === v).map((r) => r.views.find((x) => x.stop === s).read[id]?.[k]));
    const px = rows.find((r) => r.v === v)?.views.find((x) => x.stop === s).read ?? {};
    console.log(s.padEnd(8), v, `foot ${f(g('foot', 'mean') / g('wall', 'mean'))} salt ${f(g('salt', 'mean') / g('wall', 'mean'))} mid ${f(g('mid', 'mean') / g('wall', 'mean'))} frieze ${f(g('frieze', 'mean') / g('under', 'mean'))} | wall ${f(255 * g('wall', 'mean'), 0)} sd ${f(255 * g('wall', 'sd'), 1)} foot sd ${f(255 * g('foot', 'sd'), 1)} frieze ${f(255 * g('frieze', 'mean'), 0)} sd ${f(255 * g('frieze', 'sd'), 1)} (motif ${f(g('frieze', 'sd') / g('frieze', 'mean'))}) px foot ${px.foot?.px?.[1]} salt ${px.salt?.px?.[1]} frieze ${px.frieze?.px?.[1]}`);
  }
}
