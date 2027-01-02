// area.mts <canyon 5> <ring.json> <out>: a copy of The Canyon 5 with a drawn playable area (map format 84), as MapMaker's own "Put into the map" step. Needs the code of wip/playable-area (7d0ddfd270).
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const S: any = await import(resolve(process.cwd(), '../shared/src/index.ts')); const A: any = await import(resolve(process.cwd(), '../shared/src/map/playArea.ts')); const [from, ring, out] = process.argv.slice(2) as string[];
const was = S.loadMap(readFileSync(from!, 'utf8'), undefined, { forEditing: true }).map, m: any = new S.MapActions(structuredClone(was)); const outline = JSON.parse(readFileSync(ring!, 'utf8'));
console.log('ring problems', JSON.stringify(A.ringProblems(outline)));
const b = A.ringBounds(outline); const before = { bounds: m.doc.bounds, ...(m.doc.playArea ? { playArea: m.doc.playArea } : {}) };
m.run('Playable area', { kind: 'setPlayArea', before, after: { bounds: { ...m.doc.bounds, min: b.min, max: b.max }, playArea: { outline, ...(process.argv[5] ? { closed: JSON.parse(readFileSync(process.argv[5]!, 'utf8')) } : {}) } } });
m.run('Map properties', { kind: 'setMetadata', before: { id: m.doc.metadata.id, name: m.doc.metadata.name }, after: { id: 'map_cny5area84x', name: 'The Canyon — Valley Road 5, drawn area' } });
const l: any = S.loadMap(m.exportJson()); console.log(l.ok ? 'opens' : 'REFUSED', l.map?.formatVersion, JSON.stringify(l.map?.bounds)); for (const i of l.issues ?? []) console.log(i.severity, i.code, i.message.slice(0, 260)); if (!l.ok) process.exit(1); writeFileSync(out!, (new S.MapActions(l.map) as any).exportJson()); process.exit(0);
