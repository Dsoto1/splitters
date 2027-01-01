// close-layers.mjs [type …]: kit pieces whose layers lie closer together, at the middle or the far level, than the depth
// buffer tells apart as far as that level is drawn, in the models as the build writes them (kit/coplanar.mjs, `layersApart`;
// docs/coordination/2026-12-28-layers-apart.md). A table, the largest first: `node tools/content/close-layers.mjs window sign`.
import { build, load, validate } from './kitprops.mjs';
import { closeLayers, depthStep, levelReach, levelStarts, tinyAt } from './kit/coplanar.mjs';

const types = process.argv.slice(2);
const content = load();
const { families } = validate(content);
const { meshes } = await build(content, families);
const rows = [];
for (const f of families) {
  if (types.length && !types.includes(f.type)) continue;
  const at = f.lods.map((x) => x.distance);
  f.lods.forEach((_, level) => {
    if (!level) return;
    const reach = levelReach(at, level, f.size);
    const need = depthStep(reach);
    // The look that is worst off.
    const worst = f.variants.map((v) => ({ v, found: closeLayers(meshes.get(`${f.id}#${v.name}`)[level], need, tinyAt(reach)) })).filter((x) => x.found.length)
      .map((x) => ({ ...x, gap: Math.min(...x.found.map((y) => y.gap)) })).sort((a, b) => a.gap - b.gap)[0];
    if (worst) rows.push({ id: `${f.id}#${worst.v.name}`, level: level === 1 ? 'middle' : 'far', from: levelStarts(at, f.size)[level], reach, need: need * 1000, gap: worst.gap * 1000, holds: Math.sqrt(worst.gap / 6e-7), pairs: worst.found.length, area: worst.found.reduce((a, x) => a + x.area, 0) });
  });
}
rows.sort((a, b) => b.area - a.area);
console.log('| Piece | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Holds to (m) | Pairs | They cover (m²) |\n|---|---|---|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| \`${r.id}\` | ${r.level} | ${r.from.toFixed(0)} … ${r.reach.toFixed(0)} | ${r.need.toFixed(1)} | ${r.gap.toFixed(1)} | ${r.holds.toFixed(0)} | ${r.pairs} | ${r.area.toFixed(2)} |`);
console.log(`\n${new Set(rows.map((r) => r.id.split('#')[0])).size} families, ${rows.length} levels.`);
