// same.ts <map 1> <map 2>: compares everything solid in two maps as played (drawn-only trim left out), and what each adds in trim.
import { readFileSync } from 'node:fs';
import * as S from '../../../packages/shared/src/index.ts';
const A = S as any;
const read = (f: string) => { const r = A.loadMap(readFileSync(f, 'utf8')); if (!r.ok) throw new Error(f); const doc = r.map, map = (A.expandSetPieces ?? A.playedMap)(doc); const m = map.map ?? map;
  const boxes = [...A.buildMapGeometry(m), ...A.propBoxes(m)].filter((b: any) => b.kind !== 'trim');
  return { m, boxes, trim: m.setPieceTrim ?? [], terrain: JSON.stringify(m.terrain), spawns: JSON.stringify(m.entities.filter((e: any) => e.kind === 'spawn')) }; };
const key = (b: any) => JSON.stringify([b.min, b.max, b.yaw ?? 0, b.pitch ?? 0, b.roll ?? 0, b.kind]);
const [a, b] = process.argv.slice(2).map((f) => read(f!)); const count = (l: any[]) => { const c = new Map<string, any[]>(); for (const x of l) c.set(key(x), [...(c.get(key(x)) ?? []), x]); return c; };
const minus = (p: any[], q: any[]) => { const c = count(q); return p.filter((x) => { const l = c.get(key(x)); if (l?.length) { l.pop(); return false; } return true; }); };
const oa = minus(a!.boxes, b!.boxes), ob = minus(b!.boxes, a!.boxes); const y = (l: any[]) => l.length ? `${Math.min(...l.map((x) => x.min[1])).toFixed(2)} to ${Math.max(...l.map((x) => x.max[1])).toFixed(2)}` : '-';
console.log('solid boxes', a!.boxes.length, b!.boxes.length, '| only in 1:', oa.length, 'height', y(oa), '| only in 2:', ob.length, 'height', y(ob));
console.log('materials only in 1:', JSON.stringify(Object.entries(oa.reduce((n: any, x: any) => ((n[x.surface?.material ?? x.material ?? '?'] = (n[x.surface?.material ?? x.material ?? '?'] ?? 0) + 1), n), {}))));
console.log('terrain same', a!.terrain === b!.terrain, '| spawns same', a!.spawns === b!.spawns, '| trim boxes', a!.trim.length, b!.trim.length);
