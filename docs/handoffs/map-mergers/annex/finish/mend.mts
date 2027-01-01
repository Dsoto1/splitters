// mend.mts <revision 5> <out.json>: The Annex's finish, as MapMaker steps on the map in the game (MapActions.run), then into the same slot as the next revision.
// Given revision 4 (no walls over the red doors yet) it builds those too and makes the whole revision 5.
// Run in packages/server: node_modules/.bin/tsx <this file> ../../maps/pump_tower.json <out>.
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
const closed = was.entities.some((e: any) => e.kind === 'block' && e.position[1] === 9.4 && e.position[2] === -14.2 && Math.abs(e.position[0]) === 16.2); if (closed) n = 2; // revision 5 has its two walls
if (!closed) for (const [s, name] of sides) add(`${name}: concrete return over the red doors`, `${name} climb`, [block(s * 16, s * 16.4, 9.4, 15.6, -16, -12.4, CON)]);
// 2. The control gallery's blue corners: a square steel post where the two panels only touched along an edge, a cap and a foot round the turn, the free end finished.
for (const [s, name] of sides) add(`${name}: blue corner finished`, 'Control (Tide)', [
  block(s * 9.6, s * 10, 20, 23, -20, -19.6, STEEL), // the post: one panel ends on its front face, the other on its side
  block(s * 9.58, s * 12.02, 23, 23.1, -20.02, -19.58, TRIM), block(s * 9.58, s * 10.02, 23, 23.1, -19.58, -16.4, TRIM), // cap
  block(s * 9.58, s * 12.02, 20, 20.12, -20.02, -19.58, TRIM), block(s * 9.58, s * 10.02, 20, 20.12, -19.58, -16.4, TRIM), // foot
  block(s * 11.94, s * 12.02, 20.12, 23, -20.02, -19.58, TRIM), // the free end
]);

// 3. The hangars' supports: one flat footing under each pier and its two slopes, inside the slopes' old footprint. The pier stands on it; the slopes reach into it and into the pier (they left a slit there) and stay 2 cm
// inside the pier's faces, so no two faces share a plane. Outer faces of the slopes as they were. The stripes start on the footing and lie flush with its front.
const FOOT = 0.25; const PIERS = [['West', -1, 'a00fp', ['a00fq', 'a00fr'], ['a00fs', 'a00ft']], ['West', -1, 'a00fu', ['a00fv', 'a00fw'], ['a00fx', 'a00fy']], ['East', 1, 'a00u2', ['a00u3', 'a00u4'], ['a00u5', 'a00u6']], ['East', 1, 'a00u7', ['a00u8', 'a00u9'], ['a00ua', 'a00ub']]] as const;
for (const [name, s, pier, slopes, stripes] of PIERS) { const p = find('block_' + pier), z = p.position[2], reach = Math.max(...slopes.map((id) => { const e = find('block_' + id), t = Math.abs(e.pitch); return Math.abs(e.position[2] - z) + (e.size[2] / 2) * Math.cos(t) + (e.size[1] / 2) * Math.sin(t); }));
  add(`${name} hangar: footing under the support`, `${name} hangar`, [block(s * 28.6, s * 31.06, 4, 4 + FOOT, z - reach, z + reach, CON)]);
  change(`${name} hangar: support stands on its footing`, ['block_' + pier, ...stripes.map((i) => 'block_' + i)], (e) => { const top = e.position[1] + e.size[1]; e.position[1] = 4 + FOOT; e.size[1] = r(top - 4 - FOOT); return e; });
  change(`${name} hangar: slopes seated`, slopes.map((i) => 'block_' + i), (e) => { const t = Math.abs(e.pitch), out = Math.sign(e.position[2] - z), y0 = e.position[1] + e.size[1] / 2, H = e.size[1] / 2, D = e.size[2] / 2;
    const thick = 1.1, cut = 0.02; // 20 cm thicker inwards; the foot 2 cm longer, so the outer edge ends 2 cm deeper
    // along the slope (up and inwards) and across it (outwards and up)
    const up = [Math.cos(t), -out * Math.sin(t)], ac = [Math.sin(t), out * Math.cos(t)]; const dy = -cut / 2, da = -(thick / 2 - D);
    const y = y0 + up[0]! * dy + ac[0]! * da, zz = e.position[2] + up[1]! * dy + ac[1]! * da; e.size = [2.36, r(2 * H + cut), thick]; e.position = [e.position[0], r(y - e.size[1] / 2), r(zz)]; return e; }); }
