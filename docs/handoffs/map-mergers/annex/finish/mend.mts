// mend.mts <revision 4> <out.json>: The Annex's finish and its way out, as MapMaker steps on the map in the game (MapActions.run), then into the same slot as the next revision.
// Run in packages/server: node_modules/.bin/tsx <this file> ../../maps/pump_tower.json <out>. STEP=1 stops after the returns.
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const at = (p: string) => import(resolve(process.cwd(), '../shared/src/' + p)); const S: any = await at('index.ts'), E: any = await at('editor/mapActions.ts'), L: any = await at('map/slot.ts'), B: any = await at('map/publishedChoice.ts');
const [rev4, out] = process.argv.slice(2) as string[]; const opened = S.loadMap(readFileSync(rev4!, 'utf8'), undefined, { forEditing: true }); if (!opened.ok) throw new Error('not a map');
const was = opened.map, m = new E.MapActions(structuredClone(was)) as any; const r = (v: number) => Math.round(v * 1000) / 1000;
type Look = [string, string | null]; const CON: Look = ['core.pbr_bunker_panels', '#fff0e4'], TRIM: Look = ['core.pbr_steel', '#85878b'], STEEL: Look = ['core.pbr_steel', '#4a4b4e'], HAZ: Look = ['core.hazard', null];
let n = 0; const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, [material, tint]: Look, more: any = {}) => { const s = (a: number, b: number) => r(Math.abs(b - a)), c = (a: number, b: number) => r((a + b) / 2);
  return { id: `block_b${(++n).toString(36).padStart(4, '0')}`, kind: 'block', position: [c(x0, x1), r(y0), c(z0, z1)], size: [s(x0, x1), s(y0, y1), s(z0, z1)], yaw: 0, material, tint, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...more }; };
const find = (id: string) => { const e = m.doc.entities.find((q: any) => q.id === id); if (!e) throw new Error(id); return e; };
/** New pieces join the group they belong to. */
const add = (label: string, group: string, entities: any[]) => { m.run(label, { kind: 'addEntities', entities }); const before = m.doc.groups, after = before.map((g: any) => (g.name === group ? { ...g, members: [...g.members, ...entities.map((e) => e.id)] } : g)); m.run(label + ': group', { kind: 'setGroups', before, after }); };
const change = (label: string, ids: string[], f: (e: any) => any) => { const before = ids.map(find); m.run(label, { kind: 'updateEntities', before, after: before.map((e) => f(structuredClone(e))) }); };
const sides = [[-1, 'West'], [1, 'East']] as const;

// 1. The way out: over the red headers by the pump room, between their tops (9.4) and the upper deck (15.6), from the lobby's wall to the shaft's pier.
for (const [s, name] of sides) add(`${name}: concrete return over the red doors`, `${name} climb`, [block(s * 16, s * 16.4, 9.4, 15.6, -16, -12.4, CON)]);
//@@

const next = L.intoSlot(m.doc, { id: was.metadata.id, release: L.slotRelease(B.builtInRecord(was), undefined) }); const text = S.serializeMap(next); writeFileSync(out!, text); const l: any = S.loadMap(text);
console.log(l.ok ? 'opens' : 'REFUSED', next.metadata.release, 'things', was.entities.length, '->', next.entities.length); for (const i of l.issues ?? []) console.log(i.severity, i.code, i.message.slice(0, 200)); process.exit(0);
