// same.mts <tree> <out dir>: the copy as it was made, saved and opened again, beside the shipped map as MapMaker opens it
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
const [, , T, O] = process.argv as string[];
const S = await import(pathToFileURL(`${T}/packages/shared/src/index.ts`).href);
const read = (text: string) => { const r = S.loadMap(text, undefined, { forEditing: true }); if (!r.ok) throw new Error('does not open'); return r.map; };
const original = read(readFileSync(`${T}/maps/runway_nine.json`, 'utf8'));
const docs: Record<string, any> = { original };
for (const n of ['copied', 'saved', 'reopened', 'after-test']) try { docs[n] = JSON.parse(readFileSync(`${O}/${n}.json`, 'utf8')); } catch { /* not there yet */ }
const bare = (d: any) => { const c = structuredClone(d); delete c.metadata; return JSON.parse(JSON.stringify(c)); };
for (const [n, d] of Object.entries(docs)) {
  const meta = d.metadata;
  const a = bare(original), b = bare(d);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !isDeepStrictEqual(a[k], b[k]));
  console.log(n.padEnd(11), keys.length ? `differs in ${keys.join(', ')}` : 'the same but for its card', '|', JSON.stringify({ id: meta.id, name: meta.name, author: meta.author, parentId: meta.parentId, modes: meta.supportedModes, official: meta.official }));
}
const m = original.metadata;
const other = Object.keys({ ...m, ...docs['reopened']?.metadata }).filter((k) => docs['reopened'] && !isDeepStrictEqual(JSON.parse(JSON.stringify(m[k] ?? null)), docs['reopened'].metadata[k] ?? null));
console.log('the card differs in', other.map((k) => `${k}: ${JSON.stringify(m[k])} -> ${JSON.stringify(docs['reopened'].metadata[k])}`.slice(0, 220)));
