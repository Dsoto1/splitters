// stairs.mts <revision 6> <out.json>: The Annex's hangar stairs, as MapMaker steps on the map in the game (MapActions.run), then into the same slot as the next revision.
// Run in packages/server: node_modules/.bin/tsx <this file> ../../maps/pump_tower.json <out>.
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const at = (p: string) => import(resolve(process.cwd(), '../shared/src/' + p)); const S: any = await at('index.ts'), E: any = await at('editor/mapActions.ts'), L: any = await at('map/slot.ts'), B: any = await at('map/publishedChoice.ts');
const [from, out] = process.argv.slice(2) as string[]; const opened = S.loadMap(readFileSync(from!, 'utf8'), undefined, { forEditing: true }); if (!opened.ok) throw new Error('not a map');
const was = opened.map, m = new E.MapActions(structuredClone(was)) as any; const r = (v: number) => Math.round(v * 1000) / 1000;
if (was.entities.some((e: any) => e.id === 'block_c0001')) throw new Error('already done');
const find = (id: string) => { const e = m.doc.entities.find((q: any) => q.id === id); if (!e) throw new Error(id); return e; };
const change = (label: string, ids: string[], f: (e: any) => any) => { const before = ids.map(find); m.run(label, { kind: 'updateEntities', before, after: before.map((e) => f(structuredClone(e))) }); };
const span = (e: any, k: 0 | 2, a: number, b: number) => { e.size[k] = r(Math.abs(b - a)); e.position[k] = r((a + b) / 2); };
// The east hangar is the west one turned half round: x -> -x, z -> -2 - z. Everything is said for the west; Z() and s turn it.
const SIDES = [['West', -1, 'a00gl', 'a00gm', 'a00gq', 'block_c0001'], ['East', 1, 'a00uy', 'a00uz', 'a00v3', 'block_c0002']] as const;
for (const [name, s, panel, cap, band, back] of SIDES) { const Z = (z: number) => (s < 0 ? z : -2 - z); const wall = s < 0 ? 16.01 : -18; // the hangar's back wall
  // 1. The open channel: every step runs on under the sloped panel, to 6 cm behind its face. Their tops stay inside the panel.
  const steps = m.doc.entities.filter((e: any) => e.kind === 'block' && e.tint === '#e6d8cc' && e.position[1] === 4 && Math.sign(e.position[0]) === s).map((e: any) => e.id); if (steps.length !== 16) throw new Error('steps');
  change(`${name} hangar stair: steps run on under the slope`, steps, (e) => { span(e, 2, Z(12.56), wall); return e; });
  // 2. The sloped panel and its cap run on into the striped post (the panel's end stood off it at the floor).
  const longer = (e: any, by: number) => { const t = Math.abs(e.roll); e.size[0] = r(e.size[0] + by); e.position[0] = r(e.position[0] + (s * by * Math.cos(t)) / 2); e.position[1] = r(e.position[1] - (by * Math.sin(t)) / 2); return e; };
  change(`${name} hangar stair: slope ends in the striped post`, ['block_' + panel], (e) => longer(e, 0.6)); change(`${name} hangar stair: cap ends in the striped post`, ['block_' + cap], (e) => longer(e, 0.4));
  // 3. The green band: as high as on the walls (5.4 m), lying on the stair's side under the slope, which cuts it off (it begins where the slope covers its whole height); round the corner and along the back to the wall's own band.
  change(`${name} hangar stair: green band under the slope`, ['block_' + band], (e) => { span(e, 0, s * 39.7, s * 30.97); span(e, 2, Z(12.53), Z(12.7)); e.size[1] = 1.4; return e; });
  const b = structuredClone(find('block_' + band)); b.id = back; span(b, 0, s * 31.1, s * 30.97); span(b, 2, Z(12.7), wall); m.run(`${name} hangar stair: green band along the back`, { kind: 'addEntities', entities: [b] });
  const before = m.doc.groups; m.run('group', { kind: 'setGroups', before, after: before.map((g: any) => (g.name === `${name} hangar` ? { ...g, members: [...g.members, back] } : g)) }); }
// 4. Two solid ammo boxes stood in the walking line of their galleries: now against the inner parapet, 75 cm further in.
if (process.argv[4] !== 'stairs-only') change('Ammo boxes against the parapet', ['pickup_a01es', 'pickup_a01et'], (e) => { e.position[2] = 12.95; return e; });
const next = L.intoSlot(m.doc, { id: was.metadata.id, release: L.slotRelease(B.builtInRecord(was), undefined) }); const text = S.serializeMap(next); writeFileSync(out!, text); const l: any = S.loadMap(text);
console.log(l.ok ? 'opens' : 'REFUSED', l.map?.formatVersion, JSON.stringify(next.metadata.release), 'things', was.entities.length, '->', next.entities.length); for (const i of l.issues ?? []) console.log(i.severity, i.code, i.message.slice(0, 200)); process.exit(0);
