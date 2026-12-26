// bars.mts <tree> <map>…: MapMaker's budget bar for whole maps
import { readFileSync } from 'node:fs';
const [tree, ...files] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`); const B: any = await import(`${tree}/packages/shared/src/editor/budgetCounters.ts`);
const rows = B.BUDGET_ROWS; const all: any[] = [];
for (const f of files) { const r = S.loadMap(readFileSync(f, 'utf8'), undefined, { forEditing: true, openWithErrors: true }); all.push(B.countBudgets(r.map)); }
for (const r of rows) console.log(r.label.padEnd(14), all.map((c) => String(r.bytes ? (c[r.id] / 1024).toFixed(0) + ' KB' : c[r.id]).padStart(9)).join(' '), ' max', r.bytes ? (r.max / 1048576).toFixed(1) + ' MB' : r.max, r.hard ? '(hard)' : '');
process.exit(0);
