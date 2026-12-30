// with-pieces.mjs <arena|walk> <list out>: the next list with the carved panel and the roots in it (pieces.json): the steps it replaces go out by number, the new ones follow at the end.
import { readFileSync, writeFileSync } from 'node:fs';
const [map, out] = process.argv.slice(2);
const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const { drop, add } = read('pieces.json')[map];
writeFileSync(out, JSON.stringify([...read(`${map}-steps.json`).filter((_, i) => !drop.includes(i)), ...add]));
