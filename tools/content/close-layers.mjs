// close-layers.mjs [type …]: kit pieces whose layers lie closer together, at the middle or the far level, than the depth
// buffer tells apart as far as that level is drawn (kit/coplanar.mjs, `apart`; docs/coordination/2026-12-28-layers-apart.md).
// A table, the largest first: `node tools/content/close-layers.mjs window sign`.
import { KINDS, load, validate } from './kitprops.mjs';
import { closeLayers, depthStep, levelReach, levelStarts } from './kit/coplanar.mjs';

const types = process.argv.slice(2);
const rows = [];
for (const f of validate(load()).families) {
  if ((types.length && !types.includes(f.type)) || f.generator.kind === 'set') continue;
  const v = f.variants[0];
  f.lods.forEach((_, level) => {
    if (!level) return;
    const at = f.lods.map((x) => x.distance);
    const reach = levelReach(at, level, f.size);
    const need = depthStep(reach) * 1.1;
    const found = closeLayers(KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level), need, (reach * 1.2e-3) ** 2);
    if (found.length) rows.push({ id: f.id, level: level === 1 ? 'middle' : 'far', from: levelStarts(at, f.size)[level], reach, need: need * 1000, gap: Math.min(...found.map((x) => x.gap)) * 1000, pairs: found.length, area: found.reduce((a, x) => a + x.area, 0) });
  });
}
rows.sort((a, b) => b.area - a.area);
console.log('| Family | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Pairs | They cover (m²) |\n|---|---|---|---:|---:|---:|---:|');
for (const r of rows) console.log(`| \`${r.id}\` | ${r.level} | ${r.from.toFixed(0)} … ${r.reach.toFixed(0)} | ${r.need.toFixed(1)} | ${r.gap.toFixed(1)} | ${r.pairs} | ${r.area.toFixed(2)} |`);
console.log(`\n${new Set(rows.map((r) => r.id)).size} families, ${rows.length} levels.`);
