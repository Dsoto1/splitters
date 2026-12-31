// built-in.mts <the-annex-4.json> <official map as it is> <out.json>: the same map in the official map's place.
// The Map card's changes go through MapMaker's own command, the place through the very function its Publish dialog uses
// (shared map/slot.ts intoSlot: the official map's ID and version line, the next revision). No hub is asked or told.
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const S: any = await import(resolve(process.cwd(), '../shared/src/index.ts')), E: any = await import(resolve(process.cwd(), '../shared/src/editor/mapActions.ts')), C: any = await import(resolve(process.cwd(), '../shared/src/editor/cardShot.ts')), P: any = await import(resolve(process.cwd(), '../shared/src/map/publishedChoice.ts')), L: any = await import(resolve(process.cwd(), '../shared/src/map/slot.ts'));
const [mine, official, out] = process.argv.slice(2); const open = (p: string) => { const r = S.loadMap(readFileSync(p, 'utf8'), undefined, { forEditing: true }); if (!r.ok) throw new Error(p); return r.map; };
const map = open(mine!), was = open(official!), m = new E.MapActions(map), md = map.metadata;
const eye = [0, 13.65, 13.6], at = [3.2, 12.6, -12.4], d = at.map((v, i) => v - eye[i]!); // from the middle of the south side, over the bridge
const card = { name: 'The Annex', tier: 'core', category: was.metadata.category, supportedModes: was.metadata.supportedModes, recommendedPlayers: was.metadata.recommendedPlayers,
  description: 'A pump works round an open shaft: a red pump floor below, a blue control gallery above, two stair climbs and a bridge between them. Two hangars and a tunnel lead round the sides. The middle is the quickest way across and has the least cover.',
  cardCamera: C.cardCamera({ x: eye[0], y: eye[1], z: eye[2] }, Math.atan2(d[0]!, d[2]!), Math.atan2(d[1]!, Math.hypot(d[0]!, d[2]!))) } as any;
m.run('Map properties', { kind: 'setMetadata', before: Object.fromEntries(Object.keys(card).map((k) => [k, (md as any)[k]])), after: card });
const next = L.intoSlot(m.doc, { id: was.metadata.id, release: L.slotRelease(P.builtInRecord(was), undefined) }); writeFileSync(out!, S.serializeMap(next));
const same = (a: any, b: any) => JSON.stringify({ ...a, metadata: 0 }) === JSON.stringify({ ...b, metadata: 0 }); console.log('content the same as the private file:', same(next, map), JSON.stringify(next.metadata, null, 1));
