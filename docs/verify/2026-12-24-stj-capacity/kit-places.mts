// kit-places.mts: places to look at our own furniture from, on any map: at up to six knots of merged kit pieces (the fullest squares first, one a square, then the next), from a spot of the map
// where somebody stands (a spawn, a pickup) 3 to 14 m off, and two views over the whole map. Run from a checkout: node --experimental-transform-types kit-places.mts <map.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const cwd = process.cwd(), s: any = await import(`${cwd}/packages/shared/src/index.ts`), [file, out] = process.argv.slice(2);
const r = s.loadMap(readFileSync(file!, 'utf8')); if (!r.ok) throw new Error('not loaded');
const all = r.map.entities, kit = all.filter((e: any) => e.kind === 'prop' && String(s.kitModelFile(e.model, e.variant) ?? '').startsWith('kit/')).map((e: any) => e.position);
const stand = all.filter((e: any) => ['spawn', 'pickup', 'weapon', 'item'].includes(e.kind) && Array.isArray(e.position)).map((e: any) => e.position);
const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!) + 3 * Math.abs(a[1]! - b[1]!), squares = new Map<string, number[][]>();
for (const p of kit) { const q = `${Math.floor(p[0] / 128)}:${Math.floor(p[2] / 128)}`; squares.set(q, [...(squares.get(q) ?? []), p]); }
const views: any[] = [], taken: number[][] = [], order = [...squares].sort((a, b) => b[1].length - a[1].length);
for (let turn = 0; views.length < 6 && turn < 6; turn++) for (const [q, list] of order) {
  if (views.length >= 6) break;
  const free = list.filter((p) => taken.every((t) => dist(p, t) > 16)); if (!free.length) continue;
  const best = free.map((p) => [list.filter((o) => dist(p, o) < 9).length, p] as const).sort((a, b) => b[0] - a[0])[0]!, near = list.filter((o) => dist(best[1], o) < 9);
  const mid = [0, 1, 2].map((k) => near.reduce((n, p) => n + p[k]!, 0) / near.length), from = stand.filter((p: number[]) => dist(p, mid) > 3 && dist(p, mid) < 14).sort((a: number[], b: number[]) => dist(a, mid) - dist(b, mid))[0];
  taken.push(best[1]);
  views.push({ name: `square ${q}, ${near.length} pieces${from ? '' : ', no spot to stand near'}`, eye: from ? [from[0], from[1] + 1.65, from[2]] : [mid[0]! + 4, mid[1]! + 1.8, mid[2]! + 4], target: [mid[0], mid[1]! + 0.6, mid[2]] });
}
const xs = kit.map((p: number[]) => p[0]!), zs = kit.map((p: number[]) => p[2]!), lo = [Math.min(...xs), Math.min(...zs)], hi = [Math.max(...xs), Math.max(...zs)], c = [(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2], half = Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, 40) * 0.6;
views.push({ name: 'over the map, from the south-west', eye: [c[0]! - half, half * 0.6, c[1]! - half], target: [c[0], 0, c[1]] }, { name: 'over the map, from the north-east', eye: [c[0]! + half, half * 0.6, c[1]! + half], target: [c[0], 0, c[1]] });
writeFileSync(out!, JSON.stringify(views)); console.log(`${file!.split('/').at(-1)}: ${kit.length} kit pieces in ${squares.size} squares, ${views.length} places`); process.exit(0);