// 4. Small things of the same kind, found on a walk with the map design standard.
const grow = (label: string, id: string, k: 0 | 2, end: -1 | 1, to: number) => change(label, ['block_' + id], (e) => { const keep = e.position[k] - (end * e.size[k]) / 2; e.size[k] = r(Math.abs(to - keep)); e.position[k] = r((to + keep) / 2); return e; });
// Rails that stopped 10 and 25 cm short of the stair posts on the levels at 16 and 12 m; each cap goes with its rail.
for (const [rail, cap, to] of [['a00b4', 'a00b5', 11.648], ['a00ph', 'a00pi', 11.648], ['a00b2', 'a00b3', 11.502], ['a00pf', 'a00pg', 11.502]] as const) { grow('Rail reaches the stair post', rail, 2, 1, to); grow('Rail reaches the stair post: cap', cap, 2, 1, to); }
// The hangar stairs stood 10 cm off the wall: every step now meets it. Their green board runs on to the end of the stairs.
const stepIds = (s: number) => m.doc.entities.filter((e: any) => e.kind === 'block' && e.tint === '#e6d8cc' && e.position[1] === 4 && Math.sign(e.position[0]) === s).map((e: any) => e.id.slice(6));
for (const id of stepIds(-1)) grow('West hangar: step meets the wall', id, 2, 1, 16.01);
for (const id of stepIds(1)) grow('East hangar: step meets the wall', id, 2, -1, -18);
grow('West hangar: board to the end of the stairs', 'a00gq', 0, 1, -31); grow('East hangar: board to the end of the stairs', 'a00v3', 0, -1, 31);
// The two low walls by the red doors stood 10 cm off the red wall.
for (const id of ['a0048', 'a0049', 'a004a', 'a004b']) grow('Low wall meets the red wall', id, 2, -1, -12);
// The hangars' painted boards beside the doorways stood 1 cm off the concrete, a slit in every door jamb; the lit panel behind the consoles 5 cm.
for (const e of m.doc.entities.filter((q: any) => q.kind === 'block' && Math.abs(Math.abs(q.position[0]) - q.size[0] / 2 - 26.41) < 0.002 && q.size[0] < 0.1)) { const s = Math.sign(e.position[0]) as -1 | 1; grow('Hangar: board on the wall', e.id.slice(6), 0, -s as -1 | 1, s * 26.4); }
grow('Control: lit panel on the wall', 'a014s', 2, -1, -26);

// 5. The closed space over the control room was high enough to stand in, so bots' ground was laid there, cut off from everything; the watch for players out of play took somebody on top of the blue panels (23 m) for
// standing on it and sent them back. The ceiling is 80 cm thicker upwards, out of sight: no standing height is left over it.
change('Control: no standing height over the ceiling', ['block_a014v'], (e) => { e.size[1] = 1.2; return e; });

const next = L.intoSlot(m.doc, { id: was.metadata.id, release: L.slotRelease(B.builtInRecord(was), undefined) }); const text = S.serializeMap(next); writeFileSync(out!, text); const l: any = S.loadMap(text);
console.log(l.ok ? 'opens' : 'REFUSED', next.metadata.release, 'things', was.entities.length, '->', next.entities.length); for (const i of l.issues ?? []) console.log(i.severity, i.code, i.message.slice(0, 200)); process.exit(0);
