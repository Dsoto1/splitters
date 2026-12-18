// Pattern paint time at load (ART budget B6). Copy into packages/client/test/ and run it with vitest:
//   cp docs/perf/2026-12-18-art-budget/paint-times.test.ts packages/client/test/zz-paint.test.ts
//   (cd packages/client && pnpm exec vitest run test/zz-paint.test.ts); rm packages/client/test/zz-paint.test.ts
// Each definition is painted under a fresh id (materialPixels caches by id). Results go to PAINT_OUT (default paint.txt).
import { writeFileSync } from 'node:fs';
import { test } from 'vitest';
import { materialPixels, patternSize } from '../src/materials/patterns.ts';
import { coreMaterials } from '@tiletrigger/shared';
test('paint times', () => {
  const rows: [string, number, number][] = [];
  for (const def of coreMaterials.all()) {
    if (!def.pattern || def.texture) continue;
    const size = patternSize(def);
    materialPixels({ ...def, id: def.id + '#w' }, size);
    const t = performance.now();
    for (let i = 0; i < 3; i++) materialPixels({ ...def, id: `${def.id}#${i}` }, size);
    rows.push([def.id, size, (performance.now() - t) / 3]);
  }
  rows.sort((a, b) => b[2] - a[2]);
  const out: string[] = [];
  for (const s of [128, 256]) {
    const v = rows.filter((r) => r[1] === s).map((r) => r[2]).sort((a, b) => a - b);
    out.push(`${s}px n=${v.length} median=${v[v.length >> 1]!.toFixed(2)}ms max=${v.at(-1)!.toFixed(2)}ms`);
  }
  out.push(...rows.map((r) => `${r[0]} ${r[1]} ${r[2].toFixed(1)}ms`));
  writeFileSync(process.env.PAINT_OUT ?? 'paint.txt', out.join('\n'));
});
