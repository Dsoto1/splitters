// slotted.ts <file> <official id> <out>: a copy of a replacement that carries the official map's id and version line (lane A's intoSlot). Run from the repository.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(process.env.INIT_CWD ?? process.cwd());
const { loadMap } = await import(`${root}/packages/shared/src/index.ts`);
const { intoSlot } = await import(`${root}/packages/shared/src/map/slot.ts`);
const [src, id, out] = process.argv.slice(2);
const open = (p: string): any => { const r: any = loadMap(readFileSync(p, 'utf8'), undefined, { forEditing: true }); if (!r.ok) throw new Error(JSON.stringify(r.issues.slice(0, 5))); return r.map; };
const m = intoSlot(open(src!), { id: id!, release: open(`${root}/maps/${id}.json`).metadata.release }, new Date());
writeFileSync(out!, JSON.stringify(m, null, 2) + '\n');
